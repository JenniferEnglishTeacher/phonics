/* Jennifer Phonics — 我的單字本: students tick words, take a spelling test, download a 錯題本.
   Loaded before app.js; uses app.js helpers (speak, esc, cleanWord, pictureFor, …) only at run time. */
const BOOK_KEY = "jp_book", BOOK_WRONG_KEY = "jp_bookWrong", BOOK_NAME_KEY = "jp_bookName";
const bookLoad = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } };
const bookSave = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
let BOOK = bookLoad(BOOK_KEY, []);
const bookKey = it => String(it.word).replace(/[㄀-ㄯ]/g, "").replace(/\(.*?\)/g, "").trim().toLowerCase();
function inBook(it) { const k = bookKey(it); return BOOK.some(b => b.k === k); }
function bookAdd(it) {
  const k = bookKey(it); if (BOOK.some(b => b.k === k)) return;
  BOOK.push({ k, word: it.word, pos: it.pos || "", definition: it.definition || "", sentence: it.sentence || "", translation: it.translation || "", answer: it.answer || it.word, level: it.level || "", pic: pictureFor(it) });
}
function bookRemove(k) { BOOK = BOOK.filter(b => b.k !== k); }
function bookCommit() { bookSave(BOOK_KEY, BOOK); document.querySelector("#bookCount").textContent = BOOK.length; }

const test = { list: [], i: 0, wrong: [], right: 0, answered: false, on: false };

function renderBook() {
  const el = document.querySelector("#panel-book");
  if (test.on) return renderTestQ();
  const lastWrong = bookLoad(BOOK_WRONG_KEY, []);
  el.innerHTML = `
    <div class="book-head">
      <h3>📒 我的單字本 <span class="muted">· ${BOOK.length} 個字</span></h3>
      <label class="toggle">姓名 Name <input id="bookName" class="book-name" value="${esc(bookLoad(BOOK_NAME_KEY, ""))}" placeholder="寫上你的名字"></label>
    </div>
    ${BOOK.length ? `
    <div class="button-row book-actions">
      <button class="primary" id="tAll">✍️ 拼字測驗：全部 ${BOOK.length} 題</button>
      ${BOOK.length > 10 ? `<button id="t10">🎲 隨機 10 題</button>` : ""}
      ${lastWrong.length ? `<button id="tWrong">🔁 只考上次錯的 ${lastWrong.length} 題</button>` : ""}
      <button class="ghost" id="bClear">🗑️ 清空單字本</button>
    </div>
    <ol class="book-list">${BOOK.map(b => `
      <li class="book-item${b.level ? " lv-" + b.level : ""}">
        <span class="bpic">${b.pic || "🔤"}</span>
        <button class="say" data-say="${esc(b.k)}" aria-label="Play">🔊</button>
        <b>${esc(cleanWord(b.word))}</b>
        <span class="pos">${esc(b.pos)}</span><span class="zh">${esc(b.definition)}</span>
        <button class="ghost bdel" data-del="${esc(b.k)}" aria-label="Remove">✕</button>
      </li>`).join("")}</ol>` : `
    <p class="book-empty">單字本還是空的。到 <b>📖 Learn</b>，在想練習的單字右邊勾選 <b>⭐ 單字本</b>，或按「⭐ 本頁全部加入單字本」。</p>`}`;
  const go = list => { startTest(list); };
  el.querySelector("#tAll")?.addEventListener("click", () => go(shuffle(BOOK)));
  el.querySelector("#t10")?.addEventListener("click", () => go(shuffle(BOOK).slice(0, 10)));
  el.querySelector("#tWrong")?.addEventListener("click", () => go(shuffle(lastWrong)));
  const clr = el.querySelector("#bClear");
  clr?.addEventListener("click", () => {
    if (clr.dataset.sure) { BOOK = []; bookCommit(); renderBook(); return; }
    clr.dataset.sure = 1; clr.textContent = "再按一次確定清空";
  });
  el.querySelector("#bookName")?.addEventListener("input", e => bookSave(BOOK_NAME_KEY, e.target.value.trim()));
}

