/**
 * 3d-world-flora.js — CÂY, ĐÁ, BỤI, HOA cho thế giới mở (tất cả dựng bằng code).
 *
 *  - Mẫu cây: thông, cây lá rộng, dừa, thông tuyết, anh đào, cây tán tròn, cây khô, xương rồng.
 *    Mỗi mẫu có 2 bản: chi tiết (gần) và đơn giản (xa).
 *  - Mỗi mảnh 48 m tự "gieo" cây/đá theo trường địa hình (khu nào cây nấy, tránh đường & bài),
 *    vị trí cố định theo mảnh canon → đi vòng quay lại vẫn y như cũ.
 *  - Mỗi loại 1 lần vẽ (Pool = InstancedMesh gom nhiều mảnh) → ít lần vẽ, nhẹ cho điện thoại.
 *  - Cây/đá cũng là vật cản (obstacles) cho đi lại.
 */
import { THREE } from './3d-core.js';
import { rand2, pnoise, smooth, wrap } from './3d-world-noise.js';
import { getField, heightAt, slopeAt, sampleAt, BIOMES, NCHUNK } from './3d-world-terrain.js';
import { CHUNK, WATER_Y } from './3d-data-world.js';
import { patchSway } from './3d-world-grass.js';

// ───────────────────────── Dựng hình (gộp nhiều khối, tô màu theo đỉnh) ─────────────────────────
function paint(g, color, jitter = 0, seed = 1) {
  const c = new THREE.Color(color), n = g.attributes.position.count, col = new Float32Array(n * 3), t = new THREE.Color();
  for (let i = 0; i < n; i++) { t.copy(c).offsetHSL(0, 0, (rand2(i, seed, 3) - 0.5) * jitter); col.set([t.r, t.g, t.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
function merge(list) {
  const geos = list.map(g => (g.index ? g.toNonIndexed() : g));
  let n = 0; geos.forEach(g => { n += g.attributes.position.count; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  geos.forEach(g => {
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3);
    o += g.attributes.position.count;
  });
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  m.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  m.setAttribute('color', new THREE.BufferAttribute(col, 3));
  m.computeBoundingSphere();
  return m;
}
function jitterGeo(g, amt, seed, keepBottom = true) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (keepBottom && y <= g.boundingBox?.min.y + 0.01) continue;
    const k = 1 + (rand2(i, seed, 5) - 0.5) * amt;
    p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, y + (rand2(seed, i, 6) - 0.5) * amt * 0.3);
  }
  g.computeVertexNormals();
  return g;
}
/** Sơn trắng mặt trên (tuyết đọng) */
function snowCap(g, amount = 0.7) {
  const n = g.attributes.normal, c = g.attributes.color, w = new THREE.Color('#f4f8fc'), t = new THREE.Color();
  for (let i = 0; i < n.count; i++) {
    const k = smooth(0.35, 0.8, n.getY(i)) * amount;
    if (k <= 0) continue;
    t.setRGB(c.getX(i), c.getY(i), c.getZ(i)).lerp(w, k);
    c.setXYZ(i, t.r, t.g, t.b);
  }
  return g;
}

const TRUNK = '#5a4030';
function pineGeo(lite, snowy) {
  const parts = [];
  const tr = new THREE.CylinderGeometry(0.16, 0.3, 3.2, lite ? 5 : 7); tr.translate(0, 1.6, 0); parts.push(paint(tr, TRUNK, 0.1, 1));
  const layers = lite ? 3 : 8, green = snowy ? '#2f5a4a' : '#2c5541';
  for (let i = 0; i < layers; i++) {
    const t = i / layers, r = (1 - t) * 2.6 + 0.35, h = lite ? 3.4 : 2.1;
    const cg = new THREE.ConeGeometry(r, h, lite ? 7 : 11, 1, false);
    cg.computeBoundingBox();
    if (!lite) jitterGeo(cg, 0.38, i * 7 + 3, false);
    cg.translate(0, 2.2 + t * (lite ? 6.6 : 7.6) + h / 2, 0);
    cg.rotateY(i * 1.3);
    paint(cg, new THREE.Color(green).offsetHSL(0, 0, (t - 0.4) * 0.12), lite ? 0.03 : 0.08, i + 9);
    parts.push(cg);
  }
  const g = merge(parts);
  if (snowy) snowCap(g, 0.85);
  return g;
}
function broadGeo(lite, color = '#4f8a32', trunk = TRUNK, puff = 1) {
  const parts = [];
  const tr = new THREE.CylinderGeometry(0.2, 0.34, 3.6, lite ? 5 : 8); tr.translate(0, 1.8, 0); parts.push(paint(tr, trunk, 0.1, 2));
  if (!lite) {
    for (const [a, l] of [[0.7, 1.6], [2.6, 1.4], [4.4, 1.5]]) {
      const br = new THREE.CylinderGeometry(0.07, 0.12, l, 5); br.translate(0, l / 2, 0); br.rotateZ(0.8); br.rotateY(a); br.translate(0, 2.6, 0);
      parts.push(paint(br, trunk, 0.1, 3));
    }
  }
  const blobs = lite ? [[0, 4.6, 0, 2.5]] : [[0, 4.9, 0, 2.1], [1.3, 4.3, 0.4, 1.6], [-1.2, 4.4, -0.3, 1.7], [0.3, 4.2, -1.3, 1.6], [-0.4, 5.6, 0.6, 1.5], [0.6, 3.8, 1.2, 1.3]];
  blobs.forEach(([x, y, z, r], i) => {
    const s = new THREE.IcosahedronGeometry(r * puff, lite ? 0 : 1);
    if (!lite) jitterGeo(s, 0.3, i * 13 + 1, false);
    s.translate(x * puff, y, z * puff);
    paint(s, new THREE.Color(color).offsetHSL((rand2(i, 2, 1) - 0.5) * 0.03, 0, (y - 4.6) * 0.06), lite ? 0.04 : 0.1, i + 21);
    parts.push(s);
  });
  return merge(parts);
}
function palmGeo(lite) {
  const parts = [];
  const seg = lite ? 3 : 7, H = 6.8;
  let prev = new THREE.Vector3(0, 0, 0);
  for (let i = 0; i < seg; i++) {
    const t = (i + 1) / seg, p = new THREE.Vector3(Math.sin(t * 1.2) * 1.3, t * H, 0);
    const len = p.distanceTo(prev);
    const c = new THREE.CylinderGeometry(0.2 - t * 0.06, 0.26 - t * 0.06, len * 1.04, lite ? 5 : 7);
    c.translate(0, len / 2, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().sub(prev).normalize());
    c.applyQuaternion(q); c.translate(prev.x, prev.y, prev.z);
    paint(c, i % 2 ? '#8a6a48' : '#7a5c3e', 0.06, i + 31);
    parts.push(c); prev = p;
  }
  const top = prev.clone();
  const fronds = lite ? 5 : 8;
  for (let f = 0; f < fronds; f++) {
    const a = f / fronds * Math.PI * 2, L = 3.4, n = lite ? 2 : 5;
    const pos = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, w = Math.sin(t * Math.PI) * 0.55 + 0.05, droop = -t * t * 2.1 + t * 0.6;
      const x = Math.cos(a) * t * L, z = Math.sin(a) * t * L;
      const px = -Math.sin(a) * w, pz = Math.cos(a) * w;
      pos.push(top.x + x - px, top.y + droop, top.z + z - pz, top.x + x + px, top.y + droop - 0.08, top.z + z + pz);
      if (i < n) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    parts.push(paint(g, new THREE.Color('#3f8f34').offsetHSL(0, 0, (rand2(f, 4, 2) - 0.5) * 0.1), 0.06, f + 41));
  }
  return merge(parts);
}
function deadGeo(lite) {
  const parts = [];
  const tr = new THREE.CylinderGeometry(0.12, 0.28, 4, lite ? 4 : 6); tr.translate(0, 2, 0); parts.push(paint(tr, '#6b5442', 0.1, 51));
  if (!lite) [[0.6, 2.2, 1.6], [2.5, 2.9, 1.3], [4.3, 3.4, 1.1], [1.4, 3.6, 0.9]].forEach(([a, y, l], i) => {
    const b = new THREE.CylinderGeometry(0.04, 0.09, l, 4); b.translate(0, l / 2, 0); b.rotateZ(0.9 - i * 0.1); b.rotateY(a); b.translate(0, y, 0);
    parts.push(paint(b, '#6b5442', 0.1, 52 + i));
  });
  return merge(parts);
}
function cactusGeo(lite) {
  const parts = [], col = '#4f8a3c', s = lite ? 6 : 10;
  const body = new THREE.CapsuleGeometry(0.32, 3, 3, s); body.translate(0, 1.8, 0); parts.push(paint(body, col, 0.06, 61));
  if (!lite) [[1, 1.6, 0.9], [-1, 2.2, 0.7]].forEach(([d, y, h], i) => {
    const a = new THREE.CapsuleGeometry(0.2, 0.5, 2, 8); a.rotateZ(Math.PI / 2); a.translate(d * 0.5, y, 0); parts.push(paint(a, col, 0.06, 62 + i));
    const u = new THREE.CapsuleGeometry(0.19, h, 2, 8); u.translate(d * 0.8, y + h / 2 + 0.1, 0); parts.push(paint(u, col, 0.06, 64 + i));
  });
  return merge(parts);
}
function rockGeo(lite, seed = 1) {
  const g = new THREE.IcosahedronGeometry(1, lite ? 1 : 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const f = 0.7 + pnoise(x * 40 + seed * 7, z * 40 + y * 30, 30, seed) * 0.45 + pnoise(x * 120, z * 120 + y * 90, 15, seed + 1) * 0.15;
    p.setXYZ(i, x * f * 1.15, Math.max(-0.35, y * f * 0.72), z * f);
  }
  g.computeVertexNormals();
  return paint(g.index ? g.toNonIndexed() : g, '#ffffff', 0.12, seed);
}
function bushGeo() {
  const parts = [];
  [[0, 0.45, 0, 0.6], [0.45, 0.35, 0.2, 0.45], [-0.4, 0.38, -0.15, 0.5], [0.1, 0.55, -0.4, 0.42]].forEach(([x, y, z, r], i) => {
    const s = new THREE.IcosahedronGeometry(r, 1); jitterGeo(s, 0.25, i + 71, false); s.translate(x, y, z);
    parts.push(paint(s, '#ffffff', 0.12, i + 72));
  });
  return merge(parts);
}
function flowerGeo() {
  const parts = [];
  for (let i = 0; i < 7; i++) {
    const a = rand2(i, 1, 81) * 6.28, r = rand2(i, 2, 82) * 0.45;
    const s = new THREE.OctahedronGeometry(0.07 + rand2(i, 3, 83) * 0.03, 0);
    s.translate(Math.cos(a) * r, 0.28 + rand2(i, 4, 84) * 0.25, Math.sin(a) * r);
    parts.push(paint(s, '#ffffff', 0.08, i + 85));
  }
  return merge(parts);
}

// ── cây trên nước (30/11): lá súng, sen hồng, lau sậy ven bờ ──
function lilyGeo(withFlower) {
  const parts = [];
  const pad = new THREE.CircleGeometry(0.55, 14, 0.3, Math.PI * 2 - 0.3); pad.rotateX(-Math.PI / 2);
  parts.push(paint(pad.toNonIndexed(), '#3f8f3a', 0.14, 141));
  if (withFlower) {
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2;
      const pt = new THREE.SphereGeometry(0.1, 6, 4); pt.scale(0.7, 0.5, 1.7);
      pt.rotateX(-0.75); pt.translate(0, 0.12, 0.12); pt.rotateY(a); pt.translate(0.12, 0.02, 0.05);
      parts.push(paint(pt.toNonIndexed(), i % 2 ? '#f48ab8' : '#ffc2dc', 0.08, 142 + i));
    }
    const c = new THREE.SphereGeometry(0.06, 6, 4); c.translate(0.12, 0.16, 0.05);
    parts.push(paint(c.toNonIndexed(), '#ffd84a', 0.05, 150));
  }
  return merge(parts);
}
function reedGeo() {
  const parts = [];
  for (let i = 0; i < 7; i++) {
    const h = 0.9 + rand2(i, 1, 161) * 0.7;
    const b = new THREE.PlaneGeometry(0.07, h, 1, 3);
    const pos = b.attributes.position;
    for (let k = 0; k < pos.count; k++) { const y = pos.getY(k) + h / 2; pos.setX(k, pos.getX(k) * (1 - y / h * 0.85)); pos.setZ(k, (y / h) ** 2 * 0.25); pos.setY(k, y); }
    b.rotateY(rand2(i, 2, 162) * 6.28); b.translate((rand2(i, 3, 163) - 0.5) * 0.5, 0, (rand2(i, 4, 164) - 0.5) * 0.5);
    parts.push(paint(b.toNonIndexed(), i % 2 ? '#6f9a3a' : '#8fb04a', 0.12, 165 + i));
    if (i < 3) {
      const t = new THREE.CapsuleGeometry(0.045, 0.2, 2, 6); t.translate((rand2(i, 3, 163) - 0.5) * 0.5, h + 0.05, (rand2(i, 4, 164) - 0.5) * 0.5 + 0.2);
      parts.push(paint(t.toNonIndexed(), '#6b4428', 0.1, 175 + i));
    }
  }
  return merge(parts);
}

const KINDS = {
  pine: { geo: l => pineGeo(l, false), r: 0.6 },
  snowpine: { geo: l => pineGeo(l, true), r: 0.6 },
  broad: { geo: l => broadGeo(l), r: 0.7 },
  round: { geo: l => broadGeo(l, '#6fae3e', TRUNK, 1.1), r: 0.7 },
  blossom: { geo: l => broadGeo(l, '#f4a6c8', '#6a4a3e', 1), r: 0.7 },
  palm: { geo: l => palmGeo(l), r: 0.5 },
  dead: { geo: l => deadGeo(l), r: 0.5 },
  cactus: { geo: l => cactusGeo(l), r: 0.5 },
};

// ───────────────────────── Pool: nhiều mảnh chung 1 lần vẽ ─────────────────────────
class Pool {
  constructor(scene, geo, mat, cap, { shadow = false, receive = false } = {}) {
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, new THREE.Color());
    this.mesh.count = 0; this.mesh.frustumCulled = false;
    this.mesh.castShadow = shadow; this.mesh.receiveShadow = receive;
    this.cap = cap; this.used = 0; this.blocks = [];       // [{ key, start, n }]
    scene.add(this.mesh); this.scene = scene;
  }
  add(key, items, ox, oz) {
    if (!items.length) return;
    const n = Math.min(items.length, this.cap - this.used); if (n <= 0) return;
    const M = this.mesh, m = new THREE.Matrix4(), start = this.used;
    for (let i = 0; i < n; i++) {
      const it = items[i];
      m.copy(it.m); m.elements[12] += ox; m.elements[14] += oz;
      M.setMatrixAt(start + i, m); M.setColorAt(start + i, it.c);
    }
    this.blocks.push({ key, start, n });
    this.used += n; M.count = this.used;
    M.instanceMatrix.needsUpdate = true; M.instanceColor.needsUpdate = true;
  }
  remove(key) {
    const bi = this.blocks.findIndex(b => b.key === key); if (bi < 0) return;
    const b = this.blocks[bi], M = this.mesh;
    const end = b.start + b.n;
    M.instanceMatrix.array.copyWithin(b.start * 16, end * 16, this.used * 16);
    M.instanceColor.array.copyWithin(b.start * 3, end * 3, this.used * 3);
    for (let i = bi + 1; i < this.blocks.length; i++) this.blocks[i].start -= b.n;
    this.blocks.splice(bi, 1);
    this.used -= b.n; M.count = this.used;
    M.instanceMatrix.needsUpdate = true; M.instanceColor.needsUpdate = true;
  }
  has(key) { return this.blocks.some(b => b.key === key); }
  dispose() { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.dispose(); }
}

