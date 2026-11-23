// ===== robot.js – Bạn robot học tiếng Anh =====
// Dùng chung link.js (SHEET_URL, SHEET_BAI_HOC) giống listening3.
//
// Các phần chính:
//  1. Cấu hình & cài đặt
//  2. Gương mặt (SVG): biểu cảm, chớp mắt, nhìn quanh, khớp miệng
//  3. Giọng nói (đọc) + phụ đề chạy theo từng từ
//  4. Nghe: trình duyệt (SpeechRecognition) hoặc Gemini nghe file âm thanh
//  5. Dữ liệu Google Sheet & chế độ ôn bài
//  6. Gọi Gemini + prompt
//  7. Điều phối hội thoại
//  8. Giao diện: cài đặt, nút bấm

(() => {
"use strict";

/* =========================================================
   1. CẤU HÌNH
   ========================================================= */
const COL = { lessonName: 1, vocab: 2, vi: 4, topic: 6, sentence: 8, question: 9, answer: 11 };
const SLEEP_AFTER_MS = 90000;   // chế độ rảnh tay: im lặng 90 giây thì robot đi ngủ
const MAX_HISTORY = 16;         // số lượt hội thoại gần nhất gửi kèm cho AI
// API key: lấy từ file keys.js do Render tự tạo lúc deploy từ biến môi trường API1, API2, …
// (keys.js có dạng: window.GEMINI_KEYS = ["key1", "key2"];)
// Nếu không có keys.js thì dùng key nhập tay trong Cài đặt (dự phòng khi chạy thử trên máy).
function getKeys() {
  const env = Array.isArray(window.GEMINI_KEYS) ? window.GEMINI_KEYS.map((k) => String(k || "").trim()).filter(Boolean) : [];
  if (env.length) return env;
  return S.key ? [S.key] : [];
}
const keyRest = {};   // key nào hết lượt thì nghỉ tới thời điểm này
let keyCursor = 0;

const DEFAULTS = {
  key: "", model: "gemini-flash-lite-latest",
  name: "Bíp", personality: "cute", customStyle: "", level: "g12",
  voiceEn: "", voiceVi: "", rate: 0.9, pitch: 1.3,
  lang: "bi",   // "en" | "vi" | "bi"
  correction: "sometimes", // "off" | "sometimes" | "always"
  asr: "browser", talkMode: "push", browserLang: "en-US", sensitivity: 5,
  activity: "free", lessonKind: "mix", scopeMode: "range", rangeStart: "", rangeEnd: "",
  topic: "all", cardCount: 8, showHint: true, useSheetInFree: true
};

const $ = (s) => document.querySelector(s);
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
let S = Object.assign({}, DEFAULTS, store.get("robot-settings", {}));
const todayStr = () => new Date().toLocaleDateString("sv");
let usage = store.get("robot-usage", { date: todayStr(), count: 0, stars: 0 });
if (usage.date !== todayStr()) usage = { date: todayStr(), count: 0, stars: 0 };
function saveUsage() {
  store.set("robot-usage", usage);
  $("#usage").textContent = usage.count;
  $("#stars").textContent = usage.stars;
}
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* =========================================================
   2. GƯƠNG MẶT
   ========================================================= */
const NEUTRAL = {
  eyeOpen: 1, eyeW: 1, eyeH: 1, eyeLS: 1, eyeRS: 1, gazeX: 0, gazeY: 0, happy: 0, sparkle: .35,
  browShow: 0, browY: 0, browTilt: 0, blush: 0,
  mouthOpen: 0, mouthSmile: .45, mouthRound: 0, mouthWide: 0,
  headTilt: 0, armsUp: 0, bounce: 0
};
// Mỗi biểu cảm chỉ ghi những gì khác với NEUTRAL
const EXPR = {
  neutral: {},
  happy: { happy: 1, blush: .7, mouthSmile: 1, mouthOpen: .18, headTilt: 3 },
  laugh: { happy: 1, blush: .9, mouthSmile: 1, mouthOpen: .75, mouthWide: .3, bounce: 1, armsUp: .8 },
  curious: { eyeLS: .82, eyeRS: 1.15, browShow: 1, browTilt: .5, headTilt: -8, mouthSmile: .15, mouthRound: .5, mouthOpen: .12 },
  surprised: { eyeW: 1.12, eyeH: 1.12, browShow: 1, browY: -10, mouthOpen: .6, mouthRound: 1, mouthSmile: 0, sparkle: .6 },
  shy: { eyeH: .78, eyeW: .9, blush: 1, gazeX: -16, gazeY: 10, headTilt: 7, mouthSmile: .7, sparkle: .8 },
  proud: { happy: 1, sparkle: 1, browShow: .7, browY: -6, mouthSmile: 1, mouthOpen: .3, armsUp: 1 },
  thinking: { gazeX: 14, gazeY: -14, eyeH: .82, browShow: 1, browTilt: -.4, mouthSmile: 0, mouthOpen: .04, mouthWide: -.3, headTilt: -5 },
  encourage: { sparkle: 1, eyeH: 1.06, mouthSmile: .85, mouthOpen: .22, browShow: .6, browTilt: .3, headTilt: 4 },
  sad: { eyeH: .75, browShow: 1, browTilt: 1, gazeY: 7, mouthSmile: -.7, mouthOpen: .04, headTilt: 4 },
  sleepy: { eyeOpen: .07, mouthSmile: .1, mouthRound: .4, mouthOpen: .12, headTilt: 9, sparkle: 0 },
  listening: { eyeH: 1.1, sparkle: .7, headTilt: -4, mouthSmile: .4 }
};
const EMOTE = { happy: "♪", laugh: "♪", curious: "?", surprised: "!", shy: "♥", proud: "★", thinking: "…", encourage: "✦", sleepy: "z" };
const MOODS = ["happy", "laugh", "curious", "surprised", "shy", "proud", "thinking", "encourage", "sad", "neutral"];

const F = {};
["bot", "head", "shadow", "eyeL", "eyeR", "arcL", "arcR", "sparkL", "sparkR", "browL", "browR", "mouth",
 "mouthClipPath", "tongue", "cheekL", "cheekR", "armL", "armR", "bulb", "bulbHalo", "emote", "chestWord", "chestSub"]
  .forEach((id) => (F[id] = document.getElementById(id)));
const at = (el, o) => { for (const k in o) el.setAttribute(k, typeof o[k] === "number" ? o[k].toFixed(2) : o[k]); };

const face = {
  cur: { ...NEUTRAL }, expr: "neutral", exprUntil: 0, state: "idle",
  level: 0, nod: 0, waveUntil: 0, question: false,
  idleGaze: { x: 0, y: 0 }, nextGaze: 0, blinkStart: -1, nextBlink: 0, emote: "", last: 0
};
function setExpression(name, ms) {
  face.expr = EXPR[name] ? name : "neutral";
  face.exprUntil = ms ? performance.now() + ms : 0;
}
function setState(s) { face.state = s; updateControls(); }

// ---- Khớp miệng: chữ → hình miệng (viseme) ----
function plain(s) { return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase(); }
function wordVisemes(word, rate) {
  const ms = 64 / (rate || 1);
  const out = [];
  let prev = "";
  for (const ch of plain(word)) {
    let v = null;
    if (ch === "a") v = { o: .85, r: .1, w: .3, d: 1.6 };
    else if ("ou".includes(ch)) v = { o: .55, r: .95, w: 0, d: 1.5 };
    else if ("eiy".includes(ch)) v = { o: .42, r: 0, w: .9, d: 1.3 };
    else if ("mbp".includes(ch)) v = { o: 0, r: 0, w: 0, d: .9 };
    else if ("fv".includes(ch)) v = { o: .12, r: 0, w: .3, d: .8 };
    else if ("w".includes(ch)) v = { o: .3, r: .9, w: 0, d: .9 };
    else if (/[a-z]/.test(ch)) v = { o: .28, r: .2, w: .3, d: .6 };
    if (!v) continue;
    const key = v.o + "|" + v.r;
    if (key === prev) { out[out.length - 1].d += v.d * ms * .5; continue; }
    prev = key;
    out.push({ ...v, d: v.d * ms });
  }
  out.push({ o: .08, r: 0, w: 0, d: 45 / (rate || 1) });
  return out;
}
const mouthDriver = {
  queue: [], t0: 0, loop: false,
  playWord(word, rate) { this.queue = wordVisemes(word, rate); this.t0 = performance.now(); this.loop = false; },
  playText(text, rate) {
    this.queue = text.split(/\s+/).filter(Boolean).flatMap((w) => wordVisemes(w, rate));
    this.t0 = performance.now(); this.loop = true;
  },
  current(now) {
    let t = now - this.t0;
    for (const v of this.queue) { if (t < v.d) return v; t -= v.d; }
    if (this.loop && this.queue.length) { this.t0 = now; return this.queue[0]; }
    return null;
  },
  stop() { this.queue = []; this.loop = false; }
};

// ---- Vòng lặp vẽ ----
function tick(now) {
  const dt = Math.min(.05, (now - (face.last || now)) / 1000);
  face.last = now;
  if (face.exprUntil && now > face.exprUntil) { face.expr = "neutral"; face.exprUntil = 0; }

  let exprName = face.expr;
  if (face.state === "thinking") exprName = "thinking";
  else if (face.state === "sleeping") exprName = "sleepy";
  else if (face.state === "listening" && face.expr === "neutral") exprName = "listening";
  const T = { ...NEUTRAL, ...EXPR[exprName] };

  // nhìn quanh khi rảnh
  if (face.state === "idle" && exprName === "neutral") {
    if (now > face.nextGaze) {
      const look = Math.random() < .6;
      face.idleGaze = look ? { x: (Math.random() * 2 - 1) * 16, y: (Math.random() * 2 - 1) * 9 } : { x: 0, y: 0 };
      face.nextGaze = now + 1200 + Math.random() * 3200;
    }
    T.gazeX += face.idleGaze.x; T.gazeY += face.idleGaze.y;
  }

  // mức âm lượng micro
  readLevel();
  if (face.state === "listening") { T.eyeH += face.level * .45; T.gazeY += 4; }

  // đang nói: miệng theo viseme
  if (face.state === "speaking") {
    const v = mouthDriver.current(now);
    if (v) { T.mouthOpen = v.o; T.mouthRound = v.r; T.mouthWide = v.w * .6; T.mouthSmile = T.mouthSmile * .5 + .15; }
    else T.mouthOpen = .04;
    if (face.question) { T.browShow = Math.max(T.browShow, .8); T.browY -= 6; T.headTilt -= 5; }
  }

  const c = face.cur;
  for (const k in T) {
    const rate = k.startsWith("mouth") ? .5 : .14;
    c[k] += (T[k] - c[k]) * (1 - Math.pow(1 - rate, dt * 60));
  }

  // chớp mắt
  let blink = 1;
  if (face.state !== "sleeping" && c.happy < .5 && now > face.nextBlink) {
    face.blinkStart = now;
    face.nextBlink = Math.random() < .2 ? now + 280 : now + 2200 + Math.random() * 3600;
  }
  if (face.blinkStart >= 0) {
    const p = (now - face.blinkStart) / 150;
    if (p >= 1) face.blinkStart = -1; else blink = 1 - Math.sin(Math.PI * p) * .93;
  }

  render(now, blink, exprName);
  requestAnimationFrame(tick);
}

function render(now, blink, exprName) {
  const c = face.cur, t = now / 1000;
  const sleeping = face.state === "sleeping";
  const amp = reduceMotion ? 0 : sleeping ? 3 : 4 + c.bounce * 6;
  const freq = sleeping ? .9 : 1.7 + c.bounce * 6;
  const bob = Math.sin(t * freq) * amp;
  F.bot.setAttribute("transform", `translate(0 ${bob.toFixed(2)})`);
  F.shadow.setAttribute("rx", (110 - bob * 2).toFixed(1));
  face.nod *= .88;
  F.head.setAttribute("transform", `rotate(${c.headTilt.toFixed(2)} 200 300) translate(0 ${(face.nod * 3).toFixed(2)})`);

  drawEye("L", 155, blink);
  drawEye("R", 245, blink);

  // miệng
  const mx = 200 + c.gazeX * .3, my = 228 + c.gazeY * .2;
  const w = 54 * (1 + c.mouthWide * .35) * (1 - c.mouthRound * .45);
  const cornerY = my - c.mouthSmile * 7;
  const upY = my - c.mouthOpen * 16 + c.mouthSmile * 4;
  const loY = my + c.mouthOpen * 34 + c.mouthSmile * 12 + 2;
  const d = `M ${(mx - w / 2).toFixed(1)} ${cornerY.toFixed(1)} Q ${mx.toFixed(1)} ${upY.toFixed(1)} ${(mx + w / 2).toFixed(1)} ${cornerY.toFixed(1)} Q ${mx.toFixed(1)} ${loY.toFixed(1)} ${(mx - w / 2).toFixed(1)} ${cornerY.toFixed(1)} Z`;
  F.mouth.setAttribute("d", d);
  F.mouthClipPath.setAttribute("d", d);
  at(F.tongue, { cx: mx, cy: (cornerY + loY) / 2 + 6, rx: w * .26, opacity: c.mouthOpen > .35 ? 1 : 0 });

  F.cheekL.setAttribute("opacity", (c.blush * .85).toFixed(2));
  F.cheekR.setAttribute("opacity", (c.blush * .85).toFixed(2));

  // tay
  let aL = 12 + c.armsUp * 140, aR = -12 - c.armsUp * 140;
  if (now < face.waveUntil) aR = -128 + Math.sin(t * 14) * 28;
  F.armL.setAttribute("transform", `rotate(${aL.toFixed(1)} 106 324)`);
  F.armR.setAttribute("transform", `rotate(${aR.toFixed(1)} 294 324)`);

  // đèn ăng-ten
  const st = face.state;
  const bulbColor = st === "listening" ? "var(--glow)" : st === "thinking" ? "var(--sun)" : sleeping ? "#7A84A6" : "var(--coral)";
  F.bulb.setAttribute("fill", bulbColor);
  F.bulb.setAttribute("opacity", st === "thinking" ? (.55 + .45 * Math.abs(Math.sin(t * 6))).toFixed(2) : 1);
  at(F.bulbHalo, { r: 14 + (st === "listening" ? face.level * 18 : 0), opacity: st === "listening" ? .45 : 0 });

  // biểu tượng cảm xúc
  const em = sleeping ? "z" : (st === "listening" ? "" : EMOTE[exprName] || "");
  if (em !== face.emote) {
    face.emote = em; F.emote.textContent = em;
    F.emote.classList.remove("pop"); F.emote.getBoundingClientRect(); F.emote.classList.add("pop");
  }
  F.emote.setAttribute("y", (62 + Math.sin(t * 2.2) * 5).toFixed(1));
}

function drawEye(side, cx0, blink) {
  const c = face.cur;
  const s = side === "L" ? c.eyeLS : c.eyeRS;
  const w = 46 * c.eyeW * s;
  const h = Math.max(5, 62 * c.eyeH * s * c.eyeOpen * blink * (1 - c.happy * .6));
  const x = cx0 + c.gazeX, y = 168 + c.gazeY;
  at(F["eye" + side], { x: x - w / 2, y: y - h / 2, width: w, height: h, rx: Math.min(15, w / 2, h / 2), opacity: 1 - c.happy });
  F["arc" + side].setAttribute("d", `M ${(x - 24).toFixed(1)} ${(y + 10).toFixed(1)} Q ${x.toFixed(1)} ${(y - 30).toFixed(1)} ${(x + 24).toFixed(1)} ${(y + 10).toFixed(1)}`);
  F["arc" + side].setAttribute("opacity", c.happy.toFixed(2));
  at(F["spark" + side], { cx: x - w * .2, cy: y - h * .22, r: Math.min(6, h * .12), opacity: h > 24 ? c.sparkle * (1 - c.happy) : 0 });
  const inner = side === "L" ? 1 : -1;
  const by = y - 48 + c.browY - (c.eyeH - 1) * 20;
  const ox = x - inner * 22, ix = x + inner * 22;
  F["brow" + side].setAttribute("d", `M ${ox.toFixed(1)} ${(by + c.browTilt * 4).toFixed(1)} Q ${x.toFixed(1)} ${(by - 6).toFixed(1)} ${ix.toFixed(1)} ${(by - c.browTilt * 9).toFixed(1)}`);
  F["brow" + side].setAttribute("opacity", c.browShow.toFixed(2));
}

/* =========================================================
   3. GIỌNG ĐỌC + PHỤ ĐỀ
   ========================================================= */
const synth = window.speechSynthesis;
let voices = [];
function loadVoices() {
  if (!synth) return;
  voices = synth.getVoices();
  fillVoiceSelects();
}
if (synth) { loadVoices(); synth.onvoiceschanged = loadVoices; }

function pickVoice(lang) {
  const wanted = lang === "vi" ? S.voiceVi : S.voiceEn;
  if (wanted) { const v = voices.find((v) => v.name === wanted); if (v) return v; }
  if (lang === "vi") return voices.find((v) => /^vi/i.test(v.lang));
  for (const n of ["Google US English", "Samantha", "Microsoft Aria", "Microsoft Jenny", "Microsoft Ana", "Karen"]) {
    const v = voices.find((v) => v.name.includes(n)); if (v) return v;
  }
  return voices.find((v) => /^en[-_]US/i.test(v.lang)) || voices.find((v) => /^en/i.test(v.lang));
}

let speakToken = 0;
const liveUtterances = []; // giữ tham chiếu để Chrome không làm mất sự kiện onend
function speakSeg(seg, i) {
  return new Promise((resolve) => {
    if (!synth) return resolve();
    const u = new SpeechSynthesisUtterance(seg.text);
    u.lang = seg.lang === "vi" ? "vi-VN" : "en-US";
    const v = pickVoice(seg.lang); if (v) u.voice = v;
    u.rate = S.rate; u.pitch = S.pitch;
    liveUtterances.push(u); if (liveUtterances.length > 6) liveUtterances.shift();
    let gotBoundary = false, fallback;
    const safety = setTimeout(done, seg.text.length * 150 / S.rate + 5000);
    function done() { clearTimeout(fallback); clearTimeout(safety); mouthDriver.stop(); resolve(); }
    u.onstart = () => {
      highlightSeg(i);
      face.question = /\?\s*$/.test(seg.text);
      fallback = setTimeout(() => { if (!gotBoundary) mouthDriver.playText(seg.text, S.rate); }, 250);
    };
    u.onboundary = (e) => {
      if (e.name && e.name !== "word") return;
      gotBoundary = true;
      const rest = seg.text.slice(e.charIndex);
      const word = (rest.match(/^[^\s]+/) || [""])[0];
      mouthDriver.playWord(word, S.rate);
      face.nod = 1;
      highlightWord(i, e.charIndex);
    };
    u.onend = done; u.onerror = done;
    synth.speak(u);
  });
}
async function speakSegments(segs) {
  const my = ++speakToken;
  if (synth) { synth.cancel(); await new Promise((r) => setTimeout(r, 60)); }
  if (my !== speakToken) return false;
  setState("speaking");
  $("#botLine").classList.add("playing");
  for (let i = 0; i < segs.length; i++) {
    if (my !== speakToken) return false;
    await speakSeg(segs[i], i);
  }
  $("#botLine").classList.remove("playing");
  face.question = false;
  return my === speakToken;
}
function stopSpeaking() {
  speakToken++;
  if (synth) synth.cancel();
  mouthDriver.stop();
  $("#botLine").classList.remove("playing");
}

// ---- Phụ đề ----
function renderBotLine(segs) {
  const box = $("#botLine");
  box.innerHTML = "";
  segs.forEach((s, i) => {
    const div = document.createElement("div");
    div.className = "seg seg-" + s.lang; div.dataset.i = i;
    let pos = 0;
    s.text.split(/(\s+)/).forEach((tok) => {
      if (!tok) return;
      if (/^\s+$/.test(tok)) div.append(tok);
      else { const sp = document.createElement("span"); sp.className = "w"; sp.dataset.start = pos; sp.textContent = tok; div.append(sp); }
      pos += tok.length;
    });
    box.append(div);
  });
  $("#subs").scrollTop = 0;
}
function highlightSeg(i) {
  document.querySelectorAll("#botLine .seg").forEach((el) => el.classList.toggle("now", +el.dataset.i === i));
  document.querySelectorAll("#botLine .w.now").forEach((el) => el.classList.remove("now"));
  const el = document.querySelector(`#botLine .seg[data-i="${i}"]`);
  if (el) el.scrollIntoView({ block: "nearest" });
}
function highlightWord(i, charIndex) {
  const seg = document.querySelector(`#botLine .seg[data-i="${i}"]`);
  if (!seg) return;
  let pick = null;
  seg.querySelectorAll(".w").forEach((w) => { w.classList.remove("now"); if (+w.dataset.start <= charIndex) pick = w; });
  if (pick) pick.classList.add("now");
}
function showKid(text, live) {
  const el = $("#kidLine");
  el.textContent = text ? "🧒 " + text : "";
  el.classList.toggle("live", !!live);
}

// ---- Lịch sử hiển thị ----
const logArr = [];
function logMsg(type, text) { logArr.push({ type, text }); if (logArr.length > 200) logArr.shift(); }
function note(text) {
  logMsg("n", text);
  const box = $("#botLine");
  box.classList.remove("playing");
  box.innerHTML = "";
  const d = document.createElement("div"); d.className = "seg seg-vi"; d.textContent = "ℹ️ " + text;
  box.append(d);
}

/* =========================================================
   4. NGHE
   ========================================================= */
let awake = false, busy = false, lastActivity = Date.now();
const markActivity = () => (lastActivity = Date.now());

// ---- Âm thanh micro (đo âm lượng + ghi âm cho chế độ Gemini) ----
const audio = { ctx: null, analyser: null, buf: null, rms: 0 };
const vad = { armed: false, recording: false, pre: [], chunks: [], speechMs: 0, silenceMs: 0, totalMs: 0 };
const threshold = () => .06 * Math.pow(.7, (S.sensitivity || 5) - 1);

async function initAudio() {
  if (audio.ctx) { if (audio.ctx.state === "suspended") audio.ctx.resume(); return true; }
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch {
    note("Chưa được phép dùng micro. Bấm vào biểu tượng ổ khóa cạnh thanh địa chỉ để cho phép, rồi tải lại trang.");
    return false;
  }
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const src = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser(); analyser.fftSize = 1024;
  src.connect(analyser);
  const proc = ctx.createScriptProcessor(4096, 1, 1);
  const mute = ctx.createGain(); mute.gain.value = 0;
  src.connect(proc); proc.connect(mute); mute.connect(ctx.destination);
  proc.onaudioprocess = (e) => onPcm(e.inputBuffer.getChannelData(0));
  Object.assign(audio, { ctx, analyser, buf: new Float32Array(analyser.fftSize) });
  return true;
}
function readLevel() {
  if (!audio.analyser) return;
  audio.analyser.getFloatTimeDomainData(audio.buf);
  let s = 0; for (let i = 0; i < audio.buf.length; i++) s += audio.buf[i] * audio.buf[i];
  audio.rms = Math.sqrt(s / audio.buf.length);
  const target = face.state === "listening" ? Math.min(1, audio.rms * 9) : 0;
  face.level += (target - face.level) * .3;
  $("#micBtn").style.setProperty("--lvl", face.level.toFixed(2));
  if ($("#setDlg").open) {
    const pos = (r) => Math.max(0, Math.min(1, (Math.log10(Math.max(r, 1e-4)) + 3) / 2.3)) * 100;
    $("#meterFill").style.width = pos(audio.rms) + "%";
    $("#meterTh").style.left = pos(threshold()) + "%";
  }
}

function onPcm(data) {
  if (!vad.armed) return;
  const ms = data.length / audio.ctx.sampleRate * 1000;
  let s = 0; for (let i = 0; i < data.length; i++) s += data[i] * data[i];
  const rms = Math.sqrt(s / data.length);
  const copy = new Float32Array(data);
  const th = threshold();
  if (!vad.recording) {
    vad.pre.push(copy); if (vad.pre.length > 4) vad.pre.shift();
    if (rms > th) {
      Object.assign(vad, { recording: true, chunks: vad.pre.slice(), pre: [], speechMs: ms, silenceMs: 0, totalMs: ms });
      showKid("…", true); markActivity();
    } else if (S.talkMode === "push" && Date.now() - lastActivity > 9000) {
      disarm(); setState("idle"); showKid("");
    } else if (S.talkMode === "auto" && Date.now() - lastActivity > SLEEP_AFTER_MS) {
      goSleep();
    }
    return;
  }
  vad.chunks.push(copy); vad.totalMs += ms;
  if (rms > th) { vad.speechMs += ms; vad.silenceMs = 0; } else vad.silenceMs += ms;
  if (vad.silenceMs > 900 || vad.totalMs > 15000) finishRecording();
}
function disarm() { Object.assign(vad, { armed: false, recording: false, pre: [], chunks: [] }); }
function finishRecording() {
  const chunks = vad.chunks, speech = vad.speechMs;
  disarm();
  if (speech < 350) { showKid(""); afterNothingHeard(); return; }
  setState("thinking");
  encodeWavBase64(chunks, audio.ctx.sampleRate).then((b64) => converse({ audio: b64 }));
}
function encodeWavBase64(chunks, sr) {
  const target = Math.min(16000, sr), ratio = sr / target;
  let len = 0; chunks.forEach((c) => (len += c.length));
  const merged = new Float32Array(len); let o = 0; chunks.forEach((c) => { merged.set(c, o); o += c.length; });
  const outLen = Math.floor(len / ratio);
  const pcm = new Int16Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const a = Math.floor(i * ratio), b = Math.min(len, Math.floor((i + 1) * ratio));
    let sum = 0, n = 0; for (let j = a; j < b; j++) { sum += merged[j]; n++; }
    const v = Math.max(-1, Math.min(1, n ? sum / n : 0));
    pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
  }
  const buffer = new ArrayBuffer(44 + pcm.length * 2), dv = new DataView(buffer);
  const ws = (off, str) => { for (let i = 0; i < str.length; i++) dv.setUint8(off + i, str.charCodeAt(i)); };
  ws(0, "RIFF"); dv.setUint32(4, 36 + pcm.length * 2, true); ws(8, "WAVE"); ws(12, "fmt ");
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, target, true); dv.setUint32(28, target * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
  ws(36, "data"); dv.setUint32(40, pcm.length * 2, true);
  new Int16Array(buffer, 44).set(pcm);
  return new Promise((res) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(",")[1]);
    r.readAsDataURL(new Blob([buffer], { type: "audio/wav" }));
  });
}

