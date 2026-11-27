/**
 * 3d-fx-fire.js — BỘ HOẠ TIẾT LỬA + BỘ GHÉP MẢNG (bản 4).
 *
 * Ý tưởng (thống nhất 27/11): không vẽ "từng ngọn lửa" đứng riêng, mà vẽ NHIỀU LOẠI HOẠ TIẾT lửa rồi GHÉP thành MẢNG.
 *
 * 1) HOẠ TIẾT (13 loại · 64 mẫu, vẽ lại mỗi lần ra chiêu bằng FIRE.reroll()):
 *    lưỡi lửa dài cong · lưỡi lửa bầu · ngọn chẻ 2–3 nhánh · lửa cuộn móc câu · vệt quét thon · mép răng cưa ·
 *    giọt lửa · cuộn lửa tròn (lõi) · tàn thoi · tia dài · loé sao · khói cuộn · quầng mờ.
 *    Mỗi mảnh khi bay còn tự kéo dài/bóp ngang, xoay theo hướng chảy, lắc nhẹ, nguội màu dần (vàng → cam → đỏ → tắt).
 *
 * 2) MẢNG = nhiều mảnh chồng ≥ ½ lên nhau trong 1 "hình khung" + 1 "hướng chảy", chia 4 lớp:
 *    sau (to, đỏ sẫm) · giữa (cam) · trước/lõi (nhỏ, vàng sáng) · quầng cộng sáng nhẹ; mép ngoài dùng ngọn chẻ/răng cưa,
 *    giữa dùng lưỡi bầu/cuộn tròn, đỉnh bứt giọt lửa. Mảnh sinh liên tục ở gốc, trôi theo dòng, tan ở ngọn → mảng "sôi" mà giữ dáng.
 *
 * 3) CÁC KIỂU MẢNG: blaze (đám cháy: cột/thảm/bám người/hào quang) · fireball (cầu lửa cuộn đang bay) · jet (luồng phun) ·
 *    bloom (vụ nổ nở bung) · swirl (vòng lửa xoáy) · sparks (tia văng, mỗi tia 1 hoạ tiết) · smoke (khói cuộn).
 *    Mỗi hàm nhận tham số + tự ngẫu nhiên phần còn lại → cùng 1 chiêu nhưng mỗi lần mỗi khác.
 */
import { THREE, Core } from './3d-core.js';
import { tween } from './3d-skill.js';
import { FX, initKit } from './3d-fx-kit.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rnd = (a, b) => a + Math.random() * (b - a);
const pickA = a => a[(Math.random() * a.length) | 0];
const clamp01 = x => Math.max(0, Math.min(1, x));
const fxK = () => Math.min(1, Core.fxK ?? 1);
const lerp = (a, b, t) => a + (b - a) * t;

// ═════════════════════════ DẢI MÀU ═════════════════════════
const PAL = {
  fire:     ['#7a1a05', '#c8340c', '#f26a18', '#ffa02c', '#ffd25a', '#fff3c2'],
  fireDeep: ['#5a1204', '#a8260a', '#e4521a', '#ff8a28', '#ffbe4a', '#ffe49a'],
  fireHot:  ['#8a1a04', '#e0480e', '#ff7f1e', '#ffb43c', '#ffe27a', '#fffbe8'],
  glow:     ['#1a0400', '#6a1a04', '#d4500e', '#ff9a2e', '#ffd27a', '#fff2cc'],
  smoke:    ['#1e1714', '#35291f', '#4f3f33', '#6d5c4e', '#8f7e6e', '#b3a392'],
};
const PN = Object.keys(PAL);
let palTex = null;
function palette() {
  if (palTex) return palTex;
  const W = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = PN.length;
  const g = cv.getContext('2d');
  PN.forEach((n, row) => { const gr = g.createLinearGradient(0, 0, W, 0); PAL[n].forEach((c, i) => gr.addColorStop(i / (PAL[n].length - 1), c)); g.fillStyle = gr; g.fillRect(0, row, W, 1); });
  palTex = new THREE.CanvasTexture(cv);
  palTex.colorSpace = THREE.NoColorSpace; palTex.flipY = false; palTex.generateMipmaps = false;
  palTex.minFilter = palTex.magFilter = THREE.LinearFilter;
  return palTex;
}
const row = n => (PN.indexOf(n) + 0.5) / PN.length;

