// file: test-qr.js
// Thi trắc nghiệm bằng thẻ ArUco + webcam. Không dùng Firebase: đề tạo xong dùng luôn.
import { phonicsBank } from "./phonics-bank.js";

/* ================= Cấu hình ================= */
// Thư viện nhận diện/tạo marker. Nếu muốn chạy offline: tải js-aruco2 về cùng thư mục rồi đổi đường dẫn này.
const ARUCO_LIB_URL = "https://cdn.jsdelivr.net/npm/js-aruco2/+esm";

const SHEET_BAI_HOC =
  "https://docs.google.com/spreadsheets/d/1xdGIaXekYFQqm1K6ZZyX5pcrmrmjFdSgTJeW27yZJmQ/gviz/tq?tqx=out:json";
const SHEET_TU_VUNG =
  "https://docs.google.com/spreadsheets/d/1KaYYyvkjFxVVobRHNs9tDxW7S79-c5Q4mWEKch6oqks/gviz/tq?tqx=out:json";

/* Cột sheet Từ vựng: B(1)=mã bài "lop-bai-phan", C(2)=word, F(5)=topic nhỏ, G(6)=topic lớn,
   I(8)=câu thuyết trình, J(9)=câu hỏi, L(11)=câu trả lời, Y(24)=nghĩa */

const LETTERS = ["A", "B", "C", "D"];
// js-aruco2 chỉ có sẵn 'ARUCO' (7x7) và 'ARUCO_MIP_36h12' (6x6). Bộ 4x4 dưới đây do code tự sinh (cố định, luôn ra cùng kết quả).
const CUSTOM_DICT = "CUSTOM_4X4";
const DICTS = [
  [CUSTOM_DICT, "4x4 tự sinh — ô to nhất, quét xa tốt nhất (khuyên dùng, ~100–200 mã)"],
  ["ARUCO_MIP_36h12", "6x6 MIP 36h12 (250 mã, chống nhiễu tốt)"],
  ["ARUCO", "7x7 ARUCO (1023 mã, ô nhỏ)"]
];

// Sinh bộ mã 4x4 tất định: duyệt n tăng dần, giữ mã nào cách mọi mã đã chọn (ở cả 4 hướng xoay) ít nhất minDist bit.
function makeCustom4x4(maxCodes = 200, minDist = 4) {
  const pop = x => { let c = 0; while (x) { x &= x - 1; c++; } return c; };
  const toStr = n => n.toString(2).padStart(16, "0");
  const rot = s => { let o = ""; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) o += s[(3 - x) * 4 + y]; return o; };
  const rots = n => { const out = []; let s = toStr(n); for (let r = 0; r < 4; r++) { out.push(parseInt(s, 2)); s = rot(s); } return out; };
  const list = [];
  for (let n = 1; n < 65535 && list.length < maxCodes; n++) {
    const ones = pop(n);
    if (ones < 5 || ones > 11) continue;           // tránh mẫu quá đen / quá trắng
    const rs = rots(n);
    let ok = true;
    for (let r = 1; r < 4 && ok; r++) if (pop(n ^ rs[r]) < minDist) ok = false;   // không đối xứng khi xoay
    for (let k = 0; k < list.length && ok; k++)
      for (let r = 0; r < 4; r++) if (pop(n ^ list[k].rs[r]) < minDist) { ok = false; break; }
    if (ok) list.push({ n, rs });
  }
  return { nBits: 16, tau: minDist, codeList: list.map(x => x.n) };
}

const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const num = id => parseInt($(id).value, 10) || 0;
const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* bỏ qua */ } }
};

/* ================= Utils ================= */
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function esc(s) {
  return (s ?? "").toString().replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}
function pickDistractors(pool, preferPredicate, n) {
  const unique = [...new Set(pool)].filter(Boolean);
  const preferred = shuffle(unique.filter(preferPredicate));
  let chosen = preferred.slice(0, n);
  if (chosen.length < n) chosen = chosen.concat(shuffle(unique.filter(x => !chosen.includes(x))).slice(0, n - chosen.length));
  return chosen;
}
function setStatus(el, text, kind) { el.textContent = text; el.className = "status" + (kind ? " " + kind : ""); }
const validQ = q => q && q.choices?.length === 4 && new Set(q.choices).size === 4 && q.correctIndex >= 0;

/* ================= Tabs ================= */
document.querySelectorAll(".tab").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(b => { b.classList.remove("active"); b.setAttribute("aria-selected", "false"); });
    btn.classList.add("active"); btn.setAttribute("aria-selected", "true");
    document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
    $(btn.dataset.view).classList.add("active");
  });
});
function gotoTab(viewId) { document.querySelector(`.tab[data-view="${viewId}"]`).click(); }

/* =====================================================================
   PHẦN 1 — THẺ ARUCO
   ===================================================================== */
let AR = null;
async function loadAruco() {
  if (AR) return AR;
  const mod = await import(ARUCO_LIB_URL);
  AR = mod.AR || mod.default?.AR || (mod.default?.Detector ? mod.default : null) || (mod.Detector ? mod : null) || window.AR;
  if (!AR || !AR.Detector) throw new Error("Không tìm thấy AR.Detector trong thư viện js-aruco2 (kiểm tra ARUCO_LIB_URL).");
  if (!AR.DICTIONARIES) throw new Error("Thư viện js-aruco2 không có AR.DICTIONARIES nên không thêm được bộ 4x4.");
  if (!AR.DICTIONARIES[CUSTOM_DICT]) AR.DICTIONARIES[CUSTOM_DICT] = makeCustom4x4();
  return AR;
}
function getDictionary(lib, name) {
  try { const d = new lib.Detector({ dictionaryName: name }); if (d.dictionary?.generateSVG) return d.dictionary; } catch { /* thử cách khác */ }
  try { const d = new lib.Dictionary(name); if (d.generateSVG) return d; } catch { /* thử cách khác */ }
  throw new Error("Thư viện không có hàm tạo SVG cho marker (generateSVG). Kiểm tra phiên bản js-aruco2.");
}

const dictSel = $("dictSelect"), dictSel2 = $("dictSelect2");
[dictSel, dictSel2].forEach(sel => {
  sel.innerHTML = DICTS.map(([v, l]) => `<option value="${v}">${l}</option>`).join("");
  const saved = ls.get("qrquiz.dict", DICTS[0][0]);
  sel.value = DICTS.some(d => d[0] === saved) ? saved : DICTS[0][0];
  sel.addEventListener("change", () => {
    ls.set("qrquiz.dict", sel.value);
    dictSel.value = dictSel2.value = sel.value;
    if (S.cam.running) makeDetector().catch(console.error);
  });
});

const rosterEl = $("roster");
rosterEl.value = ls.get("qrquiz.roster", "");
rosterEl.addEventListener("input", () => ls.set("qrquiz.roster", rosterEl.value));
$("cardFrom").value = ls.get("qrquiz.from", "1");
$("cardCount").value = ls.get("qrquiz.count", "40");
function getRoster() { return rosterEl.value.split("\n").map(s => s.trim()); }
function nameOf(id) { return getRoster()[id - 1] || ""; }

