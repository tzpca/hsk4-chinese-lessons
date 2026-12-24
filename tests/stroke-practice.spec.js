import { test, expect, open, expectNoHorizontalOverflow } from "./helpers.js";

const CDN_ERROR = "Stroke practice could not be loaded";
const READY_TIMEOUT = 20_000;

function panel(page, index = 0) {
  return page.locator("details.stroke-practice").nth(index);
}

// Wait until the panel is ready (SVG in both panes) or shows the CDN error.
async function settle(page, p) {
  const previewSvg = p.locator(".stroke-preview-board svg");
  const writeSvg = p.locator(".stroke-write-target svg");
  const error = p.locator(".stroke-status", { hasText: CDN_ERROR });
  await expect
    .poll(async () => {
      if (await error.count()) return "error";
      if ((await previewSvg.count()) && (await writeSvg.count())) return "ready";
      return "loading";
    }, { timeout: READY_TIMEOUT })
    .not.toBe("loading");
  if (await error.count()) {
    await expect(error).toBeVisible();
    await expect(page.locator("section.word").first()).toBeVisible();
    test.skip(true, "Hanzi Writer CDN unreachable");
  }
}

async function expectSizedSvg(locator) {
  await expect(locator.first()).toBeVisible({ timeout: READY_TIMEOUT });
  const box = await locator.first().boundingBox();
  expect(box.width).toBeGreaterThan(0);
  expect(box.height).toBeGreaterThan(0);
}

async function openPanel(page, p) {
  await p.locator("summary").click();
  await expect(p).toHaveAttribute("open", "");
  await settle(page, p);
}

test.describe("Stroke practice", () => {
  test("panel is closed initially and the CDN script loads only after opening", async ({ page }) => {
    const cdnRequests = [];
    page.on("request", (req) => {
      if (req.url().includes("cdn.jsdelivr.net") && /hanzi-writer/.test(req.url()) && /\.js(\?|$)/.test(req.url())) {
        cdnRequests.push(req.url());
      }
    });
    await open(page, "lesson.html?level=4&chapter=01", "section.word");
    const p = panel(page);
    await expect(p).not.toHaveAttribute("open", "");
    expect(cdnRequests).toEqual([]);
    await p.locator("summary").click();
    await expect.poll(() => cdnRequests.length).toBeGreaterThan(0);
  });

  test("opening shows the stroke order and writing panes with SVGs", async ({ page }) => {
    await open(page, "lesson.html?level=4&chapter=01", "section.word");
    const p = panel(page);
    await openPanel(page, p);
    await expect(p.locator(".stroke-preview-board")).toBeVisible();
    await expect(p.locator(".stroke-write-target")).toBeVisible();
    await expectSizedSvg(p.locator(".stroke-preview-board svg"));
    await expectSizedSvg(p.locator(".stroke-write-target svg"));
  });

  test("Loop is on by default and toggles", async ({ page }) => {
    await open(page, "lesson.html?level=4&chapter=01", "section.word");
    const p = panel(page);
    await openPanel(page, p);
    const loop = p.locator('[data-action="loop"]');
    await expect(loop).toHaveAttribute("aria-pressed", "true");
    await loop.click();
    await expect(loop).toHaveAttribute("aria-pressed", "false");
    await loop.click();
    await expect(loop).toHaveAttribute("aria-pressed", "true");
  });

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });
    test("Loop is still on by default with reduced motion", async ({ page }) => {
      await open(page, "lesson.html?level=4&chapter=01", "section.word");
      const p = panel(page);
      await p.locator("summary").click();
      await expect(p.locator('[data-action="loop"]')).toHaveAttribute("aria-pressed", "true");
      await settle(page, p);
      await expect(p.locator('[data-action="loop"]')).toHaveAttribute("aria-pressed", "true");
    });
  });

  test("Replay, Outline and Try again work", async ({ page }) => {
    await open(page, "lesson.html?level=4&chapter=01", "section.word");
    const p = panel(page);
    await openPanel(page, p);
    const replay = p.locator('[data-action="replay"]');
    const outline = p.locator('[data-action="outline"]');
    const reset = p.locator('[data-action="reset"]');
    for (const btn of [replay, outline, reset]) {
      await expect(btn).toBeVisible();
      await expect(btn).toBeEnabled();
    }
    await replay.click();
    const before = await outline.getAttribute("aria-pressed");
    await outline.click();
    await expect(outline).toHaveAttribute("aria-pressed", before === "true" ? "false" : "true");
    await outline.click();
    await expect(outline).toHaveAttribute("aria-pressed", before);
    const status = p.locator(".stroke-status");
    await expect(status).toContainText("stroke by stroke");
    const start = await status.innerText();
    await reset.click();
    await expect(status).toHaveText(start);
  });

  test("character tabs switch characters and keep Loop and Outline", async ({ page }) => {
    await open(page, "lesson.html?level=4&chapter=01", "section.word");
    const p = page.locator("section.word#w2 details.stroke-practice");
    await expect(page.locator("section.word#w2 .word-head .hanzi")).toHaveText("印象");
    await openPanel(page, p);
    const tabs = p.locator(".stroke-char");
    await expect(tabs).toHaveCount(2);
    await expect(tabs.nth(0)).toHaveAttribute("aria-pressed", "true");
    const loop = p.locator('[data-action="loop"]');
    const outline = p.locator('[data-action="outline"]');
    await loop.click();
    await outline.click();
    const loopState = await loop.getAttribute("aria-pressed");
    const outlineState = await outline.getAttribute("aria-pressed");
    await tabs.nth(1).click();
    await expect(tabs.nth(1)).toHaveAttribute("aria-pressed", "true");
    await expect(tabs.nth(0)).toHaveAttribute("aria-pressed", "false");
    await expect(loop).toHaveAttribute("aria-pressed", loopState);
    await expect(outline).toHaveAttribute("aria-pressed", outlineState);
    await settle(page, p);
  });

      test("panes and buttons fit without horizontal overflow", { tag: ["@mobile", "@small"] }, async ({ page }) => {
      await open(page, "lesson.html?level=4&chapter=01", "section.word");
      const p = panel(page);
      await openPanel(page, p);
      await expectSizedSvg(p.locator(".stroke-preview-board svg"));
      await expectSizedSvg(p.locator(".stroke-write-target svg"));
      await expectNoHorizontalOverflow(page);
      const width = page.viewportSize().width;
      for (const sel of [".stroke-preview", ".stroke-write", '[data-action="replay"]', '[data-action="loop"]', '[data-action="outline"]', '[data-action="reset"]']) {
        const box = await p.locator(sel).first().boundingBox();
        expect(box.x).toBeGreaterThanOrEqual(-1);
        expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
      }
    });

  test.describe("blocked CDN", () => {
    test.use({ allowFailed: ["cdn.jsdelivr.net"] });
  test("CDN failure shows an error and the lesson stays usable", async ({ page }) => {
    await page.route("https://cdn.jsdelivr.net/**", (route) => route.abort());
    await open(page, "lesson.html?level=4&chapter=01", "section.word");
    const p = panel(page);
    await p.locator("summary").click();
    await expect(p.locator(".stroke-status")).toContainText(CDN_ERROR, { timeout: READY_TIMEOUT });
    await expect(page.locator("section.word")).toHaveCount(await page.locator("section.word").count());
    await page.locator("details.toc summary").click();
    await expect(page.locator(".lesson-nav")).toBeVisible();
  });
  });
});
