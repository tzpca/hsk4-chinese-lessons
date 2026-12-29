/* Headword and sentence audio: native MP3 recordings, with the browser's zh-CN speech
   synthesis for headwords without a recording and for example and dialogue sentences.
   The manifest data/audio-manifest.json maps a headword (or "headword|pinyin" for the
   multi-reading homographs 长, 还, 得, 只) to an ASCII MP3 filename in assets/audio/.
   Built with DOM APIs only; no HTML strings are parsed. */
(function () {
  "use strict";

  var MANIFEST_URL = "data/audio-manifest.json";
  var FALLBACK = { basePath: "assets/audio/", entries: {} };
  var SVG_NS = "http://www.w3.org/2000/svg";

  var manifestPromise = null;
  var manifest = null;
  var player = null;
  var activeButton = null;
  var playToken = 0;

  function ready() {
    if (!manifestPromise) {
      manifestPromise = fetch(MANIFEST_URL, { cache: "no-cache" }).then(function (res) {
        if (!res.ok) throw new Error("audio manifest HTTP " + res.status);
        return res.json();
      }).then(function (data) {
        var ok = data && typeof data === "object" && data.entries && typeof data.entries === "object";
        manifest = ok ? {
          basePath: typeof data.basePath === "string" && data.basePath ? data.basePath : FALLBACK.basePath,
          entries: data.entries
        } : FALLBACK;
        return manifest;
      }).catch(function () {
        manifest = FALLBACK;
        return manifest;
      });
    }
    return manifestPromise;
  }

  /* Prefer the reading-specific key "hanzi|pinyin"; fall back to the bare headword.
     Homographs have no bare key, so an unknown reading resolves to null. */
  function resolve(hanzi, pinyin) {
    var m = manifest || FALLBACK;
    var hz = String(hanzi || "").trim();
    var py = String(pinyin || "").trim();
    if (!hz) return null;
    var entries = m.entries;
    var file = null;
    var keyed = hz + "|" + py;
    if (Object.prototype.hasOwnProperty.call(entries, keyed) && typeof entries[keyed] === "string") {
      file = entries[keyed];
    } else if (Object.prototype.hasOwnProperty.call(entries, hz) && typeof entries[hz] === "string") {
      file = entries[hz];
    }
    if (!file) return null;
    return { file: file, url: m.basePath + file };
  }

  var RATE_KEY = "chinese-lessons.audio-rate";

  /* Normalize to one of the two supported speeds. */
  function normalizeRate(value) {
    return Number(value) === 0.75 ? 0.75 : 1;
  }

  function readRate() {
    try {
      return normalizeRate(window.localStorage.getItem(RATE_KEY));
    } catch (e) {
      return 1;
    }
  }

  var rate = readRate();
  var utterance = null;

  function getRate() {
    return rate;
  }

  function hasTts() {
    return !!(window.speechSynthesis &&
      typeof window.speechSynthesis.speak === "function" &&
      typeof window.SpeechSynthesisUtterance === "function");
  }

  var chineseVoice = null;

  function refreshVoice() {
    chineseVoice = null;
    if (!hasTts() || typeof window.speechSynthesis.getVoices !== "function") return;
    var voices = [];
    try { voices = window.speechSynthesis.getVoices() || []; } catch (e) { voices = []; }
    var preferences = [/^zh[-_]CN/i, /^zh[-_](Hans|SG)/i, /^zh/i];
    for (var p = 0; p < preferences.length; p++) {
      for (var i = 0; i < voices.length; i++) {
        if (voices[i] && preferences[p].test(String(voices[i].lang || ""))) {
          chineseVoice = voices[i];
          return;
        }
      }
    }
  }

  function clearButton(btn) {
    if (!btn) return;
    btn.classList.remove("is-playing");
    btn.setAttribute("aria-pressed", "false");
  }

  function applyRate(audio) {
    if (!audio) return;
    try { audio.defaultPlaybackRate = rate; } catch (e) { /* ignore */ }
    audio.playbackRate = rate;
  }

  function getPlayer() {
    if (!player) {
      player = new Audio();
      player.preload = "none";
      var reset = function () {
        /* Media events are asynchronous: a delayed event from a stopped MP3 must not
           clear the state of a device-voice utterance or a newer clip. */
        if (activeButton && activeButton.getAttribute("data-audio-source") === "tts") return;
        if (activeButton && !player.paused && !player.ended && !player.error) return;
        clearButton(activeButton);
        activeButton = null;
      };
      player.addEventListener("ended", reset);
      player.addEventListener("pause", reset);
      player.addEventListener("error", reset);
      player.addEventListener("loadedmetadata", function () { applyRate(player); });
    }
    return player;
  }

  function stop() {
    playToken++;
    if (player && !player.paused) {
      try { player.pause(); } catch (e) { /* ignore */ }
    }
    if (player) {
      try { player.currentTime = 0; } catch (e) { /* not seekable yet */ }
    }
    utterance = null;
    if (hasTts()) {
      try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
    }
    clearButton(activeButton);
    activeButton = null;
  }

  function activate(btn) {
    activeButton = btn;
    btn.classList.add("is-playing");
    btn.setAttribute("aria-pressed", "true");
  }

  function play(btn, url) {
    var wasThis = activeButton === btn;
    stop();
    if (wasThis) return; /* clicking the playing button toggles it off */
    var audio = getPlayer();
    var token = playToken;
    activate(btn);
    audio.src = url;
    var p;
    try {
      applyRate(audio);
      p = audio.play();
    } catch (e) { p = null; stop(); return; }
    if (p && typeof p.catch === "function") {
      p.catch(function () {
        if (token === playToken) stop();
      });
    }
  }

  function speak(btn, text) {
    var wasThis = activeButton === btn;
    stop();
    if (wasThis || !hasTts()) return;
    var token = playToken;
    activate(btn);
    try {
      if (!chineseVoice) refreshVoice();
      var u = new window.SpeechSynthesisUtterance(text);
      u.lang = "zh-CN";
      u.rate = getRate();
      if (chineseVoice) u.voice = chineseVoice;
      var finish = function () {
        if (token !== playToken) return;
        clearButton(activeButton);
        activeButton = null;
        utterance = null;
      };
      u.onend = finish;
      u.onerror = finish;
      utterance = u; /* keep a reference until the utterance finishes */
      window.speechSynthesis.speak(u);
    } catch (e) {
      if (token === playToken) stop();
    }
  }

  function speakerIcon() {
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "18");
    svg.setAttribute("height", "18");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.setAttribute("class", "audio-icon");
    var body = document.createElementNS(SVG_NS, "path");
    body.setAttribute("d", "M4 9.5v5h3.2L12 18.5v-13L7.2 9.5H4z");
    body.setAttribute("fill", "currentColor");
    svg.appendChild(body);
    var wave1 = document.createElementNS(SVG_NS, "path");
    wave1.setAttribute("d", "M15 9a4 4 0 0 1 0 6");
    wave1.setAttribute("fill", "none");
    wave1.setAttribute("stroke", "currentColor");
    wave1.setAttribute("stroke-width", "1.8");
    wave1.setAttribute("stroke-linecap", "round");
    svg.appendChild(wave1);
    var wave2 = document.createElementNS(SVG_NS, "path");
    wave2.setAttribute("d", "M17.6 6.6a7.4 7.4 0 0 1 0 10.8");
    wave2.setAttribute("fill", "none");
    wave2.setAttribute("stroke", "currentColor");
    wave2.setAttribute("stroke-width", "1.8");
    wave2.setAttribute("stroke-linecap", "round");
    svg.appendChild(wave2);
    return svg;
  }

  function makeButton(className, source, title, label, onClick) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = className;
    btn.setAttribute("data-audio-source", source);
    btn.setAttribute("title", title);
    btn.setAttribute("aria-label", label);
    btn.setAttribute("aria-pressed", "false");
    btn.appendChild(speakerIcon());
    btn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      onClick(btn);
    });
    return btn;
  }

  /* Returns a native play button for a matched headword, a device-voice button when the
     headword has no recording and speech synthesis exists, or null. */
  function createButton(hanzi, pinyin) {
    var hit = resolve(hanzi, pinyin);
    var hz = String(hanzi || "").trim();
    var py = String(pinyin || "").trim();
    if (hit) {
      var btn = makeButton("audio-btn", "native", "Play native recording",
        "Play native recording: " + hz + " (" + py + ")", function (b) { play(b, hit.url); });
      btn.setAttribute("data-audio-file", hit.file);
      return btn;
    }
    if (!hz || !hasTts()) return null;
    return makeButton("audio-btn", "tts", "Play device voice",
      "Play device voice: " + hz + " (" + py + ")", function (b) { speak(b, hz); });
  }

  function createSentenceButton(text) {
    var spoken = text === null || text === undefined ? "" : String(text).trim();
    if (!hasTts() || !spoken) return null;
    return makeButton("audio-btn audio-btn-sm", "tts", "Play device voice",
      "Play device voice: " + spoken, function (b) { speak(b, spoken); });
  }

  function syncSpeedButtons() {
    var slow = rate === 0.75;
    var buttons = document.querySelectorAll(".speed-toggle");
    Array.prototype.forEach.call(buttons, function (btn) {
      btn.textContent = slow ? "0.75×" : "1×";
      btn.setAttribute("aria-pressed", slow ? "true" : "false");
      btn.setAttribute("aria-label", slow
        ? "Playback speed 0.75× — switch to 1×"
        : "Playback speed 1× — switch to 0.75×");
      btn.setAttribute("title", slow ? "Playback speed 0.75×" : "Playback speed 1×");
      btn.hidden = false;
    });
  }

  function updatePlaybackRate() {
    if (player) {
      try { applyRate(player); } catch (e) { /* ignore */ }
    }
    syncSpeedButtons();
  }

  function setRate(value) {
    rate = normalizeRate(value);
    try {
      window.localStorage.setItem(RATE_KEY, String(rate));
    } catch (e) {
      /* storage unavailable: the choice still applies to this page */
    }
    updatePlaybackRate();
    return rate;
  }

  function toggleRate() {
    return setRate(rate === 0.75 ? 1 : 0.75);
  }

  /* Create a synced speed button (used by full-screen flash cards). */
  function createSpeedButton(extraClass) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "speed-toggle" + (extraClass ? " " + extraClass : "");
    btn.hidden = false;
    var slow = rate === 0.75;
    btn.textContent = slow ? "0.75×" : "1×";
    btn.setAttribute("aria-pressed", slow ? "true" : "false");
    btn.setAttribute("aria-label", slow
      ? "Playback speed 0.75× — switch to 1×"
      : "Playback speed 1× — switch to 0.75×");
    btn.setAttribute("title", slow ? "Playback speed 0.75×" : "Playback speed 1×");
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      toggleRate();
    });
    return btn;
  }

  function init() {
    var header = document.getElementById("speed-toggle");
    if (header) {
      header.addEventListener("click", function () { toggleRate(); });
    }
    syncSpeedButtons();
  }

  refreshVoice();
  if (hasTts()) {
    if (typeof window.speechSynthesis.addEventListener === "function") {
      window.speechSynthesis.addEventListener("voiceschanged", refreshVoice);
    } else {
      window.speechSynthesis.onvoiceschanged = refreshVoice;
    }
  }

  window.addEventListener("storage", function (e) {
    if (e.key !== RATE_KEY && e.key !== null) return;
    rate = readRate();
    updatePlaybackRate();
  });

  window.addEventListener("pagehide", function () {
    if (activeButton) stop();
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.ChineseAudio = {
    ready: ready,
    resolve: resolve,
    stop: stop,
    createButton: createButton,
    createSentenceButton: createSentenceButton,
    hasTts: hasTts,
    getRate: getRate,
    setRate: setRate,
    toggleRate: toggleRate,
    syncSpeedButtons: syncSpeedButtons,
    createSpeedButton: createSpeedButton
  };
})();
