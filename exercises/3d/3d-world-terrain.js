/**
 * 3d-world-terrain.js — ĐỊA HÌNH thế giới mở: độ cao, màu đất, nước.
 *
 *  - "Trường" (field) của mỗi mảnh 48 m: lưới 2 m chứa độ cao, màu, mức cỏ, mức cây, khu nào…
 *    Tính 1 lần rồi nhớ (tối đa ~140 mảnh gần đây), mọi phần khác (cỏ, cây, va chạm) đọc từ đây.
 *  - heightAt(x, z) / walkable(x, z) cho toạ độ thật bất kỳ (tự quy về canon → đi vòng không có rìa).
 *  - Lưới vẽ (mesh) mỗi mảnh: 1 m / 2 m / 4 m tuỳ khoảng cách & mức đồ họa, có "váy" che khe hở,
 *    pháp tuyến tính từ độ cao chung nên giáp ranh 2 mảnh không lộ đường nối.
 *  - Vân chi tiết nhỏ (tạo bằng code, lặp liền mạch) nhân lên màu đất.
 */
import { THREE, Core } from './3d-core.js';
import { WORLD, HALF, wrap, pnoise, pfbm, pridge, smooth, lerp, wdist } from './3d-world-noise.js';
import { ZONES, WILD, PLAZA_BIOME, PLAZA, ZONE_R, CHUNK, WATER_Y } from './3d-data-world.js';

export const STEP = 2;                       // độ phân giải trường (m)
const NS = CHUNK / STEP + 1;                 // 25 điểm mỗi cạnh
export const NCHUNK = WORLD / CHUNK;         // 20
const BIOMES = [...ZONES, WILD, PLAZA_BIOME];
export const B_WILD = ZONES.length, B_PLAZA = ZONES.length + 1;

const C = hex => new THREE.Color(hex);
const PAL = BIOMES.map(b => ({
  a: C(b.ground.a), b: C(b.ground.b), c: C(b.ground.c), dirt: C(b.ground.dirt), path: C(b.ground.path),
  sand: b.ground.sand ? C(b.ground.sand) : null, wet: b.ground.wetSand ? C(b.ground.wetSand) : null,
  rock: b.ground.rock.map(C),
}));
const PAVE = C('#d6cdb8'), PAVE2 = C('#bdb39c'), SNOWC = C('#f4f8fb'), ICE = C('#bfe3f2'), FOAM = C('#f4f8f6');

// ───────────────────────── Độ cao theo kiểu địa hình ─────────────────────────
// mỗi kiểu trả về [nền, địa thế lớn]; "địa thế lớn" (vách, núi) bị san phẳng gần đường bài
function profile(bi, x, z) {
  const Z = BIOMES[bi];
  switch (Z.profile) {
    case 'meadow': {
      const base = (pfbm(x, z, 96, 4, 11) - 0.5) * 5.5;
      const p = pfbm(x, z, 120, 3, 12);
      const feat = smooth(0.555, 0.585, p) * 7.5 + smooth(0.665, 0.69, p) * 5 + (pfbm(x, z, 7.5, 2, 13) - 0.5) * 1.4 * smooth(0.5, 0.58, p);
      return [base, feat];
    }
    case 'coast': {
      const len = Math.hypot(Z.x, Z.z), ux = Z.x / len, uz = Z.z / len;
      const u = (x - Z.x) * ux + (z - Z.z) * uz;                   // xa quảng trường → ra biển
      const base = (pfbm(x, z, 80, 3, 21) - 0.5) * 2.6 + 1.1 - smooth(16, 70, u + (pnoise(x, z, 40, 22) - 0.5) * 26) * 5.2;
      const feat = pridge(x, z, 60, 3, 23) * 7 * smooth(0.6, 0.7, pfbm(x, z, 120, 2, 24)) * (1 - smooth(10, 40, u));
      return [base, feat];
    }
    case 'mountain': {
      const d = Math.hypot(wrap(x - Z.x), wrap(z - Z.z));
      const base = (pfbm(x, z, 80, 4, 31) - 0.5) * 4.5;
      const feat = smooth(50, ZONE_R + 10, d) * pridge(x, z, 96, 4, 32) * 30 + pridge(x, z, 40, 3, 33) * 3.5;
      return [base, feat];
    }
    case 'mesa': {
      const base = (pfbm(x, z, 60, 3, 41) - 0.5) * 1.6;
      const p = pfbm(x, z, 96, 3, 42);
      const feat = smooth(0.52, 0.535, p) * 11 + smooth(0.63, 0.645, p) * 7 + (pfbm(x, z, 7.5, 2, 43) - 0.5) * 1.2 * smooth(0.5, 0.53, p);
      return [base, feat];
    }
    case 'garden': {
      const base = (pfbm(x, z, 80, 4, 51) - 0.5) * 3.6;
      const len = Math.hypot(Z.x, Z.z), px = Z.x + Z.x / len * 104, pz = Z.z + Z.z / len * 104;
      const pond = -smooth(26, 10, Math.hypot(wrap(x - px), wrap(z - pz)) + (pnoise(x, z, 20, 52) - 0.5) * 10) * 3.4;
      return [base, pond];
    }
    case 'wild': {
      const base = (pfbm(x, z, 120, 4, 61) - 0.5) * 7;
      const feat = pridge(x, z, 120, 4, 62) * 16 * smooth(0.35, 0.65, pfbm(x, z, 240, 2, 63)) + smooth(0.6, 0.63, pfbm(x, z, 96, 3, 64)) * 6;
      return [base, feat];
    }
    default: return [0.25, 0];
  }
}

