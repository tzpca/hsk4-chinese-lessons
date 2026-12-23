/* Stroke order & writing practice panels (Hanzi Writer, loaded lazily from jsDelivr).
   Attached by lesson.js through window.HSKHanziPractice.createPanel(word.hanzi).
   Each panel has two panes: a compact stroke-order preview (Replay, Loop) and a
   larger writing canvas that starts in quiz mode (Outline, Try again, status).
   All markup is built with HSK.el / DOM APIs, never from HTML strings. */
(function () {
  "use strict";

  var H = window.HSK;
  var el = H.el;

  var LIB_URL = "https://cdn.jsdelivr.net/npm/hanzi-writer@3.7.3/dist/hanzi-writer.min.js";
  var LIB_INTEGRITY = "sha384-xd6VpwMU5AxPFzG/nyhXrW70SSR2usiUNV8RrA0wlOjYlCrZyzZC6JiR/mT51pm2";
  var LIB_TIMEOUT_MS = 15000;

  var PREVIEW_FALLBACK_SIZE = 120;
  var WRITE_FALLBACK_SIZE = 240;
  var PADDING = 6;
  var DRAWING_WIDTH = 26;
  var HINT_AFTER_MISSES = 3;

  var TEXT = {
    loading: "Loading stroke practice\u2026",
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

  function prefersReducedMotion() {
    try {
      return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch (e) {
      return false;
    }
  }

  function ignore(r) {
    if (r && typeof r.catch === "function") r.catch(function () {});
    return r;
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

  /* buttons: enabled when the library and the active character's data are ready.
     pills: enabled once the library is ready. */
  function updateControls(p) {
    var ready = p.libReady && p.charReady && !p.dataFailed;
    p.buttons.forEach(function (b) { b.disabled = !ready; });
    p.pills.forEach(function (b) { b.disabled = !p.libReady; });
  }

  function activeChar(p) {
    return p.chars[p.activeIndex];
  }

  function targetLabels(p) {
    var ch = activeChar(p);
    p.previewTarget.setAttribute("aria-label", "Stroke order animation for " + ch);
    p.writeTarget.setAttribute("aria-label", "Writing practice area for " + ch);
  }

  function reflectToggles(p) {
    p.loopBtn.setAttribute("aria-pressed", p.loopOn ? "true" : "false");
    p.outlineBtn.setAttribute("aria-pressed", p.outlineOn ? "true" : "false");
  }

  function isReady(p) {
    return !!(p.details.open && p.charReady && !p.dataFailed && p.previewWriter && p.writeWriter);
  }

  function showDataError(p) {
    p.dataFailed = true;
    p.charReady = false;
    discardWriters(p);
    var msg = "Stroke data for " + activeChar(p) + " could not be loaded. Try again later";
    if (p.chars.length > 1) msg += " or choose another character";
    setStatus(p, msg + ".", "error");
    updateControls(p);
  }

  function showLibraryError(p) {
    setStatus(p, TEXT.libError, "error");
    updateControls(p);
  }

  /* ---------- writers ---------- */

  /* Stop the preview loop cleanly and leave the full static character.
     pauseAnimation() is not used: it only pauses, and the loop would resume. */
  function stopPreview(p) {
    if (!p.previewWriter) return;
    try { ignore(p.previewWriter.showCharacter()); } catch (e) { /* ignore */ }
  }

  function cancelQuiz(p) {
    if (!p.writeWriter) return;
    try { p.writeWriter.cancelQuiz(); } catch (e) { /* ignore */ }
  }

  function discardWriters(p) {
    stopPreview(p);
    cancelQuiz(p);
    p.previewWriter = null;
    p.writeWriter = null;
    p.previewTarget.replaceChildren();
    p.writeTarget.replaceChildren();
  }

  function contentSize(target, fallback) {
    return target.clientWidth || fallback;
  }

  /* Start the preview animation according to the Loop state. */
  function startPreview(p) {
    if (!p.previewWriter || !p.details.open) return;
    try {
      if (p.loopOn) ignore(p.previewWriter.loopCharacterAnimation());
      else ignore(p.previewWriter.showCharacter());
    } catch (e) { /* ignore */ }
  }

  /* Start a fresh quiz on the writing canvas (character load, Try again, reopen). */
  function startQuiz(p) {
    if (!isReady(p)) return;
    var writer = p.writeWriter;
    var token = p.token;
    var quizToken = ++p.quizToken;
    var char = activeChar(p);
    var total = p.totalStrokes;

    function current() {
      return token === p.token && quizToken === p.quizToken && p.details.open;
    }

    try {
      writer.cancelQuiz();
      ignore(writer.hideCharacter({ duration: 0 }));
      ignore(p.outlineOn ? writer.showOutline({ duration: 0 }) : writer.hideOutline({ duration: 0 }));
    } catch (e) { /* ignore */ }

    setStatus(p, "Draw " + char + " stroke by stroke, starting with stroke 1 of " + total + ".");

    try {
      ignore(writer.quiz({
        showHintAfterMisses: HINT_AFTER_MISSES,
        highlightOnComplete: true,
        onCorrectStroke: function (d) {
          if (!current()) return;
          var k = d.strokeNum + 1;
          var n = d.strokeNum + 1 + d.strokesRemaining;
          setStatus(p, "Nice! Stroke " + k + " of " + n);
        },
        onMistake: function (d) {
          if (!current()) return;
          var text = TEXT.mistake;
          if (d.mistakesOnStroke < HINT_AFTER_MISSES) text += " (hint after 3 misses)";
          setStatus(p, text, "error");
        },
        onComplete: function (d) {
          if (!current()) return;
          var m = d.totalMistakes;
          var who = p.chars.length === 1 ? char : p.word + " / " + char;
          setStatus(p, "Completed " + who + " with " + m + (m === 1 ? " mistake" : " mistakes") + "!", "success");
        }
      }));
    } catch (e) { /* ignore */ }
  }

  /* Create both writers for the active character. */
  function mountActiveCharacter(p) {
    var token = ++p.token;
    var char = activeChar(p);
    discardWriters(p);
    p.dataFailed = false;
    p.charReady = false;
    p.loadingData = true;
    p.pendingDataError = false;
    setStatus(p, TEXT.loading);
    updateControls(p);
    reflectToggles(p);
    targetLabels(p);

    var previewSize = contentSize(p.previewTarget, PREVIEW_FALLBACK_SIZE);
    var writeSize = contentSize(p.writeTarget, WRITE_FALLBACK_SIZE);
    p.previewSize = previewSize;
    p.writeSize = writeSize;

    try {
      p.previewWriter = window.HanziWriter.create(p.previewTarget, char, {
        width: previewSize,
        height: previewSize,
        padding: PADDING,
        showOutline: true,
        showCharacter: true,
        strokeColor: "#1f2430",
        outlineColor: "#d9d4c7",
        delayBetweenLoops: 1500,
        delayBetweenStrokes: 400,
        strokeAnimationSpeed: 1
      });
      p.writeWriter = window.HanziWriter.create(p.writeTarget, char, {
        width: writeSize,
        height: writeSize,
        padding: PADDING,
        showOutline: p.outlineOn,
        showCharacter: false,
        strokeColor: "#1f2430",
        outlineColor: "#d9d4c7",
        drawingColor: "#b23a2c",
        highlightColor: "#1f6f6a",
        drawingWidth: DRAWING_WIDTH,
        leniency: 1.0,
        showHintAfterMisses: HINT_AFTER_MISSES,
        highlightOnComplete: true,
        onLoadCharDataError: function () { p.pendingDataError = true; }
      });
    } catch (e) {
      p.loadingData = false;
      showDataError(p);
      return Promise.resolve();
    }

    var previewWriter = p.previewWriter;
    var writeWriter = p.writeWriter;

    return Promise.all([
      Promise.resolve().then(function () { return previewWriter.getCharacterData(); }),
      Promise.resolve().then(function () { return writeWriter.getCharacterData(); })
    ]).then(function (results) {
      if (token !== p.token) return;
      p.loadingData = false;
      var data = results[1] || results[0];
      var bad = results.some(function (d) { return !d || !Array.isArray(d.strokes); });
      if (p.pendingDataError || bad) { showDataError(p); return; }
      p.totalStrokes = data.strokes.length;
      p.charReady = true;
      updateControls(p);
      if (!p.details.open) return;
      resizePanel(p);
      startPreview(p);
      startQuiz(p);
    }).catch(function () {
      if (token !== p.token) return;
      p.loadingData = false;
      showDataError(p);
    });
  }

  /* ---------- panel lifecycle ---------- */

  function openPanel(p) {
    setStatus(p, TEXT.loading);
    updateControls(p);

    loadLibrary().then(function () {
      p.libReady = true;
      if (!p.details.open) { updateControls(p); return; }
      if (p.previewWriter && p.writeWriter && p.charReady && !p.dataFailed && !p.loadingData) {
        /* Reuse the mounted writers: restart the preview per Loop and a fresh quiz. */
        ++p.token;
        resizePanel(p);
        startPreview(p);
        startQuiz(p);
        updateControls(p);
        return;
      }
      if (p.loadingData && p.previewWriter) return;
      mountActiveCharacter(p);
    }).catch(function () {
      if (!p.details.open) return;
      showLibraryError(p);
    });
  }

  function closePanel(p) {
    ++p.token;
    ++p.quizToken;
    cancelQuiz(p);
    stopPreview(p);
    if (p.loadingData) {
      /* The in-flight load is now stale; the next open reloads the character. */
      p.loadingData = false;
      p.dataFailed = true;
    }
  }

  function selectChar(p, index) {
    if (index === p.activeIndex && !p.dataFailed && p.charReady) {
      p.pills.forEach(function (b, i) { b.setAttribute("aria-pressed", i === index ? "true" : "false"); });
      return;
    }
    p.activeIndex = index;
    p.pills.forEach(function (b, i) { b.setAttribute("aria-pressed", i === index ? "true" : "false"); });
    targetLabels(p);
    stopPreview(p);
    cancelQuiz(p);
    if (!window.HanziWriter || !p.details.open) { ++p.token; return; }
    mountActiveCharacter(p);
  }

  /* ---------- actions ---------- */

  function replay(p) {
    if (!isReady(p)) return;
    try {
      if (p.loopOn) ignore(p.previewWriter.loopCharacterAnimation());
      else ignore(p.previewWriter.animateCharacter());
    } catch (e) { /* ignore */ }
  }

  function toggleLoop(p) {
    p.loopOn = !p.loopOn;
    p.loopBtn.setAttribute("aria-pressed", p.loopOn ? "true" : "false");
    if (!isReady(p)) return;
    try {
      if (p.loopOn) ignore(p.previewWriter.loopCharacterAnimation());
      else ignore(p.previewWriter.showCharacter());
    } catch (e) { /* ignore */ }
  }

  function toggleOutline(p) {
    p.outlineOn = !p.outlineOn;
    p.outlineBtn.setAttribute("aria-pressed", p.outlineOn ? "true" : "false");
    if (!p.writeWriter || p.dataFailed || !p.charReady) return;
    try {
      ignore(p.outlineOn ? p.writeWriter.showOutline() : p.writeWriter.hideOutline());
    } catch (e) { /* data not available; nothing to show */ }
  }

  function tryAgain(p) {
    if (!isReady(p)) return;
    startQuiz(p);
  }

  /* ---------- resize ---------- */

  function syncWriterSize(writer, target, stored, fallback) {
    var size = contentSize(target, 0);
    if (!size || size === stored) return stored;
    if (writer) {
      try {
        ignore(writer.updateDimensions({ width: size, height: size, padding: PADDING }));
      } catch (e) { /* ignore */ }
    }
    return size;
  }

  function resizePanel(p) {
    if (!p.details.open) return;
    p.previewSize = syncWriterSize(p.previewWriter, p.previewTarget, p.previewSize);
    p.writeSize = syncWriterSize(p.writeWriter, p.writeTarget, p.writeSize);
  }

  window.addEventListener("resize", function () {
    panels.forEach(resizePanel);
  });

  /* ---------- panel creation ---------- */

  function makeButton(action, label, pressed) {
    var attrs = { type: "button", class: "stroke-btn", "data-action": action, disabled: true };
    if (pressed !== undefined) attrs["aria-pressed"] = pressed ? "true" : "false";
    return el("button", attrs, label);
  }

  function createPanel(hanzi) {
    var chars = hanChars(hanzi);
    if (chars.length === 0) return null;

    var p = {
      word: String(hanzi || "").trim(),
      chars: chars,
      activeIndex: 0,
      previewWriter: null,
      writeWriter: null,
      loopOn: !prefersReducedMotion(),
      outlineOn: true,
      token: 0,
      quizToken: 0,
      totalStrokes: 0,
      dataFailed: false,
      pendingDataError: false,
      loadingData: false,
      libReady: false,
      charReady: false,
      previewSize: 0,
      writeSize: 0,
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

    /* Preview pane */
    var previewPane = el("div", { class: "stroke-preview stroke-pane", role: "group", "aria-label": "Stroke order animation" });
    previewPane.appendChild(el("p", { class: "stroke-pane-title" }, "Stroke order"));
    p.previewTarget = el("div", { class: "stroke-target stroke-preview-target", role: "img" });
    previewPane.appendChild(el("div", { class: "stroke-preview-board" }, p.previewTarget));
    p.replayBtn = makeButton("replay", "Replay");
    p.loopBtn = makeButton("loop", "Loop", p.loopOn);
    p.replayBtn.addEventListener("click", function () { replay(p); });
    p.loopBtn.addEventListener("click", function () { toggleLoop(p); });
    previewPane.appendChild(el("div", { class: "stroke-preview-controls" }, [p.replayBtn, p.loopBtn]));

    /* Writing pane */
    var writePane = el("div", { class: "stroke-write stroke-pane", role: "group", "aria-label": "Writing practice" });
    writePane.appendChild(el("p", { class: "stroke-pane-title" }, "Write"));
    p.writeTarget = el("div", { class: "stroke-target stroke-write-target", role: "img" });
    writePane.appendChild(el("div", { class: "stroke-board" }, p.writeTarget));
    p.outlineBtn = makeButton("outline", "Outline", p.outlineOn);
    p.resetBtn = makeButton("reset", "Try again");
    p.outlineBtn.addEventListener("click", function () { toggleOutline(p); });
    p.resetBtn.addEventListener("click", function () { tryAgain(p); });
    writePane.appendChild(el("div", { class: "stroke-controls" }, [p.outlineBtn, p.resetBtn]));
    p.status = el("p", { class: "stroke-status", role: "status", "aria-live": "polite" }, TEXT.loading);
    writePane.appendChild(p.status);

    p.buttons = [p.replayBtn, p.loopBtn, p.outlineBtn, p.resetBtn];
    targetLabels(p);

    body.appendChild(el("div", { class: "stroke-layout" }, [previewPane, writePane]));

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
