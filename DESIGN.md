# Design: HSK 4 Chinese Lessons

This document describes how the HSK 4 Chinese Lessons site is built, the JSON schema for chapter content, and the reasons behind the design.

## Goals and constraints

- Free static hosting on GitHub Pages (project path `/hsk4-chinese-lessons/`); no backend.
- No framework and no build step; plain HTML, CSS and classic JavaScript.
- Mobile-friendly, keeping the existing visual design.
- Content editable by non-developers: adding or editing a chapter means editing JSON only.
- Old links keep working.

## Architecture

### File layout

```
.
├── index.html                  # Home shell; rendered by assets/index.js
├── lesson.html                 # Single reusable lesson page: lesson.html?chapter=01
├── assets/
│   ├── style.css               # Stylesheet (look unchanged; a few tiny additions)
│   ├── common.js               # Shared helpers: fetch JSON, rich-text rendering, DOM builder
│   ├── index.js                # Renders the home page from data/
│   ├── lesson.js               # Renders one chapter from data/chapters/chapter-XX.json
│   └── hanzi-practice.js           # Stroke order & writing practice panels (loads Hanzi Writer lazily)
├── data/
│   ├── index.json              # Chapter manifest (ordered list of chapters + site text)
│   └── chapters/
│       ├── chapter-01.json     # Chapter 1 content
│       └── _template.json      # Blank chapter template (JSON authoring aid; not linked)
├── lessons/
│   └── chapter-01.html         # Redirect stub to ../lesson.html?chapter=01
├── .nojekyll
├── README.md
└── DESIGN.md
```

- `lessons/template.html` was removed; `data/chapters/_template.json` replaces it. The leading underscore keeps it out of the manifest; it is still technically reachable but contains only placeholders.
- `lessons/chapter-01.html` is a redirect stub so bookmarks and old links keep working on GitHub Pages (which cannot do server redirects). It uses a meta refresh, `rel="canonical"`, `location.replace("../lesson.html?chapter=01" + location.hash)` (so a `#wN` / `#exercises` fragment is preserved) and a fallback link.
- Scripts are plain classic scripts (no modules, no bundler), loaded with `defer`. They share helpers through the global `window.HSK`. All paths are relative, so the site works under the `/hsk4-chinese-lessons/` project path.
- Data is fetched with `fetch()` at runtime, so opening files via `file://` does not work; preview with a static server.

### Data flow

