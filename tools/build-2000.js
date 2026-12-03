// Builds phonics-2000.js: adds the 國中小基礎1200字 + 進階800字 words to every phonics rule they fit
// (a word with several vowel / blend / digraph sounds is added to each of those rules), marks the
// letters that make each sound, and adds the Schwa ə rules (grouped by syllable count and the
// syllable the schwa is in).
// Usage: node tools/build-2000.js
//   reads tools/words-2000.json  (1200 + 800 word data)
//         tools/pron.json        (CMU Pronouncing Dictionary entries for every word used)
//         phonics-data.js        (existing rules)
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const R = new Function(fs.readFileSync(path.join(root, "phonics-data.js"), "utf8") + ";return PHONICS_RULES")();
const SRC = JSON.parse(fs.readFileSync(path.join(__dirname, "words-2000.json"), "utf8"));
const PRON = JSON.parse(fs.readFileSync(path.join(__dirname, "pron.json"), "utf8"));
const OVERRIDE = { // pronunciations the dictionary gets wrong for a learner, or lacks
  "elementary": ["EH2 L AH0 M EH1 N T ER0 IY0"], "lettuce": ["L EH1 T AH0 S"],
};

/* ---------------- grapheme → phoneme table ---------------- */
const V = new Set("AA AE AH AO AW AY EH ER EY IH IY OW OY UH UW".split(" "));
const T = {};
const add = (g, ...alts) => { T[g] = (T[g] || []).concat(alts.map(a => a ? a.split(" ") : [])); };
// single letters
add("a", "AE", "EY", "AA", "AO", "AH", "EH", "IH");
add("e", "EH", "IY", "IH", "AH");
add("i", "IH", "AY", "IY", "AH");
add("o", "AA", "OW", "AO", "AH", "UW", "UH", "W AH");
add("u", "AH", "UW", "Y UW", "UH", "IH", "Y AH", "W");
add("y", "IY", "AY", "IH", "Y");
add("b", "B"); add("c", "K", "S", "CH", "SH"); add("d", "D", "JH", "T"); add("f", "F", "V"); add("g", "G", "JH", "ZH");
add("h", "HH"); add("j", "JH", "Y", "HH"); add("k", "K"); add("l", "L"); add("m", "M"); add("n", "N", "NG");
add("p", "P"); add("q", "K"); add("r", "R", "ER"); add("s", "S", "Z", "SH", "ZH"); add("t", "T", "SH", "CH", "D");
add("v", "V"); add("w", "W"); add("x", "K S", "G Z", "Z", "K SH"); add("z", "Z", "S", "ZH");
// doubles
for (const c of "bdfglmnprtz") add(c + c, T[c][0].join(" "));
add("cc", "K", "K S"); add("ss", "S", "SH", "Z"); add("tt", "T", "D");
// vowel teams
add("ai", "EY", "EH", "AH"); add("ay", "EY"); add("au", "AO", "AA", "AE"); add("aw", "AO", "AA");
add("ea", "IY", "EH", "EY", "IY AH"); add("ee", "IY", "IH"); add("ei", "EY", "IY", "AY"); add("ey", "IY", "EY");
add("ew", "UW", "Y UW"); add("eu", "UW", "Y UW"); add("ie", "AY", "IY", "IH", "AY AH"); add("igh", "AY"); add("eigh", "EY");
add("oa", "OW", "AO"); add("oe", "OW", "UW"); add("oi", "OY"); add("oo", "UW", "UH", "AH");
add("ou", "AW", "UW", "AH", "OW", "AO", "UH"); add("ow", "AW", "OW"); add("oy", "OY");
add("ue", "UW", "Y UW"); add("ui", "UW", "IH"); add("uy", "AY"); add("eau", "Y UW", "OW");
add("ough", "OW", "AO", "AH F", "UW", "AW", "AO F"); add("augh", "AO", "AE F");
// r-controlled
add("ar", "AA R", "ER", "EH R"); add("er", "ER", "EH R"); add("ir", "ER", "AY ER"); add("ur", "ER");
add("or", "AO R", "ER"); add("ore", "AO R"); add("oar", "AO R"); add("our", "AO R", "AW ER", "ER");
add("air", "EH R"); add("are", "EH R", "AA R"); add("ear", "IH R", "IY R", "EH R", "ER"); add("eer", "IH R", "IY R");
add("ere", "IH R", "IY R", "EH R"); add("oor", "AO R", "UH R"); add("ire", "AY ER"); add("ure", "Y UH R", "ER", "Y ER");
// consonant teams
add("sh", "SH"); add("ch", "CH", "K", "SH"); add("tch", "CH"); add("th", "TH", "DH"); add("ph", "F"); add("wh", "W", "HH");
add("ck", "K"); add("ng", "NG", "NG G"); add("kn", "N"); add("wr", "R"); add("gn", "N"); add("mb", "M"); add("bt", "T");
add("gh", "", "F", "G"); add("dge", "JH"); add("qu", "K W", "K"); add("le", "AH L", "L");
add("tion", "SH AH N"); add("sion", "ZH AH N", "SH AH N"); add("all", "AO L"); add("al", "AO L", "AO", "AA");
add("ed", "D", "T", "IH D", "AH D");
const END_ONLY = new Set(["ed", "le"]);
const GS = Object.keys(T).sort((a, b) => b.length - a.length);
const VOWEL_LETTERS = new Set("aeiouy");

