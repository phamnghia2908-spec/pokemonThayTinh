/**
 * 3d-fx-mass.js — MẢNG LỬA VẼ SẴN (bản 5, học theo chiêu Inferno của Pokémon Masters EX).
 *
 * Mảng lửa KHÔNG ghép từ hoạ tiết rời, mà máy tự VẼ CẢ MẢNG thành chuỗi 25 khung hoạt hình (mỗi lần ra chiêu vẽ lại):
 *  - mỗi khung là hàng trăm SỢI LỬA MẢNH thon nhọn toả hình quạt từ gốc, hơi cong, chập chờn;
 *  - vẽ kiểu CỘNG SÁNG: chỗ sợi dày đặc tự sáng thành vàng trắng (lõi), chỗ thưa ở mép là cam → đỏ, mờ dần;
 *  - thêm vài lưỡi lửa to mờ làm thân + 1 lớp nhoè mềm (quầng) → mềm, phát sáng như bản gốc nhưng chi tiết hơn nhiều;
 *  - qua các khung: sợi mọc lên, uốn, đứt ngọn bay lên rồi tắt → mảng "cháy" như hoạt hình.
 * Hiện bằng tấm hình lớn LUÔN ĐỨNG THẲNG (chỉ xoay quanh trục đứng để nhìn về camera), chuyển khung mượt (trộn 2 khung).
 *
 * Kèm các lớp phụ: quầng sáng mềm ở gốc, vòng cung mảnh xoáy trên mặt đất, sao lấp lánh, tàn lửa.
 */
import { THREE, Core } from './3d-core.js';
import { tween, emit } from './3d-skill.js';
import { FX, initKit } from './3d-fx-kit.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp01 = x => Math.max(0, Math.min(1, x));
const fxK = () => Math.min(1, Core.fxK ?? 1);
const ease = k => 1 - Math.pow(1 - k, 3);

const COLS = 5, FRAMES = 25;

// ═════════════════════════ VẼ CHUỖI KHUNG ═════════════════════════
/**
 * Bảng màu cho 1 sợi theo "độ nóng" h (1 = gần lõi): gốc vàng trắng → thân cam → ngọn đỏ, alpha giảm dần ra ngọn.
 * Trả về [stops] cho createLinearGradient.
 */
function strandStops(h, a) {
  return [
    [0, `rgba(255,${Math.round(190 + 40 * h)},${Math.round(70 + 70 * h)},${0.16 * a})`],
    [0.3, `rgba(255,${Math.round(150 + 60 * h)},${Math.round(40 + 40 * h)},${0.34 * a})`],
    [0.7, `rgba(255,${Math.round(80 + 50 * h)},20,${0.28 * a})`],
    [1, 'rgba(220,40,10,0)'],
  ];
}
/** Vẽ 1 sợi: gốc (x0,y0), hướng góc ang (0 = thẳng lên), dài L, rộng w ở gốc, cong c (độ lệch điểm điều khiển) */
function strand(g, x0, y0, ang, L, w, c, h, a) {
  const dx = Math.sin(ang), dy = -Math.cos(ang);           // hướng (y canvas hướng xuống)
  const nx = -dy, ny = dx;                                  // pháp tuyến
  const x1 = x0 + dx * L, y1 = y0 + dy * L;
  const cx = x0 + dx * L * 0.5 + nx * c * L, cy = y0 + dy * L * 0.5 + ny * c * L;
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  strandStops(h, a).forEach(([p, col]) => gr.addColorStop(p, col));
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(x0 + nx * w, y0 + ny * w);
  g.quadraticCurveTo(cx + nx * w * 0.6, cy + ny * w * 0.6, x1, y1);
  g.quadraticCurveTo(cx - nx * w * 0.6, cy - ny * w * 0.6, x0 - nx * w, y0 - ny * w);
  g.closePath();
  g.fill();
}
/**
 * Tạo chuỗi 25 khung cho 1 mảng lửa. kind:
 *  'burst'  — bùng toả hình quạt rộng (Inferno): sợi toả 140°, nhiều sợi xiên
 *  'pillar' — cột lửa: sợi gần thẳng đứng, dài
 *  'low'    — thảm lửa thấp: sợi ngắn, gốc trải rộng
 * Trả về CanvasTexture (atlas 5×5 khung, mỗi khung CELL px).
 */
