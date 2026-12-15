import { ua, chrome, boundaries, measurer, type Measure } from "./metrics.js";

export interface WrapOptions {
  /** Fixed line box height in CSS pixels. */
  lineHeight: number;
  /** Match CSS text-spacing-trim. Use space-all for literal, preformatted lines. */
  textSpacingTrim?: "normal" | "space-all";
  /** Both modes collapse spaces. Pre-line preserves explicit breaks. */
  whiteSpace?: "normal" | "pre-line";
}
export type WrapLimit = { marker?: string } & (
  | { maxLines?: number; maxHeight?: never }
  | { maxHeight: number; maxLines?: never }
);
export interface WrappedText {
  readonly lines: readonly string[];
  readonly text: string;
  /** Visible height after applying limits. */
  readonly height: number;
  readonly lineCount: number;
  readonly fullHeight: number;
  readonly fullLineCount: number;
  readonly truncated: boolean;
  /** A visible grapheme or shaped line exceeds the available width. */
  readonly overflow: boolean;
}
export interface Paragraph {
  height(width: number): number;
  layout(width: number, limit?: WrapLimit): WrappedText;
}
export interface Wrap {
  prepare(text: string): Paragraph;
  height(text: string, width: number): number;
  layout(text: string, width: number, limit?: WrapLimit): WrappedText;
  /** Discard cached measurements. Prepare existing paragraphs again after font changes. */
  clear(): void;
}

type Run = { text: string; gap?: number; width: number; edge: number; offsets?: number[] };

let words: Intl.Segmenter | undefined;

const gecko = /Firefox/.test(ua!);

// Keep punctuation with its neighbor. Only consult a dictionary for scripts
// where spaces alone do not provide enough opportunities.
function pieces(word: string): string[] {
  if (!/[^a-z0-9.]/i.test(word)) return [word];
  if (/[\u0e00-\u0eff\u1780-\u17ff]/.test(word)) {
    words ??= new Intl.Segmenter(undefined, { granularity: "word" });
    return Array.from(words.segment(word), (part) => part.segment);
  }
  if (!/[\u2e80-\u9fff\uac00-\ud7af\u{20000}-\u{323af}\p{ExtPict}\p{RI}]/u.test(word))
    return word.split(
      gecko ? /(?<=[-‐])(?!\d)|(?<=[?/])(?![/\d])|(?<=\u00ad)|\u200b/u : /(?<=[-‐?\u00ad])|\u200b/u,
    );
  const result: string[] = [];
  const edges = boundaries(word)!;
  let start = 0;
  for (let i = 1; i < edges.length - 1; i++) {
    const at = edges[i]!;
    if (
      !/[（「『【(].|.[）」。、，！？』】.,:;!?)]|[.,]\d|[a-z\d]{2}/i.test(
        word.slice(at - 1, at + 1),
      )
    ) {
      result.push(word.slice(start, at));
      start = at;
    }
  }
  result.push(word.slice(start));
  return result;
}

function checked(value: number, positive = false) {
  if (!Number.isFinite(value) || value < 0 || (positive && !value))
    throw RangeError("Invalid dimension");
  return value;
}

