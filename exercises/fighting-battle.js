// fighting-battle.js — Engine chiến đấu Pokémon. Mỗi "làn" (lane) có 1 PokeFoe riêng.
// Cần fighting-data.js nạp trước. Toạ độ dùng hệ logic 1280x720 của canvas, lane.L = {x,y,w,h}.
(function () {
  "use strict";
  const D = FIGHT_DATA, R = D.rules;
  const lerp = (a, b, t) => a + (b - a) * t;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const ease = t => t * t * (3 - 2 * t);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function distPointSeg(p, a, b) {
    const abx = b.x - a.x, aby = b.y - a.y, l2 = abx * abx + aby * aby;
    let t = l2 ? ((p.x - a.x) * abx + (p.y - a.y) * aby) / l2 : 0;
    t = clamp(t, 0, 1);
    return Math.hypot(p.x - (a.x + abx * t), p.y - (a.y + aby * t));
  }

  /* ---------- sprite ---------- */
  const spriteCache = new Map();
  const probe = url => new Promise(res => {
    const im = new Image();
    im.onload = () => res({ w: im.naturalWidth, h: im.naturalHeight });
    im.onerror = () => res(null);
    im.src = url;
  });
  function loadSprite(dex) {
    if (!spriteCache.has(dex)) {
      spriteCache.set(dex, (async () => {
        for (const url of D.sprite.urls(dex)) { const d = await probe(url); if (d) return { url, w: d.w, h: d.h, ok: true }; }
        return { ok: false };
      })());
    }
    return spriteCache.get(dex);
  }

  /* ---------- vẽ ---------- */
  function drawLeaf(ctx, x, y, ang, L, Wd, c1, c2, edge) {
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
    ctx.lineJoin = "round"; ctx.lineWidth = Math.max(1.5, L * 0.07); ctx.strokeStyle = edge || "#134d22"; ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(235,255,225,.7)"; ctx.lineWidth = Math.max(1, L * 0.045);
    ctx.beginPath(); ctx.moveTo(-L * 0.88, 0); ctx.lineTo(L * 0.85, 0); ctx.stroke();
    ctx.lineWidth = Math.max(1, L * 0.03); ctx.strokeStyle = "rgba(235,255,225,.4)";
    for (const k of [-0.4, 0, 0.4]) for (const sgn of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(L * k, 0); ctx.lineTo(L * (k + 0.28), sgn * Wd * 0.8); ctx.stroke();
    }
    ctx.restore();
  }

  // Beam: vine (roi mây) / bolt (tia sét) / flame (phun lửa) / water (tia nước)
  function drawBeam(ctx, b, S, skin, time, monScale) {
    const tt = clamp(b.t, 0, 1);
    if (tt <= 0.005) return;
    const R0 = { x: b.sx, y: b.sy }, T = { x: b.x, y: b.y };
    const dx = T.x - R0.x, dy = T.y - R0.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    const kind = skin.kind, bolt = kind === "bolt";
    const bow = Math.sign(b.curve || 1) * len * (bolt ? 0.06 : 0.16);
    const N = bolt ? 16 : 28, pts = [], seed = Math.floor(time * 16);
    const jit = i => { const v = Math.sin(i * 12.9898 + seed * 78.233 + b.wp) * 43758.5453; return v - Math.floor(v) - 0.5; };
    for (let i = 0; i <= N; i++) {
      const s = i / N, env = Math.sin(Math.PI * s);
      const wave = bolt ? jit(i) * S * 0.34 * env : Math.sin(s * Math.PI * 2.4 - time * 9 + b.wp) * S * 0.11 * env * (0.4 + 0.6 * tt);
      const off = bow * env + wave;
      pts.push({ x: lerp(R0.x, T.x, s) + nx * off, y: lerp(R0.y, T.y, s) + ny * off, s });
    }
    const k = kind === "flame" ? 1.5 : bolt ? 0.7 : 1;
    const wRoot = Math.max(2.5, S * 0.035 * Math.min(1, monScale)) * k;
    const wTip = Math.max(wRoot + 3, b.r * (bolt ? 0.3 : kind === "flame" ? 0.7 : 0.42));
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
    const g = ctx.createLinearGradient(R0.x, R0.y, T.x, T.y);
    g.addColorStop(0, skin.colors[0]); g.addColorStop(1, skin.colors[1]);
    ctx.shadowColor = kind === "vine" ? "rgba(0,0,0,.45)" : skin.glow; ctx.shadowBlur = kind === "vine" ? 10 : 18;
    ctx.fillStyle = g; ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = Math.max(2, S * 0.014); ctx.strokeStyle = skin.edge; ctx.stroke();

    if (kind === "vine" || kind === "water") {
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const x = lerp(pts[i].x, Lp[i].x, 0.55), y = lerp(pts[i].y, Lp[i].y, 0.55);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.strokeStyle = "rgba(235,255,235,.5)"; ctx.lineWidth = Math.max(1.5, S * 0.012); ctx.stroke();
    }
    if (kind === "vine") {
      [0.3, 0.52, 0.74].forEach((s, kk) => {
        const i = Math.round(s * N), p = pts[i], sz = Math.max(6, wAt(s) * 1.5);
        const a = tan[i] + (kk % 2 ? 1 : -1) * 1.15;
        drawLeaf(ctx, p.x + Math.cos(a) * sz, p.y + Math.sin(a) * sz, a, sz, sz * 0.42, "#2f9a45", "#9cf08a", "#134d22");
      });
    } else if (bolt) {
      ctx.beginPath();
      pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
      ctx.shadowColor = skin.glow; ctx.shadowBlur = 14;
      ctx.strokeStyle = "#fffbe6"; ctx.lineWidth = Math.max(2, S * 0.018); ctx.stroke();
      ctx.shadowBlur = 0;
    } else if (kind === "flame") {
      ctx.strokeStyle = "rgba(255,244,176,.85)";
      for (let i = 1; i <= N; i++) {
        ctx.lineWidth = Math.max(1.5, wAt(pts[i].s) * 0.5);
        ctx.beginPath(); ctx.moveTo(pts[i - 1].x, pts[i - 1].y); ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke();
      }
    }

    const rr = bolt ? b.r * 0.8 : b.r; // đầu beam = "quả bóng"
    const o = ctx.createRadialGradient(T.x - rr * 0.3, T.y - rr * 0.3, rr * 0.1, T.x, T.y, rr);
    o.addColorStop(0, skin.tip[0]); o.addColorStop(0.4, skin.tip[1]); o.addColorStop(1, skin.tip[2]);
    ctx.shadowColor = skin.glow; ctx.shadowBlur = 26;
    ctx.fillStyle = o; ctx.beginPath(); ctx.arc(T.x, T.y, rr, 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = Math.max(2, rr * 0.1); ctx.strokeStyle = skin.edge; ctx.stroke();
    ctx.restore();
  }

  // Shot: leaf (lá xoay) / orb (cầu điện) / fire (cầu lửa) / bubble (bong bóng)
  function drawShot(ctx, b, skin, time) {
    const r = b.r;
    ctx.save();
    if (skin.kind === "leaf") {
      const L = r * 1.25, Wd = r * 0.5;
      for (let k = 3; k >= 1; k--) {
        ctx.globalAlpha = 0.16 / k * 2;
        drawLeaf(ctx, b.x, b.y, b.rot - b.spin * 0.02 * k, L, Wd, skin.colors[0], skin.colors[1], skin.edge);
      }
      ctx.globalAlpha = 1;
      ctx.shadowColor = skin.glow; ctx.shadowBlur = 22;
      drawLeaf(ctx, b.x, b.y, b.rot, L, Wd, skin.colors[0], skin.colors[1], skin.edge);
      ctx.restore(); return;
    }
    const dx = b.x - b.sx, dy = b.y - b.sy, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
    for (let k = 4; k >= 1; k--) { // vệt đuôi
      ctx.globalAlpha = 0.1 * (5 - k);
      ctx.fillStyle = skin.colors[0];
      ctx.beginPath(); ctx.arc(b.x - ux * r * 0.6 * k, b.y - uy * r * 0.6 * k, r * (1 - k * 0.12), 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (skin.kind === "orb") {
      const g = ctx.createRadialGradient(b.x, b.y, r * 0.1, b.x, b.y, r * 1.1);
      g.addColorStop(0, "#ffffff"); g.addColorStop(0.35, skin.colors[1]); g.addColorStop(1, skin.colors[0]);
      ctx.shadowColor = skin.glow; ctx.shadowBlur = 24;
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 7); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#fff7ae"; ctx.lineWidth = Math.max(2, r * 0.08); ctx.lineJoin = "round";
      for (let k = 0; k < 6; k++) {
        const a = b.rot + k * Math.PI / 3, ca = Math.cos(a), sa = Math.sin(a);
        ctx.beginPath();
        ctx.moveTo(b.x + ca * r * 0.9, b.y + sa * r * 0.9);
        ctx.lineTo(b.x + ca * r * 1.25 - sa * r * 0.15, b.y + sa * r * 1.25 + ca * r * 0.15);
        ctx.lineTo(b.x + ca * r * 1.6, b.y + sa * r * 1.6);
        ctx.stroke();
      }
    } else if (skin.kind === "fire") {
      const rr = r * (1 + 0.08 * Math.sin(time * 30 + b.wp));
      const g = ctx.createRadialGradient(b.x, b.y, r * 0.1, b.x, b.y, rr * 1.3);
      g.addColorStop(0, "#fff3b0"); g.addColorStop(0.35, skin.colors[1]); g.addColorStop(0.75, skin.colors[0]); g.addColorStop(1, "rgba(220,38,38,0)");
      ctx.shadowColor = skin.glow; ctx.shadowBlur = 26;
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, rr * 1.3, 0, 7); ctx.fill();
    } else { // bubble
      ctx.shadowColor = skin.glow; ctx.shadowBlur = 16;
      ctx.fillStyle = "rgba(150,215,255,.38)"; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 7); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = Math.max(2, r * 0.09); ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.stroke();
      ctx.beginPath(); ctx.arc(b.x - r * 0.35, b.y - r * 0.35, r * 0.28, Math.PI, Math.PI * 1.5);
      ctx.strokeStyle = "rgba(255,255,255,.95)"; ctx.lineWidth = Math.max(2, r * 0.1); ctx.stroke();
    }
    ctx.restore();
  }

  /* ============================== PokeFoe ============================== */
  class PokeFoe {
    // o = {line, stage(0-based), evolve, skill:"beam"|"shot"|"mix", speed:key, ramp:bool, sens:1-5}
    constructor(lane, host, o) {
      this.lane = lane; this.host = host; this.o = o; this.line = o.line;
      this.img = document.createElement("img");
      this.img.className = "poke-sprite"; this.img.alt = "";
      host.appendChild(this.img);
      this.sprites = null;
      this.reset();
      this.ready = Promise.all(this.line.stages.map(s => loadSprite(s.dex))).then(sp => { this.sprites = sp; this.swapSprite(); });
    }
    destroy() { this.img.remove(); }
    sd() { return this.line.stages[this.stage]; }
    mul() { return D.speeds[this.o.speed].mul; }
    lv() { return this.o.ramp ? this.level : 1; }
    thr() { return R.punchSpeeds[(this.o.sens || 3) - 1]; }
    isFast(s) { return s.speed >= (s.kind === "elbow" ? this.thr() * R.elbowRatio : this.thr()); }
    maxAttacks() { return this.sd().atk; }

    reset() {
      const L = this.lane.L;
      this.stage = clamp(this.o.stage || 0, 0, this.line.stages.length - 1);
      this.level = 1; this.resolved = 0; this.weakStreak = 0; this.weakHits = 0; this.weakCd = 0;
      this.attacks = []; this.particles = []; this.texts = []; this.evo = null;
      this.spawnT = 0.9; this.flash = 0; this.time = 0; this.mode = "wait";
      this.sm = {}; this.prevPos = {}; this.anchor = null; this.body = null; this.bodySeen = 0;
      this.ansSpawned = false;
      const side = Math.random() < 0.5 ? "L" : "R", cx = L.x + L.w * (side === "L" ? 0.2 : 0.8);
      this.mon = { x: cx, y: L.y + L.h * R.monY, tx: cx, wt: 1, vx: 0, pulse: 0, nw: 1, nh: 1, loaded: false,
        side, cross: 0, over: false, needPick: false, phase: "far", phaseT: 1.2, depth: 0, scale: R.farScale };
      this.swapSprite();
    }

    swapSprite() {
      const sp = this.sprites && this.sprites[this.stage];
      if (!sp || !sp.ok) { this.img.style.display = "none"; this.mon.loaded = false; return; }
      if (this.img.getAttribute("src") !== sp.url) this.img.src = sp.url;
      this.mon.nw = sp.w; this.mon.nh = sp.h; this.mon.loaded = true;
      this.img.style.display = "block";
      this.applyDom();
    }

    /* ---------- kích thước, vùng người ---------- */
    monSize(scale = this.mon.scale) {
      const L = this.lane.L, lk = this.lane.single ? 1 : 0.82;
      const h = L.h * R.monScale * this.sd().size * scale * lk;
      return { w: h * (this.mon.nw / this.mon.nh), h };
    }
    playerZone() {
      const a = this.anchor, L = this.lane.L;
      if (!a) return { l: L.x + L.w * 0.3, r: L.x + L.w * 0.7, top: L.y + L.h * 0.25 };
      return { l: Math.min(a.hx - a.S * 0.6, a.cx - a.S * 1.0), r: Math.max(a.hx + a.S * 0.6, a.cx + a.S * 1.0), top: a.hy - a.S * 0.6 };
    }
    pickWaypoint(z, half) {
      const m = this.mon, L = this.lane.L;
      const Lr = [L.x + half, z.l - half], Rr = [z.r + half, L.x + L.w - half];
      const okL = Lr[1] - Lr[0] > 10, okR = Rr[1] - Rr[0] > 10;
      if (!okL && !okR) { m.over = true; m.tx = L.x + L.w / 2; return; } // người choán hết: lơ lửng trên đầu
      m.over = false;
      let side = m.side;
      if ((side === "L" && !okL) || (side === "R" && !okR)) side = side === "L" ? "R" : "L";
      else if (okL && okR && Math.random() < 0.2) side = side === "L" ? "R" : "L";
      if (side !== m.side) { m.side = side; m.cross = 1.7; }
      const iv = side === "L" ? Lr : Rr;
      m.tx = rnd(iv[0], iv[1]);
    }

    updateMon(dt) {
      const m = this.mon, L = this.lane.L, md = this.mode, mul = this.mul();
      const play = md === "play" && !this.evo;
      m.phaseT -= dt;
      if (md === "wait") {                                 // đang đọc / feedback: lùi ra xa và đứng yên
        if (m.phase === "lunge" || m.phase === "near") { m.phase = "retreat"; m.phaseT = 0.8; }
        if (m.phase === "far") m.phaseT = Math.max(m.phaseT, 0.6);
      } else if (md === "answer" && m.phase === "far") { m.phase = "lunge"; m.phaseT = 0.45; }
      if (m.phase === "far") {
        if (play && m.phaseT <= 0) { m.phase = "lunge"; m.phaseT = 0.45; }
      } else if (m.phase === "lunge") {
        m.depth = Math.min(1, m.depth + dt / 0.45);
        if (m.phaseT <= 0) { m.phase = "near"; m.phaseT = rnd(3, 5) * Math.sqrt(mul); this.spawnT = Math.min(this.spawnT, 0.15); }
      } else if (m.phase === "near") {
        m.depth = 1;
        if (play && m.phaseT <= 0 && this.attacks.length === 0) { m.phase = "retreat"; m.phaseT = 0.8; }
      } else if (m.phase === "retreat") {
        m.depth = Math.max(0, m.depth - dt / 0.8);
        if (m.phaseT <= 0) { m.phase = "far"; m.phaseT = rnd(1.0, 2.0) * mul; m.depth = 0; }
      }
      const e = ease(m.depth);
      m.scale = lerp(R.farScale, R.nearScale, e);

      const z = this.playerZone(), { w, h } = this.monSize();
      const halfNear = this.monSize(R.nearScale).w / 2 + 12;
      m.wt -= dt;
      if (m.wt <= 0 || m.needPick) { this.pickWaypoint(z, halfNear); m.wt = rnd(1.2, 3.0); m.needPick = false; }
      if (m.cross > 0) m.cross -= dt;
      const crossing = m.cross > 0 || m.over;
      let ty = L.y + L.h * R.monY + e * L.h * 0.05;
      if (crossing) ty = Math.max(L.y + h * 0.55, z.top - h * 0.6);
      ty += Math.sin(this.time * 2.2) * L.h * 0.008;
      m.y = lerp(m.y, ty, 1 - Math.exp(-dt * (crossing ? 4 : 6)));
      const x0 = m.x;
      m.x = lerp(m.x, m.tx, 1 - Math.exp(-dt * (crossing ? 3.0 : 2.2)));
      if (!crossing && m.y + h / 2 > z.top) {               // người bước vào chỗ Pokémon: đẩy ra
        const hw = w / 2 + 8;
        if (m.x > z.l - hw && m.x < z.r + hw) {
          const edge = m.x < (z.l + z.r) / 2 ? z.l - hw : z.r + hw;
          if (edge < L.x + hw || edge > L.x + L.w - hw) m.needPick = true;
          else m.x = lerp(m.x, edge, 1 - Math.exp(-dt * 8));
        }
      }
      const hw0 = Math.min(w / 2, L.w / 2);
      m.x = clamp(m.x, L.x + hw0, L.x + L.w - hw0);
      m.vx = (m.x - x0) / Math.max(dt, 1e-3);
      m.pulse = Math.max(0, m.pulse - dt * 5);
      this.applyDom();
    }

    applyDom() {
      const m = this.mon;
      if (!m.loaded) return;
      const f = (this.host.clientWidth || D.W) / D.W, { h } = this.monSize();
      const tilt = clamp(m.vx * 0.012, -8, 8);
      let bright = 1;
      if (this.evo) bright = 1 + 5 * Math.sin(Math.PI * Math.min(1, this.evo.t / this.evo.dur));
      this.img.style.height = h * f + "px"; this.img.style.width = "auto";
      this.img.style.filter = `drop-shadow(0 10px 14px rgba(0,0,0,.55)) brightness(${bright})`;
      this.img.style.transform = `translate(${m.x * f}px, ${m.y * f}px) translate(-50%, -50%) rotate(${tilt}deg) scale(${1 + Math.min(1, m.pulse) * 0.12})`;
    }

    rootPos(slot) {
      const { w, h } = this.monSize(), sd = this.sd(), offs = [-0.30, -0.10, 0.10, 0.30], sp = this.line.spread || 1;
      return { x: this.mon.x + ((sd.root.x || 0) + offs[slot] * sp) * w, y: this.mon.y + sd.root.y * h + (slot % 2) * h * 0.07 };
    }
    weakPos() {
      const { w, h } = this.monSize(), o = this.sd().weak;
      return { x: this.mon.x + o.x * w, y: this.mon.y + o.y * h, r: Math.max(16, h * 0.13) };
    }

    /* ---------- nhận pose (đã đổi sang toạ độ logic + lật gương) ---------- */
    point(name, pts, i, minV) {
      const l = pts[i];
      if (!l || l.v < minV) { this.sm[name] = null; return null; }
      const prev = this.sm[name];
      const p = prev ? { x: lerp(prev.x, l.x, 0.6), y: lerp(prev.y, l.y, 0.6) } : { x: l.x, y: l.y };
      this.sm[name] = p; return p;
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
    updateAnchor(pts) {
      const L = this.lane.L;
      const nose = this.point("nose", pts, 0, 0.5), lS = this.point("lS", pts, 11, 0.5), rS = this.point("rS", pts, 12, 0.5);
      let S, hx, hy, cx, cy;
      if (nose && lS && rS) {
        S = Math.max(60, dist(lS, rS)); hx = nose.x; hy = nose.y - S * 0.05;
        cx = (lS.x + rS.x) / 2; cy = (lS.y + rS.y) / 2 + S * 0.55;
      } else {
        S = Math.min(L.w, L.h) * 0.22; hx = L.x + L.w / 2; hy = L.y + L.h * 0.45; cx = hx; cy = L.y + L.h * 0.72;
      }
      if (!this.anchor) this.anchor = { S, hx, hy, cx, cy };
      else { const a = this.anchor, k = 0.25; a.S = lerp(a.S, S, k); a.hx = lerp(a.hx, hx, k); a.hy = lerp(a.hy, hy, k); a.cx = lerp(a.cx, cx, k); a.cy = lerp(a.cy, cy, k); }
      const a = this.anchor;
      return { S: a.S, head: { x: a.hx, y: a.hy, r: a.S * 0.42 }, chest: { x: a.cx, y: a.cy, r: a.S * 0.45 } };
    }
    feedPose(pts, ts) {
      const { S, head, chest } = this.updateAnchor(pts);
      const forearms = [], strikers = [], hands = [];
      for (const [k, elI, wrI, piI, inI, thI] of [["l", 13, 15, 17, 19, 21], ["r", 14, 16, 18, 20, 22]]) {
        const el = this.point(k + "E", pts, elI, 0.5), wr = this.point(k + "W", pts, wrI, 0.5);
        const pi = this.point(k + "P", pts, piI, 0.3), ind = this.point(k + "I", pts, inI, 0.3), th = this.point(k + "T", pts, thI, 0.3);
        if (el) strikers.push({ kind: "elbow", x: el.x, y: el.y, r: S * 0.17, speed: this.track(k + "E", el, S, ts) });
        else this.prevPos[k + "E"] = null;
        if (el && wr) forearms.push({ a: el, b: wr });
        if (wr) {
          let fist = { x: wr.x, y: wr.y };
          if (pi && ind) { const tip = { x: (pi.x + ind.x) / 2, y: (pi.y + ind.y) / 2 }; fist = { x: lerp(wr.x, tip.x, 0.9), y: lerp(wr.y, tip.y, 0.9) }; }
          strikers.push({ kind: "fist", x: fist.x, y: fist.y, r: S * 0.2, speed: this.track(k + "F", fist, S, ts) });
          hands.push({ wr, pi, ind, th });
        } else this.prevPos[k + "F"] = null;
      }
      if (strikers.length) { this.body = { S, head, chest, forearms, strikers, hands }; this.bodySeen = performance.now(); }
      else this.noPose();
    }
    noPose() { if (performance.now() - this.bodySeen > 400) this.body = null; }

    /* ---------- đòn tấn công ---------- */
    approachSec() { return Math.max(R.minApproach, R.startApproach - (this.lv() - 1) * 0.15) * this.mul(); }
    pickKind() { return this.o.skill === "mix" ? (Math.random() < 0.5 ? "beam" : "shot") : this.o.skill; }
    newAttack(kind, extra) {
      return { kind, t: 0, state: "fly", dur: this.approachSec() * rnd(0.85, 1.15), target: Math.random() < 0.5 ? "head" : "chest",
        curve: 0, wf: rnd(3, 7), wp: rnd(0, 6.28), rot: rnd(0, 6.28), spin: (Math.random() < 0.5 ? -1 : 1) * rnd(6, 13),
        sx: 0, sy: 0, x: 0, y: 0, r: 10, tx: 0, ty: 0, slot: 0, ans: null, ...extra };
    }
    freeSlot(pool) {
      const used = new Set(this.attacks.filter(a => a.kind === "beam").map(a => a.slot));
      const free = pool.filter(i => !used.has(i));
      return free.length ? free[Math.floor(Math.random() * free.length)] : -1;
    }
    spawn() {
      const room = this.maxAttacks() - this.attacks.length;
      if (room <= 0) return;
      const m = Math.min(this.lane.L.w, this.lane.L.h);
      this.mon.pulse = 1;
      const kind = this.pickKind();
      if (kind === "beam") {
        const slot = this.freeSlot(this.maxAttacks() <= 1 ? [1, 2] : [0, 1, 2, 3]);
        if (slot < 0) return;
        this.attacks.push(this.newAttack("beam", { slot, curve: (Math.random() < 0.5 ? -1 : 1) * rnd(0.15, 0.5) * m }));
      } else {
        const n = Math.min(room, 1 + Math.floor(Math.random() * (1 + this.level / 3)), 3);
        const { w, h } = this.monSize();
        for (let i = 0; i < n; i++) {
          const b = this.newAttack("shot", { sx: this.mon.x + rnd(-0.12, 0.12) * w, sy: this.mon.y - h * 0.2, curve: (i - (n - 1) / 2) * m * 0.22 + rnd(-0.12, 0.12) * m });
          b.t = -(i * 0.12) / b.dur;
          this.attacks.push(b);
        }
      }
    }
    // 4 đòn đáp án A-D bay tới người (mỗi đòn nhắm 1 vị trí khác nhau)
    spawnAnswers() {
      this.attacks = []; this.ansSpawned = true; this.mon.pulse = 1;
      const m = Math.min(this.lane.L.w, this.lane.L.h), { w, h } = this.monSize(R.nearScale);
      const dur = R.answerDur * Math.sqrt(this.mul());
      for (let i = 0; i < 4; i++) {
        const kind = this.pickKind();
        const b = this.newAttack(kind, { ans: i, slot: i, dur, curve: (i % 2 ? 1 : -1) * rnd(0.08, 0.25) * m,
          sx: this.mon.x + (i - 1.5) * 0.18 * w, sy: this.mon.y - h * 0.2 });
        b.t = -(i * 0.12) / dur;
        this.attacks.push(b);
      }
    }
    clearAttacks() { this.attacks = []; this.ansSpawned = false; }
    ansDone() { return this.ansSpawned && !this.attacks.some(a => a.ans != null); }
    ansTarget(i, S, head, chest) {
      const L = this.lane.L, pad = S * 0.35;
      const gap = Math.min(S * 0.95, (L.w - 2 * pad) / 3);   // co khoảng cách cho vừa làn
      let cx = (head.x + chest.x) / 2;
      cx = clamp(cx, L.x + pad + 1.5 * gap, L.x + L.w - pad - 1.5 * gap); // dịch cả cụm vào trong làn
      return { x: cx + (i - 1.5) * gap, y: (head.y + chest.y) / 2 + (i % 2 ? -1 : 1) * S * 0.18 };
    }
    placeAttack(b, S, head, chest) {
      if (b.kind === "beam") { const r = this.rootPos(b.slot); b.sx = r.x; b.sy = r.y; }
      const tp = b.ans != null ? this.ansTarget(b.ans, S, head, chest) : (b.target === "head" ? head : chest);
      const tt = clamp(b.t, 0, 1);
      const dx = tp.x - b.sx, dy = tp.y - b.sy, len = Math.hypot(dx, dy) || 1;
      const px = -dy / len, py = dx / len, arc = Math.sin(Math.PI * tt);
      const off = b.curve * arc + Math.sin(this.time * b.wf + b.wp) * S * 0.14 * arc;
      b.x = b.sx + dx * tt + px * off; b.y = b.sy + dy * tt + py * off;
      b.tx = tp.x; b.ty = tp.y;
      b.r = lerp(S * 0.06, S * 0.34, Math.pow(tt, 1.3)) * (b.ans != null ? 1.1 : 1);
    }

    burst(x, y, color, n = 16) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, s = 80 + Math.random() * 260;
        this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.3, max: 0.8, color });
      }
    }
    popText(x, y, text, color) { this.texts.push({ x, y, text, color, life: 0.9 }); }
    fxColor(b) { return this.line[b.kind].fx; }

    stageFor(level) { let s = 0; R.evolveLevels.forEach((lv, i) => { if (level >= lv) s = i + 1; }); return Math.min(s, this.line.stages.length - 1); }
    startEvolution(to) {
      for (const b of this.attacks) this.burst(b.x, b.y, this.fxColor(b), 10);
      this.attacks = [];
      this.evo = { t: 0, dur: 1.6, to, swapped: false };
    }

    /* ---------- cập nhật ---------- */
    update(dt) {
      this.time += dt;
      if (this.evo) {
        const ev = this.evo; ev.t += dt; this.mon.pulse = 1;
        if (!ev.swapped && ev.t >= ev.dur / 2) {
          ev.swapped = true; this.stage = ev.to; this.swapSprite();
          this.popText(this.mon.x, this.mon.y, `TIẾN HOÁ → ${this.sd().name}!`, "#ffffff");
          this.burst(this.mon.x, this.mon.y, "#ffffff", 40);
        }
        if (ev.t >= ev.dur) this.evo = null;
      }
      this.updateMon(dt);
      for (const p of this.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; p.life -= dt; }
      this.particles = this.particles.filter(p => p.life > 0);
      for (const t of this.texts) { t.y -= 50 * dt; t.life -= dt; }
      this.texts = this.texts.filter(t => t.life > 0);
      this.flash = Math.max(0, this.flash - dt * 2.5);

      this.level = 1 + Math.floor(this.resolved / R.ballsPerLevel);
      if (this.o.evolve && !this.evo && this.mode === "play") {
        const want = Math.max(this.stage, this.stageFor(this.level));
        if (want > this.stage) this.startEvolution(want);
      }
      const body = this.body;
      this.lane.noBody = !body;
      if (!body) return;                                       // mất người -> đòn tạm dừng

      this.weakCd = Math.max(0, this.weakCd - dt);
      if (this.mode === "play" && !this.evo && this.weakCd <= 0) {
        const wp = this.weakPos();
        if (body.strikers.some(s => this.isFast(s) && dist(s, wp) < wp.r + s.r)) this.hitWeak(wp);
      }

      const m = this.mon;
      this.spawnT -= dt;
      if (this.mode === "play" && !this.evo && (m.phase === "lunge" || m.phase === "near") && this.spawnT <= 0 && this.attacks.length < this.maxAttacks()) {
        this.spawn();
        this.spawnT = Math.max(R.minSpawn, R.startSpawn - (this.lv() - 1) * 0.12) * this.mul() * rnd(0.7, 1.3);
      }

      const S = body.S, keep = [];
      for (const b of this.attacks) {
        if (b.state === "retract") {
          b.t -= dt / 0.18;
          if (b.t > 0.03) { this.placeAttack(b, S, body.head, body.chest); keep.push(b); }
          continue;
        }
        b.t += dt / b.dur;
        if (b.t < 0) { keep.push(b); continue; }
        b.rot += b.spin * dt;
        this.placeAttack(b, S, body.head, body.chest);

        if (b.ans != null) {                                   // đòn đáp án: chỉ cú ĐẤM nhanh mới chọn
          if (b.t >= 0.25 && !this.lane.locked) {
            const hit = body.strikers.find(s => this.isFast(s) && dist(s, b) < b.r + s.r);
            if (hit) { this.burst(b.x, b.y, D.answer.colors[b.ans], 24); this.lane.pickAnswer(b.ans); return; }
          }
          if (b.t >= 1) { this.burst(b.x, b.y, "#94a3b8", 8); continue; }
          keep.push(b); continue;
        }

        let done = false;
        if (b.t >= 0.4) {
          const hitR = b.kind === "shot" ? b.r * 0.95 : b.r;
          const touching = body.strikers.filter(s => dist(s, b) < hitR + s.r);
          if (touching.length) {
            const hit = touching.find(s => this.isFast(s));
            if (hit) {
              this.lane.addScore(R.hit);
              this.popText(b.x, b.y, `${hit.kind === "elbow" ? "KHUỶU!" : "ĐẤM!"} +${R.hit}`, "#ffb703");
              this.burst(b.x, b.y, this.fxColor(b), 22);
            } else { this.popText(b.x, b.y, "ĐỠ!", "#4cc9f0"); this.burst(b.x, b.y, "#4cc9f0", 12); }
            done = true;
          }
          if (!done) {
            const th = S * 0.15;
            for (const f of body.forearms) if (distPointSeg(b, f.a, f.b) < hitR + th) {
              this.popText(b.x, b.y, "ĐỠ!", "#4cc9f0"); this.burst(b.x, b.y, "#4cc9f0", 12); done = true; break;
            }
          }
        }
        if (!done && b.t >= 1) {
          this.flash = 1; this.weakStreak = 0;
          this.popText(b.x, b.y, "TRÚNG!", "#ff4d5e"); this.burst(b.x, b.y, "#ff4d5e", 26);
          this.lane.loseLife();
          done = true;
        }
        if (done) {
          this.resolved++;
          if (b.kind === "beam") { b.state = "retract"; b.t = Math.min(1, b.t); keep.push(b); }
        } else keep.push(b);
      }
      this.attacks = keep;
    }

    hitWeak(wp) {
      this.weakCd = R.weakCooldown; this.weakStreak++; this.weakHits++;
      let pts = R.weakBase + (this.weakStreak - 1) * R.weakStep, label = `+${pts}`;
      if (this.weakStreak % 10 === 0) { pts += R.weakTenBonus; label = `x${this.weakStreak}! +${pts}`; }
      this.lane.addScore(pts);
      this.mon.pulse = 1.4;
      this.popText(wp.x, wp.y - wp.r, label, "#ffd60a");
      this.burst(wp.x, wp.y, "#ffd60a", 18);
    }

    calibrate(px, py, shift) { // chế độ debug: click để đặt điểm yếu / gốc beam
      const { w, h } = this.monSize(), m = this.mon, sd = this.sd();
      const x = +((px - m.x) / w).toFixed(2), y = +((py - m.y) / h).toFixed(2);
      if (shift) { sd.root = { x: 0, y }; console.log(`[${this.line.id}] ${sd.name} root: { y: ${y} }`); }
      else { sd.weak = { x, y }; console.log(`[${this.line.id}] ${sd.name} weak: { x: ${x}, y: ${y} }`); }
    }

    /* ---------- vẽ ---------- */
    drawBody(ctx, body) {
      const S = body.S, now = performance.now() / 1000;
      ctx.save();
      ctx.setLineDash([8, 8]); ctx.lineWidth = 3; ctx.strokeStyle = `rgba(255,90,100,${0.3 + 0.15 * Math.sin(now * 5)})`;
      for (const z of [body.head, body.chest]) { ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, 7); ctx.stroke(); }
      ctx.restore();
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = Math.max(5, S * 0.08);
      for (const f of body.forearms) { ctx.beginPath(); ctx.moveTo(f.a.x, f.a.y); ctx.lineTo(f.b.x, f.b.y); ctx.stroke(); }
      ctx.lineWidth = Math.max(3, S * 0.035); ctx.strokeStyle = "rgba(255,255,255,.7)";
      for (const h of body.hands) for (const tip of [h.th, h.ind, h.pi]) {
        if (!tip) continue;
        ctx.beginPath(); ctx.moveTo(h.wr.x, h.wr.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(tip.x, tip.y, Math.max(3, S * 0.03), 0, 7); ctx.fill();
      }
      for (const s of body.strikers) {
        const hot = this.isFast(s);
        const g = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, s.r * 1.6);
        g.addColorStop(0, hot ? "rgba(255,183,3,.95)" : "rgba(255,255,255,.8)"); g.addColorStop(1, hot ? "rgba(255,120,0,0)" : "rgba(255,255,255,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 1.6, 0, 7); ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = hot ? "#ffb703" : "#fff";
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.stroke();
      }
    }
    drawWeak(ctx) {
      const wp = this.weakPos(), pulse = 1 + 0.12 * Math.sin(this.time * 8), hot = this.weakCd > 0;
      ctx.save();
      const g = ctx.createRadialGradient(wp.x, wp.y, 2, wp.x, wp.y, wp.r * 1.7);
      g.addColorStop(0, hot ? "rgba(255,255,255,.95)" : "rgba(255,214,10,.7)"); g.addColorStop(1, "rgba(255,150,0,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(wp.x, wp.y, wp.r * 1.7 * pulse, 0, 7); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = hot ? "#fff" : "#ffd60a";
      ctx.setLineDash([6, 5]); ctx.lineDashOffset = -this.time * 30;
      ctx.beginPath(); ctx.arc(wp.x, wp.y, wp.r * pulse, 0, 7); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(wp.x - wp.r * 0.5, wp.y); ctx.lineTo(wp.x + wp.r * 0.5, wp.y);
      ctx.moveTo(wp.x, wp.y - wp.r * 0.5); ctx.lineTo(wp.x, wp.y + wp.r * 0.5);
      ctx.stroke(); ctx.restore();
    }
    drawFallback(ctx) { // khi sprite không tải được (mất mạng): vẽ tạm 1 con blob
      const m = this.mon, { w, h } = this.monSize(), W2 = h * 0.8;
      ctx.save();
      ctx.fillStyle = this.line.color; ctx.strokeStyle = "rgba(0,0,0,.6)"; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(m.x, m.y, W2 * 0.5, h * 0.5, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff";
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(m.x + s * W2 * 0.18, m.y - h * 0.1, h * 0.07, 0, 7); ctx.fill(); }
      ctx.fillStyle = "#111"; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(m.x + s * W2 * 0.18, m.y - h * 0.1, h * 0.03, 0, 7); ctx.fill(); }
      ctx.restore();
    }
    drawAttack(ctx, b, S) {
      const skin = this.line[b.kind];
      if (b.kind === "beam") drawBeam(ctx, b, S, skin, this.time, this.mon.scale);
      else {
        ctx.save();
        ctx.setLineDash([4, 10]); ctx.strokeStyle = "rgba(255,255,255,.22)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.tx, b.ty); ctx.stroke();
        ctx.restore();
        drawShot(ctx, b, skin, this.time);
      }
      if (b.ans != null) {                                     // màu + chữ cái của đáp án
        const r = b.r * 0.82;
        ctx.save();
        ctx.fillStyle = D.answer.colors[b.ans]; ctx.globalAlpha = 0.88;
        ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 7); ctx.fill();
        ctx.globalAlpha = 1; ctx.lineWidth = Math.max(3, r * 0.14); ctx.strokeStyle = "#fff"; ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.font = `800 ${r * 1.1}px Segoe UI, Arial`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 5; ctx.fillText(D.answer.letters[b.ans], b.x, b.y + 2);
        ctx.restore();
      }
      if (D.debug) { ctx.strokeStyle = "lime"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.stroke(); }
    }
    draw(ctx) {
      const L = this.lane.L, body = this.body;
      if (!this.mon.loaded) this.drawFallback(ctx);
      if (body) this.drawBody(ctx, body);
      if (D.debug) {
        const z = this.playerZone();
        ctx.fillStyle = "rgba(0,160,255,.12)"; ctx.fillRect(z.l, z.top, z.r - z.l, L.y + L.h - z.top);
        ctx.strokeStyle = "rgba(0,160,255,.8)"; ctx.lineWidth = 2; ctx.strokeRect(z.l, z.top, z.r - z.l, L.y + L.h - z.top);
        const { w, h } = this.monSize();
        ctx.strokeStyle = "lime"; ctx.strokeRect(this.mon.x - w / 2, this.mon.y - h / 2, w, h);
        ctx.fillStyle = "lime"; ctx.font = "14px monospace";
        if (body) for (const s of body.strikers) ctx.fillText(s.speed.toFixed(1), s.x + s.r, s.y);
        ctx.fillText("D: click = điểm yếu, Shift+click = gốc beam (xem console)", L.x + 10, L.y + L.h - 40);
      }
      if (this.mode === "play" && !this.evo) this.drawWeak(ctx);
      const S = body ? body.S : (this.anchor ? this.anchor.S : 150);
      for (const b of this.attacks) if (b.t > 0) this.drawAttack(ctx, b, S);
      for (const p of this.particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.font = "800 30px system-ui, sans-serif";
      for (const t of this.texts) {
        ctx.globalAlpha = Math.min(1, t.life / 0.5);
        ctx.lineWidth = 6; ctx.strokeStyle = "rgba(0,0,0,.6)"; ctx.strokeText(t.text, t.x, t.y);
        ctx.fillStyle = t.color; ctx.fillText(t.text, t.x, t.y);
      }
      ctx.globalAlpha = 1;
      if (this.flash > 0) { ctx.fillStyle = `rgba(255,0,0,${this.flash * 0.35})`; ctx.fillRect(L.x, L.y, L.w, L.h); }
    }
  }

  window.PokeFoe = PokeFoe;
})();