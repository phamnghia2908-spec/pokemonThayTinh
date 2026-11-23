// Bắt bóng từ vựng tương tác webcam (MediaPipe Pose). Dùng chung global-config.js (SHEET_URL), imagecache2.js (imageCache),
// fighting-data.js (FIGHT_DATA) và fighting-battle.js (PokeFoe).
// Kiến trúc: mỗi "làn" (Lane) là 1 khu chơi có đội, điểm, câu hỏi, bóng/quái vật/Pokémon riêng.
// 1 đội/lượt = 1 làn toàn màn hình; 2 đội cùng lúc = 2 làn, mỗi làn nửa màn.
const APP_VERSION = "fighting-v2";
console.log("fighting", APP_VERSION);
(function installErrorBanner() {
  const show = msg => {
    let b = document.getElementById("errBanner");
    if (!b) {
      b = document.createElement("div"); b.id = "errBanner";
      b.style.cssText = "position:fixed;left:0;right:0;bottom:0;z-index:999;background:#7f1d1d;color:#fff;font:13px/1.4 monospace;padding:8px 12px;max-height:30vh;overflow:auto;white-space:pre-wrap;";
      document.body.appendChild(b);
    }
    b.textContent = "⚠️ LỖI JS: " + msg;
  };
  window.addEventListener("error", e => show(`${e.message} @ ${(e.filename || "").split("/").pop()}:${e.lineno}`));
  window.addEventListener("unhandledrejection", e => show("Promise: " + (e.reason && (e.reason.message || e.reason))));
})();

const COL = { lessonName: 1, vocab: 2, topic: 6, meaning: 24 };
const LOWER_BOUND_UNIT = 3011;
const SHEET_CACHE_KEY = "multiple_sheet_rows", SHEET_CACHE_TIME_KEY = "multiple_sheet_rows_time";
const SHEET_CACHE_TTL_MS = 30 * 60 * 1000;
const QUESTION_PLACEHOLDER_IMG = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="300" height="300"%3E%3Crect width="300" height="300" fill="%23f0f0f0"/%3E%3C/svg%3E';
const QUIZ_TYPES = ["en2vi", "vi2en", "img2en"];

const MP_VERSION = "0.10.14";
const MP_BUNDLE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/vision_bundle.mjs`;
const MP_WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/wasm`;
const MP_MODEL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

const COLORS = ["#2f7bf0", "#ef3b5d", "#2fb36b", "#f59e0b"];
const LETTERS = ["A", "B", "C", "D"];
const NORMAL_COLORS = ["#a78bfa", "#38bdf8", "#fb7185", "#4ade80", "#fbbf24", "#f472b6"];
const ANSWER_TIMEOUT = 8;   // giây tối đa để chọn đáp án
const FEEDBACK_SEC = 1.8;
const ZONE_NAMES = ["Đầu", "Ngực", "Bụng", "Chân"];

// ===== State =====
let boundedRows = [], unboundedRows = [];
let questions = [], qIndex = 0;          // bộ câu hỏi chung (1 đội / thi đua)
let cfg = {};
let teams = [], groups = [], gIdx = 0;   // groups = các nhóm đội chơi cùng 1 lượt
let lanes = [];
let running = false, paused = false, turnTime = 0;
let W = 1280, H = 720, SC = 1;
let poseLandmarker = null, poseLoading = null, stream = null, rafId = null, lastVideoTime = -1, lastTs = 0, camSeq = 0;
let mouseHand = null, voiceOn = true, quizToken = 0;
const cool = {}, handPrev = {};
let panels = [];

const $ = id => document.getElementById(id);
const setupArea = $("setupArea"), quizArea = $("quizArea"), resultArea = $("resultArea");
const lessonSelect = $("lessonSelect"), topicSelect = $("topicSelect");
const rangeRow = $("rangeRow"), rangeStartSelect = $("rangeStartSelect"), rangeEndSelect = $("rangeEndSelect");
const camVideo = $("camVideo"), gameCanvas = $("gameCanvas"), camMsg = $("camMsg"), gestureLabel = $("gestureLabel"), stage = $("stage");
const gctx = gameCanvas.getContext("2d");
const statusLine = $("statusLine");

// ===== Lane =====
class Lane {
  constructor(idx, team, L, single) {
    this.idx = idx; this.team = team; this.L = L; this.single = single;
    this.frameHands = []; this.hands = []; this.foe = null; this.panel = null; this.noBody = false;
    this.reset();
  }
  reset() {
    this.phase = "play";            // play | reading | answer | feedback | dead
    this.balls = []; this.spots = []; this.pops = [];
    this.mon = { t: 0, hit: 0, shake: 0, dx: 0 };
    this.spawnT = 0.6; this.qT = 0; this.readLeft = 0; this.ansT = 0; this.fbT = 0;
    this.curQ = null; this.correctIdx = -1; this.locked = false; this.dead = false;
    this.lives = cfg.lives || 0; this.turnScore = 0; this.deck = null; this.qi = 0;
    this.frameHands = []; this.hands = [];
  }
  addScore(n) { teams[this.team].score = Math.max(0, teams[this.team].score + n); this.turnScore += n; renderTeams(); }
  loseLife() {
    if (!cfg.lives || this.dead) return;
    this.lives--; sfx("bad");
    if (this.lives <= 0) {
      this.dead = true; this.phase = "dead"; this.balls = []; this.spots = [];
      if (this.foe) this.foe.clearAttacks();
      if (cfg.layout === "separate" && this.panel) this.panel.el.style.display = "none";
    }
  }
  pickAnswer(i) { finishQuestion(this, i); }
}

