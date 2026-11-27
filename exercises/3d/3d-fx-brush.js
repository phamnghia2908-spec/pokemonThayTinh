/**
 * 3d-fx-brush.js — BỘ ĐỒ NGHỀ "NÉT CỌ" (bản 3) cho hiệu ứng chiêu, học cách dựng của Pokémon Masters EX.
 *
 * Khác bản 2 (3d-fx-kit.js — nhiễu, sọc dọc, cộng sáng dễ cháy trắng):
 *  - Hình vẽ bằng ĐƯỜNG CONG, tô 3–4 tông màu (lõi sáng → màu hệ → mép sẫm) + quầng sáng mềm. Không hạt lổn nhổn.
 *  - HOẠT ẢNH TỰ BIẾN DẠNG: mỗi ngọn lửa / cụm nổ là chuỗi 16 khung (nở → uốn → tách nhánh → tan).
 *  - VẼ LẠI MỖI LẦN RA CHIÊU (FXB.reroll): toàn bộ hình dạng sinh mới bằng số ngẫu nhiên → không lần nào giống lần nào.
 *  - NÉT CỌ CHẠY (stroke): dải thon 2 đầu, "vẽ" dọc theo đường cong như nét bút lướt; dùng cho vệt xoáy, lưỡi liềm,
 *    vòng gió quấn quanh Pokémon (có đoạn trước, đoạn sau lưng), cột xoắn, vệt lửa chạy trên nền.
 *  - Hoà trộn THƯỜNG cho thân hiệu ứng (giữ màu, không cháy trắng) + vài lớp cộng sáng nhẹ làm quầng.
 *  - NỔ SAO khi trúng: chớp nhiều cánh nhọn, mỗi lần một hình.
 *
 * Dùng chung với 3d-fx-kit.js: đèn (light), làm tối cảnh (dim), bảng tên (banner), va chạm (impact).
 */
import { THREE, Core } from './3d-core.js';
import { tween } from './3d-skill.js';
import { FX, initKit } from './3d-fx-kit.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp01 = x => Math.max(0, Math.min(1, x));
const fxK = () => Math.min(1, Core.fxK ?? 1);
const lerp = (a, b, t) => a + (b - a) * t;

// ═════════════════════════ DẢI MÀU kiểu tranh (ít bậc, rõ tông) ═════════════════════════
/** 0 = mép/nguội · 1 = lõi. Mỗi dải 4–5 tông rõ ràng (kiểu anime) */
const PAL = {
  fire:     ['#5a1004', '#b5260a', '#ee5a12', '#ff9a26', '#ffd65a', '#fff6cf'],
  fireGlow: ['#3a0800', '#a3290a', '#ff6a1a', '#ffb347', '#ffe08a', '#fff2c8'],
  smoke:    ['#2a201c', '#40342d', '#594a40', '#76655a', '#9a8a7c', '#b9ab9c'],
  ember:    ['#7a1a04', '#d8460c', '#ff8a1f', '#ffc04a', '#ffe9a0', '#ffffff'],
  water:    ['#06306e', '#0d5bbf', '#2f8fe8', '#68c2ff', '#b6e6ff', '#ffffff'],
  wind:     ['#7aa8b8', '#a6cdd8', '#cfe8ee', '#ecf8fa', '#ffffff', '#ffffff'],
  poison:   ['#2a0838', '#5d1a7c', '#9a33c2', '#cf6af0', '#f0b6ff', '#ffffff'],
  psychic:  ['#4a0838', '#a21a7e', '#e2409e', '#ff86c8', '#ffd0ec', '#ffffff'],
  electric: ['#5a3c00', '#b98400', '#f2c200', '#ffe24a', '#fff59a', '#ffffff'],
  grass:    ['#103c0c', '#2a7a1c', '#4fb22e', '#8ee05a', '#d2ff9a', '#ffffff'],
  ice:      ['#0e3a62', '#2a78b8', '#5cb8ea', '#a6e2ff', '#e0f8ff', '#ffffff'],
  dark:     ['#0a0610', '#22142e', '#3e2652', '#6a4a86', '#a68ac2', '#e6d8f2'],
  white:    ['#606060', '#909090', '#b8b8b8', '#dadada', '#f2f2f2', '#ffffff'],
};
const PAL_NAMES = Object.keys(PAL);
let palTex = null;
function palette() {
  if (palTex) return palTex;
  const W = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = PAL_NAMES.length;
  const g = cv.getContext('2d');
  PAL_NAMES.forEach((n, row) => {
    const gr = g.createLinearGradient(0, 0, W, 0);
    PAL[n].forEach((c, i) => gr.addColorStop(i / (PAL[n].length - 1), c));
    g.fillStyle = gr; g.fillRect(0, row, W, 1);
  });
  palTex = new THREE.CanvasTexture(cv);
  palTex.colorSpace = THREE.NoColorSpace; palTex.flipY = false;
  palTex.minFilter = palTex.magFilter = THREE.LinearFilter; palTex.generateMipmaps = false;
  return palTex;
}
export const palRow = n => (PAL_NAMES.indexOf(n) + 0.5) / PAL_NAMES.length;

// ═════════════════════════ VẼ HÌNH (canvas, đường cong) ═════════════════════════
const G8 = 8;                                       // atlas 8×8 = 64 ô
/** Màu xám theo "độ nóng" (R kênh) để shader tra dải màu */
const grey = (h, a = 1) => `rgba(${Math.round(h * 255)},${Math.round(h * 255)},${Math.round(h * 255)},${a})`;

/**
 * Vẽ 1 lưỡi lửa ở thời điểm t∈[0,1] của đời nó. P = tham số riêng (ngẫu nhiên).
 * Lưỡi lửa: thân 2 đường cong ôm nhau, đỉnh lệch theo gió, cuối đời đỉnh tách ra thành 1–2 giọt bay lên rồi tan.
 */
