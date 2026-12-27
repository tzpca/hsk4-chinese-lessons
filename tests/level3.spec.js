import { test, expect, open } from "./helpers.js";
import { chapterById, chapters, levelUniqueWordCount, levelWordCount } from "./data.js";

const L3 = "3";
const l3 = chapters(L3);
const l3Path = (id) => "lesson.html?level=3&chapter=" + id;
const flags = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("chinese-lessons.flags") || "{}"));

test.describe("Level 3 landing page and switcher", () => {
  test("Level 3 lists its Batch 1-3 chapters 01-15 in order (237 words)", async ({ page }) => {
    expect(l3.map((c) => c.id)).toEqual(["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12", "13", "14", "15"]);
    expect(l3.map((c) => c.words.length)).toEqual([15, 18, 17, 16, 13, 15, 12, 17, 13, 15, 19, 14, 15, 17, 21]);
    expect(levelWordCount(L3)).toBe(237);
    expect(levelUniqueWordCount(L3)).toBe(237);
    await open(page, "index.html?level=3", "#chapter-list .chapter-card");
    await expect(page.locator("#level-heading")).toHaveText("Level 3");
    await expect(page.locator("#chapter-list .chapter-card")).toHaveCount(l3.length);
    const titles = await page.locator("#chapter-list .chapter-card h2 a").allInnerTexts();
    l3.forEach((c, i) => expect(titles[i]).toContain("Chapter " + (i + 1) + " · " + c.title));
    await expect(page.locator("#latest-chapter")).toHaveAttribute("href", "lesson.html?level=3&chapter=15");
    await expect(page.locator("#flash-panel h3")).toHaveText("Flash cards · Level 3");
    await expect(page.locator("#flash-panel").getByRole("link", { name: "Review all Level 3 words (237)" })).toHaveAttribute("href", "flashcards.html?level=3&deck=all");
  });

  test("three-level switcher orders Level 2, Level 3, Level 4 and switches to Level 3", { tag: ["@mobile", "@small"] }, async ({ page }) => {
    await open(page, "index.html?level=4", "#chapter-list .chapter-card");
    const pills = page.locator(".level-nav .level-pill");
    await expect(pills).toHaveText(["Level 2", "Level 3", "Level 4"]);
    await page.locator(".level-nav .level-pill", { hasText: "Level 3" }).click();
    await expect(page).toHaveURL(/index\.html\?level=3$/);
    await expect(page.locator("#level-heading")).toHaveText("Level 3");
    await expect(page.locator(".level-nav .level-pill", { hasText: "Level 3" })).toHaveAttribute("aria-current", "page");
  });
});

test.describe("Level 3 lesson pages (Batch 1-3)", () => {
  for (let i = 0; i < l3.length; i++) {
    const c = l3[i];
    test("Level 3 Chapter " + c.id + " renders its word cards, Level 3 labels and navigation", async ({ page }) => {
      await open(page, l3Path(c.id), "section.word");
      await expect(page).toHaveTitle(/Level 3/);
      await expect(page.locator(".lesson-head h1")).toContainText("Chapter " + Number(c.id) + ": " + c.title);
      await expect(page.locator("section.word")).toHaveCount(c.words.length);
      await expect(page.locator("header").getByRole("link", { name: "← All Level 3 chapters" })).toHaveAttribute("href", "index.html?level=3");
      const nav = page.locator(".lesson-nav");
      if (i > 0) await expect(nav.getByRole("link", { name: "← Previous chapter" })).toHaveAttribute("href", l3Path(l3[i - 1].id));
      else await expect(nav.getByRole("link", { name: "← Previous chapter" })).toHaveCount(0);
      if (i < l3.length - 1) await expect(nav.getByRole("link", { name: "Next chapter →" })).toHaveAttribute("href", l3Path(l3[i + 1].id));
      else await expect(nav.getByRole("link", { name: "Next chapter →" })).toHaveCount(0);
      await expect(page.locator(".word-ref").first()).toBeVisible();
    });
  }
});