// ===== Init =====
document.addEventListener("DOMContentLoaded", init);
async function init() {
  document.title += " [" + APP_VERSION + "]";
  if ("speechSynthesis" in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  const nums = Array.from({ length: 10 }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join("");
  $("ballsMin").innerHTML = nums; $("ballsMax").innerHTML = nums;
  $("ballsMin").value = "1"; $("ballsMax").value = "2";
  gameCanvas.width = W; gameCanvas.height = H;
  populatePoke();
  bindControls();
  refreshCameras();
  status("Đang tải dữ liệu...");
  try { await loadAllData(); status(`Sẵn sàng. Đã tải ${boundedRows.length} dòng dữ liệu. (${APP_VERSION})`); }
  catch (e) { console.error(e); status("❌ Không thể tải dữ liệu."); }
  loadPose().catch(e => console.warn("⚠️ Chưa tải được model Pose:", e));
}

function populatePoke() {
  const opt = FIGHT_DATA.lines.map(l => `<option value="${l.id}">${l.emoji} ${escapeHTML(l.stages.map(s => s.name).join(" → "))}</option>`).join("");
  $("pokeLineA").innerHTML = opt;
  $("pokeLineB").innerHTML = `<option value="same">Giống đội trái</option>` + opt;
  $("pokeSpeed").innerHTML = Object.entries(FIGHT_DATA.speeds).map(([k, v]) => `<option value="${k}"${k === "normal" ? " selected" : ""}>${v.name}</option>`).join("");
  const fillStages = () => {
    const line = FIGHT_DATA.lineById($("pokeLineA").value);
    $("pokeStage").innerHTML = line.stages.map((s, i) => `<option value="${i}">${i + 1}. ${escapeHTML(s.name)}</option>`).join("");
  };
  $("pokeLineA").onchange = fillStages; fillStages();
}

async function loadAllData() {
  const rows = await fetchRows();
  unboundedRows = filterByUnitRange(rows, null);
  boundedRows = unboundedRows;
  buildLessonOptions(lessonSelect, boundedRows);
  buildTopicOptions(topicSelect, boundedRows);
  buildLessonOptions(rangeStartSelect, unboundedRows);
  buildLessonOptions(rangeEndSelect, unboundedRows);
  if (rangeEndSelect.options.length > 0) rangeEndSelect.selectedIndex = rangeEndSelect.options.length - 1;
}

function bindControls() {
  document.querySelectorAll('input[name="scopeMode"]').forEach(r => { r.onchange = updateScopeVisibility; });
  updateScopeVisibility();
  $("modeSelect").onchange = updateModeVisibility; updateModeVisibility();
  $("teamCountSelect").onchange = () => {
    if ($("teamCountSelect").value === "2" && $("layoutSelect").value === "solo") $("layoutSelect").value = "compete";
  };
  $("startBtn").onclick = startGame;
  $("refreshBtn").onclick = async () => {
    [SHEET_CACHE_KEY, SHEET_CACHE_TIME_KEY].forEach(k => localStorage.removeItem(k));
    status("Đang tải lại dữ liệu mới nhất...");
    try { await loadAllData(); status(`Đã làm mới. ${boundedRows.length} dòng dữ liệu.`); }
    catch (e) { status("❌ Lỗi khi làm mới dữ liệu."); }
  };
  $("quitBtn").onclick = () => { if (confirm("Kết thúc hẳn và xem bảng xếp hạng?")) finishAll(); };
  $("pauseBtn").onclick = togglePause;
  $("nextTeamBtn").onclick = () => { if (running) endTurn(false); };
  $("turnBtn").onclick = startTurn;
  $("restartBtn").onclick = startGame;
  $("backToSetupBtn").onclick = showSetup;
  $("speakBtn").onclick = () => { const l = lanes.find(x => x.curQ); if (l) { stopSpeech(); speakQuestion(l.curQ, true); } };
  $("camPermBtn").onclick = async () => {
    if (noMediaDevices()) { status("⚠️ Cần mở bằng https:// hoặc http://localhost (không dùng file://)."); return; }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      s.getTracks().forEach(t => t.stop());
      await refreshCameras();
      status(`📷 Tìm thấy ${$("camSelect").options.length - 1} webcam.`);
    } catch (e) { status(`⚠️ Chưa mở được webcam: ${e.name || ""} ${e.message || ""}`); }
  };
  gameCanvas.addEventListener("pointermove", e => { mouseHand = canvasPos(e); });
  gameCanvas.addEventListener("pointerleave", () => { mouseHand = null; });
  gameCanvas.addEventListener("click", e => { // chế độ debug: căn điểm yếu
    if (!FIGHT_DATA.debug) return;
    const p = canvasPos(e);
    lanes.forEach(l => { if (l.foe && inRect(p, l.L)) l.foe.calibrate(p.x, p.y, e.shiftKey); });
  });
  addEventListener("keydown", e => {
    if (e.key.toLowerCase() === "d" && !/INPUT|SELECT|TEXTAREA/.test((e.target.tagName || ""))) FIGHT_DATA.debug = !FIGHT_DATA.debug;
  });
}
function canvasPos(e) { const r = gameCanvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; }
const inRect = (p, L) => p.x >= L.x && p.x <= L.x + L.w && p.y >= L.y && p.y <= L.y + L.h;

function updateScopeVisibility() {
  const m = getScopeMode();
  lessonSelect.style.display = m === "lesson" ? "block" : "none";
  topicSelect.style.display = m === "topic" ? "block" : "none";
  rangeRow.style.display = m === "range" ? "flex" : "none";
}
function updateModeVisibility() { $("pokeOpts").style.display = $("modeSelect").value === "pokemon" ? "block" : "none"; }
const getScopeMode = () => document.querySelector('input[name="scopeMode"]:checked').value;
const getQuizMode = () => document.querySelector('input[name="quizMode"]:checked').value;

function buildLessonOptions(selectEl, rows) {
  const seen = new Map();
  rows.forEach(r => {
    const name = safeStr(getCell(r, COL.lessonName)).trim();
    const u = normalizeUnitId(name);
    if (u && !seen.has(u)) seen.set(u, name);
  });
  selectEl.innerHTML = [...seen.entries()].sort((a, b) => a[0] - b[0]).map(([u, n]) => `<option value="${u}">${escapeHTML(n)}</option>`).join("");
}
function buildTopicOptions(selectEl, rows) {
  const topics = [...new Set(rows.map(r => safeStr(getCell(r, COL.topic)).trim()).filter(Boolean))].sort();
  selectEl.innerHTML = topics.map(t => `<option value="${escapeHTML(t)}">${escapeHTML(t)}</option>`).join("");
}

// ===== Bắt đầu game =====
async function startGame() {
  const scopeMode = getScopeMode(), quizMode = getQuizMode();
  const mode = $("modeSelect").value;
  cfg = {
    mode,
    layout: $("layoutSelect").value,                 // solo | compete | separate
    ballsMin: Math.min(parseInt($("ballsMin").value, 10), parseInt($("ballsMax").value, 10)),
    ballsMax: Math.max(parseInt($("ballsMin").value, 10), parseInt($("ballsMax").value, 10)),
    sens: parseInt($("sensSelect").value, 10),
    players: parseInt($("playersSelect").value, 10),
    speed: parseInt($("speedSelect").value, 10),
    dir: $("dirSelect").value,
    qInt: parseInt($("qIntSelect").value, 10),
    readSec: parseInt($("readSelect").value, 10),
    turnSec: parseInt($("turnSelect").value, 10),
    penalty: parseInt($("penaltySelect").value, 10),
    lives: mode === "pokemon" ? parseInt($("livesSelect").value, 10) : 0,
    wrongLose: $("wrongLose").checked,
    poke: {
      lineA: $("pokeLineA").value, lineB: $("pokeLineB").value,
      stage: parseInt($("pokeStage").value, 10) || 0, evolve: $("pokeEvolve").value === "1",
      skill: $("pokeSkill").value, speed: $("pokeSpeed").value, ramp: $("pokeRamp").value === "1"
    }
  };
  cfg.split = cfg.layout !== "solo";
  voiceOn = $("voiceToggle").checked;
  quizToken++; stopSpeech(); audioCtx(); pickVoice();
  try { if ("speechSynthesis" in window) speechSynthesis.speak(new SpeechSynthesisUtterance("")); } catch (e) { /* mở khoá TTS */ }

  let scopeRows;
  if (unboundedRows.length === 0) { status("📭 Chưa có dữ liệu để làm bài."); return; }
  if (scopeMode === "lesson") {
    const u = parseInt(lessonSelect.value, 10);
    scopeRows = boundedRows.filter(r => normalizeUnitId(safeStr(getCell(r, COL.lessonName))) === u);
  } else if (scopeMode === "topic") {
    scopeRows = boundedRows.filter(r => safeStr(getCell(r, COL.topic)).trim() === topicSelect.value);
  } else {
    let s = parseInt(rangeStartSelect.value, 10), e = parseInt(rangeEndSelect.value, 10);
    if (s > e) [s, e] = [e, s];
    scopeRows = unboundedRows.filter(r => { const u = normalizeUnitId(safeStr(getCell(r, COL.lessonName))); return u >= s && u <= e; });
  }
  const scopeItems = buildUniqueItems(scopeRows);
  if (scopeItems.length < 1) { status("📭 Không tìm thấy từ vựng phù hợp trong phạm vi này."); return; }
  cfg.scopeItems = scopeItems; cfg.globalItems = buildUniqueItems(unboundedRows); cfg.quizMode = quizMode;
  questions = buildQuizQuestions(); qIndex = 0;

  // đội + nhóm chơi cùng lúc
  const n = parseInt($("teamCountSelect").value, 10);
  const names = $("teamNames").value.split(",").map(s => s.trim()).filter(Boolean);
  teams = Array.from({ length: n }, (_, i) => ({ name: n === 1 ? "Điểm" : (names[i] || `Đội ${i + 1}`), score: 0 }));
  groups = []; const step = cfg.split ? 2 : 1;
  for (let i = 0; i < n; i += step) groups.push(teams.slice(i, i + step).map((_, k) => i + k));
  gIdx = 0;
  $("nextTeamBtn").style.display = n > 1 ? "" : "none";

  setupArea.style.display = "none"; resultArea.style.display = "none"; quizArea.style.display = "block";
  running = false; paused = false;
  Object.keys(handPrev).forEach(k => delete handPrev[k]);
  startCamera();
  showTurnOverlay();
  cancelAnimationFrame(rafId); lastTs = performance.now();
  rafId = requestAnimationFrame(loop);
}

function buildUniqueItems(rows) {
  const map = new Map();
  rows.forEach(r => {
    const vocab = safeStr(getCell(r, COL.vocab)).trim(), meaning = safeStr(getCell(r, COL.meaning)).trim();
    if (!vocab || !meaning) return;
    const first = splitTargets(vocab)[0] || vocab;
    if (!map.has(first)) map.set(first, { vocab: first, meaning });
  });
  return [...map.values()];
}
function buildQuizQuestions() {
  const list = cfg.scopeItems.map(item => {
    const qType = cfg.quizMode === "mixed" ? pickRandom(QUIZ_TYPES) : cfg.quizMode;
    const field = qType === "en2vi" ? "meaning" : "vocab";
    let type = "text", promptText = "", promptImageVocab = null, correct;
    if (qType === "en2vi") { promptText = item.vocab; correct = item.meaning; }
    else if (qType === "vi2en") { promptText = item.meaning; correct = item.vocab; }
    else { type = "image"; promptImageVocab = item.vocab; correct = item.vocab; }
    const options = buildOptions(correct, field);
    return {
      type, promptText, promptImageVocab, correct, options,
      qLang: qType === "en2vi" ? "en-US" : qType === "vi2en" ? "vi-VN" : null,
      aLang: qType === "en2vi" ? "vi-VN" : "en-US"
    };
  });
  return shuffleInPlace(list);
}
function buildOptions(correct, field) {
  const need = 3;
  const uniq = items => [...new Set(items.map(i => i[field]).filter(v => v && v !== correct))];
  let d = shuffleInPlace(uniq(cfg.scopeItems)).slice(0, need);
  if (d.length < need) d = d.concat(shuffleInPlace(uniq(cfg.globalItems).filter(v => !d.includes(v))).slice(0, need - d.length));
  return shuffleInPlace([correct, ...d]);
}
// l = null: bộ câu hỏi chung; l = lane: bộ riêng của làn (chế độ "câu hỏi riêng")
function nextQuestion(l) {
  if (l) {
    if (!l.deck || l.qi >= l.deck.length) { l.deck = buildQuizQuestions(); l.qi = 0; }
    return l.deck[l.qi++];
  }
  if (qIndex >= questions.length) { questions = buildQuizQuestions(); qIndex = 0; }
  return questions[qIndex++];
}

// ===== Làn / lượt / đội =====
function setupLanes(group) {
  lanes.forEach(l => l.foe && l.foe.destroy());
  const two = group.length === 2;
  lanes = group.map((ti, i) => new Lane(i, ti, two ? { x: i * W / 2, y: 0, w: W / 2, h: H } : { x: 0, y: 0, w: W, h: H }, !two));
  stage.classList.toggle("split", two);
  if (cfg.mode === "pokemon") {
    lanes.forEach(l => {
      const p = cfg.poke;
      const lineId = l.idx === 1 && p.lineB !== "same" ? p.lineB : p.lineA;
      const line = FIGHT_DATA.lineById(lineId);
      l.foe = new PokeFoe(l, stage, { line, stage: Math.min(p.stage, line.stages.length - 1), evolve: p.evolve, skill: p.skill, speed: p.speed, ramp: p.ramp, sens: cfg.sens });
    });
  }
  buildPanels(two);
}
function mkPanel(cls) {
  const el = document.createElement("div");
  el.className = "lpanel " + cls;
  el.innerHTML = `<div class="qcount"></div><img class="qimg" alt=""><div class="qtext"></div><div class="chips"></div>`;
  stage.appendChild(el);
  return { el, count: el.querySelector(".qcount"), img: el.querySelector(".qimg"), text: el.querySelector(".qtext"), chips: el.querySelector(".chips"), q: null };
}
function buildPanels(two) {
  stage.querySelectorAll(".lpanel").forEach(e => e.remove());
  panels = (two && cfg.layout === "separate") ? [mkPanel("half l"), mkPanel("half r")] : [mkPanel("wide")];
  lanes.forEach(l => { l.panel = panels.length === 2 ? panels[l.idx] : panels[0]; });
}
const hidePanels = () => panels.forEach(p => { p.el.style.display = "none"; p.q = null; });

function renderTeams() {
  const on = groups[gIdx] || [];
  $("teamsBar").innerHTML = teams.map((t, i) => `<div class="team ${on.includes(i) ? "on" : ""}">${escapeHTML(t.name)}: ${t.score}</div>`).join("");
}
function modeHint() {
  if (cfg.mode === "pokemon") return "Đấm nhanh vào đòn của Pokémon, đánh trúng điểm yếu để được nhiều điểm.";
  return cfg.mode === "fight" ? "Đấm nhanh vào các điểm sáng trên quái vật." : "Dùng tay chạm vào bóng.";
}
function showTurnOverlay(msg) {
  const g = groups[gIdx], solo = teams.length === 1;
  setupLanes(g);
  $("turnTitle").textContent = solo ? "Sẵn sàng chưa?" : `${g.map(i => teams[i].name).join(" vs ")} chuẩn bị!`;
  $("turnMsg").textContent = msg || (cfg.turnSec ? `Thời gian: ${cfg.turnSec} giây. ${modeHint()}` : "Không giới hạn thời gian. Bấm \"Dừng lượt\" khi muốn đổi đội.");
  $("turnBtn").textContent = "▶ Bắt đầu lượt";
  $("turnOverlay").style.display = "flex";
  hidePanels();
  running = false; paused = false;
  $("pauseBtn").textContent = "⏸ Tạm dừng";
  renderTeams(); updateTimer();
}
function startTurn() {
  audioCtx();
  $("turnOverlay").style.display = "none";
  turnTime = 0;
  lanes.forEach(l => { l.reset(); if (l.foe) l.foe.reset(); });
  if (cfg.layout === "separate" && lanes[1]) lanes[1].qT = cfg.qInt / 2; // lệch nhịp để giọng đọc không đè nhau
  hidePanels();
  running = true; paused = false;
  gestureLabel.textContent = "🙌 " + modeHint();
  quizToken++;
}
function endTurn(timeUp, noLives) {
  if (!running) return;
  running = false; quizToken++; stopSpeech(); hidePanels();
  lanes.forEach(l => { l.balls = []; l.curQ = null; l.foe && l.foe.clearAttacks(); });
  if (teams.length === 1) { finishAll(); return; }
  sfx("win"); fireworks(4);
  const summary = lanes.map(l => `${teams[l.team].name}: +${l.turnScore} (tổng ${teams[l.team].score})`).join("\n");
  gIdx = (gIdx + 1) % groups.length;
  const next = groups[gIdx].map(i => teams[i].name).join(" vs ");
  showTurnOverlay(`${timeUp ? "Hết giờ! " : noLives ? "Hết tim! " : ""}\n${summary}\nLượt tiếp theo: ${next}`);
  speak(next, "vi-VN");
}
function togglePause() {
  if (!running) return;
  paused = !paused;
  $("pauseBtn").textContent = paused ? "▶ Tiếp tục" : "⏸ Tạm dừng";
  gestureLabel.textContent = paused ? "⏸ Đang tạm dừng" : "🙌 " + modeHint();
  if (paused) stopSpeech();
}
function finishAll() {
  running = false; quizToken++; stopSpeech(); cancelAnimationFrame(rafId); stopCamera(); hidePanels();
  lanes.forEach(l => l.foe && l.foe.destroy()); lanes = [];
  quizArea.style.display = "none"; resultArea.style.display = "block";
  const sorted = [...teams].sort((a, b) => b.score - a.score);
  $("board").innerHTML = sorted.map((t, i) => `<div><span>${["🥇", "🥈", "🥉"][i] || (i + 1) + "."} ${escapeHTML(t.name)}</span><span>${t.score}</span></div>`).join("");
  sfx("win"); fireworks(10); showCheer(sorted[0].score > 0 ? "Congratulations!" : "Good try!", true);
}
function showSetup() {
  running = false; quizToken++; stopSpeech(); cancelAnimationFrame(rafId); stopCamera(); hidePanels();
  lanes.forEach(l => l.foe && l.foe.destroy()); lanes = [];
  setupArea.style.display = "block"; quizArea.style.display = "none"; resultArea.style.display = "none";
}
function updateTimer() {
  $("timerText").textContent = !running && turnTime === 0 ? "" : cfg.turnSec ? `⏱ ${Math.max(0, Math.ceil(cfg.turnSec - turnTime))}s` : `⏱ ${Math.floor(turnTime)}s`;
}
function say(text) { if (!cfg.split) gestureLabel.textContent = text; }

// ===== Vòng lặp game =====
function loop(ts) {
  rafId = requestAnimationFrame(loop);
  const dt = Math.min(0.05, (ts - lastTs) / 1000); lastTs = ts;
  detectHands(ts);
  if (running && !paused) update(dt);
  draw();
}

// Đổi landmark MediaPipe sang toạ độ logic (video object-fit: cover, lật gương)
function mapPose(lm) {
  const vw = camVideo.videoWidth || W, vh = camVideo.videoHeight || H, k = Math.max(W / vw, H / vh);
  const pts = lm.map(p => ({ x: W - (p.x * vw * k - (vw * k - W) / 2), y: p.y * vh * k - (vh * k - H) / 2, v: p.visibility == null ? 1 : p.visibility }));
  const a = pts[11], b = pts[12];
  pts.cx = (a && b && a.v > 0.3 && b.v > 0.3) ? (a.x + b.x) / 2 : pts.reduce((s, p) => s + p.x, 0) / pts.length;
  pts.sw = a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  return pts;
}

function detectHands(ts) {
  if (poseLandmarker && lanes.length && camVideo.readyState >= 2 && camVideo.currentTime !== lastVideoTime) {
    lastVideoTime = camVideo.currentTime;
    try {
      const res = poseLandmarker.detectForVideo(camVideo, ts);
      const poses = (res.landmarks || []).map(mapPose);
      const per = lanes.map(() => []);
      if (lanes.length === 1) per[0] = cfg.mode === "pokemon" ? poses.sort((a, b) => b.sw - a.sw).slice(0, 1) : poses;
      else if (poses.length) {                                   // 2 làn: người bên trái -> làn 0, bên phải -> làn 1
        poses.sort((a, b) => a.cx - b.cx);
        if (poses.length === 1) per[poses[0].cx < W / 2 ? 0 : 1].push(poses[0]);
        else { per[0].push(poses[0]); per[1].push(poses[poses.length - 1]); }
      }
      lanes.forEach((l, i) => feedLane(l, per[i], ts));
    } catch (e) { console.warn(e); }
  }
  lanes.forEach(l => {
    l.hands = l.frameHands;
    if (mouseHand && inRect(mouseHand, l.L)) l.hands = l.hands.concat([trackHand(l.idx * 1000 + 999, mouseHand.x, mouseHand.y, ts)]);
  });
}
function feedLane(l, poses, ts) {
  if (l.foe) { if (poses[0]) l.foe.feedPose(poses[0], ts); else l.foe.noPose(); l.frameHands = []; return; }
  const idxs = (cfg.sens || 3) <= 2 ? [15, 16] : [15, 16, 19, 20]; // độ nhạy thấp: chỉ dùng cổ tay
  const hs = [];
  poses.forEach((P, pi) => idxs.forEach(i => {
    const p = P[i];
    if (p && p.v > 0.4) hs.push(trackHand(l.idx * 1000 + pi * 100 + i, p.x, p.y, ts));
  }));
  l.frameHands = hs;
}

// Tốc độ tay (px/giây) = "cú đấm" của chế độ quái vật. Độ nhạy càng cao thì vung nhẹ cũng tính.
const punchThr = () => [1400, 1000, 700, 450, 250][(cfg.sens || 3) - 1];
function trackHand(id, x, y, ts) {
  const p = handPrev[id];
  let v = 0;
  if (p && ts > p.t && ts - p.t < 250) v = Math.max(Math.hypot(x - p.x, y - p.y) / ((ts - p.t) / 1000), p.v * 0.7);
  handPrev[id] = { x, y, t: ts, v };
  return { x, y, id, v };
}
function handR() { return [6, 14, 24, 34, 46][(cfg.sens || 3) - 1] * SC; }

// ===== Cập nhật =====
function update(dt) {
  turnTime += dt;
  updateTimer();
  if (cfg.turnSec && turnTime >= cfg.turnSec) { endTurn(true); return; }
  lanes.forEach(l => updateLane(l, dt));
  if (cfg.lives > 0 && lanes.every(l => l.dead)) endTurn(false, true);
}

function updateLane(l, dt) {
  l.pops.forEach(p => { p.life -= dt; p.y -= 40 * dt; });
  l.pops = l.pops.filter(p => p.life > 0);
  if (l.dead) { if (l.foe) { l.foe.mode = "wait"; l.foe.update(dt); } return; }
  const comp = cfg.layout === "compete";

  if (l.phase === "play") {
    if (!l.foe) {
      l.spawnT -= dt;
      if (l.spawnT <= 0) {
        const n = cfg.ballsMin + Math.floor(Math.random() * (cfg.ballsMax - cfg.ballsMin + 1));
        for (let i = 0; i < n; i++) cfg.mode === "fight" ? spawnSpot(l) : spawnNormal(l);
        l.spawnT = 1.5 + Math.random() * 0.8;
      }
    }
    l.qT += dt;
    if (l.qT >= cfg.qInt && (!comp || l === lanes.find(x => !x.dead))) startQuestion(l);
  } else if (l.phase === "reading") {
    l.readLeft -= dt;
    l.panel.count.textContent = `⏳ ${Math.max(1, Math.ceil(l.readLeft))}`;
    if (l.readLeft <= 0) startAnswer(l);
  } else if (l.phase === "answer") {
    l.ansT += dt;
    l.panel.count.textContent = l.locked ? "🔒 Chờ bên kia..." : cfg.mode === "pokemon" ? "🥊 Đấm đòn có màu đáp án đúng!" : cfg.mode === "fight" ? "🥊 Đấm đúng vùng!" : "🎯 Bắt bóng đúng màu!";
    const live = comp ? lanes.filter(x => !x.dead && !x.locked && x.foe) : [];
    const foeDone = comp ? live.length > 0 && live.every(x => x.foe.ansDone())
                         : (l.foe && !l.locked && l.foe.ansDone());
    if (l.ansT >= ANSWER_TIMEOUT || foeDone) finishQuestion(l, null);
  } else if (l.phase === "feedback") {
    l.fbT -= dt;
    if (l.fbT <= 0) {
      l.phase = "play"; l.qT = 0; l.spawnT = 0.5; l.curQ = null; l.locked = false;
      if (l.panel) { l.panel.el.style.display = "none"; l.panel.q = null; }
    }
  }

  if (cfg.mode === "fight") fightUpdate(l, dt);

  if (l.foe) {                                       // chế độ Pokémon: foe tự lo đòn, điểm, mất tim
    l.foe.mode = l.phase === "play" ? "play" : l.phase === "answer" ? "answer" : "wait";
    l.foe.update(dt);
    return;
  }

  // bóng
  const L = l.L;
  for (const b of l.balls) {
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.type === "ans") {
      if (b.x < L.x + b.r && b.vx < 0 || b.x > L.x + L.w - b.r && b.vx > 0) b.vx *= -1;
      if (b.y < L.y + b.r && b.vy < 0 || b.y > L.y + L.h - b.r && b.vy > 0) b.vy *= -1;
    }
  }
  l.balls = l.balls.filter(b => b.type === "ans" || (b.x > L.x - b.r * 3 && b.x < L.x + L.w + b.r * 3 && b.y > L.y - b.r * 3 && b.y < L.y + L.h + b.r * 3));

  const hr = handR();
  for (const b of [...l.balls]) {
    if (l.hands.some(h => Math.hypot(h.x - b.x, h.y - b.y) < b.r + hr)) {
      if (b.type === "normal") {
        l.balls.splice(l.balls.indexOf(b), 1);
        l.addScore(1); l.pops.push({ x: b.x, y: b.y, text: "+1", life: 0.8, color: "#fff" }); tone(740, 0, 0.08, "sine", 0.1);
      } else if (l.phase === "answer" && !l.locked) { finishQuestion(l, b.idx); break; }
    }
  }
}

