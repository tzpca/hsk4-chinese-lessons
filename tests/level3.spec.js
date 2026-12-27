import { test, expect, open } from "./helpers.js";
import { chapterById, chapters, levelUniqueWordCount, levelWordCount } from "./data.js";

const L3 = "3";
const l3 = chapters(L3);
const l3Path = (id) => "lesson.html?level=3&chapter=" + id;
const flags = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("chinese-lessons.flags") || "{}"));

test.describe("Level 3 landing page and switcher", () => {
  test("Level 3 lists all 20 chapters in order (314 words)", async ({ page }) => {
    expect(l3.map((c) => c.id)).toEqual([
      "01", "02", "03", "04", "05", "06", "07", "08", "09", "10",
      "11", "12", "13", "14", "15", "16", "17", "18", "19", "20",
    ]);
    expect(l3.map((c) => c.words.length)).toEqual([
      15, 18, 17, 16, 13, 15, 12, 17, 13, 15,
      19, 14, 15, 17, 21, 16, 16, 17, 14, 14,
    ]);
    expect(levelWordCount(L3)).toBe(314);
    expect(levelUniqueWordCount(L3)).toBe(314);
    await open(page, "index.html?level=3", "#chapter-list .chapter-card");
    await expect(page.locator("#level-heading")).toHaveText("Level 3");
    await expect(page.locator("#chapter-list .chapter-card")).toHaveCount(20);
    const titles = await page.locator("#chapter-list .chapter-card h2 a").allInnerTexts();
    l3.forEach((c, i) => expect(titles[i]).toContain("Chapter " + (i + 1) + " · " + c.title));
    await expect(page.locator("#latest-chapter")).toHaveAttribute("href", "lesson.html?level=3&chapter=20");
    await expect(page.locator("#flash-panel h3")).toHaveText("Flash cards · Level 3");
    await expect(page.locator("#flash-panel").getByRole("link", { name: "Review all Level 3 words (314)" })).toHaveAttribute("href", "flashcards.html?level=3&deck=all");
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

test.describe("Level 3 lesson pages (Chapters 01-20)", () => {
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

test.describe("Level 3 flash cards, duplicate pairs, and full-screen mode", () => {
  test("Level 3 decks use Level 3 labels, 314 count, and 3: flag keys isolated from Levels 2 and 4", async ({ page }) => {
    const first = chapterById("01", L3).words[0].hanzi;
    await open(page, "flashcards.html?level=3&deck=chapter&chapter=01", ".flash-card");
    await expect(page.locator("header").getByRole("link", { name: "← All Level 3 chapters" })).toHaveAttribute("href", "index.html?level=3");
    await expect(page.locator(".flash-controls-top .flash-position")).toHaveText("Card 1 of 15");
    await expect(page.locator('.deck-btn[data-deck="all"]')).toHaveText("All Level 3 words (314)");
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
    await open(page, "lesson.html?level=3&chapter=04", ".word-ref");
    await page.locator('.word-ref[data-word="又"]').first().click();
    await expect(page.locator(".word-popover")).toBeVisible();
    await page.locator(".word-popover .flag-btn").click();
    expect(await flags(page)).toEqual({ "3:又:both": true });

    await open(page, "flashcards.html?level=3&deck=chapter&chapter=08", ".flash-card");
    await expect(page.locator(".flash-front .flash-hanzi")).toHaveText("又");
    await expect(page.locator(".flag-btn")).toHaveAttribute("aria-pressed", "false");
    await page.locator(".flag-btn").click();
    await expect(page.locator(".flag-btn")).toHaveAttribute("aria-pressed", "true");
    expect(await flags(page)).toEqual({ "3:又:both": true, "3:又:again": true });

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

  test("multi-sense 口 (Ch 11 sense:mw and Ch 17 sense:mouth) produces two distinct flash cards with independent flags", async ({ page }) => {
    const mwIndex = chapterById("11", L3).words.findIndex((w) => w.hanzi === "口" && w.sense === "mw");
    const mouthIndex = chapterById("17", L3).words.findIndex((w) => w.hanzi === "口" && w.sense === "mouth");
    expect(mwIndex).toBeGreaterThanOrEqual(0);
    expect(mouthIndex).toBeGreaterThanOrEqual(0);

    await open(page, "flashcards.html?level=3&deck=chapter&chapter=11", ".flash-card");
    for (let i = 0; i < mwIndex; i++) {
      await page.locator('.flash-controls-top [data-action="next"]').click();
    }
    await expect(page.locator(".flash-front .flash-hanzi")).toHaveText("口");
    await page.locator(".flag-btn").click();
    expect(await flags(page)).toEqual({ "3:口:mw": true });

    await open(page, "flashcards.html?level=3&deck=chapter&chapter=17", ".flash-card");
    for (let i = 0; i < mouthIndex; i++) {
      await page.locator('.flash-controls-top [data-action="next"]').click();
    }
    await expect(page.locator(".flash-front .flash-hanzi")).toHaveText("口");
    await expect(page.locator(".flag-btn")).toHaveAttribute("aria-pressed", "false");
    await page.locator(".flag-btn").click();
    expect(await flags(page)).toEqual({ "3:口:mw": true, "3:口:mouth": true });

    await open(page, "flashcards.html?level=3&deck=flagged", ".flash-card");
    await expect(page.locator(".flash-controls-top .flash-position")).toHaveText("Card 1 of 2");
  });

  test("homograph 只 (Ch 03 zhǐ and Ch 18 zhī) produces two distinct flash cards with independent flags", async ({ page }) => {
    const zhiAdvIndex = chapterById("03", L3).words.findIndex((w) => w.hanzi === "只" && w.pinyin === "zhǐ");
    const zhiMwIndex = chapterById("18", L3).words.findIndex((w) => w.hanzi === "只" && w.pinyin === "zhī");
    expect(zhiAdvIndex).toBeGreaterThanOrEqual(0);
    expect(zhiMwIndex).toBeGreaterThanOrEqual(0);

    await open(page, "flashcards.html?level=3&deck=chapter&chapter=03", ".flash-card");
    for (let i = 0; i < zhiAdvIndex; i++) {
      await page.locator('.flash-controls-top [data-action="next"]').click();
    }
    await expect(page.locator(".flash-front .flash-hanzi")).toHaveText("只");
    await page.locator(".flag-btn").click();
    expect(await flags(page)).toEqual({ "3:只:zhǐ": true });

    await open(page, "flashcards.html?level=3&deck=chapter&chapter=18", ".flash-card");
    for (let i = 0; i < zhiMwIndex; i++) {
      await page.locator('.flash-controls-top [data-action="next"]').click();
    }
    await expect(page.locator(".flash-front .flash-hanzi")).toHaveText("只");
    await expect(page.locator(".flag-btn")).toHaveAttribute("aria-pressed", "false");
    await page.locator(".flag-btn").click();
    expect(await flags(page)).toEqual({ "3:只:zhǐ": true, "3:只:zhī": true });

    await open(page, "flashcards.html?level=3&deck=flagged", ".flash-card");
    await expect(page.locator(".flash-controls-top .flash-position")).toHaveText("Card 1 of 2");
  });

  test("full-screen flash card mode works on Level 3", async ({ page }) => {
    await open(page, "flashcards.html?level=3&deck=chapter&chapter=20", ".flash-card");
    const enterBtn = page.locator('.flash-controls-top [data-action="fullscreen"]');
    await expect(enterBtn).toBeVisible();
    await enterBtn.click();
    await expect(page.locator("body")).toHaveClass(/fc-fullscreen/);
    await expect(page.locator(".flash-fs-bar .flash-position")).toHaveText("Card 1 of 14");
    await page.locator('.flash-fs-bar [data-action="next"]').click();
    await expect(page.locator(".flash-fs-bar .flash-position")).toHaveText("Card 2 of 14");
    await page.keyboard.press("Escape");
    await expect(page.locator("body")).not.toHaveClass(/fc-fullscreen/);
  });
});

test.describe("Level 3 popover guards and variant disambiguation", () => {
  test("LEVEL_GUARDS['3'] blocks false single-char hits for 还(hái), 长(cháng), 种(zhòng), 把(prep), 站(station), and 小张", async ({ page }) => {
    // Ch 06: 还 is hái ("still/not yet"), never huán
    await open(page, l3Path("06"), ".word-ref");
    await expect(page.locator('.word-ref[data-word="还"]')).toHaveCount(0);

    // Ch 16: 长头发 / 又黑又长 (cháng) are blocked, while 长高了不少 (zhǎng) stays linked
    await open(page, l3Path("16"), ".word-ref");
    const zhangRefs = page.locator('.word-ref[data-word="长"]');
    const zhangCount = await zhangRefs.count();
    expect(zhangCount).toBeGreaterThanOrEqual(1);
    const ch16Examples = await page.locator("section.word").filter({ hasText: "长头发" }).locator('.word-ref[data-word="长"]').count();
    expect(ch16Examples).toBe(0);

    // Ch 15: 两边种着很多树 (zhòng) is blocked
    await open(page, l3Path("15"), ".word-ref");
    await expect(page.locator('.word-ref[data-word="种"]')).toHaveCount(0);

    // Ch 03: 把窗户关上 (preposition 把) is blocked (while standalone quiz option C. 把 remains)
    await open(page, l3Path("03"), ".word-ref");
    await expect(page.locator("section.word").filter({ hasText: "把窗户关上" }).locator('.word-ref[data-word="把"]')).toHaveCount(0);

    // Ch 07: 小张 (surname) and 火车站 (station) are blocked
    await open(page, l3Path("07"), ".word-ref");
    await expect(page.locator('.word-ref[data-word="张"]')).toHaveCount(0);
    await expect(page.locator('.word-ref[data-word="站"]')).toHaveCount(0);
  });

  test("resolveVariant disambiguates 只 (zhǐ vs zhī) and 花 (flower vs spend) on Level 3 pages", async ({ page }) => {
    // Ch 18: 只 in animal contexts resolves to zhī (Ch 18)
    await open(page, l3Path("18"), ".word-ref");
    const zhiBtn = page.locator('.word-ref[data-word="只"]').first();
    await zhiBtn.click();
    await expect(page.locator(".word-popover")).toBeVisible();
    await expect(page.locator(".word-popover .word-popover-pinyin")).toContainText("zhī");

    // Ch 01: 花二十分钟 resolves to spend (Ch 15)
    await open(page, l3Path("01"), ".word-ref");
    const huaBtn = page.locator('.word-ref[data-word="花"]').first();
    await huaBtn.click();
    await expect(page.locator(".word-popover")).toBeVisible();
    await expect(page.locator(".word-popover")).toContainText("spend");
  });

  test("AC-6: 既……又…… resolves 又 to Ch 04 sense:both, and the Ch 08 answer-key 又（…又…） resolves to sense:again", async ({ page }) => {
    // Ch 08, 满意 example: 我对新租的这套房子非常满意，既安静又方便。
    await open(page, l3Path("08"), ".word-ref");
    const jiYou = page.locator("section.word .example .zh", { hasText: "既安静又方便" }).locator('.word-ref[data-word="又"]');
    await expect(jiYou).toHaveCount(1);
    await expect(jiYou).toHaveAttribute("data-flag-id", "又:both");
    await jiYou.click();
    await expect(page.locator(".word-popover")).toBeVisible();
    await expect(page.locator(".word-popover")).toContainText("both");
    await expect(page.locator(".word-popover .word-popover-source")).toHaveText("Chapter 4");

    // Ch 10 Exercise A answer key: 骑；方便（每天骑车上班，既环保又方便。 …）
    await open(page, l3Path("10"), ".word-ref");
    await page.locator("section.exercises details.answers").evaluateAll((els) => els.forEach((d) => { d.open = true; }));
    const jiHuanbao = page.locator("section.exercises details.answers li", { hasText: "既环保又方便" }).locator('.word-ref[data-word="又"]');
    await expect(jiHuanbao).toHaveCount(1);
    await expect(jiHuanbao).toHaveAttribute("data-flag-id", "又:both");

    // Ch 08 Exercise A answer key: 又（今天怎么又迟到了？ Why was he late again today?）
    await open(page, l3Path("08"), ".word-ref");
    await page.locator("section.exercises details.answers").evaluateAll((els) => els.forEach((d) => { d.open = true; }));
    const keyItem = page.locator("section.exercises details.answers li", { hasText: "又（今天怎么又迟到了？" });
    const keyRefs = keyItem.locator('.word-ref[data-word="又"]');
    expect(await keyRefs.count()).toBeGreaterThanOrEqual(1);
    for (let i = 0; i < (await keyRefs.count()); i++) {
      await expect(keyRefs.nth(i)).toHaveAttribute("data-flag-id", "又:again");
    }
    await keyRefs.first().click();
    await expect(page.locator(".word-popover")).toBeVisible();
    await expect(page.locator(".word-popover")).toContainText("again");
    await expect(page.locator(".word-popover .word-popover-source")).toHaveText("Chapter 8");
  });

  test("AC-8: LEVEL_GUARDS['3'] blocks 还 (hái), 长 (cháng) and surname 马/张 in notes and text", async ({ page }) => {
    const linkedIn = (selector, text, word) =>
      page.locator(selector, { hasText: text }).locator('.word-ref[data-word="' + word + '"]');

    // 还 (hái) must not link to Ch 11 还 huán
    await open(page, l3Path("07"), ".word-ref");
    await expect(page.locator("section.word .usage li", { hasText: "还差十块钱" })).toHaveCount(1);
    await expect(linkedIn("section.word .usage li", "还差十块钱", "还")).toHaveCount(0);

    await open(page, l3Path("15"), ".word-ref");
    await expect(page.locator("section.word .usage li", { hasText: "以外，还/也" })).toHaveCount(1);
    await expect(linkedIn("section.word .usage li", "以外，还/也", "还")).toHaveCount(0);

    await open(page, l3Path("18"), ".word-ref");
    await page.locator("section.exercises details.answers").evaluateAll((els) => els.forEach((d) => { d.open = true; }));
    await expect(page.getByText("还帮他准备材料").first()).toBeAttached();
    await expect(linkedIn("section.exercises details.answers :is(li, p)", "还帮他准备材料", "还")).toHaveCount(0);

    await open(page, l3Path("11"), ".word-ref");
    await expect(page.locator("section.word .usage li", { hasText: "adverb 还 (hái" })).toHaveCount(1);
    await expect(linkedIn("section.word .usage li", "adverb 还 (hái", "还")).toHaveCount(0);

    // 长 (cháng) must not link to Ch 16 长 zhǎng
    await open(page, l3Path("05"), ".word-ref");
    await expect(page.locator("section.word .usage li", { hasText: "长裙" })).toHaveCount(1);
    await expect(linkedIn("section.word .usage li", "长裙", "长")).toHaveCount(0);

    await open(page, l3Path("07"), ".word-ref");
    await expect(page.locator("section.word .usage li", { hasText: "which is 长" })).toHaveCount(1);
    await expect(linkedIn("section.word .usage li", "which is 长", "长")).toHaveCount(0);

    await open(page, l3Path("16"), ".word-ref");
    await expect(page.locator("section.word .usage li", { hasText: "adjective 长 (cháng" })).toHaveCount(1);
    await expect(linkedIn("section.word .usage li", "adjective 长 (cháng", "长")).toHaveCount(0);

    await open(page, l3Path("19"), ".word-ref");
    await expect(page.locator("section.word .usage li", { hasText: "Opposite of 长 (cháng" })).toHaveCount(1);
    await expect(linkedIn("section.word .usage li", "Opposite of 长 (cháng", "长")).toHaveCount(0);

    // Surnames in Ch 19 usage notes
    await expect(page.locator("section.word .usage li", { hasText: "马老师" })).toHaveCount(1);
    await expect(linkedIn("section.word .usage li", "马老师", "马")).toHaveCount(0);
    await expect(page.locator("section.word .usage li", { hasText: "张先生" })).toHaveCount(1);
    await expect(linkedIn("section.word .usage li", "张先生", "张")).toHaveCount(0);
  });
});
