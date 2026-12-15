export * from "./truncate.js";
import type { FitOptions } from "./fit.js";
import type { TruncateOptions } from "./types.js";
import { truncateAround, truncateAtOffset, truncateRange } from "./range.js";
import { truncateByWidth, truncateMiddle, truncateStart } from "./width.js";

export type { FitOptions } from "./fit.js";

/** The fit call shape with the original Pretext line-breaking and marker semantics. */
export function createFit(
  font: string,
  defaults: Pick<TruncateOptions, "whiteSpace" | "wordBreak" | "letterSpacing"> = {},
) {
  return (text: string, maxWidth: number, options: FitOptions = {}) => {
    const { marker: ellipsis, keep, cut, before, after, context } = options;
    const args = { ...defaults, font, maxWidth, ellipsis, before, after, context };
    if (typeof keep === "string") return truncateAround(text, { ...args, target: keep }).text;
    if (typeof keep === "number") return truncateAtOffset(text, { ...args, offset: keep }).text;
    if (keep) return truncateRange(text, { ...args, start: keep[0], end: keep[1] }).text;
    if (cut === "middle") return truncateMiddle(text, args).text;
    if (cut === "start") return truncateStart(text, args).text;
    return truncateByWidth(text, args).text;
  };
}