function drawFlame(g, R, t, P) {
  const grow = Math.min(1, t / 0.35), die = t > 0.55 ? (t - 0.55) / 0.45 : 0;
  const H = R * 1.75 * (0.35 + 0.65 * Math.sin(Math.PI * 0.5 * grow)) * (1 - die * 0.55) * P.h;
  const W = R * 0.55 * P.w * (0.5 + 0.5 * grow) * (1 - die * 0.7);
  const base = R * 0.85;
  const sway = (P.sway * Math.sin(t * 6 + P.ph) + P.lean) * R * 0.45;
  const tipX = sway, tipY = base - H;
  const shape = (s, dy = 0) => {                  // s: tỉ lệ (lớp trong nhỏ hơn), dy: dịch lên
    const w = W * s, by = base - dy, ty = lerp(by, tipY, s ** 0.6), tx = tipX * s;
    g.beginPath();
    g.moveTo(-w * 0.3, by);
    g.bezierCurveTo(-w * 1.25, by - (by - ty) * 0.35, tx - w * (0.35 + P.k1), ty + (by - ty) * 0.45, tx, ty);
    g.bezierCurveTo(tx + w * (0.3 + P.k2), ty + (by - ty) * 0.4, w * 1.2, by - (by - ty) * 0.3, w * 0.3, by);
    g.quadraticCurveTo(0, by + w * 0.35, -w * 0.3, by);
    g.fill();
  };
  // quầng mềm
  g.shadowColor = grey(0.5, 0.8); g.shadowBlur = R * 0.3;
  g.fillStyle = grey(0.5, 0.85); shape(1.08);
  g.shadowBlur = R * 0.08; g.shadowColor = grey(0.7, 0.7);
  g.fillStyle = grey(0.68); shape(0.8, H * 0.03);
  g.fillStyle = grey(0.86); shape(0.55, H * 0.06);
  g.shadowBlur = R * 0.12; g.shadowColor = grey(1, 0.8);
  g.fillStyle = grey(1); shape(0.3, H * 0.06);
  g.shadowBlur = 0;
  // giọt tách ra cuối đời
  if (t > 0.45) {
    const k = (t - 0.45) / 0.55;
    for (let i = 0; i < P.drops; i++) {
      const dx = tipX + (i ? P.dx2 : P.dx1) * R * 0.5 * k, dy = tipY - R * (0.15 + 0.6 * k) * (i ? 0.7 : 1);
      const r = R * 0.16 * (1 - k) * (i ? 0.7 : 1);
      if (r < 1) continue;
      g.fillStyle = grey(0.55); g.beginPath();
      g.moveTo(dx, dy - r * 1.8); g.quadraticCurveTo(dx + r, dy, dx, dy + r); g.quadraticCurveTo(dx - r, dy, dx, dy - r * 1.8); g.fill();
      g.fillStyle = grey(0.9); g.beginPath(); g.arc(dx, dy, r * 0.45, 0, Math.PI * 2); g.fill();
    }
  }
}
/** Cụm nổ / cụm khói: 4–7 khối tròn chồng nhau nở ra, cuối đời tách rời và nhỏ dần. Có mảng sáng lệch trên-trái (kiểu tranh). */
/** Khối méo: vòng kín qua 9 điểm bán kính lệch ngẫu nhiên (lệch thay đổi mềm theo thời gian) */
function blobPath(g, x, y, r, ph, t) {
  const n = 9, pts = [];
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; const k = 1 + 0.22 * Math.sin(a * 3 + ph + t * 3) + 0.12 * Math.sin(a * 5 - ph * 1.7); pts.push([x + Math.cos(a) * r * k, y + Math.sin(a) * r * k]); }
  g.beginPath();
  for (let i = 0; i < n; i++) { const p0 = pts[i], p1 = pts[(i + 1) % n]; const mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2; i ? g.quadraticCurveTo(p0[0], p0[1], mx, my) : g.moveTo(mx, my); }
  const p0 = pts[0], p1 = pts[1]; g.quadraticCurveTo(p0[0], p0[1], (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2);
  g.closePath();
}
function drawPuff(g, R, t, P) {
  const grow = 1 - Math.pow(1 - Math.min(1, t / 0.4), 2), die = t > 0.45 ? (t - 0.45) / 0.55 : 0;
  const geo = P.blobs.map(b => {
    const spread = 1 + die * 0.45;
    return { x: b.x * R * grow * spread, y: b.y * R * grow * spread - die * R * 0.2, r: b.r * R * (0.35 + 0.65 * grow) * (1 - die * (0.55 + 0.45 * b.k)), ph: b.ph };
  }).filter(q => q.r > 1.5);
  g.shadowColor = grey(0.45, 0.7); g.shadowBlur = R * 0.18;
  geo.forEach(q => { g.fillStyle = grey(0.45, 0.9); blobPath(g, q.x, q.y, q.r, q.ph, t); g.fill(); });
  g.shadowBlur = R * 0.06; g.shadowColor = grey(0.7, 0.6);
  geo.forEach(q => {
    const gr = g.createRadialGradient(q.x - q.r * 0.35, q.y - q.r * 0.4, q.r * 0.05, q.x, q.y, q.r);
    gr.addColorStop(0, grey(0.98 - die * 0.25)); gr.addColorStop(0.45, grey(0.78 - die * 0.15)); gr.addColorStop(1, grey(0.55, 0.0));
    g.fillStyle = gr; blobPath(g, q.x, q.y, q.r * 0.9, q.ph + 1, t); g.fill();
  });
  g.shadowBlur = 0;
}
/** Hình tĩnh nhỏ: sao loé 4 cánh, tàn lửa hình thoi, vệt tia, mảnh lưỡi liềm */
function drawBit(g, R, kind) {
  g.fillStyle = grey(1); g.shadowColor = grey(0.6, 1); g.shadowBlur = R * 0.2;
  if (kind === 0) {                                     // sao loé 4 cánh
    const l1 = R * rnd(0.7, 0.92), l2 = R * rnd(0.35, 0.7), w = R * rnd(0.06, 0.12), a = rnd(0, 0.8);
    g.rotate(a); g.beginPath();
    [[0, -l1], [w, -w], [l2, 0], [w, w], [0, l1], [-w, w], [-l2, 0], [-w, -w]].forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
    g.closePath(); g.fill();
  } else if (kind === 1) {                              // tàn lửa: thoi méo, lõi sáng
    const a = R * rnd(0.3, 0.55), b = R * rnd(0.15, 0.3);
    g.rotate(rnd(0, 3)); g.fillStyle = grey(0.6); g.beginPath(); g.moveTo(0, -a); g.lineTo(b, rnd(-0.2, 0.2) * a); g.lineTo(0, a * rnd(0.5, 1)); g.lineTo(-b, 0); g.closePath(); g.fill();
    g.shadowBlur = 0; g.fillStyle = grey(1); g.beginPath(); g.arc(0, 0, b * 0.45, 0, Math.PI * 2); g.fill();
  } else if (kind === 2) {                              // vệt tia (hướng lên)
    const L = R * rnd(0.7, 0.95), w = R * rnd(0.05, 0.11);
    g.beginPath(); g.moveTo(0, -L); g.quadraticCurveTo(w * 2, 0, 0, L * 0.6); g.quadraticCurveTo(-w * 2, 0, 0, -L); g.fill();
  } else {                                              // mảnh lưỡi liềm / vảy
    const r = R * rnd(0.4, 0.7), th = rnd(0.25, 0.45);
    g.rotate(rnd(0, 6)); g.fillStyle = grey(0.75); g.beginPath();
    g.arc(0, 0, r, -1.2, 1.2); g.arc(r * th, 0, r * (1 - th * 0.6), 1.1, -1.1, true); g.closePath(); g.fill();
  }
}
/** Atlas chuỗi: 4 chuỗi × 16 khung (mỗi chuỗi 2 hàng). draw(g, R, t, P), params() → P */
function seqAtlas(cv, draw, params) {
  const S = cv.width, cs = S / G8, g = cv.getContext('2d');
  g.clearRect(0, 0, S, S);
  for (let s = 0; s < 4; s++) {
    const P = params();
    for (let f = 0; f < 16; f++) {
      const cell = s * 16 + f, cx = (cell % G8) * cs, cy = Math.floor(cell / G8) * cs;
      g.save(); g.translate(cx + cs / 2, cy + cs / 2);
      g.beginPath(); g.rect(-cs / 2, -cs / 2, cs, cs); g.clip();
      draw(g, cs / 2 * 0.92, f / 15, P);
      g.restore();
    }
  }
}
function bitsAtlas(cv) {
  const S = cv.width, cs = S / G8, g = cv.getContext('2d');
  g.clearRect(0, 0, S, S);
  for (let cell = 0; cell < 64; cell++) {
    g.save(); g.translate((cell % G8) * cs + cs / 2, Math.floor(cell / G8) * cs + cs / 2);
    g.beginPath(); g.rect(-cs / 2, -cs / 2, cs, cs); g.clip();
    drawBit(g, cs / 2 * 0.9, cell >> 4);
    g.restore();
  }
}
const ATL = {};
function atlasTex(name) {
  if (ATL[name]) return ATL[name];
  const cv = document.createElement('canvas'); cv.width = cv.height = name === 'bits' ? 512 : 1024;
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  ATL[name] = t;
  drawAtlas(name);
  return t;
}
function drawAtlas(name) {
  const t = ATL[name]; if (!t) return;
  const cv = t.image;
  if (name === 'flame') seqAtlas(cv, drawFlame, () => ({ h: rnd(0.8, 1.15), w: rnd(0.75, 1.3), sway: rnd(0.15, 0.45), lean: rnd(-0.35, 0.35), ph: rnd(0, 6), k1: rnd(0, 0.4), k2: rnd(0, 0.4), drops: 1 + (Math.random() < 0.5 ? 1 : 0), dx1: rnd(-0.6, 0.6), dx2: rnd(-0.8, 0.8) }));
  else if (name === 'puff') seqAtlas(cv, drawPuff, () => ({ blobs: Array.from({ length: 5 + ((Math.random() * 4) | 0) }, (_, i) => ({ x: i ? rnd(-0.45, 0.45) : 0, y: i ? rnd(-0.4, 0.3) : 0, r: i ? rnd(0.2, 0.36) : rnd(0.36, 0.46), k: Math.random(), ph: rnd(0, 6.28) })) }));
  else bitsAtlas(cv);
  t.needsUpdate = true;
}
/** VẼ LẠI toàn bộ hình (gọi đầu mỗi chiêu) → mỗi lần ra chiêu hình dạng khác */
export function reroll() { ['flame', 'puff', 'bits'].forEach(n => ATL[n] && drawAtlas(n)); }