function align(word, phones) {
  const w = word.toLowerCase(), P = phones.map(p => p.replace(/\d/, "")), S = phones.map(p => (p.match(/\d/) || [""])[0]);
  const n = w.length, m = P.length, INF = 1e9;
  const cost = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(INF)), back = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(null));
  cost[0][0] = 0;
  const relax = (i, j, i2, j2, c, g) => { if (i2 <= n && j2 <= m && cost[i][j] + c < cost[i2][j2]) { cost[i2][j2] = cost[i][j] + c; back[i2][j2] = [i, j, g]; } };
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    if (cost[i][j] >= INF) continue;
    for (const g of GS) {
      if (!w.startsWith(g, i)) continue;
      if (END_ONLY.has(g) && i + g.length !== n && !(g === "le" && w.slice(i + 2) === "s") && !(g === "ed" && false)) continue;
      for (const alt of T[g]) {
        if (alt.every((p, k) => P[j + k] === p)) relax(i, j, i + g.length, j + alt.length, alt.length === 0 ? 1.2 : 1, g);
      }
    }
    const ch = w[i];
    if (i < n) {
      const silentCost = ch === "e" && (i === n - 1 || (i === n - 2 && /[sd]/.test(w[n - 1]))) ? 0.3 : ch === "h" ? 1.5 : ch === "e" ? 1.6 : 2.5;
      relax(i, j, i + 1, j, silentCost, ch);
      if (j < m) {
        if (VOWEL_LETTERS.has(ch) && V.has(P[j])) relax(i, j, i + 1, j + 1, 2.5, ch);
        else if (!VOWEL_LETTERS.has(ch) && !V.has(P[j])) relax(i, j, i + 1, j + 1, 4, ch);
        else relax(i, j, i + 1, j + 1, 6, ch);
      }
    }
    if (j < m) relax(i, j, i, j + 1, 5, "");
  }
  if (cost[n][m] >= INF) return null;
  const units = []; let i = n, j = m;
  while (i || j) { const [pi, pj, g] = back[i][j]; units.unshift({ g: w.slice(pi, i), s: pi, e: i, ph: P.slice(pj, j), st: S.slice(pj, j), j: pj }); i = pi; j = pj; }
  let syl = 0;
  for (const u of units) { u.syl = null; u.v = null; u.u = null; for (let k = 0; k < u.ph.length; k++) if (V.has(u.ph[k])) { syl++; if (u.syl === null) { u.syl = syl; u.v = u.ph[k]; u.str = u.st[k]; } } }
  return { units, syllables: syl, cost: cost[n][m] };
}

