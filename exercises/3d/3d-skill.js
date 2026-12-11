/**
 * 3d-skill.js — Hệ hiệu ứng (FX) + 5 chiêu dùng chung cho mọi hệ:
 *   1. tackle  — "Lao Húc"           : lấy đà, lao tới để lại tàn ảnh, va chạm nổ tia lửa
 *   2. orb     — "Cầu Năng Lượng"    : bước lên, tụ lực thành quả cầu sáng, bắn theo đường cong, nổ tung
 *   3. thunder — "Sấm Sét Liên Hoàn" : mây đen tụ trên đầu địch, nhiều tia sét giáng liên tiếp
 *   4. tornado — "Lốc Xoáy"          : vòi lốc cuốn địch lên cao rồi quật xuống
 *   5. sigil   — "Ấn Trận"           : ấn chú dưới chân địch, cột sáng giáng xuống
 * Màu theo HỆ của con ra chiêu, độ to theo CHIẾN LỰC (cpPower), có âm thanh (3d-sound.js).
 * Chiêu riêng từng hệ: file riêng trong ./3d-skills/ (xem registerSkill ở cuối file).
 *
 * Nhẹ: 1 hệ hạt (Points + shader cộng sáng) cho mọi chiêu, glow là sprite cộng sáng,
 * không dùng hậu kỳ (bloom) thật.
 */
import { THREE, Core, shake, worldToScreen } from './3d-core.js';
import { Sfx } from './3d-sound.js';
import { SKILL_TIMING } from './3d-skill-timing.js';

// ───────────────────────── Màu theo hệ ─────────────────────────
export const TYPE_COLORS = {
  normal:   ['#f2efe0', '#c9c2a6'], fire:     ['#ff8a2a', '#ffd25a'], water:   ['#3fa4ff', '#9fe0ff'],
  electric: ['#ffd60a', '#fff3a0'], grass:    ['#5fd35a', '#c8ff8a'], ice:     ['#8fe8ff', '#e8fbff'],
  fighting: ['#e0503a', '#ffb08a'], poison:   ['#b35ae6', '#e6a6ff'], ground:  ['#d9a54a', '#f2d68a'],
  flying:   ['#9ab6ff', '#e0e8ff'], psychic:  ['#ff5aa8', '#ffb3d9'], bug:     ['#a8c83a', '#e0f28a'],
  rock:     ['#c9a85a', '#efd9a0'], ghost:    ['#7a5ae6', '#c4b0ff'], dragon:  ['#6a5aff', '#b0a6ff'],
  dark:     ['#7a5a4a', '#c9a68a'], steel:    ['#a8b8c8', '#e8f0f8'], fairy:   ['#ff9ad6', '#ffd6ef'],
};
// 03/12: đang chạy chiêu của con có DẤU ẤN đổi màu → dùng bảng màu dấu ấn (3d-mark.js)
export const typeColors = t => markColors() || (TYPE_COLORS[t] || TYPE_COLORS.normal).map(c => new THREE.Color(c));

/** 5 chiêu dùng chung (thứ tự hiển thị trong bảng chọn) */
export const SKILL_LIST = [
  { id: 'tackle',  name: 'Liên Hoàn Kích',       short: '3 đòn liên tiếp' },
  { id: 'orb',     name: 'Xé Gió Chéo',          short: 'Lao xuyên, chém X' },
  { id: 'thunder', name: 'Bổ Nhào Trời',         short: 'Bật cao, bổ xuống' },
  { id: 'tornado', name: 'Xoáy Lốc Công',        short: 'Xoáy 5 cú, nện' },
  { id: 'sigil',   name: 'Cột Sáng Thăng Thiên', short: 'Móc hất + cột sáng' },
];
// tên tiếng Anh + tên Việt phụ (bảng SKILL_EN ở 3d-data-skills.js)
SKILL_LIST.forEach(k => { const e = SKILL_EN[k.id]; if (e) { k.name = e[0]; k.vi = e[1]; k.short = e[1]; } });
export const SKILL_NAMES = Object.fromEntries(SKILL_LIST.map(k => [k.id, k.name.toUpperCase()]));
/** Tên Việt phụ của chiêu (rỗng nếu chưa có tên tiếng Anh) */
export const SKILL_VI = Object.fromEntries(SKILL_LIST.map(k => [k.id, k.vi || '']));
/** Tên để đọc to khi ra chiêu */
const SKILL_SAY = Object.fromEntries(SKILL_LIST.map(k => [k.id, k.vi ? k.name : '']));

/**
 * Sức mạnh hiệu ứng theo CHIẾN LỰC (CP) — dùng đúng công thức calculateCP của pkm_team.js.
 * CP nhỏ → chiêu nhỏ (0.7), CP lớn → chiêu to, nhiều hạt, rung mạnh (tối đa 1.9).
 */
export function calcCP(stats, lv = 1) {
  if (!stats) return 0;
  const base = (stats.hp || 0) * 15 + (stats.def || 0) * 17.6 + (stats.atk || 0) * 20 + (stats.sAtk || 0) * 28.8;
  return Math.floor(base * (1 + (Math.max(1, lv) - 1) * 0.006));   // +0,6%/cấp, Lv.1–100 (khớp ../pkm_level_rules.js)
}
/** ĐỘ TO hiệu ứng chiêu theo sức mạnh (CP = chỉ số gốc của loài là chính + một chút theo cấp).
 *  Yếu ~2500 CP → ×0,6 · trung bình ~5000 → ×1,05 · mạnh ~10000 → ×1,5 · huyền thoại cấp cao ~20000+ → ×2 – 2,2 */
export const POWER_MIN = 0.6, POWER_MAX = 2.2;
export function cpPower(cp) {
  if (!cp) return 1;
  return Math.max(POWER_MIN, Math.min(POWER_MAX, 0.6 + 0.45 * Math.log2(Math.max(1, cp) / 2500)));
}