// ═════════════════════════ VẼ HOẠ TIẾT (canvas, mũi hướng LÊN) ═════════════════════════
const grey = (h, a = 1) => `rgba(${Math.round(h * 255)},${Math.round(h * 255)},${Math.round(h * 255)},${a})`;
/** Tô 4 lớp kiểu tranh: quầng (mờ) → đỏ → cam → vàng → lõi; path(g) vẽ quanh gốc toạ độ = "tâm nóng" của hoạ tiết */
function cel(g, R, path, { tones = [0.5, 0.7, 0.87, 1], scales = [1, 0.78, 0.56, 0.32], shift = 0.12, halo = 0.25 } = {}) {
  tones.forEach((tn, i) => {
    g.save();
    g.translate(0, R * shift * i);                     // lớp trong dịch xuống gốc một chút → lõi nằm thấp, ngọn đỏ
    g.scale(scales[i], scales[i]);
    if (i === 0) { g.shadowColor = grey(tn, 0.9); g.shadowBlur = R * halo; }
    else if (i === tones.length - 1) { g.shadowColor = grey(1, 0.8); g.shadowBlur = R * 0.1; }
    g.fillStyle = grey(tn);
    path(g); g.fill();
    g.restore();
  });
}
/** Lưỡi lửa: gốc ở (0, b), ngọn ở (tx, -h); w bề rộng; c1/c2 độ phình 2 bên; curl: ngọn quặp */
function tonguePath(R, { w, h, lean, c1, c2, curl = 0, b = 0.55 }) {
  return g => {
    const by = R * b, ty = -R * h, tx = R * lean, W = R * w;
    const cx = tx + R * curl;
    g.beginPath();
    g.moveTo(-W * 0.35, by);
    g.bezierCurveTo(-W * (1.1 + c1), by - (by - ty) * 0.25, cx - W * 0.6, ty + (by - ty) * 0.35, tx, ty);
    g.bezierCurveTo(cx + W * 0.25 + R * curl * 0.6, ty + (by - ty) * 0.5, W * (1 + c2), by - (by - ty) * 0.3, W * 0.35, by);
    g.quadraticCurveTo(0, by + W * 0.45, -W * 0.35, by);
  };
}
const MOTIFS = [
  // [tên, số mẫu, hàm vẽ]
  ['tongue', 7, (g, R) => cel(g, R, tonguePath(R, { w: rnd(0.24, 0.36), h: rnd(0.75, 0.95), lean: rnd(-0.35, 0.35), c1: rnd(-0.2, 0.4), c2: rnd(-0.2, 0.4), curl: rnd(-0.25, 0.25) }))],
  ['fat', 6, (g, R) => cel(g, R, tonguePath(R, { w: rnd(0.42, 0.55), h: rnd(0.45, 0.65), lean: rnd(-0.25, 0.25), c1: rnd(0, 0.5), c2: rnd(0, 0.5), curl: rnd(-0.15, 0.15), b: 0.5 }), { shift: 0.08 })],
  ['fork', 6, (g, R) => {
    const n = Math.random() < 0.55 ? 2 : 3, base = rnd(-0.1, 0.1);
    const ts = Array.from({ length: n }, (_, i) => ({ w: rnd(0.16, 0.24), h: rnd(0.55, 0.9), lean: (i - (n - 1) / 2) * rnd(0.35, 0.55) + base, c1: rnd(-0.1, 0.3), c2: rnd(-0.1, 0.3), curl: rnd(-0.2, 0.2) }));
    cel(g, R, gg => { gg.beginPath(); ts.forEach(t => tonguePath(R, t)(gg)); gg.closePath(); });
  }],
  ['curl', 6, (g, R) => {
    const dir = Math.random() < 0.5 ? 1 : -1, turns = rnd(0.9, 1.4);
    cel(g, R, gg => {
      const pts = [], N = 26;
      for (let i = 0; i <= N; i++) { const t = i / N, a = -Math.PI / 2 + dir * t * turns * Math.PI * 1.6, r = R * (0.75 - t * 0.45), w = R * 0.2 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.05)); pts.push([Math.cos(a) * r * 0.6 * dir, R * 0.5 + Math.sin(a) * r * 0.9 - t * R * 0.4, w]); }
      gg.beginPath();
      pts.forEach(([x, y, w], i) => { i ? gg.lineTo(x - w, y) : gg.moveTo(x - w, y); });
      for (let i = pts.length - 1; i >= 0; i--) { const [x, y, w] = pts[i]; gg.lineTo(x + w, y); }
      gg.closePath();
    }, { shift: 0.04, scales: [1, 0.82, 0.62, 0.38] });
  }],
  ['swoosh', 4, (g, R) => {
    const bend = rnd(-0.4, 0.4), W = R * rnd(0.09, 0.15);
    cel(g, R, gg => { gg.beginPath(); gg.moveTo(0, R * 0.9); gg.quadraticCurveTo(R * bend - W * 2.2, 0, R * bend * 0.4, -R * 0.92); gg.quadraticCurveTo(R * bend + W * 2.2, 0, 0, R * 0.9); }, { shift: 0.02, scales: [1, 0.75, 0.5, 0.28] });
  }],
  ['jag', 6, (g, R) => {
    const k = 3 + ((Math.random() * 3) | 0), W = R * rnd(0.55, 0.75);
    const spikes = Array.from({ length: k }, () => ({ h: R * rnd(0.4, 0.9), lean: rnd(-0.15, 0.15) * R }));
    cel(g, R, gg => {
      gg.beginPath(); gg.moveTo(-W, R * 0.5);
      spikes.forEach((s, i) => { const x0 = -W + (i / k) * W * 2, x1 = -W + ((i + 1) / k) * W * 2, xm = (x0 + x1) / 2 + s.lean; gg.quadraticCurveTo(x0 + (x1 - x0) * 0.1, R * 0.1, xm, -s.h); gg.quadraticCurveTo(x1 - (x1 - x0) * 0.1, R * 0.05, x1, R * 0.15 + rnd(-0.05, 0.05) * R); });
      gg.lineTo(W, R * 0.5); gg.quadraticCurveTo(0, R * 0.75, -W, R * 0.5);
    }, { shift: 0.1 });
  }],
  ['drop', 4, (g, R) => {
    const r = R * rnd(0.22, 0.32), lean = rnd(-0.2, 0.2) * R;
    cel(g, R, gg => { gg.beginPath(); gg.moveTo(lean, -R * 0.7); gg.quadraticCurveTo(r * 1.4, R * 0.1, 0, R * 0.35); gg.quadraticCurveTo(-r * 1.4, R * 0.1, lean, -R * 0.7); }, { shift: 0.05 });
  }],
  ['roll', 6, (g, R) => {
    const ph = rnd(0, 6), bumps = 7 + ((Math.random() * 4) | 0), dir = Math.random() < 0.5 ? 1 : -1;
    cel(g, R, gg => {
      gg.beginPath();
      for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, r = R * 0.62 * (1 + 0.12 * Math.sin(a * bumps + ph) + 0.06 * Math.sin(a * 3 - ph)); const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? gg.lineTo(x, y) : gg.moveTo(x, y); }
      gg.closePath();
    }, { shift: 0, scales: [1, 0.8, 0.58, 0.3] });
    // xoáy bên trong (đường cong sáng)
    g.strokeStyle = grey(1, 0.85); g.lineCap = 'round';
    for (let k = 0; k < 2; k++) { g.lineWidth = R * (0.07 - k * 0.025); g.beginPath(); for (let i = 0; i <= 20; i++) { const t = i / 20, a = ph + k * 3 + dir * t * Math.PI * 1.4, r = R * (0.48 - t * 0.3); i ? g.lineTo(Math.cos(a) * r, Math.sin(a) * r) : g.moveTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); }
  }],
  ['ember', 4, (g, R) => {
    const a = R * rnd(0.32, 0.5), b = R * rnd(0.14, 0.24);
    g.shadowColor = grey(0.8, 1); g.shadowBlur = R * 0.25; g.fillStyle = grey(0.75);
    g.beginPath(); g.moveTo(0, -a); g.lineTo(b, rnd(-0.1, 0.2) * a); g.lineTo(0, a * rnd(0.5, 0.9)); g.lineTo(-b, 0); g.closePath(); g.fill();
    g.shadowBlur = 0; g.fillStyle = grey(1); g.beginPath(); g.arc(0, 0, b * 0.5, 0, Math.PI * 2); g.fill();
  }],
  ['streak', 4, (g, R) => {
    const L = R * rnd(0.75, 0.95), w = R * rnd(0.05, 0.09);
    g.shadowColor = grey(0.8, 1); g.shadowBlur = R * 0.15;
    g.fillStyle = grey(0.8); g.beginPath(); g.moveTo(0, -L); g.quadraticCurveTo(w * 2.2, 0, 0, L * 0.7); g.quadraticCurveTo(-w * 2.2, 0, 0, -L); g.fill();
    g.shadowBlur = 0; g.fillStyle = grey(1); g.beginPath(); g.moveTo(0, -L * 0.95); g.quadraticCurveTo(w, -L * 0.3, 0, L * 0.1); g.quadraticCurveTo(-w, -L * 0.3, 0, -L * 0.95); g.fill();
  }],
  ['glint', 4, (g, R) => {
    const n = Math.random() < 0.5 ? 4 : 6, l = R * rnd(0.7, 0.9), w = R * rnd(0.06, 0.1);
    g.shadowColor = grey(0.85, 1); g.shadowBlur = R * 0.2; g.fillStyle = grey(1);
    g.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * Math.PI * 2, r = i % 2 ? w : l * (i % 4 === 0 ? 1 : 0.6); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fill();
  }],
  ['smoke', 5, (g, R) => {
    const blobs = Array.from({ length: 5 + ((Math.random() * 3) | 0) }, (_, i) => ({ x: i ? rnd(-0.45, 0.45) * R : 0, y: i ? rnd(-0.4, 0.3) * R : 0, r: (i ? rnd(0.2, 0.32) : rnd(0.34, 0.42)) * R, ph: rnd(0, 6) }));
    const blob = (gg, b, s) => { gg.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2, r = b.r * s * (1 + 0.14 * Math.sin(a * 3 + b.ph) + 0.07 * Math.sin(a * 5 - b.ph)); i ? gg.lineTo(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r) : gg.moveTo(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r); } gg.closePath(); gg.fill(); };
    g.shadowColor = grey(0.4, 0.8); g.shadowBlur = R * 0.15; g.fillStyle = grey(0.4); blobs.forEach(b => blob(g, b, 1));
    g.shadowBlur = 0; g.fillStyle = grey(0.62); blobs.forEach(b => { g.save(); g.translate(-b.r * 0.15, -b.r * 0.18); blob(g, b, 0.72); g.restore(); });
    g.fillStyle = grey(0.85); blobs.forEach(b => { g.save(); g.translate(-b.r * 0.3, -b.r * 0.32); blob(g, b, 0.35); g.restore(); });
  }],
  ['haze', 2, (g, R) => {
    const gr = g.createRadialGradient(0, R * 0.1, 0, 0, 0, R * 0.95);
    gr.addColorStop(0, grey(0.75, 0.75)); gr.addColorStop(0.5, grey(0.55, 0.4)); gr.addColorStop(1, grey(0.4, 0));
    g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, R * 0.95, R * 0.95 * rnd(0.8, 1), 0, 0, Math.PI * 2); g.fill();
  }],
];
/** Bảng tra: tên hoạ tiết → [ô đầu, số mẫu] */
const RANGE = {};
{ let c = 0; for (const [n, k] of MOTIFS) { RANGE[n] = [c, k]; c += k; } }
let atlasT = null;
function atlas() {
  if (atlasT) return atlasT;
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024;
  atlasT = new THREE.CanvasTexture(cv);
  atlasT.colorSpace = THREE.NoColorSpace; atlasT.generateMipmaps = true; atlasT.minFilter = THREE.LinearMipmapLinearFilter;
  redraw();
  return atlasT;
}
function redraw() {
  const cv = atlasT.image, g = cv.getContext('2d'), cs = 128;
  g.clearRect(0, 0, 1024, 1024);
  let cell = 0;
  for (const [, k, draw] of MOTIFS) for (let i = 0; i < k; i++, cell++) {
    g.save(); g.translate((cell % 8) * cs + cs / 2, Math.floor(cell / 8) * cs + cs / 2);
    g.beginPath(); g.rect(-cs / 2, -cs / 2, cs, cs); g.clip();
    draw(g, cs / 2 * 0.86);
    g.restore();
  }
  atlasT.needsUpdate = true;
}
/** Vẽ lại toàn bộ 64 mẫu (gọi đầu mỗi chiêu) */
export function reroll() { if (atlasT) redraw(); }
const frameOf = name => { const [a, k] = RANGE[name]; return a + ((Math.random() * k) | 0); };