const SIZES = {
  A4: { w: 210, h: 297, pageW: 210, pageH: 297, cols: 1, per: 1, orient: "portrait" },
  A5: { w: 148, h: 210, pageW: 297, pageH: 210, cols: 2, per: 2, orient: "landscape" },
  A6: { w: 105, h: 148, pageW: 210, pageH: 297, cols: 2, per: 4, orient: "portrait" }
};

const CARD_CSS = `
.qcard{box-sizing:border-box;background:#fff;color:#000;border:.3mm dashed #999;position:relative;overflow:hidden;font-family:Arial,Helvetica,sans-serif}
.qcard .sq{position:relative;width:100%;height:var(--s)}
.qcard .mk{position:absolute;left:6%;top:6%;width:88%;height:88%;background:#fff}
.qcard .mk svg{width:100%;height:100%;display:block}
.qcard .lt{position:absolute;width:8%;height:8%;display:flex;align-items:center;justify-content:center;font-weight:700;line-height:1;font-size:calc(var(--s)*.05)}
.qcard .lt-a{left:46%;top:0}
.qcard .lt-c{left:46%;bottom:0}
.qcard .lt-b{right:0;top:46%}
.qcard .lt-d{left:0;top:46%}
.qcard .ft{position:absolute;left:0;right:0;top:var(--s);bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:1.5mm}
.qcard .cid{font-size:calc(var(--s)*.16);font-weight:800}
.qcard .cnm{font-size:calc(var(--s)*.06)}
.sheet{background:#fff;overflow:hidden;display:grid;align-content:start;break-after:page;page-break-after:always}
`;
{ const st = document.createElement("style"); st.textContent = CARD_CSS; document.head.appendChild(st); }

let lastDoc = null;
function cardHtml(id, name, size, dict) {
  const s = SIZES[size];
  return `<div class="qcard" style="width:${s.w}mm;height:${s.h}mm;--s:${s.w}mm">
    <div class="sq"><span class="lt lt-a">A</span><span class="lt lt-b">B</span><span class="lt lt-c">C</span><span class="lt lt-d">D</span>
      <div class="mk">${dict.generateSVG(id)}</div></div>
    <div class="ft"><span class="cid">${id}</span>${name ? `<span class="cnm">${esc(name)}</span>` : ""}</div>
  </div>`;
}