// ───────────────────────── Gieo cây / đá cho 1 mảnh canon ─────────────────────────
const floraCache = new Map();
let EXCL = [];                     // vòng tròn không mọc cây/đá (quanh điểm nhấn các khu)
export function setFloraExclusions(list) { EXCL = list; floraCache.clear(); }
/** Thêm vùng không mọc cây (VD quanh Cây Thế Giới) */
export function addFloraExclusions(list) { EXCL = EXCL.concat(list); floraCache.clear(); }
/** Xoá bộ nhớ đệm cây cỏ (sau khi đặt vùng đặc thù) */
export function refreshFlora() { floraCache.clear(); }
const excluded = (x, z) => EXCL.some(c => wrap(c.x - x) ** 2 + wrap(c.z - z) ** 2 < c.r * c.r);
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3();
function pickKind(trees, r) {
  let acc = 0; const tot = Object.values(trees).reduce((a, b) => a + b, 0);
  for (const [k, w] of Object.entries(trees)) { acc += w / tot; if (r <= acc) return k; }
  return Object.keys(trees)[0];
}
/** Danh sách cây/đá/bụi/hoa của mảnh (toạ độ canon); cached */
export function chunkFlora(ci, cj) {
  const k = ci * 64 + cj;
  if (floraCache.has(k)) return floraCache.get(k);
  const F = getField(ci, cj);
  const out = { trees: {}, rocks: [], bushes: [], flowers: [], obstacles: [], lily: [], lotus: [], reeds: [] };
  const CELLT = 4.5, nT = Math.floor(CHUNK / CELLT);
  const col = new THREE.Color();
  for (let j = 0; j < nT; j++) for (let i = 0; i < nT; i++) {
    const r1 = rand2(ci * 97 + i, cj * 89 + j, 101), r2 = rand2(ci * 31 + j, cj * 37 + i, 102), r3 = rand2(i + ci * 7, j + cj * 11, 103);
    const x = F.x0 + (i + r1) * CELLT, z = F.z0 + (j + r2) * CELLT;
    const S = sampleAt(x, z), B = BIOMES[S.biome];
    const h = heightAt(x, z);
    if (h < WATER_Y + 0.3) continue;
    if (EXCL.length && excluded(x, z)) continue;
    if (window.__t3dGrassSkip && window.__t3dGrassSkip(x, z)) continue;          // vùng đặc thù: không cây / đá tự nhiên
    const sl = slopeAt(x, z);
    // đá: hay nằm ở vách dốc
    const rockP = (B.rocks || 0.2) * 0.06 + smooth(0.5, 1.2, sl) * 0.35;
    if (r3 < rockP && S.path < 0.2 && S.tree > 0.001 + (sl > 0.5 ? -1 : 0)) {
      const sc = 0.35 + rand2(i, j + ci, 104) * (sl > 0.6 ? 1.6 : 0.8);
      e3.set(rand2(i, j, 105) * 0.4, rand2(j, i, 106) * 6.28, 0); q.setFromEuler(e3);
      v3.set(x, h - sc * 0.15, z); s3.set(sc, sc * (0.7 + rand2(i, j, 107) * 0.5), sc);
      const rp = B.ground.rock; col.set(rp[(rand2(i, j, 108) * rp.length) | 0]);
      out.rocks.push({ m: new THREE.Matrix4().compose(v3, q, s3), c: col.clone() });
      if (sc > 0.8) out.obstacles.push({ x, z, r: sc * 0.95 });
      continue;
    }
    // cây
    const dens = S.tree * (0.55 + pnoise(x, z, 60, 109) * 0.9);
    if (B.trees && r3 < dens && sl < 0.55) {
      const kind = pickKind(B.trees, rand2(i * 3, j * 5 + ci, 110));
      const sc = 0.75 + rand2(i, j * 3, 111) * 0.65;
      e3.set(0, rand2(i * 7, j, 112) * 6.28, 0); q.setFromEuler(e3);
      v3.set(x, h - 0.15, z); s3.set(sc, sc * (0.9 + rand2(j, i, 113) * 0.25), sc);
      col.setRGB(1, 1, 1).offsetHSL((rand2(i, j, 114) - 0.5) * 0.04, 0, (rand2(j, i, 115) - 0.5) * 0.16);
      (out.trees[kind] = out.trees[kind] || []).push({ m: new THREE.Matrix4().compose(v3, q, s3), c: col.clone() });
      out.obstacles.push({ x, z, r: KINDS[kind].r * sc, k: kind });
      continue;
    }
    // bụi cây
    if (r3 > 0.86 && S.grass > 0.3 && sl < 0.5 && B.key !== 'canyon' && B.key !== 'snow') {
      const sc = 0.6 + rand2(i, j, 116) * 0.8;
      e3.set(0, rand2(i, j * 2, 117) * 6.28, 0); q.setFromEuler(e3);
      v3.set(x, h - 0.1, z); s3.set(sc, sc * 0.85, sc);
      col.set(B.grass ? B.grass.c : '#4a7f2c').lerp(new THREE.Color(B.grass ? B.grass.a : '#79a23a'), rand2(i, j, 118));
      out.bushes.push({ m: new THREE.Matrix4().compose(v3, q, s3), c: col.clone() });
    }
  }
  // hoa: theo đốm (thành từng khoảnh)
  const CF = 3, nF = Math.floor(CHUNK / CF);
  for (let j = 0; j < nF; j++) for (let i = 0; i < nF; i++) {
    const x = F.x0 + (i + rand2(i, j + ci, 121)) * CF, z = F.z0 + (j + rand2(i + cj, j, 122)) * CF;
    const S = sampleAt(x, z), B = BIOMES[S.biome];
    if (!B.flowers || S.grass < 0.3) continue;
    const patch = smooth(0.55, 0.75, pnoise(x, z, 15, 123));
    if (rand2(i * 5, j * 3 + cj, 124) > patch * (B.flowerDensity || 0.3)) continue;
    e3.set(0, rand2(i, j, 125) * 6.28, 0); q.setFromEuler(e3);
    const sc = 0.8 + rand2(j, i, 126) * 0.6;
    v3.set(x, heightAt(x, z) - 0.05, z); s3.set(sc, sc, sc);
    col.set(B.flowers[(pnoise(x, z, 30, 127) * B.flowers.length * 0.999) | 0]);
    out.flowers.push({ m: new THREE.Matrix4().compose(v3, q, s3), c: col.clone() });
  }
  // lá súng / sen trên mặt nước nông, lau sậy sát mép nước (không có ở núi tuyết)
  const CW = 3.2, nW = Math.floor(CHUNK / CW);
  for (let j = 0; j < nW; j++) for (let i = 0; i < nW; i++) {
    const x = F.x0 + (i + rand2(i, j + ci, 181)) * CW, z = F.z0 + (j + rand2(i + cj, j, 182)) * CW;
    const h = heightAt(x, z);
    if (h > WATER_Y + 0.3 || h < WATER_Y - 1.7) continue;
    const B = BIOMES[sampleAt(x, z).biome];
    if (B.key === 'snow') continue;
    const r = rand2(i * 3 + ci, j * 7 + cj, 183), patch = pnoise(x, z, 14, 184);
    e3.set(0, rand2(i, j, 185) * 6.28, 0); q.setFromEuler(e3);
    if (h < WATER_Y - 0.12) {
      if (r > patch * 0.75) continue;
      const sc = 0.7 + rand2(j, i, 186) * 0.7;
      v3.set(x, WATER_Y + 0.03, z); s3.set(sc, 1, sc);
      col.setRGB(1, 1, 1).offsetHSL(0, 0, (rand2(i, j, 187) - 0.5) * 0.12);
      (rand2(i, j, 188) < 0.22 ? out.lotus : out.lily).push({ m: new THREE.Matrix4().compose(v3, q, s3), c: col.clone() });
    } else if (h > WATER_Y - 0.45 && r < patch * 0.6) {
      const sc = 0.8 + rand2(j, i, 189) * 0.5;
      v3.set(x, Math.max(h, WATER_Y - 0.1) - 0.05, z); s3.set(sc, sc, sc);
      col.setRGB(1, 1, 1).offsetHSL(0, 0, (rand2(i, j, 190) - 0.5) * 0.14);
      out.reeds.push({ m: new THREE.Matrix4().compose(v3, q, s3), c: col.clone() });
    }
  }
  floraCache.set(k, out);
  if (floraCache.size > 160) floraCache.delete(floraCache.keys().next().value);
  return out;
}

