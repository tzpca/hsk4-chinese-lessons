import { test, expect, open, openLessonLinked } from "./helpers.js";
import { chapterById, chapters, levelUniqueWordCount } from "./data.js";

const L1 = "1";
const l1 = chapters(L1);
const l1Path = (id) => "lesson.html?level=1&chapter=" + id;
const flags = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("chinese-lessons.flags") || "{}"));

test.describe("Level 1 landing page and switcher", () => {
  test("Level 1 lists its manifest chapters in order", async ({ page }) => {
    await open(page, "index.html?level=1", "#chapter-list .chapter-card");
    await expect(page.locator("#level-heading")).toHaveText("Level 1");
    await expect(page.locator("#chapter-list .chapter-card")).toHaveCount(l1.length);
    const titles = await page.locator("#chapter-list .chapter-card h2 a").allInnerTexts();
    l1.forEach((c, i) => expect(titles[i]).toContain("Chapter " + (i + 1) + " · " + c.title));
    await expect(page.locator("#latest-chapter")).toHaveAttribute("href", l1Path(l1[l1.length - 1].id));
    await expect(page.locator("#flash-panel h3")).toHaveText("Flash cards · Level 1");
    await expect(page.locator("#flash-panel").getByRole("link", { name: "Review all Level 1 words (" + levelUniqueWordCount(L1) + ")" })).toHaveAttribute("href", "flashcards.html?level=1&deck=all");
  });

  test("four-level switcher orders Level 1, Level 2, Level 3, Level 4 and switches to Level 1", { tag: ["@mobile", "@small"] }, async ({ page }) => {
    await open(page, "index.html?level=4", "#chapter-list .chapter-card");
    const pills = page.locator(".level-nav .level-pill");
    await expect(pills).toHaveText(["Level 1", "Level 2", "Level 3", "Level 4"]);
    await page.locator(".level-nav .level-pill", { hasText: "Level 1" }).click();
    await expect(page).toHaveURL(/index\.html\?level=1$/);
    await expect(page.locator("#level-heading")).toHaveText("Level 1");
    await expect(page.locator(".level-nav .level-pill", { hasText: "Level 1" })).toHaveAttribute("aria-current", "page");
  });

  test("index.html without a query still shows Level 4", async ({ page }) => {
    await open(page, "index.html", "#chapter-list .chapter-card");
    await expect(page.locator("#level-heading")).toHaveText("Level 4");
    await expect(page.locator(".level-nav .level-pill", { hasText: "Level 4" })).toHaveAttribute("aria-current", "page");
  });
});

test.describe("Level 1 lesson pages", () => {
  test("every Level 1 chapter renders word cards and navigation", async ({ page }) => {
    test.setTimeout(120_000);
    for (let i = 0; i < l1.length; i++) {
      const c = l1[i];
      await test.step("Level 1 Chapter " + c.id, async () => {
        await openLessonLinked(page, l1Path(c.id));
        await expect(page).toHaveTitle(/Level 1/);
        await expect(page.locator(".lesson-head h1")).toContainText("Chapter " + Number(c.id) + ": " + c.title);
        await expect(page.locator("section.word")).toHaveCount(c.words.length);
        await expect(page.locator("header").getByRole("link", { name: "← All Level 1 chapters" })).toHaveAttribute("href", "index.html?level=1");
        const nav = page.locator(".lesson-nav");
        if (i > 0) await expect(nav.getByRole("link", { name: "← Previous chapter" })).toHaveAttribute("href", l1Path(l1[i - 1].id));
        else await expect(nav.getByRole("link", { name: "← Previous chapter" })).toHaveCount(0);
        if (i < l1.length - 1) await expect(nav.getByRole("link", { name: "Next chapter →" })).toHaveAttribute("href", l1Path(l1[i + 1].id));
        else await expect(nav.getByRole("link", { name: "Next chapter →" })).toHaveCount(0);
        await expect(page.locator(".word-ref").first()).toBeVisible();
      });
    }
  });
});