$("genCardsBtn").addEventListener("click", async () => {
  const status = $("cardsStatus");
  setStatus(status, "⏳ Đang nạp thư viện ArUco...", "");
  try {
    const lib = await loadAruco();
    const dict = getDictionary(lib, dictSel.value);
    const size = $("cardSize").value;
    const from = num("cardFrom"), count = Math.max(1, num("cardCount"));
    const maxCode = dict.codeList?.length;
    if (maxCode && from + count > maxCode) { setStatus(status, `⚠️ Bộ mã này chỉ có ${maxCode} mã (0–${maxCode - 1}).`, "err"); return; }
    ls.set("qrquiz.from", String(from)); ls.set("qrquiz.count", String(count));

    const showNames = $("showNames").checked;
    const s = SIZES[size];
    const ids = Array.from({ length: count }, (_, i) => from + i);
    let sheetsHtml = "";
    for (let i = 0; i < ids.length; i += s.per) {
      const cards = ids.slice(i, i + s.per).map(id => cardHtml(id, showNames ? nameOf(id) : "", size, dict)).join("");
      sheetsHtml += `<div class="sheet" style="width:${s.pageW}mm;height:${s.pageH - 0.5}mm;grid-template-columns:repeat(${s.cols},${s.w}mm)">${cards}</div>`;
    }
    const pageCss = `@page{size:A4 ${s.orient};margin:0}`;
    let ps = $("pageStyle");
    if (!ps) { ps = document.createElement("style"); ps.id = "pageStyle"; document.head.appendChild(ps); }
    ps.textContent = pageCss;
    $("sheets").innerHTML = sheetsHtml;
    lastDoc = { sheetsHtml, pageCss, size };
    $("printBtn").disabled = false; $("downloadBtn").disabled = false;
    setStatus(status, `✅ Đã tạo ${count} thẻ (${Math.ceil(count / s.per)} trang A4). Bấm "In / Lưu PDF" (chọn lề = Không, tỉ lệ 100%).`, "ok");
  } catch (e) {
    console.error(e);
    setStatus(status, "❌ " + e.message, "err");
  }
});
$("printBtn").addEventListener("click", () => window.print());
$("downloadBtn").addEventListener("click", () => {
  if (!lastDoc) return;
  const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Thẻ ArUco ${lastDoc.size}</title>
<style>${lastDoc.pageCss}body{margin:0;background:#fff}${CARD_CSS}</style></head><body>${lastDoc.sheetsHtml}</body></html>`;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  a.download = `the-aruco-${lastDoc.size}.html`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
});

/* =====================================================================
   PHẦN 2 — SOẠN ĐỀ (chỉ trắc nghiệm 4 đáp án)
   ===================================================================== */
async function fetchGviz(url) {
  const res = await fetch(url);
  const txt = await res.text();
  return JSON.parse(txt.substring(47).slice(0, -2));
}
let vocabCache = null;
async function fetchVocabJson() {
  if (!vocabCache) vocabCache = (await fetchGviz(SHEET_TU_VUNG)).table.rows.slice(1);
  return vocabCache;
}
const cell = (r, i) => r.c[i]?.v?.toString().trim() || "";
function rowLessonRaw(r) { return cell(r, 1); }
function rowLessonKey(r) {
  const raw = rowLessonRaw(r), p = raw.split("-");
  return p.length >= 2 ? `${p[0]}-${p[1]}` : raw || null;
}
function normalizeUnitId(unitStr) {
  if (!unitStr) return 0;
  const p = unitStr.split("-");
  if (p.length < 3) return 0;
  return parseInt(p[0]) * 1000 + parseInt(p[1]) * 10 + parseInt(p[2]);
}

async function fetchAllClassIds() {
  const rows = (await fetchGviz(SHEET_BAI_HOC)).table.rows;
  const set = new Set();
  rows.forEach(r => { const lop = cell(r, 0); if (lop) set.add(lop); });
  return [...set].sort();
}
async function fetchMaxLessonCode(classId) {
  const rows = (await fetchGviz(SHEET_BAI_HOC)).table.rows;
  const list = rows.map(r => (cell(r, 0) === classId ? parseInt(cell(r, 2), 10) : null)).filter(Number.isFinite);
  return list.length ? Math.max(...list) : 0;
}
function buildVocabStructures(filtered) {
  const byWord = new Map(), wordInfo = new Map();
  filtered.forEach(r => {
    const w = cell(r, 2);
    if (!w) return;
    byWord.set(w, { meaning: cell(r, 24) });
    if (!wordInfo.has(w)) {
      wordInfo.set(w, {
        lessonKey: rowLessonKey(r), presentation: cell(r, 8), question: cell(r, 9), answer: cell(r, 11),
        meaning: cell(r, 24), topicSmall: cell(r, 5), topicBig: cell(r, 6)
      });
    }
  });
  return { filteredRows: filtered, byWord, wordInfo };
}
async function fetchVocabRowsByLessonCode(maxLessonCode) {
  const rows = await fetchVocabJson();
  return buildVocabStructures(rows.filter(r => {
    const code = parseInt(cell(r, 1).replace(/\D/g, ""), 10);
    return code && code <= maxLessonCode && cell(r, 2) && cell(r, 24);
  }));
}
async function fetchVocabRowsByLessonRange(from, to) {
  const rows = await fetchVocabJson();
  return buildVocabStructures(rows.filter(r => {
    const raw = rowLessonRaw(r);
    if (!raw || !cell(r, 2) || !cell(r, 24)) return false;
    const u = normalizeUnitId(raw);
    return u && u >= from && u <= to;
  }));
}
async function fetchVocabRowsByTopics(topics) {
  const rows = await fetchVocabJson();
  const set = new Set(topics);
  return buildVocabStructures(rows.filter(r => cell(r, 2) && cell(r, 24) && set.has(cell(r, 6))));
}
async function fetchAllTopics() {
  const rows = await fetchVocabJson();
  return [...new Set(rows.map(r => cell(r, 6)).filter(Boolean))].sort();
}
async function fetchAllLessonEntries() {
  const rows = await fetchVocabJson();
  const seen = new Map();
  rows.forEach(r => {
    const raw = rowLessonRaw(r); if (!raw) return;
    const u = normalizeUnitId(raw);
    if (u && !seen.has(u)) seen.set(u, raw);
  });
  return [...seen.entries()].sort((a, b) => a[0] - b[0]);
}

/* ---- Builders ---- */
function pickUniqueWords(rows, count) {
  const out = [], seen = new Set();
  for (const r of shuffle(rows)) {
    const w = cell(r, 2);
    if (w && !seen.has(w)) { seen.add(w); out.push(w); if (out.length >= count) break; }
  }
  return out;
}
function buildMcq(rows, pickedWords, byWord, wordInfo) {
  const allMeanings = rows.map(r => cell(r, 24)).filter(Boolean);
  const allWords = rows.map(r => cell(r, 2)).filter(Boolean);
  return pickedWords.map(word => {
    const meaning = byWord.get(word)?.meaning || "";
    const info = wordInfo.get(word) || {};
    const candidates = ["en2vi", "vi2en"];
    if (info.presentation && info.presentation.toLowerCase().includes(word.toLowerCase())) candidates.push("fillblank");
    const variant = candidates[Math.floor(Math.random() * candidates.length)];
    const otherWords = allWords.filter(w => w !== word);
    const farWord = w2 => wordInfo.get(w2)?.lessonKey !== info.lessonKey;
    if (variant === "vi2en") {
      const choices = shuffle([...pickDistractors(otherWords, farWord, 3), word]);
      return { prompt: `Từ nào có nghĩa là "${meaning}"?`, choices, correctIndex: choices.indexOf(word) };
    }
    if (variant === "fillblank") {
      const re = new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      const blanked = info.presentation.replace(re, "_____");
      const choices = shuffle([...pickDistractors(otherWords, farWord, 3), word]);
      return { prompt: `Điền từ còn thiếu: "${blanked}"`, choices, correctIndex: choices.indexOf(word) };
    }
    const choices = shuffle([...pickDistractors(allMeanings.filter(m => m !== meaning), () => true, 3), meaning]);
    return { prompt: `Nghĩa của "${word}" là gì?`, choices, correctIndex: choices.indexOf(meaning) };
  });
}
function buildListening(rows, pickedWords, wordInfo) {
  const allWords = rows.map(r => cell(r, 2)).filter(Boolean);
  return pickedWords.map(word => {
    const info = wordInfo.get(word) || {};
    const options = ["word"];
    if (info.presentation) options.push("presentation");
    if (info.question && info.answer) { options.push("qa"); options.push("dialogue"); }
    let variant = options[Math.floor(Math.random() * options.length)];
    const pool = allWords.filter(w => w !== word);
    const far = w2 => wordInfo.get(w2)?.lessonKey !== info.lessonKey;
    const simple = (prompt, audioText) => {
      const choices = shuffle([...pickDistractors(pool, far, 3), word]);
      return { sec: "🎧 Nghe", prompt, audioText, choices, correctIndex: choices.indexOf(word) };
    };
    if (variant === "dialogue") {
      const dPool = allWords.filter(w => { const wi = wordInfo.get(w); return w !== word && wi?.question && wi?.answer && wi.lessonKey !== info.lessonKey; });
      if (dPool.length) {
        const dWord = dPool[Math.floor(Math.random() * dPool.length)];
        const dInfo = wordInfo.get(dWord);
        const order = shuffle([{ w: word, text: `${info.question}. ${info.answer}.` }, { w: dWord, text: `${dInfo.question}. ${dInfo.answer}.` }]);
        const first = order[0].w;
        const extra = pickDistractors(allWords.filter(w => w !== word && w !== dWord), () => true, 2);
        let choices = shuffle([...new Set([word, dWord, ...extra])]).slice(0, 4);
        if (!choices.includes(first)) choices[0] = first;
        return { sec: "🎧 Nghe", prompt: "Nghe đoạn hội thoại, từ nào được nhắc đến ĐẦU TIÊN?", audioText: order.map(x => x.text).join(" "), choices, correctIndex: choices.indexOf(first) };
      }
      variant = "qa";
    }
    if (variant === "presentation") return simple("Nghe đoạn và cho biết từ chính vừa nhắc tới là gì?", info.presentation);
    if (variant === "qa") return simple("Nghe đoạn hội thoại và cho biết đang nói về từ nào?", `${info.question}. ${info.answer}.`);
    return simple("Nghe và chọn từ đúng", word);
  });
}
function buildPhonics(bank, count) {
  const filtered = bank.filter(it => !["unit7", "unit8", "unit9", "unit10", "unit11"].includes(it.unit));
  const allIpa = [...new Set(filtered.map(it => it.ipa).filter(Boolean))];
  return shuffle(filtered).slice(0, count).map(item => {
    const choices = shuffle([...shuffle(allIpa.filter(ipa => ipa !== item.ipa)).slice(0, 3), item.ipa]);
    return { prompt: `IPA của từ "${item.word}" là gì?`, choices, correctIndex: choices.indexOf(item.ipa) };
  });
}
function buildOddOneOut(rows, count) {
  const items = rows.map(r => {
    const word = cell(r, 2), parts = rowLessonRaw(r).split("-");
    const topicSmall = cell(r, 5), topicBig = cell(r, 6);
    if (!word || parts.length < 2 || !topicSmall || !topicBig) return null;
    return { word, cls: parts[0], lessonNum: parseInt(parts[1], 10) || 0, lessonKey: `${parts[0]}-${parts[1]}`, topicSmall, topicBig };
  }).filter(Boolean);
  const byLesson = {};
  items.forEach(it => { (byLesson[it.lessonKey] ||= []).push(it); });
  const groups = [];
  Object.values(byLesson).forEach(words => {
    const byTopic = {};
    words.forEach(w => { (byTopic[w.topicSmall] ||= []).push(w); });
    Object.values(byTopic).forEach(arr => {
      const uniq = [...new Map(arr.map(w => [w.word, w])).values()];
      if (uniq.length >= 3) groups.push(uniq);
    });
  });
  const out = [];
  for (const group of shuffle(groups)) {
    if (out.length >= count) break;
    const main = shuffle(group).slice(0, 3), ref = main[0];
    const dPool = items.filter(it => it.cls === ref.cls && Math.abs(it.lessonNum - ref.lessonNum) >= 2 && it.topicSmall !== ref.topicSmall && it.topicBig !== ref.topicBig);
    if (!dPool.length) continue;
    const d = dPool[Math.floor(Math.random() * dPool.length)];
    const choices = shuffle([...main.map(w => w.word), d.word]);
    out.push({ prompt: "Từ nào KHÔNG cùng chủ đề với 3 từ còn lại?", choices, correctIndex: choices.indexOf(d.word) });
  }
  return out;
}
function uniquePairs(rows) {
  const qs = new Set(), as = new Set(), pairs = [];
  rows.forEach(r => {
    const q = cell(r, 9), a = cell(r, 11);
    if (!q || !a || qs.has(q) || as.has(a)) return;
    qs.add(q); as.add(a); pairs.push({ q, a });
  });
  return pairs;
}
function buildQaToA(rows, count) {
  const pairs = uniquePairs(rows), allA = pairs.map(p => p.a);
  return shuffle(pairs).slice(0, count).map(p => {
    const choices = shuffle([...pickDistractors(allA.filter(a => a !== p.a), () => true, 3), p.a]);
    return { prompt: `Chọn câu trả lời phù hợp: "${p.q}"`, choices, correctIndex: choices.indexOf(p.a) };
  });
}
function buildAToQ(rows, count) {
  const pairs = uniquePairs(rows), allQ = pairs.map(p => p.q);
  return shuffle(pairs).slice(0, count).map(p => {
    const choices = shuffle([...pickDistractors(allQ.filter(q => q !== p.q), () => true, 3), p.q]);
    return { prompt: `Chọn câu hỏi phù hợp với câu trả lời: "${p.a}"`, choices, correctIndex: choices.indexOf(p.q) };
  });
}
function buildReading(wordInfo, count) {
  const eligible = [...wordInfo.entries()].filter(([, i]) => i.presentation && i.question && i.answer);
  const picked = shuffle(eligible).slice(0, count);
  if (!picked.length) return null;
  const paragraph = picked.map(([, i]) => i.presentation).join(" ");
  const allAnswers = [...wordInfo.values()].map(v => v.answer).filter(Boolean);
  const questions = picked.map(([, info]) => {
    const choices = shuffle([...pickDistractors(allAnswers.filter(a => a !== info.answer), () => true, 3), info.answer]);
    return { prompt: info.question, choices, correctIndex: choices.indexOf(info.answer), passage: paragraph };
  });
  return { paragraph, questions };
}

/* ---- UI: lớp / chế độ nguồn ---- */
const classSelect = $("classSelect");
(async () => {
  try {
    const ids = await fetchAllClassIds();
    classSelect.innerHTML = ids.length ? ids.map(id => `<option value="${esc(id)}">${esc(id)}</option>`).join("") : `<option value="">— không có lớp —</option>`;
  } catch (e) { console.error(e); classSelect.innerHTML = `<option value="">— lỗi tải lớp —</option>`; }
})();

let composeMode = "class";
document.querySelectorAll(".mode-btn").forEach(btn => btn.addEventListener("click", () => {
  document.querySelectorAll(".mode-btn").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
  composeMode = btn.dataset.mode;
  document.querySelectorAll(".mode-panel").forEach(p => p.classList.toggle("hidden", p.dataset.modePanel !== composeMode));
}));
const topicSelect = $("topicSelect");
(async () => {
  try {
    const topics = await fetchAllTopics();
    topicSelect.innerHTML = topics.length ? topics.map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join("") : `<option value="">— không có chủ đề —</option>`;
  } catch (e) { console.error(e); topicSelect.innerHTML = `<option value="">— lỗi tải chủ đề —</option>`; }
})();
const rangeFrom = $("rangeFromSelect"), rangeTo = $("rangeToSelect");
(async () => {
  try {
    const entries = await fetchAllLessonEntries();
    const html = entries.length ? entries.map(([u, n]) => `<option value="${u}">${esc(n)}</option>`).join("") : `<option value="">— chưa có bài —</option>`;
    rangeFrom.innerHTML = html; rangeTo.innerHTML = html;
    if (entries.length) { rangeFrom.value = String(entries[0][0]); rangeTo.value = String(entries[entries.length - 1][0]); }
  } catch (e) { console.error(e); rangeFrom.innerHTML = rangeTo.innerHTML = `<option value="">— lỗi tải bài —</option>`; }
})();

/* ---- Tạo đề ---- */
let currentDraft = null;
const generateBtn = $("generateBtn"), useBtn = $("useBtn"), composeStatus = $("composeStatus");

generateBtn.addEventListener("click", async () => {
  const classId = classSelect.value;
  if (composeMode === "class" && !classId) { setStatus(composeStatus, "⚠️ Hãy chọn lớp trước.", "err"); return; }
  generateBtn.disabled = true; useBtn.disabled = true;
  setStatus(composeStatus, "⏳ Đang tạo đề...", "");
  $("draftPreview").classList.add("hidden");
  try {
    let vocab;
    if (composeMode === "range") {
      const a = parseInt(rangeFrom.value, 10), b = parseInt(rangeTo.value, 10);
      if (!Number.isFinite(a) || !Number.isFinite(b)) { setStatus(composeStatus, "⚠️ Hãy chọn \"Từ bài\" và \"Đến bài\".", "err"); return; }
      vocab = await fetchVocabRowsByLessonRange(Math.min(a, b), Math.max(a, b));
    } else if (composeMode === "topic") {
      const topics = [...topicSelect.selectedOptions].map(o => o.value).filter(Boolean);
      if (!topics.length) { setStatus(composeStatus, "⚠️ Hãy chọn ít nhất 1 chủ đề.", "err"); return; }
      vocab = await fetchVocabRowsByTopics(topics);
    } else {
      const max = await fetchMaxLessonCode(classId);
      if (!max) { setStatus(composeStatus, "⚠️ Không tìm thấy bài học hợp lệ cho lớp này.", "err"); return; }
      vocab = await fetchVocabRowsByLessonCode(max);
    }
    const { filteredRows, byWord, wordInfo } = vocab;
    if (!filteredRows.length) { setStatus(composeStatus, "⚠️ Không có từ vựng phù hợp.", "err"); return; }

    const mcq = buildMcq(filteredRows, pickUniqueWords(filteredRows, num("mcqCount")), byWord, wordInfo).filter(validQ);
    const listening = buildListening(filteredRows, pickUniqueWords(filteredRows, num("listeningCount")), wordInfo).filter(validQ);
    const pron = buildPhonics(phonicsBank, num("pronunciationCount")).filter(validQ);
    const odd = buildOddOneOut(filteredRows, num("oddOneOutCount")).filter(validQ);
    const qa2a = buildQaToA(filteredRows, num("qaToACount")).filter(validQ);
    const a2q = buildAToQ(filteredRows, num("aToQCount")).filter(validQ);
    const reading = num("readingCount") ? buildReading(wordInfo, num("readingCount")) : null;

    const tag = (sec, arr) => arr.map(q => ({ sec: q.sec || sec, prompt: q.prompt, choices: q.choices, correctIndex: q.correctIndex, audioText: q.audioText || null, passage: q.passage || null }));
    let questions = [
      ...tag("📝 Nghĩa từ", mcq), ...tag("🎧 Nghe", listening), ...tag("🔊 Phát âm (IPA)", pron),
      ...tag("🧭 Khác chủ đề", odd), ...tag("❓ Chọn câu trả lời", qa2a), ...tag("💬 Chọn câu hỏi", a2q),
      ...tag("📖 Đọc hiểu", (reading?.questions || []).filter(validQ))
    ];
    if ($("shuffleAll").checked) {
      // giữ nguyên các câu đọc hiểu đi liền nhau ở cuối để bài đọc không bị rời rạc
      const rd = questions.filter(q => q.passage), rest = shuffle(questions.filter(q => !q.passage));
      questions = [...rest, ...rd];
    }
    if (!questions.length) { setStatus(composeStatus, "⚠️ Không tạo được câu nào (kiểm tra số câu).", "err"); return; }
    currentDraft = { classId, questions };
    renderDraftPreview(currentDraft);
    useBtn.disabled = false;
    setStatus(composeStatus, `✅ Đã tạo ${questions.length} câu. Không ưng thì Tạo đề lại.`, "ok");
  } catch (e) {
    console.error(e);
    setStatus(composeStatus, "❌ Lỗi khi tạo đề.", "err");
  } finally { generateBtn.disabled = false; }
});

function renderDraftPreview(d) {
  let html = `<h2>📘 Đề thử — ${d.questions.length} câu</h2><p class="hint">Hiển thị kèm đáp án (xanh) để giáo viên kiểm tra.</p>`;
  let lastSec = "";
  d.questions.forEach((q, i) => {
    if (q.sec !== lastSec) { html += `<div class="sec-tag">${esc(q.sec)}</div>`; lastSec = q.sec; }
    html += `<div class="draft-q"><div class="p">${i + 1}. ${esc(q.prompt)}</div>
      ${q.audioText ? `<div class="a">Nội dung đọc: "${esc(q.audioText)}"</div>` : ""}
      <div class="c">${q.choices.map((c, ci) => `<span class="${ci === q.correctIndex ? "right" : ""}">${LETTERS[ci]}. ${esc(c)}</span>`).join(" &nbsp;·&nbsp; ")}</div></div>`;
  });
  $("draftPreview").innerHTML = html;
  $("draftPreview").classList.remove("hidden");
}

useBtn.addEventListener("click", () => {
  if (!currentDraft) return;
  S.questions = currentDraft.questions;
  resetQuizData();
  $("quizInfo").textContent = `Đã nạp đề ${S.questions.length} câu (lớp ${currentDraft.classId || "—"}). Bật camera rồi bấm "Bắt đầu thi".`;
  $("startBtn").disabled = false;
  $("stage").classList.add("hidden"); $("liveBox").classList.add("hidden"); $("scoreboard").classList.add("hidden");
  gotoTab("quizView");
});

/* =====================================================================
   PHẦN 3 — LÀM BÀI
   ===================================================================== */
const S = {
  questions: [], idx: -1, mode: "manual", token: 0, paused: false, scanning: false, testMode: false,
  votes: [], finals: [], revealed: [], loopRunning: false,
  cam: { running: false, stream: null }
};
function resetQuizData() { S.votes = []; S.finals = []; S.revealed = []; S.idx = -1; S.token++; S.scanning = false; S.paused = false; }

$("quizFrom").value = ls.get("qrquiz.quizFrom", "1");
$("quizTo").value = ls.get("qrquiz.quizTo", "40");
["quizFrom", "quizTo"].forEach(id => $(id).addEventListener("change", () => ls.set("qrquiz." + id, $(id).value)));
function getIds() {
  const a = num("quizFrom"), b = num("quizTo");
  const out = [];
  for (let i = Math.min(a, b); i <= Math.max(a, b); i++) out.push(i);
  return out;
}

/* ---- Camera & nhận diện ---- */
const video = $("video"), overlay = $("overlay"), octx = overlay.getContext("2d");
const work = document.createElement("canvas");
const wctx = work.getContext("2d", { willReadFrequently: true });
let detector = null;

async function makeDetector() {
  const lib = await loadAruco();
  detector = new lib.Detector({ dictionaryName: dictSel2.value });
}
async function listCameras() {
  try {
    const devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === "videoinput");
    const cur = $("camSelect").value;
    $("camSelect").innerHTML = `<option value="">(mặc định)</option>` + devs.map((d, i) => `<option value="${esc(d.deviceId)}">${esc(d.label || "Camera " + (i + 1))}</option>`).join("");
    $("camSelect").value = cur;
  } catch { /* bỏ qua */ }
}
async function startCamera() {
  const st = $("camStatus");
  st.textContent = "⏳ Đang nạp thư viện và mở camera...";
  try {
    await makeDetector();
    stopCamera();
    const dev = $("camSelect").value;
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1920 }, height: { ideal: 1080 }, ...(dev ? { deviceId: { exact: dev } } : {}) },
      audio: false
    });
    S.cam.stream = stream; video.srcObject = stream;
    await video.play();
    S.cam.running = true;
    $("camBtn").textContent = "⏹ Tắt camera";
    await listCameras();
    st.textContent = `Camera bật: ${video.videoWidth}×${video.videoHeight}.`;
    detectLoop();
  } catch (e) {
    console.error(e);
    st.textContent = "❌ " + (e.message || "Không mở được camera.");
  }
}
function stopCamera() {
  S.cam.running = false;
  S.cam.stream?.getTracks().forEach(t => t.stop());
  S.cam.stream = null; video.srcObject = null;
  octx.clearRect(0, 0, overlay.width, overlay.height);
  $("camBtn").textContent = "📹 Bật camera";
}
$("camBtn").addEventListener("click", () => { if (S.cam.running) { stopCamera(); $("camStatus").textContent = "Camera đang tắt."; } else startCamera(); });
$("camSelect").addEventListener("change", () => { if (S.cam.running) startCamera(); });
$("testMode").addEventListener("change", e => { S.testMode = e.target.checked; });

