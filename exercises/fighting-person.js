// Chiến đấu người que, góc nhìn thứ nhất. Đối thủ nhắm 2 điểm (ĐẦU, NGỰC) trên người bạn; bạn đỡ bằng tay, đánh vào 2 điểm của đối thủ.
const APP_VERSION = "fighting-person-v2";
console.log("fighting-person", APP_VERSION);
(function installErrorBanner() {
  const show = msg => {
    let b = document.getElementById("errBanner");
    if (!b) { b = document.createElement("div"); b.id = "errBanner"; b.style.cssText = "position:fixed;left:0;right:0;bottom:0;z-index:999;background:#7f1d1d;color:#fff;font:13px/1.4 monospace;padding:8px 12px;max-height:30vh;overflow:auto;white-space:pre-wrap;"; document.body.appendChild(b); }
    b.textContent = "⚠️ LỖI JS: " + msg;
  };
  window.addEventListener("error", e => show(`${e.message} @ ${(e.filename || "").split("/").pop()}:${e.lineno}`));
  window.addEventListener("unhandledrejection", e => show("Promise: " + (e.reason && (e.reason.message || e.reason))));
})();

const MP_VERSION = "0.10.14";
const MP_BUNDLE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/vision_bundle.mjs`;
const MP_WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/wasm`;
const MP_MODEL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

const W = 1280, H = 720;
const $ = id => document.getElementById(id);
const cv = $("cv"), g = cv.getContext("2d"), vid = $("camVideo"), camMsg = $("camMsg");
cv.width = W; cv.height = H;

// ===== State =====
let pose = null, poseLoading = null, stream = null, rafId = null, lastVT = -1, lastTs = 0, camSeq = 0, lastDet = 0;
let cfg = {}, running = false, paused = false, tAll = 0;
let pHP = 100, combo = 0, comboT = 0, kos = 0, hitsDone = 0, shake = 0, flashRed = 0, sparks = [], pops = [], lastAction = "—";

const IDX = { nose: 0, ls: 11, rs: 12, le: 13, re: 14, lw: 15, rw: 16, lh: 23, rh: 24 };
const LABELS = { nose: "Đầu", ls: "Vai T", rs: "Vai P", le: "Khuỷu T", re: "Khuỷu P", lw: "Tay T", rw: "Tay P", lh: "Hông T", rh: "Hông P" };
const JCOL = { nose: "#fde047", ls: "#22d3ee", le: "#22d3ee", lw: "#22d3ee", rs: "#f472b6", re: "#f472b6", rw: "#f472b6", lh: "#a3e635", rh: "#fb923c" };
const BONES = [["ls", "rs", "#e5e7eb"], ["ls", "lh", "#e5e7eb"], ["rs", "rh", "#e5e7eb"], ["lh", "rh", "#e5e7eb"], ["ls", "le", "#22d3ee"], ["le", "lw", "#22d3ee"], ["rs", "re", "#f472b6"], ["re", "rw", "#f472b6"]];
const sm = {};
const spd = { lw: 0, rw: 0 }, cd = { lw: 0, rw: 0 };
const P = { seen: false, lastSeen: 0, sw: 120, T: 190, ext: { l: 0, r: 0 }, reach: { l: 0, r: 0 }, zv: { l: 0, r: 0 } };

const vis = k => sm[k] && sm[k].vis > 0.4;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const rand = (a, b) => a + Math.random() * (b - a);
const pickRandom = a => a[Math.floor(Math.random() * a.length)];
function segDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

// ===== Khởi động =====
document.addEventListener("DOMContentLoaded", async () => {
  refreshCameras();
  $("camPermBtn").onclick = async () => {
    if (noMedia()) { status("⚠️ Cần mở bằng https:// hoặc http://localhost."); return; }
    try { const s = await navigator.mediaDevices.getUserMedia({ video: true }); s.getTracks().forEach(t => t.stop()); await refreshCameras(); status("📷 Đã cập nhật danh sách webcam."); }
    catch (e) { status(`⚠️ Chưa mở được webcam: ${e.name || ""} ${e.message || ""}`); }
  };
  $("startBtn").onclick = startGame; $("againBtn").onclick = startGame; $("quitBtn").onclick = quit;
  $("pauseBtn").onclick = () => { paused = !paused; $("pauseBtn").textContent = paused ? "▶ Tiếp tục" : "⏸ Tạm dừng"; };
  $("recalBtn").onclick = () => { tAll = 0; pop(W / 2, 120, "Đứng thẳng để hiệu chỉnh", "#fff"); };
  $("showCam").onchange = () => { vid.style.opacity = $("showCam").checked ? ".55" : "0"; };
  try { await loadPose(); status("Sẵn sàng. Bấm Bắt đầu."); } catch (e) { status("⚠️ Không tải được mô hình nhận diện (kiểm tra mạng)."); }
  setInterval(updateDebug, 120);
});
function status(t) { $("status").textContent = t || ""; }

