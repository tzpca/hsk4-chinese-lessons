/* Word popovers on lesson pages. After the lesson is rendered, learning words of the
   current level found in dialogues, usage notes, example sentences and practice
   exercises become buttons (.word-ref) that open a small popover with the word's
   details, a "Flag for review" toggle (shared with the flash cards) and a link to
   the word card. */
(function () {
  "use strict";

  var H = window.ChineseLessons;
  if (!H) return;
  var el = H.el;

  /* ---------- audited split table ----------
     Keyed by the whole segment string produced by Intl.Segmenter. Each value lists
     [offset, length, learning word] ranges (UTF-16 offsets) inside that segment. */
  var SPLIT_SOURCE = {
    "一份": ["份"],
    "一倍": ["倍"], "三倍": ["倍"],
    "一台": ["台"], "那台": ["台"], "上台": ["台"], "台上": ["台"],
    "不够": ["够"], "够买": ["够"], "够好": ["够"],
    "并不": ["并"],
    "既能": ["既"],
    "各位": ["各"], "各国": ["各"], "各种": ["各"], "各样": ["各"],
    "挺好": ["挺"], "挺不错": ["挺"],
    "却没有": ["却"],
    "留下": ["留"], "请留下": ["留"], "留在": ["留"], "我留": ["留"], "留给": ["留"],
    "交给": ["交"], "交了": ["交"], "交到": ["交"], "交钱": ["交"],
    "亮了": ["亮"], "很亮": ["亮"], "没亮": ["亮"], "天亮": ["亮"],
    "满了": ["满"],
    "刚到": ["刚"], "刚搬": ["刚"], "刚好": ["刚"],
    "赚钱": ["赚"],
    "逛街": ["逛"], "逛逛": ["逛", "逛"], "逛了": ["逛"],
    "陪陪": ["陪", "陪"],
    "乱了": ["乱"], "乱说": ["乱"], "乱花钱": ["乱"],
    "寄信": ["寄"], "寄到": ["寄"], "寄回": ["寄"], "寄给": ["寄"],
    "擦掉": ["擦", "掉"], "擦汗": ["擦"], "擦药": ["擦"],
    "扔掉": ["掉"], "改掉": ["掉"], "掉了": ["掉"], "掉在": ["掉"], "掉下去": ["掉"],
    "提出": ["提"], "提到": ["提"], "提了": ["提"],
    "先尝": ["尝"],
    "光听": ["光"], "光说不做": ["光"], "花光": ["光"],
    "指出": ["指"],
    "别当": ["当"],
    "帅哥": ["帅"],
    "日常生活": ["生活"],
    "大自然": ["自然"],
    "发脾气": ["脾气"],
    "问卷调查": ["调查"],
    "做生意": ["生意"],
    "好消息": ["消息"],
    "年终奖金": ["奖金"],
    "一方面": ["方面"], "另一方面": ["方面"],
    "关窗户": ["窗户"],
    "散散步": ["散步"],
    "伤感情": ["感情"]
  };

  var SPLIT = {};
  Object.keys(SPLIT_SOURCE).forEach(function (seg) {
    var ranges = [];
    var from = 0;
    SPLIT_SOURCE[seg].forEach(function (word) {
      var at = seg.indexOf(word, from);
      if (at === -1) return;
      ranges.push([at, word.length, word]);
      from = at + word.length;
    });
    SPLIT[seg] = ranges;
  });

  var SEPARABLE = "开玩笑";

  /* ---------- matching ---------- */

  function makeSegmenter() {
    if (typeof Intl === "undefined" || typeof Intl.Segmenter !== "function") return null;
    try {
      return new Intl.Segmenter("zh-Hans", { granularity: "word" });
    } catch (e) {
      return null;
    }
  }

  function segmentsOf(segmenter, text) {
    var out = [];
    var it = segmenter.segment(text);
    var iter = it[Symbol.iterator]();
    for (var step = iter.next(); !step.done; step = iter.next()) {
      out.push({ text: step.value.segment, index: step.value.index });
    }
    return out;
  }

  /* dict: { map: {hanzi: entry}, maxLen, maxMultiLen } */
  function segmentedMatches(text, dict, segmenter) {
    var segs = segmentsOf(segmenter, text);
    var original = segs.map(function (s) { return { text: s.text, index: s.index }; });
    var matches = [];
    var i = 0;
    while (i < segs.length) {
      var seg = segs[i];
      var start = seg.index;

      /* 1. Whole-segment longest match over consecutive segments. */
      var whole = null;
      var concat = "";
      for (var j = i; j < segs.length; j++) {
        concat += segs[j].text;
        if (concat.length > dict.maxLen) break;
        if (Object.prototype.hasOwnProperty.call(dict.map, concat)) whole = { word: concat, last: j };
      }
      if (whole) {
        var lastSeg = segs[whole.last];
        matches.push({ start: start, end: lastSeg.index + lastSeg.text.length, word: whole.word });
        i = whole.last + 1;
        continue;
      }

      /* 2. Boundary-prefix rule (multi-character words only): starts at the start of
         segment i and ends inside a segment before its end. */
      var prefix = null;
      var joined = "";
      for (var k = i; k < segs.length && joined.length < dict.maxMultiLen; k++) {
        var s = segs[k];
        for (var c = 1; c < s.text.length; c++) {
          var cand = joined + s.text.slice(0, c);
          if (cand.length < 2 || cand.length > dict.maxMultiLen) continue;
          if (Object.prototype.hasOwnProperty.call(dict.map, cand) && (!prefix || cand.length > prefix.word.length)) {
            prefix = { word: cand, seg: k, cut: c };
          }
        }
        joined += s.text;
      }
      if (prefix) {
        var ps = segs[prefix.seg];
        var end = ps.index + prefix.cut;
        matches.push({ start: start, end: end, word: prefix.word });
        segs[prefix.seg] = { text: ps.text.slice(prefix.cut), index: end };
        i = prefix.seg;
        continue;
      }

      /* 3. Audited split table, keyed by the whole (possibly trimmed) segment. */
      if (Object.prototype.hasOwnProperty.call(SPLIT, seg.text)) {
        SPLIT[seg.text].forEach(function (r) {
          if (!Object.prototype.hasOwnProperty.call(dict.map, r[2])) return;
          matches.push({ start: seg.index + r[0], end: seg.index + r[0] + r[1], word: r[2] });
        });
      }
      i++;
    }

    /* Separable verb 开玩笑. */
    if (Object.prototype.hasOwnProperty.call(dict.map, SEPARABLE)) {
      function covered(pos) {
        return matches.some(function (m) { return pos >= m.start && pos < m.end; });
      }
      var heads = original.filter(function (s) {
        return (s.text === "开" || s.text === "开个") && !covered(s.index);
      });
      var tails = original.filter(function (s) {
        return s.text === "玩笑" && !covered(s.index);
      });
      if (heads.length && tails.length) {
        heads.forEach(function (s) { matches.push({ start: s.index, end: s.index + 1, word: SEPARABLE, part: true }); });
        tails.forEach(function (s) { matches.push({ start: s.index, end: s.index + s.text.length, word: SEPARABLE, part: true }); });
      }
    }
    matches.sort(function (a, b) { return a.start - b.start; });
    matches = matches.filter(function (m) { return !isBlockedSingle(text, m, dict); });
    return matches;
  }

  /* Context guards for single-character words: drop links where the character is a
     different word, a grammatical particle, or part of a name. */
  var HAN = /[\u3400-\u9fff]/;
  var DE_GET_NEXT = "到了第奖";                 // 得 dé: 得到, 得了, 得第一名, 得奖
  var NAME_FORMS = ["小刚", "小云"];           // character names used in Exercise C
  var SKIP_LEFT = { "干": "肤儿太较", "擦": "皮" }; // 皮肤干/有点儿干/太干/比较干 (gān); 橡皮擦
  var SKIP_RIGHT = { "火": "车", "刚": "好" };    // 火车; 刚好
  var SKIP_FORMS = { "空": ["两空", "在空里"] }; // kòng "blank"

  /* Level-specific guards. The tables above were audited for Level 4 only, so they apply
     only on Level 4 pages. Other levels use LEVEL_GUARDS[levelId] (Level 2 is filled in
     from the Level 2 Chapters 1 to 15 audit). */
  var LEVEL_GUARDS = {
    "2": {
      names: [],
      left: { "得": "我", "着": "冻" },
      right: { "对": "了，！" },
      forms: { "对": ["对 (correct)"], "门": ["你门的时候"] }
    }
  };

  function guardsFor(dict) {
    var levelId = dict && dict.levelId ? String(dict.levelId) : "4";
    if (levelId === "4") return { names: NAME_FORMS, left: SKIP_LEFT, right: SKIP_RIGHT, forms: SKIP_FORMS };
    return LEVEL_GUARDS[levelId] || { names: [], left: {}, right: {}, forms: {} };
  }

  /* The Level 4 得 rule fits 得 dé "to get". It applies only when this level's 得 entry is dé,
     so a level that teaches 得 de (Level 2, Chapter 12) keeps its particle links. */
  function deGuardApplies(dict) {
    var entry = dict && dict.map ? dict.map["得"] : null;
    return !!entry && H.normPinyin(entry.pinyin) === "dé";
  }

  function isBlockedSingle(text, m, dict) {
    if (m.end - m.start !== 1) return false;
    var w = m.word;
    var prev = m.start > 0 ? text.charAt(m.start - 1) : "";
    var next = text.charAt(m.end);
    var guards = guardsFor(dict);
    if (w === "得" && deGuardApplies(dict)) {
      if (!HAN.test(prev) && !HAN.test(next)) return false; // cited alone or answer label
      if (next && DE_GET_NEXT.indexOf(next) !== -1) return false;
      return true;                                         // particle de, modal děi
    }
    var names = guards.names || [];
    for (var i = 0; i < names.length; i++) {
      if (names[i].charAt(1) === w && prev === names[i].charAt(0)) return true;
    }
    var left = guards.left || {};
    var right = guards.right || {};
    if (left[w] && prev && left[w].indexOf(prev) !== -1) return true;
    if (right[w] && next && right[w].indexOf(next) !== -1) return true;
    var forms = (guards.forms || {})[w] || [];
    for (var f = 0; f < forms.length; f++) {
      for (var k = forms[f].indexOf(w); k !== -1; k = forms[f].indexOf(w, k + 1)) {
        if (m.start - k >= 0 && text.substr(m.start - k, forms[f].length) === forms[f]) return true;
      }
    }
    return false;
  }

  /* Fallback without Intl.Segmenter: plain longest match, multi-character words only. */
  function fallbackMatches(text, dict) {
    var matches = [];
    var i = 0;
    while (i < text.length) {
      var found = null;
      var max = Math.min(dict.maxMultiLen, text.length - i);
      for (var len = max; len >= 2; len--) {
        var cand = text.substr(i, len);
        if (Object.prototype.hasOwnProperty.call(dict.map, cand) && dict.map[cand].hanzi.length >= 2) { found = cand; break; }
      }
      if (found) {
        matches.push({ start: i, end: i + found.length, word: found });
        i += found.length;
      } else {
        i++;
      }
    }
    return matches;
  }

  function findMatches(text, dict) {
    var segmenter = makeSegmenter();
    if (segmenter) {
      try {
        return segmentedMatches(text, dict, segmenter);
      } catch (e) {
        /* fall through to the fallback */
      }
    }
    return fallbackMatches(text, dict);
  }

  /* ---------- dictionary ---------- */

  function buildDictionary(records) {
    var map = {};
    var all = {};      /* every entry per hanzi, in chapter order */
    var maxLen = 0;
    var maxMultiLen = 0;
    records.forEach(function (rec) {
      var words = Array.isArray(rec.words) ? rec.words : [];
      words.forEach(function (w, i) {
        var hz = String((w && w.hanzi) || "").trim();
        if (!hz) return;
        var entry = {
          hanzi: hz,
          pinyin: String(w.pinyin || ""),
          pos: Array.isArray(w.pos) ? w.pos : (w.pos ? [w.pos] : []),
          meaning: String(w.meaning || ""),
          usage: Array.isArray(w.usage) ? w.usage : [],
          chapterId: rec.chapterId,
          anchor: "w" + (i + 1)
        };
        if (!all[hz]) all[hz] = [];
        all[hz].push(entry);
        if (Object.prototype.hasOwnProperty.call(map, hz)) return;
        map[hz] = entry;
        if (hz.length > maxLen) maxLen = hz.length;
        if (hz.length >= 2 && hz.length > maxMultiLen) maxMultiLen = hz.length;
      });
    });
    /* variants[hz]: one entry per distinct pinyin, only for homographs (more than one reading). */
    var variants = {};
    var homographs = {};
    Object.keys(all).forEach(function (hz) {
      var seen = {};
      var list = [];
      all[hz].forEach(function (e) {
        var py = H.normPinyin(e.pinyin);
        if (seen[py]) return;
        seen[py] = true;
        list.push(e);
      });
      if (list.length > 1) {
        variants[hz] = list;
        homographs[hz] = true;
      }
    });
    return { map: map, variants: variants, homographs: homographs, maxLen: maxLen, maxMultiLen: maxMultiLen };
  }

  /* Picks the reading of a homograph (Level 2 长 cháng / zhǎng) for one match. */
  var ZHANG_NEXT = "大高得胖瘦成出";
  var ZHANG_PREV = "生成";
  var CHANG_PREV = ["很", "多", "太", "更", "不", "真", "最", "好", "时间"];
  var CHANG_NEXT = ["短", "期", "头发", "裙", "裤", "城", "江", "一点", "的"];

  function variantByPinyin(list, pinyin) {
    var py = H.normPinyin(pinyin);
    for (var i = 0; i < list.length; i++) {
      if (H.normPinyin(list[i].pinyin) === py) return list[i];
    }
    return null;
  }

  function resolveVariant(text, m, variants, container, currentChapterId) {
    var list = variants[m.word];
    if (!list || !list.length) return null;
    /* 0. 长 followed by an explicit reading label ("长 as zhǎng", "长 cháng", "长 is cháng")
       uses that labelled reading, even inside the other reading's word card. */
    if (m.word === "长") {
      var label = text.slice(m.end).match(/^\s*(?:is\s+|as\s+)?(cháng|zhǎng)\b/);
      if (label) {
        var labelled = variantByPinyin(list, label[1]);
        if (labelled) return labelled;
      }
    }
    /* 1. Inside the word card of one of the readings, use that card's reading. */
    var section = container && container.closest ? container.closest("section.word") : null;
    if (section) {
      var head = section.querySelector(".word-head .hanzi");
      var py = section.querySelector(".word-head .pinyin");
      if (head && py && head.textContent.trim() === m.word) {
        var own = variantByPinyin(list, py.textContent);
        if (own) return own;
      }
    }
    if (m.word === "长") {
      var next = text.charAt(m.end);
      var prev = m.start > 0 ? text.charAt(m.start - 1) : "";
      var after = text.slice(m.end);
      var before = text.slice(0, m.start);
      var zhang = variantByPinyin(list, "zhǎng");
      var chang = variantByPinyin(list, "cháng");
      /* 2. Local cues. */
      if (zhang && ((next && ZHANG_NEXT.indexOf(next) !== -1) || (prev && ZHANG_PREV.indexOf(prev) !== -1))) return zhang;
      if (chang && (CHANG_PREV.some(function (c) { return before.slice(-c.length) === c && before.length >= c.length; }) ||
          CHANG_NEXT.some(function (c) { return after.slice(0, c.length) === c; }))) return chang;
      /* 3. Fallback: Chapter 13 teaches zhǎng; elsewhere cháng. */
      if (String(currentChapterId) === "13" && zhang) return zhang;
      if (chang) return chang;
    }
    return list[0];
  }

  /* The dictionary entry a linked button opens: the resolved homograph reading, else the first entry. */
  function entryForButton(btn) {
    var word = btn.getAttribute("data-word");
    var dict = state.dict;
    if (!dict) return null;
    var flagId = btn.getAttribute("data-flag-id");
    if (flagId && dict.variants && dict.variants[word]) {
      var list = dict.variants[word];
      for (var i = 0; i < list.length; i++) {
        if (H.wordFlagId(word, list[i].pinyin, dict.homographs) === flagId) return list[i];
      }
    }
    return dict.map[word] || null;
  }

  function flagIdOf(entry, dict) {
    return H.wordFlagId(entry.hanzi, entry.pinyin, dict && dict.homographs);
  }

  /* ---------- DOM linking ---------- */

  var LINK_SELECTOR = [
    "section.dialogues .dialogue-block > h3",
    "section.dialogues .dialogue-line p.zh",
    "section.word .usage li",
    "section.word .example .zh",
    "section.exercises .exercise h3",
    "section.exercises .exercise p.note",
    "section.exercises .exercise ol > li",
    "section.exercises .exercise .dialogue p",
    "section.exercises details.answers li",
    "section.exercises details.answers p"
  ].join(", ");

  var EXCLUDE_SELECTOR = ".blank, .stroke-practice, .word-ref, .py, .en";

  function isDialogueContainer(node) {
    return !!(node.closest && node.closest("section.dialogues"));
  }

  /* Text nodes of a container in order, with their offsets in the concatenated text. */
  function collectTextNodes(container) {
    var nodes = [];
    var text = "";
    (function walk(node) {
      for (var child = node.firstChild; child; child = child.nextSibling) {
        if (child.nodeType === 3) {
          nodes.push({ node: child, start: text.length, end: text.length + child.nodeValue.length });
          text += child.nodeValue;
        } else if (child.nodeType === 1) {
          if (child.matches(EXCLUDE_SELECTOR)) {
            /* Excluded content still occupies offsets so positions stay aligned, but is never linked. */
            nodes.push({ node: null, start: text.length, end: text.length + child.textContent.length });
            text += child.textContent;
          } else if (container.matches(".exercise .dialogue p") && child.tagName === "B" && child === container.firstElementChild) {
            nodes.push({ node: null, start: text.length, end: text.length + child.textContent.length });
            text += child.textContent;
          } else {
            walk(child);
          }
        }
      }
    })(container);
    return { nodes: nodes, text: text };
  }

  function speakerPrefixLength(text) {
    var a = text.indexOf("：");
    var b = text.indexOf(":");
    var at = a === -1 ? b : (b === -1 ? a : Math.min(a, b));
    return at === -1 ? 0 : at + 1;
  }

  function makeButton(text, match) {
    var btn = el("button", {
      type: "button",
      class: "word-ref",
      "data-word": match.word,
      "aria-haspopup": "dialog",
      "aria-expanded": "false"
    }, el("span", {
      class: "word-ref-text",
      /* Chrome does not focus a display:contents button, so the inner span is the tab stop. */
      tabindex: "0"
    }, text));
    if (match.part) btn.setAttribute("aria-label", text + " (" + match.word + ")");
    if (match.flagId) btn.setAttribute("data-flag-id", match.flagId);
    return btn;
  }

  function linkContainer(container, dict) {
    var info = collectTextNodes(container);
    var text = info.text;
    if (!text) return;
    var matches = findMatches(text, dict);
    if (!matches.length) return;
    var minStart = isDialogueContainer(container) ? speakerPrefixLength(text) : 0;
    matches = matches.filter(function (m) { return m.start >= minStart; });
    /* Homographs: choose the reading for this context and remember it on the button. */
    if (dict.variants) {
      matches.forEach(function (m) {
        if (!Object.prototype.hasOwnProperty.call(dict.variants, m.word)) return;
        var entry = resolveVariant(text, m, dict.variants, container, state.currentChapterId);
        if (entry) m.flagId = H.wordFlagId(m.word, entry.pinyin, dict.homographs);
      });
    }

    /* Apply from the end so earlier offsets stay valid. A match may span several text nodes. */
    for (var mi = matches.length - 1; mi >= 0; mi--) {
      var m = matches[mi];
      var overlapsExcluded = info.nodes.some(function (n) {
        return n.node === null && m.start < n.end && m.end > n.start;
      });
      if (overlapsExcluded) continue;
      var pieces = info.nodes.filter(function (n) {
        return n.node !== null && m.start < n.end && m.end > n.start;
      });
      if (!pieces.length) continue;
      var matchedText = text.slice(m.start, m.end);
      var button = makeButton(matchedText, m);
      /* Split the last piece first, then the first piece, removing middle pieces. */
      var first = pieces[0];
      var last = pieces[pieces.length - 1];
      var lastNode = last.node;
      var afterLast = null;
      if (m.end < last.end) afterLast = lastNode.splitText(m.end - last.start);
      var beforeFirst = null;
      var firstNode = first.node;
      if (m.start > first.start) beforeFirst = firstNode.splitText(m.start - first.start);
      var firstMatched = beforeFirst || firstNode;
      var parent = firstMatched.parentNode;
      parent.insertBefore(button, firstMatched);
      /* Remove the matched text nodes. */
      var removing = false;
      for (var pi = 0; pi < pieces.length; pi++) {
        var pn = pieces[pi] === first ? firstMatched : pieces[pi].node;
        if (pieces[pi] === last && pieces.length > 1) {
          /* last node may have been split: the matched part is lastNode before afterLast */
          pn = lastNode;
        }
        if (pn && pn.parentNode) pn.parentNode.removeChild(pn);
      }
      void afterLast; void removing;
      /* Refresh node list offsets are not needed because matches are applied backwards
         and earlier nodes are untouched. Later nodes changed, but later matches are already done. */
    }
  }

  function linkLesson(main, dict) {
    var containers = main.querySelectorAll(LINK_SELECTOR);
    Array.prototype.forEach.call(containers, function (c) {
      if (c.closest(".stroke-practice")) return;
      linkContainer(c, dict);
    });
  }

  /* ---------- popover ---------- */

  var state = {
    levelId: "",
    currentChapterId: "",
    dict: null,
    popover: null,
    backdrop: null,
    anchor: null
  };

  function isMobile() {
    return window.innerWidth < 640;
  }

  function shortUsage(entry) {
    if (!entry.usage.length) return "";
    var text = H.richText(entry.usage[0]).trim();
    if (text.length <= 140) return text;
    var cut = text.slice(0, 140);
    var best = -1;
    ["。", "！", "？", ".", "!", "?", " "].forEach(function (ch) {
      var at = cut.lastIndexOf(ch);
      if (at > best) best = at;
    });
    if (best > 0) cut = cut.slice(0, best + (cut.charAt(best) === " " ? 0 : 1));
    return cut.trim() + "…";
  }

  function buildPopover() {
    var backdrop = el("div", { class: "word-popover-backdrop", hidden: true });
    var pop = el("div", {
      class: "word-popover",
      role: "dialog",
      "aria-labelledby": "word-popover-hanzi",
      tabindex: "-1",
      hidden: true
    },
      el("button", { type: "button", class: "word-popover-close", "aria-label": "Close" }, "×"),
      el("div", { class: "word-popover-head" },
        el("span", { class: "word-popover-hanzi", id: "word-popover-hanzi", lang: "zh-Hans" }),
        el("span", { class: "word-popover-pinyin" }),
        el("span", { class: "word-popover-pos" })
      ),
      el("p", { class: "word-popover-meaning" }),
      el("p", { class: "word-popover-usage" }),
      el("p", { class: "word-popover-source" }),
      el("div", { class: "word-popover-actions" },
        el("button", { type: "button", class: "flag-btn" }, ""),
        el("a", { class: "word-popover-jump", href: "#" }, "Jump to word card →")
      )
    );
    document.body.appendChild(backdrop);
    document.body.appendChild(pop);
    state.backdrop = backdrop;
    state.popover = pop;
  }

  function updateFlagButton(entry) {
    var btn = state.popover.querySelector(".flag-btn");
    var on = H.isFlagged(state.levelId, flagIdOf(entry, state.dict));
    btn.textContent = on ? "★ Flagged for review" : "☆ Flag for review";
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  }

  function fillPopover(entry) {
    var pop = state.popover;
    pop.querySelector(".word-popover-hanzi").textContent = entry.hanzi;
    pop.querySelector(".word-popover-pinyin").textContent = entry.pinyin;
    var posWrap = pop.querySelector(".word-popover-pos");
    posWrap.replaceChildren();
    entry.pos.forEach(function (p) { posWrap.appendChild(el("span", { class: "pos" }, String(p))); });
    pop.querySelector(".word-popover-meaning").textContent = entry.meaning;
    var usage = pop.querySelector(".word-popover-usage");
    var note = shortUsage(entry);
    usage.textContent = note;
    usage.hidden = !note;
    pop.querySelector(".word-popover-source").textContent = H.chapterLabel(entry.chapterId);
    updateFlagButton(entry);
    var jump = pop.querySelector(".word-popover-jump");
    if (entry.chapterId === state.currentChapterId) jump.setAttribute("href", "#" + entry.anchor);
    else jump.setAttribute("href", H.lessonUrl(state.levelId, entry.chapterId) + "#" + entry.anchor);
    pop.setAttribute("data-word", entry.hanzi);
    state.popoverEntry = entry;
  }

  function positionPopover() {
    var pop = state.popover;
    var anchor = state.anchor;
    if (!pop || pop.hidden || !anchor) return;
    if (isMobile()) {
      pop.classList.add("is-sheet");
      pop.style.left = "";
      pop.style.top = "";
      state.backdrop.hidden = false;
      return;
    }
    pop.classList.remove("is-sheet");
    state.backdrop.hidden = true;
    /* The button is display: contents (no box of its own), so measure its inner span. */
    var box = anchor.querySelector(".word-ref-text") || anchor;
    var rects = box.getClientRects();
    var r = rects.length ? rects[0] : box.getBoundingClientRect();
    var all = box.getBoundingClientRect();
    if (all.bottom < 0 || all.top > window.innerHeight || all.right < 0 || all.left > window.innerWidth) {
      closePopover(false);
      return;
    }
    var pw = pop.offsetWidth;
    var ph = pop.offsetHeight;
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var left = Math.min(Math.max(8, r.left), Math.max(8, vw - pw - 8));
    var top;
    if (r.bottom + 8 + ph <= vh - 8) top = r.bottom + 8;
    else if (r.top - 8 - ph >= 8) top = r.top - 8 - ph;
    else top = Math.min(Math.max(8, r.bottom + 8), Math.max(8, vh - ph - 8));
    pop.style.left = Math.round(left) + "px";
    pop.style.top = Math.round(top) + "px";
  }

  function setExpanded(btn, on) {
    if (btn && btn.isConnected !== false) btn.setAttribute("aria-expanded", on ? "true" : "false");
  }

  function openPopover(btn) {
    var entry = entryForButton(btn);
    if (!entry) return;
    if (!state.popover) buildPopover();
    if (state.anchor && state.anchor !== btn) setExpanded(state.anchor, false);
    state.anchor = btn;
    fillPopover(entry);
    state.popover.hidden = false;
    setExpanded(btn, true);
    positionPopover();
    state.popover.focus({ preventScroll: true });
  }

  function closePopover(returnFocus) {
    if (!state.popover || state.popover.hidden) return;
    state.popover.hidden = true;
    state.backdrop.hidden = true;
    var anchor = state.anchor;
    setExpanded(anchor, false);
    state.anchor = null;
    if (returnFocus && anchor && anchor.isConnected) focusRef(anchor);
  }

  function hasSelectionInside(node) {
    var sel = window.getSelection && window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return false;
    return node.contains(sel.anchorNode) || node.contains(sel.focusNode);
  }

  function focusRef(btn) {
    var span = btn.querySelector(".word-ref-text");
    (span || btn).focus({ preventScroll: true });
    if (document.activeElement !== span && document.activeElement !== btn) btn.focus({ preventScroll: true });
  }

  function toggleRef(btn) {
    if (state.anchor === btn && state.popover && !state.popover.hidden) {
      closePopover(false);
      return;
    }
    openPopover(btn);
  }

  function onMainKeydown(e) {
    if (e.key !== "Enter" && e.key !== " " && e.key !== "Spacebar") return;
    var t = e.target;
    if (!(t instanceof Element) || !t.classList.contains("word-ref-text")) return;
    var btn = t.closest(".word-ref");
    if (!btn) return;
    e.preventDefault(); /* Space must not scroll the page. */
    toggleRef(btn);
  }

  function onMainClick(e) {
    var t = e.target;
    if (!(t instanceof Element)) return;
    var btn = t.closest(".word-ref");
    if (!btn) return;
    if (hasSelectionInside(btn)) return;
    if (state.anchor === btn && state.popover && !state.popover.hidden) {
      closePopover(false);
      return;
    }
    openPopover(btn);
  }

  function onDocPointerDown(e) {
    if (!state.popover || state.popover.hidden) return;
    var t = e.target;
    if (!(t instanceof Node)) return;
    if (state.popover.contains(t)) return;
    if (t instanceof Element && t.closest(".word-ref")) return; /* click switches */
    /* The pinyin toggle changes the popover's pinyin display and must not close it. */
    if (t instanceof Element && t.closest("#pinyin-toggle, .pinyin-toggle")) return;
    if (state.backdrop && t === state.backdrop) return; /* backdrop click handled on click */
    closePopover(false);
  }

  function onKeydown(e) {
    if (e.key === "Escape" && state.popover && !state.popover.hidden) {
      closePopover(true);
    }
  }

  function onPopoverClick(e) {
    var t = e.target;
    if (!(t instanceof Element)) return;
    if (t.closest(".word-popover-close")) {
      closePopover(true);
      return;
    }
    if (t.closest(".flag-btn")) {
      var entry = state.popoverEntry;
      if (!entry) return;
      var fid = flagIdOf(entry, state.dict);
      H.setFlag(state.levelId, fid, !H.isFlagged(state.levelId, fid));
      updateFlagButton(entry);
      return;
    }
    var jump = t.closest(".word-popover-jump");
    if (jump) {
      var href = jump.getAttribute("href") || "";
      if (href.charAt(0) === "#") {
        e.preventDefault();
        var target = document.getElementById(href.slice(1));
        closePopover(false);
        if (target) {
          var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
          try { window.history.replaceState(null, "", href); } catch (err) { /* ignore */ }
        }
      } else {
        closePopover(false);
      }
    }
  }

  function onStorage(e) {
    if (e.key !== H.flagsKey && e.key !== null) return;
    if (!state.popover || state.popover.hidden) return;
    var entry = state.popoverEntry;
    if (entry) updateFlagButton(entry);
  }

  function attachUI(main) {
    main.addEventListener("click", onMainClick);
    main.addEventListener("keydown", onMainKeydown);
    document.addEventListener("pointerdown", onDocPointerDown, true);
    document.addEventListener("keydown", onKeydown);
    window.addEventListener("storage", onStorage);
    window.addEventListener("resize", positionPopover);
    window.addEventListener("scroll", positionPopover, { passive: true });
    document.addEventListener("click", function (e) {
      if (state.backdrop && e.target === state.backdrop) closePopover(false);
    });
    /* Popover clicks are bound once the popover exists; delegate on document instead. */
    document.addEventListener("click", function (e) {
      if (state.popover && e.target instanceof Node && state.popover.contains(e.target)) onPopoverClick(e);
    });
  }

  /* ---------- entry ---------- */

  function linkLessonPage(options) {
    var level = options.level;
    var chapter = options.chapter;
    var entries = options.entries || [];
    var main = options.main || document.getElementById("content");
    if (!level || !chapter || !main) return;
    state.levelId = String(level.id || "");
    state.currentChapterId = String(options.chapterId || "");

    var others = entries.filter(function (entry) { return String(entry.id) !== state.currentChapterId; });
    Promise.all(others.map(function (entry) {
      return H.loadChapterFile(entry).then(
        function (ch) { return { chapterId: String(entry.id), words: ch.words }; },
        function () { return null; }
      );
    })).then(function (loaded) {
      var byId = {};
      loaded.forEach(function (rec) { if (rec) byId[rec.chapterId] = rec; });
      var records = [];
      var includedCurrent = false;
      entries.forEach(function (entry) {
        var id = String(entry.id);
        if (id === state.currentChapterId) {
          records.push({ chapterId: id, words: chapter.words });
          includedCurrent = true;
        } else if (byId[id]) {
          records.push(byId[id]);
        }
      });
      if (!includedCurrent) records.push({ chapterId: state.currentChapterId, words: chapter.words });
      state.dict = buildDictionary(records);
      state.dict.levelId = state.levelId;
      linkLesson(main, state.dict);
      attachUI(main);
    }).catch(function () {
      /* Leave the lesson as rendered. */
    });
  }

  window.WordPopover = {
    linkLesson: linkLessonPage,
    findMatches: findMatches,
    buildDictionary: buildDictionary
  };
})();