/* ---------------- rule matchers: (a) → array of [start,end] marks ---------------- */
const hasPh = (u, list) => list.includes(u.ph.join(" "));
const stressed = u => u.str === "1" || u.str === "2";
const unitsWhere = (a, f) => a.units.filter((u, k) => f(u, k, a.units)).map(u => [u.s, u.e]);
function magicMark(a, u, k) { // vowel + consonant + silent e  → also mark the e
  const us = a.units, c = us[k + 1], e = us[k + 2];
  if (c && e && !c.ph.some(p => V.has(p)) && c.g.length <= 2 && e.g === "e" && e.ph.length === 0) return [[u.s, u.e], [e.s, e.e]];
  return [[u.s, u.e]];
}
const vowelRule = (graphs, phones, opt = {}) => a => {
  const out = [];
  a.units.forEach((u, k) => {
    if (!graphs.includes(u.g) || !hasPh(u, phones)) return;
    if (opt.stressed && !stressed(u)) return;
    if (opt.notBeforeR && a.units[k + 1] && a.units[k + 1].g[0] === "r") return;
    if (opt.end && u.e !== a.word.length && !(u.e === a.word.length - 1 && /[s]$/.test(a.word))) return;
    if (opt.check && !opt.check(u, k, a)) return;
    out.push(...(opt.magic ? magicMark(a, u, k) : [[u.s, u.e]]));
  });
  return out;
};
// consonant blends: consecutive units spelled exactly by the letters, each one sounded
function blend(spec, opt = {}) {
  const parts = spec.map(([g, ph]) => [g, ph]);
  return a => {
    const out = [], us = a.units;
    for (let k = 0; k + parts.length <= us.length; k++) {
      if (!parts.every(([g, ph], t) => us[k + t].g === g && [].concat(ph).some(x => x === us[k + t].ph.join(" ")))) continue;
      const s = us[k].s, e = us[k + parts.length - 1].e;
      if (opt.end && e !== a.word.length) continue;
      if (opt.skip && opt.skip(a.word, s, e)) continue;
      out.push([s, e]);
    }
    return out;
  };
}
const C = g => [g, T[g][0].join(" ")]; // letter with its main sound
const in3 = (w, s, e) => /scr|spr|spl|str|squ|thr|shr/.test(w.slice(Math.max(0, s - 1), e + 2)) && ["scr", "spr", "spl", "str", "squ", "thr", "shr"].some(t => { const i = w.indexOf(t, Math.max(0, s - 2)); return i >= 0 && i <= s && i + 3 >= e; });