// ═════════════════════════ HỆ HẠT 5 LỚP ═════════════════════════
const LAYERS = {
  smoke: { blend: 'normal', order: 21, cap: 700 },
  back:  { blend: 'normal', order: 22, cap: 1400 },
  mid:   { blend: 'normal', order: 23, cap: 1400 },
  front: { blend: 'normal', order: 24, cap: 1400 },
  glow:  { blend: 'add',    order: 27, cap: 1000 },
};
const POOLS = {};
function makePool(name) {
  const L = LAYERS[name], cap = L.cap;
  const f = n => new Float32Array(cap * n);
  const P = { cap, next: 0, pos: f(3), vel: f(3), size: f(1), sq: f(1), rot: f(1), frame: f(1), life: f(1), row: f(1), heat: f(1), alpha: f(1),
    age: f(1), max: f(1), s0: f(1), s1: f(1), sq0: f(1), sq1: f(1), spin: f(1), wob: f(1), rise: f(1), drag: f(1), turb: f(1), orient: f(1), peak: f(1), seed: f(1), cool: f(1), shrink: f(1) };
  const geo = new THREE.BufferGeometry();
  const at = (n, a, k) => geo.setAttribute(n, new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage));
  at('position', P.pos, 3); at('aSize', P.size, 1); at('aSq', P.sq, 1); at('aRot', P.rot, 1); at('aFrame', P.frame, 1); at('aLife', P.life, 1);
  at('aRow', P.row, 1); at('aHeat', P.heat, 1); at('aAlpha', P.alpha, 1); at('aCool', P.cool, 1);
  geo.boundingSphere = new THREE.Sphere(V(), 1e5);
  P.geo = geo;
  P.mat = new THREE.ShaderMaterial({
    uniforms: { uAtlas: { value: atlas() }, uPal: { value: palette() }, uScale: { value: 300 } },
    vertexShader: `
      attribute float aSize, aSq, aRot, aFrame, aLife, aRow, aHeat, aAlpha, aCool;
      varying float vSq, vRot, vFrame, vLife, vRow, vHeat, vAlpha, vCool;
      uniform float uScale;
      void main() {
        vSq = aSq; vRot = aRot; vFrame = aFrame; vLife = aLife; vRow = aRow; vHeat = aHeat; vAlpha = aAlpha; vCool = aCool;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aAlpha <= 0.0 ? 0.0 : min(aSize * uScale / -mv.z, 1000.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D uAtlas, uPal;
      varying float vSq, vRot, vFrame, vLife, vRow, vHeat, vAlpha, vCool;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float c = cos(vRot), s = sin(vRot);
        p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
        p.x /= vSq;                                   // bóp ngang (vSq<1 → mảnh dài, mảnh hơn)
        p += 0.5;
        if (p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0) discard;
        float fx = mod(vFrame, 8.0), fy = floor(vFrame / 8.0);
        vec4 t = texture2D(uAtlas, (vec2(fx, 7.0 - fy) + vec2(p.x, 1.0 - p.y)) / 8.0);
        float a = t.a * vAlpha;
        if (a < 0.01) discard;
        float h = clamp(t.r * vHeat - vLife * vCool, 0.0, 1.0);
        gl_FragColor = vec4(texture2D(uPal, vec2(h, vRow)).rgb, a);
      }`,
    transparent: true, depthWrite: false,
    blending: L.blend === 'add' ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  P.points = new THREE.Points(geo, P.mat);
  P.points.frustumCulled = false; P.points.renderOrder = L.order;
  Core.scene.add(P.points);
  return P;
}
const pool = n => POOLS[n] || (POOLS[n] = makePool(n));
const _a = V(), _b = V();
function update(dt) {
  const T = Core.time || 0;
  const sc = Core.renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(Core.camera.fov / 2)));
  for (const n in POOLS) {
    const P = POOLS[n];
    P.mat.uniforms.uScale.value = sc;
    for (let i = 0; i < P.cap; i++) {
      if (P.max[i] <= 0) continue;
      P.age[i] += dt;
      const k = P.age[i] / P.max[i];
      if (k >= 1) { P.max[i] = 0; P.alpha[i] = 0; continue; }
      const i3 = i * 3, dr = Math.max(0, 1 - P.drag[i] * dt);
      let vx = P.vel[i3] * dr, vy = P.vel[i3 + 1] * dr + P.rise[i] * dt, vz = P.vel[i3 + 2] * dr;
      const tb = P.turb[i];
      if (tb) { const x = P.pos[i3], y = P.pos[i3 + 1], z = P.pos[i3 + 2], sd = P.seed[i]; vx += Math.sin(y * 1.4 + T * 2.2 + sd) * tb * dt; vz += Math.cos(x * 1.3 + T * 1.8 + sd) * tb * dt; }
      P.vel[i3] = vx; P.vel[i3 + 1] = vy; P.vel[i3 + 2] = vz;
      P.pos[i3] += vx * dt; P.pos[i3 + 1] += vy * dt; P.pos[i3 + 2] += vz * dt;
      if (P.rise[i] < 0 && P.pos[i3 + 1] < 0.03) { P.pos[i3 + 1] = 0.03; P.vel[i3 + 1] *= -0.3; }
      const g = 1 - Math.pow(1 - Math.min(1, k * 1.5), 2);
      P.size[i] = (P.s0[i] + (P.s1[i] - P.s0[i]) * g) * (1 - P.shrink[i] * Math.pow(k, 2));
      P.sq[i] = P.sq0[i] + (P.sq1[i] - P.sq0[i]) * k;
      P.life[i] = k;
      P.alpha[i] = P.peak[i] * Math.min(1, k * 9) * (k > 0.62 ? 1 - (k - 0.62) / 0.38 : 1);
      // xoay theo hướng chảy trên màn hình (hoạ tiết vẽ mũi hướng lên) + lắc nhẹ
      let r;
      if (P.orient[i]) {
        _a.set(P.pos[i3], P.pos[i3 + 1], P.pos[i3 + 2]).project(Core.camera);
        _b.set(P.pos[i3] + vx * 0.05, P.pos[i3 + 1] + vy * 0.05, P.pos[i3 + 2] + vz * 0.05).project(Core.camera);
        const ax = (_b.x - _a.x) * Core.W, ay = (_b.y - _a.y) * Core.H;
        r = ax * ax + ay * ay > 1e-7 ? Math.atan2(ax, ay) : P.rot[i];
      } else r = P.rot[i] + P.spin[i] * dt;
      P.rot[i] = P.orient[i] ? r + Math.sin(T * 7 + P.seed[i]) * P.wob[i] : r;
    }
    const at = P.geo.attributes;
    at.position.needsUpdate = at.aSize.needsUpdate = at.aSq.needsUpdate = at.aRot.needsUpdate = at.aAlpha.needsUpdate = at.aLife.needsUpdate = true;
    if (P.dirty) { at.aFrame.needsUpdate = at.aRow.needsUpdate = at.aHeat.needsUpdate = at.aCool.needsUpdate = true; P.dirty = false; }
  }
}
/**
 * Thả 1 mảnh hoạ tiết. o = { layer, motif (tên | mảng tên), pos, vel, size [đầu,cuối], sq [đầu,cuối], life, pal, heat, cool,
 *   rise (gia tốc lên; âm = rơi), drag, turb, orient (true: xoay theo hướng bay), spin, wob, peak, shrink }
 */
