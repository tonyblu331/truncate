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
    required: Math.max(0, rangeEnd - rangeStart),
    beforeLimit: resolveContextLimit(options.before, options.context, rangeStart),
    afterLimit: resolveContextLimit(options.after, options.context, length - rangeEnd),
  };
}

function resolveContextLimit(
  sideLimit: number | undefined,
  sharedLimit: number | undefined,
  max: number,
): number {
  if (sideLimit !== undefined) return clampInt(sideLimit, 0, max, max);
  if (sharedLimit !== undefined) return clampInt(sharedLimit, 0, max, max);
  return max;
}

export function distributeContextBudget(
  budget: number,
  beforeLimit: number,
  afterLimit: number,
): { before: number; after: number } {
  const after = Math.min(afterLimit, budget - Math.min(beforeLimit, Math.ceil(budget / 2)));
  return { before: Math.min(beforeLimit, budget - after), after };
}