function detectOnce() {
  const vw = video.videoWidth, vh = video.videoHeight;
  if (!vw || !detector) return [];
  const W = Math.min(num("detectWidth") || 1280, vw), H = Math.round(vh * W / vw);
  if (work.width !== W || work.height !== H) { work.width = overlay.width = W; work.height = overlay.height = H; }
  wctx.drawImage(video, 0, 0, W, H);
  return detector.detect(wctx.getImageData(0, 0, W, H));
}
// Cạnh trên của marker (góc0 → góc1) chỉ hướng nào thì đáp án đó đang hướng lên.
function letterFromCorners(c) {
  const ang = Math.atan2(c[1].y - c[0].y, c[1].x - c[0].x) * 180 / Math.PI + num("rotOffset");
  const k = ((Math.round(ang / 90) % 4) + 4) % 4;
  return ["A", "D", "C", "B"][k];
}
function handleMarkers(markers) {
  const ids = new Set(getIds());
  octx.clearRect(0, 0, overlay.width, overlay.height);
  const fs = Math.max(16, overlay.width / 45);
  const seenFrame = new Set();
  markers.forEach(m => {
    const inRange = ids.has(m.id), letter = letterFromCorners(m.corners);
    octx.lineWidth = Math.max(2, overlay.width / 400);
    octx.strokeStyle = inRange ? "#2FD07A" : "#E5364F";
    octx.beginPath();
    m.corners.forEach((p, i) => (i ? octx.lineTo(p.x, p.y) : octx.moveTo(p.x, p.y)));
    octx.closePath(); octx.stroke();
    octx.fillStyle = "#FFDD73"; octx.beginPath(); octx.arc(m.corners[0].x, m.corners[0].y, fs / 3, 0, 7); octx.fill();
    if (S.testMode || S.scanning) {
      octx.font = `700 ${fs}px sans-serif`; octx.fillStyle = "#fff"; octx.strokeStyle = "#000"; octx.lineWidth = 4;
      const t = `${m.id}:${letter}`, cx = (m.corners[0].x + m.corners[2].x) / 2, cy = (m.corners[0].y + m.corners[2].y) / 2;
      octx.strokeText(t, cx - fs, cy); octx.fillText(t, cx - fs, cy);
    }
    if (S.scanning && !S.paused && inRange && !seenFrame.has(m.id)) {
      seenFrame.add(m.id);
      const qv = (S.votes[S.idx] ||= {});
      (qv[m.id] ||= { A: 0, B: 0, C: 0, D: 0 })[letter]++;
    }
  });
  const cs = $("camStatus");
  if (S.scanning) {
    const got = Object.keys(S.votes[S.idx] || {}).filter(k => ids.has(+k)).length;
    cs.textContent = `Đang quét: thấy ${got}/${ids.size} thẻ (khung này: ${markers.length}).`;
  } else if (S.testMode) cs.textContent = `Chế độ thử: thấy ${markers.length} thẻ.`;
}
async function detectLoop() {
  if (S.loopRunning) return;
  S.loopRunning = true;
  while (S.cam.running) {
    if (S.scanning || S.testMode) {
      const t0 = performance.now();
      let markers = [];
      try { markers = detectOnce(); } catch (e) { console.error(e); }
      handleMarkers(markers);
      await sleep(Math.max(30, 120 - (performance.now() - t0)));
    } else {
      octx.clearRect(0, 0, overlay.width, overlay.height);
      await sleep(150);
    }
  }
  S.loopRunning = false;
}

