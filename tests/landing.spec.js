import { test, expect, open } from "./helpers.js";
import { chapterById, chapters, chapterNumber, defaultLevelId, lessonPath } from "./data.js";

const list = chapters();
const last = list[list.length - 1];

test.describe("Landing page and chapter navigation", () => {
  for (const url of ["index.html", "index.html?level=" + defaultLevelId]) {
    test(url + " lists every chapter in manifest order", async ({ page }) => {
      await open(page, url, "#chapter-list .chapter-card");
      await expect(page.locator("#level-heading")).toHaveText("Level " + defaultLevelId);
      const cards = page.locator("#chapter-list .chapter-card");
      await expect(cards).toHaveCount(list.length);
      const titles = await cards.locator("h2").allInnerTexts();
      titles.forEach((title, i) => {
        expect(title.trim().startsWith("Chapter " + chapterNumber(list[i].id) + " · ")).toBe(true);
      });
      const hrefs = await cards.locator("h2 a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
      expect(hrefs).toEqual(list.map((c) => lessonPath(c.id)));
    });
  }

  test("clicking the Chapter 2 card opens Chapter 2", async ({ page }) => {
    await open(page, "index.html", "#chapter-list .chapter-card");
    await page.locator("#chapter-list .chapter-card h2 a", { hasText: "Chapter 2 ·" }).click();
    await expect(page).toHaveURL(/lesson\.html\?level=4&chapter=02/);
    await expect(page.locator(".lesson-head h1")).toContainText("Chapter 2:");
  });

  test("Latest chapter points to and opens the last manifest chapter", async ({ page }) => {
    await open(page, "index.html", "#chapter-list .chapter-card");
    const latest = page.locator("#latest-chapter");
    await expect(latest).toBeVisible();
    await expect(latest).toHaveAttribute("href", lessonPath(last.id));
    await latest.click();
    await expect(page.locator(".lesson-head h1")).toContainText("Chapter " + chapterNumber(last.id) + ":");
  });

  test("level navigation marks the current level", async ({ page }) => {
    await open(page, "index.html?level=4", "#chapter-list .chapter-card");
    const pill = page.locator(".level-nav .level-pill", { hasText: "Level 4" });
    await expect(pill).toBeVisible();
    await expect(pill).toHaveAttribute("aria-current", "page");
  });

  test("bottom navigation: Chapter 1 has no previous link", async ({ page }) => {
    await open(page, lessonPath(list[0].id), "section.word");
    const nav = page.locator(".lesson-nav");
    await expect(nav.getByRole("link", { name: "← Previous chapter" })).toHaveCount(0);
    await expect(nav.getByRole("link", { name: "Next chapter →" })).toBeVisible();
  });

  test("bottom navigation: Chapter 2 links to Chapters 1 and 3", async ({ page }) => {
    await open(page, lessonPath("02"), "section.word");
    const nav = page.locator(".lesson-nav");
    await nav.getByRole("link", { name: "← Previous chapter" }).click();
    await expect(page.locator(".lesson-head h1")).toContainText("Chapter 1:");
    await page.locator(".lesson-nav").getByRole("link", { name: "Next chapter →" }).click();
    await expect(page.locator(".lesson-head h1")).toContainText("Chapter 2:");
    await page.locator(".lesson-nav").getByRole("link", { name: "Next chapter →" }).click();
    await expect(page.locator(".lesson-head h1")).toContainText("Chapter 3:");
  });

  test("bottom navigation: last chapter has no next link, and All chapters returns to the list", async ({ page }) => {
    await open(page, lessonPath(last.id), "section.word");
    const nav = page.locator(".lesson-nav");
    await expect(nav.getByRole("link", { name: "Next chapter →" })).toHaveCount(0);
    await nav.getByRole("link", { name: "All Level " + defaultLevelId + " chapters" }).click();
    await expect(page).toHaveURL(/index\.html\?level=4$/);
    await expect(page.locator("#chapter-list .chapter-card")).toHaveCount(list.length);
  });

  test("legacy lesson.html?chapter=02 renders Chapter 2", async ({ page }) => {
    await open(page, "lesson.html?chapter=02", "section.word");
    await expect(page.locator(".lesson-head h1")).toContainText("Chapter 2:");
  });

  test("legacy lessons/chapter-01.html redirects to Chapter 1", async ({ page }) => {
    await open(page, "lessons/chapter-01.html", "section.word");
    await expect(page).toHaveURL(/lesson\.html\?level=4&chapter=01/);
    await expect(page.locator(".lesson-head h1")).toContainText("Chapter 1:");
  });

  test("unknown level shows Level not found and hides the flash card panel", async ({ page }) => {
    await open(page, "index.html?level=9", ".status-message");
    await expect(page.locator(".status-message")).toContainText("This level is not available.");
    await expect(page).toHaveTitle(/Level not found/);
    await expect(page.locator("#flash-panel")).toBeHidden();
  });

  test("unknown level on a lesson shows Level not found", async ({ page }) => {
    await open(page, "lesson.html?level=9&chapter=01", ".status-message");
    await expect(page.locator(".status-message")).toContainText("Level not found.");
  });

  test("Level 4 lists Chapters 1 to 20 in order", async ({ page }) => {
    const ids = chapters().map((c) => c.id);
    expect(ids).toEqual(Array.from({ length: 20 }, (_, i) => String(i + 1).padStart(2, "0")));
    await open(page, "index.html?level=4", "#chapter-list .chapter-card");
    await expect(page.locator("#chapter-list .chapter-card")).toHaveCount(20);
    await expect(page.locator("#chapter-list .chapter-card h2 a").last()).toContainText("Chapter 20 ·");
  });

  test("every chapter 01-20 renders word cards and links popover words", async ({ page }) => {
    test.setTimeout(90_000); // visits all 20 lesson pages
    for (const c of chapters().map((ch) => ch.id)) {
      await open(page, lessonPath(c), "section.word");
      await expect(page.locator("section.word"), "word cards in chapter " + c).toHaveCount(chapterById(c).words.length);
      await expect(page.locator(".word-ref").first(), "linked words in chapter " + c).toBeVisible();
    }
  });

  test("unknown chapter shows Chapter not found", async ({ page }) => {
    await open(page, "lesson.html?level=4&chapter=99", ".status-message");
    await expect(page.locator(".status-message")).toContainText("Chapter not found.");
  });

  test("unknown flash card chapter shows Chapter not found with the deck chooser", async ({ page }) => {
    await open(page, "flashcards.html?level=4&deck=chapter&chapter=99", ".status-message");
    await expect(page.locator(".status-message")).toContainText("Chapter not found.");
    await expect(page.locator(".deck-chooser")).toBeVisible();
  });
});