// ═════════════════════════ HỆ HẠT CHUỖI KHUNG ═════════════════════════
const POOLS = new Map();
class Pool {
  constructor(atlasName, blend, cap) {
    this.cap = cap; this.next = 0;
    const f = n => new Float32Array(cap * n);
    Object.assign(this, { pos: f(3), vel: f(3), size: f(1), rot: f(1), frame: f(1), life: f(1), row: f(1), heat: f(1), alpha: f(1), seq: f(1),
      age: f(1), max: f(1), s0: f(1), s1: f(1), spin: f(1), grav: f(1), drag: f(1), turb: f(1), orient: f(1), peak: f(1), seed: f(1), cool: f(1) });
    const geo = new THREE.BufferGeometry();
    const at = (n, a, k) => geo.setAttribute(n, new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage));
    at('position', this.pos, 3); at('aSize', this.size, 1); at('aRot', this.rot, 1); at('aFrame', this.frame, 1); at('aLife', this.life, 1);
    at('aRow', this.row, 1); at('aHeat', this.heat, 1); at('aAlpha', this.alpha, 1); at('aSeq', this.seq, 1); at('aCool', this.cool, 1);
    geo.boundingSphere = new THREE.Sphere(V(), 1e5);
    this.geo = geo;
    const add = blend === 'add';
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uAtlas: { value: atlasTex(atlasName) }, uPal: { value: palette() }, uScale: { value: 300 } },
      vertexShader: `
        attribute float aSize, aRot, aFrame, aLife, aRow, aHeat, aAlpha, aSeq, aCool;
        varying float vRot, vFrame, vLife, vRow, vHeat, vAlpha, vCool;
        uniform float uScale;
        void main() {
          vRot = aRot; vLife = aLife; vRow = aRow; vHeat = aHeat; vAlpha = aAlpha; vCool = aCool;
          vFrame = aFrame + (aSeq > 0.5 ? min(15.0, floor(aLife * 16.0)) : 0.0);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aAlpha <= 0.0 ? 0.0 : min(aSize * uScale / -mv.z, 900.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D uAtlas, uPal;
        varying float vRot, vFrame, vLife, vRow, vHeat, vAlpha, vCool;
        void main() {
          vec2 p = gl_PointCoord - 0.5;
          float c = cos(vRot), s = sin(vRot);
          p = vec2(c * p.x - s * p.y, s * p.x + c * p.y) + 0.5;
          if (p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0) discard;
          float fx = mod(vFrame, 8.0), fy = floor(vFrame / 8.0);
          vec2 uv = (vec2(fx, 7.0 - fy) + vec2(p.x, 1.0 - p.y)) / 8.0;
          vec4 t = texture2D(uAtlas, uv);
          float a = t.a * vAlpha;
          if (a < 0.01) discard;
          float h = clamp(t.r * vHeat - vLife * vCool, 0.0, 1.0);
          gl_FragColor = vec4(texture2D(uPal, vec2(h, vRow)).rgb, a);
        }`,
      transparent: true, depthWrite: false,
      blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false; this.points.renderOrder = add ? 27 : 24;
    Core.scene.add(this.points);
  }
}
const _a = V(), _b = V();
function updatePools(dt) {
  if (!POOLS.size) return;
  const sc = Core.renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(Core.camera.fov / 2)));
  const T = Core.time || 0;
  for (const P of POOLS.values()) {
    P.mat.uniforms.uScale.value = sc;
    for (let i = 0; i < P.cap; i++) {
      if (P.max[i] <= 0) continue;
      P.age[i] += dt;
      const k = P.age[i] / P.max[i];
      if (k >= 1) { P.max[i] = 0; P.alpha[i] = 0; continue; }
      const i3 = i * 3, dr = Math.max(0, 1 - P.drag[i] * dt);
      let vx = P.vel[i3] * dr, vy = P.vel[i3 + 1] * dr - P.grav[i] * dt, vz = P.vel[i3 + 2] * dr;
      const tb = P.turb[i];
      if (tb) {
        const x = P.pos[i3], y = P.pos[i3 + 1], z = P.pos[i3 + 2], sd = P.seed[i];
        vx += Math.sin(y * 1.3 + T * 2.1 + sd) * tb * dt; vz += Math.cos(x * 1.2 + T * 1.9 + sd) * tb * dt; vy += Math.sin(z * 1.1 + T * 1.5 + sd) * tb * 0.4 * dt;
      }
      P.vel[i3] = vx; P.vel[i3 + 1] = vy; P.vel[i3 + 2] = vz;
      P.pos[i3] += vx * dt; P.pos[i3 + 1] += vy * dt; P.pos[i3 + 2] += vz * dt;
      if (P.grav[i] > 0 && P.pos[i3 + 1] < 0.02) { P.pos[i3 + 1] = 0.02; P.vel[i3 + 1] *= -0.3; }
      const g = 1 - Math.pow(1 - Math.min(1, k * 1.4), 2);
      P.size[i] = P.s0[i] + (P.s1[i] - P.s0[i]) * g;
      P.life[i] = k;
      P.alpha[i] = P.peak[i] * Math.min(1, k * 10) * (P.seq[i] ? 1 - Math.pow(k, 4) : 1 - Math.pow(k, 1.8));
      if (P.orient[i]) {
        _a.set(P.pos[i3], P.pos[i3 + 1], P.pos[i3 + 2]).project(Core.camera);
        _b.set(P.pos[i3] + vx * 0.05, P.pos[i3 + 1] + vy * 0.05, P.pos[i3 + 2] + vz * 0.05).project(Core.camera);
        const ax = (_b.x - _a.x) * Core.W, ay = (_b.y - _a.y) * Core.H;
        if (ax * ax + ay * ay > 1e-6) P.rot[i] = -Math.atan2(ay, ax) + P.orient[i];
      } else P.rot[i] += P.spin[i] * dt;
    }
    const at = P.geo.attributes;
    at.position.needsUpdate = at.aSize.needsUpdate = at.aRot.needsUpdate = at.aAlpha.needsUpdate = at.aLife.needsUpdate = true;
    if (P.dirty) { at.aFrame.needsUpdate = at.aRow.needsUpdate = at.aHeat.needsUpdate = at.aSeq.needsUpdate = at.aCool.needsUpdate = true; P.dirty = false; }
  }
}
/**
 * Kiểu hạt. seq=true: chạy hết chuỗi 16 khung theo đời hạt (tự biến dạng). frames: dải ô được chọn.
 * flame / flameAdd (quầng), puff (khói), burst (cụm nổ lửa), ember, glint (sao loé), streak (tia), scale (vảy/mảnh)
 */
