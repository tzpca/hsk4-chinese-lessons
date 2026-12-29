// Builds the static global search index: node scripts/build-search-index.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const SEARCH_INDEX_PATH = "data/search-index.json";

// Standard Mandarin pinyin syllables (ü written as v).
const SYLLABLES = new Set((
  "a ai an ang ao e ei en eng er o ou " +
  "ba bai ban bang bao bei ben beng bi bian biao bie bin bing bo bu " +
  "pa pai pan pang pao pei pen peng pi pian piao pie pin ping po pou pu " +
  "ma mai man mang mao me mei men meng mi mian miao mie min ming miu mo mou mu " +
  "fa fan fang fei fen feng fo fou fu " +
  "da dai dan dang dao de dei den deng di dia dian diao die ding diu dong dou du duan dui dun duo " +
  "ta tai tan tang tao te tei teng ti tian tiao tie ting tong tou tu tuan tui tun tuo " +
  "na nai nan nang nao ne nei nen neng ni nian niang niao nie nin ning niu nong nou nu nuan nuo nv nve " +
  "la lai lan lang lao le lei leng li lia lian liang liao lie lin ling liu lo long lou lu luan lun luo lv lve " +
  "ga gai gan gang gao ge gei gen geng gong gou gu gua guai guan guang gui gun guo " +
  "ka kai kan kang kao ke kei ken keng kong kou ku kua kuai kuan kuang kui kun kuo " +
  "ha hai han hang hao he hei hen heng hong hou hu hua huai huan huang hui hun huo " +
  "ya yan yang yao ye yi yin ying yo yong you yu yuan yue yun " +
  "wa wai wan wang wei wen weng wo wu " +
  "zhi zha zhai zhan zhang zhao zhe zhei zhen zheng zhou zhu zhua zhuai zhuan zhuang zhong zhui zhun zhuo " +
  "chi cha chai chan chang chao che chen cheng chong chou chu chua chuai chuan chuang chui chun chuo " +
  "shi sha shai shan shang shao she shei shen sheng shou shu shua shuai shuan shuang shui shun shuo " +
  "ri ran rang rao re ren reng rong rou ru rua ruan rui run ruo " +
  "zi za zai zan zang zao ze zei zen zeng zong zou zu zuan zui zun zuo " +
  "ci ca cai can cang cao ce cen ceng cong cou cu cuan cui cun cuo " +
  "si sa sai san sang sao se sen seng song sou su suan sui sun suo " +
  "ji jia jian jiang jiao jie jin jing jiong jiu ju juan jue jun " +
  "qi qia qian qiang qiao qie qin qing qiong qiu qu quan que qun " +
  "xi xia xian xiang xiao xie xin xing xiong xiu xu xuan xue xun " +
  "hm hng m n ng"
).split(/\s+/).filter(Boolean));

const TONES = { "\u0304": 1, "\u0301": 2, "\u030c": 3, "\u0300": 4 };

// Split into characters, each with its tone (0 = unmarked) and plain letter.
function letters(text) {
  const out = [];
  for (const ch of String(text || "").toLowerCase().normalize("NFC")) {
    let base = "";
    let tone = 0;
    for (const part of ch.normalize("NFD")) {
      if (TONES[part]) tone = TONES[part];
      else base += part;
    }
    out.push({ ch: base.normalize("NFC"), tone });
  }
  return out;
}

export function plainPinyin(pinyin) {
  return letters(pinyin).map((l) => l.ch).join("");
}

function segment(run, preferredCount) {
  const text = run.map((l) => (l.ch === "ü" ? "v" : l.ch)).join("");
  const n = run.length;
  // Best segmentation from each position: prefer a syllable count matching the headword,
  // then fewer syllables.
  const memo = new Map();
  function solve(start) {
    if (start === n) return [[]];
    if (memo.has(start)) return memo.get(start);
    const results = [];
    for (let len = Math.min(6, n - start); len >= 1; len--) {
      let end = start + len;
      let syl = text.slice(start, end);
      if (!SYLLABLES.has(syl)) {
        // Erhua: a final -r attached to the preceding syllable (yìdiǎnr, wánr).
        if (syl.endsWith("r") && syl !== "r" && SYLLABLES.has(syl.slice(0, -1)) &&
            (end === n || !text.slice(end).match(/^[aeiouüv]/))) {
          // keep erhua syllable
        } else continue;
      }
      const tones = run.slice(start, end).filter((l) => l.tone).length;
      if (tones > 1) continue;
      // Within a joined word, a syllable starting with a, o or e is marked by an apostrophe
      // (dá'àn). Without one, the letters belong to the preceding or following syllable.
      if (start > 0 && /^[aoe]/.test(syl)) continue;
      // Ignore rare interjection syllables unless they stand alone.
      if (["hm", "hng", "m", "n", "ng"].includes(syl) && n !== syl.length) continue;
      for (const rest of solve(end)) {
        results.push([run.slice(start, end), ...rest]);
      }
    }
    // Limit memory: keep only the most plausible segmentations.
    results.sort((a, b) => {
      const da = preferredCount ? Math.abs(a.length - preferredCount) : 0;
      const db = preferredCount ? Math.abs(b.length - preferredCount) : 0;
      return da - db || a.length - b.length;
    });
    const best = results.slice(0, 40);
    memo.set(start, best);
    return best;
  }
  const results = solve(0);
  if (!results.length) return null;
  // The remaining count is relative to this run only when the word has a single run.
  return results;
}

