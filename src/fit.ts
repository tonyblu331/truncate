import { measurer, boundaries, type Measure } from "./metrics.js";
export type { Measure } from "./metrics.js";

/** Zero-based grapheme indices. The end is exclusive. */
export type GraphemeRange = readonly [start: number, end: number];
export type CutOptions = {
  marker?: string;
  cut?: "start" | "middle" | "end";
  keep?: never;
  context?: never;
  before?: never;
  after?: never;
};
export type KeepOptions = {
  marker?: string;
  cut?: never;
  /** First whole match, signed grapheme offset or half-open grapheme range. */
  keep: string | number | GraphemeRange;
  /** Maximum surrounding graphemes per side. Side-specific values win. */
  context?: number;
  before?: number;
  after?: number;
};
export type FitOptions = CutOptions | KeepOptions;
export type Fit = (text: string, width: number, options?: FitOptions) => string;
export type Cut = (text: string, width: number, options?: CutOptions) => string;

type Search = (high: number, build: (count: number) => string, low?: number) => string | undefined;
type Slice = (start: number, end: number) => string;

function bind(font: string | Measure, anchor?: typeof anchored): Fit {
  const measure = measurer(font);
  return (text, width, options = {}) => {
    if (!(width > 0)) return "";
    const fits = (s: string) => measure(s) <= width;
    if (!text || fits(text)) return text;
    const { marker = "…", cut } = options;
    const offsets = boundaries(text);
    const n = offsets ? offsets.length - 1 : text.length;
    const part: Slice = (a, b) => text.slice(offsets?.[a] ?? a, offsets?.[b] ?? b);
    const search: Search = (limit, build, low: number = 1) => {
      let high = limit,
        best;
      while (low <= high) {
        const mid = (low + high) >>> 1;
        const value = build(mid);
        if (fits(value)) {
          low = mid + 1;
          best = value;
        } else high = mid - 1;
      }
      // Arabic joining can shrink a longer string after the first rejection.
      if (offsets)
        for (let i = Math.min(limit, low + 2); i > low; i--) {
          const value = build(i);
          if (fits(value)) return value;
        }
      return best;
    };
    const basic = () =>
      search(n - 1, (k) => {
        const left = cut === "middle" ? (k + 1) >> 1 : cut === "start" ? 0 : k;
        return part(0, left) + marker + part(n - k + left, n);
      });
    const result =
      anchor && options.keep != null
        ? anchor(text, offsets, n, options, marker, part, search, basic)
        : basic();
    return result ?? (fits(marker) ? marker : "");
  };
}

function anchored(
  text: string,
  offsets: number[] | undefined,
  n: number,
  { keep, context, before = context, after = context }: KeepOptions,
  marker: string,
  part: Slice,
  search: Search,
  basic: () => string | undefined,
) {
  if (typeof keep === "string") {
    const index: number[] = [];
    offsets?.forEach((offset, i) => (index[offset] = i));
    for (let i = text.indexOf(keep); ; i = text.indexOf(keep, i + 1)) {
      if (!keep || i < 0) return basic();
      const j = i + keep.length;
      if (!offsets) {
        keep = [i, j];
        break;
      }
      if (i in index && j in index) {
        keep = [index[i]!, index[j]!];
        break;
      }
    }
  }
  if (typeof keep === "number") {
    if (keep < 0) keep += n;
    keep = [keep, keep];
  }
  const { min, max } = Math;
  const clamp = (x: number | undefined, limit: number, fallback = limit) =>
    Number.isFinite(x) ? max(0, min(limit, x!)) | 0 : fallback;
  let a = clamp(keep[0], n, 0),
    b = clamp(keep[1], n, a);
  if (b < a) [a, b] = [b, a];
  const l = clamp(before, a),
    r = clamp(after, n - b),
    limit = l + r;
  const windowAt = (k: number) => {
    const right = min(r, max(k - l, k >> 1));
    const from = a - k + right,
      to = b + right;
    return (from ? marker : "") + part(from, to) + (to < n ? marker : "");
  };
  // Split the search where reaching an edge removes a marker.
  const edge = min(
    a && a === l ? min(limit, 2 * l - 1) : limit + 1,
    r && r === n - b ? min(limit, 2 * r) : limit + 1,
  );
  return (
    search(limit, windowAt, edge) ??
    search(edge - 1, windowAt, 0) ??
    search(
      b - a - 1,
      (k) => marker + part(a, a + ((k + 1) >> 1)) + marker + part(b - (k >> 1), b) + marker,
    )
  );
}

/** Bind once per font. Width is in pixels. */
export function createFit(font: string | Measure): Fit {
  return bind(font, anchored);
}
/** Tree-shakable start, middle and end cuts. */
export function createCut(font: string | Measure): Cut {
  return bind(font);
}