const KINDS = {
  flame:    { atlas: 'flame', blend: 'normal', pal: 'fire', seq: 1, cap: 2000, life: [0.45, 0.75], size: [0.75, 1.3], heat: [1.02, 1.1], cool: 0.3, speed: [0.3, 1], up: 1.6, drag: 1.5, turb: 3, spin: [-0.4, 0.4], peak: 1 },
  flameAdd: { atlas: 'flame', blend: 'add', pal: 'fireGlow', seq: 1, cap: 800, life: [0.4, 0.6], size: [1.1, 1.7], heat: [0.75, 0.9], cool: 0.4, speed: [0.3, 1], up: 1.6, drag: 1.5, turb: 3, spin: [-0.4, 0.4], peak: 0.3 },
  puff:     { atlas: 'puff', blend: 'normal', pal: 'smoke', seq: 1, cap: 600, life: [0.9, 1.4], size: [0.7, 1.5], heat: [0.9, 1], cool: 0.2, speed: [0.2, 0.6], up: 0.9, drag: 1, turb: 1.2, spin: [-0.5, 0.5], peak: 0.85 },
  burst:    { atlas: 'puff', blend: 'normal', pal: 'fire', seq: 1, cap: 600, life: [0.35, 0.55], size: [0.9, 1.8], heat: [1.08, 1.15], cool: 0.7, speed: [1, 3], up: 0.4, drag: 3, turb: 0, spin: [-1, 1], peak: 1 },
  ember:    { atlas: 'bits', blend: 'add', pal: 'ember', cap: 1200, frames: [16, 32], life: [0.7, 1.4], size: [0.12, 0.05], heat: [1, 1.1], cool: 0.4, speed: [1, 3], up: 1.4, drag: 0.8, turb: 6, spin: [-5, 5], peak: 1 },
  glint:    { atlas: 'bits', blend: 'add', pal: 'ember', cap: 1200, frames: [0, 16], life: [0.2, 0.4], size: [0.45, 0.1], heat: [1, 1.1], cool: 0, speed: [0.2, 1], drag: 2, spin: [-3, 3], peak: 1 },
  streak:   { atlas: 'bits', blend: 'add', pal: 'ember', cap: 1200, frames: [32, 48], life: [0.2, 0.38], size: [0.5, 0.2], heat: [1, 1.1], cool: 0.3, speed: [6, 12], drag: 4, grav: 4, orient: Math.PI / 2, peak: 1 },
  scale:    { atlas: 'bits', blend: 'normal', pal: 'fire', cap: 1200, frames: [48, 64], life: [0.5, 0.9], size: [0.25, 0.15], heat: [0.9, 1.05], cool: 0.3, speed: [2, 5], drag: 1.5, turb: 4, spin: [-8, 8], peak: 1 },
};
function pool(kind) {
  const K = KINDS[kind], key = K.atlas + '|' + K.blend;
  let P = POOLS.get(key);
  if (!P) { P = new Pool(K.atlas, K.blend, K.cap); POOLS.set(key, P); }
  return P;
}
const pick = r => Array.isArray(r) ? rnd(r[0], r[1]) : r;
/**
 * Phát hạt. o = { pos, count, spread (số | Vector3), dir, cone, speed, up, out, toward, life, size [đầu,cuối], scale, pal, heat, cool,
 *   grav, drag, turb, spin, orient, peak }
 */
