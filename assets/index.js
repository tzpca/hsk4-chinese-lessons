/* Home page: renders the chapter list from data/index.json and the chapter files. */
(function () {
  "use strict";

  var H = window.HSK;
  var el = H.el;

  function setText(id, value) {
    var node = document.getElementById(id);
    if (node && typeof value === "string") node.textContent = value;
  }

  function applySite(site) {
    if (!site || typeof site !== "object") return;
    if (typeof site.title === "string") document.title = site.title;
    if (typeof site.description === "string") {
      var meta = document.querySelector('meta[name="description"]');
      if (meta) meta.setAttribute("content", site.description);
    }
    setText("site-kicker", site.kicker);
    setText("site-heading", site.heading);
    setText("site-intro", site.intro);
    setText("site-footer", site.footer);
  }

  function chapterCard(entry, chapter) {
    var url = H.chapterUrl(entry.id);
    var label = H.chapterLabel(entry.id);
    var words = chapter.words;
    var count = words.length;

    var chips = el("ul", { class: "word-chips" }, words.map(function (w) {
      return el("li", null, String(w.hanzi || "") + " ", el("small", null, String(w.pinyin || "")));
    }));

    return el("li", { class: "chapter-card" },
      el("h2", null, el("a", { href: url }, label + " · " + String(chapter.title || ""))),
      el("p", { class: "meta" }, count + (count === 1 ? " vocabulary word" : " vocabulary words")),
      chips,
      el("a", { class: "btn", href: url }, "Open " + label + " →")
    );
  }

  function showError() {
    var list = document.getElementById("chapter-list");
    if (!list) return;
    list.replaceChildren(el("li", { class: "status-message" },
      el("p", null, "Could not load the chapter list. Please try again later.")));
  }

  function init() {
    var list = document.getElementById("chapter-list");
    H.loadManifest().then(function (manifest) {
      applySite(manifest.site);
      var entries = manifest.chapters;
      return Promise.all(entries.map(function (entry) {
        return H.loadChapterFile(entry).then(function (chapter) {
          return { entry: entry, chapter: chapter };
        });
      }));
    }).then(function (chapters) {
      list.replaceChildren();
      chapters.forEach(function (c) { list.appendChild(chapterCard(c.entry, c.chapter)); });
      var latest = document.getElementById("latest-chapter");
      if (latest && chapters.length) {
        latest.setAttribute("href", H.chapterUrl(chapters[chapters.length - 1].entry.id));
        latest.hidden = false;
      }
    }).catch(function () {
      showError();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