// ===== Chế độ quái vật canvas =====
function MB(l) { const f = l.single ? 0.38 : 0.64, w = l.L.w * f; return { x: l.L.x + (l.L.w - w) / 2, y: l.L.y + l.L.h * 0.06, w, h: l.L.h * 0.9 }; }
function spawnSpot(l) {
  if (l.spots.length >= 12) return;
  const m = MB(l), life = 720 / cfg.speed;
  for (let k = 0; k < 12; k++) {
    const rx = m.w * (0.2 + Math.random() * 0.6), ry = m.h * (0.05 + Math.random() * 0.9);
    if (l.spots.every(s => Math.hypot(s.rx - rx, s.ry - ry) > 90 * SC)) { l.spots.push({ rx, ry, r: 34 * SC, life, max: life }); break; }
  }
}
function fightUpdate(l, dt) {
  const mon = l.mon;
  mon.t += dt; mon.hit = Math.max(0, mon.hit - dt * 3); mon.shake = Math.max(0, mon.shake - dt * 1.5);
  const target = l.phase === "play" ? Math.sin(mon.t * 1.3) * l.L.w * 0.035 : 0;
  mon.dx += (target - mon.dx) * Math.min(1, dt * 6);
  l.spots.forEach(s => { s.life -= dt; });
  l.spots = l.spots.filter(s => s.life > 0);
  const m = MB(l), now = performance.now(), thr = punchThr();
  for (const h of l.hands) {
    if (h.v < thr || (cool[h.id] || 0) > now) continue;
    if (l.phase === "play") {
      const s = l.spots.find(s => Math.hypot(h.x - (m.x + s.rx + mon.dx), h.y - (m.y + s.ry)) < s.r + handR());
      if (s) {
        l.spots.splice(l.spots.indexOf(s), 1); cool[h.id] = now + 300;
        l.addScore(1); mon.hit = 1; tone(220, 0, 0.1, "square", 0.12);
        l.pops.push({ x: m.x + s.rx + mon.dx, y: m.y + s.ry, text: "+1", life: 0.8, color: "#fff" });
      }
    } else if (l.phase === "answer" && !l.locked && h.x > m.x && h.x < m.x + m.w && h.y > m.y && h.y < m.y + m.h) {
      cool[h.id] = now + 300;
      finishQuestion(l, Math.min(3, Math.floor((h.y - m.y) / (m.h / 4))));
      break;
    }
  }
}

