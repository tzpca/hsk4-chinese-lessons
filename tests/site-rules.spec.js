import { test, expect, open, expectNoHorizontalOverflow, expectNoIndex, expectNoHskBranding, widths } from "./helpers.js";
import { chapters, lessonPath } from "./data.js";

function pages() {
  const out = [
    ["home", "index.html", "#chapter-list .chapter-card"],
    ["home level 4", "index.html?level=4", "#chapter-list .chapter-card"],
    ["home level 2", "index.html?level=2", "#chapter-list .chapter-card"],
    ["home level 3", "index.html?level=3", "#chapter-list .chapter-card"]
  ];
  for (const c of chapters()) {
    out.push(["lesson chapter " + c.id, lessonPath(c.id), "section.word"]);
  }
  for (const c of chapters("2")) {
    out.push(["Level 2 lesson chapter " + c.id, "lesson.html?level=2&chapter=" + c.id, "section.word"]);
  }
  for (const c of chapters("3")) {
    out.push(["Level 3 lesson chapter " + c.id, "lesson.html?level=3&chapter=" + c.id, "section.word"]);
  }
  out.push(
    ["Level 2 flash cards chapter deck", "flashcards.html?level=2&deck=chapter&chapter=01", ".flash-card"],
    ["Level 2 flash cards all deck", "flashcards.html?level=2&deck=all", ".flash-card"],
    ["Level 3 flash cards chapter deck", "flashcards.html?level=3&deck=chapter&chapter=01", ".flash-card"],
    ["Level 3 flash cards all deck", "flashcards.html?level=3&deck=all", ".flash-card"]
  );
  out.push(
    ["flash cards chapter deck", "flashcards.html?level=4&deck=chapter&chapter=01", ".flash-card"],
    ["flash cards flagged deck", "flashcards.html?level=4&deck=flagged", ".status-message, .flash-card"],
    ["flash cards all deck", "flashcards.html?level=4&deck=all", ".flash-card"],
    ["legacy chapter 1 redirect", "lessons/chapter-01.html", "section.word"]
  );
  return out;
}

test.describe("Site rules", () => {
  for (const [name, path, ready] of pages()) {
    test(name + " has no errors, noindex and no HSK branding", { tag: ["@mobile", "@small"] }, async ({ page }) => {
      await open(page, path, ready);
      await expectNoIndex(page);
      await expectNoHskBranding(page);
      await expectNoHorizontalOverflow(page);
    });

    test(name + " has no horizontal overflow at 1280, 390 and 320", { tag: ["@mobile", "@small"] }, async ({ browser, baseURL }) => {
      for (const w of widths) {
        const context = await browser.newContext({
          baseURL,
          viewport: { width: w.width, height: w.height },
          isMobile: w.mobile,
          hasTouch: w.mobile
        });
        const page = await context.newPage();
        await open(page, path, ready);
        try {
          await expectNoHorizontalOverflow(page);
        } catch (e) {
          throw new Error("overflow at " + w.name + " px: " + e.message);
        }
        await context.close();
      }
    });
  }

  test("robots.txt disallows all crawling", { tag: ["@mobile", "@small"] }, async ({ request }) => {
    const res = await request.get("robots.txt");
    expect(res.status()).toBe(200);
    expect(await res.text()).toContain("Disallow: /");
  });
});
