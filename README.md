# Chinese Lessons

A small static website of ongoing Mandarin Chinese practice lessons, hosted on GitHub Pages. Lessons are organised by level. Levels 1, 2, 3 and 4 are available: Level 1 has Chapters 1 to 15 (167 entries, 166 unique headwords), Level 2 has Chapters 1 to 15 (172 words, 171 distinct characters), Level 3 has Chapters 1 to 20 (314 words, 310 distinct characters), and Level 4 has Chapters 1 to 20.

- Site: https://tzpca.github.io/hsk4-chinese-lessons/
- Level 1: https://tzpca.github.io/hsk4-chinese-lessons/index.html?level=1
- Level 1 Chapter 1: https://tzpca.github.io/hsk4-chinese-lessons/lesson.html?level=1&chapter=01
- Level 2: https://tzpca.github.io/hsk4-chinese-lessons/index.html?level=2
- Level 2 Chapter 1: https://tzpca.github.io/hsk4-chinese-lessons/lesson.html?level=2&chapter=01
- Level 3: https://tzpca.github.io/hsk4-chinese-lessons/index.html?level=3
- Level 3 Chapter 1: https://tzpca.github.io/hsk4-chinese-lessons/lesson.html?level=3&chapter=01
- Level 4: https://tzpca.github.io/hsk4-chinese-lessons/index.html?level=4
- Level 4 Chapter 1: https://tzpca.github.io/hsk4-chinese-lessons/lesson.html?level=4&chapter=01
  (the older URLs https://tzpca.github.io/hsk4-chinese-lessons/lesson.html?chapter=01 and https://tzpca.github.io/hsk4-chinese-lessons/lessons/chapter-01.html still work and open the same chapter)

Each lesson page gives, for every word: simplified characters, pinyin with tone marks, part of speech, English meaning, usage notes and common patterns, 2–3 example sentences (characters, pinyin, English), followed by practice exercises with collapsible answer keys.

Every word card also has a collapsible **Stroke order & writing practice** panel. When it is open, a small stroke-order preview and a larger writing canvas are shown together, so you can watch the strokes and write along. The preview has **Replay** and a **Loop** toggle (on by default, even if your device asks for reduced motion; you can turn it off anytime with the Loop button). The writing canvas is ready to draw on straight away with a finger, stylus or mouse; **Outline** turns the guide outline on or off, and **Try again** restarts the character from the first stroke. A hint appears after three misses on the same stroke. Words with more than one character have tabs to choose the character.

## How it works

- All lesson content lives in JSON files under `data/`. `data/index.json` is the manifest: the site text, the default level, and the ordered list of levels, each with its ordered list of chapters. Each chapter has its own file inside its level's folder, e.g. `data/chapters/level-4/chapter-01.json`.
- `index.html` (home page) and `lesson.html` (the single lesson page) are HTML shells. Plain JavaScript in the browser (`assets/common.js`, `assets/index.js`, `assets/lesson.js`) fetches the JSON and builds the page.
- The home page shows a level selector with one pill per level, in manifest order (**Level 1 | Level 2 | Level 3 | Level 4**). Choosing a level opens `index.html?level=<level>` and lists that level's chapters. The current level's pill is highlighted. `index.html` without `?level=` shows the default level (`4`).
- A lesson URL is `lesson.html?level=<level>&chapter=<NN>`. A URL without `?level=` (for example the older `lesson.html?chapter=01`) uses the default level.
- There is no build step, framework or backend. GitHub Pages serves the files as-is.
- Search engines are asked not to index the site: every HTML page has `<meta name="robots" content="noindex, nofollow">`, and `robots.txt` at the repository root disallows all crawling. See [DESIGN.md](DESIGN.md) for why the meta tag is the primary mechanism on a GitHub Pages project site.
- Stroke practice uses the open-source [Hanzi Writer](https://hanziwriter.org/) library (MIT), loaded from the jsDelivr CDN (pinned version 3.7.3, with an integrity check) only when a practice panel is first opened. Stroke data is loaded per character from jsDelivr as well. If the CDN cannot be reached, the panel shows a message and the rest of the lesson still works.
- A chapter can include an optional **Dialogues** section, shown after the word cards and before Practice Exercises. Each dialogue line is shown in Chinese characters, pinyin and English, and the chapter's study words are highlighted in the Chinese and pinyin (not in the English or the speaker names). Only Level 4 Chapter 1 currently has dialogues.
- The site header has a small **Pinyin** button ("Pinyin on" / "Pinyin off") on the home page and on lesson pages. Pinyin is on by default. Turning it off hides pinyin completely on the home-page word chips, the chapter word menu, word cards, example sentences and dialogues. The header stays at the top of the window while you scroll, so the button is always within reach. Your choice is remembered in the browser (`localStorage`) across chapters and later visits.
- **Flash cards**: each lesson page has a "Flash cards for this chapter" link under the word menu and in the bottom navigation, and the home page has a "Flash cards · <level>" panel with "Flagged words (N)" and "Review all <level> words (M)". The flash card page (`flashcards.html`) has three decks: the words of one chapter, the words you flagged for review, and all words of the level (review). The front of a card shows only the characters; tap the card or press **Show answer** to see the back with pinyin, part of speech, meaning, usage notes and example sentences, and use **← Previous** / **Next →** to move through the deck. The Previous / Next buttons and the "Card k of n" counter appear both above and below the card, and on a touch screen you can also swipe left or right on the card to move to the next or previous card. Every card you move to starts on the front, with only the characters showing. Use **☆ Flag for review** on a card to add it to the flagged deck; flags are remembered in the browser (`localStorage`). The Pinyin button in the header also hides and shows pinyin on the back of the cards. New chapters and levels appear in the flash cards automatically, because the decks are built from the manifest and the chapter files. The top control bar has a **⛶ Full screen** button that opens the study session full screen (native fullscreen where the browser supports it, otherwise a full-viewport view), hiding the header, deck chooser and chapter menu. A pinned bar at the top holds ← Previous, "Card k of n", Next →, the Pinyin on/off toggle and **× Exit**; Escape also exits. Flag for review stays above the card, and the back scrolls inside the card. Full-screen mode works for all levels and all three decks.
- **Homographs and multi-sense words**: if the same characters appear in one level with different pronunciations (such as Level 2 长 `cháng`/`zhǎng` or Level 3 只 `zhǐ`/`zhī`) or with an explicit `sense` tag for distinct meanings taught in separate chapters (such as Level 1 在 `verb`/`prep` and Level 3 又 `both`/`again`, 花 `flower`/`spend`, and 口 `mw`/`mouth`), they are kept as separate flash cards with separate review flags (e.g. `3:只:zhǐ` / `3:只:zhī`, `3:花:flower` / `3:花:spend`). A word repeated with the same pronunciation and no `sense` tag, such as Level 4 省 (`shěng`, Chapters 13 and 14), stays one card with its existing key `4:省`, so flags saved earlier keep working.
- **Word popovers**: on lesson pages, learning words of the current level that appear in dialogues, usage notes, example sentences and practice exercises (including answer keys) are shown with a subtle dotted underline. Tap or click one (or focus it and press Enter or Space) to see a small card with the characters, pinyin, part of speech, meaning, a short usage note and the source chapter. The card has a "Flag for review" button, shared with the flash cards, and a "Jump to word card" link. On phones the card opens as a bottom sheet. The Pinyin button also hides pinyin in the card.
- Each lesson starts with an 'In this chapter' word menu. It is a compact grid of numbered word chips (with pinyin on wider screens) inside a collapsible panel that is open by default, so chapters with 30 or more words stay easy to scan on a phone.
- Because the pages load JSON with `fetch()`, opening the HTML files directly from disk (`file://`) will not show the content. To preview locally, start a static server from the repository root and open http://localhost:8000/ :

  ```bash
  python3 -m http.server 8000
  ```

See [DESIGN.md](DESIGN.md) for the architecture and the full JSON schema.

## Testing

The repository uses a two-layer test suite for development (the website itself still has no build step and no runtime dependencies):

1. **Fast Node data check (`scripts/check-data.mjs`)**: zero-dependency check (<1 s locally) that validates `data/index.json`, all chapter JSON schemas and counts, headwords in examples, exercise blanks, multi-sense/homograph tags, `noindex`/`robots.txt`, zero forbidden DOM sinks in `assets/*.js`, and zero old branding. When `BASE_URL` is set, it also fetches live manifest, chapter JSONs, HTML shells, and `robots.txt` and verifies byte-for-byte parity with the local checkout.
2. **Browser suite (`tests/`, [Playwright](https://playwright.dev/))**: drives the real pages in Chrome across `desktop-1280`, `mobile-390` (`@mobile`), and `mobile-320` (`@small`) with `retries: 0` and `failOnFlakyTests: true`. Lesson pages signal popover completion via `html[data-popovers="ready"]` (or `failed`/`skipped`/`none`).

The suite covers:

1. **Landing and navigation**: the level selector, the chapter list, "Latest chapter", the bottom lesson navigation between chapters, and links to the flash cards.
2. **Pinyin toggle**: hiding and showing pinyin on the home page, lesson pages and flash cards, and remembering the choice.
3. **Stroke practice**: opening a practice panel, the animation preview and writing controls.
4. **Flash cards**: chapter, flagged and level review decks, flipping, Previous / Next, swiping on touch screens, flags, and starting each card on the front.
5. **Word popovers**: opening and closing the word card, keyboard use, flagging, jump links, and the bottom sheet on phones.
6. **Site rules** on every page: no console or network errors, no horizontal overflow at 1280 px, 390 px and 320 px widths, `noindex, nofollow`, no old branding, and `robots.txt`.

### Running the tests

```bash
npm ci               # installs `@playwright/test` (no browser download)
npm test             # runs scripts/check-data.mjs first, then Playwright against a local static server
npm run check:data   # runs the fast Node data check alone (<1 s)
npm run test:browser # runs Playwright alone (does not run check:data)

# the same two-layer suite against the live site (includes live JSON byte-parity check):
BASE_URL=https://tzpca.github.io/hsk4-chinese-lessons npm test
```

The tests use the installed Google Chrome. If Google Chrome is not installed, run `npx playwright install chromium` once and the suite uses Playwright's Chromium instead (`PW_CHANNEL` or `PW_EXECUTABLE_PATH` can select another browser).

### Continuous integration

Alongside running `npm test` locally from the CLI, GitHub Actions CI (`.github/workflows/ci.yml`) runs on every pull request and on pushes to `main`:

- `build-and-test` installs dependencies and Chromium, then runs `npm test -- --workers=2` (the data check followed by the Playwright suite).
- `secret-and-pii-check` scans tracked text files for secrets and personal information and checks that commits use GitHub noreply addresses.

Branch protection on `main` requires `build-and-test` to pass before a pull request can be merged.

### Useful commands

Note: running `npx playwright test <file>` directly skips `scripts/check-data.mjs`; use `npm run check:data` or `npm test` to include it.

```bash
npx playwright test tests/flashcards.spec.js    # one file
npx playwright test -g "front"                  # tests whose title matches
npx playwright test --project=mobile-390        # one viewport (desktop-1280, mobile-390, mobile-320)
npm run test:report                             # open the last HTML report
```

When a test fails, a screenshot and a trace are kept in `test-results/`; open a trace with `npx playwright show-trace <path>`.

### Adding tests

For a new pull request, add cases to the matching `tests/*.spec.js` file, or add a new spec file for a new feature. Reuse the helpers in `tests/helpers.js` (page loading with error checks, overflow, `noindex`, branding, pinyin, touch swipes). Tag layout checks that only apply to phones with `@mobile` (and `@small` for the 320 px width), and derive content counts and words from `tests/data.js` instead of hard-coding them, so the tests keep working when chapters are added. Run `npm test` locally before opening a pull request, and against the live site after the change is deployed. From now on, pull request verification uses and extends this suite instead of one-off scripts.

The test files are committed and can be reached by URL on GitHub Pages, but nothing on the site links to them. `node_modules/` and the report folders are listed in `.gitignore`.

## Structure

```
.
├── index.html                  # Home shell with level selector; rendered by assets/index.js
├── lesson.html                 # Single reusable lesson page: lesson.html?level=4&chapter=01
├── flashcards.html             # Flash card page: flashcards.html?level=4&deck=chapter&chapter=01 (deck=flagged, deck=all)
├── assets/
│   ├── style.css               # Shared stylesheet (reading layout, word cards, examples, answers, level selector)
│   ├── common.js               # Shared helpers: fetch JSON, levels, URLs, rich-text rendering, DOM builder
│   ├── index.js                # Renders the home page (level selector + active level's chapters) from data/
│   ├── lesson.js               # Renders one chapter from data/chapters/<level>/chapter-XX.json
│   ├── hanzi-practice.js       # Stroke order & writing practice (Hanzi Writer, loaded on demand)
│   ├── pinyin-toggle.js        # Header Pinyin on/off toggle (remembered in localStorage)
│   ├── flashcards.js           # Renders the flash card page (chapter, flagged and level review decks)
│   ├── search.js               # Global vocabulary search (loads data/search-index.json on demand)
│   └── word-popover.js         # Word popovers on lesson pages
├── data/
│   ├── search-index.json       # Generated search index: node scripts/build-search-index.mjs
│   ├── index.json              # Manifest (site text, default level, levels and their ordered chapters)
│   └── chapters/
│       ├── level-1/
│       │   └── chapter-01.json … chapter-15.json # Level 1 Chapters 1 to 15 (167 entries, 166 unique headwords)
│       ├── level-2/
│       │   ├── chapter-01.json # Level 2 Chapter 1: 九月去北京旅游最好 (September Is the Best Time to Visit Beijing)
│       │   ├── chapter-02.json # Level 2 Chapter 2: 我每天六点起床 (I Get Up at Six Every Day)
│       │   ├── chapter-03.json # Level 2 Chapter 3: 左边那个红色的是我的 (The Red One on the Left Is Mine)
│       │   ├── chapter-04.json # Level 2 Chapter 4: 这个工作是他帮我介绍的 (He Recommended Me for This Job)
│       │   ├── chapter-05.json # Level 2 Chapter 5: 就买这件吧 (Let's Just Buy This One)
│       │   ├── chapter-06.json # Level 2 Chapter 6: 你怎么不吃了 (Why Aren't You Eating Anymore?)
│       │   ├── chapter-07.json # Level 2 Chapter 7: 你家离公司远吗 (Is Your Home Far from Your Company?)
│       │   ├── chapter-08.json # Level 2 Chapter 8: 让我想想再告诉你 (Let Me Think About It Before Telling You)
│       │   ├── chapter-09.json # Level 2 Chapter 9: 题太多，我没做完 (There Were Too Many Questions; I Didn't Finish)
│       │   ├── chapter-10.json # Level 2 Chapter 10: 别找了，手机在桌子上呢 (Stop Looking—Your Phone Is on the Table)
│       │   ├── chapter-11.json # Level 2 Chapter 11: 他比我大三岁 (He Is Three Years Older Than Me)
│       │   ├── chapter-12.json # Level 2 Chapter 12: 你穿得太少了 (You're Wearing Too Little)
│       │   ├── chapter-13.json # Level 2 Chapter 13: 门开着呢 (The Door Is Open)
│       │   ├── chapter-14.json # Level 2 Chapter 14: 你看过那个电影吗 (Have You Seen That Movie?)
│       │   └── chapter-15.json # Level 2 Chapter 15: 新年就要到了 (The New Year Is Almost Here)
│       ├── level-4/
│       │   ├── chapter-01.json # Level 4 Chapter 1: 简单的爱情 (Simple Love)
│       │   ├── chapter-02.json # Level 4 Chapter 2: 真正的朋友 (True Friends)
│       │   ├── chapter-03.json # Level 4 Chapter 3: 经理对我印象不错 (The Manager Has a Good Impression of Me)
│       │   ├── chapter-04.json # Level 4 Chapter 4: 不要太着急赚钱 (Don't Be in Too Much of a Hurry to Make Money)
│       │   ├── chapter-05.json # Level 4 Chapter 5: 只买对的，不买贵的 (Buy What's Right, Not What's Expensive)
│       │   ├── chapter-06.json # Level 4 Chapter 6: 一分钱一分货 (You Get What You Pay For)
│       │   ├── chapter-07.json # Level 4 Chapter 7: 最好的医生是自己 (The Best Doctor Is Yourself)
│       │   ├── chapter-08.json # Level 4 Chapter 8: 生活中不缺少美 (There Is No Lack of Beauty in Life)
│       │   ├── chapter-09.json # Level 4 Chapter 9: 阳光总在风雨后 (Sunshine Always Comes After the Storm)
│       │   ├── chapter-10.json # Level 4 Chapter 10: 幸福的标准 (The Standard of Happiness)
│       │   ├── chapter-11.json # Level 4 Chapter 11: 读书好，读好书，好读书 (Reading Is Good, Read Good Books, and Love Reading)
│       │   ├── chapter-12.json # Level 4 Chapter 12: 用心发现世界 (Discovering the World with Care)
│       │   ├── chapter-13.json # Level 4 Chapter 13: 喝着茶看京剧 (Drinking Tea and Watching Beijing Opera)
│       │   ├── chapter-14.json # Level 4 Chapter 14: 保护地球母亲 (Protecting Mother Earth)
│       │   ├── chapter-15.json # Level 4 Chapter 15: 教育孩子的艺术 (The Art of Educating Children)
│       │   ├── chapter-16.json # Level 4 Chapter 16: 生活可以更美好 (Life Can Be Better)
│       │   ├── chapter-17.json # Level 4 Chapter 17: 人与自然 (People and Nature)
│       │   ├── chapter-18.json # Level 4 Chapter 18: 科技与世界 (Technology and the World)
│       │   ├── chapter-19.json # Level 4 Chapter 19: 生活的味道 (The Flavour of Life)
│       │   └── chapter-20.json # Level 4 Chapter 20: 路上的风景 (Scenery Along the Way)
│       └── _template.json      # Blank chapter template (JSON authoring aid; not linked)
├── lessons/
│   └── chapter-01.html         # Redirect stub to ../lesson.html?level=4&chapter=01 (old links keep working)
├── package.json                # Development only: test scripts and `@playwright/test` (pinned)
├── package-lock.json           # Development only: locked test dependency versions
├── playwright.config.mjs       # Development only: Playwright projects, browser choice, local server
├── tests/                      # Development only: Playwright test suite (see Testing)
│   ├── serve.mjs               # Static server for local test runs
│   ├── helpers.js              # Shared test helpers and fixtures
│   ├── data.js                 # Reads data/ to derive counts and words for tests
│   └── *.spec.js               # Test cases (landing, pinyin, stroke practice, flash cards, word popovers, site rules)
├── .gitignore                  # Ignores node_modules/ and test report folders
├── robots.txt                  # Disallow all crawling (see Search engines note)
├── .nojekyll                   # Serve files as-is on GitHub Pages (no Jekyll processing)
├── DESIGN.md                   # Architecture, JSON schema reference, conventions, rationale
└── README.md
```

## Adding a new chapter to an existing level

Example: Level 4 Chapter 2.

1. Copy the template into the level's folder: `cp data/chapters/_template.json data/chapters/level-4/chapter-02.json`. Set `"id": "02"` and fill in the title, words and exercises (replace every placeholder).
2. Add the chapter to that level's `"chapters"` list in `data/index.json`:
   ```json
   { "id": "02", "file": "chapters/level-4/chapter-02.json" }
   ```
   The order of this list is the display order on the home page and the previous/next order between lessons of that level. Previous/next never crosses into another level. The home-page card, word chips, table of contents, subtitle and previous/next links are all generated from the data.
3. Check that the JSON is valid, e.g.:
   ```bash
   python3 -m json.tool data/chapters/level-4/chapter-02.json
   python3 -m json.tool data/index.json
   ```
4. Rebuild the search index with `node scripts/build-search-index.mjs`, then validate with `node scripts/check-data.mjs` and commit the updated `data/search-index.json`.
5. Commit and push to `main`:
   ```bash
   git add .
   git commit -m "Add Level 4 Chapter 2"
   git push origin main
   ```
6. GitHub Pages redeploys automatically from `main` (root `/`), usually within a minute. The new chapter is then at `lesson.html?level=4&chapter=02`.

## Adding a new level

Example: adding Level 5 (only when its first chapter is ready; do not add empty placeholder levels).

1. Create the level folder and its first chapter: `mkdir -p data/chapters/level-5 && cp data/chapters/_template.json data/chapters/level-5/chapter-01.json`, then fill it in with `"id": "01"`.
2. Add the level to `"levels"` in `data/index.json`, in the position where it should appear in the selector:
   ```json
   {
     "id": "5",
     "label": "Level 5",
     "labelZh": "第五级",
     "kicker": "Chinese Level 5",
     "chapters": [
       { "id": "01", "file": "chapters/level-5/chapter-01.json" }
     ]
   }
   ```
   An optional `"summary"` string is shown under the level heading on the home page.
3. Rebuild the search index, validate, commit and push as above. Add a filter pill for the new level in `assets/search.js` if it should be selectable (the **All** filter already includes it). The level selector, level heading and level-scoped navigation update automatically. The new level is at `index.html?level=5`, and its first chapter at `lesson.html?level=5&chapter=01`.
4. `defaultLevel` decides which level opens from `index.html` and from legacy links without `?level=`. Change it only if the default landing level should change.

## Editing a chapter

Edit its `data/chapters/<level>/chapter-XX.json` file, then run `node scripts/build-search-index.mjs` and `node scripts/check-data.mjs`, and commit and push the chapter together with `data/search-index.json`. The home page, table of contents, subtitle, navigation and footer update automatically.

## Conventions

- Level IDs are the level number as a string (`"4"`, later `"5"`, …). They are used in URLs (`?level=4`); the chapter folder is `level-` plus the ID (`data/chapters/level-4/`).
- Chapter IDs are zero-padded strings with at least two digits (`"01"`, `"02"`, … `"10"`), unique within their level. The file is `chapter-<id>.json` inside the level folder, and the URL is `lesson.html?level=<level>&chapter=<id>`. An unpadded `?chapter=1` is treated as `01`.
- Displayed labels drop the padding: "Chapter 1 · Title" on cards, "Chapter 1: Title" as the lesson heading, "Chapter 1 · Chinese Level 4" as the kicker.
- Site-wide text (header, titles, landing intro, footer) names the site "Chinese Lessons" without a level. Level names such as "Level 4" appear only on the level selector, level heading, lesson pages and level back-links.
- Exercise C is normally titled "C. Short dialogue"; headings are data, so a chapter may use e.g. "C. Short reading".
- The target word in an example sentence may optionally be bolded with a `{ "b": "…" }` segment. Chapter 1 leaves its examples unbolded.
- Inline formatting (pattern highlights, blanks, bold, Chinese spans) uses the structured rich-text format described in [DESIGN.md](DESIGN.md); never put HTML in the JSON.
- Stroke practice uses the characters in each word's `hanzi` field; nothing extra needs to be added to the JSON for new chapters.
- Word popovers match lesson text against the published learning words of the current level, using the browser's word segmentation plus a small audited list of combined forms. When adding chapters, no data changes are needed; new words are picked up from the chapter files automatically.
- Level 4 Chapters 1 to 20 follow textbook Lessons 1 to 20 and list every vocabulary item of those lessons (623 entries, 622 distinct words, because 省 is listed in both Chapter 13 and Chapter 14). For chapters with many words, each word has 2–3 usage notes and 2 example sentences, and Exercise A has one blank per word.
- The home page lists a level's chapters in the order of that level's "chapters" list in data/index.json. "Latest chapter" opens the last chapter in that list, and previous/next links follow the same order, so adding a chapter to the list updates all three.

## Headword audio (Phase 1)

Each vocabulary headword that has a native recording shows a small speaker button next to the headword on lesson pages, and in the top bar of flash cards (normal and full-screen mode, on both faces). Words without an exact recording use the device voice (see Audio Phase 2 below).

- `data/audio-manifest.json` maps headwords to files: `{ "version": 1, "basePath": "assets/audio/", "entries": { ... } }`. Unambiguous headwords are keyed by the headword. The multi-reading homographs 长, 还, 得 and 只 are keyed only as `headword|pinyin` (`长|cháng`, `长|zhǎng`, `还|hái`, `还|huán`, `得|de`, `得|dé`, `只|zhǐ`, `只|zhī`), so they never fall back to a recording of the wrong reading.
- `assets/audio/` holds 1,151 MP3 files with ASCII names: `w-<codepoint hex joined by hyphens>.mp3` for word recordings (for example `你好` → `w-4f60-597d.mp3`) and `syl-<syllable><tone>.mp3` for the toned syllable recordings. 1,144 word recordings are exact headword matches; variant or erhua recordings are not substituted for a different headword.
- `assets/audio.js` (`window.ChineseAudio`) loads the manifest once, resolves a headword and pinyin to a file, and plays clips through one shared `Audio` element. Starting a clip stops the previous one; clicking the playing button stops it. Flash cards stop playback when the card, deck or mode changes.
- `node scripts/check-data.mjs` checks that every manifest file exists and is non-empty, that no file in `assets/audio/` is unreferenced, and that the four homographs have distinct per-reading files and no bare key.

## Audio Phase 2: device voice, sentences and playback speed

- **TTS fallback**: a headword without a native recording uses the browser's `speechSynthesis` API (Mandarin Chinese, `zh-CN`). The site prefers a `zh-CN` voice, then a `zh-Hans` or `zh-SG` voice, then any Chinese voice, and updates the choice when the browser's voice list changes. This works on lesson pages and on both faces of flash cards, including full-screen mode. If the browser has no speech synthesis, only native-recording buttons are shown.
- **Sentences**: lesson example sentences and dialogue lines have a smaller speaker button that reads the sentence with the device voice. Dialogue playback skips the speaker's name. Each button is a sibling of the Chinese text (`.example-zh-row`, `.dialogue-zh-row`), not inside `.zh`, so word popovers still work.
- **Source tagging**: all speaker buttons share the same icon. `data-audio-source="native"` marks a recorded MP3 ("Play native recording"); `data-audio-source="tts"` marks the browser voice ("Play device voice"). The title and accessible label identify the source.
- **Speed**: the `1×` / `0.75×` toggle in the header of lesson and flash card pages, and in the full-screen flash card bar, switches between normal and slow playback. It applies to both MP3s and the device voice, and a change during an MP3 takes effect immediately. The choice is stored in localStorage under `chinese-lessons.audio-rate` (default `1`).
- **Exclusive playback**: only one clip or utterance plays at a time. Starting another, clicking the active button again, or changing flash cards stops the current one.
- **Data check**: `data/audio-manifest.json` still lists only native MP3 files. `node scripts/check-data.mjs` prints how many headword entries use native recordings and how many fall back to the device voice.

## Global search

The home page has a search box above the level selector. On lesson and flash card pages, click **Search** in the header or press **/** to open the search dialog. Press **Escape**, click **×**, or click outside the dialog to close it.

- Search all four levels by hanzi (**时间**), pinyin with tones (**shíjiān**), pinyin without tones (**shijian**, **shi jian**), tone numbers (**shi2jian1**), or English (**time**). **ü** can be typed as **ü**, **v** or **u**. Filter results with **All**, **L1**, **L2**, **L3** and **L4**.
- Up to 50 results are shown, most relevant first. Select a result to jump to that word in its lesson, or use the speaker button beside it to hear the pronunciation. The speaker uses the native recording or the device voice, at the saved playback speed.
- The index is committed as `data/search-index.json`. After adding or editing any vocabulary, run `node scripts/build-search-index.mjs` and commit the updated file. `node scripts/check-data.mjs` fails if the index is stale.

## Audio credits

Word audio: [Audio-CMN](https://github.com/hugolpz/audio-cmn/) (CC BY-SA 4.0, 2015), Chen Wang, Yue Tan, Nicolas Vion, Hugo Pierre Lopez. Licensed under [Creative Commons Attribution-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-sa/4.0/).

- Word recordings (`w-*.mp3`) are from the Audio-CMN 64k word-recording set, recorded by Yue Tan, with Nicolas Vion and Hugo Pierre Lopez. They come from the Shtooka collection `cmn-caen-tan`, recorded by the University of Caen (Copyright (c) 2009 Yue Tan) and originally released under [CC BY-SA 3.0 United States](https://creativecommons.org/licenses/by-sa/3.0/us/).
- Toned syllable recordings (`syl-*.mp3`, used for the readings of 长, 还, 得 and 只) are from the Audio-CMN `64k/syllabs/` set, recorded by Chen Wang, with Hugo Pierre Lopez.
- The neutral-tone particle 得 (de) uses the recording of 的 (de) from the Yue Tan word set.

Audio files are used unchanged (the repository's 64k MP3s, commit `3b48e380c5eb5d23c1d3d815d52c182a812c81c8`) and renamed to ASCII filenames. The audio files remain available under CC BY-SA 4.0. The site footer shows the short credit with links to the source and the license.
