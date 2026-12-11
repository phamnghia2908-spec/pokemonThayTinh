/**
 * 3d-tree-status.js — HIỆU ỨNG BÁM LÊN POKÉMON SAU KHI TRÚNG CHIÊU, theo HỆ và theo HẠNG chiêu (bản thử k1, 09/12).
 *
 * Thầy chốt 09/12: chỉ là HÌNH ẢNH (không đổi luật trận). Mega = đủ 100% các phần; chiêu càng nhẹ thì càng ít,
 * càng nhạt, càng nhanh (Nhẹ chỉ "hơi hơi" rồi hết) → nhìn là biết đòn nặng hay nhẹ.
 *
 * Khác bản cũ (3d-fx-kit.js status(): nháy 1 lớp màu phủ cả hình + vài hạt bay quanh):
 *  • LỚP DA (skin): vá shader của chính ảnh Pokémon (SpriteMaterial của PkmSprite) để hiệu ứng BÁM THEO ĐÚNG HÌNH:
 *    loang từ chỗ trúng, bò từ chân lên, phủ từ đầu xuống, loang từng mảng, dải bóng quét qua, viền sáng trong / ngoài
 *    theo đường viền ảnh, âm bản (điện), gợn sóng (gió, niệm lực), hình lệch theo vết chém (thép).
 *    Hiệu ứng vẽ theo LƯỚI ĐIỂM ẢNH của sprite (cùng kiểu pixel), không phải lớp màu mịn đè lên.
 *  • HẠT dùng đúng bộ hoạ tiết 18 hệ đã duyệt (3d-tree-*.js: lửa liếm, giọt nước, sương, tia điện, dây leo, bọt độc…),
 *    đặt lên đúng mép / trong thân hình (đọc độ trong suốt của ảnh).
 *  • 3 NHỊP: bám vào → giữ (Pokémon có cử động riêng: run, lảo đảo, giật, bị nhấc…) → rũ ra (giũ, vỡ, bong, rút).
 *
 * Dùng:  await preloadStatus();  …  applyStatus(T, 'fire', 4, { A })   // tier 1 Nhẹ · 2 Vừa · 3 Nặng · 4 Mega
 * File riêng, chưa ghép vào game. Chỉ dùng: 3d-core.js (THREE, Core, shake), 3d-tree-fx.js + 18 file hoạ tiết hệ.
 */
import { timeScale } from './3d-tree-timing.js';
import { THREE, Core, shake } from './3d-core.js';
import { createTreeFX } from './3d-tree-fx.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = {
  out: (q) => 1 - (1 - q) ** 3, in: (q) => q * q * q,
  inOut: (q) => (q < 0.5 ? 4 * q * q * q : 1 - (-2 * q + 2) ** 3 / 2),
  back: (q) => 1 + 2.7 * (q - 1) ** 3 + 1.7 * (q - 1) ** 2,
};

/** 4 hạng chiêu: L = độ mạnh (phủ bao nhiêu, bao nhiêu hạt), D = hệ số thời gian */
export const TIERS = [
  { k: 1, key: 'light', vn: 'Nhẹ', L: 0.3, D: 0.55 },
  { k: 2, key: 'medium', vn: 'Vừa', L: 0.55, D: 0.75 },
  { k: 3, key: 'heavy', vn: 'Nặng', L: 0.8, D: 0.92 },
  { k: 4, key: 'mega', vn: 'Mega', L: 1.0, D: 1.15 },
];

// ═════════════ 1. BỘ HOẠ TIẾT 18 HỆ (tải khi cần) ═════════════
const MODS = {
  fire: ['./3d-tree-fire.js', 'FIRE_TYPE', 'fireKit'], water: ['./3d-tree-water.js', 'WATER_TYPE', 'waterKit'],
  ice: ['./3d-tree-ice.js', 'ICE_TYPE', 'iceKit'], electric: ['./3d-tree-electric.js', 'ELEC_TYPE', 'elecKit'],
  grass: ['./3d-tree-grass.js', 'GRASS_TYPE', 'grassKit'], poison: ['./3d-tree-poison.js', 'POISON_TYPE', 'poisonKit'],
  ground: ['./3d-tree-ground.js', 'GROUND_TYPE', 'groundKit'], flying: ['./3d-tree-flying.js', 'FLYING_TYPE', 'flyingKit'],
  psychic: ['./3d-tree-psychic.js', 'PSYCHIC_TYPE', 'psychicKit'], fighting: ['./3d-tree-fighting.js', 'FIGHTING_TYPE', 'fightingKit'],
  ghost: ['./3d-tree-ghost.js', 'GHOST_TYPE', 'ghostKit'], dragon: ['./3d-tree-dragon.js', 'DRAGON_TYPE', 'dragonKit'],
  dark: ['./3d-tree-dark.js', 'DARK_TYPE', 'darkKit'], steel: ['./3d-tree-steel.js', 'STEEL_TYPE', 'steelKit'],
  rock: ['./3d-tree-rock.js', 'ROCK_TYPE', 'rockKit'], bug: ['./3d-tree-bug.js', 'BUG_TYPE', 'bugKit'],
  fairy: ['./3d-tree-fairy.js', 'FAIRY_TYPE', 'fairyKit'], normal: ['./3d-tree-normal.js', 'NORMAL_TYPE', 'normalKit'],
};
const SETS = {}, READY = {};
/** tạo bộ vẽ của 1 hệ (1 lần): atlas + dải màu + kit hàm hoạ tiết. Bỏ đèn hắt của bộ (đỡ phải dịch lại shader cả cảnh). */
export function loadSet(key) {
  if (SETS[key]) return SETS[key];
  return SETS[key] = (async () => {
    const [path, tn, kn] = MODS[key];
    const m = await import(path);
    const T = m[tn];
    const E = createTreeFX(THREE, { scene: Core.scene, camera: Core.camera, onTick: (fn) => Core.onTick((dt) => fn(dt * timeScale())), ...T.fx });   // 10/12: đồng hồ nhịp chung (khựng / chậm)
    if (E.lightObj && E.lightObj.parent) E.lightObj.parent.remove(E.lightObj);
    for (const [n, st] of Object.entries(T.ramps)) E.ramp(n, st);
    E.setAtlas(T.shapes(E));
    const K = m[kn](THREE, E);
    return READY[key] = { E, K, T };
  })();
}
export function preloadStatus(keys = Object.keys(MODS)) { return Promise.all(keys.map(loadSet)); }