test.describe("Level 1 flash cards and full-screen mode", () => {
  test("Level 1 decks use Level 1 labels and counts, and 1: flag keys stay isolated from Levels 2, 3 and 4", async ({ page }) => {
    const first = chapterById("01", L1).words[0].hanzi;
    const deckSize = chapterById("01", L1).words.length;
    const unique = levelUniqueWordCount(L1);
    await open(page, "flashcards.html?level=1&deck=chapter&chapter=01", ".flash-card");
    await expect(page.locator("header").getByRole("link", { name: "← All Level 1 chapters" })).toHaveAttribute("href", "index.html?level=1");
    await expect(page.locator(".flash-controls-top .flash-position")).toHaveText("Card 1 of " + deckSize);
    await expect(page.locator('.deck-btn[data-deck="all"]')).toHaveText("All Level 1 words (" + unique + ")");
    await page.locator(".flag-btn").click();
    await expect(page.locator(".flag-btn")).toHaveAttribute("aria-pressed", "true");
    expect(await flags(page)).toEqual({ ["1:" + first]: true });

    await open(page, "flashcards.html?level=1&deck=all", ".flash-card");
    await expect(page.locator(".flash-controls-top .flash-position")).toHaveText("Card 1 of " + unique);

    await open(page, "index.html?level=1", "#flash-panel");
    await expect(page.locator("#flash-panel").getByRole("link", { name: "Flagged words (1)" })).toBeVisible();
    for (const other of ["2", "3", "4"]) {
      await open(page, "index.html?level=" + other, "#flash-panel");
      await expect(page.locator("#flash-panel").getByRole("link", { name: "Flagged words (0)" })).toBeVisible();
    }
  });

  test("full-screen flash card mode works on Level 1", async ({ page }) => {
    const last = l1[l1.length - 1];
    await open(page, "flashcards.html?level=1&deck=chapter&chapter=" + last.id, ".flash-card");
    const enterBtn = page.locator('.flash-controls-top [data-action="fullscreen"]');
    await expect(enterBtn).toBeVisible();
    await enterBtn.click();
    await expect(page.locator("body")).toHaveClass(/fc-fullscreen/);
    await expect(page.locator(".flash-fs-bar .flash-position")).toHaveText("Card 1 of " + last.words.length);
    await page.locator('.flash-fs-bar [data-action="next"]').click();
    await expect(page.locator(".flash-fs-bar .flash-position")).toHaveText("Card 2 of " + last.words.length);
    await page.keyboard.press("Escape");
    await expect(page.locator("body")).not.toHaveClass(/fc-fullscreen/);
  });
});

test.describe("Level 1 Chapter 09 multi-sense 在", () => {
  test("verb and prep 在 are two distinct flash cards with independent 1:在:verb and 1:在:prep flags", async ({ page }) => {
    const ch09 = chapterById("09", L1);
    const verbIndex = ch09.words.findIndex((w) => w.hanzi === "在" && w.sense === "verb");
    const prepIndex = ch09.words.findIndex((w) => w.hanzi === "在" && w.sense === "prep");
    expect(verbIndex).toBeGreaterThanOrEqual(0);
    expect(prepIndex).toBeGreaterThan(verbIndex);
    expect(ch09.words.filter((w) => w.hanzi === "在").map((w) => w.sense)).toEqual(["verb", "prep"]);

    // Chapter deck keeps both entries (no dedupe inside a chapter deck).
    await open(page, "flashcards.html?level=1&deck=chapter&chapter=09", ".flash-card");
    await expect(page.locator(".flash-controls-top .flash-position")).toHaveText("Card 1 of " + ch09.words.length);
    for (let i = 0; i < verbIndex; i++) await page.locator('.flash-controls-top [data-action="next"]').click();
    await expect(page.locator(".flash-front .flash-hanzi")).toHaveText("在");
    await page.locator(".flag-btn").click();
    await expect(page.locator(".flag-btn")).toHaveAttribute("aria-pressed", "true");
    expect(await flags(page)).toEqual({ "1:在:verb": true });

    for (let i = verbIndex; i < prepIndex; i++) await page.locator('.flash-controls-top [data-action="next"]').click();
    await expect(page.locator(".flash-front .flash-hanzi")).toHaveText("在");
    await expect(page.locator(".flag-btn")).toHaveAttribute("aria-pressed", "false");
    await page.locator(".flag-btn").click();
    await expect(page.locator(".flag-btn")).toHaveAttribute("aria-pressed", "true");
    expect(await flags(page)).toEqual({ "1:在:verb": true, "1:在:prep": true });

    await open(page, "flashcards.html?level=1&deck=flagged", ".flash-card");
    await expect(page.locator(".flash-controls-top .flash-position")).toHaveText("Card 1 of 2");

    // All-words deck keeps both senses as separate cards.
    await open(page, "flashcards.html?level=1&deck=all", ".flash-card");
    const entries = l1.reduce((n, c) => n + c.words.length, 0);
    await expect(page.locator(".flash-controls-top .flash-position")).toHaveText("Card 1 of " + entries);
  });

  test("Chapter 09 word cards and context examples link 在 to the matching sense", async ({ page }) => {
    await openLessonLinked(page, l1Path("09"));
    const cards = page.locator("section.word");
    const verbCard = cards.filter({ has: page.locator(".word-head .hanzi", { hasText: /^在$/ }) }).nth(0);
    const prepCard = cards.filter({ has: page.locator(".word-head .hanzi", { hasText: /^在$/ }) }).nth(1);
    await expect(verbCard.locator('.word-ref[data-word="在"]').first()).toHaveAttribute("data-flag-id", "在:verb");
    await expect(prepCard.locator('.word-ref[data-word="在"]').first()).toHaveAttribute("data-flag-id", "在:prep");

    // Context outside the 在 cards: 狗 card example 狗在椅子下面 → verb.
    const dogCard = cards.filter({ has: page.locator(".word-head .hanzi", { hasText: /^狗$/ }) });
    await expect(dogCard.locator('.word-ref[data-word="在"]').first()).toHaveAttribute("data-flag-id", "在:verb");
    // 儿子 card example 你儿子在哪儿工作？ → prep.
    const sonCard = cards.filter({ has: page.locator(".word-head .hanzi", { hasText: /^儿子$/ }) });
    await expect(sonCard.locator('.word-ref[data-word="在"]').first()).toHaveAttribute("data-flag-id", "在:prep");
  });
});

