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

The baseline is [master at 9753e49](https://github.com/tonyblu331/truncate/commit/9753e4970a5f1be798fec316298ced0295613122).
A seeded comparison against its packed JavaScript also passed 16,000
cases with a fractional measurement callback. It checks complete layout
objects, height cache hits, markers, pre-line breaks and single-line cuts.
This checks compatibility with the baseline independently of CSS accuracy.

Vite+ 1.10.0 packs the TypeScript sources. Rolldown 1.4.0 bundles and minifies
ES modules for the browser. Gzip level 9 includes imported code in each
independent measurement. The benchmark checks both the actual packed entry
and a named consumer import against a strict budget of 1,000 bytes.

| Entry                           | Candidate gzip bytes | Master gzip bytes |
| ------------------------------- | -------------------: | ----------------: |
| createCut                       |                  633 |               633 |
| createFit                       |                  987 |               988 |
| Entire fit entry                |                  998 |               999 |
| Wrap including height and clamp |                1,937 |             1,951 |
| Reveal                          |                  561 |               561 |
| Complete root                   |                2,546 |             2,572 |

The root saves 26 bytes and remains 546 bytes above the 2,000-byte target.
It includes all three factories, validation, Canvas fallback, segmentation
and caches. Reveal is separate in both builds.

Fit and wrap share the measurement adapter, grapheme boundaries and numeric bounds.
Height reads now check the cached intervals directly. Only misses and
explicit layout requests enter the builder. Each interval includes the
widest accepted advance and excludes the narrowest rejected one.
The CJK splitter uses the terminal grapheme boundary to flush the last
piece. The final slice cannot match a two-character exclusion.

Another experiment combined a token's width and its adjusted join width into
one maximum threshold. The two independent checks produced a smaller
bundle and avoided extra work on WebKit's mixed resize benchmark.

| Alternative source build                | Root gzip | Fit gzip |
| --------------------------------------- | --------: | -------: |
| Shared binary search for fit and clamp  |     2,568 |    1,015 |
| Shared grapheme slice and offset object |     2,569 |    1,019 |
| Reuse fit for forced end markers        |     2,558 |    1,043 |

These trials exceeded the standalone fit budget. Fit needs anchor windows
and a shaping lookahead. Clamp trims the line before adding a required
marker. The long-token loop brackets from the left to avoid measuring
half a long URL on every line. The three searches stay specialized.

Pretext 0.0.7 measures 15,396 bytes with all exports. It provides additional
features and is installed only in the private benchmark workspace.

## Historical investigation of where the 20 differences came from

Each build ran against the same browser DOM. The original grid covers 32
paragraphs at 41 widths per engine, from 64 to 384 CSS pixels in 8px steps.
The earlier baseline was [8a9f66c](https://github.com/tonyblu331/truncate/commit/8a9f66c5204219cb6ea0aa4726544ca4632591e0).

| Cases | Cause                                             | Finding                                                                                                                                                                                                                                      |
| ----: | ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|    13 | Chromium discretionary hyphens                    | The character after a break returned two range rectangles. The first covered the previous line's painted hyphen. The last covered the actual glyph. Using the union assigned that glyph to the wrong line. The earlier baseline was correct. |
|     2 | URL at 64px in Chromium and WebKit                | The browser accepted `ucts/very` at 64.015625px. The Canvas comparison now allows one layout unit.                                                                                                                                           |
|     1 | Chromium kerning at 96px                          | The isolated runs in `the AV files in` added up to 96.640625px. The shaped line measured 95.7578125px. Prepare measures the gap in context and discards it after a break.                                                                    |
|     1 | Chromium Hindi at 264px                           | The summed advance was 264.0078125px. The browser kept the last word on the line.                                                                                                                                                            |
|     3 | Chromium closing punctuation at 80, 192 and 384px | Blink can compress a closing bracket at a soft wrap. Repeating the bracket in context estimates the available reduction. The width is reclaimed only for a break.                                                                            |

The original score was 3,916/3,936. Correcting the range probe gives
**3,929/3,936 for the earlier baseline**, 3,689/3,936 for Pretext and 3,936/3,936
after the previous fixes. No test strings were removed.

## Expanded multiline results

The dense run includes every integer width in the same range, including
the original grid. These fixtures informed development. A perfect score
here does not guarantee parity on other text, fallback fonts or devices.
The DOM used 16px Arial, 22px line height, normal whitespace and
`overflow-wrap: break-word`. Heights come from element rectangles. Breaks
group graphemes by the last range fragment's vertical position, ignoring
collapsed whitespace and normalizing discretionary hyphens.

| Engine   | Candidate breaks | Master breaks | Pretext breaks | Candidate heights | Master heights | Pretext heights |
| -------- | ---------------: | ------------: | -------------: | ----------------: | -------------: | --------------: |
| Chromium |           10,272 |        10,272 |          9,663 |            10,272 |         10,272 |          10,148 |
| Firefox  |           10,272 |        10,272 |          9,391 |            10,272 |         10,272 |           9,985 |
| WebKit   |           10,272 |        10,272 |          9,781 |            10,272 |         10,272 |          10,174 |
| Total    |           30,816 |        30,816 |         28,835 |            30,816 |         30,816 |          30,307 |

The separate `textSpacingTrim: "space-all"` run also matched all 30,816
breaks and heights against the corresponding CSS. Both modes passed the
two-line height and truncation checks. These checks do not establish
pixel identity with CSS line-clamp.

A line that fits through CSS punctuation trimming may be wider when rendered
as preformatted text. Across the dense sweep the largest difference was
7.390625px. All such differences above 1/64px triggered `overflow`.
For fixed output use `"space-all"` and the matching CSS. The two-line
preformatted probe in that mode exceeded the box by 1/64px in 8 Chromium
and 41 WebKit cases. None exceeded that tolerance. Custom measurement
callbacks use strict comparisons.

## Timing

Each cell gives median milliseconds for **candidate / master / Pretext**
across three fresh pages per engine, alternating script order.
Each timing page uses only the two endpoint widths for the untimed DOM
checks. The dense parity sweep runs separately before those repeats. The clamp row compares the two Truncate builds.
Pretext does not provide the same marker-fitting operation.

| Workload                | Chromium 158.0.8127.0 |       Firefox 153.0 |        WebKit 26.5 |
| ----------------------- | --------------------: | ------------------: | -----------------: |
| Prepare and measure 250 |    1.57 / 1.50 / 7.48 | 1.33 / 1.17 / 10.50 | 1.33 / 1.33 / 8.17 |
| Latin resize 25,000     |    0.63 / 0.73 / 9.98 | 1.67 / 1.67 / 20.00 | 0.67 / 0.67 / 9.00 |
| Mixed resize 25,000     |    1.67 / 1.72 / 8.17 | 1.67 / 1.83 / 16.00 | 1.67 / 1.67 / 7.83 |
| Mixed jumps 25,000      |    5.17 / 5.25 / 8.30 | 2.67 / 3.00 / 16.00 | 4.33 / 4.67 / 8.17 |
| Two-line clamp 250      |           2.47 / 2.35 |         1.83 / 1.67 |        2.50 / 2.17 |

Prepared resize medians matched or improved on master on these pages.
Preparation took longer in Chromium and Firefox. Two-line clamping took
0.12 to 0.33 ms longer per 250 calls. On the dense page the clamp order
reversed in Chromium and tied in Firefox, while WebKit still took longer
(2.67 vs 2.00 ms). The results do not establish performance parity.

Each workload ran twice for warmup, then 14 times in rotating order.
Each sample averages three batches. Resizing reuses 250 prepared paragraphs
over 100 width queries each. Mixed workloads use all 32 fixtures. The jump workload
permutes widths. The other workloads use four Latin texts with numeric
suffixes. All caches were warm. Heap usage and first load were not measured.

Single-line timings below are candidate / master for 500 distinct filenames
at 155px with a middle cut. Two warmups preceded ten rotating samples,
each averaged over five batches.

| Engine   |   createFit |   createCut |
| -------- | ----------: | ----------: |
| Chromium | 1.65 / 1.73 | 1.60 / 1.62 |
| Firefox  | 7.20 / 7.30 | 7.10 / 7.00 |
| WebKit   | 1.00 / 1.00 | 1.00 / 1.00 |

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
DENSE=1 TIMING_REPEATS=3 pnpm bench
BASE_DIST=../master/dist node benchmarks/differential.mjs
```

ROLLDOWN, CHROMIUM_BIN, FIREFOX_BIN and WEBKIT_BIN select executables.
Set WRAP_ONLY=1 for multiline only. The default reference requires Git
history containing 9753e49. To use an independently built checkout, point
BASE_DIST to its dist directory, as in these runs. The differential script requires that directory. Font substitution can
affect results.
