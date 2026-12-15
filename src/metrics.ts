export type Measure = (text: string) => number;
let segmenter: Intl.Segmenter | undefined;

export function measurer(font: string | Measure): Measure {
  if (typeof font === "function") return font;
  const ctx = (
    globalThis.OffscreenCanvas
      ? new OffscreenCanvas(1, 1)
      : globalThis.document?.createElement("canvas")
  )?.getContext("2d");
  if (!ctx) throw Error("No canvas");

  ctx.font = font;
  // Blink auto kerning skips space pairs that DOM text shapes together.
  if (/Chrom/.test(globalThis.navigator?.userAgent)) ctx.fontKerning = "normal";
  return (text) => ctx.measureText(text).width;
}

/** Skip segmentation for ASCII, except the two-code-unit CRLF grapheme. */
export function boundaries(text: string) {
  if (!/[\u0080-\uffff]|\r\n/.test(text)) return;
  segmenter ??= new Intl.Segmenter();
  return [...Array.from(segmenter.segment(text), (s) => s.index), text.length];
}
