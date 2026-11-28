/* 生字描紅：Hanzi Writer 筆順示範與描紅回饋 */
(() => {
  const strokeStore = {};
  const loadedPacks = new Set();
  let writer = null;
  let currentChar = "";
  let gradeList = [];
  let meaningMap = {};
  let quizActive = false;
  let strokeTotal = 0;
  let mistakeCount = 0;

  const $ = (id) => document.getElementById(id);

  function setFeedback(text, kind) {
    const el = $("feedback");
    el.textContent = text;
    el.className = "feedback " + (kind || "info");
  }

  async function loadPack(name) {
    if (loadedPacks.has(name)) return;
    try {
      const data = await LXC.loadJSON("data/strokes/" + name + ".json");
      Object.assign(strokeStore, data);
      loadedPacks.add(name);
    } catch (err) {
      loadedPacks.add(name);
    }
  }

  async function ensureStroke(ch, gradeHint) {
    if (strokeStore[ch]) return strokeStore[ch];
    const names = [];
    if (gradeHint) names.push("g" + gradeHint);
    const idx = await LXC.loadIndex();
    if (idx[ch] && idx[ch].g) names.push("g" + idx[ch].g);
    names.push("extra");
    for (const n of names) {
      await loadPack(n);
      if (strokeStore[ch]) return strokeStore[ch];
    }
    for (let g = 1; g <= 6; g++) {
      await loadPack("g" + g);
      if (strokeStore[ch]) return strokeStore[ch];
    }
    return null;
  }

  function destroyWriter() {
    if (writer && writer.target) {
      try { writer.cancelQuiz(); } catch (_) {}
    }
    writer = null;
    $("hanzi-target").innerHTML = "";
  }

  function makeWriter(ch, data) {
    destroyWriter();
    $("tianzige").classList.remove("no-data");
    const size = Math.min(394, $("tianzige").clientWidth || 394);
    writer = HanziWriter.create("hanzi-target", ch, {
      width: size,
      height: size,
      padding: 20,
      strokeColor: "#c44728",
      radicalColor: "#1b8a7a",
      outlineColor: "#f0c4ad",
      drawingColor: "#3a2c23",
      showOutline: true,
      showCharacter: false,
      strokeAnimationSpeed: 1,
      delayBetweenStrokes: 180,
      drawingWidth: 22,
      highlightOnComplete: true,
      charDataLoader: () => data,
    });
  }

  async function showInfo(ch) {
    const info = await LXC.lookup(ch);
    $("current-char-label").textContent = ch;
    $("jyutping").textContent = info.jp || "（未有粵拼）";
    if (info.alts && info.alts.length) {
      $("alts").textContent = "其他讀音：" + info.alts.join(" / ");
    } else {
      $("alts").textContent = "";
    }
    if (info.hasGloss) {
      $("meaning").textContent = info.meaning;
      $("example").hidden = false;
      $("ex-word").textContent = info.word || "";
      $("ex-word-jp").textContent = info.wjp || "";
      $("ex-sent").textContent = info.sent || "";
    } else {
      $("meaning").textContent =
        "這個字暫時未有淺釋，你仍然可以描紅和聽粵語讀音。粵拼已顯示在上方。";
      $("example").hidden = true;
    }
    const gname = info.grade ? LXC.GRADE_NAMES[info.grade] : "未分級";
    $("char-source").textContent = info.supplement
      ? gname + "　（常用補充字，未見於 Unihan 年級欄位）"
      : gname + "　｜　資料見「使用說明」";
    return info;
  }

  async function selectChar(ch, { fromSearch } = {}) {
    if (!ch) return;
    currentChar = ch;
    const idx = await LXC.loadIndex();
    const g = (idx[ch] && idx[ch].g) || LXC.getGrade();
    if (idx[ch] && idx[ch].g && idx[ch].g !== LXC.getGrade() && fromSearch) {
      LXC.setGrade(idx[ch].g);
    }
    await renderGrid();
    highlightGrid(ch);
    const info = await showInfo(ch);
    const data = await ensureStroke(ch, info.grade);
    quizActive = false;
    mistakeCount = 0;
    if (!data || typeof HanziWriter === "undefined") {
      destroyWriter();
      $("tianzige").classList.add("no-data");
      $("hanzi-target").innerHTML = "<p>暫時沒有這個字的筆順資料，請先聽讀音、看解釋，或換另一個字練習。</p>";
      setFeedback("沒有筆順資料，但仍可聽粵語和看解釋。", "info");
      return;
    }
    strokeTotal = (data.strokes && data.strokes.length) || 0;
    makeWriter(ch, data);
    setFeedback("可以先撳「睇筆順」，再撳「描一次」跟着寫。", "info");
  }

  function highlightGrid(ch) {
    for (const btn of document.querySelectorAll(".char-cell")) {
      btn.classList.toggle("is-active", btn.dataset.ch === ch);
    }
    const active = document.querySelector(".char-cell.is-active");
    if (active) active.scrollIntoView({ block: "nearest" });
  }

  async function renderGrid() {
    const idx = await LXC.loadIndex();
    const grade = LXC.getGrade();
    const all = LXC.charsForGrade(grade, idx);
    const meanRoot = await LXC.loadMeanings();
    const chars = meanRoot.characters || [];
    const glossed = new Set(chars.filter((x) => x.grade === grade).map((x) => x.ch));
    // Show glossed first, then the rest of the grade
    const rest = all.filter((c) => !glossed.has(c));
    gradeList = [...chars.filter((x) => x.grade === grade).map((x) => x.ch).filter((c, i, a) => a.indexOf(c) === i), ...rest];
    // keep unique
    const seen = new Set();
    gradeList = gradeList.filter((c) => (seen.has(c) ? false : (seen.add(c), true)));

    $("list-title").textContent = LXC.GRADE_NAMES[grade] + "生字";
    const nGloss = glossed.size;
    $("list-meta").textContent =
      "本級共 " + gradeList.length + " 字，其中 " + nGloss + " 字有淺釋同例句。有淺釋的排在前面。";

    const done = LXC.practicedSet();
    const grid = $("char-grid");
    grid.innerHTML = "";
    for (const ch of gradeList) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "char-cell" + (done.has(ch) ? " is-done" : "") + (ch === currentChar ? " is-active" : "");
      btn.dataset.ch = ch;
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-label", "練習「" + ch + "」");
      btn.textContent = ch;
      btn.addEventListener("click", () => selectChar(ch));
      grid.appendChild(btn);
    }
  }

  function animate() {
    if (!writer) return;
    quizActive = false;
    try { writer.cancelQuiz(); } catch (_) {}
    writer.hideCharacter();
    writer.showOutline();
    setFeedback("請看着筆順，記低先寫邊一筆。", "info");
    writer.animateCharacter({
      onComplete() {
        setFeedback("睇完喇！撳「描一次」試下自己寫。", "ok");
      },
    });
  }

  function startQuiz() {
    if (!writer) return;
    quizActive = true;
    mistakeCount = 0;
    try { writer.cancelQuiz(); } catch (_) {}
    writer.hideCharacter();
    writer.showOutline();
    setFeedback("開始描紅吧！沿着淡紅色的字形寫，共 " + strokeTotal + " 筆。", "info");
    writer.quiz({
      showHintAfterMisses: 2,
      leniency: 1.15,
      quizStartStrokeNum: 0,
      onCorrectStroke(data) {
        const n = (data.strokeNum || 0) + 1;
        setFeedback("第 " + n + " 筆寫得對！還有 " + (strokeTotal - n) + " 筆。", "ok");
      },
      onMistake(data) {
        mistakeCount += 1;
        const n = (data.strokeNum || 0) + 1;
        if (data.totalMistakes >= 2) {
          setFeedback("第 " + n + " 筆仲未啱，留意紅色提示再試。", "bad");
        } else {
          setFeedback("第 " + n + " 筆唔啱，再描一次啦。", "bad");
        }
      },
      onComplete() {
        quizActive = false;
        LXC.markPracticed(currentChar);
        const cell = document.querySelector('.char-cell[data-ch="' + currentChar + '"]');
        if (cell) cell.classList.add("is-done");
        if (mistakeCount === 0) {
          setFeedback("全部筆畫都寫對喇，太棒了！可以撳「下一個」。", "ok");
        } else {
          setFeedback("完成！中間試錯了 " + mistakeCount + " 次，可以再描一次鞏固。", "ok");
        }
      },
    });
  }

  function hint() {
    if (!writer) return;
    if (!quizActive) startQuiz();
    try { writer.highlightStroke(); } catch (_) {}
    setFeedback("先睇呢一筆點寫，然後自己再描。", "info");
  }

  function retry() {
    if (!writer) return;
    startQuiz();
  }

  function currentIndex() {
    const i = gradeList.indexOf(currentChar);
    return i;
  }

  function next(dir) {
    if (!gradeList.length) return;
    let i = currentIndex();
    if (i < 0) i = 0;
    else i = (i + dir + gradeList.length) % gradeList.length;
    selectChar(gradeList[i]);
  }

  function speakCurrent() {
    LXCSpeech.speak(currentChar);
  }

  async function init() {
    await LXC.loadIndex();
    const meanRoot = await LXC.loadMeanings();
    meaningMap = {};
    for (const item of meanRoot.characters || []) meaningMap[item.ch] = item;

    LXC.renderGradePicker($("grade-grid"), {
      onChange: async () => {
        await renderGrid();
        if (gradeList.length) selectChar(gradeList[0]);
      },
    });

    await LXCSpeech.ensureVoices();
    LXCSpeech.renderBanner($("tts-banner"));
    document.addEventListener("lxc:voices", () => LXCSpeech.renderBanner($("tts-banner")));

    $("btn-speak").addEventListener("click", speakCurrent);
    $("btn-speak-2").addEventListener("click", speakCurrent);
    $("btn-speak-word").addEventListener("click", () => {
      const w = $("ex-word").textContent;
      if (w) LXCSpeech.speak(w);
    });
    $("btn-speak-sent").addEventListener("click", () => {
      const s = $("ex-sent").textContent;
      if (s) LXCSpeech.speak(s, { rate: 0.82 });
    });
    $("btn-animate").addEventListener("click", animate);
    $("btn-quiz").addEventListener("click", startQuiz);
    $("btn-hint").addEventListener("click", hint);
    $("btn-retry").addEventListener("click", retry);
    $("btn-prev").addEventListener("click", () => next(-1));
    $("btn-next").addEventListener("click", () => next(1));

    $("search-form").addEventListener("submit", (ev) => {
      ev.preventDefault();
      const raw = $("char-search").value.trim();
      const ch = [...raw].find((c) => c >= "\u4e00" && c <= "\u9fff" || c >= "\u3400");
      if (!ch) {
        setFeedback("請輸入一個漢字，例如「學」或「廣」。", "bad");
        return;
      }
      selectChar(ch, { fromSearch: true });
    });

    document.addEventListener("keydown", (ev) => {
      if (ev.target && ["INPUT", "TEXTAREA"].includes(ev.target.tagName)) return;
      if (ev.key === "ArrowRight") { ev.preventDefault(); next(1); }
      else if (ev.key === "ArrowLeft") { ev.preventDefault(); next(-1); }
      else if (ev.key === " " || ev.code === "Space") { ev.preventDefault(); speakCurrent(); }
      else if (ev.key === "d" || ev.key === "D" || ev.key === "d") { ev.preventDefault(); animate(); }
      else if (ev.key === "t" || ev.key === "T") { ev.preventDefault(); startQuiz(); }
    });

    const params = new URLSearchParams(location.search);
    const q = params.get("char") || params.get("q");
    await renderGrid();
    if (q) {
      const ch = [...q].find((c) => /[\u3400-\u9fff]/.test(c));
      if (ch) {
        await selectChar(ch, { fromSearch: true });
        return;
      }
    }
    if (gradeList.length) await selectChar(gradeList[0]);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
