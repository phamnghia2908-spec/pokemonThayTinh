// ===== rap.js =====
// Rap "I say – you say": thầy hô (hồng), cả lớp đáp (xanh) theo nhạc rap tự tạo bằng Web Audio.
// Mỗi mục từ vựng thành 3 dòng:  I say A – you say B  /  A! – B!  /  A! – B!
//  - Cụm 2 chữ trở lên (watch TV): tách luôn cụm → A = watch, B = TV (không ghép câu mẫu).
//  - Từ đơn: ghép câu mẫu (cột I): "I like walking." → A = I like, B = walking.
//  - Không có câu mẫu: A = B = từ đó (cả lớp nhắc lại).
//  - Tuỳ chọn: thêm hỏi – đáp (cột J / L).
// Lời dài thì dòng tự kéo dài thêm nhịp (mỗi âm tiết = 1 nốt móc đơn), nhạc chạy theo.
// Dữ liệu Sheet / cache / lọc bài dùng chung với beat.js, multiple.js.

const COL = { lessonName: 1, vocab: 2, topic: 6, sentence: 8, question: 9, answer: 11, meaning: 24 };

const SHEET_CACHE_KEY = "multiple_sheet_rows";
const SHEET_CACHE_TIME_KEY = "multiple_sheet_rows_time";
const MAXCODE_CACHE_KEY = "multiple_max_lesson_code";
const MAXCODE_CACHE_TIME_KEY = "multiple_max_lesson_code_time";
const SHEET_CACHE_TTL_MS = 30 * 60 * 1000;
const SETTINGS_KEY = "rap_settings_v1";

const SLOTS_PER_BAR = 8;          // 8 nốt móc đơn / ô nhịp 4/4
const DEFAULT_INTRO = [
  "Hello, hello, everybody!",
  "Welcome to our English class!",
  "I'm your teacher, {name}!",
  "Are you ready? – Yes, we are!",
  "Let's rap! – Let's go!",
].join("\n");
const OUTRO = ["Great job, everybody! – Yeah!"];

// ===== State =====
let allRows = [];
let song = null;          // { lines, events, bars, slotSec, t0 }
let audioCtx = null, master = null, musicBus = null;
let schedBar = 0, schedTimer = null, raf = 0;
let paused = false, running = false;
let curLineIdx = -1, lastSlotShown = -1;

const $ = (id) => document.getElementById(id);
const setupArea = $("setupArea"), playArea = $("playArea"), endArea = $("endArea");
const lessonSelect = $("lessonSelect"), topicSelect = $("topicSelect"), rangeRow = $("rangeRow");
const rangeStartSelect = $("rangeStartSelect"), rangeEndSelect = $("rangeEndSelect");
const bpmSelect = $("bpmSelect"), countSelect = $("countSelect");
const musicChk = $("musicChk"), ttsChk = $("ttsChk"), qaChk = $("qaChk");
const teacherName = $("teacherName"), introText = $("introText");
const startBtn = $("startBtn"), refreshBtn = $("refreshBtn"), statusLine = $("statusLine");
const pauseBtn = $("pauseBtn"), quitBtn = $("quitBtn");
const restartBtn = $("restartBtn"), backToSetupBtn = $("backToSetupBtn");
const progressEl = $("progress"), cueEl = $("cue"), curEl = $("cur"), nextEl = $("next");
const stageEl = $("stage"), bubbleTxt = $("bubbleTxt"), endText = $("endText");

document.addEventListener("DOMContentLoaded", init);

async function init() {
  loadSettings();
  bindControls();
  status("Đang tải dữ liệu...");
  try {
    await loadAllData();
    status(`Sẵn sàng. Đã tải ${allRows.length} dòng dữ liệu.`);
  } catch (e) {
    console.error("❌ Init error:", e);
    status("❌ Không thể tải dữ liệu.");
  }
}

