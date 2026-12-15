import { boundaries, measurer, type Measure } from "./metrics.js";

export interface WrapOptions {
  /** Fixed line box height in CSS pixels. */
  lineHeight: number;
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

type Run = { text: string; gap: boolean; width: number; hyphen: number; offsets?: number[] };
let words: Intl.Segmenter | undefined;
const gecko = /Firefox\//.test(globalThis.navigator?.userAgent);

// Keep punctuation with its neighbor. Only consult a dictionary for scripts
// where spaces alone do not provide enough opportunities.
function pieces(word: string): string[] {
  if (/[\u0e00-\u0eff\u1780-\u17ff]/u.test(word)) {
    words ??= new Intl.Segmenter(undefined, { granularity: "word" });
    return Array.from(words.segment(word), (part) => part.segment);
  }
  if (
    !/[\u2e80-\u9fff\uac00-\ud7af\u{20000}-\u{323af}\p{Extended_Pictographic}\p{Regional_Indicator}]/u.test(
      word,
    )
  )
    // Gecko allows additional breaks after path separators and keeps -42 together.
    return word.split(
      gecko
        ? /(?<=[-\u2010])(?![0-9])|(?<=[?/])(?![/0-9])|(?<=\u00ad)|\u200b/u
        : /(?<=[-\u2010?\u00ad])|\u200b/u,
    );
  const edges = boundaries(word)!;
  const result: string[] = [];
  let start = 0;
  for (let i = 1; i < edges.length - 1; i++) {
    const at = edges[i]!;
    const prev = word.slice(edges[i - 1], at),
      next = word.slice(at, edges[i + 1]);
    if (/^[（「『【(]$/u.test(prev) || /^[）」。、，！？』】.,:;!?)]$/u.test(next)) continue;
    if (/^[.,]$/.test(prev) && /^[0-9]$/.test(next)) continue;
    if (/^[a-z0-9]$/i.test(prev) && /^[a-z0-9]$/i.test(next)) continue;
    result.push(word.slice(start, at));
    start = at;
  }
  result.push(word.slice(start));
  return result;
}

function checked(value: number) {
  if (!(value >= 0 && Number.isFinite(value)))
    throw new RangeError("Expected a finite nonnegative dimension");
  return value;
}

/** Bind a measurement source, then prepare once for repeated width changes. */
export function createWrap(
  font: string | Measure,
  { lineHeight, whiteSpace = "normal" }: WrapOptions,
): Wrap {
  if (!checked(lineHeight)) throw new RangeError("lineHeight must be positive");
  const measure = measurer(font);
  // WebKit can report 16.00003px for a 16px advance. Round comparisons
  // to layout precision, leaving custom measurement functions untouched.
  const slack =
    typeof font === "string" &&
    /AppleWebKit/.test(globalThis.navigator?.userAgent) &&
    !/Chrom/.test(globalThis.navigator?.userAgent)
      ? 1 / 128
      : 0;
  const widths = new Map<string, number>();
  function widthOf(text: string) {
    if (text.length > 128) return measure(text);
    const hit = widths.get(text);
    if (hit !== undefined) return hit;
    const width = measure(text);
    if (widths.size === 512) widths.clear();
    widths.set(text, width);
    return width;
  }

  function prepare(source: string): Paragraph {
    const space = widthOf(" ");
    const hardBreaks = whiteSpace === "pre-line" && /[\r\n\f]/.test(source);
    const normalized =
      whiteSpace === "normal"
        ? source.replace(/[ \t\r\n\f]+/g, " ")
        : source.replace(/\r\n?|\f/g, "\n").replace(/\n$/, "");
    const paragraphs: Run[][] = [];
    for (const raw of normalized.split("\n")) {
      const runs: Run[] = [];
      for (const word of raw.split(/[ \t]+/)) {
        if (!word) continue;
        let gap = runs.length > 0;
        for (const text of pieces(word)) {
          if (!text) continue;
          const soft = text.endsWith("\u00ad") && !word.endsWith("\u00ad");
          const value = soft ? text.slice(0, -1) : text;
          runs.push({ text: value, gap, width: widthOf(value), hyphen: soft ? widthOf("-") : 0 });
          gap = false;
        }
      }
      if (runs.length || hardBreaks) paragraphs.push(runs);
    }

    // Reuse the last count only while every width decision stays identical.
    // A successful probe is an inclusive lower bound, a failure an exclusive
    // upper bound. This also covers non-monotone advances in long tokens.
    let lower = 0,
      upper = 0,
      previousCount = 0;
    // Keep a small ring only for paragraphs that see repeated reflows.
    // Three numbers per interval, bounded independently of text length.
    let history: number[] | undefined;
    let cursor = 0;
    // The count-only path allocates no output strings for ordinary words.
    function flow(width: number, lines?: string[], cap = 0) {
      if (!checked(width)) return 0;
      width += slack;
      if (!lines && width >= lower && width < upper) return previousCount;
      if (!lines && history) {
        for (let i = 0; i < history.length; i += 3)
          if (width >= history[i]! && width < history[i + 1]!) return history[i + 2]!;
      }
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
      for (const runs of paragraphs) {
        let used = 0,
          line = "",
          occupied = false,
          previousHyphen = 0;
        for (const run of runs) {
          const gap = run.gap && occupied ? space : 0;
          // A discretionary hyphen costs space only at a line break.
          if (occupied && !fits(used + gap + run.width + run.hyphen)) {
            if (previousHyphen && used + previousHyphen <= width) line += "-";
            if (lines && count < cap) lines.push(line);
            count++;
            line = "";
            used = 0;
            occupied = false;
          }
          if (fits(run.width)) {
            if (lines && count < cap) line += (occupied && run.gap ? " " : "") + run.text;
            used += run.width + (occupied ? gap : 0);
          } else {
            // Oversized tokens need a grapheme break. Exponential bracketing
            // avoids probing half a long URL for every narrow line.
            const offsets = (run.offsets ??= boundaries(run.text) ?? []);
            const n = offsets.length ? offsets.length - 1 : run.text.length;
            let start = 0;
            while (start < n) {
              const slice = (end: number) =>
                run.text.slice(offsets[start] ?? start, offsets[end] ?? end);
              let end = start + 1,
                high = Math.min(n, end + 1);
              while (high < n && fits(widthOf(slice(high)))) {
                end = high;
                high = Math.min(n, start + 2 * (end - start));
              }
              while (end < high) {
                const mid = Math.ceil((end + high) / 2);
                if (fits(widthOf(slice(mid)))) end = mid;
                else high = mid - 1;
              }
              const part = slice(end);
              if (end < n) {
                if (lines && count < cap) lines.push(part);
                count++;
              } else {
                line = part;
                used = widthOf(part);
              }
              start = end;
            }
          }
          previousHyphen = run.hyphen;
          occupied = true;
        }
        if (lines && count < cap) lines.push(line);
        count++;
      }
      if (!lines && upper > 0) {
        history ??= [];
        history[cursor] = lower;
        history[cursor + 1] = upper;
        history[cursor + 2] = previousCount;
        cursor = (cursor + 3) % 48;
      }
      lower = minimum;
      upper = maximum;
      previousCount = count;
      return count;
    }

    function layout(width: number, limit: WrapLimit = {}): WrappedText {
      const cap =
        limit.maxHeight !== undefined
          ? Math.floor(checked(limit.maxHeight) / lineHeight)
          : limit.maxLines === undefined
            ? Infinity
            : Math.floor(checked(limit.maxLines));
      const lines: string[] = [];
      const fullLineCount = flow(width, lines, cap);
      const truncated = fullLineCount > lines.length || (!width && !!source);
      if (truncated && lines.length) {
        const marker = limit.marker ?? "…";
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