export function splitPinyin(pinyin, hanzi = "") {
  const all = letters(pinyin);
  const runs = [];
  let current = [];
  for (const l of all) {
    if (/^[a-zü]$/.test(l.ch)) current.push(l);
    else if (current.length) { runs.push(current); current = []; }
  }
  if (current.length) runs.push(current);

  const hanCount = [...String(hanzi || "")].filter((c) => /\p{Script=Han}/u.test(c)).length;
  // Combine candidate segmentations of each run.
  let combined = [[]];
  for (const run of runs) {
    const options = segment(run, 0);
    if (!options) throw new Error("Cannot split pinyin into syllables: " + pinyin + " (" + hanzi + ")");
    const next = [];
    for (const prefix of combined) {
      for (const opt of options) next.push([...prefix, ...opt]);
    }
    next.sort((a, b) => distance(a) - distance(b) || a.length - b.length);
    combined = next.slice(0, 80);
  }
  function distance(segs) {
    if (!hanCount) return 0;
    const count = segs.reduce((sum, s) => {
      const t = s.map((l) => l.ch).join("");
      return sum + (t.length > 1 && t !== "er" && t.endsWith("r") ? 2 : 1);
    }, 0);
    return Math.abs(count - hanCount);
  }
  combined.sort((a, b) => distance(a) - distance(b) || a.length - b.length);
  return combined[0].map((s) => {
    const plain = s.map((l) => l.ch).join("");
    const tone = (s.find((l) => l.tone) || { tone: 0 }).tone;
    return { plain, tone };
  });
}

export function numberedPinyin(pinyin, hanzi = "") {
  return splitPinyin(pinyin, hanzi)
    .map((s) => {
      const plain = s.plain.replaceAll("ü", "v");
      const tone = s.tone ? String(s.tone) : "";
      // Erhua suffix: write the tone before the final r (nǎr → na3r).
      if (plain.length > 1 && plain !== "er" && plain.endsWith("r")) return plain.slice(0, -1) + tone + "r";
      return plain + tone;
    })
    .join("");
}

export function buildSearchIndex(repoRoot = DEFAULT_ROOT) {
  const manifest = JSON.parse(fs.readFileSync(path.join(repoRoot, "data", "index.json"), "utf8"));
  const items = [];
  for (const level of manifest.levels || []) {
    for (const entry of level.chapters || []) {
      const chapter = JSON.parse(fs.readFileSync(path.join(repoRoot, "data", entry.file), "utf8"));
      (chapter.words || []).forEach((word, i) => {
        const hanzi = String(word.hanzi || "");
        const pinyin = String(word.pinyin || "");
        const item = {
          level: String(level.id),
          chapter: String(entry.id),
          index: i + 1,
          anchor: "w" + (i + 1),
          hanzi,
          pinyin,
          plain: plainPinyin(pinyin),
          numbered: numberedPinyin(pinyin, hanzi),
          meaning: String(word.meaning || "")
        };
        if (word.sense !== undefined && word.sense !== null && word.sense !== "") item.sense = word.sense;
        items.push(item);
      });
    }
  }
  return { version: 1, count: items.length, items };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const index = buildSearchIndex(DEFAULT_ROOT);
  // One entry per line keeps diffs readable while staying compact.
  const body = '{"version":1,"count":' + index.count + ',"items":[\n' +
    index.items.map((item) => JSON.stringify(item)).join(",\n") + "\n]}\n";
  const out = path.join(DEFAULT_ROOT, SEARCH_INDEX_PATH);
  fs.writeFileSync(out, body);
  console.log("Wrote " + SEARCH_INDEX_PATH + ": " + index.count + " entries (" + (Buffer.byteLength(body) / 1024).toFixed(1) + " KB)");
}
