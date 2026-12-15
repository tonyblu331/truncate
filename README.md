<p align="center">
  <img src="https://raw.githubusercontent.com/tonyblu331/truncate/master/assets/truncate-cover.jpg" alt="truncate: measured text truncation cover" width="100%" />
</p>

# Truncate

Fit a filename, keep a search match visible, or clamp a paragraph to a measured height.
The default API has **zero runtime dependencies**. It measures graphemes with Canvas or a width function you provide.

[Try the playground](https://tonyblu331.github.io/truncate/) · [API](#api) · [Migration](#upgrading-from-04) · [Benchmarks](benchmarks/RESULTS.md)

## Install

This README describes the next release on `master`. The published 0.4 API is documented in the [compatibility guide](docs/compat.md). The new imports below require a build from this branch until release.

```sh
npm install @tonybonet/truncate
```

Use a tree-shaking bundler to include only what you import. With Rolldown, `createCut` measures 627 bytes gzipped, `createFit` 986 bytes, and the complete root 2,574 bytes.
The focused `/fit` and `/wrap` entries also remain available. The DOM disclosure helper lives in `/reveal`.

## API

### Single-line fit

Use CSS ellipsis for visual clipping at the end of a label. Use `fit` when you need
a string, a middle cut, or a visible search match. Bind once per font.

```ts
import { createFit } from "@tonybonet/truncate";

const fit = createFit("16px Arial");
fit("production-archive-123-export-final.psd", 155, { cut: "middle" });
fit("production-archive-123-export-final.psd", 155, { keep: "123" });
fit("production-archive-123-export-final.psd", 155, { keep: [19, 22] });
```

Width is in pixels. Choose `cut` (end by default, start or middle) or `keep`
(first exact match, offset from either end, or a half-open grapheme range).
Negative offsets count from the end. A missing match uses an end cut.
Use `marker` for a custom ellipsis and `before`, `after` or `context` to cap context.
If the marked match is too wide it can itself be cut. A marker that cannot fit yields
an empty string when truncation is needed. Supply a width callback instead of
a font for custom shaping or server environments without Canvas.

This entry measures literal single-line strings, including spaces. It can cut
inside words. It returns only a string and imports no Pretext code. Use [the optional compatibility API](docs/compat.md) for pre-wrap, keep-all,
letter spacing, selected lines and range metrics. Measure again after font loads or
width changes. Canvas and CSS can differ with shaping, tracking and fallback fonts.
Binary search assumes increasing widths and may leave space with unusual kerning.

### Choosing a single-line entry

| Import                                        | Use case                                                                                                                                          |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `createCut` from `@tonybonet/truncate`        | Tree-shake away anchoring for start, middle or end cuts with a custom marker.                                                                     |
| `createFit` from `@tonybonet/truncate`        | Literal single-line measurements with ranges, offsets and targets.                                                                                |
| `createFit` from `@tonybonet/truncate/compat` | Preserve the original Pretext results with the same call shape. Pass a CSS font and optional defaults for whiteSpace, letterSpacing or wordBreak. |

Use the named functions in `/compat` for metrics and multiline results.
The two `createFit` functions deliberately differ on whitespace and wrapping.
The lightweight one treats each space as significant. Normalize tabs and
line breaks before measuring if the display collapses them. The compatibility
entry uses the original first-line break for end cuts.

[Cross-browser measurements and commands](benchmarks/RESULTS.md)

### Multiline and height

For fixed line heights, import `createWrap` directly. The entry has no Pretext
import. Bind a CSS font or a deterministic width callback to one wrapper.

```ts
import { createWrap } from "@tonybonet/truncate";

const wrap = createWrap("16px Inter", { lineHeight: 22 });
const description = "The last light disappears behind the hills.";
const height = wrap.height(description, 320);
const preview = wrap.layout(description, 320, { maxLines: 3 });

const paragraph = wrap.prepare(description);
const compact = paragraph.layout(240, { maxHeight: 60, marker: "…" });
const expandedHeight = paragraph.height(480);
```

- Width and height are CSS pixels. A 60px box fits two complete 22px lines.
  TypeScript rejects simultaneous `maxLines` and `maxHeight`. The single-line
  API also rejects `cut` combined with `keep` and context without an anchor.
- `text` joins the visible `lines` with newlines. Use `white-space: pre` to
  display the computed breaks. `height` and `lineCount` describe what is visible.
  `fullHeight` and `fullLineCount` describe unrestricted layout at that width.
  `truncated` indicates hidden content. `overflow` flags a measured visible
  line wider than the box, including an indivisible wide grapheme.
- `whiteSpace: "normal"` collapses spaces and breaks. `"pre-line"` preserves
  explicit line breaks while collapsing spaces. Long words break at grapheme
  boundaries. Use the `/compat` API for preserved spaces, explicit
  tracking, keep-all and selected source lines.
- Prepare once for repeated resize measurements. After fonts load or change,
  call `wrap.clear()` and prepare again. Each wrapper retains up to 512 short
  measurements. Repeated height calls can retain 16 prior width intervals per
  paragraph. Discard the paragraph to release those intervals.

The measured results cover a finite set of fonts, scripts and widths. For
mixed styles, automatic hyphenation, vertical writing or exact browser layout,
measure the rendered element. See the [benchmark details](benchmarks/RESULTS.md).

### Optional full-text disclosure

```html
<button type="button" id="details">Full filename</button>
<div hidden id="original">production-archive-123-export-final.psd</div>
```

```js
import { reveal } from "@tonybonet/truncate/reveal";
const dispose = reveal(document.querySelector("#details"), document.querySelector("#original"));
// Call dispose() on unmount.
```

Tap, click, Enter or Space toggles the region. Escape closes it. Swipe on the
button toward the reading direction to open and back to close. Vertical panning
and pinch zoom remain available. Keep the original in a separate selectable region.

## Upgrading from 0.4

This changes the root exports. To keep the original behavior, install the optional peer and move old named imports and types from the root, `/width`, `/range`, `/lines` and `/factory` to `/compat`.

```sh
npm install @chenglou/pretext@^0.0.7
```

```ts
import { createTruncator, truncateByLines, truncateByWidth } from "@tonybonet/truncate/compat";
```

To remove Pretext entirely, migrate by use case.

| Previous call                                         | Default API                                                                     |
| ----------------------------------------------------- | ------------------------------------------------------------------------------- |
| `truncateByWidth`, `truncateStart`, `truncateMiddle`  | `createCut(font)(text, width, { cut: "middle" })` with the desired cut          |
| `truncateAround`, `truncateAtOffset`, `truncateRange` | `createFit(font)(text, width, { keep: target })` with a string, number or range |
| `truncateByLines`, `measureHeight`                    | `createWrap(font, { lineHeight })` with `.layout()` or `.height()`              |

Single-line calls return strings. Rename `ellipsis` to `marker`. Keep [the compatibility API](docs/compat.md) for the original metrics, element bindings, CSS width units, selected lines and Pretext line breaking. Only `/compat` imports [Pretext](https://github.com/chenglou/pretext).

## License

MIT
