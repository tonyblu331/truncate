import { createFit, createCut, type GraphemeRange, type FitOptions } from "../dist/index.mjs";
import { createWrap, type WrappedText } from "../dist/index.mjs";
const fit = createFit("16px Arial");
const range = [2, 5] as const satisfies GraphemeRange;
const options = { keep: range, before: 4 } satisfies FitOptions;
fit("abcdef", 120, options);
const p = createWrap("16px Arial", { lineHeight: 20 }).prepare("abc");
const result: WrappedText = p.layout(100, { maxHeight: 40 });
p.height(result.height);
// @ts-expect-error A slice cannot also be anchored.
fit("abc", 30, { keep: range, cut: "start" });
// @ts-expect-error Context only applies to anchored cuts.
fit("abc", 30, { before: 1 });
// @ts-expect-error Range needs an exclusive end.
fit("abc", 30, { keep: [1] });
// @ts-expect-error Choose one budget.
p.layout(20, { maxLines: 1, maxHeight: 10 });
// @ts-expect-error The minimal entry excludes search.
createCut("16px Arial")("abc", 20, { keep: "a" });
createWrap("16px Arial", { lineHeight: 20, textSpacingTrim: "space-all" });
// @ts-expect-error Only the two supported CSS modes may be requested.
createWrap("16px Arial", { lineHeight: 20, textSpacingTrim: "auto" });
