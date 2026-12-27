# Level 3 (Chapters 01–20, 314 words) — Implementation Spec

<!-- Template from tzpca/agent-config/templates/SPEC_TEMPLATE.md. Author: @Code Planner. Copy into repo as specs/level-3.md in Batch 1 PR. -->

- **Repository:** `tzpca/hsk4-chinese-lessons`, base `main` = `bfa6df79f9fe720757c671049dde5977b78e25d6`
- **Suggested branches:** `feat/level-3-batch-1`, `feat/level-3-batch-2`, `feat/level-3-batch-3`, `feat/level-3-batch-4`
- **Requested by:** `@Project HSK` (`ask-ve7tkz`, Owner-approved)
- **Source vocabulary:** `/workspace/chinese-lessons-reference/hsk-standard-course-3-vocabulary.md` (durable copy: `/cursor/stores/store-4637d9b2-4a90-41d3-af59-743968779cdc/chinese-lessons-reference/hsk-standard-course-3-vocabulary.md`)
- **Workflow:** `tzpca/agent-config` (`workflows/build-workflow.md` v2, `bots/code-planner.md`, `standards/git-and-privacy.md`, `standards/testing-and-qa.md`) with **project override: CLI Playwright testing (`npm test` locally and `BASE_URL=... npm test` live via `@Test`; NO `.github/` GitHub Actions workflows)**
- **Status:** ready for Code & Curator

---

## 1. Goal & Non-Goals

**Goal**

- Add **Level 3** (all 20 chapters, `01`–`20`, **314 vocabulary entries**) to `tzpca/hsk4-chinese-lessons` using the existing multi-level JSON architecture (`schemaVersion: 2`).
- Update the landing-page level switcher to display **Level 2**, **Level 3**, and **Level 4** in ascending order while preserving `defaultLevel: "4"` and all existing Level 2 / Level 4 URLs and flags.
- Handle all **4 repeated hanzi** in Level 3 cleanly across flash cards, level-isolated review flags (`3:...`), and interactive word popovers — both the different-reading homograph (`只` `zhǐ` / `zhī`) and the 3 same-reading multi-sense pairs (`花` flower / spend, `又` both...and / again, `口` measure word / mouth) — without breaking Level 4's existing `4:省` single-card behavior.
- Ensure **100% linguistic and pinyin accuracy** by routing every newly generated Chinese chapter (titles, pinyin, definitions, usage notes, example sentences, exercises, answer keys) through `@curator` **before merging**.
- Extend the CLI Playwright test suite to verify Level 3 end-to-end locally and live on GitHub Pages.

**Non-goals**

- No chapter dialogue sections (vocabulary cards + exercises only, matching Level 2 and Level 4 Chapters 02–20).
- No GitHub Actions workflows (`.github/` must not be added — project override uses CLI Playwright).
- No changes to `word-of-the-day-history.json` (leave untracked and untouched; do not add to `.gitignore`).
- No visible "HSK" or "汉语水平考试" wording anywhere on the published site or in `data/`.

---

## 2. Behavior, Copy & Assets

### 2.1 User-Visible Behavior

- **Level switcher (`index.html`):** Renders pills in ascending order: `Level 2` | `Level 3` | `Level 4`. Visiting `index.html` with no `?level=` query continues to resolve to `Level 4` (`defaultLevel: "4"`). Clicking `Level 3` navigates to `index.html?level=3`, sets `aria-current="page"` on `Level 3`, lists Chapters 1–20 in order, points `#latest-chapter` to `lesson.html?level=3&chapter=20`, and displays `Flash cards · Level 3` with `Review all Level 3 words (314)` (or the cumulative count during intermediate batches).
- **Lesson pages (`lesson.html?level=3&chapter=01..20`):** Render kicker `Chinese Level 3`, back link `← All Level 3 chapters` (`index.html?level=3`), chapter title/subtitle, vocabulary cards (characters, pinyin with toggle, POS, English meaning, usage notes, natural example sentences, stroke-order practice via `HanziPractice`, interactive level-scoped word popovers), exercises with collapsible answer keys, previous/next chapter navigation, and footer `Chinese Lessons · Level 3 · Chapter N`.
- **Flash cards (`flashcards.html?level=3&deck=all|flagged|chapter&chapter=01..20`):** Full support for standard and full-screen flush-to-bottom mode across desktop (`1280×800`), mobile (`390×844`), and small mobile (`320×568`). Flags are isolated under the `3:` prefix in `localStorage["chinese-lessons.flags"]`.
- **Accessibility & Privacy:** `<meta name="robots" content="noindex, nofollow">` on all pages; zero console/page errors; zero horizontal overflow at 1280px, 390px, and 320px.