function startTest(list) {
  Object.assign(test, { list, i: 0, wrong: [], right: 0, answered: false, on: true });
  renderTestQ();
}
function testAnswer(b) { return cleanWord(b.word); }
function renderTestQ() {
  const el = document.querySelector("#panel-book");
  if (test.i >= test.list.length) return renderTestEnd();
  const b = test.list[test.i], w = testAnswer(b);
  const sameAns = norm(cleanWord(b.answer || b.word)) === norm(w);
  const sent = sameAns && /_{2,}/.test(b.sentence) ? esc(fixBlank(b.sentence)).replace(/_{2,}/, '<span class="blank">&nbsp;</span>') : "";
  test.answered = false;
  el.innerHTML = `
    <div class="practice-top"><b>✍️ 拼字測驗</b><span class="muted">第 ${test.i + 1} / ${test.list.length} 題 · 答對 ${test.right}</span>
      <button class="ghost" id="tQuit">結束測驗</button></div>
    <div class="practice-card">
      <div class="pic big-pic">${b.pic || "🔤"}</div>
      <p class="zh" style="font-size:24px">${esc(b.definition)} <span class="pos">${esc(b.pos)}</span></p>
      ${sent ? `<p class="q-sentence">${sent}</p><p class="translation">${esc(b.translation)}</p>` : ""}
      <button class="big-hear" id="tHear">🔊 聽單字</button>
      <div><input class="answer-input" id="tAns" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="拼出單字"></div>
      <div class="button-row"><button class="primary" id="tCheck">Check ✔</button></div>
      <p class="feedback" id="tFb"></p><div class="button-row" id="tAfter"></div>
    </div>`;
  const ans = el.querySelector("#tAns");
  el.querySelector("#tHear").onclick = () => speak(w, .7);
  el.querySelector("#tQuit").onclick = () => { test.list = test.list.slice(0, test.i); renderTestEnd(); };
  const check = () => {
    if (test.answered) return next();
    const got = ans.value.trim(); if (!got) { ans.focus(); return; }
    test.answered = true;
    const ok = norm(got) === norm(w);
    const fb = el.querySelector("#tFb");
    fb.className = "feedback " + (ok ? "good" : "bad");
    fb.innerHTML = ok ? `✅ Correct! <b>${esc(w)}</b>` : `❌ 你寫 <s>${esc(got)}</s>，正確是 <b>${esc(w)}</b>`;
    beep(ok ? "good" : "bad");
    if (ok) test.right++; else { test.wrong.push({ ...b, mine: got }); speak(w, .8); }
    el.querySelector("#tAfter").innerHTML = `<button class="primary" id="tNext">${test.i + 1 < test.list.length ? "Next ▶" : "看成績 ⭐"}</button>`;
    el.querySelector("#tNext").onclick = next; el.querySelector("#tNext").focus();
  };
  const next = () => { test.i++; renderTestQ(); };
  el.querySelector("#tCheck").onclick = check;
  ans.addEventListener("keydown", e => { if (e.key === "Enter") check(); });
  speak(w, .7); setTimeout(() => ans.focus(), 50);
}

function renderTestEnd() {
  test.on = false;
  const el = document.querySelector("#panel-book"), n = test.list.length;
  if (n) bookSave(BOOK_WRONG_KEY, test.wrong.map(({ mine, ...b }) => b));
  el.innerHTML = `
    <div class="practice-card">
      <h3>${n ? `成績：${test.right} / ${n}` : "沒有作答"}</h3>
      ${test.wrong.length ? `
        <p>錯了 ${test.wrong.length} 題：</p>
        <table class="wrong-table"><tr><th>#</th><th>正確拼字</th><th>你的答案</th><th>中文</th></tr>
        ${test.wrong.map((x, i) => `<tr><td>${i + 1}</td><td><b>${esc(testAnswer(x))}</b> <button class="say" data-say="${esc(x.k)}">🔊</button></td><td><s>${esc(x.mine)}</s></td><td>${esc(x.definition)}</td></tr>`).join("")}</table>
        <div class="button-row">
          <button class="primary" id="eDoc">📥 下載錯題本 (Word)</button>
          <button id="eRetry">🔁 再考錯的字</button>
          ${test.right ? `<button class="ghost" id="eDrop">把答對的字移出單字本</button>` : ""}
        </div>` : n ? `<p class="feedback good">🎉 全對！太棒了！</p>` : ""}
      <div class="button-row"><button class="ghost" id="eBack">回單字本</button></div>
    </div>`;
  el.querySelector("#eDoc")?.addEventListener("click", downloadWrongBook);
  el.querySelector("#eRetry")?.addEventListener("click", () => startTest(shuffle(test.wrong.map(({ mine, ...b }) => b))));
  const drop = el.querySelector("#eDrop");
  drop?.addEventListener("click", () => {
    const bad = new Set(test.wrong.map(x => x.k));
    test.list.forEach(b => { if (!bad.has(b.k)) bookRemove(b.k); }); bookCommit();
    drop.disabled = true; drop.textContent = "已移出答對的字 ✔";
  });
  el.querySelector("#eBack").addEventListener("click", renderBook);
}

