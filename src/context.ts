import { measureLineStats } from "@chenglou/pretext";
import { extractFontSize, parseCssWidth, resolveFont } from "./measurement.js";
import { extractExtras, prepSeg, type PretextExtras } from "./pretext-layout.js";
import type { MeasureOptions, TruncateOptions, TruncateResult } from "./types.js";

export type ResolveCtx = {
  font: string;
  maxWidth: number;
  ellipsis: string;
  extras: PretextExtras | undefined;
  originalLineCount: number;
  prepared: ReturnType<typeof prepSeg>;
};

export type BaseCtx = {
  font: string;
  maxWidth: number;
  extras: PretextExtras | undefined;
};

export function resolveBase(options: TruncateOptions | MeasureOptions): BaseCtx {
  const extras = extractExtras(options);
  const font = resolveFont(options);
  const maxWidth = parseCssWidth(options.maxWidth, extractFontSize(font), font);
  return { font, maxWidth, extras };
}

export function resolveOrEarly(
  text: string,
  options: TruncateOptions,
): { ctx: ResolveCtx } | { early: TruncateResult } {
  if (!text)
    return {
      early: { text: "", original: "", truncated: false, metrics: { originalLineCount: 0 } },
    };
  const { font, maxWidth, extras } = resolveBase(options);
  const ellipsis = options.ellipsis ?? "\u2026";
  if (maxWidth <= 0)
    return {
      early: { text: "", original: text, truncated: true, metrics: { originalLineCount: 0 } },
    };
  const prepared = prepSeg(text, font, extras);
  const { lineCount: originalLineCount, maxLineWidth } = measureLineStats(prepared, maxWidth);
  if (originalLineCount <= 1 && maxLineWidth <= maxWidth)
    return { early: { text, original: text, truncated: false, metrics: { originalLineCount } } };
  return { ctx: { font, maxWidth, ellipsis, extras, originalLineCount, prepared } };
}

export function result(
  original: string,
  text: string,
  ctx: ResolveCtx,
  truncated: boolean,
): TruncateResult {
  return { text, original, truncated, metrics: { originalLineCount: ctx.originalLineCount } };
}
