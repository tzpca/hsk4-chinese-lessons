/* Flash card page: flashcards.html?level=4&deck=chapter&chapter=01 (also deck=flagged, deck=all).
   Uses only the words already published in the chapter files. Flags are stored in
   localStorage["chinese-lessons.flags"] through the helpers in assets/common.js. */
(function () {
  "use strict";

  var H = window.ChineseLessons;
  var el = H.el;
  var SITE_NAME = "Chinese Lessons";

  var main = document.getElementById("content");

  /* Page state */
  var level = null;          /* active level object */
  var levelId = "";
  var chapters = [];         /* [{ entry, chapter }] in manifest order */
  var deck = "all";          /* "chapter" | "flagged" | "all" */
  var chapterId = null;      /* chapter shown in the select / chapter deck */
  var chapterInContext = false;
  var chapterMissing = false; /* deck=chapter with a missing/invalid/unknown chapter */
  var cards = [];
  var index = 0;
  var flipped = false;

  function levelLabel(lv) {
    return lv && typeof lv.label === "string" && lv.label ? lv.label : String((lv && lv.id) || "");
  }

  function allChaptersText(lv) {
    return "← All " + levelLabel(lv) + " chapters";
  }

  function setHeaderBackLink(lv) {
    var link = document.getElementById("all-chapters");
    if (!link) return;
    if (lv) {
      link.textContent = allChaptersText(lv);
      link.setAttribute("href", H.levelUrl(String(lv.id || "")));
    } else {
      link.textContent = "← All chapters";
      link.setAttribute("href", "index.html");
    }
  }

  function params() {
    return new URLSearchParams(window.location.search);
  }

  /* Normalise ?chapter=: "1" -> "01"; must be digits. */
  function requestedChapter() {
    var raw = params().get("chapter");
    if (raw === null) return null;
    raw = raw.trim();
    if (!/^[0-9]+$/.test(raw)) return null;
    if (raw.length < 2) raw = ("0" + raw).slice(-2);
    return raw;
  }

  function requestedDeck() {
    var raw = params().get("deck");
    return raw === null ? "" : raw.trim().toLowerCase();
  }

  function findChapter(id) {
    for (var i = 0; i < chapters.length; i++) {
      if (chapters[i].entry.id === id) return chapters[i];
    }
    return null;
  }

  function chapterTitle(id) {
    var c = findChapter(id);
    return c ? String(c.chapter.title || "") : "";
  }

  /* ---------- deck contents ---------- */

  function hanziOf(word) {
    return String((word && word.hanzi) || "").trim();
  }

  var homographs = {};       /* { [hanzi]: true } for hanzi taught with more than one pinyin in this level */

  function makeCard(w, chapterId) {
    var hz = hanziOf(w);
    return { word: w, chapterId: chapterId, hanzi: hz, flagId: H.wordFlagId(hz, w && w.pinyin, homographs, w && w.sense) };
  }

  function chapterCards(id) {
    var c = findChapter(id);
    if (!c) return [];
    return c.chapter.words.map(function (w) {
      return makeCard(w, id);
    });
  }

  /* Every word of the level, chapters in manifest order; a repeated hanzi with the same pinyin
     appears once (first occurrence). A homograph (same hanzi, different pinyin) keeps one card per reading. */
  function levelCards() {
    var seen = {};
    var out = [];
    chapters.forEach(function (c) {
      c.chapter.words.forEach(function (w) {
        var hz = hanziOf(w);
        if (!hz) return;
        var card = makeCard(w, c.entry.id);
        if (seen[card.flagId]) return;
        seen[card.flagId] = true;
        out.push(card);
      });
    });
    return out;
  }

  function flaggedCards() {
    return levelCards().filter(function (c) { return H.isFlagged(levelId, c.flagId); });
  }

  function flaggedCount() {
    return flaggedCards().length;
  }

  function buildDeck() {
    if (deck === "chapter") return chapterMissing ? [] : chapterCards(chapterId);
    if (deck === "flagged") return flaggedCards();
    return levelCards();
  }

  function deckName() {
    if (deck === "chapter") {
      return chapterMissing ? "Chapter words" : H.chapterLabel(chapterId) + " words";
    }
    if (deck === "flagged") return "Flagged words in " + levelLabel(level);
    return "All " + levelLabel(level) + " words (review)";
  }

  /* ---------- URL ---------- */

  function deckUrl() {
    if (deck === "chapter" && !chapterMissing) return H.flashcardsUrl(levelId, "chapter", chapterId);
    if (deck === "chapter") return H.flashcardsUrl(levelId, "chapter");
    return H.flashcardsUrl(levelId, deck);
  }

  function updateUrl() {
    if (!window.history || typeof window.history.replaceState !== "function") return;
    try {
      window.history.replaceState(null, "", deckUrl());
    } catch (e) {
      /* Ignore: the page still works without URL updates. */
    }
  }

  /* ---------- rendering ---------- */

  function statusMessage(heading, paragraphs, links) {
    return el("section", { class: "status-message" },
      el("h1", null, heading),
      paragraphs.map(function (p) { return el("p", null, p); }),
      links && links.length ? el("p", { class: "flash-links" }, links) : null
    );
  }

  function showLevelNotFound() {
    document.title = "Level not found · " + SITE_NAME;
    setHeaderBackLink(null);
    main.replaceChildren(statusMessage("Level not found.", ["This level does not exist."],
      [el("a", { class: "btn", href: "index.html" }, "← All chapters")]));
  }

  function showLoadError(lv) {
    document.title = "Could not load the flash cards · " + SITE_NAME;
    setHeaderBackLink(lv);
    /* If the manifest failed, the level label is unknown; still link to the requested level's chapters. */
    var requested = H.requestedLevel();
    var href = lv ? H.levelUrl(String(lv.id || "")) : (requested.present ? H.levelUrl(requested.id) : "index.html");
    var text = lv ? allChaptersText(lv) : "← All chapters";
    main.replaceChildren(statusMessage("Could not load the flash cards.",
      ["Something went wrong while loading the lesson data. Please try again later."],
      [el("a", { class: "btn", href: href }, text)]));
  }

  function renderHead() {
    return el("div", { class: "lesson-head flash-head" },
      el("span", { class: "kicker" }, levelLabel(level)),
      el("h1", null, "Flash cards"),
      el("p", { class: "subtitle", id: "flash-subtitle" }, chapterMissing ? "Chapter not found." : deckName())
    );
  }

  function deckButton(kind, label) {
    return el("button", { type: "button", class: "deck-btn", "data-deck": kind,
      "aria-pressed": deck === kind && !(kind === "chapter" && chapterMissing) ? "true" : "false" }, label);
  }

  function renderChooser() {
    var chapterLabelText = chapterInContext && chapterId ? H.chapterLabel(chapterId) + " words" : "Chapter words";
    var select = el("select", { id: "flash-chapter", class: "flash-select" },
      chapters.map(function (c) {
        return el("option", { value: c.entry.id },
          H.chapterLabel(c.entry.id) + " · " + String(c.chapter.title || ""));
      }));
    select.value = chapterId || (chapters[0] && chapters[0].entry.id) || "";
    return el("div", { class: "deck-chooser" },
      el("div", { class: "deck-options", role: "group", "aria-label": "Deck" },
        el("span", { class: "deck-label", "aria-hidden": "true" }, "Deck"),
        deckButton("chapter", chapterLabelText),
        deckButton("flagged", "Flagged words (" + flaggedCount() + ")"),
        deckButton("all", "All " + levelLabel(level) + " words (" + levelCards().length + ")")
      ),
      el("div", { class: "deck-chapter" },
        el("label", { class: "deck-label", for: "flash-chapter" }, "Chapter"),
        select
      )
    );
  }

  function renderFront(card) {
    return el("div", { class: "flash-front" },
      el("span", { class: "flash-hanzi", lang: "zh-Hans" }, String(card.word.hanzi || "")),
      el("span", { class: "flash-hint" }, "Tap to show the answer")
    );
  }

  /* Back: same content and classes as the lesson word card (without numbering and stroke practice). */
  function renderBack(card) {
    var word = card.word;
    var pos = Array.isArray(word.pos) ? word.pos : (word.pos ? [word.pos] : []);
    var usage = Array.isArray(word.usage) ? word.usage : [];
    var examples = Array.isArray(word.examples) ? word.examples : [];
    return el("div", { class: "flash-back" },
      el("div", { class: "word-head" },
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
      })),
      el("p", { class: "flash-source" }, H.chapterLabel(card.chapterId))
    );
  }

  /* Headword play button beside the flag button (outside the flip area), or null. */
  function audioButton(card) {
    var A = window.ChineseAudio;
    if (!A || typeof A.createButton !== "function") return null;
    return A.createButton(String(card.word.hanzi || ""), String(card.word.pinyin || ""));
  }

  function stopAudio() {
    var A = window.ChineseAudio;
    if (A && typeof A.stop === "function") A.stop();
  }

  function flagButton(card) {
    var on = H.isFlagged(levelId, card.flagId);
    return el("button", { type: "button", class: "flag-btn", "aria-pressed": on ? "true" : "false" },
      on ? "★ Flagged for review" : "☆ Flag for review");
  }

  /* The flip control is a div with role="button": the back contains block content
     (headings, lists, paragraphs), which is not valid inside a <button>. */
  function renderCardArea(card) {
    var hanzi = String(card.word.hanzi || "");
    var flip = el("div", {
      class: "flash-card" + (flipped ? " is-back" : " is-front"),
      role: "button",
      tabindex: "0",
      "aria-label": hanzi + (flipped ? " — Show front" : " — Show answer")
    }, flipped ? renderBack(card) : renderFront(card));
    return el("div", { class: "flash-card-area" },
      el("div", { class: "flash-card-top" }, audioButton(card), flagButton(card)),
      flip
    );
  }

  /* where: "top" (above the card: Previous, position, Next) or "bottom"
     (below the card: Previous, position, Show answer / Show front, Next).
     Only the top position counter is a live region, so each move is announced once. */
  function renderControls(where) {
    var n = cards.length;
    var last = index >= n - 1;
    var top = where === "top";
    return el("div", { class: "flash-controls flash-controls-" + where, "data-controls": where },
      el("button", { type: "button", class: "flash-btn", "data-action": "prev", disabled: index <= 0 }, "← Previous"),
      el("p", { class: "flash-position", "aria-live": top ? "polite" : null }, "Card " + (index + 1) + " of " + n),
      top ? null : el("button", { type: "button", class: "flash-btn flash-flip", "data-action": "flip" }, flipped ? "Show front" : "Show answer"),
      el("button", { type: "button", class: "flash-btn", "data-action": "next", disabled: last }, "Next →"),
      top ? el("button", { type: "button", class: "flash-btn flash-fs-enter", "data-action": "fullscreen" }, "⛶ Full screen") : null,
      last ? el("p", { class: "flash-end" }, "End of deck") : null
    );
  }

  /* Pinned bar shown only in full-screen mode (hidden with CSS otherwise). */
  function renderFsBar() {
    var n = cards.length;
    var last = index >= n - 1;
    var on = pinyinIsOn();
    return el("div", { class: "flash-fs-bar", "data-controls": "fs", role: "group", "aria-label": "Full screen controls" },
      el("button", { type: "button", class: "flash-btn", "data-action": "prev", disabled: index <= 0 }, "← Previous"),
      el("p", { class: "flash-position" }, "Card " + (index + 1) + " of " + n),
      el("button", { type: "button", class: "flash-btn", "data-action": "next", disabled: last }, "Next →"),
      el("button", { type: "button", class: "pinyin-toggle flash-fs-pinyin", "data-action": "pinyin",
        "aria-pressed": on ? "true" : "false" }, on ? "Pinyin on" : "Pinyin off"),
      window.ChineseAudio && typeof window.ChineseAudio.createSpeedButton === "function"
        ? window.ChineseAudio.createSpeedButton("flash-fs-speed") : null,
      el("button", { type: "button", class: "flash-btn flash-fs-exit", "data-action": "exit-fullscreen",
        "aria-label": "Exit full screen" },
        el("span", { "aria-hidden": "true" }, "×"), " Exit")
    );
  }

  function renderEmptyFlagged() {
    return statusMessage("No flagged words in " + levelLabel(level) + " yet.",
      ["Use “Flag for review” on any card to add it here."],
      [
        el("a", { class: "btn", href: H.flashcardsUrl(levelId, "all"), "data-deck-link": "all" },
          "Review all " + levelLabel(level) + " words"),
        el("a", { class: "btn", href: H.levelUrl(levelId) }, allChaptersText(level))
      ]);
  }

  function renderChapterMissing() {
    return statusMessage("Chapter not found.",
      ["This chapter does not exist or the link is incomplete. Choose a deck above."],
      [el("a", { class: "btn", href: H.levelUrl(levelId) }, allChaptersText(level))]);
  }

  function renderStage() {
    var stage = el("div", { class: "flash-stage", id: "flash-stage" });
    if (deck === "chapter" && chapterMissing) {
      stage.appendChild(renderChapterMissing());
      return stage;
    }
    if (!cards.length) {
      if (deck === "flagged") stage.appendChild(renderEmptyFlagged());
      else stage.appendChild(statusMessage("No flash cards in this deck.", [], []));
      return stage;
    }
    if (index > cards.length - 1) index = cards.length - 1;
    if (index < 0) index = 0;
    stage.appendChild(renderFsBar());
    stage.appendChild(renderControls("top"));
    stage.appendChild(renderCardArea(cards[index]));
    stage.appendChild(renderControls("bottom"));
    if (deck === "chapter" && chapterId) {
      stage.appendChild(el("p", { class: "flash-back-link" },
        el("a", { href: H.lessonUrl(levelId, chapterId) }, "Back to " + H.chapterLabel(chapterId))));
    }
    return stage;
  }

  function renderLive() {
    return el("p", { class: "visually-hidden", id: "flash-live", "aria-live": "polite" });
  }

  function announce(text) {
    var live = document.getElementById("flash-live");
    if (live) live.textContent = text;
  }

  function setMeta() {
    var name = chapterMissing ? "Chapter not found" : deckName();
    document.title = "Flash cards · " + name + " · " + levelLabel(level) + " · " + SITE_NAME;
    var footer = document.getElementById("footer");
    if (footer) H.renderFooter(footer, "Flash cards · " + levelLabel(level) + " · " + SITE_NAME);
  }

  /* Full render of chooser + stage (initial load). */
  function renderPage() {
    cards = buildDeck();
    var frag = document.createDocumentFragment();
    frag.appendChild(renderHead());
    frag.appendChild(renderChooser());
    frag.appendChild(renderStage());
    frag.appendChild(renderLive());
    main.replaceChildren(frag);
    setHeaderBackLink(level);
    setMeta();
  }

  /* Re-render the chooser and stage in place, keeping focus when possible. */
  function rerender(focusSelector) {
    stopAudio(); /* changing cards, decks, flags or modes stops the current clip */
    cards = buildDeck();
    /* The deck became empty (or lost its cards) while in full-screen mode: leave it. */
    if (fullscreen && !cards.length) leaveFullscreen();
    var chooser = main.querySelector(".deck-chooser");
    var stage = document.getElementById("flash-stage");
    var subtitle = document.getElementById("flash-subtitle");
    if (subtitle) subtitle.textContent = chapterMissing ? "Chapter not found." : deckName();
    if (chooser) chooser.replaceWith(renderChooser());
    if (stage) stage.replaceWith(renderStage());
    setMeta();
    syncFsPinyin();
    if (focusSelector) {
      var target = main.querySelector(focusSelector);
      if (target && !target.disabled) target.focus();
    }
  }

  /* ---------- actions ---------- */

  function openDeck(kind, newChapterId) {
    deck = kind;
    chapterMissing = false;
    if (kind === "chapter") {
      if (newChapterId && findChapter(newChapterId)) {
        chapterId = newChapterId;
        chapterInContext = true;
      } else if (!chapterId && chapters[0]) {
        chapterId = chapters[0].entry.id;
      }
    }
    index = 0;
    flipped = false;
    updateUrl();
    if (fullscreen) leaveFullscreen();
    rerender(null);
  }

  function flip(focusCard) {
    if (!cards.length) return;
    stopAudio();
    flipped = !flipped;
    rerender(focusCard ? ".flash-card" : null);
  }

  /* Selector of a control button within its own bar (top or bottom). */
  function actionSelector(button) {
    var bar = button.closest("[data-controls]");
    var action = "[data-action='" + button.getAttribute("data-action") + "']";
    return bar ? "[data-controls='" + bar.getAttribute("data-controls") + "'] " + action : action;
  }

  /* Selector of the control that has focus, so it can be refocused after a re-render. */
  function focusedSelector() {
    var a = document.activeElement;
    if (!(a instanceof Element) || !main.contains(a)) return null;
    if (a.classList.contains("flash-card")) return ".flash-card";
    if (a.hasAttribute("data-action")) return actionSelector(a);
    return null;
  }

  function headerHeight() {
    var header = document.querySelector(".site-header");
    return header ? header.getBoundingClientRect().height : 0;
  }

  /* After moving to another card, if the page is scrolled down past the top of the
     flash card area (e.g. after using the bottom Next on a tall back), bring the
     top of #flash-stage into view below the sticky header. */
  function revealStageIfScrolledPast() {
    var stage = document.getElementById("flash-stage");
    if (!stage) return;
    var offset = headerHeight() + 8;
    if (stage.getBoundingClientRect().top >= offset) return;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var top = Math.max(0, window.scrollY + stage.getBoundingClientRect().top - offset);
    try {
      window.scrollTo({ top: top, left: 0, behavior: reduce ? "auto" : "smooth" });
    } catch (e) {
      window.scrollTo(0, top);
    }
  }

  function move(delta, focusSelector) {
    if (!cards.length) return;
    var next = index + delta;
    if (next < 0 || next > cards.length - 1) return;
    var scrolledPast = (function () {
      var stage = document.getElementById("flash-stage");
      return !!stage && stage.getBoundingClientRect().top < headerHeight() + 8;
    })();
    index = next;
    flipped = false; /* every newly shown card starts on the front */
    rerender(focusSelector || null);
    /* If the focused control became disabled at the end of the deck, move focus to the card. */
    if (focusSelector) {
      var target = main.querySelector(focusSelector);
      if (!target || target.disabled) {
        var card = main.querySelector(".flash-card");
        if (card) card.focus({ preventScroll: true });
      }
    }
    if (fullscreen) {
      var shownCard = main.querySelector(".flash-card");
      if (shownCard) shownCard.scrollTop = 0;
    } else if (scrolledPast) {
      revealStageIfScrolledPast();
    }
  }

  function toggleFlag() {
    if (!cards.length) return;
    var card = cards[index];
    var wasFlagged = H.isFlagged(levelId, card.flagId);
    H.setFlag(levelId, card.flagId, !wasFlagged);
    if (deck === "flagged" && wasFlagged) {
      /* The card leaves the deck; the following card (or the new last card) takes its place, front up. */
      flipped = false;
      var remaining = flaggedCards();
      if (index > remaining.length - 1) index = Math.max(0, remaining.length - 1);
      rerender(remaining.length ? ".flag-btn" : ".deck-btn[data-deck='flagged']");
      announce("Removed from flagged words.");
      return;
    }
    rerender(".flag-btn");
  }

  function hasSelectionInside(node) {
    var sel = window.getSelection && window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return false;
    return node.contains(sel.anchorNode) || node.contains(sel.focusNode);
  }

  function onClick(e) {
    var t = e.target;
    if (!(t instanceof Element)) return;

    var deckBtn = t.closest(".deck-btn");
    if (deckBtn && main.contains(deckBtn)) {
      var kind = deckBtn.getAttribute("data-deck");
      openDeck(kind, kind === "chapter" ? (chapterId || null) : null);
      var again = main.querySelector(".deck-btn[data-deck='" + kind + "']");
      if (again) again.focus();
      return;
    }

    var deckLink = t.closest("a[data-deck-link]");
    if (deckLink && main.contains(deckLink) && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) {
      e.preventDefault();
      openDeck(deckLink.getAttribute("data-deck-link"));
      return;
    }

    if (t.closest(".flag-btn")) {
      toggleFlag();
      return;
    }

    var action = t.closest("[data-action]");
    if (action && main.contains(action)) {
      var a = action.getAttribute("data-action");
      if (a === "flip") flip(false);
      else if (a === "prev") move(-1, action.disabled ? null : actionSelector(action));
      else if (a === "next") move(1, action.disabled ? null : actionSelector(action));
      else if (a === "fullscreen") enterFullscreen();
      else if (a === "exit-fullscreen") exitFullscreen(true);
      else if (a === "pinyin") toggleFsPinyin();
      return;
    }

    var cardEl = t.closest(".flash-card");
    if (cardEl && main.contains(cardEl)) {
      if (Date.now() < suppressClickUntil) return; /* trailing click after a swipe never flips */
      if (flipped && hasSelectionInside(cardEl)) return; /* selecting text on the back does not flip */
      flip(false);
    }
  }

  function onChange(e) {
    var t = e.target;
    if (t instanceof Element && t.id === "flash-chapter") {
      openDeck("chapter", t.value);
      var sel = document.getElementById("flash-chapter");
      if (sel) sel.focus();
    }
  }

  function onKeydown(e) {
    var t = e.target;
    if (!(t instanceof Element) || !main.contains(t)) return;
    var cardEl = t.closest(".flash-card");
    if (cardEl && (e.key === "Enter" || e.key === " " || e.key === "Spacebar")) {
      e.preventDefault();
      flip(true);
      return;
    }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    if (t.closest("select, input, textarea")) return;
    if (!t.closest(".flash-stage")) return;
    e.preventDefault();
    var keep = focusedSelector();
    if (e.key === "ArrowLeft") move(-1, keep);
    else move(1, keep);
  }

  /* ---------- touch swipe on the card ---------- */

  var SWIPE_MIN_DX = 50;
  var SWIPE_MAX_MS = 600;
  var SWIPE_CLICK_SUPPRESS_MS = 400;
  var touchStart = null;       /* { x, y, time } for a single-finger touch that began on the card */
  var suppressClickUntil = 0;

  function cardOf(target) {
    return target instanceof Element ? target.closest(".flash-card") : null;
  }

  function onTouchStart(e) {
    touchStart = null;
    if (!e.touches || e.touches.length !== 1) return;
    if (!cardOf(e.target)) return;
    var t = e.touches[0];
    touchStart = { x: t.clientX, y: t.clientY, time: Date.now() };
  }

  function onTouchEnd(e) {
    var start = touchStart;
    touchStart = null;
    if (!start || !e.changedTouches || e.changedTouches.length !== 1) return;
    var cardEl = main.querySelector(".flash-card");
    if (!cardEl || !cardOf(e.target)) return;
    if (e.touches && e.touches.length > 0) return;
    if (hasSelectionInside(cardEl)) return;
    var t = e.changedTouches[0];
    var dx = t.clientX - start.x;
    var dy = t.clientY - start.y;
    var dt = Date.now() - start.time;
    if (Math.abs(dx) < SWIPE_MIN_DX) return;
    if (Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (dt > SWIPE_MAX_MS) return;
    suppressClickUntil = Date.now() + SWIPE_CLICK_SUPPRESS_MS;
    move(dx < 0 ? 1 : -1, null);
  }

  function onTouchCancel() {
    touchStart = null;
  }

  function onStorage(e) {
    if (!level) return;
    if (e.key !== H.flagsKey && e.key !== null) {
      syncFsPinyin(); /* another tab may have changed the pinyin choice */
      return;
    }
    var before = cards[index] || null;
    var after = buildDeck();
    var shown = after[Math.min(index, after.length - 1)] || null;
    /* If the word displayed at the current position changes, the new card starts on the front. */
    if (!before || !shown || before.flagId !== shown.flagId || before.chapterId !== shown.chapterId) flipped = false;
    rerender(null);
  }

  /* ---------- full-screen mode ---------- */

  var fullscreen = false;
  var nativeFsEntered = false; /* true only once this page's own requestFullscreen succeeded */

  function currentFullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  function pinyinIsOn() {
    return !document.documentElement.classList.contains("pinyin-off");
  }

  /* Copy the header toggle's state to the full-screen bar's Pinyin button. */
  function syncFsPinyin() {
    var header = document.getElementById("pinyin-toggle");
    var btn = main.querySelector(".flash-fs-pinyin");
    if (!header || !btn) return;
    btn.setAttribute("aria-pressed", header.getAttribute("aria-pressed") === "false" ? "false" : "true");
    btn.textContent = header.textContent;
  }

  /* The header button owns the pinyin state; it is hidden in full-screen mode but still clickable. */
  function toggleFsPinyin() {
    var header = document.getElementById("pinyin-toggle");
    if (header) header.click();
    syncFsPinyin();
    var btn = main.querySelector(".flash-fs-pinyin");
    if (btn) btn.focus();
  }

  function exitNativeFullscreen() {
    if (currentFullscreenElement()) {
      var ex = document.exitFullscreen || document.webkitExitFullscreen;
      if (typeof ex === "function") {
        try {
          var p = ex.call(document);
          if (p && p.catch) p.catch(function () {});
        } catch (e) { /* ignore */ }
      }
    }
    nativeFsEntered = false;
  }

  /* Clear full-screen state and classes (and native fullscreen) without rendering. */
  function leaveFullscreen() {
    fullscreen = false;
    document.body.classList.remove("fc-fullscreen");
    document.documentElement.classList.remove("fc-fullscreen");
    exitNativeFullscreen();
  }

  function enterFullscreen() {
    if (fullscreen || !cards.length) return;
    fullscreen = true;
    document.body.classList.add("fc-fullscreen");
    document.documentElement.classList.add("fc-fullscreen");
    rerender("[data-controls='fs'] [data-action='exit-fullscreen']");
    announce("Full screen on.");
    var root = document.documentElement;
    var req = root.requestFullscreen || root.webkitRequestFullscreen;
    if (typeof req === "function" && !currentFullscreenElement()) {
      try {
        var p = req.call(root);
        if (p && typeof p.then === "function") {
          p.then(function () { nativeFsEntered = !!currentFullscreenElement(); }).catch(function () { nativeFsEntered = false; });
        } else {
          nativeFsEntered = !!currentFullscreenElement();
        }
      } catch (e) { nativeFsEntered = false; }
    }
  }

  function exitFullscreen(restoreFocus) {
    if (!fullscreen) return;
    leaveFullscreen();
    rerender(restoreFocus === false ? null : ".flash-fs-enter");
    announce("Full screen off.");
  }

  function onDocKeydown(e) {
    if (e.key === "Escape" && fullscreen) exitFullscreen(true);
  }

  /* The user left native fullscreen through the browser UI or Escape. */
  function onNativeFullscreenChange() {
    if (fullscreen && nativeFsEntered && !currentFullscreenElement()) exitFullscreen(true);
  }

  /* ---------- start ---------- */

  function resolveDeck() {
    var d = requestedDeck();
    var ch = requestedChapter();
    var validChapter = ch && findChapter(ch) ? ch : null;
    chapterId = chapters[0] ? chapters[0].entry.id : null;
    chapterInContext = false;
    chapterMissing = false;
    if (d === "chapter") {
      deck = "chapter";
      if (validChapter) {
        chapterId = validChapter;
        chapterInContext = true;
      } else {
        chapterMissing = true;
      }
    } else if (d === "flagged" || d === "all") {
      deck = d;
    } else if (validChapter) {
      deck = "chapter";
      chapterId = validChapter;
      chapterInContext = true;
    } else {
      deck = "all";
    }
  }

  function init() {
    var requested = H.requestedLevel();
    H.loadManifest().then(function (manifest) {
      var fallback = H.defaultLevel(manifest);
      level = requested.present ? H.findLevel(manifest, requested.id) : fallback;
      if (!level) {
        showLevelNotFound();
        return null;
      }
      levelId = String(level.id || "");
      var entries = H.levelChapters(level);
      var audioReady = window.ChineseAudio && typeof window.ChineseAudio.ready === "function" ? window.ChineseAudio.ready() : null;
      return Promise.all([Promise.all(entries.map(function (entry) {
        return H.loadChapterFile(entry).then(function (chapter) {
          return { entry: entry, chapter: chapter };
        });
      })), audioReady]).then(function (results) {
        var loaded = results[0];
        chapters = loaded;
        homographs = H.homographsOf(chapters);
        resolveDeck();
        index = 0;
        flipped = false;
        renderPage();
        main.addEventListener("click", onClick);
        main.addEventListener("change", onChange);
        main.addEventListener("keydown", onKeydown);
        window.addEventListener("storage", onStorage);
        document.addEventListener("keydown", onDocKeydown);
        document.addEventListener("fullscreenchange", onNativeFullscreenChange);
        document.addEventListener("webkitfullscreenchange", onNativeFullscreenChange);
        main.addEventListener("touchstart", onTouchStart, { passive: true });
        main.addEventListener("touchend", onTouchEnd, { passive: true });
        main.addEventListener("touchcancel", onTouchCancel, { passive: true });
      });
    }).catch(function () {
      showLoadError(level);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
