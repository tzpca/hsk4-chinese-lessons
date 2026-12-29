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
  test("matched headwords get a native play button and unmatched words get a device-voice button", async ({ page }) => {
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
        await expect(btn).toHaveAttribute("data-audio-source", "native");
        await expect(btn).toHaveAttribute("title", "Play native recording");
        await expect(btn).toHaveAttribute("aria-label", "Play native recording: " + hanzi + " (" + pinyin + ")");
        await expect(btn).toHaveAttribute("aria-pressed", "false");
        await expect(btn.locator("svg.audio-icon")).toHaveCount(1);
        // The button sits right after the headword.
        const next = await card.locator(".word-head .hanzi").evaluate((n) => n.nextElementSibling && n.nextElementSibling.className);
        expect(next).toContain("audio-btn");
      } else {
        await expect(btn, hanzi).toHaveCount(1);
        await expect(btn).toHaveAttribute("data-audio-source", "tts");
        await expect(btn).toHaveAttribute("title", "Play device voice");
        await expect(btn).toHaveAttribute("aria-label", "Play device voice: " + hanzi + " (" + pinyin + ")");
        await expect(btn).not.toHaveAttribute("data-audio-file", /.*/);
      }
    }
    await expect(wordCard(page, "那儿").locator(".word-head .audio-btn")).toHaveAttribute("data-audio-source", "tts");
    await expect(wordCard(page, "猫").locator(".word-head .audio-btn")).toHaveCount(1);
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
  test("play buttons use native or device voice in normal and full-screen mode and do not flip", async ({ page }) => {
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
    const fallback = page.locator(".flash-card-top .audio-btn");
    await expect(fallback).toHaveCount(1);
    await expect(fallback).toHaveAttribute("data-audio-source", "tts");
    await expect(fallback).toHaveAttribute("title", "Play device voice");
    await expect(fallback).toHaveAttribute("aria-label", "Play device voice: 那儿 (nàr)");
    await expect(page.locator(".flash-card-top .flag-btn")).toHaveCount(1);

    for (const fullscreen of [false, true]) {
      if (fullscreen) {
        await page.locator('.flash-controls-top [data-action="fullscreen"]').click();
        await expect(page.locator("body")).toHaveClass(/fc-fullscreen/);
      }
      const fb = page.locator(".flash-card-top .audio-btn");
      await expect(fb).toBeVisible();
      await expect(page.locator('.flash-card .audio-btn, [role="button"] .audio-btn')).toHaveCount(0);
      await page.locator(".flash-card").click();
      await expect(page.locator(".flash-card")).toHaveClass(/is-back/);
      await fb.click();
      await expect(page.locator(".flash-card")).toHaveClass(/is-back/);
      await expect(fb).toHaveAttribute("aria-pressed", "true");
      await fb.click();
      await expect(fb).toHaveAttribute("aria-pressed", "false");
      await page.locator(".flash-card").click();
      await expect(page.locator(".flash-card")).toHaveClass(/is-front/);
      await fb.click();
      await expect(page.locator(".flash-card")).toHaveClass(/is-front/);
      await fb.click();
    }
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

// Deterministic speech synthesis and a record of every Audio element.
async function mockSpeech(page) {
  await page.addInitScript(() => {
    const listeners = [];
    const state = {
      spoken: [],
      cancels: 0,
      speaking: false,
      current: null,
      audio: [],
      voices: [
        { lang: "en-US", name: "English" },
        { lang: "zh-TW", name: "Taiwan" },
        { lang: "zh-Hans", name: "Hans" }
      ]
    };
    window.__speech = state;
    class Utterance {
      constructor(text) {
        this.text = text;
        this.lang = "";
        this.rate = 1;
        this.voice = null;
        this.onend = null;
        this.onerror = null;
      }
    }
    const synth = {
      getVoices: () => state.voices,
      addEventListener: (name, fn) => { if (name === "voiceschanged") listeners.push(fn); },
      removeEventListener: () => {},
      speak: (u) => {
        state.spoken.push({ text: u.text, lang: u.lang, rate: u.rate, voice: u.voice ? u.voice.name : null });
        state.current = u;
        state.previous = state.last;
        state.last = u;
        state.speaking = true;
      },
      cancel: () => {
        state.cancels++;
        if (state.current) {
          const u = state.current;
          state.current = null;
          // Browsers may report cancellation asynchronously.
          setTimeout(() => { if (u.onerror) u.onerror({ error: "canceled" }); }, 0);
        }
        state.speaking = false;
      }
    };
    state.changeVoices = (voices) => {
      state.voices = voices;
      listeners.forEach((fn) => fn());
    };
    Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: Utterance, configurable: true });
    const NativeAudio = window.Audio;
    window.Audio = function (...args) {
      const a = new NativeAudio(...args);
      state.audio.push(a);
      return a;
    };
    window.Audio.prototype = NativeAudio.prototype;
  });
}

