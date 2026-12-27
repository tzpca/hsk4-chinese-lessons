import { test, expect, open, seedStorage } from "./helpers.js";
import { chapterById, chapters, levelUniqueWordCount, levelWordCount } from "./data.js";

const L2 = "2";
const l2 = chapters(L2);
const l2Path = (id) => "lesson.html?level=2&chapter=" + id;
const flags = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("chinese-lessons.flags") || "{}"));

test.describe("Level 2 landing page and switcher", () => {
  test("Level 2 lists its chapters 01-15 in order", async ({ page }) => {
    expect(l2.map((c) => c.id)).toEqual(["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12", "13", "14", "15"]);
    expect(levelWordCount(L2)).toBe(172);
    await open(page, "index.html?level=2", "#chapter-list .chapter-card");
    await expect(page.locator("#level-heading")).toHaveText("Level 2");
    await expect(page.locator("#chapter-list .chapter-card")).toHaveCount(l2.length);
    const titles = await page.locator("#chapter-list .chapter-card h2 a").allInnerTexts();
    l2.forEach((c, i) => expect(titles[i]).toContain("Chapter " + (i + 1) + " · " + c.title));
    await expect(page.locator("#latest-chapter")).toHaveAttribute("href", "lesson.html?level=2&chapter=15");
    await expect(page.locator("#flash-panel h3")).toHaveText("Flash cards · Level 2");
    await expect(page.locator("#flash-panel").getByRole("link", { name: "Review all Level 2 words (" + levelUniqueWordCount(L2) + ")" })).toHaveAttribute("href", "flashcards.html?level=2&deck=all");
  });

  for (const [level, other] of [["2", "4"], ["4", "2"]]) {
    test("the Level 2 | Level 4 switcher marks Level " + level + " and switches to Level " + other, { tag: ["@mobile", "@small"] }, async ({ page }) => {
      await open(page, "index.html?level=" + level, "#chapter-list .chapter-card");
      const pills = page.locator(".level-nav .level-pill");
      await expect(pills).toHaveText(["Level 2", "Level 3", "Level 4"]);
      await expect(page.locator(".level-nav .level-pill", { hasText: "Level " + level })).toHaveAttribute("aria-current", "page");
      await expect(page.locator(".level-nav .level-pill", { hasText: "Level " + other })).not.toHaveAttribute("aria-current", "page");
      await page.locator(".level-nav .level-pill", { hasText: "Level " + other }).click();
      await expect(page).toHaveURL(new RegExp("index\\.html\\?level=" + other + "$"));
      await expect(page.locator("#level-heading")).toHaveText("Level " + other);
      await expect(page.locator("#chapter-list .chapter-card")).toHaveCount(chapters(other).length);
      await expect(page.locator(".level-nav .level-pill", { hasText: "Level " + other })).toHaveAttribute("aria-current", "page");
    });
  }

  test("index.html without a level still shows the default level (Level 4)", async ({ page }) => {
    await open(page, "index.html", "#chapter-list .chapter-card");
    await expect(page.locator("#level-heading")).toHaveText("Level 4");
    await expect(page.locator(".level-nav .level-pill", { hasText: "Level 4" })).toHaveAttribute("aria-current", "page");
  });
});

test.describe("Level 2 lesson pages", () => {
  for (const c of l2) {
    test("Level 2 Chapter " + c.id + " renders its word cards, Level 2 labels and navigation", async ({ page }) => {
      await open(page, l2Path(c.id), "section.word");
      await expect(page).toHaveTitle(new RegExp("Level 2"));
      await expect(page.locator(".lesson-head h1")).toContainText("Chapter " + Number(c.id) + ": " + c.title);
      await expect(page.locator("section.word")).toHaveCount(c.words.length);
      await expect(page.locator("header").getByRole("link", { name: "← All Level 2 chapters" })).toHaveAttribute("href", "index.html?level=2");
      const nav = page.locator(".lesson-nav");
      await expect(nav.getByRole("link", { name: "All Level 2 chapters" })).toHaveAttribute("href", "index.html?level=2");
      const i = l2.findIndex((x) => x.id === c.id);
      if (i > 0) await expect(nav.getByRole("link", { name: "← Previous chapter" })).toHaveAttribute("href", l2Path(l2[i - 1].id));
      else await expect(nav.getByRole("link", { name: "← Previous chapter" })).toHaveCount(0);
      if (i < l2.length - 1) await expect(nav.getByRole("link", { name: "Next chapter →" })).toHaveAttribute("href", l2Path(l2[i + 1].id));
      else await expect(nav.getByRole("link", { name: "Next chapter →" })).toHaveCount(0);
      await expect(page.locator(".word-ref").first()).toBeVisible();
    });
  }
});