export function emit(kind, o = {}) {
  const K = { ...KINDS[kind], ...o }, P = pool(kind);
  const n = Math.floor((o.count ?? 6) * fxK() + Math.random());
  const row = palRow(K.pal), sc = K.scale ?? 1, sp = K.spread ?? 0;
  for (let c = 0; c < n; c++) {
    const i = P.next; P.next = (P.next + 1) % P.cap;
    const i3 = i * 3;
    const sx = typeof sp === 'number' ? sp : sp.x, sy = typeof sp === 'number' ? sp : sp.y, sz = typeof sp === 'number' ? sp : sp.z;
    P.pos[i3] = K.pos.x + rnd(-1, 1) * sx; P.pos[i3 + 1] = K.pos.y + rnd(-1, 1) * sy; P.pos[i3 + 2] = K.pos.z + rnd(-1, 1) * sz;
    let vx = rnd(-1, 1), vy = rnd(-1, 1), vz = rnd(-1, 1), l = Math.hypot(vx, vy, vz) || 1;
    vx /= l; vy /= l; vz /= l;
    if (K.out) { vx = P.pos[i3] - K.pos.x + vx * 0.05; vy = P.pos[i3 + 1] - K.pos.y + vy * 0.05; vz = P.pos[i3 + 2] - K.pos.z + vz * 0.05; l = Math.hypot(vx, vy, vz) || 1; vx /= l; vy /= l; vz /= l; }
    else if (K.dir) { const cn = K.cone ?? 0.3; vx = K.dir.x + vx * cn; vy = K.dir.y + vy * cn; vz = K.dir.z + vz * cn; l = Math.hypot(vx, vy, vz) || 1; vx /= l; vy /= l; vz /= l; }
    const spd = pick(K.speed), life = pick(K.life);
    P.vel[i3] = vx * spd; P.vel[i3 + 1] = vy * spd + (K.up || 0); P.vel[i3 + 2] = vz * spd;
    if (K.toward) { P.vel[i3] = (K.toward.x - P.pos[i3]) / life; P.vel[i3 + 1] = (K.toward.y - P.pos[i3 + 1]) / life; P.vel[i3 + 2] = (K.toward.z - P.pos[i3 + 2]) / life; P.drag[i] = 0; P.grav[i] = 0; P.turb[i] = 0; }
    else { P.drag[i] = K.drag || 0; P.grav[i] = K.grav || 0; P.turb[i] = K.turb || 0; }
    const v = rnd(0.8, 1.2);
    P.s0[i] = K.size[0] * sc * v; P.s1[i] = K.size[1] * sc * v; P.size[i] = P.s0[i];
    P.age[i] = 0; P.max[i] = life; P.life[i] = 0;
    P.rot[i] = K.seq ? rnd(-0.35, 0.35) : rnd(0, 6.28);     // lửa giữ dáng đứng, nghiêng nhẹ
    P.spin[i] = pick(K.spin || 0); P.orient[i] = K.orient || 0;
    P.seq[i] = K.seq ? 1 : 0;
    const fr = K.frames || [0, 4];
    P.frame[i] = K.seq ? ((Math.random() * 4) | 0) * 16 : Math.floor(rnd(fr[0], fr[1]));
    P.row[i] = row; P.heat[i] = pick(K.heat); P.cool[i] = K.cool ?? 0.3;
    P.peak[i] = K.peak ?? 1; P.alpha[i] = 0; P.seed[i] = rnd(0, 100);
  }
  P.dirty = true;
}

// ═════════════════════════ NÉT CỌ (stroke) ═════════════════════════
let noiseTex = null;
function noise() {
  if (noiseTex) return noiseTex;
  const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d');
  // nhiễu mềm tần số thấp: vẽ nhiều chấm mờ lặp liền
  g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * S, y = Math.random() * S, r = rnd(8, 26), l = Math.random() < 0.5 ? 255 : 0;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      gr.addColorStop(0, `rgba(${l},${l},${l},.35)`); gr.addColorStop(1, `rgba(${l},${l},${l},0)`);
      g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
  noiseTex = new THREE.CanvasTexture(cv);
  noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; noiseTex.colorSpace = THREE.NoColorSpace;
  return noiseTex;
}
const STROKE_FS = `
  uniform sampler2D uPal, uNoise;
  uniform float uRow, uT0, uT1, uAlpha, uHeat, uCel, uTime, uEdge, uFlow, uSoft, uTaper, uHead, uSeed;
  varying vec2 vUv;
  void main() {
    float L = max(uT1 - uT0, 1e-4);
    float ur = (vUv.x - uT0) / L;
    if (ur < 0.0 || ur > 1.0) discard;
    // thon 2 đầu, đầu (ur→1) to hơn đuôi theo uHead
    float taper = pow(sin(3.14159 * ur), uTaper) * mix(1.0, 0.35 + 0.65 * ur, uHead);
    float n = texture2D(uNoise, vec2(vUv.x * 2.0 - uTime * uFlow + uSeed, vUv.y * 0.35 + uSeed)).r;
    float across = abs(vUv.y * 2.0 - 1.0);
    float w = taper * (1.0 + (n - 0.5) * uEdge);
    float m = 1.0 - across / max(w, 1e-3);
    if (m <= 0.0) discard;
    float a = smoothstep(0.0, uSoft, m);
    float st = texture2D(uNoise, vec2(vUv.x * 3.0 - uTime * uFlow * 1.4 + uSeed * 1.7, vUv.y * 0.9)).g;
    float h = (m * 0.7 + st * 0.25) * uHeat * (0.6 + 0.4 * ur) + 0.22;
    h = mix(h, floor(h * 4.0 + 0.5) / 4.0, uCel);
    gl_FragColor = vec4(texture2D(uPal, vec2(clamp(h, 0.0, 1.0), uRow)).rgb, a * uAlpha);
  }`;