function loadPose() {
  if (pose) return Promise.resolve(pose);
  if (poseLoading) return poseLoading;
  poseLoading = (async () => {
    const mp = await import(MP_BUNDLE);
    const fs = await mp.FilesetResolver.forVisionTasks(MP_WASM);
    const o = d => ({ baseOptions: { modelAssetPath: MP_MODEL, delegate: d }, runningMode: "VIDEO", numPoses: 1 });
    try { pose = await mp.PoseLandmarker.createFromOptions(fs, o("GPU")); }
    catch (e) { console.warn("GPU lỗi, dùng CPU", e); pose = await mp.PoseLandmarker.createFromOptions(fs, o("CPU")); }
    return pose;
  })();
  poseLoading.catch(() => { poseLoading = null; });
  return poseLoading;
}

// ===== Webcam =====
const noMedia = () => !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia;
let camDevices = [];
function camRank(l) {
  if (/obs|virtual|droidcam|snap camera|manycam|epoccam|iriun|nvidia broadcast/i.test(l)) return 2;
  if (/integrated|built-?in|internal|facetime|laptop|truevision|ir camera|infrared|windows hello/i.test(l) || !l) return 1;
  return 0;
}
async function refreshCameras() {
  const sel = $("camSelect");
  if (noMedia()) { sel.innerHTML = `<option value="">Webcam bị chặn (cần https/localhost)</option>`; return; }
  try {
    camDevices = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === "videoinput");
    const saved = sel.value || "auto";
    sel.innerHTML = `<option value="auto">Tự động (ưu tiên webcam rời)</option>` + camDevices.map((d, i) => `<option value="${d.deviceId}">${(d.label || "Webcam " + (i + 1)).replace(/</g, "&lt;")}</option>`).join("");
    sel.value = [...sel.options].some(o => o.value === saved) ? saved : "auto";
  } catch (e) { console.warn(e); }
}
async function startCamera() {
  const seq = ++camSeq; stopCamera();
  camMsg.style.display = "flex";
  if (noMedia()) { camMsg.textContent = "⚠️ Trình duyệt chặn webcam. Mở bằng https:// hoặc http://localhost."; return false; }
  camMsg.textContent = "Đang bật webcam...";
  const gum = id => navigator.mediaDevices.getUserMedia({ video: id ? { width: { ideal: 1280 }, height: { ideal: 720 }, deviceId: { exact: id } } : { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" }, audio: false });
  try {
    const pick = $("camSelect").value || "auto";
    let order = [pick];
    if (pick === "auto") {
      await refreshCameras();
      order = camDevices.map((d, i) => ({ id: d.deviceId, r: camRank(d.label), i })).sort((a, b) => a.r - b.r || a.i - b.i).map(x => x.id).filter(Boolean);
      if (!order.length) order = [""];
    }
    let s = null, err = null;
    for (const id of order) { try { s = await gum(id); break; } catch (e) { err = e; if (e.name === "NotAllowedError") break; } }
    if (!s && err && err.name !== "NotAllowedError") s = await gum("");
    if (!s) throw err || new Error("Không mở được webcam");
    if (seq !== camSeq) { s.getTracks().forEach(t => t.stop()); return false; }
    stream = s; vid.srcObject = s; await vid.play();
    camMsg.textContent = "Đang tải mô hình nhận diện..."; await loadPose();
    if (seq !== camSeq) return false;
    camMsg.style.display = "none"; return true;
  } catch (e) {
    camMsg.style.display = "flex";
    camMsg.textContent = `⚠️ Không bật được webcam (${e.name || ""}). Kiểm tra quyền camera / ứng dụng khác đang dùng webcam.`;
    return false;
  }
}
function stopCamera() { if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } vid.srcObject = null; }

// ===== Bắt đầu / thoát =====
async function startGame() {
  audioCtx();
  const s = parseInt($("sensSelect").value, 10) - 1;
  cfg = { punchThr: [8, 6, 4.5, 3.2, 2.2][s], extThr: [0.8, 0.7, 0.6, 0.5, 0.35][s], zThr: [3, 2.4, 1.8, 1.4, 1][s], wind: parseFloat($("windSelect").value), atk: $("atkSelect").value === "1" };
  $("setupArea").style.display = "none"; $("gameArea").style.display = "block"; $("endOverlay").style.display = "none";
  pHP = 100; combo = 0; comboT = 0; kos = 0; hitsDone = 0; tAll = 0; shake = 0; flashRed = 0; sparks = []; pops = []; lastAction = "—";
  resetEnemy(); paused = false; running = true; $("pauseBtn").textContent = "⏸ Tạm dừng";
  vid.style.opacity = $("showCam").checked ? ".55" : "0";
  cancelAnimationFrame(rafId); lastTs = performance.now(); rafId = requestAnimationFrame(loop);
  const ok = await startCamera();
  if (ok) pop(W / 2, 140, "Đứng thẳng vài giây để hiệu chỉnh...", "#fff");
}
function quit() { running = false; cancelAnimationFrame(rafId); stopCamera(); $("gameArea").style.display = "none"; $("setupArea").style.display = "block"; }

// ===== Nhận diện khung xương =====
function detect(ts) {
  if (!pose || vid.readyState < 2 || vid.currentTime === lastVT) return;
  lastVT = vid.currentTime;
  try { updatePose(pose.detectForVideo(vid, ts), ts); } catch (e) { console.warn(e); }
}
function updatePose(res, ts) {
  const lm = res.landmarks && res.landmarks[0];
  if (!lm) { P.seen = false; return; }
  P.seen = true; P.lastSeen = ts;
  const vw = vid.videoWidth || W, vh = vid.videoHeight || H, k = Math.max(W / vw, H / vh);
  const dtS = lastDet ? (ts - lastDet) / 1000 : 0; lastDet = ts;
  for (const [name, i] of Object.entries(IDX)) {
    const p = lm[i]; if (!p) continue;
    const x = W - (p.x * vw * k - (vw * k - W) / 2), y = p.y * vh * k - (vh * k - H) / 2, v = p.visibility == null ? 1 : p.visibility;
    const o = sm[name];
    if (!o) sm[name] = { x, y, vis: v, dx: 0, dy: 0 };
    else { const px = o.x, py = o.y; o.x += (x - o.x) * 0.6; o.y += (y - o.y) * 0.6; o.vis = v; o.dx = o.x - px; o.dy = o.y - py; }
  }
  // Độ sâu 3D: cổ tay tiến về phía camera so với vai (mét). Dùng để nhận đấm thẳng vào màn hình.
  const wl = res.worldLandmarks && res.worldLandmarks[0];
  if (wl && dtS > 0 && dtS < 0.3) for (const [sd, s, w] of [["l", IDX.ls, IDX.lw], ["r", IDX.rs, IDX.rw]]) {
    if (!wl[s] || !wl[w]) continue;
    const r = wl[s].z - wl[w].z, pr = P.reach[sd]; P.reach[sd] = pr + (r - pr) * 0.5;
    P.zv[sd] = Math.max((P.reach[sd] - pr) / dtS, P.zv[sd] * 0.75);
  }
  derive(dtS);
}
function derive(dtS) {
  if (!(vis("ls") && vis("rs"))) return;
  P.sw = P.sw * 0.8 + dist(sm.ls, sm.rs) * 0.2;
  const sc = mid(sm.ls, sm.rs);
  P.T = (vis("lh") && vis("rh")) ? dist(sc, mid(sm.lh, sm.rh)) : 1.6 * P.sw;
  for (const k of ["lw", "rw"]) {
    const o = sm[k]; let sp = 0;
    if (o && dtS > 0 && dtS < 0.3) sp = Math.hypot(o.dx, o.dy) / dtS / P.sw;
    spd[k] = Math.max(sp, spd[k] * 0.75);
  }
  for (const [sd, s, e, w] of [["l", "ls", "le", "lw"], ["r", "rs", "re", "rw"]])
    P.ext[sd] = (vis(s) && vis(e) && vis(w)) ? dist(sm[s], sm[w]) / (dist(sm[s], sm[e]) + dist(sm[e], sm[w]) || 1) : 0;
}

// ===== Hai điểm đích trên người chơi =====
const tgtR = () => Math.max(45, 0.55 * P.sw);
function tgtPos(t) {
  if (!vis("ls") || !vis("rs")) return t === "head" ? { x: W * 0.5, y: H * 0.35 } : { x: W * 0.5, y: H * 0.62 };
  const sc = mid(sm.ls, sm.rs);
  if (t === "head") return vis("nose") ? { x: sm.nose.x, y: sm.nose.y } : { x: sc.x, y: sc.y - 0.8 * P.sw };
  return { x: sc.x, y: sc.y + 0.45 * P.T };
}
function covered(t) { // cẳng tay / bàn tay nằm trên điểm đích?
  const p = tgtPos(t), R = tgtR() * 1.15;
  for (const [s, e, w] of [["ls", "le", "lw"], ["rs", "re", "rw"]]) {
    if (!vis(w)) continue;
    const d = vis(e) ? segDist(p, sm[e], sm[w]) : dist(p, sm[w]);
    if (d < R) return true;
  }
  return false;
}

// ===== Đòn của người chơi: đấm vào ĐẦU hoặc NGỰC của người que =====
function playerAttacks() {
  if (!P.seen || tAll < 2 || !(vis("ls") && vis("rs")) || !E || E.state === "ko") return;
  const wp = eWeak();
  for (const [k, sd, name] of [["lw", "l", "Tay T"], ["rw", "r", "Tay P"]]) {
    if (cd[k] > 0 || !vis(k)) continue;
    const fast2D = spd[k] > cfg.punchThr && P.ext[sd] > cfg.extThr;
    const fastZ = P.zv[sd] > cfg.zThr && P.reach[sd] > 0.12;
    if (!(fast2D || fastZ)) continue;
    let best = null, bd = 1e9;
    for (const t of ["head", "chest"]) { const d = dist(sm[k], wp[t]); if (d < wp.R * 1.4 && d < bd) { bd = d; best = t; } }
    if (!best) continue;
    cd[k] = 0.4;
    hitEnemy(best, Math.min(1.5, 0.7 + Math.max(spd[k] / cfg.punchThr, P.zv[sd] / cfg.zThr) / 3), sm[k], name);
  }
}
function hitEnemy(pt, power, from, label) {
  const wp = eWeak()[pt], open = !(E.state === "guard" && ((pt === "head" && E.guard === "high") || (pt === "chest" && E.guard === "low")));
  const pn = pt === "head" ? "ĐẦU" : "NGỰC";
  if (!open) { lastAction = `${label} → ${pn} [bị chặn]`; burst(wp.x, wp.y, "#93c5fd", 8); pop(wp.x, wp.y - 40, "CHẶN", "#93c5fd"); tone(500, 0, 0.08, "square", 0.1); return; }
  const dmg = (pt === "head" ? 9 : 6) * power * (E.state === "hit" || E.state === "attack" ? 1.25 : 1);
  E.hp = Math.max(0, E.hp - dmg);
  lastAction = `${label} → ${pn} (-${Math.round(dmg)})`;
  if (E.state !== "ko") { E.state = "hit"; E.t = 0; E.stag = 0.4; E.atk = null; E.guard = null; E.flash = 0.2; }
  combo++; comboT = 1.8; hitsDone++; shake = Math.max(shake, 8);
  burst(wp.x, wp.y, "#fde047", 18); pop(wp.x, wp.y - 40, `-${Math.round(dmg)}`, "#fff"); tone(200, 0, 0.1, "square", 0.15);
}

// ===== Đối thủ người que (nhìn chính diện) =====
// Mỗi đòn: 1 chi (fl/fr = nắm đấm trái/phải trên màn hình, kl/kr = chân) bay tới ĐẦU hoặc NGỰC của người chơi.
const SIDE = { fl: -1, fr: 1, kl: -1, kr: 1 };
const LIMB_NAME = { fl: "ĐẤM", fr: "ĐẤM", kl: "ĐÁ", kr: "ĐÁ" };
let E = null;
function resetEnemy() {
  E = { hp: 100, x: W / 2, U: H * 0.14, hy: H * 0.24, state: "idle", t: 0, wait: 2.5, atk: null, guard: null, flash: 0, stag: 0, level: 1, g: { fl: { x: 0, y: 0 }, fr: { x: 0, y: 0 } } };
  const b = [baseFist("fl"), baseFist("fr")]; E.g.fl = { ...b[0] }; E.g.fr = { ...b[1] };
}
function shY() { return E.hy + 0.62 * E.U; }
function hipY() { return shY() + 1.5 * E.U; }
function baseFist(k) {
  const U = E.U, s = SIDE[k], gd = E.guard, p = gd === "high" ? [0.3, -0.4] : gd === "low" ? [0.35, 0.8] : [0.65, 0.6];
  return { x: E.x + s * p[0] * U, y: shY() + p[1] * U };
}
function baseTip(k) { return k[0] === "f" ? { x: E.g[k].x, y: E.g[k].y } : { x: E.x + SIDE[k] * 0.6 * E.U, y: hipY() + 1.9 * E.U }; }
const lerpP = (a, b, t, sc) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, sc });
function tip(k) {
  const b = baseTip(k), a = E.atk;
  if (!a || a.limb !== k || E.state !== "attack") return { x: b.x, y: b.y, sc: 1 };
  const U = E.U, s = SIDE[k], big = k[0] === "f" ? 2.4 : 1.9;
  const w0 = k[0] === "f" ? { x: b.x + s * 0.35 * U, y: b.y + 0.35 * U } : { x: b.x + s * 0.15 * U, y: b.y - 0.7 * U };
  const tg = tgtPos(a.tg);
  if (a.ph === "wind") return lerpP(b, w0, Math.min(1, E.t / a.wind), 1);
  if (a.ph === "strike") { const q = Math.min(1, E.t / 0.12); return lerpP(w0, tg, q, 1 + (big - 1) * q); }
  return lerpP(tg, b, Math.min(1, E.t / 0.35), big - (big - 1) * Math.min(1, E.t / 0.35));
}
function eWeak() { return { head: { x: E.x, y: E.hy }, chest: { x: E.x, y: shY() + 0.65 * E.U }, R: 0.6 * E.U }; }