// ---- Nhận giọng của trình duyệt ----
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, recCancelled = false;
function browserLang() {
  if (S.lang === "en") return "en-US";
  if (S.lang === "vi") return "vi-VN";
  return S.browserLang;
}
function startBrowserASR() {
  if (!SR) { note("Trình duyệt này không có nhận giọng nói. Dùng Chrome/Edge, hoặc chuyển sang “Gemini nghe âm thanh” trong Cài đặt."); return; }
  recCancelled = false;
  rec = new SR();
  const rec_lang = browserLang().startsWith("vi") ? "vi" : "en";
  rec.lang = browserLang(); rec.interimResults = true; rec.continuous = false;
  let finalText = "";
  rec.onresult = (ev) => {
    let interim = ""; finalText = "";
    for (let i = 0; i < ev.results.length; i++) {
      const r = ev.results[i];
      if (r.isFinal) finalText += r[0].transcript; else interim += r[0].transcript;
    }
    showKid((finalText + " " + interim).trim(), true); markActivity();
  };
  rec.onerror = (ev) => {
    if (ev.error === "not-allowed" || ev.error === "service-not-allowed") { recCancelled = true; note("Chưa được phép dùng micro. Bấm biểu tượng ổ khóa cạnh thanh địa chỉ để cho phép."); setState("idle"); }
    else if (ev.error === "network") { recCancelled = true; note("Nhận giọng của trình duyệt cần có internet."); setState("idle"); }
  };
  rec.onend = () => {
    rec = null;
    if (recCancelled) return;
    const t = finalText.trim();
    if (t) converse({ text: t, lang: rec_lang }); else { showKid(""); afterNothingHeard(); }
  };
  try { rec.start(); setState("listening"); } catch { rec = null; }
}

