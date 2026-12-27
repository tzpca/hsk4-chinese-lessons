import { test, expect, open, hasSegmenter } from "./helpers.js";
import { chapterById, chapters, findWord, lessonPath } from "./data.js";

const pop = (page) => page.locator(".word-popover");

async function openLesson(page, id) {
  await open(page, lessonPath(id), ".word-ref");
}

// Click a linked word by its visible text and dictionary word, scrolling it into view first.
async function clickWord(page, text, word = text) {
  const btn = page.locator('.word-ref[data-word="' + word + '"]').filter({ hasText: new RegExp("^" + text + "$") }).first();
  await btn.locator(".word-ref-text").scrollIntoViewIfNeeded();
  await btn.locator(".word-ref-text").click();
  await expect(pop(page)).toBeVisible();
  return btn;
}

async function inViewport(page, locator, tolerance = 1) {
  const box = await locator.boundingBox();
  const vp = page.viewportSize();
  expect(box.x).toBeGreaterThanOrEqual(-tolerance);
  expect(box.y).toBeGreaterThanOrEqual(-tolerance);
  expect(box.x + box.width).toBeLessThanOrEqual(vp.width + tolerance);
  expect(box.y + box.height).toBeLessThanOrEqual(vp.height + tolerance);
  return box;
}