test.describe("Level 3 flash cards and multi-sense flag keys", () => {
  test("Level 3 decks use Level 3 labels, counts, and 3: flag keys isolated from Levels 2 and 4", async ({ page }) => {
    const first = chapterById("01", L3).words[0].hanzi;
    await open(page, "flashcards.html?level=3&deck=chapter&chapter=01", ".flash-card");
    await expect(page.locator("header").getByRole("link", { name: "← All Level 3 chapters" })).toHaveAttribute("href", "index.html?level=3");
    await expect(page.locator(".flash-controls-top .flash-position")).toHaveText("Card 1 of 15");
    await expect(page.locator('.deck-btn[data-deck="all"]')).toHaveText("All Level 3 words (237)");
    await page.locator(".flag-btn").click();
    await expect(page.locator(".flag-btn")).toHaveAttribute("aria-pressed", "true");
    expect(await flags(page)).toEqual({ ["3:" + first]: true });
    await open(page, "index.html?level=3", "#flash-panel");
    await expect(page.locator("#flash-panel").getByRole("link", { name: "Flagged words (1)" })).toBeVisible();
    await open(page, "index.html?level=2", "#flash-panel");
    await expect(page.locator("#flash-panel").getByRole("link", { name: "Flagged words (0)" })).toBeVisible();
    await open(page, "index.html?level=4", "#flash-panel");
    await expect(page.locator("#flash-panel").getByRole("link", { name: "Flagged words (0)" })).toBeVisible();
  });

  test("multi-sense 又 (Ch 04 sense:both and Ch 08 sense:again) produces two distinct flash cards with independent flags", async ({ page }) => {
    // Flag Ch 04 又 (both) via popover and Ch 08 又 (again) via chapter flashcard deck
    await open(page, "lesson.html?level=3&chapter=04", ".word-ref");
    await page.locator('.word-ref[data-word="又"]').first().click();
    await expect(page.locator(".word-popover")).toBeVisible();
    await page.locator(".word-popover .flag-btn").click();
    expect(await flags(page)).toEqual({ "3:又:both": true });

    // Ch 08 card 1 is 又 (sense: "again") — must start unflagged and set 3:又:again independently
    await open(page, "flashcards.html?level=3&deck=chapter&chapter=08", ".flash-card");
    await expect(page.locator(".flash-front .flash-hanzi")).toHaveText("又");
    await expect(page.locator(".flag-btn")).toHaveAttribute("aria-pressed", "false");
    await page.locator(".flag-btn").click();
    await expect(page.locator(".flag-btn")).toHaveAttribute("aria-pressed", "true");
    expect(await flags(page)).toEqual({ "3:又:both": true, "3:又:again": true });

    // Flagged deck shows 2 distinct 又 cards (both senses preserved)
    await open(page, "flashcards.html?level=3&deck=flagged", ".flash-card");
    await expect(page.locator(".flash-controls-top .flash-position")).toHaveText("Card 1 of 2");
  });


  test("multi-sense 花 (Ch 03 sense:flower and Ch 15 sense:spend) produces two distinct flash cards with independent flags", async ({ page }) => {
    await open(page, "lesson.html?level=3&chapter=03", ".word-ref");
    await page.locator('.word-ref[data-word="花"]').first().click();
    await expect(page.locator(".word-popover")).toBeVisible();
    await page.locator(".word-popover .flag-btn").click();
    expect(await flags(page)).toEqual({ "3:花:flower": true });

    const spendIndex = chapterById("15", L3).words.findIndex((w) => w.hanzi === "花" && w.sense === "spend");
    expect(spendIndex).toBeGreaterThanOrEqual(0);
    await open(page, "flashcards.html?level=3&deck=chapter&chapter=15", ".flash-card");
    for (let i = 0; i < spendIndex; i++) {
      await page.locator('.flash-controls-top [data-action="next"]').click();
    }
    await expect(page.locator(".flash-front .flash-hanzi")).toHaveText("花");
    await expect(page.locator(".flag-btn")).toHaveAttribute("aria-pressed", "false");
    await page.locator(".flag-btn").click();
    await expect(page.locator(".flag-btn")).toHaveAttribute("aria-pressed", "true");
    expect(await flags(page)).toEqual({ "3:花:flower": true, "3:花:spend": true });

    await open(page, "flashcards.html?level=3&deck=flagged", ".flash-card");
    await expect(page.locator(".flash-controls-top .flash-position")).toHaveText("Card 1 of 2");
  });

  test("sense-tagged Level 3 word 花:flower uses sense-qualified flag key", async ({ page }) => {
    await open(page, "lesson.html?level=3&chapter=03", ".word-ref");
    await page.locator('.word-ref[data-word="花"]').first().click();
    await expect(page.locator(".word-popover")).toBeVisible();
    await page.locator(".word-popover .flag-btn").click();
    expect(await flags(page)).toEqual({ "3:花:flower": true });
  });

  test("wordFlagId supports pinyin homographs, sense-qualified same-pinyin words, and plain words", async ({ page }) => {
    await open(page, "index.html?level=3", "#chapter-list .chapter-card");
    const results = await page.evaluate(() => {
      const H = window.ChineseLessons;
      return {
        huaFlower: H.wordFlagId("花", "huā", {}, "flower"),
        huaSpend: H.wordFlagId("花", "huā", {}, "spend"),
        youBoth: H.wordFlagId("又", "yòu", {}, "both"),
        youAgain: H.wordFlagId("又", "yòu", {}, "again"),
        kouMw: H.wordFlagId("口", "kǒu", {}, "mw"),
        kouMouth: H.wordFlagId("口", "kǒu", {}, "mouth"),
        zhiAdv: H.wordFlagId("只", "zhǐ", { "只": true }, undefined),
        zhiMw: H.wordFlagId("只", "zhī", { "只": true }, undefined),
        changLong: H.wordFlagId("长", "cháng", { "长": true }, undefined),
        changGrow: H.wordFlagId("长", "zhǎng", { "长": true }, undefined),
        shengL4: H.wordFlagId("省", "shěng", {}, undefined)
      };
    });
    expect(results).toEqual({
      huaFlower: "花:flower",
      huaSpend: "花:spend",
      youBoth: "又:both",
      youAgain: "又:again",
      kouMw: "口:mw",
      kouMouth: "口:mouth",
      zhiAdv: "只:zhǐ",
      zhiMw: "只:zhī",
      changLong: "长:cháng",
      changGrow: "长:zhǎng",
      shengL4: "省"
    });
  });
});
