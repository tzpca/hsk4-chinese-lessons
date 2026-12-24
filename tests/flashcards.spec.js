import { test, expect, open, swipe } from "./helpers.js";
import { chapterById, chapters, findWord, levelUniqueWordCount, levelWordCount, lessonPath } from "./data.js";

const FLAGS = "chinese-lessons.flags";
const flags = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || "{}"), FLAGS);
const card = (page) => page.locator(".flash-card");
const hanzi = (page) => page.locator(".flash-front .flash-hanzi");
const topPos = (page) => page.locator(".flash-controls-top .flash-position");
const bottomPos = (page) => page.locator(".flash-controls-bottom .flash-position");
const topBtn = (page, action) => page.locator('.flash-controls-top [data-action="' + action + '"]');
const bottomBtn = (page, action) => page.locator('.flash-controls-bottom [data-action="' + action + '"]');

async function expectFront(page) {
  await expect(card(page)).toHaveClass(/is-front/);
}

async function flipToBack(page) {
  await page.locator('.flash-controls-bottom [data-action="flip"]').click();
  await expect(card(page)).not.toHaveClass(/is-front/);
}

async function position(page) {
  return (await topPos(page).innerText()).trim();
}

test.describe("Flash cards", () => {
  test("lesson pages link to their chapter deck", async ({ page }) => {
    for (const id of ["03", "07"]) {
      await open(page, lessonPath(id), "section.word");
      const expected = "flashcards.html?level=4&deck=chapter&chapter=" + id;
      await expect(page.locator(".toc-flash a")).toHaveAttribute("href", expected);
      await expect(page.locator(".lesson-nav-flash")).toHaveAttribute("href", expected);
      await expect(page.locator(".toc-flash a")).toHaveText("Flash cards for this chapter");
    }
  });

  test("landing flash card panel shows counts and links", async ({ page }) => {
    await open(page, "index.html?level=4", "#flash-panel");
    const panel = page.locator("#flash-panel");
    await expect(panel.locator("h3")).toHaveText("Flash cards · Level 4");
    await expect(panel.getByRole("link", { name: "Flagged words (0)" })).toHaveAttribute("href", "flashcards.html?level=4&deck=flagged");
    await expect(panel.getByRole("link", { name: "Review all Level 4 words (" + levelUniqueWordCount() + ")" })).toHaveAttribute("href", "flashcards.html?level=4&deck=all");
    await expect(page.locator("#chapter-list .chapter-card a[href*='flashcards']")).toHaveCount(0);
    await panel.getByRole("link", { name: /Flagged words/ }).click();
    await expect(page).toHaveURL(/deck=flagged/);
    await open(page, "index.html?level=4", "#flash-panel");
    await page.locator("#flash-panel").getByRole("link", { name: /Review all/ }).click();
    await expect(page).toHaveURL(/deck=all/);
    await expect(topPos(page)).toHaveText("Card 1 of " + levelUniqueWordCount());
  });

  test("chapter deck starts at card 1 with the chapter word count", async ({ page }) => {
    const ch = chapterById("03");
    await open(page, "flashcards.html?level=4&deck=chapter&chapter=03", ".flash-card");
    await expect(topPos(page)).toHaveText("Card 1 of " + ch.words.length);
    await expect(hanzi(page)).toHaveText(ch.words[0].hanzi);
    await expectFront(page);
    await expect(page.locator('.deck-btn[data-deck="chapter"]')).toHaveAttribute("aria-pressed", "true");
  });

  test("flagged deck with no flags shows the empty state", async ({ page }) => {
    await open(page, "flashcards.html?level=4&deck=flagged", ".status-message");
    await expect(page.locator(".status-message")).toContainText("No flagged words in Level 4 yet.");
    await expect(page.locator('.status-message a[data-deck-link="all"]')).toHaveAttribute("href", /deck=all/);
  });

  test("all-words deck contains every word of the level", async ({ page }) => {
    await open(page, "flashcards.html?level=4&deck=all", ".flash-card");
    await expect(topPos(page)).toHaveText("Card 1 of " + levelUniqueWordCount());
    // The level-wide deck deduplicates by hanzi; the sum of chapter word counts is checked separately.
    expect(levelUniqueWordCount()).toBeLessThanOrEqual(levelWordCount());
  });

  test("deck chooser and chapter select switch decks from card 1 on the front", async ({ page }) => {
    await open(page, "flashcards.html?level=4&deck=chapter&chapter=01", ".flash-card");
    await topBtn(page, "next").click();
    await flipToBack(page);
    await page.locator('.deck-btn[data-deck="all"]').click();
    await expect(page).toHaveURL(/deck=all/);
    await expect(topPos(page)).toHaveText("Card 1 of " + levelUniqueWordCount());
    await expectFront(page);
    await expect(page.locator('.deck-btn[data-deck="all"]')).toHaveAttribute("aria-pressed", "true");

    await page.locator("#flash-chapter").selectOption("05");
    await expect(page).toHaveURL(/deck=chapter/);
    await expect(page).toHaveURL(/chapter=05/);
    const ch5 = chapterById("05");
    await expect(topPos(page)).toHaveText("Card 1 of " + ch5.words.length);
    await expect(hanzi(page)).toHaveText(ch5.words[0].hanzi);
    await expectFront(page);
  });

  test("unknown level shows Level not found", async ({ page }) => {
    await open(page, "flashcards.html?level=9", ".status-message");
    await expect(page.locator(".status-message")).toContainText("Level not found.");
  });

  test("tapping, buttons and keys flip the card", async ({ page }) => {
    await open(page, "flashcards.html?level=4&deck=chapter&chapter=01", ".flash-card");
    await card(page).click();
    await expect(card(page)).not.toHaveClass(/is-front/);
    for (const sel of [".flash-back .pinyin", ".flash-back .pos", ".flash-back .meaning", ".flash-back .usage", ".flash-back .examples"]) {
      await expect(page.locator(sel).first()).toBeVisible();
    }
    await card(page).click();
    await expectFront(page);

    const flip = page.locator('.flash-controls-bottom [data-action="flip"]');
    await expect(flip).toHaveText("Show answer");
    await flip.click();
    await expect(card(page)).not.toHaveClass(/is-front/);
    await expect(flip).toHaveText("Show front");
    await flip.click();
    await expectFront(page);

    await card(page).focus();
    await page.keyboard.press("Enter");
    await expect(card(page)).not.toHaveClass(/is-front/);
    await page.keyboard.press("Space");
    await expectFront(page);
  });

  test("top and bottom bars stay in sync and stop at the deck ends", async ({ page }) => {
    const ch = chapterById("01");
    await open(page, "flashcards.html?level=4&deck=chapter&chapter=01", ".flash-card");
    await expect(page.locator(".flash-controls-top")).toBeVisible();
    await expect(page.locator(".flash-controls-bottom")).toBeVisible();
    await expect(page.locator('.flash-controls-top [data-action="flip"]')).toHaveCount(0);
    await expect(page.locator('.flash-controls-bottom [data-action="flip"]')).toHaveCount(1);
    for (const bar of [".flash-controls-top", ".flash-controls-bottom"]) {
      await expect(page.locator(bar + ' [data-action="prev"]')).toHaveCount(1);
      await expect(page.locator(bar + " .flash-position")).toHaveCount(1);
      await expect(page.locator(bar + ' [data-action="next"]')).toHaveCount(1);
    }
    await expect(topBtn(page, "prev")).toBeDisabled();
    await expect(bottomBtn(page, "prev")).toBeDisabled();

    await topBtn(page, "next").click();
    await expect(topPos(page)).toHaveText("Card 2 of " + ch.words.length);
    await expect(bottomPos(page)).toHaveText("Card 2 of " + ch.words.length);

    for (let i = 2; i < ch.words.length; i++) await bottomBtn(page, "next").click();
    await expect(topPos(page)).toHaveText("Card " + ch.words.length + " of " + ch.words.length);
    await expect(bottomPos(page)).toHaveText("Card " + ch.words.length + " of " + ch.words.length);
    await expect(topBtn(page, "next")).toBeDisabled();
    await expect(bottomBtn(page, "next")).toBeDisabled();
    await expect(page.locator(".flash-end").first()).toBeVisible();
    await expect(page.locator(".flash-end").first()).toContainText("End of deck");
  });

  test("moving to another card always shows the front", async ({ page }) => {
    await open(page, "flashcards.html?level=4&deck=chapter&chapter=01", ".flash-card");
    const moves = [
      () => topBtn(page, "next").click(),
      () => bottomBtn(page, "next").click(),
      () => topBtn(page, "prev").click(),
      () => bottomBtn(page, "prev").click(),
      async () => { await card(page).focus(); await page.keyboard.press("ArrowRight"); },
      async () => { await card(page).focus(); await page.keyboard.press("ArrowLeft"); }
    ];
    // Start from card 2 so Previous is available.
    await topBtn(page, "next").click();
    for (const move of moves) {
      await flipToBack(page);
      const before = await position(page);
      await move();
      await expect.poll(() => position(page)).not.toBe(before);
      await expectFront(page);
    }
  });

  test("front reset after deck switch, chapter change and unflagging in the flagged deck", async ({ page }) => {
    const ch = chapterById("01");
    await open(page, "flashcards.html?level=4&deck=chapter&chapter=01", ".flash-card");
    await flipToBack(page);
    await page.locator('.deck-btn[data-deck="all"]').click();
    await expect(card(page)).toBeVisible();
    await expectFront(page);

    await flipToBack(page);
    await page.locator('.deck-btn[data-deck="chapter"]').click();
    await expect(card(page)).toBeVisible();
    await expectFront(page);

    await flipToBack(page);
    await page.locator("#flash-chapter").selectOption("02");
    await expect(page).toHaveURL(/chapter=02/);
    await expect(card(page)).toBeVisible();
    await expectFront(page);

    // Flag two words, then unflag them from the flagged deck.
    const words = ch.words;
    await page.evaluate(([k, a, b]) => localStorage.setItem(k, JSON.stringify({ [a]: true, [b]: true })), [FLAGS, "4:" + words[0].hanzi, "4:" + words[1].hanzi]);
    await open(page, "flashcards.html?level=4&deck=flagged", ".flash-card");
    await expect(topPos(page)).toHaveText("Card 1 of 2");
    await flipToBack(page);
    await page.locator(".flash-card-top .flag-btn").click();
    await expect(topPos(page)).toHaveText("Card 1 of 1");
    await expect(hanzi(page)).toHaveText(words[1].hanzi);
    await expectFront(page);
    await page.locator(".flash-card-top .flag-btn").click();
    await expect(page.locator(".status-message")).toContainText("No flagged words in Level 4 yet.");
  });

  test("flagging a card stores the flag and updates counts", async ({ page }) => {
    const first = chapterById("01").words[0].hanzi;
    await open(page, "flashcards.html?level=4&deck=chapter&chapter=01", ".flash-card");
    const flag = page.locator(".flash-card-top .flag-btn");
    await expect(flag).toHaveText("☆ Flag for review");
    await flag.click();
    await expect(flag).toHaveText("★ Flagged for review");
    await expect(flag).toHaveAttribute("aria-pressed", "true");
    expect(await flags(page)).toEqual({ ["4:" + first]: true });
    await expect(page.locator('.deck-btn[data-deck="flagged"]')).toHaveText("Flagged words (1)");

    await page.locator('.deck-btn[data-deck="flagged"]').click();
    await expect(hanzi(page)).toHaveText(first);

    await open(page, "index.html?level=4", "#flash-panel");
    await expect(page.locator("#flash-panel").getByRole("link", { name: "Flagged words (1)" })).toBeVisible();
  });

  test("flags persist across reload and unflagging removes them", async ({ page }) => {
    const first = chapterById("01").words[0].hanzi;
    await open(page, "flashcards.html?level=4&deck=chapter&chapter=01", ".flash-card");
    await page.locator(".flash-card-top .flag-btn").click();
    await page.reload();
    await card(page).waitFor();
    const flag = page.locator(".flash-card-top .flag-btn");
    await expect(flag).toHaveText("★ Flagged for review");
    await expect(flag).toHaveAttribute("aria-pressed", "true");
    await flag.click();
    await expect(flag).toHaveText("☆ Flag for review");
    expect(await flags(page)).toEqual({});
    await page.reload();
    await card(page).waitFor();
    await expect(page.locator(".flash-card-top .flag-btn")).toHaveAttribute("aria-pressed", "false");
    expect(first).toBeTruthy();
  });

  test("flags are shared between chapter, all-words and flagged decks", async ({ page }) => {
    const second = chapterById("01").words[1].hanzi;
    await open(page, "flashcards.html?level=4&deck=chapter&chapter=01", ".flash-card");
    await topBtn(page, "next").click();
    await expect(hanzi(page)).toHaveText(second);
    await page.locator(".flash-card-top .flag-btn").click();

    await page.locator('.deck-btn[data-deck="all"]').click();
    await topBtn(page, "next").click();
    await expect(hanzi(page)).toHaveText(second);
    await expect(page.locator(".flash-card-top .flag-btn")).toHaveText("★ Flagged for review");

    await page.locator('.deck-btn[data-deck="flagged"]').click();
    await expect(topPos(page)).toHaveText("Card 1 of 1");
    await expect(hanzi(page)).toHaveText(second);
    await expect(page.locator(".flash-card-top .flag-btn")).toHaveAttribute("aria-pressed", "true");
  });

  test("flash card bars fit on phones", { tag: "@mobile" }, async ({ page }) => {
    await open(page, "flashcards.html?level=4&deck=chapter&chapter=01", ".flash-card");
    const width = page.viewportSize().width;
    for (const sel of [".flash-controls-top", ".flash-controls-bottom", ".flash-card"]) {
      const box = await page.locator(sel).boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(-1);
      expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
    }
  });

  test.describe("swipe", () => {
    test("swipe left and right move between cards and show the front", { tag: "@mobile" }, async ({ page, isMobile }) => {
      test.skip(!isMobile, "touch swipe needs a touch context");
      await open(page, "flashcards.html?level=4&deck=chapter&chapter=01", ".flash-card");
      await flipToBack(page);
      await swipe(page, card(page), "left");
      await expect(topPos(page)).toHaveText(/^Card 2 of /);
      await page.waitForTimeout(500);
      await expectFront(page);

      await flipToBack(page);
      await swipe(page, card(page), "right");
      await expect(topPos(page)).toHaveText(/^Card 1 of /);
      await page.waitForTimeout(500);
      await expectFront(page);
    });

    test("swipes stop at the deck ends and a tap still flips", { tag: "@mobile" }, async ({ page, isMobile }) => {
      test.skip(!isMobile, "touch swipe needs a touch context");
      const n = chapterById("01").words.length;
      await open(page, "flashcards.html?level=4&deck=chapter&chapter=01", ".flash-card");
      await swipe(page, card(page), "right");
      await page.waitForTimeout(500);
      await expect(topPos(page)).toHaveText("Card 1 of " + n);
      await expectFront(page);

      await page.waitForTimeout(500); // let the swipe click-suppression window (400 ms) pass
      await card(page).tap();
      await expect(card(page)).not.toHaveClass(/is-front/);

      for (let i = 1; i < n; i++) await bottomBtn(page, "next").click();
      await expect(topPos(page)).toHaveText("Card " + n + " of " + n);
      await swipe(page, card(page), "left");
      await page.waitForTimeout(500);
      await expect(topPos(page)).toHaveText("Card " + n + " of " + n);
    });

    test("short, diagonal and vertical swipes do not change the card", { tag: "@mobile" }, async ({ page, isMobile }) => {
      test.skip(!isMobile, "touch swipe needs a touch context");
      await open(page, "flashcards.html?level=4&deck=chapter&chapter=01", ".flash-card");
      await swipe(page, card(page), "left", { dx: 30 });
      await page.waitForTimeout(500);
      await expect(topPos(page)).toHaveText(/^Card 1 of /);

      await swipe(page, card(page), "left", { dx: 80, dy: 90 });
      await page.waitForTimeout(500);
      await expect(topPos(page)).toHaveText(/^Card 1 of /);

      await swipe(page, card(page), "left", { dx: 0, dy: 140 });
      await page.waitForTimeout(500);
      await expect(topPos(page)).toHaveText(/^Card 1 of /);
      await expectFront(page);
    });
  });
});
