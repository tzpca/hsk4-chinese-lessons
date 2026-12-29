/* Headword audio (Phase 1): plays native MP3 recordings of vocabulary headwords.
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

  function clearButton(btn) {
    if (!btn) return;
    btn.classList.remove("is-playing");
    btn.setAttribute("aria-pressed", "false");
  }

  function getPlayer() {
    if (!player) {
      player = new Audio();
      player.preload = "none";
      var reset = function () {
        clearButton(activeButton);
        activeButton = null;
      };
      player.addEventListener("ended", reset);
      player.addEventListener("pause", reset);
      player.addEventListener("error", reset);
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
    clearButton(activeButton);
    activeButton = null;
  }

  function play(btn, url) {
    var wasThis = activeButton === btn && player && !player.paused;
    stop();
    if (wasThis) return; /* clicking the playing button toggles it off */
    var audio = getPlayer();
    var token = playToken;
    activeButton = btn;
    btn.classList.add("is-playing");
    btn.setAttribute("aria-pressed", "true");
    audio.src = url;
    var p;
    try { p = audio.play(); } catch (e) { p = null; stop(); return; }
    if (p && typeof p.catch === "function") {
      p.catch(function () {
        if (token === playToken) stop();
      });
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

  /* Returns a play button for a matched headword, or null when there is no recording. */
  function createButton(hanzi, pinyin) {
    var hit = resolve(hanzi, pinyin);
    if (!hit) return null;
    var hz = String(hanzi || "").trim();
    var py = String(pinyin || "").trim();
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "audio-btn";
    btn.setAttribute("data-audio-file", hit.file);
    btn.setAttribute("aria-label", "Listen to " + hz + " (" + py + ")");
    btn.setAttribute("aria-pressed", "false");
    btn.appendChild(speakerIcon());
    btn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      play(btn, hit.url);
    });
    return btn;
  }

  window.ChineseAudio = {
    ready: ready,
    resolve: resolve,
    stop: stop,
    createButton: createButton
  };
})();
