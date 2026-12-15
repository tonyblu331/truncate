# Truncate cross-browser results

All measurements were made
in headless Linux browsers. Arial resolved to Liberation Sans. Results depend
on font fallback, engine version, and the machine. WebKit here is Playwright's
Linux build. Safari on Apple devices and physical touch hardware remain untested.

## Single-line correctness

All 9,396 cases matched the longest fitting candidate in the tested order.
Each engine tested nine strings, 87 widths from 1 to 259px and four modes
at 16px Arial. The corpus covers filenames, emoji, flags, combining marks,
Chinese, Arabic, Thai, kerning and repeated spaces.

The reference measures every candidate using a max-content span with
`white-space: pre`. Range tests start at [2, 5), expand alternately left
and right and shrink oversized targets in the middle. These tests check
literal strings. CSS whitespace collapsing and word wrapping can produce
different results. Non-monotonic shaping may still leave unused space.

## Build and size

Vite+ 1.10.0 packs the TypeScript sources. Rolldown 1.4.0 bundles and minifies
ES modules for the browser. Gzip level 9 includes imported code in each
independent measurement. The benchmark checks both the actual packed entry
and a named consumer import against a strict budget of 1,000 bytes.

| Entry                      | Gzip bytes |
| -------------------------- | ---------: |
| createCut                  |        627 |
| createFit                  |        986 |
| Entire fit entry           |        997 |
| Wrap with height and clamp |      1,943 |
| Reveal                     |        561 |
| Pretext 0.0.7, all exports |     15,396 |
| Complete root entry        |      2,574 |

Pretext 0.0.7 is installed only in the private benchmarks workspace.
The library and playground have no dependency on it. Sizes are measured
independently after bundling.

## Multiline correctness

Tested 32 paragraphs at 41 integer widths each, from 64 to 384px in steps of
8px. The second 16 paragraphs broaden coverage to include discretionary hyphens,
URLs, RTL, Indic, CJK punctuation, numbers, and more emoji. Data was used during
development. This is a regression suite, not a held-out estimate of accuracy.

The DOM reference uses 16px Arial, 22px line height, normal whitespace and
overflow-wrap break-word. Full height comes from the element rectangle. The
break check groups graphemes by the vertical coordinate of DOM Range boxes.
It ignores collapsed whitespace and normalizes discretionary hyphens. Results
compare unconstrained line breaks. The two-line check verifies height and
truncation status. It does not establish pixel identity with CSS line-clamp.

| Engine         | Heights wrap / Pretext | Breaks wrap / Pretext | Two-line height and status |
| -------------- | ---------------------: | --------------------: | -------------------------: |
| Chromium       |          1,312 / 1,299 |         1,293 / 1,227 |                      1,312 |
| Firefox        |          1,312 / 1,275 |         1,312 / 1,199 |                      1,312 |
| WebKit         |          1,312 / 1,301 |         1,311 / 1,251 |                      1,312 |
| Total of 3,936 |          3,936 / 3,875 |         3,916 / 3,677 |                      3,936 |

Chromium's 19 break differences include 13 discretionary-hyphen cases.
The rest involve a URL, kerning, Indic shaping and Japanese punctuation.
WebKit differed on one narrow URL. In 33 WebKit cases, the separate
max-content probe exceeded the requested width by 1/64px. This is reported
as raw overflow and allowed in the benchmark at that precision. No larger
excess occurred. Firefox and Chromium had zero such cases.

The implementation borrows Pretext's prepare-once design. It measures runs,
then reuses line counts across the interval where all measured comparisons
remain true or false. No Pretext code is shipped in fit or wrap. A custom
measurer must be deterministic. Reprepare paragraphs after font changes.
Browser engine heuristics can drift. Pretext's rich inline layout, pre-wrap,
letter spacing, keep-all and selected-line behavior are outside
the lightweight API.

## Timing

Median milliseconds from headless runs. Each pair is Truncate / Pretext.
Preparation includes height. The resize tests reuse 250 prepared paragraphs
over 100 widths per run. The mixed set uses all 32 fixtures. The jump test
permutes the widths instead of stepping by one pixel. Preparation, Latin
resize and clamping use four repeated Latin texts with numeric suffixes.
Measurements use two warmups and seven timed rounds with rotating order.
Caches are warm. Heap use, first load and physical mobile devices were not
measured. Pretext provides the baseline for preparation and resizing.

| Workload                |  Chromium | Firefox | WebKit |
| ----------------------- | --------: | ------: | -----: |
| Prepare and measure 250 | 1.5 / 6.9 |   2 / 9 |  3 / 9 |
| Latin resize 25,000     | 1.2 / 9.3 |  2 / 18 |  2 / 9 |
| Mixed resize 25,000     | 2.5 / 7.2 |  2 / 14 |  3 / 7 |
| Mixed jumps 25,000      | 6.3 / 7.8 |  4 / 15 |  6 / 8 |

Truncate timings in milliseconds. Single-line tests use 500 distinct
filenames at 155px, a middle cut, two warmups and ten alternating rounds.
Clamping uses 250 paragraphs with a two-line limit.

| Engine                | createFit | createCut | Clamp |
| --------------------- | --------: | --------: | ----: |
| Chromium 158.0.8127.0 |      3.55 |         3 |   2.5 |
| Firefox 153.0         |         7 |         7 |     3 |
| WebKit 26.5           |         1 |       1.5 |     4 |

Disclosure checks passed for tap, Enter, Space, Escape, both swipe directions
and cleanup. Synthetic swipe events stub pointer capture. OS gesture arbitration
and physical touch devices remain untested.

## Reproduce

Use Python Playwright 1.62.0.
Run from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm check
pnpm test
pnpm test:types:no-dom
pnpm test:package
python -m playwright install chromium firefox webkit
pnpm bench
```

ROLLDOWN, CHROMIUM_BIN, FIREFOX_BIN and WEBKIT_BIN select executables.
Set
WRAP_ONLY=1 for the multiline run. Font substitution can affect results.
