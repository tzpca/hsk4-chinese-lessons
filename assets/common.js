/* Shared helpers for the HSK 4 lessons site.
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
      if (!manifest || !Array.isArray(manifest.chapters)) throw new Error("Invalid manifest");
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

  function chapterUrl(id) {
    return "lesson.html?chapter=" + encodeURIComponent(id);
  }

  window.HSK = {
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
    chapterUrl: chapterUrl
  };
})();
