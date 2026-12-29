import { test, expect } from "./helpers.js";
import fs from "node:fs";

const index = JSON.parse(fs.readFileSync(new URL("../data/search-index.json", import.meta.url), "utf8"));
const find = (hanzi) => index.items.find((w) => w.hanzi === hanzi);
const LESSON = "lesson.html?level=1&chapter=01";
const FLASH = "flashcards.html?level=1&deck=chapter&chapter=01";

async function load(page, url) {
  await page.goto(url);
  if (url.startsWith("lesson")) await expect(page.locator("section.word").first()).toBeVisible();
  else if (url.startsWith("flashcards")) await expect(page.locator(".flash-card")).toBeVisible();
  else await expect(page.locator("#chapter-list .chapter-card").first()).toBeVisible();
}

async function openSearch(page, url) {
  await load(page, url);
  if (!url.startsWith("index")) {
    await page.locator("#search-toggle").click();
    const dialog = page.getByRole("dialog", { name: "Search vocabulary" });
    await expect(dialog).toBeVisible();
    return dialog;
  }
  const section = page.locator("#search-section");
  await section.locator(".search-input").focus();
  return section;
}

async function query(scope, text) {
  await scope.locator(".search-input").fill(text);
  await expect(scope.locator(".search-status")).not.toHaveText("Searching…");
  await expect(scope.locator(".search-status")).toHaveText(/match|No matching words found/);
}

const words = (scope) => scope.locator(".search-result-hanzi").allTextContents();

function result(scope, hanzi) {
  return scope.locator(".search-result-item").filter({
    has: scope.page().locator(".search-result-hanzi").getByText(hanzi, { exact: true })
  }).first();
}

async function noOverflow(page) {
  const over = await page.evaluate(() => {
    const doc = document.documentElement;
    let max = doc.scrollWidth - doc.clientWidth;
    for (const el of document.querySelectorAll(".site-header a, .site-header button, .search-dialog, .search-section, .search-result-item")) {
      if (!el.getClientRects().length) continue;
      const r = el.getBoundingClientRect();
      max = Math.max(max, r.right - doc.clientWidth, -r.left);
    }
    return max;
  });
  expect(over, "horizontal overflow").toBeLessThanOrEqual(0.5);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const state = { spoken: [], audio: [] };
    window.__searchAudio = state;
    class Utterance {
      constructor(text) { this.text = text; this.lang = ""; this.rate = 1; }
    }
    const synth = {
      getVoices: () => [{ lang: "zh-CN", name: "Chinese" }],
      addEventListener: () => {},
      speak: (u) => { state.spoken.push({ text: u.text, rate: u.rate, lang: u.lang }); state.current = u; },
      cancel: () => { state.current = null; }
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
});

test.describe("Global search loading", () => {
  for (const url of ["index.html", LESSON, FLASH]) {
    test("loads the search index lazily and only once on " + url, async ({ page }) => {
      let searches = 0;
      let audio = 0;
      page.on("request", (req) => {
        if (req.url().includes("/data/search-index.json")) searches++;
        if (req.url().includes("/data/audio-manifest.json")) audio++;
      });
      await load(page, url);
      await page.waitForLoadState("networkidle");
      expect(searches).toBe(0);
      if (url === "index.html") expect(audio).toBe(0);

      let scope;
      if (url === "index.html") {
        scope = page.locator("#search-section");
        await expect(scope.locator(".search-output")).toBeHidden();
        await scope.locator(".search-input").focus();
      } else {
        await page.locator("#search-toggle").click();
        scope = page.getByRole("dialog", { name: "Search vocabulary" });
        await expect(scope.locator(".search-input")).toBeFocused();
      }
      await expect.poll(() => searches).toBe(1);
      await expect.poll(() => audio).toBe(1);
      await query(scope, "你");
      await query(scope, "好");
      await scope.locator(".search-input").blur();
      await scope.locator(".search-input").focus();
      if (url !== "index.html") {
        await page.keyboard.press("Escape");
        await page.locator("#search-toggle").click();
      }
      expect(searches).toBe(1);
    });
  }
});

