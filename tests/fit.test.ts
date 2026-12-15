import { expect, test } from "vite-plus/test";
import { createFit } from "../src/fit.js";

const segments = new Intl.Segmenter();
const count = (value: string) => Array.from(segments.segment(value)).length;
const fit = createFit(count);

test("single-line cuts preserve graphemes and respect the marker budget", () => {
  expect(fit("👩🏾‍💻abcdé", 3, { cut: "middle" })).toBe("👩🏾‍💻…é");
  expect(fit("abcdef", 4, { cut: "start" })).toBe("…def");
  expect(fit("abcdef", 4, { marker: ".." })).toBe("ab..");
  expect(fit("abcdef", 1, { marker: ".." })).toBe("");
  expect(fit("abcdef", 0)).toBe("");
  expect(fit("abcdef", 6)).toBe("abcdef");
});

test("targets, grapheme ranges, context caps and negative offsets", () => {
  const text = "abcXYZdef";
  expect(fit(text, 5, { keep: "XYZ" })).toBe("…XYZ…");
  expect(fit(text, 5, { keep: [6, 3] })).toBe("…XYZ…");
  expect(fit(text, 7, { keep: "XYZ", context: 0 })).toBe("…XYZ…");
  expect(fit(text, 4, { keep: -2 })).toBe(fit(text, 4, { keep: 7 }));
  expect(fit(text, 4, { keep: "unknown" })).toBe("abc…");
  for (let width = 0; width <= text.length; width++) {
    expect(count(fit(text, width, { keep: "XYZ" }))).toBeLessThanOrEqual(width);
  }
});

test("a removed marker can make a longer anchor cheaper", () => {
  const measure = (text: string) => text.length + 3 * (text.split("…").length - 1);
  const cut = createFit(measure);
  expect(cut("aXbcdefghi", 6, { keep: "X" })).toBe("aX…");
  expect(cut("abcdefghXi", 7, { keep: "X" })).toBe("…hXi");
  expect(cut("aXbcdefghi", 6, { keep: "X", before: 0 })).toBe("…");
});

test("search skips partial clusters and preserves CRLF", () => {
  expect(fit("👩‍💻abc👩def", 3, { keep: "👩" })).toBe("…👩…");
  expect(fit("a\r\nbcd", 3)).toBe("a\r\n…");
  expect(fit("👩‍💻abc", 2, { keep: "👩" })).toBe("👩‍💻…");
  expect(fit("abcdef", 2, { keep: [1, 4], marker: "" })).toBe("bd");
});

test("a joining glyph can shrink the previous candidate", () => {
  const shaped = createFit((s) => (s === "مرحبا…" ? 4 : count(s)));
  expect(shaped("مرحبا بالعالم", 4)).toBe("مرحبا…");
});