test.describe("Level 2 flash cards", () => {
  test("Level 2 decks use Level 2 labels and counts", async ({ page }) => {
    await open(page, "flashcards.html?level=2&deck=chapter&chapter=01", ".flash-card");
    await expect(page.locator("header").getByRole("link", { name: "← All Level 2 chapters" })).toHaveAttribute("href", "index.html?level=2");
    await expect(page.locator(".flash-controls-top .flash-position")).toHaveText("Card 1 of " + chapterById("01", L2).words.length);
    await expect(page.locator('.deck-btn[data-deck="all"]')).toHaveText("All Level 2 words (" + levelUniqueWordCount(L2) + ")");
    await page.locator('.deck-btn[data-deck="all"]').click();
    await expect(page.locator(".flash-controls-top .flash-position")).toHaveText("Card 1 of " + levelUniqueWordCount(L2));
    expect(levelUniqueWordCount(L2)).toBe(172);
  });

  test("Level 2 flags use 2: keys and stay separate from Level 4 flags", async ({ page }) => {
    const first = chapterById("01", L2).words[0].hanzi;
    await open(page, "flashcards.html?level=2&deck=chapter&chapter=01", ".flash-card");
    await page.locator(".flag-btn").click();
    await expect(page.locator(".flag-btn")).toHaveAttribute("aria-pressed", "true");
    expect(await flags(page)).toEqual({ ["2:" + first]: true });
    await open(page, "index.html?level=2", "#flash-panel");
    await expect(page.locator("#flash-panel").getByRole("link", { name: "Flagged words (1)" })).toBeVisible();
    await open(page, "index.html?level=4", "#flash-panel");
    await expect(page.locator("#flash-panel").getByRole("link", { name: "Flagged words (0)" })).toBeVisible();
  });
});