const M = {
  "short-vowel-a": vowelRule(["a"], ["AE"], { stressed: true }),
  "short-vowel-e": vowelRule(["e"], ["EH"], { stressed: true }),
  "short-vowel-i": vowelRule(["i"], ["IH"], { stressed: true }),
  "short-vowel-o": vowelRule(["o"], ["AA", "AO"], { stressed: true, notBeforeR: true }),
  "short-vowel-u": vowelRule(["u", "o", "ou", "oo"], ["AH"], { stressed: true }),
  "long-vowel-a": vowelRule(["a", "eigh", "ey", "ea", "ei"], ["EY"], { magic: true }),
  "long-vowel-e": vowelRule(["e", "ie", "ey", "ei", "i"], ["IY"], { magic: true, check: (u, k, a) => !(u.g === "e" && u.e === a.word.length && a.syllables > 1) }),
  "long-vowel-i": vowelRule(["i"], ["AY"], { magic: true }),
  "long-vowel-o": vowelRule(["o", "oe", "ou", "ough"], ["OW"], { magic: true }),
  "long-vowel-u": vowelRule(["u", "eau"], ["UW", "Y UW"], { magic: true }),
  "ai-ay": vowelRule(["ai", "ay"], ["EY"]),
  "ee-ea": vowelRule(["ee", "ea"], ["IY"]),
  "oa-ow": vowelRule(["oa", "ow"], ["OW"]),
  "ie-igh": vowelRule(["ie", "igh"], ["AY"]),
  "ue-ew-ui": vowelRule(["ue", "ew", "ui"], ["UW", "Y UW"]),
  "y-long-i": vowelRule(["y"], ["AY"]),
  "y-long-e": vowelRule(["y", "ey"], ["IY"], { check: (u, k, a) => u.e === a.word.length || (u.e === a.word.length - 1 && /s$/.test(a.word)) }),
  "oo-long": vowelRule(["oo"], ["UW"]),
  "oo-short": vowelRule(["oo"], ["UH"]),
  "ea-short": vowelRule(["ea"], ["EH"]),
  "au-aw-al": vowelRule(["au", "aw", "al", "augh"], ["AO", "AA", "AO L"]),
  "ou-ow": vowelRule(["ou", "ow"], ["AW"]),
  "ow-two-sounds": vowelRule(["ow"], ["AW", "OW"]),
  "oi-oy": vowelRule(["oi", "oy"], ["OY"]),
  "ar-ar": vowelRule(["ar"], ["AA R"], { check: (u, k, a) => !(k && a.units[k - 1].g === "w") }),
  "er-er": a => [...vowelRule(["er"], ["ER"])(a), ...vowelRule(["ar", "or"], ["ER"], { check: (u, k, a) => !stressed(u) && !(k && a.units[k - 1].g === "w") && !(a.units[k + 1] && /^[aeiouy]/.test(a.units[k + 1].g)) })(a)],
  "ir-er": vowelRule(["ir"], ["ER"]),
  "ur-er": vowelRule(["ur"], ["ER"]),
  "or-or": vowelRule(["or"], ["AO R"], { check: (u, k, a) => !(k && a.units[k - 1].g === "w") }),
  "ore-oar": vowelRule(["ore", "oar", "our", "oor"], ["AO R"]),
  "air-are": vowelRule(["air", "are", "ear", "ere"], ["EH R"]),
  "ear-eer": vowelRule(["ear", "eer", "ere"], ["IH R", "IY R"]),
  "war-wor": a => { const out = []; a.units.forEach((u, k) => { const p = a.units[k - 1]; if (p && p.g === "w" && ((u.g === "ar" && hasPh(u, ["AO R"])) || (u.g === "or" && hasPh(u, ["ER"])))) out.push([p.s, u.e]); }); return out; },
  "bl-blend": blend([C("b"), C("l")]), "cl-blend": blend([["c", "K"], C("l")]), "fl-blend": blend([C("f"), C("l")]),
  "gl-blend": blend([["g", "G"], C("l")]), "pl-blend": blend([C("p"), C("l")], { skip: in3 }), "sl-blend": blend([["s", "S"], C("l")]),
  "br-blend": blend([C("b"), C("r")]), "cr-blend": blend([["c", "K"], C("r")], { skip: in3 }), "dr-blend": blend([C("d"), C("r")]),
  "fr-blend": blend([C("f"), C("r")]), "gr-blend": blend([["g", "G"], C("r")]), "pr-blend": blend([C("p"), C("r")], { skip: in3 }),
  "tr-blend": blend([C("t"), C("r")], { skip: in3 }),
  "sc-sk-blend": a => [...blend([["s", "S"], ["c", "K"]], { skip: in3 })(a), ...blend([["s", "S"], ["k", "K"]])(a)],
  "sm-blend": blend([["s", "S"], C("m")]), "sn-blend": blend([["s", "S"], C("n")]),
  "sp-blend": blend([["s", "S"], C("p")], { skip: in3 }), "st-blend": blend([["s", "S"], C("t")], { skip: in3 }),
  "sw-blend": blend([["s", "S"], C("w")]), "tw-blend": blend([C("t"), C("w")]),
  "scr-blend": blend([["s", "S"], ["c", "K"], C("r")]),
  "spr-spl-blend": a => [...blend([["s", "S"], C("p"), C("r")])(a), ...blend([["s", "S"], C("p"), C("l")])(a)],
  "str-blend": blend([["s", "S"], C("t"), C("r")]),
  "qu-squ": a => [...blend([["s", "S"], ["qu", "K W"]])(a), ...unitsWhere(a, (u, k, us) => u.g === "qu" && hasPh(u, ["K W"]) && !(k && us[k - 1].g === "s"))],
  "thr-shr-blend": a => [...blend([["th", "TH"], C("r")])(a), ...blend([["sh", "SH"], C("r")])(a)],
  "final-blends": a => { const out = []; for (const pair of ["nd", "nt", "mp", "st", "sk", "ft", "lk", "lt"]) { const [x, y] = pair; out.push(...blend([[x, T[x][0].join(" ")], [y, T[y][0].join(" ")]], { end: true })(a)); } return out; },
  "ch": a => unitsWhere(a, u => u.g === "ch" && hasPh(u, ["CH"])),
  "sh": a => unitsWhere(a, u => u.g === "sh"),
  "th-voiced": a => unitsWhere(a, u => u.g === "th" && hasPh(u, ["DH"])),
  "th-voiceless": a => unitsWhere(a, u => u.g === "th" && hasPh(u, ["TH"])),
  "wh": a => unitsWhere(a, u => u.g === "wh"),
  "ph-f": a => unitsWhere(a, u => u.g === "ph"),
  "ck": a => unitsWhere(a, u => u.g === "ck"),
  "tch": a => unitsWhere(a, u => u.g === "tch"),
  "ng": a => unitsWhere(a, u => u.g === "ng" && hasPh(u, ["NG", "NG G"])),
  "nk": a => { const out = []; a.units.forEach((u, k) => { const nx = a.units[k + 1]; if (u.g === "n" && hasPh(u, ["NG"]) && nx && nx.g === "k") out.push([u.s, nx.e]); }); return out; },
  "soft-c-s": a => unitsWhere(a, (u, k, us) => u.g === "c" && hasPh(u, ["S"]) && /[eiy]/.test(a.word[u.e] || "")),
  "soft-g-d": a => unitsWhere(a, (u, k, us) => u.g === "g" && hasPh(u, ["JH"]) && /[eiy]/.test(a.word[u.e] || "")),
  "dge-d": a => unitsWhere(a, u => u.g === "dge"),
  "x-ks": a => unitsWhere(a, u => u.g === "x" && hasPh(u, ["K S"])),
  "floss": a => /(ff|ll|ss|zz)$/.test(a.word) && a.syllables === 1 ? [[a.word.length - 2, a.word.length]] : [],
  "all": a => unitsWhere(a, u => u.g === "all"),
  "kn-n": a => unitsWhere(a, u => u.g === "kn"),
  "wr-r": a => unitsWhere(a, u => u.g === "wr"),
  "mb-silent-b": a => unitsWhere(a, u => u.g === "mb" || u.g === "bt"),
  "gn-silent-g": a => unitsWhere(a, u => u.g === "gn"),
  "gh": a => { const out = []; a.units.forEach(u => { const i = u.g.indexOf("gh"); if (i >= 0 && u.g !== "igh" && u.g !== "eigh") out.push([u.s + i, u.s + i + 2]); }); return out; },
  "le-ending": a => unitsWhere(a, (u, k, us) => u.g === "le" && k > 0 && /^[bcdfgkptz]/.test(us[k - 1].g.slice(-1)) && u.e >= a.word.length - 1),
  "ed-ending": a => unitsWhere(a, u => u.g === "ed" && u.e === a.word.length),
  "tion": a => unitsWhere(a, u => u.g === "tion"),
};
for (const r of R) if (!M[r.id]) throw new Error("no matcher for " + r.id);

