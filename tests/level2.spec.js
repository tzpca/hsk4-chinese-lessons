import { test, expect, open, openLessonLinked, seedStorage } from "./helpers.js";
import { chapterById, chapters, levelUniqueWordCount, levelWordCount } from "./data.js";

const L2 = "2";
const l2 = chapters(L2);
const l2Path = (id) => "lesson.html?level=2&chapter=" + id;
const flags = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("chinese-lessons.flags") || "{}"));

test.describe("Level 2 landing page and switcher", () => {
  test("Level 2 lists its chapters 01-15 in order", async ({ page }) => {
    await open(page, "index.html?level=2", "#chapter-list .chapter-card");
    await expect(page.locator("#level-heading")).toHaveText("Level 2");
    await expect(page.locator("#chapter-list .chapter-card")).toHaveCount(l2.length);
    const titles = await page.locator("#chapter-list .chapter-card h2 a").allInnerTexts();
    l2.forEach((c, i) => expect(titles[i]).toContain("Chapter " + (i + 1) + " · " + c.title));
    await expect(page.locator("#latest-chapter")).toHaveAttribute("href", "lesson.html?level=2&chapter=15");
    await expect(page.locator("#flash-panel h3")).toHaveText("Flash cards · Level 2");
    await expect(page.locator("#flash-panel").getByRole("link", { name: "Review all Level 2 words (" + levelUniqueWordCount(L2) + ")" })).toHaveAttribute("href", "flashcards.html?level=2&deck=all");
  });

  test("the level switcher marks Level 2 and switches to Level 4", { tag: ["@mobile", "@small"] }, async ({ page }) => {
    await open(page, "index.html?level=2", "#chapter-list .chapter-card");
    const pills = page.locator(".level-nav .level-pill");
    await expect(pills).toHaveText(["Level 1", "Level 2", "Level 3", "Level 4"]);
    await expect(page.locator(".level-nav .level-pill", { hasText: "Level 2" })).toHaveAttribute("aria-current", "page");
    await expect(page.locator(".level-nav .level-pill", { hasText: "Level 4" })).not.toHaveAttribute("aria-current", "page");
    await page.locator(".level-nav .level-pill", { hasText: "Level 4" }).click();
    await expect(page).toHaveURL(/index\.html\?level=4$/);
    await expect(page.locator("#level-heading")).toHaveText("Level 4");
    await expect(page.locator("#chapter-list .chapter-card")).toHaveCount(chapters("4").length);
    await expect(page.locator(".level-nav .level-pill", { hasText: "Level 4" })).toHaveAttribute("aria-current", "page");
  });

  test("the level switcher marks Level 4 and switches to Level 2", async ({ page }) => {
    await open(page, "index.html?level=4", "#chapter-list .chapter-card");
    await expect(page.locator(".level-nav .level-pill", { hasText: "Level 4" })).toHaveAttribute("aria-current", "page");
    await page.locator(".level-nav .level-pill", { hasText: "Level 2" }).click();
    await expect(page).toHaveURL(/index\.html\?level=2$/);
    await expect(page.locator("#level-heading")).toHaveText("Level 2");
    await expect(page.locator("#chapter-list .chapter-card")).toHaveCount(l2.length);
    await expect(page.locator(".level-nav .level-pill", { hasText: "Level 2" })).toHaveAttribute("aria-current", "page");
  });

  test("index.html without a level still shows the default level (Level 4)", async ({ page }) => {
    await open(page, "index.html", "#chapter-list .chapter-card");
    await expect(page.locator("#level-heading")).toHaveText("Level 4");
    await expect(page.locator(".level-nav .level-pill", { hasText: "Level 4" })).toHaveAttribute("aria-current", "page");
  });
});

