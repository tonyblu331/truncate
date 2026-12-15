// Browser globals are isolated builds injected by parity.py. No runtime dependency.
async function runParity() {
  await document.fonts.ready;
  const font = "16px Arial",
    f = root.createFit(font);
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
  const modes = [{ cut: "middle" }, { cut: "start" }, {}, { keep: [2, 5] }];
  const span = document.body.appendChild(document.createElement("span"));
  span.style.cssText = "display:inline-block;width:max-content;font:16px Arial";
  const widths = new Map();
  function measure(text) {
    if (!widths.has(text)) {
      span.textContent = text;
      span.style.whiteSpace = "pre";
      widths.set(text, span.getBoundingClientRect().width);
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
  const cut = root.createCut(font);
  const stats = { cases: 0, cutErrors: 0, domErrors: 0, preOverflow: 0 };
  const examples = [];
  for (const o of modes)
    for (const t of texts) {
      const values = candidates(
        Array.from(new Intl.Segmenter().segment(t), (s) => s.segment),
        o,
      );
      for (let w = 1; w <= 260; w += 3) {
        const c = f(t, w, o);
        const expected = values.find((x) => measure(x) <= w);
        stats.cases++;
        stats.cutErrors += !o.keep && cut(t, w, o) !== c;
        stats.domErrors += c !== expected;
        stats.preOverflow += measure(c) > w;
        if (c !== expected && examples.length < 8) examples.push({ o, t, w, c, expected });
      }
    }
  span.remove();
  return { stats, examples };
}
function timings() {
  const font = "16px Arial",
    data = Array.from({ length: 500 }, (_, i) => "production-archive-" + i + "-export-final.psd");
  const o = { cut: "middle" };
  const tests = [
    root.createFit(font),
    root.createCut(font),
    master.createFit(font),
    master.createCut(font),
  ];
  let runs = tests.map(() => []),
    sum = 0;
  for (let j = 0; j < 12; j++)
    for (let i = 0; i < tests.length; i++) {
      const k = (j + i) % tests.length,
        fn = tests[k];
      const start = performance.now();
      for (let repeat = 0; repeat < 5; repeat++) for (let t of data) sum += fn(t, 155, o).length;
      if (j > 1) runs[k].push((performance.now() - start) / 5);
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
