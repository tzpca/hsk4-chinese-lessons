/* Stroke order & writing practice panels (Hanzi Writer, loaded lazily from jsDelivr).
   Attached by lesson.js through window.HSKHanziPractice.createPanel(word.hanzi).
   All markup is built with HSK.el / DOM APIs, never from HTML strings. */
(function () {
  "use strict";

  var H = window.HSK;
  var el = H.el;

  var LIB_URL = "https://cdn.jsdelivr.net/npm/hanzi-writer@3.7.3/dist/hanzi-writer.min.js";
  var LIB_INTEGRITY = "sha384-xd6VpwMU5AxPFzG/nyhXrW70SSR2usiUNV8RrA0wlOjYlCrZyzZC6JiR/mT51pm2";
  var LIB_TIMEOUT_MS = 15000;

  var BOARD_SIZE = 240;
  var PADDING = 12;
  var HINT_AFTER_MISSES = 3;

  var TEXT = {
    loading: "Loading stroke practice\u2026",
    idle: "Tap Animate to watch stroke order, or Practice to draw.",
    animated: "Stroke order shown. Tap Animate to replay, or Practice to draw.",
    mistake: "Mistake \u2014 try again.",
    libError: "Stroke practice could not be loaded. Check your internet connection and try again."
  };

  var HAN = /\p{Script=Han}/u;

  var panels = [];
  var libPromise = null;

  /* ---------- characters ---------- */

  /* Han characters of a word, code-point safe; duplicates and order are kept. */
  function hanChars(hanzi) {
    return Array.from(String(hanzi || "")).filter(function (ch) { return HAN.test(ch); });
  }

  /* ---------- library loading ---------- */

  function loadLibrary() {
    if (window.HanziWriter) return Promise.resolve(window.HanziWriter);
    if (libPromise) return libPromise;

    libPromise = new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      var timer = null;
      var settled = false;

      function fail() {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        script.onload = null;
        script.onerror = null;
        if (script.parentNode) script.parentNode.removeChild(script);
        libPromise = null;
        reject(new Error("Hanzi Writer failed to load"));
      }

      function done() {
        if (settled) return;
        if (!window.HanziWriter) { fail(); return; }
        settled = true;
        clearTimeout(timer);
        resolve(window.HanziWriter);
      }

      script.src = LIB_URL;
      script.integrity = LIB_INTEGRITY;
      script.crossOrigin = "anonymous";
      script.async = true;
      script.onload = done;
      script.onerror = fail;
      timer = setTimeout(fail, LIB_TIMEOUT_MS);
      document.head.appendChild(script);
    });
    return libPromise;
  }

  /* ---------- status & controls ---------- */

  function setStatus(p, text, kind) {
    p.status.textContent = text;
    p.status.className = "stroke-status" + (kind ? " is-" + kind : "");
  }

  /* action: enabled when the library and the active character's data are ready.
     pills: enabled once the library is ready. */
  function updateControls(p) {
    var ready = p.libReady && p.charReady && !p.dataFailed;
    p.buttons.forEach(function (b) { b.disabled = !ready; });
    p.pills.forEach(function (b) { b.disabled = !p.libReady; });
  }

  function activeChar(p) {
    return p.chars[p.activeIndex];
  }

  function targetLabel(p) {
    p.target.setAttribute("aria-label", "Stroke practice area for " + activeChar(p));
  }

  function applyOutline(p) {
    if (!p.writer) return;
    try {
      var r = p.outlineOn ? p.writer.showOutline() : p.writer.hideOutline();
      if (r && typeof r.catch === "function") r.catch(function () {});
    } catch (e) { /* data not available; nothing to show */ }
  }

  function showIdle(p) {
    p.mode = "idle";
    try { p.writer.showCharacter(); } catch (e) { /* ignore */ }
    applyOutline(p);
    setStatus(p, TEXT.idle);
  }

  function showDataError(p) {
    p.dataFailed = true;
    p.charReady = false;
    p.mode = "error";
    var msg = "Stroke data for " + activeChar(p) + " could not be loaded. Try again later";
    if (p.chars.length > 1) msg += " or choose another character";
    setStatus(p, msg + ".", "error");
    updateControls(p);
  }

  function showLibraryError(p) {
    p.mode = "error";
    setStatus(p, TEXT.libError, "error");
    updateControls(p);
  }

  /* ---------- character data ---------- */

  /* Load the active character into the panel's writer (creating it on first use). */
  function loadActiveCharacter(p) {
    var token = ++p.token;
    var char = activeChar(p);
    p.dataFailed = false;
    p.loadingData = true;
    p.mode = "loading";
    setStatus(p, TEXT.loading);
    updateControls(p);

    if (!p.writer) {
      p.target.replaceChildren();
      var size = Math.round(p.target.getBoundingClientRect().width) || BOARD_SIZE;
      p.size = size;
      p.writer = window.HanziWriter.create(p.target, char, {
        width: size,
        height: size,
        padding: PADDING,
        showOutline: p.outlineOn,
        showCharacter: true,
        strokeColor: "#1f2430",
        outlineColor: "#d9d4c7",
        drawingColor: "#b23a2c",
        highlightColor: "#1f6f6a",
        drawingWidth: 8,
        leniency: 1.0,
        showHintAfterMisses: HINT_AFTER_MISSES,
        onLoadCharDataError: function () { p.pendingDataError = true; }
      });
    } else {
      p.pendingDataError = false;
      try {
        p.writer.setCharacter(char);
      } catch (e) {
        p.pendingDataError = true;
      }
    }

    return Promise.resolve()
      .then(function () { return p.writer.getCharacterData(); })
      .then(function (data) {
        if (token !== p.token) return;
        p.loadingData = false;
        if (p.pendingDataError || !data || !Array.isArray(data.strokes)) { showDataError(p); return; }
        p.totalStrokes = data.strokes.length;
        p.charReady = true;
        showIdle(p);
        updateControls(p);
        resizePanel(p);
      })
      .catch(function () {
        if (token !== p.token) return;
        p.loadingData = false;
        showDataError(p);
      });
  }

  /* ---------- panel lifecycle ---------- */

  function openPanel(p) {
    p.active = true;
    p.mode = "loading";
    setStatus(p, TEXT.loading);
    updateControls(p);
    var token = p.token;

    loadLibrary().then(function () {
      p.libReady = true;
      if (!p.details.open) { updateControls(p); return; }
      if (p.writer && !p.dataFailed && !p.loadingData) {
        /* Reuse the existing writer; back to idle for the active character. */
        ++p.token;
        p.charReady = true;
        showIdle(p);
        updateControls(p);
        resizePanel(p);
        return;
      }
      if (p.writer && p.loadingData && token === p.token) return;
      loadActiveCharacter(p);
    }).catch(function () {
      if (!p.details.open) return;
      showLibraryError(p);
    });
  }

  function closePanel(p) {
    p.active = false;
    ++p.token;
    if (p.writer) {
      try { p.writer.cancelQuiz(); } catch (e) { /* ignore */ }
    }
    if (p.loadingData) {
      /* The in-flight load is now stale; the next open reloads the character. */
      p.loadingData = false;
      p.dataFailed = true;
    }
    p.mode = "idle";
  }

  function selectChar(p, index) {
    if (index === p.activeIndex && !p.dataFailed && p.mode !== "error") {
      p.pills.forEach(function (b, i) { b.setAttribute("aria-pressed", i === index ? "true" : "false"); });
      return;
    }
    p.activeIndex = index;
    p.pills.forEach(function (b, i) { b.setAttribute("aria-pressed", i === index ? "true" : "false"); });
    targetLabel(p);
    if (p.writer) {
      try { p.writer.cancelQuiz(); } catch (e) { /* ignore */ }
    }
    if (!window.HanziWriter) return;
    loadActiveCharacter(p);
  }

  /* ---------- actions ---------- */

  function animate(p) {
    if (!p.writer || p.dataFailed) return;
    var token = ++p.token;
    p.mode = "animating";
    try { p.writer.cancelQuiz(); } catch (e) { /* ignore */ }
    try { p.writer.showCharacter(); } catch (e) { /* ignore */ }
    applyOutline(p);
    setStatus(p, "Watch the stroke order for " + activeChar(p) + ".");
    var result;
    try {
      result = p.writer.animateCharacter();
    } catch (e) {
      return;
    }
    Promise.resolve(result).then(function (res) {
      if (token !== p.token) return;
      if (res && res.canceled) return;
      p.mode = "idle";
      setStatus(p, TEXT.animated);
    }).catch(function () { /* ignore */ });
  }

  function practice(p) {
    if (!p.writer || p.dataFailed) return;
    var token = ++p.token;
    var char = activeChar(p);
    p.mode = "quiz";

    Promise.resolve()
      .then(function () { return p.writer.getCharacterData(); })
      .then(function (data) {
        if (token !== p.token) return;
        var total = data && Array.isArray(data.strokes) ? data.strokes.length : p.totalStrokes;
        p.totalStrokes = total;
        p.writer.hideCharacter();
        applyOutline(p);
        setStatus(p, "Draw " + char + " stroke by stroke, starting with stroke 1 of " + total + ".");
        return p.writer.quiz({
          onCorrectStroke: function (d) {
            if (token !== p.token) return;
            var k = d.strokeNum + 1;
            var n = d.strokeNum + 1 + d.strokesRemaining;
            setStatus(p, "Nice! Stroke " + k + " of " + n);
          },
          onMistake: function (d) {
            if (token !== p.token) return;
            var text = TEXT.mistake;
            if (d.mistakesOnStroke < HINT_AFTER_MISSES) text += " (hint after 3 misses)";
            setStatus(p, text, "error");
          },
          onComplete: function (d) {
            if (token !== p.token) return;
            p.mode = "done";
            var m = d.totalMistakes;
            var who = p.chars.length === 1 ? char : p.word + " / " + char;
            setStatus(p, "Completed " + who + " with " + m + (m === 1 ? " mistake" : " mistakes") + "!", "success");
          }
        });
      })
      .catch(function () {
        if (token !== p.token) return;
        showDataError(p);
      });
  }

  function toggleOutline(p) {
    p.outlineOn = !p.outlineOn;
    p.outlineBtn.setAttribute("aria-pressed", p.outlineOn ? "true" : "false");
    if (p.dataFailed) return;
    applyOutline(p);
  }

  /* ---------- resize ---------- */

  function resizePanel(p) {
    if (!p.writer || !p.details.open) return;
    var size = Math.round(p.target.getBoundingClientRect().width);
    if (!size || size === p.size) return;
    p.size = size;
    try {
      var r = p.writer.updateDimensions({ width: size, height: size, padding: PADDING });
      if (r && typeof r.catch === "function") r.catch(function () {});
    } catch (e) { /* ignore */ }
  }

  window.addEventListener("resize", function () {
    panels.forEach(resizePanel);
  });

  /* ---------- panel creation ---------- */

  function createPanel(hanzi) {
    var chars = hanChars(hanzi);
    if (chars.length === 0) return null;

    var p = {
      word: String(hanzi || "").trim(),
      chars: chars,
      activeIndex: 0,
      writer: null,
      outlineOn: true,
      mode: "idle",
      token: 0,
      totalStrokes: 0,
      dataFailed: false,
      pendingDataError: false,
      loadingData: false,
      libReady: false,
      charReady: false,
      size: 0,
      pills: [],
      buttons: []
    };

    var body = el("div", { class: "stroke-body" });

    if (chars.length > 1) {
      var group = el("div", { class: "stroke-chars", role: "group", "aria-label": "Choose a character" });
      chars.forEach(function (ch, i) {
        var pill = el("button", { type: "button", class: "stroke-char", lang: "zh-Hans",
          "aria-pressed": i === 0 ? "true" : "false", disabled: true }, ch);
        pill.addEventListener("click", function () { selectChar(p, i); });
        p.pills.push(pill);
        group.appendChild(pill);
      });
      body.appendChild(group);
    }

    p.target = el("div", { class: "stroke-target", role: "img" });
    targetLabel(p);
    body.appendChild(el("div", { class: "stroke-board" }, p.target));

    var animateBtn = el("button", { type: "button", class: "stroke-btn", "data-action": "animate", disabled: true }, "Animate");
    var practiceBtn = el("button", { type: "button", class: "stroke-btn stroke-btn-primary", "data-action": "practice", disabled: true }, "Practice");
    p.outlineBtn = el("button", { type: "button", class: "stroke-btn", "data-action": "outline", "aria-pressed": "true", disabled: true }, "Outline");
    animateBtn.addEventListener("click", function () { animate(p); });
    practiceBtn.addEventListener("click", function () { practice(p); });
    p.outlineBtn.addEventListener("click", function () { toggleOutline(p); });
    p.buttons = [animateBtn, practiceBtn, p.outlineBtn];
    body.appendChild(el("div", { class: "stroke-controls" }, p.buttons));

    p.status = el("p", { class: "stroke-status", role: "status", "aria-live": "polite" }, TEXT.loading);
    body.appendChild(p.status);

    p.details = el("details", { class: "stroke-practice" },
      el("summary", null, "Stroke order & writing practice"),
      body);

    p.details.addEventListener("toggle", function () {
      if (p.details.open) {
        openPanel(p);
      } else {
        closePanel(p);
      }
    });

    panels.push(p);
    return p.details;
  }

  window.HSKHanziPractice = { createPanel: createPanel };
})();
