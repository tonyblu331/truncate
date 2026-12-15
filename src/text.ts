let segmenter: Intl.Segmenter | null = null;

export function toGraphemes(text: string): string[] {
  // CRLF is the only multi-code-unit grapheme in ASCII.
  if (!/[\u0080-\uffff]|\r\n/.test(text)) return text.split("");
  segmenter ??= new Intl.Segmenter();
  return Array.from(segmenter.segment(text), (s) => s.segment);
}

export function clampInt(
  value: number | undefined,
  min: number,
  max: number,
  fallback: number,
): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.trunc(value)));
}

export function findTargetInGraphemes(haystack: string[], needle: string[]): number {
  if (needle.length === 0 || needle.length > haystack.length) return -1;
  if (needle.length === 1) return haystack.indexOf(needle[0]!);

  // KMP keeps repeated prefixes linear without joining or splitting graphemes.
  const prefix = new Uint32Array(needle.length);
  for (let i = 1, j = 0; i < needle.length; i++) {
    while (j && needle[i] !== needle[j]) j = prefix[j - 1]!;
    if (needle[i] === needle[j]) j++;
    prefix[i] = j;
  }
  for (let i = 0, j = 0; i < haystack.length; i++) {
    while (j && haystack[i] !== needle[j]) j = prefix[j - 1]!;
    if (haystack[i] === needle[j]) j++;
    if (j === needle.length) return i + 1 - j;
  }
  return -1;
}
