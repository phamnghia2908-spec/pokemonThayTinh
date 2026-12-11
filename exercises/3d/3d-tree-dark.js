/**
 * 3d-tree-dark.js — HOẠ TIẾT HỆ BÓNG TỐI (bảng 16 hoạ tiết, bản thử 08/12).
 *
 * Học từ bản cũ: Cắn Nát (Crunch) = RĂNG NANH TRẮNG trên + dưới sập lại + chớp đỏ; Xung Bóng Tối = vòng tối;
 *   Night Daze = cầu HƯ KHÔNG đen viền tím; Mega Black Hole Eclipse = màn hình tối đen + mắt đỏ.
 * Học từ mẫu ngoài (Shadow & Warlock Magic – Mythforge): bóng tối là MẢNG PHẲNG mép sắc loang trên mặt đất rồi
 *   "bóc" lên thành xúc tu / gai; hồ đêm dưới chân; cột tối; mọi thứ mép CỨNG, ít phát sáng.
 * Ngôn ngữ hình hệ Bóng Tối (KHÁC hẳn các hệ trước): KHÔNG PHÁT SÁNG — vẽ bằng MỰC ĐEN (lớp trộn thường) trên nền sáng,
 *   mép sắc; điểm nhấn duy nhất là ĐỎ THẪM (viền, mắt, chớp); bóng loang dưới đất rồi mọc lên (xúc tu, gai); lông quạ;
 *   mảnh đêm sắc cạnh; khi mạnh thì cả cảnh tối sập (dùng chung bộ làm tối của hệ Ma).
 */
import { makeDimmer } from './3d-tree-ghost.js';

export const VOID_RAMP = [[0, '#000000'], [0.15, '#040306'], [0.3, '#0c0712'], [0.45, '#170e20'], [0.58, '#261833'],
  [0.7, '#3c2a4c'], [0.82, '#685078'], [0.92, '#b8a4c4'], [1, '#ffffff']];
export const CRIMSON_RAMP = [[0, '#0a0000'], [0.15, '#2a0004'], [0.3, '#5a000c'], [0.45, '#900018'], [0.58, '#c81028'],
  [0.7, '#f03040'], [0.82, '#ff7070'], [0.92, '#ffc8c8'], [1, '#ffffff']];
export const DARK_FX = { smokeA: [0.03, 0.02, 0.04], smokeB: [0.2, 0.15, 0.22], flow: 0.3, smokeFlow: 0.1, noiseAmt: 0.2, lightColor: '#ff2a3a', hiMask: 1.0 };