/* ---- Hiển thị câu hỏi ---- */
function speak(text) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US"; u.rate = 0.92;
  window.speechSynthesis.speak(u);
}
function showQuestion(i) {
  window.speechSynthesis?.cancel();
  S.idx = i; S.scanning = false;
  const q = S.questions[i];
  $("scoreboard").classList.add("hidden");
  $("qSec").textContent = q.sec;
  $("qCount").textContent = `Câu ${i + 1}/${S.questions.length}`;
  const ps = $("passage");
  ps.classList.toggle("hidden", !q.passage);
  ps.textContent = q.passage || "";
  $("qPrompt").textContent = q.prompt;
  $("qChoices").innerHTML = q.choices.map((c, ci) =>
    `<div class="qchoice" data-i="${ci}"><i class="fill"></i><span class="badge">${LETTERS[ci]}</span><span class="txt">${esc(c)}</span><span class="cnt"></span></div>`).join("");
  $("replayBtn").classList.toggle("hidden", !q.audioText);
  $("progress").innerHTML = S.questions.map((_, k) => `<i class="${k === i ? "cur" : S.finals[k] ? "done" : ""}"></i>`).join("");
  $("resultBanner").classList.remove("show");
  $("liveBox").classList.add("hidden");
  $("detailBtn").classList.toggle("hidden", !S.finals[i]);
  setTimer("—", 0, 1);
  if (S.finals[i]) { renderLive(i); if (S.revealed[i]) reveal(i, true); }
  if (q.audioText) setTimeout(() => speak(q.audioText), 300);
}
function reveal(i, silent) {
  S.revealed[i] = true;
  const q = S.questions[i], fin = S.finals[i];
  const cnt = { A: 0, B: 0, C: 0, D: 0 };
  if (fin) Object.values(fin).forEach(l => { if (l) cnt[l]++; });
  const total = getIds().length || 1;
  document.querySelectorAll("#qChoices .qchoice").forEach(el => {
    const ci = +el.dataset.i;
    el.classList.toggle("correct", ci === q.correctIndex);
    el.classList.toggle("dim", ci !== q.correctIndex);
    if (fin) {
      el.querySelector(".cnt").textContent = `${cnt[LETTERS[ci]]} bạn`;
      el.querySelector(".fill").style.width = `${(cnt[LETTERS[ci]] / total) * 100}%`;
    }
  });
  if (!silent) sfx.reveal();
}
function setTimer(label, left, total) {
  const none = label === "—";
  const pct = total ? Math.max(0, Math.min(100, (left / total) * 100)) : 0;
  $("timerLabel").textContent = none ? "" : label;
  $("timerNum").textContent = none ? "" : Math.ceil(Math.max(0, left) / 1000);
  $("timerFill").style.width = pct + "%";
  const ring = $("timerRing");
  ring.style.setProperty("--p", none ? 0 : pct);
  ring.classList.toggle("scan", label === "Đang quét");
  ring.classList.toggle("urgent", !none && label !== "Đáp án" && left <= 3000 && left > 0);
}
function tick(sec, label, token) {
  return new Promise(res => {
    const total = sec * 1000, quiet = label === "Đáp án";
    let el = 0, lastSec = Math.ceil(total / 1000), n = 0;
    setTimer(label, total, total);
    if (!quiet && sec > 0) sfx.tick(n++, sec <= 3, label === "Đang quét");
    const iv = setInterval(() => {
      if (token !== S.token) { clearInterval(iv); res(false); return; }
      if (!S.paused) el += 100;
      const left = total - el, s = Math.ceil(Math.max(0, left) / 1000);
      setTimer(label, left, total);
      if (s !== lastSec && !S.paused) {
        lastSec = s;
        if (s > 0 && !quiet) sfx.tick(n++, s <= 3, label === "Đang quét");
      }
      if (el >= total) { clearInterval(iv); res(true); }
    }, 100);
  });
}

