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
    "1": {
      names: ["王月"],
      surnames: ["小美"],
      left: {
        "听": "好",
        "喝": "好",
        "看": "好",
        "吃": "好",
        "下": "子"
      },
      right: {
        "多": "吃喝"
      },
      forms: {
        "上": ["上大学"],
        "下": ["short form 下"]
      }
    },
    "2": {
      names: [],
      left: { "得": "我", "着": "冻" },
      right: { "对": "了，！" },
      forms: { "对": ["对 (correct)"], "门": ["你门的时候"] }
    },
    "3": {
      names: ["小张"],
      /* Surname + title forms where the surname is the first character (马老师, 张先生). */
      surnames: ["马老师", "小马", "张先生"],
      left: {
        "长": "儿又条二长",
        "过": "下吃作",
        "站": "铁车",
        "包": "面"
      },
      right: {
        "还": "要疼放在没晴请不高很到出会打戴提差帮/",
        "长": "头长一裙",
        "种": "着",
        "把": "文这窗你门道美本借灯空会水书自黑教桌香作长理盘错问"
      },
      forms: {
        "还": ["还 hái", "还 (hái", "还(hái"],
        "长": ["长 cháng", "长 (cháng", "长(cháng", "which is 长", "adjective 长", "Opposite of 长"],
        "发": ["发，你差点儿"]
      }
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
    var surnames = guards.surnames || [];
    for (var s = 0; s < surnames.length; s++) {
      if (surnames[s].charAt(0) === w && text.substr(m.start, surnames[s].length) === surnames[s]) return true;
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
          sense: String(w.sense || "").trim().toLowerCase(),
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
    /* homographs[hz]: true when hanzi has more than one distinct pinyin in this level.
       variants[hz]: one entry per distinct flagId when >1 exists (homographs or multi-sense entries). */
    var variants = {};
    var homographs = {};
    Object.keys(all).forEach(function (hz) {
      var pySeen = {};
      all[hz].forEach(function (e) { pySeen[H.normPinyin(e.pinyin)] = true; });
      if (Object.keys(pySeen).length > 1) homographs[hz] = true;
    });
    Object.keys(all).forEach(function (hz) {
      var seen = {};
      var list = [];
      all[hz].forEach(function (e) {
        e.flagId = H.wordFlagId(e.hanzi, e.pinyin, homographs, e.sense);
        if (seen[e.flagId]) return;
        seen[e.flagId] = true;
        list.push(e);
      });
      if (list.length > 1) variants[hz] = list;
    });
    return { map: map, variants: variants, homographs: homographs, maxLen: maxLen, maxMultiLen: maxMultiLen };
  }

  /* Picks the reading of a homograph (Level 2 长 cháng / zhǎng) for one match. */
  var ZHANG_NEXT = "大高得胖瘦成出";
  var ZHANG_PREV = "生成";
  var CHANG_PREV = ["很", "多", "太", "更", "不", "真", "最", "好", "时间"];
  var CHANG_NEXT = ["短", "期", "头发", "裙", "裤", "城", "江", "一点", "的"];

  var ZHI_MW_PREV = "一两三四五六七八九十几这那每半";
  var ZHI_MW_NEXT = ["猫", "狗", "鸟", "鞋", "手", "眼", "耳朵", "船", "鸡", "鸭", "羊", "熊"];
  var ZHI_ADV_NEXT = "有是要能会好想看去吃喝学买用剩差带放在爱说做穿拿记听";
  var HUA_SPEND_NEXT = ["了", "着", "过", "时间", "钱", "很多", "不少", "多少", "一", "两", "二", "三", "半", "几", "精力", "心思"];
  var HUA_SPEND_PREV = "多少没不要能会";
  var HUA_FLOWER_PREV = ["一朵", "种", "买", "送", "鲜", "红", "白", "黄", "开", "赏"];
  var HUA_FLOWER_NEXT = "朵园瓶茶香开儿";
  var KOU_MW_PREV = "一两三四五六七八九十几每半大";
  var KOU_MW_NEXT = ["人", "水", "饭", "茶", "菜", "气", "咖啡", "啤酒"];
  var KOU_MOUTH_FORMS = ["张口", "闭口", "开口", "口渴", "口腔", "口音", "口语", "门口", "出口", "入口", "路口"];

  function endsWithAny(str, list) {
    return list.some(function (c) { return str.length >= c.length && str.slice(-c.length) === c; });
  }
  function startsWithAny(str, list) {
    return list.some(function (c) { return str.slice(0, c.length) === c; });
  }

  function variantByPinyin(list, pinyin) {
    var py = H.normPinyin(pinyin);
    for (var i = 0; i < list.length; i++) {
      if (H.normPinyin(list[i].pinyin) === py) return list[i];
    }
    return null;
  }

  var ZAI_PLACES = ["哪儿", "那儿", "这儿", "哪里", "那里", "这里", "医院", "学校", "大学", "饭店", "商店", "北京", "中国", "前面", "后面", "上面", "下面", "桌子上", "椅子上", "家", "里", "上", "下"];
  var ZAI_VERBS = ["工作", "学习", "学", "吃饭", "吃", "喝", "坐", "看", "看见", "写", "读", "买", "做", "住", "等", "睡", "认识", "玩", "玩儿", "上"];

  function variantBySense(list, sense) {
    var s = String(sense || "").trim().toLowerCase();
    for (var i = 0; i < list.length; i++) {
      if (list[i].sense === s) return list[i];
    }
    return null;
  }

  function resolveVariant(text, m, variants, container, currentChapterId) {
    var list = variants[m.word];
    if (!list || !list.length) return null;
    var after = text.slice(m.end);
    var before = text.slice(0, m.start);
    var next = text.charAt(m.end);
    var prev = m.start > 0 ? text.charAt(m.start - 1) : "";

    /* 0. Explicit pinyin label immediately following a homograph overrides the own-card rule. */
    if (m.word === "长") {
      var label = after.match(/^\s*(?:is\s+|as\s+)?(cháng|zhǎng)\b/);
      if (label) {
        var labelled = variantByPinyin(list, label[1]);
        if (labelled) return labelled;
      }
    }
    if (m.word === "只") {
      var zLabel = after.match(/^\s*(?:is\s+|as\s+)?(zhǐ|zhī)\b/);
      if (zLabel) {
        var zLabelled = variantByPinyin(list, zLabel[1]);
        if (zLabelled) return zLabelled;
      }
    }

    /* 1. Inside the word card of one of the entries, match by chapter + anchor (works for both
       different-reading homographs and same-reading multi-sense pairs), then by pinyin. */
    var section = container && container.closest ? container.closest("section.word") : null;
    if (section) {
      if (section.id && currentChapterId) {
        for (var si = 0; si < list.length; si++) {
          if (String(list[si].chapterId) === String(currentChapterId) && list[si].anchor === section.id) return list[si];
        }
      }
      var head = section.querySelector(".word-head .hanzi");
      var py = section.querySelector(".word-head .pinyin");
      if (head && py && head.textContent.trim() === m.word) {
        var own = variantByPinyin(list, py.textContent);
        if (own) return own;
      }
    }

    /* 2. Local context cues and chapter fallbacks. */
    if (m.word === "长") {
      var zhang = variantByPinyin(list, "zhǎng");
      var chang = variantByPinyin(list, "cháng");
      if (zhang && ((next && ZHANG_NEXT.indexOf(next) !== -1) || (prev && ZHANG_PREV.indexOf(prev) !== -1))) return zhang;
      if (chang && (endsWithAny(before, CHANG_PREV) || startsWithAny(after, CHANG_NEXT))) return chang;
      if (String(currentChapterId) === "13" && zhang) return zhang;
      if (chang) return chang;
    }
    if (m.word === "只") {
      var zhiMw = variantByPinyin(list, "zhī");
      var zhiAdv = variantByPinyin(list, "zhǐ");
      if (zhiMw && ((prev && ZHI_MW_PREV.indexOf(prev) !== -1) || startsWithAny(after, ZHI_MW_NEXT))) return zhiMw;
      if (zhiAdv && next && ZHI_ADV_NEXT.indexOf(next) !== -1) return zhiAdv;
      if (String(currentChapterId) === "18" && zhiMw) return zhiMw;
      if (zhiAdv) return zhiAdv;
    }
    if (m.word === "花") {
      var spend = variantBySense(list, "spend");
      var flower = variantBySense(list, "flower");
      if (spend && (startsWithAny(after, HUA_SPEND_NEXT) || (prev && HUA_SPEND_PREV.indexOf(prev) !== -1))) return spend;
      if (flower && (endsWithAny(before, HUA_FLOWER_PREV) || (next && HUA_FLOWER_NEXT.indexOf(next) !== -1))) return flower;
      if (String(currentChapterId) === "15" && spend) return spend;
      if (flower) return flower;
    }
    if (m.word === "又") {
      var both = variantBySense(list, "both");
      var again = variantBySense(list, "again");
      /* Parentheses also end a clause, so an answer-key headword 又 followed by a gloss in
         （…） that contains 又 (又（今天怎么又迟到了？…）) is not read as a 又……又…… pair. */
      var clauseLeft = before.slice(-8).replace(/^.*[，。！？；,.!?;（）()]/, "");
      var clauseRight = after.slice(0, 8).replace(/[，。！？；,.!?;（）()].*$/, "");
      /* 既……又…… is the same "both ... and ..." correlative as 又……又……. */
      if (both && (clauseLeft.indexOf("又") !== -1 || clauseRight.indexOf("又") !== -1 || clauseLeft.indexOf("既") !== -1)) return both;
      if (again && next && HAN.test(next)) {
        if (String(currentChapterId) === "04" && both) return both;
        return again;
      }
      if (String(currentChapterId) === "08" && again) return again;
      if (String(currentChapterId) === "04" && both) return both;
      if (again) return again;
    }
    if (m.word === "口") {
      var mw = variantBySense(list, "mw");
      var mouth = variantBySense(list, "mouth");
      if (mouth) {
        for (var ki = 0; ki < KOU_MOUTH_FORMS.length; ki++) {
          var kf = KOU_MOUTH_FORMS[ki];
          var kp = kf.indexOf("口");
          if (m.start - kp >= 0 && text.substr(m.start - kp, kf.length) === kf) return mouth;
        }
      }
      if (mw && ((prev && KOU_MW_PREV.indexOf(prev) !== -1) || startsWithAny(after, KOU_MW_NEXT))) return mw;
      if (String(currentChapterId) === "17" && mouth) return mouth;
      if (mw) return mw;
    }
    /* Level 1 在: same-reading multi-sense pair (verb "to be in/at" vs preposition "in/at" before a verb).
       prep when 在 + place is followed by another verb before the clause ends; verb when 在 is the
       predicate (在哪儿？, 猫在那儿, 书在桌子上). Fallback: verb. */
    if (m.word === "在" && String(state.levelId) === "1") {
      var zaiVerb = variantBySense(list, "verb");
      var zaiPrep = variantBySense(list, "prep");
      if (zaiVerb && zaiPrep) {
        var zaiClause = after.replace(/[，。！？；、,.!?;：:（）()“”"].*$/, "");
        var zaiPlace = ZAI_PLACES.find(function (pl) { return zaiClause.indexOf(pl) === 0; });
        if (zaiPlace) {
          var zaiRest = zaiClause.slice(zaiPlace.length);
          if (zaiRest && ZAI_VERBS.some(function (v) { return zaiRest.indexOf(v) !== -1; })) return zaiPrep;
        }
        return zaiVerb;
      }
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
        if (flagIdOf(list[i], dict) === flagId) return list[i];
      }
    }
    return dict.map[word] || null;
  }

  function flagIdOf(entry, dict) {
    return entry.flagId || H.wordFlagId(entry.hanzi, entry.pinyin, dict && dict.homographs, entry.sense);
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
    /* Level 1 太……了: retarget 太 to 太……了 when 了 follows in the same clause with at least
       one character between them (太热了, 太冷了, 太漂亮了). Bare 太 stays on 太. */
    if (String(state.levelId) === "1" && Object.prototype.hasOwnProperty.call(dict.map, "太……了")) {
      matches.forEach(function (m) {
        if (m.word !== "太") return;
        var clause = text.slice(m.end).replace(/[，。！？；,.!?;（）()“”"].*$/, "");
        if (clause.indexOf("了") >= 1) {
          m.word = "太……了";
          m.part = true;
        }
      });
    }
    /* Homographs: choose the reading for this context and remember it on the button. */
    if (dict.variants) {
      matches.forEach(function (m) {
        if (!Object.prototype.hasOwnProperty.call(dict.variants, m.word)) return;
        var entry = resolveVariant(text, m, dict.variants, container, state.currentChapterId);
        if (entry) m.flagId = flagIdOf(entry, dict);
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
    if (!level || !chapter || !main) {
      document.documentElement.setAttribute("data-popovers", "skipped");
      return;
    }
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
      document.documentElement.setAttribute("data-popover-dict", String(Object.keys(state.dict.map || {}).length));
      document.documentElement.setAttribute("data-popovers", "ready");
    }).catch(function () {
      document.documentElement.setAttribute("data-popovers", "failed");
      /* Leave the lesson as rendered. */
    });
  }

  window.WordPopover = {
    linkLesson: linkLessonPage,
    findMatches: findMatches,
    buildDictionary: buildDictionary
  };
})();