export function darkShapes(E) {
  const { fbm, sm } = E.noise;
  /** vết mực loang (nằm phẳng): mép sắc gợn, ngón bắn toé, giọt văng quanh; viền ánh tím/đỏ */
  const ink = (sd) => (u, v) => {
    const r = Math.hypot(u, v), th = Math.atan2(v, u);
    const n = fbm(Math.cos(th) * 1.6 + sd, Math.sin(th) * 1.6, sd, 4);
    let edge = 0.48 + (n - 0.5) * 0.4 + Math.pow(Math.max(0, Math.sin(th * 7 + sd * 3) * Math.sin(th * 3 + sd)), 6) * 0.32;
    let a = sm(edge + 0.025, edge - 0.025, r);
    let g = 0.04 + sm(edge - 0.1, edge - 0.01, r) * 0.55 * a;
    for (let k = 0; k < 6; k++) { const ak = sd * 1.7 + k * 1.23, rk = 0.72 + ((k * 0.37 + sd) % 1) * 0.18, sz = 0.035 + ((k * 0.61) % 1) * 0.05;
      const dd = Math.hypot(u - Math.cos(ak) * rk, v - Math.sin(ak) * rk); if (dd < sz) { a = Math.max(a, sm(sz, sz * 0.75, dd)); g = Math.max(g, 0.1); } }
    return [a, g];
  };
  /** xúc tu bóng: gốc to ở dưới (v−), thon cong lên ngọn; một bên mép ánh đỏ */
  const tendril = (sd) => (u, v) => {
    const t = (v + 1) / 2;
    const x = Math.sin(t * 3.2 + sd) * 0.3 * t + (sd % 2 ? 0.16 : -0.16) * t * t;
    const w = 0.24 * Math.pow(1 - t, 0.85) + 0.012, dx = u - x, d = Math.abs(dx) / w;
    if (d > 1 || t > 0.99) return [0, 0];
    return [sm(1, 0.86, d), 0.06 + sm(0.55, 0.95, d) * (dx > 0 ? 0.62 : 0.2)];
  };
  /** đôi mắt đỏ xếch (giận) */
  const eyes = () => (u, v) => {
    let a = 0, g = 0;
    for (const s of [-1, 1]) { const x = u - s * 0.34, yy = v - s * x * 0.35, lx = Math.min(1, Math.abs(x) / 0.27);
      const d = Math.abs(yy) / (0.13 * (1 - lx * lx) + 0.005);
      if (lx < 1 && d < 1) { a = Math.max(a, sm(1, 0.6, d)); g = Math.max(g, 0.7 + sm(0.8, 0, d) * 0.3); } }
    return [a, g];
  };
  /** MẶT TRỜI ĐEN / hư không: lõi đen tuyệt đối, viền đỏ mảnh, vầng lửa đen tua tủa */
  const voidCore = (sd) => (u, v) => {
    const r = Math.hypot(u, v), th = Math.atan2(v, u), n = fbm(th * 1.5 + sd, r * 2 - sd, sd, 3);
    const sp = Math.pow(Math.abs(Math.sin(th * 7 + n * 5)), 3) * (0.5 + 0.5 * n);
    const core = sm(0.43, 0.4, r), cor = sm(0.42 + 0.5 * sp, 0.4, r) * 0.9;
    const a = Math.max(core, cor);
    if (a <= 0.003) return [0, 0];
    const ring = Math.exp(-(((r - 0.42) / 0.03) ** 2));
    return [a, Math.min(1, ring * 0.98 + (r > 0.44 ? 0.12 : 0))];
  };
  /** lông quạ: cuống + phiến lệch, có khía, ánh xanh tím một bên */
  const feather = (sd) => (u, v) => {
    const t = (v + 0.95) / 1.9;
    if (t < 0 || t > 1) return [0, 0];
    const x = u - 0.08 * Math.sin(t * 3 + sd), wl = 0.24 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.7) + 0.01, w = x < 0 ? wl : wl * 0.72;
    const d = Math.abs(x) / w;
    if (d > 1) return [0, 0];
    if (d > 0.55 && Math.sin(v * 20 + (x < 0 ? 0 : 1.3) + sd) > 0.8) return [0, 0];
    const shaft = Math.exp(-((x / 0.022) ** 2));
    return [sm(1, 0.85, d), Math.min(1, 0.08 + shaft * 0.3 + (x < 0 ? sm(0.25, 0.55, d) * sm(0.95, 0.7, d) * 0.42 : 0))];
  };
  /** mảnh đêm: tinh thể đen sắc cạnh, 2 mặt sáng tối, viền đỏ */
  const shard = (sd) => (u, v) => {
    const up = 0.95 - sd * 0.08, dn = 0.5 + sd * 0.06, sk = (sd - 1) * 0.08;
    const uu = u - v * sk, vv = v > 0 ? v / up : -v / dn, d = Math.abs(uu) / 0.3 + vv;
    if (d > 1) return [0, 0];
    return [sm(1, 0.95, d), d > 0.84 ? 0.9 : (uu > 0 ? 0.3 : 0.08)];
  };
  /** răng nanh trắng: chân rộng ở trên, nhọn xuống dưới, hơi cong */
  const fang = () => (u, v) => {
    const t = (0.9 - v) / 1.8;
    if (t < 0 || t > 1) return [0, 0];
    const x = u - 0.12 * t * t, w = 0.46 * Math.pow(1 - t, 0.8) + 0.01, d = Math.abs(x) / w;
    if (d > 1) return [0, 0];
    return [sm(1, 0.88, d), Math.min(1, 0.62 + sm(0.9, 0.2, d) * 0.3 - t * 0.12)];
  };
  /** lưỡi chém đêm: lưỡi liềm đen, mép trong đỏ */
  const crescent = (sd) => (u, v) => {
    const r1 = Math.hypot(u, v), r2 = Math.hypot(u - 0.3, v * 0.95);
    const a = sm(0.9, 0.86, r1) * sm(0.66, 0.7, r2);
    if (a <= 0) return [0, 0];
    const n = fbm(u * 4 + sd, v * 4, sd, 2);
    return [a * (0.85 + 0.15 * n), Math.min(1, sm(0.78, 0.7, r2) * 0.95 + 0.06)];
  };
  /** gai bóng mọc từ đất: tam giác nhọn cong nhẹ, mép phải đỏ */
  const spike = (sd) => (u, v) => {
    const t = (v + 1) / 2, x = 0.07 * Math.sin(t * 2 + sd) * t, w = 0.3 * (1 - t) + 0.006, dx = u - x, d = Math.abs(dx) / w;
    if (d > 1) return [0, 0];
    return [sm(1, 0.9, d) * sm(0, 0.04, t), dx > 0 && d > 0.55 ? 0.85 : 0.06 + t * 0.1];
  };
  const smoke = (seed) => (u, v) => {
    let d = 0;
    for (const [x, y, r] of [[0, -0.1, 0.55], [-0.38, -0.2, 0.38], [0.4, -0.18, 0.4], [-0.15, 0.28, 0.4], [0.22, 0.3, 0.36]]) d = Math.max(d, 1 - Math.hypot(u - x, v - y) / r);
    const n = fbm(u * 2.5 + seed, v * 2.5, seed, 4);
    return [sm(0, 0.55, d + (n - 0.5) * 0.4) * (0.5 + 0.5 * n), 0];
  };
  const list = [];
  for (let i = 0; i < 4; i++) list.push({ name: 'ink' + i, group: 'ink', fn: ink(i * 1.3) });
  for (let i = 0; i < 4; i++) list.push({ name: 'tendril' + i, group: 'tendril', fn: tendril(i) });
  list.push({ name: 'eyes', fn: eyes() });
  for (let i = 0; i < 2; i++) list.push({ name: 'void' + i, group: 'void', fn: voidCore(i * 3) });
  for (let i = 0; i < 3; i++) list.push({ name: 'feather' + i, group: 'feather', fn: feather(i * 2) });
  for (let i = 0; i < 3; i++) list.push({ name: 'shard' + i, group: 'shard', fn: shard(i) });
  list.push({ name: 'fang', fn: fang() });
  for (let i = 0; i < 2; i++) list.push({ name: 'crescent' + i, group: 'crescent', fn: crescent(i * 3) });
  for (let i = 0; i < 3; i++) list.push({ name: 'spike' + i, group: 'spike', fn: spike(i * 2) });
  for (let i = 0; i < 3; i++) list.push({ name: 'smoke' + i, group: 'smoke', fn: smoke(2 + i * 3) });
  return list.concat([
    { name: 'spark', fn: (u, v) => [Math.exp(-(u * u + v * v) * 14), 1] },
    { name: 'glint', fn: (u, v) => { const ax = Math.abs(u), ay = Math.abs(v); return [Math.min(1, Math.max(Math.exp(-((ax / 0.06) ** 2)) * sm(0.9, 0.1, ay), Math.exp(-((ay / 0.06) ** 2)) * sm(0.9, 0.1, ax)) + Math.exp(-(u * u + v * v) * 30)), 1]; } },
    { name: 'glow', fn: (u, v) => { const r = Math.hypot(u, v); return [Math.max(0, Math.exp(-r * r * 3.5) - 0.03) * (1 - sm(0.8, 1, r)), 1]; } },
    { name: 'ring', fn: (u, v) => { const r = Math.hypot(u, v); return [Math.exp(-(((r - 0.8) / 0.08) ** 2)) * (1 - sm(0.92, 1, r)), 1]; } },
  ]);
}

