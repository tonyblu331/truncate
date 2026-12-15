import { clampInt } from "./text.js";
import type { TruncateOptions } from "./types.js";

export type AnchoredRange = {
  start: number;
  end: number;
  required: number;
  beforeLimit: number;
  afterLimit: number;
};

export function resolveAnchoredRange(
  length: number,
  options: Pick<TruncateOptions, "before" | "after" | "context"> & { start: number; end: number },
): AnchoredRange {
  const start = clampInt(options.start, 0, length, 0);
  const end = clampInt(options.end, 0, length, start);
  const rangeStart = Math.min(start, end);
  const rangeEnd = Math.max(start, end);
  return {
    start: rangeStart,
    end: rangeEnd,
    required: rangeEnd - rangeStart,
    beforeLimit: clampInt(options.before ?? options.context, 0, rangeStart, rangeStart),
    afterLimit: clampInt(options.after ?? options.context, 0, length - rangeEnd, length - rangeEnd),
  };
}

export function distributeContextBudget(
  budget: number,
  beforeLimit: number,
  afterLimit: number,
): { before: number; after: number } {
  const after = Math.min(afterLimit, budget - Math.min(beforeLimit, Math.ceil(budget / 2)));
  return { before: Math.min(beforeLimit, budget - after), after };
}