export function piece(o) {
  const P = pool(o.layer || 'mid'), i = P.next; P.next = (P.next + 1) % P.cap;
  const i3 = i * 3, life = o.life ?? rnd(0.4, 0.7);
  P.pos[i3] = o.pos.x; P.pos[i3 + 1] = o.pos.y; P.pos[i3 + 2] = o.pos.z;
  const v = o.vel || V(); P.vel[i3] = v.x; P.vel[i3 + 1] = v.y; P.vel[i3 + 2] = v.z;
  const SK = o.raw ? 1 : 1.75;
  P.s0[i] = o.size[0] * SK; P.s1[i] = o.size[1] * SK; P.size[i] = P.s0[i];
  const sq = o.sq || [rnd(0.9, 1), rnd(0.75, 0.9)]; P.sq0[i] = sq[0]; P.sq1[i] = sq[1]; P.sq[i] = sq[0];
  P.age[i] = 0; P.max[i] = life; P.life[i] = 0;
  P.frame[i] = frameOf(Array.isArray(o.motif) ? pickA(o.motif) : o.motif);
  P.row[i] = row(o.pal || 'fire'); P.heat[i] = (o.heat ?? 1) * 1.04; P.cool[i] = (o.cool ?? 0.35) * 0.45;
  P.rise[i] = o.rise ?? 0; P.drag[i] = o.drag ?? 1; P.turb[i] = o.turb ?? 0;
  P.orient[i] = o.orient === false ? 0 : 1;
  P.rot[i] = o.rot ?? rnd(-0.3, 0.3); P.spin[i] = o.spin ?? 0; P.wob[i] = o.wob ?? 0.12;
  P.peak[i] = o.peak ?? 1; P.alpha[i] = 0; P.seed[i] = rnd(0, 100); P.shrink[i] = o.shrink ?? 0.35;
  P.dirty = true;
}
const n = x => Math.floor(x * fxK() + Math.random());          // số mảnh theo sức máy
const sph = (r = 1) => { const v = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)); return v.normalize().multiplyScalar(r * Math.cbrt(Math.random())); };

