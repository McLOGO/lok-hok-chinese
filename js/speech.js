/* 粵語優先的朗讀：Web Speech API，zh-HK / 粵語語音 */
const LXCSpeech = (() => {
  let voices = [];
  let preferred = null;
  let status = "pending"; // cantonese | other-zh | none | unsupported
  let listenersReady = false;

  function unsupported() {
    return !("speechSynthesis" in window);
  }

  function score(v) {
    const lang = (v.lang || "").toLowerCase().replace("_", "-");
    const name = (v.name || "").toLowerCase();
    if (lang === "zh-hk" || lang === "yue-hk" || lang === "zh-yue" || lang === "yue-hant-hk") return 100;
    if (lang.startsWith("yue")) return 92;
    if (
      name.includes("香港") ||
      name.includes("粤語") ||
      name.includes("粵語") ||
      name.includes("cantonese") ||
      name.includes("jyut") ||
      name.includes("guangzhou") ||
      name.includes("hong kong")
    )
      return 96;
    if (lang === "zh-tw" || lang === "zh-hant-tw") return 40;
    if (lang.startsWith("zh")) return 28;
    return 0;
  }

  function refresh() {
    if (unsupported()) {
      status = "unsupported";
      preferred = null;
      return status;
    }
    voices = window.speechSynthesis.getVoices() || [];
    const ranked = voices
      .map((v) => ({ v, s: score(v) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s);
    preferred = ranked[0] ? ranked[0].v : null;
    if (preferred && ranked[0].s >= 90) status = "cantonese";
    else if (preferred) status = "other-zh";
    else status = "none";
    return status;
  }

  function ensureVoices() {
    refresh();
    if (!listenersReady && !unsupported()) {
      listenersReady = true;
      window.speechSynthesis.addEventListener("voiceschanged", () => {
        refresh();
        document.dispatchEvent(new CustomEvent("lxc:voices", { detail: getInfo() }));
      });
    }
    return new Promise((resolve) => {
      if (voices.length || unsupported()) {
        resolve(getInfo());
        return;
      }
      let n = 0;
      const t = setInterval(() => {
        refresh();
        n += 1;
        if (voices.length || n > 16) {
          clearInterval(t);
          resolve(getInfo());
        }
      }, 150);
    });
  }

  function getInfo() {
    return {
      status,
      voiceName: preferred ? preferred.name : "",
      voiceLang: preferred ? preferred.lang : "",
    };
  }

  function bannerText() {
    if (status === "cantonese") {
      return "正在使用粵語語音：" + (preferred && preferred.name ? preferred.name : "zh-HK");
    }
    if (status === "other-zh") {
      return "未找到粵語語音，暫時改用其他中文語音（" +
        (preferred && preferred.name ? preferred.name : "") +
        "）。讀音請以粵拼為準。可在系統設定新增「中文（香港）」語音。";
    }
    if (status === "unsupported") {
      return "這個瀏覽器不支援語音朗讀。請看粵拼跟讀，描紅和閱讀功能仍可使用。";
    }
    return "這個裝置暫時沒有可用的中文語音。請看粵拼跟讀。家長可在系統設定新增「中文（香港）」語音後重新整理。";
  }

  function renderBanner(el) {
    if (!el) return;
    el.className = "tts-banner" + (status === "cantonese" ? " ok" : "");
    el.textContent = bannerText();
  }

  function speak(text, opts = {}) {
    if (!text || unsupported()) return false;
    refresh();
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(text));
    if (preferred) {
      u.voice = preferred;
      u.lang = preferred.lang || "zh-HK";
    } else {
      u.lang = "zh-HK";
    }
    u.rate = opts.rate == null ? 0.85 : opts.rate;
    u.pitch = 1;
    u.volume = 1;
    if (opts.onend) u.onend = opts.onend;
    if (opts.onerror) u.onerror = opts.onerror;
    window.speechSynthesis.speak(u);
    return true;
  }

  function stop() {
    if (!unsupported()) window.speechSynthesis.cancel();
  }

  async function speakQueued(parts, opts = {}) {
    stop();
    for (const part of parts) {
      if (!part) continue;
      await new Promise((resolve) => {
        const ok = speak(part, {
          rate: opts.rate == null ? 0.88 : opts.rate,
          onend: resolve,
          onerror: resolve,
        });
        if (!ok) resolve();
      });
    }
  }

  return { ensureVoices, getInfo, bannerText, renderBanner, speak, stop, speakQueued, refresh };
})();
