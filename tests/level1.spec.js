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
