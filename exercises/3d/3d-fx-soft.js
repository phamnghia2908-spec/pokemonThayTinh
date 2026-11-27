/**
 * 3d-fx-soft.js — "ĐỐM LỬA MỀM" (bản 6): nâng cấp hạt của bản gốc (bản 1).
 *
 * Giữ nguyên cách làm của bản 1 (hạt sáng mềm bay/chồng lớp + quầng sáng + vòng xung kích), chỉ thay
 * CHẤM TRÒN bằng các ĐỐM LỬA MỀM: mảng lửa nhỏ hình lượn sóng, mép nhoè (không có cạnh), trong mờ,
 * có vệt sáng bên trong, đôi khi có lỗ thủng / tách 2 nhánh — học theo khối lửa trên người Rayquaza trong PMEX.
 *  - 64 hình khác nhau, vẽ lại mỗi lần ra chiêu (SOFT.reroll) → không lần nào giống lần nào.
 *  - Đốm luôn đứng gần thẳng (nghiêng nhẹ theo hướng bay), hơi kéo dài khi bốc nhanh.
 *  - 2 lớp: hoà trộn thường (giữ màu đỏ cam rõ trên nền sáng) + cộng sáng (phát sáng ở lõi).
 * API giống emit() của bản 1: softEmit({ pos, count, spread, speed, dir, cone, up, toward, colors, life, size, gravity, drag, add, hot, turb, lean }).
 */
import { THREE, Core } from './3d-core.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ── nhiễu mịn để uốn mép ──
function makeNoise() {
  const P = new Uint8Array(512), p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  const G = Array.from({ length: 256 }, () => Math.random());
  const f = t => t * t * (3 - 2 * t), v = (x, y) => G[P[(P[x & 255] + y) & 255]];
  const n2 = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), u = f(x - xi), w = f(y - yi); const a = v(xi, yi), b = v(xi + 1, yi), c = v(xi, yi + 1), d = v(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w; };
  return (x, y) => n2(x, y) * 0.55 + n2(x * 2.1, y * 2.1) * 0.3 + n2(x * 4.3, y * 4.3) * 0.15;
}

// ═════════════════════════ ATLAS 8×8 ĐỐM LỬA MỀM ═════════════════════════
const CELL = 96, GRID = 8, SIZE = CELL * GRID;
let atlasT = null;
/**
 * 1 đốm lửa: thân giọt nước dựng đứng, mép uốn theo nhiễu (lượn sóng), độ đục giảm MỀM ra mép,
 * vệt sáng chạy dọc giữa-dưới, có thể tách 2 ngọn, có thể thủng lỗ. Trả [sáng 0..1, đục 0..1].
 */