/* ---------------- word list ---------------- */
const baseOf = w => String(w).replace(/[㄀-ㄯ]/g, "").replace(/\(.*?\)/g, "").replace(/\bmodal\b/, "").trim();
const keyOf = w => baseOf(w).toLowerCase();
const isWord = k => /^[a-z]+$/.test(k);

const bank = new Map(); // key → item
for (const [level, list] of [["1200", SRC.e1200], ["800", SRC.adv800]]) for (const c of list) {
  const k = keyOf(c.word); if (!isWord(k) || bank.has(k)) continue;
  const base = baseOf(c.word);
  let ans = String(c.answer || base).trim();
  if (/[()]/.test(ans) || !ans) ans = base;
  let sentence = String(c.sentence || "").replace(/_{3,}/g, "_______");
  if (!/_{3,}/.test(sentence)) continue;
  bank.set(k, { word: base, pos: c.pos || "", definition: c.chinese || "", sentence, translation: c.translation || "", answer: ans, level });
}
const levelOf = new Map([...bank].map(([k, v]) => [k, v.level]));

function analyse(k) {
  const prons = OVERRIDE[k] ? OVERRIDE[k].map(p => p.split(" ")) : PRON[k];
  if (!prons) return null;
  let best = null;
  for (const p of prons) { const a = align(k, p); if (a && (!best || a.cost < best.cost)) best = a; }
  if (best) best.word = k;
  return best;
}