// ═════════════ 2. LỚP DA: vá shader ảnh Pokémon ═════════════
const KIND = { radial: 0, up: 1, down: 2, blotch: 3, whole: 4, bandY: 5, bandX: 6 };
const MODE = { mix: 0, mul: 1, add: 2, tint: 3 };
const SKIN_HEAD = /* glsl */`
varying vec2 vLoc;
uniform mat3 mapTransform;
uniform vec4 uBox; uniform vec2 uPix; uniform float uTime;
uniform vec4 uAP; uniform vec4 uAM; uniform vec3 uACol; uniform vec4 uAEdge;
uniform vec4 uBP; uniform vec4 uBM; uniform vec3 uBCol; uniform vec4 uBEdge;
uniform vec4 uRim; uniform vec4 uRimP; uniform vec3 uRimO;
uniform vec4 uFx; uniform vec4 uWave; uniform vec4 uSlice; uniform vec2 uSliceC;
float sk_h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float sk_n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(sk_h(i), sk_h(i + vec2(1.0, 0.0)), f.x), mix(sk_h(i + vec2(0.0, 1.0)), sk_h(i + vec2(1.0, 1.0)), f.x), f.y); }
float sk_f(vec2 p) { return sk_n(p) * 0.58 + sk_n(p * 2.07 + vec2(7.1, 3.3)) * 0.29 + sk_n(p * 4.3 + vec2(1.7, 9.2)) * 0.13; }
// P = (kiểu trộn, độ đậm, cỡ nhiễu, độ nhiễu mép) · M = (kiểu phủ, tiến độ, tâm x / bề rộng dải, tâm y)
float sk_mask(vec4 P, vec4 M, vec2 b, out float edge) {
  float k = M.x, n = sk_f(b * P.z + vec2(3.1, 1.7)) - 0.5, m;
  if (k < 0.5) m = M.y * 1.45 - length(b - M.zw) + n * P.w;
  else if (k < 1.5) m = M.y * 1.2 - b.y + n * P.w;
  else if (k < 2.5) m = M.y * 1.2 - (1.0 - b.y) + n * P.w;
  else if (k < 3.5) m = sk_f(b * P.z + vec2(11.3, 4.7)) - (1.0 - M.y) + n * P.w * 0.3;
  else if (k < 4.5) m = M.y - 0.5 + n * P.w;
  else if (k < 5.5) m = M.z - abs(b.y - M.y) + n * P.w;
  else m = M.z - abs(b.x - M.y) + n * P.w;
  edge = (1.0 - smoothstep(0.0, 0.07, abs(m))) * step(0.001, M.y + M.z);
  return smoothstep(-0.03, 0.03, m);
}
vec3 sk_apply(vec3 c, float lum, vec4 P, vec3 col, float m, vec2 b) {
  float a = m * P.y, nn = sk_f(b * 13.0 + vec2(5.0, 2.0));
  if (P.x < 0.5) return mix(c, col, a * (0.85 + 0.3 * nn));
  else if (P.x < 1.5) return c * mix(vec3(1.0), col, clamp(a * (0.45 + 1.0 * nn), 0.0, 1.0));
  else if (P.x < 2.5) return c + col * a;
  return mix(c, col * (0.3 + 1.15 * lum), clamp(a * (0.7 + 0.55 * nn), 0.0, 1.0));
}
`;
const SKIN_MAP = /* glsl */`
#ifdef USE_MAP
  vec2 lq = vLoc;
  if (uWave.x > 0.0) { float rq = (floor(lq.y * uPix.y) + 0.5) / uPix.y; lq.x += sin(rq * uWave.y + uTime * uWave.z) * uWave.x * (0.4 + 0.6 * rq); }
  vec2 sn = uSlice.xy;
  if (uSlice.z != 0.0 && dot(vLoc - uSliceC, sn) > 0.0) lq -= vec2(-sn.y, sn.x) * uSlice.z;
  float inF = step(0.0, lq.x) * step(lq.x, 1.0) * step(0.0, lq.y) * step(lq.y, 1.0);
  vec2 muv = (mapTransform * vec3(clamp(lq, 0.0005, 0.9995), 1.0)).xy;
  vec4 tx = texture2D(map, muv); tx.a *= inF;
  vec4 bx = uBox; if (mapTransform[0][0] < 0.0) bx.xz = vec2(1.0 - uBox.z, 1.0 - uBox.x);
  vec2 pq = (floor(lq * uPix) + 0.5) / uPix;
  vec2 bq = (pq - bx.xy) / max(vec2(0.001), bx.zw - bx.xy);
  vec3 c = tx.rgb; float lum = dot(c, vec3(0.299, 0.587, 0.114)), eA = 0.0, eB = 0.0;
  if (uAP.y > 0.0) { float m = sk_mask(uAP, uAM, bq, eA); c = sk_apply(c, lum, uAP, uACol, m, bq); c += uAEdge.rgb * eA * uAEdge.a; }
  if (uBP.y > 0.0) { float m = sk_mask(uBP, uBM, bq, eB); c = sk_apply(c, lum, uBP, uBCol, m, bq); c += uBEdge.rgb * eB * uBEdge.a; }
  if (uFx.z > 0.0) {   // nước: vệt bóng chảy dọc + chấm long lanh
    float g = exp(-pow((bq.y - uFx.w) / 0.08, 2.0)) * step(0.42, sk_n(vec2(bq.x * 9.0, bq.y * 1.5 + uTime * 0.8)));
    g += 0.45 * step(0.86, sk_n(bq * 15.0 + vec2(0.0, uTime * 2.5)));
    c += vec3(0.8, 0.92, 1.0) * g * uFx.z;
  }
  if (uFx.y > 0.0) c = mix(c, vec3(lum), uFx.y);
  if (uFx.x > 0.0) c = mix(c, vec3(1.0) - c * vec3(0.85, 0.85, 1.0), uFx.x);
  if (uRim.a > 0.0 || uRimP.y > 0.0) {   // viền theo đường viền ảnh (trong / ngoài)
    vec2 o = vec2(mapTransform[0][0], mapTransform[1][1]) / uPix * uRimP.z;
    float a1 = texture2D(map, muv + vec2(o.x, 0.0)).a, a2 = texture2D(map, muv - vec2(o.x, 0.0)).a;
    float a3 = texture2D(map, muv + vec2(0.0, o.y)).a, a4 = texture2D(map, muv - vec2(0.0, o.y)).a;
    float mn = min(min(a1, a2), min(a3, a4)), mx = max(max(a1, a2), max(a3, a4));
    float fl = mix(1.0, step(0.45, sk_n(bq * 16.0 + vec2(uTime * 11.0, -uTime * 17.0))), uRimP.x);
    float inner = step(0.5, tx.a) * (1.0 - step(0.5, mn));
    c = mix(c, uRim.rgb, clamp(inner * uRim.a * fl, 0.0, 1.0));
    if (uRimP.y > 0.0 && tx.a < 0.5 && mx > 0.5 && inF > 0.0 && fl > 0.5) { c = uRimO; tx.a = 1.0; }
  }
  if (uSlice.w > 0.0) { float d = abs(dot(vLoc - uSliceC, sn)); c += vec3(1.0, 0.97, 0.88) * (1.0 - smoothstep(0.004, 0.02, d)) * uSlice.w * step(0.5, tx.a); }
  diffuseColor *= vec4(c, tx.a);
#endif
`;
const _ax = { r: V(), u: V(), f: V() };
function camAx() {
  const m = Core.camera.matrixWorld;
  _ax.r.setFromMatrixColumn(m, 0).normalize(); _ax.u.setFromMatrixColumn(m, 1).normalize(); _ax.f.setFromMatrixColumn(m, 2).normalize();
  return _ax;
}
/** khung thân (bbox) trong toạ độ ô ảnh 0..1 (y lên), theo phía MÀN HÌNH (đã tính lật) */
function boxOf(u) {
  const a = u.cur(); if (!a) return [0, 0, 1, 1];
  let x0 = a.bbox.minX / a.W, x1 = (a.bbox.maxX + 1) / a.W;
  if (u.flip) [x0, x1] = [1 - x1, 1 - x0];
  return [x0, (a.H - 1 - a.bbox.maxY) / a.H, x1, (a.H - a.bbox.minY) / a.H];
}
function skinOf(u) {
  if (u._skin) return u._skin;
  const v4 = () => ({ value: new THREE.Vector4(0, 0, 0, 0) });   // Vector4 mặc định w = 1 → phải đặt 0
  const U = {
    uBox: { value: new THREE.Vector4(0, 0, 1, 1) }, uPix: { value: new THREE.Vector2(64, 64) }, uTime: { value: 0 },
    uAP: v4(), uAM: v4(), uACol: { value: new THREE.Color() }, uAEdge: v4(),
    uBP: v4(), uBM: v4(), uBCol: { value: new THREE.Color() }, uBEdge: v4(),
    uRim: v4(), uRimP: { value: new THREE.Vector4(0, 0, 1, 0) }, uRimO: { value: new THREE.Color() },
    uFx: v4(), uWave: v4(), uSlice: v4(), uSliceC: { value: new THREE.Vector2(0.5, 0.5) },
  };
  const mat = u.mat;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec2 vLoc;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvLoc = uv;');
    sh.fragmentShader = SKIN_HEAD + sh.fragmentShader.replace('#include <map_fragment>', SKIN_MAP);
  };
  mat.customProgramCacheKey = () => 'pkmSkin1';
  mat.needsUpdate = true;
  const lay = (P, M, C, Ed) => ({
    set(o = {}) {
      if (o.mode !== undefined) P.value.x = MODE[o.mode] ?? o.mode;
      if (o.amt !== undefined) P.value.y = o.amt;
      if (o.ns !== undefined) P.value.z = o.ns;
      if (o.na !== undefined) P.value.w = o.na;
      if (o.kind !== undefined) M.value.x = KIND[o.kind] ?? o.kind;
      if (o.prog !== undefined) M.value.y = o.prog;
      if (o.cx !== undefined) M.value.z = o.cx;
      if (o.cy !== undefined) M.value.w = o.cy;
      if (o.col !== undefined) C.value.set(o.col);
      if (o.edge !== undefined) { const e = new THREE.Color(o.edge); Ed.value.x = e.r; Ed.value.y = e.g; Ed.value.z = e.b; }
      if (o.edgeAmt !== undefined) Ed.value.w = o.edgeAmt;
      return this;
    },
    get amt() { return P.value.y; }, set amt(v) { P.value.y = Math.max(0, v); },
    get prog() { return M.value.y; }, set prog(v) { M.value.y = v; },
    set cx(v) { M.value.z = v; }, set cy(v) { M.value.w = v; },
    set edgeAmt(v) { Ed.value.w = Math.max(0, v); },
    off() { P.value.y = 0; Ed.value.w = 0; M.value.set(0, 0, 0, 0); },
  });
  const S = {
    U, A: lay(U.uAP, U.uAM, U.uACol, U.uAEdge), B: lay(U.uBP, U.uBM, U.uBCol, U.uBEdge),
    rim(o = {}) {
      if (o.col !== undefined) { const c = new THREE.Color(o.col); U.uRim.value.x = c.r; U.uRim.value.y = c.g; U.uRim.value.z = c.b; }
      if (o.amt !== undefined) U.uRim.value.w = Math.max(0, o.amt);
      if (o.flick !== undefined) U.uRimP.value.x = o.flick;
      if (o.outer !== undefined) U.uRimP.value.y = o.outer;
      if (o.w !== undefined) U.uRimP.value.z = o.w;
      if (o.outerCol !== undefined) U.uRimO.value.set(o.outerCol);
    },
    set rimAmt(v) { U.uRim.value.w = Math.max(0, v); },
    set outer(v) { U.uRimP.value.y = v; },
    set neg(v) { U.uFx.value.x = clamp(v, 0, 1); }, set desat(v) { U.uFx.value.y = clamp(v, 0, 1); },
    set gloss(v) { U.uFx.value.z = Math.max(0, v); }, set glossY(v) { U.uFx.value.w = v; },
    wave(amp, freq = 20, speed = 10) { U.uWave.value.set(Math.max(0, amp), freq, speed, 0); },
    slice(nx, ny, shift, slash, cx = 0.5, cy = 0.5) { U.uSlice.value.set(nx, ny, shift, Math.max(0, slash)); U.uSliceC.value.set(cx, cy); },
    clear() {
      S.A.off(); S.B.off(); U.uRim.value.set(0, 0, 0, 0); U.uRimP.value.set(0, 0, 1, 0); U.uFx.value.set(0, 0, 0, 0);
      U.uWave.value.set(0, 0, 0, 0); U.uSlice.value.set(0, 0, 0, 0);
    },
  };
  let lastA = null, lastFlip = null;
  Core.onTick((dt) => {
    U.uTime.value += dt;
    const a = u.cur(); if (!a) return;
    if (a !== lastA || u.flip !== lastFlip) {
      lastA = a; lastFlip = u.flip;
      U.uPix.value.set(a.W, a.H);
      const bb = [a.bbox.minX / a.W, (a.H - 1 - a.bbox.maxY) / a.H, (a.bbox.maxX + 1) / a.W, (a.H - a.bbox.minY) / a.H];
      U.uBox.value.set(...bb);    // shader tự lật theo dấu mapTransform
    }
  });
  S.clear();
  return u._skin = S;
}

