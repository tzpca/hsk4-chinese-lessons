# Chinese Lessons — Design

<!-- Guardrail document owned by @Code Planner, in the format of tzpca/agent-config/templates/DESIGN_TEMPLATE.md. -->

**Code and permanent tests are the sole source of truth for what the project does.** `DESIGN.md` is a compact guardrail document for what code alone cannot express: principles, goals and non-goals, module boundaries, hard constraints and hard-to-reverse decisions. Do not list features, files or user flows here. Update it in place only when architecture, module boundaries, constraints or hard-to-reverse decisions change—never as a per-PR changelog. Feature behaviour and content details live in `README.md`; the JSON schema reference is kept in the collapsed archive at the bottom.

## Design principles

- Content is data: adding or editing a chapter or level means editing JSON only, with no code or HTML changes.
- Keep it simple and static: plain HTML, CSS and classic JavaScript, no framework, no build step, no backend.
- Derive, don't duplicate: labels, counts, menus, navigation and the search index are computed from the chapter data.
- Old links keep working, and existing learner state in `localStorage` keeps its keys.
- Prefer safe, accessible defaults: DOM-only rendering, keyboard and touch support, and graceful fallbacks when a network or browser feature is missing.

## Goals & Non-goals

**Goals**

- A free, mobile-friendly Mandarin practice site on GitHub Pages (project path `/hsk4-chinese-lessons/`) covering 4 levels, 70 chapters and 1,276 word entries.
- Content that non-developers can edit by changing JSON.
- Lessons, stroke practice, flash cards, word popovers, audio and search that work on desktop and phones.

**Non-goals**

- No backend, accounts, server-side storage, analytics or tracking.
- No search-engine indexing and no public promotion of the site.
- No frameworks, bundlers or runtime build step.
- No levels or chapters published before they have content.

## Architecture & Module Boundaries

- **Shells:** `index.html` (home with level selector and search), `lesson.html` (one reusable lesson page, `lesson.html?level=<id>&chapter=<NN>`), `flashcards.html`, and `lessons/chapter-01.html` (legacy redirect stub).
- **Scripts:** classic scripts loaded with `defer` (except `pinyin-toggle.js`, loaded in `<head>` to avoid a flash), sharing helpers through `window.ChineseLessons`. Each feature module owns one concern: `index.js`, `lesson.js`, `flashcards.js`, `hanzi-practice.js`, `word-popover.js`, `pinyin-toggle.js`, `audio.js` (`window.ChineseAudio`) and `search.js`. `lesson.js` attaches optional modules through hooks, so a module failure never breaks the lesson.
- **Data:** `data/index.json` (manifest: site text, `defaultLevel`, ordered levels and chapters), `data/chapters/level-<id>/chapter-XX.json`, `data/chapters/_template.json`, `data/audio-manifest.json` and the generated `data/search-index.json`. Data is fetched at runtime, so previews need a static server.
- **Tooling (development only):** `scripts/build-search-index.mjs`, `scripts/check-data.mjs`, the Playwright suite in `tests/`, and `.github/workflows/ci.yml`. None of it is loaded by any page.

## Hard Constraints & Invariants

