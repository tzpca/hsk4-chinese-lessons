/* Shared helpers for the Chinese lessons site.
   All text that comes from JSON is inserted with DOM APIs / textContent, never as HTML. */
(function () {
  "use strict";

  var DATA_BASE = "data/";

  /* Create an element: el("p", { class: "note" }, child, "text", ...) */
  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (name) {
        var value = attrs[name];
        if (value === null || value === undefined || value === false) return;
        node.setAttribute(name, value === true ? "" : String(value));
      });
    }
    for (var i = 2; i < arguments.length; i++) append(node, arguments[i]);
    return node;
  }

  function append(parent, child) {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) {
      child.forEach(function (c) { append(parent, c); });
    } else if (child instanceof Node) {
      parent.appendChild(child);
    } else {
      parent.appendChild(document.createTextNode(String(child)));
    }
  }

  function isLangWrapper(value) {
    return !!value && typeof value === "object" && !Array.isArray(value) &&
      typeof value.lang === "string" && "content" in value;
  }

  /* Returns { lang, content } for a RichText that may be a language wrapper. */
  function unwrapLang(rich) {
    if (isLangWrapper(rich)) return { lang: rich.lang, content: rich.content };
    return { lang: null, content: rich };
  }

  function appendSegment(parent, seg) {
    if (seg === null || seg === undefined) return;
    if (typeof seg === "string" || typeof seg === "number") {
      parent.appendChild(document.createTextNode(String(seg)));
      return;
    }
    if (typeof seg !== "object") return;
    if (typeof seg.pattern === "string") {
      parent.appendChild(el("span", { class: "pattern" }, seg.pattern));
    } else if (typeof seg.blank === "string") {
      parent.appendChild(el("span", { class: "blank" }, seg.blank));
    } else if (typeof seg.b === "string") {
      parent.appendChild(el("b", null, seg.b));
    } else if (typeof seg.zh === "string") {
      parent.appendChild(el("span", { lang: "zh-Hans" }, seg.zh));
    }
    /* Unknown segment types are ignored. */
  }

  /* Append a RichText (string, segment array, or language wrapper) to parent.
     If the RichText carries a language wrapper, langAttrTarget (or parent) gets the lang attribute. */
  function appendRich(parent, rich, langAttrTarget) {
    var u = unwrapLang(rich);
    if (u.lang) (langAttrTarget || parent).setAttribute("lang", u.lang);
    var content = u.content;
    if (Array.isArray(content)) {
      content.forEach(function (seg) { appendSegment(parent, seg); });
    } else {
      appendSegment(parent, content);
    }
  }

  /* Create an element whose content is a RichText; a language wrapper sets lang on the element. */
  function richEl(tag, attrs, rich) {
    var node = el(tag, attrs);
    appendRich(node, rich);
    return node;
  }

  /* Plain text of a RichText (for titles, comparisons). */
  function richText(rich) {
    var content = unwrapLang(rich).content;
    if (Array.isArray(content)) return content.map(richText).join("");
    if (content === null || content === undefined) return "";
    if (typeof content === "object") {
      var keys = ["pattern", "blank", "b", "zh"];
      for (var i = 0; i < keys.length; i++) {
        if (typeof content[keys[i]] === "string") return content[keys[i]];
      }
      return "";
    }
    return String(content);
  }

  function fetchJSON(path) {
    return fetch(path, { cache: "no-cache" }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status + " for " + path);
      return res.json();
    });
  }

  function loadManifest() {
    return fetchJSON(DATA_BASE + "index.json").then(function (manifest) {
      if (!manifest || !Array.isArray(manifest.levels) || manifest.levels.length === 0) {
        throw new Error("Invalid manifest");
      }
      return manifest;
    });
  }

  function loadChapterFile(entry) {
    return fetchJSON(DATA_BASE + entry.file).then(function (chapter) {
      if (!chapter || !Array.isArray(chapter.words)) throw new Error("Invalid chapter file");
      return chapter;
    });
  }

  /* "01" -> "Chapter 1" number */
  function chapterNumber(id) {
    var n = parseInt(id, 10);
    return isNaN(n) ? String(id) : String(n);
  }

  function chapterLabel(id) {
    return "Chapter " + chapterNumber(id);
  }

  /* Canonical lesson URL: "lesson.html?level=4&chapter=01". */
  function lessonUrl(levelId, chapterId) {
    return "lesson.html?level=" + encodeURIComponent(levelId) + "&chapter=" + encodeURIComponent(chapterId);
  }

  /* Home page for one level: "index.html?level=4". */
  function levelUrl(levelId) {
    return "index.html?level=" + encodeURIComponent(levelId);
  }

  /* Flash card deck URL: "flashcards.html?level=4&deck=chapter&chapter=01".
     chapterId is only added for the chapter deck. */
  function flashcardsUrl(levelId, deck, chapterId) {
    var url = "flashcards.html?level=" + encodeURIComponent(levelId) + "&deck=" + encodeURIComponent(deck);
    if (deck === "chapter" && chapterId) url += "&chapter=" + encodeURIComponent(chapterId);
    return url;
  }

  /* Flags ("Flag for review"), shared by the home page and the flash card page.
     Stored in localStorage["chinese-lessons.flags"] as { "<levelId>:<hanzi>": true },
     or { "<levelId>:<hanzi>:<pinyin>": true } for a homograph, or { "<levelId>:<hanzi>:<sense>": true } for a same-reading multi-sense entry (see wordFlagId).
     If storage is unavailable, flags live in memory for the current page visit. */
  var FLAGS_KEY = "chinese-lessons.flags";
  var memoryFlags = null;

  function flagKey(levelId, hanzi) {
    return String(levelId) + ":" + String(hanzi || "").trim();
  }

  function readFlags() {
    if (memoryFlags) return memoryFlags;
    var flags = {};
    try {
      var raw = window.localStorage.getItem(FLAGS_KEY);
      var parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        Object.keys(parsed).forEach(function (k) {
          if (parsed[k] === true) flags[k] = true;
        });
      }
    } catch (e) {
      flags = {};
    }
    return flags;
  }

  function writeFlags(flags) {
    try {
      window.localStorage.setItem(FLAGS_KEY, JSON.stringify(flags));
      memoryFlags = null;
    } catch (e) {
      memoryFlags = flags; /* storage unavailable: keep for this visit */
    }
  }

  function isFlagged(levelId, hanzi) {
    return readFlags()[flagKey(levelId, hanzi)] === true;
  }

  /* Sets the flag and returns the new state. */
  function setFlag(levelId, hanzi, on) {
    var flags = readFlags();
    var key = flagKey(levelId, hanzi);
    if (on) flags[key] = true;
    else delete flags[key];
    writeFlags(flags);
    return !!on;
  }

  function normLevelId(value) {
    return typeof value === "string" ? value.trim().toLowerCase() : "";
  }

  function levelId(level) {
    return level && typeof level === "object" ? normLevelId(level.id) : "";
  }

  /* The level used when ?level= is absent: manifest.defaultLevel if it matches a level, else levels[0]. */
  function defaultLevel(manifest) {
    var wanted = normLevelId(manifest.defaultLevel);
    if (wanted) {
      for (var i = 0; i < manifest.levels.length; i++) {
        if (levelId(manifest.levels[i]) === wanted) return manifest.levels[i];
      }
    }
    return manifest.levels[0];
  }

  /* The level whose id equals rawId (trimmed, case-insensitive), or null. */
  function findLevel(manifest, rawId) {
    var wanted = normLevelId(rawId);
    if (!wanted) return null;
    for (var i = 0; i < manifest.levels.length; i++) {
      if (levelId(manifest.levels[i]) === wanted) return manifest.levels[i];
    }
    return null;
  }

  function levelChapters(level) {
    return level && Array.isArray(level.chapters) ? level.chapters : [];
  }

  /* ?level= from the current URL: { present, id }. An absent or empty value is present: false. */
  function requestedLevel() {
    var raw = new URLSearchParams(window.location.search).get("level");
    var id = normLevelId(raw);
    return { present: id !== "", id: id };
  }

  /* Homographs: a hanzi taught with more than one distinct pinyin in the same level
     (Level 2 长 cháng "long" and zhǎng "to grow"). Such words are kept as separate
     flash cards and flags; a repeated hanzi with the same pinyin (Level 4 省 shěng)
     stays one card with the plain "<levelId>:<hanzi>" key. */
  function normPinyin(p) {
    return String(p || "").trim().toLowerCase();
  }

  function wordsOf(c) {
    if (!c) return [];
    if (Array.isArray(c.words)) return c.words;
    if (c.chapter && Array.isArray(c.chapter.words)) return c.chapter.words;
    return [];
  }

  /* chapters: array of { words } or { chapter: { words } }. Returns { [hanzi]: true }. */
  function homographsOf(chapters) {
    var readings = {};
    (Array.isArray(chapters) ? chapters : []).forEach(function (c) {
      wordsOf(c).forEach(function (w) {
        var hz = String((w && w.hanzi) || "").trim();
        if (!hz) return;
        if (!readings[hz]) readings[hz] = {};
        readings[hz][normPinyin(w.pinyin)] = true;
      });
    });
    var out = {};
    Object.keys(readings).forEach(function (hz) {
      if (Object.keys(readings[hz]).length > 1) out[hz] = true;
    });
    return out;
  }

  /* Identity of a word within its level, used for deduplication and as the flag id. */
  function wordFlagId(hanzi, pinyin, homographs, sense) {
    var hz = String(hanzi || "").trim();
    if (homographs && homographs[hz]) return hz + ":" + normPinyin(pinyin);
    var s = String(sense || "").trim().toLowerCase();
    return s ? hz + ":" + s : hz;
  }


  /* Site footer: primary text plus the word-audio credit line (CC BY-SA 4.0).
     Built with DOM APIs; the static HTML shells carry the same credit markup. */
  var AUDIO_REPO_URL = "https://github.com/hugolpz/audio-cmn/";
  var AUDIO_LICENSE_URL = "https://creativecommons.org/licenses/by-sa/4.0/";

  function renderFooter(footerEl, primaryText) {
    if (!footerEl) return;
    var primary = el("span", { class: "footer-primary" }, String(primaryText === null || primaryText === undefined ? "" : primaryText));
    var credit = el("p", { class: "footer-credit" },
      "Word audio: ",
      el("a", { href: AUDIO_REPO_URL, rel: "noopener noreferrer" }, "Audio-CMN"),
      " (CC BY-SA 4.0, 2015), Chen Wang, Yue Tan, Nicolas Vion, Hugo Pierre Lopez · ",
      el("a", { href: AUDIO_LICENSE_URL, rel: "noopener noreferrer" }, "CC BY-SA 4.0"));
    footerEl.replaceChildren(primary, credit);
  }

  window.ChineseLessons = {
    renderFooter: renderFooter,
    el: el,
    append: append,
    isLangWrapper: isLangWrapper,
    unwrapLang: unwrapLang,
    appendRich: appendRich,
    richEl: richEl,
    richText: richText,
    fetchJSON: fetchJSON,
    loadManifest: loadManifest,
    loadChapterFile: loadChapterFile,
    chapterNumber: chapterNumber,
    chapterLabel: chapterLabel,
    lessonUrl: lessonUrl,
    flashcardsUrl: flashcardsUrl,
    flagsKey: FLAGS_KEY,
    flagKey: flagKey,
    readFlags: readFlags,
    isFlagged: isFlagged,
    setFlag: setFlag,
    normPinyin: normPinyin,
    homographsOf: homographsOf,
    wordFlagId: wordFlagId,
    levelUrl: levelUrl,
    defaultLevel: defaultLevel,
    findLevel: findLevel,
    levelChapters: levelChapters,
    requestedLevel: requestedLevel
  };
})();
