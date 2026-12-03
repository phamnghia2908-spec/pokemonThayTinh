/**
 * 3d-world-grass.js — CỎ từng khóm đung đưa theo gió, chỉ mọc quanh người chơi.
 *
 *  - Mặt đất chia ô 8 m; các ô trong bán kính (theo mức đồ họa) được "trồng" cỏ, ô ra xa thì dọn đi.
 *  - Tất cả cỏ là 1 lần vẽ duy nhất (InstancedMesh), mỗi ô giữ 1 khúc liền nhau → thêm/bớt ô rất nhanh.
 *  - Vị trí, độ cao, màu cố định theo ô (đi vòng quay lại vẫn y như cũ), màu theo khu.
 *  - Gió: lay trong shader (không tốn CPU). Chỗ đánh nhau: cỏ tự rạp xuống (clearAreas).
 */
import { THREE, Core } from './3d-core.js';
import { rand2, wrap, pnoise } from './3d-world-noise.js';
import { heightAt, sampleAt, BIOMES } from './3d-world-terrain.js';
import { WORLD } from './3d-data-world.js';

const CELL = 8, NCELL = WORLD / CELL;
const MAX_CLEAR = 8;

/** 1 khóm = 3 lá cỏ xoè, mỗi lá 3 đốt, cong nhẹ; pháp tuyến hướng lên cho sáng đều như mặt đất */
function tuftGeometry(nBlades = 5, seg = 3) {
  // 02/12: số lá + số đốt theo mức đồ hoạ (cỏ chiếm ~65% số tam giác của cả cảnh): 5×3 = 30 · 5×2 = 20 · 3×2 = 12 · 3×1 = 6 tam giác / khóm
  const pos = [], col = [], idx = [];
  const all = [[0, 0.06, 0, 1], [1.3, -0.05, 0.1, 0.85], [2.5, 0.1, -0.08, 0.95], [3.8, -0.09, -0.06, 0.75], [5.0, 0.02, 0.12, 0.9]];
  const blades = nBlades >= 5 ? all : nBlades === 4 ? [all[0], all[1], all[2], all[3]] : [all[0], all[2], all[3]];
  blades.forEach(([rot, ox, oz, hk], bi) => {
    const base = pos.length / 3, w = 0.085 * (nBlades < 5 ? 1.25 : 1), bend = 0.2 + bi * 0.04;
    const c = Math.cos(rot), s = Math.sin(rot);
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, ww = w * (1 - t * 0.88), bz = t * t * bend;
      for (const sx of [-ww, ww]) {
        pos.push(ox + c * sx + s * bz, t * hk, oz - s * sx + c * bz);
        const k = 0.6 + t * 0.55; col.push(k, k, k);
      }
      if (i < seg) { const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(idx);
  return g;
}

/** Thêm gió + vùng dọn (clearAreas) vào vật liệu dùng cho đồ vẽ hàng loạt */
export function patchSway(mat, { sway = 0.12, clear = true, upNormal = false } = {}) {
  const U = { uTime: { value: 0 }, uClear: { value: Array.from({ length: MAX_CLEAR }, () => new THREE.Vector4(0, 0, -1, 0)) } };
  mat.userData.U = U;
  // khoá riêng cho mỗi kiểu (không thì three.js dùng chung 1 chương trình cho mọi vật liệu có onBeforeCompile)
  mat.customProgramCacheKey = () => `sway:${sway}|${clear}|${upNormal}`;
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = U.uTime; sh.uniforms.uClear = U.uClear;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      uniform float uTime; uniform vec4 uClear[${MAX_CLEAR}];`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        float hk = position.y * position.y;
        transformed.x += (sin(uTime * 1.7 + ip.x * 0.35 + ip.z * 0.21) + sin(uTime * 3.1 + ip.x * 0.9) * 0.35) * ${sway.toFixed(3)} * hk;
        transformed.z += (cos(uTime * 1.3 + ip.z * 0.31) * 0.6) * ${sway.toFixed(3)} * hk;
        ${clear ? `for (int i = 0; i < ${MAX_CLEAR}; i++) { if (uClear[i].z > 0.0 && distance(ip.xz, uClear[i].xy) < uClear[i].z) transformed *= 0.0; }` : ''}
      #endif`);
    // cỏ 2 mặt: không lật pháp tuyến ở mặt sau (tránh lá tối đen)
    if (upNormal) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      normal = normalize(vNormal); nonPerturbedNormal = normal;`);
  };
  return U;
}

export class Grass {
  constructor(scene) {
    this.scene = scene;
    this.cells = new Map();          // key → { start, n }
    this.cur = null;
    this.mesh = null;
  }
  setTier(t) {
    this.R = t.grassR; this.D = t.grassD; this.shadow = t.shadow > 0;
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.dispose(); this.mesh = null; }
    this.cells.clear(); this.cur = null;
    if (!this.R) return;
    this.K = Math.ceil(CELL * CELL * this.D * 1.15);
    const span = Math.ceil(this.R / CELL) * 2 + 2;
    this.cap = span * span * this.K;
    // vẽ ở lượt trong suốt, sau người chơi (cỏ không làm hiện bóng mờ "bị che")
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 1 });
    mat.forceSinglePass = true;            // trong suốt 2 mặt: vẽ 1 lượt (không thì mặt sau bị lật pháp tuyến → tối)
    this.U = patchSway(mat, { sway: 0.13, upNormal: true });
    const shape = t.grassShape || (this.D >= 4 ? [5, 3] : this.D >= 3 ? [5, 2] : this.D >= 2 ? [3, 2] : [3, 1]);
    this.mesh = new THREE.InstancedMesh(tuftGeometry(shape[0], shape[1]), mat, this.cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, new THREE.Color());
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = this.shadow;
    this.mesh.renderOrder = 20;           // vẽ sau người chơi → bóng mờ "bị che" không hiện lốm đốm qua cỏ
    this.scene.add(this.mesh);
    this.used = 0;
  }
  /** Gọi mỗi khung hình với vị trí người chơi */
  update(dt, px, pz) {
    if (!this.mesh) return;
    this.U.uTime.value += dt;
    const ci = Math.floor(px / CELL), cj = Math.floor(pz / CELL);
    if (this.cur && this.cur[0] === ci && this.cur[1] === cj && !this._dirty) return;
    this.cur = [ci, cj]; this._dirty = false;
    const r = Math.ceil(this.R / CELL), want = new Set();
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const cx = (ci + i + 0.5) * CELL, cz = (cj + j + 0.5) * CELL;
      if (Math.hypot(cx - px, cz - pz) > this.R + CELL * 0.75) continue;
      want.add(`${ci + i},${cj + j}`);
    }
    // bỏ ô ra xa (dồn khúc cuối vào chỗ trống)
    for (const [k, c] of this.cells) if (!want.has(k)) this.removeCell(k, c);
    // thêm ô mới — tối đa vài ô mỗi khung hình cho khỏi giật
    let budget = 6;
    for (const k of want) {
      if (this.cells.has(k)) continue;
      if (budget-- <= 0) { this._dirty = true; break; }
      const [a, b] = k.split(',').map(Number);
      this.addCell(k, a, b);
    }
  }
  addCell(k, a, b) {
    if (this.used + this.K > this.cap) return;
    const start = this.used, M = this.mesh, m4 = this._m4 || (this._m4 = new THREE.Matrix4());
    const q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), c2 = new THREE.Color();
    const ca = ((a % NCELL) + NCELL) % NCELL, cb = ((b % NCELL) + NCELL) % NCELL;    // ô canon (giống nhau khi đi vòng)
    let n = 0;
    for (let t = 0; t < this.K * 1.6 && n < this.K; t++) {
      const x = a * CELL + rand2(ca * 977 + t, cb, 1) * CELL, z = b * CELL + rand2(ca, cb * 991 + t, 2) * CELL;
      const S = sampleAt(x, z);
      if (S.grass < 0.05 || rand2(ca + t * 13, cb - t * 7, 3) > S.grass * 1.05) continue;
      if (window.__t3dGrassSkip && window.__t3dGrassSkip(x, z)) continue;        // vùng đặc thù (3d-areas.js): nền trống, không cỏ
      const B = BIOMES[S.biome], G = B.grass || BIOMES[0].grass;
      const nn = pnoise(x, z, 7.5, 5);
      const hh = (0.3 + rand2(t, ca + cb, 4) * 0.38) * (0.6 + nn * 0.8) * (G.height || 1);
      p.set(x, heightAt(x, z) - 0.04, z);
      e.set((rand2(t, ca, 6) - 0.5) * 0.45, rand2(t, cb, 7) * Math.PI * 2, (rand2(ca, t, 8) - 0.5) * 0.45);
      q.setFromEuler(e);
      s.set(0.85 + rand2(cb, t, 9) * 0.6, hh, 0.85 + rand2(t, t + ca, 10) * 0.6);
      m4.compose(p, q, s);
      M.setMatrixAt(start + n, m4);
      c.set(G.a).lerp(c2.set(G.b), Math.min(1, Math.max(0, (nn - 0.35) * 2)) * rand2(t, cb + 3, 11)).lerp(c2.set(G.c), rand2(t + 5, ca, 12) * 0.45);
      M.setColorAt(start + n, c);
      n++;
    }
    // ô ít cỏ: phần thừa của khúc đặt về 0
    m4.makeScale(0, 0, 0);
    for (let i = n; i < this.K; i++) M.setMatrixAt(start + i, m4);
    this.cells.set(k, { start, n });
    this.used += this.K;
    M.count = this.used;
    M.instanceMatrix.needsUpdate = true; M.instanceColor.needsUpdate = true;
  }
  removeCell(k, c) {
    const M = this.mesh, last = this.used - this.K;
    if (c.start !== last) {
      // khúc cuối dời vào chỗ trống
      const im = M.instanceMatrix.array, ic = M.instanceColor.array;
      im.copyWithin(c.start * 16, last * 16, (last + this.K) * 16);
      ic.copyWithin(c.start * 3, last * 3, (last + this.K) * 3);
      for (const [k2, c2] of this.cells) if (c2.start === last) { c2.start = c.start; break; }
    }
    this.cells.delete(k);
    this.used -= this.K;
    M.count = this.used;
    M.instanceMatrix.needsUpdate = true; M.instanceColor.needsUpdate = true;
  }
  /** Dọn cỏ trong các vòng tròn (đánh nhau) — vòng theo toạ độ thật */
  clearAreas(circles) {
    if (!this.U) return;
    this.U.uClear.value.forEach((v, i) => { const c = circles[i]; v.set(c ? c.x : 0, c ? c.z : 0, c ? c.r : -1, 0); });
  }
  dispose() { if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); } }
}