async function loadAllData() {
  const rows = await fetchRows();
  allRows = rows.filter(r => normalizeUnitId(safeStr(getCell(r, COL.lessonName)).trim()));
  buildLessonOptions(lessonSelect, allRows);
  buildTopicOptions(topicSelect, allRows);
  buildLessonOptions(rangeStartSelect, allRows);
  buildLessonOptions(rangeEndSelect, allRows);
  if (rangeEndSelect.options.length > 0) rangeEndSelect.selectedIndex = rangeEndSelect.options.length - 1;
}

// ===== Cài đặt (nhớ lại lần sau) =====
function loadSettings() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}"); } catch (e) {}
  teacherName.value = s.name ?? "";
  introText.value = s.intro ?? DEFAULT_INTRO;
  if (s.bpm) bpmSelect.value = s.bpm;
  if (s.count != null) countSelect.value = s.count;
  if (s.music != null) musicChk.checked = s.music;
  if (s.tts != null) ttsChk.checked = s.tts;
  if (s.qa != null) qaChk.checked = s.qa;
}
function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({
      name: teacherName.value, intro: introText.value, bpm: bpmSelect.value, count: countSelect.value,
      music: musicChk.checked, tts: ttsChk.checked, qa: qaChk.checked,
    }));
  } catch (e) {}
}

function bindControls() {
  document.querySelectorAll('input[name="scopeMode"]').forEach(r => (r.onchange = updateScopeVisibility));
  updateScopeVisibility();
  startBtn.onclick = startGame;
  refreshBtn.onclick = async () => {
    clearSheetCache();
    status("Đang tải lại dữ liệu mới nhất...");
    startBtn.disabled = true;
    try { await loadAllData(); status(`Đã làm mới. ${allRows.length} dòng dữ liệu.`); }
    catch (e) { console.error(e); status("❌ Lỗi khi làm mới dữ liệu."); }
    finally { startBtn.disabled = false; }
  };
  pauseBtn.onclick = togglePause;
  quitBtn.onclick = () => { stopSong(); showSetup(); };
  restartBtn.onclick = startGame;
  backToSetupBtn.onclick = showSetup;
  musicChk.onchange = () => { if (musicBus) musicBus.gain.value = musicChk.checked ? 1 : 0; };
}

function updateScopeVisibility() {
  const mode = getScopeMode();
  lessonSelect.style.display = mode === "lesson" ? "block" : "none";
  topicSelect.style.display = mode === "topic" ? "block" : "none";
  rangeRow.style.display = mode === "range" ? "flex" : "none";
}
const getScopeMode = () => document.querySelector('input[name="scopeMode"]:checked').value;

function buildLessonOptions(selectEl, rows) {
  const seen = new Map();
  rows.forEach(r => {
    const lessonName = safeStr(getCell(r, COL.lessonName)).trim();
    const unitNum = normalizeUnitId(lessonName);
    if (unitNum && !seen.has(unitNum)) seen.set(unitNum, lessonName);
  });
  selectEl.innerHTML = [...seen.entries()].sort((a, b) => a[0] - b[0])
    .map(([u, name]) => `<option value="${u}">${escapeHTML(name)}</option>`).join("");
}
function buildTopicOptions(selectEl, rows) {
  const topics = [...new Set(rows.map(r => safeStr(getCell(r, COL.topic)).trim()).filter(Boolean))].sort();
  selectEl.innerHTML = topics.map(t => `<option value="${escapeHTML(t)}">${escapeHTML(t)}</option>`).join("");
}

// ===== Bắt đầu =====
function scopeRows() {
  const mode = getScopeMode();
  if (mode === "lesson") {
    const u = parseInt(lessonSelect.value, 10);
    return u ? allRows.filter(r => normalizeUnitId(safeStr(getCell(r, COL.lessonName))) === u) : null;
  }
  if (mode === "topic") {
    const t = topicSelect.value;
    return t ? allRows.filter(r => safeStr(getCell(r, COL.topic)).trim() === t) : null;
  }
  let a = parseInt(rangeStartSelect.value, 10), b = parseInt(rangeEndSelect.value, 10);
  if (!a || !b) return null;
  if (a > b) [a, b] = [b, a];
  return allRows.filter(r => { const u = normalizeUnitId(safeStr(getCell(r, COL.lessonName))); return u >= a && u <= b; });
}

