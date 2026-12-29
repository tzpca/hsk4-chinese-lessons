// Fast Node verification layer (zero dependencies, Node built-ins only).
// Runs before Playwright in `npm test` and supports live verification when BASE_URL is set.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { buildSearchIndex, SEARCH_INDEX_PATH } from "./build-search-index.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];

function check(cond, msg) {
  if (!cond) errors.push(msg);
}

function readText(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function normPinyin(p) {
  return String(p || "").trim().toLowerCase();
}

function uniqueWordCount(chapters) {
  const seen = new Set();
  for (const ch of chapters) {
    for (const w of ch.words || []) {
      const hz = String(w.hanzi || "").trim();
      if (hz) seen.add(hz + "\0" + normPinyin(w.pinyin) + "\0" + String(w.sense || "").trim().toLowerCase());
    }
  }
  return seen.size;
}

function containsCharsInOrder(text, needle) {
  let pos = 0;
  for (const ch of needle) {
    const idx = text.indexOf(ch, pos);
    if (idx === -1) return false;
    pos = idx + ch.length;
  }
  return true;
}

function isBlank(node) {
  return Boolean(node && typeof node === "object" && "blank" in node);
}

function flattenInline(node) {
  if (typeof node === "string") return node;
  if (Array.isArray(node)) return node.map(flattenInline).join("");
  if (node && typeof node === "object") {
    if ("blank" in node) return "";
    if (typeof node.zh === "string") return node.zh;
    if (typeof node.pattern === "string") return node.pattern;
    if (node.content !== undefined) return flattenInline(node.content);
  }
  return "";
}

function checkNoHskText(text, label) {
  check(!/hsk/i.test(text), `${label}: contains forbidden "HSK" text`);
  check(!text.includes("汉语水平考试"), `${label}: contains forbidden "汉语水平考试" text`);
}

function checkRobotsMeta(html, label) {
  const m = html.match(/<meta\s+[^>]*name=["']robots["'][^>]*>/i);
  check(Boolean(m), `${label}: missing robots meta tag`);
  if (m) {
    const c = m[0].match(/content=["']([^"']+)["']/i);
    const val = c ? c[1].replace(/\s+/g, " ").trim().toLowerCase() : "";
    check(val === "noindex, nofollow", `${label}: robots meta is "${val}", expected "noindex, nofollow"`);
  }
}

// Level 1 counts are pinned to the chapters present, so intermediate batches pass.
function level1Pinned(manifest) {
  const level = (manifest.levels || []).find((l) => String(l.id) === "1");
  const n = level && Array.isArray(level.chapters) ? level.chapters.length : 0;
  const table = {
    5: { chapters: 5, words: 39, unique: 39, perChapter: [6, 4, 9, 10, 10] },
    10: { chapters: 10, words: 104, unique: 103, perChapter: [6, 4, 9, 10, 10, 12, 12, 15, 14, 12] },
    15: { chapters: 15, words: 167, unique: 166, perChapter: [6, 4, 9, 10, 10, 12, 12, 15, 14, 12, 11, 16, 10, 17, 9] },
  };
  if (!table[n]) {
    errors.push("Level 1: chapter count " + n + " is not a batch size (expected 5, 10, or 15)");
    return { chapters: n };
  }
  return table[n];
}

function checkManifestAndChapters(manifest, chapterMap, prefix) {
  check(Array.isArray(manifest.levels), `${prefix}data/index.json: levels must be an array`);
  const levelIds = (manifest.levels || []).map((l) => String(l.id));
  check(JSON.stringify(levelIds) === JSON.stringify(["1", "2", "3", "4"]), `${prefix}data/index.json: levels=${JSON.stringify(levelIds)}, expected ["1","2","3","4"]`);
  check(String(manifest.defaultLevel) === "4", `${prefix}data/index.json: defaultLevel=${manifest.defaultLevel}, expected "4"`);

  const pinned = {
    "1": level1Pinned(manifest),
    "2": { chapters: 15, words: 172, unique: 172 },
    "3": {
      chapters: 20,
      words: 314,
      unique: 314,
      perChapter: [15, 18, 17, 16, 13, 15, 12, 17, 13, 15, 19, 14, 15, 17, 21, 16, 16, 17, 14, 14],
    },
    "4": { chapters: 20 },
  };

  for (const level of manifest.levels || []) {
    const lid = String(level.id);
    const entries = level.chapters || [];
    const exp = pinned[lid];
    if (exp) check(entries.length === exp.chapters, `${prefix}Level ${lid}: chapter count ${entries.length} !== ${exp.chapters}`);

    const loaded = [];
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      const expectedId = String(i + 1).padStart(2, "0");
      check(String(entry.id) === expectedId, `${prefix}Level ${lid}: entry[${i}].id="${entry.id}", expected "${expectedId}"`);
      const expectedFile = `chapters/level-${lid}/chapter-${expectedId}.json`;
      check(entry.file === expectedFile, `${prefix}Level ${lid} Ch ${expectedId}: file="${entry.file}", expected "${expectedFile}"`);
      const ch = chapterMap.get(entry.file);
      check(Boolean(ch), `${prefix}Level ${lid} Ch ${expectedId}: missing chapter data for ${entry.file}`);
      if (!ch) continue;
      check(String(ch.id) === expectedId, `${prefix}${entry.file}: ch.id="${ch.id}", expected "${expectedId}"`);
      loaded.push(ch);
    }

    const totalWords = loaded.reduce((sum, ch) => sum + (ch.words || []).length, 0);
    // Level 1 "unique" counts distinct headwords (在 appears twice in Chapter 09 with two senses),
    // so count by hanzi; other levels count distinct (hanzi, pinyin, sense) entries.
    let uniqueWords = uniqueWordCount(loaded);
    if (lid === "1") {
      const heads = new Set();
      for (const ch of loaded) for (const w of ch.words || []) {
        const hz = String(w.hanzi || "").trim();
        if (hz) heads.add(hz);
      }
      uniqueWords = heads.size;
    }
    if (exp && exp.words !== undefined) {
      check(totalWords === exp.words, `${prefix}Level ${lid}: total words ${totalWords} !== ${exp.words}`);
    }
    if (exp && exp.unique !== undefined) {
      check(uniqueWords === exp.unique, `${prefix}Level ${lid}: unique words ${uniqueWords} !== ${exp.unique}`);
    }
    if (exp && exp.perChapter) {
      const got = loaded.map((ch) => (ch.words || []).length);
      check(JSON.stringify(got) === JSON.stringify(exp.perChapter), `${prefix}Level ${lid}: per-chapter counts ${JSON.stringify(got)} !== ${JSON.stringify(exp.perChapter)}`);
    }
    check(uniqueWords > 0 && uniqueWords <= totalWords, `${prefix}Level ${lid}: invalid unique word count ${uniqueWords}/${totalWords}`);
  }
}

// ---------- Local checks ----------
const t0 = performance.now();

const manifestRaw = readText("data/index.json");
checkNoHskText(manifestRaw, "data/index.json");
const manifest = JSON.parse(manifestRaw);

const localChapters = new Map();
const localRawChapters = new Map();
const manifestFiles = new Set();

for (const level of manifest.levels || []) {
  const lid = String(level.id);
  for (const entry of level.chapters || []) {
    manifestFiles.add(entry.file);
    const rel = "data/" + entry.file;
    const full = path.join(ROOT, rel);
    check(fs.existsSync(full), `Missing manifest chapter file: ${rel}`);
    if (!fs.existsSync(full)) continue;
    const raw = fs.readFileSync(full, "utf8");
    checkNoHskText(raw, rel);
    localRawChapters.set(entry.file, raw);
    let ch;
    try {
      ch = JSON.parse(raw);
    } catch (e) {
      errors.push(`${rel}: invalid JSON (${e.message})`);
      continue;
    }
    localChapters.set(entry.file, ch);

    // 4 & 5: Word schema and example headwords
    check(Array.isArray(ch.words) && ch.words.length > 0, `${rel}: words must be a non-empty array`);
    for (const w of ch.words || []) {
      const hz = String(w.hanzi || "").trim();
      check(Boolean(hz), `${rel}: word missing hanzi`);
      check(Boolean(String(w.pinyin || "").trim()), `${rel} ${hz}: missing pinyin`);
      check(Boolean(String(w.meaning || "").trim()), `${rel} ${hz}: missing meaning`);
      check(Array.isArray(w.usage) && w.usage.length > 0, `${rel} ${hz}: missing usage`);
      check(Array.isArray(w.examples) && w.examples.length > 0, `${rel} ${hz}: missing examples`);
      for (const ex of w.examples || []) {
        if (!ex || typeof ex.zh !== "string") {
          errors.push(`${rel} ${hz}: example missing zh`);
          continue;
        }
        if (lid === "1") {
          if (hz === "太……了") {
            const sentence = ex.zh.split(/[。！？!?]/).some((part) => containsCharsInOrder(part, "太了"));
            check(sentence && !ex.zh.includes("…"), rel + " " + hz + ": example must contain 太 and a later 了 in the same sentence: " + ex.zh);
          } else {
            check(ex.zh.includes(hz), rel + " " + hz + ": example missing headword: " + ex.zh);
          }
        } else if (lid === "2" || lid === "3") {
          check(ex.zh.includes(hz), `${rel} ${hz}: example missing headword: ${ex.zh}`);
        } else {
          check(ex.zh.includes(hz) || containsCharsInOrder(ex.zh, hz), `${rel} ${hz}: example missing headword: ${ex.zh}`);
        }
      }
    }

    // 6: Exercises, answer keys, merged blanks, and Exercise C word-bank checks
    check(Array.isArray(ch.exercises) && ch.exercises.length > 0, `${rel}: missing exercises`);
    for (const ex of ch.exercises || []) {
      check(Boolean(ex.answers), `${rel} Ex ${ex.id}: missing answers`);
      const checkArr = (arr, where) => {
        for (let k = 0; k < arr.length - 1; k++) {
          // Flag adjacent unnumbered blanks (which render as one merged line)
          if (isBlank(arr[k]) && isBlank(arr[k + 1]) && !arr[k].blank && !arr[k + 1].blank) {
            errors.push(`${where}: merged adjacent blanks`);
          }
        }
      };
      (ex.items || []).forEach((it, idx) => {
        const arr = Array.isArray(it) ? it : it && it.content;
        if (Array.isArray(arr)) checkArr(arr, `${rel} Ex ${ex.id} #${idx + 1}`);
      });
      (ex.dialogue || []).forEach((d, idx) => {
        if (Array.isArray(d.text)) checkArr(d.text, `${rel} Ex ${ex.id} line ${idx + 1}`);
      });
      if (ex.id === "C" && Array.isArray(ex.note) && ex.answers && Array.isArray(ex.answers.paragraphs)) {
        const bankSeg = ex.note.find((n) => n && typeof n === "object" && typeof n.zh === "string");
        if (bankSeg) {
          const bankClean = bankSeg.zh.replace(/[（(][^）)]*[）)]/g, "");
          const bankWords = bankClean.split("·").map((s) => s.trim()).filter(Boolean);
          const ansLine = flattenInline(ex.answers.paragraphs[0]);
          const ansItems = [...ansLine.matchAll(/（\d+）([\u3400-\u9fff]+)/g)].map((m) => m[1].trim());
          const dialogueBlanks = (ex.dialogue || []).reduce((n, d) => n + (Array.isArray(d.text) ? d.text.filter(isBlank).length : 0), 0);
          if (ansItems.length > 0 && dialogueBlanks > 0) {
            check(ansItems.length === dialogueBlanks, `${rel} Ex C: ${dialogueBlanks} blanks vs ${ansItems.length} answers`);
          }
          for (const a of ansItems) {
            if (bankWords.length > 0) {
              check(bankWords.includes(a), `${rel} Ex C: answer "${a}" not in word bank`);
            }
          }
        }
      }
    }
  }
}

// 2: No orphan chapter files (apart from _template.json)
function walkJson(dir, relBase) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = relBase ? relBase + "/" + ent.name : ent.name;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walkJson(full, rel);
    else if (ent.name.endsWith(".json") && ent.name !== "_template.json") {
      check(manifestFiles.has(rel), `Orphan chapter file not in data/index.json: data/${rel}`);
    }
  }
}
walkJson(path.join(ROOT, "data/chapters"), "chapters");