/** Trọng số từng khu tại 1 điểm canon (tổng = 1) */
function weights(x, z, out) {
  let sum = 0;
  for (let i = 0; i < ZONES.length; i++) {
    const d = wdist(x, z, ZONES[i].x, ZONES[i].z);
    const w = 1 - smooth(ZONE_R - 22, ZONE_R + 38, d);
    out[i] = w; sum += w;
  }
  const dp = Math.hypot(x, z);
  const wp = 1 - smooth(PLAZA.r + 6, PLAZA.r + 34, dp);
  out[B_PLAZA] = wp; sum += wp;
  const ww = Math.max(0, 1 - sum);
  out[B_WILD] = ww; sum += ww;
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}

// ───────────────────────── Trường của 1 mảnh ─────────────────────────
let LAYOUT = null;
export function setLayout(L) { LAYOUT = L; fields.clear(); _lastK = -1; }
const fields = new Map();
const MAX_FIELDS = 150;
const key = (i, j) => i * 64 + j;
const modN = a => ((a % NCHUNK) + NCHUNK) % NCHUNK;

const _w = new Float32Array(BIOMES.length);
const _c = new THREE.Color(), _r = new THREE.Color();
/** Mảnh canon (ci, cj) phủ x ∈ [ci·48 − 480, …) */
let _lastK = -1, _lastF = null, _tick = 0;
export function getField(ci, cj) {
  ci = modN(ci); cj = modN(cj);
  const k = key(ci, cj);
  if (k === _lastK) return _lastF;
  let F = fields.get(k);
  if (F) {
    if (F._t !== _tick) { F._t = _tick; fields.delete(k); fields.set(k, F); }   // đưa lên đầu (LRU), không làm mỗi lần
    _lastK = k; _lastF = F; return F;
  }
  F = buildField(ci, cj);
  partial.delete(k);
  F._t = ++_tick;
  fields.set(k, F);
  _lastK = k; _lastF = F;
  if (fields.size > MAX_FIELDS) fields.delete(fields.keys().next().value);
  return F;
}
function newField(ci, cj) {
  const N = NS * NS;
  return {
    ci, cj, x0: ci * CHUNK - HALF, z0: cj * CHUNK - HALF,
    h: new Float32Array(N), col: new Float32Array(N * 3), rock: new Float32Array(N * 3),
    grass: new Float32Array(N), tree: new Float32Array(N), biome: new Uint8Array(N), path: new Float32Array(N),
    hmin: Infinity, hmax: -Infinity, row: 0,
  };
}
function buildField(ci, cj) { const F = newField(ci, cj); fieldRows(F, NS); return F; }
// ── dựng trường từng phần (chia nhỏ qua nhiều khung hình để không giật khi đi) ──
const partial = new Map();
export function fieldReady(ci, cj) { return fields.has(key(modN(ci), modN(cj))); }
/** Dựng tiếp trường của mảnh tới hạn `deadline` (performance.now). true = đã xong */
export function stepField(ci, cj, deadline) {
  ci = modN(ci); cj = modN(cj);
  const k = key(ci, cj);
  if (fields.has(k)) return true;
  let F = partial.get(k);
  if (!F) { F = newField(ci, cj); partial.set(k, F); }
  while (F.row < NS) { fieldRows(F, 1); if (performance.now() > deadline) break; }
  if (F.row < NS) return false;
  partial.delete(k);
  F._t = ++_tick; fields.set(k, F);
  if (fields.size > MAX_FIELDS) fields.delete(fields.keys().next().value);
  return true;
}
function fieldRows(F, count) {
  const j1 = Math.min(NS, F.row + count);
  for (let j = F.row; j < j1; j++) for (let i = 0; i < NS; i++) {
    const x = F.x0 + i * STEP, z = F.z0 + j * STEP, n = j * NS + i;
    weights(x, z, _w);
    const pi = LAYOUT ? LAYOUT.pathInfo(x, z) : { d: 99, kind: null };
    const pd = pi.d, cd = LAYOUT ? LAYOUT.clearDist(x, z) : 99;
    const mw = 1 - smooth(5, 16, Math.min(pd, cd + 2));             // vùng gần đường: bớt vách núi
    const m = 1 - smooth(pi.kind === 'road' ? 2.2 : 1.5, pi.kind === 'road' ? 4.6 : 3.6, pd + (pnoise(x, z, 3.75, 75) - 0.5) * 1.2);   // mặt đường đất
    const mc = 1 - smooth(-0.5, 2, cd);                               // khoảng trống quanh bài: phẳng, cỏ thấp
    const mf = Math.max(m, mc, 1 - smooth(2, 6, pd));                  // phần được san phẳng
    let hb = 0, hf = 0, top = 0, topW = 0;
    for (let b = 0; b < BIOMES.length; b++) {
      const w = _w[b]; if (w < 0.002) continue;
      const [pb, pf] = profile(b, x, z);
      hb += pb * w; hf += pf * w;
      if (w > topW) { topW = w; top = b; }
    }
    let h = hb + hf * (1 - mw * 0.92);
    // hồ của khu (3d-world-layout.js lakeAt): đáy sâu dần vào giữa, mép mềm; không đóng băng / không bị san cạn
    const le = LAYOUT && LAYOUT.lakeAt ? LAYOUT.lakeAt(x, z) : 9;
    if (le < 1.35) {
      // bờ thoai thoải (đi / cưỡi xuống nước được), đáy sâu dần vào giữa hồ
      const beachTop = WATER_Y + 0.25 + Math.max(0, le - 1.0) * 7;
      const depth = WATER_Y + 0.15 - 2.6 * smooth(1.0, 0.45, le);
      h = Math.min(h, lerp(h, le < 1.0 ? depth : beachTop, smooth(1.35, 1.05, le)));
    }
    // hồ ở núi tuyết đóng BĂNG (đi lên được); hẻm đá đỏ không có nước → lòng sông cạn
    let wSnow = 0, wCan = 0;
    for (let b = 0; b < BIOMES.length; b++) { if (BIOMES[b].key === 'snow') wSnow += _w[b]; else if (BIOMES[b].key === 'canyon') wCan += _w[b]; }
    let ice = 0;
    if (wSnow > 0.45 && h < WATER_Y + 0.2) { ice = smooth(0.45, 0.7, wSnow) * (1 - smooth(WATER_Y + 0.1, WATER_Y + 0.2, h)) * (1 - smooth(1.25, 1.05, le)); h = lerp(h, WATER_Y + 0.2, ice); }
    if (wCan > 0.45 && h < WATER_Y + 0.2) h = lerp(h, WATER_Y + 0.2, smooth(0.45, 0.7, wCan) * (1 - smooth(1.25, 1.05, le)));
    const hp = Math.max(hb * 0.6, WATER_Y + 1.15);                  // mặt đường: thoai thoải, cao hơn bãi cát, không ngập
    h = lerp(h, hp, mf);
    F.h[n] = h;
    F.hmin = Math.min(F.hmin, h); F.hmax = Math.max(F.hmax, h);
    F.biome[n] = top;
    F.path[n] = Math.max(m, mc * 0.6);

    // màu đất: pha trộn bảng màu các khu
    let r = 0, g = 0, bl = 0, rr = 0, rg = 0, rb = 0, grassy = 0, treey = 0;
    const n1 = pfbm(x, z, 15, 3, 71), n2 = pnoise(x, z, 3.75, 72), n3 = pfbm(x, z, 60, 2, 73);
    for (let b = 0; b < BIOMES.length; b++) {
      const w = _w[b]; if (w < 0.002) continue;
      const P = PAL[b], Bd = BIOMES[b];
      _c.copy(P.a).lerp(P.b, smooth(0.35, 0.75, n1)).lerp(P.c, smooth(0.5, 0.85, n2) * 0.5);
      let gm = Bd.grass ? Bd.grass.density : 0.7;
      // đất trống lốm đốm
      const bare = smooth(0.62, 0.72, n3) * 0.5;
      _c.lerp(P.dirt, bare); gm *= 1 - bare;
      // cát bãi biển / tuyết
      if (P.sand) { const s = 1 - smooth(WATER_Y + 0.35, WATER_Y + 1.05, h + (n2 - 0.5) * 0.3); _c.lerp(P.sand, s); if (P.wet) _c.lerp(P.wet, 1 - smooth(WATER_Y - 0.1, WATER_Y + 0.35, h)); gm *= 1 - s; }
      if (Bd.ground && Bd.ground === PLAZA_BIOME.ground) {
        const pave = 1 - smooth(PLAZA.r - 3, PLAZA.r + 2, Math.hypot(x, z));
        _c.copy(_c).lerp(PAVE, pave).lerp(PAVE2, pave * smooth(0.45, 0.6, pnoise(x, z, 2.5, 74)) * 0.5);
        gm *= 1 - pave;
      }
      if (BIOMES[b].snow) { const sn = smooth(1, 6, h) * 0.6 + 0.4; _c.lerp(SNOWC, sn * 0.75); }
      // đường đất
      _c.lerp(P.path, m * (0.75 + n2 * 0.25));
      r += _c.r * w; g += _c.g * w; bl += _c.b * w;
      _r.copy(P.rock[0]).lerp(P.rock[1], smooth(0.3, 0.7, n2)).lerp(P.rock[2], smooth(0.6, 0.9, n1) * 0.6);
      rr += _r.r * w; rg += _r.g * w; rb += _r.b * w;
      grassy += gm * w;
      treey += (BIOMES[b].treeDensity || 0) * w;
    }
    if (ice > 0) { _c.setRGB(r, g, bl).lerp(ICE, ice * (0.85 + n2 * 0.15)); r = _c.r; g = _c.g; bl = _c.b; grassy *= 1 - ice; }
    // bọt sóng: vệt sáng mỏng ngay mép nước
    if (h > WATER_Y - 0.05 && h < WATER_Y + 0.16 && ice < 0.5) { const f = (1 - Math.abs(h - (WATER_Y + 0.05)) / 0.11) * 0.55; _c.setRGB(r, g, bl).lerp(FOAM, Math.max(0, f)); r = _c.r; g = _c.g; bl = _c.b; }
    if (h < WATER_Y + 0.15) grassy = 0;
    F.col[n * 3] = r; F.col[n * 3 + 1] = g; F.col[n * 3 + 2] = bl;
    F.rock[n * 3] = rr; F.rock[n * 3 + 1] = rg; F.rock[n * 3 + 2] = rb;
    F.grass[n] = grassy * (1 - m * 0.9) * (1 - mc * 0.55);
    F.tree[n] = treey * smooth(3, 8, Math.min(pd, cd)) * (h < WATER_Y + 0.6 ? 0 : 1);
  }
  F.row = j1;
}