function enemyUpdate(dt) {
  const e = E; e.t += dt; e.flash = Math.max(0, e.flash - dt);
  for (const k of ["fl", "fr"]) { const b = baseFist(k), c = e.g[k], f = Math.min(1, dt * 12); c.x += (b.x - c.x) * f; c.y += (b.y - c.y) * f; }
  const wind = Math.max(0.3, cfg.wind * Math.pow(0.93, e.level - 1));
  if (e.hp <= 0 && e.state !== "ko") {
    e.state = "ko"; e.t = 0; e.atk = null; e.guard = null; kos++; combo = 0;
    pop(e.x, e.hy - 80, "K.O.!", "#fde047"); burst(e.x, e.hy + 100, "#fde047", 50); tone(300, 0, 0.15, "sawtooth"); tone(180, 0.15, 0.3, "sawtooth");
  }
  if (e.state === "ko") { if (e.t > 3) { const lv = e.level + 1; resetEnemy(); E.level = lv; E.wait = 1.5; pop(W / 2, 140, `Đối thủ mới - cấp ${lv}`, "#fff"); } return; }
  if (e.state === "hit") { if (e.t >= e.stag) { e.state = "idle"; e.t = 0; e.wait = 0.5; } return; }
  if (e.state === "idle") {
    if (e.t < e.wait || !cfg.atk || !P.seen || tAll < 2) return;
    const r = Math.random();
    if (r < 0.65) startAttack();
    else if (r < 0.85) { e.state = "guard"; e.t = 0; e.guard = Math.random() < 0.5 ? "high" : "low"; }
    else { e.t = 0; e.wait = rand(0.4, 0.9); }
  } else if (e.state === "guard") {
    if (e.t > 1.1) { e.state = "idle"; e.t = 0; e.wait = rand(0.2, 0.6); e.guard = null; }
  } else if (e.state === "attack") {
    const a = e.atk;
    if (a.ph === "wind" && e.t >= a.wind) { a.ph = "strike"; e.t = 0; }
    else if (a.ph === "strike" && e.t >= 0.12) { enemyStrike(a); a.ph = "rec"; e.t = 0; }
    else if (a.ph === "rec" && e.t >= 0.35) {
      e.t = 0; e.atk = null;
      if (Math.random() < Math.min(0.5, 0.1 * e.level)) { startAttack(); e.atk.wind = Math.max(0.25, e.atk.wind * 0.6); }
      else { e.state = "idle"; e.wait = Math.max(0.35, rand(0.8, 1.7) - 0.1 * e.level); }
    }
  }
  function startAttack() { e.state = "attack"; e.t = 0; e.guard = null; e.atk = { limb: pickRandom(["fl", "fr", "fl", "fr", "kl", "kr"]), tg: pickRandom(["head", "chest"]), ph: "wind", wind }; }
}
function enemyStrike(a) {
  const pos = tgtPos(a.tg), pn = a.tg === "head" ? "ĐẦU" : "NGỰC";
  if (covered(a.tg)) {
    pop(pos.x, pos.y - 70, "ĐỠ!", "#93c5fd"); burst(pos.x, pos.y, "#93c5fd", 14); tone(500, 0, 0.08, "square", 0.1);
    lastAction = `Đối thủ ${LIMB_NAME[a.limb]} ${pn} → bạn ĐỠ`;
    E.state = "hit"; E.t = 0; E.stag = 0.6; E.atk = null; E.flash = 0; // đỡ chuẩn: đối thủ loạng choạng, cả 2 điểm hở
    return;
  }
  const dmg = (a.tg === "head" ? 14 : 10) * (a.limb[0] === "k" ? 1.2 : 1) * (1 + 0.06 * (E.level - 1));
  pHP -= dmg; flashRed = 0.4; shake = 16; combo = 0; pop(pos.x, pos.y - 70, `-${Math.round(dmg)}`, "#ef4444"); burst(pos.x, pos.y, "#ef4444", 22); tone(120, 0, 0.2, "sawtooth", 0.18);
  lastAction = `Đối thủ ${LIMB_NAME[a.limb]} ${pn} → bạn TRÚNG`;
  if (pHP <= 0) { pHP = 0; running = false; $("endTitle").textContent = "THUA RỒI"; $("endMsg").textContent = `Hạ gục ${kos} đối thủ, ${hitsDone} đòn trúng.`; $("endOverlay").style.display = "flex"; }
}

