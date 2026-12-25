/* Read Aloud Check: hear a passage, read it into the microphone, see which words were not heard. */
const $ = s => document.querySelector(s);
const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem("jp_" + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("jp_" + k, JSON.stringify(v)); } catch {} }
};
const PASS = 80; // percent of words heard that counts as well read

/* ---------- vowel colours ---------- */
const MARKS = new Map(VOWEL_MARKS.trim().split(/\s+/).map(m => [m.replace(/[()[\]]/g, "").toLowerCase(), m]));
function vowelHtml(word) {
  const mark = MARKS.get(word.toLowerCase());
  if (!mark) return esc(word);
  let i = 0; // take the letters from the word itself, so its capitals stay
  return mark.split(/(\(\w+\)|\[\w+\])/).filter(Boolean).map(part => {
    const kind = part[0] === "(" ? "short" : part[0] === "[" ? "long" : "";
    const n = kind ? part.length - 2 : part.length, letters = esc(word.slice(i, i += n));
    return kind ? `<span class="v-${kind}">${letters}</span>` : letters;
  }).join("");
}

/* ---------- the reader's own stories: opened from a file, kept only in this browser, never uploaded ---------- */
const SITE_PASSAGES = [...READ_ALOUD_PASSAGES], SITE_NAMES = [...READ_ALOUD_NAMES];
function validStories(d) {
  const text = v => typeof v === "string";
  return !!d && Array.isArray(d.passages) && d.passages.length > 0 && Array.isArray(d.names) && d.names.every(text) && text(d.marks) &&
    d.passages.every(p => p && /^[\w-]+$/.test(p.id) && text(p.icon) && text(p.title) && Array.isArray(p.sentences) && p.sentences.length > 0 &&
      p.sentences.every(s => Array.isArray(s) && text(s[0]) && /[A-Za-z]/.test(s[0])));
}
function useStories(d) {
  const mine = d ? d.passages.filter(p => !SITE_PASSAGES.some(s => s.id === p.id)) : [];
  READ_ALOUD_PASSAGES.splice(0, Infinity, ...mine, ...SITE_PASSAGES);
  READ_ALOUD_NAMES.splice(0, Infinity, ...SITE_NAMES, ...(d ? d.names : []));
  if (d) for (const m of d.marks.trim().split(/\s+/)) { const k = m.replace(/[()[\]]/g, "").toLowerCase(); if (!MARKS.has(k)) MARKS.set(k, m); }
}
{ const saved = store.get("readMine", null); if (validStories(saved)) useStories(saved); }