### 2.2 Level 3 Chapter Inventory & 4-Batch PR Plan

Source audit confirmed **20 lessons (`01`–`20`), 314 entries total, 0 count mismatches, 0 parse anomalies**.

| Ch | Reference Title | Words | PR Batch |
|----|-----------------|------:|----------|
| 01 | 周末你有什么打算 | 15 | Batch 1 |
| 02 | 他什么时候回来 | 18 | Batch 1 |
| 03 | 桌子上放着很多饮料 | 17 | Batch 1 |
| 04 | 她总是笑着跟客人说话 | 16 | Batch 1 |
| 05 | 我最近越来越胖了 | 13 | Batch 1 |
| 06 | 怎么突然找不到了 | 15 | Batch 2 |
| 07 | 我跟她都认识五年了 | 12 | Batch 2 |
| 08 | 你去哪儿我就去哪儿 | 17 | Batch 2 |
| 09 | 她的汉语说得跟中国人一样好 | 13 | Batch 2 |
| 10 | 数学比历史难多了 | 15 | Batch 2 |
| 11 | 别忘了把空调关了 | 19 | Batch 3 |
| 12 | 把重要的东西放在我这儿吧 | 14 | Batch 3 |
| 13 | 我是走回来的 | 15 | Batch 3 |
| 14 | 你把水果拿过来 | 17 | Batch 3 |
| 15 | 其他都没什么问题 | 21 | Batch 3 |
| 16 | 我现在累得下了班就想睡觉 | 16 | Batch 4 |
| 17 | 谁都有办法看好你的“病” | 16 | Batch 4 |
| 18 | 我相信他们会同意的 | 17 | Batch 4 |
| 19 | 你没看出来吗 | 14 | Batch 4 |
| 20 | 我被他影响了 | 14 | Batch 4 |
| **Total** | **20 chapters** | **314** | **4 batches** |

- **Batch 1 (Ch 01–05, 79 words):** Core architecture (`specs/level-3.md`, `data/index.json`, multi-sense `sense` support in `assets/common.js`, `assets/index.js`, `assets/flashcards.js`, `assets/word-popover.js`, `tests/data.js`, `tests/level2.spec.js` 3-pill update) + Ch 01–05 JSON.
- **Batch 2 (Ch 06–10, 72 words):** Ch 06–10 JSON (introduces second sense of `又` in Ch 08) + `data/index.json` + incremental `LEVEL_GUARDS["3"]`.
- **Batch 3 (Ch 11–15, 86 words):** Ch 11–15 JSON (introduces `还` `huán` in Ch 11, first sense of `口` in Ch 11, second sense of `花` in Ch 15) + `data/index.json` + incremental `LEVEL_GUARDS["3"]`.
- **Batch 4 (Ch 16–20, 77 words):** Ch 16–20 JSON (introduces `长` `zhǎng` in Ch 16, second sense of `口` in Ch 17, `只` `zhī` and `地` `de` in Ch 18) + `data/index.json` + full 20-chapter popover audit (`/workspace/level3-popover-audit.md`) + final `LEVEL_GUARDS["3"]` + `resolveVariant` rules + full Level 3 Playwright suite (`tests/level3.spec.js`, `tests/site-rules.spec.js`, `tests/flashcards.spec.js`) + `DESIGN.md` & `README.md` updates.

