# Design: Chinese Lessons

This document describes how the Chinese Lessons site is built, the JSON schema for levels and chapter content, and the reasons behind the design. Lessons are grouped by level: Levels 1, 2, 3 and 4 (Level 1 has 15 chapters, 167 entries / 166 unique headwords; Level 2 has 15 chapters; Levels 3 and 4 have 20 chapters each).

## Goals and constraints

- Free static hosting on GitHub Pages (project path `/hsk4-chinese-lessons/`); no backend.
- No framework and no build step; plain HTML, CSS and classic JavaScript.
- Mobile-friendly, keeping the existing visual design.
- Content editable by non-developers: adding or editing a chapter means editing JSON only.
- Old links keep working.
- Support multiple levels (selector on the home page, level-scoped chapters and navigation) without adding content ahead of time.
- Keep old chapter links working (`lesson.html?chapter=01`, `lessons/chapter-01.html`).

## Architecture

### File layout

```
.
├── index.html                  # Home shell with level selector; rendered by assets/index.js
├── lesson.html                 # Single reusable lesson page: lesson.html?level=4&chapter=01
├── flashcards.html             # Flash card page: flashcards.html?level=4&deck=chapter&chapter=01 (deck=flagged, deck=all)
├── assets/
│   ├── style.css               # Stylesheet (look unchanged; small additions for rendered pages, stroke practice, level selector)
│   ├── common.js               # Shared helpers: fetch JSON, levels, URLs, rich-text rendering, DOM builder
│   ├── index.js                # Renders the home page (level selector + active level's chapters) from data/
│   ├── lesson.js               # Renders one chapter from data/chapters/<level>/chapter-XX.json
│   ├── hanzi-practice.js       # Stroke order & writing practice panels (loads Hanzi Writer lazily)
│   ├── pinyin-toggle.js        # Header Pinyin on/off toggle (remembered in localStorage)
│   ├── flashcards.js           # Renders the flash card page (chapter, flagged and level review decks)
│   └── word-popover.js         # Word popovers on lesson pages
├── data/
│   ├── index.json              # Manifest (site text, default level, levels and their ordered chapters)
│   └── chapters/
│       ├── level-1/
│       │   └── chapter-01.json … chapter-15.json # Level 1 Chapters 1 to 15 content (167 entries, 166 unique)
│       ├── level-2/
│       │   └── chapter-01.json … chapter-15.json # Level 2 Chapters 1 to 15 content
│       ├── level-4/
│       │   ├── chapter-01.json # Level 4 Chapter 1 content
│       │   ├── chapter-02.json # Level 4 Chapter 2 content
│       │   ├── chapter-03.json … chapter-20.json # Level 4 Chapters 3 to 20 content
│       └── _template.json      # Blank chapter template (JSON authoring aid; not linked)
├── lessons/
│   └── chapter-01.html         # Redirect stub to ../lesson.html?level=4&chapter=01
├── package.json                # Development only: test scripts and `@playwright/test` (pinned)
├── package-lock.json           # Development only: locked test dependency versions
├── playwright.config.mjs       # Development only: Playwright config (projects, viewports, browser, BASE_URL)
├── tests/                      # Development only: Playwright suite, helpers, data reader, local static server
├── .gitignore                  # Ignores node_modules/ and test report folders
├── robots.txt                  # Disallow all crawling
├── .nojekyll
├── README.md
└── DESIGN.md
```

- `lessons/template.html` was removed; `data/chapters/_template.json` replaces it. The leading underscore keeps it out of the manifest; it is still technically reachable but contains only placeholders.
- `lessons/chapter-01.html` is a redirect stub so bookmarks and old links keep working on GitHub Pages (which cannot do server redirects). It uses a meta refresh, `rel="canonical"`, `location.replace("../lesson.html?level=4&chapter=01" + location.hash)` (so a `#wN` / `#exercises` fragment is preserved) and a fallback link.
- Scripts are plain classic scripts (no modules, no bundler), loaded with `defer`. They share helpers through the global `window.ChineseLessons`. All paths are relative, so the site works under the `/hsk4-chinese-lessons/` project path.
- Data is fetched with `fetch()` at runtime, so opening files via `file://` does not work; preview with a static server.

### Data flow

- **`index.js`**: fetch `data/index.json` → apply `site` text → resolve the active level from `?level=` (absent → `defaultLevel`, else first level; present but unknown → unknown-level state) → build the level selector (`nav.level-nav`, one `a.level-pill` per level linking to `index.html?level=<id>`; the active one gets `aria-current="page"`) → set the level heading (`label`) and optional `summary` → fetch only the active level's chapter files → build one chapter card per entry, linking to `lesson.html?level=<levelId>&chapter=<id>`. The header "Latest chapter" link points to the last chapter of the active level and stays hidden until the data has loaded (and if the level has no chapters). Unknown level: selector with no current pill, message "This level is not available." and a "Go to <default label>" button. Load failure: "Could not load the chapter list." and the selector stays hidden.
- **`lesson.js`**: read `?chapter=` (digits; unpadded values such as `1` are normalised to `01`) and `?level=` (absent or empty → `defaultLevel`; unknown → "Level not found.") → look the chapter id up **within that level only** → fetch its file → render head / TOC / words / exercises / bottom navigation → set the header back-link "← All <label> chapters" → `index.html?level=<levelId>`, `document.title`, meta description and footer (using the level `label`), and scroll to the URL hash. Previous/next are computed from the level's chapter list only and link to `lesson.html?level=<levelId>&chapter=<id>`.

### Rendering and safety

- All text from JSON is inserted with `textContent` / created elements, never `innerHTML`. Rich text uses the structured inline format below, so no HTML lives in the data.
- The rendered markup reproduces the original class names and element structure (same tags, same classes, `lang="zh-Hans"` on Chinese text), so `assets/style.css` produces the original look, including the 600px mobile rules.
- Derived values are computed, not stored: the "Chapter N" label (`parseInt(id)`), "n / total", the subtitle word list, TOC entries, page title, meta description, footer text, and previous/next chapter (manifest order).
- No inline styles or inline event handlers are used. The 10px gap above the dialogue note comes from `.dialogue + .note` in the stylesheet, and "Back to top" is a normal anchor to `id="top"` on `<body>` with CSS smooth scrolling.
- Stroke practice panels are built by `assets/hanzi-practice.js` with the same DOM-only approach; the Hanzi Writer library creates its own SVG inside the panel's target element.

### Error handling

- Missing, malformed or unknown `?chapter=` (e.g. `lesson.html`, `?chapter=99`, `?chapter=abc`) → "Chapter not found." inside `main`, with a link to the level's chapters ("← All Level 4 chapters") when the level is known, otherwise "← All chapters".
- Present but unknown `?level=` on `lesson.html` → "Level not found." with "← All chapters" → `index.html`.
- Present but unknown `?level=` on `index.html` → "This level is not available." with a "Go to <default label>" button; the level selector is shown with no current pill.
- A failed manifest/chapter fetch, a non-OK HTTP status, invalid JSON, or a manifest without a non-empty `levels` array → "Could not load this chapter." / "Could not load the chapter list."
- Error messages are fixed strings created with DOM APIs; raw error text and URL values are never rendered.

### Bottom lesson navigation

`.lesson-nav`, in order:

- left: "← Previous chapter" (only if a previous chapter exists in the same level) → `lesson.html?level=<levelId>&chapter=<prevId>`
- "All <label> chapters" (e.g. "All Level 4 chapters") → `index.html?level=<levelId>`
- "Next chapter →" (only if a next chapter exists in the same level) → `lesson.html?level=<levelId>&chapter=<nextId>`
- "Back to top ↑" at the end, linking to `#top`

On the last chapter of a level with no later chapter (e.g. Level 4 Chapter 20 today), only "All Level 4 chapters" and "Back to top ↑" appear. Previous/next never cross levels. Word anchors are `id="w1"`, `"w2"`, … by position; the exercises anchor is `id="exercises"`. The word menu offers a "Practice exercises ↓" link only when the chapter has exercises.

## Levels and URLs

- The manifest lists levels in ascending display order: Level 1 (`id: "1"`), Level 2 (`id: "2"`), Level 3 (`id: "3"`), and Level 4 (`id: "4"`). `defaultLevel` stays `"4"`, so `index.html`, legacy `lesson.html?chapter=NN` links and `lessons/chapter-01.html` still open Level 4. Each level has an `id` (`"1"`, `"2"`, `"3"`, `"4"`), a `label` (`Level 4`), optional `labelZh` (`第四级`, stored for future use, not rendered yet), optional `kicker` (`Chinese Level 4`, used in the lesson kicker), optional `summary`, and its ordered `chapters`.
- Chapter files live in a per-level folder (`data/chapters/level-4/chapter-01.json`), so chapters with the same number in different levels never collide.
- Home: `index.html` (default level) or `index.html?level=<id>`. Lesson: `lesson.html?level=<id>&chapter=<NN>`. Legacy `lesson.html?chapter=<NN>` uses `defaultLevel`.
- `?level=` is trimmed and compared case-insensitively; an empty value counts as absent. Level and chapter values from the URL are only matched against manifest values and never used to build file paths.
- The level selector is a navigation list of links, not ARIA tabs: every level is a real URL that works with keyboard, middle-click and new tabs without script. The current level is marked with `aria-current="page"`.
- The selector is shown even when only one level exists, so the multi-level structure is visible and grows automatically.
- With Level 2 and Level 4 published, the selector shows a **Level 2 | Level 4** pill switcher on desktop and mobile. `index.html?level=2` lists Level 2 chapters with Level 2 labels ("Flash cards · Level 2", "Review all Level 2 words (N)"), and Level 2 lesson and flash card pages show "← All Level 2 chapters" and Level 2 kickers, titles and footers.
- Site-wide branding ("Chinese Lessons", "中文练习", "Chinese Practice Lessons") does not name a level. Level labels appear in the selector, the level heading, lesson kickers/titles/meta/footers and level back-links.

## Stroke order & writing practice