test.describe("Homographs and flag keys", () => {
  test("homograph helpers separate readings but keep same-pinyin repeats together", async ({ page }) => {
    await open(page, "index.html?level=4", "#chapter-list .chapter-card");
    const r = await page.evaluate(() => {
      const H = window.ChineseLessons;
      const l4 = [{ words: [{ hanzi: "省", pinyin: "shěng" }] }, { chapter: { words: [{ hanzi: "省", pinyin: "shěng" }, { hanzi: "爱", pinyin: "ài" }] } }];
      const l2 = [{ words: [{ hanzi: "长", pinyin: "cháng" }, { hanzi: "帮", pinyin: "bāng" }] }, { words: [{ hanzi: "长", pinyin: "zhǎng" }] }];
      const h4 = H.homographsOf(l4);
      const h2 = H.homographsOf(l2);
      return {
        norm: H.normPinyin(" Cháng "),
        h4, h4sheng: H.wordFlagId("省", "shěng", h4),
        h2, h2chang: H.wordFlagId("长", "cháng", h2), h2zhang: H.wordFlagId("长", "zhǎng", h2), h2bang: H.wordFlagId("帮", "bāng", h2)
      };
    });
    expect(r.norm).toBe("cháng");
    expect(r.h4).toEqual({});
    expect(r.h4sheng).toBe("省");
    expect(r.h2).toEqual({ "长": true });
    expect(r.h2chang).toBe("长:cháng");
    expect(r.h2zhang).toBe("长:zhǎng");
    expect(r.h2bang).toBe("帮");
  });

  test("existing Level 4 flags such as 4:省 still count", async ({ page }) => {
    await seedStorage(page, { "chinese-lessons.flags": JSON.stringify({ "4:省": true }) });
    await open(page, "index.html?level=4", "#flash-panel");
    await expect(page.locator("#flash-panel").getByRole("link", { name: "Flagged words (1)" })).toBeVisible();
    await open(page, "flashcards.html?level=4&deck=flagged", ".flash-card");
    await expect(page.locator(".flash-controls-top .flash-position")).toHaveText("Card 1 of 1");
    await expect(page.locator(".flash-front .flash-hanzi")).toHaveText("省");
      });

  test("Level 4 all-words deck still shows 省 once", async ({ page }) => {
    expect(levelWordCount("4")).toBe(623);
    expect(levelUniqueWordCount("4")).toBe(622);
    await open(page, "index.html?level=4", "#flash-panel");
    await expect(page.locator("#flash-panel").getByRole("link", { name: "Review all Level 4 words (622)" })).toBeVisible();
  });

  test("popover dictionary keeps one entry per reading for a homograph", async ({ page }) => {
    await open(page, l2Path("04"), "section.word");
    const r = await page.evaluate(() => {
      const WP = window.WordPopover;
      const records = [
        { chapterId: "04", words: [{ hanzi: "长", pinyin: "cháng" }, { hanzi: "帮", pinyin: "bāng" }] },
        { chapterId: "13", words: [{ hanzi: "长", pinyin: "zhǎng" }] },
        { chapterId: "14", words: [{ hanzi: "省", pinyin: "shěng" }] },
        { chapterId: "15", words: [{ hanzi: "省", pinyin: "shěng" }] }
      ];
      const d = WP.buildDictionary(records);
      return {
        variants: Object.keys(d.variants),
        chang: d.variants["长"].map((e) => e.pinyin + "@" + e.chapterId),
        homographs: d.homographs,
        first: d.map["长"].pinyin,
        sheng: d.map["省"].chapterId
      };
    });
    expect(r.variants).toEqual(["长"]);
    expect(r.chang).toEqual(["cháng@04", "zhǎng@13"]);
    expect(r.homographs).toEqual({ "长": true });
    expect(r.first).toBe("cháng");
    expect(r.sheng).toBe("14");
  });

  test("All Level 2 words shows 长 cháng and 长 zhǎng as two distinct cards", async ({ page }) => {
    expect(levelWordCount(L2)).toBe(172);
    expect(levelUniqueWordCount(L2)).toBe(172);
    expect(new Set(l2.flatMap((c) => c.words.map((w) => w.hanzi))).size).toBe(171);
    await open(page, "flashcards.html?level=2&deck=all", ".flash-card");
    await expect(page.locator(".flash-controls-top .flash-position")).toHaveText("Card 1 of 172");
    const readings = [];
    for (let i = 0; i < 172; i++) {
      if ((await page.locator(".flash-front .flash-hanzi").innerText()).trim() === "长") {
        await page.locator(".flash-card").click();
        readings.push((await page.locator(".flash-back .word-head .pinyin").textContent()).trim());
        await page.locator(".flash-card").click();
        await expect(page.locator(".flash-front .flash-hanzi")).toHaveText("长");
      }
      if (i < 171) {
        await page.locator('.flash-controls-bottom [data-action=next], .flash-controls-top [data-action=next]').first().click();
        await expect(page.locator(".flash-controls-top .flash-position")).toHaveText("Card " + (i + 2) + " of 172");
      }
    }
    expect(readings.sort()).toEqual(["cháng", "zhǎng"]);
  });

  test("长 cháng and 长 zhǎng have independent flags 2:长:cháng and 2:长:zhǎng", async ({ page }) => {
    await open(page, "flashcards.html?level=2&deck=chapter&chapter=04", ".flash-card");
    const words4 = chapterById("04", L2).words;
    const i4 = words4.findIndex((w) => w.hanzi === "长");
    expect(words4[i4].pinyin).toBe("cháng");
    for (let i = 0; i < i4; i++) await page.locator(".flash-controls-top [data-action=next]").click();
    await expect(page.locator(".flash-front .flash-hanzi")).toHaveText("长");
    await page.locator(".flag-btn").click();
    await expect(page.locator(".flag-btn")).toHaveAttribute("aria-pressed", "true");
    expect(await flags(page)).toEqual({ "2:长:cháng": true });

    await open(page, "flashcards.html?level=2&deck=chapter&chapter=13", ".flash-card");
    const words13 = chapterById("13", L2).words;
    const i13 = words13.findIndex((w) => w.hanzi === "长");
    expect(words13[i13].pinyin).toBe("zhǎng");
    for (let i = 0; i < i13; i++) await page.locator(".flash-controls-top [data-action=next]").click();
    await expect(page.locator(".flash-front .flash-hanzi")).toHaveText("长");
    await expect(page.locator(".flag-btn")).toHaveAttribute("aria-pressed", "false");
    await page.locator(".flag-btn").click();
    expect(await flags(page)).toEqual({ "2:长:cháng": true, "2:长:zhǎng": true });

    await open(page, "index.html?level=2", "#flash-panel");
    await expect(page.locator("#flash-panel").getByRole("link", { name: "Flagged words (2)" })).toBeVisible();
    await open(page, "flashcards.html?level=2&deck=flagged", ".flash-card");
    await expect(page.locator(".flash-controls-top .flash-position")).toHaveText("Card 1 of 2");
  });

  test("Level 2 长 popover links carry the reading flag id", async ({ page }) => {
    await open(page, l2Path("04"), "section.word");
    const refs = page.locator('.word-ref[data-word="长"]');
    expect(await refs.count()).toBeGreaterThan(0);
    const ids = await refs.evaluateAll((bs) => bs.map((b) => b.getAttribute("data-flag-id")));
    expect(ids.every((id) => id === "长:cháng" || id === "长:zhǎng")).toBe(true);
    expect(ids).toContain("长:cháng");
    /* The Chapter 4 note cites the other reading: "learn 长 as zhǎng". */
    expect(ids).toContain("长:zhǎng");
  });
});

