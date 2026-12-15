globalThis.testWrap = (step = 8) => {
  const font = "16px Arial",
    lineHeight = 22,
    api = root.createWrap(font, { lineHeight }),
    base = master.createWrap(font, { lineHeight }),
    literal = root.createWrap(font, { lineHeight, textSpacingTrim: "space-all" });
  const texts = [
    "The quick brown fox jumps over the lazy dog while the afternoon light fades.",
    "Editorial   copy with extra   spaces\nand a soft return before this line.",
    "office AVATAR difficult kerning and more AVATAR pairs across several lines.",
    "Señor Bonet, aquí están los archivos de producción para la próxima sesión.",
    "This-is-a-very-long-filename-with-many-hyphens-and-version-42.psd",
    "aReallyLongUnbrokenIdentifierWithDigits1234567890AndNoSpaces",
    "Café 👩🏽‍🚀 visited 🇹🇭 and 🇪🇸 with a large suitcase and a camera.",
    "مرحبا بالعالم اليوم نحن نختبر النص العربي وكيف يتم عرضه على عدة أسطر",
    "你好世界文件夹测试示例文档，第二行还有文字。这里是最后一段。",
    "これは日本語の折り返しテストです。長い言葉と句読点があります。",
    "ภาษาไทยทดสอบระบบการตัดคำและการแสดงผลข้อความบนเว็บไซต์",
    "বাংলা ভাষায় লেখা অনুচ্ছেদটি পরীক্ষা করার জন্য তৈরি করা হয়েছে।",
    "A price of 120\u00a0USD should remain together inside this example sentence.",
    "https://example.org/products/very-long-name?query=hello&lang=en",
    "Text mixed with العربية and Latin in the same paragraph 2026.",
    "서울에서 출발하는 항공편의 도착 예정 시간을 확인하세요.",
  ];
  const controlCount = texts.length;
  texts.push(
    "To what extent are the AV files in the archive ready for review?",
    "Diese Übersicht enthält Geschäftsberichte, Qualitätskontrollen und Änderungswünsche.",
    "Την επόμενη εβδομάδα θα έχουμε περισσότερα στοιχεία για τη μελέτη.",
    "La dernière version inclut des légendes, des dates et des titres en français.",
    "Проверьте, пожалуйста, последние изменения в проекте перед публикацией.",
    "هل يمكننا استخدام هذه الملفات في الإصدار القادم؟ ١٢٣٤٥٦",
    "समय के साथ शहर की इमारतों के रंग बदल रहे हैं।",
    "ไฟล์สำหรับตรวจสอบก่อนส่งให้ลูกค้าในวันพรุ่งนี้",
    "「新しい技術」について、2026年の特別号（全12章）を発売します。",
    "版本 12.4（测试版），用于管理项目、照片与设计文件。",
    "Email: preview.team+assets@example.co.uk — updated on 2026-10-15.",
    "https://cdn.example.com/gallery/2026/asset-v2.jpg?width=1200&format=webp",
    "👨‍👩‍👧‍👦 👩🏽‍💻 café́ 🏳️‍🌈 🧑‍🚀: photo previews at 120% scale",
    "An inter\u00adnational co\u00adoperation with discretionary hyphens.",
    "עברית עם מספרים 12345 ושילוב של English words כאן.",
    "Lightweight components   with    spaces, tabs\tand a couple of newlines.\n\nDone.",
  );
  const el = document.body.appendChild(document.createElement("div"));
  el.style.cssText =
    "position:absolute;visibility:hidden;font:16px Arial;line-height:22px;overflow-wrap:break-word;white-space:normal";
  const probe = document.body.appendChild(document.createElement("span"));
  probe.style.cssText =
    "position:absolute;visibility:hidden;font:16px Arial;white-space:pre;width:max-content";
  // Inspect the rendered line for each non-space grapheme. A difference
  // in whitespace alone does not change the comparison.
  const range = document.createRange();
  const normalize = (s) =>
    s
      .replace(/[ \t\r\n]+/g, "")
      .replace(/\u00ad$/, "-")
      .replaceAll("\u00ad", "");
  function breaks(offsets) {
    const lines = [];
    let top;
    for (const { index, segment } of offsets) {
      if (/^[ \t\n\r]+$/.test(segment)) continue;
      range.setStart(el.firstChild, index);
      range.setEnd(el.firstChild, index + segment.length);
      // Blink includes a painted discretionary hyphen in the range of
      // the following glyph. The last fragment belongs to that glyph.
      const rects = range.getClientRects();
      const y = rects[rects.length - 1].top;
      if (top === undefined || Math.abs(top - y) > lineHeight / 2) {
        lines.push("");
        top = y;
      }
      lines[lines.length - 1] += segment;
    }
    return lines.map(normalize).join("\n");
  }
  const counts = [],
    details = [];
  for (const [id, text] of texts.entries()) {
    const p = api.prepare(text),
      original = base.prepare(text),
      strict = literal.prepare(text),
      q = pretext.prepareWithSegments(text, font);
    const offsets = Array.from(new Intl.Segmenter().segment(text));
    const stats = {
      id,
      n: 0,
      wrap: 0,
      master: 0,
      masterBreaks: 0,
      pretext: 0,
      wrapOverflow: 0,
      cap: 0,
      wrapBreaks: 0,
      pretextBreaks: 0,
      wrapMax: 0,
      literalMax: 0,
      literalOverflow: 0,
      flagErrors: 0,
      literalCap: 0,
      literalBreaks: 0,
      literalHeight: 0,
    };
    el.textContent = text;
    for (let width = 64; width <= 384; width += step) {
      el.style.width = width + "px";
      const dom = el.getBoundingClientRect().height;
      const h = p.height(width),
        ref = pretext.layout(q, width, lineHeight).height;
      const clipped = p.layout(width, { maxHeight: 2 * lineHeight });
      const actual = breaks(offsets);
      const hard = strict.layout(width, { maxHeight: 2 * lineHeight });
      let literalDom = dom,
        literalActual = actual;
      if (CSS.supports("text-spacing-trim:space-all")) {
        el.style.textSpacingTrim = "space-all";
        literalDom = el.getBoundingClientRect().height;
        literalActual = breaks(offsets);
        el.style.textSpacingTrim = "";
      }
      stats.literalHeight += hard.fullHeight === literalDom;
      stats.literalBreaks += strict.layout(width).lines.map(normalize).join("\n") === literalActual;
      stats.literalCap +=
        hard.height === Math.min(literalDom, lineHeight * 2) &&
        hard.truncated === literalDom > lineHeight * 2;
      stats.master += original.height(width) === dom;
      stats.masterBreaks += original.layout(width).lines.map(normalize).join("\n") === actual;
      stats.wrapBreaks += p.layout(width).lines.map(normalize).join("\n") === actual;
      stats.pretextBreaks +=
        pretext
          .layoutWithLines(q, width, lineHeight)
          .lines.map((l) => normalize(l.text))
          .join("\n") === actual;
      stats.n++;
      stats.wrap += dom === h;
      stats.pretext += dom === ref;
      stats.cap +=
        clipped.height === Math.min(dom, lineHeight * 2) &&
        clipped.truncated === dom > lineHeight * 2;
      for (const [result, maxKey, countKey] of [
        [clipped, "wrapMax", "wrapOverflow"],
        [hard, "literalMax", "literalOverflow"],
      ]) {
        probe.style.textSpacingTrim = result === hard ? "space-all" : "normal";
        let overflow = false;
        for (const line of result.lines) {
          probe.textContent = line.trimEnd();
          const delta = probe.getBoundingClientRect().width - width;
          stats[maxKey] = Math.max(stats[maxKey], delta);
          if (delta > 1 / 64 && !result.overflow) stats.flagErrors++;
          if (delta > 0) overflow = true;
        }
        stats[countKey] += overflow;
      }
      if (
        (dom !== h ||
          p.layout(width).lines.map(normalize).join("\n") !== actual ||
          hard.fullHeight !== literalDom ||
          strict.layout(width).lines.map(normalize).join("\n") !== literalActual) &&
        !details[id]
      )
        details[id] = {
          width,
          actual,
          dom,
          h,
          ref,
          lines: p.layout(width).lines,
          literalActual,
          literalLines: strict.layout(width).lines,
        };
    }
    counts.push(stats);
  }
  el.remove();
  probe.remove();
  const corpus = Array.from(
    { length: 250 },
    (_, i) => texts[i % 4] + " Document " + i + " ready for review.",
  );
  // A second run uses a broader set of words and scripts.
  const mixed = Array.from({ length: 250 }, (_, i) => texts[i % texts.length] + " " + i);
  const ourMixed = mixed.map((t) => api.prepare(t)),
    theirMixed = mixed.map((t) => pretext.prepare(t, font));
  const ours = corpus.map((t) => api.prepare(t)),
    theirs = corpus.map((t) => pretext.prepare(t, font));
  const prior = corpus.map((t) => base.prepare(t)),
    priorMixed = mixed.map((t) => base.prepare(t));
  const cases = {
    resizeJumpMaster: (i, w) => priorMixed[i].height(150 + ((w * 73) % 140)),
    resizeMixedMaster: (i, w) => priorMixed[i].height(w),
    prepareMaster: (i, w) => base.height(corpus[i], w),
    resizeMaster: (i, w) => prior[i].height(w),
    clampMaster: (i, w) => base.layout(corpus[i], w, { maxLines: 2 }).text.length,
    resizeJumpWrap: (i, w) => ourMixed[i].height(150 + ((w * 73) % 140)),
    resizeJumpPretext: (i, w) =>
      pretext.layout(theirMixed[i], 150 + ((w * 73) % 140), lineHeight).height,
    resizeMixedWrap: (i, w) => ourMixed[i].height(w),
    resizeMixedPretext: (i, w) => pretext.layout(theirMixed[i], w, lineHeight).height,
    prepareWrap: (i, w) => api.height(corpus[i], w),
    preparePretext: (i, w) =>
      pretext.layout(pretext.prepare(corpus[i], font), w, lineHeight).height,
    resizeWrap: (i, w) => ours[i].height(w),
    resizePretext: (i, w) => pretext.layout(theirs[i], w, lineHeight).height,
    clampWrap: (i, w) => api.layout(corpus[i], w, { maxLines: 2 }).text.length,
  };
  const names = Object.keys(cases),
    times = Object.fromEntries(names.map((n) => [n, []]));
  let sum = 0;
  for (let r = 0; r < 16; r++)
    for (let j = 0; j < names.length; j++) {
      const key = names[(j + r) % names.length],
        fn = cases[key],
        cycles = key.startsWith("resize") ? 100 : 1;
      const start = performance.now();
      for (let repeat = 0; repeat < 3; repeat++)
        for (let pass = 0; pass < cycles; pass++)
          for (let i = 0; i < corpus.length; i++) sum += fn(i, 150 + ((i + pass + r) % 140));
      if (r >= 2) times[key].push((performance.now() - start) / 3);
    }
  for (const key of names)
    times[key] = times[key]
      .sort((a, b) => a - b)
      .slice(6, 8)
      .reduce((a, b) => (a + b) / 2);
  return { controlCount, sum, times, counts, details };
};