function wispParams() {
  return { sd: rnd(0, 99), w: rnd(0.28, 0.5), lean: rnd(-0.25, 0.25), fork: Math.random() < 0.35 ? rnd(0.15, 0.3) : 0, hole: Math.random() < 0.3,
    wav: rnd(0.25, 0.55), top: rnd(0.75, 0.98), soft: rnd(0.35, 0.55), streak: rnd(0.6, 1) };
}
function wisp(x, y, P, N) {
  const t = (y + 0.9) / (P.top + 0.9);                     // 0 đáy → 1 ngọn
  if (t < 0 || t > 1.15) return [0, 0];
  const n = N(x * 2.4 + P.sd, y * 2 - P.sd * 0.3);
  const n2 = N(x * 5 + P.sd * 2, y * 4 + P.sd);
  let cx = P.lean * t * t + (n - 0.5) * P.wav * t;          // thân uốn lượn
  let width = P.w * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08)), 0.7) * (1.05 - t * 0.6);
  let dx = Math.abs(x - cx);
  if (P.fork && t > 0.45) {                                  // tách 2 ngọn
    const off = P.fork * (t - 0.45) * 1.6;
    dx = Math.min(Math.abs(x - cx - off), Math.abs(x - cx + off)); width *= 0.75;
  }
  const d = dx / Math.max(0.02, width) + (n2 - 0.5) * 0.45;     // mép gợn
  let a = smooth(1.05, 1.05 - P.soft * 1.6, d) * smooth(1.12, 0.7, t) * smooth(-0.02, 0.12, t);
  if (P.hole) { const hd = Math.hypot((x - cx) / (width * 0.45), (t - 0.5) / 0.14); a *= smooth(0.6, 1.2, hd + (n2 - 0.5) * 0.6); }
  a *= 0.55 + 0.45 * n;                                      // độ đục không đều (trong mờ)
  const core = smooth(0.85, 0.0, d) * (1 - t * 0.7);
  const br = Math.min(1, core * P.streak + (n2 - 0.4) * 0.35);
  return [br, a];
}
function drawAtlas() {
  const cv = atlasT.image, g = cv.getContext('2d');
  const img = g.createImageData(SIZE, SIZE), dd = img.data;
  const N = makeNoise();
  for (let c = 0; c < GRID * GRID; c++) {
    const P = wispParams(), ox = (c % GRID) * CELL, oy = Math.floor(c / GRID) * CELL;
    for (let j = 0; j < CELL; j++) for (let i = 0; i < CELL; i++) {
      const x = (i + 0.5) / CELL * 2 - 1, y = 1 - (j + 0.5) / CELL * 2;
      const [b, a] = wisp(x, y, P, N);
      const k = ((oy + j) * SIZE + ox + i) * 4;
      dd[k] = dd[k + 1] = dd[k + 2] = Math.round(Math.max(0, b) * 255); dd[k + 3] = Math.round(Math.max(0, Math.min(1, a)) * 255);
    }
  }
  g.putImageData(img, 0, 0);
  atlasT.needsUpdate = true;
}
function atlas() {
  if (atlasT) return atlasT;
  const cv = document.createElement('canvas'); cv.width = cv.height = SIZE;
  atlasT = new THREE.CanvasTexture(cv);
  atlasT.colorSpace = THREE.NoColorSpace; atlasT.generateMipmaps = true; atlasT.minFilter = THREE.LinearMipmapLinearFilter;
  drawAtlas();
  return atlasT;
}
/** Vẽ lại 64 đốm (gọi đầu chiêu; ~20–40 ms) */
export function reroll() { if (atlasT) drawAtlas(); }