- **`index.js`**: fetch `data/index.json` → for each chapter entry, fetch `data/chapters/<file>` → build one chapter card per entry (title link, "N vocabulary words", word chips with hanzi + pinyin, "Open Chapter N →"). The header "Latest chapter" link points to the last chapter in the manifest and stays hidden until the data has loaded. Deriving chips and counts from the chapter files avoids duplicating word lists in the manifest. The optional `site` object overrides the home-page title, meta description, hero text and footer (the HTML shell already contains the current text as defaults). If loading fails, a short "Could not load the chapter list." message is shown.
- **`lesson.js`**: read `?chapter=` (e.g. `"01"`), accept only digits (unpadded values such as `1` are normalised to `01`), look the id up in `data/index.json`, fetch its file, render head / TOC / words / exercises / bottom navigation, set `document.title`, the meta description and the footer, and finally scroll to the `#wN` / `#exercises` element named by the URL hash (the browser's own attempt happens before the content exists). `hashchange` is handled the same way.

### Rendering and safety

- All text from JSON is inserted with `textContent` / created elements, never `innerHTML`. Rich text uses the structured inline format below, so no HTML lives in the data.
- The rendered markup reproduces the original class names and element structure (same tags, same classes, `lang="zh-Hans"` on Chinese text), so `assets/style.css` produces the original look, including the 600px mobile rules.
- Derived values are computed, not stored: the "Chapter N" label (`parseInt(id)`), "n / total", the subtitle word list, TOC entries, page title, meta description, footer text, and previous/next chapter (manifest order).
- No inline styles or inline event handlers are used. The 10px gap above the dialogue note comes from `.dialogue + .note` in the stylesheet, and "Back to top" is a normal anchor to `id="top"` on `<body>` with CSS smooth scrolling.
- Stroke practice panels are built by `assets/hanzi-practice.js` with the same DOM-only approach; the Hanzi Writer library creates its own SVG inside the panel's target element.

### Error handling

- Missing, malformed or unknown `?chapter=` (e.g. `lesson.html`, `?chapter=99`, `?chapter=abc`) → "Chapter not found." inside `main`, with a link to all chapters.
- A failed manifest/chapter fetch, a non-OK HTTP status, or invalid JSON → "Could not load this chapter." with the same link.
- Error messages are fixed strings created with DOM APIs; raw error text and URL values are never rendered.

### Bottom lesson navigation

`.lesson-nav`, in order:

- left: "← Previous chapter" (only if a previous chapter exists)
- "All chapters"
- "Next chapter →" (only if a next chapter exists)
- "Back to top ↑" at the end, linking to `#top`

With only Chapter 1, only "All chapters" and "Back to top ↑" appear. Word anchors are `id="w1"`, `"w2"`, … by position; the exercises anchor is `id="exercises"`. The TOC lists "Practice exercises" only when the chapter has exercises.

## Stroke order & writing practice

Each word card on the lesson page ends with a collapsible `<details class="stroke-practice">` panel, "Stroke order & writing practice", implemented in `assets/hanzi-practice.js` with [Hanzi Writer](https://hanziwriter.org/) 3.7.3 (MIT).

- **Data**: the characters come from `word.hanzi`, split into code points and filtered to Han characters (`/\p{Script=Han}/u`). No JSON field is added; `schemaVersion` stays 1.
- **Hook**: `lesson.js` calls `window.HSKHanziPractice.createPanel(word.hanzi)` at the end of `renderWord` when that global exists, and appends the returned panel (or nothing if it returns `null`).
- **Lazy loading**: `lesson.html` does not reference the CDN. The first time any panel is opened, `hanzi-practice.js` injects `https://cdn.jsdelivr.net/npm/hanzi-writer@3.7.3/dist/hanzi-writer.min.js` with `integrity="sha384-xd6VpwMU5AxPFzG/nyhXrW70SSR2usiUNV8RrA0wlOjYlCrZyzZC6JiR/mT51pm2"` and `crossorigin="anonymous"`. Hanzi Writer then loads stroke data per character from `https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1/<char>.json` (Arphic Public License).
- **Characters**: words with 2+ Han characters get selector pills; the first is active. Switching cancels any quiz or animation and shows the new character.
- **Controls**: **Animate** plays the stroke order; **Practice** starts a stroke-by-stroke quiz (outline shown by default, hint after 3 misses, `drawingWidth: 8`, `leniency: 1`); **Outline** toggles the guide outline (`aria-pressed`). A live status line (`role="status"`) reports progress, mistakes and completion with the mistake count.
- **Touch**: the 240 px square board uses `touch-action: none`, `user-select: none` and `-webkit-touch-callout: none`, so drawing with a finger neither scrolls nor selects. A CSS 田字格 grid sits behind the SVG.
- **One writer per panel**, reused with `setCharacter()`; tokens discard callbacks from a previous character or mode.
- **Errors**: if the library cannot load, the panel says "Stroke practice could not be loaded. Check your internet connection and try again." and retries on the next open. If a character's stroke data fails (`onLoadCharDataError`), the panel says so and other characters stay selectable. The lesson itself is unaffected.

## JSON schema reference

Notation: required unless marked optional. "RichText" is defined below.

### data/index.json

```jsonc
{
  "schemaVersion": 1,
  "site": {                          // optional; the HTML shell holds the current text as defaults
    "title": "HSK 4 Chinese Lessons · 汉语水平考试四级",
    "description": "Ongoing Mandarin Chinese HSK Level 4 practice lessons: …",
    "kicker": "Mandarin Chinese · HSK Level 4",
    "heading": "Practice lessons",
    "intro": "Each chapter covers a small group of HSK 4 words: …",
    "footer": "HSK 4 Chinese Lessons · new chapters are added as they are studied"
  },
  "chapters": [                      // ordered; order defines previous/next and "latest"
    { "id": "01", "file": "chapters/chapter-01.json" }
  ]
}
```

- `chapters[].id`: zero-padded string, unique. `chapters[].file`: path relative to `data/`.
- Title and words are not repeated here; they come from the chapter file.

### data/chapters/chapter-XX.json

```jsonc
{
  "schemaVersion": 1,
  "id": "01",                        // must equal the manifest id and the filename number
  "title": "Planning, Time & Certainty",
  "words": [ Word, ... ],            // 1+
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
  "shortMeaning": "to arrange",      // TOC gloss after " — "
  "usage": [ RichText, ... ],        // one entry per bullet under "Usage & patterns"
  "examples": [                      // normally 3 (README says 2–3; the renderer accepts any count)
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
| "Latest chapter" | last manifest entry |
| Lesson title/meta description | derived from `id`, `title`, `words[].hanzi` |
| Kicker, h1, subtitle | derived |
| TOC entry: hanzi, pinyin, short gloss | `words[].hanzi`, `pinyin`, `shortMeaning` |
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
| Bottom nav | generated from manifest order |

### Example (Chapter 1, abridged)

```jsonc
{
  "schemaVersion": 1,
  "id": "01",
  "title": "Planning, Time & Certainty",
  "words": [
    {
      "hanzi": "安排",
      "pinyin": "ānpái",
      "pos": ["verb", "noun"],
      "meaning": "to arrange, to plan, to schedule; an arrangement, a plan",
      "shortMeaning": "to arrange",
      "usage": [
        ["As a verb, ", { "pattern": "安排 + noun" }, ": 安排时间 (arrange time), 安排工作 (arrange work), 安排会议 (schedule a meeting)."],
        "As a noun: 有安排 (have plans), 旅行安排 (travel arrangements). A common question is 你周末有什么安排？“What are your plans for the weekend?”"
      ],
      "examples": [
        { "zh": "请帮我安排一下明天的会议。", "pinyin": "Qǐng bāng wǒ ānpái yíxià míngtiān de huìyì.", "en": "Please help me arrange tomorrow’s meeting." }
      ]
    }
  ],
  "exercises": [
    {
      "id": "A",
      "title": "A. Fill in the blank",
      "intro": ["Choose the best word for each blank: ", { "zh": "安排 · 按时 · 按照 · 保护 · 保证 · 本来 · 好像" }, ". Each word is used once."],
      "items": [
        { "lang": "zh-Hans", "content": ["请", { "blank": "" }, "要求填写这张表。"] }
      ],
      "answers": {
        "list": {
          "lang": "zh-Hans",
          "content": ["按照（请按照要求填写这张表。Please fill in this form as required.）"]
        }
      }
    },
    {
      "id": "C",
      "title": "C. Short dialogue",
      "dialogue": [
        { "speaker": "小李", "text": ["经理，下个月的出差你", { "blank": "（1）" }, "好了吗？"] }
      ],
      "note": ["Word bank: ", { "zh": "安排 · 按时 · 按照 · 保护 · 保证 · 本来 · 好像" }, ". Then answer: ", { "zh": "他们原来打算哪天出发？为什么改了？" }],
      "answers": {
        "paragraphs": [
          { "lang": "zh-Hans", "content": "（1）安排　（2）本来　（3）好像　（4）按照　（5）保证　（6）按时　（7）保护" },
          "They originally planned to leave on Monday, but the client said they had no time that day, so it was moved to Wednesday."
        ]
      }
    }
  ]
}
```

Optional bold target word in a future example: `"zh": ["请帮我", { "b": "安排" }, "一下明天的会议。"]`

## Conventions

- **Chapter IDs and filenames**: zero-padded, at least two digits: id `"01"`, file `chapter-01.json`, URL `lesson.html?chapter=01`. Unpadded `?chapter=1` is normalised to `"01"`.
- **Display**: "Chapter 1" (no zero) in kickers, headings, buttons and footers.
- **Headings**: card h2 "Chapter 1 · Title"; lesson h1 "Chapter 1: Title"; kicker "Chapter 1 · HSK Level 4".
- **Exercise C heading**: standardised on "C. Short dialogue" (what Chapter 1 uses). Headings are data, so a future chapter may use "C. Short reading" if needed.
- **Target words in examples**: supported via bold segments, rendered as `<b>` inside `.example .zh` (styled accent by the existing CSS). Chapter 1 examples stay unbolded to preserve the current look.
- **Bottom navigation**: see "Bottom lesson navigation" above.
- **Word anchors**: `id="w1"`, `"w2"`, … by position; exercises anchor `id="exercises"`.

## Future extensions (without schema breaks)

- **Pinyin/English toggles**: pinyin and English are separate fields (`.py`, `.en`), so a toggle only adds/removes a body class.
- **Browser TTS**: hanzi strings are stored plainly (`examples.zh` as segments whose text concatenates to the sentence), so `speechSynthesis` can read them.
- **Interactive quizzes / answer checking**: every exercise item may carry an optional `answer` (canonical answer) and optional `choices`; the visible answer key stays as authored rich text. Future renderers can switch items into inputs without changing existing fields.
- **localStorage progress**: stable keys = chapter id + word position (e.g. `"01/w3"`) and chapter id + exercise id + item index. An optional future `key` field on words is allowed as an additive extension.
- **Schema evolution**: every JSON file has `"schemaVersion": 1`. New optional fields may be added; renderers ignore unknown fields. Breaking changes bump the version.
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