// ---- Điều khiển nghe chung ----
async function startListening() {
  if (!awake || busy) return;
  if (face.state === "speaking") stopSpeaking();
  if (face.state === "sleeping") wakeUp();
  markActivity();
  if (S.asr === "gemini") {
    if (!(await initAudio())) return;
    Object.assign(vad, { armed: true, recording: false, pre: [], chunks: [], speechMs: 0, silenceMs: 0, totalMs: 0 });
    setState("listening");
  } else startBrowserASR();
}
function stopListening() {
  if (S.asr === "gemini") {
    if (vad.recording) finishRecording(); else { disarm(); setState("idle"); showKid(""); }
  } else if (rec) rec.stop();
}
function cancelListening() {
  disarm();
  if (rec) { recCancelled = true; try { rec.abort(); } catch {} rec = null; }
}
function afterNothingHeard() {
  if (S.talkMode === "auto" && awake && face.state !== "sleeping") {
    if (Date.now() - lastActivity > SLEEP_AFTER_MS) goSleep();
    else { setState("idle"); setTimeout(() => { if (face.state === "idle" && !busy) startListening(); }, 250); }
  } else setState("idle");
}
function goSleep() {
  cancelListening(); stopSpeaking();
  setState("sleeping"); showKid("");
}
function wakeUp() { setState("idle"); markActivity(); setExpression("happy", 1500); face.waveUntil = performance.now() + 1200; }