function startGame() {
  stopSong();
  saveSettings();
  const rows = scopeRows();
  if (!rows) { status("⚠️ Vui lòng chọn phạm vi."); return; }
  const pairs = buildPairs(rows, qaChk.checked);
  if (!pairs.length) { status("📭 Không tìm thấy từ vựng trong phạm vi này."); return; }
  const n = parseInt(countSelect.value, 10);
  const picked = n ? shuffle(pairs).slice(0, n) : shuffle(pairs);
  song = buildSong(picked, parseInt(bpmSelect.value, 10));
  status("");
  showPlay();
  playSong();
}

// ===== Ghép cặp A (thầy) – B (cả lớp) =====
function buildPairs(rows, withQA) {
  const out = [], seen = new Set();
  rows.forEach(r => {
    const raw = safeStr(getCell(r, COL.vocab)).trim();
    const vocab = clean(splitTargets(raw)[0] || raw);
    if (vocab && !seen.has(vocab.toLowerCase())) {
      seen.add(vocab.toLowerCase());
      const p = pairFromVocab(vocab, safeStr(getCell(r, COL.sentence)).trim());
      if (p) out.push(p);
    }
    if (withQA) {
      const q = clean(safeStr(getCell(r, COL.question)));
      const a = clean(safeStr(getCell(r, COL.answer)));
      const key = (q + "|" + a).toLowerCase();
      if (q && a && !seen.has(key) && wc(q) <= 7 && wc(a) <= 7) { seen.add(key); out.push({ a: q, b: a, qa: true }); }
    }
  });
  return out;
}

function pairFromVocab(vocab, sentence) {
  const words = vocab.split(/\s+/).filter(Boolean);
  // Cụm 2 chữ trở lên: tách luôn cụm từ, không cần câu mẫu
  if (words.length >= 2) {
    const cut = splitPoint(words);
    return { a: words.slice(0, cut).join(" "), b: words.slice(cut).join(" ") };
  }
  // Từ đơn: ghép với câu mẫu
  const s = clean(sentence);
  if (s) {
    const toks = s.split(/\s+/);
    const i = toks.findIndex(t => sameWord(t, vocab));
    if (i > 0) {
      const a = toks.slice(0, i).join(" ");
      const rest = toks.slice(i);
      const b = (rest.length <= 4 ? rest : [toks[i]]).join(" ");
      if (wc(a) <= 6) return { a, b };
    } else if (i === 0 && toks.length > 1 && toks.length <= 6) {
      return { a: toks[0], b: toks.slice(1).join(" ") };
    }
  }
  return { a: vocab, b: vocab };   // không có câu mẫu: cả lớp nhắc lại
}

// Chỗ cắt cụm từ: chia đôi theo số âm tiết (watch | TV, play the | piano)
function splitPoint(words) {
  const syl = words.map(sylCount), total = syl.reduce((x, y) => x + y, 0);
  let acc = 0, best = 1, bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    acc += syl[i - 1];
    const d = Math.abs(acc - (total - acc));
    if (d < bestDiff) { bestDiff = d; best = i; }
  }
  return best;
}

function sameWord(tok, vocab) {
  const t = tok.toLowerCase().replace(/[^a-z']/g, ""), v = vocab.toLowerCase().replace(/[^a-z']/g, "");
  if (!t || !v) return false;
  if (t === v) return true;
  const stem = v.replace(/(e|y)$/, "");
  return stem.length >= 3 && t.startsWith(stem) && t.length - v.length <= 3;   // apples, walking, studies...
}