// ═════════════ 3. HÌNH DÁNG: điểm trên mép / trong thân (đọc độ trong suốt ảnh, khung đầu) ═════════════
function silhouette(a) {
  if (a._sil !== undefined) return a._sil;
  a._sil = null;
  try {
    const img = a.tex && a.tex.image; if (!img || !img.width) return null;
    const fw = img.width / (a.cols || 1), fh = img.height / (a.rows || 1), w = Math.round(a.W), h = Math.round(a.H);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, fw, fh, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data;
    const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 127;
    const top = [], bot = [], edge = [], inn = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!on(x, y)) continue;
      const t = !on(x, y - 1), b = !on(x, y + 1), e = t || b || !on(x - 1, y) || !on(x + 1, y);
      if (t) top.push([x, y]); if (b) bot.push([x, y]);
      if (e) edge.push([x, y]); else inn.push([x, y]);
    }
    a._sil = { w, h, top, bot, edge, inn, on };
  } catch (e) { a._sil = null; }
  return a._sil;
}

// ═════════════ 4. NGỮ CẢNH 1 LẦN TRÚNG ═════════════
function makeCtx(T, A, type, tier) {
  const TI = TIERS[clamp((tier | 0) - 1, 0, 3)];
  const k = clamp((T.height || 1.1) / 1.1, 0.6, 2.2);
  const tok = (T._stTok = (T._stTok || 0) + 1);
  const ax = camAx();
  const tp = T.group.getWorldPosition(V());
  const ap = A ? (A.group ? A.group.getWorldPosition(V()) : A.clone()) : tp.clone().addScaledVector(ax.r, -3);
  const side = Math.sign(ap.clone().sub(tp).dot(ax.r)) || -1;         // con đánh ở bên trái (-1) / phải (+1) màn hình
  const dir = tp.clone().sub(ap).setY(0); if (dir.lengthSq() < 1e-6) dir.copy(ax.r); dir.normalize();
  const c = {
    T, A: A && A.group ? A : null, type, tier: TI.k, L: TI.L, D: TI.D, k, side, dir, tok,
    hit: { bx: side < 0 ? R(0.22, 0.38) : R(0.62, 0.78), by: R(0.45, 0.65) },
    dead: () => T._stTok !== tok,
    /** điểm (bx, by) theo khung thân (0..1, trái→phải màn hình, chân→đỉnh) → toạ độ thế giới, nhích về phía camera */
    P(bx, by, front = 0.22, out = V()) {
      const [x0, y0, x1, y1] = boxOf(T), lx = x0 + bx * (x1 - x0), ly = y0 + by * (y1 - y0);
      return c.L2W(lx, ly, front, out);
    },
    L2W(lx, ly, front = 0.22, out = V()) {
      const a = camAx(); T.sprite.getWorldPosition(out);
      const sc = T.sprite.scale, ce = T.sprite.center, r = T.mat.rotation || 0;
      const dx = (lx - ce.x) * sc.x, dy = (ly - ce.y) * sc.y, cs = Math.cos(r), sn = Math.sin(r);
      return out.addScaledVector(a.r, dx * cs - dy * sn).addScaledVector(a.u, dx * sn + dy * cs).addScaledVector(a.f, front);
    },
    /** điểm ngẫu nhiên trên hình: kind 'top' | 'bot' | 'edge' | 'inn'; filter(bx, by) lọc vùng → trả [bx, by] */
    pick(kind = 'edge', filter = null) {
      const a = T.cur(), s = a && silhouette(a), L = s && (s[kind].length ? s[kind] : s.edge);
      const [x0, y0, x1, y1] = boxOf(T);
      const toB = (p) => { let lx = (p[0] + 0.5) / s.w; if (T.flip) lx = 1 - lx; const ly = 1 - (p[1] + 0.5) / s.h; return [(lx - x0) / (x1 - x0), (ly - y0) / (y1 - y0)]; };
      if (!L || !L.length) { for (let i = 0; i < 12; i++) { const b = [R(0.1, 0.9), R(0.05, 0.95)]; if (!filter || filter(b[0], b[1])) return b; } return [0.5, 0.5]; }
      for (let i = 0; i < 16; i++) { const b = toB(L[(Math.random() * L.length) | 0]); if (!filter || filter(b[0], b[1])) return b; }
      return toB(L[(Math.random() * L.length) | 0]);
    },
    pt(kind = 'edge', filter = null, front = 0.22) { const b = c.pick(kind, filter); return c.P(b[0], b[1], front); },
    inside(bx, by) {   // điểm (bx, by) có nằm trong hình không
      const a = T.cur(), s = a && silhouette(a); if (!s) return bx > 0 && bx < 1 && by > 0 && by < 1;
      const [x0, y0, x1, y1] = boxOf(T); let lx = x0 + bx * (x1 - x0); if (T.flip) lx = 1 - lx; const ly = y0 + by * (y1 - y0);
      return s.on(Math.floor(lx * s.w), Math.floor((1 - ly) * s.h));
    },
    feet: (out = V()) => T.group.getWorldPosition(out).setY(0),
    center: (front = 0.2) => c.P(0.5, 0.5, front),
    head: (up = 0, front = 0.2, out = V()) => c.P(0.5, 1, front, out).addScaledVector(camAx().u, up),
    S: (() => { const S = skinOf(T); S.clear(); return S; })(),
    // lệch vị trí / góc CỘNG THÊM (không đè động tác khác đang chạy trên cùng con)
    _o: V(), _r: 0,
    offset(x, y, z, rot = 0) {
      T.body.position.sub(c._o); c._o.set(x, y, z); T.body.position.add(c._o);
      T.mat.rotation -= c._r; c._r = rot; T.mat.rotation += rot;
    },
    shake,
  };
  c.set = (key) => READY[key];
  const own = READY[type] || READY.normal;
  c.E = own.E; c.K = own.K;
  return c;
}
/** chạy fn(t, dt, q) mỗi khung trong dur giây (dừng sớm nếu có hiệu ứng mới đè lên con này) */
function run(c, dur, fn) {
  return new Promise((res) => {
    let t = 0;
    const off = Core.onTick((dt) => {
      if (c.dead()) { off(); res(false); return; }
      t = Math.min(dur, t + dt);
      try { fn(t, dt, t / dur); } catch (e) { console.error(e); }
      if (t >= dur) { off(); res(true); }
    });
  });
}
const wait = (c, s) => run(c, s, () => {});
/** nhịp: 0 → 1 trong `on`, giữ, rồi về 0 trong `off` */
const env = (t, on, hold, off) => (t < on ? ease.out(t / Math.max(1e-3, on)) : t < on + hold ? 1 : Math.max(0, 1 - (t - on - hold) / Math.max(1e-3, off)));
/** đếm nhịp sinh hạt: trả true mỗi `every` giây */
function ticker() { let acc = 0; return (dt, every) => { acc += dt; if (acc >= every) { acc = 0; return true; } return false; }; }
/** ảnh bướu "u" (hệ Thường) — vẽ 1 lần */
let bumpTex = null;
function bumpTexture() {
  if (bumpTex) return bumpTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(26, 26, 4, 32, 34, 28); gr.addColorStop(0, '#ffe2d6'); gr.addColorStop(0.55, '#f2a08c'); gr.addColorStop(1, '#c8584a');
  g.fillStyle = gr; g.strokeStyle = '#6a2a22'; g.lineWidth = 4;
  g.beginPath(); g.ellipse(32, 38, 25, 22, 0, Math.PI, 0); g.lineTo(57, 52); g.lineTo(7, 52); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(23, 28, 7, 4.5, -0.5, 0, Math.PI * 2); g.fill();
  bumpTex = new THREE.CanvasTexture(cv); bumpTex.colorSpace = THREE.SRGBColorSpace;
  return bumpTex;
}