/* =========================================================
   5. GOOGLE SHEET & ÔN BÀI
   ========================================================= */
let sheetRows = null;
let scope = { items: [], words: [] };
const lesson = { active: false, cards: [], idx: 0, results: [], done: false };

function normalizeUnitId(unitStr) {
  if (!unitStr) return 0;
  const parts = unitStr.split("-");
  if (parts.length < 3) return 0;
  const [cls, les, part] = parts;
  return parseInt(cls, 10) * 1000 + parseInt(les, 10) * 10 + parseInt(part, 10) || 0;
}
const cell = (r, i) => (r[i] || "").toString().trim();
function rowToItem(r) {
  const lessonName = cell(r, COL.lessonName);
  return {
    lessonName, unitNum: normalizeUnitId(lessonName),
    vocab: cell(r, COL.vocab).split(/[/;,]/)[0].trim(),
    vi: cell(r, COL.vi).replace(/\s*\/\s*/g, " ").trim(),
    topic: cell(r, COL.topic), sentence: cell(r, COL.sentence),
    question: cell(r, COL.question), answer: cell(r, COL.answer)
  };
}
function sheetStatus(t) { $("#sheetStatus").textContent = t; }

async function loadSheet() {
  if (typeof SHEET_URL === "undefined") { sheetStatus("Không tìm thấy link.js (SHEET_URL). Ôn bài theo Sheet chưa dùng được."); return null; }
  try {
    sheetStatus("Đang tải dữ liệu Google Sheet…");
    const res = await fetch(SHEET_URL);
    const rows = await res.json();
    sheetRows = Array.isArray(rows) ? rows : [];
    fillSheetSelects();
    sheetStatus(`Đã tải ${sheetRows.length} dòng dữ liệu.`);
    return sheetRows;
  } catch (e) {
    console.error(e); sheetStatus("Không tải được Google Sheet."); return null;
  }
}
function fillSheetSelects() {
  const items = sheetRows.map(rowToItem);
  const units = new Map();
  items.forEach((it) => { if (it.unitNum && !units.has(it.unitNum)) units.set(it.unitNum, it.lessonName); });
  const opts = [...units.entries()].sort((a, b) => a[0] - b[0])
    .map(([n, name]) => `<option value="${n}">${escapeHTML(name)}</option>`).join("");
  $("#s_rangeStart").innerHTML = opts; $("#s_rangeEnd").innerHTML = opts;
  if (!S.rangeStart && units.size) S.rangeStart = String([...units.keys()].sort((a, b) => a - b)[0]);
  if (!S.rangeEnd && units.size) S.rangeEnd = String([...units.keys()].sort((a, b) => b - a)[0]);
  $("#s_rangeStart").value = S.rangeStart; $("#s_rangeEnd").value = S.rangeEnd;
  const topics = [...new Set(items.map((i) => i.topic).filter(Boolean))].sort();
  $("#s_topic").innerHTML = `<option value="all">Tất cả chủ đề</option>` +
    topics.map((t) => `<option value="${escapeHTML(t)}">${escapeHTML(t)}</option>`).join("");
  $("#s_topic").value = topics.includes(S.topic) ? S.topic : "all";
}
function escapeHTML(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]); }