export function drawMass(kind = 'burst', { cell = 256, seed } = {}) {
  const S = cell * COLS;
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const small = document.createElement('canvas'); small.width = small.height = cell / 4;
  const sg = small.getContext('2d');
  const frameCv = document.createElement('canvas'); frameCv.width = frameCv.height = cell;
  const fg = frameCv.getContext('2d');

  const cfg = {
    burst:  { fan: 1.65, len: [0.3, 0.6], baseW: 0.2, n: 220, body: 10, lean: 0.2, rise: 0.1 },
    pillar: { fan: 0.42, len: [0.45, 0.85], baseW: 0.1, n: 220, body: 8, lean: 0.12, rise: 0.25 },
    low:    { fan: 1.0, len: [0.16, 0.34], baseW: 0.38, n: 240, body: 12, lean: 0.35, rise: 0.05 },
  }[kind];
  const lean = rnd(-cfg.lean, cfg.lean);                    // cả mảng nghiêng theo gió (mỗi lần khác)
  const strands = [];
  const N = Math.round(cfg.n * (0.6 + 0.4 * fxK()));
  for (let i = 0; i < N; i++) {
    const r = rnd(-1, 1), side = Math.sign(r) || 1;
    const ang = lean + side * Math.pow(Math.abs(r), 0.75) * cfg.fan * 0.5 * rnd(0.85, 1.15);
    const birth = Math.pow(Math.random(), 1.6) * 0.72;         // phần lớn sinh sớm (bùng mạnh lúc đầu)
    strands.push({
      bx: rnd(-1, 1) * cfg.baseW, by: rnd(-0.03, 0.05), ang,
      L: rnd(cfg.len[0], cfg.len[1]) * (1 - Math.abs(r) * 0.35),
      w: Math.random() < 0.75 ? rnd(0.006, 0.014) : rnd(0.016, 0.028),
      c: rnd(-0.18, 0.18), wob: rnd(0.05, 0.16), ph: rnd(0, 6.28),
      birth, life: rnd(0.28, 0.55), h: 1 - Math.abs(r) * 0.7,
    });
  }
  const bodies = Array.from({ length: cfg.body }, () => ({ bx: rnd(-1, 1) * cfg.baseW * 0.6, ang: lean + rnd(-0.6, 0.6) * cfg.fan * 0.5, L: rnd(cfg.len[0], cfg.len[1]) * 0.85, w: rnd(0.05, 0.09), c: rnd(-0.15, 0.15), ph: rnd(0, 6), birth: rnd(0, 0.45), life: rnd(0.45, 0.7) }));

  for (let f = 0; f < FRAMES; f++) {
    const T = f / (FRAMES - 1);
    fg.clearRect(0, 0, cell, cell);
    fg.globalCompositeOperation = 'lighter';
    const ox = cell / 2, oy = cell * 0.93;
    // thân: lưỡi lửa to mờ
    for (const b of bodies) {
      const u = (T - b.birth) / b.life; if (u <= 0 || u >= 1) continue;
      const grow = ease(Math.min(1, u * 2.2)), fade = u > 0.6 ? 1 - (u - 0.6) / 0.4 : 1;
      strand(fg, ox + b.bx * cell, oy - u * cfg.rise * cell, b.ang + Math.sin(T * 9 + b.ph) * 0.08, b.L * cell * grow, b.w * cell * (0.6 + 0.4 * fade), b.c + Math.sin(T * 7 + b.ph) * 0.1, 0.8, 0.45 * fade);
    }
    // sợi mảnh
    for (const s of strands) {
      const u = (T - s.birth) / s.life; if (u <= 0 || u >= 1) continue;
      const grow = ease(Math.min(1, u * 2.6));
      const fade = u > 0.55 ? 1 - (u - 0.55) / 0.45 : 1;
      const lift = u > 0.45 ? (u - 0.45) * s.L * 0.9 : 0;          // cuối đời: đứt gốc, bay lên
      const a = s.ang + Math.sin(T * 11 + s.ph) * s.wob;
      const x0 = ox + s.bx * cell + Math.sin(a) * lift * cell, y0 = oy + s.by * cell - Math.abs(s.bx) * cell * 0.25 - Math.cos(a) * lift * cell - u * cfg.rise * cell;
      strand(fg, x0, y0, a, s.L * cell * grow * (1 - (u > 0.45 ? (u - 0.45) * 0.6 : 0)), s.w * cell * (0.5 + 0.5 * fade), s.c + Math.sin(T * 8 + s.ph) * 0.12, s.h, fade);
    }
    // lõi sáng ở gốc
    const env = T < 0.12 ? T / 0.12 : T > 0.65 ? Math.max(0, 1 - (T - 0.65) / 0.35) : 1;
    const cg = fg.createRadialGradient(ox, oy - cell * 0.16, 0, ox, oy - cell * 0.16, cell * 0.3);
    cg.addColorStop(0, `rgba(255,230,160,${0.3 * env})`); cg.addColorStop(0.45, `rgba(255,150,50,${0.16 * env})`); cg.addColorStop(1, 'rgba(255,90,20,0)');
    fg.fillStyle = cg; fg.fillRect(0, 0, cell, cell);
    // gốc mờ dần (không bị cắt bằng phẳng)
    fg.globalCompositeOperation = 'destination-in';
    const mk = fg.createLinearGradient(0, oy + cell * 0.04, 0, oy - cell * 0.2);
    mk.addColorStop(0, 'rgba(0,0,0,0)'); mk.addColorStop(1, 'rgba(0,0,0,1)');
    fg.fillStyle = mk; fg.fillRect(0, 0, cell, cell);
    fg.globalCompositeOperation = 'lighter';
    // nhoè mềm (thu nhỏ rồi phóng to = mờ), cộng lên → quầng sáng
    sg.clearRect(0, 0, small.width, small.height);
    sg.drawImage(frameCv, 0, 0, small.width, small.height);
    fg.globalAlpha = 0.55; fg.imageSmoothingEnabled = true;
    fg.drawImage(small, 0, 0, cell, cell);
    fg.globalAlpha = 1;
    // chép vào atlas
    g.drawImage(frameCv, (f % COLS) * cell, Math.floor(f / COLS) * cell);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

// ═════════════════════════ HIỆN MẢNG (tấm hình đứng thẳng) ═════════════════════════
const MASS_VS = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const MASS_FS = `
  uniform sampler2D uMap; uniform float uT, uAlpha, uGain;
  varying vec2 vUv;
  vec4 fr(float i) {
    float fx = mod(i, ${COLS}.0), fy = floor(i / ${COLS}.0);
    return texture2D(uMap, (vec2(fx, ${COLS}.0 - 1.0 - fy) + vUv) / ${COLS}.0);
  }
  void main() {
    float f = clamp(uT, 0.0, 0.9999) * ${FRAMES - 1}.0;
    float i = floor(f);
    vec4 c = mix(fr(i), fr(min(i + 1.0, ${FRAMES - 1}.0)), fract(f));
    float a = c.a * uAlpha;
    if (a < 0.003) discard;
    gl_FragColor = vec4(min(c.rgb * uGain, vec3(1.0)), a);
  }`;
/**
 * Hiện 1 mảng lửa tại chân `at` (Vector3 hoặc hàm), cao h, rộng w, chạy dur giây.
 * o = { kind, at, h, w, dur, gain, alpha, tex (dùng lại texture có sẵn) }
 */
export function mass(o) {
  const tex = o.tex || drawMass(o.kind || 'burst');
  const mat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: tex }, uT: { value: 0 }, uAlpha: { value: o.alpha ?? 1 }, uGain: { value: o.gain ?? 1.1 } },
    vertexShader: MASS_VS, fragmentShader: MASS_FS,
    transparent: true, depthWrite: false, blending: o.normal ? THREE.NormalBlending : THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, 0.5 - 0.07, 0);        // chân hình = chân mảng
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = o.order ?? 26; m.frustumCulled = false;
  Core.scene.add(m);
  const H = o.h ?? 3, W = o.w ?? H;
  return tween(o.dur ?? 1.3, k => {
    const p = typeof o.at === 'function' ? o.at() : o.at;
    m.position.copy(p).add(o.off || V());
    // chỉ xoay quanh trục đứng để luôn đứng thẳng nhưng nhìn về camera
    const cp = Core.camera.position;
    m.rotation.set(0, Math.atan2(cp.x - m.position.x, cp.z - m.position.z), 0);
    m.scale.set(W, H, 1);
    mat.uniforms.uT.value = k;
  }).then(() => { Core.scene.remove(m); geo.dispose(); mat.dispose(); if (!o.tex) tex.dispose(); });
}