/* ---------------- classify ---------------- */
const out = { adds: {}, marks: {}, levels: {}, bank: {}, schwa: [] };
const missingPron = [], noRule = [];
const existingKeys = new Map(); // ruleId → Set(keys)
for (const r of R) existingKeys.set(r.id, new Set(r.items.map(i => keyOf(i.word))));

// marks for existing items (exact highlight of the letters that make the sound)
const allKeys = new Set([...bank.keys()]);
for (const r of R) for (const i of r.items) { const k = keyOf(i.word); if (isWord(k)) allKeys.add(k); }
const A = new Map();
for (const k of allKeys) { const a = analyse(k); if (a) A.set(k, a); else if (bank.has(k)) missingPron.push(k); }

for (const r of R) {
  const marks = {};
  for (const i of r.items) { const k = keyOf(i.word); const a = A.get(k); if (!a) continue; const m = M[r.id](a); if (m.length) marks[k] = m; }
  out.marks[r.id] = marks;
}
const sortKeys = ks => ks.sort((x, y) => (levelOf.get(x) === levelOf.get(y) ? x.localeCompare(y) : levelOf.get(x) === "1200" ? -1 : 1));
for (const r of R) {
  const adds = [];
  for (const k of bank.keys()) {
    if (existingKeys.get(r.id).has(k)) continue;
    const a = A.get(k); if (!a) continue;
    const m = M[r.id](a); if (!m.length) continue;
    adds.push(k); out.marks[r.id][k] = m;
  }
  out.adds[r.id] = sortKeys(adds);
}
for (const k of bank.keys()) if (A.has(k) && !R.some(r => out.marks[r.id][k])) noRule.push(k);