/** Vật cản (cây/đá) quanh 1 điểm — toạ độ thật */
export function blockedAt(x, z) {
  const wx = wrap(x), wz = wrap(z);
  const ci = Math.floor((wx + 480) / CHUNK), cj = Math.floor((wz + 480) / CHUNK);
  const f = chunkFlora(Math.min(NCHUNK - 1, ci), Math.min(NCHUNK - 1, cj));
  for (const o of f.obstacles) if ((o.x - wx) ** 2 + (o.z - wz) ** 2 < o.r * o.r) return true;
  return false;
}

/** Cây gần nhất (trong bán kính r) — cho hoạt động hái quả. Trả về { k, x, z, d } (toạ độ gốc, chưa nearX) */
export function treeNear(x, z, r = 3, kinds = null) {
  const wx = wrap(x), wz = wrap(z);
  let best = null;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const ci = Math.floor((wrap(wx + di * CHUNK) + 480) / CHUNK), cj = Math.floor((wrap(wz + dj * CHUNK) + 480) / CHUNK);
    const f = chunkFlora(Math.min(NCHUNK - 1, ci), Math.min(NCHUNK - 1, cj));
    for (const o of f.obstacles) {
      if (!o.k || (kinds && !kinds[o.k])) continue;
      const dx = wrap(o.x - wx), dz = wrap(o.z - wz), d = Math.hypot(dx, dz) - o.r;
      if (d < r && (!best || d < best.d)) best = { k: o.k, x: o.x, z: o.z, d };
    }
  }
  return best;
}

