import { test, expect } from "./helpers.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "data/audio-manifest.json"), "utf8"));

const lesson = (level, chapter) => "lesson.html?level=" + level + "&chapter=" + chapter;
const deck = (level, chapter) => "flashcards.html?level=" + level + "&deck=chapter&chapter=" + chapter;

async function openLesson(page, url) {
  await page.goto(url);
  await expect(page.locator("section.word").first()).toBeVisible();
}

async function openDeck(page, url) {
  await page.goto(url);
  await expect(page.locator(".flash-card")).toBeVisible();
}

function wordCard(page, hanzi) {
  return page.locator("section.word").filter({ has: page.locator(".word-head .hanzi", { hasText: new RegExp("^" + hanzi + "$") }) });
}

async function noOverflow(page) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over, "horizontal overflow").toBeLessThanOrEqual(0);
}

const CREDIT = "Word audio: Audio-CMN (CC BY-SA 4.0, 2015), Chen Wang, Yue Tan, Nicolas Vion, Hugo Pierre Lopez · CC BY-SA 4.0";

test.describe("Headword audio buttons on lesson pages", () => {
  test("matched headwords get a play button and unmatched words get none", async ({ page }) => {
    await openLesson(page, lesson(1, "09"));
    const cards = page.locator("section.word");
    const count = await cards.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      const card = cards.nth(i);
      const hanzi = (await card.locator(".word-head .hanzi").innerText()).trim();
      const pinyin = (await card.locator(".word-head .pinyin").innerText()).trim();
      const expected = manifest.entries[hanzi + "|" + pinyin] || manifest.entries[hanzi] || null;
      const btn = card.locator(".word-head .audio-btn");
      if (expected) {
        await expect(btn, hanzi).toHaveCount(1);
        await expect(btn).toHaveAttribute("data-audio-file", expected);
        await expect(btn).toHaveAttribute("aria-label", "Listen to " + hanzi + " (" + pinyin + ")");
        await expect(btn).toHaveAttribute("aria-pressed", "false");
        await expect(btn.locator("svg.audio-icon")).toHaveCount(1);
        // The button sits right after the headword.
        const next = await card.locator(".word-head .hanzi").evaluate((n) => n.nextElementSibling && n.nextElementSibling.className);
        expect(next).toContain("audio-btn");
      } else {
        await expect(btn, hanzi).toHaveCount(0);
      }
    }
    await expect(wordCard(page, "那儿").locator(".audio-btn")).toHaveCount(0);
    await expect(wordCard(page, "猫").locator(".audio-btn")).toHaveCount(1);
  });
});

const HOMOGRAPHS = [
  { level: 2, chapter: "04", hanzi: "长", pinyin: "cháng", file: "syl-chang2.mp3" },
  { level: 2, chapter: "13", hanzi: "长", pinyin: "zhǎng", file: "syl-zhang3.mp3" },
  { level: 3, chapter: "16", hanzi: "长", pinyin: "zhǎng", file: "syl-zhang3.mp3" },
  { level: 2, chapter: "05", hanzi: "还", pinyin: "hái", file: "syl-hai2.mp3" },
  { level: 3, chapter: "11", hanzi: "还", pinyin: "huán", file: "syl-huan2.mp3" },
  { level: 2, chapter: "12", hanzi: "得", pinyin: "de", file: "w-7684.mp3" },
  { level: 4, chapter: "09", hanzi: "得", pinyin: "dé", file: "syl-de2.mp3" },
  { level: 3, chapter: "03", hanzi: "只", pinyin: "zhǐ", file: "syl-zhi3.mp3" },
  { level: 3, chapter: "18", hanzi: "只", pinyin: "zhī", file: "syl-zhi1.mp3" }
];

test.describe("Homograph readings use their own recordings", () => {
  for (const h of HOMOGRAPHS) {
    test("L" + h.level + " C" + h.chapter + " " + h.hanzi + " (" + h.pinyin + ") plays " + h.file, async ({ page }) => {
      await openLesson(page, lesson(h.level, h.chapter));
      const card = wordCard(page, h.hanzi);
      await expect(card).toHaveCount(1);
      await expect(card.locator(".word-head .pinyin")).toHaveText(h.pinyin);
      await expect(card.locator(".word-head .audio-btn")).toHaveAttribute("data-audio-file", h.file);

      await openDeck(page, deck(h.level, h.chapter));
      const words = await page.evaluate(() => null);
      void words;
      // Step through the chapter deck until the homograph card is shown.
      const position = page.locator(".flash-controls-top .flash-position");
      const total = Number((await position.innerText()).match(/of (\d+)/)[1]);
      let found = false;
      for (let i = 0; i < total; i++) {
        const shown = (await page.locator(".flash-card .flash-hanzi, .flash-card .flash-back .hanzi").first().innerText()).trim();
        if (shown === h.hanzi) { found = true; break; }
        await page.locator('.flash-controls-top [data-action="next"]').click();
      }
      expect(found, h.hanzi + " card in deck").toBe(true);
      await expect(page.locator(".flash-card-top .audio-btn")).toHaveAttribute("data-audio-file", h.file);
    });
  }
});

