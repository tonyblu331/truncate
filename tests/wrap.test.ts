import { expect, test } from "vite-plus/test";
import { createWrap } from "../src/wrap.js";
const segmenter = new Intl.Segmenter();
const count = (text: string) => Array.from(segmenter.segment(text)).length;
const wrap = createWrap(count, { lineHeight: 12 });

test("height and line caps agree and expose the unclipped metrics", () => {
  const p = wrap.prepare("one two three four");
  expect(p.height(7)).toBe(36);
  const result = p.layout(7, { maxHeight: 25 });
  expect(result).toEqual(p.layout(7, { maxLines: 2 }));
  expect(result).toMatchObject({
    text: "one two\nthree…",
    height: 24,
    fullHeight: 36,
    lineCount: 2,
    fullLineCount: 3,
    truncated: true,
    overflow: false,
  });
  expect(p.layout(7, { maxHeight: 11 }).lines).toEqual([]);
  expect(p.layout(7, { maxLines: 0 }).truncated).toBe(true);
  expect(p.layout(7, { maxLines: 1, marker: ".." }).text).toBe("one t..");
});
test("normal and pre-line whitespace, blank lines, CRLF and no-break spaces", () => {
  const p = createWrap(count, { lineHeight: 10, whiteSpace: "pre-line" });
  expect(p.layout("a\r\n \n b  c\n", 20).lines).toEqual(["a", "", "b c"]);
  expect(p.height("\r", 1)).toBe(10);
  expect(wrap.layout("a\tb  c\n", 20).text).toBe("a b c");
  expect(wrap.layout("a b c", 3).text).toBe("a\nb c");
  expect(wrap.height("    ", 10)).toBe(0);
});
test("grapheme fallback and impossible boxes", () => {
  expect(wrap.layout("👩🏿‍🚀á🇩🇴abcd", 2).lines).toEqual(["👩🏿‍🚀á", "🇩🇴", "ab", "cd"]);
  expect(wrap.layout("abc", 1, { maxLines: 1, marker: ".." }).text).toBe("");
  expect(wrap.layout("abc", 0)).toMatchObject({ height: 0, truncated: true });
  expect(wrap.layout("👩🏿‍🚀", 0.5).overflow).toBe(true);
  expect(() => wrap.height("abc", NaN)).toThrow();
  expect(() => createWrap(count, { lineHeight: 0 })).toThrow();
});
test("prepared height reuses word advances and lets callers reset the cache", () => {
  let calls = 0;
  const api = createWrap(
    (t) => {
      calls++;
      return t.length;
    },
    { lineHeight: 10 },
  );
  const p = api.prepare("one two two one");
  const atPrepare = calls;
  expect(p.height(7)).toBe(20);
  expect(p.height(3)).toBe(40);
  expect(calls).toBe(atPrepare);
  api.clear();
  api.prepare("one");
  expect(calls).toBeGreaterThan(atPrepare);
});

test("discretionary hyphens only appear when the word breaks", () => {
  expect(wrap.layout("inter\u00adnational", 8).lines).toEqual(["inter-", "national"]);
  expect(wrap.layout("inter\u00adnational", 14).text).toBe("international");
});

test("height reuse across widths matches a fresh layout, including exact thresholds", () => {
  for (const text of [
    "one two three four",
    "👩🏿‍🚀á🇩🇴abcdefghi",
    "你好，世界！ 123",
    "inter\u00adnational",
    "x-y-a-long-long-token",
  ]) {
    const p = wrap.prepare(text);
    for (const w of [4, 5, 6, 7, 7.01, 6.99, 8, 9, 14, 2, 1, 0.5, 0, 12, 3, 2, 1]) {
      expect(p.height(w)).toBe(wrap.layout(text, w).fullHeight);
    }
  }
});

test("custom measurements retain exact thresholds and zero-width spaces", () => {
  const measure = (s: string) => s.replaceAll(" ", "").length;
  for (const textSpacingTrim of ["normal", "space-all"] as const) {
    const api = createWrap(measure, { lineHeight: 1, textSpacingTrim });
    const p = api.prepare("a B c");
    expect(p.layout(2).text).toBe("a B\nc");
    expect(p.height(1.99999)).toBe(3);
    expect(p.height(2)).toBe(2);
    expect(api.layout("字（全）", 3.99999).lines).toEqual(["字", "（全）"]);
  }
});

test("oversized words fit whole graphemes across doubling thresholds and cache eviction", () => {
  const text = "á👩🏾‍🚀".repeat(41);
  const p = wrap.prepare(text);
  for (let i = 0; i < 90; i++) {
    const width = 1 + ((i * 23) % 83);
    const expected = Math.ceil(82 / width);
    expect(p.height(width)).toBe(expected * 12);
    const result = p.layout(width);
    expect(result.fullLineCount).toBe(expected);
    expect(result.lines.join("")).toBe(text);
    expect(result.lines.slice(0, -1).every((line) => count(line) === width)).toBe(true);
  }
});

test("pre-line handles mixed separators and empty lines", () => {
  const api = createWrap(count, { lineHeight: 1, whiteSpace: "pre-line" });
  expect(api.layout("A\r\n\rB\fC\n\n", 10).lines).toEqual(["A", "", "B", "C", ""]);
  expect(api.height(" \t ", 10)).toBe(0);
});

test("height intervals include exact joins and exclude the next threshold", () => {
  const p = createWrap((s) => count(s) * 0.25, { lineHeight: 1.5 }).prepare("a b c");
  for (const [width, height] of [
    [0.75, 3],
    [1.25, 1.5],
    [0.749, 4.5],
    [1.249, 3],
    [0.75, 3],
  ] as const) {
    expect(p.height(width)).toBe(height);
    expect(p.layout(width, { maxLines: 1 }).fullHeight).toBe(height);
  }
});