// ═════════════════════════ CÁC KIỂU MẢNG ═════════════════════════
/** Hàm vị trí: nhận Vector3 hoặc hàm → Vector3 */
const posOf = p => (typeof p === 'function' ? p() : p);

/**
 * ĐÁM CHÁY (blaze): mảng lửa bốc lên từ 1 vùng gốc (đĩa bán kính r), cao h, kéo dài dur giây.
 * Dùng làm: cột lửa (r nhỏ, h lớn) · thảm lửa (r lớn, h nhỏ) · hào quang chân · cháy bám người · lửa ở đỉnh sao.
 * o = { at, r, h, dur, rate (mảnh/giây ×), s (cỡ), wind (Vector3 gió nghiêng), fade (true: tắt dần) , ring (0..1: chỉ cháy vành) }
 */
export function blaze(o) {
  const s = o.s ?? 1, r = o.r ?? 0.6, h = o.h ?? 1.6, rate = (o.rate ?? 1) * 95, wind = o.wind || V();
  let acc = 0;
  return tween(o.dur ?? 1, (k, dt) => {
    const c = posOf(o.at), f = o.fade === false ? 1 : (k < 0.15 ? k / 0.15 : k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1);
    acc += rate * dt * f * fxK();
    while (acc >= 1) {
      acc -= 1;
      const a = rnd(0, 6.28), rr = r * (o.ring ? lerp(o.ring, 1, Math.random()) : Math.sqrt(Math.random()));
      const base = V(c.x + Math.cos(a) * rr, c.y + (0.4 + rnd(0, 0.15)) * s, c.z + Math.sin(a) * rr);
      const edge = rr / Math.max(0.01, r);                       // 0 giữa → 1 mép
      const up = h / rnd(0.5, 0.75);                             // tốc độ lên để chạm đỉnh trong đời mảnh
      const vel = V(Math.cos(a) * rnd(-0.2, 0.4) + wind.x, up * rnd(0.7, 1.05), Math.sin(a) * rnd(-0.2, 0.4) + wind.z);
      const roll = Math.random();
      if (roll < 0.36) piece({ layer: 'back', motif: edge > 0.6 ? ['jag', 'fork', 'tongue'] : ['fat', 'tongue', 'jag'], pos: base, vel, size: [0.9 * s, 1.5 * s], life: rnd(0.55, 0.8), pal: 'fireDeep', heat: 0.95, cool: 0.4, drag: 1.4, turb: 2, wob: 0.18 });
      else if (roll < 0.72) piece({ layer: 'mid', motif: ['tongue', 'fat', 'fork', 'curl'], pos: base, vel: vel.multiplyScalar(0.9), size: [0.6 * s, 1.1 * s], life: rnd(0.45, 0.7), pal: 'fire', heat: 1, cool: 0.35, drag: 1.4, turb: 2.5, wob: 0.2 });
      else if (roll < 0.92) piece({ layer: 'front', motif: edge < 0.5 ? ['fat', 'roll', 'tongue'] : ['tongue', 'swoosh', 'curl'], pos: V(base.x * 0.6 + c.x * 0.4, base.y, base.z * 0.6 + c.z * 0.4), vel: vel.multiplyScalar(0.75), size: [0.45 * s, 0.8 * s], life: rnd(0.35, 0.55), pal: 'fireHot', heat: 1.05, cool: 0.4, drag: 1.4, turb: 2, wob: 0.15 });
      else piece({ layer: 'mid', motif: 'drop', pos: V(base.x, base.y + h * rnd(0.4, 0.8), base.z), vel: V(rnd(-0.3, 0.3), up * 0.5, rnd(-0.3, 0.3)), size: [0.35 * s, 0.2 * s], life: rnd(0.4, 0.6), pal: 'fire', heat: 1, cool: 0.5, drag: 0.8 });
      if (Math.random() < 0.06) piece({ layer: 'glow', motif: 'haze', raw: 1, pos: V(c.x, c.y + h * 0.35, c.z), vel: V(0, h * 0.3, 0), size: [Math.max(r * 2.4, 1.2 * s), Math.max(r * 2.8, 1.6 * s)], sq: [1, 1], life: 0.5, pal: 'glow', heat: 0.8, cool: 0.3, orient: false, peak: 0.35, shrink: 0 });
      if (Math.random() < 0.08) piece({ layer: 'glow', motif: 'ember', raw: 1, pos: V(base.x, base.y + h * rnd(0.2, 0.9), base.z), vel: V(rnd(-1, 1), rnd(1, 2.5), rnd(-1, 1)), size: [0.12 * s, 0.06 * s], sq: [1, 1], life: rnd(0.8, 1.4), pal: 'fireHot', heat: 1.05, cool: 0.3, drag: 0.6, turb: 6, orient: false, spin: rnd(-6, 6), shrink: 0 });
    }
  });
}