test.describe("Global search matching", () => {
  test("matches hanzi, ranks exact matches first, and clears", async ({ page }) => {
    const s = await openSearch(page, "index.html");
    await query(s, "你");
    const list = await words(s);
    expect(list[0]).toBe("你");
    expect(list.slice(1).some((w) => w.length > 1 && w.includes("你"))).toBe(true);
    const first = s.locator(".search-result-item").first();
    await expect(first.locator(".search-result-pinyin")).toHaveText("nǐ");
    await expect(first.locator(".search-result-meaning")).toHaveText("you (singular)");
    await expect(first.locator(".search-result-badge")).toHaveText("Level 1 · Ch 01");

    // Exact match comes before prefix matches, which come before other substrings.
    await query(s, "去");
    const qu = await words(s);
    expect(qu[0]).toBe("去");
    expect(qu).toContain("去年");
    expect(qu).toContain("过去");
    expect(qu.indexOf("去年")).toBeLessThan(qu.indexOf("过去"));

    await query(s, "女");
    expect(await words(s)).toContain("女儿");

    await query(s, "时间");
    await expect(s.locator(".search-result-hanzi").first()).toHaveText("时间");

    await query(s, "zzzzqqq");
    await expect(s.locator(".search-status")).toHaveText("No matching words found");
    await expect(s.locator(".search-result-item")).toHaveCount(0);

    await s.locator(".search-clear").click();
    await expect(s.locator(".search-input")).toHaveValue("");
    await expect(s.locator(".search-input")).toBeFocused();
    await expect(s.locator(".search-output")).toBeHidden();
  });

  test("matches toned, plain, spaced, numbered and ü variants of pinyin", async ({ page }) => {
    const s = await openSearch(page, "index.html");
    for (const q of ["shíjiān", "shijian", "shi jian", "shi2jian1", "shi2 jian1", "SHIJIAN"]) {
      await s.locator(".search-input").fill(q);
      await expect(s.locator(".search-result-hanzi").first(), q).toHaveText("时间");
    }
    for (const q of ["nǚ'ér", "nver", "nv'er", "nüer", "nü'er", "nuer", "nv3er2", "nu3er2"]) {
      await s.locator(".search-input").fill(q);
      await expect(s.locator(".search-result-hanzi").first(), q).toHaveText("女儿");
    }
    await query(s, "cháng");
    expect(await words(s)).toContain("长");
    const chang = await s.locator('.search-result-item').evaluateAll((rows) =>
      rows.map((r) => [r.querySelector(".search-result-hanzi").textContent, r.querySelector(".search-result-pinyin").textContent]));
    expect(chang.filter(([h]) => h === "长").every(([, p]) => p === "cháng")).toBe(true);
  });

  test("matches English words and substrings and limits results to 50", async ({ page }) => {
    const s = await openSearch(page, "index.html");
    await query(s, "daughter");
    await expect(s.locator(".search-result-hanzi").first()).toHaveText("女儿");

    await query(s, "daught");
    expect(await words(s)).toContain("女儿");

    // Whole-word English matches are shown before matches inside other words.
    await query(s, "cat");
    const cat = await s.locator(".search-result-item").evaluateAll((rows) => rows.map((r) => ({
      hanzi: r.querySelector(".search-result-hanzi").textContent,
      meaning: r.querySelector(".search-result-meaning").textContent
    })));
    expect(cat.some((r) => r.hanzi === "猫")).toBe(true);
    const whole = /\bcat\b/i;
    const isWhole = cat.map((r) => whole.test(r.meaning));
    expect(isWhole[0]).toBe(true);
    expect(cat[0].hanzi).toBe("猫");
    const firstPartial = isWhole.indexOf(false);
    if (firstPartial !== -1) expect(isWhole.slice(firstPartial).some(Boolean)).toBe(false);

    await query(s, "to");
    await expect(s.locator(".search-result-item")).toHaveCount(50);
    await expect(s.locator(".search-status")).toHaveText(/^Showing 50 of \d+ matches$/);

    // Equal ranks keep level, chapter and word order.
    await query(s, "prep");
    expect(await words(s)).toContain("在");
  });

  test("filters results by level", async ({ page }) => {
    const s = await openSearch(page, "index.html");
    await query(s, "the");
    const all = s.locator('.search-filter[data-level="all"]');
    await expect(all).toHaveAttribute("aria-pressed", "true");
    for (const level of ["1", "2", "3", "4"]) {
      const pill = s.locator('.search-filter[data-level="' + level + '"]');
      await expect(pill).toHaveText("L" + level);
      await pill.click();
      await expect(pill).toHaveAttribute("aria-pressed", "true");
      await expect(all).toHaveAttribute("aria-pressed", "false");
      await expect.poll(async () => {
        const levels = await s.locator(".search-result-item").evaluateAll((rows) => rows.map((r) => r.getAttribute("data-level")));
        return levels.length > 0 && levels.every((l) => l === level);
      }).toBe(true);
      await expect(s.locator(".search-result-badge").first()).toHaveText(new RegExp("^Level " + level + " · Ch "));
    }
    await all.click();
    await expect(all).toHaveAttribute("aria-pressed", "true");
    await expect(s.locator(".search-result-badge").first()).toHaveText(/^Level 1 /);
  });
});

