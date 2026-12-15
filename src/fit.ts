import { distributeContextBudget, resolveAnchoredRange } from "./budget.js";
import { findTargetInGraphemes, toGraphemes } from "./text.js";

export type FitOptions = {
  marker?: string;
  context?: number;
  before?: number;
  after?: number;
} & (
  | { cut?: "start" | "middle" | "end"; keep?: never }
  | { keep: string | number | readonly [number, number]; cut?: never }
);

export type Measure = (text: string) => number;

/** Bind a pixel measurer once. Pass a CSS canvas font or a custom width function. */
export function createFit(font: string | Measure) {
  if (typeof font === "function") return bindMeasure(font);
  const canvas = typeof OffscreenCanvas === "function"
    ? new OffscreenCanvas(1, 1)
    : typeof document !== "undefined" ? document.createElement("canvas") : null;
  const ctx = canvas?.getContext("2d");
  if (!ctx || !("measureText" in ctx)) throw new Error("Pass a measure function when Canvas is unavailable");
  ctx.font = font;
  return bindMeasure((text) => ctx.measureText(text).width);
}

function bindMeasure(measure: Measure) {
  return function fit(text: string, width: number, options: FitOptions = {}): string {
    if (!(width > 0) || !text) return "";
    if (measure(text) <= width) return text;

    const { marker = "…", keep, cut = "end" } = options;
    if (measure(marker) > width) return "";
    const gs = toGraphemes(text);
    const n = gs.length;
    // Slice the source at grapheme boundaries without rejoining arrays per probe.
    const offsets = [0];
    for (const g of gs) offsets.push(offsets[offsets.length - 1]! + g.length);
    const part = (a: number, b: number) => text.slice(offsets[a], offsets[b]);

    function search(high: number, build: (count: number) => string, best = marker) {
      let low = 0;
      while (low < high) {
        const mid = Math.ceil((low + high) / 2);
        const value = build(mid);
        if (measure(value) <= width) {
          low = mid;
          best = value;
        } else high = mid - 1;
      }
      return best;
    }

    let span: readonly [number, number] | undefined;
    if (typeof keep === "string" && keep) {
      const needle = toGraphemes(keep);
      const index = findTargetInGraphemes(gs, needle);
      if (index >= 0) span = [index, index + needle.length];
    } else if (typeof keep === "number") {
      const i = keep < 0 ? n + keep : keep;
      span = [i, i];
    } else if (typeof keep === "object") span = keep;

    if (span) {
      const { start, end, beforeLimit, afterLimit } = resolveAnchoredRange(n, {
        ...options, start: span[0], end: span[1],
      });
      const windowAt = (count: number) => {
        const { before, after } = distributeContextBudget(count, beforeLimit, afterLimit);
        const a = start - before;
        const b = end + after;
        return (a ? marker : "") + part(a, b) + (b < n ? marker : "");
      };
      const required = windowAt(0);
      if (measure(required) <= width) {
        return search(beforeLimit + afterLimit, windowAt, required);
      }
      return search(Math.max(0, end - start - 1), (k) =>
        marker + part(start, start + Math.ceil(k / 2)) + marker +
        part(end - Math.floor(k / 2), end) + marker);
    }

    return search(n - 1, (k) => {
      if (cut === "start") return marker + part(n - k, n);
      if (cut === "middle") return part(0, Math.ceil(k / 2)) + marker + part(n - Math.floor(k / 2), n);
      return part(0, k) + marker;
    });
  };
}