function spawnNormal(l) {
  const L = l.L, r = (26 + Math.random() * 12) * SC, sp = cfg.speed * SC * (0.85 + Math.random() * 0.3);
  const color = pickRandom(NORMAL_COLORS);
  let x, y, vx, vy;
  if (cfg.dir === "down") {
    x = L.x + r + Math.random() * (L.w - 2 * r); y = L.y - r; vx = (Math.random() - 0.5) * 30 * SC; vy = sp;
  } else {
    const side = Math.floor(Math.random() * 3); // 0 trên, 1 trái, 2 phải
    const tx = L.x + L.w * (0.2 + Math.random() * 0.6), ty = L.y + L.h * (0.3 + Math.random() * 0.5);
    if (side === 0) { x = L.x + Math.random() * L.w; y = L.y - r; }
    else if (side === 1) { x = L.x - r; y = L.y + Math.random() * L.h * 0.6; }
    else { x = L.x + L.w + r; y = L.y + Math.random() * L.h * 0.6; }
    const d = Math.hypot(tx - x, ty - y) || 1;
    vx = (tx - x) / d * sp; vy = (ty - y) / d * sp;
  }
  l.balls.push({ type: "normal", x, y, vx, vy, r, color });
}

// ===== Câu hỏi =====
function startQuestion(l) {
  const comp = cfg.layout === "compete";
  const q = nextQuestion(cfg.layout === "separate" ? l : null);
  const group = comp ? lanes.filter(x => !x.dead) : [l];
  group.forEach(x => beginQuestion(x, q));
  speakQuestion(q);
  say("📖 Đọc câu hỏi và ghi nhớ màu của đáp án");
}
function beginQuestion(x, q) {
  x.curQ = q; x.correctIdx = q.options.indexOf(q.correct);
  x.phase = "reading"; x.readLeft = cfg.readSec; x.locked = false;
  x.balls = []; x.spots = []; x.mon.dx = 0;
  if (x.foe) x.foe.clearAttacks();
  if (x.panel.q !== q) renderPanel(x.panel, q);
}
async function renderPanel(p, q) {
  p.q = q; p.el.style.display = "block"; p.count.textContent = "";
  p.chips.innerHTML = q.options.map((o, i) => `<div class="chip" style="background:${COLORS[i]}"><i>${LETTERS[i]}</i>${escapeHTML(o)}</div>`).join("");
  if (q.type === "image") {
    p.text.style.display = "none"; p.img.style.display = "inline-block"; p.img.src = QUESTION_PLACEHOLDER_IMG;
    try {
      const data = await imageCache.getImage(q.promptImageVocab);
      if (data && p.q === q) p.img.src = data.url;
    } catch (e) { console.error("❌ Lỗi load ảnh:", e); }
  } else {
    p.img.style.display = "none"; p.text.style.display = "block"; p.text.textContent = q.promptText;
  }
}

