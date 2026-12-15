import { distributeContextBudget, resolveAnchoredRange } from "./budget.js";

type CutOptions = { marker?: string; cut?: "start" | "middle" | "end"; keep?: never };
export type FitOptions = {
  marker?: string;
  context?: number;
  before?: number;
  after?: number;
} & (
  | CutOptions
  | {
      keep: string | number | readonly [number, number];
      cut?: never;
    }
);
export type Measure = (text: string) => number;
let segmenter: Intl.Segmenter | undefined;

function measurer(font: string | Measure): Measure {
  if (typeof font === "function") return font;
  const canvas =
    typeof OffscreenCanvas === "function"
      ? new OffscreenCanvas(1, 1)
      : typeof document !== "undefined"
        ? document.createElement("canvas")
        : null;
  const ctx = canvas?.getContext("2d");
  if (!ctx || !("measureText" in ctx)) throw new Error("Provide a width function");
  ctx.font = font;
  // Blink auto kerning skips space pairs that DOM text shapes together.
  if (/Chrom(e|ium)\//.test(globalThis.navigator?.userAgent)) ctx.fontKerning = "normal";
  return (text) => ctx.measureText(text).width;
}

/** Skip segmentation for ASCII, except the two-code-unit CRLF grapheme. */
function boundaries(text: string) {
  if (!/[\u0080-\uffff]|\r\n/.test(text)) return;
  segmenter ??= new Intl.Segmenter();
  const offsets = Array.from(segmenter.segment(text), (s) => s.index);
  offsets.push(text.length);
  return offsets;
}

type Search = (high: number, build: (count: number) => string, low?: number) => string | undefined;
type Slice = (start: number, end: number) => string;

function bind(measure: Measure, anchor?: typeof anchored) {
  return (text: string, width: number, options: FitOptions = {}): string => {
    if (!(width > 0) || !text) return "";
    if (measure(text) <= width) return text;
    const { marker = "…", cut } = options;
    const offsets = boundaries(text);
    const n = offsets ? offsets.length - 1 : text.length;
    const part: Slice = (a, b) => (offsets ? text.slice(offsets[a], offsets[b]) : text.slice(a, b));
    const search: Search = (high, build, low = 1) => {
      let best;
      const limit = high;
      while (low <= high) {
        const mid = Math.floor((low + high) / 2);
        const value = build(mid);
        if (measure(value) <= width) {
          low = mid + 1;
          best = value;
        } else high = mid - 1;
      }
      // Joining can shrink a candidate after a failed probe. Recheck the
      // next two longer lengths beyond the first rejection on shaped text.
      if (offsets) {
        for (let i = Math.min(limit, low + 2); i > low; i--) {
          const value = build(i);
          if (measure(value) <= width) return value;
        }
      }
      return best;
    };
    const basic = () =>
      search(n - 1, (k) => {
        if (cut === "start") return marker + part(n - k, n);
        if (cut === "middle")
          return part(0, Math.ceil(k / 2)) + marker + part(n - Math.floor(k / 2), n);
        return part(0, k) + marker;
      });
    const result =
      anchor && options.keep !== undefined
        ? anchor(text, offsets, n, options, marker, part, search, basic)
        : basic();
    return result ?? (measure(marker) <= width ? marker : "");
  };
}

function anchored(
  text: string,
  offsets: number[] | undefined,
  n: number,
  options: Extract<FitOptions, { keep: unknown }>,
  marker: string,
  part: Slice,
  search: Search,
  basic: () => string | undefined,
) {
  const { keep } = options;
  let span: readonly [number, number] | undefined;
  if (typeof keep === "string") {
    if (!keep) return basic();
    // Reject partial clusters and keep looking for a whole match.
    let a = 0,
      b = 0;
    for (let i = text.indexOf(keep); i >= 0; i = text.indexOf(keep, i + 1)) {
      const j = i + keep.length;
      if (!offsets) {
        span = [i, j];
        break;
      }
      while (offsets[a]! < i) a++;
      while (offsets[b]! < j) b++;
      if (offsets[a] === i && offsets[b] === j) {
        span = [a, b];
        break;
      }
    }
    if (!span) return basic();
  } else if (typeof keep === "number") {
    const i = keep < 0 ? n + keep : keep;
    span = [i, i];
  } else span = keep;

  const { start, end, beforeLimit, afterLimit } = resolveAnchoredRange(n, {
    ...options,
    start: span[0],
    end: span[1],
  });
  const windowAt = (count: number) => {
    const { before, after } = distributeContextBudget(count, beforeLimit, afterLimit);
    const a = start - before,
      b = end + after;
    return (a ? marker : "") + part(a, b) + (b < n ? marker : "");
  };
  // Reaching either edge drops a marker and can make a longer window narrower.
  // Probe that interval separately. The second edge yields the rejected original.
  const limit = beforeLimit + afterLimit;
  const edge = Math.min(
    start && start === beforeLimit ? start + Math.min(start - 1, afterLimit) : Infinity,
    end < n && n - end === afterLimit ? afterLimit + Math.min(afterLimit, beforeLimit) : Infinity,
  );
  return (
    search(limit, windowAt, edge) ??
    search(Math.min(limit, edge - 1), windowAt, 0) ??
    search(
      end - start - 1,
      (k) =>
        marker +
        part(start, start + Math.ceil(k / 2)) +
        marker +
        part(end - Math.floor(k / 2), end) +
        marker,
    )
  );
}

/** Single-line fit, including target, offset and range anchoring. */
export function createFit(font: string | Measure) {
  return bind(measurer(font), anchored);
}

/** Smaller entry for start, middle and end cuts alone. */
export function createCut(
  font: string | Measure,
): (text: string, width: number, options?: CutOptions) => string {
  return bind(measurer(font));
}
