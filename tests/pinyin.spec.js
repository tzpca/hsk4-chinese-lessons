import { test, expect, open, setPinyin } from "./helpers.js";

const stored = (page) => page.evaluate(() => localStorage.getItem("chinese-lessons.pinyin"));

test.describe("Pinyin toggle", () => {
  test("first visit shows pinyin and the toggle reads Pinyin on", async ({ page }) => {
    await open(page, "index.html", "#chapter-list .chapter-card");
    const toggle = page.locator("#pinyin-toggle");
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveText("Pinyin on");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".word-chips li small").first()).toBeVisible();

    await open(page, "lesson.html?level=4&chapter=01", "section.word");
    await expect(page.locator(".toc-py").first()).toBeVisible();
    await expect(page.locator(".word-head .pinyin").first()).toBeVisible();
    await expect(page.locator(".example .py").first()).toBeVisible();
    await expect(page.locator(".dialogue-line .py").first()).toBeVisible();
  });

  test("turning pinyin off hides pinyin and stores the choice", async ({ page }) => {
    await open(page, "index.html", "#chapter-list .chapter-card");
    await setPinyin(page, "off");
    await expect(page.locator(".word-chips li small").first()).toBeHidden();
    expect(await stored(page)).toBe("off");

    await open(page, "lesson.html?level=4&chapter=01", "section.word");
    await expect(page.locator("#pinyin-toggle")).toHaveText("Pinyin off");
    for (const sel of [".toc-py", ".word-head .pinyin", ".example .py", ".dialogue-line .py"]) {
      await expect(page.locator(sel).first()).toBeHidden();
    }
  });

  test("pinyin off persists across lessons, flash cards and reloads", async ({ page }) => {
    await open(page, "index.html", "#chapter-list .chapter-card");
    await setPinyin(page, "off");

    await open(page, "lesson.html?level=4&chapter=02", "section.word");
    await expect(page.locator("#pinyin-toggle")).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator(".word-head .pinyin").first()).toBeHidden();

    await open(page, "flashcards.html?level=4&deck=chapter&chapter=01", ".flash-card");
    await page.locator(".flash-card").click();
    await expect(page.locator(".flash-card")).not.toHaveClass(/is-front/);
    await expect(page.locator(".flash-back .pinyin").first()).toBeHidden();

    await page.reload();
    await page.locator(".flash-card").waitFor();
    await expect(page.locator("#pinyin-toggle")).toHaveText("Pinyin off");
    expect(await stored(page)).toBe("off");

    await setPinyin(page, "on");
    await page.locator(".flash-card").click();
    await expect(page.locator(".flash-back .pinyin").first()).toBeVisible();
    expect(await stored(page)).toBe("on");

    await open(page, "lesson.html?level=4&chapter=01", "section.word");
    await expect(page.locator(".example .py").first()).toBeVisible();
  });

  test("toggling pinyin while a popover is open hides its pinyin and keeps it open", async ({ page }) => {
    await open(page, "lesson.html?level=4&chapter=03", ".word-ref");
    const word = page.locator("section.word .example .zh .word-ref .word-ref-text").first();
    await word.click();
    const pop = page.locator(".word-popover");
    await expect(pop).toBeVisible();
    await expect(page.locator(".word-popover-pinyin")).toBeVisible();
    await setPinyin(page, "off");
    await expect(pop).toBeVisible();
    await expect(page.locator(".word-popover-pinyin")).toBeHidden();
    await setPinyin(page, "on");
    await expect(pop).toBeVisible();
    await expect(page.locator(".word-popover-pinyin")).toBeVisible();
  });

  test("header stays at the top after scrolling and the toggle stays clickable", async ({ page }) => {
    await open(page, "lesson.html?level=4&chapter=01", "section.word");
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(500);
    const box = await page.locator(".site-header").boundingBox();
    expect(Math.abs(box.y)).toBeLessThanOrEqual(1);
    await expect(page.locator("#pinyin-toggle")).toBeVisible();
    await setPinyin(page, "off");
  });
});