test.describe("Word popovers", () => {
  test("linked words appear in dialogues, usage notes, examples and exercises, but not elsewhere", async ({ page }) => {
    await openLesson(page, "01");
    expect(await page.locator(".dialogues .word-ref").count()).toBeGreaterThan(0);
    for (const sel of ["section.word .usage .word-ref", "section.word .example .zh .word-ref", "section.exercises .word-ref"]) {
      expect(await page.locator(sel).count(), sel).toBeGreaterThan(0);
    }
    for (const sel of [".word-head .word-ref", ".meaning .word-ref", "details.toc .word-ref", ".stroke-practice .word-ref", ".py .word-ref", ".en .word-ref", ".lesson-head .word-ref", ".blank .word-ref"]) {
      await expect(page.locator(sel), sel).toHaveCount(0);
    }
    await expect(page.locator("button.word-ref > .word-ref-text").first()).toBeVisible();
  });

  test("desktop popover is an anchored card with the fields in order", async ({ page }) => {
    await openLesson(page, "03");
    await clickWord(page, "挺");
    await expect(pop(page)).toHaveCount(1);
    await expect(pop(page)).toHaveAttribute("role", "dialog");
    await expect(pop(page)).not.toHaveClass(/is-sheet/);
    await inViewport(page, pop(page), 2);
    await expect(page.locator(".word-popover-backdrop")).toBeHidden();
    const order = await pop(page).evaluate((p) => {
      const names = [];
      for (const child of p.children) {
        names.push(child.className.split(" ")[0]);
        if (child.classList.contains("word-popover-actions")) {
          for (const a of child.children) names.push(a.className.split(" ")[0]);
        }
      }
      return names;
    });
    expect(order).toEqual([
      "word-popover-close",
      "word-popover-head",
      "word-popover-meaning",
      "word-popover-usage",
      "word-popover-source",
      "word-popover-actions",
      "flag-btn",
      "word-popover-jump"
    ]);
    const head = await page.locator(".word-popover-head").evaluate((h) => Array.from(h.children).map((c) => c.className.split(" ")[0]));
    expect(head.slice(0, 2)).toEqual(["word-popover-hanzi", "word-popover-pinyin"]);
    await expect(page.locator(".word-popover-hanzi")).toHaveText("挺");
    await expect(page.locator(".word-popover-pinyin")).toHaveText(findWord("挺").pinyin);
    await expect(page.locator(".word-popover-source")).toHaveText("Chapter " + Number(findWord("挺").chapterId));
    await expect(page.locator(".word-popover .flag-btn")).toHaveText("☆ Flag for review");
    await expect(page.locator(".word-popover-jump")).toHaveText("Jump to word card →");
  });

      test("phones show a bottom sheet with a backdrop", { tag: ["@mobile", "@small"] }, async ({ page, isMobile }) => {
      test.skip(!isMobile, "bottom sheet is checked in the touch projects");
      await openLesson(page, "03");
      await clickWord(page, "挺");
      await expect(pop(page)).toHaveClass(/is-sheet/);
      const box = await pop(page).boundingBox();
      const vp = page.viewportSize();
      expect(Math.abs(box.y + box.height - vp.height)).toBeLessThanOrEqual(1);
      expect(box.x).toBeLessThanOrEqual(1);
      expect(box.width).toBeGreaterThanOrEqual(vp.width - 1);
      await expect(page.locator(".word-popover-backdrop")).toBeVisible();
    });

  test("Enter and Space open the popover from the keyboard", async ({ page }) => {
    await openLesson(page, "03");
    const span = page.locator(".word-ref .word-ref-text").first();
    await span.scrollIntoViewIfNeeded();
    await span.focus();
    await expect(span).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(pop(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(pop(page)).toBeHidden();
    await span.focus();
    await page.keyboard.press("Space");
    await expect(pop(page)).toBeVisible();
  });

  test("Escape closes the popover and returns focus to the word", async ({ page }) => {
    await openLesson(page, "03");
    const btn = await clickWord(page, "挺");
    await page.keyboard.press("Escape");
    await expect(pop(page)).toBeHidden();
    await expect(btn.locator(".word-ref-text")).toBeFocused();
  });

  test("close button closes the popover and returns focus to the word", async ({ page }) => {
    await openLesson(page, "03");
    const btn = await clickWord(page, "挺");
    await page.locator(".word-popover-close").click();
    await expect(pop(page)).toBeHidden();
    await expect(btn.locator(".word-ref-text")).toBeFocused();
  });

  test("clicking outside closes the popover", async ({ page }) => {
    await openLesson(page, "03");
    await clickWord(page, "挺");
    const box = await pop(page).boundingBox();
    const vp = page.viewportSize();
    const x = box.x > 200 ? 5 : vp.width - 5;
    await page.mouse.click(x, vp.height - 5);
    await expect(pop(page)).toBeHidden();
  });

      test("tapping the backdrop closes the bottom sheet", { tag: ["@mobile", "@small"] }, async ({ page, isMobile }) => {
      test.skip(!isMobile, "bottom sheet is checked in the touch projects");
      await openLesson(page, "03");
      await clickWord(page, "挺");
      await page.locator(".word-popover-backdrop").click({ position: { x: 20, y: 120 } });
      await expect(pop(page)).toBeHidden();
    });

  test("another word replaces the content and the same word toggles closed", async ({ page }) => {
    await openLesson(page, "03");
    await clickWord(page, "挺");
    await expect(page.locator(".word-popover-hanzi")).toHaveText("挺");
    await clickWord(page, "紧张");
    await expect(page.locator(".word-popover-hanzi")).toHaveText("紧张");
    await expect(pop(page)).toHaveCount(1);
    await expect(page.locator('.word-ref[aria-expanded="true"]')).toHaveCount(1);
    const same = page.locator('.word-ref[aria-expanded="true"] .word-ref-text');
    await same.click();
    await expect(pop(page)).toBeHidden();
  });

  test("flagging in the popover is shared with flash cards and the landing count", async ({ page }) => {
    const entry = findWord("挺");
    await openLesson(page, "03");
    await clickWord(page, "挺");
    const flag = page.locator(".word-popover .flag-btn");
    await flag.click();
    await expect(flag).toHaveText("★ Flagged for review");
    await expect(flag).toHaveAttribute("aria-pressed", "true");
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("chinese-lessons.flags") || "{}"))).toEqual({ "4:挺": true });

    const index = chapterById(entry.chapterId).words.findIndex((w) => w.hanzi === "挺");
    await open(page, "flashcards.html?level=4&deck=chapter&chapter=" + entry.chapterId, ".flash-card");
    for (let i = 0; i < index; i++) await page.locator('.flash-controls-top [data-action="next"]').click();
    await expect(page.locator(".flash-front .flash-hanzi")).toHaveText("挺");
    const cardFlag = page.locator(".flash-card-top .flag-btn");
    await expect(cardFlag).toHaveText("★ Flagged for review");
    await cardFlag.click();
    await expect(cardFlag).toHaveText("☆ Flag for review");

    await openLesson(page, "03");
    await clickWord(page, "挺");
    await expect(page.locator(".word-popover .flag-btn")).toHaveText("☆ Flag for review");
    await page.keyboard.press("Escape");

    await open(page, "index.html?level=4", "#flash-panel");
    await expect(page.locator("#flash-panel").getByRole("link", { name: "Flagged words (0)" })).toBeVisible();
  });

  test("jump link for a word of the current chapter scrolls to its card", async ({ page }) => {
    await openLesson(page, "01");
    await clickWord(page, "印象");
    const jump = page.locator(".word-popover-jump");
    await expect(jump).toHaveAttribute("href", "#w2");
    await jump.click();
    await expect(pop(page)).toBeHidden();
    await expect.poll(() => page.evaluate(() => location.hash)).toBe("#w2");
    await expect.poll(async () => {
      const top = await page.locator("section#w2").evaluate((s) => s.getBoundingClientRect().top);
      const header = await page.locator(".site-header").evaluate((h) => h.getBoundingClientRect().height);
      return top >= header - 1 && top < page.viewportSize().height;
    }).toBe(true);
  });

  test("jump link for a word from another chapter opens that chapter", async ({ page }) => {
    // Pick a word taught outside Chapter 1 that is linked on the Chapter 1 page.
    await openLesson(page, "01");
    const candidates = ["交流", "紧张", "提供", "售货员"];
    let chosen = null;
    for (const word of candidates) {
      const entry = findWord(word);
      if (entry && entry.chapterId !== "01" && (await page.locator('.word-ref[data-word="' + word + '"]').count())) {
        chosen = entry;
        break;
      }
    }
    expect(chosen, "a linked word from another chapter").not.toBeNull();
    await clickWord(page, chosen.hanzi);
    const expected = "lesson.html?level=4&chapter=" + chosen.chapterId + "#" + chosen.anchor;
    await expect(page.locator(".word-popover-jump")).toHaveAttribute("href", expected);
    await expect(page.locator(".word-popover-source")).toHaveText("Chapter " + Number(chosen.chapterId));
    await page.locator(".word-popover-jump").click();
    await expect(page).toHaveURL(new RegExp("chapter=" + chosen.chapterId + "#" + chosen.anchor + "$"));
    const target = page.locator("section#" + chosen.anchor);
    await expect(target.locator(".word-head .hanzi")).toHaveText(chosen.hanzi);
    await expect.poll(async () => {
      const r = await target.evaluate((s) => { const b = s.getBoundingClientRect(); return { top: b.top, bottom: b.bottom }; });
      const header = await page.locator(".site-header").evaluate((h) => h.getBoundingClientRect().height);
      return r.top >= header - 1 && r.top < page.viewportSize().height && r.bottom > 0;
    }).toBe(true);
  });

  test("home and flash card pages have no linked words", async ({ page }) => {
    await open(page, "index.html?level=4", "#chapter-list .chapter-card");
    await expect(page.locator(".word-ref")).toHaveCount(0);
    await open(page, "flashcards.html?level=4&deck=all", ".flash-card");
    await expect(page.locator(".word-ref")).toHaveCount(0);
  });
});

