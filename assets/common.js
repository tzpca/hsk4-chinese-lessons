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

  window.ChineseLessons = {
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
    levelUrl: levelUrl,
    defaultLevel: defaultLevel,
    findLevel: findLevel,
    levelChapters: levelChapters,
    requestedLevel: requestedLevel
  };
})();
