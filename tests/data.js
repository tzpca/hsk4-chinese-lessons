// Read-only access to the site's JSON data, used to derive expected counts and words.
// The test code runs locally even when BASE_URL points at the live site, so disk reads work for both.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));
}

export const manifest = readJson("data/index.json");
export const defaultLevelId = String(manifest.defaultLevel);

export function levelById(levelId = defaultLevelId) {
  return manifest.levels.find((l) => String(l.id) === String(levelId));
}

export function chapterEntries(levelId = defaultLevelId) {
  return levelById(levelId).chapters.map((c) => ({ ...c, id: String(c.id) }));
}

export function loadChapter(entry, levelId = defaultLevelId) {
  const file = entry.file ? (entry.file.startsWith("data/") ? entry.file : "data/" + entry.file) : ("data/chapters/level-" + levelId + "/chapter-" + entry.id + ".json");
  return readJson(file);
}

// Chapters in manifest order, each with its words.
export function chapters(levelId = defaultLevelId) {
  return chapterEntries(levelId).map((entry) => {
    const data = loadChapter(entry, levelId);
    return { id: entry.id, title: data.title, words: data.words || [], data };
  });
}

export function chapterById(id, levelId = defaultLevelId) {
  const list = chapters(levelId);
  const norm = String(id).padStart(2, "0");
  return list.find((c) => c.id === norm);
}

export function levelWordCount(levelId = defaultLevelId) {
  return chapters(levelId).reduce((n, c) => n + c.words.length, 0);
}

export function normPinyin(p) {
  return String(p || "").trim().toLowerCase();
}

// Hanzi taught with more than one distinct pinyin in the level (Level 2 长: cháng and zhǎng).
export function homographsOf(levelId = defaultLevelId) {
  const readings = new Map();
  for (const w of levelWords(levelId)) {
    const hz = String(w.hanzi || "").trim();
    if (!hz) continue;
    if (!readings.has(hz)) readings.set(hz, new Set());
    readings.get(hz).add(normPinyin(w.pinyin));
  }
  return new Set([...readings].filter(([, set]) => set.size > 1).map(([hz]) => hz));
}

// Distinct words of the level, matching the site: the all-words and flagged decks and the
// landing "Review all ... words (N)" count show a repeated hanzi with the same pinyin only once
// (first occurrence), while a homograph keeps one entry per reading. Deduplicated by (hanzi, normPinyin).
export function levelUniqueWordCount(levelId = defaultLevelId) {
  const seen = new Set();
  for (const w of levelWords(levelId)) {
    const hz = String(w.hanzi || "").trim();
    if (hz) seen.add(hz + "\0" + normPinyin(w.pinyin) + "\0" + String(w.sense || "").trim().toLowerCase());
  }
  return seen.size;
}

// All words of the level in chapter order, with chapter id and word-card anchor (#wN).
export function levelWords(levelId = defaultLevelId) {
  const out = [];
  for (const c of chapters(levelId)) {
    c.words.forEach((w, i) => out.push({ ...w, chapterId: c.id, anchor: "w" + (i + 1) }));
  }
  return out;
}

// Where a hanzi is taught: earliest chapter wins, matching the popover dictionary.
export function findWord(hanzi, levelId = defaultLevelId) {
  return levelWords(levelId).find((w) => String(w.hanzi).trim() === hanzi) || null;
}

export function chapterNumber(id) {
  return String(Number(id));
}

export function lessonPath(chapterId, levelId = defaultLevelId) {
  return "lesson.html?level=" + levelId + "&chapter=" + chapterId;
}