// Reconstruct in-scope text in DOM order with the character ranges covered by .word-ref buttons.
const collectScript = () => {
  const main = document.getElementById("content");
  const selectors = [
    "section.dialogues .dialogue-block > h3",
    ".dialogue-line p.zh",
    "section.word .usage li",
    "section.word .example .zh",
    "section.exercises .exercise h3",
    "section.exercises .exercise p.note",
    "section.exercises .exercise ol > li",
    "section.exercises .exercise .dialogue p",
    "section.exercises details.answers li",
    "section.exercises details.answers p"
  ];
  const containers = Array.from(main.querySelectorAll(selectors.join(",")));
  const results = [];
  for (const c of containers) {
    let text = "";
    const refs = [];
    const isDialogue = c.matches("section.dialogues .dialogue-block > h3, .dialogue-line p.zh");
    const isExerciseDialogue = c.matches("section.exercises .exercise .dialogue p");
    let started = !isDialogue;
    const walk = (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        let value = node.nodeValue;
        if (!started) {
          const a = value.indexOf("：");
          const b = value.indexOf(":");
          const at = a === -1 ? b : b === -1 ? a : Math.min(a, b);
          if (at === -1) return;
          value = value.slice(at + 1);
          started = true;
        }
        const btn = node.parentElement.closest(".word-ref");
        const from = text.length;
        text += value;
        if (btn) refs.push({ start: from, end: text.length, text: value, word: btn.dataset.word });
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      if (node.matches(".blank, .py, .en, .stroke-practice")) return;
      if (isExerciseDialogue && node.matches("b") && node === c.querySelector("b")) return;
      node.childNodes.forEach(walk);
    };
    c.childNodes.forEach(walk);
    results.push({ text, refs });
  }
  return results;
};