// ═════════════════════════ 2 LỚP HẠT ═════════════════════════
const POOLS = {};
function makePool(add) {
  const cap = add ? 1400 : 1000, f = n => new Float32Array(cap * n);
  const P = { cap, next: 0, pos: f(3), vel: f(3), col: f(3), size: f(1), rot: f(1), frame: f(1), alpha: f(1), hot: f(1), sq: f(1),
    life: f(1), max: f(1), s0: f(1), s1: f(1), grav: f(1), drag: f(1), turb: f(1), lean: f(1), seed: f(1), peak: f(1) };
  const geo = new THREE.BufferGeometry();
  const at = (n, a, k) => geo.setAttribute(n, new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage));
  at('position', P.pos, 3); at('color', P.col, 3); at('aSize', P.size, 1); at('aRot', P.rot, 1); at('aFrame', P.frame, 1);
  at('aAlpha', P.alpha, 1); at('aHot', P.hot, 1); at('aSq', P.sq, 1);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  P.geo = geo;
  P.mat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: atlas() }, uScale: { value: 300 } },
    vertexShader: `
      attribute vec3 color; attribute float aSize, aRot, aFrame, aAlpha, aHot, aSq;
      varying vec3 vCol; varying float vRot, vFrame, vA, vHot, vSq;
      uniform float uScale;
      void main() {
        vCol = color; vRot = aRot; vFrame = aFrame; vA = aAlpha; vHot = aHot; vSq = aSq;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aAlpha <= 0.0 ? 0.0 : min(aSize * uScale / -mv.z, 800.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D uMap;
      varying vec3 vCol; varying float vRot, vFrame, vA, vHot, vSq;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float c = cos(vRot), s = sin(vRot);
        p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
        p.x /= vSq; p += 0.5;
        if (p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0) discard;
        float fx = mod(vFrame, ${GRID}.0), fy = floor(vFrame / ${GRID}.0);
        vec4 t = texture2D(uMap, (vec2(fx, ${GRID}.0 - 1.0 - fy) + vec2(p.x, 1.0 - p.y)) / ${GRID}.0);
        float a = t.a * vA;
        if (a < 0.01) discard;
        // thân màu lửa, vệt sáng bên trong ngả vàng trắng (giống lõi trắng của hạt bản 1)
        vec3 col = mix(vCol, vec3(1.0, 0.95, 0.78), clamp(t.r * vHot, 0.0, 1.0));
        gl_FragColor = vec4(col, a);
      }`,
    transparent: true, depthWrite: false,
    blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  P.points = new THREE.Points(geo, P.mat);
  P.points.frustumCulled = false; P.points.renderOrder = add ? 26 : 23;
  Core.scene.add(P.points);
  return P;
}
const pool = add => POOLS[add ? 'a' : 'n'] || (POOLS[add ? 'a' : 'n'] = makePool(add));
const _c = new THREE.Color(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
function update(dt) {
  const sc = Core.renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(Core.camera.fov / 2)));
  const T = Core.time || 0;
  for (const key in POOLS) {
    const P = POOLS[key];
    P.mat.uniforms.uScale.value = sc;
    for (let i = 0; i < P.cap; i++) {
      if (P.life[i] <= 0) { if (P.alpha[i]) { P.alpha[i] = 0; } continue; }
      P.life[i] -= dt;
      const k = 1 - Math.max(0, P.life[i]) / P.max[i], i3 = i * 3, dr = Math.max(0, 1 - P.drag[i] * dt);
      let vx = P.vel[i3] * dr, vy = P.vel[i3 + 1] * dr - P.grav[i] * dt, vz = P.vel[i3 + 2] * dr;
      if (P.turb[i]) { const sd = P.seed[i]; vx += Math.sin(P.pos[i3 + 1] * 1.6 + T * 2.4 + sd) * P.turb[i] * dt; vz += Math.cos(P.pos[i3] * 1.4 + T * 2 + sd) * P.turb[i] * dt; }
      P.vel[i3] = vx; P.vel[i3 + 1] = vy; P.vel[i3 + 2] = vz;
      P.pos[i3] += vx * dt; P.pos[i3 + 1] += vy * dt; P.pos[i3 + 2] += vz * dt;
      // to dần rồi co lại cuối đời; mờ vào nhanh, tan chậm
      const g = 1 - Math.pow(1 - Math.min(1, k * 1.8), 2);
      P.size[i] = (P.s0[i] + (P.s1[i] - P.s0[i]) * g) * (1 - 0.35 * k * k);
      P.alpha[i] = P.peak[i] * Math.min(1, k * 7) * (k > 0.5 ? 1 - (k - 0.5) / 0.5 : 1);
      // nghiêng nhẹ theo hướng bay trên màn hình, luôn gần thẳng đứng
      _a.set(P.pos[i3], P.pos[i3 + 1], P.pos[i3 + 2]).project(Core.camera);
      _b.set(P.pos[i3] + vx * 0.05, P.pos[i3 + 1] + vy * 0.05, P.pos[i3 + 2] + vz * 0.05).project(Core.camera);
      const ax = (_b.x - _a.x) * Core.W, ay = (_b.y - _a.y) * Core.H, sp2 = ax * ax + ay * ay;
      const want = sp2 > 1e-7 ? Math.max(-1.1, Math.min(1.1, Math.atan2(ax, Math.max(ay, Math.abs(ax) * 0.25)))) * P.lean[i] : 0;
      P.rot[i] += (want + Math.sin(T * 6 + P.seed[i]) * 0.08 - P.rot[i]) * Math.min(1, dt * 10);
      P.sq[i] = 1 - Math.min(0.3, Math.sqrt(sp2) * 0.004) * P.lean[i];      // bay nhanh → mảnh và dài hơn
    }
    const at = P.geo.attributes;
    at.position.needsUpdate = at.aSize.needsUpdate = at.aRot.needsUpdate = at.aAlpha.needsUpdate = at.aSq.needsUpdate = true;
    if (P.dirty) { at.color.needsUpdate = at.aFrame.needsUpdate = at.aHot.needsUpdate = true; P.dirty = false; }
  }
}
/**
 * Thả đốm lửa mềm — tham số giống emit() bản 1, thêm:
 *  add (true: cộng sáng, false: màu thật), hot (0..1.5: độ sáng vệt trong), turb (rối), lean (0..1: mức nghiêng theo hướng bay), peak (độ đục)
 */