/**
 * CẦU LỬA CUỘN đang bay: lõi cuộn tròn + lưỡi lửa bao quanh xoay vòng + đuôi lửa kéo ngược hướng bay.
 * Gọi mỗi khung: ball.tick(pos, vel, dt). o = { s }
 */
export function fireball(o = {}) {
  const s = o.s ?? 1;
  let acc = 0, ph = rnd(0, 6.28);
  return {
    tick(p, vel, dt) {
      ph += dt * 9;
      acc += 70 * dt * fxK();
      const back = vel.lengthSq() > 1e-6 ? V().copy(vel).normalize().negate() : V(0, -1, 0);
      while (acc >= 1) {
        acc -= 1;
        const roll = Math.random();
        if (roll < 0.25) piece({ layer: 'front', motif: 'roll', pos: V().copy(p).add(sph(0.12 * s)), vel: V().copy(vel).multiplyScalar(0.85), size: [0.75 * s, 0.6 * s], sq: [1, 1], life: rnd(0.1, 0.16), pal: 'fireHot', heat: 1.05, cool: 0.2, orient: false, spin: rnd(-8, 8), drag: 0, shrink: 0 });
        else if (roll < 0.65) { const a = ph + rnd(-0.6, 0.6), off = V(Math.cos(a), Math.sin(a) * 0.8, Math.sin(a + 1)).multiplyScalar(0.32 * s); piece({ layer: 'mid', motif: ['tongue', 'fork', 'curl', 'jag'], pos: V().copy(p).add(off), vel: V().copy(back).multiplyScalar(rnd(1.5, 3)).add(off.multiplyScalar(2)), size: [0.55 * s, 0.85 * s], life: rnd(0.22, 0.34), pal: 'fire', heat: 1, cool: 0.5, drag: 2, wob: 0.15 }); }
        else if (roll < 0.9) piece({ layer: 'back', motif: ['tongue', 'swoosh', 'fat'], pos: V().copy(p).add(sph(0.2 * s)), vel: V().copy(back).multiplyScalar(rnd(2.5, 4)).add(V(0, rnd(0.2, 0.8), 0)), size: [0.7 * s, 1.1 * s], life: rnd(0.3, 0.45), pal: 'fireDeep', heat: 0.95, cool: 0.45, drag: 2.4, turb: 2 });
        else piece({ layer: 'smoke', motif: 'smoke', pos: V().copy(p).add(sph(0.2 * s)), vel: V().copy(back).multiplyScalar(1.2).add(V(0, 0.8, 0)), size: [0.5 * s, 1.2 * s], sq: [1, 1], life: rnd(0.7, 1), pal: 'smoke', heat: 0.95, cool: 0.15, orient: false, spin: rnd(-1, 1), peak: 0.7, drag: 1.2 });
      }
      if (Math.random() < 0.3) piece({ layer: 'glow', motif: 'haze', raw: 1, pos: p, vel: V().copy(vel).multiplyScalar(0.8), size: [1.4 * s, 1.6 * s], sq: [1, 1], life: 0.15, pal: 'glow', heat: 0.85, orient: false, peak: 0.45, shrink: 0 });
      if (Math.random() < 0.4) piece({ layer: 'glow', motif: 'ember', raw: 1, pos: V().copy(p).add(sph(0.3 * s)), vel: V().copy(back).multiplyScalar(rnd(0.5, 2)).add(sph(1)), size: [0.12 * s, 0.05 * s], sq: [1, 1], life: rnd(0.5, 0.9), pal: 'fireHot', heat: 1.05, cool: 0.3, turb: 6, orient: false, spin: 6, shrink: 0 });
    },
  };
}

/**
 * LUỒNG PHUN từ o tới đích: mảnh sinh ở miệng, bay theo hướng, to dần và nguội dần dọc đường; vệt quét dọc luồng;
 * khói bốc trên phần xa. o = { from, to (Vector3 | hàm), dur, s, spiral (0..1 độ xoắn), spread (độ loe) }
 */