// ───────────────────────── Tra độ cao / đi được ─────────────────────────
function cellOf(x, z) {
  x = wrap(x); z = wrap(z);
  const gx = (x + HALF) / CHUNK, gz = (z + HALF) / CHUNK;
  const ci = Math.min(NCHUNK - 1, Math.floor(gx)), cj = Math.min(NCHUNK - 1, Math.floor(gz));
  return { F: getField(ci, cj), lx: (x + HALF) - ci * CHUNK, lz: (z + HALF) - cj * CHUNK };
}
/** Độ cao mặt đất (đã gồm gợn nhỏ) — toạ độ thật bất kỳ */
export function heightAt(x, z) {
  const { F, lx, lz } = cellOf(x, z);
  const fx = lx / STEP, fz = lz / STEP;
  const i = Math.min(NS - 2, Math.floor(fx)), j = Math.min(NS - 2, Math.floor(fz));
  const tx = fx - i, tz = fz - j, n = j * NS + i;
  const h = F.h;
  const a = h[n], b = h[n + 1], c = h[n + NS], d = h[n + NS + 1];
  return a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz + microAt(x, z, F, n);
}
function microAt(x, z, F, n) {
  return (pnoise(x, z, 3.75, 81) - 0.5) * 0.22 * (1 - F.path[n]);
}
/** Lấy giá trị trường gần nhất (grass, tree, biome, path) */
export function sampleAt(x, z) {
  const { F, lx, lz } = cellOf(x, z);
  const i = Math.min(NS - 1, Math.round(lx / STEP)), j = Math.min(NS - 1, Math.round(lz / STEP));
  const n = j * NS + i;
  return { F, n, grass: F.grass[n], tree: F.tree[n], biome: F.biome[n], path: F.path[n] };
}
/** Dốc (độ cao chênh mỗi mét) */
export function slopeAt(x, z) {
  const e = 0.8;
  const dx = heightAt(x + e, z) - heightAt(x - e, z), dz = heightAt(x, z + e) - heightAt(x, z - e);
  return Math.hypot(dx, dz) / (2 * e);
}
/** Đi được: không ngập nước, không quá dốc */
export function groundWalkable(x, z) {
  const h = heightAt(x, z);
  if (h < WATER_Y + 0.05) return false;
  return slopeAt(x, z) < 1.25;          // 01/12: cho leo dốc thoải hơn (chỉ chặn vách dựng đứng)
}
export function biomeAt(x, z) { return BIOMES[sampleAt(x, z).biome]; }
/** Độ cao ƯỚC LƯỢNG (không san đường, không cần dựng mảnh) — chỉ cho ảnh bản đồ toàn cảnh */
export function roughHeight(x, z) {
  x = wrap(x); z = wrap(z);
  weights(x, z, _w);
  let h = 0;
  for (let b = 0; b < BIOMES.length; b++) { const w = _w[b]; if (w < 0.01) continue; const [pb, pf] = profile(b, x, z); h += (pb + pf) * w; }
  const le = LAYOUT && LAYOUT.lakeAt ? LAYOUT.lakeAt(x, z) : 9;     // hồ của khu (để bản đồ lớn cũng thấy)
  if (le < 1.0) h = Math.min(h, WATER_Y - 0.6);
  else if (le < 1.35) h = Math.min(h, WATER_Y + 0.25 + (le - 1.0) * 7);   // bờ hồ thấp → điểm nhấn không đặt sát mép nước
  return h;
}
export function biomeIndexAt(x, z) {
  x = wrap(x); z = wrap(z);
  weights(x, z, _w);
  let top = 0; for (let b = 1; b < _w.length; b++) if (_w[b] > _w[top]) top = b;
  return top;
}
export { BIOMES };