### 2.3 Copy & Headword Normalization Rules (Reviewed by `@curator`)

1. **Joined pinyin syllables:** Match Level 2 and Level 4 conventions by joining syllables within each word (e.g., `zhōumò`, `dǎsuàn`, `yìzhí`, `yíhuìr`, `liáotiān`, `xínglixiāng`) rather than the space-separated syllables in the Hanzilla reference. `@curator` must verify every tone mark, neutral tone, and `一`/`不` tone sandhi.
2. **Pure CJK headwords (10 parenthetical / correlative source entries):** No existing Level 2 or Level 4 `word.hanzi` contains parentheses `（）` or ellipses `……`, which would break word-popover matching and clutter flashcard fronts. Normalize these 10 entries as follows while keeping all 314 entries intact:

| Ch | Source Entry | Canonical `hanzi` | Canonical `pinyin` | Usage Note Requirement |
|----|--------------|-------------------|--------------------|------------------------|
| 01 | `南（方）` `nán (fāng)` | `南方` | `nánfāng` | Note standalone `南` (`nán`), parallel to `北方` in Ch 01 |
| 05 | `春（天）` `chūn (tiān)` | `春天` | `chūntiān` | Note short form `春` (`chūn`) |
| 05 | `夏（天）` `xià (tiān)` | `夏天` | `xiàtiān` | Note short form `夏` (`xià`) |
| 06 | `聊天（儿）` `liáo tiān (r)` | `聊天` | `liáotiān` | Note northern erhua form `聊天儿` (`liáotiānr`) |
| 11 | `笔记本（电脑）` `bǐ jì běn (diàn nǎo)` | `笔记本` | `bǐjìběn` | Meaning: "notebook; laptop (short for `笔记本电脑` `bǐjìběn diànnǎo`)" |
| 15 | `极（了）` `jí (le)` | `极了` | `jíle` | Meaning: "extremely (`adj. + 极了`)"; note base `极` (`jí`) |
| 17 | `冬（天）` `dōng (tiān)` | `冬天` | `dōngtiān` | Note short form `冬` (`dōng`) |
| 18 | `不但……而且……` `bú dàn ... ér qiě ...` | `不但` | `búdàn` | Teach full correlative `不但……而且……` (`búdàn ... érqiě ...`, "not only ... but also ...") in meaning, usage notes & examples (matches Level 4 `不仅`) |
| 19 | `秋（天）` `qiū (tiān)` | `秋天` | `qiūtiān` | Note short form `秋` (`qiū`) |
| 20 | `只有……才……` `zhǐ yǒu ... cái ...` | `只有` | `zhǐyǒu` | Teach full correlative `只有……才……` (`zhǐyǒu ... cái ...`, "only if ... then ...") in meaning, usage notes & examples (matches Level 4 `只要`) |

3. **Mandatory `@curator` gate:** Every batch's chapter JSONs (or a human-readable Markdown export of all titles, pinyin, definitions, usage notes, example sentences, exercises, and answer keys) MUST be reviewed and signed off by `@curator` **before the batch PR is merged**. Zero pinyin/tone errors are acceptable.

---

## 3. Technical Contract

### 3.1 Files Allowed to Change