// ───────────────────────── Quản lý: thêm/bớt mảnh vào các Pool ─────────────────────────
export class Flora {
  constructor(scene) { this.scene = scene; this.pools = null; this.placed = new Map(); }
  setTier(t) {
    this.dispose();
    this.tier = t;
    const shadow = t.shadow > 0;
    const lambert = () => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const treeMat = lambert(); this.UT = patchSway(treeMat, { sway: 0.0035 });
    const treeMatLite = lambert(); this.UTL = patchSway(treeMatLite, { sway: 0 });
    const capNear = 900, capFar = 2600;
    this.pools = { near: {}, far: {} };
    for (const [k, K] of Object.entries(KINDS)) {
      this.pools.near[k] = new Pool(this.scene, K.geo(false), treeMat, capNear, { shadow, receive: shadow });
      this.pools.far[k] = new Pool(this.scene, K.geo(true), treeMatLite, capFar, {});
    }
    const rockMat = new THREE.MeshLambertMaterial({ vertexColors: true }); this.UR = patchSway(rockMat, { sway: 0 });
    this.pools.rock = new Pool(this.scene, rockGeo(false, 3), rockMat, 1600, { shadow, receive: shadow });
    const bushMat = lambert(); this.UB = patchSway(bushMat, { sway: 0.02 });
    this.pools.bush = new Pool(this.scene, bushGeo(), bushMat, 1400, { shadow: false, receive: shadow });
    const flMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#262626', transparent: true, opacity: 1 }); flMat.forceSinglePass = true; this.UF = patchSway(flMat, { sway: 0.25, upNormal: true });
    this.pools.flower = new Pool(this.scene, flowerGeo(), flMat, 3000, {});
    this.pools.flower.mesh.renderOrder = 20;
    const waterMat = lambert(); this.UW = patchSway(waterMat, { sway: 0.012 });
    this.pools.lily = new Pool(this.scene, lilyGeo(false), waterMat, 1800, {});
    this.pools.lotus = new Pool(this.scene, lilyGeo(true), waterMat, 700, {});
    this.pools.reeds = new Pool(this.scene, reedGeo(), waterMat, 1600, {});
    this.placed.clear();
  }
  /**
   * Đặt mảnh canon (ci, cj) tại vị trí thật (ox, oz là độ dời từ canon → bản sao gần người chơi).
   * lod: 'near' (đủ chi tiết, có hoa/bụi) | 'far' (cây đơn giản)
   */
  place(ukey, ci, cj, ox, oz, lod) {
    const prev = this.placed.get(ukey);
    if (prev === lod) return;
    if (prev) this.unplace(ukey);
    const f = chunkFlora(ci, cj), T = this.tier;
    const thin = (arr, k) => (k >= 1 ? arr : arr.filter((_, i) => rand2(i, ci * 20 + cj, 131) < k));
    for (const [kind, list] of Object.entries(f.trees)) this.pools[lod][kind].add(ukey, thin(list, T.trees), ox, oz);
    if (lod === 'near') {
      this.pools.rock.add(ukey, f.rocks, ox, oz);
      this.pools.bush.add(ukey, thin(f.bushes, T.trees), ox, oz);
      if (T.flowers > 0) this.pools.flower.add(ukey, thin(f.flowers, T.flowers), ox, oz);
      this.pools.lily.add(ukey, thin(f.lily, T.trees), ox, oz);
      this.pools.lotus.add(ukey, thin(f.lotus, T.trees), ox, oz);
      this.pools.reeds.add(ukey, thin(f.reeds, T.trees), ox, oz);
    } else {
      this.pools.rock.add(ukey, f.rocks.filter(r => r.m.elements[0] > 1.2), ox, oz);
    }
    this.placed.set(ukey, lod);
  }
  unplace(ukey) {
    if (!this.placed.has(ukey)) return;
    for (const P of [...Object.values(this.pools.near), ...Object.values(this.pools.far), this.pools.rock, this.pools.bush, this.pools.flower, this.pools.lily, this.pools.lotus, this.pools.reeds]) P.remove(ukey);
    this.placed.delete(ukey);
  }
  update(dt) {
    if (!this.pools) return;
    for (const U of [this.UT, this.UB, this.UF, this.UW]) if (U) U.uTime.value += dt;
  }
  /** circles: chỗ dọn khi đánh nhau; cam: vài vòng giữa camera và người chơi (cây che thì tạm ẩn) */
  clearAreas(circles) { this._battle = circles; this._apply(); }
  setCamCut(circles) { this._cam = circles; this._apply(); }
  _apply() {
    const all = [...(this._battle || []).slice(0, 5), ...(this._cam || []).slice(0, 3)];
    for (const U of [this.UT, this.UTL, this.UR, this.UB, this.UF, this.UW]) {
      if (!U) continue;
      U.uClear.value.forEach((v, i) => { const c = all[i]; v.set(c ? c.x : 0, c ? c.z : 0, c ? c.r : -1, 0); });
    }
  }
  dispose() {
    if (!this.pools) return;
    for (const P of [...Object.values(this.pools.near), ...Object.values(this.pools.far), this.pools.rock, this.pools.bush, this.pools.flower, this.pools.lily, this.pools.lotus, this.pools.reeds]) P.dispose();
    this.pools = null; this.placed.clear();
  }
}
