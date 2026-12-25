/* Checks read-aloud-data.js: every word in every passage must be in VOWEL_MARKS or PLAIN_WORDS, and only once.
   With an argument, also checks the marks against a pronunciation dictionary:
   node tools/check-read-aloud.js path/to/cmu-pronouncing-dictionary/index.js [data file] */
const fs = require("fs"), path = require("path");
const file = process.argv[3] || path.join(__dirname, "..", "read-aloud-data.js");
const D = new Function(fs.readFileSync(file, "utf8") + "; return { READ_ALOUD_PASSAGES, VOWEL_MARKS, PLAIN_WORDS };")();
const key = m => m.replace(/[()[\]]/g, "").toLowerCase();
const marks = new Map(), problems = [];
for (const m of D.VOWEL_MARKS.trim().split(/\s+/)) { if (marks.has(key(m))) problems.push("listed twice: " + m); marks.set(key(m), m); }
const plain = new Set(D.PLAIN_WORDS.trim().split(/\s+/));
for (const w of plain) if (marks.has(w)) problems.push("both marked and plain: " + w);
for (const p of D.READ_ALOUD_PASSAGES) for (const s of p.sentences)
  for (const w of s[0].toLowerCase().match(/[a-z][a-z']*/g)) if (!marks.has(w) && !plain.has(w)) problems.push(`${p.id}: no entry for "${w}"`);

async function checkSounds(dictFile) {
  const { dictionary } = await import(path.resolve(dictFile));
  const SHORT = { a: "AE", e: "EH", i: "IH", o: "AA AO", u: "AH", ie: "EH", ea: "EH" };
  const LONG = { oe: "OW", a: "EY", ai: "EY", ay: "EY", ey: "EY", ea: "IY EY", ee: "IY", e: "IY", i: "AY", igh: "AY", y: "AY", o: "OW", oa: "OW", ow: "OW", u: "UW", ue: "UW", ew: "UW" };
  for (const [w, m] of marks) {
    const said = [dictionary[w], dictionary[w + "(1)"], dictionary[w + "(2)"]].filter(Boolean).map(s => s.replace(/\d/g, "").split(" "));
    if (!said.length) { problems.push("not in dictionary, check by ear: " + m); continue; }
    const want = [...m.toLowerCase().matchAll(/\((\w+)\)|\[(\w+)\]/g)].filter(x => !(x[2] === "e" && /\][^aeiou()[\]]+$/.test(m.toLowerCase().slice(0, x.index)))).map(x => x[1] ? SHORT[x[1]] : LONG[x[2]]);
    if (!said.some(ph => want.every(v => v && v.split(" ").some(o => ph.includes(o))))) problems.push(`sound mismatch: ${m} is ${said.map(p => p.join(" ")).join(" / ")}`);
  }
}
(async () => {
  if (process.argv[2]) await checkSounds(process.argv[2]);
  console.log(problems.length ? problems.join("\n") : `OK: ${D.READ_ALOUD_PASSAGES.length} passages, ${marks.size} marked words, ${plain.size} plain words`);
  process.exit(problems.length ? 1 : 0);
})();