// Mã bài lớn nhất của lớp (giống listening3). Trả về null nếu không xác định được.
async function getMaxLessonCode() {
  const trainerClass = localStorage.getItem("trainerClass")?.trim() || "";
  if (!trainerClass || typeof SHEET_BAI_HOC === "undefined") return null;
  try {
    const rows = await (await fetch(SHEET_BAI_HOC)).json();
    const list = rows.map((r) => (cell(r, 0) === trainerClass && cell(r, 2) ? parseInt(cell(r, 2), 10) : null))
      .filter((v) => typeof v === "number" && !isNaN(v));
    return list.length ? Math.max(...list) : null;
  } catch { return null; }
}

async function refreshScope() {
  if (!sheetRows) await loadSheet();
  if (!sheetRows) { scope = { items: [], words: [] }; return; }
  let lo = 0, hi = Infinity;
  if (S.scopeMode === "hoc") {
    const max = await getMaxLessonCode();
    if (max) { hi = max; lo = Math.floor(max / 1000) * 1000; } // từ đầu khối lớp đến bài đã học
    else sheetStatus("Chưa xác định được lớp (trainerClass). Đang dùng toàn bộ dữ liệu.");
  } else {
    lo = +S.rangeStart || 0; hi = +S.rangeEnd || Infinity;
    if (lo > hi) [lo, hi] = [hi, lo];
  }
  const items = sheetRows.map(rowToItem).filter((it) =>
    it.unitNum && it.unitNum >= lo && it.unitNum <= hi && it.vocab && (S.topic === "all" || it.topic === S.topic));
  scope = { items, words: [...new Set(items.map((i) => i.vocab))] };
}

function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function selectAcrossUnits(items, count) {
  const map = {};
  items.forEach((it) => (map[it.lessonName] ||= []).push(it));
  const names = shuffle(Object.keys(map));
  const picked = [];
  let i = 0, guard = 0;
  while (picked.length < count && guard < count * 6 && names.length) {
    const pool = map[names[i % names.length]].filter((r) => !picked.includes(r));
    if (pool.length) picked.push(pool[Math.floor(Math.random() * pool.length)]);
    i++; guard++;
  }
  return picked.sort((a, b) => a.unitNum - b.unitNum);
}
function buildCards() {
  const hasQA = (it) => it.question && it.answer;
  const hasRep = (it) => it.sentence || it.answer;
  const usable = scope.items.filter((it) => S.lessonKind === "qa" ? hasQA(it) : S.lessonKind === "repeat" ? hasRep(it) : hasQA(it) || hasRep(it));
  return selectAcrossUnits(usable, +S.cardCount).map((it) => {
    let kind = S.lessonKind;
    if (kind === "mix") kind = hasQA(it) && (Math.random() < .65 || !hasRep(it)) ? "qa" : "repeat";
    return { ...it, kind };
  });
}

async function startLesson() {
  if (!awake) return;
  stopSpeaking(); cancelListening();
  await refreshScope();
  const cards = buildCards();
  if (!cards.length) { note("Không đủ dữ liệu trong phạm vi này để ôn. Thử chọn dãy bài rộng hơn hoặc “Tất cả chủ đề”."); return; }
  Object.assign(lesson, { active: true, cards, idx: 0, results: [], done: false });
  history = [];
  updateLessonUI();
  converse({ text: "(Bắt đầu buổi ôn bài. Chào bé thật ngắn rồi vào thẻ đầu tiên.)", hidden: true });
}
function finishLesson() {
  lesson.done = true;
  const correct = lesson.results.filter((r) => r === "correct").length;
  const total = lesson.cards.length;
  const all = store.get("result_robot", []);
  all.push({ date: new Date().toISOString(), correct, total, cards: lesson.cards.map((c, i) => ({ vocab: c.vocab, result: lesson.results[i] || "skip" })) });
  store.set("result_robot", all.slice(-50));
  logMsg("n", `Ôn xong: đúng ${correct}/${total}`);
  updateLessonUI();
}
function updateLessonUI() {
  const isLesson = S.activity === "lesson";
  $("#lessonBtn").hidden = !isLesson || !awake;
  $("#lessonBtn").textContent = lesson.active ? "↻ Ôn lại từ đầu" : "▶ Bắt đầu ôn bài";
  $("#progressChip").hidden = !(isLesson && lesson.active);
  const n = lesson.cards.length;
  if (lesson.done) {
    const correct = lesson.results.filter((r) => r === "correct").length;
    $("#progress").textContent = `Xong ${correct}/${n}`;
  } else $("#progress").textContent = `${Math.min(lesson.idx + 1, n)}/${n}`;
  updateChest();
}
function updateChest() {
  let word = "Hi!", sub = "";
  if (S.activity === "lesson" && lesson.active) {
    if (lesson.done) {
      word = "★ " + lesson.results.filter((r) => r === "correct").length + "/" + lesson.cards.length; sub = "Giỏi lắm!";
    } else {
      const c = lesson.cards[lesson.idx];
      word = S.showHint ? c.vocab : "?";
      sub = (c.kind === "qa" ? "Hỏi – đáp" : "Nói theo") + ` · ${lesson.idx + 1}/${lesson.cards.length}`;
    }
  } else if (face.state === "sleeping") word = "z z z";
  F.chestWord.textContent = word;
  F.chestWord.setAttribute("font-size", word.length > 9 ? Math.max(14, 26 - (word.length - 9) * 1.5) : 26);
  F.chestSub.textContent = sub;
}

/* =========================================================
   6. GEMINI + PROMPT
   ========================================================= */
let history = []; // {role:"user"|"model", text}

const LEVELS = {
  kinder: "a preschool child (4-6 years old) who knows only a few English words",
  g12: "a grade 1-2 student (6-8 years old), a beginner",
  g35: "a grade 3-5 student (8-11 years old), around CEFR A1",
  g69: "a lower-secondary student (11-15 years old), around CEFR A2"
};
const PERSONAS = {
  cute: "adorable and playful like a little cartoon robot; you sometimes use cute sounds like 'beep boop', 'yay', 'oopsie'",
  funny: "funny and silly; you make small kid-friendly jokes, puns and playful exaggerations, never mean",
  gentle: "gentle, calm and very patient, like a kind older sibling; soft and warm words",
  teacher: "a clear, structured teacher: friendly but focused on the lesson, giving clear model sentences",
  energetic: "super energetic like a sports coach or superhero; you cheer a lot ('Awesome!', 'Power up!')"
};
function cardDesc(c) {
  return `target word "${c.vocab}"; Vietnamese meaning "${c.vi}"; example question "${c.question}"; example answer "${c.answer}"; example sentence "${c.sentence || c.answer}"`;
}
function kindDesc(c) {
  return c.kind === "qa"
    ? "Q&A: ask a question like the example question; the child answers like the example answer"
    : "say-after-me: say a short sentence like the example sentence (keep it exactly repeatable), the child repeats it";
}