// ═════════════════════════ LỚP PHỤ ═════════════════════════
function radTex(stops, S = 128) {
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  stops.forEach(([p, c]) => gr.addColorStop(p, c)); g.fillStyle = gr; g.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let glowT = null;
/** Quầng sáng mềm nằm ở gốc lửa (đứng + nằm trên đất) */
export function baseGlow(at, { r = 2, dur = 1.3, color = '#ff8a2a', power = 1 } = {}) {
  glowT = glowT || radTex([[0, 'rgba(255,220,150,1)'], [0.3, 'rgba(255,150,60,.6)'], [1, 'rgba(255,90,20,0)']]);
  const mk = () => new THREE.SpriteMaterial({ map: glowT, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  const sp = new THREE.Sprite(mk()); sp.renderOrder = 25;
  const gm = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: glowT, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  gm.rotation.x = -Math.PI / 2; gm.renderOrder = 19;
  Core.scene.add(sp, gm);
  return tween(dur, k => {
    const env = (k < 0.12 ? k / 0.12 : k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1) * power;
    const p = typeof at === 'function' ? at() : at;
    sp.position.set(p.x, p.y + r * 0.45, p.z); sp.scale.setScalar(r * 2.2 * (0.9 + 0.1 * Math.sin(k * 40)));
    sp.material.opacity = 0.55 * env;
    gm.position.set(p.x, p.y + 0.03, p.z); gm.scale.setScalar(r * 1.5); gm.material.opacity = 0.7 * env;
  }).then(() => { Core.scene.remove(sp, gm); sp.material.dispose(); gm.geometry.dispose(); gm.material.dispose(); });
}
/** Vòng cung mảnh xoáy trên mặt đất quanh gốc lửa (vẽ mới mỗi lần) */
export function groundArcs(at, { r = 2.2, dur = 1.3, n = 5, spin = 1.6 } = {}) {
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'); g.translate(S / 2, S / 2); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const rr = S * rnd(0.22, 0.48), a0 = rnd(0, 6.28), len = rnd(0.8, 2.2), w = rnd(1.5, 4);
    const steps = 30;
    for (let j = 0; j < steps; j++) {
      const t0 = j / steps, a = a0 + t0 * len, a2 = a0 + (j + 1) / steps * len, al = Math.sin(Math.PI * t0);
      g.strokeStyle = `rgba(255,${Math.round(170 + 70 * al)},${Math.round(80 + 100 * al)},${0.9 * al})`;
      g.lineWidth = w * (0.4 + al);
      g.beginPath(); g.arc(0, 0, rr * (1 - t0 * 0.08), a, a2); g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  m.rotation.x = -Math.PI / 2; m.renderOrder = 20;
  Core.scene.add(m);
  const dirS = Math.random() < 0.5 ? 1 : -1;
  return tween(dur, (k, dt) => {
    const p = typeof at === 'function' ? at() : at;
    m.position.set(p.x, p.y + 0.05, p.z);
    m.rotation.z += dt * spin * dirS;
    m.scale.setScalar(r * (0.75 + 0.35 * ease(k)));
    m.material.opacity = k < 0.15 ? k / 0.15 : k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
  }).then(() => { Core.scene.remove(m); m.geometry.dispose(); m.material.dispose(); t.dispose(); });
}
let starT = null;
function starTex() {
  if (starT) return starT;
  const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'); g.translate(S / 2, S / 2);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, S * 0.18); gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = gr; g.fillRect(-S / 2, -S / 2, S, S);
  g.fillStyle = 'rgba(255,250,225,1)';
  for (const [l, w, a] of [[0.48, 0.035, 0], [0.48, 0.035, Math.PI / 2], [0.26, 0.025, Math.PI / 4], [0.26, 0.025, -Math.PI / 4]]) {
    g.save(); g.rotate(a); g.beginPath(); g.moveTo(0, -S * l); g.quadraticCurveTo(S * w, 0, 0, S * l); g.quadraticCurveTo(-S * w, 0, 0, -S * l); g.fill(); g.restore();
  }
  starT = new THREE.CanvasTexture(cv); starT.colorSpace = THREE.SRGBColorSpace;
  return starT;
}
/** Sao lấp lánh: hiện, xoay nhẹ, tắt — rải quanh vùng */
export function twinkles(at, { r = 2, h = 2, n = 8, dur = 1.2, size = 0.5 } = {}) {
  const jobs = [];
  for (let i = 0; i < Math.max(2, Math.round(n * fxK())); i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex(), color: '#ffe6b0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    sp.renderOrder = 28;
    const p = typeof at === 'function' ? at() : at;
    sp.position.set(p.x + rnd(-r, r), p.y + rnd(0.2, h), p.z + rnd(-r, r) * 0.6);
    Core.scene.add(sp);
    const d = rnd(0, dur * 0.6), life = rnd(0.25, 0.45), sz = size * rnd(0.6, 1.3), rot = rnd(0, 1);
    jobs.push(tween(d + life, k => {
      const u = clamp01((k * (d + life) - d) / life);
      sp.material.opacity = Math.sin(Math.PI * u); sp.material.rotation = rot + u * 0.8;
      sp.scale.setScalar(sz * (0.4 + 0.6 * Math.sin(Math.PI * u)));
    }).then(() => { Core.scene.remove(sp); sp.material.dispose(); }));
  }
  return Promise.all(jobs);
}
/** Tàn lửa li ti bay lên (hạt mềm của bản gốc) */
export function embers(at, { r = 1, n = 20, h = 1 } = {}) {
  const p = typeof at === 'function' ? at() : at;
  emit({ pos: V(p.x, p.y + h * 0.4, p.z), count: Math.round(n * fxK()), speed: [1, 3], dir: V(0, 1, 0), cone: 0.8, spread: r, colors: [new THREE.Color('#ffd27a'), new THREE.Color('#ff8a2a'), new THREE.Color('#ff5a14')], life: [0.6, 1.2], size: [0.12, 0], gravity: -1.5, drag: 1 });
}

/**
 * INFERNO: mảng bùng lửa đầy đủ các lớp tại chân `at`. s = độ to.
 * 2 mảng (sau to-mờ, trước nhỏ-sáng, vẽ khác nhau) + quầng gốc + vòng cung đất + sao + tàn lửa + đèn.
 */
export function inferno(at, { s = 1, dur = 1.4, kind = 'burst' } = {}) {
  const p = typeof at === 'function' ? at : () => at;
  const jobs = [
    mass({ kind, at: p, h: 4.6 * s, w: 5.6 * s, dur: dur * 1.05, gain: 1, alpha: 1.6, normal: true, off: V(0, 0, -0.05), order: 25 }),
    mass({ kind, at: p, h: 3.5 * s, w: 4.2 * s, dur, gain: 0.75, order: 26 }),
    baseGlow(p, { r: 1.6 * s, dur: dur * 1.1, power: 0.6 }),
    groundArcs(p, { r: 2.4 * s, dur: dur * 1.1 }),
    twinkles(p, { r: 1.6 * s, h: 2.6 * s, n: 7, dur, size: 0.55 * s }),
    FX.light({ pos: () => V().copy(p()).add(V(0, 1.2 * s, 0)), color: '#ff7a1a', power: 25 * s, dur: dur * 1.05, flicker: 0.4, dist: 10 * s }),
  ];
  embers(p(), { r: 0.8 * s, n: 22, h: 1.6 * s });
  setTimeout(() => embers(p(), { r: 1 * s, n: 16, h: 2.2 * s }), dur * 450);
  return Promise.all(jobs);
}

let started = false;
export function initMass() { if (started) return; if (!Core.scene) { setTimeout(initMass, 50); return; } started = true; initKit(); }
export const MASS = { initMass, drawMass, mass, baseGlow, groundArcs, twinkles, embers, inferno, dim: FX.dim, light: FX.light, banner: FX.banner, impact: FX.impact };
