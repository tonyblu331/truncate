// Compare complete return values, including cached calls and fields the DOM cannot verify.
import { deepStrictEqual, strictEqual } from "node:assert";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import * as current from "../dist/index.mjs";

if (!process.env.BASE_DIST) throw Error("Set BASE_DIST to the baseline dist directory");
const baseline = await import(pathToFileURL(resolve(process.env.BASE_DIST, "index.mjs")).href);
let seed = 9753;
function pick(items) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return items[Math.floor((seed / 2 ** 32) * items.length)];
}
const tokens = [
  "a",
  "AV",
  "12.3",
  "\t",
  "\r\n",
  "\r",
  "\n",
  "\f",
  " ",
  "\u00a0",
  "a\u00adb",
  "x\u200by",
  "a-b/",
  "🚀",
  "👨‍👩‍👧",
  "e\u0301",
  "العربية",
  "ไทย",
  "「東京」",
  "。」",
  "x".repeat(150),
];
const measure = (text) =>
  Array.from(text).reduce((width, c) => width + (c === " " ? 0.25 : 0.75), 0);
const fit = current.createFit(measure);
const reference = baseline.createFit(measure);
let cases = 0;
for (const whiteSpace of ["normal", "pre-line"]) {
  const options = { whiteSpace, lineHeight: 1.25 };
  const api = current.createWrap(measure, options);
  const master = baseline.createWrap(measure, options);
  for (let i = 0; i < 250; i++) {
    const text = Array.from({ length: 10 }, () => pick(tokens)).join("");
    const a = api.prepare(text);
    const b = master.prepare(text);
    for (let j = 0; j < 32; j++) {
      const width = pick([0, 0.74, 0.75, 1, 2.25, 3, 4.5, 5, 8.5, 12, 32, 64, 128]);
      const marker = pick(["", "…", "..", "→"]);
      const limit = {
        marker,
        ...pick([{}, { maxHeight: 0 }, { maxHeight: 2.5 }, { maxLines: 1 }, { maxLines: 4 }]),
      };
      const mode = {
        marker,
        ...pick([
          { cut: "start" },
          { cut: "middle" },
          { cut: "end" },
          { keep: -3 },
          { keep: "AV", context: 2 },
          { keep: [1, 5], before: 1 },
        ]),
      };
      const label = JSON.stringify({ text, width, limit, mode, whiteSpace });
      strictEqual(a.height(width), b.height(width), label);
      const layout = a.layout(width, limit);
      deepStrictEqual(layout, b.layout(width, limit), label);
      strictEqual(a.height(width), layout.fullHeight, label);
      strictEqual(fit(text, width, mode), reference(text, width, mode), label);
      cases++;
    }
  }
}
console.log(cases, "differential cases passed");