test.beforeEach(async ({ page }) => { await mockSpeech(page); });

const spoken = (page) => page.evaluate(() => window.__speech.spoken);
const audioState = (page) => page.evaluate(() => {
  const a = window.__speech.audio[0];
  return a ? { paused: a.paused, currentTime: a.currentTime, rate: a.playbackRate } : null;
});

test.describe("Audio Phase 2: device voice and speed", () => {
  test("device voice speaks unmatched headwords, toggles off, and prefers the best Chinese voice", async ({ page }) => {
    await openLesson(page, lesson(1, "09"));
    const btn = wordCard(page, "那儿").locator(".word-head .audio-btn");
    await btn.click();
    await expect(btn).toHaveClass(/is-playing/);
    await expect(btn).toHaveAttribute("aria-pressed", "true");
    expect((await spoken(page)).at(-1)).toEqual({ text: "那儿", lang: "zh-CN", rate: 1, voice: "Hans" });
    await btn.click();
    await expect(btn).not.toHaveClass(/is-playing/);
    await expect(btn).toHaveAttribute("aria-pressed", "false");
    expect(await page.evaluate(() => window.__speech.speaking)).toBe(false);

    await page.evaluate(() => window.__speech.changeVoices([
      { lang: "zh-TW", name: "Taiwan" },
      { lang: "zh_CN", name: "Mainland" }
    ]));
    await btn.click();
    expect((await spoken(page)).at(-1).voice).toBe("Mainland");
    await page.evaluate(() => window.__speech.current.onend());
    await expect(btn).toHaveAttribute("aria-pressed", "false");

    await btn.click();
    await page.evaluate(() => window.__speech.current.onerror({ error: "synthesis-failed" }));
    await expect(btn).toHaveAttribute("aria-pressed", "false");

    await page.evaluate(() => window.__speech.changeVoices([{ lang: "zh-TW", name: "Taiwan" }]));
    await btn.click();
    expect((await spoken(page)).at(-1)).toMatchObject({ lang: "zh-CN", voice: "Taiwan" });
  });

  test("without speech synthesis, native buttons remain and all device-voice buttons are omitted", async ({ page }) => {
    // Registered after the default mock, so this one runs last.
    await page.addInitScript(() => {
      Object.defineProperty(window, "speechSynthesis", { value: undefined, configurable: true });
    });
    await openLesson(page, lesson(1, "09"));
    await expect(wordCard(page, "猫").locator(".word-head .audio-btn")).toHaveAttribute("data-audio-source", "native");
    await expect(wordCard(page, "那儿").locator(".word-head .audio-btn")).toHaveCount(0);
    await expect(page.locator('[data-audio-source="tts"]')).toHaveCount(0);
    expect(await page.evaluate(() => window.ChineseAudio.hasTts())).toBe(false);

    await openLesson(page, lesson(4, "01"));
    await expect(page.locator("#dialogues .dialogue-line").first()).toBeVisible();
    expect(await page.locator('section.word .word-head .audio-btn[data-audio-source="native"]').count()).toBeGreaterThan(0);
    await expect(page.locator('[data-audio-source="tts"]')).toHaveCount(0);

    await openDeck(page, deck(1, "01"));
    await expect(page.locator(".flash-card-top .audio-btn")).toHaveAttribute("data-audio-source", "native");
    await openDeck(page, deck(1, "09"));
    for (let i = 0; i < 20; i++) {
      if ((await page.locator(".flash-card .flash-hanzi").innerText()).trim() === "那儿") break;
      await page.locator('.flash-controls-top [data-action="next"]').click();
    }
    await expect(page.locator(".flash-card .flash-hanzi")).toHaveText("那儿");
    await expect(page.locator(".audio-btn")).toHaveCount(0);
  });

  test("example sentences and dialogue lines play without the speaker prefix, and word popovers still work", async ({ page }) => {
    await openLesson(page, lesson(4, "01"));
    await expect(page.locator("html")).toHaveAttribute("data-popovers", "ready");
    const examples = page.locator("section.word .example");
    const exampleCount = await examples.count();
    expect(exampleCount).toBeGreaterThan(0);
    await expect(page.locator('section.word .example .example-zh-row > .audio-btn.audio-btn-sm[data-audio-source="tts"]')).toHaveCount(exampleCount);
    const ex = examples.first();
    const exText = (await ex.locator(".zh").textContent()).trim();
    const exBtn = ex.locator(".audio-btn");
    await expect(exBtn).toHaveAttribute("aria-label", "Play device voice: " + exText);
    await exBtn.click();
    expect((await spoken(page)).at(-1)).toMatchObject({ text: exText, lang: "zh-CN", rate: 1 });

    const lines = page.locator("#dialogues .dialogue-line");
    const lineCount = await lines.count();
    expect(lineCount).toBeGreaterThan(0);
    await expect(page.locator('#dialogues .dialogue-line .dialogue-zh-row > .audio-btn[data-audio-source="tts"]')).toHaveCount(lineCount);
    await expect(page.locator(".zh .audio-btn")).toHaveCount(0);
    for (let i = 0; i < lineCount; i++) {
      const line = lines.nth(i);
      const full = (await line.locator("p.zh").textContent()).trim();
      const expected = full.slice(full.search(/[：:]/) + 1).trim();
      await expect(line.locator(".audio-btn")).toHaveAttribute("aria-label", "Play device voice: " + expected);
    }
    await lines.first().locator(".audio-btn").click();
    expect((await spoken(page)).at(-1).text).toBe("你们俩是怎么认识的？");

    const nativeIcon = await page.locator('.audio-btn[data-audio-source="native"] svg').first().evaluate((n) => new XMLSerializer().serializeToString(n));
    const ttsIcon = await exBtn.locator("svg").evaluate((n) => new XMLSerializer().serializeToString(n));
    expect(ttsIcon).toBe(nativeIcon);

    for (const sel of ["section.word .example .zh .word-ref", "#dialogues .dialogue-line p.zh .word-ref"]) {
      await page.evaluate(() => window.ChineseAudio.stop());
      const ref = page.locator(sel).first();
      await expect(ref).toBeVisible();
      await ref.click();
      await expect(page.locator(".word-popover")).toBeVisible();
      await page.keyboard.press("Escape");
    }
  });

  test("speed toggle defaults to 1×, persists 0.75× across reloads, and applies to both audio sources", async ({ page }) => {
    await openLesson(page, lesson(1, "09"));
    const speed = page.locator(".site-header #speed-toggle");
    await expect(speed).toBeVisible();
    await expect(speed).toHaveText("1×");
    await expect(speed).toHaveAttribute("aria-pressed", "false");
    await expect(speed).toHaveAttribute("aria-label", "Playback speed 1× — switch to 0.75×");

    const native = wordCard(page, "猫").locator(".word-head .audio-btn");
    await native.evaluate((b) => b.click());
    await expect(native).toHaveAttribute("aria-pressed", "true");
    expect((await audioState(page)).rate).toBe(1);
    await speed.evaluate((b) => b.click());
    await expect(speed).toHaveText("0.75×");
    await expect(speed).toHaveAttribute("aria-pressed", "true");
    await expect(speed).toHaveAttribute("aria-label", "Playback speed 0.75× — switch to 1×");
    expect((await audioState(page)).rate).toBe(0.75);
    expect(await page.evaluate(() => localStorage.getItem("chinese-lessons.audio-rate"))).toBe("0.75");

    await page.reload();
    await expect(page.locator("section.word").first()).toBeVisible();
    await expect(speed).toHaveText("0.75×");
    await expect(speed).toHaveAttribute("aria-pressed", "true");
    await native.click();
    await expect(native).toHaveAttribute("aria-pressed", "true");
    expect((await audioState(page)).rate).toBe(0.75);
    await wordCard(page, "那儿").locator(".word-head .audio-btn").click();
    expect((await spoken(page)).at(-1).rate).toBe(0.75);
    await page.locator("section.word .example .audio-btn").first().click();
    expect((await spoken(page)).at(-1).rate).toBe(0.75);

    await openDeck(page, deck(1, "01"));
    await expect(speed).toHaveText("0.75×");
    await page.locator('.flash-controls-top [data-action="fullscreen"]').click();
    const fsSpeed = page.locator(".flash-fs-bar .speed-toggle.flash-fs-speed");
    await expect(fsSpeed).toBeVisible();
    await expect(fsSpeed).toHaveText("0.75×");
    await expect(fsSpeed).toHaveAttribute("aria-pressed", "true");
    await fsSpeed.click();
    await expect(fsSpeed).toHaveText("1×");
    await expect(fsSpeed).toHaveAttribute("aria-pressed", "false");
    await expect(speed).toHaveText("1×");
    await fsSpeed.click();
    await expect(fsSpeed).toHaveText("0.75×");
    await page.locator(".flash-card-top .audio-btn").click();
    expect((await audioState(page)).rate).toBe(0.75);

    await page.locator('.flash-fs-bar [data-action="next"]').click();
    await expect(page.locator(".flash-fs-bar .flash-fs-speed")).toHaveText("0.75×");
    await page.locator('.flash-fs-bar [data-action="exit-fullscreen"]').click();
    await page.reload();
    await expect(page.locator(".flash-card")).toBeVisible();
    await expect(speed).toHaveText("0.75×");
    await speed.click();
    await expect(speed).toHaveText("1×");
    expect(await page.evaluate(() => localStorage.getItem("chinese-lessons.audio-rate"))).toBe("1");
  });

  test("starting native audio cancels device voice, and starting device voice stops native audio", async ({ page }) => {
    await openLesson(page, lesson(1, "09"));
    const native = wordCard(page, "猫").locator(".word-head .audio-btn");
    const tts = wordCard(page, "那儿").locator(".word-head .audio-btn");
    const sentence = page.locator("section.word .example .audio-btn").first();

    await tts.click();
    await expect(tts).toHaveAttribute("aria-pressed", "true");
    const before = await page.evaluate(() => window.__speech.cancels);
    await native.click();
    expect(await page.evaluate(() => window.__speech.cancels)).toBeGreaterThan(before);
    expect(await page.evaluate(() => window.__speech.speaking)).toBe(false);
    await expect(tts).toHaveAttribute("aria-pressed", "false");
    await expect(native).toHaveAttribute("aria-pressed", "true");

    await expect.poll(async () => (await audioState(page)).paused).toBe(false);
    await sentence.click();
    await expect(sentence).toHaveAttribute("aria-pressed", "true");
    await expect(native).toHaveAttribute("aria-pressed", "false");
    const stopped = await audioState(page);
    expect(stopped.paused).toBe(true);
    expect(stopped.currentTime).toBe(0);

    // Delayed events from the cancelled utterance must not clear the new one.
    await tts.click();
    await page.evaluate(() => {
      const prev = window.__speech.previous;
      if (prev && prev.onend) prev.onend();
    });
    await expect(tts).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".audio-btn.is-playing")).toHaveCount(1);

    await openDeck(page, deck(1, "09"));
    for (let i = 0; i < 20; i++) {
      if ((await page.locator(".flash-card .flash-hanzi").innerText()).trim() === "那儿") break;
      await page.locator('.flash-controls-top [data-action="next"]').click();
    }
    await page.locator(".flash-card-top .audio-btn").click();
    expect(await page.evaluate(() => window.__speech.speaking)).toBe(true);
    await page.locator('.flash-controls-top [data-action="next"]').click();
    expect(await page.evaluate(() => window.__speech.speaking)).toBe(false);
    await expect(page.locator(".audio-btn.is-playing")).toHaveCount(0);
  });

  for (const size of [{ width: 1280, height: 800 }, { width: 390, height: 844 }, { width: 320, height: 640 }]) {
    test("device-voice buttons and speed controls fit at " + size.width + "x" + size.height, async ({ page }) => {
      await page.setViewportSize(size);
      await openLesson(page, lesson(4, "01"));
      await expect(page.locator("#speed-toggle")).toBeVisible();
      await page.locator("#speed-toggle").click();
      await noOverflow(page);
      const headerOk = await page.locator(".site-header").evaluate((h) =>
        Array.from(h.querySelectorAll("a, button")).filter((e) => e.getClientRects().length).every((e) => {
          const r = e.getBoundingClientRect();
          return r.left >= 0 && r.right <= document.documentElement.clientWidth + 0.5;
        }));
      expect(headerOk).toBe(true);
      await openLesson(page, lesson(1, "09"));
      await noOverflow(page);

      await openDeck(page, deck(1, "09"));
      await expect(page.locator("#speed-toggle")).toBeVisible();
      await noOverflow(page);
      await page.locator('.flash-controls-top [data-action="fullscreen"]').click();
      const fsSpeed = page.locator(".flash-fs-speed");
      await expect(fsSpeed).toBeVisible();
      const inside = await fsSpeed.evaluate((e) => {
        const r = e.getBoundingClientRect();
        return r.left >= 0 && r.right <= document.documentElement.clientWidth + 0.5;
      });
      expect(inside).toBe(true);
      await noOverflow(page);
    });
  }
});