async function scopedTexts(page) {
  return page.evaluate(collectScript);
}

function occurrences(units, needle) {
  const found = [];
  for (const unit of units) {
    let from = 0;
    while (true) {
      const at = unit.text.indexOf(needle, from);
      if (at === -1) break;
      found.push({ unit, start: at, end: at + needle.length });
      from = at + 1;
    }
  }
  return found;
}

function covered(occ, start, end) {
  return occ.unit.refs.some((r) => r.start <= start && r.end >= end && r.word);
}

test.describe("Word popover matching accuracy", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(lessonPath("01"));
  });

  const combined = [
    ["一份", "份"],
    ["不够", "够"],
    ["交给", "交"],
    ["留下", "留"]
  ];

  for (const [form, part] of combined) {
    test(form + " links " + part, async ({ page }) => {
      let hits = 0;
      for (const c of chaptersIds()) {
        await open(page, lessonPath(c), ".word-ref");
        await page.locator("details").evaluateAll((ds) => ds.forEach((d) => { d.open = true; }));
        for (const occ of occurrences(await scopedTexts(page), form)) {
          const at = occ.start + form.indexOf(part);
          if (covered(occ, at, at + part.length)) hits++;
        }
      }
      expect(hits, form + " occurrences linking " + part).toBeGreaterThan(0);
    });
  }

  for (const word of ["交流", "提供", "售货员", "从来没", "最好的"]) {
    const linked = word === "从来没" ? "从来" : word === "最好的" ? "最好" : word;
    test(word + " links " + linked, async ({ page }) => {
      let hits = 0;
      for (const c of chaptersIds()) {
        await open(page, lessonPath(c), ".word-ref");
        await page.locator("details").evaluateAll((ds) => ds.forEach((d) => { d.open = true; }));
        for (const occ of occurrences(await scopedTexts(page), word)) {
          const at = occ.start + word.indexOf(linked);
          if (occ.unit.refs.some((r) => r.start <= at && r.end >= at + linked.length && r.word === linked)) hits++;
        }
      }
      expect(hits, word + " occurrences linking " + linked).toBeGreaterThan(0);
    });
  }

  test("separable 开玩笑 links both parts, and contiguous 开玩笑 is one button", async ({ page }) => {
    await open(page, lessonPath("01"), ".word-ref");
    await page.locator("details").evaluateAll((ds) => ds.forEach((d) => { d.open = true; }));
    const units = await scopedTexts(page);
    const split = occurrences(units, "不开这种玩笑");
    expect(split.length).toBeGreaterThan(0);
    for (const occ of split) {
      const kai = occ.start + 1; // 不[开]这种玩笑
      const wanxiao = occ.start + "不开这种".length;
      expect(occ.unit.refs.some((r) => r.start === kai && r.end === kai + 1 && r.word === "开玩笑")).toBe(true);
      expect(occ.unit.refs.some((r) => r.start === wanxiao && r.end === wanxiao + 2 && r.word === "开玩笑")).toBe(true);
    }
    let contiguous = 0;
    for (const occ of occurrences(units, "开玩笑")) {
      if (occ.unit.refs.some((r) => r.start === occ.start && r.end === occ.end && r.word === "开玩笑")) contiguous++;
    }
    expect(contiguous).toBeGreaterThan(0);
    const notes = occurrences(units, "开个玩笑").concat(occurrences(units, "开了一个玩笑"));
    expect(notes.length).toBeGreaterThan(0);
    for (const occ of notes) {
      const parts = occ.unit.refs.filter((r) => r.word === "开玩笑" && r.start >= occ.start && r.end <= occ.end);
      expect(parts.map((p) => p.text)).toEqual(["开", "玩笑"]);
    }
  });

  for (const compound of ["漂亮", "年轻", "身份证", "刚才", "而且", "提高", "可以为", "聚聚会", "苹果汁"]) {
    test(compound + " is not linked", async ({ page }) => {
      if (["可以为", "聚聚会", "苹果汁"].includes(compound)) {
        await open(page, lessonPath("01"), "section.word");
        test.skip(!(await hasSegmenter(page)), "cross-boundary check applies when Intl.Segmenter exists");
      }
      let seen = 0;
      const bad = [];
      for (const c of chaptersIds()) {
        await open(page, lessonPath(c), ".word-ref");
        await page.locator("details").evaluateAll((ds) => ds.forEach((d) => { d.open = true; }));
        for (const occ of occurrences(await scopedTexts(page), compound)) {
          seen++;
          const overlapping = occ.unit.refs.filter((r) => r.start < occ.end && r.end > occ.start && r.word !== compound);
          if (overlapping.length) bad.push(compound + ": " + occ.unit.text.slice(Math.max(0, occ.start - 6), occ.end + 6));
        }
      }
      expect(seen, compound + " occurs in lesson text").toBeGreaterThan(0);
      expect(bad).toEqual([]);
    });
  }

  test("speaker labels contain no linked words", async ({ page }) => {
    await open(page, lessonPath("06"), ".word-ref");
    await expect(page.locator(".exercise .dialogue p > b .word-ref")).toHaveCount(0);
    const speakers = await page.locator(".exercise .dialogue p > b").allInnerTexts();
    expect(speakers.some((s) => s.includes("售货员"))).toBe(true);

    await open(page, lessonPath("01"), ".word-ref");
    const prefixes = await page.evaluate(() => {
      const out = [];
      document.querySelectorAll("section.dialogues .dialogue-block > h3, .dialogue-line p.zh").forEach((el) => {
        // Walk until the first colon and collect any .word-ref before it.
        let done = false;
        const walk = (node) => {
          if (done) return;
          if (node.nodeType === Node.TEXT_NODE) {
            const v = node.nodeValue;
            if (v.includes("：") || v.includes(":")) done = true;
            return;
          }
          if (node.nodeType !== Node.ELEMENT_NODE) return;
          if (node.classList.contains("word-ref")) { out.push(node.textContent); return; }
          node.childNodes.forEach(walk);
        };
        el.childNodes.forEach(walk);
      });
      return out;
    });
    expect(prefixes).toEqual([]);
  });

  // Context guards (20-chapter audit): no .word-ref for `word` may overlap any occurrence of `form`.
  async function assertNotLinkedInside(page, form, word) {
    let seen = 0;
    const bad = [];
    for (const c of chaptersIds()) {
      await open(page, lessonPath(c), ".word-ref");
      await page.locator("details").evaluateAll((ds) => ds.forEach((d) => { d.open = true; }));
      for (const occ of occurrences(await scopedTexts(page), form)) {
        seen++;
        const at = occ.start + form.indexOf(word);
        if (occ.unit.refs.some((r) => r.start < at + word.length && r.end > at && r.word === word)) {
          bad.push("ch" + c + ": " + occ.unit.text.slice(Math.max(0, occ.start - 6), occ.end + 6));
        }
      }
    }
    expect(seen, form + " occurs in lesson text").toBeGreaterThan(0);
    expect(bad).toEqual([]);
  }

  async function countLinks(page, word, predicate) {
    let n = 0;
    for (const c of chaptersIds()) {
      await open(page, lessonPath(c), ".word-ref");
      await page.locator("details").evaluateAll((ds) => ds.forEach((d) => { d.open = true; }));
      for (const unit of await scopedTexts(page)) {
        for (const r of unit.refs) if (r.word === word && predicate(unit.text, r)) n++;
      }
    }
    return n;
  }

  for (const [form, word] of [
    ["感动得", "得"], ["写得", "得"], ["考得", "得"], ["发展得", "得"], ["排列得", "得"],
    ["我们得", "得"], ["我得", "得"], ["）得", "得"], ["（　）得", "得"],
    ["皮肤干", "干"], ["太干", "干"], ["比较干", "干"], ["有点儿干", "干"],
    ["小刚", "刚"], ["刚好", "刚"], ["小云", "云"],
    ["橡皮擦", "擦"], ["火车", "火"], ["两空", "空"], ["在空里", "空"],
    ["百分之", "之"]
  ]) {
    test(word + " is not linked inside " + form, async ({ page }) => {
      await assertNotLinkedInside(page, form, word);
    });
  }

  test("得 dé stays linked when cited alone or before 第", async ({ page }) => {
    const han = /[\u3400-\u9fff]/;
    const alone = await countLinks(page, "得", (t, r) => !han.test(t[r.start - 1] || "") && !han.test(t[r.end] || ""));
    const beforeDi = await countLinks(page, "得", (t, r) => t[r.end] === "第");
    expect(alone).toBeGreaterThanOrEqual(3);
    expect(beforeDi).toBeGreaterThanOrEqual(1);
  });

  test("valid single-character links survive the context guards", async ({ page }) => {
    test.setTimeout(90_000); // visits all 20 lesson pages
    const forms = [["接着干", "干"], ["空座位", "空"], ["很火", "火"], ["擦干净", "擦"], ["我刚", "刚"], ["巧克力糖", "糖"]];
    const hits = forms.map(() => 0);
    // Collect each chapter once, then check every form against the collected text.
    for (const c of chaptersIds()) {
      await open(page, lessonPath(c), ".word-ref");
      await page.locator("details").evaluateAll((ds) => ds.forEach((d) => { d.open = true; }));
      const units = await scopedTexts(page);
      forms.forEach(([form, word], i) => {
        for (const occ of occurrences(units, form)) {
          const at = occ.start + form.indexOf(word);
          if (occ.unit.refs.some((r) => r.start === at && r.word === word)) hits[i]++;
        }
      });
    }
    forms.forEach(([form, word], i) => {
      expect(hits[i], form + " still links " + word).toBeGreaterThan(0);
    });
  });

  test("study-word highlights stay and buttons inside them open popovers", async ({ page }) => {
    await open(page, lessonPath("01"), ".word-ref");
    expect(await page.locator("mark.study-word").count()).toBeGreaterThan(0);
    const inside = page.locator("mark.study-word .word-ref .word-ref-text").first();
    expect(await page.locator("mark.study-word .word-ref").count()).toBeGreaterThan(0);
    await inside.scrollIntoViewIfNeeded();
    await inside.click();
    await expect(pop(page)).toBeVisible();
  });
});