test.describe("Level-scoped popover guards", () => {
  async function matchesOf(page, text, records, levelId) {
    return page.evaluate(({ text, records, levelId }) => {
      const WP = window.WordPopover;
      const d = WP.buildDictionary(records);
      d.levelId = levelId;
      return WP.findMatches(text, d).map((m) => text.slice(m.start, m.end) + ":" + m.word);
    }, { text, records, levelId });
  }

  const de = [{ chapterId: "12", words: [{ hanzi: "得", pinyin: "de" }] }];
  const deGet = [{ chapterId: "09", words: [{ hanzi: "得", pinyin: "dé" }] }];

  test("the Level 4 得 dé guard does not suppress Level 2 得 de", async ({ page }) => {
    await open(page, l2Path("01"), "section.word");
    expect(await matchesOf(page, "写得好", de, "2")).toContain("得:得");
    expect(await matchesOf(page, "写得好", deGet, "4")).not.toContain("得:得");
  });

  test("Level 4 guards still block 刚好, 小刚 and 火车 on Level 4", async ({ page }) => {
    await open(page, "lesson.html?level=4&chapter=01", "section.word");
    const gang = [{ chapterId: "01", words: [{ hanzi: "刚", pinyin: "gāng" }, { hanzi: "火", pinyin: "huǒ" }] }];
    expect(await matchesOf(page, "正好和刚好差不多。", gang, "4")).not.toContain("刚:刚");
    expect(await matchesOf(page, "小刚来了。", gang, "4")).not.toContain("刚:刚");
    expect(await matchesOf(page, "我刚来。", gang, "4")).toContain("刚:刚");
    expect(await matchesOf(page, "买火车票。", gang, "4")).not.toContain("火:火");
  });
});