// ===== Dựng bài rap: dòng → nốt trên lưới móc đơn =====
// Dòng = [{ who: 't'|'c', words: [...] }]; mỗi âm tiết 1 nốt; nửa của cả lớp bắt đầu ở nửa ô nhịp kế tiếp.
function buildSong(pairs, bpm) {
  const lines = [];
  const name = teacherName.value.trim();
  const intro = introText.value.split(/\n+/).map(s => s.trim()).filter(Boolean)
    .map(s => name ? s.replace(/\{name\}/gi, name) : s.replace(/,?\s*\{name\}/gi, ""));
  intro.forEach(s => lines.push(textLine(s, "intro")));
  pairs.forEach((p, i) => {
    const tag = `${i + 1}/${pairs.length}`;
    lines.push({ kind: "call", tag, pair: p, halves: [half("t", `I say ${p.a}`, 2), half("c", `you say ${p.b}`, 2)] });
    lines.push({ kind: "chant", tag, pair: p, halves: [half("t", bang(p.a)), half("c", bang(p.b))] });
    lines.push({ kind: "chant", tag, pair: p, halves: [half("t", bang(p.a)), half("c", bang(p.b))] });
  });
  OUTRO.forEach(s => lines.push(textLine(s, "outro")));

  // Xếp nốt
  const events = [];
  let bar = 1;                         // ô 0 = đếm vào
  lines.forEach((ln, li) => {
    ln.bar = bar;
    let slot = bar * SLOTS_PER_BAR;
    ln.halves.forEach((h, hi) => {
      if (hi > 0) slot = Math.ceil((slot + 1) / 4) * 4;   // nửa sau vào đúng phách mạnh, nghỉ ít nhất 1 nốt
      h.start = slot;
      h.words.forEach((w, wi) => {
        w.slot = slot;
        events.push({ slot, line: li, half: hi, word: wi });
        slot += w.syl;
      });
    });
    ln.end = slot;
    const bars = Math.max(1, Math.ceil((slot - bar * SLOTS_PER_BAR) / SLOTS_PER_BAR));
    ln.bars = bars;
    bar += bars;
    // mỗi mục mới (sau dòng hô – đáp thứ 2) nghỉ thêm nửa ô cho thở → làm tròn lên ô kế tiếp đã đủ
  });
  return { lines, events, bars: bar + 1, slotSec: 60 / bpm / 2, bpm };
}

function textLine(s, kind) {
  const [a, b] = s.split(/\s+[–-]\s+/);
  const halves = [half("t", a.trim())];
  if (b) halves.push(half("c", b.trim()));
  return { kind, halves };
}
function half(who, text, sayWords = 0) {
  const words = text.split(/\s+/).filter(Boolean).map((t, i) => ({ text: t, syl: Math.min(3, sylCount(t)), say: i < sayWords }));
  return { who, text, words };
}
const bang = (s) => /[!?.]$/.test(s) ? s : s + "!";

// ===== Phát nhạc + chữ =====
function ensureAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    master = audioCtx.createGain(); master.gain.value = 0.9; master.connect(audioCtx.destination);
    musicBus = audioCtx.createGain(); musicBus.connect(master);
  }
  musicBus.gain.value = musicChk.checked ? 1 : 0;
  if (audioCtx.state === "suspended") audioCtx.resume();
}

function playSong() {
  ensureAudio();
  running = true; paused = false; pauseBtn.textContent = "Tạm dừng";
  curLineIdx = -1; lastSlotShown = -1;
  song.t0 = audioCtx.currentTime + 0.3;
  schedBar = 0;
  scheduleAhead();
  schedTimer = setInterval(scheduleAhead, 120);
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(frame);
}

function stopSong() {
  running = false;
  clearInterval(schedTimer); schedTimer = null;
  cancelAnimationFrame(raf);
  if (window.speechSynthesis) speechSynthesis.cancel();
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  if (musicBus) { try { musicBus.disconnect(); } catch (e) {} musicBus = audioCtx.createGain(); musicBus.connect(master); }
}

function togglePause() {
  if (!running || !audioCtx) return;
  paused = !paused;
  pauseBtn.textContent = paused ? "Tiếp tục" : "Tạm dừng";
  if (paused) { audioCtx.suspend(); if (window.speechSynthesis) speechSynthesis.cancel(); }
  else audioCtx.resume();
}