function chaptersIds() {
  return chapters().map((c) => c.id);
}

/* Level 2 (Chapters 01-15) popover audit: guards in LEVEL_GUARDS["2"] and 长 readings. */
test.describe("Level 2 word popover audit", () => {
  async function level2Links(page, chapter) {
    await open(page, lessonPath(chapter, "2"), "section.word");
    await page.locator("details").evaluateAll((ds) => ds.forEach((d) => { d.open = true; }));
    return page.evaluate(() => {
      const out = [];
      document.querySelectorAll(".word-ref").forEach((b) => {
        let unit = b.parentElement;
        while (unit && !unit.matches("li, p, td, h3, h4, dd, dt")) unit = unit.parentElement;
        unit = unit || b.parentElement;
        let text = "", start = -1;
        const walker = document.createTreeWalker(unit, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = walker.nextNode())) {
          if (start === -1 && b.contains(n)) start = text.length;
          text += n.nodeValue;
        }
        out.push({ word: b.getAttribute("data-word"), flagId: b.getAttribute("data-flag-id"), start, text });
      });
      return out;
    });
  }
  const ids = Array.from({ length: 15 }, (_, i) => String(i + 1).padStart(2, "0"));

  test("Level 2 guards remove the audited false links across all 15 chapters", async ({ page }) => {
    test.skip(!(await hasSegmenter(page)), "needs Intl.Segmenter");
    const found = { duiLe: 0, duiStandalone: 0, duiCited: 0, dei: 0, zhao: 0, men: 0 };
    let de = 0, chang = 0;
    for (const c of ids) {
      const links = await level2Links(page, c);
      for (const l of links) {
        const next = l.text.charAt(l.start + 1);
        const prev = l.start > 0 ? l.text.charAt(l.start - 1) : "";
        if (l.word === "对" && next === "了") found.duiLe++;
        if (l.word === "对" && (next === "，" || next === "！")) found.duiStandalone++;
        if (l.word === "对" && l.text.slice(l.start, l.start + 12) === "对 (correct).") found.duiCited++;
        if (l.word === "得" && prev === "我") found.dei++;
        if (l.word === "着" && prev === "冻") found.zhao++;
        if (l.word === "门" && l.text.slice(l.start - 1, l.start + 5) === "你门的时候") found.men++;
        if (l.word === "得") de++;
        if (l.word === "长") chang++;
      }
    }
    expect(found).toEqual({ duiLe: 0, duiStandalone: 0, duiCited: 0, dei: 0, zhao: 0, men: 0 });
    expect(de, "Level 2 得 de links remain").toBeGreaterThan(0);
    expect(chang).toBe(35);
  });

  test("Level 2 长 links resolve cháng and zhǎng, including explicit pinyin labels", async ({ page }) => {
    const c4 = (await level2Links(page, "04")).filter((l) => l.word === "长");
    const labelled4 = c4.filter((l) => l.text.slice(l.start).startsWith("长 as zhǎng"));
    expect(labelled4.map((l) => l.flagId)).toEqual(["长:zhǎng"]);
    expect(c4.filter((l) => !l.text.slice(l.start).startsWith("长 as zhǎng")).every((l) => l.flagId === "长:cháng")).toBe(true);
    const c13 = (await level2Links(page, "13")).filter((l) => l.word === "长");
    expect(c13.filter((l) => /^长 cháng|^长 is cháng/.test(l.text.slice(l.start))).map((l) => l.flagId)).toEqual(["长:cháng", "长:cháng"]);
    const labelled13 = c13.filter((l) => l.text.slice(l.start).startsWith("长 is zhǎng"));
    expect(labelled13.length).toBeGreaterThan(0);
    expect(labelled13.every((l) => l.flagId === "长:zhǎng")).toBe(true);
    expect(c13.some((l) => l.flagId === "长:zhǎng")).toBe(true);
  });
});
