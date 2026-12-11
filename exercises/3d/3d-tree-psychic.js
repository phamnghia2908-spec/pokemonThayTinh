/**
 * 3d-tree-psychic.js — HOẠ TIẾT HỆ SIÊU LINH (bảng 16 hoạ tiết, bản thử 08/12).
 *
 * Học từ bản cũ: Confusion = các vòng tròn hồng/trắng đồng tâm quanh mục tiêu; Psybeam = chuỗi vòng sáng nhiều màu
 *   bay theo tia; Psystrike = các tảng đá HỒNG khối 3D được nhấc lên rồi ném vào; lúc trúng: vòng hồng mềm trên đất + lấp lánh;
 *   trạng thái Siêu Linh (3d-fx-tier): vòng hồng xoay trên đầu + sao hồng tím bay vòng.
 * Học từ mẫu ngoài (Psychic Magic – Mythforge): màu hồng tím có VIỀN XANH LƠ; sóng gợn (wave front) có mép xanh lơ lan ra
 *   ở mọi cú trúng; 3 vòng bay quanh người niệm; đồ vật bị nhấc lên, rung rung, treo lơ lửng rồi bị phóng đi.
 * Ngôn ngữ hình hệ Siêu Linh: KHÔNG có vật chất của riêng nó — chỉ có SÓNG GỢN, VÒNG, ánh sáng, và vật khác bị nhấc lên;
 *   chuyển động "lơ lửng, rung, khựng rồi phóng". Màu: hồng tím (thân) + xanh lơ (viền).
 */
import { makeRocks } from './3d-tree-ground.js';

export const PSY_RAMP = [[0, '#1a0418'], [0.15, '#4a0c3e'], [0.3, '#8a1c6e'], [0.45, '#c8389c'], [0.58, '#ee62bc'],
  [0.7, '#ff92d4'], [0.82, '#ffc4e8'], [0.92, '#fff0f8'], [1, '#ffffff']];
export const MIND_RAMP = [[0, '#06061a'], [0.15, '#1a1450'], [0.3, '#3a2a90'], [0.45, '#5a60d0'], [0.58, '#6aa0f0'],
  [0.7, '#80d0ff'], [0.82, '#b0f0ff'], [0.92, '#e8ffff'], [1, '#ffffff']];
export const PSYCHIC_FX = { smokeA: [0.4, 0.22, 0.42], smokeB: [0.86, 0.66, 0.86], flow: 0.3, smokeFlow: 0.1, noiseAmt: 0.3, lightColor: '#ff7ad0', hiMask: 0.6 };