async function downloadWrongBook() {
  const name = bookLoad(BOOK_NAME_KEY, ""), date = new Date().toISOString().slice(0, 10);
  const file = `錯題本_${name ? name + "_" : ""}${date}`;
  const save = (blob, ext) => { const u = URL.createObjectURL(blob), a = document.createElement("a"); a.href = u; a.download = file + ext; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1500); };
  const rows = test.wrong.map((x, i) => ({ n: i + 1, word: testAnswer(x), mine: x.mine, pos: x.pos, zh: x.definition, sent: fixBlank(x.sentence).replace(/_{2,}/, cleanWord(x.answer || x.word)), tr: x.translation }));
  const head = `我的錯題本 My Spelling Mistakes`, sub = `姓名：${name || "________"}    日期：${date}    成績：${test.right} / ${test.list.length}`;
  try {
    const D = await import("https://esm.sh/docx@9.5.1");
    const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType } = D;
    const cell = (t, o = {}) => new TableCell({ width: { size: o.w, type: WidthType.DXA }, children: [new Paragraph({ alignment: o.c ? AlignmentType.CENTER : undefined, children: [new TextRun({ text: String(t ?? ""), bold: !!o.b, size: o.s || 24, font: "Arial", color: o.col })] })] });
    const W = [500, 1700, 1500, 1800, 2000, 2400];
    const table = new Table({ width: { size: W.reduce((a, b) => a + b), type: WidthType.DXA }, columnWidths: W, rows: [
      new TableRow({ tableHeader: true, children: ["#", "正確拼字", "我的答案", "中文", "例句 Sentence", "練習寫三次"].map((t, i) => cell(t, { w: W[i], b: true, c: true })) }),
      ...rows.map(r => new TableRow({ children: [
        cell(r.n, { w: W[0], c: true }), cell(r.word, { w: W[1], b: true, s: 28 }), cell(r.mine, { w: W[2], col: "C0392B" }),
        cell(`${r.zh} (${r.pos})`, { w: W[3] }),
        new TableCell({ width: { size: W[4], type: WidthType.DXA }, children: [new Paragraph({ children: [new TextRun({ text: r.sent, size: 20, font: "Arial" })] }), new Paragraph({ children: [new TextRun({ text: r.tr, size: 18, color: "666666" })] })] }),
        new TableCell({ width: { size: W[5], type: WidthType.DXA }, children: [1, 2, 3].map(() => new Paragraph({ spacing: { before: 120 }, children: [new TextRun({ text: "_________________", color: "999999" })] })) })
      ] }))
    ] });
    const doc = new Document({ sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 720, bottom: 720, left: 720, right: 720 } } }, children: [
      new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: head, bold: true, size: 36, font: "Arial" })] }),
      new Paragraph({ spacing: { after: 200 }, alignment: AlignmentType.CENTER, children: [new TextRun({ text: sub, size: 24 })] }),
      table
    ] }] });
    save(await Packer.toBlob(doc), ".docx");
  } catch (e) {
    const html = `<html><head><meta charset="utf-8"></head><body><h2>${esc(head)}</h2><p>${esc(sub)}</p><table border="1" cellpadding="6" style="border-collapse:collapse">
      <tr><th>#</th><th>正確拼字</th><th>我的答案</th><th>中文</th><th>例句</th><th>練習寫三次</th></tr>
      ${rows.map(r => `<tr><td>${r.n}</td><td><b>${esc(r.word)}</b></td><td>${esc(r.mine)}</td><td>${esc(r.zh)} (${esc(r.pos)})</td><td>${esc(r.sent)}<br><small>${esc(r.tr)}</small></td><td><br>________<br>________<br>________</td></tr>`).join("")}</table></body></html>`;
    save(new Blob(["﻿" + html], { type: "application/msword" }), ".doc");
  }
}

document.addEventListener("DOMContentLoaded", () => {
  bookCommit();
  const list = document.querySelector("#wordList");
  list.addEventListener("change", e => {
    const cb = e.target.closest("[data-pick]"); if (!cb) return;
    const it = rule().items[+cb.closest(".word-row").dataset.i];
    if (cb.checked) bookAdd(it); else bookRemove(bookKey(it));
    bookCommit();
  });
  const pickPage = (on, level) => {
    list.querySelectorAll(".word-row").forEach(row => {
      const it = rule().items[+row.dataset.i];
      if (level && it.level !== level) return;
      if (on) bookAdd(it); else bookRemove(bookKey(it));
      const cb = row.querySelector("[data-pick]"); if (cb) cb.checked = on;
    });
    bookCommit();
  };
  document.querySelector("#pickAll").addEventListener("click", () => pickPage(true));
  document.querySelector("#pick1200").addEventListener("click", () => pickPage(true, "1200"));
  document.querySelector("#pick800").addEventListener("click", () => pickPage(true, "800"));
  document.querySelector("#unpickAll").addEventListener("click", () => pickPage(false));
  document.querySelector("#bookBtn").addEventListener("click", () => { test.on = false; setMode("book"); });
  document.querySelector("#panel-book").addEventListener("click", e => {
    const s = e.target.closest("[data-say]"); if (s) { const b = BOOK.find(x => x.k === s.dataset.say) || test.wrong.find(x => x.k === s.dataset.say); if (b) speak(cleanWord(b.word)); return; }
    const d = e.target.closest("[data-del]"); if (d) { bookRemove(d.dataset.del); bookCommit(); renderBook(); }
  });
});