export function jet(o) {
  const s = o.s ?? 1;
  let acc = 0, ph = rnd(0, 6.28);
  const spiral = o.spiral ?? rnd(0.2, 0.8), spread = o.spread ?? rnd(0.12, 0.22), twist = Math.random() < 0.5 ? 1 : -1;
  return tween(o.dur ?? 1, (k, dt) => {
    const A = posOf(o.from), B = posOf(o.to);
    const d = V().subVectors(B, A), L = d.length(); d.normalize();
    const sd = V().crossVectors(d, V(0, 1, 0)); if (sd.lengthSq() < 1e-4) sd.set(1, 0, 0); sd.normalize();
    const u = V().crossVectors(sd, d).normalize();
    const f = k < 0.1 ? k / 0.1 : k > 0.85 ? (1 - k) / 0.15 : 1;
    ph += dt * 10 * twist;
    acc += 200 * dt * f * fxK();
    while (acc >= 1) {
      acc -= 1;
      const life = rnd(0.42, 0.6), spd = L / life * rnd(1.05, 1.35);
      const a = ph + rnd(-1, 1) * 1.2;
      const lat = V().addScaledVector(sd, Math.cos(a)).addScaledVector(u, Math.sin(a)).multiplyScalar(spd * spread * rnd(0.3, 1));
      const swirl = V().addScaledVector(sd, -Math.sin(a)).addScaledVector(u, Math.cos(a)).multiplyScalar(spd * 0.25 * spiral * twist);
      const vel = V().copy(d).multiplyScalar(spd).add(lat).add(swirl);
      const roll = Math.random();
      const p0 = V().copy(A).add(sph(0.08 * s));
      if (roll < 0.3) piece({ layer: 'back', motif: ['fat', 'jag', 'tongue', 'curl'], pos: p0, vel, size: [0.35 * s, 1.6 * s], life, pal: 'fireDeep', heat: 1, cool: 0.55, drag: 0.4, turb: 3, wob: 0.25 });
      else if (roll < 0.62) piece({ layer: 'mid', motif: ['tongue', 'fork', 'curl', 'fat'], pos: p0, vel: vel.multiplyScalar(0.97), size: [0.3 * s, 1.2 * s], life: life * 0.9, pal: 'fire', heat: 1.02, cool: 0.5, drag: 0.4, turb: 3, wob: 0.25 });
      else if (roll < 0.85) piece({ layer: 'front', motif: ['swoosh', 'tongue', 'roll'], pos: p0, vel: vel.multiplyScalar(0.95), size: [0.25 * s, 0.75 * s], life: life * 0.75, pal: 'fireHot', heat: 1.06, cool: 0.55, drag: 0.4, turb: 2, wob: 0.15 });
      else if (roll < 0.93) piece({ layer: 'glow', motif: 'haze', raw: 1, pos: p0, vel: vel.multiplyScalar(0.9), size: [0.6 * s, 2 * s], sq: [1, 1], life: life * 0.8, pal: 'glow', heat: 0.85, cool: 0.4, drag: 0.4, orient: false, peak: 0.3, shrink: 0 });
      else piece({ layer: 'glow', motif: ['ember', 'streak'], raw: 1, pos: V().copy(A).addScaledVector(d, L * rnd(0.1, 0.9)), vel: V().copy(d).multiplyScalar(rnd(1, 4)).add(sph(1.5)), size: [0.15 * s, 0.06 * s], life: rnd(0.4, 0.8), pal: 'fireHot', heat: 1.05, cool: 0.3, turb: 5, shrink: 0 });
    }
    if (Math.random() < 0.35 * f) piece({ layer: 'smoke', motif: 'smoke', pos: V().copy(A).addScaledVector(d, L * rnd(0.45, 0.95)).add(V(0, 0.45 * s, 0)), vel: V(rnd(-0.3, 0.3), rnd(0.8, 1.4), rnd(-0.3, 0.3)), size: [0.5 * s, 1.4 * s], sq: [1, 1], life: rnd(0.9, 1.3), pal: 'smoke', heat: 0.95, cool: 0.15, orient: false, spin: rnd(-0.8, 0.8), peak: 0.75, drag: 1 });
  });
}

/**
 * VỤ NỔ nở bung: lõi cuộn tròn nở nhanh → lưỡi lửa toả hướng ra ngoài (xoay theo hướng bay) → mép răng cưa,
 * tia văng mỗi tia 1 hoạ tiết → khói cuộn bốc lên sau cùng. o = { at, s, up (0..1: thiên hướng lên) }
 */
export function bloom(o) {
  const s = o.s ?? 1, c = o.at, upB = o.up ?? 0.35;
  // lõi
  for (let i = 0; i < n(4); i++) piece({ layer: 'front', motif: 'roll', pos: V().copy(c).add(sph(0.25 * s)), vel: sph(1.5 * s), size: [0.5 * s, 1.1 * s], sq: [1, 1], life: rnd(0.22, 0.32), pal: 'fireHot', heat: 1.06, cool: 0.7, orient: false, spin: rnd(-4, 4), drag: 3 });
  piece({ layer: 'glow', motif: 'haze', raw: 1, pos: c, size: [1.5 * s, 3.4 * s], sq: [1, 1], life: 0.35, pal: 'glow', heat: 0.9, cool: 0.5, orient: false, peak: 0.7, shrink: 0 });
  // lưỡi lửa toả ra (3 lớp)
  const N = n(26 * Math.min(1.6, s));
  for (let i = 0; i < N; i++) {
    const dir = sph(1).normalize(); dir.y = Math.abs(dir.y) * (0.4 + upB) + upB * 0.5; dir.normalize();
    const spd = rnd(3, 7) * s, layer = i % 3 === 0 ? 'back' : i % 3 === 1 ? 'mid' : 'front';
    piece({ layer, motif: layer === 'back' ? ['jag', 'fat', 'fork'] : layer === 'mid' ? ['tongue', 'fork', 'curl'] : ['tongue', 'swoosh'],
      pos: V().copy(c).addScaledVector(dir, 0.15 * s), vel: dir.multiplyScalar(spd), size: [0.5 * s, (layer === 'back' ? 1.5 : 1.1) * s],
      life: rnd(0.32, 0.5), pal: layer === 'back' ? 'fireDeep' : layer === 'mid' ? 'fire' : 'fireHot', heat: 1, cool: 0.6, drag: 4, rise: 2, wob: 0.1 });
  }
  sparks({ at: c, s, count: 16 });
  // khói cuộn bốc lên sau
  setTimeout(() => { for (let i = 0; i < n(2.5 * s); i++) piece({ layer: 'smoke', motif: 'smoke', pos: V().copy(c).add(sph(0.5 * s)).add(V(0, 0.3 * s, 0)), vel: V(rnd(-0.6, 0.6), rnd(0.8, 1.8), rnd(-0.6, 0.6)), size: [0.7 * s, 2 * s], sq: [1, 1], life: rnd(1, 1.5), pal: 'smoke', heat: 0.95, cool: 0.2, orient: false, spin: rnd(-0.8, 0.8), peak: 0.8, drag: 1.4 }); }, 140);
}