export function psychicShapes(E) {
  const { fbm, sm } = E.noise;
  /** sóng gợn: mặt sóng dày ở mép, lòng mờ dần vào trong; kênh G = mép (để lớp xanh lơ chỉ hiện ở mép) */
  const ripple = (sd) => (u, v) => {
    const r = Math.hypot(u, v), n = fbm(Math.atan2(v, u) * 1.5 + sd, r * 2, sd, 3);
    if (r > 0.98) return [0, 0];
    const front = Math.exp(-(((r - 0.86) / 0.06) ** 2));
    const wake = sm(0.3, 0.84, r) * sm(0.96, 0.84, r) * 0.35;
    return [Math.min(1, front * (0.7 + 0.3 * n) + wake), Math.min(1, front * 0.95 + 0.1)];
  };
  /** vòng đôi mảnh (Confusion bản cũ) */
  const rings = () => (u, v) => {
    const r = Math.hypot(u, v);
    const a = Math.exp(-(((r - 0.85) / 0.035) ** 2)) + Math.exp(-(((r - 0.68) / 0.025) ** 2)) * 0.7;
    return [Math.min(1, a), 1];
  };
  /** vòng pháp trận: 2 vòng + vạch chia + hoa văn hình thoi (nằm trên đất) */
  const rune = () => (u, v) => {
    const r = Math.hypot(u, v), th = Math.atan2(v, u);
    let a = Math.exp(-(((r - 0.88) / 0.02) ** 2)) + Math.exp(-(((r - 0.74) / 0.016) ** 2)) * 0.8;
    const k = ((th / 6.283 * 24) % 1 + 1) % 1; if (r > 0.75 && r < 0.87 && Math.abs(k - 0.5) < 0.06) a = Math.max(a, 0.7);
    for (let i = 0; i < 6; i++) { const ang = i / 6 * 6.283, x = Math.cos(ang) * 0.48, y = Math.sin(ang) * 0.48, d = Math.abs(u - x) / 0.09 + Math.abs(v - y) / 0.09; if (d < 1) a = Math.max(a, sm(1, 0.7, d) * 0.9); }
    const tri = (ph) => { let m = 0; for (let i = 0; i < 3; i++) { const a0 = ph + i / 3 * 6.283; m = Math.max(m, u * Math.cos(a0) + v * Math.sin(a0)); } return m; };
    const t1 = tri(Math.PI / 2), t2 = tri(-Math.PI / 2);
    a = Math.max(a, Math.exp(-(((t1 - 0.36) / 0.012) ** 2)) * 0.8 * sm(0.75, 0.7, r), Math.exp(-(((t2 - 0.36) / 0.012) ** 2)) * 0.8 * sm(0.75, 0.7, r));
    return [Math.min(1, a), 1];
  };
  /** sao lấp lánh 4 cánh */
  const star = () => (u, v) => {
    const ax = Math.abs(u), ay = Math.abs(v);
    const a = Math.max(Math.exp(-((ax / 0.06) ** 2)) * sm(0.95, 0.1, ay), Math.exp(-((ay / 0.06) ** 2)) * sm(0.95, 0.1, ax)) + Math.exp(-(u * u + v * v) * 30) * 0.8;
    return [Math.min(1, a), 1];
  };
  /** cầu tâm linh: cầu mềm, viền sáng, vân xoáy trong lòng */
  const orb = (sd) => (u, v) => {
    const r = Math.hypot(u, v);
    if (r > 0.9) return [0, 0];
    const swirl = fbm(Math.atan2(v, u) * 1.2 + r * 4 + sd, r * 3, sd, 3);
    const rim = Math.exp(-(((r - 0.8) / 0.08) ** 2));
    return [sm(0.9, 0.78, r) * (0.55 + 0.35 * swirl), Math.min(1, 0.35 + swirl * 0.35 + rim * 0.6)];
  };
  /** lưỡi tâm linh: cung mảnh, mép ngoài xanh lơ (G cao ở mép ngoài) */
  const blade = () => (u, v) => {
    const yc = 0.4 - 0.8 * u * u, w = 0.1 * Math.pow(Math.max(0, 1 - u * u), 0.9) + 0.006, dv = v - yc, d = Math.abs(dv) / w;
    if (d > 1.05) return [0, 0];
    const a = sm(1.05, 0.5, d) * sm(1, 0.8, Math.abs(u));
    return [a, Math.min(1, 0.4 + sm(-0.2, 1, dv / w) * 0.6) * a];
  };
  /** sợi ý niệm: sợi sóng mảnh (dọc v) */
  const strand = (sd) => (u, v) => {
    const x = u - Math.sin(v * 5 + sd) * 0.18 * (1 - Math.abs(v)), d = Math.abs(x) / 0.04;
    if (d > 1) return [0, 0];
    const a = sm(1, 0.3, d) * sm(1, 0.6, Math.abs(v));
    return [a, a];
  };
  const puff = (seed) => (u, v) => {
    let d = 0;
    for (const [x, y, r] of [[0, -0.1, 0.55], [-0.38, -0.2, 0.38], [0.4, -0.18, 0.4], [-0.15, 0.28, 0.4], [0.22, 0.3, 0.36]]) d = Math.max(d, 1 - Math.hypot(u - x, v - y) / r);
    const n = fbm(u * 2.5 + seed, v * 2.5, seed, 4);
    return [sm(0, 0.55, d + (n - 0.5) * 0.4) * (0.5 + 0.5 * n), 0];
  };
  const list = [];
  for (let i = 0; i < 3; i++) list.push({ name: 'ripple' + i, group: 'ripple', fn: ripple(i * 3) });
  list.push({ name: 'rings', fn: rings() }, { name: 'rune', fn: rune() }, { name: 'star', fn: star() });
  for (let i = 0; i < 2; i++) list.push({ name: 'orb' + i, group: 'orb', fn: orb(i * 4) });
  list.push({ name: 'blade', fn: blade() });
  for (let i = 0; i < 3; i++) list.push({ name: 'strand' + i, group: 'strand', fn: strand(i * 2) });
  for (let i = 0; i < 3; i++) list.push({ name: 'puff' + i, group: 'puff', fn: puff(2 + i * 3) });
  return list.concat([
    { name: 'spark', fn: (u, v) => [Math.exp(-(u * u + v * v) * 14), 1] },
    { name: 'glow', fn: (u, v) => { const r = Math.hypot(u, v); return [Math.max(0, Math.exp(-r * r * 3.5) - 0.03) * (1 - sm(0.8, 1, r)), 1]; } },
  ]);
}