// schwa (ə = unstressed AH in the dictionary) — every word on the site with 2+ syllables
const schwa = new Map(); // "n-p" → [{k, marks}]
for (const [k, a] of A) {
  if (a.syllables < 2) continue;
  const n = Math.min(a.syllables, 5);
  const byPos = new Map();
  for (const u of a.units) {
    u.ph.forEach((p, t) => {
      if (p !== "AH" || u.st[t] !== "0") return;
      // syllable number of this vowel
      let syl = 0; for (const v of a.units) { for (let q = 0; q < v.ph.length; q++) { if (V.has(v.ph[q])) syl++; if (v === u && q === t) break; } if (v === u) break; }
      const pos = a.syllables > 5 ? Math.min(syl, 5) : syl;
      let [s, e] = [u.s, u.e];
      if (u.g === "tion" || u.g === "sion") { s = u.s + 1; e = u.s + 3; }
      if (u.g === "al" || u.g === "ar") e = s + 1;
      if (!byPos.has(pos)) byPos.set(pos, []); byPos.get(pos).push([s, e]);
    });
  }
  for (const [pos, m] of byPos) { const id = `${n}-${pos}`; if (!schwa.has(id)) schwa.set(id, []); schwa.get(id).push({ k, m }); }
}
// data for schwa words: prefer the 1200/800 entry, otherwise the first existing rule item
const firstItem = new Map();
for (const r of R) for (const i of r.items) { const k = keyOf(i.word); if (!firstItem.has(k) && /_{3,}/.test(i.sentence || "")) firstItem.set(k, i); }
const ORD = ["", "1st", "2nd", "3rd", "4th", "5th"];
const ZH = ["", "一", "二", "三", "四", "五"];
for (let n = 2; n <= 5; n++) for (let p = 1; p <= (n === 5 ? 1 : n); p++) {
  const raw = n === 5 ? [1, 2, 3, 4, 5].flatMap(q => schwa.get(`5-${q}`) || []).reduce((acc, x) => { const o = acc.find(y => y.k === x.k); if (o) o.m = o.m.concat(x.m); else acc.push({ ...x }); return acc; }, []) : (schwa.get(`${n}-${p}`) || []);
  const list = raw.filter(x => bank.has(x.k) || firstItem.has(x.k));
  if (!list.length) continue;
  list.sort((x, y) => { const lx = levelOf.get(x.k) || "z", ly = levelOf.get(y.k) || "z"; return lx === ly ? x.k.localeCompare(y.k) : lx < ly ? -1 : 1; });
  const sylName = n === 5 ? "5+ syllables" : `${n} syllables`;
  out.schwa.push({
    id: n === 5 ? "schwa-5plus" : `schwa-${n}-${p}`, title: n === 5 ? "ə in long words · 5+ syllables" : `ə in the ${ORD[p]} syllable · ${sylName}`,
    sourceHeading: n === 5 ? "五個以上音節 · 多個 ə" : `${ZH[n]}個音節 · 第${ZH[p]}音節是 ə`,
    group: n === 5 ? "Schwa ə 弱母音 · 5+ syllables 五個以上音節" : `Schwa ə 弱母音 · ${n} syllables ${ZH[n]}音節`,
    keys: list.map(x => x.k), marks: Object.fromEntries(list.map(x => [x.k, x.m]))
  });
}

// word bank: every word referenced by an add or a schwa rule
const need = new Set();
for (const ks of Object.values(out.adds)) ks.forEach(k => need.add(k));
for (const s of out.schwa) s.keys.forEach(k => need.add(k));
for (const k of [...need].sort()) out.bank[k] = bank.get(k) || (({ word, pos, definition, sentence, translation, answer }) => ({ word: baseOf(word), pos, definition, sentence, translation, answer: baseOf(answer || word) }))(firstItem.get(k));
for (const [k, l] of levelOf) out.levels[k] = l;

const js = "// Generated by tools/build-2000.js — 國中小基礎1200字 + 進階800字 in every matching rule, letter marks, and Schwa ə rules\n" +
  "const PHONICS_2000 = " + JSON.stringify(out) + ";\n";
fs.writeFileSync(path.join(root, "phonics-2000.js"), js);

const nAdds = Object.values(out.adds).reduce((s, a) => s + a.length, 0);
console.log("bank words:", bank.size, "| analysed:", [...bank.keys()].filter(k => A.has(k)).length, "| added rule entries:", nAdds, "| schwa rules:", out.schwa.length, "schwa entries:", out.schwa.reduce((s, x) => s + x.keys.length, 0));
console.log("no pronunciation (" + missingPron.length + "):", missingPron.join(", "));
console.log("in no rule (" + noRule.length + "):", noRule.join(", "));
console.log("file KB:", (js.length / 1024).toFixed(0));
if (process.argv.includes("--per-rule")) for (const r of R) console.log(r.id.padEnd(16), String(r.items.length).padStart(4), "+", String(out.adds[r.id].length).padStart(4), out.adds[r.id].slice(0, 14).join(" "));
if (process.argv.includes("--schwa")) for (const s of out.schwa) console.log(s.id, s.keys.length, s.keys.slice(0, 16).join(" "));
if (process.argv.includes("--show")) for (const k of process.argv.slice(process.argv.indexOf("--show") + 1)) { const a = analyse(k); console.log(k, a && a.units.map(u => `${u.g}:${u.ph.join("+")}${u.str || ""}`).join(" | "), a && a.syllables); }
