import { PoseLandmarker, FilesetResolver }
  from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/+esm";

/* ============================ CẤU HÌNH ============================ */
export const CONFIG = {
  /* --- Pokémon --- */
  monScale: 0.28,            // chiều cao sprite (cấp 1) khi ở khoảng cách "gần" = 1.0
  monY: 0.36,                // vị trí dọc (0 = trên cùng, 1 = dưới cùng)
  farScale: 0.55,            // lúc ở xa: bé đi
  nearScale: 1.15,           // lúc lao lại gần: to lên
  stageSize: [1.0, 1.12, 1.3],       // Fushigidane / Fushigisou / Fushigibana to dần
  stageMaxAttacks: [1, 2, 4],        // số dây / lá tối đa cùng lúc theo từng dạng
  evolveLevels: [3, 5],              // cấp để lên Fushigisou, rồi Fushigibana (chế độ tiến hoá)
  // Vị trí nụ hoa (điểm yếu) so với tâm sprite, theo tỉ lệ rộng/cao sprite. Bấm D để xem và chỉnh.
  weakSpots: [{ x: 0.07, y: -0.30 }, { x: 0.04, y: -0.33 }, { x: 0.0, y: -0.37 }],

  /* --- Điểm nụ hoa --- */
  weakBase: 10,              // cú đầu tiên +10
  weakStep: 1,               // mỗi cú liên tiếp sau đó cộng thêm 1 (10, 11, 12, ...)
  weakTenBonus: 50,          // cứ 10 cú thì thưởng thêm
  weakCooldown: 0.45,        // giây giữa 2 lần tính điểm nụ hoa

  /* --- Luật chung --- */
  lives: 5,
  minPunchSpeed: 2.2,        // tốc độ tối thiểu để tính là "đấm" (bề rộng vai / giây)
  minElbowSpeed: 1.6,
  startApproach: 2.2,        // giây để đòn bay tới người (cấp 1, tốc độ "Vừa")
  minApproach: 1.0,
  startSpawn: 1.6,
  minSpawn: 0.6,
  ballsPerLevel: 8,
  scorePunch: 100,
  scoreElbow: 120,
  scoreBlock: 10,

  modelUrl: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
  wasmUrl: "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm",
  fallbackSprite: id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/${id}.gif`,
  debug: false,              // bấm phím D để bật/tắt vùng va chạm, vùng người, nụ hoa
};

const STAGES = [
  { id: 1, api: "bulbasaur", name: "Fushigidane" },
  { id: 2, api: "ivysaur",   name: "Fushigisou" },
  { id: 3, api: "venusaur",  name: "Fushigibana" },
];
const MODES  = { vine: { name: "Roi mây" }, leaf: { name: "Razor Leaf" } };
const SPEEDS = {
  slow:   { name: "Chậm",       mul: 1.5 },
  normal: { name: "Vừa",        mul: 1.0 },
  fast:   { name: "Nhanh",      mul: 0.78 },
  insane: { name: "Siêu nhanh", mul: 0.62 },
};
const DEFAULT_OPTS = { mode: "vine", species: 1, evolve: true, speed: "normal" };

/* ============================ TIỆN ÍCH ============================ */
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const rnd = (a, b) => a + Math.random() * (b - a);
const ease = t => t * t * (3 - 2 * t);
function distPointSeg(p, a, b) {
  const abx = b.x - a.x, aby = b.y - a.y, l2 = abx * abx + aby * aby;
  let t = l2 ? ((p.x - a.x) * abx + (p.y - a.y) * aby) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + abx * t), p.y - (a.y + aby * t));
}

/* Vẽ 1 chiếc lá nhọn 2 đầu (dùng cho Razor Leaf và chồi nhỏ trên roi mây) */
function drawLeaf(ctx, x, y, ang, L, Wd, c1, c2) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(-L, 0);
  ctx.bezierCurveTo(-L * 0.4, -Wd * 1.35, L * 0.5, -Wd * 1.15, L, 0);
  ctx.bezierCurveTo(L * 0.5, Wd * 1.15, -L * 0.4, Wd * 1.35, -L, 0);
  ctx.closePath();
  const g = ctx.createLinearGradient(-L, 0, L, 0);
  g.addColorStop(0, c1); g.addColorStop(1, c2);
  ctx.fillStyle = g; ctx.fill();
  ctx.lineJoin = "round"; ctx.lineWidth = Math.max(1.5, L * 0.07); ctx.strokeStyle = "#134d22"; ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(235,255,225,.7)"; ctx.lineWidth = Math.max(1, L * 0.045);
  ctx.beginPath(); ctx.moveTo(-L * 0.88, 0); ctx.lineTo(L * 0.85, 0); ctx.stroke();
  ctx.lineWidth = Math.max(1, L * 0.03); ctx.strokeStyle = "rgba(235,255,225,.4)";
  for (const k of [-0.4, 0, 0.4]) {
    for (const sgn of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(L * k, 0); ctx.lineTo(L * (k + 0.28), sgn * Wd * 0.8); ctx.stroke();
    }
  }
  ctx.restore();
}

function loadOpts() {
  const o = { ...DEFAULT_OPTS };
  try {
    const s = JSON.parse(localStorage.getItem("fight_opts") || "{}");
    if (MODES[s.mode]) o.mode = s.mode;
    if ([1, 2, 3].includes(s.species)) o.species = s.species;
    if (typeof s.evolve === "boolean") o.evolve = s.evolve;
    if (SPEEDS[s.speed]) o.speed = s.speed;
  } catch (e) {}
  return o;
}

/* ============================== GAME ============================== */
export class FightGame {
  constructor(cfg) {
    this.cfg = cfg;
    this.video = document.getElementById("cam");
    this.stageCv = document.getElementById("stage");   // lớp dưới: video
    this.sctx = this.stageCv.getContext("2d");
    this.fx = document.getElementById("fx");           // lớp trên: tay, roi, lá, hiệu ứng
    this.ctx = this.fx.getContext("2d");
    this.monEl = document.getElementById("mon");
    this.$ = id => document.getElementById(id);
    this.landmarker = null;
    this.sprites = null;
    this.state = "idle";           // idle | playing | over
    this.sm = {};
    this.prevPos = {};
    this.anchor = null;
    this.body = null;
    this.bodySeen = 0;
    this.lastVideoTime = -1;
    this.vl = { dw: 1, dh: 1, ox: 0, oy: 0 };
    this.time = 0;
    this.best = 0;
    this.opts = loadOpts();
    try { this.best = +localStorage.getItem("fight_best") || 0; } catch (e) {}

    const side = Math.random() < 0.5 ? "L" : "R";
    this.mon = {
      x: innerWidth * (side === "L" ? 0.15 : 0.85), y: innerHeight * cfg.monY,
      tx: innerWidth * (side === "L" ? 0.15 : 0.85), wt: 1, vx: 0, pulse: 0,
      loaded: false, nw: 1, nh: 1,
      side, cross: 0, over: false, needPick: false,
      phase: "far", phaseT: 1.5, depth: 0, scale: cfg.farScale,
    };
    this.resize();
    addEventListener("resize", () => this.resize());
    addEventListener("keydown", e => { if (e.key.toLowerCase() === "d") this.cfg.debug = !this.cfg.debug; });
    this.reset();
    this.last = performance.now();
    requestAnimationFrame(t => this.loop(t));
  }

  /* ---------- tuỳ chọn ---------- */
  setOpt(key, val) {
    this.opts[key] = val;
    try { localStorage.setItem("fight_opts", JSON.stringify(this.opts)); } catch (e) {}
    if (key === "species" && this.sprites && this.state !== "playing") {
      this.stage = val; this.swapSprite(this.stage);
    }
    this.updateHud();
  }

  /* ---------- khởi tạo: sprite (PokeAPI) + mô hình tay + webcam ---------- */
  probe(url) {
    return new Promise(res => {
      const im = new Image();
      im.onload = () => res({ w: im.naturalWidth, h: im.naturalHeight });
      im.onerror = () => res(null);
      im.src = url;
    });
  }

  async loadSprites() {
    if (this.sprites) return;
    const one = async st => {
      let url = null;
      try {
        const r = await fetch(`https://pokeapi.co/api/v2/pokemon/${st.api}`);
        if (!r.ok) throw new Error("PokeAPI " + r.status);
        const sp = (await r.json()).sprites || {};
        url = sp.other?.showdown?.front_default                          // GIF động, nét hơn
           || sp.versions?.["generation-v"]?.["black-white"]?.animated?.front_default
           || sp.front_default;
      } catch (e) { console.warn("PokeAPI lỗi cho", st.api, e); }
      let dims = url ? await this.probe(url) : null;
      if (!dims) { url = this.cfg.fallbackSprite(st.id); dims = await this.probe(url); }
      return { url, nw: dims?.w || 1, nh: dims?.h || 1, ok: !!dims };
    };
    this.sprites = await Promise.all(STAGES.map(one));
    this.stage = this.opts.species;
    this.swapSprite(this.stage);
  }

  swapSprite(stage) {
    const sp = this.sprites && this.sprites[stage - 1];
    if (!sp || !sp.ok) { this.monEl.style.display = "none"; this.mon.loaded = false; return; }
    if (this.monEl.getAttribute("src") !== sp.url) this.monEl.src = sp.url;
    this.mon.nw = sp.nw; this.mon.nh = sp.nh; this.mon.loaded = true;
    this.monEl.style.display = "block";
  }

  async loadLandmarker() {
    if (this.landmarker) return;
    const fileset = await FilesetResolver.forVisionTasks(this.cfg.wasmUrl);
    const make = delegate => PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: this.cfg.modelUrl, delegate },
      runningMode: "VIDEO", numPoses: 1,
      minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
    });
    try { this.landmarker = await make("GPU"); } catch (e) { this.landmarker = await make("CPU"); }
  }

  async init(setStatus) {
    if (this.landmarker && this.video.srcObject) return;
    setStatus("Đang tải Pokémon (PokeAPI) và mô hình nhận diện…");
    await Promise.all([this.loadSprites(), this.loadLandmarker()]);
    setStatus("Đang mở webcam…");
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" }, audio: false });
    this.video.srcObject = stream;
    await this.video.play();
    setStatus("");
  }

  reset() {
    this.score = 0; this.combo = 0; this.punches = 0; this.blocks = 0; this.resolved = 0;
    this.weakStreak = 0; this.weakHits = 0; this.weakCd = 0;
    this.lives = this.cfg.lives; this.level = 1;
    this.stage = this.opts.species;
    this.evo = null;
    this.balls = []; this.particles = []; this.texts = [];
    this.spawnT = 900; this.flash = 0;
    const m = this.mon;
    m.phase = "far"; m.phaseT = 1.5; m.depth = 0; m.scale = this.cfg.farScale;
    this.updateHud();
  }

  start() {
    this.reset();
    this.swapSprite(this.stage);
    this.state = "playing";
  }

  /* ---------- hiển thị / layout ---------- */
  resize() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    this.W = innerWidth; this.H = innerHeight;
    for (const [c, x] of [[this.stageCv, this.sctx], [this.fx, this.ctx]]) {
      c.width = this.W * dpr; c.height = this.H * dpr;
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }
  layoutVideo() {
    const vw = this.video.videoWidth || 1280, vh = this.video.videoHeight || 720;
    const s = Math.max(this.W / vw, this.H / vh);
    this.vl = { dw: vw * s, dh: vh * s, ox: (this.W - vw * s) / 2, oy: (this.H - vh * s) / 2 };
  }
  map(l) { // landmark chuẩn hoá -> toạ độ canvas (đã lật gương)
    const v = this.vl;
    return { x: v.ox + (1 - l.x) * v.dw, y: v.oy + l.y * v.dh };
  }

  updateHud() {
    this.$("score").textContent = this.score;
    this.$("combo").textContent = this.combo;
    this.$("punches").textContent = this.punches;
    this.$("blocks").textContent = this.blocks;
    this.$("weak").textContent = this.weakStreak;
    this.$("level").textContent = this.level;
    this.$("modeName").textContent = MODES[this.opts.mode].name;
    this.$("foeName").textContent = STAGES[(this.stage || this.opts.species) - 1].name;
    const lost = Math.max(0, this.cfg.lives - this.lives);
    this.$("lives").innerHTML = "♥".repeat(Math.max(0, this.lives)) + `<span class="lost">${"♥".repeat(lost)}</span>`;
  }

  /* ---------- Pokémon: kích thước, xa/gần, né vùng người ---------- */
  monSize(scale = this.mon.scale) {
    const h = this.H * this.cfg.monScale * this.cfg.stageSize[this.stage - 1] * scale;
    return { w: h * (this.mon.nw / this.mon.nh), h };
  }

  // Vùng có người (ngang) + đỉnh đầu; Pokémon không được đi vào vùng này
  playerZone() {
    const a = this.anchor;
    if (!a) return { l: this.W * 0.3, r: this.W * 0.7, top: this.H * 0.25 };
    return {
      l: Math.min(a.hx - a.S * 0.6, a.cx - a.S * 1.0),
      r: Math.max(a.hx + a.S * 0.6, a.cx + a.S * 1.0),
      top: a.hy - a.S * 0.6,
    };
  }

  pickWaypoint(z, half) {
    const m = this.mon, W = this.W;
    const L = [half, z.l - half], R = [z.r + half, W - half];
    const okL = L[1] - L[0] > 10, okR = R[1] - R[0] > 10;
    if (!okL && !okR) { m.over = true; m.tx = W / 2; return; }    // người choán hết: lơ lửng phía trên đầu
    m.over = false;
    let side = m.side;
    if ((side === "L" && !okL) || (side === "R" && !okR)) side = side === "L" ? "R" : "L";
    else if (okL && okR && Math.random() < 0.2) side = side === "L" ? "R" : "L";   // thỉnh thoảng bay sang bên kia
    if (side !== m.side) { m.side = side; m.cross = 1.7; }          // bay vòng qua phía trên đầu
    const iv = side === "L" ? L : R;
    m.tx = rnd(iv[0], iv[1]);
  }

  updateMon(dt) {
    const m = this.mon, W = this.W, H = this.H, cfg = this.cfg;
    const mul = SPEEDS[this.opts.speed].mul;
    const playing = this.state === "playing" && !this.evo;

    // ----- pha: xa → lao tới → gần → lùi ra xa -----
    m.phaseT -= dt;
    if (this.state !== "playing" && (m.phase === "lunge" || m.phase === "near")) { m.phase = "retreat"; m.phaseT = 0.8; }
    if (m.phase === "far") {
      if (playing && m.phaseT <= 0) { m.phase = "lunge"; m.phaseT = 0.45; }
    } else if (m.phase === "lunge") {
      m.depth = Math.min(1, m.depth + dt / 0.45);
      if (m.phaseT <= 0) { m.phase = "near"; m.phaseT = rnd(3, 5) * Math.sqrt(mul); this.spawnT = Math.min(this.spawnT, 150); }
    } else if (m.phase === "near") {
      m.depth = 1;
      if (m.phaseT <= 0 && this.balls.length === 0) { m.phase = "retreat"; m.phaseT = 0.8; }
    } else if (m.phase === "retreat") {
      m.depth = Math.max(0, m.depth - dt / 0.8);
      if (m.phaseT <= 0) { m.phase = "far"; m.phaseT = rnd(1.0, 2.0) * mul; m.depth = 0; }
    }
    const e = ease(m.depth);
    m.scale = lerp(cfg.farScale, cfg.nearScale, e);

    // ----- di chuyển ngang, tránh vùng có người -----
    const z = this.playerZone();
    const { w, h } = this.monSize();
    const halfNear = this.monSize(cfg.nearScale).w / 2 + 12;
    m.wt -= dt;
    if (m.wt <= 0 || m.needPick) { this.pickWaypoint(z, halfNear); m.wt = rnd(1.2, 3.0); m.needPick = false; }
    if (m.cross > 0) m.cross -= dt;
    const crossing = m.cross > 0 || m.over;

    let ty = H * cfg.monY + e * H * 0.05;
    if (crossing) ty = Math.max(h * 0.55, z.top - h * 0.6);          // bay lên phía trên đầu người
    ty += Math.sin(this.time * 2.2) * H * 0.008;
    m.y = lerp(m.y, ty, 1 - Math.exp(-dt * (crossing ? 4 : 6)));

    const x0 = m.x;
    m.x = lerp(m.x, m.tx, 1 - Math.exp(-dt * (crossing ? 3.0 : 2.2)));

    if (!crossing && m.y + h / 2 > z.top) {                           // người bước vào chỗ Pokémon: đẩy ra
      const hw = w / 2 + 8;
      if (m.x > z.l - hw && m.x < z.r + hw) {
        const edge = m.x < (z.l + z.r) / 2 ? z.l - hw : z.r + hw;
        if (edge < hw || edge > W - hw) m.needPick = true;
        else m.x = lerp(m.x, edge, 1 - Math.exp(-dt * 8));
      }
    }
    m.vx = (m.x - x0) / Math.max(dt, 1e-3);
    m.pulse = Math.max(0, m.pulse - dt * 5);

    if (!m.loaded) return;
    const tilt = Math.max(-8, Math.min(8, m.vx * 0.012));
    let bright = 1;
    if (this.evo) bright = 1 + 5 * Math.sin(Math.PI * Math.min(1, this.evo.t / this.evo.dur));
    this.monEl.style.height = h + "px";
    this.monEl.style.width = "auto";
    this.monEl.style.filter = `drop-shadow(0 10px 14px rgba(0,0,0,.55)) brightness(${bright})`;
    this.monEl.style.transform =
      `translate(${m.x}px, ${m.y}px) translate(-50%, -50%) rotate(${tilt}deg) scale(${1 + Math.min(1, m.pulse) * 0.12})`;
  }

  // điểm gốc của roi mây thứ k (từ thân/củ trên lưng Pokémon)
  rootPos(slot) {
    const { w, h } = this.monSize();
    const offs = [-0.30, -0.10, 0.10, 0.30];
    return { x: this.mon.x + offs[slot] * w, y: this.mon.y - h * 0.22 + (slot % 2) * h * 0.07 };
  }

  // nụ hoa = điểm yếu để đánh
  weakPos() {
    const { w, h } = this.monSize();
    const o = this.cfg.weakSpots[this.stage - 1];
    return { x: this.mon.x + o.x * w, y: this.mon.y + o.y * h, r: Math.max(16, h * 0.13) };
  }

  /* ---------- nhận diện + dựng mô hình tay ---------- */
  detect(ts) {
    if (!this.landmarker || this.video.readyState < 2) return;
    if (this.video.currentTime === this.lastVideoTime) return;
    this.lastVideoTime = this.video.currentTime;
    const res = this.landmarker.detectForVideo(this.video, ts);
    const lm = res.landmarks && res.landmarks[0];
    const body = lm ? this.buildBody(lm, ts) : null;
    if (body) { this.body = body; this.bodySeen = performance.now(); }
    else if (performance.now() - this.bodySeen > 400) this.body = null;
  }

  point(name, lm, i, minV) {
    const l = lm[i];
    if ((l.visibility ?? 1) < minV) { this.sm[name] = null; return null; }
    const m = this.map(l), prev = this.sm[name];
    const p = prev ? { x: lerp(prev.x, m.x, 0.6), y: lerp(prev.y, m.y, 0.6) } : m;
    this.sm[name] = p;
    return p;
  }

  track(key, p, S, ts) {
    const prev = this.prevPos[key];
    let sp = 0;
    if (prev) {
      const dt = (ts - prev.t) / 1000;
      sp = dt > 0.004 ? Math.max(dist(p, prev) / S / dt, prev.sp * 0.85) : prev.sp;
    }
    this.prevPos[key] = { x: p.x, y: p.y, t: ts, sp };
    return sp;
  }

  // Đầu/vai CHỈ để biết đòn nhắm vào đâu và vùng có người; KHÔNG tham gia va chạm.
  updateAnchor(lm) {
    const nose = this.point("nose", lm, 0, 0.5);
    const lS = this.point("lS", lm, 11, 0.5), rS = this.point("rS", lm, 12, 0.5);
    let S, hx, hy, cx, cy;
    if (nose && lS && rS) {
      S = Math.max(60, dist(lS, rS));
      hx = nose.x; hy = nose.y - S * 0.05;
      cx = (lS.x + rS.x) / 2; cy = (lS.y + rS.y) / 2 + S * 0.55;
    } else {
      S = Math.min(this.W, this.H) * 0.22;
      hx = this.W / 2; hy = this.H * 0.45;
      cx = this.W / 2; cy = this.H * 0.72;
    }
    if (!this.anchor) this.anchor = { S, hx, hy, cx, cy };
    else {
      const a = this.anchor, k = 0.25;
      a.S = lerp(a.S, S, k); a.hx = lerp(a.hx, hx, k); a.hy = lerp(a.hy, hy, k);
      a.cx = lerp(a.cx, cx, k); a.cy = lerp(a.cy, cy, k);
    }
    const a = this.anchor;
    return { S: a.S, head: { x: a.hx, y: a.hy, r: a.S * 0.42 }, chest: { x: a.cx, y: a.cy, r: a.S * 0.45 } };
  }

  buildBody(lm, ts) {
    const { S, head, chest } = this.updateAnchor(lm);
    const forearms = [], strikers = [], hands = [];
    const sides = [["l", 13, 15, 17, 19, 21], ["r", 14, 16, 18, 20, 22]];
    for (const [k, elI, wrI, piI, inI, thI] of sides) {
      const el = this.point(k + "E", lm, elI, 0.5);
      const wr = this.point(k + "W", lm, wrI, 0.5);
      const pi = this.point(k + "P", lm, piI, 0.3);
      const ind = this.point(k + "I", lm, inI, 0.3);
      const th = this.point(k + "T", lm, thI, 0.3);

      if (el) {
        const sp = this.track(k + "E", el, S, ts);
        strikers.push({ kind: "elbow", x: el.x, y: el.y, r: S * 0.17, speed: sp });
      } else this.prevPos[k + "E"] = null;

      if (el && wr) forearms.push({ a: el, b: wr });

      if (wr) {
        let fist = { x: wr.x, y: wr.y };
        if (pi && ind) {
          const tip = { x: (pi.x + ind.x) / 2, y: (pi.y + ind.y) / 2 };
          fist = { x: lerp(wr.x, tip.x, 0.9), y: lerp(wr.y, tip.y, 0.9) };
        }
        const sp = this.track(k + "F", fist, S, ts);
        strikers.push({ kind: "fist", x: fist.x, y: fist.y, r: S * 0.2, speed: sp });
        hands.push({ wr, pi, ind, th });
      } else this.prevPos[k + "F"] = null;
    }
    if (!strikers.length) return null;
    return { S, head, chest, forearms, strikers, hands };
  }

  /* ---------- tấn công của Pokémon ---------- */
  maxBalls() { return this.cfg.stageMaxAttacks[this.stage - 1]; }
  speedMul() { return SPEEDS[this.opts.speed].mul; }
  approachSec() {
    return Math.max(this.cfg.minApproach, this.cfg.startApproach - (this.level - 1) * 0.15) * this.speedMul();
  }

  newAttack(extra) {
    return {
      kind: this.opts.mode, state: "fly",
      t: 0, dur: this.approachSec() * rnd(0.85, 1.15),
      target: Math.random() < 0.5 ? "head" : "chest",
      curve: 0, wf: rnd(3, 7), wp: rnd(0, 6.28),
      rot: rnd(0, 6.28), spin: (Math.random() < 0.5 ? -1 : 1) * rnd(6, 13),
      sx: 0, sy: 0, x: 0, y: 0, r: 10, tx: 0, ty: 0,
      ...extra,
    };
  }

  spawn() {
    const room = this.maxBalls() - this.balls.length;
    if (room <= 0) return;
    const m = Math.min(this.W, this.H);
    this.mon.pulse = 1;

    if (this.opts.mode === "vine") {
      const used = new Set(this.balls.map(b => b.slot));
      const pool = this.stage === 1 ? [1, 2] : [0, 1, 2, 3];
      const free = pool.filter(i => !used.has(i));
      if (!free.length) return;
      const slot = free[Math.floor(Math.random() * free.length)];
      const side = Math.random() < 0.5 ? -1 : 1;
      this.balls.push(this.newAttack({ slot, curve: side * rnd(0.15, 0.5) * m }));
    } else {
      const n = Math.min(room, 1 + Math.floor(Math.random() * (1 + this.level / 3)), 3);
      const { w, h } = this.monSize();
      for (let i = 0; i < n; i++) {
        const b = this.newAttack({
          sx: this.mon.x + rnd(-0.12, 0.12) * w,
          sy: this.mon.y - h * 0.2,
          curve: (i - (n - 1) / 2) * m * 0.22 + rnd(-0.12, 0.12) * m,
        });
        b.t = -(i * 0.12) / b.dur;
        this.balls.push(b);
      }
    }
  }

  placeBall(b, S, head, chest) {
    if (b.kind === "vine") { const r = this.rootPos(b.slot); b.sx = r.x; b.sy = r.y; }
    const tp = b.target === "head" ? head : chest;
    const tt = Math.max(0, Math.min(1, b.t));
    const dx = tp.x - b.sx, dy = tp.y - b.sy, len = Math.hypot(dx, dy) || 1;
    const px = -dy / len, py = dx / len, arc = Math.sin(Math.PI * tt);
    const off = b.curve * arc + Math.sin(this.time * b.wf + b.wp) * S * 0.14 * arc;   // quỹ đạo bất định
    b.x = b.sx + dx * tt + px * off;
    b.y = b.sy + dy * tt + py * off;
    b.tx = tp.x; b.ty = tp.y;
    b.r = lerp(S * 0.06, S * 0.34, Math.pow(tt, 1.3));
  }

  burst(x, y, color, n = 16) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 80 + Math.random() * 260;
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.3, max: 0.8, color });
    }
  }
  popText(x, y, text, color) { this.texts.push({ x, y, text, color, life: 0.9 }); }

  isFast(s) { return s.speed >= (s.kind === "elbow" ? this.cfg.minElbowSpeed : this.cfg.minPunchSpeed); }

  /* ---------- tiến hoá ---------- */
  stageFor(level) {
    let s = 1;
    this.cfg.evolveLevels.forEach((lv, i) => { if (level >= lv) s = i + 2; });
    return s;
  }
  startEvolution(to) {
    for (const b of this.balls) this.burst(b.x, b.y, "#7be36f", 10);
    this.balls = [];
    this.evo = { t: 0, dur: 1.6, to, swapped: false };
  }

  /* ---------- cập nhật ---------- */
  update(dt) {
    this.time += dt;

    if (this.evo) {
      const ev = this.evo;
      ev.t += dt;
      this.mon.pulse = 1;
      if (!ev.swapped && ev.t >= ev.dur / 2) {
        ev.swapped = true; this.stage = ev.to; this.swapSprite(this.stage);
        this.popText(this.mon.x, this.mon.y, `TIẾN HOÁ → ${STAGES[this.stage - 1].name}!`, "#ffffff");
        this.burst(this.mon.x, this.mon.y, "#ffffff", 40);
        this.updateHud();
      }
      if (ev.t >= ev.dur) this.evo = null;
    }

    this.updateMon(dt);

    for (const p of this.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; p.life -= dt; }
    this.particles = this.particles.filter(p => p.life > 0);
    for (const t of this.texts) { t.y -= 50 * dt; t.life -= dt; }
    this.texts = this.texts.filter(t => t.life > 0);
    this.flash = Math.max(0, this.flash - dt * 2.5);

    const warn = this.$("warn");
    if (this.state !== "playing") { warn.hidden = true; return; }

    this.level = 1 + Math.floor(this.resolved / this.cfg.ballsPerLevel);
    if (this.opts.evolve && !this.evo) {
      const want = Math.max(this.stage, this.stageFor(this.level));
      if (want > this.stage) this.startEvolution(want);
    }

    const body = this.body;
    warn.hidden = !!body;
    if (!body) return;                       // mất tay -> tạm dừng

    // ----- đánh vào nụ hoa -----
    this.weakCd = Math.max(0, this.weakCd - dt);
    if (!this.evo && this.weakCd <= 0 && this.mon.loaded) {
      const wp = this.weakPos();
      if (body.strikers.some(s => this.isFast(s) && dist(s, wp) < wp.r + s.r)) this.hitWeak(wp);
    }

    // ----- Pokémon ra đòn (khi đang lao tới / ở gần) -----
    const canAttack = !this.evo && (this.mon.phase === "lunge" || this.mon.phase === "near");
    this.spawnT -= dt * 1000;
    if (canAttack && this.spawnT <= 0 && this.balls.length < this.maxBalls()) {
      this.spawn();
      const gap = Math.max(this.cfg.minSpawn, this.cfg.startSpawn - (this.level - 1) * 0.12) * this.speedMul();
      this.spawnT = gap * 1000 * rnd(0.7, 1.3);
    }

    const S = body.S, keep = [];
    for (const b of this.balls) {
      if (b.state === "retract") {
        b.t -= dt / 0.18;
        if (b.t > 0.03) { this.placeBall(b, S, body.head, body.chest); keep.push(b); }
        continue;
      }
      b.t += dt / b.dur;
      if (b.t < 0) { keep.push(b); continue; }
      b.rot += b.spin * dt;
      this.placeBall(b, S, body.head, body.chest);

      let done = false;
      if (b.t >= 0.4) {
        const hitR = b.kind === "leaf" ? b.r * 0.95 : b.r;
        const touching = body.strikers.filter(s => dist(s, b) < hitR + s.r);
        if (touching.length) {
          const hit = touching.find(s => this.isFast(s));
          if (hit) {
            this.combo++; this.punches++;
            const base = hit.kind === "elbow" ? this.cfg.scoreElbow : this.cfg.scorePunch;
            const pts = base + (this.combo - 1) * 10;
            this.score += pts;
            this.popText(b.x, b.y, `${hit.kind === "elbow" ? "KHUỶU!" : "ĐẤM!"} +${pts}`, "#ffb703");
            this.burst(b.x, b.y, b.kind === "leaf" ? "#7be36f" : "#ffb703", 22);
          } else this.registerBlock(b);
          done = true;
        }
        if (!done) {
          const th = S * 0.15;
          for (const f of body.forearms) {
            if (distPointSeg(b, f.a, f.b) < hitR + th) { this.registerBlock(b); done = true; break; }
          }
        }
      }
      if (!done && b.t >= 1) {
        this.lives--; this.combo = 0; this.weakStreak = 0; this.flash = 1;
        this.popText(b.x, b.y, "TRÚNG!", "#ff4d5e");
        this.burst(b.x, b.y, "#ff4d5e", 26);
        done = true;
      }

      if (done) {
        this.resolved++;
        if (b.kind === "vine") { b.state = "retract"; b.t = Math.min(1, b.t); keep.push(b); }
      } else keep.push(b);
    }
    this.balls = keep;
    this.updateHud();
    if (this.lives <= 0) this.gameOver();
  }

  hitWeak(wp) {
    this.weakCd = this.cfg.weakCooldown;
    this.weakStreak++; this.weakHits++;
    let pts = this.cfg.weakBase + (this.weakStreak - 1) * this.cfg.weakStep;   // 10, 11, 12, ...
    let label = `+${pts}`;
    if (this.weakStreak % 10 === 0) {                                          // cứ 10 cú thưởng thêm
      pts += this.cfg.weakTenBonus;
      label = `x${this.weakStreak}! +${pts}`;
    }
    this.score += pts;
    this.mon.pulse = 1.4;
    this.popText(wp.x, wp.y - wp.r, label, "#ffd60a");
    this.burst(wp.x, wp.y, "#ffd60a", 18);
  }

  registerBlock(b) {
    this.blocks++;
    this.score += this.cfg.scoreBlock;
    this.popText(b.x, b.y, "ĐỠ!", "#4cc9f0");
    this.burst(b.x, b.y, "#4cc9f0", 12);
  }

  gameOver() {
    this.state = "over";
    if (this.score > this.best) {
      this.best = this.score;
      try { localStorage.setItem("fight_best", String(this.best)); } catch (e) {}
    }
    this.balls = [];
    this.$("warn").hidden = true;
    this.onGameOver && this.onGameOver({
      score: this.score, best: this.best, punches: this.punches, blocks: this.blocks, weakHits: this.weakHits,
    });
  }

  /* ---------- vẽ roi mây ---------- */
  drawVine(ctx, b, S) {
    const tt = Math.max(0, Math.min(1, b.t));
    if (tt <= 0.005) return;
    const R = { x: b.sx, y: b.sy }, T = { x: b.x, y: b.y };
    const dx = T.x - R.x, dy = T.y - R.y, len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const bow = Math.sign(b.curve || 1) * len * 0.16;
    const N = 28, pts = [];
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      const wave = Math.sin(s * Math.PI * 2.4 - this.time * 9 + b.wp) * S * 0.11 * Math.sin(Math.PI * s) * (0.4 + 0.6 * tt);
      const off = bow * Math.sin(Math.PI * s) + wave;
      pts.push({ x: lerp(R.x, T.x, s) + nx * off, y: lerp(R.y, T.y, s) + ny * off, s });
    }
    const wRoot = Math.max(2.5, S * 0.035 * Math.min(1, this.mon.scale)), wTip = Math.max(wRoot + 3, b.r * 0.42);
    const wAt = s => lerp(wRoot, wTip, Math.pow(s, 1.4));
    const Lp = [], Rp = [], tan = [];
    for (let i = 0; i <= N; i++) {
      const a = pts[Math.max(0, i - 1)], c = pts[Math.min(N, i + 1)];
      let tx = c.x - a.x, ty = c.y - a.y; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
      tan.push(Math.atan2(ty, tx));
      const hw = wAt(pts[i].s) / 2;
      Lp.push({ x: pts[i].x - ty * hw, y: pts[i].y + tx * hw });
      Rp.push({ x: pts[i].x + ty * hw, y: pts[i].y - tx * hw });
    }

    ctx.save();
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(Lp[0].x, Lp[0].y);
    for (let i = 1; i <= N; i++) ctx.lineTo(Lp[i].x, Lp[i].y);
    for (let i = N; i >= 0; i--) ctx.lineTo(Rp[i].x, Rp[i].y);
    ctx.closePath();
    const g = ctx.createLinearGradient(R.x, R.y, T.x, T.y);
    g.addColorStop(0, "#1f7a34"); g.addColorStop(1, "#7be36f");
    ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 10;
    ctx.fillStyle = g; ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = Math.max(2, S * 0.014); ctx.strokeStyle = "#0d4220"; ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const x = lerp(pts[i].x, Lp[i].x, 0.55), y = lerp(pts[i].y, Lp[i].y, 0.55);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.strokeStyle = "rgba(220,255,200,.45)"; ctx.lineWidth = Math.max(1.5, S * 0.012); ctx.stroke();
    [0.3, 0.52, 0.74].forEach((s, k) => {
      const i = Math.round(s * N), p = pts[i], sz = Math.max(6, wAt(s) * 1.5);
      const a = tan[i] + (k % 2 ? 1 : -1) * 1.15;
      drawLeaf(ctx, p.x + Math.cos(a) * sz, p.y + Math.sin(a) * sz, a, sz, sz * 0.42, "#2f9a45", "#9cf08a");
    });

    // điểm đỏ ở đầu roi = "quả bóng"
    const o = ctx.createRadialGradient(T.x - b.r * 0.3, T.y - b.r * 0.3, b.r * 0.1, T.x, T.y, b.r);
    o.addColorStop(0, "#ffd9cf"); o.addColorStop(0.4, "#ff3b30"); o.addColorStop(1, "#7d0712");
    ctx.shadowColor = "rgba(255,50,40,.95)"; ctx.shadowBlur = 26;
    ctx.fillStyle = o; ctx.beginPath(); ctx.arc(T.x, T.y, b.r, 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = Math.max(2, b.r * 0.1); ctx.strokeStyle = "#0d4220"; ctx.stroke();
    ctx.restore();
  }

  /* ---------- vẽ Razor Leaf ---------- */
  drawRazor(ctx, b) {
    const r = b.r, L = r * 1.25, Wd = r * 0.5;
    ctx.save();
    for (let k = 3; k >= 1; k--) {
      ctx.globalAlpha = 0.16 / k * 2;
      drawLeaf(ctx, b.x, b.y, b.rot - b.spin * 0.02 * k, L, Wd, "#3aa84e", "#b8f7a0");
    }
    ctx.globalAlpha = 1;
    ctx.shadowColor = "rgba(170,255,130,.95)"; ctx.shadowBlur = 22;
    drawLeaf(ctx, b.x, b.y, b.rot, L, Wd, "#2b9040", "#c4fba8");
    ctx.restore();
  }

  /* ---------- vẽ nụ hoa (điểm yếu) ---------- */
  drawWeak(ctx) {
    const wp = this.weakPos(), pulse = 1 + 0.12 * Math.sin(this.time * 8), hot = this.weakCd > 0;
    ctx.save();
    const g = ctx.createRadialGradient(wp.x, wp.y, 2, wp.x, wp.y, wp.r * 1.7);
    g.addColorStop(0, hot ? "rgba(255,255,255,.95)" : "rgba(255,214,10,.7)");
    g.addColorStop(1, "rgba(255,150,0,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(wp.x, wp.y, wp.r * 1.7 * pulse, 0, 7); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = hot ? "#fff" : "#ffd60a";
    ctx.setLineDash([6, 5]); ctx.lineDashOffset = -this.time * 30;
    ctx.beginPath(); ctx.arc(wp.x, wp.y, wp.r * pulse, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(wp.x - wp.r * 0.5, wp.y); ctx.lineTo(wp.x + wp.r * 0.5, wp.y);
    ctx.moveTo(wp.x, wp.y - wp.r * 0.5); ctx.lineTo(wp.x, wp.y + wp.r * 0.5);
    ctx.stroke();
    ctx.restore();
  }

  /* ---------- vẽ ---------- */
  render() {
    const sctx = this.sctx, ctx = this.ctx, W = this.W, H = this.H;

    sctx.clearRect(0, 0, W, H);
    sctx.fillStyle = "#0b0b12"; sctx.fillRect(0, 0, W, H);
    if (this.video.readyState >= 2) {
      this.layoutVideo();
      const v = this.vl;
      sctx.save();
      sctx.translate(v.ox + v.dw, v.oy); sctx.scale(-1, 1);
      sctx.drawImage(this.video, 0, 0, v.dw, v.dh);
      sctx.restore();
      sctx.fillStyle = "rgba(0,0,0,.28)"; sctx.fillRect(0, 0, W, H);
    }

    ctx.clearRect(0, 0, W, H);
    const body = this.body, now = performance.now() / 1000;
    if (body) {
      const S = body.S;
      ctx.save();
      ctx.setLineDash([8, 8]); ctx.lineWidth = 3;
      ctx.strokeStyle = `rgba(255,90,100,${0.3 + 0.15 * Math.sin(now * 5)})`;
      for (const z of [body.head, body.chest]) { ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, 7); ctx.stroke(); }
      ctx.restore();

      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = Math.max(5, S * 0.08);
      for (const f of body.forearms) { ctx.beginPath(); ctx.moveTo(f.a.x, f.a.y); ctx.lineTo(f.b.x, f.b.y); ctx.stroke(); }

      ctx.lineWidth = Math.max(3, S * 0.035); ctx.strokeStyle = "rgba(255,255,255,.7)";
      for (const h of body.hands) {
        for (const tip of [h.th, h.ind, h.pi]) {
          if (!tip) continue;
          ctx.beginPath(); ctx.moveTo(h.wr.x, h.wr.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
          ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(tip.x, tip.y, Math.max(3, S * 0.03), 0, 7); ctx.fill();
        }
      }

      for (const s of body.strikers) {
        const hot = this.isFast(s);
        const g = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, s.r * 1.6);
        g.addColorStop(0, hot ? "rgba(255,183,3,.95)" : "rgba(255,255,255,.8)");
        g.addColorStop(1, hot ? "rgba(255,120,0,0)" : "rgba(255,255,255,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 1.6, 0, 7); ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = hot ? "#ffb703" : "#fff";
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.stroke();
      }

      if (this.cfg.debug) {
        ctx.strokeStyle = "lime"; ctx.lineWidth = 1;
        for (const f of body.forearms) {
          for (let i = 0; i <= 4; i++) {
            const t = i / 4;
            ctx.beginPath(); ctx.arc(lerp(f.a.x, f.b.x, t), lerp(f.a.y, f.b.y, t), S * 0.15, 0, 7); ctx.stroke();
          }
        }
        ctx.fillStyle = "lime"; ctx.font = "14px monospace";
        for (const s of body.strikers) ctx.fillText(s.speed.toFixed(1), s.x + s.r, s.y);
      }
    }

    if (this.cfg.debug) {            // vùng có người mà Pokémon không được vào
      const z = this.playerZone();
      ctx.fillStyle = "rgba(0,160,255,.12)"; ctx.fillRect(z.l, z.top, z.r - z.l, H - z.top);
      ctx.strokeStyle = "rgba(0,160,255,.8)"; ctx.lineWidth = 2; ctx.strokeRect(z.l, z.top, z.r - z.l, H - z.top);
    }

    if (this.mon.loaded && this.state === "playing" && !this.evo) this.drawWeak(ctx);

    const S = body ? body.S : (this.anchor ? this.anchor.S : 150);
    for (const b of this.balls) {
      if (b.t <= 0) continue;
      if (b.kind === "vine") this.drawVine(ctx, b, S);
      else {
        ctx.save();
        ctx.setLineDash([4, 10]); ctx.strokeStyle = "rgba(255,255,255,.22)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.tx, b.ty); ctx.stroke();
        ctx.restore();
        this.drawRazor(ctx, b);
      }
      if (this.cfg.debug) {
        ctx.strokeStyle = "lime"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.kind === "leaf" ? b.r * 0.95 : b.r, 0, 7); ctx.stroke();
      }
    }

    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "center"; ctx.font = "800 34px system-ui, sans-serif";
    for (const t of this.texts) {
      ctx.globalAlpha = Math.min(1, t.life / 0.5);
      ctx.lineWidth = 6; ctx.strokeStyle = "rgba(0,0,0,.6)"; ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color; ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;

    if (this.flash > 0) { ctx.fillStyle = `rgba(255,0,0,${this.flash * 0.35})`; ctx.fillRect(0, 0, W, H); }
  }

  loop(ts) {
    const dt = Math.min(0.05, (ts - this.last) / 1000);
    this.last = ts;
    this.detect(ts);
    this.update(dt);
    this.render();
    requestAnimationFrame(t => this.loop(t));
  }
}

/* ============================ GẮN UI ============================ */
const game = new FightGame(CONFIG);
window.fightGame = game;   // tiện debug / nhúng vào dự án khác

const menu = document.getElementById("menu");
const btn = document.getElementById("btn");
const statusEl = document.getElementById("status");
const setStatus = s => (statusEl.textContent = s);

// các nhóm tuỳ chọn: mode / species / evolve / speed
const groups = [...document.querySelectorAll("[data-group]")];
const paint = () => {
  for (const g of groups) {
    const key = g.dataset.group;
    g.querySelectorAll(".opt").forEach(b => b.classList.toggle("active", String(game.opts[key]) === b.dataset.val));
  }
  // Fushigibana đã là dạng cuối nên không có tiến hoá
  document.querySelector('[data-group="evolve"]').classList.toggle("disabled", game.opts.species === 3);
};
for (const g of groups) {
  g.addEventListener("click", e => {
    const b = e.target.closest(".opt");
    if (!b) return;
    const key = g.dataset.group;
    let v = b.dataset.val;
    if (key === "species") v = +v;
    if (key === "evolve") v = v === "true";
    game.setOpt(key, v);
    paint();
  });
}
paint();
game.updateHud();

game.onGameOver = r => {
  document.getElementById("title").textContent = "KẾT THÚC";
  const res = document.getElementById("result");
  res.hidden = false;
  res.innerHTML = `Điểm: <b>${r.score}</b> &nbsp;|&nbsp; Kỷ lục: <b>${r.best}</b><br>Đấm: ${r.punches} &nbsp; Đỡ: ${r.blocks} &nbsp; Nụ hoa: ${r.weakHits}`;
  btn.textContent = "Chơi lại";
  menu.hidden = false;
};

btn.addEventListener("click", async () => {
  btn.disabled = true;
  try {
    await game.init(setStatus);
    menu.hidden = true;
    game.start();
  } catch (err) {
    console.error(err);
    let msg = "Không khởi động được: " + (err && err.message ? err.message : err);
    if (err && err.name === "NotAllowedError") msg = "Bạn chưa cho phép dùng webcam.";
    else if (!window.isSecureContext) msg = "Cần chạy qua https hoặc http://localhost để dùng webcam.";
    setStatus(msg);
  } finally {
    btn.disabled = false;
  }
});