function startAnswer(l) {
  l.phase = "answer"; l.ansT = 0; l.balls = []; l.spots = [];
  if (l.foe) { l.foe.spawnAnswers(); say("🥊 Đấm vào đòn có màu của đáp án đúng!"); return; }
  if (cfg.mode === "fight") { say("🥊 Đấm vào vùng cơ thể có màu của đáp án đúng!"); return; }
  const L = l.L, r = 44 * SC, sp = cfg.speed * SC * 0.8;
  const starts = [ // 4 hướng khác nhau: trên, dưới, trái, phải
    () => [L.x + L.w * (0.25 + Math.random() * 0.5), L.y + r + 4], () => [L.x + L.w * (0.25 + Math.random() * 0.5), L.y + L.h - r - 4],
    () => [L.x + r + 4, L.y + L.h * (0.3 + Math.random() * 0.4)], () => [L.x + L.w - r - 4, L.y + L.h * (0.3 + Math.random() * 0.4)]
  ];
  shuffleInPlace(starts);
  for (let i = 0; i < 4; i++) {
    const [x, y] = starts[i]();
    const tx = L.x + L.w * (0.25 + Math.random() * 0.5), ty = L.y + L.h * (0.3 + Math.random() * 0.4);
    const d = Math.hypot(tx - x, ty - y) || 1;
    l.balls.push({ type: "ans", idx: i, x, y, vx: (tx - x) / d * sp, vy: (ty - y) / d * sp, r, color: COLORS[i] });
  }
  say("🎯 Bắt quả bóng cùng màu với đáp án đúng!");
}

function markChip(l, i, cls) { const c = l.panel && l.panel.chips.children[i]; if (c) c.classList.add(cls); }
function penalize(l, idx) {
  if (idx != null && cfg.penalty) l.addScore(-cfg.penalty);
  if (cfg.lives > 0 && cfg.wrongLose) l.loseLife();
}

function finishQuestion(l, idx) {
  if (l.phase !== "answer") return;
  if (cfg.layout === "compete" && idx != null && idx !== l.correctIdx) {
    // thi đua: chọn sai thì bị khoá, bên kia vẫn được trả lời tiếp
    l.locked = true; l.balls = []; l.spots = []; l.foe && l.foe.clearAttacks();
    markChip(l, idx, "wrong"); sfx("bad"); penalize(l, idx);
    l.pops.push({ x: l.L.x + l.L.w / 2, y: l.L.y + l.L.h * 0.5, text: "❌ Sai rồi!", life: 1.2, color: "#fca5a5" });
    if (lanes.some(x => !x.dead && !x.locked)) return;
    settle(l, null, true);                           // cả hai đều sai
    return;
  }
  settle(l, idx, false);
}