export function softEmit(o) {
  const P = pool(o.add !== false);
  const n = Math.floor((o.count || 8) * Math.min(1, Core.fxK ?? 1) + Math.random());
  const cols = o.colors || [new THREE.Color('#ff8a2a')];
  for (let c = 0; c < n; c++) {
    const i = P.next; P.next = (P.next + 1) % P.cap;
    const i3 = i * 3, sp = o.spread || 0;
    P.pos[i3] = o.pos.x + rnd(-1, 1) * sp; P.pos[i3 + 1] = o.pos.y + rnd(-1, 1) * sp; P.pos[i3 + 2] = o.pos.z + rnd(-1, 1) * sp;
    let vx = rnd(-1, 1), vy = rnd(-1, 1), vz = rnd(-1, 1), l = Math.hypot(vx, vy, vz) || 1; vx /= l; vy /= l; vz /= l;
    if (o.dir) { const cn = o.cone ?? 0.4; vx = o.dir.x + vx * cn; vy = o.dir.y + vy * cn; vz = o.dir.z + vz * cn; l = Math.hypot(vx, vy, vz) || 1; vx /= l; vy /= l; vz /= l; }
    const spd = o.speed ? rnd(o.speed[0], o.speed[1]) : 1.5, life = o.life ? rnd(o.life[0], o.life[1]) : 0.6;
    P.vel[i3] = vx * spd; P.vel[i3 + 1] = vy * spd + (o.up || 0); P.vel[i3 + 2] = vz * spd;
    if (o.toward) { P.vel[i3] = (o.toward.x - P.pos[i3]) / life; P.vel[i3 + 1] = (o.toward.y - P.pos[i3 + 1]) / life; P.vel[i3 + 2] = (o.toward.z - P.pos[i3 + 2]) / life; }
    P.life[i] = life; P.max[i] = life;
    const v = rnd(0.8, 1.2);
    P.s0[i] = (o.size ? o.size[0] : 0.6) * v; P.s1[i] = (o.size ? o.size[1] : 1) * v; P.size[i] = P.s0[i];
    P.grav[i] = o.toward ? 0 : (o.gravity || 0); P.drag[i] = o.toward ? 0 : (o.drag || 0); P.turb[i] = o.toward ? 0 : (o.turb ?? 2);
    P.lean[i] = o.lean ?? 0.6; P.seed[i] = rnd(0, 100); P.peak[i] = o.peak ?? 1;
    P.rot[i] = rnd(-0.15, 0.15); P.sq[i] = 1;
    P.frame[i] = (Math.random() * 64) | 0; P.hot[i] = o.hot ?? 0.8;
    _c.copy(cols[(Math.random() * cols.length) | 0]);
    P.col[i3] = _c.r; P.col[i3 + 1] = _c.g; P.col[i3 + 2] = _c.b;
    P.alpha[i] = 0;
  }
  P.dirty = true;
}

let started = false;
export function initSoft() {
  if (started) return;
  if (!Core.scene || !Core.renderer) { setTimeout(initSoft, 50); return; }
  started = true;
  atlas(); pool(true); pool(false);
  Core.onTick(update);
}
export const SOFT = { initSoft, reroll, softEmit };
