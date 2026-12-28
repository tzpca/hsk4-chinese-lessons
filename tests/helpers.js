// Shared Playwright fixtures and helpers for the Chinese Lessons test suite.
import { test as base, expect } from "@playwright/test";

const FAVICON = /\/favicon\.ico(?:[?#]|$)/;

export const test = base.extend({
  // URLs whose 404 is expected, e.g. a deliberately missing chapter file.
  allowMissing: [[], { option: true }],
  // URL parts whose failed requests are expected, e.g. a deliberately blocked CDN.
  allowFailed: [[], { option: true }],

  // Records console errors, uncaught exceptions and failed responses; asserts none at the end.
  pageErrors: [async ({ page, allowMissing, allowFailed }, use) => {
    const errors = [];
    const allowed = (url) => FAVICON.test(url) || allowMissing.some((part) => url.includes(part)) || allowFailed.some((part) => url.includes(part));
    page.on("console", (msg) => {
      if (msg.type() !== "error") return;
      const url = (msg.location() && msg.location().url) || "";
      // Browser network errors name the resource in the location URL.
      if (allowed(url)) return;
      if (/Failed to load resource/.test(msg.text()) && allowed(url)) return;
      errors.push("console: " + msg.text() + (url ? " (" + url + ")" : ""));
    });
    page.on("pageerror", (err) => errors.push("pageerror: " + (err && err.message ? err.message : String(err))));
    page.on("response", (res) => {
      if (res.status() >= 400 && !allowed(res.url())) errors.push("HTTP " + res.status() + " " + res.url());
    });
    page.on("requestfailed", (req) => {
      if (allowed(req.url())) return;
      const failure = req.failure() ? req.failure().errorText : "";
      if (/ERR_ABORTED/.test(failure)) return; // navigations cancelled by redirects
      errors.push("request failed: " + req.url() + " " + failure);
    });
    await use(errors);
    expect(errors, "no console, page or network errors").toEqual([]);
  }, { auto: true }]
});

export { expect };

// Navigate and wait until the page has rendered its content (or its error state).
export async function open(page, target, readySelector) {
  await page.goto(target);
  if (readySelector) await page.locator(readySelector).first().waitFor({ state: "attached" });
}

// Navigate to a lesson page and wait for WordPopover linking to finish deterministically.
export async function openLessonLinked(page, target) {
  await page.goto(target);
  const state = await page.waitForFunction(() => {
    const v = document.documentElement.getAttribute("data-popovers");
    return v ? v : false;
  });
  const val = await state.jsonValue();
  if (val !== "ready") {
    throw new Error(`openLessonLinked(${target}): expected data-popovers="ready", got "${val}"`);
  }
}

export async function expectNoHorizontalOverflow(page) {
  const sizes = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
    inner: window.innerWidth
  }));
  expect(sizes.doc, "document scrollWidth " + sizes.doc + " <= innerWidth " + sizes.inner).toBeLessThanOrEqual(sizes.inner + 1);
  expect(sizes.body, "body scrollWidth " + sizes.body + " <= innerWidth " + sizes.inner).toBeLessThanOrEqual(sizes.inner + 1);
}

export async function expectNoIndex(page) {
  const content = await page.locator('meta[name="robots"]').first().getAttribute("content");
  expect((content || "").replace(/\s+/g, " ").trim().toLowerCase()).toBe("noindex, nofollow");
}

export async function expectNoHskBranding(page) {
  const texts = await page.evaluate(() => {
    const out = [document.body.innerText, document.title];
    document.querySelectorAll("[aria-label], [title], [placeholder]").forEach((el) => {
      const visible = el.getClientRects().length > 0 || el.tagName === "META";
      if (!visible) return;
      for (const attr of ["aria-label", "title", "placeholder"]) {
        if (el.hasAttribute(attr)) out.push(el.getAttribute(attr));
      }
    });
    return out;
  });
  for (const text of texts) {
    expect(text, "no HSK branding").not.toMatch(/hsk/i);
    expect(text, "no exam-name branding").not.toContain("汉语水平考试");
  }
}

// Click the header Pinyin button only when it is not already in the requested state.
export async function setPinyin(page, state) {
  const toggle = page.locator("#pinyin-toggle");
  await expect(toggle).toBeVisible();
  const wantOff = state === "off";
  const isOff = (await toggle.getAttribute("aria-pressed")) === "false";
  if (isOff !== wantOff) await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", wantOff ? "false" : "true");
  await expect(toggle).toHaveText(wantOff ? "Pinyin off" : "Pinyin on");
  const hasClass = await page.evaluate(() => document.documentElement.classList.contains("pinyin-off"));
  expect(hasClass).toBe(wantOff);
}

// Write localStorage values before any page script runs.
export async function seedStorage(page, values) {
  await page.addInitScript((entries) => {
    try {
      for (const [k, v] of entries) window.localStorage.setItem(k, v);
    } catch (e) { /* storage unavailable */ }
  }, Object.entries(values));
}

export const widths = [
  { name: "1280", width: 1280, height: 800, mobile: false },
  { name: "390", width: 390, height: 844, mobile: true },
  { name: "320", width: 320, height: 640, mobile: true }
];

// Touch swipe through CDP. direction: "left" | "right".
// opts: dx (px, default 120), dy (px), steps, stepDelay (ms), holdBeforeEnd (ms).
export async function swipe(page, locator, direction, opts = {}) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (!box) throw new Error("swipe target has no box");
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const dx = opts.dx ?? 120;
  const dy = opts.dy ?? 0;
  const steps = opts.steps ?? 5;
  const sign = direction === "left" ? -1 : 1;
  const client = await page.context().newCDPSession(page);
  const point = (x, y) => [{ x, y, id: 1 }];
  await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: point(cx, cy) });
  for (let i = 1; i <= steps; i++) {
    await client.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: point(cx + (sign * dx * i) / steps, cy + (dy * i) / steps)
    });
    if (opts.stepDelay) await page.waitForTimeout(opts.stepDelay);
  }
  if (opts.holdBeforeEnd) await page.waitForTimeout(opts.holdBeforeEnd);
  await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await client.detach();
}

// True when the browser supports Intl.Segmenter (Chrome does).
export async function hasSegmenter(page) {
  return page.evaluate(() => typeof Intl.Segmenter === "function");
}