function settle(l, idx, quiet) {
  const comp = cfg.layout === "compete";
  const group = comp ? lanes.filter(x => !x.dead) : [l];
  const ok = idx != null && idx === l.correctIdx;
  group.forEach(x => { x.phase = "feedback"; x.fbT = FEEDBACK_SEC; x.balls = []; x.spots = []; x.foe && x.foe.clearAttacks(); });
  l.mon.hit = 1; l.mon.shake = ok ? 0 : 1;
  markChip(l, l.correctIdx, "correct");
  const q = l.curQ, cheerText = pickRandom(ok ? CHEERS_RIGHT : CHEERS_WRONG);
  if (ok) {
    l.addScore(10); fireworks(4); sfx("ok");
    l.pops.push({ x: l.L.x + l.L.w / 2, y: l.L.y + l.L.h * 0.45, text: "✅ +10", life: 1.4, color: "#bbf7d0" });
    say(comp ? `✅ ${teams[l.team].name} nhanh nhất! +10` : "✅ Chính xác! +10");
  } else {
    if (!quiet) {
      if (idx != null) { markChip(l, idx, "wrong"); penalize(l, idx); }
      else group.forEach(x => { if (!x.locked && cfg.lives > 0 && cfg.wrongLose) x.loseLife(); });
      sfx("bad");
    }
    say(idx == null ? "⌛ Hết giờ!" : "❌ Chưa đúng");
  }
  showCheer(cheerText, ok);
  const token = quizToken;
  (async () => {
    await speak(cheerText, "en-US");
    if (token !== quizToken) return;
    await speak(q.correct, q.aLang);
  })();
}

// ===== Vẽ =====
function mixHex(hex, a) {
  const n = parseInt(hex.slice(1), 16), c = k => Math.round(((n >> k) & 255) * (1 - a) + 255 * a);
  return `rgb(${c(16)},${c(8)},${c(0)})`;
}
// Quái vật canvas: đầu = vùng A, ngực = B, bụng = C, chân = D.
function drawMonster(m, hit, hand) {
  const g = gctx, f = hit * 0.6, c = hex => mixHex(hex, f), q = m.h / 4, cx = m.x + m.w / 2;
  const el = (x, y, rx, ry, col, rot = 0, lw = 5) => {
    g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    g.fillStyle = c(col); g.fill(); g.lineWidth = lw; g.strokeStyle = "rgba(30,10,60,.75)"; g.stroke();
  };
  el(cx - m.w * 0.2, m.y + q * 3.45, m.w * 0.15, q * 0.5, "#6d28d9");
  el(cx + m.w * 0.2, m.y + q * 3.45, m.w * 0.15, q * 0.5, "#6d28d9");
  el(cx - m.w * 0.23, m.y + q * 3.85, m.w * 0.2, q * 0.16, "#4c1d95");
  el(cx + m.w * 0.23, m.y + q * 3.85, m.w * 0.2, q * 0.16, "#4c1d95");
  el(cx - m.w * 0.5, m.y + q * 1.7, m.w * 0.1, q * 0.55, "#7c3aed", 0.25);
  el(cx + m.w * 0.5, m.y + q * 1.7, m.w * 0.1, q * 0.55, "#7c3aed", -0.25);
  el(cx, m.y + q * 2.0, m.w * 0.46, q * 1.12, "#7c3aed");
  el(cx, m.y + q * 2.5, m.w * 0.32, q * 0.55, "#c4b5fd");
  el(cx, m.y + q * 2.5, m.w * 0.03, q * 0.04, "#7c3aed", 0, 3);
  [-1, 1].forEach(s => {
    g.beginPath(); g.moveTo(cx + s * m.w * 0.1, m.y + q * 0.2); g.lineTo(cx + s * m.w * 0.3, m.y); g.lineTo(cx + s * m.w * 0.22, m.y + q * 0.3); g.closePath();
    g.fillStyle = c("#fde68a"); g.fill(); g.lineWidth = 5; g.strokeStyle = "rgba(30,10,60,.75)"; g.stroke();
  });
  el(cx, m.y + q * 0.5, m.w * 0.33, q * 0.48, "#8b5cf6");
  const lk = hand ? Math.max(-1, Math.min(1, (hand.x - cx) / (W * 0.3))) : 0;
  [-1, 1].forEach(s => {
    el(cx + s * m.w * 0.13, m.y + q * 0.42, m.w * 0.07, q * 0.17, "#ffffff", 0, 4);
    el(cx + s * m.w * 0.13 + lk * m.w * 0.025, m.y + q * 0.43, m.w * 0.03, q * 0.09, "#111827", 0, 1);
    g.beginPath(); g.moveTo(cx + s * m.w * 0.21, m.y + q * 0.2); g.lineTo(cx + s * m.w * 0.05, m.y + q * 0.3);
    g.lineWidth = 7; g.strokeStyle = "rgba(30,10,60,.85)"; g.stroke();
  });
  el(cx, m.y + q * 0.78, m.w * 0.17, q * 0.12, "#3b0764", 0, 4);
  g.fillStyle = c("#ffffff");
  [-1.5, -0.5, 0.5, 1.5].forEach(i => g.fillRect(cx + i * m.w * 0.07 - m.w * 0.02, m.y + q * 0.68, m.w * 0.04, q * 0.1));
}

function drawFight(l) {
  const g = gctx, m = MB(l), mon = l.mon, dx = mon.dx + Math.sin(performance.now() * 0.05) * mon.shake * 18;
  g.save(); g.translate(dx, 0);
  drawMonster(m, mon.hit, l.hands[0]);
  g.restore();
  if (l.curQ && l.phase !== "play" && l.phase !== "dead") {
    const q = m.h / 4;
    for (let i = 0; i < 4; i++) {
      const fb = l.phase === "feedback";
      g.globalAlpha = fb ? (i === l.correctIdx ? 0.8 : 0.12) : 0.42;
      g.fillStyle = COLORS[i]; g.fillRect(m.x, m.y + i * q + 3, m.w, q - 6);
      g.globalAlpha = 1;
      g.fillStyle = "#fff"; g.font = `800 ${(l.single ? 28 : 22) * SC}px Segoe UI, Arial`; g.textAlign = "left"; g.textBaseline = "middle";
      g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 6;
      g.fillText(`${LETTERS[i]} · ${ZONE_NAMES[i]}`, m.x + 12, m.y + i * q + 26 * SC); g.shadowBlur = 0;
    }
  }
  if (l.phase === "play") {
    for (const s of l.spots) {
      const x = m.x + s.rx + mon.dx, y = m.y + s.ry, f = s.life / s.max, R = s.r * 1.7 * (1 + Math.sin(performance.now() * 0.012) * 0.08);
      const gr = g.createRadialGradient(x, y, 2, x, y, R);
      gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(253,224,71,.9)"); gr.addColorStop(1, "rgba(253,224,71,0)");
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(x, y, s.r * (0.9 + f * 0.6), 0, Math.PI * 2); g.lineWidth = 5 * SC; g.strokeStyle = "#ef4444"; g.stroke();
    }
  }
}

function drawLane(l) {
  const g = gctx, L = l.L;
  g.save(); g.beginPath(); g.rect(L.x, L.y, L.w, L.h); g.clip();
  if (cfg.mode === "fight") drawFight(l);
  if (l.foe) l.foe.draw(g);
  for (const b of l.balls) {
    const gr = g.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.1, b.x, b.y, b.r);
    gr.addColorStop(0, "#fff"); gr.addColorStop(0.25, b.color); gr.addColorStop(1, b.color);
    g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI * 2); g.fillStyle = gr; g.fill();
    g.lineWidth = b.type === "ans" ? 6 * SC : 3 * SC; g.strokeStyle = "rgba(255,255,255,.9)"; g.stroke();
    if (b.type === "ans") {
      g.fillStyle = "#fff"; g.font = `800 ${b.r * 0.9}px Segoe UI, Arial`; g.textAlign = "center"; g.textBaseline = "middle";
      g.shadowColor = "rgba(0,0,0,.5)"; g.shadowBlur = 6; g.fillText(LETTERS[b.idx], b.x, b.y + 2); g.shadowBlur = 0;
    }
  }
  for (const p of l.pops) {
    g.globalAlpha = Math.min(1, p.life * 2); g.fillStyle = p.color;
    g.font = `900 ${34 * SC}px Segoe UI, Arial`; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillText(p.text, p.x, p.y); g.globalAlpha = 1;
  }
  if (!l.foe) for (const h of l.hands) { // con trỏ bàn tay
    g.beginPath(); g.arc(h.x, h.y, Math.max(handR(), 8 * SC), 0, Math.PI * 2);
    g.fillStyle = "rgba(253,224,71,.35)"; g.fill(); g.lineWidth = 4 * SC; g.strokeStyle = (cfg.mode === "fight" && h.v > punchThr()) ? "#ef4444" : "#fde047"; g.stroke();
  }
  drawLaneHud(l);
  g.restore();
}