/** Bind a measurement source, then prepare once for repeated width changes. */
export function createWrap(
  font: string | Measure,
  { lineHeight, whiteSpace, textSpacingTrim }: WrapOptions,
): Wrap {
  checked(lineHeight, true);
  const read = measurer(font);
  const canvas = typeof font === "string";
  const blink = canvas && chrome;
  // Layout rounds subpixel advances. Keep caller-supplied measures exact.
  const slack = canvas ? (gecko ? 1e-4 : 1 / 64) : 0;
  const trim = blink && textSpacingTrim !== "space-all";
  // Separate adjacent punctuation during measurement only. This keeps
  // Canvas from compressing the pair when the CSS uses full advances.
  const measure =
    blink && !trim
      ? (text: string) => read(text.replace(/([）】」』，。、])(?=[）】」』，。、])/g, "$1\u200b"))
      : read;
  const widths = new Map<string, number>();
  function widthOf(text: string) {
    if (text.length > 128) return measure(text);
    let w = widths.get(text);
    if (w == null) {
      if (widths.size === 512) widths.clear();
      widths.set(text, (w = measure(text)));
    }
    return w;
  }

  function prepare(source: string): Paragraph {
    const space = widthOf(" ");
    const pre = whiteSpace === "pre-line" && /[\r\n\f]/.test(source);
    const blocks = pre ? source.split(/\r\n?|[\n\f]/) : [source];
    if (blocks.length > 1 && !blocks.at(-1)) blocks.pop();
    const paragraphs: Run[][] = [];
    for (const raw of blocks) {
      const runs: Run[] = [];
      for (const word of raw.split(/[ \t\r\n\f]+/)) {
        if (!word) continue;
        let prev: Run | undefined = runs[runs.length - 1];
        for (const text of pieces(word)) {
          if (!text) continue;
          const soft = text.endsWith("\u00ad") && !word.endsWith("\u00ad");
          const value = soft ? text.slice(0, -1) : text;
          const width = widthOf(value);
          // At a soft break Blink can hang part of a closing bracket.
          // Repeating it reveals the font's compressed advance in context.
          const end = trim && /[）】」』]$/.test(value) && value.slice(-1);
          const edge = soft
            ? widthOf("-")
            : end
              ? Math.min(0, widthOf(value + end) - width - widthOf(end))
              : 0;
          // Space kerning must be discarded if this starts a fresh line.
          const gap =
            prev &&
            (canvas && !gecko && (/[A-Z]$/.test(prev.text) || (blink && /^[A-Z]/.test(value)))
              ? widthOf(prev.text + " " + value) - prev.width - width
              : space);
          runs.push({ text: value, gap, width, edge });
          prev = undefined;
        }
      }
      if (runs.length || pre) paragraphs.push(runs);
    }

    // Reuse the last count only while every width decision stays identical.
    // A successful probe is an inclusive lower bound, a failure an exclusive
    // upper bound. This also covers non-monotone advances in long tokens.
    // 17 bounded triples of lower bound, upper bound and line count.
    const history: number[] = [];
    let cursor = 0;
    // Avoid entering the builder and creating its closures on height hits.
    // Check the upper bound first to skip expired intervals during growth.
    function flow(width: number, lines?: string[], cap = 0) {
      if (!checked(width)) return 0;
      width += slack;
      if (!lines)
        for (let i = 0; i < history.length; i += 3)
          if (width < history[i + 1]! && width >= history[i]!) return history[i + 2]!;
      return build(width, lines, cap);
    }
    function build(width: number, lines: string[] | undefined, cap: number) {
      let minimum = 0,
        maximum = Infinity;
      function fits(advance: number) {
        if (advance <= width) {
          minimum = Math.max(minimum, advance);
          return true;
        }
        maximum = Math.min(maximum, advance);
        return false;
      }
      let count = 0;
      function emit(line: string) {
        if (count++ < cap) lines!.push(line);
      }
      for (const runs of paragraphs) {
        let used = -1,
          line = "",
          previousEdge = 0;
        for (const run of runs) {
          const { text, width: advance, gap, edge } = run;
          // A soft hyphen adds width. A closing bracket can reclaim it.
          if (used >= 0 && !fits(used + (gap ?? 0) + advance + edge)) {
            emit(previousEdge > 0 && used + previousEdge <= width ? line + "-" : line);
            line = "";
            used = -1;
          }
          if (fits(advance)) {
            if (count < cap) line += (used >= 0 && gap != null ? " " : "") + text;
            used = advance + (used >= 0 ? used + (gap ?? 0) : 0);
          } else {
            // Oversized tokens need a grapheme break. Exponential bracketing
            // avoids probing half a long URL for every narrow line.
            const offsets = (run.offsets ??= boundaries(text) ?? []);
            const n = offsets.length ? offsets.length - 1 : text.length;
            let start = 0;
            while (start < n) {
              const slice = (end: number) =>
                text.slice(offsets[start] ?? start, offsets[end] ?? end);
              let end = start + 1,
                step = 1;
              // Double until the first miss, then halve until the gap is closed.
              let growing = true;
              while (step) {
                if (end + step <= n && fits(widthOf(slice(end + step)))) end += step;
                else growing = false;
                step = growing ? step * 2 : step >>> 1;
              }
              const part = slice(end);
              if (end < n) {
                emit(part);
              } else {
                line = part;
                used = widthOf(part);
              }
              start = end;
            }
          }
          previousEdge = edge;
        }
        emit(line);
      }
      if (!lines) {
        history[cursor] = minimum;
        history[cursor + 1] = maximum;
        history[cursor + 2] = count;
        cursor = (cursor + 3) % 51;
      }
      return count;
    }

    function layout(
      width: number,
      { maxHeight, maxLines, marker = "…" }: WrapLimit = {},
    ): WrappedText {
      const cap = Math.floor(
        maxHeight != null
          ? checked(maxHeight) / lineHeight
          : maxLines == null
            ? Infinity
            : checked(maxLines),
      );
      const lines: string[] = [];
      const fullLineCount = flow(width, lines, cap);
      const truncated = fullLineCount > lines.length || (!width && !!source);
      if (truncated && lines.length) {
        const last = lines.length - 1,
          text = lines[last]!;
        const offsets = boundaries(text);
        let low = 0,
          high = offsets ? offsets.length - 1 : text.length;
        let best = "";
        while (low <= high) {
          const mid = (low + high) >>> 1;
          const value = text.slice(0, offsets?.[mid] ?? mid).trimEnd() + marker;
          if (widthOf(value) <= width + slack) {
            best = value;
            low = mid + 1;
          } else high = mid - 1;
        }
        lines[last] = best;
      }
      return {
        lines,
        text: lines.join("\n"),
        height: lines.length * lineHeight,
        lineCount: lines.length,
        fullHeight: fullLineCount * lineHeight,
        fullLineCount,
        truncated,
        overflow: lines.some((line) => widthOf(line) > width + slack),
      };
    }
    return { height: (width) => flow(width) * lineHeight, layout };
  }
  return {
    prepare,
    height: (text, width) => prepare(text).height(width),
    layout: (text, width, limit) => prepare(text).layout(width, limit),
    clear: () => widths.clear(),
  };
}