/* ---- Quét & chấm ---- */
async function doScan(token, sec, resetVotes) {
  if (!S.cam.running) { toast("Chưa bật camera — hãy bật camera ở tab Làm bài trước khi quét."); return false; }
  const qi = S.idx;
  if (resetVotes || !S.votes[qi]) S.votes[qi] = {};
  S.scanning = true;
  sfx.scanStart();
  const ok = await tick(sec, "Đang quét", token);
  S.scanning = false;
  if (!ok) return false;
  sfx.scanEnd();
  finalize(qi);
  renderLive(qi);
  $("camStatus").textContent = `Đã quét xong câu ${qi + 1}.`;
  return true;
}
function finalize(qi) {
  const fin = {}, votes = S.votes[qi] || {}, minF = Math.max(1, num("minFrames"));
  getIds().forEach(id => {
    const v = votes[id];
    if (!v) { fin[id] = null; return; }
    const total = LETTERS.reduce((s, l) => s + v[l], 0);
    if (total < minF) { fin[id] = null; return; }
    const sorted = [...LETTERS].sort((a, b) => v[b] - v[a]);
    fin[id] = v[sorted[0]] === v[sorted[1]] ? null : sorted[0];
  });
  S.finals[qi] = fin;
}
const label = id => { const n = nameOf(id); return n ? `${id} · ${n}` : `${id}`; };
function renderLive(qi) {
  const fin = S.finals[qi], q = S.questions[qi];
  if (!fin) return;
  const cnt = { A: 0, B: 0, C: 0, D: 0 }, missing = [], wrong = [];
  let ok = 0;
  getIds().forEach(id => {
    const l = fin[id];
    if (!l) { missing.push(id); return; }
    cnt[l]++;
    if (LETTERS.indexOf(l) === q.correctIndex) ok++; else wrong.push(id);
  });
  const total = getIds().length;
  const b = $("resultBanner");
  b.innerHTML = `<span>✓</span><b>${ok}/${total}</b><span>trả lời đúng</span><small>sai ${wrong.length} · chưa nhận ${missing.length}</small>`;
  b.classList.remove("show"); void b.offsetWidth; b.classList.add("show");
  $("detailBtn").classList.remove("hidden");
  $("progress").innerHTML = S.questions.map((_, k) => `<i class="${k === S.idx ? "cur" : S.finals[k] ? "done" : ""}"></i>`).join("");
  $("liveBox").innerHTML = `<div class="actions" style="justify-content:space-between"><strong style="font-size:18px">Chi tiết câu ${qi + 1}</strong><button class="xicon drawer-close" type="button">✕</button></div>
    <h3>${ok}/${total} đúng</h3>
    <div class="bars">${LETTERS.map((l, i) => `<span>${i === q.correctIndex ? "✓ " : ""}${l}: ${cnt[l]}</span>`).join("")}</div>
    <h3>Trả lời sai (${wrong.length})</h3><div class="chips">${wrong.map(id => `<span class="chip bad">${esc(label(id))} → ${esc(fin[id])}</span>`).join("") || "—"}</div>
    <h3>Chưa nhận được (${missing.length})</h3><div class="chips">${missing.map(id => `<span class="chip">${esc(label(id))}</span>`).join("") || "—"}</div>`;
}

