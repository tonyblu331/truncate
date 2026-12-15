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

| Entry                           | Candidate gzip bytes | Master gzip bytes |
| ------------------------------- | -------------------: | ----------------: |
| createCut                       |                  633 |               627 |
| createFit                       |                  988 |               986 |
| Entire fit entry                |                  999 |               997 |
| Wrap including height and clamp |                1,951 |             1,943 |
| Reveal                          |                  561 |               561 |
| Complete root                   |                2,572 |             2,574 |

The full root misses the 2,000-byte target by 572 bytes. This includes all
three factories, the Canvas fallback, segmentation, measurement caches and
validation. The separate disclosure helper is excluded from both builds.
Sharing a search helper between marker clamping and fit made the standalone
fit bundle exceed its budget. The chosen build keeps separate search loops.

A diagnostic build replaced all word-internal break rules with space-only
splitting and measured 2,285 bytes. Removing the measurement and interval
caches as well took it to 2,108 bytes. Removing oversized-token splitting
on top of those cuts reached exactly 2,000 bytes. These cumulative edits
also eliminate dead branches during bundling. They illustrate the cost of
these features in this implementation. None of those edits shipped.

Pretext 0.0.7 measures 15,396 bytes with all exports. It provides additional
features and is installed only in the private benchmark workspace.

## Where the 20 differences came from

Each build ran against the same browser DOM. The original grid covers 32
paragraphs at 41 widths per engine, from 64 to 384 CSS pixels in 8px steps.
Master is [8a9f66c](https://github.com/tonyblu331/truncate/commit/8a9f66c5204219cb6ea0aa4726544ca4632591e0).

| Cases | Cause                                             | Finding                                                                                                                                                                                                                        |
| ----: | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
|    13 | Chromium discretionary hyphens                    | The character after a break returned two range rectangles. The first covered the previous line's painted hyphen. The last covered the actual glyph. Using the union assigned that glyph to the wrong line. Master was correct. |
|     2 | URL at 64px in Chromium and WebKit                | The browser accepted `ucts/very` at 64.015625px. The Canvas comparison now allows one layout unit.                                                                                                                             |
|     1 | Chromium kerning at 96px                          | The isolated runs in `the AV files in` added up to 96.640625px. The shaped line measured 95.7578125px. Prepare measures the gap in context and discards it after a break.                                                      |
|     1 | Chromium Hindi at 264px                           | The summed advance was 264.0078125px. The browser kept the last word on the line.                                                                                                                                              |
|     3 | Chromium closing punctuation at 80, 192 and 384px | Blink can compress a closing bracket at a soft wrap. Repeating the bracket in context estimates the available reduction. The width is reclaimed only for a break.                                                              |

The original score was 3,916/3,936. Correcting the range probe gives
**3,929/3,936 for unchanged master**, 3,689/3,936 for Pretext and 3,936/3,936
for this candidate. No test strings were removed.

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
| Chromium |           10,272 |        10,213 |          9,663 |            10,272 |         10,259 |          10,148 |
| Firefox  |           10,272 |        10,271 |          9,391 |            10,272 |         10,272 |           9,985 |
| WebKit   |           10,272 |        10,261 |          9,781 |            10,272 |         10,268 |          10,174 |
| Total    |           30,816 |        30,745 |         28,835 |            30,816 |         30,799 |          30,307 |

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
in the dense run. The clamp row compares the two Truncate builds.
Pretext does not provide the same marker-fitting operation.

| Workload                | Chromium 158.0.8127.0 |       Firefox 153.0 |        WebKit 26.5 |
| ----------------------- | --------------------: | ------------------: | -----------------: |
| Prepare and measure 250 |    1.33 / 1.47 / 8.72 |  1.67 / 1.67 / 9.00 | 1.33 / 2.33 / 7.33 |
| Latin resize 25,000     |    0.73 / 1.23 / 8.95 | 1.33 / 1.83 / 18.00 | 1.00 / 1.00 / 9.33 |
| Mixed resize 25,000     |    1.80 / 2.45 / 7.22 | 1.67 / 2.00 / 13.83 | 2.00 / 2.33 / 7.67 |
| Mixed jumps 25,000      |    5.15 / 6.63 / 7.70 | 3.00 / 3.33 / 16.33 | 5.33 / 6.17 / 8.00 |
| Two-line clamp 250      |           2.57 / 2.37 |         1.83 / 2.33 |        2.33 / 3.33 |

The height path checks cached intervals before entering the line builder.
On the original grid rerun, mixed resize took 1.85 / 2.87ms in Chromium,
1.67 / 2.33ms in Firefox and 2.00 / 1.67ms in WebKit. WebKit changed
order between runs. Chromium clamp did too, at 2.27 / 2.48ms.
The data does not establish a speedup in every workload.

Each workload ran twice for warmup, then 14 times in rotating order.
Each sample averages three batches. Resizing reuses 250 prepared paragraphs
over 100 widths. Mixed workloads use all 32 fixtures. The jump workload
permutes widths. The other workloads use four Latin texts with numeric
suffixes. All caches were warm. Heap usage and first load were not measured.

Single-line timings below are candidate / master for 500 distinct filenames
at 155px with a middle cut. Two warmups preceded ten rotating samples,
each averaged over five batches.

| Engine   |   createFit |   createCut |
| -------- | ----------: | ----------: |
| Chromium | 1.48 / 1.47 | 1.46 / 1.30 |
| Firefox  | 6.30 / 6.30 | 6.20 / 6.20 |
| WebKit   | 1.00 / 1.10 | 1.00 / 1.00 |

Chromium cut was slower in both grid runs. To isolate timing noise, a
follow-up repeated the single-line benchmark in six fresh Chromium pages
with alternating bundle order and 20 timed samples per page. Median cut
time was 1.235 / 1.210ms. Loading master twice as a control yielded
1.335 / 1.280ms. The observed difference is smaller than the control
spread, so treat the cut result as inconclusive.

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
DENSE=1 pnpm bench
```

ROLLDOWN, CHROMIUM_BIN, FIREFOX_BIN and WEBKIT_BIN select executables.
Set WRAP_ONLY=1 for multiline only. The default reference requires Git
history containing 8a9f66c. To use an independently built checkout, point
BASE_DIST to its dist directory, as in these runs. Font substitution can
affect results.
