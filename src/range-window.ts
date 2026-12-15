import { result, type ResolveCtx } from "./context.js";
import { fitsSingleLine, narrowGraphemes } from "./pretext-layout.js";
export { distributeContextBudget, resolveAnchoredRange, type AnchoredRange } from "./budget.js";
import type { TruncateResult } from "./types.js";

export function anchoredCandidate(
  gs: string[],
  start: number,
  end: number,
  before: number,
  after: number,
  ellipsis: string,
): string {
  const front = start - before > 0;
  const back = end + after < gs.length;
  let c = "";
  if (front) c += ellipsis;
  c += gs.slice(start - before, end + after).join("");
  if (back) c += ellipsis;
  return c;
}

export function squeezeOversizedTarget(
  text: string,
  ctx: ResolveCtx,
  target: string[],
): TruncateResult {
  const visibleTarget = narrowGraphemes(
    target,
    ctx.font,
    ctx.maxWidth,
    ctx.extras,
    (gs, total) => {
      const prefixLen = Math.ceil(total / 2);
      const suffixLen = Math.floor(total / 2);
      return (
        ctx.ellipsis +
        gs.slice(0, prefixLen).join("") +
        ctx.ellipsis +
        gs.slice(gs.length - suffixLen).join("") +
        ctx.ellipsis
      );
    },
    ctx.ellipsis,
  );
  return {
    text: visibleTarget,
    original: text,
    truncated: true,
    metrics: { originalLineCount: ctx.originalLineCount, rangePreserved: false },
  };
}

export function resultIfFits(
  text: string,
  candidate: string,
  ctx: ResolveCtx,
): TruncateResult | null {
  return fitsSingleLine(candidate, ctx.font, ctx.maxWidth, ctx.extras)
    ? result(text, candidate, ctx, candidate !== text)
    : null;
}

export function resultWithRange(
  text: string,
  visible: string,
  ctx: ResolveCtx,
  rangePreserved: boolean,
): TruncateResult {
  return {
    text: visible,
    original: text,
    truncated: true,
    metrics: { originalLineCount: ctx.originalLineCount, rangePreserved },
  };
}