/* ---- Luồng thi ---- */
async function autoRun(from) {
  const token = ++S.token;
  S.paused = false; updateButtons();
  for (let i = from; i < S.questions.length; i++) {
    showQuestion(i);
    if (!(await tick(num("thinkSec"), "Suy nghĩ", token))) return;
    if (!(await doScan(token, Math.max(1, num("scanSec")), true))) return;
    reveal(i);
    if (!(await tick(num("revealSec"), "Đáp án", token))) return;
  }
  if (token === S.token) finishQuiz();
}
function updateButtons() {
  const auto = S.mode === "auto";
  $("scanBtn").classList.toggle("hidden", auto);
  $("addScanBtn").classList.toggle("hidden", auto);
  $("revealBtn").classList.toggle("hidden", auto);
  $("pauseBtn").classList.toggle("hidden", !auto);
  $("pauseBtn").textContent = S.paused ? "▶ Tiếp tục" : "⏸ Tạm dừng";
}
function gotoQuestion(i) {
  if (!S.questions.length || S.idx < 0) return;
  if (i >= S.questions.length) { finishQuiz(); return; }
  if (i < 0) return;
  S.token++; S.scanning = false;
  if (S.mode === "auto") autoRun(i); else showQuestion(i);
}
function finishQuiz() {
  S.token++; S.scanning = false;
  setTimer("—", 0, 1);
  sfx.finish();
  showBoard();
}

$("startBtn").addEventListener("click", () => {
  if (!S.questions.length) { setStatus($("quizStatus"), "⚠️ Chưa có đề.", "err"); return; }
  if (!getIds().length) { setStatus($("quizStatus"), "⚠️ Khoảng số thẻ không hợp lệ.", "err"); return; }
  if (!S.cam.running && !confirm("Camera chưa bật, vẫn bắt đầu?")) return;
  resetQuizData();
  S.mode = $("runMode").value;
  setStatus($("quizStatus"), "", "");
  enterExam();
  updateButtons();
  if (S.mode === "auto") autoRun(0); else showQuestion(0);
});
$("prevBtn").addEventListener("click", () => gotoQuestion(S.idx - 1));
$("nextBtn").addEventListener("click", () => gotoQuestion(S.idx + 1));
async function manualScan(reset) {
  if (S.idx < 0 || S.scanning) return;
  const t = ++S.token;
  if (await doScan(t, Math.max(1, num("scanSec")), reset) && t === S.token && $("autoReveal").checked) reveal(S.idx);
}
$("scanBtn").addEventListener("click", () => manualScan(true));
$("addScanBtn").addEventListener("click", () => manualScan(false));
$("revealBtn").addEventListener("click", () => { if (S.idx >= 0) reveal(S.idx); });
$("pauseBtn").addEventListener("click", () => { S.paused = !S.paused; updateButtons(); });
$("replayBtn").addEventListener("click", () => { const q = S.questions[S.idx]; if (q?.audioText) speak(q.audioText); });
$("boardBtn").addEventListener("click", showBoard);
document.addEventListener("keydown", e => {
  if (!$("quizView").classList.contains("active") || S.idx < 0) return;
  if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return;
  if (e.key === "ArrowRight") gotoQuestion(S.idx + 1);
  else if (e.key === "ArrowLeft") gotoQuestion(S.idx - 1);
  else if (e.key.toLowerCase() === "s" && S.mode === "manual") manualScan(true);
  else if (e.key.toLowerCase() === "p" && S.mode === "auto") { S.paused = !S.paused; updateButtons(); }
});