/** TIA VĂNG: mỗi tia 1 hoạ tiết khác (vệt dài, loé sao, tàn thoi, giọt, lưỡi nhỏ) — cỡ, tốc độ, đời khác nhau */
export function sparks({ at, s = 1, count = 14, up = 0.3 }) {
  for (let i = 0; i < n(count); i++) {
    const dir = sph(1).normalize(); dir.y = dir.y * 0.7 + up; dir.normalize();
    const kind = pickA(['streak', 'streak', 'glint', 'ember', 'drop', 'tongue']);
    const fast = kind === 'streak' || kind === 'drop';
    piece({ layer: kind === 'tongue' || kind === 'drop' ? 'front' : 'glow', motif: kind, raw: 1, pos: V().copy(at).add(sph(0.15 * s)),
      vel: dir.multiplyScalar(rnd(fast ? 6 : 2, fast ? 12 : 5) * s), size: kind === 'glint' ? [0.5 * s, 0.1 * s] : [0.35 * s * rnd(0.6, 1.3), 0.15 * s],
      sq: kind === 'streak' ? [0.7, 0.45] : [1, 0.8], life: rnd(0.2, kind === 'ember' ? 1 : 0.45), pal: 'fireHot', heat: 1.06, cool: 0.4,
      drag: fast ? 3.5 : 1.5, rise: kind === 'ember' ? 1 : -4, turb: kind === 'ember' ? 6 : 0, orient: kind !== 'glint' && kind !== 'ember', spin: rnd(-8, 8), shrink: 0.2 });
  }
}

/**
 * VÒNG LỬA XOÁY quanh tâm: các mảnh chạy theo tiếp tuyến (xoay theo hướng chạy) + bốc lên dần → lốc lửa làm từ hoạ tiết.
 * o = { at, r, h, dur, s, dir (±1), rate }
 */
export function swirl(o) {
  const s = o.s ?? 1, r = o.r ?? 1, h = o.h ?? 1.6, dir = o.dir ?? (Math.random() < 0.5 ? 1 : -1), rate = (o.rate ?? 1) * 210;
  let acc = 0;
  return tween(o.dur ?? 0.9, (k, dt) => {
    const c = posOf(o.at), f = k < 0.15 ? k / 0.15 : k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1;
    acc += rate * dt * f * fxK();
    while (acc >= 1) {
      acc -= 1;
      const a = rnd(0, 6.28), rr = r * rnd(0.9, 1.1), y = rnd(0.2, h * 0.45);
      const pos = V(c.x + Math.cos(a) * rr, c.y + y, c.z + Math.sin(a) * rr);
      const tang = V(-Math.sin(a) * dir, 0, Math.cos(a) * dir);
      const life = rnd(0.4, 0.6), spd = rr * rnd(3.5, 5);
      const vel = tang.multiplyScalar(spd).add(V(0, h / life * rnd(0.4, 0.8), 0)).add(V(-Math.cos(a), 0, -Math.sin(a)).multiplyScalar(rr * 0.8));
      const roll = Math.random();
      piece({ layer: roll < 0.35 ? 'back' : roll < 0.75 ? 'mid' : 'front', motif: roll < 0.35 ? ['swoosh', 'tongue', 'jag'] : roll < 0.75 ? ['swoosh', 'curl', 'tongue'] : ['swoosh', 'tongue'],
        pos, vel, size: [0.5 * s, (roll < 0.35 ? 1.2 : 0.9) * s], sq: [0.85, 0.65], life, pal: roll < 0.35 ? 'fireDeep' : roll < 0.75 ? 'fire' : 'fireHot', heat: 1, cool: 0.45, drag: 0.6, wob: 0.05 });
    }
  });
}

/** KHÓI CUỘN bốc lên từ điểm/vùng trong dur giây */
export function smoke(o) {
  const s = o.s ?? 1; let acc = 0;
  return tween(o.dur ?? 1, (k, dt) => {
    acc += (o.rate ?? 8) * dt * fxK();
    while (acc >= 1) { acc -= 1; const c = posOf(o.at); piece({ layer: 'smoke', motif: 'smoke', pos: V().copy(c).add(sph((o.r ?? 0.4) * s)), vel: V(rnd(-0.4, 0.4), rnd(1, 2) * s, rnd(-0.4, 0.4)), size: [0.7 * s, 2 * s], sq: [1, 1], life: rnd(1, 1.6), pal: 'smoke', heat: 0.95, cool: 0.2, orient: false, spin: rnd(-0.6, 0.6), peak: 0.75, drag: 1 }); }
  });
}

/** CHÁY BÁM NGƯỜI (sau khi trúng): đám cháy nhỏ quanh thân + nhuốm cam nhấp nháy */
export function burn(T, dur = 1.4) {
  const w = () => Math.max(0.3, T.width * 0.35);
  tween(dur, k => { if (Math.random() < 0.08 * (1 - k)) T.flash([1.7, 1.15, 0.85], 0.08); });
  return blaze({ at: () => { const c = T.worldCenter(V()); c.y -= T.height * 0.35; return c; }, r: w(), h: T.height * 0.9, dur, rate: 0.55, s: 0.6 });
}

// ═════════════════════════ KHỞI ĐỘNG ═════════════════════════
let started = false;
export function initFire() {
  if (started) return;
  if (!Core.scene || !Core.renderer) { setTimeout(initFire, 50); return; }
  started = true;
  initKit();
  palette(); atlas();
  Object.keys(LAYERS).forEach(pool);                     // tạo sẵn để không khựng biên dịch giữa chiêu
  Core.onTick(update);
}

export const FIRE = { initFire, reroll, piece, blaze, fireball, jet, bloom, sparks, swirl, smoke, burn,
  light: FX.light, dim: FX.dim, banner: FX.banner, impact: FX.impact, RANGE };