function drawLaneHud(l) {
  const g = gctx, L = l.L, t = teams[l.team];
  g.textBaseline = "alphabetic";
  if (cfg.split) {                                   // tên đội + điểm ở đáy làn
    g.font = "800 26px Segoe UI, Arial"; g.textAlign = "center";
    g.lineWidth = 6; g.strokeStyle = "rgba(0,0,0,.6)"; g.strokeText(`${t.name}: ${t.score}`, L.x + L.w / 2, L.y + L.h - 14);
    g.fillStyle = "#fff"; g.fillText(`${t.name}: ${t.score}`, L.x + L.w / 2, L.y + L.h - 14);
  }
  if (cfg.lives > 0) {                               // tim
    g.font = "26px Segoe UI, Arial"; g.textAlign = "left";
    const lost = Math.max(0, cfg.lives - l.lives);
    const full = "♥".repeat(Math.max(0, l.lives)), gone = "♥".repeat(lost);
    g.fillStyle = "#ff4d5e"; g.fillText(full, L.x + 12, L.y + L.h - 14);
    g.fillStyle = "rgba(255,255,255,.25)"; g.fillText(gone, L.x + 12 + g.measureText(full).width, L.y + L.h - 14);
  }
  if (l.locked) { g.font = "700 22px Segoe UI, Arial"; g.textAlign = "center"; g.fillStyle = "#fca5a5"; g.fillText("🔒 Đã chọn sai", L.x + L.w / 2, L.y + L.h - 48); }
  if (l.noBody && running && l.foe) { g.font = "700 20px Segoe UI, Arial"; g.textAlign = "center"; g.fillStyle = "#fde68a"; g.fillText("Đưa khuỷu tay → bàn tay vào khung hình", L.x + L.w / 2, L.y + L.h * 0.5); }
  if (l.dead) {
    g.fillStyle = "rgba(0,0,0,.55)"; g.fillRect(L.x, L.y, L.w, L.h);
    g.fillStyle = "#fff"; g.font = "900 90px Segoe UI, Arial"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("KO", L.x + L.w / 2, L.y + L.h / 2);
  }
}

function draw() {
  gctx.clearRect(0, 0, W, H);
  lanes.forEach(drawLane);
}

// ===== Giọng đọc & âm thanh =====
const CHEERS_RIGHT = ["Great!", "Excellent!", "Awesome!", "Perfect!", "Well done!", "Fantastic!", "Amazing!", "Super!"];
const CHEERS_WRONG = ["Good try!", "Don't give up!", "Almost!", "Keep going!"];
function pickRandom(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
let enVoice = null;
function pickVoice() {
  if (!("speechSynthesis" in window)) return;
  const vs = speechSynthesis.getVoices();
  enVoice = vs.find(v => /en[-_]US/i.test(v.lang) && /Google|Samantha|Zira|Aria|Jenny|Female/i.test(v.name)) || vs.find(v => /en[-_]US/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null;
}
let curVI = null, ttsChain = Promise.resolve(), ttsEpoch = 0;
function stopSpeech() {
  ttsEpoch++; ttsChain = Promise.resolve();
  try { if (curVI) { curVI.stop(); curVI = null; } } catch (e) { /* bỏ qua */ }
  try { if ("speechSynthesis" in window) speechSynthesis.cancel(); } catch (e) { /* bỏ qua */ }
}
function speakEN(text, rate = 0.85) {
  return new Promise(resolve => {
    if (!("speechSynthesis" in window) || !text) return resolve();
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "en-US"; u.rate = rate; if (enVoice) u.voice = enVoice;
      let done = false;
      const fin = () => { if (done) return; done = true; clearTimeout(t); resolve(); };
      const t = setTimeout(fin, Math.max(text.length * 140 / rate, 3500));
      u.onend = fin; u.onerror = fin;
      speechSynthesis.speak(u);
    } catch (e) { resolve(); }
  });
}
const VI_TTS_BASE = "https://googlevoice-tinh.onrender.com";
const viCache = new Map();
let actx = null;
function audioCtx() {
  if (!actx) { const C = window.AudioContext || window.webkitAudioContext; if (C) actx = new C(); }
  if (actx && actx.state === "suspended") actx.resume();
  return actx;
}
async function speakVI(text, speed = 0.9) {
  if (!text) return;
  try {
    const key = `${speed}|${text}`;
    let buf = viCache.get(key);
    if (!buf) {
      const ctrl = new AbortController(), to = setTimeout(() => ctrl.abort(), 6000);
      let res;
      try { res = await fetch(`${VI_TTS_BASE}/tts?q=${encodeURIComponent(text)}&speed=${speed}&lang=vi-VN&voice=`, { signal: ctrl.signal }); }
      finally { clearTimeout(to); }
      if (!res.ok) throw new Error("tts");
      buf = await audioCtx().decodeAudioData(await res.arrayBuffer());
      viCache.set(key, buf);
    }
    await new Promise(resolve => {
      const src = audioCtx().createBufferSource();
      src.buffer = buf; src.connect(audioCtx().destination); src.onended = resolve; curVI = src; src.start();
    });
  } catch (e) {
    if (!("speechSynthesis" in window)) return;
    await new Promise(resolve => {
      try {
        const u = new SpeechSynthesisUtterance(text); u.lang = "vi-VN"; u.rate = 0.9;
        const t = setTimeout(resolve, 4000); u.onend = u.onerror = () => { clearTimeout(t); resolve(); };
        speechSynthesis.speak(u);
      } catch (e2) { resolve(); }
    });
  }
}
// Hàng đợi: 2 làn không đọc đè lên nhau; stopSpeech() huỷ các mục đang chờ.
function speak(text, lang) {
  if (!voiceOn || !text || !lang) return Promise.resolve();
  const ep = ttsEpoch;
  const p = ttsChain.then(() => ep !== ttsEpoch ? null : (String(lang).toLowerCase().startsWith("vi") ? speakVI(text) : speakEN(text)));
  ttsChain = p.catch(() => { /* bỏ qua */ });
  return p;
}
function speakQuestion(q, force) {
  if (q.type === "text") speak(q.promptText, q.qLang);
  else if (force) speak(q.promptImageVocab, "en-US");
}
function tone(freq, t0, dur, type = "sine", vol = 0.16) {
  const c = audioCtx(); if (!c || !voiceOn) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.value = freq;
  const t = c.currentTime + t0;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
}
function sfx(name) {
  if (!voiceOn) return;
  try {
    if (name === "ok") { tone(659, 0, 0.12); tone(880, 0.1, 0.2); }
    else if (name === "bad") { tone(260, 0, 0.16, "triangle", 0.12); tone(200, 0.12, 0.2, "triangle", 0.1); }
    else if (name === "win") [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.12, 0.3));
  } catch (e) { /* bỏ qua */ }
}

