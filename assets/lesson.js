/* Lesson page: renders one chapter (lesson.html?chapter=01) from data/. */
(function () {
  "use strict";

  var H = window.HSK;
  var el = H.el;

  var main = document.getElementById("content");

  function lessonUrl(id, hash) {
    return H.chapterUrl(id) + (hash || "");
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

  function statusMessage(heading, text) {
    return el("section", { class: "status-message" },
      el("h1", null, heading),
      el("p", null, text),
      el("p", null, el("a", { class: "btn", href: "index.html" }, "← All chapters"))
    );
  }

  function showNotFound() {
    document.title = "Chapter not found · HSK 4 Chinese Lessons";
    main.replaceChildren(statusMessage("Chapter not found.",
      "This chapter does not exist or the link is incomplete."));
  }

  function showLoadError() {
    document.title = "Could not load chapter · HSK 4 Chinese Lessons";
    main.replaceChildren(statusMessage("Could not load this chapter.",
      "Something went wrong while loading the lesson data. Please try again later."));
  }

  function renderHead(chapter, id) {
    var label = H.chapterLabel(id);
    var words = chapter.words.map(function (w) { return String(w.hanzi || ""); });
    return el("div", { class: "lesson-head" },
      el("span", { class: "kicker" }, label + " · HSK Level 4"),
      el("h1", null, label + ": " + String(chapter.title || "")),
      el("p", { class: "subtitle" }, words.join(" · "))
    );
  }

  function renderToc(chapter) {
    var items = chapter.words.map(function (w, i) {
      return el("li", null,
        el("a", { href: "#w" + (i + 1) },
          el("span", { lang: "zh-Hans" }, String(w.hanzi || "")),
          " " + String(w.pinyin || "")),
        w.shortMeaning ? " — " + String(w.shortMeaning) : null);
    });
    if (hasExercises(chapter)) {
      items.push(el("li", null, el("a", { href: "#exercises" }, "Practice exercises")));
    }
    return el("nav", { class: "toc", "aria-label": "Words in this chapter" },
      el("strong", null, "In this chapter"),
      el("ol", null, items));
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
    if (window.HSKHanziPractice && typeof window.HSKHanziPractice.createPanel === "function") {
      var panel = window.HSKHanziPractice.createPanel(word.hanzi);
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

  function renderNav(entries, index) {
    var nav = el("div", { class: "lesson-nav" });
    if (index > 0) {
      nav.appendChild(el("a", { href: lessonUrl(entries[index - 1].id) }, "← Previous chapter"));
    }
    nav.appendChild(el("a", { href: "index.html" }, "All chapters"));
    if (index < entries.length - 1) {
      nav.appendChild(el("a", { href: lessonUrl(entries[index + 1].id) }, "Next chapter →"));
    }
    nav.appendChild(el("a", { href: "#top" }, "Back to top ↑"));
    return nav;
  }

  function setMeta(chapter, id) {
    var label = H.chapterLabel(id);
    var title = String(chapter.title || "");
    document.title = label + " · " + title + " · HSK 4 Chinese Lessons";
    var meta = document.querySelector('meta[name="description"]');
    if (meta) {
      var words = chapter.words.map(function (w) { return String(w.hanzi || ""); }).join(", ");
      meta.setAttribute("content", "HSK 4 " + label + ": " + words +
        " — characters, pinyin, meaning, usage, examples and exercises.");
    }
    var footer = document.getElementById("footer");
    if (footer) footer.textContent = label + " · " + title + " · HSK 4 Chinese Lessons";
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

  function render(chapter, entries, index) {
    var id = entries[index].id;
    var frag = document.createDocumentFragment();
    frag.appendChild(renderHead(chapter, id));
    frag.appendChild(renderToc(chapter));
    chapter.words.forEach(function (w, i) { frag.appendChild(renderWord(w, i, chapter.words.length)); });
    if (hasExercises(chapter)) frag.appendChild(renderExercises(chapter));
    frag.appendChild(renderNav(entries, index));
    main.replaceChildren(frag);
    setMeta(chapter, id);
    scrollToHash();
  }

  function init() {
    var id = requestedChapter();
    if (id === null) { showNotFound(); return; }

    H.loadManifest().then(function (manifest) {
      var entries = manifest.chapters;
      var index = -1;
      for (var i = 0; i < entries.length; i++) {
        if (String(entries[i].id) === id) { index = i; break; }
      }
      if (index === -1) return null;
      return H.loadChapterFile(entries[index]).then(function (chapter) {
        render(chapter, entries, index);
        return true;
      });
    }).then(function (rendered) {
      if (rendered === null) showNotFound();
    }).catch(function () {
      showLoadError();
    });
  }

  window.addEventListener("hashchange", scrollToHash);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