// Lên lịch nhạc trước ~0.6 giây
function scheduleAhead() {
  if (!running || !song) return;
  const barSec = song.slotSec * SLOTS_PER_BAR;
  while (schedBar < song.bars && song.t0 + schedBar * barSec < audioCtx.currentTime + 0.6) {
    scheduleBar(schedBar, song.t0 + schedBar * barSec);
    schedBar++;
  }
}

const BASS = [55.0, 55.0, 43.65, 49.0];   // A1 A1 F1 G1 – vòng hợp âm vui
function scheduleBar(b, t) {
  const s = song.slotSec, last = b === song.bars - 1;
  if (b === 0) {                          // đếm vào: 4 tiếng gõ que
    for (let i = 0; i < 4; i++) stick(t + i * 2 * s, i === 0);
    return;
  }
  if (last) { kick(t); crash(t); return; }
  // Trống: kick 1, "và" của 2, 3 · snare 2, 4 · hi-hat mỗi móc đơn
  [0, 3, 4].forEach(k => kick(t + k * s));
  [2, 6].forEach(k => snare(t + k * s));
  for (let k = 0; k < 8; k++) hat(t + k * s, k % 2 === 0 ? 0.09 : 0.05);
  const root = BASS[(b - 1) % 4];
  bass(t, root, s * 3); bass(t + 3 * s, root, s); bass(t + 4 * s, root * 1.5, s * 2); bass(t + 6 * s, root * 2, s * 2);
  // Máy đọc phần của thầy (tuỳ chọn): đọc nửa đầu của dòng bắt đầu ở ô này
  if (ttsChk.checked) {
    song.lines.forEach(ln => {
      if (ln.bar === b && ln.halves[0]) {
        const delay = Math.max(0, (t - audioCtx.currentTime) * 1000);
        setTimeout(() => { if (running && !paused) speak(ln.halves[0].text, ln.kind === "call" ? 1.05 : 1.0); }, delay);
      }
    });
  }
}

// ===== Nhạc cụ (Web Audio, không cần file) =====
function env(g, t, peak, dur) { g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); }
function kick(t) {
  const o = audioCtx.createOscillator(), g = audioCtx.createGain();
  o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
  env(g, t, 0.9, 0.28); o.connect(g).connect(musicBus); o.start(t); o.stop(t + 0.3);
}
let noiseBuf = null;
function noise() {
  if (noiseBuf) return noiseBuf;
  noiseBuf = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.4, audioCtx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}
