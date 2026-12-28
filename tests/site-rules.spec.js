import { test, expect, open, expectNoHorizontalOverflow, expectNoIndex, expectNoHskBranding } from "./helpers.js";
import { chapters, lessonPath } from "./data.js";

function shellPages() {
  return [
    ["home", "index.html", "#chapter-list .chapter-card"],
    ["home level 4", "index.html?level=4", "#chapter-list .chapter-card"],
    ["home level 1", "index.html?level=1", "#chapter-list .chapter-card"],
    ["home level 2", "index.html?level=2", "#chapter-list .chapter-card"],
    ["home level 3", "index.html?level=3", "#chapter-list .chapter-card"],
    ["Level 1 flash cards chapter deck", "flashcards.html?level=1&deck=chapter&chapter=01", ".flash-card"],
    ["Level 1 flash cards all deck", "flashcards.html?level=1&deck=all", ".flash-card"],
    ["Level 2 flash cards chapter deck", "flashcards.html?level=2&deck=chapter&chapter=01", ".flash-card"],
    ["Level 2 flash cards all deck", "flashcards.html?level=2&deck=all", ".flash-card"],
    ["Level 3 flash cards chapter deck", "flashcards.html?level=3&deck=chapter&chapter=01", ".flash-card"],
    ["Level 3 flash cards all deck", "flashcards.html?level=3&deck=all", ".flash-card"],
    ["flash cards chapter deck", "flashcards.html?level=4&deck=chapter&chapter=01", ".flash-card"],
    ["flash cards flagged deck", "flashcards.html?level=4&deck=flagged", ".status-message, .flash-card"],
    ["flash cards all deck", "flashcards.html?level=4&deck=all", ".flash-card"],
    ["legacy chapter 1 redirect", "lessons/chapter-01.html", "section.word"]
  ];
}

function levelLessonPages(levelId, labelPrefix) {
  return chapters(levelId).map((c) => [
    labelPrefix + c.id,
    levelId === "4" ? lessonPath(c.id) : "lesson.html?level=" + levelId + "&chapter=" + c.id,
    "section.word"
  ]);
}

async function runSweep(page, isMobile, list) {
  for (const [name, target, ready] of list) {
    await test.step(name, async () => {
      await open(page, target, ready);
      if (!isMobile) {
        await expectNoIndex(page);
        await expectNoHskBranding(page);
      }
      await expectNoHorizontalOverflow(page);
    });
  }
}

test.describe("Site rules", () => {
  test("home, flash cards and legacy redirect pass site rules and overflow", { tag: ["@mobile", "@small"] }, async ({ page, isMobile }) => {
    test.setTimeout(120_000);
    await runSweep(page, isMobile, shellPages());
  });

  test("Level 4 chapters pass site rules and overflow", { tag: ["@mobile", "@small"] }, async ({ page, isMobile }) => {
    test.setTimeout(120_000);
    await runSweep(page, isMobile, levelLessonPages("4", "Level 4 chapter "));
  });

  test("Level 1 chapters pass site rules and overflow", { tag: ["@mobile", "@small"] }, async ({ page, isMobile }) => {
    test.setTimeout(120_000);
    await runSweep(page, isMobile, levelLessonPages("1", "Level 1 chapter "));
  });

  test("Level 2 chapters pass site rules and overflow", { tag: ["@mobile", "@small"] }, async ({ page, isMobile }) => {
    test.setTimeout(120_000);
    await runSweep(page, isMobile, levelLessonPages("2", "Level 2 chapter "));
  });

  test("Level 3 chapters pass site rules and overflow", { tag: ["@mobile", "@small"] }, async ({ page, isMobile }) => {
    test.setTimeout(120_000);
    await runSweep(page, isMobile, levelLessonPages("3", "Level 3 chapter "));
  });

  test("robots.txt disallows all crawling", async ({ request }) => {
    const res = await request.get("robots.txt");
    expect(res.status()).toBe(200);
    expect(await res.text()).toContain("Disallow: /");
  });
});