const STROKE_VS = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const LIVE = new Set();
/** Hình học dải: face = 'camera' | Vector3 | (p, tan) → pháp tuyến */
function bandGeo(pts, width, face = 'camera', segs = 48) {
  const P = new THREE.CatmullRomCurve3(pts).getSpacedPoints(segs);
  const pos = new Float32Array((segs + 1) * 6), uv = new Float32Array((segs + 1) * 4), idx = [];
  const cam = Core.camera.position;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, p = P[i];
    const tan = V().subVectors(P[Math.min(segs, i + 1)], P[Math.max(0, i - 1)]).normalize();
    const nrm = face === 'camera' ? V().subVectors(cam, p).normalize() : typeof face === 'function' ? face(p, tan) : face;
    const side = V().crossVectors(tan, nrm).normalize().multiplyScalar((typeof width === 'function' ? width(t) : width) / 2);
    pos.set([p.x + side.x, p.y + side.y, p.z + side.z, p.x - side.x, p.y - side.y, p.z - side.z], i * 6);
    uv.set([t, 1, t, 0], i * 4);
    if (i < segs) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
/**
 * Nét cọ chạy dọc đường cong pts. Tự "vẽ" từ đầu đến cuối: cửa sổ [t0,t1] trượt theo thời gian.
 * o = { pts, width, face, pal, add, alpha, heat, cel, edge, flow, soft, taper, head,
 *       dur (giây chạy), len (độ dài vệt 0..1), delay, ease (k→k), keep (true: giữ mesh để tự điều khiển) }
 * Trả về { mesh, u, set(pts, width), kill(), done (Promise) }
 */
export function stroke(o) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uPal: { value: palette() }, uNoise: { value: noise() }, uRow: { value: palRow(o.pal || 'fire') },
      uT0: { value: 0 }, uT1: { value: 0 }, uAlpha: { value: o.alpha ?? 1 }, uHeat: { value: o.heat ?? 1.05 }, uCel: { value: o.cel ?? 0.3 },
      uTime: { value: 0 }, uEdge: { value: o.edge ?? 0.4 }, uFlow: { value: o.flow ?? 1.2 }, uSoft: { value: o.soft ?? 0.55 },
      uTaper: { value: o.taper ?? 0.9 }, uHead: { value: o.head ?? 0.6 }, uSeed: { value: rnd(0, 10) },
    },
    vertexShader: STROKE_VS, fragmentShader: STROKE_FS,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const mesh = new THREE.Mesh(bandGeo(o.pts, o.width ?? 0.5, o.face), mat);
  mesh.renderOrder = o.order ?? (o.add ? 27 : 25); mesh.frustumCulled = false;
  Core.scene.add(mesh); LIVE.add(mesh);
  const u = mat.uniforms;
  const S = {
    mesh, u,
    set(pts, width = o.width ?? 0.5) { mesh.geometry.dispose(); mesh.geometry = bandGeo(pts, width, o.face); },
    kill() { LIVE.delete(mesh); mesh.parent && mesh.parent.remove(mesh); mesh.geometry.dispose(); mat.dispose(); },
  };
  if (o.keep) { u.uT0.value = o.t0 ?? 0; u.uT1.value = o.t1 ?? 1; S.done = Promise.resolve(); return S; }
  const len = o.len ?? 0.45, dur = o.dur ?? 0.5, ez = o.ease || (k => 1 - Math.pow(1 - k, 2));
  S.done = (async () => {
    if (o.delay) await tween(o.delay, () => {});
    await tween(dur, k => { const h = ez(k) * (1 + len); u.uT1.value = Math.min(1, h); u.uT0.value = Math.max(0, h - len); });
    S.kill();
  })();
  return S;
}
function updateLive(dt) { for (const m of LIVE) m.material.uniforms.uTime.value += dt; }

/** Các điểm trên đường xoắn quanh trục đứng (vòng gió/lửa quấn quanh Pokémon) */
export function helixPts(c, { r = 1, r1 = r, y0 = 0, y1 = 1.5, a0 = 0, turns = 1, n = 24, wob = 0 } = {}) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = a0 + t * turns * Math.PI * 2, rr = lerp(r, r1, t) * (1 + Math.sin(t * 9 + a0) * wob);
    pts.push(V(c.x + Math.cos(a) * rr, c.y + lerp(y0, y1, t), c.z + Math.sin(a) * rr));
  }
  return pts;
}
/** Pháp tuyến hướng ra ngoài trục đứng (cho dải quấn quanh: dựng như vách cong, có trước có sau) */
export const radialFace = c => p => V(p.x - c.x, 0, p.z - c.z).normalize();

/**
 * Vòng xoáy nét cọ quấn quanh tâm c: n nét xoắn đi lên, mỗi nét lệch pha, lệch bán kính, lệch tốc độ.
 * o = { c, r, h, n, dur, turns, width, pal, add, rise }
 */