test.describe("Global search audio and navigation", () => {
  for (const url of ["index.html", LESSON]) {
    test("plays native and device-voice results at the saved speed on " + url, async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem("chinese-lessons.audio-rate", "0.75"));
      const s = await openSearch(page, url);
      const before = page.url();

      await query(s, "时间");
      const native = result(s, "时间");
      const nativeBtn = native.locator(".audio-btn");
      await expect(nativeBtn).toHaveAttribute("data-audio-source", "native");
      expect(await s.locator("a button, a .audio-btn, button a").count()).toBe(0);
      const response = page.waitForResponse((r) => r.url().includes("/assets/audio/"));
      await nativeBtn.click();
      expect([200, 206]).toContain((await response).status());
      expect(await page.evaluate(() => window.__searchAudio.audio[0].playbackRate)).toBe(0.75);
      expect(page.url()).toBe(before);

      await query(s, "那儿");
      const ttsBtn = result(s, "那儿").locator(".audio-btn");
      await expect(ttsBtn).toHaveAttribute("data-audio-source", "tts");
      await ttsBtn.click();
      expect((await page.evaluate(() => window.__searchAudio.spoken)).at(-1)).toEqual({ text: "那儿", rate: 0.75, lang: "zh-CN" });
      await expect(ttsBtn).toHaveAttribute("aria-pressed", "true");
      expect(page.url()).toBe(before);

      if (url !== "index.html") {
        await page.keyboard.press("Escape");
        expect(await page.evaluate(() => window.__searchAudio.current)).toBeNull();
      }
    });
  }

  test("opens the exact word card from search results", async ({ page }) => {
    const s = await openSearch(page, "index.html");
    const item = find("时间");
    await query(s, "时间");
    const link = result(s, "时间").locator("a.search-result-link");
    await expect(link).toHaveAttribute("href", "lesson.html?level=2&chapter=02#w15");
    await link.click();
    await expect(page).toHaveURL(/lesson\.html\?level=2&chapter=02#w15$/);
    const card = page.locator("#" + item.anchor);
    await expect(card.locator(".word-head .hanzi")).toHaveText("时间");
    await expect(card).toBeInViewport();
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    const top = await card.evaluate((e) => e.getBoundingClientRect().top);
    const headerBottom = await page.locator(".site-header").evaluate((e) => e.getBoundingClientRect().bottom);
    expect(top).toBeGreaterThanOrEqual(headerBottom - 2);

    // Jump within the same chapter closes the dialog and scrolls again.
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.locator("#search-toggle").click();
    const d = page.getByRole("dialog", { name: "Search vocabulary" });
    await d.locator('.search-filter[data-level="2"]').click();
    await query(d, "时间");
    await result(d, "时间").locator("a").click();
    await expect(d).toBeHidden();
    await expect(card).toBeInViewport();
  });

  for (const url of [LESSON, FLASH]) {
    test("opens with / and closes with Escape or the backdrop on " + url, async ({ page }) => {
      await load(page, url);
      const toggle = page.locator("#search-toggle");
      const dialog = page.getByRole("dialog", { name: "Search vocabulary" });
      await expect(toggle).toBeVisible();
      await expect(toggle).toHaveAttribute("aria-expanded", "false");

      await page.keyboard.press("/");
      await expect(dialog).toBeVisible();
      await expect(dialog).toHaveAttribute("aria-modal", "true");
      await expect(toggle).toHaveAttribute("aria-expanded", "true");
      await expect(dialog.locator(".search-input")).toBeFocused();
      await expect(dialog.locator(".search-filter")).toHaveText(["All", "L1", "L2", "L3", "L4"]);

      // Typing / inside the input does not re-trigger the shortcut.
      await page.keyboard.type("a/b");
      await expect(dialog.locator(".search-input")).toHaveValue("a/b");

      await dialog.locator(".search-filter").first().focus();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(toggle).toHaveAttribute("aria-expanded", "false");

      await toggle.click();
      await expect(dialog).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(toggle).toBeFocused();

      await toggle.click();
      await page.locator(".search-overlay").click({ position: { x: 4, y: 4 } });
      await expect(dialog).toBeHidden();
      await expect(toggle).toBeFocused();

      if (url === FLASH) {
        const select = page.locator("#flash-chapter");
        if (await select.count()) {
          await select.focus();
          await page.keyboard.press("/");
          await expect(dialog).toBeHidden();
        }
      }
    });
  }
});

test.describe("Global search layout", () => {
  for (const size of [
    { width: 1280, height: 800 },
    { width: 390, height: 844 },
    { width: 320, height: 640 },
    { width: 320, height: 568 }
  ]) {
    test("no horizontal overflow on all pages at " + size.width + "x" + size.height, async ({ page }) => {
      await page.setViewportSize(size);
      for (const url of ["index.html", "lesson.html?level=4&chapter=01", "flashcards.html?level=4&deck=chapter&chapter=01"]) {
        await load(page, url);
        await noOverflow(page);
        let s;
        if (url === "index.html") {
          s = page.locator("#search-section");
        } else {
          await page.locator("#search-toggle").click();
          s = page.getByRole("dialog", { name: "Search vocabulary" });
          await expect(s).toBeVisible();
        }
        await query(s, "to");
        await noOverflow(page);
        if (url !== "index.html") await page.keyboard.press("Escape");
      }
    });
  }
});