test.describe("Headword audio on flash cards", () => {
  test("play button is on matched cards in normal and full-screen mode, omitted on unmatched cards, and does not flip", async ({ page }) => {
    await openDeck(page, deck(1, "01"));
    const btn = page.locator(".flash-card-top .audio-btn");
    await expect(btn).toHaveCount(1);
    await expect(page.locator(".flash-card-top .flag-btn")).toHaveCount(1);
    expect(await btn.evaluate((b) => !!b.closest('[role="button"]'))).toBe(false);

    const card = page.locator(".flash-card");
    await expect(card).toHaveClass(/is-front/);
    await btn.click();
    await expect(card).toHaveClass(/is-front/);
    await expect(btn).toHaveAttribute("aria-pressed", "true");

    await page.locator('.flash-controls-top [data-action="fullscreen"]').click();
    await expect(page.locator("body")).toHaveClass(/fc-fullscreen/);
    await expect(page.locator(".flash-card-top .audio-btn")).toBeVisible();
    await page.locator(".flash-card-top .audio-btn").click();
    await expect(page.locator(".flash-card")).toHaveClass(/is-front/);
    // Back face keeps the button (it lives in the top bar, outside the flip area).
    await page.locator('.flash-card').click();
    await expect(page.locator(".flash-card")).toHaveClass(/is-back/);
    await expect(page.locator(".flash-card-top .audio-btn")).toBeVisible();

    // Unmatched: Level 1 Chapter 09 那儿.
    await openDeck(page, deck(1, "09"));
    const pos = page.locator(".flash-controls-top .flash-position");
    const total = Number((await pos.innerText()).match(/of (\d+)/)[1]);
    let found = false;
    for (let i = 0; i < total; i++) {
      const shown = (await page.locator(".flash-card .flash-hanzi").first().innerText()).trim();
      if (shown === "那儿") { found = true; break; }
      await page.locator('.flash-controls-top [data-action="next"]').click();
    }
    expect(found).toBe(true);
    await expect(page.locator(".flash-card-top .audio-btn")).toHaveCount(0);
    await expect(page.locator(".flash-card-top .flag-btn")).toHaveCount(1);
  });

  test("playback requests the MP3 with HTTP 200/206, toggles off, and stops when switching cards", async ({ page }) => {
    const responses = [];
    page.on("response", (res) => { if (res.url().includes("/assets/audio/")) responses.push({ url: res.url(), status: res.status() }); });
    await openLesson(page, lesson(1, "01"));
    const buttons = page.locator("section.word .word-head .audio-btn");
    const first = buttons.nth(0);
    const second = buttons.nth(1);
    const file = await first.getAttribute("data-audio-file");
    await first.click();
    await expect(first).toHaveClass(/is-playing/);
    await expect(first).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => responses.some((r) => r.url.endsWith("/assets/audio/" + file) && (r.status === 200 || r.status === 206))).toBe(true);
    await expect.poll(() => page.evaluate(() => true)).toBe(true);

    // Toggle off.
    await first.click();
    await expect(first).not.toHaveClass(/is-playing/);
    await expect(first).toHaveAttribute("aria-pressed", "false");

    // Switching to another clip stops the previous button.
    await first.click();
    await expect(first).toHaveAttribute("aria-pressed", "true");
    const file2 = await second.getAttribute("data-audio-file");
    await second.click();
    await expect(first).toHaveAttribute("aria-pressed", "false");
    await expect(first).not.toHaveClass(/is-playing/);
    await expect(second).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => responses.some((r) => r.url.endsWith("/assets/audio/" + file2) && (r.status === 200 || r.status === 206))).toBe(true);

    // Flash cards: moving to the next card stops playback.
    await openDeck(page, deck(1, "01"));
    const fb = page.locator(".flash-card-top .audio-btn");
    await fb.click();
    await expect(fb).toHaveAttribute("aria-pressed", "true");
    await page.locator('.flash-controls-top [data-action="next"]').click();
    await expect(page.locator(".audio-btn.is-playing")).toHaveCount(0);
    await expect(page.locator('.audio-btn[aria-pressed="true"]')).toHaveCount(0);
  });
});

test.describe("Audio credit footer", () => {
  for (const url of ["index.html", lesson(1, "01"), deck(1, "01")]) {
    test("footer credit on " + url, { tag: ["@mobile", "@small"] }, async ({ page }) => {
      await page.goto(url);
      const credit = page.locator("footer.site-footer .footer-credit");
      await expect(credit).toBeVisible();
      await expect(credit).toHaveText(CREDIT);
      await expect(credit.locator("a")).toHaveCount(2);
      await expect(credit.locator("a").nth(0)).toHaveAttribute("href", "https://github.com/hugolpz/audio-cmn/");
      await expect(credit.locator("a").nth(1)).toHaveAttribute("href", "https://creativecommons.org/licenses/by-sa/4.0/");
      for (const a of await credit.locator("a").all()) await expect(a).toHaveAttribute("rel", "noopener noreferrer");
      const footerText = await page.locator("footer.site-footer").innerText();
      expect(footerText).not.toMatch(/HSK|汉语水平考试/i);
      const body = await page.content();
      expect(body).not.toMatch(/HSK|汉语水平考试/);
    });
  }
});

test.describe("Audio layout across viewports", () => {
  const sizes = [
    { width: 1280, height: 800 },
    { width: 768, height: 1024 },
    { width: 390, height: 844 },
    { width: 320, height: 568 }
  ];
  for (const size of sizes) {
    test("no horizontal overflow at " + size.width + "x" + size.height, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto("index.html");
      await expect(page.locator("footer .footer-credit")).toBeVisible();
      await noOverflow(page);
      await openLesson(page, lesson(1, "09"));
      await expect(page.locator(".audio-btn").first()).toBeVisible();
      await noOverflow(page);
      await openDeck(page, deck(2, "04"));
      await expect(page.locator(".flash-card-top .audio-btn")).toBeVisible();
      await noOverflow(page);
      await page.locator('.flash-controls-top [data-action="fullscreen"]').click();
      await expect(page.locator("body")).toHaveClass(/fc-fullscreen/);
      await expect(page.locator(".flash-card-top .audio-btn")).toBeVisible();
      await noOverflow(page);
    });
  }
});
