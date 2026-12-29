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

  /* Headword play button (assets/audio.js), or null when the word has no recording. */
  function audioButton(word) {
    var A = window.ChineseAudio;
    if (!A || typeof A.createButton !== "function") return null;
    return A.createButton(String(word.hanzi || ""), String(word.pinyin || ""));
  }

  /* Device-voice button beside a sentence; kept outside .zh so word popovers are unaffected. */
  function sentenceAudioButton(text) {
    var A = window.ChineseAudio;
    if (!A || typeof A.createSentenceButton !== "function") return null;
    return A.createSentenceButton(text);
  }

  /* Dialogue lines start with a speaker name: 孙月：... Speak only what follows the colon. */
  function dialogueSpeech(text) {
    var m = /[：:]/.exec(text);
    return (m ? text.slice(m.index + 1) : text).trim();
  }

  function renderWord(word, index, total) {
    var pos = Array.isArray(word.pos) ? word.pos : (word.pos ? [word.pos] : []);
    var usage = Array.isArray(word.usage) ? word.usage : [];
    var examples = Array.isArray(word.examples) ? word.examples : [];

    var section = el("section", { class: "word", id: "w" + (index + 1) },
      el("div", { class: "word-head" },
        el("span", { class: "num" }, (index + 1) + " / " + total),
        el("span", { class: "hanzi", lang: "zh-Hans" }, String(word.hanzi || "")),
        audioButton(word),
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
        var zh = H.richEl("div", { class: "zh", lang: "zh-Hans" }, ex.zh);
        return el("div", { class: "example" },
          el("div", { class: "example-zh-row" }, zh, sentenceAudioButton(zh.textContent.trim())),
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

  /* Optional chapter "dialogues" section (Level 4 Chapter 1 only today).
     Study words (words[].hanzi) are highlighted in the Chinese and pinyin of dialogue
     titles and lines, never in English or in the speaker prefix before the colon. */
  function hasDialogues(chapter) {
    return Array.isArray(chapter.dialogues) && chapter.dialogues.length > 0;
  }

  function textAfterColon(text, colon) {
    var k = text.indexOf(colon);
    return k === -1 ? 0 : k + 1;
  }

  var SEPARABLE = { "开玩笑": { zhHead: "开", zhTail: "玩笑", pyHead: "kāi", pyTail: "wánxiào" } };

  /* Chinese: longest study-word match first; 开玩笑 is also matched when split (开 … 玩笑). */
  function zhStudyRanges(text, start, words) {
    var ranges = [];
    var sep = SEPARABLE["开玩笑"];
    var hasSep = words.indexOf("开玩笑") !== -1;
    var body = text.slice(start);
    var i = start;
    while (i < text.length) {
      var hit = null;
      for (var w = 0; w < words.length; w++) {
        if (words[w] && text.startsWith(words[w], i) && (!hit || words[w].length > hit.length)) hit = words[w];
      }
      if (hit) {
        ranges.push([i, i + hit.length]);
        i += hit.length;
        continue;
      }
      if (hasSep && text[i] === sep.zhHead && body.indexOf(sep.zhTail) !== -1 &&
          text.indexOf(sep.zhTail, i + 1) !== -1) {
        ranges.push([i, i + 1]);
        i += 1;
        continue;
      }
      if (hasSep && text.startsWith(sep.zhTail, i) && text[i - 1] !== sep.zhHead &&
          body.indexOf(sep.zhHead) !== -1) {
        ranges.push([i, i + sep.zhTail.length]);
        i += sep.zhTail.length;
        continue;
      }
      i += 1;
    }
    return ranges;
  }

  var PINYIN_LETTERS = "a-zA-ZüÜāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜńňǹ";

  function normPinyin(s) {
    return String(s).toLowerCase().replace(/v/g, "ü");
  }

  function pinyinTokens(text) {
    var re = new RegExp("[" + PINYIN_LETTERS + "]+", "g");
    var out = [];
    var m;
    while ((m = re.exec(text))) out.push({ s: normPinyin(m[0]), a: m.index, b: m.index + m[0].length });
    return out;
  }

  /* Concatenated pinyin of tokens k..k+n-1 if only spaces separate them, else null. */
  function joinTokens(text, tokens, k, n) {
    var out = "";
    for (var j = k; j < k + n; j++) {
      if (j > k && !/^ *$/.test(text.slice(tokens[j - 1].b, tokens[j].a))) return null;
      out += tokens[j].s;
    }
    return out;
  }

  /* Number of tokens starting at k whose joined pinyin equals target (whole tokens only), else 0. */
  function matchTokens(text, tokens, k, target) {
    for (var n = 1; k + n <= tokens.length; n++) {
      var joined = joinTokens(text, tokens, k, n);
      if (joined === null) break;
      if (joined === target) return n;
      if (joined.length >= target.length) break;
    }
    return 0;
  }

  function pyStudyRanges(text, start, study) {
    var tokens = pinyinTokens(text).filter(function (t) { return t.a >= start; });
    var ranges = [];
    var k = 0;
    while (k < tokens.length) {
      var hit = 0;
      var label = null;
      for (var s = 0; s < study.length && !hit; s++) {
        var n = matchTokens(text, tokens, k, study[s].py);
        if (n) { hit = n; label = study[s].hanzi; }
      }
      if (hit) {
        ranges.push([tokens[k].a, tokens[k + hit - 1].b]);
        k += hit;
      } else {
        k += 1;
      }
    }
    /* Separable 开玩笑: highlight kāi and wánxiào on their own when both appear in the line. */
    var sep = SEPARABLE["开玩笑"];
    if (study.some(function (s) { return s.hanzi === "开玩笑"; })) {
      var covered = function (i) { return ranges.some(function (r) { return i >= r[0] && i < r[1]; }); };
      var tails = [];
      tokens.forEach(function (t, j) {
        var n = matchTokens(text, tokens, j, sep.pyTail);
        if (n && !covered(t.a)) tails.push([j, n]);
      });
      if (tails.length) {
        tokens.forEach(function (t) {
          if (!covered(t.a) && t.s === sep.pyHead) ranges.push([t.a, t.b]);
        });
        tails.forEach(function (pair) {
          ranges.push([tokens[pair[0]].a, tokens[pair[0] + pair[1] - 1].b]);
        });
      }
      ranges.sort(function (x, y) { return x[0] - y[0]; });
    }
    return ranges;
  }

  function appendHighlighted(parent, text, ranges) {
    var p = 0;
    ranges.forEach(function (r) {
      if (r[0] > p) parent.appendChild(document.createTextNode(text.slice(p, r[0])));
      parent.appendChild(el("mark", { class: "study-word" }, text.slice(r[0], r[1])));
      p = r[1];
    });
    if (p < text.length) parent.appendChild(document.createTextNode(text.slice(p)));
    return parent;
  }

  function renderDialogues(chapter) {
    var words = chapter.words.map(function (w) { return String(w.hanzi || ""); })
      .filter(Boolean).sort(function (a, b) { return b.length - a.length; });
    var study = chapter.words.map(function (w) {
      return { hanzi: String(w.hanzi || ""), py: normPinyin(w.pinyin || "").replace(/\s+/g, "") };
    }).filter(function (s) { return s.hanzi && s.py; })
      .sort(function (a, b) { return b.py.length - a.py.length; });

    function zhEl(tag, attrs, text, colon) {
      var node = el(tag, attrs);
      return appendHighlighted(node, text, zhStudyRanges(text, textAfterColon(text, colon), words));
    }
    function pyEl(text) {
      var node = el("p", { class: "py" });
      return appendHighlighted(node, text, pyStudyRanges(text, textAfterColon(text, ":"), study));
    }

    return el("section", { class: "dialogues", id: "dialogues" },
      el("h2", null, "Dialogues"),
      el("p", { class: "dialogues-legend" }, "Highlighted words are this chapter's study words."),
      chapter.dialogues.map(function (d) {
        d = d && typeof d === "object" ? d : {};
        var lines = Array.isArray(d.lines) ? d.lines : [];
        return el("article", { class: "dialogue-block" },
          zhEl("h3", null, String(d.title || ""), ":"),
          lines.map(function (line) {
            line = line && typeof line === "object" ? line : {};
            var zh = zhEl("p", { class: "zh", lang: "zh-Hans" }, String(line.zh || ""), "：");
            return el("div", { class: "dialogue-line" },
              el("div", { class: "dialogue-zh-row" }, zh, sentenceAudioButton(dialogueSpeech(zh.textContent))),
              pyEl(String(line.pinyin || "")),
              el("p", { class: "en" }, String(line.en || "")));
          }));
      }));
  }

  function hasExercises(chapter) {
    return Array.isArray(chapter.exercises) && chapter.exercises.length > 0;
  }

  function renderExercises(chapter) {
    return el("section", { class: "exercises", id: "exercises" },
      el("h2", null, "Practice Exercises"),
      chapter.exercises.map(renderExercise));
  }

  /* "Flash cards for this chapter" link, styled as a secondary button. */
  function flashcardsLink(levelId, chapterId, extraClass) {
    return el("a", { class: "btn btn-secondary" + (extraClass ? " " + extraClass : ""),
      href: H.flashcardsUrl(levelId, "chapter", chapterId) }, "Flash cards for this chapter");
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
    nav.appendChild(flashcardsLink(levelId, entries[index].id, "lesson-nav-flash"));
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
    if (footer) H.renderFooter(footer, label + " · " + title + " · " + name + " · Chinese Lessons");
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

  function setPopoversState(val) {
    document.documentElement.setAttribute("data-popovers", val);
  }

  function render(chapter, level, entries, index) {
    document.documentElement.removeAttribute("data-popovers");
    document.documentElement.removeAttribute("data-popover-dict");
    var id = entries[index].id;
    var frag = document.createDocumentFragment();
    frag.appendChild(renderHead(chapter, id, level));
    frag.appendChild(renderToc(chapter));
    frag.appendChild(el("p", { class: "toc-flash" },
      flashcardsLink(String(level.id || ""), id)));
    chapter.words.forEach(function (w, i) { frag.appendChild(renderWord(w, i, chapter.words.length)); });
    if (hasDialogues(chapter)) frag.appendChild(renderDialogues(chapter));
    if (hasExercises(chapter)) frag.appendChild(renderExercises(chapter));
    frag.appendChild(renderNav(level, entries, index));
    main.replaceChildren(frag);
    setHeaderBackLink(level);
    setMeta(chapter, id, level);
    scrollToHash();
    /* Word popovers: load the level dictionary and link learning words (never blocks the lesson). */
    if (window.WordPopover && typeof window.WordPopover.linkLesson === "function") {
      try {
        window.WordPopover.linkLesson({ level: level, chapter: chapter, chapterId: id, entries: entries, main: main });
      } catch (e) {
        setPopoversState("failed");
        /* Leave the lesson as rendered. */
      }
    } else {
      setPopoversState("skipped");
    }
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
      return Promise.all([
        H.loadChapterFile(entries[index]),
        window.ChineseAudio && typeof window.ChineseAudio.ready === "function" ? window.ChineseAudio.ready() : null
      ]).then(function (loaded) {
        var chapter = loaded[0];
        render(chapter, level, entries, index);
        return "rendered";
      });
    }).then(function (result) {
      if (result === "level-not-found") { setPopoversState("none"); showLevelNotFound(); }
      else if (result === "chapter-not-found") { setPopoversState("none"); showNotFound(level); }
    }).catch(function () {
      setPopoversState("none");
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