export function vortex(o) {
  const n = Math.max(2, Math.round((o.n ?? 6) * (0.6 + 0.4 * fxK())));
  const jobs = [];
  for (let i = 0; i < n; i++) {
    const a0 = rnd(0, 6.28), dirS = o.dir ?? (Math.random() < 0.5 ? 1 : -1);
    const r = (o.r ?? 1.2) * rnd(0.8, 1.15), y0 = (o.y ?? 0.1) + rnd(0, (o.h ?? 1.6) * 0.35);
    const pts = helixPts(o.c, { r, r1: r * rnd(0.75, 1.2), y0, y1: y0 + (o.h ?? 1.6) * rnd(0.45, 0.85), a0, turns: dirS * (o.turns ?? 0.8) * rnd(0.8, 1.2), wob: 0.06 });
    jobs.push(stroke({ pts, width: (o.width ?? 0.45) * rnd(0.7, 1.2), face: radialFace(o.c), pal: o.pal || 'fire', add: o.add, len: rnd(0.35, 0.6), dur: (o.dur ?? 0.6) * rnd(0.85, 1.15), delay: i * (o.stagger ?? 0.05), edge: 0.5, heat: o.heat ?? 1.05, alpha: 0.88 }).done);
  }
  return Promise.all(jobs);
}
/** Vệt quét lưỡi liềm (vệt cào / vệt lửa quét ngang) đi qua điểm p, hướng ngẫu nhiên */
export function slash(p, { r = 1.2, arc = 2.2, width = 0.55, pal = 'fire', dur = 0.32, tilt = rnd(-0.9, 0.9), add = false } = {}) {
  const cam = Core.camera.position, toC = V().subVectors(cam, p).normalize();
  const ax = V().crossVectors(toC, V(0, 1, 0)).normalize(), ay = V().crossVectors(ax, toC).normalize();
  const a0 = rnd(0, 6.28), pts = [];
  for (let i = 0; i <= 16; i++) { const a = a0 + arc * (i / 16 - 0.5); pts.push(V().copy(p).addScaledVector(ax, Math.cos(a) * r).addScaledVector(ay, Math.sin(a) * r * tilt).addScaledVector(toC, Math.sin(a) * r * 0.3)); }
  const cen = V(); pts.forEach(q => cen.add(q)); cen.divideScalar(pts.length);
  pts.forEach(q => q.add(V().subVectors(p, cen)));       // dời để vệt đi qua đúng điểm p
  return stroke({ pts, width, pal, dur, len: 0.7, taper: 0.55, head: 0.8, add }).done;
}

// ═════════════════════════ NỔ SAO (impact) ═════════════════════════
function starburstTex(spikes, tone) {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'); g.translate(S / 2, S / 2);
  const ray = (l, w, a) => { g.save(); g.rotate(a); g.beginPath(); g.moveTo(0, -w); g.quadraticCurveTo(l * 0.4, -w * 0.6, l, 0); g.quadraticCurveTo(l * 0.4, w * 0.6, 0, w); g.closePath(); g.fill(); g.restore(); };
  const rays = Array.from({ length: spikes }, (_, i) => ({ a: i / spikes * Math.PI * 2 + rnd(-0.12, 0.12), l: S * rnd(0.22, 0.5), w: S * rnd(0.025, 0.05) }));
  g.shadowColor = grey(0.5, 1); g.shadowBlur = 16;
  g.fillStyle = grey(0.5); rays.forEach(r => ray(r.l, r.w * 1.6, r.a));
  g.shadowBlur = 0;
  g.fillStyle = grey(0.8); rays.forEach(r => ray(r.l * 0.8, r.w, r.a));
  g.fillStyle = grey(1); g.beginPath(); g.arc(0, 0, S * 0.09, 0, Math.PI * 2); g.fill();
  rays.forEach(r => ray(r.l * 0.45, r.w * 0.6, r.a));
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace;
  return t;
}
const SPR_FS = `
  uniform sampler2D uMap, uPal; uniform float uRow, uAlpha, uHeat;
  varying vec2 vUv;
  void main() { vec4 t = texture2D(uMap, vUv); float a = t.a * uAlpha; if (a < 0.01) discard;
    gl_FragColor = vec4(texture2D(uPal, vec2(clamp(t.r * uHeat, 0.0, 1.0), uRow)).rgb, a); }`;
/** Chớp nổ sao nhiều cánh nhọn (mỗi lần 1 hình) + vòng sáng. size: bán kính thế giới */
export function starburst(p, { size = 1.2, pal = 'ember', dur = 0.28, spikes = (10 + Math.random() * 8) | 0, ring = true } = {}) {
  const map = starburstTex(spikes);
  const mat = new THREE.ShaderMaterial({ uniforms: { uMap: { value: map }, uPal: { value: palette() }, uRow: { value: palRow(pal) }, uAlpha: { value: 1 }, uHeat: { value: 1.05 } },
    vertexShader: STROKE_VS, fragmentShader: SPR_FS, transparent: true, depthWrite: false, depthTest: false, blending: THREE.NormalBlending });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  m.renderOrder = 30; m.position.copy(p);
  Core.scene.add(m);
  const rot = rnd(0, 6.28), spin = rnd(-1.5, 1.5);
  if (ring) {
    const cam = Core.camera.position;
    const pts = []; for (let i = 0; i <= 32; i++) { const a = i / 32 * Math.PI * 2; pts.push(V(Math.cos(a), Math.sin(a), 0)); }
    const toC = V().subVectors(cam, p).normalize(), ax = V().crossVectors(toC, V(0, 1, 0)).normalize(), ay = V().crossVectors(ax, toC).normalize();
    const rs = rnd(1.1, 1.5) * size;
    const ringS = stroke({ pts: pts.map(q => V().copy(p).addScaledVector(ax, q.x * rs).addScaledVector(ay, q.y * rs)), width: 0.12 * size, pal, add: true, dur: 0.3, len: 1, taper: 0.2, head: 0, alpha: 0.9 });
  }
  return tween(dur, k => {
    m.quaternion.copy(Core.camera.quaternion); m.rotateZ(rot + spin * k);
    const e = k < 0.3 ? 1 - Math.pow(1 - k / 0.3, 3) : 1;
    m.scale.setScalar(size * (0.35 + 0.75 * e));
    mat.uniforms.uAlpha.value = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45;
  }).then(() => { Core.scene.remove(m); m.geometry.dispose(); mat.dispose(); map.dispose(); });
}