// ───────────────────────── Texture dựng bằng canvas ─────────────────────────
function canvasTex(size, draw) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  draw(cv.getContext('2d'), size);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const TEX = {};
function textures() {
  if (TEX.glow) return TEX;
  TEX.glow = canvasTex(128, (g, s) => {
    const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.65)');
    gr.addColorStop(0.6, 'rgba(255,255,255,0.15)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
  });
  TEX.ring = canvasTex(256, (g, s) => {
    const gr = g.createRadialGradient(s / 2, s / 2, s * 0.30, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.15)');
    gr.addColorStop(0.8, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
  });
  TEX.sigil = canvasTex(512, (g, s) => {
    const c = s / 2;
    g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 12;
    const circle = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.stroke(); };
    circle(s * 0.47, 6); circle(s * 0.43, 2); circle(s * 0.30, 4); circle(s * 0.12, 3);
    // ngôi sao 6 cánh
    g.lineWidth = 4;
    for (let k = 0; k < 2; k++) {
      g.beginPath();
      for (let i = 0; i <= 3; i++) {
        const a = (i / 3) * Math.PI * 2 + k * Math.PI / 3 - Math.PI / 2;
        const x = c + Math.cos(a) * s * 0.43, y = c + Math.sin(a) * s * 0.43;
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
    }
    // ký tự rune quanh vòng
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * Math.PI * 2;
      g.save(); g.translate(c + Math.cos(a) * s * 0.365, c + Math.sin(a) * s * 0.365); g.rotate(a + Math.PI / 2);
      g.lineWidth = 3; g.beginPath();
      const v = i % 4;
      if (v === 0) { g.moveTo(-6, -8); g.lineTo(0, 8); g.lineTo(6, -8); }
      else if (v === 1) { g.moveTo(-6, 0); g.lineTo(6, 0); g.moveTo(0, -8); g.lineTo(0, 8); }
      else if (v === 2) { g.arc(0, 0, 6, 0, Math.PI * 1.5); }
      else { g.moveTo(-6, 8); g.lineTo(-6, -8); g.lineTo(6, -8); }
      g.stroke(); g.restore();
    }
  });
  TEX.beam = canvasTex(64, (g, s) => {
    const gr = g.createLinearGradient(0, 0, s, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
  });
  return TEX;
}

// ───────────────────────── Hệ hạt ─────────────────────────
const MAXP = 2600;
const P = {
  n: MAXP, next: 0,
  pos: new Float32Array(MAXP * 3), col: new Float32Array(MAXP * 3),
  size: new Float32Array(MAXP), alpha: new Float32Array(MAXP),
  vel: new Float32Array(MAXP * 3), life: new Float32Array(MAXP), max: new Float32Array(MAXP),
  s0: new Float32Array(MAXP), s1: new Float32Array(MAXP), grav: new Float32Array(MAXP), drag: new Float32Array(MAXP),
  points: null, geo: null, mat: null, active: 0,
};

let inited = false;
const tweens = [];
let fxLayer = null;

export function initFX(scene, layerEl) {
  if (inited) return;
  inited = true;
  fxLayer = layerEl;
  textures();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P.pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(P.col, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('size', new THREE.BufferAttribute(P.size, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('alpha', new THREE.BufferAttribute(P.alpha, 1).setUsage(THREE.DynamicDrawUsage));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 300 } },
    vertexShader: `
      attribute float size; attribute float alpha; attribute vec3 color;
      varying vec3 vCol; varying float vA;
      uniform float uScale;
      void main() {
        vCol = color; vA = alpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * uScale / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 vCol; varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        float core = smoothstep(0.22, 0.0, d);
        gl_FragColor = vec4(vCol * a + vec3(core) * 0.6, a * vA);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  P.geo = geo; P.mat = mat;
  P.points = new THREE.Points(geo, mat);
  P.points.frustumCulled = false;
  P.points.renderOrder = 20;
  scene.add(P.points);
  Core.onTick(updateFX);
}

const _c = new THREE.Color();
/**
 * Phát hạt. o = { pos, count, speed:[a,b], dir (Vector3, tuỳ chọn), cone (0..1), spread (bán kính vị trí),
 *   colors:[Color], life:[a,b], size:[đầu,cuối], gravity, drag, vel (hàm (i,out)->void tuỳ chọn) }
 */
export function emit(o) {
  // máy yếu (3d-perf.js) bớt hạt; làm tròn ngẫu nhiên để vệt 1–2 hạt không biến mất hẳn
  const k = Core.fxK ?? 1;
  const n = Math.floor((o.count || 10) * k + Math.random());
  const cols = o.colors || [new THREE.Color('#ffffff')];
  for (let k = 0; k < n; k++) {
    const i = P.next; P.next = (P.next + 1) % MAXP;
    const i3 = i * 3;
    const sp = o.spread || 0;
    P.pos[i3] = o.pos.x + (Math.random() * 2 - 1) * sp;
    P.pos[i3 + 1] = o.pos.y + (Math.random() * 2 - 1) * sp * (o.flatY ? 0.15 : 1);
    P.pos[i3 + 2] = o.pos.z + (Math.random() * 2 - 1) * sp;
    // hướng bay
    let vx = Math.random() * 2 - 1, vy = Math.random() * 2 - 1, vz = Math.random() * 2 - 1;
    const len = Math.hypot(vx, vy, vz) || 1; vx /= len; vy /= len; vz /= len;
    if (o.dir) {
      const c = o.cone ?? 0.4;
      vx = o.dir.x + vx * c; vy = o.dir.y + vy * c; vz = o.dir.z + vz * c;
      const l2 = Math.hypot(vx, vy, vz) || 1; vx /= l2; vy /= l2; vz /= l2;
    }
    const spd = o.speed ? o.speed[0] + Math.random() * (o.speed[1] - o.speed[0]) : 2;
    P.vel[i3] = vx * spd; P.vel[i3 + 1] = vy * spd + (o.up || 0); P.vel[i3 + 2] = vz * spd;
    if (o.toward) {   // bay hội tụ về 1 điểm trong đúng thời gian sống
      const L = o.life ? o.life[0] : 0.5;
      P.vel[i3] = (o.toward.x - P.pos[i3]) / L; P.vel[i3 + 1] = (o.toward.y - P.pos[i3 + 1]) / L; P.vel[i3 + 2] = (o.toward.z - P.pos[i3 + 2]) / L;
    }
    const life = o.life ? o.life[0] + Math.random() * (o.life[1] - o.life[0]) : 0.6;
    P.life[i] = life; P.max[i] = life;
    P.s0[i] = o.size ? o.size[0] : 0.4; P.s1[i] = o.size ? o.size[1] : 0;
    P.grav[i] = o.gravity || 0; P.drag[i] = o.drag || 0;
    _c.copy(cols[(Math.random() * cols.length) | 0]);
    P.col[i3] = _c.r; P.col[i3 + 1] = _c.g; P.col[i3 + 2] = _c.b;
    P.size[i] = P.s0[i]; P.alpha[i] = 1;
  }
}

// ── 02/12 tối: NHỊP CHIÊU (3d-skill-timing.js) — làm chậm theo giai đoạn: lấy đà / bay / KHỰNG lúc trúng / chậm sau trúng / tan
const FXT = { on: false, tok: 0, t: 0, hit: -1, after: 0, c: null };
const TIM_OVR = (() => { try { return JSON.parse(localStorage.getItem('t3d_skill_timing_test') || 'null'); } catch (e) { return null; } })();
if (TIM_OVR) Object.assign(SKILL_TIMING, TIM_OVR);           // nick thử đang chỉnh trong 🧪 → dùng số đang chỉnh trên máy này
export function timingFor(name) {
  const tier = /_(light|medium|heavy|mega)$/.exec(name || '');
  const base = SKILL_TIMING[tier ? tier[1] : 'shared'] || SKILL_TIMING.shared;
  return { ...base, ...((SKILL_TIMING.rieng || {})[name] || {}) };
}
function fxScale(rdt) {
  if (!FXT.on || !FXT.c) return 1;
  const c = FXT.c, sp = SKILL_TIMING.speed || 1;
  FXT.t += rdt;
  if (FXT.hit < 0) return 1 / ((FXT.t < 0.3 ? c.start : c.travel) * sp);
  const since = FXT.t - FXT.hit;
  if (since < (c.hitstop || 0)) return 0;                          // khựng hình
  const f = FXT.after < (c.impactTime || 0.5) ? c.impact : c.end;
  const k = 1 / (f * sp); FXT.after += rdt * k;
  return k;
}
// 10/12: đồng hồ nhịp của chiêu cây (3d-tree-timing.js) — khựng hình / chậm lại cũng áp cho tween, wait, hạt cũ
let extScale = null;
export function setFxTimeScale(fn) { extScale = fn; }
function updateFX(dt) {
  dt *= fxScale(dt);
  if (extScale) dt *= extScale();
  // hạt
  const h = Core.renderer.domElement.height;
  P.mat.uniforms.uScale.value = h / (2 * Math.tan(THREE.MathUtils.degToRad(Core.camera.fov / 2)));
  for (let i = 0; i < MAXP; i++) {
    if (P.life[i] <= 0) { if (P.alpha[i] !== 0) { P.alpha[i] = 0; P.size[i] = 0; } continue; }
    P.life[i] -= dt;
    const k = 1 - Math.max(0, P.life[i]) / P.max[i];
    const i3 = i * 3;
    const dr = Math.max(0, 1 - P.drag[i] * dt);
    P.vel[i3] *= dr; P.vel[i3 + 1] = P.vel[i3 + 1] * dr - P.grav[i] * dt; P.vel[i3 + 2] *= dr;
    P.pos[i3] += P.vel[i3] * dt; P.pos[i3 + 1] += P.vel[i3 + 1] * dt; P.pos[i3 + 2] += P.vel[i3 + 2] * dt;
    if (P.pos[i3 + 1] < 0.02 && P.grav[i] > 0) { P.pos[i3 + 1] = 0.02; P.vel[i3 + 1] *= -0.3; }
    P.size[i] = P.s0[i] + (P.s1[i] - P.s0[i]) * k;
    P.alpha[i] = k < 0.1 ? k * 10 : 1 - Math.pow(k, 2);
    if (P.life[i] <= 0) { P.alpha[i] = 0; P.size[i] = 0; }
  }
  P.geo.attributes.position.needsUpdate = true;
  P.geo.attributes.size.needsUpdate = true;
  P.geo.attributes.alpha.needsUpdate = true;
  P.geo.attributes.color.needsUpdate = true;
  // tween
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i];
    tw.t += dt;
    const k = Math.min(1, tw.t / tw.dur);
    tw.fn(k, dt);
    if (k >= 1) { tweens.splice(i, 1); tw.done(); }
  }
  // chữ nổi
  for (let i = popups.length - 1; i >= 0; i--) {
    const p = popups[i];
    p.t += dt;
    const s = worldToScreen(p.pos);
    p.el.style.transform = `translate(${s.x}px, ${s.y - p.t * 60}px) translate(-50%, -100%) scale(${p.t < 0.12 ? 0.6 + p.t * 4 : 1})`;
    p.el.style.opacity = p.t > p.dur - 0.3 ? Math.max(0, (p.dur - p.t) / 0.3) : 1;
    if (p.t >= p.dur) { p.el.remove(); popups.splice(i, 1); }
  }
}

/** Tween: chạy fn(k∈[0,1], dt) trong dur giây, trả Promise */
export function tween(dur, fn) {
  return new Promise(done => tweens.push({ t: 0, dur: Math.max(0.001, dur), fn, done }));
}
export const wait = s => tween(s, () => {});
const ease = {
  out: k => 1 - Math.pow(1 - k, 3), in: k => k * k * k,
  inOut: k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2,
  back: k => { const c = 1.7; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); },
};

// ───────────────────────── Khối hiệu ứng tiện dụng ─────────────────────────
function additive(map, color, opacity = 1) {
  return new THREE.SpriteMaterial({ map, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
}
/** Quả cầu sáng (sprite) — trả về sprite, tự gỡ nếu life > 0 */
export function glow(pos, color, size = 1, life = 0, opts = {}) {
  const s = new THREE.Sprite(additive(TEX.glow, color, opts.opacity ?? 1));
  s.position.copy(pos); s.scale.setScalar(size); s.renderOrder = 21;
  Core.scene.add(s);
  if (life > 0) {
    const g0 = opts.grow ?? 1;
    tween(life, k => { s.scale.setScalar(size * (1 + (g0 - 1) * ease.out(k))); s.material.opacity = (opts.opacity ?? 1) * (1 - k); })
      .then(() => { Core.scene.remove(s); s.material.dispose(); });
  }
  return s;
}
function removeObj(o) { Core.scene.remove(o); o.material?.dispose?.(); }

/** Vòng sóng xung kích: nằm trên mặt đất (ground=true) hoặc quay về camera */
export function shockRing(pos, color, from = 0.3, to = 3, life = 0.45, ground = true) {
  let obj;
  if (ground) {
    obj = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: TEX.ring, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    obj.rotation.x = -Math.PI / 2;
    obj.position.set(pos.x, (pos.y || 0) + 0.06, pos.z);
  } else {
    obj = new THREE.Sprite(additive(TEX.ring, color));
    obj.position.copy(pos);
  }
  obj.renderOrder = 21;
  Core.scene.add(obj);
  return tween(life, k => {
    const s = from + (to - from) * ease.out(k);
    obj.scale.set(s, s, s);
    obj.material.opacity = 1 - k;
  }).then(() => { obj.geometry?.dispose?.(); removeObj(obj); });
}

/** Tia lửa toả ra */
export function sparkBurst(pos, cols, n = 40, power = 1) {
  glyphBurst(pos, Math.min(14, Math.round(n / 5)), power);   // 03/12: hoạ tiết dấu ấn (nếu có)
  emit({ pos, count: n, speed: [3 * power, 8 * power], colors: [...cols, new THREE.Color('#ffffff')], life: [0.25, 0.6], size: [0.35 * power, 0], gravity: 6, drag: 3 });
  emit({ pos, count: Math.round(n / 2), speed: [0.5, 2], colors: cols, life: [0.4, 0.8], size: [0.9 * power, 0.1], drag: 2, spread: 0.2 });
}
/** 03/12: DẤU ẤN — hoạ tiết bay ra (sao, tim, lá…) theo dấu ấn của con đang ra chiêu */
export function glyphBurst(pos, n = 8, power = 1) {
  const m = fxMark(); if (!m || !m.pat || m.pat === 'none' || !inited) return;
  const map = patTex(m.pat); if (!map) return;
  const cols = markColors() || [new THREE.Color('#ffffff')];
  for (let i = 0; i < n; i++) {
    const mat = new THREE.SpriteMaterial({ map, color: m.pat === 'rainbow' ? 0xffffff : cols[i % cols.length], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, rotation: Math.random() * 6 });
    const sp = new THREE.Sprite(mat); sp.renderOrder = 21;
    sp.position.copy(pos); Core.scene.add(sp);
    const a = Math.random() * Math.PI * 2, up = 0.6 + Math.random() * 1.6, sp0 = (1.2 + Math.random() * 2.2) * power;
    const v = new THREE.Vector3(Math.cos(a) * sp0, up * power + 1.2, Math.sin(a) * sp0), sz = (0.22 + Math.random() * 0.22) * Math.max(0.8, power), spin = (Math.random() - 0.5) * 6;
    tween(0.8 + Math.random() * 0.5, (k, dt) => {
      v.y -= 3.2 * (dt || 0.016); sp.position.addScaledVector(v, dt || 0.016);
      mat.rotation += spin * (dt || 0.016);
      const s2 = sz * (k < 0.2 ? k / 0.2 : 1); sp.scale.set(s2, s2, 1);
      mat.opacity = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
    }).then(() => { Core.scene.remove(sp); mat.dispose(); });
  }
}
/** Bụi dưới chân */
export function dust(pos, n = 12) {
  const c = [new THREE.Color('#c9b48a'), new THREE.Color('#e6d7b0')];
  emit({ pos: new THREE.Vector3(pos.x, (pos.y || 0) + 0.15, pos.z), count: n, speed: [0.6, 1.8], colors: c, life: [0.4, 0.8], size: [0.5, 0.9], drag: 3, spread: 0.3, flatY: true, up: 0.6 });
}

/** Chữ nổi (sát thương, MISS…) — DOM để chữ luôn sắc nét */
const popups = [];
export function popText(pos, text, kind = 'dmg') {
  if (!fxLayer) return;
  const el = document.createElement('div');
  el.className = 'fx-pop fx-' + kind;
  el.textContent = text;
  fxLayer.appendChild(el);
  popups.push({ el, pos: pos.clone(), t: 0, dur: kind === 'miss' ? 0.9 : 1.1 });
}

/** Vòng đánh dấu dưới chân (báo trước lượt): trả về { mesh, remove() } */
export function marker(pos, color, radius = 1) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: TEX.ring, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(pos.x, (pos.y || 0) + 0.05, pos.z);
  mesh.renderOrder = 19;
  Core.scene.add(mesh);
  let alive = true;
  const base = radius;
  const off = Core.onTick(() => {
    const s = base * (1 + Math.sin(Core.time * 6) * 0.06);
    mesh.scale.set(s, s, s);
  });
  return { mesh, remove() { if (!alive) return; alive = false; off(); mesh.geometry.dispose(); removeObj(mesh); } };
}

// ───────────────────────── Tiện ích vị trí / chuyển động ─────────────────────────
const V = () => new THREE.Vector3();
function dirFlat(a, b) {
  const d = V().subVectors(b.group.position, a.group.position); d.y = 0;
  return d.normalize();
}
function knockback(target, dir, dist = 0.45, dur = 0.35) {
  return tween(dur, k => {
    const e = k < 0.3 ? ease.out(k / 0.3) : 1 - ease.inOut((k - 0.3) / 0.7);
    target.body.position.set(dir.x * dist * e, target.body.position.y, dir.z * dist * e);
  }).then(() => target.body.position.set(0, target.body.position.y, 0));
}
/** Bước lên phía trước để ra chiêu (như thật), trả về hàm lùi về */
async function stepForward(A, dir, dist = 0.8, dur = 0.22) {
  const from = A.body.position.clone();
  await tween(dur, k => {
    const e = ease.out(k);
    A.body.position.set(from.x + dir.x * dist * e, from.y + Math.sin(k * Math.PI) * 0.25, from.z + dir.z * dist * e);
  });
  return () => tween(0.3, k => {
    const e = ease.inOut(k);
    A.body.position.set((from.x + dir.x * dist) * (1 - e), Math.sin(k * Math.PI) * 0.2, (from.z + dir.z * dist) * (1 - e));
  }).then(() => A.body.position.set(0, 0, 0));
}
const gy = u => u.group.position.y;

// texture sọc xoáy cho lốc + sét
let _stripe = null;
function stripeTex() {
  if (_stripe) return _stripe;
  _stripe = canvasTex(128, (g, s) => {
    g.clearRect(0, 0, s, s);
    for (let i = -s; i < s * 2; i += 22) {
      const gr = g.createLinearGradient(i, 0, i + 14, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 14, 0); g.lineTo(i + 14 + s * 0.6, s); g.lineTo(i + s * 0.6, s); g.fill();
    }
  });
  _stripe.wrapS = _stripe.wrapT = THREE.RepeatWrapping;
  return _stripe;
}

// ───────────────────────── 5 CHIÊU DÙNG CHUNG ─────────────────────────
/**
 * ctx = { attacker: PkmSprite, target: PkmSprite, type, missed, onImpact(), power (0.7..1.9 theo CP) }
 * Mọi kích thước / số hạt / độ rung nhân với power → Pokémon chiến lực cao ra chiêu to hơn.
 */
export const SKILLS = {
  // 1) LAO HÚC ─────────────────────────────────────────────
  async tackle(ctx) {
    const { attacker: A, target: T, missed } = ctx;
    const p = ctx.power || 1;
    const [c1, c2] = typeColors(ctx.type);
    const dir = dirFlat(A, T);
    const side = V().set(-dir.z, 0, dir.x);
    const gap = Math.max(0.6, T.width * 0.45 + A.width * 0.25);
    const startW = A.group.position.clone();
    const hitW = T.group.position.clone().addScaledVector(dir, -gap);
    if (missed) hitW.addScaledVector(side, 1.4).addScaledVector(dir, gap * 1.2);
    const dash = V().subVectors(hitW, startW);

    dust(startW, Math.round(8 * p));
    Sfx.charge(ctx.type, p, 0.28);
    await tween(0.28, k => {
      const e = ease.out(k);
      A.body.position.copy(dir).multiplyScalar(-0.55 * e);
      A.squash.set(1 + 0.18 * e, 1 - 0.15 * e);
    });
    A.flash('glow', 0.3);
    Sfx.whoosh(p, 0.2);
    let ghostT = 0;
    const back = A.body.position.clone();
    await tween(0.16, (k, dt) => {
      const e = ease.in(k);
      A.body.position.copy(back).lerp(dash, e);
      A.body.position.y = Math.sin(k * Math.PI) * 0.3;
      A.squash.set(0.82, 1.15);
      ghostT += dt;
      if (ghostT > 0.025) {
        ghostT = 0;
        const g = A.makeGhost(c1);
        if (g) Core.scene.add(g);
        if (g) tween(0.3, kk => { g.material.opacity = 0.55 * (1 - kk); }).then(() => removeObj(g));
      }
      emit({ pos: A.worldCenter(V()), count: Math.round(3 * p), speed: [0.3, 1], colors: [c1, c2], life: [0.2, 0.4], size: [0.45 * p, 0], spread: 0.25 });
    });
    const hitPoint = T.worldCenter(V());
    if (missed) {
      Sfx.miss(); dust(A.worldCenter(V()), 16);
      popText(T.worldTop(V()), 'MISS', 'miss');
    } else {
      ctx.onImpact && ctx.onImpact();
      Sfx.impact(ctx.type, p);
      T.flash('white', 0.16);
      glow(hitPoint, c2, 2.2 * p, 0.24, { grow: 1.6 });
      glow(hitPoint, new THREE.Color('#ffffff'), 1.2 * p, 0.12);
      sparkBurst(hitPoint, [c1, c2], Math.round(46 * p), p);
      shockRing(hitPoint, c2, 0.4, 2.6 * p, 0.35, false);
      shockRing(T.group.position, c1, 0.5, 3.2 * p, 0.5, true);
      shake(0.22 * p, 0.28);
      knockback(T, dir, 0.45 * p);
      A.squash.set(1.25, 0.8);
    }
    await wait(0.08);
    const from = A.body.position.clone();
    await tween(0.32, k => {
      const e = ease.inOut(k);
      A.body.position.copy(from).multiplyScalar(1 - e);
      A.body.position.y = Math.sin(k * Math.PI) * 0.35;
    });
    A.body.position.set(0, 0, 0);
  },

  // 2) CẦU NĂNG LƯỢNG ─────────────────────────────────────
  async orb(ctx) {
    const { attacker: A, target: T, missed } = ctx;
    const p = ctx.power || 1;
    const [c1, c2] = typeColors(ctx.type);
    const dir = dirFlat(A, T);
    const side = V().set(-dir.z, 0, dir.x);
    const goBack = await stepForward(A, dir, 0.7);
    const origin = A.worldCenter(V()).addScaledVector(dir, A.width * 0.4 + 0.3);
    origin.y = Math.max(origin.y, gy(A) + 0.6) + 0.25;
    const mk = marker(A.group.position, c1, 1.4 * p);
    const core = glow(origin, new THREE.Color('#ffffff'), 0.01);
    const halo = glow(origin, c1, 0.01, 0, { opacity: 0.9 });
    A.squash.set(0.9, 1.12);
    Sfx.charge(ctx.type, p, 0.75);
    await tween(0.75, k => {
      const e = ease.out(k);
      core.scale.setScalar(0.55 * p * e);
      halo.scale.setScalar(1.6 * p * e * (1 + Math.sin(Core.time * 30) * 0.06));
      emit({ pos: origin, spread: 1.4 * p, count: Math.round(3 * p), toward: origin, life: [0.35, 0.35], colors: [c1, c2], size: [0.18, 0.45 * p] });
    });
    mk.remove();
    const end = T.worldCenter(V());
    if (missed) end.addScaledVector(side, 1.8).addScaledVector(dir, 1.2).setY(gy(T) + 0.3);
    const ctrl = V().addVectors(origin, end).multiplyScalar(0.5); ctrl.y += 1.4;
    const pt = V();
    Sfx.whoosh(p, 0.4);
    goBack();
    await tween(0.42, k => {
      const e = ease.in(k) * 0.6 + k * 0.4;
      pt.copy(origin).multiplyScalar((1 - e) * (1 - e)).addScaledVector(ctrl, 2 * e * (1 - e)).addScaledVector(end, e * e);
      core.position.copy(pt); halo.position.copy(pt);
      halo.scale.setScalar(1.5 * p + Math.sin(Core.time * 40) * 0.1);
      emit({ pos: pt, count: Math.round(6 * p), spread: 0.12, speed: [0.2, 0.8], colors: [c1, c2], life: [0.25, 0.5], size: [0.6 * p, 0], drag: 2 });
    });
    removeObj(core); removeObj(halo);
    if (missed) {
      Sfx.miss(); dust(end, 14); sparkBurst(end, [c1], 14, 0.6);
      popText(T.worldTop(V()), 'MISS', 'miss');
      await wait(0.25); return;
    }
    ctx.onImpact && ctx.onImpact();
    Sfx.impact(ctx.type, p * 1.1);
    T.flash('white', 0.18);
    glow(end, c2, 3.4 * p, 0.3, { grow: 1.5 });
    glow(end, new THREE.Color('#ffffff'), 1.8 * p, 0.15);
    sparkBurst(end, [c1, c2], Math.round(70 * p), 1.2 * p);
    shockRing(end, c1, 0.5, 3.6 * p, 0.45, false);
    shockRing(T.group.position, c2, 0.6, 4 * p, 0.6, true);
    shake(0.3 * p, 0.32);
    knockback(T, dir, 0.55 * p);
    await wait(0.4);
  },

  // 3) SẤM SÉT LIÊN HOÀN ──────────────────────────────────
  async thunder(ctx) {
    const { attacker: A, target: T, missed } = ctx;
    const p = ctx.power || 1;
    const [c1, c2] = typeColors(ctx.type);
    const dir = dirFlat(A, T);
    const goBack = await stepForward(A, dir, 0.5);
    A.flash('glow', 0.5); A.squash.set(0.85, 1.2);
    const tp = T.group.position.clone();
    // mây đen tụ trên đầu địch
    const clouds = [];
    const cloudMat = new THREE.SpriteMaterial({ map: TEX.glow, color: '#2a2f3a', transparent: true, opacity: 0, depthWrite: false });
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Sprite(cloudMat.clone());
      s.position.set(tp.x + (Math.random() - 0.5) * 3 * p, tp.y + 6.5 + Math.random() * 0.8, tp.z + (Math.random() - 0.5) * 3 * p);
      s.renderOrder = 18; Core.scene.add(s); clouds.push(s);
    }
    const glowCloud = glow(V().set(tp.x, tp.y + 6.6, tp.z), c1, 0.1, 0, { opacity: 0.0 });
    Sfx.charge(ctx.type, p, 0.6);
    await tween(0.6, k => {
      clouds.forEach((s, i) => { s.scale.setScalar((2.6 + i * 0.3) * p * ease.out(k)); s.material.opacity = 0.85 * k; });
      glowCloud.scale.setScalar(4 * p * k); glowCloud.material.opacity = 0.5 * k * (0.6 + Math.random() * 0.4);
    });
    goBack();
    const n = 3 + Math.round(p * 1.6);
    for (let i = 0; i < n; i++) {
      const last = i === n - 1;
      const off = missed ? V().set((Math.random() - 0.5) * 5, 0, (Math.random() - 0.5) * 5).addScaledVector(V().set(-dir.z, 0, dir.x), 1.4)
        : V().set((Math.random() - 0.5) * 0.8, 0, (Math.random() - 0.5) * 0.8);
      const hit = V().copy(tp).add(off); hit.y = tp.y + (missed ? 0.1 : T.height * 0.5);
      bolt(V().set(hit.x + (Math.random() - 0.5) * 2, tp.y + 6.6, hit.z + (Math.random() - 0.5) * 2), hit, c1, p * (last ? 1.4 : 1));
      Sfx.thunder(p * (last ? 1.3 : 0.8));
      glow(hit, c2, (last ? 3.6 : 2.2) * p, 0.25, { grow: 1.5 });
      sparkBurst(hit, [c1, c2, new THREE.Color('#ffffff')], Math.round((last ? 60 : 26) * p), (last ? 1.3 : 0.8) * p);
      shockRing(V().copy(hit).setY(tp.y), c1, 0.3, (last ? 3.8 : 2.2) * p, 0.4, true);
      const fl = document.getElementById('lightning-flash');
      if (fl && last) { fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go'); }
      shake((last ? 0.4 : 0.16) * p, last ? 0.35 : 0.15);
      if (!missed) {
        T.flash('white', 0.1);
        if (last) { ctx.onImpact && ctx.onImpact(); knockback(T, dir, 0.35 * p); } else T.squash.set(1.15, 0.85);
      }
      await wait(last ? 0.35 : 0.16);
    }
    if (missed) { Sfx.miss(); popText(T.worldTop(V()), 'MISS', 'miss'); }
    await tween(0.4, k => clouds.forEach(s => { s.material.opacity = 0.85 * (1 - k); }));
    clouds.forEach(removeObj); removeObj(glowCloud);
  },

  // 4) LỐC XOÁY ───────────────────────────────────────────
  async tornado(ctx) {
    const { attacker: A, target: T, missed } = ctx;
    const p = ctx.power || 1;
    const [c1, c2] = typeColors(ctx.type);
    const dir = dirFlat(A, T);
    const side = V().set(-dir.z, 0, dir.x);
    const goBack = await stepForward(A, dir, 0.6);
    A.squash.set(1.15, 0.9);
    const base = T.group.position.clone();
    if (missed) base.addScaledVector(side, 2.4);
    const H = 5 * p;
    const layers = [];
    [[2.0, 0.35, c1, 0.75], [1.4, 0.2, c2, 0.6], [2.6, 0.5, new THREE.Color('#ffffff'), 0.25]].forEach(([rt, rb, col, op], i) => {
      const tex = stripeTex().clone(); tex.needsUpdate = true; tex.repeat.set(2 + i, 1);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rt * p, rb * p, H, 18, 1, true),
        new THREE.MeshBasicMaterial({ map: tex, color: col, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      m.position.set(base.x, base.y + H / 2, base.z); m.scale.set(0.01, 1, 0.01); m.renderOrder = 22;
      Core.scene.add(m); layers.push({ m, op, sp: 7 + i * 3 });
    });
    const spin = Core.onTick(dt => layers.forEach((l, i) => { l.m.rotation.y += dt * l.sp; l.m.material.map.offset.y -= dt * (0.6 + i * 0.3); }));
    Sfx.wind(1.6, p);
    goBack();
    // hình thành + cuốn địch lên
    await tween(0.9, (k, dt) => {
      const e = ease.out(k);
      layers.forEach(l => { l.m.scale.set(e, 0.3 + 0.7 * e, e); l.m.material.opacity = l.op * e; });
      for (let i = 0; i < Math.round(5 * p); i++) {
        const a = Math.random() * Math.PI * 2, y = Math.random() * H * e, r = (0.3 + y / H * 1.8) * p;
        emit({ pos: V().set(base.x + Math.cos(a) * r, base.y + y, base.z + Math.sin(a) * r), count: 1, dir: V().set(-Math.sin(a), 0.6, Math.cos(a)), cone: 0.1, speed: [3, 6], colors: [c1, c2, new THREE.Color('#ffffff')], life: [0.3, 0.6], size: [0.35 * p, 0], drag: 1 });
      }
      dust(V().set(base.x, base.y, base.z), 1);
      if (!missed) {
        T.body.position.y = ease.inOut(k) * 1.6 * p;
        T.body.position.x = Math.sin(Core.time * 18) * 0.15; T.body.position.z = Math.cos(Core.time * 18) * 0.15;
        T.squash.set(1 + Math.sin(Core.time * 30) * 0.1, 1 - Math.sin(Core.time * 30) * 0.1);
      }
    });
    if (!missed) {
      T.flash('white', 0.2);
      await wait(0.25);
      // quật xuống
      const y0 = T.body.position.y;
      await tween(0.16, k => { T.body.position.y = y0 * (1 - ease.in(k)); });
      T.body.position.set(0, 0, 0);
      ctx.onImpact && ctx.onImpact();
      Sfx.impact(ctx.type, p * 1.2);
      T.squash.set(1.35, 0.7);
      const hp = T.worldCenter(V());
      glow(hp, c2, 3.4 * p, 0.3, { grow: 1.5 });
      sparkBurst(hp, [c1, c2], Math.round(60 * p), 1.2 * p);
      dust(T.group.position, Math.round(24 * p));
      shockRing(T.group.position, c1, 0.5, 4.4 * p, 0.55, true);
      shake(0.42 * p, 0.38);
    } else {
      Sfx.miss(); popText(T.worldTop(V()), 'MISS', 'miss');
    }
    await tween(0.45, k => layers.forEach(l => { l.m.material.opacity = l.op * (1 - k); l.m.scale.y = 1 + k * 0.4; }));
    spin(); layers.forEach(l => { l.m.geometry.dispose(); l.m.material.map.dispose(); removeObj(l.m); });
  },

  // 5) ẤN TRẬN ─────────────────────────────────────────────
  async sigil(ctx) {
    const { attacker: A, target: T, missed } = ctx;
    const p = ctx.power || 1;
    const [c1, c2] = typeColors(ctx.type);
    const dir = dirFlat(A, T);
    const aura = marker(A.group.position, c1, 1.6 * p);
    Sfx.charge(ctx.type, p, 0.6);
    await tween(0.6, k => {
      A.body.position.y = Math.sin(Math.min(1, k * 1.4) * Math.PI / 2) * 0.7;
      emit({ pos: V().copy(A.group.position).setY(gy(A) + 0.2), spread: 0.9 * p, flatY: true, count: Math.round(3 * p), dir: V().set(0, 1, 0), cone: 0.1, speed: [2, 4], colors: [c1, c2], life: [0.4, 0.7], size: [0.4 * p, 0] });
    });
    A.flash('glow', 0.4);
    const tp = T.group.position.clone();
    const sig = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: TEX.sigil, color: c1, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sig.rotation.x = -Math.PI / 2; sig.position.set(tp.x, tp.y + 0.07, tp.z); sig.renderOrder = 19;
    Core.scene.add(sig);
    const R = Math.max(1.8, T.width * 1.2) * p;
    const spinOff = Core.onTick(dt => { sig.rotation.z += dt * 1.6; });
    Sfx.select();
    await tween(0.45, k => { const s = R * ease.back(k); sig.scale.set(s, s, s); sig.material.opacity = k; });
    emit({ pos: V().copy(tp).setY(tp.y + 0.1), spread: R * 0.8, flatY: true, count: Math.round(40 * p), dir: V().set(0, 1, 0), cone: 0.15, speed: [1, 3], colors: [c1, c2], life: [0.5, 0.9], size: [0.35 * p, 0] });
    const strikes = missed
      ? [V().set(1.6, 0, 0.6), V().set(-1.4, 0, 1.2), V().set(0.4, 0, -1.8)]
      : [V().set(0.5, 0, 0.3), V().set(-0.45, 0, -0.2), V().set(0, 0, 0)];
    for (let i = 0; i < 3; i++) {
      const last = i === 2;
      const at = V().copy(tp).add(strikes[i].clone().multiplyScalar(missed ? 1 : R * 0.35));
      const Hh = 9, w = (last ? 1.3 : 0.7) * p;
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(w, w * 0.6, Hh, 16, 1, true),
        new THREE.MeshBasicMaterial({ map: TEX.beam, color: last ? c2 : c1, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      beam.position.set(at.x, tp.y + Hh / 2, at.z); beam.renderOrder = 22;
      Core.scene.add(beam);
      const hit = V().copy(at).setY(tp.y + 0.4);
      Sfx.impact(ctx.type, p * (last ? 1.3 : 0.7));
      glow(hit, c2, (last ? 4 : 2.4) * p, 0.3, { grow: 1.4 });
      sparkBurst(hit, [c1, c2], Math.round((last ? 70 : 30) * p), (last ? 1.3 : 0.8) * p);
      shockRing(V().copy(at).setY(tp.y), c1, 0.4, (last ? 4.5 : 2.4) * p, 0.45, true);
      if (!missed) {
        T.flash('white', 0.12);
        if (last) { ctx.onImpact && ctx.onImpact(); knockback(T, dir, 0.4 * p); }
        else T.squash.set(1.2, 0.82);
      }
      shake((last ? 0.4 : 0.15) * p, last ? 0.4 : 0.15);
      tween(0.35, k => { beam.scale.set(1 - k, 1, 1 - k); beam.material.opacity = 1 - k * 0.5; })
        .then(() => { beam.geometry.dispose(); removeObj(beam); });
      await wait(last ? 0.35 : 0.2);
    }
    if (missed) { Sfx.miss(); popText(T.worldTop(V()), 'MISS', 'miss'); }
    aura.remove();
    const y0 = A.body.position.y;
    await tween(0.35, k => { A.body.position.y = y0 * (1 - ease.inOut(k)); sig.material.opacity = 1 - k; });
    spinOff(); sig.geometry.dispose(); removeObj(sig);
    A.body.position.set(0, 0, 0);
  },
};

/** Tia sét gấp khúc (ống mỏng lõi trắng + vỏ phát sáng màu hệ), tự tắt */
function bolt(from, to, color, p = 1) {
  const pts = [from.clone()];
  const n = 9;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    pts.push(V().lerpVectors(from, to, t).add(V().set((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.9)));
  }
  pts.push(to.clone());
  const path = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1);
  const core = new THREE.Mesh(new THREE.TubeGeometry(path, 40, 0.05 * p, 4), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false }));
  const outer = new THREE.Mesh(new THREE.TubeGeometry(path, 40, 0.2 * p, 5), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
  core.renderOrder = outer.renderOrder = 23;
  Core.scene.add(core, outer);
  tween(0.28, k => { const f = k < 0.5 ? (Math.random() > 0.3 ? 1 : 0.2) : 1 - (k - 0.5) * 2; core.material.opacity = f; outer.material.opacity = 0.6 * f; })
    .then(() => { [core, outer].forEach(m => { m.geometry.dispose(); removeObj(m); }); });
}

// ───────────────────────── Đăng ký chiêu riêng theo hệ ─────────────────────────
/**
 * Chiêu riêng từng hệ nằm trong các "gói chiêu" (file riêng), mỗi gói đăng ký chiêu cho nhiều hệ:
 *     import { registerSkill, emit, glow, tween, wait, FXU } from './3d-skill.js';
 *     registerSkill('fire_light', { name: 'Tàn Lửa', short: 'Hệ Lửa · nhẹ', type: 'fire', tier: 'light' }, async (ctx) => { ... });
 * Gói hiện có:  3d-skill-light.js — chiêu NHẸ của 18 hệ.
 * Thêm 3d-skill-medium.js / 3d-skill-heavy.js / 3d-skill-mega.js vào thư mục là tự dùng (danh sách ở 3d-data-skills.js).
 */
export { SKILL_FILES as SKILL_PACKS } from './3d-data-skills.js';
import { SKILL_FILES, SKILL_EN, TIER_LABEL } from './3d-data-skills.js';
import { markColors, fxMark, setFxMark, patTex, sigilTex } from './3d-mark.js';
export const TYPE_SKILLS = {};          // type → [{id,name,short,tier,icon}]
export function registerSkill(id, meta, fn) {
  SKILLS[id] = fn;
  const e = SKILL_EN[id];
  if (e) meta = { ...meta, name: e[0], vi: e[1], short: `${e[1]} · ${TIER_LABEL[meta.tier] || 'nhẹ'}` };
  SKILL_VI[id] = meta.vi || '';
  SKILL_SAY[id] = meta.vi ? meta.name : '';
  const t = meta.type || 'normal';
  const list = (TYPE_SKILLS[t] = TYPE_SKILLS[t] || []);
  if (!list.some(k => k.id === id)) list.push({ id, ...meta });
  SKILL_NAMES[id] = (meta.name || id).toUpperCase();
}
/** Hạng của 1 chiêu ('light' nếu là chiêu chung / không rõ) */
export function skillTier(id) {
  for (const list of Object.values(TYPE_SKILLS)) { const k = list.find(x => x.id === id); if (k) return k.tier || 'light'; }
  const m = /_(light|medium|heavy|mega)$/.exec(id || ''); return m ? m[1] : 'light';
}
let _packsP = null;
function loadPacks() {
  // gói nào chưa có (VD chưa làm chiêu mega) thì bỏ qua, không báo lỗi
  if (!_packsP) _packsP = Promise.all(SKILL_FILES.map(f => import(f).catch(() => null)));
  return _packsP;
}
/** Danh sách chiêu riêng của 1 hệ (tải các gói chiêu ở lần gọi đầu) */
export async function loadTypeSkills(type) {
  await loadPacks();
  return TYPE_SKILLS[type] || TYPE_SKILLS.normal || [];
}

/** Bộ công cụ cho các gói chiêu (không cần sửa file này khi thêm chiêu) */
export const FXU = { ease, stepForward, knockback, dirFlat, removeObj, canvasTex, additive, bolt, stripeTex, textures: () => textures(), sigil: () => sigilTex(fxMark()?.sig) || textures().sigil, mark: () => fxMark() };

/** Chạy 1 chiêu theo tên. Trả Promise khi hiệu ứng xong. */
/** Đọc tên chiêu tiếng Anh. 2 chiêu ra sát nhau (đánh nhanh) thì đọc nối tiếp, không cắt nhau. */
let lastSay = 0;
function sayName(id) {
  const t = SKILL_SAY[id]; if (!t) return;
  const now = performance.now(), queue = now - lastSay < 1200; lastSay = now;
  import('./3d-ui-actions.js').then(m => m.speakEn(t + '!', { queue, rate: 0.95 })).catch(() => {});
}
/** 11/12: 2 con đang có "hoạt động lúc chờ" (3d-battle-life.js) → đánh dấu bận trong lúc ra chiêu (không nghịch giữa chiêu),
 *  xong chiêu báo lại để con đánh ăn mừng / con bị đánh kêu đau / đánh hụt thì ngã dập mặt. Không đổi gì về luật. */
export function playSkill(name, ctx) {
  const A = ctx && ctx.attacker, T = ctx && ctx.target, life = (A && A._life) || (T && T._life);
  if (!life) return playSkill0(name, ctx);
  const mark = (u, d) => { if (u && u !== window) u._busy = Math.max(0, (u._busy || 0) + d); };
  mark(A, 1); if (T !== A) mark(T, 1);
  let once = false;
  const done = () => { if (once) return; once = true; mark(A, -1); if (T !== A) mark(T, -1); try { life.react(A, T, !!ctx.missed); } catch (e) { /* */ } };
  let r; try { r = playSkill0(name, ctx); } catch (e) { done(); throw e; }
  return Promise.resolve(r).then((v) => { done(); return v; }, (e) => { done(); throw e; });
}
function playSkill0(name, ctx) {
  // 10/12: chiêu CÂY MỚI (tr_<hệ>_<ô>_<hạng>) → bộ máy mới 3d-tree-battle.js (nhịp riêng, không dùng bảng làm chậm cũ)
  if (/^tr_[a-z]+_[a-z]+_(light|medium|heavy|mega)$/.test(name || '')) {
    ++FXT.tok; FXT.on = false; setFxMark(null);
    return import('./3d-tree-battle.js').then(m => m.playTree(name, ctx), e => {
      console.error('[tree skill]', name, e);
      if (!ctx.missed && ctx.onImpact) ctx.onImpact();   // không tải được file chiêu → vẫn trừ máu đúng luật
    });
  }
  const fn = SKILLS[name] || SKILLS.tackle;
  sayName(SKILLS[name] ? name : 'tackle');
  let hit = false;
  const onImpact = ctx.onImpact;
  // nhịp chiêu: đánh nhanh (ctx.fast) giữ tốc độ gốc
  const tok = ++FXT.tok;
  setFxMark(ctx.mark || null);   // 03/12: dấu ấn chiêu của con đang ra đòn
  Object.assign(FXT, { on: !ctx.fast, t: 0, hit: -1, after: 0, c: ctx.fast ? null : timingFor(name) });
  ctx.onImpact = () => { if (hit) return; hit = true; if (FXT.tok === tok) { FXT.hit = FXT.t; FXT.after = 0; } onImpact && onImpact(); };
  const end = () => { if (FXT.tok === tok) { FXT.on = false; setFxMark(null); } };
  return fn(ctx).then(r => { end(); return r; }, e => { end(); console.error('[3D skill]', e); if (!ctx.missed) ctx.onImpact(); });
}

// Chiêu cận chiến (02/12) thay 5 chiêu chung — nạp sau để tránh vòng import
import('./3d-skill-melee.js').catch(e => console.error('[melee]', e));