const WORD = /[A-Za-z][A-Za-z']*/g;
const wordsOf = text => text.match(WORD) || [];
function sentenceHtml(text) {
  let last = 0, html = "";
  for (const m of text.matchAll(WORD)) {
    html += esc(text.slice(last, m.index)) + `<span class="w" data-word="${esc(m[0])}">${vowelHtml(m[0])}</span>`;
    last = m.index + m[0].length;
  }
  return html + esc(text.slice(last));
}

/* ---------- comparing what was heard with the text ---------- */
const EXPAND = { its: "it is", thats: "that is", whats: "what is", lets: "let us", im: "i am", cannot: "can not", cant: "can not", dont: "do not", doesnt: "does not" };
const NUMBERS = { 1: "one", 2: "two", 5: "five", 10: "ten" };
const SAME_SOUND = ["to too two", "for four", "by buy bye", "red read", "see sea", "sees seas seize", "son sun", "there their", "hole whole", "week weak", "weeks weaks", "wait weight", "one won", "right write", "our hour", "beat beet", "wood would", "here hear", "some sum", "road rode", "know no", "meet meat", "piece peace", "pieces peaces", "past passed", "main mane", "way weigh", "great grate", "maid made", "beans beings"];
const SOUND = new Map(SAME_SOUND.flatMap(g => { const ws = g.split(" "); return ws.map(w => [w, ws[0]]); }));
function tokens(text) {
  return text.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean)
    .flatMap(w => (EXPAND[w] || NUMBERS[w] || w).split(" ")).map(w => SOUND.get(w) || w);
}
/* longest run of words in the right order: returns which expected tokens were heard */
function heardTokens(expected, got) {
  const L = Array.from({ length: expected.length + 1 }, () => new Array(got.length + 1).fill(0));
  for (let i = expected.length - 1; i >= 0; i--) for (let j = got.length - 1; j >= 0; j--)
    L[i][j] = expected[i] === got[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const hit = expected.map(() => false);
  for (let i = 0, j = 0; i < expected.length && j < got.length;) {
    if (expected[i] === got[j]) { hit[i] = true; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
  }
  return hit;
}
/* segments: one list of alternative transcripts for each piece of speech */
function check(text, segments) {
  const words = wordsOf(text), expected = [], owner = [];
  words.forEach((w, i) => tokens(w).forEach(t => { expected.push(t); owner.push(i); }));
  const count = said => heardTokens(expected, tokens(said.join(" "))).filter(Boolean).length;
  const chosen = segments.map(alts => alts[0]);
  segments.forEach((alts, k) => {
    let best = count(chosen);
    for (const alt of alts.slice(1)) { const trial = [...chosen]; trial[k] = alt; const n = count(trial); if (n > best) { best = n; chosen[k] = alt; } }
  });
  const hit = heardTokens(expected, tokens(chosen.join(" ")));
  const isName = w => READ_ALOUD_NAMES.some(n => w.replace(/'s$/, "") === n);
  const missed = words.map((w, i) => !isName(w) && owner.some((o, t) => o === i && !hit[t]));
  const scored = words.filter(w => !isName(w)).length;
  const percent = Math.round(100 * (scored - missed.filter(Boolean).length) / scored);
  return { words, missed, percent, heard: chosen.join(" ") };
}

/* ---------- reading aloud ---------- */
let voice = null;
function loadVoice() {
  const vs = speechSynthesis.getVoices().filter(v => /^en[-_]US/i.test(v.lang));
  voice = vs.find(v => /Google US English/i.test(v.name)) || vs.find(v => /(Aria|Jenny|Samantha|Natural)/i.test(v.name)) || vs[0] || null;
}
const canSpeak = "speechSynthesis" in window;
if (canSpeak) { loadVoice(); speechSynthesis.onvoiceschanged = loadVoice; }
let speechTurn = 0;
function hush() { speechTurn++; if (canSpeak) speechSynthesis.cancel(); }
async function speak(texts, rate = 0.8) {
  hush();
  const turn = speechTurn;
  for (const text of [].concat(texts)) {
    if (!canSpeak || turn !== speechTurn) return;
    await new Promise(done => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "en-US"; u.rate = rate; if (voice) u.voice = voice;
      u.onend = u.onerror = done;
      speechSynthesis.speak(u);
    });
  }
}

/* ---------- microphone ---------- */
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const MIC_ERRORS = {
  "not-allowed": "麥克風沒有打開。請在瀏覽器允許使用麥克風，再試一次。",
  "service-not-allowed": "這個瀏覽器不能檢查朗讀。請用 Chrome 或 Edge 打開。",
  "audio-capture": "找不到麥克風。請接上麥克風，再試一次。",
  "network": "語音辨識需要網路。請檢查網路，再試一次。",
  "language-not-supported": "這個瀏覽器不能辨識英文。請用 Chrome 或 Edge 打開。"
};
let recorder = null;
/* Listens until stop() is called. With autoStop it also stops when enough() is true, or after a quiet pause. */
function record({ autoStop, enough, onDone }) {
  const kept = [];
  let live = [], stopping = false, error = "", timer = 0, rec = null;
  const all = () => [...kept, ...live];
  const quietAfter = ms => { if (autoStop) { clearTimeout(timer); timer = setTimeout(api.stop, ms); } };
  const api = {
    stop() { stopping = true; clearTimeout(timer); try { rec.stop(); } catch { finish(); } },
    cancel() { stopping = true; clearTimeout(timer); recorder = null; rec.onresult = rec.onerror = rec.onend = null; try { rec.abort(); } catch {} }
  };
  function finish() { if (recorder !== api) return; clearTimeout(timer); recorder = null; onDone(all(), error); }
  function start() {
    rec = new Recognition();
    rec.lang = "en-US"; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 5;
    rec.onresult = e => {
      live = [...e.results].map(r => [...r].map(a => a.transcript));
      if (autoStop && !stopping && enough(all())) { quietAfter(400); return; }
      quietAfter(4000);
    };
    rec.onerror = e => { if (MIC_ERRORS[e.error]) { error = MIC_ERRORS[e.error]; stopping = true; } };
    rec.onend = () => {
      kept.push(...live); live = [];
      if (stopping) return finish();
      try { start(); } catch { finish(); } // the browser stops by itself after a pause: keep listening
    };
    rec.start();
  }
  recorder = api;
  try { start(); quietAfter(10000); } catch { error = MIC_ERRORS["audio-capture"]; finish(); }
  return api;
}

/* ---------- page ---------- */
const page = document.body, list = $("#sentences"), allResult = $("#allResult"), recAll = $("#recAll");
let passage = READ_ALOUD_PASSAGES.find(p => p.id === location.hash.slice(1)) || READ_ALOUD_PASSAGES[0];
const best = p => store.get("read_" + p.id, {});
const doneCount = p => p.sentences.filter((s, i) => best(p)[i] >= PASS).length;

function renderTabs() {
  $("#passageTabs").innerHTML = READ_ALOUD_PASSAGES.map(p => `
    <button type="button" data-id="${p.id}" aria-current="${p === passage}">
      <span class="icon" aria-hidden="true">${esc(p.icon)}</span>${esc(p.title)}
      <small>⭐ ${doneCount(p)} / ${p.sentences.length}</small>
    </button>`).join("");
}
function renderPassage() {
  $("#passageTitle").textContent = passage.title;
  $("#passageZh").textContent = passage.zh || "";
  $("#zhToggle").hidden = !passage.sentences.some(s => s[1]);
  list.innerHTML = passage.sentences.map(([text, zh], i) => `
    <li class="ra-row" data-i="${i}">
      <button type="button" data-act="hear" aria-label="Hear sentence ${i + 1}" title="聽">🔊</button>
      <div><p class="ra-text">${sentenceHtml(text)}</p>${zh ? `<p class="ra-zh">${esc(zh)}</p>` : ""}</div>
      <button type="button" data-act="rec" aria-label="Read sentence ${i + 1}" title="錄音">🎤</button>
      <div class="ra-result" aria-live="polite"></div>
    </li>`).join("");
  allResult.innerHTML = "";
}
function showResult(box, result, error) {
  if (error) { box.innerHTML = `<p class="ra-score try">${error}</p>`; return; }
  if (!result.heard) { box.innerHTML = `<p class="ra-score try">沒有聽到聲音。靠近麥克風，再唸一次。</p>`; return; }
  const practise = new Map(result.words.filter((w, i) => result.missed[i]).map(w => [w.toLowerCase(), w]));
  const good = result.percent >= PASS;
  box.innerHTML = `
    <p class="ra-score ${good ? "good" : "try"}">${good ? "✅ Great reading!" : "🔁 Try again!"} ${result.percent}%</p>
    ${practise.size ? `<div class="ra-chips"><span>再練習 Practise:</span>${[...practise.values()].map(w => `<button type="button" class="w" data-word="${esc(w)}">🔊 ${vowelHtml(w)}</button>`).join("")}</div>` : ""}
    <p class="ra-heard">I heard: ${esc(result.heard)}</p>`;
}
const markMissed = (wordEls, missed) => wordEls.forEach((el, i) => el.classList.toggle("miss", !!(missed && missed[i])));

function toggleRecording(button, idle, box, text, wordEls, options, onResult) {
  if (button.classList.contains("recording")) { recorder && recorder.stop(); return; }
  stopEverything();
  if (!Recognition) { showResult(box, null, MIC_ERRORS["service-not-allowed"]); return; }
  button.classList.add("recording"); button.textContent = options.stopLabel;
  markMissed(wordEls); box.innerHTML = `<p>🎙️ Listening… 請開始唸</p>`;
  record({
    autoStop: options.autoStop, enough: segments => check(text, segments).percent === 100,
    onDone(segments, error) {
      button.classList.remove("recording"); button.textContent = idle;
      const result = check(text, segments.filter(a => a.length));
      showResult(box, result, result.heard ? "" : error);
      if (result.heard) { markMissed(wordEls, result.missed); onResult && onResult(result); }
    }
  });
}
function stopEverything() {
  hush();
  if (!recorder) return;
  recorder.cancel();
  const b = document.querySelector("button.recording");
  if (!b) return;
  b.classList.remove("recording"); b.textContent = b === recAll ? "🎤 Start 開始" : "🎤";
  (b === recAll ? allResult : b.closest(".ra-row").querySelector(".ra-result")).innerHTML = "";
}

$("#passageTabs").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  stopEverything();
  passage = READ_ALOUD_PASSAGES.find(p => p.id === b.dataset.id);
  history.replaceState(null, "", "#" + passage.id);
  renderTabs(); renderPassage();
});
list.addEventListener("click", e => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const row = b.closest(".ra-row"), i = +row.dataset.i, text = passage.sentences[i][0];
  if (b.dataset.act === "hear") { stopEverything(); speak(text); return; }
  toggleRecording(b, "🎤", row.querySelector(".ra-result"), text, [...row.querySelectorAll(".ra-text .w")], { autoStop: true, stopLabel: "⏹" }, result => {
    const scores = best(passage);
    if (result.percent > (scores[i] || 0)) { scores[i] = result.percent; store.set("read_" + passage.id, scores); renderTabs(); }
  });
});
recAll.addEventListener("click", () => toggleRecording(recAll, "🎤 Start 開始", allResult, passage.sentences.map(s => s[0]).join(" "), [...list.querySelectorAll(".ra-text .w")], { autoStop: false, stopLabel: "⏹ Stop 停止" }));
$("#hearAll").addEventListener("click", () => { stopEverything(); speak(passage.sentences.map(s => s[0])); });

