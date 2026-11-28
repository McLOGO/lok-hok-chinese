/* 閱讀理解：按年級抽篇、點字朗讀、即時評改 */
(() => {
  const $ = (id) => document.getElementById(id);
  let passages = [];
  let current = null;
  let checked = false;

  function sentencesOf(text) {
    const parts = text.split(/(?<=[。！？])/);
    return parts.map((s) => s.trim()).filter(Boolean);
  }

  function pickPassage(grade, { forceOther } = {}) {
    const pool = passages.filter((p) => p.grade === grade);
    if (!pool.length) return null;
    const seen = LXC.seenPassages()[grade] || [];
    let candidates = pool.filter((p) => !seen.includes(p.id));
    if (!candidates.length) {
      candidates = pool.filter((p) => !forceOther || !current || p.id !== current.id);
      if (!candidates.length) candidates = pool;
    }
    if (forceOther && current && candidates.length > 1) {
      candidates = candidates.filter((p) => p.id !== current.id);
    }
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    return pick;
  }

  function renderPassage(p) {
    current = p;
    checked = false;
    $("score-bar").classList.remove("show");
    $("passage-title").textContent = p.title;
    $("passage-meta").textContent =
      LXC.GRADE_NAMES[p.grade] + "　·　約 " + [...p.text].filter((c) => /[\u4e00-\u9fff]/.test(c)).length + " 字　·　點擊字詞可聽粵語";

    const box = $("passage-text");
    box.innerHTML = "";
    const jp = p.jyutping || [];
    const chars = [...p.text];
    chars.forEach((ch, i) => {
      if (/[\u4e00-\u9fff]/.test(ch)) {
        const span = document.createElement("span");
        span.className = "ch";
        span.tabIndex = 0;
        span.dataset.i = String(i);
        span.dataset.jp = jp[i] || "";
        span.textContent = ch;
        span.setAttribute("role", "button");
        span.setAttribute("aria-label", ch + (jp[i] ? " " + jp[i] : ""));
        span.addEventListener("click", () => openPop(span, ch, jp[i] || ""));
        span.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            openPop(span, ch, jp[i] || "");
          }
        });
        box.appendChild(span);
      } else if (ch === "\n") {
        box.appendChild(document.createElement("br"));
        box.appendChild(document.createElement("br"));
      } else {
        box.appendChild(document.createTextNode(ch));
      }
    });

    const qbox = $("questions");
    qbox.innerHTML = "";
    (p.questions || []).forEach((q, qi) => {
      const card = document.createElement("article");
      card.className = "q-card";
      card.dataset.qi = String(qi);
      const h = document.createElement("h3");
      h.textContent = "第 " + (qi + 1) + " 題　" + q.q;
      card.appendChild(h);
      if (q.type === "mc") {
        const opts = document.createElement("div");
        opts.className = "options";
        opts.setAttribute("role", "radiogroup");
        (q.options || []).forEach((opt, oi) => {
          const lab = document.createElement("label");
          lab.className = "option";
          const input = document.createElement("input");
          input.type = "radio";
          input.name = "q" + qi;
          input.value = String(oi);
          lab.appendChild(input);
          const span = document.createElement("span");
          span.textContent = opt;
          lab.appendChild(span);
          opts.appendChild(lab);
        });
        card.appendChild(opts);
      } else {
        const input = document.createElement("input");
        input.type = "text";
        input.className = "short-input";
        input.id = "short-" + qi;
        input.setAttribute("aria-label", "短答");
        input.placeholder = "請用短句或詞語作答";
        card.appendChild(input);
      }
      const exp = document.createElement("div");
      exp.className = "explain";
      exp.id = "exp-" + qi;
      card.appendChild(exp);
      qbox.appendChild(card);
    });
  }

  async function openPop(span, ch, jp) {
    for (const el of document.querySelectorAll(".passage-text .ch.is-on")) el.classList.remove("is-on");
    span.classList.add("is-on");
    const info = await LXC.lookup(ch);
    const pop = $("char-pop");
    $("pop-char").textContent = ch;
    $("pop-jp").textContent = info.jp || jp || "";
    $("pop-meaning").textContent = info.meaning || "這個字暫時未有淺釋，你可以聽粵語、看粵拼。";
    $("pop-example").textContent = info.word ? "例如：" + info.word + (info.wjp ? "（" + info.wjp + "）" : "") : "";
    $("pop-practice").href = "practice.html?char=" + encodeURIComponent(ch);
    $("pop-speak").onclick = () => LXCSpeech.speak(ch);
    pop.hidden = false;
    pop.classList.add("show");
    const r = span.getBoundingClientRect();
    const w = pop.offsetWidth;
    const h = pop.offsetHeight;
    let left = r.left + r.width / 2 - w / 2;
    let top = r.bottom + 8;
    if (left < 12) left = 12;
    if (left + w > window.innerWidth - 12) left = window.innerWidth - w - 12;
    if (top + h > window.innerHeight - 12) top = Math.max(12, r.top - h - 8);
    pop.style.left = left + "px";
    pop.style.top = top + "px";
    LXCSpeech.speak(ch);
  }

  function closePop() {
    const pop = $("char-pop");
    pop.classList.remove("show");
    pop.hidden = true;
    for (const el of document.querySelectorAll(".passage-text .ch.is-on")) el.classList.remove("is-on");
  }

  function norm(s) {
    return String(s || "")
      .trim()
      .replace(/\s+/g, "")
      .replace(/[。．.，,！!？?「」『』、]/g, "")
      .replace(/[Ａ-Ｚａ-ｚ０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 65248))
      .toLowerCase();
  }

  function shortCorrect(q, value) {
    const v = norm(value);
    if (!v) return false;
    const answers = (q.answers || []).map(norm);
    if (answers.includes(v)) return true;
    if ((q.keywords || []).some((k) => v.includes(norm(k)))) return true;
    return false;
  }

  function checkAnswers() {
    if (!current) return;
    let ok = 0;
    const qs = current.questions || [];
    qs.forEach((q, qi) => {
      const card = document.querySelector('.q-card[data-qi="' + qi + '"]');
      const exp = $("exp-" + qi);
      let correct = false;
      if (q.type === "mc") {
        const picked = card.querySelector('input[type="radio"]:checked');
        const val = picked ? Number(picked.value) : -1;
        correct = val === q.answer;
        card.querySelectorAll(".option").forEach((lab, oi) => {
          lab.classList.remove("is-correct", "is-wrong");
          if (oi === q.answer) lab.classList.add("is-correct");
          else if (val === oi) lab.classList.add("is-wrong");
        });
        if (val < 0) {
          exp.textContent = "請先選擇一個答案。" + (q.explain ? "提示：" + q.explain : "");
        } else {
          exp.textContent = (correct ? "答對了！ " : "還未啱。 ") + (q.explain || "");
        }
      } else {
        const input = $("short-" + qi);
        correct = shortCorrect(q, input.value);
        input.style.borderColor = correct ? "var(--ok)" : "var(--bad)";
        exp.textContent = (correct ? "答對了！ " : "參考答案：" + (q.answers || []).join("、") + "。 ") + (q.explain || "");
      }
      exp.classList.add("show");
      if (correct) ok += 1;
    });
    checked = true;
    const bar = $("score-bar");
    bar.classList.add("show");
    const total = qs.length;
    if (ok === total) bar.textContent = "全部答對！共 " + ok + "／" + total + " 題。做得好！";
    else bar.textContent = "今次答對 " + ok + "／" + total + " 題。看看解釋再想一想，也可以重做。";
  }

  function resetQuestions() {
    if (!current) return;
    renderPassage(current);
  }

  async function loadGrade(grade, { another } = {}) {
    closePop();
    LXCSpeech.stop();
    const p = pickPassage(grade, { forceOther: another });
    if (!p) {
      $("passage-title").textContent = "暫時沒有文章";
      $("passage-text").textContent = "";
      $("questions").innerHTML = "";
      return;
    }
    LXC.markPassageSeen(grade, p.id);
    renderPassage(p);
  }

  async function readAll() {
    if (!current) return;
    const parts = sentencesOf(current.text);
    await LXCSpeech.speakQueued(parts, { rate: 0.86 });
  }

  async function init() {
    const data = await LXC.loadJSON("data/passages.json");
    passages = data.passages || data;
    LXC.renderGradePicker($("grade-grid"), {
      onChange: (g) => loadGrade(g),
    });
    await LXCSpeech.ensureVoices();
    $("btn-another").addEventListener("click", () => loadGrade(LXC.getGrade(), { another: true }));
    $("btn-check").addEventListener("click", checkAnswers);
    $("btn-reset-q").addEventListener("click", resetQuestions);
    $("btn-read-all").addEventListener("click", readAll);
    $("btn-stop").addEventListener("click", () => LXCSpeech.stop());
    $("pop-close").addEventListener("click", closePop);
    document.addEventListener("click", (ev) => {
      const pop = $("char-pop");
      if (!pop.classList.contains("show")) return;
      if (pop.contains(ev.target) || ev.target.classList.contains("ch")) return;
      closePop();
    });
    window.addEventListener("keydown", (ev) => { if (ev.key === "Escape") closePop(); });
    await loadGrade(LXC.getGrade());
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
