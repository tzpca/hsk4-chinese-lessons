/* Lesson page: renders one chapter (lesson.html?level=4&chapter=01; a missing ?level= uses the
   default level, so legacy lesson.html?chapter=01 keeps working) from data/. */
(function () {
  "use strict";

  var H = window.ChineseLessons;
  var el = H.el;

  var main = document.getElementById("content");
  var SITE_NAME = "Chinese Lessons";

  function levelLabel(level) {
    return typeof level.label === "string" && level.label ? level.label : String(level.id || "");
  }

  function allChaptersText(level) {
    return "← All " + levelLabel(level) + " chapters";
  }

  /* Header back-link: level-scoped when the level is known. */
  function setHeaderBackLink(level) {
    var link = document.getElementById("all-chapters");
    if (!link || !level) return;
    link.textContent = allChaptersText(level);
    link.setAttribute("href", H.levelUrl(String(level.id || "")));
  }

  /* Normalise ?chapter=: "1" -> "01"; must be digits, at least one. */
  function requestedChapter() {
    var raw = new URLSearchParams(window.location.search).get("chapter");
    if (raw === null) return null;
    raw = raw.trim();
    if (!/^[0-9]+$/.test(raw)) return null;
    if (raw.length < 2) raw = ("0" + raw).slice(-2);
    return raw;
  }

  /* Back link for error pages: "← All <label> chapters" when the level is known, else generic. */
  function backLink(level) {
    if (level) {
      return el("a", { class: "btn", href: H.levelUrl(String(level.id || "")) }, allChaptersText(level));
    }
    return el("a", { class: "btn", href: "index.html" }, "← All chapters");
  }

  function statusMessage(heading, text, level) {
    return el("section", { class: "status-message" },
      el("h1", null, heading),
      el("p", null, text),
      el("p", null, backLink(level))
    );
  }

  function showNotFound(level) {
    document.title = "Chapter not found · " + SITE_NAME;
    setHeaderBackLink(level);
    main.replaceChildren(statusMessage("Chapter not found.",
      "This chapter does not exist or the link is incomplete.", level));
  }

  function showLevelNotFound() {
    document.title = "Level not found · " + SITE_NAME;
    main.replaceChildren(statusMessage("Level not found.",
      "This level does not exist.", null));
  }

  function showLoadError(level) {
    document.title = "Could not load chapter · " + SITE_NAME;
    setHeaderBackLink(level);
    main.replaceChildren(statusMessage("Could not load this chapter.",
      "Something went wrong while loading the lesson data. Please try again later.", level));
  }

  function renderHead(chapter, id, level) {
    var label = H.chapterLabel(id);
    var words = chapter.words.map(function (w) { return String(w.hanzi || ""); });
    return el("div", { class: "lesson-head" },
      el("span", { class: "kicker" }, label + " · " +
        (typeof level.kicker === "string" && level.kicker ? level.kicker : levelLabel(level))),
      el("h1", null, label + ": " + String(chapter.title || "")),
      el("p", { class: "subtitle" }, words.join(" · "))
    );
  }

  function renderToc(chapter) {
    var words = chapter.words;
    var items = words.map(function (w, i) {
      var hanzi = String(w.hanzi || "");
      var pinyin = String(w.pinyin || "");
      var gloss = w.shortMeaning ? String(w.shortMeaning) : "";
      var label = (i + 1) + ". " + hanzi + " " + pinyin + (gloss ? " \u2014 " + gloss : "");
      return el("li", null,
        el("a", { href: "#w" + (i + 1), "aria-label": label },
          el("span", { class: "toc-num", "aria-hidden": "true" }, String(i + 1)),
          el("span", { class: "toc-word" },
            el("span", { class: "toc-hanzi", lang: "zh-Hans" }, hanzi),
            el("span", { class: "toc-py" }, pinyin))));
    });
    var foot = hasExercises(chapter)
      ? el("p", { class: "toc-foot" }, el("a", { href: "#exercises" }, "Practice exercises \u2193"))
      : null;
    return el("details", { class: "toc", open: true },
      el("summary", null,
        el("strong", null, "In this chapter"),
        el("span", { class: "toc-count" }, words.length + (words.length === 1 ? " word" : " words"))),
      el("nav", { "aria-label": "Words in this chapter" },
        el("ol", { class: "toc-grid" }, items),
        foot));
  }

  function renderWord(word, index, total) {
    var pos = Array.isArray(word.pos) ? word.pos : (word.pos ? [word.pos] : []);
    var usage = Array.isArray(word.usage) ? word.usage : [];
    var examples = Array.isArray(word.examples) ? word.examples : [];

    var section = el("section", { class: "word", id: "w" + (index + 1) },
      el("div", { class: "word-head" },
        el("span", { class: "num" }, (index + 1) + " / " + total),
        el("span", { class: "hanzi", lang: "zh-Hans" }, String(word.hanzi || "")),
        el("span", { class: "pinyin" }, String(word.pinyin || "")),
        pos.map(function (p) { return el("span", { class: "pos" }, String(p)); })
      ),
      el("p", { class: "meaning" }, el("strong", null, "Meaning:"), " " + String(word.meaning || "")),
      el("div", { class: "usage" },
        el("h3", null, "Usage & patterns"),
        el("ul", null, usage.map(function (u) { return H.richEl("li", null, u); }))
      ),
      el("h3", null, "Example sentences"),
      el("div", { class: "examples" }, examples.map(function (ex) {
        return el("div", { class: "example" },
          H.richEl("div", { class: "zh", lang: "zh-Hans" }, ex.zh),
          el("div", { class: "py" }, String(ex.pinyin || "")),
          el("div", { class: "en" }, String(ex.en || ""))
        );
      }))
    );
    if (window.HanziPractice && typeof window.HanziPractice.createPanel === "function") {
      var panel = window.HanziPractice.createPanel(word.hanzi);
      if (panel) section.appendChild(panel);
    }
    return section;
  }

  /* A list of RichText items. A language wrapper around the whole list puts lang on the <ol>;
     a wrapper around one item puts lang on that <li>. */
  function renderList(list) {
    var ol = el("ol");
    var u = H.unwrapLang(list);
    if (u.lang) ol.setAttribute("lang", u.lang);
    (Array.isArray(u.content) ? u.content : []).forEach(function (item) {
      ol.appendChild(H.richEl("li", null, item));
    });
    return ol;
  }

  function renderAnswers(answers) {
    if (!answers || typeof answers !== "object") return null;
    var details = el("details", { class: "answers" },
      el("summary", null, typeof answers.summary === "string" ? answers.summary : "Show answer key"));
    if (answers.list) details.appendChild(renderList(answers.list));
    if (Array.isArray(answers.paragraphs)) {
      answers.paragraphs.forEach(function (p) { details.appendChild(H.richEl("p", null, p)); });
    }
    return details;
  }

  function renderExercise(ex) {
    var div = el("div", { class: "exercise" }, el("h3", null, String(ex.title || "")));
    if (ex.intro !== undefined) div.appendChild(H.richEl("p", { class: "note" }, ex.intro));
    if (ex.items) div.appendChild(renderList(ex.items));
    if (Array.isArray(ex.dialogue)) {
      div.appendChild(el("div", { class: "dialogue", lang: "zh-Hans" }, ex.dialogue.map(function (line) {
        var p = el("p");
        if (line && typeof line.speaker === "string" && line.speaker) {
          p.appendChild(el("b", null, line.speaker + "："));
        }
        H.appendRich(p, line && line.text !== undefined ? line.text : (typeof line === "string" ? line : ""));
        return p;
      })));
    }
    if (ex.note !== undefined) div.appendChild(H.richEl("p", { class: "note" }, ex.note));
    var answers = renderAnswers(ex.answers);
    if (answers) div.appendChild(answers);
    return div;
  }

  function hasExercises(chapter) {
    return Array.isArray(chapter.exercises) && chapter.exercises.length > 0;
  }

  function renderExercises(chapter) {
    return el("section", { class: "exercises", id: "exercises" },
      el("h2", null, "Practice Exercises"),
      chapter.exercises.map(renderExercise));
  }

  /* Previous/next stay inside the current level's chapter list. */
  function renderNav(level, entries, index) {
    var levelId = String(level.id || "");
    var nav = el("div", { class: "lesson-nav" });
    if (index > 0) {
      nav.appendChild(el("a", { href: H.lessonUrl(levelId, entries[index - 1].id) }, "← Previous chapter"));
    }
    nav.appendChild(el("a", { href: H.levelUrl(levelId) }, "All " + levelLabel(level) + " chapters"));
    if (index < entries.length - 1) {
      nav.appendChild(el("a", { href: H.lessonUrl(levelId, entries[index + 1].id) }, "Next chapter →"));
    }
    nav.appendChild(el("a", { href: "#top" }, "Back to top ↑"));
    return nav;
  }

  function setMeta(chapter, id, level) {
    var label = H.chapterLabel(id);
    var title = String(chapter.title || "");
    var name = levelLabel(level);
    document.title = label + " · " + title + " · " + name + " · Chinese Lessons";
    var meta = document.querySelector('meta[name="description"]');
    if (meta) {
      var words = chapter.words.map(function (w) { return String(w.hanzi || ""); }).join(", ");
      meta.setAttribute("content", name + " " + label + ": " + words +
        " — characters, pinyin, meaning, usage, examples and exercises.");
    }
    var footer = document.getElementById("footer");
    if (footer) footer.textContent = label + " · " + title + " · " + name + " · Chinese Lessons";
  }

  /* Scroll to the element named by the URL hash, once it exists. */
  function scrollToHash() {
    var hash = window.location.hash;
    if (!hash || hash.length < 2) return;
    var id;
    try { id = decodeURIComponent(hash.slice(1)); } catch (e) { id = hash.slice(1); }
    var target = document.getElementById(id);
    if (!target) return;
    if (id === "top") {
      window.scrollTo(0, 0);
    } else {
      target.scrollIntoView();
    }
  }

  function render(chapter, level, entries, index) {
    var id = entries[index].id;
    var frag = document.createDocumentFragment();
    frag.appendChild(renderHead(chapter, id, level));
    frag.appendChild(renderToc(chapter));
    chapter.words.forEach(function (w, i) { frag.appendChild(renderWord(w, i, chapter.words.length)); });
    if (hasExercises(chapter)) frag.appendChild(renderExercises(chapter));
    frag.appendChild(renderNav(level, entries, index));
    main.replaceChildren(frag);
    setHeaderBackLink(level);
    setMeta(chapter, id, level);
    scrollToHash();
  }

  function init() {
    var id = requestedChapter();
    var requested = H.requestedLevel();
    var level = null; /* known level, once the manifest has loaded */

    H.loadManifest().then(function (manifest) {
      if (requested.present) {
        level = H.findLevel(manifest, requested.id);
        if (!level) return "level-not-found";
      } else {
        level = H.defaultLevel(manifest);
      }
      if (id === null) return "chapter-not-found";
      var entries = H.levelChapters(level);
      var index = -1;
      for (var i = 0; i < entries.length; i++) {
        if (String(entries[i].id) === id) { index = i; break; }
      }
      if (index === -1) return "chapter-not-found";
      return H.loadChapterFile(entries[index]).then(function (chapter) {
        render(chapter, level, entries, index);
        return "rendered";
      });
    }).then(function (result) {
      if (result === "level-not-found") showLevelNotFound();
      else if (result === "chapter-not-found") showNotFound(level);
    }).catch(function () {
      showLoadError(level);
    });
  }

  window.addEventListener("hashchange", scrollToHash);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