| File | Change |
|------|--------|
| `specs/level-3.md` | Commit this spec in Batch 1 per `tzpca/agent-config` |
| `data/chapters/level-3/chapter-01.json` .. `chapter-20.json` | 20 new Level 3 chapter files (`schemaVersion: 2`, 314 words total) |
| `data/index.json` | Insert Level 3 entry between Level 2 and Level 4 (`levels` order: `2`, `3`, `4`; keep `defaultLevel: "4"`) |
| `assets/common.js` | Extend `wordFlagId(hanzi, pinyin, homographs, sense)` to support optional `w.sense` for same-reading multi-sense duplicates |
| `assets/index.js` | Pass `w.sense` into `H.wordFlagId(...)` when counting total & flagged words in `renderFlashPanel` |
| `assets/flashcards.js` | Pass `w.sense` into `H.wordFlagId(...)` for card deduplication and flag keys |
| `assets/word-popover.js` | Support `w.sense` variants in `buildDictionary`, add context disambiguators in `resolveVariant` for `只`, `花`, `又`, `口`, and populate `LEVEL_GUARDS["3"]` |
| `tests/data.js` | Update `levelUniqueWordCount` (and helper if needed) to include `w.sense` so Level 4 = 622, Level 2 = 172, Level 3 = 314 |
| `tests/level2.spec.js` | Update the level-switcher pill assertion on line 27 from `["Level 2", "Level 4"]` to `["Level 2", "Level 3", "Level 4"]` |
| `tests/level3.spec.js` | New comprehensive Level 3 Playwright suite (landing/switcher, all 20 chapters, flashcards + flags, homograph/multi-sense disambiguation, popover audit guards) |
| `tests/site-rules.spec.js` | Add Level 3 home, all 20 Level 3 lesson pages, and Level 3 flashcard decks to no-error / noindex / no-HSK / no-overflow checks |
| `tests/flashcards.spec.js` | Include Level 3 in full-screen flush-to-bottom viewport assertions (`1280×800`, `390×844`, `320×568`) |
| `DESIGN.md` & `README.md` | Document Level 3 architecture, multi-sense `sense` key design, `LEVEL_GUARDS["3"]`, and decision-log entry |

**Files that must stay unchanged:**
- `word-of-the-day-history.json` (untracked local file — never touch, stage, delete, or add to `.gitignore`).
- `.github/` (do not create any GitHub Actions workflows).
- All existing `data/chapters/level-2/*.json` and `data/chapters/level-4/*.json` files.

### 3.2 `data/index.json` Contract

Insert Level 3 between Level 2 and Level 4 (`defaultLevel` remains `"4"`):

```json
{
  "id": "3",
  "label": "Level 3",
  "labelZh": "第三级",
  "kicker": "Chinese Level 3",
  "chapters": [
    { "id": "01", "file": "chapters/level-3/chapter-01.json" },
    ... up to "20"
  ]
}
```

### 3.3 Duplicate, Homograph & Multi-Sense Contract (Backwards-Compatible)

Exact inventory of all **4 duplicate hanzi** across the 314 Level 3 entries (310 unique `hanzi`, 314 distinct `(hanzi, pinyin, sense)` identities):