// ───────────────────────── Vân chi tiết (lặp liền mạch) ─────────────────────────
let detailTex = null;
export function getDetailTex() {
  if (detailTex) return detailTex;
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'), img = g.createImageData(S, S);
  const k = WORLD / S;                                              // 1 px ↔ k m của nhiễu canon → lặp sau 256 px
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const wx = x * k - HALF, wz = y * k - HALF;
    const v = 0.74 + 0.26 * (pfbm(wx, wz, 120, 4, 91) * 0.55 + pnoise(wx, wz, 3.75, 92) * 0.45);
    const o = (y * S + x) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = Math.min(255, v * 262); img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  detailTex = new THREE.CanvasTexture(cv);
  detailTex.wrapS = detailTex.wrapT = THREE.RepeatWrapping;
  detailTex.colorSpace = THREE.SRGBColorSpace;
  detailTex.anisotropy = 4;
  return detailTex;
}

// ───────────────────────── Lưới vẽ 1 mảnh ─────────────────────────
const TEX_M = 5;                    // vân lặp mỗi 5 m (960 / 5 = 192 — số nguyên → liền mạch qua chỗ nối)
let groundMat = null, groundMatLite = null;
export function groundMaterial(lite) {
  if (lite) return groundMatLite || (groundMatLite = new THREE.MeshLambertMaterial({ vertexColors: true, map: getDetailTex() }));
  return groundMat || (groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: getDetailTex(), roughness: 0.96, metalness: 0 }));
}