export function darkKit(THREE, E) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const R = (a, b) => a + Math.random() * (b - a);
  const LT = (p, e, h) => E.light(p, e * 0.5, h);
  const dim = makeDimmer(THREE, E);

  /** 2 lớp: thân MỰC ĐEN (trộn thường) + viền đỏ thẫm chỉ ở chỗ G cao */
  function body(pos, o = {}) {
    const cell = typeof o.cell === 'number' ? o.cell : (typeof o.cell === 'string' ? E.cellIdx[o.cell] : E.pick(o.group || 'ink')), s = o.s || 1;
    const base = { cell, pos, vel: o.vel, acc: o.acc, drag: o.drag, size: o.size || [s, s], rot: o.rot ?? 0, spin: o.spin || 0, sz: o.sz, life: o.life || 1, flat: o.flat, align: o.align, delay: o.delay, erode: o.erode ?? 0.4 };
    // mực nhiệt thấp sẽ tự mờ theo tuổi (T = nhiệt − tuổi·0.42) → bù nhiệt theo tuổi để mực GIỮ ĐEN suốt đời
    const h1 = o.heat ?? 0.5, h2 = o.heat2 ?? 0.72;
    const keep = (h, f, k = 0.6) => (p, dt, q) => { p.heat = h + q * k; if (f) f(p, dt, q); };
    const a = E.spawn({ ...base, layer: 'deep', pal: o.pal ?? 'void', heat: h1, dens: o.dens ?? 0.95, fn: keep(h1, o.fn) });
    if (o.thick) E.spawn({ ...base, layer: 'deep', pal: o.pal ?? 'void', heat: h1 * 0.9, dens: o.dens ?? 0.95, fn: keep(h1 * 0.9, o.fn) });   // lớp mực thứ 2 → đen đặc hơn
    const b = o.noHi ? null : E.spawn({ ...base, pal: o.pal2 ?? 'crimson', heat: h2, occ: 0.2, dens: o.hiDens ?? 0.9, fn: keep(h2, o.fnHi || o.fn, 0.39) });
    return [a, b];
  }
  function sparks(at, { n = 5, r = 0.5, speed = 2, s = 1, delay = 0 } = {}) {
    for (let i = 0; i < E.count(n); i++) E.spawn({ layer: 'glow', cell: 'spark', pal: 'crimson', pos: at.clone().add(V(R(-r, r), R(-r, r), R(-r, r) * 0.5)), vel: V(R(-1, 1), R(-0.3, 1), R(-0.5, 0.5)).multiplyScalar(speed), drag: 2.5, s: R(0.12, 0.2) * s, life: R(0.4, 0.7), heat: 0.7, dens: 1, delay: delay + R(0, 0.2) });
  }
  /** mực bóng tối loang trên đất: nở nhanh (ease-out) rồi đứng yên, tan từ chỗ mỏng */
  function inkAt(at, { s = 1, life = 2.2, delay = 0, grow = 0.35, rot, thick = true } = {}) {
    body(V(at.x, 0.02 + R(0, 0.012), at.z), { group: 'ink', size: [2 * s, 2 * s], flat: true, rot: rot ?? R(0, 6.28), life, delay, erode: 0.3, dens: 1, heat: 0.45, heat2: 0.68, hiDens: 0.85, thick,
      sz: q => { const k = Math.min(1, q * life / grow); return 0.2 + 0.8 * (1 - (1 - k) ** 3); } });
  }
  /** xúc tu bóng: BÓC lên từ đất (mọc từ gốc), lắc lư, rồi rút xuống */
  function tendril(g, { h = 1.6, s = 1, life = 1.6, delay = 0, lean = 0 } = {}) {
    const H = h * s, ph = R(0, 6);
    const fn = (p, dt, q) => { const k = Math.min(1, q / 0.22), e = 1 - (1 - k) ** 3, k2 = q > 0.72 ? (q - 0.72) / 0.28 : 0;
      p.h = H * e * (1 - k2 * 0.85); p.pos.y = p.h / 2 - 0.02; p.rot = lean + Math.sin(E.time * 3 + ph) * 0.13; };
    body(V(g.x, 0, g.z), { group: 'tendril', size: [0.85 * s, H], rot: lean, life, delay, erode: 0.2, dens: 0.97, heat: 0.52, heat2: 0.75, fn, fnHi: fn });
  }
  /** đôi mắt đỏ mở ra trong bóng, CHỚP 1 lần, rồi nhắm */
  function eyesAt(c, { s = 1, life = 1.6, delay = 0 } = {}) {
    const H = 0.62 * s, bl = R(0.4, 0.6);
    const fn = (p, dt, q) => { let o = Math.min(1, q / 0.12) * Math.min(1, (1 - q) / 0.12); if (Math.abs(q - bl) < 0.05) o *= Math.abs(q - bl) / 0.05; p.h = H * Math.max(0.05, o); };
    body(c.clone(), { cell: 'eyes', size: [1.3 * s, H], life, delay, erode: 0, pal: 'crimson', heat: 0.72, heat2: 0.92, dens: 1, hiDens: 1, fn, fnHi: fn });
    E.spawn({ layer: 'glow', cell: 'glow', pal: 'crimson', pos: c.clone(), size: [1.8 * s, 0.9 * s], life, delay, heat: 0.62, dens: 0.8 });
  }
  /** khói đen nặng */
  function smoke(at, { n = 3, s = 1, spread = 0.5, up = 0.35, delay = 0, life = [1.2, 1.8] } = {}) {
    for (let i = 0; i < E.count(n); i++)
      E.spawn({ layer: 'smoke', cell: 'smoke', pos: at.clone().add(V(R(-1, 1) * spread, R(0, 0.2), R(-1, 1) * spread * 0.6)), vel: V(R(-0.3, 0.3), up * R(0.6, 1), R(-0.2, 0.2)), drag: 0.8,
        s: R(0.9, 1.3) * s, sz: u => 0.6 + u * 1.0, spin: R(-0.3, 0.3), life: R(life[0], life[1]), heat: 0.2, dens: R(0.7, 0.9), erode: 0.5, delay: delay + i * 0.05 });
  }
  /** lông quạ: bung ra rồi rơi chậm, lắc qua lại như lông thật */
  function feathers(at, { n = 8, speed = 2.5, s = 1, up = 1.2, delay = 0 } = {}) {
    for (let i = 0; i < E.count(n); i++) { const ph = R(0, 6), sw = R(2, 3.5), d = V(R(-1, 1), R(-0.2, 1), R(-0.5, 0.5)).normalize().multiplyScalar(speed * R(0.5, 1)); d.y += up;
      const fn = (p, dt, q) => { p.rot = Math.sin(E.time * sw + ph) * 0.7 + 0.3; p.vel.x += Math.cos(E.time * sw + ph) * 2.2 * dt; };
      body(at.clone(), { group: 'feather', size: [0.36 * s, 0.7 * s], vel: d, acc: V(0, -1.6, 0), drag: 2.4, life: R(1.4, 2), delay: delay + R(0, 0.1), erode: 0.3, pal2: 'void', heat: 0.55, heat2: 1.05, hiDens: 0.8, fn, fnHi: fn }); }
  }
  /** mảnh đêm bắn tung, xoay, viền đỏ */
  function shards(at, { n = 8, speed = 3.5, s = 1, delay = 0 } = {}) {
    for (let i = 0; i < E.count(n); i++) { const d = V(R(-1, 1), R(-0.3, 1), R(-0.5, 0.5)).normalize().multiplyScalar(speed * R(0.6, 1.1));
      body(at.clone(), { group: 'shard', size: [0.32 * s, 0.72 * s], vel: d, acc: V(0, -3, 0), drag: 1.6, rot: R(0, 6.28), spin: R(-9, 9), life: R(0.7, 1.0), delay, erode: 0.2, heat: 0.6, heat2: 0.8 }); }
  }
  /** cầu hư không / mặt trời đen: lõi đen viền đỏ + vầng lửa đen; hút mảnh vụn + lông + tia đỏ xoáy vào */
  function voidOrb(c, { s = 1, life = 2, suck = true, delay = 0, grow = 0.3 } = {}) {
    body(c.clone(), { group: 'void', size: [1.8 * s, 1.8 * s], spin: 0.5, life, delay, erode: 0, dens: 1, heat: 0.42, heat2: 0.8, hiDens: 1,
      sz: q => Math.min(1, q * life / grow) * (1 + 0.03 * Math.sin(E.time * 9)) * Math.min(1, (1 - q) * life / 0.15) });
    E.spawn({ layer: 'glow', cell: 'ring', pal: 'crimson', pos: c.clone(), s: 1.05 * s, life, delay, heat: 0.7, dens: 0.8, sz: q => Math.min(1, q * life / grow) });
    if (suck) E.wait(delay).then(() => E.every(0.045, life * 0.85, () => { const a0 = R(0, 6.28), r0 = R(1.3, 2.0) * s, kind = Math.random();
      const fn = (p, dt, q) => { const r = r0 * (1 - q) ** 1.4 + 0.1, a = a0 + q * 2.5; const nx = V(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r * 0.8, c.z); p.vel.copy(nx).sub(p.pos).divideScalar(Math.max(dt, 1e-3)); p.pos.copy(nx).addScaledVector(p.vel, -dt); };
      const p0 = V(c.x + Math.cos(a0) * r0, c.y + Math.sin(a0) * r0 * 0.8, c.z);
      if (kind < 0.45) E.spawn({ layer: 'glow', cell: 'spark', pal: 'crimson', pos: p0, size: [0.12 * s, 0.4 * s], align: true, life: 0.5, heat: 0.75, dens: 1, fn });
      else body(p0, { group: kind < 0.75 ? 'shard' : 'feather', size: [0.16 * s, 0.36 * s], align: true, life: 0.5, erode: 0.1, heat: 0.55, heat2: 0.8, fn, fnHi: fn }); }));
  }
  /** răng nanh sập: hàm trên hạ xuống, hàm dưới nâng lên, gặp nhau → chớp đỏ */
  function fangsSnap(c, { s = 1, life = 0.8, delay = 0, n = 5 } = {}) {
    const snap = 0.32;
    for (const jaw of [1, -1]) for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.3 * s, big = (i === 0 || i === n - 1) ? 1.25 : 1, curve = x * x * 0.22 / s;
      const fn = (p, dt, q) => { const k = Math.min(1, q / snap), e = k * k; const gap = (0.95 * (1 - e) + 0.18) * s - curve * jaw * -1;
        p.pos.copy(c).addScaledVector(E.camR, x).addScaledVector(E.camU, jaw * (gap + p.h * 0.32)); if (q > snap) p.dens = Math.max(0, 1 - (q - snap) / (1 - snap) * 1.1); };
      body(c.clone(), { cell: 'fang', size: [0.34 * s * big, 0.7 * s * big], rot: jaw > 0 ? 0 : Math.PI, life, delay, erode: 0.3, pal: 'void', pal2: 'void', heat: 1.35, heat2: 1.15, hiDens: 0.6, fn, fnHi: fn });
    }
    // bóng hàm đen phía sau răng
    for (const jaw of [1, -1]) { const fn = (p, dt, q) => { const k = Math.min(1, q / snap); p.pos.copy(c).addScaledVector(E.camU, jaw * ((0.95 * (1 - k * k) + 0.45) * s)); };
      body(c.clone(), { group: 'crescent', size: [1.9 * s, 1.5 * s], rot: jaw > 0 ? -Math.PI / 2 : Math.PI / 2, life: life * 0.7, delay, erode: 0.2, heat: 0.45, heat2: 0.7, hiDens: 0.6, dens: 1, thick: true, fn, fnHi: fn }); }
    E.wait(delay + life * snap).then(() => { E.spawn({ layer: 'glow', cell: 'glow', pal: 'crimson', pos: c.clone(), s: 1.5 * s, life: 0.25, heat: 0.72, dens: 0.9 }); sparks(c, { n: 8, speed: 3 }); shards(c, { n: 5, s: 0.8 }); LT(c, 12, 0.12); });
  }
  /** chém đêm: lưỡi liềm đen mép đỏ, quét ra nhanh */
  function slashAt(c, { s = 1, rot = 0, delay = 0, life = 0.45 } = {}) {
    body(c.clone(), { group: 'crescent', size: [2.0 * s, 2.0 * s], rot, life, delay, erode: 0.45, dens: 1, heat: 0.48, heat2: 0.85, sz: q => 0.55 + 0.45 * Math.min(1, q / 0.1), spin: 1.5 });
    E.wait(delay).then(() => { LT(c, 8, 0.1); sparks(c, { n: 4, r: 0.6 }); });
  }
  /** gai bóng: mọc vụt lên từ vũng mực, đứng 1 nhịp rồi lún xuống */
  function spikeUp(g, { h = 1.4, s = 1, delay = 0, life = 1.0, lean = 0, ink = true } = {}) {
    const H = h * s;
    const fn = (p, dt, q) => { const k = Math.min(1, q / 0.1), k2 = q > 0.7 ? (q - 0.7) / 0.3 : 0; p.h = H * (1 - (1 - k) ** 3) * (1 - k2); p.pos.y = p.h / 2 - 0.02; };
    body(V(g.x, 0, g.z), { group: 'spike', size: [0.48 * s, H], rot: lean, life, delay, erode: 0.1, dens: 1, heat: 0.5, heat2: 0.78, fn, fnHi: fn });
    if (ink) inkAt(g, { s: 0.45 * s, life: life + 0.3, delay: Math.max(0, delay - 0.06), grow: 0.12, thick: false });
  }

  // ── 16 hoạ tiết để xem ──
  const O = V(0, 0, 0);
  const MOTIFS = [
    { g: 0, n: 'Mực bóng tối loang', d: 'Bóng tối là MẢNG MỰC PHẲNG mép sắc loang ra trên đất (ngón toé + giọt văng), viền ánh đỏ thẫm — không phát sáng (mẫu ngoài: shadow pool).',
      run: async () => { for (let i = 0; i < 4; i++) inkAt(V(-1.5 + i * 1.0, 0, R(-0.4, 0.3)), { s: R(0.7, 1.0), delay: i * 0.25, life: 2.2 }); await E.wait(2.9); } },
    { g: 0, n: 'Xúc tu bóng', d: 'Từ vũng mực, xúc tu bóng BÓC lên khỏi mặt đất, cong, lắc lư, mép một bên ánh đỏ, rồi rút xuống.',
      run: async () => { inkAt(O, { s: 1.4, life: 2.4 }); for (let i = 0; i < E.count(6); i++) tendril(V(R(-1, 1), 0, R(-0.5, 0.4)), { h: R(1.2, 2), delay: 0.2 + i * 0.1, lean: R(-0.3, 0.3), life: 1.8 }); await E.wait(2.5); } },
    { g: 0, n: 'Mắt đỏ trong bóng', d: 'Khói đen dày, trong đó các ĐÔI MẮT ĐỎ xếch lần lượt mở ra, chớp, rồi nhắm (Black Hole Eclipse bản cũ có mắt đỏ).',
      run: async () => { smoke(V(0, 0.4, 0), { n: 6, s: 1.4, spread: 1.2, up: 0.15, life: [2, 2.6] }); for (let i = 0; i < 5; i++) eyesAt(V(R(-1.4, 1.4), R(0.7, 1.6), 0.3), { s: R(0.8, 1.1), delay: 0.2 + i * 0.25, life: 1.3 }); await E.wait(2.6); } },
    { g: 0, n: 'Cầu hư không', d: 'Night Daze bản cũ: lõi ĐEN TUYỆT ĐỐI, viền đỏ mảnh, vầng lửa đen tua tủa; mảnh vụn + lông quạ + tia đỏ bị HÚT xoáy vào.',
      run: async () => { voidOrb(V(0, 1.4, 0), { s: 1.1, life: 2.3 }); await E.wait(2.5); } },
    { g: 0, n: 'Lông quạ đen', d: 'Lông quạ đen (cuống + phiến có khía, ánh tím một bên) bung ra rồi rơi chậm, đung đưa qua lại như lông thật.',
      run: async () => { feathers(V(-0.5, 1.4, 0), { n: 10 }); await E.wait(0.5); feathers(V(0.8, 1.2, 0), { n: 8 }); await E.wait(2.0); } },
    { g: 0, n: 'Khói đen', d: 'Khói ĐEN đặc, nặng, bốc lên chậm (khác khói tím mờ của hệ Ma).',
      run: () => E.every(0.15, 1.8, () => smoke(V(R(-0.6, 0.6), 0.2, 0), { n: 1, s: 1.1 })).then(() => E.wait(1.6)) },
    { g: 0, n: 'Mảnh đêm', d: 'Mảnh tinh thể ĐÊM đen sắc cạnh (2 mặt sáng tối, viền đỏ) bắn tung và xoay tít.',
      run: async () => { shards(V(-0.6, 1.2, 0), { n: 10 }); sparks(V(-0.6, 1.2, 0), { n: 4 }); await E.wait(0.45); shards(V(0.8, 1.1, 0), { n: 10 }); sparks(V(0.8, 1.1, 0), { n: 4 }); await E.wait(1.4); } },
    { g: 0, n: 'Màn đêm buông', d: 'Cả cảnh TỐI SẬP (đen, không tím như hệ Ma), trăng máu đỏ hiện trên cao, khói đen bò sát đất.',
      run: async () => { dim(0.9, 1.8, '#000000'); const m = V(1.4, 2.6, -1.5);
        E.spawn({ layer: 'glow', cell: 'glow', pal: 'crimson', pos: m, s: 2.6, life: 2.2, heat: 0.7, dens: 1 }); E.spawn({ layer: 'deep', cell: 'spark', pal: 'crimson', pos: m, s: 1.3, life: 2.2, heat: 0.85, dens: 1, erode: 0, fn: (p, dt, q) => { p.heat = 0.85 + q * 0.42; } });
        smoke(V(0, 0.15, 0), { n: 6, s: 1.3, spread: 1.6, up: 0.05, life: [2, 2.4] }); await E.every(0.05, 2.2, () => LT(V(0, 1, 0), 3, 0.06)); await E.wait(0.4); } },
    // ── cho chiêu ──
    { g: 1, n: 'Vết đen sau đòn', d: 'Sau khi trúng: vũng mực loang dưới chân mục tiêu, xúc tu nhỏ ngoe nguẩy, lông quạ rơi lả tả, tia đỏ lẻ tẻ.',
      run: async () => { inkAt(O, { s: 1.3, life: 2.6 }); for (let i = 0; i < E.count(4); i++) tendril(V(R(-0.8, 0.8), 0, R(-0.4, 0.4)), { h: R(0.6, 0.9), delay: 0.25 + i * 0.15, lean: R(-0.4, 0.4), life: 1.4 });
        feathers(V(0, 1.6, 0), { n: 6, speed: 1, up: 0.3 }); E.every(0.3, 2, () => sparks(V(0, 0.8, 0), { n: 2, r: 0.8, speed: 0.8 })); await E.wait(2.7); } },
    { g: 1, n: 'Xung Bóng Tối', d: 'Từ người niệm, các VÒNG GAI ĐEN đâm lên khỏi đất nối nhau lan ra (gai mọc rồi lún), kèm vết mực — không dùng vòng sáng.',
      run: async () => { const c = V(-0.6, 0, 0); inkAt(c, { s: 0.9, life: 1.6, grow: 0.15 });
        for (let k = 0; k < 4; k++) { const r = 0.6 + k * 0.6, n = E.count(7 + k * 3); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + k * 0.3, g = V(c.x + Math.cos(a) * r, 0, c.z + Math.sin(a) * r * 0.6);
          spikeUp(g, { h: R(0.7, 1.0) * (1 - k * 0.12), s: 0.8, delay: k * 0.14, life: 0.7, lean: -Math.cos(a) * 0.35, ink: i % 2 === 0 }); } }
        E.wait(0.3).then(() => smoke(c, { n: 3, s: 1.1, spread: 1.2, up: 0.2 })); await E.wait(1.6); } },
    { g: 1, n: 'Hàm cắn', d: 'Cắn Nát bản cũ: hàm bóng đen có RĂNG NANH TRẮNG trên + dưới sập mạnh vào mục tiêu → chớp đỏ, mảnh đêm văng, tia đỏ.',
      run: async () => { fangsSnap(V(0.2, 1.2, 0), { s: 1.2, life: 0.9 }); await E.wait(1.0); fangsSnap(V(0.2, 1.2, 0), { s: 0.9, life: 0.7 }); await E.wait(1.0); } },
    { g: 1, n: 'Ảnh tập kích', d: 'Người niệm chìm vào vũng mực; BÓNG chạy dọc mặt đất tới mục tiêu (vệt mực nối tiếp), rồi trồi lên chém ngược + mắt đỏ loé (Đánh Úp / Feint Attack).',
      run: async () => { const a = V(-2.2, 0, 0.3), b = V(1.0, 0, -0.2); inkAt(a, { s: 1.0, life: 1.6, grow: 0.15 }); smoke(V(a.x, 0.4, a.z), { n: 3, s: 1 }); await E.wait(0.35);
        for (let i = 0; i <= 6; i++) inkAt(a.clone().lerp(b, i / 6), { s: 0.55, life: 1.2, delay: i * 0.06, grow: 0.08 }); await E.wait(0.45);
        inkAt(b, { s: 1.1, life: 1.4, grow: 0.1 }); for (let i = 0; i < E.count(4); i++) tendril(V(b.x + R(-0.4, 0.4), 0, b.z + R(-0.2, 0.2)), { h: R(1.4, 2.0), life: 0.8, lean: R(-0.3, 0.3) });
        slashAt(V(b.x, 1.2, b.z), { s: 1.1, rot: 1.9 }); eyesAt(V(b.x + 0.1, 1.9, b.z + 0.3), { s: 0.6, life: 0.9, delay: 0.1 }); shards(V(b.x, 1.1, b.z), { n: 6 }); await E.wait(1.3); } },
    { g: 1, n: 'Chém bóng', d: 'Night Slash: hai lưỡi liềm ĐEN mép trong ĐỎ chém chéo cực nhanh, mảnh đêm văng ra; mỗi nhát có chớp đỏ ngắn.',
      run: async () => { const c = V(0.2, 1.2, 0); slashAt(c, { s: 1.2, rot: -0.7 }); await E.wait(0.2); slashAt(c, { s: 1.2, rot: 2.3 }); shards(c, { n: 8 }); E.spawn({ layer: 'glow', cell: 'glow', pal: 'crimson', pos: c, s: 1.8, life: 0.25, heat: 0.75, dens: 0.9 }); await E.wait(1.2); } },
    { g: 1, n: 'Gai bóng trồi', d: 'Hàng GAI BÓNG nhọn đâm lên từ vũng mực nối tiếp nhau chạy về phía mục tiêu, gai cuối to nhất xuyên lên.',
      run: async () => { const a = V(-2.4, 0, 0.4), b = V(1.0, 0, -0.2), N = E.count(8);
        for (let i = 0; i < N; i++) { const g = a.clone().lerp(b, i / (N - 1)).add(V(0, 0, R(-0.15, 0.15))); spikeUp(g, { h: 0.8 + i * 0.12, s: 0.85, delay: i * 0.08, life: 1.0, lean: R(-0.2, 0.2) }); }
        E.wait(N * 0.08).then(() => { for (let i = 0; i < 3; i++) spikeUp(b.clone().add(V((i - 1) * 0.35, 0, 0)), { h: 2.0 - Math.abs(i - 1) * 0.5, s: 1.1, life: 1.0, lean: (i - 1) * 0.25 }); shards(V(b.x, 1, b.z), { n: 6 }); sparks(V(b.x, 1, b.z), { n: 5 }); LT(V(b.x, 1, b.z), 8, 0.15); });
        await E.wait(2.0); } },
    { g: 1, n: 'Hố đen', d: 'Hố đen mở ra ngay trên mục tiêu, hút mảnh vụn + lông + tia đỏ xoáy vào, cả cảnh tối đi; cuối cùng sập lại → chớp đỏ, mảnh văng.',
      run: async () => { const c = V(0.2, 1.3, 0); dim(0.55, 1.6, '#000000'); voidOrb(c, { s: 1.3, life: 1.7 }); smoke(V(0.2, 0.2, 0), { n: 3, s: 1.2, spread: 1, up: 0.1 }); await E.wait(1.65);
        E.spawn({ layer: 'glow', cell: 'glow', pal: 'crimson', pos: c, s: 2.6, life: 0.35, heat: 0.8, dens: 1 }); shards(c, { n: 10, speed: 4 }); sparks(c, { n: 8, speed: 3 }); LT(c, 12, 0.15); await E.wait(1.0); } },
    { g: 1, n: 'Nhật Thực', d: 'Chỉ cho Mega (Black Hole Eclipse bản cũ): cảnh TỐI ĐEN, MẶT TRỜI ĐEN viền đỏ trên cao hút mọi thứ, mắt đỏ mở khắp nơi, mực loang + xúc tu mọc quanh mục tiêu; cuối cùng sập → chớp đỏ.',
      run: async () => { const dur = 2.6, sun = V(0, 2.5, -1.0); dim(0.92, dur, '#000000');
        E.spawn({ layer: 'glow', cell: 'glow', pal: 'crimson', pos: sun.clone().add(V(0, 0, -0.1)), s: 4.2, life: dur, heat: 0.6, dens: 0.9 });
        voidOrb(sun, { s: 2.0, life: dur, grow: 0.6 }); inkAt(O, { s: 2.0, life: dur + 0.4, grow: 0.8 });
        for (let i = 0; i < E.count(7); i++) eyesAt(V(R(-2.4, 2.4), R(0.6, 2.2), R(-0.8, 0.2)), { s: R(0.4, 0.7), delay: 0.4 + i * 0.2, life: 1.2 });
        for (let i = 0; i < E.count(8); i++) { const a = i / 8 * 6.283; tendril(V(Math.cos(a) * 1.2, 0, Math.sin(a) * 0.7), { h: R(1.6, 2.4), delay: 0.8 + i * 0.08, lean: -Math.cos(a) * 0.3, life: 1.6 }); }
        await E.every(0.06, dur - 0.2, () => LT(sun, 5, 0.07)); E.spawn({ layer: 'glow', cell: 'glow', pal: 'crimson', pos: V(0, 1.2, 0), s: 3.5, life: 0.4, heat: 0.85, dens: 1 }); shards(V(0, 1.2, 0), { n: 12, speed: 4 }); await E.wait(0.9); } },
  ];
  return { body, inkAt, tendril, eyesAt, smoke, feathers, shards, voidOrb, fangsSnap, slashAt, spikeUp, sparks, dim, MOTIFS };
}

export const DARK_TYPE = { key: 'dark', vn: 'Bóng Tối', color: '#3a2a48', fx: DARK_FX, ramps: { void: VOID_RAMP, crimson: CRIMSON_RAMP }, shapes: darkShapes,
  motifs: (THREE, E) => darkKit(THREE, E).MOTIFS };
