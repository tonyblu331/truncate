import * as core from "@tonybonet/truncate";
import { expect, test } from "vite-plus/test";
test("root exposes only the lightweight factories", () => {
  expect(Object.keys(core).sort()).toEqual(["createCut", "createFit", "createWrap"]);
  const fit = core.createFit((t) => t.length);
  expect(fit("abcdef", 4, { cut: "middle" })).toBe("ab…f");
  expect(core.createWrap((t) => t.length, { lineHeight: 16 }).height("one two", 3)).toBe(32);
});