// ===== Vòng lặp =====
function loop(ts) {
  rafId = requestAnimationFrame(loop);
  const dt = Math.min(0.05, (ts - lastTs) / 1000); lastTs = ts;
  detect(ts);
  if (running && !paused) update(dt);
  draw();
}
function update(dt) {
  tAll += dt;
  for (const k in cd) cd[k] = Math.max(0, cd[k] - dt);
  comboT -= dt; if (comboT <= 0) combo = 0;
  flashRed = Math.max(0, flashRed - dt); shake = Math.max(0, shake - dt * 40);
  playerAttacks(); enemyUpdate(dt);
  sparks.forEach(s => { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 900 * dt; s.life -= dt; }); sparks = sparks.filter(s => s.life > 0);
  pops.forEach(p => { p.life -= dt; p.y -= 50 * dt; }); pops = pops.filter(p => p.life > 0);
}
function pop(x, y, text, color) { pops.push({ x, y, text, color, life: 1.1 }); }
function burst(x, y, col, n) { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = rand(150, 600); sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 150, life: rand(0.3, 0.7), col }); } }

// ===== Vẽ =====
function draw() {
  g.save(); g.clearRect(0, 0, W, H);
  if (!$("showCam").checked) { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#1e1b4b"); gr.addColorStop(1, "#020617"); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
  if (shake > 0) g.translate(rand(-shake, shake), rand(-shake, shake));
  if (E) drawEnemy();
  drawPlayer();
  if (E && E.state === "attack" && E.atk) drawRing();
  for (const s of sparks) { g.globalAlpha = Math.max(0, s.life * 2); g.fillStyle = s.col; g.fillRect(s.x, s.y, 6, 6); g.globalAlpha = 1; }
  g.textAlign = "center"; g.textBaseline = "middle";
  for (const p of pops) { g.globalAlpha = Math.min(1, p.life * 2); g.font = "900 40px Segoe UI, Arial"; g.lineWidth = 6; g.strokeStyle = "rgba(0,0,0,.7)"; g.strokeText(p.text, p.x, p.y); g.fillStyle = p.color; g.fillText(p.text, p.x, p.y); g.globalAlpha = 1; }
  g.restore();
  drawHUD();
}
function drawRing() { // vòng đỏ thu nhỏ trên điểm bị nhắm = báo trước đòn
  const a = E.atk, p = tgtPos(a.tg), R = tgtR();
  const pr = a.ph === "wind" ? Math.min(1, E.t / a.wind) : 1;
  g.save(); g.strokeStyle = "#ef4444"; g.lineWidth = 6; g.globalAlpha = 0.9;
  g.beginPath(); g.arc(p.x, p.y, R * (1 + 1.6 * (1 - pr)), 0, Math.PI * 2); g.stroke();
  g.fillStyle = `rgba(239,68,68,${0.1 + 0.25 * pr})`; g.beginPath(); g.arc(p.x, p.y, R, 0, Math.PI * 2); g.fill();
  g.globalAlpha = 1; g.font = "800 24px Segoe UI, Arial"; g.textAlign = "center"; g.lineWidth = 5; g.strokeStyle = "rgba(0,0,0,.8)";
  const t = `⚠ ${LIMB_NAME[a.limb]} ${a.tg === "head" ? "ĐẦU" : "NGỰC"}`; g.strokeText(t, p.x, p.y - R - 28); g.fillStyle = "#fde047"; g.fillText(t, p.x, p.y - R - 28);
  g.restore();
}
function drawEnemy() {
  const U = E.U, cx = E.x, ko = E.state === "ko", col = E.flash > 0 ? "#ffffff" : ko ? "#7f1d1d" : "#ef4444", dark = E.flash > 0 ? "#fff" : "#b91c1c";
  const sy = shY(), hy = hipY(), head = { x: cx, y: E.hy }, drop = ko ? Math.min(1, E.t * 2) * 0.4 * U : 0;
  g.save(); g.translate(0, drop); g.lineCap = "round"; g.lineJoin = "round"; g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 10;
  const line = (pts, w, c) => { g.beginPath(); g.moveTo(pts[0].x, pts[0].y); pts.slice(1).forEach(p => g.lineTo(p.x, p.y)); g.lineWidth = w; g.strokeStyle = c; g.stroke(); };
  const joint = (from, t, s, len, ox, oy) => { const m = mid(from, t), r = Math.min(1, dist(from, t) / len); return { x: m.x + s * ox * (1 - r), y: m.y + oy * (1 - r) }; };
  for (const k of ["kl", "kr"]) { // chân
    const s = SIDE[k], t = tip(k), h = { x: cx + s * 0.4 * U, y: hy }, kn = joint(h, t, s, 1.9 * U, 0.3 * U, 0.1 * U);
    line([h, kn, t], 16, k === "kl" ? dark : col); g.fillStyle = col; g.beginPath(); g.arc(t.x, t.y, U * 0.13 * t.sc, 0, Math.PI * 2); g.fill();
  }
  line([{ x: cx - 0.8 * U, y: sy }, { x: cx + 0.8 * U, y: sy }], 18, col); line([{ x: cx, y: sy }, { x: cx, y: hy }], 22, col);
  line([{ x: cx - 0.4 * U, y: hy }, { x: cx + 0.4 * U, y: hy }], 16, col);
  for (const k of ["fl", "fr"]) { // tay
    const s = SIDE[k], t = tip(k), sh = { x: cx + s * 0.8 * U, y: sy }, el = joint(sh, t, s, 1.7 * U, 0.4 * U, 0.45 * U);
    line([sh, el, t], 15, col); g.fillStyle = col; g.beginPath(); g.arc(t.x, t.y, U * 0.17 * t.sc, 0, Math.PI * 2); g.fill();
    g.lineWidth = 3; g.strokeStyle = "#450a0a"; g.stroke();
  }
  g.beginPath(); g.arc(head.x, head.y, U * 0.34, 0, Math.PI * 2); g.fillStyle = E.flash > 0 ? "#fff" : "#fecaca"; g.fill(); g.lineWidth = 8; g.strokeStyle = col; g.stroke();
  g.shadowBlur = 0; g.strokeStyle = "#450a0a"; g.lineWidth = 5;
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(head.x + s * 0.06 * U, head.y - 0.03 * U); g.lineTo(head.x + s * 0.2 * U, head.y - 0.12 * U); g.stroke(); }
  if (ko) { g.fillStyle = "#450a0a"; g.font = "800 38px Segoe UI"; g.textAlign = "center"; g.fillText("✕ ✕", head.x, head.y + 6); }
  g.restore();
  if (!ko) { // 2 điểm yếu: vàng = hở, xanh = đang che
    const wp = eWeak(); g.save(); g.textAlign = "center"; g.textBaseline = "middle"; g.font = "700 15px Segoe UI, Arial"; g.setLineDash([8, 6]); g.lineWidth = 4;
    for (const t of ["head", "chest"]) {
      const open = !(E.state === "guard" && ((t === "head" && E.guard === "high") || (t === "chest" && E.guard === "low")));
      g.strokeStyle = open ? "#fde047" : "#60a5fa"; g.beginPath(); g.arc(wp[t].x, wp[t].y + drop, wp.R, 0, Math.PI * 2); g.stroke();
      g.fillStyle = g.strokeStyle; g.fillText(open ? (t === "head" ? "ĐẦU" : "NGỰC") : "ĐỠ", wp[t].x, wp[t].y + drop);
    }
    g.restore();
  }
}
function drawPlayer() {
  if (!P.seen || performance.now() - P.lastSeen > 400) return;
  const labels = $("showLabels").checked, red = flashRed > 0;
  g.save(); g.lineCap = "round"; g.lineJoin = "round"; g.globalAlpha = 0.85;
  for (const [a, b, c] of BONES) {
    if (!vis(a) || !vis(b)) continue;
    const hot = (b === "lw" && spd.lw > cfg.punchThr * 0.6) || (b === "rw" && spd.rw > cfg.punchThr * 0.6);
    g.shadowColor = c; g.shadowBlur = hot ? 28 : 0; g.lineWidth = hot ? 15 : 8; g.strokeStyle = red ? "#ef4444" : c;
    g.beginPath(); g.moveTo(sm[a].x, sm[a].y); g.lineTo(sm[b].x, sm[b].y); g.stroke();
  }
  g.shadowBlur = 0; g.setLineDash([]);
  if (vis("ls") && vis("rs")) {
    const R = tgtR();
    g.lineWidth = 5; g.setLineDash([10, 8]); g.font = "800 18px Segoe UI, Arial"; g.textAlign = "center"; g.textBaseline = "middle";
    for (const t of ["head", "chest"]) {
      const p = tgtPos(t), ok = covered(t), c = ok ? "#4ade80" : "#fde047";
      g.strokeStyle = red ? "#ef4444" : c; g.beginPath(); g.arc(p.x, p.y, R, 0, Math.PI * 2); g.stroke();
      g.setLineDash([]); g.lineWidth = 4; g.strokeStyle = "rgba(0,0,0,.8)"; g.strokeText(t === "head" ? "ĐẦU" : "NGỰC", p.x, p.y); g.fillStyle = c; g.fillText(t === "head" ? "ĐẦU" : "NGỰC", p.x, p.y); g.setLineDash([10, 8]); g.lineWidth = 5;
    }
    g.setLineDash([]);
  }
  for (const k of Object.keys(LABELS)) {
    if (!vis(k)) continue;
    g.beginPath(); g.arc(sm[k].x, sm[k].y, 9, 0, Math.PI * 2); g.fillStyle = JCOL[k]; g.fill(); g.lineWidth = 3; g.strokeStyle = "#fff"; g.stroke();
    if (labels) {
      const txt = LABELS[k] + (spd[k] !== undefined ? ` ${spd[k].toFixed(1)}` : "");
      g.font = "700 15px Segoe UI, Arial"; g.textAlign = "left"; g.textBaseline = "middle"; g.lineWidth = 4; g.strokeStyle = "rgba(0,0,0,.85)";
      g.strokeText(txt, sm[k].x + 14, sm[k].y); g.fillStyle = "#fff"; g.fillText(txt, sm[k].x + 14, sm[k].y);
    }
  }
  g.restore();
}
function bar(x, y, w, v, col, label, right) {
  g.fillStyle = "rgba(0,0,0,.6)"; g.fillRect(x - 3, y - 3, w + 6, 30);
  g.fillStyle = "#374151"; g.fillRect(x, y, w, 24);
  g.fillStyle = col; const bw = w * Math.max(0, v) / 100; g.fillRect(right ? x + w - bw : x, y, bw, 24);
  g.fillStyle = "#fff"; g.font = "800 16px Segoe UI, Arial"; g.textBaseline = "middle"; g.textAlign = right ? "right" : "left";
  g.fillText(label, right ? x + w - 8 : x + 8, y + 13);
}
function drawHUD() {
  g.save(); g.shadowBlur = 0;
  bar(20, 18, 380, pHP, pHP > 35 ? "#22c55e" : "#ef4444", `BẠN  ${Math.round(pHP)}`, false);
  if (E) bar(W - 400, 18, 380, E.hp, "#ef4444", `ĐỐI THỦ cấp ${E.level}  ${Math.round(E.hp)}`, true);
  g.textAlign = "center"; g.textBaseline = "middle";
  if (combo > 1) { g.font = "900 44px Segoe UI, Arial"; g.lineWidth = 7; g.strokeStyle = "rgba(0,0,0,.8)"; g.strokeText(`${combo} COMBO`, W / 2, 60); g.fillStyle = "#fde047"; g.fillText(`${combo} COMBO`, W / 2, 60); }
  if (running && (!P.seen || performance.now() - P.lastSeen > 600)) { g.font = "800 28px Segoe UI, Arial"; g.fillStyle = "rgba(0,0,0,.65)"; g.fillRect(W / 2 - 430, H - 90, 860, 50); g.fillStyle = "#fde047"; g.fillText("👀 Chưa thấy người. Lùi ra để webcam thấy đầu và hai vai.", W / 2, H - 65); }
  else if (running && tAll < 2) { g.font = "800 28px Segoe UI, Arial"; g.fillStyle = "#fff"; g.fillText("Đứng thẳng để hiệu chỉnh...", W / 2, H - 60); }
  g.restore();
}
function updateDebug() {
  const el = $("dbg"); if (!el || $("gameArea").style.display === "none") return;
  const seen = P.seen && performance.now() - P.lastSeen < 600, f = n => (n || 0).toFixed(1), pc = v => Math.round(v * 100) + "%", mk = (v, t) => v > t ? "✔" : " ";
  el.textContent =
`Thấy người : ${seen ? "✅" : "❌"}
Bề ngang vai: ${Math.round(P.sw)} px

ĐẤM (tốc độ ${f(cfg.punchThr)}, duỗi ${pc(cfg.extThr || 0)}, tiến ${f(cfg.zThr)} m/s)
 Tay T: ${f(spd.lw)} ${mk(spd.lw, cfg.punchThr)} duỗi ${pc(P.ext.l)}
        tiến ${f(P.zv.l)} ${mk(P.zv.l, cfg.zThr)} sâu ${f(P.reach.l)}m
 Tay P: ${f(spd.rw)} ${mk(spd.rw, cfg.punchThr)} duỗi ${pc(P.ext.r)}
        tiến ${f(P.zv.r)} ${mk(P.zv.r, cfg.zThr)} sâu ${f(P.reach.r)}m

ĐANG CHE
 Đầu: ${seen && covered("head") ? "CÓ" : "-"}   Ngực: ${seen && covered("chest") ? "CÓ" : "-"}

Đòn gần nhất:
 ${lastAction}`;
}

// ===== Âm thanh =====
let actx = null;
function audioCtx() { if (!actx) { const C = window.AudioContext || window.webkitAudioContext; if (C) actx = new C(); } if (actx && actx.state === "suspended") actx.resume(); return actx; }
function tone(freq, t0, dur, type = "sine", vol = 0.16) {
  const c = audioCtx(); if (!c) return;
  const o = c.createOscillator(), gn = c.createGain(); o.type = type; o.frequency.value = freq;
  const t = c.currentTime + t0;
  gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(vol, t + 0.02); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(gn); gn.connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
}