function snare(t) {
  const n = audioCtx.createBufferSource(); n.buffer = noise();
  const f = audioCtx.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 1200;
  const g = audioCtx.createGain(); env(g, t, 0.45, 0.18);
  n.connect(f).connect(g).connect(musicBus); n.start(t); n.stop(t + 0.2);
  const o = audioCtx.createOscillator(), g2 = audioCtx.createGain(); o.frequency.value = 190;
  env(g2, t, 0.25, 0.1); o.connect(g2).connect(musicBus); o.start(t); o.stop(t + 0.12);
}
function hat(t, v) {
  const n = audioCtx.createBufferSource(); n.buffer = noise();
  const f = audioCtx.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 7000;
  const g = audioCtx.createGain(); env(g, t, v, 0.05);
  n.connect(f).connect(g).connect(musicBus); n.start(t); n.stop(t + 0.06);
}
function crash(t) {
  const n = audioCtx.createBufferSource(); n.buffer = noise();
  const f = audioCtx.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 4000;
  const g = audioCtx.createGain(); env(g, t, 0.25, 1.2);
  n.connect(f).connect(g).connect(musicBus); n.start(t); n.stop(t + 1.3);
}
function bass(t, freq, dur) {
  const o = audioCtx.createOscillator(), g = audioCtx.createGain(), f = audioCtx.createBiquadFilter();
  o.type = "sawtooth"; o.frequency.value = freq; f.type = "lowpass"; f.frequency.value = 420;
  g.gain.setValueAtTime(0.0008, t); g.gain.linearRampToValueAtTime(0.28, t + 0.02);
  g.gain.setValueAtTime(0.28, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(f).connect(g).connect(musicBus); o.start(t); o.stop(t + dur + 0.02);
}
function stick(t, accent) {   // tiếng đếm vào luôn kêu kể cả khi tắt nhạc nền
  const o = audioCtx.createOscillator(), g = audioCtx.createGain();
  o.type = "square"; o.frequency.value = accent ? 1500 : 1000;
  env(g, t, 0.25, 0.06); o.connect(g).connect(master); o.start(t); o.stop(t + 0.07);
}

// ===== Máy đọc (tuỳ chọn) =====
let enVoice = null;
function pickVoice() {
  if (enVoice || !window.speechSynthesis) return enVoice;
  const vs = speechSynthesis.getVoices();
  enVoice = vs.find(v => /en[-_]US/i.test(v.lang) && /female|samantha|zira|aria|jenny/i.test(v.name))
    || vs.find(v => /en[-_](US|GB)/i.test(v.lang)) || null;
  return enVoice;
}
function speak(text, rate) {
  if (!window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(text.replace(/[–-]/g, " "));
  u.lang = "en-US"; u.rate = rate; const v = pickVoice(); if (v) u.voice = v;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}

// ===== Vẽ chữ theo nhịp =====
function frame() {
  if (!running) return;
  raf = requestAnimationFrame(frame);
  if (paused) return;
  const pos = (audioCtx.currentTime - song.t0) / song.slotSec;   // vị trí tính bằng nốt móc đơn
  const slot = Math.floor(pos);
  stageEl.style.setProperty("--pulse", (pos % 2) < 0.35 ? "1.06" : "1");

  if (slot < SLOTS_PER_BAR) {                   // đếm vào
    progressEl.textContent = "Ready?";
    if (slot >= 0) cueEl.textContent = String(Math.floor(slot / 2) + 1);
    if (curLineIdx !== 0) { renderLine(0); curLineIdx = 0; }
    return;
  }
  // dòng hiện tại = dòng cuối có ô bắt đầu <= ô hiện tại
  const bar = Math.floor(slot / SLOTS_PER_BAR);
  let li = 0;
  for (let i = 0; i < song.lines.length; i++) if (song.lines[i].bar <= bar) li = i;
  if (li !== curLineIdx) { renderLine(li); curLineIdx = li; }
  if (slot !== lastSlotShown) { lastSlotShown = slot; highlight(li, slot); }
  if (bar >= song.bars - 1 && pos > song.bars * SLOTS_PER_BAR - 2) finish();
}

function renderLine(li) {
  const ln = song.lines[li], nx = song.lines[li + 1];
  cueEl.textContent = "";
  curEl.innerHTML = lineHTML(ln, li);
  nextEl.innerHTML = nx ? lineHTML(nx, li + 1) : "";
  const p = ln.pair;
  if (ln.kind === "intro") { progressEl.textContent = "Intro"; bubbleTxt.textContent = "Listen to me!"; }
  else if (ln.kind === "outro") { progressEl.textContent = "🎉"; bubbleTxt.textContent = "Great job!"; }
  else {
    progressEl.textContent = ln.tag;
    bubbleTxt.innerHTML = `I say “${escapeHTML(p.a)}” – you say “${escapeHTML(p.b)}”`;
  }
}

function lineHTML(ln, li) {
  return ln.halves.map((h, hi) => {
    const who = h.who === "t" ? "Thầy" : "Cả lớp";
    const ws = h.words.map((w, wi) => `<span class="w${w.say ? " say" : ""}" data-l="${li}" data-h="${hi}" data-w="${wi}">${escapeHTML(w.text)}</span>`).join(" ");
    return `${hi ? '<span class="dash">–</span>' : ""}<span class="half ${h.who}"><span class="who">${who}</span>${ws}</span>`;
  }).join("");
}

function highlight(li, slot) {
  const ln = song.lines[li];
  curEl.querySelectorAll(".w").forEach(el => {
    const w = ln.halves[+el.dataset.h].words[+el.dataset.w];
    el.classList.toggle("on", slot >= w.slot && slot < w.slot + w.syl);
    el.classList.toggle("done", slot >= w.slot + w.syl);
  });
}

function finish() {
  stopSong();
  const n = song.lines.filter(l => l.kind === "call").length;
  endText.textContent = `Cả lớp đã rap xong ${n} câu. Giỏi lắm!`;
  playArea.style.display = "none";
  endArea.style.display = "block";
}

// ===== Điều hướng =====
function showSetup() { setupArea.style.display = "block"; playArea.style.display = "none"; endArea.style.display = "none"; }
function showPlay() { setupArea.style.display = "none"; playArea.style.display = "block"; endArea.style.display = "none"; }

// ===== Sheet fetch + cache (giống beat.js) =====
async function fetchRows() {
  const cached = readCache(SHEET_CACHE_KEY, SHEET_CACHE_TIME_KEY);
  if (cached.hit) return cached.value;
  const res = await fetch(SHEET_URL, { cache: "no-store" });
  const data = await res.json();
  const rows = data.rows || data;
  writeCache(SHEET_CACHE_KEY, SHEET_CACHE_TIME_KEY, rows);
  return rows;
}
function readCache(key, timeKey) {
  try {
    const raw = localStorage.getItem(key);
    const t = parseInt(localStorage.getItem(timeKey) || "0", 10);
    if (raw === null || Date.now() - t > SHEET_CACHE_TTL_MS) return { hit: false };
    return { hit: true, value: JSON.parse(raw).v };
  } catch (e) { return { hit: false }; }
}
function writeCache(key, timeKey, value) {
  try { localStorage.setItem(key, JSON.stringify({ v: value })); localStorage.setItem(timeKey, Date.now().toString()); }
  catch (e) { console.warn("⚠️ Không thể lưu cache:", e); }
}
function clearSheetCache() {
  [SHEET_CACHE_KEY, SHEET_CACHE_TIME_KEY, MAXCODE_CACHE_KEY, MAXCODE_CACHE_TIME_KEY].forEach(k => localStorage.removeItem(k));
}
function getCell(r, idx) { return r && r.c ? (r.c[idx] ? r.c[idx].v : null) : (r ? r[idx] : null); }

// ===== Tiện ích =====
function normalizeUnitId(unitStr) {
  if (!unitStr) return 0;
  const parts = unitStr.toString().trim().split("-");
  if (parts.length < 3) return 0;
  const [c, l, p] = parts.slice(0, 3).map(x => parseInt(x, 10));
  if ([c, l, p].some(Number.isNaN)) return 0;
  return c * 1000 + l * 10 + p;
}
function splitTargets(raw) { return (raw || "").split(/[,/;|]/).map(t => t.trim()).filter(Boolean); }
function clean(s) { return safeStr(s).replace(/\s+/g, " ").replace(/^[\s"'“”]+|[\s"'“”]+$/g, "").replace(/[.]+$/, "").trim(); }
const wc = (s) => s.split(/\s+/).filter(Boolean).length;
function sylCount(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 1;
  if (/^[A-Z]{2,}$/.test(word.replace(/[^A-Za-z]/g, ""))) return w.length;          // TV, DVD: đọc từng chữ
  let n = (w.match(/[aeiouy]+/g) || []).length;
  if (n > 1 && /[^aeiouy]e$/.test(w) && !/[^aeiouy]le$/.test(w)) n--;               // e câm cuối từ
  if (n > 1 && /[^aeiouy]ed$/.test(w) && !/[td]ed$/.test(w)) n--;                     // played, liked
  return Math.max(1, n);
}
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const safeStr = (v) => (v == null ? "" : String(v));
const escapeHTML = (s) => String(s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
const status = (msg) => { statusLine.textContent = msg || ""; };
