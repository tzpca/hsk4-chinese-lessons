import { test, expect, open, swipe, seedStorage, setPinyin, expectNoHorizontalOverflow, expectNoHskBranding, expectNoIndex } from "./helpers.js";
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

  test.describe("full-screen mode", () => {
    const fsEnter = (page) => page.locator(".flash-controls-top .flash-fs-enter");
    const fsBar = (page) => page.locator(".flash-fs-bar");
    const fsBtn = (page, action) => page.locator('.flash-fs-bar [data-action="' + action + '"]');
    const fsPos = (page) => page.locator(".flash-fs-bar .flash-position");
    const flagBtn = (page) => page.locator(".flash-card-top .flag-btn");
    const L4C1 = "flashcards.html?level=4&deck=chapter&chapter=01";

    async function enterFs(page) {
      await fsEnter(page).click();
      await expect(page.locator("body")).toHaveClass(/fc-fullscreen/);
    }
    async function expectChromeHidden(page) {
      for (const s of [".site-header", ".flash-head", ".deck-chooser", "#flash-chapter", ".flash-controls-top", ".flash-controls-bottom"]) await expect(page.locator(s)).toBeHidden();
      await expect(fsBar(page)).toBeVisible();
    }
    async function expectChromeShown(page) {
      await expect(page.locator("body")).not.toHaveClass(/fc-fullscreen/);
      for (const s of [".site-header", ".flash-head", ".deck-chooser", "#flash-chapter", ".flash-controls-top", ".flash-controls-bottom"]) await expect(page.locator(s)).toBeVisible();
      await expect(fsBar(page)).toBeHidden();
    }
    async function expectInsideViewport(page, locator) {
      const box = await locator.boundingBox();
      expect(box).not.toBeNull();
      const vp = await page.evaluate(() => ({ w: window.innerWidth, h: window.innerHeight }));
      expect(box.x).toBeGreaterThanOrEqual(-1);
      expect(box.y).toBeGreaterThanOrEqual(-1);
      expect(box.x + box.width).toBeLessThanOrEqual(vp.w + 1);
      expect(box.y + box.height).toBeLessThanOrEqual(vp.h + 1);
    }

    // 1
    test("the Full screen button is visible without scrolling at 1280x800, 390x844 and 320x568", { tag: ["@mobile", "@small"] }, async ({ page }) => {
      for (const url of [L4C1, "flashcards.html?level=2&deck=chapter&chapter=01"]) {
        const baseVp = page.viewportSize() || { width: 1280, height: 800 };
        const viewports = baseVp.width === 320 ? [{ width: 320, height: 568 }] : [baseVp];
        for (const vp of viewports) {
          await page.setViewportSize(vp);
          await open(page, url, ".flash-card");
          await page.evaluate(() => window.scrollTo(0, 0));
          const btn = fsEnter(page);
          await expect(btn).toBeVisible();
          await expect(btn).toHaveText("⛶ Full screen");
          const box = await btn.boundingBox();
          expect(box.y, url + " " + vp.width + " top").toBeGreaterThanOrEqual(0);
          expect(box.y + box.height, url + " " + vp.width + "x" + vp.height + " bottom").toBeLessThanOrEqual(vp.height);
          await expectNoHorizontalOverflow(page);
        }
      }
    });

    // 2
    test("entering and exiting with the buttons works for all decks and both levels", async ({ page }) => {
      const first4 = chapterById("01").words[0].hanzi;
      const cases = [
        [L4C1, chapterById("01").words.length],
        ["flashcards.html?level=4&deck=all", levelUniqueWordCount("4")],
        ["flashcards.html?level=2&deck=chapter&chapter=01", chapterById("01", "2").words.length],
        ["flashcards.html?level=2&deck=all", levelUniqueWordCount("2")],
        ["flashcards.html?level=4&deck=flagged", 1]
      ];
      await seedStorage(page, { [FLAGS]: JSON.stringify({ ["4:" + first4]: true }) });
      for (const [url, n] of cases) {
        await open(page, url, ".flash-card");
        await expectChromeShown(page);
        await enterFs(page);
        await expectChromeHidden(page);
        await expect(page.locator("html")).toHaveClass(/fc-fullscreen/);
        await expect(fsBtn(page, "prev")).toHaveText("← Previous");
        await expect(fsPos(page)).toHaveText("Card 1 of " + n);
        await expect(fsBtn(page, "next")).toHaveText("Next →");
        await expect(fsBtn(page, "pinyin")).toHaveText("Pinyin on");
        await expect(page.locator(".flash-fs-exit")).toHaveAttribute("aria-label", "Exit full screen");
        await expect(page.locator(".flash-fs-exit")).toBeVisible();
        await expect(fsBtn(page, "exit-fullscreen")).toBeFocused();
        await expect(flagBtn(page)).toBeVisible();
        await page.locator(".flash-fs-exit").click();
        await expectChromeShown(page);
        await expect(topPos(page)).toHaveText("Card 1 of " + n);
        await expectFront(page);
        await expect(fsEnter(page)).toBeFocused();
      }
    });

    // 3
    test("position and side are kept when entering and leaving full-screen mode", async ({ page }) => {
      const n = chapterById("01").words.length;
      await open(page, L4C1, ".flash-card");
      await topBtn(page, "next").click();
      await topBtn(page, "next").click();
      await flipToBack(page);
      await enterFs(page);
      await expect(fsPos(page)).toHaveText("Card 3 of " + n);
      await expect(card(page)).toHaveClass(/is-back/);
      await page.locator(".flash-fs-exit").click();
      await expectChromeShown(page);
      await expect(topPos(page)).toHaveText("Card 3 of " + n);
      await expect(card(page)).toHaveClass(/is-back/);
    });

    // 4
    test("the pinned bar stays reachable while the back side is scrolled", async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await open(page, L4C1, ".flash-card");
      await enterFs(page);
      await card(page).click();
      await expect(card(page)).toHaveClass(/is-back/);
      const scrolled = await page.evaluate(() => {
        const el = document.querySelector(".flash-card");
        el.scrollTop = el.scrollHeight;
        return { top: el.scrollTop, scrollable: el.scrollHeight > el.clientHeight };
      });
      expect(scrolled.scrollable, "the back side scrolls inside the card").toBe(true);
      expect(scrolled.top).toBeGreaterThan(0);
      for (const action of ["prev", "next", "pinyin", "exit-fullscreen"]) {
        await expectInsideViewport(page, fsBtn(page, action));
        await expect(fsBtn(page, action)).toBeVisible();
      }
      await expectInsideViewport(page, flagBtn(page));
      await fsBtn(page, "next").click();
      await expect(fsPos(page)).toHaveText(/^Card 2 of /);
      await expectFront(page);
      expect(await page.evaluate(() => document.querySelector(".flash-card").scrollTop)).toBe(0);
    });

    // 5
    test("flip, navigation and front reset work inside full-screen mode", async ({ page }) => {
      const n = chapterById("01").words.length;
      await open(page, L4C1, ".flash-card");
      await enterFs(page);
      await expect(fsBtn(page, "prev")).toBeDisabled();
      await card(page).click();
      await expect(card(page)).toHaveClass(/is-back/);
      await card(page).click();
      await expectFront(page);

      await card(page).click();
      await fsBtn(page, "next").click();
      await expect(fsPos(page)).toHaveText("Card 2 of " + n);
      await expectFront(page);
      await fsBtn(page, "prev").click();
      await expect(fsPos(page)).toHaveText("Card 1 of " + n);
      await expectFront(page);

      await card(page).click();
      await card(page).focus();
      await expect(card(page)).toHaveClass(/is-back/);
      await page.keyboard.press("ArrowRight");
      await expect(fsPos(page)).toHaveText("Card 2 of " + n);
      await expectFront(page);
      await page.keyboard.press("ArrowLeft");
      await expect(fsPos(page)).toHaveText("Card 1 of " + n);
      await expectFront(page);

      await card(page).focus();
      await page.keyboard.press("Enter");
      await expect(card(page)).toHaveClass(/is-back/);
      await page.keyboard.press("Space");
      await expectFront(page);

      for (let i = 1; i < n; i++) await fsBtn(page, "next").click();
      await expect(fsPos(page)).toHaveText("Card " + n + " of " + n);
      await expect(fsBtn(page, "next")).toBeDisabled();
      await expectFront(page);
    });

    // 6
    test("Space and Enter on full-screen bar buttons do not flip the card", async ({ page }) => {
      const n = chapterById("01").words.length;
      await open(page, L4C1, ".flash-card");
      await enterFs(page);
      await fsBtn(page, "next").focus();
      await page.keyboard.press("Space");
      await expect(fsPos(page)).toHaveText("Card 2 of " + n);
      await expectFront(page);
      await fsBtn(page, "next").focus();
      await page.keyboard.press("Enter");
      await expect(fsPos(page)).toHaveText("Card 3 of " + n);
      await expectFront(page);

      await page.locator(".flash-fs-exit").focus();
      await page.keyboard.press("Enter");
      await expectChromeShown(page);
      await expect(topPos(page)).toHaveText("Card 3 of " + n);
      await expectFront(page);
    });

    // 7
    test("arrow keys move between cards while a full-screen bar button has focus", async ({ page }) => {
      const n = chapterById("01").words.length;
      await open(page, L4C1, ".flash-card");
      await enterFs(page);
      await fsBtn(page, "next").focus();
      await page.keyboard.press("ArrowRight");
      await expect(fsPos(page)).toHaveText("Card 2 of " + n);
      await expect(fsBtn(page, "next")).toBeFocused();
      await expectFront(page);
      await page.keyboard.press("ArrowLeft");
      await expect(fsPos(page)).toHaveText("Card 1 of " + n);
    });

    // 8
    test("swipes move between cards in full-screen mode and a vertical drag scrolls a long back", { tag: "@mobile" }, async ({ page, isMobile }) => {
      test.skip(!isMobile, "touch swipe needs a touch context");
      await open(page, L4C1, ".flash-card");
      await enterFs(page);
      await card(page).click();
      await expect(card(page)).toHaveClass(/is-back/);
      await swipe(page, card(page), "left");
      await expect(fsPos(page)).toHaveText(/^Card 2 of /);
      await page.waitForTimeout(500);
      await expectFront(page);

      await swipe(page, card(page), "right");
      await expect(fsPos(page)).toHaveText(/^Card 1 of /);
      await page.waitForTimeout(500);
      await expectFront(page);

      await page.waitForTimeout(500);
      await card(page).tap();
      await expect(card(page)).toHaveClass(/is-back/);
      await page.waitForTimeout(500);
      await swipe(page, card(page), "left", { dx: 0, dy: -160, steps: 8, stepDelay: 16 });
      await page.waitForTimeout(500);
      await expect(fsPos(page)).toHaveText(/^Card 1 of /);
      await expect(card(page)).toHaveClass(/is-back/);
      expect(await page.evaluate(() => document.querySelector(".flash-card").scrollTop), "vertical drag scrolls the back").toBeGreaterThan(0);
    });

    // 9
    test("the full-screen Pinyin button shares the header toggle state", async ({ page }) => {
      await open(page, L4C1, ".flash-card");
      await enterFs(page);
      await card(page).click();
      await expect(card(page)).toHaveClass(/is-back/);
      const fsPinyin = fsBtn(page, "pinyin");
      await fsPinyin.click();
      await expect(page.locator("html")).toHaveClass(/pinyin-off/);
      await expect(page.locator(".flash-back .word-head .pinyin")).toBeHidden();
      await expect(fsPinyin).toHaveText("Pinyin off");
      await expect(fsPinyin).toHaveAttribute("aria-pressed", "false");
      expect(await page.evaluate(() => localStorage.getItem("chinese-lessons.pinyin"))).toBe("off");
      await expect(fsPinyin).toBeFocused();

      await page.locator(".flash-fs-exit").click();
      await expectChromeShown(page);
      await expect(page.locator("#pinyin-toggle")).toHaveText("Pinyin off");

      await setPinyin(page, "on");
      await enterFs(page);
      await expect(fsPinyin).toHaveText("Pinyin on");
      await expect(fsPinyin).toHaveAttribute("aria-pressed", "true");
      await page.locator(".flash-fs-exit").click();

      await setPinyin(page, "off");
      await enterFs(page);
      await expect(fsPinyin).toHaveText("Pinyin off");
      await expect(fsPinyin).toHaveAttribute("aria-pressed", "false");
    });

    // 10
    test("a flag set in full-screen mode persists across moves, exit, re-entry and reload", async ({ page }) => {
      const first = chapterById("01").words[0].hanzi;
      await open(page, L4C1, ".flash-card");
      await enterFs(page);
      await flagBtn(page).click();
      await expect(flagBtn(page)).toHaveText("★ Flagged for review");
      expect(await flags(page)).toEqual({ ["4:" + first]: true });
      await fsBtn(page, "next").click();
      await fsBtn(page, "prev").click();
      await expect(flagBtn(page)).toHaveText("★ Flagged for review");
      await page.locator(".flash-fs-exit").click();
      await expectChromeShown(page);
      await expect(flagBtn(page)).toHaveText("★ Flagged for review");
      await enterFs(page);
      await expect(flagBtn(page)).toHaveText("★ Flagged for review");
      await page.reload();
      await expect(card(page)).toBeVisible();
      await expect(flagBtn(page)).toHaveText("★ Flagged for review");
      expect(await flags(page)).toEqual({ ["4:" + first]: true });
    });

    // 11
    test("unflagging the last card of the flagged deck leaves full-screen mode", async ({ page }) => {
      const words = chapterById("01").words;
      await seedStorage(page, { [FLAGS]: JSON.stringify({ ["4:" + words[0].hanzi]: true, ["4:" + words[1].hanzi]: true }) });
      await open(page, "flashcards.html?level=4&deck=flagged", ".flash-card");
      await enterFs(page);
      await expect(fsPos(page)).toHaveText("Card 1 of 2");
      await flagBtn(page).click();
      await expect(fsPos(page)).toHaveText("Card 1 of 1");
      await expectFront(page);
      await expect(page.locator("body")).toHaveClass(/fc-fullscreen/);
      await flagBtn(page).click();
      await expect(page.locator("body")).not.toHaveClass(/fc-fullscreen/);
      await expect(page.locator("html")).not.toHaveClass(/fc-fullscreen/);
      await expect(page.locator(".status-message")).toContainText("No flagged words in Level 4 yet.");
      await expect(page.locator(".deck-chooser")).toBeVisible();
      await expect(page.locator(".flash-fs-enter")).toHaveCount(0);
      expect(await page.evaluate(() => document.fullscreenElement)).toBeNull();
    });

    // 12
    test("Escape leaves full-screen mode and returns focus to the Full screen button", async ({ page }) => {
      await open(page, L4C1, ".flash-card");
      await enterFs(page);
      await expectChromeHidden(page);
      await page.keyboard.press("Escape");
      await expectChromeShown(page);
      await expect(page.locator("html")).not.toHaveClass(/fc-fullscreen/);
      await expect(fsEnter(page)).toBeFocused();
      expect(await page.evaluate(() => document.fullscreenElement)).toBeNull();
    });

    // 13
    test("leaving native fullscreen ends full-screen mode", async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop-1280", "native fullscreen is checked on desktop");
      await open(page, L4C1, ".flash-card");
      await enterFs(page);
      await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
      await page.evaluate(() => document.exitFullscreen());
      await expectChromeShown(page);
      await expect(fsEnter(page)).toBeFocused();
    });

    test("a rejected native fullscreen request still opens the overlay", async ({ page }) => {
      await page.addInitScript(() => {
        Element.prototype.requestFullscreen = function () { return Promise.reject(new TypeError("denied")); };
      });
      await open(page, L4C1, ".flash-card");
      await enterFs(page);
      await page.waitForTimeout(200);
      await expectChromeHidden(page);
      expect(await page.evaluate(() => document.fullscreenElement)).toBeNull();
      await page.locator(".flash-fs-exit").click();
      await expectChromeShown(page);
    });

    test("without the Fullscreen API the overlay still opens and closes", async ({ page }) => {
      await page.addInitScript(() => {
        Element.prototype.requestFullscreen = undefined;
        Element.prototype.webkitRequestFullscreen = undefined;
      });
      await open(page, L4C1, ".flash-card");
      await enterFs(page);
      await expectChromeHidden(page);
      await fsBtn(page, "next").click();
      await expect(fsPos(page)).toHaveText(/^Card 2 of /);
      await page.keyboard.press("Escape");
      await expectChromeShown(page);
      await expect(topPos(page)).toHaveText(/^Card 2 of /);
    });

    // 14
    test("empty decks and missing chapters show no Full screen button", async ({ page }) => {
      await open(page, "flashcards.html?level=4&deck=flagged", ".status-message");
      await expect(page.locator(".flash-fs-enter")).toHaveCount(0);
      await expect(fsBar(page)).toHaveCount(0);
      await open(page, "flashcards.html?level=4&deck=chapter&chapter=99", ".status-message");
      await expect(page.locator(".status-message")).toContainText("Chapter not found.");
      await expect(page.locator(".flash-fs-enter")).toHaveCount(0);
      await expect(fsBar(page)).toHaveCount(0);
    });

    // 15
    test("full-screen mode fits the viewport without overflow or branding", { tag: ["@mobile", "@small"] }, async ({ page }) => {
      test.setTimeout(120_000);
      for (const level of ["4", "2"]) {
        const url = "flashcards.html?level=" + level + "&deck=all";
        const baseVp = page.viewportSize() || { width: 1280, height: 800 };
        const viewports = baseVp.width === 320 ? [{ width: 320, height: 568 }] : [baseVp];
        for (const vp of viewports) {
          await page.setViewportSize(vp);
          await open(page, url, ".flash-card");
          const before = await page.evaluate(() => getComputedStyle(document.body).overflow);
          await enterFs(page);
          const n = levelUniqueWordCount(level);
          for (const which of ["first", "last"]) {
            if (which === "last") {
              await fsBtn(page, "next").focus();
              for (let i = 1; i < n; i++) await page.keyboard.press("ArrowRight");
              await expect(fsPos(page)).toHaveText("Card " + n + " of " + n);
            }
            for (const side of ["front", "back"]) {
              if (side === "back") {
                await card(page).click();
                await expect(card(page)).toHaveClass(/is-back/);
              }
              const label = "level " + level + " " + vp.width + "x" + vp.height + " " + which + " " + side;
              await expectNoHorizontalOverflow(page);
              const box = await page.locator("#flash-stage").boundingBox();
              expect(Math.abs(box.x), label + " stage x").toBeLessThanOrEqual(1);
              expect(Math.abs(box.y), label + " stage y").toBeLessThanOrEqual(1);
              expect(Math.abs(box.width - vp.width), label + " stage width").toBeLessThanOrEqual(1);
              expect(Math.abs(box.height - vp.height), label + " stage height").toBeLessThanOrEqual(1);
              for (const action of ["prev", "next", "pinyin", "exit-fullscreen"]) {
                const b = await fsBtn(page, action).boundingBox();
                expect(b.x, label + " " + action).toBeGreaterThanOrEqual(-1);
                expect(b.x + b.width, label + " " + action).toBeLessThanOrEqual(vp.width + 1);
              }
              await expectNoHskBranding(page);
              await expectNoIndex(page);
              expect(await page.evaluate(() => getComputedStyle(document.body).overflow), label + " scroll lock").toBe("hidden");
              // The white card area extends flush to the bottom of the viewport.
              const area = await page.locator(".flash-card-area").boundingBox();
              expect(Math.abs((area.y + area.height) - vp.height), label + " card area flush bottom").toBeLessThanOrEqual(1);
              const cardBox = await card(page).boundingBox();
              expect(Math.abs((cardBox.y + cardBox.height) - vp.height), label + " card flush bottom").toBeLessThanOrEqual(1);
              if (side === "front") {
                // The front content stays vertically centered in the card.
                const hz = await page.locator(".flash-front .flash-hanzi").boundingBox();
                const hint = await page.locator(".flash-front .flash-hint").boundingBox();
                const contentMid = (hz.y + hint.y + hint.height) / 2;
                expect(Math.abs(contentMid - (cardBox.y + cardBox.height / 2)), label + " front centered").toBeLessThanOrEqual(cardBox.height * 0.08);
              } else {
                // The back scrolls inside the card, not the page.
                const scroll = await page.evaluate(() => {
                  const el = document.querySelector(".flash-card");
                  const before = el.scrollTop;
                  el.scrollTop = el.scrollHeight;
                  const after = el.scrollTop;
                  el.scrollTop = before;
                  return { scrollable: el.scrollHeight > el.clientHeight, after, overflowY: getComputedStyle(el).overflowY, win: window.scrollY };
                });
                expect(scroll.overflowY, label + " back overflow").toBe("auto");
                if (scroll.scrollable) expect(scroll.after, label + " back scrolls").toBeGreaterThan(0);
                expect(scroll.win, label + " page stays put").toBe(0);
              }
            }
            await card(page).click();
            await expectFront(page);
          }
          await page.locator(".flash-fs-exit").click();
          await expectChromeShown(page);
          expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).toBe(before);
        }
      }
    });
  });
});