test.describe("Level 1 太……了 retargeting and LEVEL_GUARDS[1]", () => {
  test("Chapter 12 links 太…了 frames to 太……了 and bare 太 to 太", async ({ page }) => {
    await openLessonLinked(page, l1Path("12"));
    const cards = page.locator("section.word");
    const taiCard = cards.filter({ has: page.locator(".word-head .hanzi", { hasText: /^太$/ }) });
    const taiLeCard = cards.filter({ has: page.locator(".word-head .hanzi", { hasText: /^太……了$/ }) });

    // Bare 太 without following 了 (e.g. 太冷) stays on 太.
    const bareTai = taiCard.locator('.word-ref[data-word="太"]').first();
    await expect(bareTai).toBeVisible();
    await bareTai.click();
    await expect(page.locator(".word-popover")).toContainText("too, excessively");

    // 太热了 retargets 太 to 太……了 without creating a visible ellipsis link.
    const frameTai = taiLeCard.locator('.example .word-ref[data-word="太……了"]').first();
    await expect(frameTai).toBeVisible();
    await expect(frameTai).toHaveText("太");
    await frameTai.click();
    await expect(page.locator(".word-popover")).toContainText("too, extremely");
  });

  test("LEVEL_GUARDS[1] blocks audited single-character false positives", async ({ page }) => {
    // Ch 03 王月: 月 is a personal name, not "month".
    await openLessonLinked(page, l1Path("03"));
    const wangYue = page.locator(".example", { hasText: "我叫王月" });
    await expect(wangYue.locator('.word-ref[data-word="月"]')).toHaveCount(0);

    // Ch 08 很好喝 / 很好看: 喝 and 看 are part of adjectives, not standalone verbs.
    await openLessonLinked(page, l1Path("08"));
    const haoHe = page.locator(".example", { hasText: "中国茶很好喝" });
    await expect(haoHe.locator('.word-ref[data-word="喝"]')).toHaveCount(0);
    const haoKan = page.locator(".example", { hasText: "这个杯子很好看" });
    await expect(haoKan.locator('.word-ref[data-word="看"]')).toHaveCount(0);

    // Ch 09 椅子下: 下 ("under") is not Level 1 下 ("to fall (rain/snow)").
    await openLessonLinked(page, l1Path("09"));
    const yiZiXia = page.locator("li", { hasText: "椅子下" });
    await expect(yiZiXia.locator('.word-ref[data-word="下"]')).toHaveCount(0);

    // Ch 12 多喝水: 多 ("more") is not Level 1 多 ("how (degree)").
    await openLessonLinked(page, l1Path("12"));
    const duoHe = page.locator(".example", { hasText: "多喝水" });
    await expect(duoHe.locator('.word-ref[data-word="多"]')).toHaveCount(0);

    // Ch 15 上大学: 上 ("attend") is not Level 1 上 ("up, above").
    await openLessonLinked(page, l1Path("15"));
    const shangDaxue = page.locator(".example", { hasText: "上大学了" });
    await expect(shangDaxue.locator('.word-ref[data-word="上"]')).toHaveCount(0);
  });
});