/* ---- Bảng điểm ---- */
function computeScores() {
  const scanned = S.questions.filter((_, i) => S.finals[i]).length;
  const rows = getIds().map(id => {
    let correct = 0;
    const per = S.questions.map((q, i) => {
      if (!S.finals[i]) return null;
      const l = S.finals[i][id];
      if (!l) return { l: "", ok: false };
      const ok = LETTERS.indexOf(l) === q.correctIndex;
      if (ok) correct++;
      return { l, ok };
    });
    return { id, name: nameOf(id), per, correct, score: scanned ? Math.round(correct / scanned * 100) / 10 : 0 };
  });
  return { rows, scanned };
}
function boardHtml() {
  const { rows, scanned } = computeScores();
  const head = S.questions.map((_, i) => `<th>${i + 1}</th>`).join("");
  const body = rows.map(r => `<tr><td>${r.id}</td><td class="nm">${esc(r.name)}</td>${r.per.map(p =>
    p === null ? "<td>·</td>" : p.l ? `<td class="${p.ok ? "ok" : "no"}">${p.l}</td>` : `<td>–</td>`).join("")}
    <td class="tot">${r.correct}/${scanned}</td><td class="tot">${r.score}</td></tr>`).join("");
  return `<h2>📊 Bảng điểm (${scanned}/${S.questions.length} câu đã quét)</h2>
    <p class="hint">Điểm tính trên số câu đã quét. "–" là chưa nhận được thẻ, "·" là câu chưa quét.</p>
    <div class="actions" style="margin-bottom:10px"><button class="btn btn-primary csv-btn" type="button">⬇️ Tải CSV</button></div>
    <div class="board-wrap"><table class="board"><thead><tr><th>ID</th><th>Tên</th>${head}<th>Đúng</th><th>Điểm /10</th></tr></thead><tbody>${body}</tbody></table></div>`;
}
function showBoard() {
  if (!S.questions.length) return;
  const html = boardHtml();
  $("boardBody").innerHTML = html;
  $("scoreboard").innerHTML = html;
  if (!$("stage").classList.contains("hidden")) $("boardModal").classList.remove("hidden");
  else { $("scoreboard").classList.remove("hidden"); $("scoreboard").scrollIntoView({ behavior: "smooth", block: "start" }); }
}
function downloadCsv(rows, scanned) {
  const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [];
  lines.push(["ID", "Tên", ...S.questions.map((_, i) => `Câu ${i + 1}`), "Số câu đúng", "Điểm /10"].map(q).join(","));
  lines.push(["", "Đáp án đúng", ...S.questions.map(x => LETTERS[x.correctIndex]), "", ""].map(q).join(","));
  rows.forEach(r => lines.push([r.id, r.name, ...r.per.map(p => (p === null ? "" : p.l)), `${r.correct}/${scanned}`, r.score].map(q).join(",")));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8" }));
  a.download = `ket-qua-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}


/* =====================================================================
   PHÒNG THI TOÀN MÀN HÌNH: vào/ra, camera góc màn hình, âm thanh
   ===================================================================== */
const sfx = {
  ctx: null, on: true,
  init() {
    try { this.ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (this.ctx.state === "suspended") this.ctx.resume(); }
    catch { /* trình duyệt không hỗ trợ âm thanh */ }
  },
  tone(freq, dur = 0.08, type = "sine", gain = 0.2, when = 0, slideTo = 0) {
    if (!this.on || !this.ctx) return;
    const t = this.ctx.currentTime + when, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(t); o.stop(t + dur + 0.03);
  },
  tick(i, urgent, scanning) {
    if (urgent) { this.tone(i % 2 ? 1250 : 1000, 0.09, "square", 0.1); this.tone(i % 2 ? 1000 : 1250, 0.09, "square", 0.08, 0.5); return; }
    if (scanning) { this.tone(1100, 0.05, "sine", 0.14); return; }
    this.tone(i % 2 ? 560 : 820, 0.06, "triangle", 0.28);   // tích – tắc
  },
  scanStart() { this.tone(660, 0.12, "sine", 0.22); this.tone(990, 0.2, "sine", 0.22, 0.11); },
  scanEnd() { this.tone(880, 0.1, "sine", 0.22); this.tone(660, 0.1, "sine", 0.22, 0.1); this.tone(440, 0.28, "sine", 0.22, 0.2); },
  reveal() { [523, 659, 784, 1047].forEach((f, k) => this.tone(f, 0.22, "triangle", 0.22, k * 0.09)); },
  finish() { [392, 523, 659, 784, 1047].forEach((f, k) => this.tone(f, 0.3, "triangle", 0.22, k * 0.12)); }
};
function syncSfxBtn() { $("sfxBtn").textContent = sfx.on ? "🔊" : "🔇"; }

let toastTimer;
function toast(msg) {
  const t = $("toast");
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 3500);
}

function enterExam() {
  sfx.init(); sfx.on = $("sfxOn").checked; syncSfxBtn();
  $("stage").classList.remove("hidden");
  $("pipSlot").appendChild($("camwrap"));
  if (S.cam.running) video.play().catch(() => {});
  document.body.style.overflow = "hidden";
  try { $("stage").requestFullscreen?.()?.catch?.(() => {}); } catch { /* bỏ qua */ }
}
function exitExam() {
  S.token++; S.scanning = false;
  window.speechSynthesis?.cancel();
  $("stage").classList.add("hidden");
  $("boardModal").classList.add("hidden");
  $("liveBox").classList.add("hidden");
  $("camSlot").appendChild($("camwrap"));
  if (S.cam.running) video.play().catch(() => {});
  document.body.style.overflow = "";
  if (document.fullscreenElement) document.exitFullscreen?.().catch?.(() => {});
  if (S.finals.some(Boolean)) {
    $("scoreboard").innerHTML = boardHtml();
    $("scoreboard").classList.remove("hidden");
  }
}

$("exitBtn").addEventListener("click", () => { if (confirm("Thoát phòng thi? Kết quả đã quét vẫn được giữ trong bảng điểm.")) exitExam(); });
$("boardClose").addEventListener("click", () => $("boardModal").classList.add("hidden"));
$("boardExit").addEventListener("click", exitExam);
$("sfxBtn").addEventListener("click", () => { sfx.init(); sfx.on = !sfx.on; syncSfxBtn(); });
$("detailBtn").addEventListener("click", () => $("liveBox").classList.toggle("hidden"));
document.addEventListener("click", e => {
  if (e.target.closest(".drawer-close")) $("liveBox").classList.add("hidden");
  if (e.target.closest(".csv-btn")) { const { rows, scanned } = computeScores(); downloadCsv(rows, scanned); }
});
let pipMode = 0;
$("pipBtn").addEventListener("click", () => {
  pipMode = (pipMode + 1) % 3;
  $("pip").classList.toggle("large", pipMode === 1);
  $("pip").classList.toggle("off", pipMode === 2);
});
new MutationObserver(() => { $("pipStatus").textContent = $("camStatus").textContent || "Camera"; })
  .observe($("camStatus"), { childList: true, characterData: true, subtree: true });
document.addEventListener("keydown", e => {
  if ($("stage").classList.contains("hidden")) return;
  if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return;
  const k = e.key.toLowerCase();
  if (k === "d" && S.finals[S.idx]) $("liveBox").classList.toggle("hidden");
  else if (k === "m") { sfx.init(); sfx.on = !sfx.on; syncSfxBtn(); }
});