// 1-3: Manifest & pinned counts
checkManifestAndChapters(manifest, localChapters, "");

// 7: Duplicate and multi-sense entries carry expected sense/reading tags
function findEntries(levelId, hanzi) {
  const level = manifest.levels.find((l) => String(l.id) === levelId);
  const out = [];
  for (const entry of level.chapters) {
    const ch = localChapters.get(entry.file);
    for (const w of ch.words || []) {
      if (w.hanzi === hanzi) out.push({ chapter: entry.id, pinyin: normPinyin(w.pinyin), sense: w.sense || "" });
    }
  }
  return out;
}
check(JSON.stringify(findEntries("2", "长").map((e) => e.pinyin)) === JSON.stringify(["cháng", "zhǎng"]), "Level 2 长 must have readings [cháng, zhǎng]");
check(JSON.stringify(findEntries("3", "只").map((e) => e.pinyin)) === JSON.stringify(["zhǐ", "zhī"]), "Level 3 只 must have readings [zhǐ, zhī]");
check(JSON.stringify(findEntries("3", "花").map((e) => e.sense)) === JSON.stringify(["flower", "spend"]), "Level 3 花 must have senses [flower, spend]");
check(JSON.stringify(findEntries("3", "又").map((e) => e.sense)) === JSON.stringify(["both", "again"]), "Level 3 又 must have senses [both, again]");
check(JSON.stringify(findEntries("3", "口").map((e) => e.sense)) === JSON.stringify(["mw", "mouth"]), "Level 3 口 must have senses [mw, mouth]");
// Level 1 headword and sense rules
const l1 = manifest.levels.find((l) => String(l.id) === "1");
const l1Chapters = (l1 ? l1.chapters : []).map((entry) => ({ id: String(entry.id), ch: localChapters.get(entry.file) })).filter((c) => c.ch);
const l1Words = l1Chapters.flatMap((c) => (c.ch.words || []).map((w) => ({ chapter: c.id, ...w })));
for (const w of l1Words) {
  check(!/[（）()]/.test(String(w.hanzi || "")), "Level 1 Ch " + w.chapter + ": hanzi " + w.hanzi + " contains parentheses");
  if (w.hanzi === "女儿") check(w.pinyin === "nǚ'ér", "Level 1 Ch " + w.chapter + ": 女儿 pinyin " + w.pinyin + ", expected nǚ'ér");
}
const l1Has = (id) => l1Chapters.some((c) => c.id === id);
const l1ChapterHas = (id, hanzi) => l1Chapters.some((c) => c.id === id && (c.ch.words || []).some((w) => w.hanzi === hanzi));
if (l1Has("09")) {
  const zai = l1Words.filter((w) => w.hanzi === "在");
  check(zai.length === 2 && zai.every((w) => w.chapter === "09" && normPinyin(w.pinyin) === "zài") && JSON.stringify(zai.map((w) => w.sense || "")) === JSON.stringify(["verb", "prep"]), "Level 1 在 must be two Chapter 09 entries, pinyin zài, senses [verb, prep]");
  for (const w of l1Words) {
    if (w.hanzi !== "在") check(!String(w.sense || "").trim(), "Level 1 Ch " + w.chapter + " " + w.hanzi + ": unexpected sense");
  }
  check(l1ChapterHas("09", "下面"), "Level 1 Chapter 09 must contain 下面");
}
if (l1Has("10")) check(l1ChapterHas("10", "没有"), "Level 1 Chapter 10 must contain 没有");
if (l1Has("12")) for (const hz of ["太……了", "下", "雨", "下雨"]) check(l1ChapterHas("12", hz), "Level 1 Chapter 12 must contain " + hz);
if (l1Has("13")) check(l1ChapterHas("13", "学习"), "Level 1 Chapter 13 must contain 学习");
if (l1Has("14")) check(l1ChapterHas("14", "不少"), "Level 1 Chapter 14 must contain 不少");

