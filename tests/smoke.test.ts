import * as core from "@tonybonet/truncate";
import { expect, test } from "vite-plus/test";
import { packageApi, FONT } from "./helpers.ts";
test("package export surface: exposes truncateRange from /compat", () => {
  expect(typeof packageApi.truncateRange).toBe("function");
  const r = packageApi.truncateRange("alpha beta gamma delta", {
    font: FONT,
    maxWidth: 140,
    start: 11,
    end: 16,
  });
  expect(r.text).toContain("gamma");
  expect(r.metrics.rangePreserved).toBe(true);
});

test("root exposes only the lightweight factories", () => {
  expect(Object.keys(core).sort()).toEqual(["createCut", "createFit", "createWrap"]);
  const fit = core.createFit((t) => t.length);
  expect(fit("abcdef", 4, { cut: "middle" })).toBe("ab…f");
  expect(core.createWrap((t) => t.length, { lineHeight: 16 }).height("one two", 3)).toBe(32);
});