export function psychicKit(THREE, E) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const R = (a, b) => a + Math.random() * (b - a);
  const LT = (p, e, h) => E.light(p, e * 0.5, h);
  /** hồng trên nền sáng: lớp cộng sáng một mình sẽ bạc thành trắng → thêm 1 lớp THÂN trộn thường mang màu hồng tím bên dưới */
  function dual(o) {
    const { fn, ...rest } = o;
    E.spawn({ ...rest, fn: (p, dt, q) => { if (fn) { const d0 = p.dens; fn(p, dt, q); p.dens = Math.min(o.deepDens ?? 0.55, (o.deepDens ?? 0.55) * Math.min(1, (1 - q) * 4)); } },
      layer: 'deep', heat: o.deepHeat ?? 0.85, dens: o.deepDens ?? 0.55, erode: 0, occ: undefined });
    return E.spawn({ ...o, layer: 'glow', heat: Math.min(o.heat ?? 0.6, 0.58), dens: (o.dens ?? 1) * 0.8 });
  }
  const rock = makeRocks(THREE, E, { max: 60, cols: ['#e070b8', '#c858a0', '#f090cc', '#b04a90'], emissive: '#ff60c0' });

  /** sóng gợn 2 lớp: thân hồng (cộng sáng) + mép xanh lơ (pal mind) — mẫu ngoài: hồng tím viền xanh lơ */
  function rippleAt(at, { s = 1, life = 0.55, flat = false, delay = 0, grow = 2.6 } = {}) {
    const cell = E.pick('ripple'), pos = flat ? V(at.x, 0.06, at.z) : at.clone(), rot = R(0, 6), sz = u => 0.25 + Math.sqrt(u) * grow;
    dual({ cell, pos, flat, s, rot, sz, life, heat: 0.72, dens: 0.75, delay });
    E.spawn({ cell, pal: 'mind', pos, flat, s: s * 1.03, rot, sz, life, heat: 0.95, occ: 0.1, dens: 0.9, erode: 0.7, delay });
  }
  function sparkles(at, { n = 6, r = 0.8, s = 1, delay = 0, pal } = {}) {
    for (let i = 0; i < E.count(n); i++)
      E.spawn({ layer: 'glow', cell: 'star', pal: pal ?? (Math.random() < 0.3 ? 'mind' : undefined), pos: at.clone().add(V(R(-r, r), R(-r, r) * 0.8, R(-r, r))), s: R(0.3, 0.55) * s, rot: R(0, 0.8),
        sz: q => Math.sin(Math.PI * q), life: R(0.35, 0.6), heat: 0.85, dens: 1, delay: delay + R(0, 0.4), fn: (p, dt, q) => { p.dens = 1 / Math.max(0.05, (1 - q) * Math.min(1, q * 12)); } });
  }
  function flash(at, s = 1, life = 0.3, pal) {
    E.spawn({ layer: 'glow', cell: 'glow', pal, pos: at.clone(), s: 2.6 * s, sz: u => 0.6 + u * 0.8, life, heat: 0.55, dens: 0.85 });
    LT(at, 8 * s, 0.08);
  }
  /** vòng đôi xoay (đặt đứng hoặc nằm), co giãn nhẹ */
  function ringsAt(at, { s = 1, life = 1.2, flat = false, pal, spin = 1.5, delay = 0, fn } = {}) {
    return dual({ cell: 'rings', pal, pos: flat ? V(at.x, 0.06, at.z) : at.clone(), flat, s, spin, life, heat: 0.78, dens: 1, delay,
      sz: q => Math.min(1, q * 8) * (1 + 0.06 * Math.sin(E.time * 6)), fn: (p, dt, q) => { p.dens = Math.min(1, (1 - q) * 4) / Math.max(0.05, (1 - q) * Math.min(1, q * 12)); if (fn) fn(p, dt, q); } });
  }
  /** đá hồng bị nhấc lên: trồi khỏi đất, rung rung lơ lửng; trả về đá để điều khiển tiếp */
  function liftRock(g, { k = 0.25, h = 1.4, life = 2, delay = 0 } = {}) {
    const ph = R(0, 6);
    const r = rock({ pos: V(g.x, 0.1, g.z), s: V(k, k * 0.85, k), fixed: true, life, delay, sz: u => u > 0.92 ? 1 - (u - 0.92) / 0.08 : 1,
      fn: (r, dt, q) => { if (r.throwV) { r.pos.addScaledVector(r.throwV, dt); r.rot.x += dt * 6; return; } const t = Math.min(1, q * life / 0.4), e = 1 - (1 - t) ** 3;
        r.pos.y = 0.1 + e * h + Math.sin(E.time * 3 + ph) * 0.06; r.pos.x = g.x + Math.sin(E.time * 37 + ph) * 0.015; r.rot.y += dt * 0.6; } });
    E.wait(delay).then(() => { rippleAt(g, { s: 0.5 * k / 0.25, flat: true, life: 0.5 }); sparkles(V(g.x, 0.2, g.z), { n: 2, r: 0.2 }); });
    return r;
  }

  // ── 16 hoạ tiết để xem ──
  const O = V(0, 0, 0);
  const MOTIFS = [
    { g: 0, n: 'Sóng ý niệm', d: 'Sóng gợn lan ra: thân hồng phát sáng, MÉP xanh lơ (mẫu ngoài: wave front viền xanh lơ), nối tiếp nhau.',
      run: async () => { for (let i = 0; i < 4; i++) { rippleAt(V(0, 1.3, 0), { s: 0.9, life: 0.7 }); await E.wait(0.35); } await E.wait(0.6); } },
    { g: 0, n: 'Vòng trên đầu', d: 'Trạng thái Siêu Linh bản cũ: vòng hồng xoay trên đầu + sao hồng tím bay vòng quanh.',
      run: async () => { ringsAt(V(0, 2.1, 0), { s: 0.9, life: 2.2, flat: true, spin: 2 });
        for (let i = 0; i < 4; i++) { const a0 = i / 4 * 6.283; E.spawn({ layer: 'glow', cell: 'star', pal: i % 2 ? 'mind' : undefined, pos: V(0, 1.6, 0), s: 0.45, life: 2.2, heat: 0.85, dens: 1, spin: 4, sz: q => Math.min(1, q * 8),
          fn: (p, dt, q) => { const a = a0 + q * 10; p.pos.set(Math.cos(a) * 0.8, 1.6 + Math.sin(q * 12 + a0) * 0.1, Math.sin(a) * 0.45); p.dens = Math.min(1, (1 - q) * 4) / Math.max(0.05, (1 - q) * Math.min(1, q * 12)); } }); }
        await E.wait(2.4); } },
    { g: 0, n: 'Đá lơ lửng', d: 'Đá hồng KHỐI 3D (Psystrike bản cũ) trồi khỏi đất, lơ lửng rung rung (mẫu ngoài: vật bị nhấc lên run rẩy), đất gợn sóng chỗ nhấc.',
      run: async () => { for (let i = 0; i < E.count(6); i++) { const a = i / 6 * 6.283; liftRock(V(Math.cos(a) * 1.3, 0, Math.sin(a) * 0.8), { k: R(0.2, 0.32), h: R(0.9, 1.6), life: 2.2, delay: i * 0.08 }); }
        E.every(0.3, 2, () => sparkles(V(0, 1.2, 0), { n: 2, r: 1.2 })); await E.wait(2.4); } },
    { g: 0, n: 'Lấp lánh', d: 'Sao 4 cánh hồng / xanh lơ chớp lên rồi tắt (lấp lánh lúc trúng của bản cũ).',
      run: () => E.every(0.06, 1.8, () => sparkles(V(0, 1.2, 0), { n: 1, r: 1.0 })).then(() => E.wait(0.6)) },
    { g: 0, n: 'Cầu tâm linh', d: 'Cầu hồng mềm có vân xoáy, viền sáng, 3 vòng xoay quanh như con quay (mẫu ngoài: three rings circle).',
      run: async () => { const c = V(0, 1.4, 0), dur = 2;
        dual({ cell: 'orb0', pos: c, s: 1.1, life: dur, heat: 0.8, dens: 1, spin: 1.5, sz: q => Math.min(1, q * 6) });
        E.spawn({ cell: 'orb1', pal: 'mind', pos: c, s: 1.12, life: dur, heat: 0.9, occ: 0.2, dens: 0.6, spin: -1, erode: 0, sz: q => Math.min(1, q * 6) });
        for (let k = 0; k < 3; k++) { const ph = k / 3 * Math.PI; ringsAt(c, { s: 1.5, life: dur, spin: 0, pal: k === 1 ? 'mind' : undefined, fn: (p) => { p.w = 1.5 * (Math.abs(Math.cos(E.time * 2.2 + ph)) + 0.05); p.rot = ph; } }); }
        await E.every(0.1, dur, () => LT(c, 6, 0.1)); await E.wait(0.4); } },
    { g: 0, n: 'Pháp trận', d: 'Vòng pháp trận hồng nằm trên đất (2 vòng, vạch chia, ngôi sao 6 cánh) xoay chậm, sợi ý niệm bốc lên.',
      run: async () => { dual({ cell: 'rune', pos: V(0, 0.06, 0), flat: true, s: 2.8, spin: 0.6, life: 2.2, heat: 0.78, dens: 1, sz: q => Math.min(1, q * 5),
          fn: (p, dt, q) => { p.dens = Math.min(1, (1 - q) * 4) / Math.max(0.05, (1 - q) * Math.min(1, q * 12)); } });
        await E.every(0.08, 2, () => E.spawn({ layer: 'glow', cell: E.pick('strand'), pal: Math.random() < 0.4 ? 'mind' : undefined, pos: V(R(-1, 1), 0.3, R(-0.6, 0.6)), vel: V(0, R(1, 1.8), 0), size: [0.4, 1.0], life: R(0.5, 0.8), heat: 0.8, dens: 0.9 })); await E.wait(0.4); } },
    { g: 0, n: 'Chấn động khí', d: 'Chỗ trúng: nhiều sóng gợn đồng tâm đứng + nằm, chớp hồng, lấp lánh.',
      run: async () => { for (let i = 0; i < 2; i++) { const c = V(0, 1.1, 0); flash(c, 1, 0.3); for (let k = 0; k < 3; k++) rippleAt(c, { s: 0.6 + k * 0.3, life: 0.5, delay: k * 0.07 }); rippleAt(O, { s: 1.3, flat: true, life: 0.8 }); sparkles(c, { n: 6 }); await E.wait(1.1); } } },
    { g: 0, n: 'Ánh hồng hắt', d: 'Ánh hồng hắt lên cột đá, dập dềnh chậm.',
      run: async () => { E.spawn({ layer: 'glow', cell: 'glow', pos: V(-1.2, 0.8, -0.4), s: 1.2, life: 2, heat: 0.7, dens: 1 }); await E.every(0.05, 2, u => LT(V(-1.2, 0.5, -0.4), 16 * Math.sin(Math.PI * u) * (0.85 + 0.15 * Math.sin(E.time * 3)), 0.05)); await E.wait(0.6); } },
    // ── cho chiêu ──
    { g: 1, n: 'Rối loạn sau đòn', d: 'Sau khi trúng: sóng gợn lan trên sàn nhiều chỗ, sao bay vòng trên đầu, đá vụn hồng nhấc lên lơ lửng rồi rơi xuống, lấp lánh.',
      run: async () => { rippleAt(O, { s: 1.6, flat: true, life: 0.9 }); ringsAt(V(0, 2.0, 0), { s: 0.8, life: 2.4, flat: true, spin: 2.5 });
        for (let i = 0; i < E.count(4); i++) { const g = V(R(-2, 2), 0, R(-1.2, 1.2)); E.wait(R(0, 0.8)).then(() => rippleAt(g, { s: 0.7, flat: true, life: 0.7 })); }
        for (let i = 0; i < E.count(6); i++) { const a = R(0, 6.28), r = liftRock(V(Math.cos(a) * R(0.6, 1.6), 0, Math.sin(a) * R(0.4, 1)), { k: R(0.1, 0.16), h: R(0.5, 1.0), life: 1.3, delay: R(0, 0.3) });
          E.wait(1.35).then(() => rock({ pos: r ? r.pos : V(0, 1, 0), s: r ? r.s : 0.12, vel: V(0, -1, 0), spin: 4, life: 1.0 })); }
        E.every(0.25, 2, () => sparkles(V(0, 1.3, 0), { n: 2, r: 1.2 })); await E.wait(2.6); } },
    { g: 1, n: 'Tia Tâm Linh', d: 'Psybeam bản cũ: chuỗi vòng sáng hồng / xanh lơ nối tiếp bay theo tia, lõi sáng mảnh, đầu trúng sóng gợn + lấp lánh.',
      run: async () => { const a = V(-2.6, 1.3, 0.5), b = V(2.2, 1.0, -0.6), d = b.clone().sub(a), L = d.length(); d.normalize();
        await E.tween(1.2, (u) => { const f = Math.min(1, u * 8) * (u > 0.85 ? (1 - u) / 0.15 : 1);
          if (Math.random() < 0.6 * f) { const k = Math.random() < 0.5; dual({ cell: 'rings', pal: k ? 'mind' : undefined, pos: a.clone(), vel: d.clone().multiplyScalar(L / 0.4), s: 0.75, sz: q => 0.6 + q * 0.5, life: 0.4, heat: 0.8, dens: 1, rot: R(0, 6) }); }
          for (let i = 0; i < 6; i++) { const p = a.clone().addScaledVector(d, (i + 0.5) / 6 * L); E.spawn({ layer: 'glow', cell: 'strand0', pos: p, vel: d.clone().multiplyScalar(0.12), align: true, size: [0.5 * f, L / 6 * 2.2], life: 0.06, heat: 0.85, dens: 0.8 }); }
          if (Math.random() < 0.4 * f) sparkles(b, { n: 1, r: 0.4 }); if (Math.random() < 0.15 * f) rippleAt(b, { s: 0.6, life: 0.4 }); LT(b, 8 * f, 0.05); });
        flash(b, 1, 0.3); rippleAt(b, { s: 1.0, life: 0.6 }); sparkles(b, { n: 8, r: 0.6 }); await E.wait(1.0); } },
    { g: 1, n: 'Nổ tâm linh', d: 'Chớp hồng, cầu sáng phình ra rồi vỡ thành nhiều lớp sóng gợn, vòng pháp trận loé dưới đất, sao bắn tứ phía.',
      run: async () => { const c = V(0, 1.1, 0); dual({ cell: 'orb0', pos: c, s: 1.2, sz: q => 0.4 + q * 1.4, life: 0.35, heat: 0.85, dens: 1 }); await E.wait(0.25);
        flash(c, 1.3, 0.35); for (let k = 0; k < 4; k++) rippleAt(c, { s: 0.6 + k * 0.35, life: 0.6, delay: k * 0.06 });
        dual({ cell: 'rune', pos: V(0, 0.06, 0), flat: true, s: 2.6, spin: 1, life: 1.0, heat: 0.8, dens: 1 }); rippleAt(O, { s: 1.8, flat: true, life: 0.9 });
        for (let i = 0; i < 14; i++) { const dd = V(R(-1, 1), R(-0.3, 1), R(-1, 1)).normalize(); E.spawn({ layer: 'glow', cell: 'star', pal: i % 3 ? undefined : 'mind', pos: c.clone(), vel: dd.multiplyScalar(R(2, 4)), drag: 2, s: R(0.3, 0.5), spin: 5, life: R(0.5, 0.8), heat: 0.85, dens: 1 }); }
        await E.wait(1.6); } },
    { g: 1, n: 'Vệt bóng ảo', d: 'Đường bay để lại chuỗi bóng ảo hồng mờ dần (dịch chuyển tức thời) + sợi ý niệm + lấp lánh. Dùng cho Dịch Chuyển, Lao Tâm Linh.',
      run: async () => { const path = u => V(Math.cos(u * Math.PI * 1.6 + 2.6) * 2.0, 0.9 + Math.sin(u * Math.PI) * 0.9, Math.sin(u * Math.PI * 1.6 + 2.6) * 1.1);
        let k = 0; await E.tween(1.0, (u) => { const p = path(u);
          if (u * 8 >= k) { k++; dual({ cell: 'orb0', pos: p, s: 0.9, life: 0.7, heat: 0.75, dens: 0.8 }); dual({ cell: 'rings', pal: 'mind', pos: p, s: 0.7, sz: q => 1 + q * 0.6, life: 0.5, heat: 0.8, dens: 0.8 }); rippleAt(p, { s: 0.5, life: 0.4 }); }
          if (Math.random() < 0.5) E.spawn({ layer: 'glow', cell: E.pick('strand'), pal: Math.random() < 0.5 ? 'mind' : undefined, pos: p, vel: V(R(-0.3, 0.3), R(0.2, 0.6), 0), size: [0.3, 0.7], life: 0.5, heat: 0.8, dens: 0.8 });
          if (Math.random() < 0.2) sparkles(p, { n: 1, r: 0.3 }); LT(p, 4, 0.05); });
        await E.wait(1.0); } },
    { g: 1, n: 'Chém tâm linh', d: 'Lưỡi sáng hồng mảnh, mép ngoài xanh lơ, chém chéo 2 nhát; sóng gợn toả ra từ vết chém. Dùng cho Lưỡi Tâm Linh, Cào Ý Niệm.',
      run: async () => { for (const tilt of [-0.55, 0.55]) { const c = V(0, 1.4, 0);
          dual({ cell: 'blade', deepDens: 0.8, pos: c, size: [2.4, 2.1], rot: tilt, sz: q => Math.min(1, 0.35 + q * 7), life: 0.45, heat: 0.82, dens: 1 });
          E.spawn({ cell: 'blade', pal: 'mind', pos: c.clone().addScaledVector(E.camU, 0.05), size: [2.45, 2.15], rot: tilt, sz: q => Math.min(1, 0.35 + q * 7), life: 0.45, heat: 1.0, occ: 0.1, dens: 0.9, erode: 0.9 });
          rippleAt(c, { s: 0.7, life: 0.45, delay: 0.05 }); sparkles(c, { n: 4, r: 0.6 }); flash(c, 0.5, 0.2); await E.wait(0.75); } await E.wait(0.6); } },
    { g: 1, n: 'Ném đá tâm linh', d: 'Psystrike bản cũ: đá hồng khối 3D nhấc lên quanh người, khựng lại rung rung, rồi phóng thẳng vào mục tiêu; trúng thì vỡ + sóng gợn.',
      run: async () => { const tgt = V(2.0, 1.0, -0.5), rs = [];
        for (let i = 0; i < E.count(6); i++) { const a = i / 6 * 6.283; rs.push(liftRock(V(-1.2 + Math.cos(a) * 0.9, 0, 0.3 + Math.sin(a) * 0.5), { k: R(0.2, 0.3), h: R(1.0, 1.7), life: 3 })); }
        await E.wait(0.9);
        for (const r of rs) { if (!r) continue; r.throwV = tgt.clone().sub(r.pos).multiplyScalar(1 / 0.35); await E.wait(0.1);
          E.wait(0.3).then(() => { r.life = 0; flash(tgt, 0.6, 0.2); rippleAt(tgt, { s: 0.7, life: 0.45 }); sparkles(tgt, { n: 3, r: 0.4 });
            for (let k = 0; k < 4; k++) rock({ pos: tgt.clone(), vel: V(R(-2, 2), R(1, 3), R(-2, 2)), s: R(0.07, 0.12), spin: 8, life: 1.2 }); }); }
        rippleAt(V(tgt.x, 0, tgt.z), { s: 1.4, flat: true, life: 0.8 }); await E.wait(1.4); } },
    { g: 1, n: 'Bão ý niệm', d: 'Đá hồng bị cuốn bay vòng quanh thành 2 tầng, sóng gợn liên tục, sợi ý niệm bốc lên (mẫu ngoài: Debris Storm).',
      run: async () => { dual({ cell: 'rune', pos: V(0, 0.06, 0), flat: true, s: 3.0, spin: 0.8, life: 2.4, heat: 0.75, dens: 0.9, sz: q => Math.min(1, q * 5) });
        for (let i = 0; i < E.count(10); i++) { const a0 = i / 10 * 6.283, tier = i % 2, k = R(0.14, 0.26);
          rock({ pos: V(0, 0.2, 0), s: V(k, k * 0.85, k), fixed: true, life: 2.4, sz: u => Math.min(1, u * 6) * (u > 0.9 ? 1 - (u - 0.9) / 0.1 : 1),
            fn: (r, dt, q) => { const a = a0 + q * (tier ? 5 : -4), rr = tier ? 1.5 : 1.0; r.pos.set(Math.cos(a) * rr, 0.7 + tier * 0.9 + Math.sin(q * 10 + a0) * 0.1, Math.sin(a) * rr * 0.6); r.rot.x += dt * 2; } }); }
        await E.every(0.3, 2.2, () => { rippleAt(V(0, 1.2, 0), { s: 0.8, life: 0.6 }); sparkles(V(0, 1.2, 0), { n: 2, r: 1.2 }); LT(V(0, 1.2, 0), 8, 0.3); }); await E.wait(0.4); } },
    { g: 1, n: 'Lõi tâm thức', d: 'Chỉ cho Mega: cầu hồng lớn vân xoáy, 3 vòng con quay, pháp trận dưới đất, đá hồng bay vòng, sóng gợn viền xanh lơ dội ra đều.',
      run: async () => { const c = V(0, 1.8, 0), dur = 2.4;
        dual({ cell: 'orb0', pos: c, s: 1.8, life: dur, heat: 0.82, dens: 1, spin: 1.2, sz: q => Math.min(1, q * 5) });
        E.spawn({ cell: 'orb1', pal: 'mind', pos: c, s: 1.85, life: dur, heat: 0.9, occ: 0.2, dens: 0.55, spin: -0.8, erode: 0, sz: q => Math.min(1, q * 5) });
        E.spawn({ layer: 'glow', cell: 'glow', pos: c, s: 4, life: dur, heat: 0.5, dens: 0.6 });
        for (let k = 0; k < 3; k++) { const ph = k / 3 * Math.PI; ringsAt(c, { s: 2.4, life: dur, spin: 0, pal: k === 1 ? 'mind' : undefined, fn: (p) => { p.w = 2.4 * (Math.abs(Math.cos(E.time * 2 + ph)) + 0.04); p.rot = ph; } }); }
        dual({ cell: 'rune', pos: V(0, 0.06, 0), flat: true, s: 3.4, spin: 0.5, life: dur, heat: 0.78, dens: 1, sz: q => Math.min(1, q * 4) });
        for (let i = 0; i < E.count(8); i++) { const a0 = i / 8 * 6.283, k = R(0.16, 0.26); rock({ pos: V(0, 0.2, 0), s: V(k, k * 0.85, k), fixed: true, life: dur, sz: u => Math.min(1, u * 5) * (u > 0.9 ? 1 - (u - 0.9) / 0.1 : 1),
          fn: (r, dt, q) => { const a = a0 + q * 4, h = Math.min(1, q * 3); r.pos.set(Math.cos(a) * 1.7, 0.2 + h * 1.4 + Math.sin(q * 9 + a0) * 0.12, Math.sin(a) * 1.0); r.rot.y += dt * 2; } }); }
        await E.every(0.35, dur, () => { rippleAt(c, { s: 1.4, life: 0.7 }); sparkles(c, { n: 3, r: 1.6 }); LT(c, 10, 0.3); }); await E.wait(0.4); } },
  ];
  return { rippleAt, sparkles, flash, ringsAt, liftRock, rock, MOTIFS };
}

export const PSYCHIC_TYPE = { key: 'psychic', vn: 'Siêu Linh', color: '#e0509c', fx: PSYCHIC_FX, ramps: { psy: PSY_RAMP, mind: MIND_RAMP }, shapes: psychicShapes,
  motifs: (THREE, E) => psychicKit(THREE, E).MOTIFS };