function correctionRule() {
  if (S.correction === "off") return "DO NOT CORRECT the child. Never say \"You can say...\" or \"Say it like this\", never point out grammar or pronunciation mistakes. Just understand the meaning and keep the conversation going naturally. Never say \"wrong\".";
  if (S.correction === "always") return "Correct mistakes gently every time: praise first, then model the right sentence (\"You can say: ...\"). Never say \"wrong\".";
  return "Correct only SOMETIMES: only when a mistake hides the meaning or is about today's target word/pattern, and at most about once every 3 or 4 turns. When you do, recast naturally inside your reply (e.g. child: \"cat on box\" -> you: \"Yes! The cat is on the box!\") instead of saying \"You can say\". Most of the time just respond to the meaning. Never say \"wrong\".";
}
function systemPrompt() {
  const langRule = {
    en: "LANGUAGE: ENGLISH ONLY. The child speaks English. Reply ONLY in English with very simple words. Never write Vietnamese. Use only [EN] lines.",
    vi: "LANGUAGE: VIETNAMESE ONLY. The child speaks Vietnamese. Reply ONLY in Vietnamese, use only [VI] lines. You still help the child learn English: you may put a short English word or phrase inside a Vietnamese sentence (e.g. Con dơi tiếng Anh là \"bat\" đó), but never write a full English sentence and never give translations line by line.",
    bi: "LANGUAGE: ONE LANGUAGE PER REPLY, MIRRORING THE CHILD. The child may speak English or Vietnamese. Reply ONLY in the language of the child's latest turn: if they spoke English, reply only in English ([EN] lines); if they spoke Vietnamese (or mostly Vietnamese), reply only in Vietnamese ([VI] lines). Never translate your reply into the other language."
  }[S.lang] || "";
  const cueRule = S.lang === "en"
    ? "describe it in very simple English, make a tiny riddle, or say what sound/colour/size it has"
    : "say the Vietnamese meaning, describe it, or make a tiny riddle";

  let activity;
  if (S.activity === "lesson" && lesson.active && !lesson.done) {
    const cur = lesson.cards[lesson.idx], next = lesson.cards[lesson.idx + 1];
    activity = `LESSON PRACTICE. The cards come from the class textbook. Use them as a GUIDE, not a script:
- Rephrase naturally and vary your wording every time; add a tiny playful comment if it fits. Keep the target word and the sentence pattern.
- There is no picture, so give a cue so the child can answer: ${cueRule}. You may also give a hint of the answer's first words if the child is stuck.
- Accept any answer with the right meaning, even with small speech-recognition mistakes. ${S.correction === "off" ? "If close enough, accept it and move on; do not make the child repeat." : "If close, praise, say the full sentence naturally once, and let them try again. Max 2 tries per card."}
- When the child has answered the current card, add a line [RESULT:correct] or [RESULT:close] or [RESULT:wrong], then a line [NEXT], and in the SAME reply move on smoothly to the next card.
- Never output [NEXT] before the child has tried the current card. If the child chats about something else, reply briefly and kindly, then come back to the card.
Progress: card ${lesson.idx + 1} of ${lesson.cards.length}.
CURRENT CARD (${kindDesc(cur)}): ${cardDesc(cur)}.
NEXT CARD: ${next ? `(${kindDesc(next)}): ${cardDesc(next)}.` : "none, this is the last card. After it, cheer, say today's practice is finished, and invite the child to chat."}`;
  } else {
    activity = "FREE CHAT: have a warm, playful conversation. Ask one simple question at a time.";
    if (S.activity === "lesson" && lesson.done) activity += " The lesson cards are finished; chat freely using the words practised.";
    if (S.useSheetInFree && scope.items.length) {
      const ex = shuffle(scope.items.filter((i) => i.question && i.answer).slice()).slice(0, 8)
        .map((i) => `"${i.question}" -> "${i.answer}"`).join("; ");
      activity += `\nThe class has learned these words: ${scope.words.slice(0, 60).join(", ")}.
Prefer topics and questions that use these words. Example question/answer patterns from class (use as inspiration, vary them): ${ex}.`;
    }
  }

  return `You are ${S.name}, a tiny robot buddy who helps a Vietnamese child practise speaking English. You are shown on a classroom screen.
Your personality: ${PERSONAS[S.personality]}.${S.customStyle ? `\nExtra style wishes from the teacher: ${S.customStyle}` : ""}
The child is ${LEVELS[S.level]}.
${langRule}

${activity}

Rules:
- Very short replies: 1 to 3 short sentences (translations do not count). Simple, common words.
- The child's words may come from speech recognition with mistakes. Focus on meaning. If you really cannot understand, kindly ask them to say it again.
- ${correctionRule()}
- Always end with one simple question or a clear thing for the child to say.
- Never ask for personal information (address, phone, school name, photos). Avoid scary, violent, romantic or adult topics; steer back kindly.
- No emoji, no markdown, no lists.

OUTPUT FORMAT (strict):
- If the child's turn is AUDIO: first line [KID] followed by exactly what the child said, in the language spoken. If the audio has no clear child speech (only noise, silence, music, your own voice, or adults far away), reply with ONLY [NOISE].
- Then a line [MOOD:x] where x is one of: ${MOODS.join(", ")}. Choose it to match your reply's feeling.
- Optional line [STAR] when the child just said a good English sentence by themselves.
- Lesson only: [RESULT:...] and [NEXT] lines as described above.
- Then the spoken lines, each starting with [EN] or [VI].`;
}