test.describe("Level 2 popover audit (Chapters 01-15)", () => {
  /* Links inside the smallest text unit (list item, paragraph, ...) that contains `phrase`. */
  async function unitLinks(page, chapter, phrase) {
    await open(page, l2Path(chapter), "section.word");
    await page.locator("details").evaluateAll((ds) => ds.forEach((d) => { d.open = true; }));
    return page.evaluate((phrase) => {
      const units = [...document.querySelectorAll("li, p, td, h3, h4, dd, dt, div")].filter((u) => u.textContent.includes(phrase) && !u.querySelector("li, p, td"));
      const unit = units.sort((a, b) => a.textContent.length - b.textContent.length)[0];
      if (!unit) return null;
      const walker = document.createTreeWalker(unit, NodeFilter.SHOW_TEXT);
      let text = "";
      const offsets = new Map();
      let n;
      while ((n = walker.nextNode())) { offsets.set(n, text.length); text += n.nodeValue; }
      const refs = [...unit.querySelectorAll(".word-ref")].map((b) => {
        const first = document.createTreeWalker(b, NodeFilter.SHOW_TEXT).nextNode();
        return { word: b.getAttribute("data-word"), flagId: b.getAttribute("data-flag-id"), start: offsets.get(first), text: b.textContent };
      });
      return { text, refs, card: ((unit.closest("section.word") || {}).querySelector?.(".word-head .hanzi")?.textContent || "").trim() };
    }, phrase);
  }
  const linked = (u, word) => u.refs.filter((r) => r.word === word);
  /* 长 links whose text starts at the 长 inside `phrase` (phrase must contain exactly the cited 长 positions of interest). */
  function changAt(u, phrase, occurrence = 0) {
    let at = -1;
    for (let i = 0; i <= occurrence; i++) at = u.text.indexOf(phrase, at + 1);
    expect(at, phrase + " occurs").toBeGreaterThanOrEqual(0);
    const pos = at + phrase.indexOf("长");
    return u.refs.filter((r) => r.word === "长" && r.start === pos);
  }

  const blocked = [
    ["01", "好啊！对了，今天下午你做什么？", "对"],
    ["02", "对，每天都有很多事", "对"],
    ["06", "对！对了，我的", "对"],
    ["09", "Opposite is 对 (correct).", "对"],
    ["08", "我得晚点儿回去", "得"],
    ["12", "别在门外冻着了", "着"],
    ["02", "你门的时候别忘了带伞", "门"]
  ];
  for (const [chapter, phrase, word] of blocked) {
    test("Level 2 Chapter " + chapter + ": " + word + " is not linked in \"" + phrase + "\"", async ({ page }) => {
      const u = await unitLinks(page, chapter, phrase);
      expect(u, phrase + " is on the page").not.toBeNull();
      expect(linked(u, word)).toEqual([]);
    });
  }

  const valid = [
    ["05", "每天跑步对身体非常好。", ["对"]],
    ["05", "王老师对每个学生都非常耐心。", ["对"]],
    ["13", "笑着对我说", ["对"]],
    ["05", "这家饭馆的菜真（\u3000），下次还来吃。", ["对"]],
    ["12", "写得很好", ["得"]],
    ["05", "考得不错", ["得"]],
    ["11", "我哥哥比我高得多。", ["得"]],
    ["13", "门开着呢，请直接进来吧。", ["着", "门"]],
    ["06", "请你把门关上吧。", ["门"]],
    ["03", "我们去公园走走吧！", ["吧"]]
  ];
  for (const [chapter, phrase, words] of valid) {
    test("Level 2 Chapter " + chapter + ": " + words.join(" and ") + " stays linked in \"" + phrase + "\"", async ({ page }) => {
      const u = await unitLinks(page, chapter, phrase);
      expect(u, phrase + " is on the page").not.toBeNull();
      for (const w of words) expect(linked(u, w).length, w + " linked").toBeGreaterThan(0);
    });
  }

  test("她穿着一件红裙子 does not link 着, because the segmenter keeps 穿着 together", async ({ page }) => {
    const u = await unitLinks(page, "12", "她穿着一件红裙子");
    const at = u.text.indexOf("她穿着一件红裙子") + 1;
    expect(u.refs.filter((r) => r.start === at)).toEqual([]);
  });

  test("出门的时候记得带伞 links neither 出 nor 门, and 生日快乐 does not link 日", async ({ page }) => {
    const u = await unitLinks(page, "02", "出门的时候记得带伞");
    expect(linked(u, "出")).toEqual([]);
    expect(linked(u, "门")).toEqual([]);
    const v = await unitLinks(page, "04", "祝你生日快乐");
    expect(linked(v, "日")).toEqual([]);
  });

  const readings = [
    ["04", "这条路非常长，走路要半个小时。", "长:cháng"],
    ["14", "他虽然学汉语的时间不长，但是说得很流利。", "长:cháng"],
    ["13", "一年没见，这个孩子长高了很多！", "长:zhǎng"]
  ];
  for (const [chapter, phrase, flagId] of readings) {
    test("Level 2 Chapter " + chapter + ": 长 in \"" + phrase + "\" is " + flagId, async ({ page }) => {
      const u = await unitLinks(page, chapter, phrase);
      const hits = changAt(u, phrase);
      expect(hits.length).toBeGreaterThan(0);
      for (const h of hits) expect(h.flagId).toBe(flagId);
    });
  }

  test("an explicit pinyin label overrides the word card's own reading of 长", async ({ page }) => {
    const c4 = await unitLinks(page, "04", "learn 长 as zhǎng");
    expect(c4.card).toBe("长");
    expect(changAt(c4, "learn 长 as zhǎng").map((h) => h.flagId)).toEqual(["长:zhǎng"]);
    const c13 = await unitLinks(page, "13", "Chapter 4's 长 cháng");
    expect(c13.card).toBe("长");
    expect(changAt(c13, "Chapter 4's 长 cháng").map((h) => h.flagId)).toEqual(["长:cháng"]);
  });

  test("Chapter 13 Exercise B key 10 resolves each cited 长 reading", async ({ page }) => {
    const u = await unitLinks(page, "13", "In Chapter 4, 长 is cháng");
    expect(changAt(u, "In Chapter 4, 长 is cháng").map((h) => h.flagId)).toEqual(["长:cháng"]);
    expect(changAt(u, "这条路很长").map((h) => h.flagId)).toEqual(["长:cháng"]);
    expect(changAt(u, "In Chapter 13, 长 is zhǎng").map((h) => h.flagId)).toEqual(["长:zhǎng"]);
  });
});