test.describe("Level 2 lesson pages and popover audit (Chapters 01-15)", () => {
  test("all 15 Level 2 chapters render word cards, navigation, guards, and 长 readings", async ({ page }) => {
    test.setTimeout(120_000);

    const blocked = [
      ["01", "好啊！对了，今天下午你做什么？", "对"],
      ["02", "对，每天都有很多事", "对"],
      ["06", "对！对了，我的", "对"],
      ["09", "Opposite is 对 (correct).", "对"],
      ["08", "我得晚点儿回去", "得"],
      ["12", "别在门外冻着了", "着"],
      ["02", "你门的时候别忘了带伞", "门"]
    ];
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
    const readings = [
      ["04", "这条路非常长，走路要半个小时。", "长:cháng"],
      ["14", "他虽然学汉语的时间不长，但是说得很流利。", "长:cháng"],
      ["13", "一年没见，这个孩子长高了很多！", "长:zhǎng"]
    ];

    const found = { duiLe: 0, duiStandalone: 0, duiCited: 0, dei: 0, zhao: 0, men: 0 };
    let deCount = 0;
    let changCount = 0;

    function findUnit(units, phrase) {
      const matches = units.filter((u) => u.text.includes(phrase));
      return matches.sort((a, b) => a.text.length - b.text.length)[0] || null;
    }
    function changAt(u, phrase) {
      const at = u.text.indexOf(phrase);
      expect(at, phrase + " occurs").toBeGreaterThanOrEqual(0);
      const pos = at + phrase.indexOf("长");
      return u.refs.filter((r) => r.word === "长" && r.start === pos);
    }

    for (let i = 0; i < l2.length; i++) {
      const c = l2[i];
      await test.step("Level 2 Chapter " + c.id, async () => {
        await openLessonLinked(page, l2Path(c.id));

        // 1. Chapter render, labels and navigation
        await expect(page).toHaveTitle(/Level 2/);
        await expect(page.locator(".lesson-head h1")).toContainText("Chapter " + Number(c.id) + ": " + c.title);
        await expect(page.locator("section.word")).toHaveCount(c.words.length);
        await expect(page.locator("header").getByRole("link", { name: "← All Level 2 chapters" })).toHaveAttribute("href", "index.html?level=2");
        const nav = page.locator(".lesson-nav");
        await expect(nav.getByRole("link", { name: "All Level 2 chapters" })).toHaveAttribute("href", "index.html?level=2");
        if (i > 0) await expect(nav.getByRole("link", { name: "← Previous chapter" })).toHaveAttribute("href", l2Path(l2[i - 1].id));
        else await expect(nav.getByRole("link", { name: "← Previous chapter" })).toHaveCount(0);
        if (i < l2.length - 1) await expect(nav.getByRole("link", { name: "Next chapter →" })).toHaveAttribute("href", l2Path(l2[i + 1].id));
        else await expect(nav.getByRole("link", { name: "Next chapter →" })).toHaveCount(0);

        // 2. Open details and collect all links & smallest text units once
        await page.locator("details").evaluateAll((ds) => ds.forEach((d) => { d.open = true; }));
        const { allLinks, units } = await page.evaluate(() => {
          const allLinks = [];
          document.querySelectorAll(".word-ref").forEach((b) => {
            let unit = b.parentElement;
            while (unit && !unit.matches("li, p, td, h3, h4, dd, dt")) unit = unit.parentElement;
            unit = unit || b.parentElement;
            let text = "", start = -1;
            const walker = document.createTreeWalker(unit, NodeFilter.SHOW_TEXT);
            let n;
            while ((n = walker.nextNode())) {
              if (start === -1 && b.contains(n)) start = text.length;
              text += n.nodeValue;
            }
            allLinks.push({ word: b.getAttribute("data-word"), flagId: b.getAttribute("data-flag-id"), start, text });
          });

          const units = [];
          document.querySelectorAll("li, p, td, h3, h4, dd, dt, div").forEach((u) => {
            if (u.querySelector("li, p, td")) return;
            const walker = document.createTreeWalker(u, NodeFilter.SHOW_TEXT);
            let text = "";
            const offsets = new Map();
            let n;
            while ((n = walker.nextNode())) { offsets.set(n, text.length); text += n.nodeValue; }
            const refs = [...u.querySelectorAll(".word-ref")].map((b) => {
              const first = document.createTreeWalker(b, NodeFilter.SHOW_TEXT).nextNode();
              return { word: b.getAttribute("data-word"), flagId: b.getAttribute("data-flag-id"), start: offsets.get(first), text: b.textContent };
            });
            const card = ((u.closest("section.word") || {}).querySelector?.(".word-head .hanzi")?.textContent || "").trim();
            units.push({ text, refs, card });
          });
          return { allLinks, units };
        });

        // 3. Aggregate guard & 长 counts across all 15 chapters
        for (const l of allLinks) {
          const next = l.text.charAt(l.start + 1);
          const prev = l.start > 0 ? l.text.charAt(l.start - 1) : "";
          if (l.word === "对" && next === "了") found.duiLe++;
          if (l.word === "对" && (next === "，" || next === "！")) found.duiStandalone++;
          if (l.word === "对" && l.text.slice(l.start, l.start + 12) === "对 (correct).") found.duiCited++;
          if (l.word === "得" && prev === "我") found.dei++;
          if (l.word === "着" && prev === "冻") found.zhao++;
          if (l.word === "门" && l.text.slice(l.start - 1, l.start + 5) === "你门的时候") found.men++;
          if (l.word === "得") deCount++;
          if (l.word === "长") changCount++;
        }

        // 4. Per-chapter blocked, valid, and reading checks
        for (const [ch, phrase, word] of blocked) {
          if (ch !== c.id) continue;
          const u = findUnit(units, phrase);
          expect(u, "Level 2 Ch " + ch + ": " + phrase + " present").not.toBeNull();
          expect(u.refs.filter((r) => r.word === word), "Level 2 Ch " + ch + ": " + word + " not linked in " + phrase).toEqual([]);
        }
        for (const [ch, phrase, words] of valid) {
          if (ch !== c.id) continue;
          const u = findUnit(units, phrase);
          expect(u, "Level 2 Ch " + ch + ": " + phrase + " present").not.toBeNull();
          for (const w of words) {
            expect(u.refs.filter((r) => r.word === w).length, "Level 2 Ch " + ch + ": " + w + " linked in " + phrase).toBeGreaterThan(0);
          }
        }
        for (const [ch, phrase, flagId] of readings) {
          if (ch !== c.id) continue;
          const u = findUnit(units, phrase);
          const hits = changAt(u, phrase);
          expect(hits.length, "Level 2 Ch " + ch + ": 长 linked in " + phrase).toBeGreaterThan(0);
          for (const h of hits) expect(h.flagId, "Level 2 Ch " + ch + ": " + phrase).toBe(flagId);
        }

        // 5. Chapter-specific compound and explicit pinyin label checks
        if (c.id === "02") {
          const u = findUnit(units, "出门的时候记得带伞");
          expect(u.refs.filter((r) => r.word === "出")).toEqual([]);
          expect(u.refs.filter((r) => r.word === "门")).toEqual([]);
        }
        if (c.id === "04") {
          const v = findUnit(units, "祝你生日快乐");
          expect(v.refs.filter((r) => r.word === "日")).toEqual([]);
          const c4 = findUnit(units, "learn 长 as zhǎng");
          expect(c4.card).toBe("长");
          expect(changAt(c4, "learn 长 as zhǎng").map((h) => h.flagId)).toEqual(["长:zhǎng"]);
          const c4Chang = allLinks.filter((l) => l.word === "长");
          const labelled4 = c4Chang.filter((l) => l.text.slice(l.start).startsWith("长 as zhǎng"));
          expect(labelled4.map((l) => l.flagId)).toEqual(["长:zhǎng"]);
          expect(c4Chang.filter((l) => !l.text.slice(l.start).startsWith("长 as zhǎng")).every((l) => l.flagId === "长:cháng")).toBe(true);
        }
        if (c.id === "12") {
          const u = findUnit(units, "她穿着一件红裙子");
          const at = u.text.indexOf("她穿着一件红裙子") + 1;
          expect(u.refs.filter((r) => r.start === at)).toEqual([]);
        }
        if (c.id === "13") {
          const c13Card = findUnit(units, "Chapter 4's 长 cháng");
          expect(c13Card.card).toBe("长");
          expect(changAt(c13Card, "Chapter 4's 长 cháng").map((h) => h.flagId)).toEqual(["长:cháng"]);
          const key10 = findUnit(units, "In Chapter 4, 长 is cháng");
          expect(changAt(key10, "In Chapter 4, 长 is cháng").map((h) => h.flagId)).toEqual(["长:cháng"]);
          expect(changAt(key10, "这条路很长").map((h) => h.flagId)).toEqual(["长:cháng"]);
          expect(changAt(key10, "In Chapter 13, 长 is zhǎng").map((h) => h.flagId)).toEqual(["长:zhǎng"]);
          const c13Chang = allLinks.filter((l) => l.word === "长");
          expect(c13Chang.filter((l) => /^长 cháng|^长 is cháng/.test(l.text.slice(l.start))).map((l) => l.flagId)).toEqual(["长:cháng", "长:cháng"]);
          const labelled13 = c13Chang.filter((l) => l.text.slice(l.start).startsWith("长 is zhǎng"));
          expect(labelled13.length).toBeGreaterThan(0);
          expect(labelled13.every((l) => l.flagId === "长:zhǎng")).toBe(true);
          expect(c13Chang.some((l) => l.flagId === "长:zhǎng")).toBe(true);
        }
      });
    }

    expect(found).toEqual({ duiLe: 0, duiStandalone: 0, duiCited: 0, dei: 0, zhao: 0, men: 0 });
    expect(deCount, "Level 2 得 de links remain").toBeGreaterThan(0);
    expect(changCount, "Level 2 长 total links across 15 chapters").toBe(35);
  });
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
    await openLessonLinked(page, l2Path("04"));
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