- **Stack and dependencies:** vanilla HTML/CSS/JavaScript only. No `innerHTML`, `outerHTML`, `insertAdjacentHTML` or `document.write`; no inline styles or inline event handlers. JSON text is inserted with `textContent` or created elements, and inline formatting uses the structured RichText segments, never HTML in data. All paths are relative so the site works under the project path.
- **DOM safety and rendering:** rendered markup keeps the original class names and structure, with `lang="zh-Hans"` on Chinese text. Error messages are fixed strings; raw errors and URL values are never rendered, and URL values are only matched against manifest values, never used to build file paths.
- **URLs and levels:** level IDs are numeric strings; chapters live in per-level folders. `defaultLevel` stays `"4"`, so legacy `lesson.html?chapter=NN` and `lessons/chapter-01.html` still open Level 4. Previous/next, back-links and "Latest chapter" never cross levels.
- **Content counts:** 4 levels, 70 chapters (Level 1: 15, Level 2: 15, Level 3: 20, Level 4: 20) and 1,276 word entries, pinned in `scripts/check-data.mjs`. Every JSON file uses `"schemaVersion": 2`; new fields must be optional and additive.
- **Stored state:** `localStorage` keys `chinese-lessons.pinyin`, `chinese-lessons.flags` and `chinese-lessons.audio-rate` are stable. Flag keys are `<levelId>:<hanzi>`, extended with the pinyin or `sense` for homographs and multi-sense words; same-reading repeats keep their original key.
- **Third-party requests:** the only external dependency is Hanzi Writer 3.7.3 from jsDelivr, pinned with SRI and loaded lazily when a stroke-practice panel is first opened (stroke data from `hanzi-writer-data@2.0.1`). No other third-party requests.
- **Audio:** headword recordings come from Audio-CMN (CC BY-SA 4.0); the footer credit and the attribution in `README.md` must stay. Homographs (长, 还, 得, 只) are keyed only as `headword|pinyin`. Headwords without a recording fall back to the browser's `zh-CN` speech synthesis; if speech synthesis is unavailable, only recorded buttons appear. Only one clip or utterance plays at a time.
- **Search:** `data/search-index.json` is generated by `scripts/build-search-index.mjs` and must match the published chapters exactly; `scripts/check-data.mjs` fails if it is stale.
- **Privacy and security:** no personal information, secrets or tracking. The exam name must not appear in site text, assets or data (the repository name and URL are the only unavoidable exception).
- **Search engines:** every HTML page carries `<meta name="robots" content="noindex, nofollow">`, and `robots.txt` has `Disallow: /`. On a GitHub Pages project site the meta tag is the primary mechanism, because crawlers read `robots.txt` only at the domain root. `.nojekyll` stays.
- **Accessibility:** controls are real buttons and links with accessible names and `aria-pressed`/`aria-current` where relevant; dialogs trap focus and restore it on close; the site works with keyboard and touch.

## Testing & CI

- Data checks: `npm run check:data` (`node scripts/check-data.mjs`) — schemas, pinned counts, robots rules, forbidden branding, forbidden DOM sinks, audio manifest and search index.
- E2E tests: `tests/*.spec.js` (Playwright) — `npm run test:browser`; `npm test` runs both layers.
- CI: `.github/workflows/ci.yml` runs `build-and-test` and `secret-and-pii-check` on pull requests and pushes to `main`; `build-and-test` is required by branch protection.

## Active Decisions

| ID | Date | Decision | Alternatives rejected | Status |
| --- | --- | --- | --- | --- |
| D-001 | 2026-12-23 | Chapter content stored as JSON data files, rendered client-side with vanilla JavaScript and no build step. | Hand-written HTML per chapter; YAML (needs a parser); a framework or bundler. | Active |
| D-002 | 2026-12-23 | Structured RichText segments instead of HTML strings in data. | Raw HTML in JSON (injection risk, not machine-readable). | Active |
| D-003 | 2026-12-23 | Manifest `schemaVersion: 2` with `defaultLevel` and a `levels` array; chapter files in per-level folders; canonical `?level=` URLs, with legacy URLs using `defaultLevel`. | One folder for all chapters; per-level HTML pages or rewrite rules. | Active |
| D-004 | 2026-12-23 | `lessons/chapter-01.html` kept as a redirect stub; `data/chapters/_template.json` replaces the removed `lessons/template.html`. | Deleting the old URL (breaks old links). | Active |
| D-005 | 2026-12-23 | Stroke practice with Hanzi Writer 3.7.3, pinned on jsDelivr with SRI, lazy-loaded on first panel open, in its own `assets/hanzi-practice.js`. | Vendoring the library and stroke data; loading it on every lesson view. | Active |
| D-006 | 2026-12-23 | Site branded "Chinese Lessons"; the exam name removed everywhere except the unavoidable repository name/URL. | Keeping the exam name in branding. | Active |
| D-007 | 2026-12-23 | `noindex, nofollow` meta on every HTML page plus a root `robots.txt`. | Relying on `robots.txt` alone. | Active |
| D-008 | 2026-12-24 | Learner preferences and flags stored in `localStorage` under stable `chinese-lessons.*` keys; homograph- and sense-aware flag ids that preserve earlier keys. | Server-side storage; renaming keys. | Active |
| D-009 | 2026-12-28 | Two-layer tests: zero-dependency `scripts/check-data.mjs` plus Playwright, both run by GitHub Actions CI with a secret/PII scan. | Local-only testing. | Active |
| D-010 | 2026-12-28 | Headword audio from Audio-CMN MP3s with a `zh-CN` speech-synthesis fallback, and a committed global search index checked for exact parity. | Speech synthesis only; building the index at runtime. | Active |

<details>
<summary>Archived decisions</summary>

Earlier per-change decision log, kept for history. Content additions (new chapters and levels) are recorded in git history and `README.md`.

| Date | Decision |
| --- | --- |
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

</details>

<details>
<summary>JSON schema reference (content authoring)</summary>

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


</details>