// ═════════════ 5. 18 HIỆU ỨNG ═════════════
/* Quy ước: on = nhịp bám vào, hold = nhịp giữ, off = nhịp rũ ra (đều nhân D theo hạng). L 0.3 (Nhẹ) → 1 (Mega). */
export const STATUS = [
  // ───────────── LỬA ─────────────
  { key: 'fire', vn: 'Lửa', n: 'Cháy xém', d: 'Vết cháy đen loang ra từ chỗ trúng (mép cháy đỏ rực), lửa nhỏ liếm theo mép người, khói + tàn bay lên; xong thì muội đen bong ra rơi lả tả. Mega: lửa cháy cả dưới chân.',
    async run(c) {
      const { S, K, L, D, tier, k } = c, on = 0.22 * D, hold = 1.15 * D, off = 0.7 * D, tot = on + hold + off;
      const { bx: cx, by: cy } = c.hit, PR = [0.16, 0.36, 0.62, 1.0][tier - 1];   // vết cháy: Nhẹ chỉ 1 mảng nhỏ quanh chỗ trúng → Mega cháy cả người
      S.A.set({ mode: 'mul', col: '#2a160c', kind: 'radial', cx, cy, ns: 6.5, na: 0.55, amt: 0, prog: 0, edge: '#ff6a18', edgeAmt: 0 });
      S.rim({ col: '#ff7a2a', amt: 0, flick: 0.7, w: 1 });
      if (tier >= 2) S.B.set({ mode: 'add', col: '#ff4a08', kind: 'radial', cx, cy, ns: 17, na: 1.3, amt: 0, prog: 0 });   // than hồng lấm tấm trong vết cháy
      K.flash(c.P(cx, cy, 0.3), 0.18 + 0.2 * L, 0.2);
      K.embers(c.P(cx, cy, 0.25), { n: Math.round(3 + 9 * L), s: 0.55 * k, speed: 1.1 });
      if (tier >= 4) K.groundFires(c.feet(), { r: 0.6 * k, n: 6, dur: hold, s: 0.42 * k });
      const tf = ticker(), ts = ticker(), soot = ticker();
      const sootE = c.E;
      await run(c, tot, (t, dt) => {
        const g = ease.out(clamp(t / on, 0, 1)), f = t > on + hold ? (t - on - hold) / off : 0;
        S.A.prog = PR * g * (1 - f);                                 // muội rút dần (mép nhiễu → bong từng mảng)
        S.A.amt = (0.55 + 0.35 * L) * (1 - 0.4 * f);
        S.A.edgeAmt = (0.6 + 0.6 * L) * (1 - f) * (0.75 + 0.25 * Math.sin(t * 31));
        S.rimAmt = tier >= 2 ? 0.55 * L * (1 - f) : 0;
        if (tier >= 2) { S.B.prog = S.A.prog * 0.55; S.B.amt = (0.12 + 0.28 * L) * (1 - f) * (0.55 + 0.45 * Math.sin(t * 9 + Math.sin(t * 23))); }
        const rr = 0.12 + PR * 1.2;
        if (t < on + hold * 0.85 && tf(dt, 0.17 - 0.1 * L)) {
          const p = c.pick(tier >= 3 ? 'edge' : 'top', (bx, by) => Math.hypot(bx - cx, by - cy) < rr);
          K.lick(c.P(p[0], p[1], 0.18), { s: (0.22 + 0.16 * L) * k, life: R(0.4, 0.65) });
        }
        if (tier >= 2 && t < on + hold && ts(dt, 0.55 - 0.25 * L)) K.smoke(c.head(0.1), { n: 1, s: (0.32 + 0.25 * L) * k, spread: 0.15, warm: 0.6, life: [1.0, 1.6] });
        if (t < on + hold && Math.random() < dt * (2 + 6 * L)) K.embers(c.P(R(0.2, 0.8), R(0.3, 0.9), 0.2), { n: 1, s: 0.5 * k, speed: 0.8 });
        if (f > 0 && soot(dt, 0.06 - 0.035 * L)) {          // muội đen bong ra, rơi lả tả
          const p = c.pick('inn', (bx, by) => Math.hypot(bx - cx, by - cy) < PR * 1.4);
          sootE.spawn({ layer: 'smoke', cell: 'puff', pos: c.P(p[0], p[1], 0.25), vel: V(R(-0.3, 0.3), R(-0.1, 0.4), R(-0.1, 0.1)), acc: V(0, -2.6, 0), drag: 1.4,
            s: R(0.07, 0.13) * k, spin: R(-3, 3), life: R(0.6, 1.0), heat: 0, dens: 0.95, erode: 0.3 });
        }
        if (tier >= 3 && t > on && t < on + hold) c.offset(0, Math.max(0, Math.sin((t - on) * 11)) * 0.06 * k * (1 - f), 0);
      });
    } },
  // ───────────── NƯỚC ─────────────
  { key: 'water', vn: 'Nước', n: 'Ướt sũng', d: 'Nước trùm từ đầu xuống làm người sẫm lại và bóng lên, vệt bóng chảy dọc thân, nhỏ giọt từ mép dưới thành vũng; cuối cùng lắc mình văng nước tung toé.',
    async run(c) {
      const { S, K, L, D, tier, k } = c, on = 0.16 * D, hold = 1.1 * D, off = 0.75 * D, tot = on + hold + off;
      S.A.set({ mode: 'mul', col: '#9aa6bd', kind: 'down', ns: 5, na: 0.35, amt: 0, prog: 0, edge: '#dff2ff', edgeAmt: 0 });
      S.rim({ col: '#d6f0ff', amt: 0, flick: 0, w: 1 });
      K.droplets(c.head(0.1), { n: Math.round(3 + 8 * L), s: 0.5 * k, speed: 2, up: 1.4 });
      if (tier >= 2) K.puddleAt(c.feet(), { s: (0.25 + 0.3 * L) * k, life: tot + 0.5, delay: on });
      const td = ticker(); let shook = false;
      await run(c, tot, (t, dt) => {
        const g = ease.out(clamp(t / on, 0, 1)), f = t > on + hold ? (t - on - hold) / off : 0;
        S.A.prog = (0.32 + 0.8 * L) * g; S.A.amt = (0.5 + 0.35 * L) * (1 - f); S.A.edgeAmt = 0.45 * (1 - f);
        S.rimAmt = (0.25 + 0.35 * L) * (1 - f);
        S.gloss = (0.3 + 0.35 * L) * g * (1 - f); S.glossY = 1.05 - ((t * 0.75) % 1.1);
        if (t < on + hold && td(dt, 0.24 - 0.15 * L)) {
          const p = c.pick('bot', (bx, by) => by < 0.7 && by > 1 - (0.32 + 0.8 * L) * 1.2);
          K.droplets(c.P(p[0], p[1], 0.15), { n: 1, s: 0.4 * k, speed: 0.15, up: 0 });
        }
        if (tier >= 3 && f > 0) {   // lắc mình văng nước
          if (!shook) { shook = true; K.droplets(c.center(0.15), { n: Math.round(6 + 10 * L), s: 0.42 * k, speed: 3.4, up: 1.2 }); }
          c.offset(Math.sin(t * 46) * 0.06 * k * (1 - f), 0, 0);
          c.T.squash.set(1 + Math.sin(t * 46) * 0.05 * (1 - f), 1);
        }
      });
    } },
  // ───────────── BĂNG ─────────────
  { key: 'ice', vn: 'Băng', n: 'Sương giá bò lên', d: 'Sương giá bò từ chân lên (Nhẹ chỉ tới cổ chân, Mega phủ kín người), chỗ bị phủ trắng xanh và CỨNG LẠI (hết cử động), lấp lánh, hơi lạnh chìm sát đất; Nặng trở lên: nứt rồi vỡ vụn.',
    async run(c) {
      const { S, K, L, D, tier, k, T } = c, on = 0.38 * D, hold = 1.0 * D, off = 0.45 * D, tot = on + hold + off;
      const goal = [0.2, 0.42, 0.68, 1.0][tier - 1], as0 = T.animSpeed;   // sương bò tới: gối · bụng · vai · trùm kín
      S.A.set({ mode: 'tint', col: '#dcf2ff', kind: 'up', ns: 10, na: 0.3, amt: 0.9, prog: 0, edge: '#ffffff', edgeAmt: 0 });
      S.B.set({ mode: 'add', col: '#3a8ad8', kind: 'up', ns: 24, na: 0.6, amt: 0, prog: 0 });
      S.rim({ col: '#eef9ff', amt: 0, flick: 0.2, w: 1 });
      if (tier >= 2) K.frostPatch(c.feet(), { s: (0.25 + 0.3 * L) * k, life: tot });
      if (tier >= 4) { const g = c.feet(), r = camAx().r; for (const s of [-1, 1]) K.spikes(g.clone().addScaledVector(r, s * 0.42 * k), { s: 0.42 * k, hold: on + hold, n: 3 }); }
      const tg = ticker(), tm = ticker(); let broke = false;
      try {
        await run(c, tot, (t, dt) => {
          const g = ease.inOut(clamp(t / on, 0, 1)), f = t > on + hold ? (t - on - hold) / off : 0;
          const cov = goal * g;
          S.A.prog = broke ? cov * Math.max(0, 1 - f * 5) : cov * (1 - f);
          S.A.edgeAmt = 0.9 * (1 - f);
          S.B.prog = S.A.prog; S.B.amt = 0.12 * (1 - f);
          S.rimAmt = 0.6 * L * g * (1 - f);
          T.animSpeed = as0 * (1 - 0.97 * clamp(S.A.prog * 1.2, 0, 1));
          if (t < on + hold && tg(dt, 0.22 - 0.12 * L)) { const p = c.pick('edge', (bx, by) => by < cov * 1.2); K.glints(c.P(p[0], p[1], 0.25), { n: 1, r: 0.03, s: 0.55 * k }); }
          if (t < on + hold && tm(dt, 0.5)) K.mist(c.feet().add(V(0, 0.3, 0)), { n: 1, s: 0.45 * k, out: 0.4 });
          if (f > 0 && !broke && tier >= 3) {
            broke = true; T.flash([1.7, 2.1, 2.5], 0.15); c.shake(0.08, 0.15);
            K.shatter(c.P(0.5, Math.min(0.6, cov * 0.6), 0.25), { n: Math.round(3 + 9 * L), s: 0.6 * k, speed: 2, up: 1.2 });
          }
        });
      } finally { T.animSpeed = as0; }
    } },
  // ───────────── ĐIỆN ─────────────
  { key: 'electric', vn: 'Điện', n: 'Tê giật', d: 'Giật từng chập (Nhẹ 1 chập → Mega 4 chập): mỗi chập người hoá ÂM BẢN, dựng lên, rung bần bật, tia điện nối giữa các mép người; giữa các chập viền người lấp loé điện, đứng đơ.',
    async run(c) {
      const { S, K, L, D, tier, k, T } = c, n = tier, per = 0.27, hold = n * per + 0.15 * D, off = 0.35, tot = hold + off, as0 = T.animSpeed;
      S.rim({ col: '#fff39a', amt: 0, flick: 0.85, w: 1 });
      S.A.set({ mode: 'add', col: '#ffe24a', kind: 'whole', prog: 1, amt: 0, ns: 6, na: 0.3 });
      if (tier >= 4) { K.lichMark(c.feet(), { s: 0.55 * k, life: 1.6 }); K.hoppers(c.center(0.2), { n: 6, r: 0.45 * k, s: 0.7, life: hold }); }
      let last = -1;
      try {
        await run(c, tot, (t, dt) => {
          const i = Math.floor(t / per), ph = (t % per) / per, live = t < n * per, pulse = live && ph < 0.32, f = t > hold ? (t - hold) / off : 0;
          if (live && i !== last) {
            last = i;
            const nb = Math.round(1 + 2 * L);
            for (let j = 0; j < nb; j++) { const a = c.pick('edge', (bx) => bx < 0.5), b = c.pick('edge', (bx) => bx >= 0.5); K.bolt(c.P(a[0], a[1], 0.3), c.P(b[0], b[1], 0.3), { w: 0.35 * k, life: 0.12 }); }
            K.zaps(c.center(0.3), { n: Math.round(1 + 2 * L), r: 0.32 * k, s: 0.5 * k });
            const p = c.pick('edge'); K.sparks(c.P(p[0], p[1], 0.25), { n: Math.round(2 + 5 * L), s: 0.6, speed: 3 });
            T.flash([1.5, 1.5, 1.05], 0.06);
          }
          if (!pulse && t < hold && Math.random() < dt * (2 + 9 * L)) {   // giữa các chập: tia nhỏ chạy dọc mép người
            const a = c.pick('edge'), b = c.pick('edge', (bx, by) => Math.hypot(bx - a[0], by - a[1]) < 0.35);
            K.bolt(c.P(a[0], a[1], 0.3), c.P(b[0], b[1], 0.3), { w: 0.18 * k, life: 0.07 });
          }
          S.neg = pulse ? (0.55 + 0.45 * L) * (ph < 0.16 ? 1 : 0.5) : 0;
          S.A.amt = pulse ? 0.3 : 0;
          S.rimAmt = (0.35 + 0.55 * L) * (1 - f);
          T.animSpeed = t < hold ? 0 : as0;
          if (pulse) { c.offset(R(-1, 1) * 0.05 * k, R(0, 1) * 0.03 * k, 0, R(-0.06, 0.06)); T.squash.set(0.94, 1.1); }
          else if (t < hold) c.offset(R(-1, 1) * 0.01 * k, 0, 0);
          else c.offset(Math.sin(t * 40) * 0.03 * k * (1 - f), 0, 0);
        });
      } finally { T.animSpeed = as0; }
    } },
  // ───────────── CỎ ─────────────
  { key: 'grass', vn: 'Cỏ', n: 'Dây leo quấn', d: 'Dây leo mọc từ đất QUẤN vòng quanh người (phần sau lưng bị che → nhìn như quấn thật), siết lại từng nhịp; Nặng trở lên: hạt sáng xanh bị HÚT khỏi người bay về phía con đánh. Mega: rêu + hoa mọc dưới chân.',
    async run(c) {
      const { S, K, L, D, tier, k, T } = c, on = 0.45 * D, hold = 0.95 * D, off = 0.5 * D, tot = on + hold + off;
      const g0 = c.feet(), turns = 0.8 + 1.6 * L, H = T.height * (0.3 + 0.6 * L), r = Math.max(0.26, T.width * 0.42), a0 = R(0, 6.28);
      const path = (u) => V(g0.x + Math.cos(a0 + u * turns * 6.283) * r, 0.05 + u * H, g0.z + Math.sin(a0 + u * turns * 6.283) * r * 0.8);
      K.vineGrow(path, { dur: on, hold, s: (0.5 + 0.4 * L) * k, leavesOn: true, thorns: tier >= 3 });
      if (tier >= 4) K.mossPatch(g0, { s: 0.45 * k, life: tot, flowers: 2, tufts: 3 });
      S.A.set({ mode: 'tint', col: '#7ccf52', kind: 'up', ns: 7, na: 0.5, amt: 0, prog: 0 });
      const tl = ticker(); let sent = 0; const nLeech = tier >= 4 ? 14 : tier >= 3 ? 6 : 0;
      await run(c, tot, (t, dt) => {
        const e = env(t, on, hold, off);
        S.A.prog = 0.35 * L * e; S.A.amt = 0.32 * L * e;
        if (tier >= 2 && t > on && t < on + hold) T.squash.set(1 - 0.08 * L * (0.5 + 0.5 * Math.sin((t - on) * 9)), 1 + 0.03 * L);
        if (nLeech && t > on * 0.8 && sent < nLeech && tl(dt, hold / nLeech)) {   // HÚT: đốm xanh bay về con đánh
          sent++; const p = c.pick('inn'); const from = c.P(p[0], p[1], 0.25), A = c.A;
          c.E.spawn({ layer: 'glow', cell: 'mote', pos: from, s: R(0.25, 0.38) * k, life: 0.9, heat: R(0.8, 0.9), dens: 1,
            fn: (q, dt2, u) => { const to = A ? A.worldCenter(V()) : from.clone().add(V(0, 1.5, 0)); q.pos.lerp(to, Math.min(1, dt2 * (2 + u * 6))); q.pos.y += Math.sin(u * 9) * 0.01; if (u > 0.92 && A && !q._f) { q._f = 1; A.flash([1.3, 2.0, 1.2], 0.2); } } });
        }
      });
      K.leaves(c.center(0.2), { n: Math.round(2 + 6 * L), s: 0.6 * k, speed: 1.8 });
    } },
  // ───────────── ĐỘC ─────────────
  { key: 'poison', vn: 'Độc', n: 'Loang tím', d: 'Vết tím loang ra TỪNG MẢNG trên người (mép mảng ánh xanh axit), cả người tái đi, bọt độc sủi lên rồi vỡ, nhỏ giọt độc, từng cơn nôn nao lảo đảo; Nặng: khí độc sát đất; Mega: vũng độc.',
    async run(c) {
      const { S, K, L, D, tier, k, T } = c, on = 0.25 * D, hold = 1.2 * D, off = 0.55 * D, tot = on + hold + off;
      S.A.set({ mode: 'tint', col: '#9a3ad8', kind: 'blotch', ns: 4.2, na: 0.4, amt: 0.92, prog: 0, edge: '#b8ff40', edgeAmt: 0 });
      S.B.set({ mode: 'mul', col: '#cdb8e0', kind: 'whole', prog: 1, amt: 0, ns: 3, na: 0 });
      if (tier >= 4) K.splatAt(c.feet(), { s: 0.55 * k, life: tot });
      const tb = ticker(), tp = ticker(), td = ticker(), tg = ticker();
      await run(c, tot, (t, dt) => {
        const e = env(t, on, hold, off), f = t > on + hold ? (t - on - hold) / off : 0;
        S.A.prog = (0.2 + 0.48 * L) * e; S.A.edgeAmt = 0.55 * e;
        S.B.amt = 0.35 * L * e; S.desat = 0.22 * L * e;
        if (t < on + hold) {
          if (tb(dt, 0.42 - 0.22 * L)) { const p = c.pick('inn'); K.bubbles(c.P(p[0], p[1], 0.25), { n: 1, s: (0.26 + 0.14 * L) * k, spread: 0.04, rise: [0.12, 0.3], life: [0.5, 0.8] }); }
          if (tp(dt, 0.55)) { T.flash([1.7, 0.95, 2.1], 0.14); T.squash.set(1.06, 0.92); }
          if (tier >= 2 && td(dt, 0.35 - 0.15 * L)) { const p = c.pick('bot', (bx, by) => by < 0.6); K.drips(c.P(p[0], p[1], 0.15), { n: 1, s: 0.5 * k, speed: 0.2, up: 0 }); }
          if (tier >= 3 && tg(dt, 0.5)) K.gas(c.feet().add(V(0, 0.2, 0)), { n: 1, s: 0.5 * k });
        }
        c.offset(0, 0, 0, Math.sin(t * 3.2) * 0.09 * L * (1 - f));
      });
    } },
  // ───────────── ĐẤT ─────────────
  { key: 'ground', vn: 'Đất', n: 'Bùn đất bám + lún', d: 'Bùn bắn bám nửa người dưới (vệt bùn văng lên cao thành từng đốm), người LÚN xuống đất một chút, sỏi rơi lả tả; cuối cùng rũ người cho đất rơi xuống, bụi tung.',
    async run(c) {
      const { S, K, L, D, tier, k } = c, on = 0.14 * D, hold = 1.1 * D, off = 0.6 * D, tot = on + hold + off;
      S.A.set({ mode: 'mix', col: '#5b4129', kind: 'up', ns: 9, na: 0.75, amt: 0.9, prog: 0 });
      S.B.set({ mode: 'mix', col: '#6e5034', kind: 'blotch', ns: 7, na: 0.3, amt: 0.85, prog: 0 });
      K.grit(c.center(0.2), { n: Math.round(3 + 6 * L), s: 0.7 * k, speed: 2.2, up: 1.5 });
      K.dust(c.feet(), { n: Math.round(2 + 3 * L), s: 0.5 * k });
      if (tier >= 2) K.craterAt(c.feet(), { s: (0.3 + 0.25 * L) * k, life: tot });
      if (tier >= 4) { K.debris(c.feet(), { n: 4, s: 0.6, speed: 2, up: 3 }); K.dustRing(c.feet(), { s: 0.5 * k }); }
      const tg = ticker(); let shook = false;
      await run(c, tot, (t, dt) => {
        const g = ease.out(clamp(t / on, 0, 1)), f = t > on + hold ? (t - on - hold) / off : 0;
        S.A.prog = (0.18 + 0.42 * L) * g * (1 - ease.in(f));
        S.B.prog = (0.1 + 0.2 * L) * g * (1 - f);
        const sink = (0.04 + 0.12 * L) * k * g * (1 - ease.inOut(f));
        if (t < on + hold && tg(dt, 0.3 - 0.15 * L)) { const p = c.pick('edge', (bx, by) => by < 0.6); K.grit(c.P(p[0], p[1], 0.2), { n: 1, s: 0.5 * k, speed: 0.3, up: 0 }); }
        if (f > 0 && !shook) { shook = true; K.dust(c.feet(), { n: Math.round(2 + 3 * L), s: 0.55 * k }); }
        c.offset(f > 0 ? Math.sin(t * 40) * 0.04 * k * (1 - f) : 0, -sink, 0);
      });
    } },
  // ───────────── BAY ─────────────
  { key: 'flying', vn: 'Bay', n: 'Gió thổi giạt', d: 'Luồng gió thổi tạt: người NGHIÊNG theo gió, rung phần phật như lá cờ (hình gợn theo từng hàng điểm ảnh), bị đẩy trượt đi; vệt gió + lông vũ + lá cuốn qua.',
    async run(c) {
      const { S, K, L, D, tier, k, T } = c, on = 0.12, hold = 1.0 * D, off = 0.45 * D, tot = on + hold + off;
      const push = c.dir.clone(), lean = c.side * (0.06 + 0.16 * L), dist = (0.1 + 0.35 * L) * k;
      K.feathers(c.center(0.2), { n: Math.round(1 + 4 * L), s: 0.55 * k, speed: 1.2 });
      K.leaves(c.center(0.2), { n: Math.round(1 + 3 * L), s: 0.8 * k });
      if (tier >= 3) K.dustKick(c.feet(), { n: 3, s: 0.5 * k });
      const tg = ticker();
      await run(c, tot, (t, dt) => {
        const e = env(t, on, hold, off), slide = t < on + hold ? ease.out(clamp(t / (on + hold), 0, 1)) : 1 - ease.inOut((t - on - hold) / off);
        S.wave((0.006 + 0.022 * L) * e, 28, 22);
        T.squash.set(1 + Math.sin(t * 38) * 0.035 * L * e, 1);
        c.offset(push.x * dist * slide, (tier >= 4 ? 0.22 * k * e : 0), push.z * dist * slide, lean * e + Math.sin(t * 17) * 0.03 * L * e);
        if (t < on + hold && tg(dt, 0.08 - 0.03 * L)) {
          const at = c.center(0.3).addScaledVector(push, -0.9 * k).add(V(0, R(-0.4, 0.4) * T.height, 0));
          K.gust(at, push, { n: 1, s: 0.42 * k, speed: 6 });
        }
      });
    } },
  // ───────────── SIÊU LINH ─────────────
  { key: 'psychic', vn: 'Siêu Linh', n: 'Bị nhấc bổng', d: 'Viền hồng sáng bao quanh hình, hình GỢN SÓNG; bị niệm lực NHẤC BỔNG lên (Nhẹ chỉ nhón lên, Mega bay cao), xoay chậm lơ lửng giữa vòng niệm lực, rồi bị THẢ RƠI xuống đất.',
    async run(c) {
      const { S, K, L, D, tier, k, T } = c, on = 0.35 * D, hold = 1.05 * D, off = tier >= 3 ? 0.18 : 0.35, tot = on + hold + off;
      const H = (0.04 + 0.9 * L * L) * k;           // Nhẹ chỉ nhón ~0,12 · Vừa ~0,31 · Nặng ~0,62 · Mega ~0,94
      S.rim({ col: '#ffc4f0', amt: 0, flick: 0.15, outer: 0, outerCol: '#ff5ad0', w: 1 });
      S.A.set({ mode: 'tint', col: '#ffa2e6', kind: 'whole', prog: 1, amt: 0, ns: 3, na: 0.2 });
      K.rippleAt(c.center(0.3), { s: (0.45 + 0.3 * L) * k, life: 0.5 });
      if (tier >= 2) K.ringsAt(c.center(0.1), { s: (0.5 + 0.35 * L) * k, life: on + hold, spin: 2 });
      if (tier >= 4) K.ringsAt(c.feet(), { s: 0.9 * k, life: on + hold, flat: true, spin: -1.5 });
      const ts = ticker(); let dropped = false;
      await run(c, tot, (t, dt) => {
        const e = env(t, on, hold, off);
        S.rimAmt = (0.45 + 0.3 * L) * e; S.outer = e > 0.2 ? 1 : 0; S.A.amt = (0.06 + 0.12 * L) * e;
        S.wave((0.004 + 0.016 * L) * e, 16, 7);
        let y;
        if (t < on + hold) y = H * ease.inOut(clamp(t / on, 0, 1)) + Math.sin(t * 3) * 0.05 * k;
        else { const q = (t - on - hold) / off; y = (H + Math.sin((on + hold) * 3) * 0.05 * k) * (1 - (tier >= 3 ? ease.in(q) : ease.inOut(q))); }
        c.offset(0, Math.max(0, y), 0, Math.sin(t * 2.1) * 0.22 * L * e);
        if (t < on + hold && ts(dt, 0.25 - 0.12 * L)) K.sparkles(c.center(0.25), { n: 1, r: 0.45 * k, s: 0.7 * k });
        if (!dropped && t > tot - 0.02 && tier >= 3) { dropped = true; T.squash.set(1.25, 0.78); c.shake(0.1, 0.15); K.rippleAt(c.feet(), { s: 0.6 * k, flat: true, life: 0.45 }); }
      });
    } },
  // ───────────── GIÁC ĐẤU ─────────────
  { key: 'fighting', vn: 'Giác Đấu', n: 'Ăn đòn liên tiếp', d: 'Các cú đấm nổ liên tiếp trên người kiểu truyện tranh (Nhẹ 1 cú → Mega 5 cú), người móp méo theo từng cú, chỗ trúng ửng đỏ; Vừa trở lên: mồ hôi văng; Mega: cú chót thật mạnh rồi choáng sao quay.',
    async run(c) {
      const { S, K, L, D, tier, k, T } = c, hits = [1, 2, 3, 5][tier - 1], gap = 0.14;
      S.A.set({ mode: 'tint', col: '#ff6a4a', kind: 'radial', ns: 5, na: 0.4, amt: 0, prog: 0 });
      for (let i = 0; i < hits && !c.dead(); i++) {
        const b = c.pick('inn', (bx, by) => by > 0.3), p = c.P(b[0], b[1], 0.32), last = tier >= 4 && i === hits - 1;
        K.impact(p, { s: (last ? 0.85 : 0.3 + 0.25 * L) * k, lines: Math.round(last ? 14 : 4 + 5 * L), ring: tier >= 2 || last });
        S.A.set({ cx: b[0], cy: b[1], prog: 0.12 + 0.1 * L, amt: 0.75 });   // tint đủ đậm: đỏ pha xanh ngọc ở mức nhạt sẽ ra xám
        T.squash.set(i % 2 ? 1.14 : 0.85, i % 2 ? 0.86 : 1.12); T.flash('white', 0.05);
        const j = V(R(-1, 1), R(-0.3, 0.5), 0).normalize().multiplyScalar((last ? 0.12 : 0.05) * k);
        if (last) c.shake(0.18, 0.2);
        await run(c, last ? 0.3 : gap, (t, dt, q) => c.offset(j.x * (1 - q), j.y * (1 - q), 0, (i % 2 ? 1 : -1) * 0.05 * (1 - q)));
      }
      c.offset(0, 0, 0, 0);
      if (tier >= 2) c.set('water').K.droplets(c.head(0.05), { n: Math.round(2 + 3 * L), s: 0.32 * k, speed: 1.5, up: 1.8 });
      if (tier >= 4) K.dizzy(c.head(0.22, 0.1), { n: 3, r: 0.42 * k, life: 1.3, s: 0.7 });
      const p0 = S.A.prog, hold = (tier >= 4 ? 1.1 : 0.45) * D;
      await run(c, hold, (t, dt, q) => { S.A.prog = p0 * (1 - ease.in(q)); c.offset(0, 0, 0, tier >= 4 ? Math.sin(t * 5) * 0.1 * (1 - q) : 0); });   // vết ửng đỏ co lại (không nhạt dần → khỏi ra màu xám)
    } },
  // ───────────── MA ─────────────
  { key: 'ghost', vn: 'Ma', n: 'Hồn lìa khỏi xác', d: 'Người nhạt màu, mờ đi như hồn ma, ánh tím; tay ma từ bóng dưới chân trồi lên túm lấy (Vừa 1 tay → Mega 3 tay); Nặng trở lên: HỒN bị kéo lệch ra khỏi xác rồi nhập lại. Mega: cả sân tối sầm.',
    async run(c) {
      const { S, K, L, D, tier, k, T } = c, on = 0.3 * D, hold = 1.15 * D, off = 0.5 * D, tot = on + hold + off;
      S.A.set({ mode: 'tint', col: '#9c7ae0', kind: 'whole', prog: 1, amt: 0, ns: 4, na: 0.3 });
      S.rim({ col: '#b9a0ff', amt: 0, flick: 0.3, w: 1 });
      T.setOpacity(0.999);
      const g = c.feet(), r = camAx().r, nh = [0, 1, 2, 3][tier - 1];
      for (let i = 0; i < nh; i++) { const s = nh === 1 ? 0 : (i / (nh - 1) - 0.5) * 2; K.handUp(g.clone().addScaledVector(r, s * 0.42 * k).add(V(0, 0, 0.12)), { s: (0.42 + 0.2 * L) * k, life: hold + on * 0.5, delay: on * 0.3 + i * 0.08, lean: -s * 0.25 }); }
      if (tier >= 2) K.ghostFire(g.clone().addScaledVector(r, -c.side * 0.55 * k), { s: 0.38 * k, life: hold });
      if (tier >= 4 && K.dim) K.dim(0.55, hold);
      K.souls(c.head(0, 0.2), { n: tier >= 3 ? 2 : 1, s: 0.45 * k });
      let G = null;
      if (tier >= 3 && T.makeGhost) { G = T.makeGhost(new THREE.Color('#c8a8ff')); if (G) { G.material.opacity = 0; G.renderOrder = 16; Core.scene.add(G); } }
      const ts = ticker();
      try {
        await run(c, tot, (t, dt) => {
          const e = env(t, on, hold, off);
          S.desat = (0.25 + 0.5 * L) * e; S.A.amt = (0.25 + 0.35 * L) * e; S.rimAmt = 0.35 * L * e;
          T.mat.opacity = 1 - 0.5 * L * e;
          if (ts(dt, 0.6)) K.smoke(c.feet(), { n: 1, s: 0.55 * k, up: 0.3 });
          if (G) {   // hồn bị kéo lệch ra (lên + về phía sau), lắc lư, rồi nhập lại
            const m = T.mat.map; G.material.map.offset.copy(m.offset); G.material.map.repeat.copy(m.repeat);
            T.sprite.getWorldPosition(G.position); G.scale.copy(T.sprite.scale); G.center.copy(T.sprite.center);
            const pull = (t < on + hold * 0.75 ? ease.out(clamp((t - on * 0.5) / (hold * 0.6), 0, 1)) : 1 - ease.inOut(clamp((t - on - hold * 0.75) / (hold * 0.25 + off * 0.4), 0, 1))) * (tier >= 4 ? 1 : 0.6);
            const a = camAx();
            G.position.addScaledVector(a.u, 0.42 * k * pull).addScaledVector(a.r, (-c.side * 0.18 + Math.sin(t * 3) * 0.08) * k * pull).addScaledVector(a.f, 0.05);
            G.material.rotation = Math.sin(t * 2.4) * 0.15 * pull;
            G.material.opacity = 0.6 * Math.min(1, pull * 3);
          }
        });
      } finally { if (G) { Core.scene.remove(G); G.material.map.dispose(); G.material.dispose(); } T.setOpacity(1); }
    } },
  // ───────────── RỒNG ─────────────
  { key: 'dragon', vn: 'Rồng', n: 'Bóng rồng đè', d: 'Một BÓNG RỒNG lớn lướt qua đổ tối từ đầu xuống chân, Pokémon RUN SỢ co rúm lại (run bần bật, hết cử động), năng lượng chàm nứt quanh viền; Vừa: vảy rồng văng; Nặng: con rồng bay vụt qua trên đầu; Mega: long khí cuộn quanh.',
    async run(c) {
      const { S, K, L, D, tier, k, T } = c, on = 0.2 * D, hold = 1.0 * D, off = 0.5 * D, tot = on + hold + off, as0 = T.animSpeed;
      const pass = on + 0.55 * hold;
      S.A.set({ mode: 'mix', col: '#120c28', kind: 'bandY', ns: 4, na: 0.3, amt: 0.6 + 0.3 * L, prog: 1.4, cx: 0.25 + 0.25 * L });
      S.rim({ col: '#8a6cff', amt: 0, flick: 0.5, w: 1 });
      S.B.set({ mode: 'mul', col: '#6f6aa8', kind: 'whole', prog: 1, amt: 0, ns: 3, na: 0 });   // sau khi bóng qua: tái đi vì sợ
      if (tier >= 2) K.scalesBurst(c.center(0.25), { n: Math.round(3 + 6 * L), s: 0.5 * k, speed: 2 });
      if (tier >= 3) {
        const g = c.feet(), a = camAx(), s0 = c.side, W = 2.6 * k;
        K.serpent((t) => { const q = t / (1.0 + 0.3 * L); return g.clone().addScaledVector(a.r, s0 * W * (1 - 2 * q)).add(V(0, (1.5 + 0.35 * Math.sin(q * 9)) * k + T.height * 0.6, 0)).addScaledVector(a.f, -0.3 + 0.3 * Math.sin(q * 6)); },
          { dur: 1.0 + 0.3 * L, n: Math.round(8 + 6 * L), s: (0.45 + 0.25 * L) * k });
      }
      if (tier >= 4) K.qiCoil(c.feet(), { r: 0.6 * k, h: 1.6 * k, life: 1.2, s: 0.6 });
      try {
        await run(c, tot, (t, dt) => {
          const e = env(t, on, hold, off);
          S.A.prog = 1.4 - 1.9 * clamp(t / pass, 0, 1);            // dải tối lướt từ đầu xuống chân
          S.A.amt = t < pass ? 0.6 + 0.3 * L : 0;
          S.rimAmt = 0.5 * L * e;
          S.B.amt = (0.15 + 0.4 * L) * e * clamp((t - on * 0.6) / (pass - on * 0.6), 0, 1);
          T.animSpeed = as0 * (1 - 0.7 * e);
          const tr = t > on * 0.5 && t < on + hold ? (0.012 + 0.025 * L) * k : 0;
          c.offset(R(-1, 1) * tr, 0, 0);
          if (t < on + hold) T.squash.set(1 - 0.06 * e, 1 - 0.07 * e);
        });
      } finally { T.animSpeed = as0; }
    } },
  // ───────────── BÓNG TỐI ─────────────
  { key: 'dark', vn: 'Bóng Tối', n: 'Mực đen nuốt', d: 'Mực đen BÒ từ bóng dưới chân lên nuốt dần thân người (mép mực đỏ thẫm): Nhẹ tới gối, Nặng tới ngực, Mega nuốt trọn thành bóng đen chỉ còn ĐÔI MẮT đỏ; vũng mực + xúc tu dưới chân; rồi mực rút xuống.',
    async run(c) {
      const { S, K, L, D, tier, k } = c, on = 0.4 * D, hold = 0.95 * D, off = 0.5 * D, tot = on + hold + off;
      const goal = [0.22, 0.4, 0.58, 1.05][tier - 1];          // mực lên tới: gối · bụng · ngực · nuốt trọn
      S.A.set({ mode: 'mix', col: '#08050d', kind: 'up', ns: 4.5, na: 0.6, amt: 0.97, prog: 0, edge: '#c81a3c', edgeAmt: 0 });
      K.inkAt(c.feet(), { s: (0.3 + 0.3 * L) * k, life: tot, grow: on });
      if (tier >= 3) { const g = c.feet(), r = camAx().r; for (const s of [-1, 1]) K.tendril(g.clone().addScaledVector(r, s * 0.4 * k).add(V(0, 0, 0.1)), { h: (0.7 + 0.4 * L) * k, s: 0.55 * k, life: on + hold, lean: s * 0.2 }); }
      if (tier >= 4) { K.eyesAt(c.P(0.5, 0.74, 0.35), { s: 0.42 * k, life: hold, delay: on }); if (K.dim) K.dim(0.45, hold); }
      const ts = ticker();
      await run(c, tot, (t, dt) => {
        const g = ease.inOut(clamp(t / on, 0, 1)), f = t > on + hold ? ease.inOut((t - on - hold) / off) : 0;
        S.A.prog = goal * g * (1 - f); S.A.edgeAmt = 0.85 * (1 - f) * (S.A.prog < 1.15 ? 1 : 0);
        if (ts(dt, 0.4)) K.smoke(c.feet(), { n: 1, s: 0.5 * k });
      });
    } },
  // ───────────── THÉP ─────────────
  { key: 'steel', vn: 'Thép', n: 'Vết chém', d: 'Vết chém sáng trắng CẮT NGANG người, nửa hình bên kia vết cắt bị LỆCH đi một nhịp rồi khớp lại, tia lửa kim loại toé theo đường chém, loé bạc "keng" (Nhẹ 1 vết nhỏ không lệch → Mega 3 vết + mảnh vụn).',
    async run(c) {
      const { S, K, L, D, tier, k, T } = c, n = [1, 1, 2, 3][tier - 1], shift = [0, 0.035, 0.05, 0.07][tier - 1];
      S.rim({ col: '#eef3fa', amt: 0, flick: 0, w: 1 });
      for (let i = 0; i < n && !c.dead(); i++) {
        const ang = i === 2 ? R(-0.12, 0.12) : (i % 2 ? 1 : -1) * R(0.5, 0.85) * c.side, nx = -Math.sin(ang), ny = Math.cos(ang);
        const [x0, y0, x1, y1] = boxOf(T), cx = x0 + (x1 - x0) * R(0.42, 0.58), cy = y0 + (y1 - y0) * R(0.4, 0.62);
        const ends = [-1, 1].map((s) => c.L2W(cx + Math.cos(ang) * s * 0.32, cy + Math.sin(ang) * s * 0.32, 0.3));
        K.sparks(ends[0], { n: Math.round(3 + 6 * L), s: 0.5 * k, speed: 3 }); K.sparks(ends[1], { n: Math.round(2 + 4 * L), s: 0.5 * k, speed: 3 });
        K.glint(c.center(0.35), { s: (0.5 + 0.3 * L) * k });
        if (tier >= 3) K.chips(c.center(0.3), { n: Math.round(2 + 3 * L), s: 0.6 * k });
        T.flash([2, 2, 2.3], 0.08); T.squash.set(1.06, 0.94);
        if (tier >= 4 && i === n - 1) c.shake(0.12, 0.15);
        await run(c, 0.5, (t, dt, q) => {
          const sh = t < 0.05 ? 0 : t < 0.26 ? shift * ease.out(Math.min(1, (t - 0.05) / 0.05)) : shift * (1 - ease.inOut(Math.min(1, (t - 0.26) / 0.14)));
          S.slice(nx, ny, sh, (0.6 + 0.6 * L) * Math.max(0, 1 - t / 0.42), cx, cy);
          S.rimAmt = 0.6 * Math.max(0, 1 - t / 0.3);
        });
      }
      S.slice(0, 0, 0, 0);
      await wait(c, 0.25 * D);
    } },
  // ───────────── ĐÁ ─────────────
  { key: 'rock', vn: 'Đá', n: 'Đá đè chân', d: 'Đá rơi CHỒNG quanh chân giữ chặt (Nhẹ 2 hòn → Mega 9 hòn), mỗi hòn rơi xuống người bị nén lún một nhịp, bụi đá phủ chân; cuối cùng đá vỡ tung.',
    async run(c) {
      const { S, K, L, D, tier, k, T } = c, nr = [2, 4, 6, 9][tier - 1], on = 0.5 * D, hold = 0.9 * D, off = 0.45, tot = on + hold + off;
      const g = c.feet(), a = camAx(), W = Math.max(0.5, T.width) * 0.5;
      const fwd = V(a.f.x, 0, a.f.z).normalize();
      const lands = [];
      for (let i = 0; i < nr; i++) {
        const ang = (i / nr) * 6.283 + R(-0.3, 0.3), rr = W * R(0.75, 1.15), dl = (i / nr) * on * 0.8;
        const p = g.clone().addScaledVector(a.r, Math.cos(ang) * rr).addScaledVector(fwd, Math.sin(ang) * rr * 0.55 + 0.05);
        const s = R(0.17, 0.27) * k * (0.85 + 0.35 * L);
        K.rock({ pos: p.clone().add(V(0, 1.6 * k + R(0, 0.5), 0)), vel: V(0, -2, 0), s: V(s * R(0.9, 1.3), s * R(0.7, 1), s * R(0.9, 1.3)), spin: 3, life: tot - dl, delay: dl, bounce: 0.15 });
        lands.push(dl + 0.42);
      }
      S.A.set({ mode: 'tint', col: '#b3a486', kind: 'up', ns: 8, na: 0.6, amt: 0, prog: 0 });
      let li = 0, broke = false;
      await run(c, tot, (t, dt) => {
        const e = env(t, on, hold, off);
        while (li < lands.length && t >= lands[li]) { li++; T.squash.set(1.08, 0.86); K.dust(g, { n: 1, s: 0.45 * k }); if (tier >= 3) c.shake(0.04, 0.08); }
        S.A.prog = (0.15 + 0.35 * L) * e; S.A.amt = 0.55 * e;
        if (t > on && t < on + hold) T.squash.set(1 + 0.04 * L, 1 - (0.04 + 0.08 * L));
        if (!broke && t > on + hold) { broke = true; K.shatter(g.clone().add(V(0, 0.15, 0)), { s: 0.35 * k, n: Math.round(2 + 3 * L) }); T.squash.set(0.9, 1.15); }
      });
    } },
  // ───────────── BỌ ─────────────
  { key: 'bug', vn: 'Bọ', n: 'Bọ bò lổm ngổm', d: 'Bọ nhỏ BÒ lổm ngổm trên khắp người (Nhẹ 3 con → Mega 14 con), người cựa quậy khó chịu; Vừa trở lên: tơ dính căng ngang người; Mega: mạng nhện phủ lên; cuối cùng bọ bay tán loạn.',
    async run(c) {
      const { K, L, D, tier, k, T } = c, nb = [3, 6, 9, 14][tier - 1], on = 0.3, hold = 1.15 * D, off = 0.5, tot = on + hold + off;
      const walkers = [];
      for (let i = 0; i < nb; i++) {
        const b = c.pick('inn'), w = { bx: b[0], by: b[1], a: R(0, 6.28), sp: R(0.22, 0.4), flee: null, pos: c.P(b[0], b[1], 0.16) };
        walkers.push(w);
        K.bug(() => w.pos, { s: (0.4 + 0.08 * L) * k, life: tot, delay: i * 0.04, flap: 26, heat: 0.55 });
      }
      const nt = [0, 1, 2, 3][tier - 1];
      for (let i = 0; i < nt; i++) { const a = c.pick('edge', (bx) => bx < 0.3), b = c.pick('edge', (bx) => bx > 0.7); K.threadLine(c.P(a[0], a[1], 0.28), c.P(b[0], b[1], 0.28), { life: hold, delay: on + i * 0.15, w: 0.08 * k, n: 8 }); }
      if (tier >= 4) K.webAt(c.P(0.5, 0.55, 0.3), { s: 0.5 * k, life: hold, flat: false, delay: on });
      await run(c, tot, (t, dt) => {
        const f = t > on + hold ? (t - on - hold) / off : 0;
        for (const w of walkers) {
          if (f > 0) { if (!w.flee) w.flee = V(R(-1, 1), R(0.6, 1.4), R(-0.3, 0.6)).multiplyScalar(2.2); w.pos.addScaledVector(w.flee, dt); continue; }
          w.a += R(-4, 4) * dt;
          const nx = w.bx + Math.cos(w.a) * w.sp * dt, ny = w.by + Math.sin(w.a) * w.sp * dt;
          if (c.inside(nx, ny)) { w.bx = nx; w.by = ny; } else w.a += Math.PI * R(0.6, 1.4);
          c.P(w.bx, w.by, 0.16, w.pos);
        }
        const e = env(t, on, hold, off);
        c.offset(0, 0, 0, Math.sin(t * 14) * 0.05 * (0.5 + L) * e);
        if (t > on && t < on + hold) T.squash.set(1 + Math.sin(t * 11) * 0.03 * L, 1 - Math.sin(t * 11) * 0.03 * L);
      });
      K.wingDust(c.center(0.2), { n: 4 + 6 * L, r: 0.5 * k });
    } },
  // ───────────── TIÊN ─────────────
  { key: 'fairy', vn: 'Tiên', n: 'Bị mê hoặc', d: 'Người ửng hồng, viền sáng hồng, tim nhỏ nảy ra bay lên quanh đầu, bụi tiên lấp lánh; Pokémon đung đưa mơ màng (cử động chậm lại); Mega: bướm bay vòng quanh; cuối cùng lắc đầu tỉnh lại.',
    async run(c) {
      const { S, K, L, D, tier, k, T } = c, on = 0.2 * D, hold = 1.2 * D, off = 0.4, tot = on + hold + off, as0 = T.animSpeed;
      S.A.set({ mode: 'tint', col: '#ff9ed2', kind: 'radial', cx: 0.5, cy: 0.95, prog: 0, amt: 0.72, ns: 3.5, na: 0.45 });   // ửng hồng lan từ đầu xuống (phải đậm: hồng pha nhạt lên màu xanh sẽ ra xám)
      S.rim({ col: '#ffd6ee', amt: 0, flick: 0.1, outer: 0, outerCol: '#ff8cc8', w: 1 });
      if (tier >= 4) {
        const g = c.feet(), r = 0.65 * k;
        for (let i = 0; i < 2; i++) K.butterfly((q) => { const a = q * 6.283 * 1.3 + i * Math.PI; return g.clone().add(V(Math.cos(a) * r, T.height * (0.55 + 0.25 * Math.sin(q * 9 + i)), Math.sin(a) * r * 0.6)); }, { s: 0.5 * k, life: on + hold, delay: i * 0.1 });
        K.mist(c.feet(), { n: 2, s: 0.6 * k });
      }
      const th = ticker(), tg = ticker();
      try {
        await run(c, tot, (t, dt) => {
          const e = env(t, on, hold, off), f = t > on + hold ? (t - on - hold) / off : 0;
          S.A.prog = (0.12 + 0.72 * L) * e; S.rimAmt = (0.3 + 0.25 * L) * e; S.outer = tier >= 3 && e > 0.3 ? 1 : 0;
          T.animSpeed = as0 * (1 - 0.55 * e);
          const sway = f > 0 ? Math.sin(t * 30) * 0.12 * (1 - f) : Math.sin(t * 2.4) * (0.04 + 0.1 * L) * e;
          c.offset(0, Math.sin(t * 3) * 0.03 * k * L * e, 0, sway);
          if (t < on + hold && th(dt, 0.5 - 0.3 * L)) K.heart(c.P(R(0.25, 0.75), R(0.8, 1.05), 0.3), { s: (0.32 + 0.15 * L) * k, life: 1.1, vel: V(0, 0.7, 0) });
          if (tg(dt, 0.2)) K.glitter(c.head(0.05, 0.3), { n: Math.round(1 + 2 * L), r: 0.4 * k, s: 0.8 });
        });
      } finally { T.animSpeed = as0; }
    } },
  // ───────────── THƯỜNG ─────────────
  { key: 'normal', vn: 'Thường', n: 'Choáng + u đầu', d: 'Bị đập trúng đầu: CỤC U sưng phồng lên trên đỉnh đầu, sao vàng quay vòng (Nhẹ chỉ có u nhỏ → Mega 4 sao, u to), người lảo đảo; rồi u xẹp xuống.',
    async run(c) {
      const { S, K, L, D, tier, k, T, E } = c, ns = [0, 2, 3, 4][tier - 1], on = 0.14, hold = [0.4, 0.8, 1.1, 1.4][tier - 1] * Math.max(1, D), off = 0.3, tot = on + hold + off;
      const bump = new THREE.Sprite(new THREE.SpriteMaterial({ map: bumpTexture(), transparent: true, depthWrite: false }));
      bump.renderOrder = 16; bump.center.set(0.5, 0.2); Core.scene.add(bump);
      const bs = (0.16 + 0.16 * L) * k, bx = R(0.4, 0.6);
      S.A.set({ mode: 'tint', col: '#ff8a8a', kind: 'radial', cx: bx, cy: 0.98, ns: 5, na: 0.3, amt: 0, prog: 0 });
      K.flash(c.head(0, 0.3), { s: 0.4 * k });
      T.squash.set(0.86, 1.14);
      const head = V();
      for (let i = 0; i < ns; i++) {
        const a0 = (i / ns) * 6.283;
        E.spawn({ cell: 'star', pal: 'starG', pos: c.head(0.2), s: 0.3 * k, life: on + hold, heat: 1.0, dens: 1, occ: 0.1, erode: 0, spin: 5, sz: (q) => Math.min(1, q * 8) * Math.min(1, (1 - q) * 6),
          fn: (p, dt, q) => { const a = a0 + q * (on + hold) * 7, r = 0.4 * k; c.head(0.22, 0, head); p.pos.set(head.x + Math.cos(a) * r, head.y + Math.sin(a * 2) * 0.05, head.z + Math.sin(a) * r * 0.45); } });
      }
      try {
        await run(c, tot, (t, dt) => {
          const g = t < on ? ease.back(t / on) : t < on + hold ? 1 : 1 - ease.inOut((t - on - hold) / off);
          c.P(bx, 0.97, 0.12, bump.position);
          bump.scale.set(bs * g, bs * g * (1 + 0.06 * Math.sin(t * 12)), 1);
          S.A.prog = 0.16 * g; S.A.amt = 0.35 * g;
          c.offset(0, 0, 0, tier >= 2 ? Math.sin(t * 5) * (0.04 + 0.1 * L) * env(t, on, hold, off) : 0);
        });
      } finally { Core.scene.remove(bump); bump.material.dispose(); }
    } },
];
export const STATUS_BY = Object.fromEntries(STATUS.map((s) => [s.key, s]));

/**
 * Cho Pokémon T chịu hiệu ứng của hệ `type` ở hạng `tier` (1 Nhẹ · 2 Vừa · 3 Nặng · 4 Mega).
 * A (tuỳ chọn) = con đánh: để biết trúng bên nào, gió thổi hướng nào, đốm sinh lực bị hút về đâu.
 * Gọi lại trên cùng con thì hiệu ứng cũ tự dừng. Trả về Promise khi xong (đã trả da / cử động về như cũ).
 */
export async function applyStatus(T, type, tier = 4, { A = null } = {}) {
  const st = STATUS_BY[type] || STATUS_BY.normal;
  await Promise.all([loadSet(st.key), loadSet('normal'), st.key === 'fighting' ? loadSet('water') : null]);
  const c = makeCtx(T, A, st.key, tier);
  try { await st.run(c); }
  catch (e) { console.error('[status]', type, e); }
  finally { if (!c.dead()) { c.S.clear(); c.offset(0, 0, 0, 0); } else c.offset(0, 0, 0, 0); }
}
/** dừng hiệu ứng đang chạy trên T (nếu có) và trả da về như cũ */
export function clearStatus(T) { T._stTok = (T._stTok || 0) + 1; if (T._skin) T._skin.clear(); }