Each word card on the lesson page ends with a collapsible `<details class="stroke-practice">` panel, "Stroke order & writing practice", implemented in `assets/hanzi-practice.js` with [Hanzi Writer](https://hanziwriter.org/) 3.7.3 (MIT).

- **Data**: the characters come from `word.hanzi`, split into code points and filtered to Han characters (`/\p{Script=Han}/u`). No JSON field is added.
- **Hook**: `lesson.js` calls `window.HanziPractice.createPanel(word.hanzi)` at the end of `renderWord` when that global exists, and appends the returned panel (or nothing if it returns `null`).
- **Lazy loading**: `lesson.html` does not reference the CDN. The first time any panel is opened, `hanzi-practice.js` injects `https://cdn.jsdelivr.net/npm/hanzi-writer@3.7.3/dist/hanzi-writer.min.js` with `integrity="sha384-xd6VpwMU5AxPFzG/nyhXrW70SSR2usiUNV8RrA0wlOjYlCrZyzZC6JiR/mT51pm2"` and `crossorigin="anonymous"`. Hanzi Writer then loads stroke data per character from `https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1/<char>.json` (Arphic Public License).
- **Characters**: words with 2+ Han characters get selector pills; the first is active. Switching stops the preview loop, cancels the quiz, and mounts both writers for the new character, keeping the Loop and Outline settings.
- **Layout**: two panes inside `.stroke-layout`. From 560 px up they sit side by side: a compact preview column (120 × 120 box, Replay and Loop stacked) and the writing pane (240 × 240 box, Outline and Try again, status line). Below 560 px they stack: a compact strip with the preview box on the left (96 × 96; 88 × 88 below 360 px) and its label plus Replay/Loop on the right, above the writing pane (220 × 220; 200 × 200 below 360 px). On a 390 × 664 phone the open panel is about 607 px tall, so the preview and the whole writing canvas are visible together.
- **Preview**: its own Hanzi Writer instance (`showOutline: true`, `padding: 6`, `delayBetweenLoops: 1500`, `delayBetweenStrokes: 400`, `strokeAnimationSpeed: 1`). Loop is on by default and starts `loopCharacterAnimation()`, including when `prefers-reduced-motion: reduce` is set; it can be turned off anytime with the Loop button. Replay restarts the loop when Loop is on, or plays once when it is off. Turning Loop off calls `showCharacter()`, which cancels the loop; `pauseAnimation()` is not used because it only pauses and the loop would resume later. The loop is also stopped when the panel closes or the character changes.
- **Writing canvas**: its own Hanzi Writer instance (`showCharacter: false`, `padding: 6`, `drawingWidth: 26`, `showHintAfterMisses: 3`, `highlightOnComplete: true`). It enters `quiz()` as soon as the character is ready. **Outline** shows or hides the guide without resetting progress. **Try again** runs `cancelQuiz()`, `hideCharacter({ duration: 0 })` and a new `quiz()`, keeping the Outline setting. The status line (`role="status"`) reports the start prompt, stroke progress, mistakes and completion with the mistake count.
- **Touch**: the writing box uses `touch-action: none`, `user-select: none` and `-webkit-touch-callout: none`; a CSS 田字格 grid sits behind both SVGs. Each writer is sized to its own box and updated with `updateDimensions()` on resize; Hanzi Writer maps pointer positions through the SVG's screen transform, so touch stays accurate when the SVG is scaled.
- **Two writers per panel**, one per pane, each sized to its own target.
- **Errors**: if the library cannot load, the panel says "Stroke practice could not be loaded. Check your internet connection and try again." and retries on the next open. If a character's stroke data fails (`onLoadCharDataError`), the panel says so and other characters stay selectable. The lesson itself is unaffected.

## Word menu for large chapters

Each lesson page starts with an "In this chapter" word menu, rendered by `renderToc()` in `assets/lesson.js`. Level 4 Chapters 1 to 20 follow textbook Lessons 1 to 20 and hold 29 to 33 words each, so the earlier two-column numbered list (one column on phones) grew too tall to scan, especially on phones. The menu is now a compact chip grid inside a collapsible panel.

- **Structure**: `<details class="toc" open>` with a `<summary>` holding `<strong>In this chapter</strong>` and a right-aligned count `<span class="toc-count">32 words</span>`. It is open by default; readers can collapse it to jump straight to the word cards. Native `<details>` needs no JavaScript.
- Inside, `<nav aria-label="Words in this chapter">` holds `<ol class="toc-grid">` with one chip per word, then `<p class="toc-foot"><a href="#exercises">Practice exercises ↓</a></p>` (only when the chapter has exercises).
- **Chip**: one link to `#wN` containing `<span class="toc-num" aria-hidden="true">` (the number) and `<span class="toc-word">` with `<span class="toc-hanzi" lang="zh-Hans">` and `<span class="toc-py">` (the pinyin, underneath on wider screens). The link's `aria-label` is "<n>. <hanzi> <pinyin> — <shortMeaning>", so screen readers still get the pinyin and gloss. The gloss is no longer shown as visible text in the menu; it stays on the word card.
- **Targets**: every chip and the summary are at least 44 px tall, matching the touch-target size of the stroke buttons and level pills.
- **Breakpoints**:
  - Wider than 600 px (desktop/tablet): `grid-template-columns: repeat(auto-fill, minmax(150px, 1fr))`; each chip shows number, hanzi and pinyin. This gives 5 columns at 1280 px.
  - `max-width: 600px` (phones): 4 columns; chips show number and hanzi only. The pinyin is hidden visually (`display: none`) but stays in the accessible name, which avoids pinyin breaking mid-word.
  - `max-width: 359px` (small phones): 3 columns.
- **Content scale for textbook-sized chapters**: each word keeps the same `schemaVersion 2` fields and key order, with 3 usage notes and 2 original example sentences. The three exercise sections keep their structure: Exercise A has one blank per word with each word used once (30 to 33 items). Empty fill-in blanks render as a visible 70 px underline (`.blank`), and numbered dialogue blanks show （1） to （10）. Exercise B has 12 items, and Exercise C is a short dialogue with 10 numbered blanks. All explanations, examples and exercises are original; no textbook passages are copied.

## JSON schema reference

Notation: required unless marked optional. "RichText" is defined below.

### data/index.json

```jsonc
{
  "schemaVersion": 2,
  "site": {                          // optional; the HTML shell holds the current text as defaults
    "title": "Chinese Lessons · 中文练习",
    "description": "Ongoing Mandarin Chinese practice lessons: …",
    "kicker": "Mandarin Chinese · 中文练习",
    "heading": "Practice lessons",
    "intro": "Each chapter covers a small group of Chinese words: …",
    "footer": "Chinese Lessons · new chapters are added as they are studied"
  },
  "defaultLevel": "4",            // optional; level used when ?level= is absent; falls back to levels[0]
  "levels": [                        // required, 1+, display order in the level selector
    {
      "id": "2",                     // Level 2, listed first; chapters in data/chapters/level-2/
      "chapters": [ { "id": "01", "file": "chapters/level-2/chapter-01.json" } /* … */ ]
    },
    {
      "id": "4",                     // unique, digits /^[1-9][0-9]*$/ as a string, used in URLs (?level=4); folder is level-<id>
      "label": "Level 4",              // pills, level heading, back-links, lesson title/meta/footer
      "labelZh": "第四级",         // optional; reserved, not rendered yet
      "kicker": "Chinese Level 4",       // optional; lesson kicker "Chapter N · <kicker>"; defaults to label
      "summary": "…",                // optional; shown under the level heading (omitted for level 4 today)
      "chapters": [                  // required array (may be empty); order defines cards, previous/next, latest
        { "id": "01", "file": "chapters/level-4/chapter-01.json" }
      ]
    }
  ]
}
```

- `chapters[].id`: zero-padded string, unique within its level. `chapters[].file`: path relative to `data/`, by convention `chapters/<levelId>/chapter-<id>.json`.
- Title and words are not repeated here; they come from the chapter file.
- Schema version 1 (top-level `chapters`) is no longer read.

### data/chapters/<level>/chapter-XX.json

```jsonc
{
  "schemaVersion": 2,
  "id": "01",                        // must equal the manifest id within its level and the filename number
  "title": "简单的爱情 (Simple Love)",
  "words": [ Word, ... ],            // 1+
  "dialogues": [ Dialogue, ... ],    // optional; omit or [] = no Dialogues section
  "exercises": [ Exercise, ... ]     // optional; omit or [] = no exercises section and no TOC "Practice exercises" entry
}
```

**Word**

```jsonc
{
  "hanzi": "安排",
  "pinyin": "ānpái",
  "pos": ["verb", "noun"],           // 1+ strings, one badge each, in order
  "meaning": "to arrange, to plan, to schedule; an arrangement, a plan",
  "shortMeaning": "to arrange",      // included in the word-menu chip's accessible name
  "usage": [ RichText, ... ],        // one entry per bullet under "Usage & patterns"
  "examples": [                      // normally 2–3 (the renderer accepts any count)
    { "zh": RichText, "pinyin": "Qǐng bāng wǒ ānpái yíxià míngtiān de huìyì.", "en": "Please help me arrange tomorrow’s meeting." }
  ]
}
```

**Exercise**

```jsonc
{
  "id": "A",                         // used for anchors/progress keys; unique in chapter
  "title": "A. Fill in the blank",
  "intro": RichText,                 // optional; rendered as <p class="note"> before the body (Exercise A note)
  "items": [ RichText, ... ],        // optional; rendered as <ol><li>… (Exercises A and B).
                                     //   May also be { "lang": "zh-Hans", "content": [ ... ] } to put lang on the <ol>.
  "dialogue": [ DialogueLine, ... ], // optional; rendered as <div class="dialogue" lang="zh-Hans"> with one <p> per line (Exercise C)
  "note": RichText,                  // optional; <p class="note"> after the body (Exercise C word bank + question)
  "answers": {                       // optional; rendered as <details class="answers"><summary>Show answer key</summary>
    "list": [ RichText, ... ],       //   ordered list (A, B); may be a language wrapper to put lang on the <ol> (Exercise A)
    "paragraphs": [ RichText, ... ], //   paragraphs (C); a key may use either or both, list first
    "summary": "Show answer key"     //   optional label override
  }
}
```

- An exercise uses `items` or `dialogue` (or both, list first), which keeps future exercise types possible.
- Language attribute: wherever the original HTML puts `lang="zh-Hans"` on a list or paragraph (Exercise A items `<li>`, Exercise A answer `<ol>`, B answer items that are Chinese, C answer paragraphs), the RichText is wrapped in `{ "lang": "zh-Hans", "content": ... }`. The renderer puts `lang` on the containing `<li>`, `<p>` or `<ol>`. A plain string or segment array gets no `lang` attribute. Word-card hanzi and example `.zh` keep `lang="zh-Hans"` automatically.

**DialogueLine**

```jsonc
{ "speaker": "小李", "text": RichText }   // rendered <p><b>小李：</b>…</p>; speaker optional for narration lines
```

### RichText (inline content)

A RichText is one of:

- a plain string: `"Please attend…"`
- an array of segments, where each segment is a string or one of:
  - `{ "pattern": "安排 + noun" }` → `<span class="pattern">…</span>`
  - `{ "blank": "" }` → `<span class="blank"></span>` (empty fill-in blank)
  - `{ "blank": "（1）" }` → `<span class="blank">（1）</span>` (numbered dialogue blank)
  - `{ "b": "…" }` → `<b>…</b>` (bold; e.g. target word in an example)
  - `{ "zh": "…" }` → `<span lang="zh-Hans">…</span>` (Chinese inside English text)
- a language wrapper: `{ "lang": "zh-Hans", "content": <string or segment array> }` → the containing `<li>`/`<p>`/`<ol>` gets `lang="zh-Hans"`.

All segment text is plain text; characters such as `&`, `<`, curly quotes ’ “ ”, full-width punctuation （ ） and ideographic spaces are written literally in UTF-8 JSON (only ` " ` and ` \ ` need JSON escaping).

### Mapping of the original HTML to JSON

| Original HTML | JSON |
|---|---|
| Home hero/footer/title/description | `index.json` `site` (or the shell defaults) |
| Chapter card title/meta/chips/button | chapter `id` + `title`; `words[].hanzi`/`pinyin`; count = `words.length` |
| "Latest chapter" | last chapter of the active level |
| Level selector / level heading | `levels[].id`, `levels[].label`, optional `summary` |
| Lesson title/meta description | derived from `id`, `title`, `words[].hanzi` |
| Kicker, h1, subtitle | derived |
| Word-menu chip: number, hanzi, pinyin (pinyin hidden visually on phones); accessible name includes hanzi, pinyin and shortMeaning | `words[].hanzi`, `pinyin`, `shortMeaning` |
| "n / 7" | derived from position and `words.length` |
| pos badges | `words[].pos[]` |
| Meaning | `words[].meaning` |
| Usage bullets, `.pattern` spans | `words[].usage[]` with `{pattern}` segments |
| Example zh/py/en | `examples[].zh` / `pinyin` / `en` |
| Exercise A note with word bank | `exercises[A].intro` |
| Exercise A items with empty blanks | `exercises[A].items[]` with `{blank:""}`, lang wrapper |
| Exercise A answer list (zh, lang on `<ol>`) | `answers.list` as a lang wrapper around the list |
| Exercise B mixed items and zh spans | `exercises[B].items[]` with `{zh}` segments |
| Exercise B answers, some zh | `answers.list`, per-item lang wrapper where present |
| Exercise C heading "C. Short dialogue" | `exercises[C].title` |
| Dialogue lines, bold speakers, numbered blanks | `dialogue[]` `{speaker, text with {blank:"（n）"}}` |
| Exercise C note (word bank + question), inline margin style | `exercises[C].note`; spacing moved to CSS (`.dialogue + .note { margin-top: 10px; }`) |
| Exercise C answers: 3 paragraphs (2 zh, 1 en) | `answers.paragraphs` |
| Bottom nav | generated from the level's chapter order |

### Example (Chapter 1, abridged)

```jsonc
{
  "schemaVersion": 2,
  "id": "01",
  "title": "简单的爱情 (Simple Love)",
  "words": [
    {
      "hanzi": "俩",
      "pinyin": "liǎ",
      "pos": [
        "numeral",
        "measure word"
      ],
      "meaning": "two (people); a spoken fusion of 两个",
      "shortMeaning": "two (people)",
      "usage": [
        [
          "俩 already contains the meaning of 个, so never add 个 after it: ",
          {
            "pattern": "我们俩 / 他们俩 / 你们俩"
          },
          ", not 我们俩个."
        ],
        [
          "Mostly used for people, often right after a pronoun: 我们俩 (the two of us), 哥儿俩 (the two brothers)."
        ],
        [
          "In writing or formal speech, use ",
          {
            "pattern": "两 + 个 + noun"
          },
          " instead: 两个朋友 (two friends)."
        ]
      ],
      "examples": [
        {
          "zh": "我们俩是在朋友的生日会上认识的。",
          "pinyin": "Wǒmen liǎ shì zài péngyou de shēngrìhuì shàng rènshi de.",
          "en": "The two of us met at a friend’s birthday party."
        },
        {
          "zh": "他们俩每天一起坐地铁上班。",
          "pinyin": "Tāmen liǎ měitiān yìqǐ zuò dìtiě shàngbān.",
          "en": "The two of them take the subway to work together every day."
        }
      ]
    }
  ],
  "exercises": [
    {
      "id": "A",
      "title": "A. Fill in the blank",
      "intro": [
        "Choose the best word for each blank: ",
        {
          "zh": "俩 · 印象 · 深 · 熟悉 · 不仅 · 性格 · 开玩笑 · 从来 · 最好 · 共同 · 适合 · 幸福 · 生活 · 刚 · 浪漫 · 够 · 缺点 · 接受 · 羡慕 · 爱情 · 星星 · 即使 · 加班 · 亮 · 感动 · 自然 · 原因 · 互相 · 吸引 · 幽默 · 脾气 · 法律"
        },
        ". Each word is used once."
      ],
      "items": [
        {
          "lang": "zh-Hans",
          "content": [
            "我们",
            {
              "blank": ""
            },
            "是在同一个城市长大的，从小就认识。"
          ]
        }
      ],
      "answers": {
        "list": {
          "lang": "zh-Hans",
          "content": [
            "俩（我们俩是在同一个城市长大的。The two of us grew up in the same city.）"
          ]
        }
      }
    },
    {
      "id": "C",
      "title": "C. Short dialogue",
      "dialogue": [
        {
          "speaker": "小美",
          "text": [
            "听说你",
            {
              "blank": "（1）"
            },
            "交了一个男朋友？他怎么样？"
          ]
        }
      ],
      "note": [
        "Word bank: ",
        {
          "zh": "刚 · 深 · 不仅 · 共同 · 幸福 · 加班 · 即使 · 缺点 · 脾气 · 接受"
        },
        ". Then answer: ",
        {
          "zh": "王阳有什么缺点？他现在怎么做？"
        }
      ],
      "answers": {
        "paragraphs": [
          {
            "lang": "zh-Hans",
            "content": "（1）刚　（2）深　（3）不仅　（4）共同　（5）幸福　（6）加班　（7）即使　（8）缺点　（9）脾气　（10）接受"
          },
          {
            "lang": "zh-Hans",
            "content": "王阳的脾气有点儿急，不过他已经在努力改了。"
          },
          "Wang Yang is a bit quick-tempered, but he is already trying hard to change."
        ]
      }
    }
  ]
}
```

Optional bold target word in a future example: `"zh": ["请帮我", { "b": "安排" }, "一下明天的会议。"]`

**Dialogue** (chapter-level `dialogues`)

```jsonc
{
  "title": "Dialogue 1: 刚认识的时候 (When we first met)",
  "lines": [
    {
      "zh": "林娜：你们俩是怎么认识的？",       // Chinese, including the speaker prefix
      "pinyin": "Lín Nà: Nǐmen liǎ shì zěnme rènshi de?",
      "en": "Lin Na: How did you two meet?"
    }
  ]
}
```

## Dialogues section

A chapter file may carry an optional top-level `dialogues` array, placed between `words` and `exercises`. When it is a non-empty array, `lesson.js` renders a **Dialogues** section (`section.dialogues`, `h2#dialogues` "Dialogues") after the word cards and before Practice Exercises. Currently only Level 4 Chapter 1 has dialogues (three dialogues of four lines each); other chapters are unchanged.

- Each dialogue is an `article.dialogue-block` with its `title` as an `h3`. Each line is a `div.dialogue-line` with three paragraphs in order: `p.zh` (`lang="zh-Hans"`), `p.py` and `p.en`. Speaker prefixes are kept exactly as written in the JSON.
- A short legend under the heading says "Highlighted words are this chapter's study words."
- **Highlighting**: the chapter's study words (`words[].hanzi`) are wrapped in `<mark class="study-word">` (light warm background, bold) in the Chinese and pinyin of dialogue titles and lines. English is never highlighted, and neither is the speaker prefix before the colon (`：` in Chinese, `:` in pinyin and titles). The text itself is not changed; the marks are DOM nodes built with `document.createElement`, never `innerHTML`.
- **Chinese matching**: scan left to right and prefer the longest study word at each position.
- **Pinyin matching**: the line is split into whitespace/punctuation-separated tokens. Starting at each token, consecutive tokens separated only by spaces are joined and compared (case-insensitively) with each study word's `pinyin`, longest first, so `Zuì hǎo`, `Shúxī` and `Jíshǐ` match. Only whole tokens match, so a study word never matches inside a longer pinyin word. `bú gòu` highlights `gòu`.
- **Separable 开玩笑**: in `我从来不开这种玩笑`, `开` and `玩笑` are highlighted separately; in pinyin, `kāi wánxiào` is highlighted as a whole when contiguous, and `kāi` and `wánxiào` separately when other words come between them.

## Pinyin toggle

`index.html` and `lesson.html` show a small `<button type="button" class="pinyin-toggle" id="pinyin-toggle">` in the site header, between the brand and the header navigation. It is labelled "Pinyin on" or "Pinyin off" and carries `aria-pressed` (`true` when pinyin is shown). The button is `hidden` in the HTML and revealed by `assets/pinyin-toggle.js`, so no inactive control appears without JavaScript.

- **Sticky header**: `.site-header` is `position: sticky; top: 0`, so the control stays visible while scrolling. The header remains in the document flow and does not overlay content. Anchor targets (`section.word`, `section.exercises`, `section.dialogues`, `details.toc`) have `scroll-margin-top: 120px` so jumps to `#wN`, `#exercises` or `#dialogues` do not land under the header.
- **Default and storage**: pinyin is on by default. The choice is stored in `localStorage` under `chinese-lessons.pinyin` (`"on"` or `"off"`) and shared by the home page and every chapter, including later visits. If storage is unavailable (blocked or full), the page defaults to on and the toggle still works for the current page. A `storage` event keeps other open tabs in sync.
- **No flash**: `pinyin-toggle.js` is loaded in `<head>` without `defer`. It reads storage and adds `pinyin-off` to `<html>` before the body is parsed, so hidden pinyin is never painted and then removed.
- **Hidden elements when off** (`display: none`, no blur, fade or placeholder): home-page word-chip pinyin (`.word-chips li small`), word-menu pinyin (`.toc-py`), word-card pinyin (`.word-head .pinyin`), example pinyin (`.example .py`), dialogue pinyin (`.dialogue-line .py`) and any `.py` line inside exercises. On phones the word-menu pinyin is already hidden by the existing `max-width: 600px` rule, and turning pinyin back on does not reveal it there.
- **Accessible names**: while pinyin is off, the word-menu chip `aria-label` drops the pinyin (for example "1. 俩 — two (people)"). The original label is kept in `data-label-pinyin` on the link, and a `MutationObserver` re-applies the current state when lesson content is rendered.
- **Not affected**: the English word "pinyin" in prose such as the home-page intro, and incidental pinyin written inside usage-note text, stay as written. No lesson JSON is changed.

## Flash cards

`flashcards.html` is a flash card page rendered by `assets/flashcards.js` (classic script, `defer`), reusing `assets/common.js` and `assets/pinyin-toggle.js`. It uses only the words already published in the chapter files (`words[]` of chapters listed for the level in `data/index.json`); no new learning content is generated.

- **Page and URLs**: `flashcards.html?level=4&deck=chapter&chapter=01` (chapter deck), `flashcards.html?level=4&deck=flagged` (flagged deck) and `flashcards.html?level=4&deck=all` (level review deck). `?level=` follows the existing level rules (absent → `defaultLevel`, unknown → "Level not found."). `?chapter=` is normalised like the lesson page (`1` → `01`) and is only used for `deck=chapter`. `deck` is trimmed and lower-cased; an unknown or missing `deck` opens the given chapter deck when a valid `chapter` is present, otherwise the level review deck. `deck=chapter` with a missing, malformed or unknown chapter shows "Chapter not found." with the deck chooser still visible and a "← All <label> chapters" link. A failed manifest/chapter fetch or invalid JSON shows "Could not load the flash cards." with a link back to the level's chapters. Error texts are fixed strings built with DOM APIs; raw errors and URL values are never rendered. Card position and flip state are not in the URL, so every visit or reload starts at the first card, front side up. Switching decks updates the URL with `history.replaceState`, so Back returns to the page the reader came from. `common.js` provides `flashcardsUrl(levelId, deck, chapterId)`.
- **Entry points**: each lesson page links to its chapter deck ("Flash cards for this chapter", styled as a secondary button) under the "In this chapter" word menu and in the bottom `.lesson-nav`, after "Next chapter →" (or after "All <label> chapters" when there is no next) and before "Back to top ↑". The home page shows a "Flash cards · <level label>" panel under the level heading block, before the chapter list, with "Flagged words (N)" and "Review all <level label> words (M)". Chapter cards on the home page have no flash card links. The panel is hidden when the level has no chapters, on the unknown-level state and on the load-error state.
- **Deck chooser**: three toggle buttons (`aria-pressed`) in a `role="group"` labelled "Deck": "Chapter <N> words" (or "Chapter words" until a chapter is in context), "Flagged words (N)" (updated live) and "All <level label> words (M)". A native `<select>` labelled "Chapter" lists the level's chapters as "Chapter N · <title>"; choosing one opens that chapter deck, and pressing the chapter option opens the deck of the chapter currently shown in the select. Opened from the chapter list, the select shows the first chapter. Switching decks starts the new deck at its first card, front side.
- **Card and flipping**: the front shows only the `hanzi` (large, centred, `lang="zh-Hans"`) and the hint "Tap to show the answer". The back reuses the lesson word-card markup and classes: `hanzi`, `.word-head .pinyin`, `.pos` badges, "Meaning:", "Usage & patterns" with the usage list, "Example sentences" with each example's `zh`, `.py` and `en`, and a muted "Chapter N" source line; there is no stroke-practice panel. The flip control is a `div` with `role="button"` and `tabindex="0"` rather than a `<button>`, because the back contains block content (headings, lists, paragraphs, divs) that is not valid inside a button. Its accessible name is the hanzi plus "Show answer" (front) or "Show front" (back). Tapping the card, pressing Enter or Space while it is focused, or pressing the separate "Show answer" / "Show front" button flips it; switching is instant. A click that ends a text selection on the back does not flip. Every transition to another card shows the front (characters only): the top or bottom Previous / Next buttons, Left/Right arrow keys, a left/right swipe, switching decks or choosing a chapter, unflagging the current card in the flagged deck, and a cross-tab `storage` event when the word displayed at the current position changes to a different word (if the same word stays displayed, its side is kept). Left/Right arrow keys move to the previous/next card when focus is inside the flash card area and not in the chapter select.
- **Deck contents and order**: a chapter deck lists the chapter's `words[]` in file order. The level review deck lists every word of every published chapter of the level, chapters in manifest order and words in file order (Level 4: 622 distinct words from 623 entries, because 省 is listed in both Chapter 13 and Chapter 14). The flagged deck is the same level-wide order filtered to flagged words.
- **Flag identity and storage**: a flag identifies a word in a level: key `<levelId>:<hanzi>` with `hanzi` trimmed (for example `4:份`). Repeated occurrences of the same `hanzi` in a level share one flag; in the level-wide decks a repeated `hanzi` appears only once (first occurrence), while a chapter deck shows each entry as listed. Flags are stored in `localStorage["chinese-lessons.flags"]` as a JSON object mapping keys to `true`; unflagging removes the key. Missing, unreadable or malformed values mean no flags. If storage is unavailable, flags work for the current page visit only. A `storage` event for this key refreshes the flag button, counts and flagged deck in other open tabs. The flag helpers live in `common.js` because the home-page panel also counts flagged words.
- **Flag control**: "☆ Flag for review" / "★ Flagged for review" (`aria-pressed`), shown on both sides of the card at the top right, outside the flip control.
- **Unflagging**: in the flagged deck, unflagging removes the card and shows the following card, front side up; if it was the last card, the new last card is shown; if the deck becomes empty, the empty state is shown. In the chapter and review decks the card stays. A polite live region announces "Removed from flagged words."
- **Empty flagged deck**: "No flagged words in <level label> yet." and "Use “Flag for review” on any card to add it here.", with links "Review all <level label> words" and "← All <level label> chapters". The chooser stays visible; no card, flip or navigation controls are shown.
- **Previous / next**: two navigation bars, one directly above `.flash-card-area` and one below the card, both inside `#flash-stage` and kept in sync. Each has "← Previous", the position "Card k of n" and "Next →", plus a muted "End of deck" on the last card. Only the top counter has `aria-live="polite"`, so the position is announced once per move. "Show answer" / "Show front" appears only in the bottom bar. The bars carry `data-controls="top"` and `data-controls="bottom"`, so activating a button (or pressing an arrow key on it) keeps focus on the same bar's button, falling back to `.flash-card` if that button becomes disabled at the start or end of the deck. If a card change happens while the page is scrolled down past the top of `#flash-stage`, the top of `#flash-stage` is scrolled into view below the sticky header (instantly under `prefers-reduced-motion`). No wrapping. Previous is disabled on the first card and Next on the last; a one-card deck disables both. On the last card a muted "End of deck" appears. Moving resets the card to the front.
- **Touch swipe**: `.flash-card` listens for `touchstart`, `touchend` and `touchcancel` with `{ passive: true }` and has `touch-action: pan-y`, so vertical scrolling stays native. A swipe counts only for a single finger, when no text is selected inside the card, and when `|dx| >= 50` px, `|dx| >= 1.5 × |dy|` and the touch lasts at most 600 ms. Swiping left (`dx < 0`) goes to the next card and swiping right (`dx > 0`) to the previous card; both show the front and stop at the deck ends. After a recognised swipe, clicks on `.flash-card` are ignored for 400 ms so the trailing synthetic click never flips the card. Mouse dragging is not treated as a swipe.
- **Pinyin**: `flashcards.html` loads `pinyin-toggle.js` in `<head>` without `defer` and has the same header button in the sticky header. The back reuses `.word-head .pinyin` and `.example .py`, so the existing `html.pinyin-off` rule hides them; the front never shows pinyin.
- **Header and links**: the brand links to `index.html`; the header link reads "← All <level label> chapters" (generic "← All chapters" when the level is unknown). When a chapter deck is active, "Back to Chapter N" under the controls links to `lesson.html?level=<levelId>&chapter=<id>`. The title is "Flash cards · <deck name> · <level label> · Chinese Lessons". Without JavaScript the page shows "This page needs JavaScript to show flash cards." with a link to the chapters.


- **Full-screen mode**: the top control bar of `flashcards.html` has a "⛶ Full screen" button (`[data-action="fullscreen"]`, only rendered when the deck has cards). Entering adds `fc-fullscreen` to `body` and `html`: the header, footer, head block, deck chooser, top and bottom control bars and the back link are hidden, and `#flash-stage` becomes a fixed overlay filling the viewport (`height: 100vh; height: 100dvh`, padded by `env(safe-area-inset-*)`). `flashcards.html` sets `viewport-fit=cover` so safe-area insets are reported on notched phones. The page also requests native fullscreen on `document.documentElement` (not `#flash-stage`, which `rerender` replaces); a rejected or unsupported request is swallowed and the CSS overlay stays. A pinned `.flash-fs-bar` (`data-controls="fs"`, hidden outside full-screen mode) holds ← Previous, "Card k of n", Next →, a Pinyin button and "× Exit" (`aria-label="Exit full screen"`). The Pinyin button clicks the header `#pinyin-toggle`, the single source of truth, and copies its label and `aria-pressed`; it is resynced after every `rerender` and on `storage` events. Exit happens through "× Exit", Escape (document-level keydown), or the browser leaving native fullscreen: `fullscreenchange`/`webkitfullscreenchange` exit overlay mode only when `nativeFsEntered` is true, so a rejected request never closes the overlay. Exit returns focus to the Full screen button and keeps the card index and side. If the deck becomes empty while in full-screen mode (unflagging the last flagged card, or a cross-tab change), or the deck changes, full-screen mode ends before rendering. Flag for review stays pinned in `.flash-card-top`, and the back side scrolls inside `.flash-card`, so the bar and flag stay reachable. Card changes in full-screen mode reset the card's scroll to the top instead of scrolling the window. Below 361 px wide, the normal top bar lays out as a grid so the Full screen button shares the first row with Previous and Next and the "Card k of n" counter moves to a second row, keeping the button visible without scrolling at 320×568.

## Homographs and flag keys

`assets/common.js` provides shared helpers:

- `H.normPinyin(p)`: `String(p || "").trim().toLowerCase()`.
- `H.homographsOf(chapters)`: scans a level's chapters (each `{ words }` or `{ chapter: { words } }`) and returns `{ [hanzi]: true }` for every `hanzi` that appears with more than one distinct `normPinyin` in that level.
- `H.wordFlagId(hanzi, pinyin, homographs)`: returns `hanzi + ":" + normPinyin(pinyin)` when `homographs[hanzi]` is set, otherwise `hanzi`.

Flags are stored as `"<levelId>:<flagId>"`. A word repeated with the same pronunciation (Level 4 省 `shěng`, Chapters 13 and 14) is not a homograph, so it stays one card with the key `4:省`, and flags saved before this change keep working. Level 2 长 is a true homograph: `cháng` ("long", Chapter 4) and `zhǎng` ("to grow", Chapter 13). With all 15 chapters published, the all-level deck shows two 长 cards with independent keys `2:长:cháng` and `2:长:zhǎng` (172 cards from 172 entries and 171 distinct characters).

The flash card page (`assets/flashcards.js`) and the landing flash card panel (`assets/index.js`) deduplicate the level-wide decks and counts by this flag id, and read and write flags with it. `levelUniqueWordCount()` in `tests/data.js` deduplicates by `(hanzi, normPinyin)` to match.

## Word popovers

`assets/word-popover.js` (classic script, `defer`, loaded before `assets/lesson.js` on `lesson.html` only, so it is available when the lesson renders,) turns occurrences of the current level's published learning words in lesson text into buttons that open a small popover. The home page and flash card page are unchanged.

**Loading and degradation.** After `lesson.js` has rendered the chapter and called `scrollToHash()`, it calls `window.WordPopover.linkLesson(...)` inside a `try`/`catch`. The module uses the current chapter's data already in memory and loads every other chapter of the current level from the manifest (`H.levelChapters`) in parallel, each with its own failure handler, so a missing or invalid sibling chapter only removes that chapter's words. The dictionary holds every word of every published chapter of the level, in manifest order; if a hanzi appeared in two chapters, the earliest wins. Each entry is `{ hanzi, pinyin, pos, meaning, usage, chapterId, anchor: "w" + (i + 1) }`. If `word-popover.js` fails to load or throws, the lesson works as before. Nothing under `data/` changes.

**Matching.** Text is matched with `Intl.Segmenter("zh-Hans", { granularity: "word" })`:
- *Whole-segment longest match*: consecutive segments that together equal a learning word (longest first).
- *Boundary-prefix rule*: a multi-character learning word that starts at a segment boundary and ends inside the next segment, for example 一切都 (一切), 从来没 (从来), 最好的 (最好), 百分之十 (百分之).
- *Audited split table*: a fixed list of whole segment strings in which a fused learning word keeps its meaning, for example 一份 → 份, 不够 → 够, 交给 → 交, 留下 → 留, 一台 → 台, 并不 → 并, 做生意 → 生意, 好消息 → 消息.
- *Separable 开玩笑*: when a segment `开` or `开个` and a later segment `玩笑` occur in the same text, the 开 and 玩笑 are linked to 开玩笑.
- *Context guards*: after the matches are sorted, a filter removes single-character links where the character is a different word, a grammatical particle or part of a name (see below). It only removes links and never adds any; the fallback is unchanged.
- *Fallback*: without `Intl.Segmenter`, plain left-to-right longest match over learning words of two or more characters; no single-character word is linked. This can add a few cross-boundary matches (可以为 → 以为, 聚聚会 → 聚会, 苹果汁 → 果汁).

**Audit summary.** Across the 1,835 linkable text units of Level 4 Chapters 1 to 7 the chosen algorithm gives 3,313 matches, 557 of them single-character words, plus 6 separable parts. Compounds with their own meaning stay unlinked, for example 漂亮, 明亮, 身份证, 刚才, 年轻, 内容, 阳台, 而且, 而是, 满意, 手指 and 提高, as do the cross-boundary substrings 以为 in 可以为, 聚会 in 聚聚会 and 果汁 in 苹果汁.

**Context guards (Chapters 1 to 20 audit).** An audit of every single-character link across Level 4 Chapters 1 to 20 found 90 false links in 7 words. `isBlockedSingle` removes them:

| Word (card) | Removed links | Context |
|---|---|---|
| 得 dé "to get" (Chapter 9) | 66 | the structural particle de (写得不好, 感动得哭了, also after an exercise blank) and the modal děi "must" (我得走了) |
| 干 gàn "to do" (Chapter 17) | 6 | gān "dry": 皮肤干, 有点儿干, 太干, 比较干 |
| 刚 gāng "just" (Chapter 1) | 5 (+1 later) | the name 小刚; later also 刚好 (see below) |
| 云 yún "cloud" (Chapter 17) | 5 | the name 小云 |
| 擦 cā "to wipe" (Chapter 7) | 3 | 橡皮擦 "eraser" |
| 火 huǒ "fire" (Chapter 18) | 3 | 火车 "train" |
| 空 kōng "empty" (Chapter 14) | 2 | kòng "blank": 两空, 在空里 |

- **得**: a single 得 is kept only when it is cited alone (no Chinese character directly before or after it, as in a usage note or an answer label) or when the next character is 到, 了, 第 or 奖 (得到, 得了, 得第一名, 得奖). Every other 得 that touches a Chinese character is dropped. If a later chapter uses 得 dé before another noun, add that character to `DE_GET_NEXT`.
- **Names**: 刚 and 云 are dropped when the character before them is 小. Add other names whose second character is a single-character word to `NAME_FORMS`.
- **干 / 擦**: dropped when the character before them is 肤, 儿, 太 or 较 (干) or 皮 (擦). A future 很干 would need 很 added to `SKIP_LEFT` for 干.
- **火 / 刚**: 火 is dropped when the next character is 车 (火车). 刚 is dropped when the next character is 好 (刚好, a synonym of 正好), found in the Chapter 2 usage note of 正好 during the live review.
- **空**: dropped inside the forms 两空 and 在空里.
- **Kept**: the valid links 接着干, 空座位, 是空的, 用火, 很火, 擦干净, 我刚, 的云, and 之 inside 百分之 (百分之 is its own dictionary word, so it is matched whole). Standalone citations of another reading in usage notes, such as 干 gān in the 干杯 note, stay linked because the card explains the other reading.
- **Result**: across all 20 chapters the audit guards remove exactly these 90 links (9,636 links before, 9,546 after) and add none. The later 刚好 guard removes one more link (9,545 remain), and the other 35 links to 刚, including 我刚, stay. The Playwright suite checks the false-positive contexts and the surviving valid links.

**DOM scope.** Linked: Chapter 1 dialogue titles and Chinese lines (including text inside `mark.study-word`), usage notes, example `.zh` sentences, exercise titles, notes, items, Exercise C dialogue lines, and answer keys. Not linked: word-card heads and meanings, the lesson head and subtitle, the word menu, stroke practice, pinyin, English lines, blanks, speaker labels (Exercise C `<b>` prefixes and dialogue text up to the first `：` or `:`), navigation, header and footer.

**Trigger.** Each match becomes a `<button type="button" class="word-ref" data-word="…">` with a subtle dotted underline. Because Chrome lays out a normal inline `<button>` as an atomic inline-block that cannot break between characters, the button uses `display: contents`, so a linked word wraps like plain text. Chrome does not focus a `display: contents` button, so the text sits in an inner `<span class="word-ref-text" tabindex="0">`, which is the tab stop, draws the underline and focus outline, and opens the popover on Enter or Space. For separable parts `data-word` is 开玩笑 and the span has an `aria-label` such as "开 (开玩笑)". One small difference remains: Chrome adds 1/64 px at each text-node boundary, so at 390 px one Chapter 6 exercise item that ends exactly at the right edge wraps one character earlier and becomes one line taller.

**Popover.** One shared non-modal `div.word-popover[role="dialog"]` is created on first use. It shows, in order: characters, pinyin (hidden by `html.pinyin-off`), part-of-speech chips, meaning, the first usage note as plain text (shortened past 140 characters), "Chapter N", the flash card style flag button, and "Jump to word card →". At widths of 640 px and above it is a fixed floating card below the word (above it if needed), clamped 8 px inside the viewport; it repositions on scroll and resize and closes if the word scrolls out of view. Below 640 px it is a bottom sheet with a light backdrop; the backdrop sits below the sticky header so the Pinyin button stays usable. Only one popover exists. It closes on the close button, Escape, a pointer press outside it, or a tap on the backdrop. Pressing the Pinyin button does not close it. Opening another word replaces the content; activating the open word again closes it. Escape and the close button return focus to the word.

**Level-scoped context guards.** The single-character context guards (`得` `dé` versus particle `de`, the names 小刚 and 小云, and the 干, 擦, 火, 刚 and 空 contexts) were audited for Level 4. They apply only on Level 4 pages (`levelId === "4"`, also the default when no level is set), so they cannot suppress valid Level 2 words. The `得` rule additionally applies only when the level's `得` entry is `dé`, so Level 2 Chapter 12 `得` `de` keeps its particle links. Other levels use `LEVEL_GUARDS[levelId]`. After the Level 2 Chapters 1 to 15 audit, `LEVEL_GUARDS["2"]` is:

```js
"2": {
  names: [],
  left: { "得": "我", "着": "冻" },
  right: { "对": "了，！" },
  forms: { "对": ["对 (correct)"], "门": ["你门的时候"] }
}
```

These five rules remove 20 false single-character links and keep the other 1,649: `对` before 了 (对了 "by the way"), ， or ！ (standalone 对 "correct / yes"); the cited `对 (correct)` in the Chapter 9 错 note; modal děi in 我得晚点儿回去; zháo in 冻着了; and 门 in 你门的时候, where an empty Exercise A blank hides 出 of 出门. Level 2 得 `de` links are otherwise kept.

**Homographs.** `buildDictionary(records)` keeps the first entry per `hanzi` in `map` and, when a `hanzi` has more than one distinct pinyin, lists one entry per reading in `variants[hz]` and marks `homographs[hz]`. For such a match the reading is chosen from context: inside the word card of one reading, that card's pinyin is used; for 长, `zhǎng` cues (followed by 大, 高, 得, 胖, 瘦, 成 or 出, or preceded by 生 or 成) and `cháng` cues (preceded by 很, 多, 太, 更, 不, 真, 最, 好 or 时间, or followed by 短, 期, 头发, 裙, 裤, 城, 江, 一点 or 的) decide, otherwise Chapter 13 falls back to `zhǎng` and other chapters to `cháng`. Before the own-card rule, a 长 followed by an explicit pinyin label (`/^\s*(?:is\s+|as\s+)?(cháng|zhǎng)\b/`, as in "长 as zhǎng", "长 cháng" and "长 is cháng") uses that labelled reading, even inside the other reading's word card. The button stores `data-word` and `data-flag-id` (for example `长:cháng`), and the popover shows that reading and uses its flag key.

**Flags and jump links.** The flag button uses `H.isFlagged` / `H.setFlag` and `localStorage["chinese-lessons.flags"]` with key `"<levelId>:<hanzi>"`, the same as the flash cards, and refreshes on `storage` events. The jump link uses the existing word-card anchors: `#wN` in the current chapter (closes the popover, smooth-scrolls to the card below the sticky header, updates the hash with `history.replaceState`), or `lesson.html?level=<level>&chapter=NN#wN` for a word from another chapter.

## Testing

The development test suite lives in `tests/` and is run with `npm test` (`@playwright/test`, plain ESM JavaScript, no TypeScript). It is development-only: the site itself stays build-free, and the dev dependencies and test files are never loaded by any page.

- **Configuration** (`playwright.config.mjs`): one retry, a 30 s test timeout and a 7 s assertion timeout, the list reporter plus an HTML report that is never opened automatically, and a trace and screenshot kept on failure.
- **Projects and viewports**: `desktop-1280` (1280×800) runs every test; `mobile-390` (390×844, touch, mobile emulation, device pixel ratio 2) runs tests tagged `@mobile` and the site-rule checks; `mobile-320` (320×640) runs the site-rule overflow and branding checks and tests tagged `@small`. Touch-only tests (swipe, bottom sheet) skip themselves when they run on a project without touch.
- **Browser resolution**: `PW_CHANNEL` if set, otherwise the system Google Chrome when it is found, otherwise `PW_EXECUTABLE_PATH`, otherwise Playwright's bundled Chromium. On this box the system Chrome runs the suite headless with no browser download.
- **Local server and `BASE_URL`**: when `BASE_URL` is not set, the config starts `tests/serve.mjs`, a small Node static server that serves the repository root under `/hsk4-chinese-lessons/` (like GitHub Pages), on `127.0.0.1` and port `PORT` (default 4173), and never writes files. When `BASE_URL` is set, no server is started and the suite runs against that URL (a trailing slash is added so relative paths keep the project path).
- **Fixtures and helpers** (`tests/helpers.js`): every test records console errors, uncaught page errors, failed requests and HTTP errors of 400 or more, and fails if any occur, except the known `favicon.ico` 404 and failures a test explicitly allows. Helpers cover opening a page and waiting for it to render, checking for horizontal overflow (1 px tolerance), checking the `noindex, nofollow` robots meta tag and the absence of old branding in visible text, setting the Pinyin choice, seeding `localStorage`, and touch swipes through the Chrome DevTools protocol.
- **Data-driven counts** (`tests/data.js`): reads `data/index.json` and the chapter files from disk (read-only) to derive chapter lists, word counts and words, so tests stay correct when content is added.
- **CDN handling**: stroke practice depends on Hanzi Writer from jsDelivr. One test blocks `cdn.jsdelivr.net` on purpose and checks the fallback message; the blocked requests are allowed for that test only.
- **Deliberately not tested**: subpixel layout (such as the known 1/64 px wrap difference in Chapter 6 at 390 px) and screenshot comparisons. Tests check user-facing behaviour instead.

Alongside the local CLI `npm test` and manual runs against the live site, GitHub Actions CI (`.github/workflows/ci.yml`) is enabled on pull requests and pushes to `main`. The `build-and-test` job runs `npm test -- --workers=2`, and the `secret-and-pii-check` job scans for secrets, personal information and non-noreply commit identities. Branch protection on `main` requires `build-and-test` to pass before merging. The CI workflow has read-only repository permissions and does not change GitHub Pages deployment.

## Conventions

- **Level IDs**: the level number as a string (`"4"`); URL `?level=4`; folder `data/chapters/level-4/`.
- **Chapter IDs and filenames**: zero-padded, at least two digits: id `"01"`, file `data/chapters/<level>/chapter-01.json`, URL `lesson.html?level=<level>&chapter=01`. Unpadded `?chapter=1` is normalised to `"01"`. Chapter ids are unique within a level, not across levels.
- **Legacy URLs**: `lesson.html?chapter=01` and `lessons/chapter-01.html` keep working (default level / redirect to the canonical URL).
- **Display**: "Chapter 1" (no zero) in kickers, headings, buttons and footers.
- **Headings**: card h2 "Chapter 1 · Title"; lesson h1 "Chapter 1: Title"; lesson kicker "Chapter 1 · Chinese Level 4"; home level heading "Level 4".
- **Branding**: site-wide text uses "Chinese Lessons" / "中文练习" / "Chinese Practice Lessons"; level names only label a level.
- **Exercise C heading**: standardised on "C. Short dialogue" (what Chapter 1 uses). Headings are data, so a future chapter may use "C. Short reading" if needed.
- **Target words in examples**: supported via bold segments, rendered as `<b>` inside `.example .zh` (styled accent by the existing CSS). Chapter 1 examples stay unbolded to preserve the current look.
- **Bottom navigation**: see "Bottom lesson navigation" above.
- **Word anchors**: `id="w1"`, `"w2"`, … by position; exercises anchor `id="exercises"`.

## Search engines

The site is a personal reference tool and should not be indexed.

- Every HTML page (`index.html`, `lesson.html`, `lessons/chapter-01.html`, and any future page) carries `<meta name="robots" content="noindex, nofollow">` in `<head>`.
- `robots.txt` at the repository root:
  ```
  User-agent: *
  Disallow: /
  ```
- On GitHub Pages **project** sites (`tzpca.github.io/<repo>/`), crawlers only read `/robots.txt` at the domain root (`https://tzpca.github.io/robots.txt`), which this repository does not control. So the `noindex, nofollow` meta tag on every page is the primary mechanism that blocks indexing. `robots.txt` in this repository is served at `/hsk4-chinese-lessons/robots.txt`; it protects the site if it is ever moved to a custom domain or a user/organization root site.
- One caveat of `Disallow: /`: a crawler that obeys it will not fetch the pages and so will not see the meta tag. Pages already indexed can then linger as URL-only entries. This is acceptable for a personal tool; the meta tag covers crawlers that do fetch pages.

## Future extensions (without schema breaks)

- **Pinyin/English toggles**: pinyin and English are separate fields (`.py`, `.en`), so a toggle only adds/removes a body class.
- **Browser TTS**: hanzi strings are stored plainly (`examples.zh` as segments whose text concatenates to the sentence), so `speechSynthesis` can read them.
- **Interactive quizzes / answer checking**: every exercise item may carry an optional `answer` (canonical answer) and optional `choices`; the visible answer key stays as authored rich text. Future renderers can switch items into inputs without changing existing fields.
- **localStorage progress**: stable keys = level id + chapter id + word position (e.g. `"4/01/w3"`) and level id + chapter id + exercise id + item index, so chapters with the same number in different levels never share progress. An optional future `key` field on words is allowed as an additive extension.
- **Schema evolution**: every JSON file has `"schemaVersion": 2`. New optional fields may be added; renderers ignore unknown fields. Breaking changes bump the version.
- **Levels without chapters / higher levels (e.g. 7–9)**: the structure allows them (`chapters: []` shows "No chapters in <label> yet."), but levels are added only when they have content.
- **Rendering `labelZh`** (e.g. "Level 4 · 第四级" in the level heading) if bilingual labels are wanted later.
- **Self-hosted Hanzi Writer and stroke data** (`assets/vendor/` plus `charDataLoader`) if offline practice or avoiding third-party requests becomes a requirement.

## Rationale

- **JSON over YAML**: browsers parse JSON natively (`fetch().json()`), so no parser library or build step is needed.
- **A manifest plus per-chapter files**: the manifest gives an explicit, ordered list of chapters (for the home page, "latest" and previous/next) without directory listings, which static hosts do not provide; per-chapter files keep each chapter small and independently editable.
- **Derived values are not stored**: labels, counts, chips, TOC and navigation are computed from the chapter data, so word lists are never duplicated and cannot drift.
- **Structured rich text instead of HTML strings**: content authors cannot inject markup or scripts, rendering stays safe, and segments such as blanks or patterns remain machine-readable for future features (quizzes, toggles).
- **One `lesson.html` with `?chapter=`**: adding a chapter needs no new HTML page.
- **Client-side rendering**: keeps hosting free and static while separating content from presentation.
- **Hanzi Writer from a pinned CDN with SRI**: no vendored code, no build step, and the integrity hash prevents silent changes.
- **Lazy loading on panel open**: readers who only read never contact the CDN, and the lesson renders at the same speed as before.
- **No schema change for stroke practice**: `word.hanzi` already contains the characters.
- **Levels in the manifest, chapters in per-level folders**: one manifest keeps the ordered list of levels and chapters (static hosts have no directory listings), and per-level folders keep same-numbered chapters from different levels apart.
- **Query-string level (`?level=`)**: works on GitHub Pages without per-level HTML files or rewrite rules, and keeps a single `lesson.html`.
- **Links with `aria-current` for the selector**: shareable URLs and native link behaviour without tab keyboard handling.
- **Legacy URLs default to `defaultLevel`**: old links and bookmarks keep working.
- **Preview and writing canvas side by side**: learners can watch the stroke order while writing, instead of switching modes in one box; the preview is small because it is only a reference.
- **Stop loops with `showCharacter()`, not `pauseAnimation()`**: in Hanzi Writer 3.7.3 pausing leaves the loop chain alive, so a later resume would continue it and closed panels could keep animating.

## Decision log

| Date | Decision |
|---|---|
| 2026-12-23 | Store chapter content as JSON data files. |
| 2026-12-23 | Render pages client-side with vanilla JavaScript; no build step. |
| 2026-12-23 | Keep `lessons/chapter-01.html` as a redirect stub to `../lesson.html?chapter=01`. |
| 2026-12-23 | Remove `lessons/template.html`; replace it with `data/chapters/_template.json`. |
| 2026-12-23 | Allow a language wrapper around a whole list (`answers.list` / `items`) so `lang="zh-Hans"` on the original Exercise A answer `<ol>` is reproduced exactly. |
| 2026-12-23 | Add stroke order animation and touch handwriting practice with Hanzi Writer 3.7.3, loaded lazily from jsDelivr with SRI. |
| 2026-12-23 | Derive practice characters from `word.hanzi`; no JSON schema change. |
| 2026-12-23 | Keep stroke practice in a separate `assets/hanzi-practice.js`, attached through an optional hook in `lesson.js`. |
| 2026-12-23 | Frame the site broadly as a level-neutral Chinese lessons site; keep the level name only as the label of the existing level and its chapters. |
| 2026-12-23 | Move the manifest to `schemaVersion: 2` with `defaultLevel` and a `levels` array; only level `4` is listed, with no placeholder levels or chapters. |
| 2026-12-23 | Store chapter files per level (`data/chapters/<level>/chapter-01.json`); keep the shared template at `data/chapters/_template.json`. |
| 2026-12-23 | Canonical URLs `index.html?level=<id>` and `lesson.html?level=<id>&chapter=01`; URLs without `?level=` use `defaultLevel`. |
| 2026-12-23 | Level selector as a navigation list of links with `aria-current="page"`, shown even with one level. |
| 2026-12-23 | Scope back-links, "Latest chapter" and previous/next navigation to the current level. |
| 2026-12-23 | Store optional `labelZh` on levels without rendering it yet. |
| 2026-12-23 | Show the stroke-order animation and the writing canvas at the same time, with a compact looping preview (Replay, Loop) beside or above a larger writing canvas (Outline, Try again) that starts in quiz mode. |
| 2026-12-23 | Rebrand the site as "Chinese Lessons" (header "中文练习 Chinese Practice Lessons"); remove the exam name everywhere except the unavoidable repository name/URL in README.md and DESIGN.md. |
| 2026-12-23 | Use numeric level IDs (`id: "4"`, `?level=4`) and chapter folders named `level-<id>` (`data/chapters/level-4/`); old level-prefixed `?level=` links are not aliased. Legacy `lesson.html?chapter=NN` and `lessons/chapter-01.html` keep working. |
| 2026-12-23 | Rename the shared site global to `window.ChineseLessons` and the stroke-practice global to `window.HanziPractice`. |
| 2026-12-23 | Ask search engines not to index the site: `noindex, nofollow` meta on every HTML page plus a root `robots.txt`. |
| 2026-12-24 | Regenerate Level 4 Chapters 1 and 2 from textbook Lessons 1 and 2 (32 and 30 words); replace the numbered word list with a compact, collapsible chip grid that stays scannable on phones. |
| 2026-12-24 | Add Level 4 Chapters 3 to 7 from textbook Lessons 3 to 7 (31, 31, 31, 31 and 33 words) by appending them to the level's chapter list in data/index.json; the landing list, "Latest chapter" (now Chapter 7) and previous/next update from the manifest, with no code changes. |
| 2026-12-24 | Add an optional chapter-level `dialogues` array rendered as a "Dialogues" section between the word cards and Practice Exercises, with the chapter's study words highlighted in the Chinese and pinyin; only Level 4 Chapter 1 has dialogues. |
| 2026-12-24 | Add a sitewide Pinyin on/off toggle in a sticky site header, on by default, hiding all pinyin displays with `display: none` and remembering the choice in `localStorage` (`chinese-lessons.pinyin`). |
| 2026-12-24 | Add a level-aware flash card page with chapter, flagged and level review decks; flags stored in localStorage (`chinese-lessons.flags`) keyed by level and hanzi. |
| 2026-12-24 | Add a top Previous / Next bar above the flash card, add single-finger left/right swipe navigation on touch screens, and make every card change start on the front. |
| 2026-12-24 | Add word popovers on lesson pages for all learning words of the current level, using Intl.Segmenter word boundaries with longest match, a boundary-prefix rule and an audited split table for accuracy; anchored card on desktop, bottom sheet on phones; flags shared with flash cards; jump links use the existing #wN word-card anchors. |
| 2026-12-24 | Add a local Playwright test suite (`npm test`, optional `BASE_URL` for the live site) with shared helpers for errors, overflow, noindex and branding, covering landing/navigation, Pinyin toggle, stroke practice, flash cards and word popovers; runs on the system Google Chrome without a browser download; no GitHub Actions. |
| 2026-12-24 | Add Level 4 Chapters 8 to 10 from textbook Lessons 8 to 10 (29, 31 and 30 words; 309 words in Level 4) by appending them to the level's chapter list in data/index.json; the landing list, "Latest chapter" (now Chapter 10) and previous/next update from the manifest, with no code changes. Flash card tests now use the deduplicated level word count computed from the data instead of a hard-coded 219. |
| 2026-12-24 | Add Level 4 Chapters 11 to 13 from textbook Lessons 11 to 13 (30, 33 and 33 words; 405 words in Level 4) by appending them to the level's chapter list in data/index.json; the landing list, "Latest chapter" (now Chapter 13) and previous/next update from the manifest, with no code or test changes. |
| 2026-12-24 | Add Level 4 Chapters 14 to 16 from textbook Lessons 14 to 16 (32, 31 and 31 words; 499 entries and 498 distinct words in Level 4, because 省 is listed in both Chapter 13 and Chapter 14) by appending them to the level's chapter list in data/index.json; the landing list, "Latest chapter" (now Chapter 16) and previous/next update from the manifest, with no code or test changes. Both 省 entries are kept as listed; the level-wide flash card decks and the landing panel count show 省 once, and the popover dictionary uses the Chapter 13 entry. |
| 2026-12-24 | Add Level 4 Chapters 17 to 20 from textbook Lessons 17 to 20 (30, 32, 32 and 30 words; 623 entries and 622 distinct words in Level 4) by appending them to the level's chapter list in data/index.json; the landing list, "Latest chapter" (now Chapter 20) and previous/next update from the manifest. Add context guards to word-popover.js that remove 90 false single-character links across 得, 干, 刚, 云, 擦, 火 and 空 found by the Chapters 1 to 20 audit, and add Playwright checks for those contexts, the surviving valid links and all 20 chapters. |
| 2026-12-25 | Stop linking 刚 inside 刚好 (Chapter 2, 正好 usage note) by adding `"刚": "好"` to the popover context guards; 我刚 and the other valid 刚 links are unchanged. |
| 2026-12-27 | Add Level 2 Chapters 1 to 5 (12, 15, 16, 13 and 14 words; 70 words) in data/chapters/level-2/ and list Level 2 before Level 4 in data/index.json, keeping defaultLevel "4" so index.html, legacy lesson.html?chapter=NN and lessons/chapter-01.html still open Level 4. The level selector shows a Level 2 | Level 4 switcher. Flash cards, the landing flash card panel and popover flags use homograph-aware flag ids: a word with more than one pronunciation in a level (Level 2 长 cháng / zhǎng) gets one card and key per reading (2:长:cháng, 2:长:zhǎng), while same-pronunciation repeats (Level 4 省) keep one card and the existing key 4:省. Scope the Level 4 popover context guards to Level 4 and gate the 得 rule on the level's 得 being dé, and add an empty LEVEL_GUARDS["2"] table for the later Level 2 audit. |
| 2026-12-27 | Add Level 2 Chapters 6 to 10 (13, 13, 10, 11 and 9 words; 56 new words, 126 words in Level 2) by appending them to the Level 2 chapter list in data/index.json; the landing list, "Latest chapter" (now Level 2 Chapter 10) and previous/next update from the manifest, with no code changes. Level 2 still has no homographs, so 长 keeps the plain key 2:长 until Chapter 13 is published. |
| 2026-12-27 | Add Level 2 Chapters 11 to 15 (11, 9, 11, 7 and 8 words; 46 new words) by appending them to the Level 2 chapter list in data/index.json, completing Level 2 with 15 chapters, 172 entries, 172 (hanzi, pinyin) cards and 171 distinct characters. Chapter 13 adds 长 zhǎng, so 长 is now two cards with independent keys 2:长:cháng and 2:长:zhǎng. Fill LEVEL_GUARDS["2"] from the 15-chapter Level 2 popover audit (对 before 了/，/！, 对 (correct), 我得, 冻着, 你门的时候), which removes 20 false single-character links and keeps 1,649 genuine ones, and resolve 长 followed by an explicit cháng/zhǎng label to that reading before the own-card rule. |
| 2026-12-27 | Add full-screen mode to flashcards.html for both levels and all three decks: a "⛶ Full screen" button in the top control bar opens a fixed #flash-stage overlay (body/html.fc-fullscreen, 100dvh, safe-area padding, viewport-fit=cover) and requests native fullscreen on document.documentElement with graceful fallback. A pinned bar holds Previous, the counter, Next, a Pinyin toggle synced with the header button, and × Exit; Escape and leaving native fullscreen also exit and return focus to the Full screen button. Flip, swipe, keyboard navigation, front reset and flags work as before, and emptying the flagged deck exits full-screen mode. |
| 2026-12-27 | Extend the white flash card flush to the bottom of the viewport in full-screen mode: remove the bottom safe-area padding from #flash-stage, drop the card area's bottom margin, border and bottom corner radii, and add bottom padding inside .flash-card (including env(safe-area-inset-bottom)) so the last content keeps breathing room above the bottom edge. |
| 2026-12-28 | Complete Level 3 with all 20 chapters (314 words, 310 distinct characters) in data/chapters/level-3/chapter-01.json through chapter-20.json and list Level 3 between Level 2 and Level 4 in data/index.json (Level 2 \| Level 3 \| Level 4 switcher, defaultLevel stays "4"). Support optional w.sense tags for same-reading multi-sense pairs (又 both/again, 花 flower/spend, 口 mw/mouth) alongside different-reading homographs (只 zhǐ/zhī), giving each pair distinct flash cards, independent 3:<hanzi>:<sense-or-pinyin> flag keys, and context-aware resolveVariant popover disambiguation. Populate LEVEL_GUARDS["3"] in assets/word-popover.js from the full 20-chapter single-character popover audit (guarding 还 hái, 长 cháng, disposal preposition 把, noun 站 in 地铁站/火车站, aspect particle 过, verb 种着, surname 小张, 发 fà, and 面包). |
| 2026-12-28 | Introduce a two-layer test architecture: (1) fast zero-dependency Node verification in scripts/check-data.mjs (<1 s locally, wired ahead of Playwright in npm test and standalone via npm run check:data) validating manifest/chapter JSON schemas, pinned counts, headwords in examples, exercise blanks, multi-sense/homograph tags, robots meta/robots.txt, zero old branding, zero forbidden DOM sinks, and byte-for-byte live parity when BASE_URL is set; (2) deterministic popover readiness via html[data-popovers="ready"|"failed"|"skipped"|"none"] in assets/lesson.js and assets/word-popover.js (eliminating .word-ref/section.word races); and (3) streamlined Playwright sweeps (site-rules once per viewport per project without inner 3-context loops, batched 20-chapter Level 4/Level 3 and 15-chapter Level 2 sweeps, project-scoped viewport checks in flashcards.spec.js, retries: 0, failOnFlakyTests: true) with zero coverage lost. |

## Headword audio (Phase 1)

- **Scope**: native MP3 playback for vocabulary headwords on lesson pages and flash cards. Browser speech synthesis covers missing headwords and sentences (see Audio Phase 2 below).
- **Data**: `data/audio-manifest.json` (`version` 1, `basePath` `"assets/audio/"`, `entries`). Keys are headwords; the homographs 长, 还, 得, 只 are keyed only by `headword|pinyin`. `resolve(hanzi, pinyin)` checks `hanzi|pinyin` first, then `hanzi`, so a homograph never falls back to another reading.
- **Files**: `assets/audio/` contains 1,151 unchanged 64k MP3s with ASCII names (`w-<hex>-<hex>.mp3`, `syl-<syllable><tone>.mp3`). 1,144 are exact headword matches from the Yue Tan word set. Seven toned syllables from the Chen Wang `64k/syllabs/` set give 长 cháng/zhǎng, 还 hái/huán, 得 dé, 只 zhǐ/zhī. 得 de (neutral particle) reuses `w-7684.mp3`, the recording of 的 de.
- **Player**: `assets/audio.js` exposes `window.ChineseAudio` (`ready`, `resolve`, `stop`, `createButton`). It uses one shared `Audio` element with `preload = "none"`. The button is a `<button type="button" class="audio-btn">` with `data-audio-file`, `aria-label` "Listen to <hanzi> (<pinyin>)" and `aria-pressed`; the speaker icon is an inline SVG built with `createElementNS`. `.is-playing` marks the active button; the pulse animation is disabled under `prefers-reduced-motion`.
- **Placement**: lesson pages insert the button directly after `.hanzi` in each `.word-head`. Flash cards put it in `.flash-card-top` before the flag button, outside the `role="button"` flip area, so it shows on both faces and in full-screen mode and never flips the card. Unmatched headwords get no button.
- **Footer credit**: `H.renderFooter(footerEl, primaryText)` in `assets/common.js` renders the page's footer text and the line "Word audio: Audio-CMN (CC BY-SA 4.0, 2015), Chen Wang, Yue Tan, Nicolas Vion, Hugo Pierre Lopez · CC BY-SA 4.0", linking to the Audio-CMN repository and the CC BY-SA 4.0 license. `index.js`, `lesson.js` and `flashcards.js` use it, and the three HTML shells contain the same markup.
- **Checks**: `scripts/check-data.mjs` validates the manifest and `assets/audio/` (existing non-empty ASCII MP3s, no orphan files, 1,151 files, 1,152 entries, homograph readings distinct and without bare keys). `tests/audio.spec.js` covers buttons, homograph mappings, playback, the footer credit and overflow.

## Audio Phase 2: device voice, sentences and playback speed

- **TTS fallback**: a headword without a native recording uses the browser's `speechSynthesis` API (Mandarin Chinese, `zh-CN`). The site prefers a `zh-CN` voice, then a `zh-Hans` or `zh-SG` voice, then any Chinese voice, and updates the choice when the browser's voice list changes. This works on lesson pages and on both faces of flash cards, including full-screen mode. If the browser has no speech synthesis, only native-recording buttons are shown.
- **Sentences**: lesson example sentences and dialogue lines have a smaller speaker button that reads the sentence with the device voice. Dialogue playback skips the speaker's name. Each button is a sibling of the Chinese text (`.example-zh-row`, `.dialogue-zh-row`), not inside `.zh`, so word popovers still work.
- **Source tagging**: all speaker buttons share the same icon. `data-audio-source="native"` marks a recorded MP3 ("Play native recording"); `data-audio-source="tts"` marks the browser voice ("Play device voice"). The title and accessible label identify the source.
- **Speed**: the `1×` / `0.75×` toggle in the header of lesson and flash card pages, and in the full-screen flash card bar, switches between normal and slow playback. It applies to both MP3s and the device voice, and a change during an MP3 takes effect immediately. The choice is stored in localStorage under `chinese-lessons.audio-rate` (default `1`).
- **Exclusive playback**: only one clip or utterance plays at a time. Starting another, clicking the active button again, or changing flash cards stops the current one.
- **Data check**: `data/audio-manifest.json` still lists only native MP3 files. `node scripts/check-data.mjs` prints how many headword entries use native recordings and how many fall back to the device voice.

## Global search

- **Index**: `scripts/build-search-index.mjs` exports `buildSearchIndex(repoRoot)` and writes `data/search-index.json` when run directly. It reads every level and chapter in the order of `data/index.json`. The file is `{ "version": 1, "count": N, "items": [...] }`; each item has `level`, `chapter`, one-based `index`, `anchor` (`w<N>`), `hanzi`, `pinyin`, `plain` (lowercase, tones removed, ü preserved), `numbered` (tone numbers, ü written as v, neutral syllables unnumbered) and `meaning`, plus `sense` only when the word has one. The builder segments joined pinyin into standard Mandarin syllables, respecting apostrophes and erhua. `scripts/check-data.mjs` imports the same builder and requires an exact match.
- **Lazy loading**: `assets/search.js` is loaded on `index.html`, `lesson.html` and `flashcards.html`. It does not request the index on page load. The first focus or input in the home-page search, or the first opening of the dialog, fetches the index once and caches the promise; a failed request can be retried. At the same time it calls `ChineseAudio.ready()` to load the audio manifest.
- **Matching and ranking**: hanzi, pinyin (toned, plain, spaced, or numbered; v and u accepted for ü), and English meanings and senses. Results are ordered by exact hanzi, exact pinyin, hanzi or pinyin prefix, whole-word English, hanzi or pinyin substring, then English substring. Ties follow level, chapter and word order. The first 50 results are rendered. Toned and numbered queries match only the specified tones.
- **UI**: the home page renders into `#search-section` above `#level-nav`. Lesson and flash card pages unhide `#search-toggle`, which opens a modal `role="dialog"` with `aria-modal="true"`. The dialog traps Tab focus, makes the rest of the page inert, and is placed inside the fullscreen element when flash cards are fullscreen. Closing stops audio and restores focus. The interface is built with DOM APIs only.
- **Results**: each `li.search-result-item` contains a link to `lesson.html?level=<L>&chapter=<C>#w<N>` and a separate sibling speaker button from `ChineseAudio.createButton()`, so playing a word never navigates. If the result points to the lesson already open, the dialog closes and scrolls to the word.
- **Tests**: `tests/search.spec.js` covers lazy loading, matching, ranking, filters, audio, navigation, keyboard behaviour and horizontal overflow on desktop and narrow screens.

## Audio credits

Word audio: [Audio-CMN](https://github.com/hugolpz/audio-cmn/) (CC BY-SA 4.0, 2015), Chen Wang, Yue Tan, Nicolas Vion, Hugo Pierre Lopez, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

- Yue Tan word recordings (Audio-CMN 64k word set; Nicolas Vion, Hugo Pierre Lopez), from the Shtooka collection `cmn-caen-tan` recorded by the University of Caen (Copyright (c) 2009 Yue Tan), originally [CC BY-SA 3.0 United States](https://creativecommons.org/licenses/by-sa/3.0/us/).
- Chen Wang toned syllable recordings (Audio-CMN `64k/syllabs/`; Hugo Pierre Lopez), used for the readings of 长, 还, 得 and 只.
- Files are unchanged apart from ASCII renaming, from commit `3b48e380c5eb5d23c1d3d815d52c182a812c81c8`.
