/* Home page: renders the level selector and the active level's chapter list
   from data/index.json and the chapter files (index.html or index.html?level=4). */
(function () {
  "use strict";

  var H = window.ChineseLessons;
  var el = H.el;

  var SITE_NAME = "Chinese Lessons";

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
    if (typeof site.footer === "string") H.renderFooter(document.getElementById("site-footer"), site.footer);
  }

  function levelLabel(level) {
    return typeof level.label === "string" && level.label ? level.label : String(level.id || "");
  }

  /* One pill link per level; the active level is marked with aria-current="page". */
  function renderSelector(manifest, active) {
    var nav = document.getElementById("level-nav");
    if (!nav) return;
    nav.replaceChildren();
    manifest.levels.forEach(function (level) {
      if (!level || typeof level !== "object") return;
      var link = el("a", { class: "level-pill", href: H.levelUrl(String(level.id || "")) }, levelLabel(level));
      if (level === active) link.setAttribute("aria-current", "page");
      nav.appendChild(link);
    });
    nav.hidden = false;
  }

  function renderLevelHead(level) {
    var section = document.getElementById("level-section");
    setText("level-heading", levelLabel(level));
    var summary = document.getElementById("level-summary");
    if (summary) {
      var hasSummary = typeof level.summary === "string" && level.summary.trim() !== "";
      summary.textContent = hasSummary ? level.summary : "";
      summary.hidden = !hasSummary;
    }
    if (section) section.hidden = false;
  }

  function chapterCard(level, entry, chapter) {
    var url = H.lessonUrl(String(level.id || ""), entry.id);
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

  function setLatest(level, entries) {
    var latest = document.getElementById("latest-chapter");
    if (!latest) return;
    if (level && entries.length) {
      latest.setAttribute("href", H.lessonUrl(String(level.id || ""), entries[entries.length - 1].id));
      latest.hidden = false;
    } else {
      latest.hidden = true;
    }
  }

  /* "Flash cards · <level label>" panel between the level heading and the chapter list. */
  function removeFlashPanel() {
    var panel = document.getElementById("flash-panel");
    if (panel) panel.remove();
  }

  function renderFlashPanel(level, chapters) {
    removeFlashPanel();
    var list = document.getElementById("chapter-list");
    if (!list || !chapters.length) return;
    var id = String(level.id || "");
    var homographs = H.homographsOf(chapters);
    var seen = {};
    var total = 0;
    var flagged = 0;
    chapters.forEach(function (c) {
      c.chapter.words.forEach(function (w) {
        var hz = String(w.hanzi || "").trim();
        if (!hz) return;
        /* Same hanzi + same pinyin counts once; a homograph with another reading counts separately. */
        var key = H.wordFlagId(hz, w.pinyin, homographs, w.sense);
        if (seen[key]) return;
        seen[key] = true;
        total++;
        if (H.isFlagged(id, key)) flagged++;
      });
    });
    var name = levelLabel(level);
    var panel = el("section", { class: "flash-panel", id: "flash-panel", "aria-labelledby": "flash-panel-heading" },
      el("h3", { id: "flash-panel-heading" }, "Flash cards · " + name),
      el("div", { class: "flash-panel-links" },
        el("a", { class: "btn", href: H.flashcardsUrl(id, "flagged") }, "Flagged words (" + flagged + ")"),
        el("a", { class: "btn", href: H.flashcardsUrl(id, "all") }, "Review all " + name + " words (" + total + ")")
      )
    );
    list.parentNode.insertBefore(panel, list);
  }

  function showUnknownLevel(fallback) {
    var list = document.getElementById("chapter-list");
    var section = document.getElementById("level-section");
    if (section) section.hidden = true;
    removeFlashPanel();
    setLatest(null, []);
    document.title = "Level not found · " + SITE_NAME;
    if (!list) return;
    list.replaceChildren(el("li", { class: "status-message" },
      el("p", null, "This level is not available."),
      el("p", null, el("a", { class: "btn", href: H.levelUrl(String(fallback.id || "")) },
        "Go to " + levelLabel(fallback)))
    ));
  }

  function showError() {
    var nav = document.getElementById("level-nav");
    var section = document.getElementById("level-section");
    if (nav) nav.hidden = true;
    if (section) section.hidden = true;
    removeFlashPanel();
    setLatest(null, []);
    var list = document.getElementById("chapter-list");
    if (!list) return;
    list.replaceChildren(el("li", { class: "status-message" },
      el("p", null, "Could not load the chapter list. Please try again later.")));
  }

  function init() {
    var list = document.getElementById("chapter-list");
    var requested = H.requestedLevel();

    H.loadManifest().then(function (manifest) {
      applySite(manifest.site);
      var fallback = H.defaultLevel(manifest);
      var active = requested.present ? H.findLevel(manifest, requested.id) : fallback;
      renderSelector(manifest, active);
      if (!active) {
        showUnknownLevel(fallback);
        return null;
      }
      renderLevelHead(active);
      var entries = H.levelChapters(active);
      return Promise.all(entries.map(function (entry) {
        return H.loadChapterFile(entry).then(function (chapter) {
          return { entry: entry, chapter: chapter };
        });
      })).then(function (chapters) {
        list.replaceChildren();
        if (!chapters.length) {
          list.appendChild(el("li", { class: "status-message" },
            el("p", null, "No chapters in " + levelLabel(active) + " yet.")));
        }
        chapters.forEach(function (c) { list.appendChild(chapterCard(active, c.entry, c.chapter)); });
        renderFlashPanel(active, chapters);
        setLatest(active, entries);
      });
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