// ===== Lời khen + pháo hoa =====
let cheerTimer = null;
function showCheer(text, good) {
  const el = $("cheer");
  el.textContent = text; el.className = good ? "correct" : "wrong";
  void el.offsetWidth; el.classList.add("show");
  clearTimeout(cheerTimer); cheerTimer = setTimeout(() => { el.className = ""; }, 1600);
}
const fx = { canvas: null, ctx: null, parts: [], running: false };
function burst(x, y) {
  const hue = Math.random() * 360;
  for (let i = 0; i < 80; i++) {
    const a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 6;
    fx.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, decay: 0.008 + Math.random() * 0.012, hue: hue + Math.random() * 50 - 25, size: 2 + Math.random() * 2 });
  }
  if (!fx.running) {
    fx.canvas = fx.canvas || $("fxCanvas");
    fx.canvas.width = innerWidth; fx.canvas.height = innerHeight;
    fx.ctx = fx.canvas.getContext("2d"); fx.running = true; requestAnimationFrame(fxLoop);
  }
}
function fireworks(n) { for (let i = 0; i < n; i++) setTimeout(() => burst(innerWidth * (0.1 + Math.random() * 0.8), innerHeight * (0.1 + Math.random() * 0.5)), i * 260); }
function fxLoop() {
  const { ctx, canvas } = fx;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  fx.parts = fx.parts.filter(p => p.life > 0);
  fx.parts.forEach(p => {
    p.x += p.vx; p.y += p.vy; p.vx *= 0.985; p.vy = p.vy * 0.985 + 0.08; p.life -= p.decay;
    ctx.beginPath(); ctx.fillStyle = `hsla(${p.hue},100%,60%,${Math.max(p.life, 0)})`; ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  });
  if (fx.parts.length) requestAnimationFrame(fxLoop); else { fx.running = false; ctx.clearRect(0, 0, canvas.width, canvas.height); }
}

// ===== Webcam + MediaPipe =====
function loadPose() {
  if (poseLandmarker) return Promise.resolve(poseLandmarker);
  if (poseLoading) return poseLoading;
  poseLoading = (async () => {
    const mp = await import(MP_BUNDLE);
    const fileset = await mp.FilesetResolver.forVisionTasks(MP_WASM);
    const opts = delegate => ({ baseOptions: { modelAssetPath: MP_MODEL, delegate }, runningMode: "VIDEO", numPoses: 1 });
    try { poseLandmarker = await mp.PoseLandmarker.createFromOptions(fileset, opts("GPU")); }
    catch (e) { console.warn("GPU lỗi, chuyển sang CPU", e); poseLandmarker = await mp.PoseLandmarker.createFromOptions(fileset, opts("CPU")); }
    return poseLandmarker;
  })();
  poseLoading.catch(() => { poseLoading = null; });
  return poseLoading;
}

const CAM_KEY = "fighting_camId";
let camDevices = [];
const noMediaDevices = () => !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia;
function camRank(label) {
  if (/obs|virtual|droidcam|snap camera|manycam|epoccam|iriun|nvidia broadcast/i.test(label)) return 2;
  if (/integrated|built-?in|internal|facetime|laptop|truevision|ir camera|infrared|windows hello/i.test(label) || !label) return 1;
  return 0;
}
async function refreshCameras() {
  const sel = $("camSelect");
  if (noMediaDevices()) { sel.innerHTML = `<option value="">Webcam bị chặn (cần https/localhost)</option>`; return; }
  try {
    camDevices = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === "videoinput");
    const saved = sel.value || localStorage.getItem(CAM_KEY) || "auto";
    sel.innerHTML = `<option value="auto">Tự động (ưu tiên webcam rời)</option>` +
      camDevices.map((d, i) => `<option value="${escapeHTML(d.deviceId)}">${escapeHTML(d.label || "Webcam " + (i + 1))}</option>`).join("");
    sel.value = [...sel.options].some(o => o.value === saved) ? saved : "auto";
    sel.onchange = () => localStorage.setItem(CAM_KEY, sel.value);
  } catch (e) { console.warn("⚠️ Không liệt kê được webcam:", e); }
}

async function startCamera() {
  const seq = ++camSeq;
  stopCamera();
  camMsg.style.display = "flex";
  if (noMediaDevices()) { camMsg.textContent = "⚠️ Trình duyệt chặn webcam. Hãy mở bằng https:// hoặc http://localhost. Bạn vẫn chơi được bằng chuột."; return; }
  camMsg.textContent = "Đang bật webcam...";
  const gum = id => navigator.mediaDevices.getUserMedia({
    video: id ? { width: { ideal: 1280 }, height: { ideal: 720 }, deviceId: { exact: id } } : { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" }, audio: false
  });
  try {
    const pick = $("camSelect").value || "auto";
    let order = [pick];
    if (pick === "auto") {
      await refreshCameras();
      order = camDevices.map((d, i) => ({ id: d.deviceId, r: camRank(d.label), i })).sort((a, b) => a.r - b.r || a.i - b.i).map(x => x.id).filter(Boolean);
      if (!order.length) order = [""];
    }
    let s = null, lastErr = null;
    for (const id of order) {
      try { s = await gum(id); break; } catch (e) { lastErr = e; if (e.name === "NotAllowedError") break; }
    }
    if (!s && lastErr && lastErr.name !== "NotAllowedError") s = await gum("");
    if (!s) throw lastErr || new Error("Không mở được webcam");
    if (seq !== camSeq) { s.getTracks().forEach(t => t.stop()); return; }
    stream = s; camVideo.srcObject = s; await camVideo.play();
    refreshCameras();
    camMsg.textContent = "Đang tải mô hình nhận diện...";
    await loadPose();
    if (seq !== camSeq) return;
    const np = cfg.split ? 2 : cfg.mode === "pokemon" ? 1 : (cfg.players || 1);
    try { await poseLandmarker.setOptions({ numPoses: np }); } catch (e) { console.warn("setOptions lỗi:", e); }
    camMsg.style.display = "none";
  } catch (e) {
    if (seq !== camSeq) return;
    console.error("❌ Webcam/Pose lỗi:", e);
    camMsg.style.display = "flex";
    camMsg.textContent = `⚠️ Không bật được webcam (${e.name || ""}). Kiểm tra quyền camera / ứng dụng khác đang dùng webcam. Bạn vẫn chơi được bằng chuột.`;
  }
}
function stopCamera() {
  if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
  camVideo.srcObject = null; lanes.forEach(l => { l.frameHands = []; });
}

// ===== Fetch + cache =====
async function fetchRows() {
  try {
    const raw = localStorage.getItem(SHEET_CACHE_KEY), t = parseInt(localStorage.getItem(SHEET_CACHE_TIME_KEY) || "0", 10);
    if (raw !== null && Date.now() - t <= SHEET_CACHE_TTL_MS) return JSON.parse(raw).v;
  } catch (e) { /* bỏ qua */ }
  const res = await fetch(SHEET_URL, { cache: "no-store" });
  const data = await res.json();
  const rows = data.rows || data;
  try { localStorage.setItem(SHEET_CACHE_KEY, JSON.stringify({ v: rows })); localStorage.setItem(SHEET_CACHE_TIME_KEY, Date.now().toString()); }
  catch (e) { console.warn("⚠️ Không thể lưu cache:", e); }
  return rows;
}
function getCell(r, idx) { return r && r.c ? (r.c[idx] ? r.c[idx].v : null) : (r ? r[idx] : null); }
function filterByUnitRange(rows, maxCode) {
  return rows.filter(r => {
    const u = normalizeUnitId(safeStr(getCell(r, COL.lessonName)).trim());
    return u && u >= LOWER_BOUND_UNIT && (maxCode ? u <= maxCode : true);
  });
}

// ===== Utilities =====
function normalizeUnitId(s) {
  if (!s) return 0;
  const p = s.toString().trim().split("-");
  if (p.length < 3) return 0;
  const c = parseInt(p[0], 10), l = parseInt(p[1], 10), q = parseInt(p[2], 10);
  return [c, l, q].some(Number.isNaN) ? 0 : c * 1000 + l * 10 + q;
}
function splitTargets(raw) { return (raw || "").split(/[,/;|]/).map(t => t.trim()).filter(Boolean); }
function shuffleInPlace(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function safeStr(v) { return v == null ? "" : String(v); }
function escapeHTML(s) { return String(s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]); }
function status(msg) { statusLine.textContent = msg || ""; }