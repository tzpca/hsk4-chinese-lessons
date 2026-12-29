# Level 1 — Design Specification

- **Repository:** `tzpca/hsk4-chinese-lessons`
- **Base:** `origin/main` = `bb92d37a48e8393adac63f7ac63c5892e78edfa7` (PR #31, optimized test suite)
- **Commit this file as:** `specs/level-1.md` in the Batch 1 PR
- **Source vocabulary:** `/workspace/chinese-lessons-reference/hsk-standard-course-1-vocabulary.md` (curated and verified by @curator)
- **Branches:** `feat/level-1-batch-1`, `feat/level-1-batch-2`, `feat/level-1-batch-3`

---

## 1. Overview and guardrails

### 1.1 Goal

Add **Level 1**: 15 chapters, **167 vocabulary entries, 166 unique headwords** (the only repeated headword is `在`, which appears twice in Chapter 09 with two senses). Level 1 uses the existing multi-level JSON architecture (`schemaVersion: 2`) and the post-PR-#31 two-layer test suite.

### 1.2 Directory layout (important correction)

The request mentions `data/level1/`. The repository does **not** use that layout. Every level lives under `data/chapters/level-<id>/`, and `scripts/check-data.mjs` enforces `chapters/level-<id>/chapter-<NN>.json`. Level 1 therefore uses:

```
data/chapters/level-1/chapter-01.json … data/chapters/level-1/chapter-15.json
```

Do **not** create `data/level1/`.

### 1.3 Level switcher

`assets/index.js` renders one pill per `data/index.json` `levels` entry, in manifest order. Insert the Level 1 entry **first**:

```json
{
  "id": "1",
  "label": "Level 1",
  "labelZh": "第一级",
  "kicker": "Chinese Level 1",
  "chapters": [
    { "id": "01", "file": "chapters/level-1/chapter-01.json" }
  ]
}
```

- Resulting order: **Level 1, Level 2, Level 3, Level 4**.
- Keep `"defaultLevel": "4"` unchanged. `index.html` with no `?level=` still opens Level 4.
- `kicker` follows the existing levels (`"Chinese Level 2"` etc.). Never use "HSK".
- Copy `labelZh`/`kicker` key names from the existing entries exactly (`labelZh`, `kicker`).
- During Batches 1 and 2 the Level 1 `chapters` array lists only the chapters that exist so far (5, then 10). Batch 3 lists all 15.

### 1.4 Guardrails (all batches)

- Zero visible occurrences of `"HSK"` or `"汉语水平考试"` in HTML, JS, CSS, JSON, Markdown shown to users. Use "Level 1" / "Chinese Level 1". `scripts/check-data.mjs` already scans these files case-insensitively.
- Keep `<meta name="robots" content="noindex, nofollow">` on every HTML shell, and keep `robots.txt` (`Disallow: /`) and `.nojekyll`.
- Vanilla JS only. No `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, inline `style=`, or inline `on*=` handlers. `check-data.mjs` enforces the DOM sinks.
- CLI testing only: `npm test`. Do not add `.github/` or any workflow.
- Never modify, stage, delete, or add to `.gitignore` the untracked local file `word-of-the-day-history.json`.
- Do not modify existing Level 2, 3, or 4 chapter JSON.
- Commits authored as `tzpca <370948749+tzpca@users.noreply.github.com>`.

### 1.5 Non-goals

- No dialogue sections copied from textbooks; chapters have vocabulary cards plus exercises A/B/C, like Levels 2 and 3.
- No GitHub Actions.
- No change to `defaultLevel`.

---

## 2. Source audit

Parsed `/workspace/chinese-lessons-reference/hsk-standard-course-1-vocabulary.md`:

- 15 lessons. Each lesson's declared "N words" equals the number of bullet entries.
- **167 entries**, **166 unique raw headwords**. The only duplicate headword is `在`, twice in Chapter 09.
- Declared counts: 6, 4, 9, 10, 10, 12, 12, 15, 14, 12, 11, 16, 10, 17, 9. Sum = 167.
- Parenthetical headwords: exactly 3 — `下面（下）` (09), `没有（没）` (10), `学习（学）` (13).
- Ellipsis headwords: exactly 1 — `太……了` (12).
- Unnumbered sub-entries kept: `太……了`, `下`, `雨` (12) and `不少` (14).
- 86 single-character entries, 85 unique single characters (`在` twice).

No other headword repeats across the 15 chapters.

### 2.1 Curator rulings (binding)

| Source | Stored `hanzi` | Rule |
|---|---|---|
| `下面（下）` | `下面` | Drop the optional part. Usage note may mention the short form `下`. |
| `没有（没）` | `没有` | Drop the optional part. Usage note may mention `没`. |
| `学习（学）` | `学习` | Drop the optional part. Usage note may mention `学`. |
| `女儿` pinyin `nǚ 'ér` | pinyin `nǚ'ér` | Joined, with apostrophe, matching existing `kě'ài`, `dá'àn`. |
| `在` (verb, "to be in/on/at") | `在`, `"sense": "verb"` | First `在` in Chapter 09. Flag key `1:在:verb`. |
| `在` (preposition, "in/on/at") | `在`, `"sense": "prep"` | Second `在` in Chapter 09, the one before `哪儿`. Flag key `1:在:prep`. |
| `太……了` | `太……了` | Keep the correlative headword exactly, including `……`. |
| `下`, `雨` (12), `不少` (14) | unchanged | Keep these unnumbered sub-entries as separate words. |

`sense` is stored **only** on those two `在` entries. No other Level 1 word gets a `sense` field. Sense values are lowercase, matching `wordFlagId`, which lowercases `sense`.

### 2.2 Pinyin normalization

Join syllables, as Levels 2–4 do: `nǐmen`, `duìbuqǐ`, `méiguānxi`, `búkèqi`, `shénme`, `míngzi`, `lǎoshī`, `xuésheng`, `hànyǔ`, `tóngxué`, `péngyou`, `jīnnián`, `māma`, `hǎochī`, `hànzì`, `zěnme`, `jīntiān`, `xīngqī`, `zuótiān`, `míngtiān`, `xuéxiào`, `xiàwǔ`, `shāngdiàn`, `bēizi`, `duōshao`, `xiàmiàn`, `gōngzuò`, `érzi`, `yīyuàn`, `yīshēng`, `bàba`, `zhuōzi`, `diànnǎo`, `qiánmiàn`, `hòumiàn`, `méiyǒu`, `xiànzài`, `chīfàn`, `shíhou`, `wǒmen`, `diànyǐng`, `tiānqì`, `zěnmeyàng`, `xiàyǔ`, `xiǎojiě`, `shēntǐ`, `shuǐguǒ`, `xuéxí`, `shàngwǔ`, `shuìjiào`, `diànshì`, `xǐhuan`, `dǎdiànhuà`, `dōngxi`, `píngguǒ`, `kànjiàn`, `xiānsheng`, `huílai`, `fēnzhōng`, `yīfu`, `piàoliang`, `zhèxiē`, `rènshi`, `dàxué`, `fàndiàn`, `chūzūchē`, `yìqǐ`, `gāoxìng`, `fēijī`.

Erhua, matching Level 2 `wánr`: `nàr` (那儿), `nǎr` (哪儿), `zhèr` (这儿), `yìdiǎnr` (一点儿).

`女儿` → `nǚ'ér`.

Neutral tones stay neutral (`ma`, `ne`, `de`, `le`, `ba`, `a`). @curator checks every tone, including `不`/`一` sandhi (`búkèqi`, `bú`, `yí`, `yì`).

### 2.3 Other overlaps to keep distinct

These are different headwords and stay separate entries. They matter for popover matching because a longer word contains a shorter one:

`下雨` vs `下` vs `雨`; `太` vs `太……了`; `少` vs `不少` vs `多少`; `看` vs `看见`; `回` vs `回来`; `分` vs `分钟`; `前` vs `前面`; `后` vs `后面`; `这` vs `这儿` vs `这些`; `那` vs `那儿`; `哪` vs `哪儿`; `字` vs `汉字` vs `名字`; `吃` vs `吃饭` vs `好吃`; `点` vs `一点儿`; `我` vs `我们`; `你` vs `你们`; `有` vs `没有`; `不` vs `不客气` vs `不少`; `在` vs `现在`; `上` vs `上午`; `下` vs `下午` vs `下面`; `大` vs `大学`; `小` vs `小姐`; `水` vs `水果`; `车` vs `出租车`; `怎么` vs `怎么样`; `年` vs `今年`; `好` vs `好吃`.

Longest-match in `word-popover.js` already prefers the longer word when the segmenter groups it. The Batch 3 audit must confirm each of these.

### 2.4 `太……了` and existing code

- No Level 2, 3, or 4 headword contains `……` or parentheses. Level 3 normalized `不但……而且……`-style correlatives down to the first word (`不但`). Level 1 must **not** do that: the curator ruling keeps `太……了`.
- `scripts/check-data.mjs` requires, for Levels 2 and 3, that every example `zh` contains the headword literally. Level 4 allows the headword characters in order. A literal check would reject every natural `太……了` example, because sentences contain `太…了`, not the ellipsis. Level 1 therefore needs its own rule (section 5.1).
- `word-popover.js` looks up dictionary keys by exact text. The key `太……了` never occurs in running text, so without a change the entry is never linked, and `太` in `太热了` links to the separate `太` entry.
- The stroke-order module is `assets/hanzi-practice.js`. It keeps only Han characters, so `太……了` practices `太` and `了`. No change needed.
- Flash-card fronts show `hanzi` as stored, so the card front reads `太……了`. That is intended.

---

## 3. Chapter inventory and batches

Titles use the existing format `中文 (English)`. English titles below are proposals; @curator may adjust wording.

| Ch | Title | Words | Batch | Headwords (stored form, in source order) |
|---|---|---:|---|---|
| 01 | 你好 (Hello) | 6 | 1 | 你, 好, 您, 你们, 对不起, 没关系 |
| 02 | 谢谢你 (Thank You) | 4 | 1 | 谢谢, 不, 不客气, 再见 |
| 03 | 你叫什么名字 (What's Your Name?) | 9 | 1 | 叫, 什么, 名字, 我, 是, 老师, 吗, 学生, 人 |
| 04 | 她是我的汉语老师 (She Is My Chinese Teacher) | 10 | 1 | 她, 谁, 的, 汉语, 哪, 国, 呢, 他, 同学, 朋友 |
| 05 | 她女儿今年二十岁 (Her Daughter Is Twenty Years Old This Year) | 10 | 1 | 家, 有, 口, 女儿, 几, 岁, 了, 今年, 多, 大 |
| 06 | 我会说汉语 (I Can Speak Chinese) | 12 | 2 | 会, 说, 妈妈, 菜, 很, 好吃, 做, 写, 汉字, 字, 怎么, 读 |
| 07 | 今天几号 (What's the Date Today?) | 12 | 2 | 请, 问, 今天, 号, 月, 星期, 昨天, 明天, 去, 学校, 看, 书 |
| 08 | 我想喝茶 (I'd Like Some Tea) | 15 | 2 | 想, 喝, 茶, 吃, 米饭, 下午, 商店, 买, 个, 杯子, 这, 多少, 钱, 块, 那 |
| 09 | 你儿子在哪儿工作 (Where Does Your Son Work?) | 14 | 2 | 小, 猫, 在 (verb), 那儿, 狗, 椅子, 下面, 在 (prep), 哪儿, 工作, 儿子, 医院, 医生, 爸爸 |
| 10 | 我能坐这儿吗 (May I Sit Here?) | 12 | 2 | 桌子, 上, 电脑, 和, 本, 里, 前面, 后面, 这儿, 没有, 能, 坐 |
| 11 | 现在几点 (What Time Is It Now?) | 11 | 3 | 现在, 点, 分, 中午, 吃饭, 时候, 回, 我们, 电影, 住, 前 |
| 12 | 明天天气怎么样 (How Will the Weather Be Tomorrow?) | 16 | 3 | 天气, 怎么样, 太, 太……了, 热, 冷, 下雨, 下, 雨, 小姐, 来, 身体, 爱, 些, 水果, 水 |
| 13 | 他在学做中国菜呢 (He Is Learning to Cook Chinese Food) | 10 | 3 | 喂, 也, 学习, 上午, 睡觉, 电视, 喜欢, 给, 打电话, 吧 |
| 14 | 她买了不少衣服 (She Bought Quite a Few Clothes) | 17 | 3 | 东西, 一点儿, 苹果, 看见, 先生, 开, 车, 回来, 分钟, 后, 衣服, 漂亮, 啊, 少, 不少, 这些, 都 |
| 15 | 我是坐飞机来的 (I Came by Plane) | 9 | 3 | 认识, 年, 大学, 饭店, 出租车, 一起, 高兴, 听, 飞机 |

Batch totals (entries / unique headwords):

| Batch | Chapters | Entries | Unique | Cumulative entries | Cumulative unique |
|---|---|---:|---:|---:|---:|
| 1 | 01–05 | 39 | 39 | 39 | 39 |
| 2 | 06–10 | 65 | 64 | 104 | 103 |
| 3 | 11–15 | 63 | 63 | 167 | 166 |

Batch 1 = 6+4+9+10+10 = 39. Batch 2 = 12+12+15+14+12 = 65. Batch 3 = 11+16+10+17+9 = 63.

### 3.1 Batch 1 — Chapters 01–05

Branch `feat/level-1-batch-1` from `origin/main` `bb92d37a`.

- Add `specs/level-1.md` (this document).
- Add `data/chapters/level-1/chapter-01.json` … `chapter-05.json` (6, 4, 9, 10, 10).
- Add the Level 1 manifest entry first in `data/index.json`, with chapters 01–05.
- Extend `scripts/check-data.mjs` for Level 1 (section 5).
- Add `tests/level1.spec.js`, modeled on `tests/level3.spec.js`.
- Update pill assertions in `tests/level2.spec.js` and `tests/level3.spec.js` from `["Level 2", "Level 3", "Level 4"]` to `["Level 1", "Level 2", "Level 3", "Level 4"]`.
- Add Level 1 pages to `tests/site-rules.spec.js` (home `index.html?level=1` and the Level 1 lesson sweep, which reads the manifest so later chapters are included automatically).
- Add `["1", "01"]` to the readiness loop in `tests/word-popovers.spec.js`.

### 3.2 Batch 2 — Chapters 06–10

Branch `feat/level-1-batch-2` from the Batch 1 branch if Batch 1 is not merged yet, otherwise from updated `main`. Rebase onto `main` after Batch 1 merges.

- Add chapters 06–10 (12, 12, 15, 14, 12).
- Chapter 09 contains both `在` entries, with `"sense": "verb"` and `"sense": "prep"`.
- Extend the manifest to chapters 01–10.
- Add the `在` sense disambiguation in `assets/word-popover.js` (section 4.2) and the flash-card / popover tests for `1:在:verb` and `1:在:prep`.

### 3.3 Batch 3 — Chapters 11–15

- Add chapters 11–15 (11, 16, 10, 17, 9), including `太……了`, `下`, `雨` in 12 and `不少` in 14.
- Extend the manifest to all 15 chapters.
- Implement the `太……了` popover rule (section 4.3). The check-data correlative exception (section 5.3) should already be in place from Batch 1.
- Write `/workspace/level1-popover-audit.md` and fill `LEVEL_GUARDS["1"]`.
- Update `README.md` and `DESIGN.md`.
- Run the full `npm test -- --workers=2`.

Pipeline: when a batch PR is opened, export its chapter copy for @curator and start the next batch on its own branch. Merge only when @curator reports zero must-fix items. Polish-only notes are folded in only if a must-fix pass is already happening.

---

## 4. Popovers, senses, and guards

### 4.1 Flag keys

`wordFlagId(hanzi, pinyin, homographs, sense)` in `assets/common.js` already appends `sense` when present and returns the id without the level (`在:verb`). `flagKey` then prefixes the level, giving the stored key `1:在:verb`. `data-flag-id` on popover buttons uses the unprefixed id. No change is required there unless a bug appears.

- `1:在:verb` and `1:在:prep` are distinct.
- Every other Level 1 word uses `1:<hanzi>`.
- Level 3 `口` senses and Level 4 `省` stay unchanged. Level 1 `口` has no `sense`.

### 4.2 `在` disambiguation (Batch 2)

Both entries have the same pinyin `zài`, so they are multi-sense variants, not homographs. `resolveVariant` returns `list[0]` (the verb) when no rule matches. Add a Level 1 rule, active only when the variant list contains senses `verb` and `prep`:

1. On a word card, keep the existing own-card rule: match `section.id` to the entry anchor. Each of the two Chapter 09 cards must open its own sense.
2. **prep** when `在` is followed by a place expression and then a verb or verb phrase: `在哪儿工作`, `在医院工作`, `在家吃饭`, `在学校学习`, `在这儿坐`. Practical cue: after `在` + place (`哪儿`, `那儿`, `这儿`, `家`, `医院`, `学校`, `前面`, `后面`, `上面`/`上`, `下面`, `里`), another verb follows before the clause ends.
3. **verb** when `在` is the predicate: `在哪儿？`, `猫在那儿`, `我在家`, `书在桌子上`, or `在` is followed by a place and then punctuation or the end of the clause.
4. Fallback: verb.

Record the chosen cues and every audited occurrence in `/workspace/level1-popover-audit.md`.

### 4.3 `太……了` linking (Batch 3)

Keep `hanzi` = `太……了`.

- In `buildDictionary`, also index a correlative under its parts. For Level 1, register `太……了` so a matched `太` can be retargeted.
- When the matched word is `太`:
  - If, before the end of the clause (next `，。！？；` or end of text), a `了` follows `太` with at least one character between them (`太热了`, `太好了`, `不太好` does **not** qualify unless `了` follows), resolve the `太` button to the `太……了` entry.
  - Otherwise resolve to the standalone `太` entry (`太` as "too", e.g. `太贵`, `不太`).
- Do not retarget the closing `了`; it may still link to the particle `了`.
- Do not create a visible ellipsis link.
- If the audit shows the two uses cannot be separated reliably, prefer linking `太…了` frames to `太……了` and leave bare `太` on the `太` entry. Document the result.

### 4.4 `LEVEL_GUARDS["1"]` (Batch 3)

`guardsFor` returns `LEVEL_GUARDS[levelId]` for levels other than 4, and an empty guard object if the level is missing. Add `"1"` only after the audit.

Audit all 85 unique single-character entries. Priority cases:

- `下` (to fall) vs `下午`, `下面`, `下雨`. `下雨` should link as the whole word.
- `雨` vs `下雨`.
- `少` vs `多少`, `不少`.
- `分` vs `分钟`.
- `点` vs `一点儿`.
- `的` particle — usually keep.
- `了` particle vs other uses.
- `都` is `dōu`; check it is not confused.
- `和` conjunction.
- `上` vs `上午`; `前` vs `前面`; `后` vs `后面`.
- `会` "can" vs other uses.
- Answer-key glosses in parentheses, as in the Level 3 `还` guards.
- Names: Level 1 has no surnames expected, but record any that appear.

Write findings to `/workspace/level1-popover-audit.md`.

---

## 5. Content schema

Each chapter file:

```json
{
  "schemaVersion": 2,
  "id": "01",
  "title": "你好 (Hello)",
  "words": [],
  "exercises": []
}
```

Each word: `hanzi`, `pinyin`, `pos` (array), `meaning`, `shortMeaning`, `usage` (non-empty array), `examples` (non-empty array of `{ zh, pinyin, en }`). Optional `sense` only on the two Chapter 09 `在` entries.

Language: short, natural beginner Mandarin. Use only Level 1 vocabulary plus very common words already needed for grammar, and keep sentences simple. @curator reviews every batch.

### 5.1 Examples

- Every example sentence must contain its headword.
- For `太……了`, the sentence must contain `太` and a later `了` in the same sentence, e.g. `今天太热了。` It must not contain the literal characters `……`.
- `在` verb example: `我爸爸在医院。` / `猫在哪儿？`
- `在` prep example: `我爸爸在医院工作。`

### 5.2 Exercises

Follow `data/chapters/_template.json` and Level 2/3:

- **A** — fill in the blank from a word bank (`items` with `{ "blank": "" }` or numbered blanks; never two unnumbered blanks in a row).
- **B** — short dialogue, sentence completion, or matching, suitable for beginners. Must include `answers`.
- **C** — short dialogue or reading with numbered blanks and a word bank in `note` as `{ "zh": "…" }` items separated by `·`. Answers in `answers.paragraphs` use `（1）word` form so the existing Exercise C bank check works. Prefer the dialogue shape so blank counts are checked.

Every exercise has `answers`.

### 5.3 `scripts/check-data.mjs` changes (Batch 1)

1. Expected level ids: change `["2","3","4"]` to `["1","2","3","4"]`. Keep `defaultLevel === "4"`.
2. Pin Level 1 counts to the chapters present, so intermediate batches pass:
   - 5 chapters: words 39, unique 39, per-chapter `[6,4,9,10,10]`
   - 10 chapters: words 104, unique 103, per-chapter `[6,4,9,10,10,12,12,15,14,12]`
   - 15 chapters: words 167, unique 166, per-chapter `[6,4,9,10,10,12,12,15,14,12,11,16,10,17,9]`
   - Any other Level 1 chapter count is an error.
3. Example headword check for Level 1:
   - If `hanzi` is `太……了`, strip `…` and require the remaining characters in order (`太` then `了`).
   - Otherwise require `ex.zh` to include the headword, same as Levels 2 and 3.
4. Sense checks for Level 1, once Chapter 09 exists:
   - The `在` entries are exactly two, both in Chapter 09, both pinyin `zài`, senses `["verb","prep"]` in that order.
   - No other Level 1 word has a non-empty `sense`.
5. Headword checks once the relevant chapter exists:
   - No Level 1 `hanzi` contains `（`, `）`, `(`, or `)`.
   - Chapter 09 contains `下面`, Chapter 10 contains `没有`, Chapter 13 contains `学习`.
   - Chapter 12 contains `太……了`, `下`, `雨`, and `下雨`.
   - Chapter 14 contains `不少`.
   - `女儿` pinyin is `nǚ'ér`.
6. File path rule already expects `chapters/level-1/chapter-NN.json`. Orphan detection already walks `data/chapters`.

Unique count already includes `sense`, so 167 entries with the two senses count as 166.

---

## 6. Tests

### 6.1 `tests/level1.spec.js`

Model on `tests/level3.spec.js`. Use `openLessonLinked`, which waits for `data-popovers="ready"`.

Landing:

- `index.html?level=1` lists the Level 1 chapters currently in the manifest, in order, with titles.
- Pills are `Level 1`, `Level 2`, `Level 3`, `Level 4`.
- `index.html` with no query still shows Level 4.
- Flash panel heading is `Flash cards · Level 1`; the all-words link is `Review all Level 1 words (N)`, where N is the cumulative unique count: 39 after Batch 1, 103 after Batch 2, 166 after Batch 3.

Lesson sweep: one page load per existing Level 1 chapter. Assert title, word-card count, back link `← All Level 1 chapters`, previous/next links.

Flash cards:

- Chapter deck size equals that chapter's word count.
- All-words deck equals the unique count.
- Flagging stores a `1:` key and does not change Level 2/3/4 flags.
- From Batch 2: `在` verb and prep are two cards; flagging one does not flag the other; flagged deck shows both.
- Full-screen mode works on a Level 1 deck.

Popover checks, added when the chapter exists:

- Chapter 09 own cards: verb card's `在` has `data-flag-id="在:verb"`; prep card's `在` has `data-flag-id="在:prep"`. Level 3 tests show `data-flag-id` has no level prefix (`又:both`), so expect `在:verb` and `在:prep`.
- Context examples: `在哪儿工作` → prep; `在那儿` as predicate → verb.
- Batch 3: `太热了` links `太` to `太……了`; a bare `太` without following `了` links to `太`.
- Batch 3 guard assertions from the audit.

### 6.2 Commands

Intermediate batches and text-only curator fixes:

```bash
node scripts/check-data.mjs && npx playwright test tests/level1.spec.js --workers=2
```

Also run the switcher specs if pills changed:

```bash
npx playwright test tests/level2.spec.js tests/level3.spec.js tests/landing.spec.js --workers=2
```

Final Batch 3 PR, and the live pass after deploy:

```bash
npm test -- --workers=2
BASE_URL=https://tzpca.github.io/hsk4-chinese-lessons/ npm test -- --workers=2
```

The live host is `https://tzpca.github.io/hsk4-chinese-lessons/`.

Playwright config already has `retries: 0` and `failOnFlakyTests: true`. Do not add retries.

---

## 7. Acceptance criteria

1. Level 1 has 15 chapters, 167 entries, 166 unique headwords, with the per-chapter counts in section 3.
2. Switcher order is Level 1, Level 2, Level 3, Level 4; default remains Level 4.
3. Curator rulings in section 2.1 are applied exactly.
4. `1:在:verb` and `1:在:prep` are separate flash cards and popover targets.
5. `太……了` remains the headword, examples use `太…了` sentences, and popovers can open that entry.
6. No visible `HSK` or `汉语水平考试`.
7. `noindex, nofollow`, `robots.txt`, and `.nojekyll` remain.
8. No forbidden DOM sinks or inline handlers.
9. No `.github/` workflows.
10. `word-of-the-day-history.json` is untouched and untracked.
11. @curator reports no must-fix issues for each batch before merge.
12. Final `npm test -- --workers=2` passes with zero failures and zero flakes, locally and on the live site.

## 8. Out of scope

Textbook dialogues, audio, accounts, and any change to Levels 2–4 content.