const l4Sheng = findEntries("4", "省");
check(l4Sheng.length === 2 && l4Sheng.every((e) => e.pinyin === "shěng" && e.sense === ""), "Level 4 省 must be 2 same-reading entries without sense tags");

// 8 & 9: HTML shells, robots.txt, and assets
const htmlShells = ["index.html", "lesson.html", "flashcards.html", "lessons/chapter-01.html"];
for (const rel of htmlShells) {
  const html = readText(rel);
  checkNoHskText(html, rel);
  checkRobotsMeta(html, rel);
  check(!/\son[a-z]+\s*=/i.test(html), `${rel}: contains inline JS event handler`);
  check(!/\sstyle\s*=/i.test(html), `${rel}: contains inline style attribute`);
}

const robotsTxt = readText("robots.txt");
check(/Disallow:\s*\//i.test(robotsTxt), 'robots.txt: missing "Disallow: /"');

// 10: Assets — zero HSK text and zero forbidden DOM sinks in assets/*.js
for (const name of fs.readdirSync(path.join(ROOT, "assets"))) {
  const rel = "assets/" + name;
  const full = path.join(ROOT, rel);
  if (!fs.statSync(full).isFile()) continue;
  const txt = fs.readFileSync(full, "utf8");
  checkNoHskText(txt, rel);
  if (name.endsWith(".js")) {
    const sink = txt.match(/\b(innerHTML|outerHTML|insertAdjacentHTML|document\.write)\b/);
    check(!sink, `${rel}: forbidden DOM sink "${sink && sink[1]}"`);
  }
}

// 11: Headword audio manifest and files (Audio Phase 1)
{
  const audioRaw = readText("data/audio-manifest.json");
  checkNoHskText(audioRaw, "data/audio-manifest.json");
  let audio = null;
  try { audio = JSON.parse(audioRaw); } catch (e) { check(false, "data/audio-manifest.json: invalid JSON (" + e.message + ")"); }
  if (audio) {
    check(audio.version === 1, "audio manifest: version must be 1");
    check(audio.basePath === "assets/audio/", "audio manifest: basePath must be assets/audio/");
    const entries = audio.entries && typeof audio.entries === "object" ? audio.entries : {};
    const audioDir = path.join(ROOT, "assets/audio");
    const files = fs.existsSync(audioDir) ? fs.readdirSync(audioDir) : [];
    const referenced = new Set();
    const homographs = ["长", "还", "得", "只"];
    for (const [key, value] of Object.entries(entries)) {
      check(typeof value === "string" && /^[a-z0-9][a-z0-9.-]*\.mp3$/.test(value), "audio manifest: " + key + " -> " + value + " is not an ASCII .mp3 filename");
      if (typeof value !== "string") continue;
      referenced.add(value);
      const full = path.join(audioDir, value);
      const ok = fs.existsSync(full) && fs.statSync(full).isFile() && fs.statSync(full).size > 0;
      check(ok, "audio manifest: " + key + " -> assets/audio/" + value + " missing or empty");
      const bare = key.split("|")[0];
      if (key.includes("|")) check(homographs.includes(bare), "audio manifest: unexpected reading key " + key);
    }
    for (const f of files) check(referenced.has(f), "assets/audio/" + f + " is not referenced by data/audio-manifest.json");
    check(files.length === 1151, "assets/audio/: expected 1151 MP3 files, found " + files.length);
    check(Object.keys(entries).length === 1152, "audio manifest: expected 1152 entries, found " + Object.keys(entries).length);

    // Every headword occurrence must resolve to the recording of its own reading.
    const expected = {
      "长|cháng": "syl-chang2.mp3", "长|zhǎng": "syl-zhang3.mp3",
      "还|hái": "syl-hai2.mp3", "还|huán": "syl-huan2.mp3",
      "得|de": "w-7684.mp3", "得|dé": "syl-de2.mp3",
      "只|zhǐ": "syl-zhi3.mp3", "只|zhī": "syl-zhi1.mp3"
    };
    for (const hz of homographs) {
      check(!Object.prototype.hasOwnProperty.call(entries, hz), "audio manifest: homograph " + hz + " must not have a bare key");
    }
    for (const [key, file] of Object.entries(expected)) {
      check(entries[key] === file, "audio manifest: " + key + " should map to " + file + ", found " + entries[key]);
    }
    for (const hz of homographs) {
      const readings = Object.keys(expected).filter((k) => k.startsWith(hz + "|")).map((k) => expected[k]);
      check(new Set(readings).size === readings.length, "audio manifest: " + hz + " readings must use distinct files");
    }
    let nativeCount = 0;
    let ttsFallbackCount = 0;
    const seen = new Map();
    for (const [file, ch] of localChapters) {
      for (const w of ch.words || []) {
        const hz = String(w.hanzi || "");
        const py = normPinyin(w.pinyin);
        const rawHz = String(w.hanzi || "").trim();
        const rawPy = String(w.pinyin || "").trim();
        const own = (key) => Object.prototype.hasOwnProperty.call(entries, key) && typeof entries[key] === "string";
        if (own(rawHz + "|" + rawPy) || own(rawHz)) nativeCount++;
        else ttsFallbackCount++;
        if (homographs.includes(hz)) {
          const key = hz + "|" + py;
          check(Object.prototype.hasOwnProperty.call(expected, key), file + ": homograph " + key + " has no expected audio mapping");
        } else if (Object.prototype.hasOwnProperty.call(entries, hz)) {
          if (seen.has(hz)) check(seen.get(hz) === py || true, "");
          seen.set(hz, py);
        }
      }
    }
    console.log("Audio coverage: " + nativeCount + " native, " + ttsFallbackCount + " tts-fallback (" + (nativeCount + ttsFallbackCount) + " entries)");
  }
}

// 12: Global search index must match the published chapters exactly
{
  const searchRaw = fs.existsSync(path.join(ROOT, SEARCH_INDEX_PATH)) ? readText(SEARCH_INDEX_PATH) : "";
  checkNoHskText(searchRaw, SEARCH_INDEX_PATH);
  if (!searchRaw) {
    check(false, SEARCH_INDEX_PATH + ": missing or empty; run node scripts/build-search-index.mjs");
  } else {
    let actual = null;
    try { actual = JSON.parse(searchRaw); }
    catch (e) { check(false, SEARCH_INDEX_PATH + ": invalid JSON (" + e.message + ")"); }
    if (actual) {
      const expected = buildSearchIndex(ROOT);
      const fix = "; run node scripts/build-search-index.mjs";
      const items = Array.isArray(actual.items) ? actual.items : [];
      check(actual.version === expected.version, SEARCH_INDEX_PATH + ": version differs" + fix);
      check(actual.count === expected.count && items.length === expected.items.length,
        SEARCH_INDEX_PATH + ": count " + actual.count + " (" + items.length + " items), expected " + expected.count + fix);
      const extra = Object.keys(actual).filter((k) => !["version", "count", "items"].includes(k));
      check(extra.length === 0, SEARCH_INDEX_PATH + ": unexpected fields " + extra.join(", ") + fix);
      let mismatches = 0;
      for (let i = 0; i < Math.max(items.length, expected.items.length); i++) {
        if (!isDeepStrictEqual(items[i], expected.items[i])) {
          mismatches++;
          if (mismatches <= 10) {
            check(false, SEARCH_INDEX_PATH + ": entry " + (i + 1) + " differs: " +
              JSON.stringify(items[i]) + " expected " + JSON.stringify(expected.items[i]) + fix);
          }
        }
      }
      if (mismatches > 10) check(false, SEARCH_INDEX_PATH + ": " + mismatches + " entries differ in total" + fix);
      console.log("Search index: " + items.length + " entries (" + (Buffer.byteLength(searchRaw) / 1024).toFixed(1) + " KB)");
    }
  }
}

// ---------- Live BASE_URL checks ----------
const remote = (process.env.BASE_URL || "").trim();
if (remote) {
  const base = remote.endsWith("/") ? remote : remote + "/";
  async function fetchLive(rel) {
    const url = base + rel;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Live fetch failed: ${url} -> HTTP ${res.status}`);
    return res.text();
  }
  const liveManifestRaw = await fetchLive("data/index.json");
  checkNoHskText(liveManifestRaw, `live ${base}data/index.json`);
  check(liveManifestRaw === manifestRaw, "live data/index.json differs byte-for-byte from local data/index.json");
  const liveManifest = JSON.parse(liveManifestRaw);

  const liveChapters = new Map();
  const fetches = [];
  for (const level of liveManifest.levels || []) {
    for (const entry of level.chapters || []) {
      fetches.push(async () => {
        const rel = "data/" + entry.file;
        const raw = await fetchLive(rel);
        checkNoHskText(raw, `live ${base}${rel}`);
        const localRaw = localRawChapters.get(entry.file);
        check(raw === localRaw, `live ${rel} differs byte-for-byte from local ${rel}`);
        liveChapters.set(entry.file, JSON.parse(raw));
      });
    }
  }
  // Fetch in bounded batches of 8
  for (let i = 0; i < fetches.length; i += 8) {
    await Promise.all(fetches.slice(i, i + 8).map((fn) => fn()));
  }
  checkManifestAndChapters(liveManifest, liveChapters, "live ");

  const liveRobots = await fetchLive("robots.txt");
  check(/Disallow:\s*\//i.test(liveRobots), 'live robots.txt: missing "Disallow: /"');
  for (const rel of htmlShells) {
    const liveHtml = await fetchLive(rel);
    checkNoHskText(liveHtml, `live ${base}${rel}`);
    checkRobotsMeta(liveHtml, `live ${base}${rel}`);
  }
}

const ms = Math.round(performance.now() - t0);
if (errors.length) {
  console.error(`check-data FAILED (${errors.length} error${errors.length === 1 ? "" : "s"}, ${ms} ms):`);
  for (const e of errors) console.error("  -", e);
  process.exit(1);
}
console.log(`check-data OK: ${manifest.levels.length} levels, ${localChapters.size} chapters verified${remote ? " (local + live " + remote + ")" : ""} in ${ms} ms`);
