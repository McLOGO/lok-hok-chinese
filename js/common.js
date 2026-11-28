/* 樂學中文 — 共用：年級、資料載入、字詞查詢 */
const LXC = (() => {
  const GRADE_NAMES = {
    1: "小一",
    2: "小二",
    3: "小三",
    4: "小四",
    5: "小五",
    6: "小六",
  };
  const STORAGE_GRADE = "lxc-grade";
  const STORAGE_DONE = "lxc-practiced";
  const STORAGE_PASSAGES = "lxc-passage-seen";

  const cache = new Map();
  let charIndex = null;
  let meanings = null;

  function getGrade() {
    const n = Number(localStorage.getItem(STORAGE_GRADE) || "1");
    return n >= 1 && n <= 6 ? n : 1;
  }
  function setGrade(g) {
    const n = Number(g);
    if (n >= 1 && n <= 6) localStorage.setItem(STORAGE_GRADE, String(n));
    document.dispatchEvent(new CustomEvent("lxc:grade", { detail: getGrade() }));
  }

  async function loadJSON(url) {
    if (cache.has(url)) return cache.get(url);
    const pending = fetch(url).then((res) => {
      if (!res.ok) throw new Error("無法載入 " + url);
      return res.json();
    });
    cache.set(url, pending);
    try {
      const data = await pending;
      cache.set(url, data);
      return data;
    } catch (err) {
      cache.delete(url);
      throw err;
    }
  }

  async function loadIndex() {
    if (charIndex) return charIndex;
    charIndex = await loadJSON("data/char-index.json");
    return charIndex;
  }

  async function loadMeanings() {
    if (meanings) return meanings;
    meanings = await loadJSON("data/characters.json");
    return meanings;
  }

  function practicedSet() {
    try {
      return new Set(JSON.parse(localStorage.getItem(STORAGE_DONE) || "[]"));
    } catch {
      return new Set();
    }
  }
  function markPracticed(ch) {
    const s = practicedSet();
    s.add(ch);
    localStorage.setItem(STORAGE_DONE, JSON.stringify([...s]));
  }

  function seenPassages() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_PASSAGES) || "{}");
    } catch {
      return {};
    }
  }
  function markPassageSeen(grade, id) {
    const all = seenPassages();
    const arr = all[grade] || [];
    if (!arr.includes(id)) arr.push(id);
    all[grade] = arr;
    localStorage.setItem(STORAGE_PASSAGES, JSON.stringify(all));
  }

  async function lookup(ch) {
    const [idx, meanRoot] = await Promise.all([loadIndex(), loadMeanings()]);
    const meta = idx[ch] || {};
    const bank = meanRoot.characters || meanRoot;
    const entry = Array.isArray(bank)
      ? bank.find((x) => x.ch === ch)
      : bank[ch];
    return {
      ch,
      grade: (entry && entry.grade) || meta.g || 0,
      jp: (entry && entry.jp) || meta.jp || "",
      alts: (entry && entry.alts) || meta.alts || [],
      meaning: entry ? entry.meaning : "",
      word: entry ? entry.word : "",
      wjp: entry ? entry.wjp : "",
      sent: entry ? entry.sent : "",
      supplement: !!(entry && entry.supplement) || !!meta.sup,
      hasGloss: !!(entry && entry.meaning),
    };
  }

  function charsForGrade(grade, idx) {
    const list = [];
    for (const [ch, info] of Object.entries(idx)) {
      if (info.g === grade) list.push(ch);
    }
    return list.sort((a, b) => a.localeCompare(b, "zh-Hant"));
  }

  function renderGradePicker(el, { onChange } = {}) {
    if (!el) return;
    el.innerHTML = "";
    for (let g = 1; g <= 6; g++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "grade-btn";
      btn.dataset.grade = String(g);
      btn.setAttribute("aria-pressed", getGrade() === g ? "true" : "false");
      if (getGrade() === g) btn.classList.add("is-active");
      btn.innerHTML = `<span class="grade-dot"></span><span>${GRADE_NAMES[g]}</span><small>第 ${g} 年級</small>`;
      btn.addEventListener("click", () => {
        setGrade(g);
        for (const b of el.querySelectorAll(".grade-btn")) {
          const on = Number(b.dataset.grade) === g;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-pressed", on ? "true" : "false");
        }
        if (onChange) onChange(g);
      });
      el.appendChild(btn);
    }
    document.addEventListener("lxc:grade", () => {
      const cur = getGrade();
      for (const b of el.querySelectorAll(".grade-btn")) {
        const on = Number(b.dataset.grade) === cur;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      }
    });
  }

  return {
    GRADE_NAMES,
    getGrade,
    setGrade,
    loadJSON,
    loadIndex,
    loadMeanings,
    lookup,
    charsForGrade,
    practicedSet,
    markPracticed,
    seenPassages,
    markPassageSeen,
    renderGradePicker,
  };
})();