/**
 * Lưới cho mảnh canon (ci, cj), bước `res` m (1/2/4). Toạ độ đỉnh tính từ góc mảnh (0…48),
 * vị trí thật do bên gọi đặt (để 1 lưới dùng được ở mọi lần đi vòng).
 */
export function buildChunkGeometry(ci, cj, res) {
  const F = getField(ci, cj);
  const n = CHUNK / res + 1;
  const vCount = n * n + 4 * n;                      // + váy
  const pos = new Float32Array(vCount * 3), nor = new Float32Array(vCount * 3), col = new Float32Array(vCount * 3), uv = new Float32Array(vCount * 2);
  const idx = [];
  const X0 = F.x0, Z0 = F.z0;
  const tmp = new THREE.Color();
  // độ cao lưới (có thêm 1 vòng viền) — tính 1 lần, pháp tuyến lấy từ hàng xóm
  const G = n + 2, HG = new Float32Array(G * G);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) HG[j * G + i] = heightAt(X0 + (i - 1) * res, Z0 + (j - 1) * res);
  const writeV = (vi, gi, gj) => {
    const lx = gi * res, lz = gj * res, wx = X0 + lx, wz = Z0 + lz;
    const c0 = (gj + 1) * G + gi + 1;
    const h = HG[c0];
    pos[vi * 3] = lx; pos[vi * 3 + 1] = h; pos[vi * 3 + 2] = lz;
    const hxp = HG[c0 + 1], hxm = HG[c0 - 1], hzp = HG[c0 + G], hzm = HG[c0 - G];
    let nx = -(hxp - hxm), ny = 2 * res, nz = -(hzp - hzm); const L = Math.hypot(nx, ny, nz); nx /= L; ny /= L; nz /= L;
    nor[vi * 3] = nx; nor[vi * 3 + 1] = ny; nor[vi * 3 + 2] = nz;
    const fi = Math.min(NS - 1, Math.round(lx / STEP)), fj = Math.min(NS - 1, Math.round(lz / STEP)), fn = fj * NS + fi;
    tmp.setRGB(F.col[fn * 3], F.col[fn * 3 + 1], F.col[fn * 3 + 2]);
    const slope = 1 - ny;
    if (slope > 0.14) {
      const rockK = smooth(0.2, 0.36, slope + (pnoise(wx, wz, 7.5, 93) - 0.5) * 0.14);
      if (rockK > 0) {
        const strata = 0.5 + 0.5 * Math.sin(h * 3.2 + pnoise(wx, wz, 15, 94) * 7);
        const crack = smooth(0.6, 0.7, pnoise(wx * 1.6, h * 2.4, 7.5, 95));
        const k = (0.82 + strata * 0.3) * (1 - crack * 0.4);
        tmp.lerp(_r.setRGB(F.rock[fn * 3] * k, F.rock[fn * 3 + 1] * k, F.rock[fn * 3 + 2] * k), rockK);
      }
    }
    const ao = 1 - Math.min(0.2, Math.max(0, (hxp + hxm + hzp + hzm) / 4 - h) * 0.35 / res);
    col[vi * 3] = tmp.r * ao; col[vi * 3 + 1] = tmp.g * ao; col[vi * 3 + 2] = tmp.b * ao;
    uv[vi * 2] = (wx + HALF) / TEX_M; uv[vi * 2 + 1] = (wz + HALF) / TEX_M;
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) writeV(j * n + i, i, j);
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  // váy: 4 cạnh thả xuống 2 m để che khe giữa 2 mảnh khác độ chi tiết
  let vi = n * n;
  const edges = [[i => i, () => 0], [i => i, () => n - 1], [() => 0, i => i], [() => n - 1, i => i]];
  edges.forEach(([fi, fj], e) => {
    const start = vi;
    for (let k = 0; k < n; k++) {
      const ii = fi(k), jj = fj(k), src = jj * n + ii;
      pos[vi * 3] = pos[src * 3]; pos[vi * 3 + 1] = pos[src * 3 + 1] - 2; pos[vi * 3 + 2] = pos[src * 3 + 2];
      nor.copyWithin(vi * 3, src * 3, src * 3 + 3); col.copyWithin(vi * 3, src * 3, src * 3 + 3); uv.copyWithin(vi * 2, src * 2, src * 2 + 2);
      vi++;
    }
    for (let k = 0; k < n - 1; k++) {
      const ii = fi(k), jj = fj(k), s0 = jj * n + ii, s1 = fj(k + 1) * n + fi(k + 1);
      const k0 = start + k, k1 = start + k + 1;
      if (e === 0 || e === 3) idx.push(s0, k0, s1, s1, k0, k1); else idx.push(s0, s1, k0, s1, k1, k0);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

// ───────────────────────── Nước ─────────────────────────
/** Một tấm nước lớn đi theo camera (chỗ nào đất thấp hơn mặt nước thì thấy biển / hồ) */
export function makeWater(lite) {
  const geo = new THREE.PlaneGeometry(1, 1, 1, 1); geo.rotateX(-Math.PI / 2);
  let mat;
  if (lite) mat = new THREE.MeshLambertMaterial({ color: '#3f8fc0', transparent: true, opacity: 0.85 });
  else {
    mat = new THREE.ShaderMaterial({
      transparent: true, fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
        uTime: { value: 0 }, uDeep: { value: new THREE.Color('#1f6f9e') }, uShallow: { value: new THREE.Color('#4fb7c9') },
        uSky: { value: new THREE.Color('#bfe0f5') }, uSun: { value: new THREE.Vector3(0.4, 0.8, 0.3) },
      }]),
      vertexShader: `varying vec3 vW; varying vec3 vV;
        #include <fog_pars_vertex>
        void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; vV = cameraPosition - w.xyz;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `uniform float uTime; uniform vec3 uDeep, uShallow, uSky, uSun; varying vec3 vW; varying vec3 vV;
        #include <fog_pars_fragment>
        void main(){
          vec2 p = vW.xz;
          float w1 = sin(p.x*0.35 + uTime*1.3) * cos(p.y*0.31 - uTime*1.1);
          float w2 = sin(p.x*1.1 - p.y*0.9 + uTime*2.2) * 0.5;
          float w3 = sin(p.x*2.7 + p.y*2.3 - uTime*3.1) * 0.25;
          vec3 n = normalize(vec3((w1+w2+w3)*0.16, 1.0, (w1-w2+w3)*0.16));
          vec3 v = normalize(vV);
          float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
          vec3 c = mix(uShallow, uDeep, 0.55 + w1*0.12);
          c = mix(c, uSky, 0.15 + fres*0.6);
          vec3 h = normalize(normalize(uSun) + v);
          c += vec3(1.0, 0.95, 0.85) * pow(max(dot(n, h), 0.0), 120.0) * 1.4;
          gl_FragColor = vec4(c, 0.88);
          #include <fog_fragment>
        }`,
    });
  }
  const m = new THREE.Mesh(geo, mat);
  m.scale.set(700, 1, 700);
  m.position.y = WATER_Y;
  m.renderOrder = 2;
  return m;
}
