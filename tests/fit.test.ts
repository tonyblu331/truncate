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