/* tap a word, or move the mouse over it (or over a sentence's 🔊), to hear it */
function sayWord(el) {
  if (recorder) return;
  el.classList.add("reading");
  speak(el.dataset.word, 0.7).then(() => el.classList.remove("reading"));
}
document.addEventListener("click", e => { const w = e.target.closest(".w"); if (w) sayWord(w); });
let hoverTimer = 0;
document.addEventListener("pointerover", e => {
  if (e.pointerType !== "mouse" || !$("#optHover").checked || recorder) return;
  const t = e.target.closest(".w, [data-act='hear']");
  if (!t || t.contains(e.relatedTarget)) return;
  clearTimeout(hoverTimer);
  hoverTimer = setTimeout(() => {
    if (recorder) return;
    if (t.dataset.word) sayWord(t); else speak(passage.sentences[+t.closest(".ra-row").dataset.i][0]);
  }, 220);
});
document.addEventListener("pointerout", e => { const t = e.target.closest(".w, [data-act='hear']"); if (t && !t.contains(e.relatedTarget)) clearTimeout(hoverTimer); });

function showStories(d) {
  stopEverything();
  useStories(d);
  passage = READ_ALOUD_PASSAGES[0];
  history.replaceState(null, "", "#" + passage.id);
  $("#removeStories").hidden = !d;
  renderTabs(); renderPassage();
}
$("#removeStories").hidden = READ_ALOUD_PASSAGES.length === SITE_PASSAGES.length;
$("#storyFile").addEventListener("change", async e => {
  const file = e.target.files[0], note = $("#storyNote");
  if (!file) return;
  let d = null;
  try { d = JSON.parse(await file.text()); } catch {}
  e.target.value = "";
  if (!validStories(d)) { note.textContent = "這個檔案不是課文檔，請選 Jacob_My_Stories.json。"; return; }
  note.textContent = "";
  store.set("readMine", d); showStories(d);
});
$("#removeStories").addEventListener("click", () => { store.set("readMine", null); showStories(null); });

function bindOption(id, key, apply) {
  const box = $(id);
  box.checked = store.get(key, true);
  const update = () => { store.set(key, box.checked); apply && apply(box.checked); };
  box.addEventListener("change", update); update();
}
bindOption("#optVowels", "readVowels", on => page.classList.toggle("no-vowels", !on));
bindOption("#optZh", "readZh", on => page.classList.toggle("no-zh", !on));
bindOption("#optHover", "hoverRead");
if (!Recognition) { $("#micNote").hidden = false; $("#micNote").textContent = "這個瀏覽器可以聽，但不能檢查朗讀。請用電腦或 Android 的 Chrome 打開。"; }
renderTabs(); renderPassage();