async function callGemini(input) {
  const contents = history.slice(-MAX_HISTORY).map((m) => ({ role: m.role, parts: [{ text: m.text }] }));
  if (contents.length && contents[0].role === "model") contents.unshift({ role: "user", parts: [{ text: "(Bé vừa đánh thức robot.)" }] });
  const parts = input.audio
    ? [{ inline_data: { mime_type: "audio/wav", data: input.audio } }, { text: "(AUDIO: ghi âm lượt nói của bé.)" }]
    : [{ text: input.text }];
  if (contents.length && contents[contents.length - 1].role === "user") contents[contents.length - 1].parts.push(...parts);
  else contents.push({ role: "user", parts });

  const keys = getKeys();
  if (!keys.length) { const e = new Error("no keys"); e.status = 0; throw e; }
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(S.model)}:generateContent`;
  const body = JSON.stringify({
    system_instruction: { parts: [{ text: systemPrompt() }] },
    contents,
    generationConfig: { temperature: .9, maxOutputTokens: 700 }
  });

  // Thử lần lượt từng key; key nào hết lượt thì chuyển sang key sau
  let lastErr = null;
  const now = Date.now();
  for (let n = 0; n < keys.length; n++) {
    const i = (keyCursor + n) % keys.length;
    if ((keyRest[i] || 0) > now) continue;
    let res;
    try {
      res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": keys[i] }, body });
    } catch (err) { lastErr = Object.assign(new Error(err.message), { status: -1 }); continue; }
    usage.count++; saveUsage();
    if (res.ok) {
      keyCursor = i;
      const data = await res.json();
      return (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("").trim();
    }
    let msg = ""; try { msg = (await res.json()).error?.message || ""; } catch {}
    const keyProblem = res.status === 429 || res.status === 403 || (res.status === 400 && /api key/i.test(msg));
    if (keyProblem) {
      // hết lượt theo phút: nghỉ 1 phút; hết lượt trong ngày: nghỉ 30 phút; key hỏng: nghỉ 10 phút
      keyRest[i] = now + (res.status === 429 ? (/per ?day|PerDay/i.test(msg) ? 30 * 60e3 : 60e3) : 10 * 60e3);
      console.warn(`API key số ${i + 1} lỗi ${res.status}, chuyển sang key khác`);
      keyCursor = (i + 1) % keys.length;
      lastErr = Object.assign(new Error(msg), { status: 429 });
      continue;
    }
    throw Object.assign(new Error(msg), { status: res.status }); // lỗi khác (model sai…)
  }
  throw lastErr || Object.assign(new Error("all keys resting"), { status: 429 });
}

const VI_CHARS = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;
// Ngôn ngữ robot phải trả lời trong lượt này
function replyLang(input, r) {
  if (S.lang === "en" || S.lang === "vi") return S.lang;
  if (input.hidden) return "en";
  if (input.audio) return VI_CHARS.test(r.kid || "") ? "vi" : (r.segs[0]?.lang || "en");
  if (input.lang) return input.lang;                  // nhận giọng trình duyệt: theo nút EN/VI
  return VI_CHARS.test(input.text || "") ? "vi" : "en"; // gõ chữ: đoán theo dấu tiếng Việt
}
// Chỉ giữ đúng 1 ngôn ngữ; nếu AI lỡ viết toàn ngôn ngữ kia thì vẫn đọc bằng giọng đúng
function enforceLang(segs, lang) {
  const keep = segs.filter((s) => s.lang === lang);
  return keep.length ? keep : segs.map((s) => ({ ...s, lang }));
}
function parseReply(raw) {
  const out = { kid: "", mood: "neutral", star: false, result: null, next: false, noise: false, segs: [] };
  const parts = raw.replace(/\*+/g, "").split(/(\[(?:EN|VI|KID|STAR|NEXT|NOISE|MOOD:\s*[a-z]+|RESULT:\s*[a-z]+)\])/i);
  let mode = null;
  for (const p of parts) {
    const tag = p.match(/^\[(EN|VI|KID|STAR|NEXT|NOISE|MOOD:\s*([a-z]+)|RESULT:\s*([a-z]+))\]$/i);
    if (tag) {
      const t = tag[1].toUpperCase();
      if (t === "EN" || t === "VI" || t === "KID") mode = t.toLowerCase();
      else if (t === "STAR") out.star = true;
      else if (t === "NEXT") out.next = true;
      else if (t === "NOISE") out.noise = true;
      else if (t.startsWith("MOOD")) out.mood = MOODS.includes(tag[2].toLowerCase()) ? tag[2].toLowerCase() : "neutral";
      else if (t.startsWith("RESULT")) out.result = tag[3].toLowerCase();
      continue;
    }
    const txt = p.replace(/\s+/g, " ").trim();
    if (!txt) continue;
    if (mode === "kid") { out.kid += (out.kid ? " " : "") + txt; mode = null; continue; }
    const lang = mode || (VI_CHARS.test(txt) ? "vi" : "en");
    out.segs.push({ lang, text: txt });
  }
  return out;
}

/* =========================================================
   7. ĐIỀU PHỐI HỘI THOẠI
   ========================================================= */
async function converse(input) {
  if (busy) return;
  busy = true;
  cancelListening();
  setState("thinking");
  if (input.text && !input.hidden) { showKid(input.text); logMsg("k", input.text); }
  try {
    const raw = await callGemini(input);
    const r = parseReply(raw);
    if (r.noise || (!r.segs.length && input.audio)) {
      busy = false; showKid(""); afterNothingHeard(); return;
    }
    if (input.audio) { showKid(r.kid || "…"); logMsg("k", r.kid || "(ghi âm)"); }
    history.push({ role: "user", text: input.text || r.kid || "(bé nói)" });
    history.push({ role: "model", text: raw });
    if (history.length > 40) history = history.slice(-40);

    const want = replyLang(input, r);
    if (!r.segs.length) r.segs.push(want === "vi" ? { lang: "vi", text: "Bạn nói lại giúp mình nhé?" } : { lang: "en", text: "Can you say that again?" });
    r.segs = enforceLang(r.segs, want);
    logMsg("r", r.segs.map((s) => s.text).join(" "));

    // bài học
    if (lesson.active && !lesson.done) {
      if (r.result) lesson.results[lesson.idx] = r.result;
      if (r.next) {
        lesson.idx++;
        if (lesson.idx >= lesson.cards.length) finishLesson();
      }
      updateLessonUI();
    }
    if (r.star || (r.result === "correct")) starPop();

    setExpression(r.mood, 4500);
    if (r.mood === "proud" || r.mood === "laugh") face.waveUntil = performance.now() + 1500;
    renderBotLine(r.segs);
    busy = false;
    const finished = await speakSegments(r.segs);
    if (finished) finishTurn();
  } catch (e) {
    busy = false;
    setState("idle");
    if (e.status === 429) {
      note("Tất cả API key đều đang hết lượt. Robot nghỉ một lúc nhé (thử lại sau ít phút, hoặc thêm biến API mới trên Render rồi deploy lại).");
      goSleep();
    } else if (e.status === 0) {
      note("Chưa có API key. Kiểm tra biến API1, API2… và Build Command trên Render (xem hướng dẫn), hoặc nhập key dự phòng trong Cài đặt.");
    } else if (e.status === 404) {
      note(`Không tìm thấy model “${S.model}”. Chọn model khác trong Cài đặt.`);
    } else if (e.status === 400 || e.status === 403) {
      setExpression("surprised", 3000);
      note("Gemini từ chối yêu cầu." + (e.message ? " (" + e.message.slice(0, 160) + ")" : ""));
    } else {
      setExpression("sad", 3000);
      note("Không kết nối được với Gemini. Kiểm tra mạng rồi thử lại.");
    }
  }
}
function finishTurn() {
  setState("idle");
  markActivity();
  if (S.talkMode === "auto" && awake) setTimeout(() => { if (face.state === "idle" && !busy) startListening(); }, 350);
}
function starPop() {
  usage.stars++; saveUsage();
  setExpression("proud", 2500);
}

function greet() {
  const n = S.name;
  const segs = S.lang === "vi"
    ? [{ lang: "vi", text: `Chào bạn! Mình là ${n} nè. Bạn tên là gì?` }]
    : [{ lang: "en", text: `Hi! I'm ${n}. What's your name?` }];
  const tags = segs.map((s) => `[${s.lang.toUpperCase()}] ${s.text}`).join("\n");
  history = [{ role: "model", text: `[MOOD:happy]\n${tags}` }];
  logMsg("r", segs.map((s) => s.text).join(" "));
  setExpression("happy", 3500);
  face.waveUntil = performance.now() + 1800;
  renderBotLine(segs);
  speakSegments(segs).then((ok) => ok && finishTurn());
}

/* =========================================================
   8. GIAO DIỆN
   ========================================================= */
function updateControls() {
  const st = face.state, mic = $("#micBtn");
  mic.classList.toggle("on", st === "listening");
  mic.classList.toggle("sleep", st === "sleeping");
  mic.textContent = st === "sleeping" ? "💤" : st === "listening" && S.talkMode === "push" ? "⏹" : "🎤";
  const auto = S.talkMode === "auto";
  const status = {
    idle: auto ? "" : "Bấm micro để nói",
    listening: S.asr === "gemini" && !vad.recording ? "Đang nghe… cứ nói nhé" : "Đang nghe…",
    thinking: "Đang nghĩ…",
    speaking: "",
    sleeping: "Đang ngủ, chạm để đánh thức"
  }[st] || "";
  $("#status").textContent = awake ? status : "";
  $("#langQuick").hidden = !(S.lang === "bi" && S.asr === "browser");
  document.querySelectorAll("#langQuick button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.lang === S.browserLang));
  document.querySelectorAll("#modeQuick button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.mode === S.talkMode));
  updateChest();
}
function applySettingsToUI() {
  $("#botName").textContent = S.name;
  document.title = `${S.name} – bạn robot học tiếng Anh`;
  saveUsage();
  updateLessonUI();
  updateControls();
}
function saveSettings() { store.set("robot-settings", S); }

// ---- Cài đặt ----
const FIELDS = ["key", "model", "name", "personality", "customStyle", "level", "correction", "voiceEn", "voiceVi", "rate", "pitch",
  "lang", "asr", "talkMode", "sensitivity", "activity", "lessonKind", "scopeMode", "rangeStart", "rangeEnd", "topic", "cardCount"];
const CHECKS = ["showHint", "useSheetInFree"];
const NUMS = ["rate", "pitch", "sensitivity", "cardCount"];
const PROMPT_KEYS = ["name", "personality", "customStyle", "level", "correction", "lang", "activity", "lessonKind", "scopeMode", "rangeStart", "rangeEnd", "topic", "cardCount"];

function fillVoiceSelects() {
  const mk = (list, cur) => `<option value="">Tự chọn</option>` +
    list.map((v) => `<option value="${escapeHTML(v.name)}"${v.name === cur ? " selected" : ""}>${escapeHTML(v.name)} (${v.lang})</option>`).join("");
  $("#s_voiceEn").innerHTML = mk(voices.filter((v) => /^en/i.test(v.lang)), S.voiceEn);
  const vi = voices.filter((v) => /^vi/i.test(v.lang));
  $("#s_voiceVi").innerHTML = vi.length ? mk(vi, S.voiceVi) : `<option value="">Máy chưa có giọng tiếng Việt</option>`;
}
function openSettings() {
  FIELDS.forEach((k) => { const el = $("#s_" + k); if (el) el.value = S[k]; });
  CHECKS.forEach((k) => ($("#s_" + k).checked = !!S[k]));
  syncSliderLabels();
  const envN = Array.isArray(window.GEMINI_KEYS) ? window.GEMINI_KEYS.filter(Boolean).length : 0;
  $("#keyInfo").textContent = envN ? `Đang dùng ${envN} key từ Render (API1…API${envN}). Ô này để trống cũng được.` : "Chưa thấy key từ Render (keys.js). Có thể nhập tạm 1 key ở đây.";
  if (!sheetRows) loadSheet();
  if (S.asr === "gemini" || awake) initAudio();
  $("#setDlg").showModal();
}
function syncSliderLabels() {
  $("#rateVal").textContent = $("#s_rate").value + "x";
  $("#pitchVal").textContent = $("#s_pitch").value;
  $("#sensVal").textContent = $("#s_sensitivity").value + "/10";
}
["#s_rate", "#s_pitch", "#s_sensitivity"].forEach((id) => $(id).addEventListener("input", () => {
  syncSliderLabels();
  if (id === "#s_sensitivity") S.sensitivity = +$(id).value; // xem ngưỡng ngay trên thanh đo
}));
let afterSettings = null;
$("#settingsBtn").onclick = openSettings;
$("#setCancel").onclick = () => { S = Object.assign({}, DEFAULTS, store.get("robot-settings", {})); $("#setDlg").close(); };
$("#setSave").onclick = async () => {
  const before = JSON.stringify(PROMPT_KEYS.map((k) => S[k]));
  const prevAsr = S.asr, prevMode = S.talkMode;
  FIELDS.forEach((k) => { const el = $("#s_" + k); if (el) S[k] = NUMS.includes(k) ? +el.value : el.value.trim(); });
  CHECKS.forEach((k) => (S[k] = $("#s_" + k).checked));
  S.model ||= DEFAULTS.model; S.name ||= DEFAULTS.name;
  saveSettings();
  $("#setDlg").close();
  const changed = before !== JSON.stringify(PROMPT_KEYS.map((k) => S[k]));
  if (changed) {
    if (lesson.active) Object.assign(lesson, { active: false, cards: [], idx: 0, results: [], done: false });
    if (history.length > 1) history = history.slice(0, 1);
    if (S.activity === "lesson" || S.useSheetInFree) refreshScope();
  }
  if (awake && (prevAsr !== S.asr || prevMode !== S.talkMode)) {
    cancelListening(); setState("idle");
    if (S.talkMode === "auto") startListening();
  }
  applySettingsToUI();
  if (afterSettings) { const f = afterSettings; afterSettings = null; f(); }
};

// ---- Lịch sử ----
$("#historyBtn").onclick = () => {
  const box = $("#logList"); box.innerHTML = "";
  if (!logArr.length) box.innerHTML = `<div class="n">Chưa có gì.</div>`;
  logArr.forEach((m) => { const d = document.createElement("div"); d.className = m.type; d.textContent = m.text; box.append(d); });
  $("#logDlg").showModal(); box.scrollTop = box.scrollHeight;
};
$("#logClose").onclick = () => $("#logDlg").close();

// ---- Nút điều khiển ----
$("#micBtn").onclick = () => {
  if (!awake) return;
  const st = face.state;
  if (S.talkMode === "auto") {
    if (st === "sleeping" || st === "idle") startListening();
    else if (st === "listening") goSleep();          // tạm dừng rảnh tay
    else if (st === "speaking") { stopSpeaking(); finishTurn(); }
    return;
  }
  if (st === "listening") stopListening();
  else if (st !== "thinking") startListening();
};
$("#modeQuick").onclick = (e) => {
  const m = e.target.dataset?.mode; if (!m || m === S.talkMode) return;
  S.talkMode = m; saveSettings();
  cancelListening();
  if (face.state === "listening") setState("idle");
  updateControls();
  if (m === "auto" && awake && face.state !== "speaking" && !busy) startListening();
};
$("#langQuick").onclick = (e) => {
  const l = e.target.dataset?.lang; if (!l) return;
  S.browserLang = l; saveSettings(); updateControls();
  if (rec) { cancelListening(); setState("idle"); startListening(); }
};
$("#lessonBtn").onclick = startLesson;
$("#keyboardBtn").onclick = () => { $("#typeRow").hidden = !$("#typeRow").hidden; if (!$("#typeRow").hidden) $("#typed").focus(); };
function sendTyped() {
  const v = $("#typed").value.trim(); if (!v || busy) return;
  $("#typed").value = ""; stopSpeaking(); converse({ text: v });
}
$("#sendBtn").onclick = sendTyped;
$("#typed").addEventListener("keydown", (e) => { if (e.key === "Enter") sendTyped(); });

// Chạm vào robot: đang ngủ thì dậy, đang rảnh thì cười khúc khích
$("#stage").onclick = () => {
  if (!awake) return;
  if (face.state === "sleeping") { wakeUp(); if (S.talkMode === "auto") startListening(); return; }
  if (face.state === "idle" && !busy) { setExpression(Math.random() < .5 ? "laugh" : "shy", 1400); }
};
// Phím Space = bấm micro (tiện khi đứng lớp)
document.addEventListener("keydown", (e) => {
  if (e.code !== "Space" || e.target.closest("input,textarea,select,dialog")) return;
  e.preventDefault(); $("#micBtn").click();
});

// ---- Đánh thức ----
$("#wakeBtn").onclick = async () => {
  $("#wake").remove();
  awake = true;
  loadVoices();
  await initAudio(); // để mắt nhún theo giọng bé & chế độ Gemini nghe
  applySettingsToUI();
  if (S.activity === "lesson" || S.useSheetInFree) refreshScope();
  const begin = () => (S.activity === "lesson" ? startLesson() : greet());
  if (!getKeys().length) { note("Chưa tìm thấy API key từ Render (keys.js). Tạm thời có thể nhập key dự phòng trong Cài đặt."); afterSettings = begin; openSettings(); }
  else begin();
};

// ---- Khởi động ----
applySettingsToUI();
if (typeof SHEET_URL !== "undefined") loadSheet();
requestAnimationFrame(tick);

})();