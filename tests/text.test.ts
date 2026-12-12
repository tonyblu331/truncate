import { expect, test } from "vite-plus/test";
import { findTargetInGraphemes as find, toGraphemes } from "../src/text.ts";

test("matches overlapping grapheme prefixes without splitting emoji", () => {
  const text = toGraphemes("👩‍💻abababac");
  expect(find(text, toGraphemes("ababac"))).toBe(3);
  expect(find(text, ["👩"])).toBe(-1);
  expect(find(text, [])).toBe(-1);
  expect(find(Array(20000).fill("a"), [...Array(2000).fill("a"), "b"])).toBe(-1);
});
