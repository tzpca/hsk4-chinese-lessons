import { test, expect, open, seedStorage } from "./helpers.js";
import { chapterById, chapters, levelUniqueWordCount, levelWordCount } from "./data.js";

const L2 = "2";
const l2 = chapters(L2);
const l2Path = (id) => "lesson.html?level=2&chapter=" + id;
const flags = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("chinese-lessons.flags") || "{}"));

test.describe("Level 2 landing page and switcher", () => {
  test("Level 2 lists its chapters 01-10 in order", async ({ page }) => {
    expect(l2.map((c) => c.id)).toEqual(["01", "02", "03", "04", "05", "06", "07", "08", "09", "10"]);
    expect(levelWordCount(L2)).toBe(126);
    await open(page, "index.html?level=2", "#chapter-list .chapter-card");
    await expect(page.locator("#level-heading")).toHaveText("Level 2");
    await expect(page.locator("#chapter-list .chapter-card")).toHaveCount(l2.length);
    const titles = await page.locator("#chapter-list .chapter-card h2 a").allInnerTexts();
    l2.forEach((c, i) => expect(titles[i]).toContain("Chapter " + (i + 1) + " · " + c.title));
    await expect(page.locator("#latest-chapter")).toHaveAttribute("href", "lesson.html?level=2&chapter=10");
    await expect(page.locator("#flash-panel h3")).toHaveText("Flash cards · Level 2");
    await expect(page.locator("#flash-panel").getByRole("link", { name: "Review all Level 2 words (" + levelUniqueWordCount(L2) + ")" })).toHaveAttribute("href", "flashcards.html?level=2&deck=all");
  });

  for (const [level, other] of [["2", "4"], ["4", "2"]]) {
    test("the Level 2 | Level 4 switcher marks Level " + level + " and switches to Level " + other, { tag: ["@mobile", "@small"] }, async ({ page }) => {
      await open(page, "index.html?level=" + level, "#chapter-list .chapter-card");
      const pills = page.locator(".level-nav .level-pill");
      await expect(pills).toHaveText(["Level 2", "Level 4"]);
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
    expect(levelUniqueWordCount(L2)).toBe(126);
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

  test("Level 2 长 links use the plain 2:长 key while 长 has only one reading", async ({ page }) => {
    /* Batch 1 has 长 cháng only; the reading suffix is added once Ch 13 (zhǎng) is published. */
    await open(page, l2Path("04"), "section.word");
    const refs = page.locator('.word-ref[data-word="长"]');
    expect(await refs.count()).toBeGreaterThan(0);
    for (const id of await refs.evaluateAll((bs) => bs.map((b) => b.getAttribute("data-flag-id")))) {
      expect(id).toBeNull();
    }
    const t = refs.first().locator(".word-ref-text");
    await t.scrollIntoViewIfNeeded();
    await t.click();
    const pop = page.locator(".word-popover");
    await expect(pop).toBeVisible();
    await expect(pop.locator(".word-popover-pinyin")).toHaveText("cháng");
    await pop.locator(".flag-btn").click();
    expect(await flags(page)).toEqual({ "2:长": true });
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