// ═════════════════════════ VẾT CHÁY MỀM trên đất ═════════════════════════
/** Vết cháy xém mềm, mép loang (không phải lỗ đen): lớp nâu mờ + vệt than + đốm đỏ âm ỉ */
export function scorch(p, { r = 1, hold = 0.9, fade = 0.7 } = {}) {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'); g.translate(S / 2, S / 2);
  for (let i = 0; i < 9; i++) {
    const x = rnd(-0.25, 0.25) * S, y = rnd(-0.25, 0.25) * S, rr = rnd(0.12, 0.3) * S;
    const gr = g.createRadialGradient(x, y, 0, x, y, rr);
    gr.addColorStop(0, 'rgba(30,18,10,.55)'); gr.addColorStop(1, 'rgba(30,18,10,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = 'rgba(20,10,6,.5)'; g.lineCap = 'round';
  for (let i = 0; i < 7; i++) { const a = rnd(0, 6.28), l = rnd(0.2, 0.42) * S; g.lineWidth = rnd(3, 7); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(Math.cos(a + 0.4) * l * 0.5, Math.sin(a + 0.4) * l * 0.5, Math.cos(a) * l, Math.sin(a) * l); g.stroke(); }
  for (let i = 0; i < 10; i++) { const a = rnd(0, 6.28), l = rnd(0.05, 0.3) * S; g.fillStyle = `rgba(255,${rnd(80, 160) | 0},30,${rnd(0.5, 0.9)})`; g.beginPath(); g.arc(Math.cos(a) * l, Math.sin(a) * l, rnd(1.5, 4), 0, Math.PI * 2); g.fill(); }
  const t = new THREE.CanvasTexture(cv);
  const mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  m.rotation.x = -Math.PI / 2; m.rotation.z = rnd(0, 6.28);
  m.position.set(p.x, p.y + 0.025, p.z); m.scale.setScalar(r); m.renderOrder = 17;
  Core.scene.add(m);
  return tween(0.2 + hold + fade, k => {
    const t2 = k * (0.2 + hold + fade);
    mat.opacity = t2 < 0.2 ? t2 / 0.2 : t2 > 0.2 + hold ? 1 - (t2 - 0.2 - hold) / fade : 1;
  }).then(() => { Core.scene.remove(m); m.geometry.dispose(); mat.dispose(); t.dispose(); });
}

// ═════════════════════════ GHÉP SẴN CHO HỆ LỬA ═════════════════════════
/** Cụm nổ lửa nét cọ: cụm nổ biến dạng + lưỡi lửa toả + vệt tia + tàn lửa + nổ sao + quầng cộng sáng nhẹ */
export function fireBurst(p, s = 1, { star = true } = {}) {
  emit('burst', { pos: p, spread: 0.25 * s, count: 5 * s, size: [0.9 * s, 1.8 * s], speed: [1, 2.5 * s] });
  emit('flame', { pos: p, spread: 0.35 * s, count: 8 * s, size: [0.7 * s, 1.2 * s], speed: [1, 3 * s], up: 1.2, life: [0.4, 0.6] });
  emit('flameAdd', { pos: p, spread: 0.3 * s, count: 3 * s, size: [1.2 * s, 2 * s], speed: [0.5, 1.5] });
  emit('streak', { pos: p, out: true, spread: 0.1, count: 10 * s, speed: [5 * s, 11 * s], size: [0.55 * s, 0.25 * s] });
  emit('ember', { pos: p, spread: 0.4 * s, count: 10 * s, speed: [1.5, 4 * s] });
  emit('puff', { pos: V(p.x, p.y + 0.2 * s, p.z), spread: 0.3 * s, count: 2 * s, size: [0.6 * s, 1.5 * s], up: 1.1, peak: 0.7 });
  if (star) starburst(p, { size: 0.9 * s });
}
/** Trạng thái cháy bám người: lưỡi lửa nhỏ biến dạng + tàn lửa + khói mỏng, nhuốm cam nhấp nháy */
export function burn(T, dur = 1.4) {
  return tween(dur, k => {
    const c = T.worldCenter(V()), w = Math.max(0.3, T.width * 0.38), h = T.height * 0.42, f = 1 - k;
    if (Math.random() < 0.7 * f) emit('flame', { pos: c, spread: V(w, h, w), count: 1, size: [0.35, 0.55], up: 1.4, life: [0.35, 0.55] });
    if (Math.random() < 0.3) emit('ember', { pos: c, spread: V(w, h, w), count: 1, speed: [0.4, 1.2] });
    if (Math.random() < 0.08) emit('puff', { pos: V(c.x, c.y + h, c.z), count: 1, size: [0.3, 0.8], peak: 0.45 });
    if (Math.random() < 0.08 * f) T.flash([1.7, 1.15, 0.85], 0.08);
  });
}
/** Nền lửa: vệt lửa nét cọ nằm trên mặt đất toả ra từ tâm + lưỡi lửa ở đầu vệt (như nền cam rực của PMEX) */
export function fireField(c, { r = 3.5, n = 10, dur = 1.6, y = 0 } = {}) {
  const N = Math.max(4, Math.round(n * fxK()));
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2 + rnd(-0.25, 0.25), r0 = r * rnd(0.3, 0.6), r1 = r * rnd(0.75, 1.05), bend = rnd(-0.5, 0.5);
    const pts = [];
    for (let j = 0; j <= 6; j++) { const t = j / 6, rr = lerp(r0, r1, t), aa = a + bend * t; pts.push(V(c.x + Math.cos(aa) * rr, y + 0.04, c.z + Math.sin(aa) * rr)); }
    const d = rnd(0, dur * 0.4);
    stroke({ pts, width: rnd(0.35, 0.6), face: V(0, 1, 0), pal: 'fire', dur: rnd(0.45, 0.7), len: 0.7, delay: d, edge: 0.7, order: 18, alpha: 0.95 });
    setTimeout(() => emit('flame', { pos: pts[6], spread: 0.15, count: 3, size: [0.45, 0.8], up: 1.6 }), (d + 0.3) * 1000);
  }
}

// ═════════════════════════ KHỞI ĐỘNG ═════════════════════════
let started = false;
export function initBrush() {
  if (started) return;
  if (!Core.scene || !Core.renderer) { setTimeout(initBrush, 50); return; }
  started = true;
  initKit();
  palette(); noise();
  ['flame', 'flameAdd', 'puff', 'ember'].forEach(k => pool(k));
  Core.onTick(dt => { updatePools(dt); updateLive(dt); });
}

export const FXB = { initBrush, reroll, emit, stroke, vortex, slash, helixPts, radialFace, starburst, scorch, fireBurst, burn, fireField, palRow,
  light: FX.light, dim: FX.dim, banner: FX.banner, impact: FX.impact };
