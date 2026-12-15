import { measureLineStats, prepare, prepareWithSegments } from "@chenglou/pretext";
import type { MeasureOptions, TruncateOptions, WhiteSpaceMode, WordBreakMode } from "./types.js";

export type PretextExtras = {
  wordBreak?: WordBreakMode;
  letterSpacing?: number;
  whiteSpace?: WhiteSpaceMode;
};

export function extractExtras(o: TruncateOptions | MeasureOptions): PretextExtras | undefined {
  const e: PretextExtras = {};
  if (o.wordBreak !== undefined) e.wordBreak = o.wordBreak;
  if (o.letterSpacing !== undefined) e.letterSpacing = o.letterSpacing;
  if (o.whiteSpace !== undefined) e.whiteSpace = o.whiteSpace;
  return Object.keys(e).length ? e : undefined;
}

export function prep(text: string, font: string, extras?: PretextExtras) {
  return prepare(text, font, extras as Parameters<typeof prepare>[2]);
}

export function prepSeg(text: string, font: string, extras?: PretextExtras) {
  return prepareWithSegments(text, font, extras as Parameters<typeof prepareWithSegments>[2]);
}

export function lineStats(text: string, font: string, maxWidth: number, extras?: PretextExtras) {
  return measureLineStats(prepSeg(text, font, extras), maxWidth);
}

export function fitsSingleLine(
  text: string,
  font: string,
  maxWidth: number,
  extras?: PretextExtras,
): boolean {
  if (!text) return true;
  const stats = lineStats(text, font, maxWidth, extras);
  return stats.lineCount <= 1 && stats.maxLineWidth <= maxWidth;
}

type CandidateFn = (graphemes: string[], total: number) => string;

export function narrowGraphemes(
  graphemes: string[],
  font: string,
  maxWidth: number,
  extras: PretextExtras | undefined,
  buildCandidate: CandidateFn,
  fallback: string,
): string {
  let winner: string | undefined;
  let lo = 0;
  let hi = graphemes.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const candidate = buildCandidate(graphemes, mid);
    if (fitsSingleLine(candidate, font, maxWidth, extras)) {
      winner = candidate;
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  if (winner !== undefined) return winner;
  const result = buildCandidate(graphemes, 0);
  return fitsSingleLine(result, font, maxWidth, extras)
    ? result
    : result !== fallback && fitsSingleLine(fallback, font, maxWidth, extras)
      ? fallback
      : "";
}
