// Browser globals are isolated builds injected by parity.py. No runtime dependency.
async function runParity() {
  await document.fonts.ready;
  const font = "16px Arial",
    f = fit.createFit(font);
  const texts = [
    "Antonio-Bonet-2026-archive.psd",
    "👩🏾‍💻-café-export-final.pdf",
    "你好世界文件夹测试示例文档",
    "مرحبا بالعالم اليوم",
    "error code 402 in module test",
    "office AVATAR difficult kerning",
    "🇩🇴🇪🇸🇹🇭-airport-map.zip",
    "ภาษาไทยทดสอบระบบ",
    "test   spaces   now",
  ];
  const modes = [
    ["truncateMiddle", { cut: "middle" }],
    ["truncateStart", { cut: "start" }],
    ["truncateByWidth", {}],
    ["truncateRange", { keep: [2, 5] }],
  ];
  const span = document.body.appendChild(document.createElement("span"));
  span.style.cssText = "display:inline-block;width:max-content;font:16px Arial";
  const widths = new Map();
  function measure(text) {
    if (!widths.has(text)) {
      span.textContent = text;
      span.style.whiteSpace = "pre";
      const pre = span.getBoundingClientRect().width;
      span.style.whiteSpace = "nowrap";
      widths.set(text, [pre, span.getBoundingClientRect().width]);
    }
    return widths.get(text);
  }
  // Enumerate all legal candidates, longest first, independent of binary search.
  function candidates(g, o) {
    const n = g.length,
      slice = (a, b) => g.slice(a, b).join("");
    const values = [slice(0)];
    if (o.keep) {
      let [a, b] = o.keep;
      const ranges = [];
      let left = true;
      while (a || b < n) {
        ranges.push((a ? "…" : "") + slice(a, b) + (b < n ? "…" : ""));
        if (a && (left || b === n)) a--;
        else b++;
        left = !left;
      }
      values.push(...ranges.reverse(), "…" + g[2] + "…" + g[4] + "…", "…" + g[2] + "……");
    } else {
      for (let k = n - 1; k > 0; k--) {
        if (o.cut === "middle")
          values.push(slice(0, Math.ceil(k / 2)) + "…" + slice(n - Math.floor(k / 2)));
        else if (o.cut === "start") values.push("…" + slice(n - k));
        else values.push(slice(0, k) + "…");
      }
    }
    return [...values, "…", ""];
  }
  const exact = compat.createFit(font),
    first = old.createFit(font),
    cut = fit.createCut(font);
  const stats = {
    cases: 0,
    compatErrors: 0,
    metricErrors: 0,
    cutErrors: 0,
    oldDomErrors: 0,
    domErrors: 0,
    different: 0,
    legacyPreOverflow: 0,
    legacyNowrapOverflow: 0,
    preOverflow: 0,
    extra: 0,
    extraErrors: 0,
  };
  const examples = [];
  for (const [name, o] of modes)
    for (const t of texts) {
      const values = candidates(
        Array.from(new Intl.Segmenter().segment(t), (s) => s.segment),
        o,
      );
      for (let w = 1; w <= 260; w += 3) {
        const args = { font, maxWidth: w, start: 2, end: 5 };
        const a = base[name](t, args),
          c = f(t, w, o);
        const expected = values.find((x) => measure(x)[0] <= w);
        stats.cases++;
        stats.compatErrors += exact(t, w, o) !== a.text;
        stats.metricErrors += JSON.stringify(a) !== JSON.stringify(index[name](t, args));
        stats.cutErrors += !o.keep && cut(t, w, o) !== c;
        stats.different += a.text !== c;
        stats.oldDomErrors += first(t, w, o) !== expected;
        stats.domErrors += c !== expected;
        stats.legacyPreOverflow += measure(a.text)[0] > w;
        stats.legacyNowrapOverflow += measure(a.text)[1] > w;
        stats.preOverflow += measure(c)[0] > w;
        if (c !== expected && examples.length < 8) examples.push({ name, t, w, c, expected });
      }
    }
  for (const t of [
    ...texts,
    "a\r\nb  c\td e\nf",
    "ábc🇹🇭👩🏿‍🚀 אבג abc",
    "किताबें और दुनिया",
    "👩‍💻 abc 👩 abc",
  ]) {
    for (const font of ["13.5px serif", "bold 19px monospace"]) {
      for (const defaults of [
        { whiteSpace: "pre-wrap" },
        { letterSpacing: 0.5, wordBreak: "keep-all" },
      ]) {
        const api = compat.createFit(font, defaults);
        for (const maxWidth of [0, 1, 23.5, 71, 130, 299]) {
          const args = { font, ...defaults, maxWidth, ellipsis: "..", before: 2, after: 4 };
          for (const [name, opt, keep] of [
            ["truncateAround", { target: "abc" }, "abc"],
            ["truncateAround", { target: "👩" }, "👩"],
            ["truncateAtOffset", { offset: -3 }, -3],
            ["truncateRange", { start: 6, end: 1 }, [6, 1]],
            ["truncateByLines", { maxLines: 2 }],
            ["truncateByLines", { keepLines: [1, 3] }],
            ["measureHeight", { lineHeight: 20 }],
          ]) {
            const options = Object.assign({}, args, opt);
            const original = base[name](t, options);
            stats.extra++;
            if (
              JSON.stringify(original) !== JSON.stringify(index[name](t, options)) ||
              (keep !== undefined &&
                api(t, maxWidth, { marker: "..", keep, before: 2, after: 4 }) !== original.text)
            )
              stats.extraErrors++;
          }
        }
      }
    }
  }
  span.remove();
  return { stats, examples };
}
function timings() {
  const font = "16px Arial",
    data = Array.from({ length: 500 }, (_, i) => "production-archive-" + i + "-export-final.psd");
  const o = { cut: "middle" },
    a = { font, maxWidth: 155 };
  const tests = [
    (t) => base.truncateMiddle(t, a).text,
    compat.createFit(font),
    old.createFit(font),
    fit.createFit(font),
    fit.createCut(font),
  ];
  let runs = tests.map(() => []),
    sum = 0;
  for (let j = 0; j < 12; j++)
    for (let i = 0; i < tests.length; i++) {
      const k = (j + i) % tests.length,
        fn = tests[k];
      const start = performance.now();
      for (let t of data) sum += fn(t, 155, o).length;
      if (j > 1) runs[k].push(performance.now() - start);
    }
  return [
    sum,
    runs.map((a) => {
      a.sort((x, y) => x - y);
      return (a[4] + a[5]) / 2;
    }),
  ];
}
Object.assign(globalThis, { runParity, timings });