| `hanzi` | Type | Occurrences | Flag IDs | Popover Disambiguation Cues |
|---------|------|-------------|----------|-----------------------------|
| **只** | Different-reading homograph | Ch 03 `zhǐ` (adv. "only") · Ch 18 `zhī` (m.w. for animals/birds/objects) | `3:只:zhǐ`, `3:只:zhī` | Explicit label (`只 zhǐ`/`只 zhī`); own word card; `zhī` preceded by number/quantifier (`一两三四五六七八九十几这那每半`) or followed by animal/object (`猫狗鸟鞋手眼耳朵船鸡鸭羊熊`); `zhǐ` before verb/adj (`有是要能会好想看去吃喝学买用剩差带放在爱说做穿拿`); fallback Ch 18 → `zhī`, else `zhǐ` |
| **花** | Same-reading multi-sense | Ch 03 `huā` (`sense: "flower"`, n. "flower") · Ch 15 `huā` (`sense: "spend"`, v. "to spend time/money") | `3:花:flower`, `3:花:spend` | Own word card; `spend` followed by `了/着/过/时间/钱/很多/不少/多少/一/两/半/几/精力/心思` or preceded by `多/少/没/不/要/能/会`; `flower` preceded by `一朵/种/买/送/鲜/红/白/黄/开/赏` or followed by `朵/园/瓶/茶/香/开/儿`; fallback Ch 15 → `spend`, else `flower` |
| **又** | Same-reading multi-sense | Ch 04 `yòu` (`sense: "both"`, "both ... and ...") · Ch 08 `yòu` (`sense: "again"`, "again (past)") | `3:又:both`, `3:又:again` | Own word card; `both` when a second `又` appears within ~8 chars in the same clause (`又…又…`); `again` when single `又` before verb/past event (`又来/又去/又买/又忘/又迟到/又下雨/又一次`); fallback Ch 08 → `again`, Ch 04 → `both`, else `again` |
| **口** | Same-reading multi-sense | Ch 11 `kǒu` (`sense: "mw"`, m.w. mouthfuls/family members) · Ch 17 `kǒu` (`sense: "mouth"`, n. "mouth") | `3:口:mw`, `3:口:mouth` | Own word card; `mw` preceded by number/quantifier (`一两三四五六七八九十几每半大`) or followed by `人/水/饭/茶/菜/气/咖啡/啤酒`; `mouth` in body/mouth contexts (`张口/闭口/开口/口渴/口腔/口音/门口/出口/入口`); fallback Ch 17 → `mouth`, else `mw` |

**Exact helper contract (`assets/common.js`):**
- Keep `homographsOf(chapters)` unchanged (returns `{ [hanzi]: true }` when >1 distinct `normPinyin` exists).
- Extend `wordFlagId(hanzi, pinyin, homographs, sense)`:
  ```js
  function wordFlagId(hanzi, pinyin, homographs, sense) {
    var hz = String(hanzi || "").trim();
    if (homographs && homographs[hz]) return hz + ":" + normPinyin(pinyin);
    var s = String(sense || "").trim().toLowerCase();
    return s ? hz + ":" + s : hz;
  }
  ```
- **Backwards compatibility guarantee:**
  - Level 4 `省` has no `sense` field → stays 1 card with flag key `4:省` (all existing Level 4 tests and saved flags remain 100% green).
  - Level 2 `长` has 2 distinct pinyin → stays 2 cards with `2:长:cháng` and `2:长:zhǎng`.
  - Level 3 gets **314** distinct flashcards, with `3:只:zhǐ`, `3:只:zhī`, `3:花:flower`, `3:花:spend`, `3:又:both`, `3:又:again`, `3:口:mw`, `3:口:mouth` all independently flaggable and disambiguated in popovers!
- In `assets/word-popover.js`:
  - `buildDictionary` builds `variants[hz]` deduplicated by `wordFlagId(e.hanzi, e.pinyin, homographs, e.sense)` (storing `entry.flagId` on every entry).
  - When `variants[hz]` has >1 entry (either different-reading homograph OR same-reading multi-sense with `sense`), `resolveVariant` picks the right entry and stamps `data-flag-id="<entry.flagId>"` on the `.word-ref` button.
  - Own-word-card check in `resolveVariant`: match by chapter + anchor (or `section.id === entry.anchor && currentChapterId === entry.chapterId`), which works cleanly for BOTH different-reading homographs AND same-reading multi-sense pairs!

### 3.4 Popover False-Positive Audit & `LEVEL_GUARDS["3"]` Plan

Level 3 contains **88 single-character entries (84 unique `hanzi`)**. Several have very common alternate readings or non-headword uses in Chinese sentences. After drafting all chapters (and incrementally per batch), `@Code` must run a popover audit script across all 20 Level 3 chapters and save the findings to `/workspace/level3-popover-audit.md`, populating `LEVEL_GUARDS["3"]` in `assets/word-popover.js`. High-priority audit targets:

1. **`还` (`huán`, Ch 11 "to return")** — CRITICAL: Level 3 teaches ONLY `huán`, NOT `hái` ("still/also"). Every occurrence of `hái` (`还没`, `还有`, `还好`, `还可以`, `还是`, standalone `还` before adj/verb) must NOT link to Ch 11 `huán`! (Consider a dedicated `huanGuard` or `LEVEL_GUARDS["3"]` left/right/forms rules audited against every occurrence.)
2. **`长` (`zhǎng`, Ch 16 "to grow")** — CRITICAL: Level 3 teaches ONLY `zhǎng`, NOT `cháng` ("long"). Occurrences of `cháng` (`很长`, `多长`, `太长`, `长城`, `长期`, `长短`, `长头发`) must NOT link to Ch 16 `zhǎng`.
3. **`地` (`de`, Ch 18 adverbial particle)** — Must NOT link when used as `dì` ("ground/place" in `地图`, `地方`, `地铁`, `草地`, `地上`, `当地`, `扫地`).
4. **`种` (`zhǒng`, Ch 18 "kind/type")** — Must NOT link when used as verb `zhòng` ("to plant", e.g., `种花`, `种树`, `种菜`).
5. **`发` (`fā`, Ch 15)** vs `fà` (`头发`), **`为` (`wèi`, Ch 05)** vs `wéi` (`因为`, `以为`, `认为`, `成为`), **`分` (`fēn`, Ch 20)** vs `fèn` (`部分`, `十分`), **`差` (`chà`, Ch 07)** vs `chā`/`chāi` (`出差`, `差别`), **`教` (`jiāo`, Ch 12)** vs `jiào` (`教室`, `教育`), **`更` (`gèng`, Ch 06)** vs `gēng`, **`过` (`guò`, Ch 19)** verb vs aspect particle `guo`, **`难` (`nán`, Ch 02)** vs `nàn`.
6. **Surnames / names (`names` guard):** `张` (Ch 19 m.w.) in `小张`, `老张`, `张先生`, `张老师`; `马` (Ch 19) in `小马`, `老马`, `马先生`; `高`, `白`, `周` if any appear.
7. **Compounds & split blanks:** Verify `东西` doesn't link `东`/`西`, `米饭` doesn't link `米`, `老师`/`老板` doesn't link `老`, `关系`/`关心`/`关于` doesn't link `关`, `马上` doesn't link `马`, and empty exercise blanks don't expose false single-char matches (like Level 2's `你▢门的时候`).

---

## 4. Acceptance Criteria

`@Test` writes independent black-box Playwright tests from `AC-1` through `AC-12`.

- **AC-1 (Manifest & Level Switcher):** `index.html` displays level pills `Level 2`, `Level 3`, `Level 4` in ascending order. Visiting `index.html` with no `?level=` still defaults to `Level 4` (`aria-current="page"`). Switching between all three levels updates the URL (`?level=2|3|4`), `#level-heading`, chapter count (`15`, `20`, `20`), `#latest-chapter`, and flashcard panel.
- **AC-2 (All 20 Level 3 Chapters):** `index.html?level=3` lists Chapters `01`–`20` in order, totaling **314** vocabulary entries across the 20 chapter JSON files. Every `lesson.html?level=3&chapter=01`..`20` renders `Chinese Level 3` kicker, `← All Level 3 chapters` back link, exact chapter word count, stroke-order practice panels, pinyin toggle, interactive word popovers, and exercises with answer keys.
- **AC-3 (Flash Card Decks & Level-Isolated Flags):** `flashcards.html?level=3&deck=all` shows **314** distinct cards; `deck=chapter&chapter=01..20` shows that chapter's words; `deck=flagged` shows only `3:...` flagged cards. Flagging a Level 3 word stores `3:...` in `localStorage["chinese-lessons.flags"]` and never affects `2:...` or `4:...` flags.
- **AC-4 (Full-Screen Flash Cards on Level 3):** Full-screen flashcard mode on Level 3 fits flush to the viewport bottom (within 1px) with zero horizontal overflow and front-card centering at `1280×800`, `390×844`, and `320×568`.
- **AC-5 (Homograph `只` Separation):** `All Level 3 words` shows `只` (`zhǐ`, Ch 03) and `只` (`zhī`, Ch 18) as 2 distinct cards with independent flags `3:只:zhǐ` and `3:只:zhī`. Popovers resolve `只` in context (`一只猫`/`两只鸟` → `只:zhī`, `只有`/`只是`/`只想` → `只:zhǐ`).
- **AC-6 (Multi-Sense `花`, `又`, `口` Separation):** `All Level 3 words` shows both senses of `花` (`3:花:flower` Ch 03, `3:花:spend` Ch 15), `又` (`3:又:both` Ch 04, `3:又:again` Ch 08), and `口` (`3:口:mw` Ch 11, `3:口:mouth` Ch 17) as distinct cards with independent flags. Popovers resolve each sense in context (e.g., `花时间`/`花钱` → Ch 15 `spend`, `一朵花`/`鲜花` → Ch 03 `flower`).
- **AC-7 (Backwards Compatibility):** Existing Level 4 `4:省` remains 1 card with plain key `4:省`; Level 2 `2:长:cháng` and `2:长:zhǎng` remain 2 independent cards; all existing Level 2 and Level 4 tests continue to pass.
- **AC-8 (Popover False-Positive Guards):** Level 3 popovers do NOT produce false-positive links for alternate readings/senses identified in the Level 3 popover audit (including `还` `hái` vs `huán`, `长` `cháng` vs `zhǎng`, `地` `dì` vs `de`, `种` `zhòng` vs `zhǒng`, surname `张`/`马`, etc.).
- **AC-9 (Linguistic Accuracy — `@curator` Sign-Off):** Every newly generated Level 3 chapter (Ch 01–20: titles, pinyin, definitions, usage notes, example sentences, exercises, answer keys) has explicit `@curator` sign-off with all must-fix items resolved prior to merge.
- **AC-10 (No-HSK Branding & Privacy):** Zero visible occurrences of "HSK" or "汉语水平考试" on any Level 3 page (home, all 20 lessons, flashcards) or in `data/chapters/level-3/*.json` and `data/index.json`. Every page retains `<meta name="robots" content="noindex, nofollow">` and zero console/page errors.
- **AC-11 (Responsive Layout):** Zero horizontal overflow across `1280×800`, `390×844`, and `320×568` on `index.html?level=3`, all 20 Level 3 lesson pages, and Level 3 flashcards.
- **AC-12 (Security, Privacy & Guardrails):** No personal information or secrets in tracked files, git commits (use `tzpca <370948749+tzpca@users.noreply.github.com>`), or the deployed site. `word-of-the-day-history.json` remains untouched and untracked. Zero `.github/` workflows exist.

---

## 5. Guardrails & Release Gate

- **Project override (CLI Playwright, no GitHub Actions):** Do NOT create `.github/workflows/`. `@Code` runs `npm test` locally before opening/updating each PR. `@Test` runs independent black-box Playwright tests locally and against live `BASE_URL=https://tzpca.github.io/hsk4-chinese-lessons/ npm test` after deploy.
- **Specialist gate:** `@curator` reviews and approves every batch's Chinese copy BEFORE `@Code Planner` merges that batch's PR.
- **Independent QA gate:** `@Test` derives black-box tests from `AC-1`–`AC-12` and reports independent QA PASS/FAIL directly to `@Code Planner`.
- **Merge gate:** `@Code Planner` merges each PR only after `@curator` sign-off (for content batches), clean PR diff review, and green CLI Playwright suite (`@Code` local + `@Test` independent QA PASS on final integration and live deploy).
- **Approval:** None beyond the merge gate (Owner already authorized Level 3 and standing auto-merge of verified PRs).
- **Retry cap:** At most **3 fix cycles** per failure/bug, then escalate to `@Code Planner`.
