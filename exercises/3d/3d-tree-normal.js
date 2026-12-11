/**
 * 3d-tree-normal.js — HOẠ TIẾT HỆ THƯỜNG (bảng 16 hoạ tiết, bản thử 08/12).
 *
 * Học từ bản cũ: Đâm Nhanh = VỆT TỐC ĐỘ trắng song song + chớp trắng; Đè Thân = vòng kem trên đất + sỏi văng + bụi;
 *   Tia Phá Huỷ (Hyper Beam) = tụ hạt sáng rồi bắn TIA KEM TRẮNG dày, nổ loé ở mục tiêu; Mega Breakneck Blitz = lao tới,
 *   bụi trắng mù + vòng sáng.
 * Học từ mẫu ngoài (Super Magic FX / Fantasy combat packs — cách làm chiêu "thường"): ảnh tàn (afterimage) khi lướt nhanh,
 *   ngôi sao đuổi mục tiêu (homing), nốt nhạc bay theo sóng, mây nổ hình nấm, dấu cộng hồi máu bay lên.
 * Ngôn ngữ hình hệ Thường (KHÁC hệ Giác Đấu — Giác Đấu là sao nổ, vòng xung kích, khí cam): THƯỜNG là ĐỘNG NĂNG THUẦN và
 *   ĐỒ VẬT QUEN THUỘC — ảnh tàn nối đuôi, sao vàng bay lượn, nốt nhạc, dấu cộng, tam giác 3 màu, mây bụi dày; màu kem trắng
 *   trung tính (không có màu hệ), nhấn vàng sao.
 */
export const CREAM_RAMP = [[0, '#0c0a06'], [0.15, '#2a2418'], [0.3, '#55493a'], [0.45, '#8a7c66'], [0.58, '#b8aa90'],
  [0.7, '#d8ccb4'], [0.82, '#eee6d4'], [0.92, '#fbf8ee'], [1, '#ffffff']];
export const STARG_RAMP = [[0, '#140c00'], [0.15, '#3a2800'], [0.3, '#7a5600'], [0.45, '#c09010'], [0.58, '#ecc030'],
  [0.7, '#ffdc5a'], [0.82, '#fff096'], [0.92, '#fffbe0'], [1, '#ffffff']];
export const NOTE_RAMP = [[0, '#06081a'], [0.15, '#141c44'], [0.3, '#26357a'], [0.45, '#3c58b8'], [0.58, '#5c80e0'],
  [0.7, '#86a8f4'], [0.82, '#b8ccfc'], [0.92, '#e4ecff'], [1, '#ffffff']];
const tri = (c1, c2, c3) => [[0, '#080808'], [0.3, c1], [0.58, c2], [0.82, c3], [1, '#ffffff']];
export const TRIR_RAMP = tri('#6a1000', '#f05020', '#ffc080'), TRIB_RAMP = tri('#003a6a', '#30b0f0', '#c0f0ff'), TRIY_RAMP = tri('#5a4a00', '#f0d020', '#fff4a0');
export const NORMAL_FX = { smokeA: [0.5, 0.47, 0.42], smokeB: [0.92, 0.9, 0.85], flow: 0.4, smokeFlow: 0.1, noiseAmt: 0.3, lightColor: '#fff2d8', hiMask: 0.65 };

export function normalShapes(E) {
  const { fbm, sm } = E.noise;
  /** ảnh tàn: khối con vật mập ĐẶC mờ, có sọc ngang mờ như ảnh nhoè khi lướt (trong game sẽ thay bằng chính hình Pokémon) */
  const echo = () => (u, v) => {
    const d = Math.min(Math.hypot(u / 0.55, (v + 0.15) / 0.6), Math.hypot(u / 0.38, (v - 0.45) / 0.35));
    const ear = Math.min(Math.hypot((u - 0.26) / 0.11, (v - 0.74) / 0.13), Math.hypot((u + 0.26) / 0.11, (v - 0.74) / 0.13));
    const dd = Math.min(d, ear);
    if (dd > 1) return [0, 0];
    const stripe = 0.5 + 0.5 * Math.sin(v * 22 + fbm(u * 3, v * 3, 7, 2) * 3);
    return [sm(1, 0.78, dd) * (0.9 + 0.1 * stripe), Math.min(1, 0.4 + 0.3 * (1 - dd) + 0.05 * stripe + sm(0.82, 1, dd) * 0.25)];
  };
  /** sao vàng 5 cánh nhọn (Sao Tốc Độ) */
  const star = () => (u, v) => { const r = Math.hypot(u, v), th = Math.atan2(v, u) - Math.PI / 2; const k = Math.abs(((th / 6.283 * 5) % 1 + 1) % 1 - 0.5) * 2; const R0 = 0.38 + 0.52 * Math.pow(k, 1.6); return [sm(R0, R0 - 0.04, r), Math.min(1, 0.6 + sm(0.45, 0, r) * 0.4)]; };
  /** nốt nhạc: ♪ (đơn) hoặc ♫ (đôi có gạch nối) */
  const note = (dbl) => (u, v) => {
    let a = 0;
    const head = (cx, cy) => { const x = (u - cx) * Math.cos(0.4) + (v - cy) * Math.sin(0.4), y = -(u - cx) * Math.sin(0.4) + (v - cy) * Math.cos(0.4); return sm(1, 0.85, Math.hypot(x / 0.2, y / 0.14)); };
    const stem = (x, y0, y1) => Math.abs(u - x) < 0.045 && v > y0 && v < y1 ? 1 : 0;
    if (dbl) { a = Math.max(head(-0.38, -0.55), head(0.3, -0.45), stem(-0.2, -0.55, 0.62), stem(0.48, -0.45, 0.72)); const yb = 0.62 + (u + 0.2) / 0.68 * 0.1; if (u > -0.24 && u < 0.52 && Math.abs(v - yb) < 0.08) a = 1; }
    else { a = Math.max(head(-0.12, -0.55), stem(0.06, -0.55, 0.72)); const t = (0.72 - v) / 0.5; if (u > 0.04 && t > 0 && t < 1 && Math.abs(u - 0.06 - Math.sin(t * 2.4) * 0.28) < 0.06) a = 1; }
    return [a, 0.6];
  };
  /** dấu cộng hồi phục (bo tròn) */
  const plus = () => (u, v) => { const d = Math.min(Math.max(Math.abs(u) / 0.22, Math.abs(v) / 0.75), Math.max(Math.abs(u) / 0.75, Math.abs(v) / 0.22)); return [sm(1, 0.85, d), Math.min(1, 0.55 + sm(0.8, 0, d) * 0.4)]; };
  /** khung tam giác (Tam Giác Công) */
  const triangle = () => (u, v) => { let d = 0; for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + i * 2.094 + Math.PI; d = Math.max(d, u * Math.cos(a) + v * Math.sin(a)); } return [Math.exp(-(((d - 0.42) / 0.035) ** 2)), 1]; };
  /** đoạn tia (lõi trắng, thân kem) */
  const beam = () => (u, v) => [Math.exp(-((u / 0.45) ** 2)) * sm(1, 0.85, Math.abs(v)), Math.min(1, 0.45 + Math.exp(-((u / 0.18) ** 2)) * 0.55)];
  /** vệt tốc độ: vạch thẳng mảnh dài */
  const streak = () => (u, v) => [Math.exp(-((u / 0.12) ** 2)) * sm(1, 0.3, Math.abs(v)) * sm(-1, 0.2, v), 1];
  const pebble = (sd) => (u, v) => { const th = Math.atan2(v, u), r = Math.hypot(u, v), e = 0.6 + 0.12 * Math.sin(th * 3 + sd) + 0.06 * Math.sin(th * 5 + sd * 2); const a = sm(e, e - 0.05, r); return [a, a > 0 ? 0.3 + 0.25 * Math.max(0, Math.cos(th - 2.2)) : 0]; };
  const smoke = (seed) => (u, v) => {
    let d = 0;
    for (const [x, y, r] of [[0, -0.1, 0.55], [-0.38, -0.2, 0.38], [0.4, -0.18, 0.4], [-0.15, 0.28, 0.4], [0.22, 0.3, 0.36]]) d = Math.max(d, 1 - Math.hypot(u - x, v - y) / r);
    const n = fbm(u * 2.5 + seed, v * 2.5, seed, 4);
    return [sm(0, 0.5, d + (n - 0.5) * 0.4) * (0.55 + 0.45 * n), 0];
  };
  const list = [{ name: 'echo', fn: echo() }, { name: 'star', fn: star() }, { name: 'note0', group: 'note', fn: note(false) }, { name: 'note1', group: 'note', fn: note(true) },
    { name: 'plus', fn: plus() }, { name: 'triangle', fn: triangle() }, { name: 'beam', fn: beam() }, { name: 'streak', fn: streak() }];
  for (let i = 0; i < 3; i++) list.push({ name: 'pebble' + i, group: 'pebble', fn: pebble(i * 2) });
  for (let i = 0; i < 3; i++) list.push({ name: 'smoke' + i, group: 'smoke', fn: smoke(2 + i * 3) });
  return list.concat([
    { name: 'spark', fn: (u, v) => [Math.exp(-(u * u + v * v) * 14), 1] },
    { name: 'glint', fn: (u, v) => { const ax = Math.abs(u), ay = Math.abs(v); return [Math.min(1, Math.max(Math.exp(-((ax / 0.06) ** 2)) * sm(0.9, 0.1, ay), Math.exp(-((ay / 0.06) ** 2)) * sm(0.9, 0.1, ax)) + Math.exp(-(u * u + v * v) * 30)), 1]; } },
    { name: 'glow', fn: (u, v) => { const r = Math.hypot(u, v); return [Math.max(0, Math.exp(-r * r * 3.5) - 0.03) * (1 - sm(0.8, 1, r)), 1]; } },
    { name: 'ring', fn: (u, v) => { const r = Math.hypot(u, v); return [Math.exp(-(((r - 0.8) / 0.1) ** 2)) * (1 - sm(0.92, 1, r)), 1]; } },
  ]);
}

export function normalKit(THREE, E) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const R = (a, b) => a + Math.random() * (b - a);
  const LT = (p, e, h) => E.light(p, e * 0.5, h);
  const follow = (P) => (p, dt, q) => { const nx = P(q); p.vel.copy(nx).sub(p.pos).divideScalar(Math.max(dt, 1e-3)); p.pos.copy(nx).addScaledVector(p.vel, -dt); };
  const keep = (h, f, k = 0.38) => (p, dt, q) => { p.heat = h + q * k; if (f) f(p, dt, q); };

  function body(pos, o = {}) {
    const cell = typeof o.cell === 'number' ? o.cell : (typeof o.cell === 'string' ? E.cellIdx[o.cell] : E.pick(o.group)), s = o.s || 1;
    const base = { cell, pos, vel: o.vel, acc: o.acc, drag: o.drag, size: o.size || [s, s], rot: o.rot ?? 0, spin: o.spin || 0, sz: o.sz, life: o.life || 1, flat: o.flat, align: o.align, delay: o.delay, erode: o.erode ?? 0.2 };
    const h1 = o.heat ?? 0.95, h2 = o.heat2 ?? 1.05;
    const a = E.spawn({ ...base, layer: 'deep', pal: o.pal ?? 'cream', heat: h1, dens: o.dens ?? 1, fn: o.keep === false ? o.fn : keep(h1, o.fn) });
    const b = E.spawn({ ...base, pal: o.pal2 ?? o.pal ?? 'cream', heat: h2, occ: 0.15, dens: o.hiDens ?? 0.8, fn: o.keep === false ? (o.fnHi || o.fn) : keep(h2, o.fnHi || o.fn, 0.3) });
    return [a, b];
  }
  function dust(at, { n = 3, s = 1, spread = 0.5, up = 0.5, life = [0.9, 1.4] } = {}) {
    for (let i = 0; i < E.count(n); i++) E.spawn({ layer: 'smoke', cell: 'smoke' + (i % 3), pos: V(at.x + R(-1, 1) * spread, Math.max(0.15, at.y), at.z + R(-1, 1) * spread * 0.6), vel: V(R(-0.8, 0.8), R(0.2, 0.8) * up * 2, R(-0.4, 0.4)), drag: 1.4, s: R(0.8, 1.2) * s, sz: q => 0.5 + q * 1.2, spin: R(-0.5, 0.5), life: R(life[0], life[1]), heat: 0.3, dens: 0.6, erode: 0.55 });
  }
  function pebbles(at, { n = 6, speed = 3, s = 1 } = {}) {
    for (let i = 0; i < E.count(n); i++) body(at.clone(), { group: 'pebble', size: [0.13 * s, 0.13 * s], vel: V(R(-1, 1), R(0.5, 1.3), R(-0.5, 0.5)).normalize().multiplyScalar(speed * R(0.5, 1)), acc: V(0, -9, 0), rot: R(0, 6), spin: R(-8, 8), life: R(0.6, 0.9), heat: 0.85, keep: false });
  }
  function flash(at, { s = 1, pal = 'cream' } = {}) { E.spawn({ layer: 'glow', cell: 'glow', pal, pos: at.clone(), s: 2.4 * s, life: 0.3, heat: 0.85, dens: 1 }); E.spawn({ layer: 'glow', cell: 'glint', pal, pos: at.clone(), s: 1.2 * s, rot: R(0, 0.8), life: 0.25, heat: 0.95, dens: 1 }); LT(at, 9 * s, 0.12); }
  /** ẢNH TÀN: khối lướt theo P, cứ mỗi nhịp để lại 1 bản sao đứng yên mờ dần */
  function dash(P, { dur = 0.6, s = 1, every = 0.05, delay = 0, tail = 0.4, streaks = true } = {}) {
    body(P(0), { cell: 'echo', size: [0.9 * s, 0.9 * s], life: dur, delay, heat: 1.0, heat2: 1.15, fn: follow(P), fnHi: follow(P) });
    return E.wait(delay).then(() => E.every(every, dur, (u) => {
      body(P(u), { cell: 'echo', size: [1.0 * s, 0.9 * s], life: tail, heat: 0.95, heat2: 1.05, dens: 0.6, hiDens: 0.55, erode: 0.8, sz: q => 1 - q * 0.15 });
      if (streaks) for (let k = 0; k < 2; k++) { const p = P(u), v = P(Math.min(1, u + 0.02)).sub(P(Math.max(0, u - 0.02))); E.spawn({ layer: 'glow', cell: 'streak', pal: 'cream', pos: p.add(V(0, R(-0.5, 0.5) * s, R(-0.3, 0.3))), vel: v.normalize().multiplyScalar(0.12), size: [R(0.05, 0.09), R(1.2, 2.6) * s], align: true, life: R(0.22, 0.35), heat: 0.98, dens: 0.95 }); } }));
  }
  /** sao vàng bay cong đuổi mục tiêu, để vệt lấp lánh */
  function swiftStar(a, b, { delay = 0, dur = 0.6, s = 1, curve = null, onHit } = {}) {
    const c = curve || V(R(-1, 1), R(0.3, 1.5), R(-1, 1)), P = q => a.clone().lerp(b, q).addScaledVector(c, Math.sin(Math.PI * q));
    body(a.clone(), { cell: 'star', size: [0.45 * s, 0.45 * s], spin: 9, life: dur, delay, pal: 'starG', heat: 0.95, heat2: 1.05, fn: follow(P), fnHi: follow(P) });
    E.wait(delay).then(() => E.every(0.03, dur, (u) => E.spawn({ layer: 'glow', cell: Math.random() < 0.4 ? 'glint' : 'spark', pal: 'starG', pos: P(u), s: R(0.1, 0.2) * s, rot: R(0, 1), life: 0.35, heat: 0.85, dens: 1 })));
    E.wait(delay + dur).then(() => { E.spawn({ layer: 'glow', cell: 'glint', pal: 'starG', pos: b.clone(), s: 0.8 * s, rot: R(0, 1), life: 0.25, heat: 0.9, dens: 1 }); if (onHit) onHit(b); });
  }
  /** nốt nhạc: bay theo sóng hình sin, lắc lư, xanh lam nhạt */
  function noteFly(P, { delay = 0, life = 1.4, s = 1 } = {}) {
    const ph = R(0, 6), mv = follow(P);
    const fn = (p, dt, q) => { mv(p, dt, q); p.rot = Math.sin(E.time * 6 + ph) * 0.3; };
    body(P(0), { group: 'note', size: [0.45 * s, 0.5 * s], life, delay, pal: 'note', heat: 1.0, heat2: 1.05, sz: q => Math.min(1, q * 8) * (1 + 0.08 * Math.sin(E.time * 12 + ph)), fn, fnHi: fn });
  }
  /** tụ sức: vệt sáng dài bị HÚT vào tâm + vòng sáng CO LẠI + lõi lớn dần */
  function charge(c, { dur = 0.5, r = 1.6, s = 1, pal = 'cream' } = {}) {
    let ringT = 0;
    return E.every(0.025, dur, (u) => {
      for (let k = 0; k < 2; k++) { const d = V(R(-1, 1), R(-1, 1), R(-0.5, 0.5)).normalize(), p0 = c.clone().addScaledVector(d, r * R(0.75, 1.1));
        E.spawn({ layer: 'glow', cell: 'streak', pal, pos: p0, size: [0.09 * s, R(0.5, 0.8) * s], align: true, life: 0.28, heat: 0.95, dens: 1, fn: follow(q => p0.clone().lerp(c, q * q)) }); }
      if (u - ringT > 0.22) { ringT = u; E.spawn({ layer: 'glow', cell: 'ring', pal, pos: c.clone(), s: 2.4 * s, life: 0.32, heat: 0.85, dens: 0.8, sz: q => 1.1 - q * 0.95 }); }
      E.spawn({ layer: 'glow', cell: 'glow', pal, pos: c.clone(), s: (0.4 + u * 1.3) * s, life: 0.05, heat: 0.9, dens: 1 });
      if (Math.random() < 0.3) E.spawn({ layer: 'glow', cell: 'glint', pal, pos: c.clone(), s: (0.3 + u * 0.6) * s, rot: R(0, 1), life: 0.08, heat: 0.95, dens: 1 });
      LT(c, 3 + u * 7, 0.05); });
  }
  /** vòng sóng chấn động trên mặt đất (bản cũ Đè Thân / Đại Bộc Phá có vòng sáng toả sát đất) */
  function shockRing(at, { s = 1, n = 2, life = 0.6 } = {}) {
    for (let i = 0; i < n; i++) E.spawn({ layer: 'glow', cell: 'ring', pal: 'cream', pos: V(at.x, 0.05, at.z), flat: true, s: 3.2 * s, life, delay: i * 0.12, heat: 0.85, dens: 0.85, sz: q => 0.15 + q * 0.95 });
  }
  /** mây nổ hình NẤM: cột khói bốc lên + mũ khói cuộn ra ở đỉnh + vòng bụi dưới chân */
  function mushroom(at, { s = 1 } = {}) {
    flash(V(at.x, 0.8 * s, at.z), { s: 1.6 * s }); shockRing(at, { s: 1.2 * s, n: 3, life: 0.8 });
    for (let i = 0; i < E.count(6); i++) E.spawn({ layer: 'smoke', cell: 'smoke' + (i % 3), pos: V(at.x + R(-0.2, 0.2), 0.3 + i * 0.3 * s, at.z), vel: V(R(-0.2, 0.2), 1.6 * s, 0), drag: 1.6, s: (0.85 - i * 0.05) * s, sz: q => 0.6 + q * 0.8, life: R(1.4, 1.8), heat: 0.55, dens: 0.9, erode: 0.5, delay: i * 0.03 });
    for (let i = 0; i < E.count(8); i++) { const a = i / 8 * 6.283; E.spawn({ layer: 'smoke', cell: 'smoke' + (i % 3), pos: V(at.x, 1.6 * s, at.z), vel: V(Math.cos(a) * 1.4, 1.2 + Math.sin(a) * 0.4, Math.sin(a) * 0.6).multiplyScalar(s), drag: 2, s: 1.0 * s, sz: q => 0.6 + q * 1.2, life: R(1.4, 1.9), heat: 0.6, dens: 0.7, erode: 0.5, delay: 0.08 }); }
    for (let i = 0; i < E.count(8); i++) { const a = i / 8 * 6.283; E.spawn({ layer: 'smoke', cell: 'smoke' + (i % 3), pos: V(at.x, 0.2, at.z), vel: V(Math.cos(a) * 3, 0.2, Math.sin(a) * 1.6).multiplyScalar(s), drag: 2.5, s: 0.8 * s, sz: q => 0.6 + q, life: R(1, 1.4), heat: 0.3, dens: 0.6, erode: 0.5 }); }
    pebbles(V(at.x, 0.4, at.z), { n: 8, speed: 4 * s });
  }

  const O = V(0, 0, 0);
  const MOTIFS = [
    { g: 0, n: 'Ảnh tàn', d: 'Khối kem lướt ZÍCH ZẮC cực nhanh, mỗi nhịp để lại một ẢNH TÀN đứng yên mờ dần + vệt tốc độ trắng dài (bản cũ). Trong game ảnh tàn sẽ là chính hình Pokémon mờ dần, ở đây dùng khối thay.',
      run: async () => { await dash(q => V(-2.4 + q * 4.8, 1.0 + (Math.abs(((q * 4) % 2) - 1) - 0.5) * 0.9, 0), { dur: 1.0 }); await E.wait(0.9); } },
    { g: 0, n: 'Sao tốc độ', d: 'Ngôi sao vàng 5 cánh xoay tít bay theo đường CONG, kéo vệt lấp lánh vàng (Sao Tốc Độ / Swift).',
      run: async () => { for (let i = 0; i < E.count(6); i++) swiftStar(V(-2.2, R(0.6, 1.6), 0), V(2.2, R(0.6, 1.6), 0), { delay: i * 0.18, dur: 1.0, curve: V(0, R(-1, 1), R(-0.8, 0.8)) }); await E.wait(2.3); } },
    { g: 0, n: 'Nốt nhạc', d: 'Nốt nhạc ♪ ♫ xanh lam nhạt bay lên theo SÓNG, lắc lư nhún nhảy (Hát Ru / Hyper Voice) — hệ Thường là chiêu đời thường.',
      run: async () => { for (let i = 0; i < E.count(10); i++) { const x0 = R(-1.6, 1.6), ph = R(0, 6); noteFly(q => V(x0 + Math.sin(q * 9 + ph) * 0.35, 0.4 + q * 2.0, 0), { delay: i * 0.15, life: 1.4, s: R(0.8, 1.2) }); } await E.wait(2.8); } },
    { g: 0, n: 'Mây bụi', d: 'Mây bụi kem xám DÀY cuộn lên từ chỗ va chạm, lan ra sát đất (Đè Thân bản cũ có bụi + sỏi).',
      run: async () => { dust(V(0, 0.2, 0), { n: 8, s: 1.3, spread: 0.9, up: 0.6, life: [1.4, 2] }); pebbles(V(0, 0.3, 0), { n: 8 }); await E.wait(2.2); } },
    { g: 0, n: 'Tụ sức', d: 'Hạt sáng kem từ khắp nơi bị HÚT vào một điểm thành cầu sáng (Tia Phá Huỷ bản cũ có tụ hạt sáng trước khi bắn).',
      run: async () => { await charge(V(0, 1.2, 0), { dur: 1.4, r: 1.8 }); flash(V(0, 1.2, 0)); await E.wait(0.8); } },
    { g: 0, n: 'Bóng đè', d: 'Bóng tối tròn trên mặt đất LỚN DẦN (báo hiệu sắp có vật rơi đè xuống) — dùng cho Đè Thân, Đại Bộc Phá.',
      run: async () => { E.spawn({ layer: 'deep', cell: 'glow', pal: 'cream', pos: V(0, 0.03, 0), flat: true, s: 2.6, life: 1.4, heat: 0.15, dens: 0.75, sz: q => 0.2 + q * 0.8 }); await E.wait(1.3); dust(V(0, 0.2, 0), { n: 5, spread: 0.9 }); flash(V(0, 0.5, 0), { s: 0.8 }); shockRing(V(0, 0, 0), { n: 2 }); await E.wait(1.0); } },
    { g: 0, n: 'Tam giác', d: 'Khung TAM GIÁC sáng xoay, 3 đỉnh là 3 quả cầu ĐỎ lửa – XANH băng – VÀNG điện (Tam Giác Công).',
      run: async () => { const c = V(0, 1.3, 0); E.spawn({ layer: 'glow', cell: 'triangle', pal: 'cream', pos: c, s: 2.4, spin: 1.5, life: 2.2, heat: 0.95, dens: 1, sz: q => Math.min(1, q * 6) });
        ['triR', 'triB', 'triY'].forEach((pal, i) => { const a0 = Math.PI / 2 + i * 2.094; E.spawn({ layer: 'glow', cell: 'glow', pal, pos: c.clone(), s: 1.0, life: 2.2, heat: 0.68, dens: 1, fn: (p, dt, q) => { const a = a0 + q * 2.2 * 1.5; p.pos.set(c.x + Math.cos(a) * 0.98, c.y + Math.sin(a) * 0.98, c.z); } });
          E.spawn({ layer: 'fire', cell: 'spark', pal, pos: c.clone(), s: 0.45, life: 2.2, heat: 0.86, dens: 1, fn: (p, dt, q) => { const a = a0 + q * 2.2 * 1.5; p.pos.set(c.x + Math.cos(a) * 0.98, c.y + Math.sin(a) * 0.98, c.z + 0.01); } }); });
        await E.wait(2.4); } },
    { g: 0, n: 'Hồi phục', d: 'DẤU CỘNG kem xanh nhạt bay lên nhẹ nhàng quanh người + quầng sáng ấm + vòng sáng dưới chân dâng lên (Hồi Phục / Soft-Boiled) — chiêu hỗ trợ.',
      run: async () => { E.spawn({ layer: 'glow', cell: 'glow', pal: 'cream', pos: V(0, 1, 0), s: 2.6, life: 2.2, heat: 0.7, dens: 0.6 });
        for (let i = 0; i < 3; i++) E.spawn({ layer: 'glow', cell: 'ring', pal: 'note', pos: V(0, 0.05, 0), flat: true, s: 2.2, life: 1.2, delay: i * 0.5, heat: 0.9, dens: 0.8, sz: q => 0.7 + q * 0.3, fn: (p, dt, q) => { p.pos.y = 0.05 + q * 1.6; } });
        await E.every(0.15, 1.8, () => body(V(R(-0.9, 0.9), R(0.2, 0.8), R(-0.3, 0.3)), { cell: 'plus', size: [0.38, 0.38], vel: V(0, 0.9, 0), life: 1.1, pal: 'note', heat: 1.1, heat2: 1.1, sz: q => Math.sin(Math.PI * Math.min(1, q * 1.3)) })); await E.wait(1.0); } },
    // ── cho chiêu ──
    { g: 1, n: 'Bụi lắng sau đòn', d: 'Sau khi trúng: ảnh tàn cuối cùng của mục tiêu còn rung rồi mờ đi, bụi lắng xuống, sỏi lăn, vài ngôi sao vàng nhỏ loé quanh.',
      run: async () => { const c = V(0, 1.0, 0); for (let i = 0; i < 3; i++) body(c.clone().add(V(0.15 * (i - 1), 0, 0)), { cell: 'echo', size: [1.1, 1.1], life: 0.9, delay: i * 0.06, dens: 0.5, hiDens: 0.4, erode: 0.8, fn: (p) => { p.pos.x = c.x + Math.sin(E.time * 40) * 0.05 + 0.15 * (i - 1); } });
        dust(V(0, 0.2, 0), { n: 5, spread: 0.9, up: 0.3, life: [1.5, 2] }); pebbles(V(0, 0.6, 0), { n: 6, speed: 2 }); E.every(0.3, 1.8, () => E.spawn({ layer: 'glow', cell: 'glint', pal: 'starG', pos: V(R(-1, 1), R(0.5, 1.8), 0), s: R(0.3, 0.5), rot: R(0, 1), sz: q => Math.sin(Math.PI * q), life: 0.4, heat: 0.9, dens: 1 })); await E.wait(2.4); } },
    { g: 1, n: 'Đâm Nhanh', d: 'Quick Attack bản cũ: lướt thẳng tới mục tiêu nhanh như chớp, chuỗi ẢNH TÀN + vệt tốc độ song song, va → chớp trắng + bụi.',
      run: async () => { const a = V(-2.4, 0.9, 0.3), b = V(0.9, 1.0, -0.1); await dash(q => a.clone().lerp(b, q * q), { dur: 0.35, every: 0.035 }); flash(b, { s: 1.1 }); shockRing(b, { n: 1, s: 0.8 }); dust(V(b.x, 0.3, b.z), { n: 3 }); await E.wait(1.2); } },
    { g: 1, n: 'Đè Thân', d: 'Body Slam bản cũ: bóng đè lớn dần dưới mục tiêu, khối kem nhảy cao rồi RƠI ĐÈ (bẹp xuống), vòng bụi dày toả sát đất + sỏi văng.',
      run: async () => { const g = V(0.4, 0, 0); E.spawn({ layer: 'deep', cell: 'glow', pal: 'cream', pos: V(g.x, 0.03, g.z), flat: true, s: 2.2, life: 0.95, heat: 0.15, dens: 0.75, sz: q => 0.3 + q * 0.7 });
        const P = q => q < 0.6 ? V(-1.8 + q / 0.6 * 2.2, 0.8 + Math.sin(q / 0.6 * Math.PI) * 2.0, 0) : V(g.x, 3.2 - ((q - 0.6) / 0.4) ** 2 * 2.6, g.z);
        body(V(-1.8, 0.8, 0), { cell: 'echo', size: [1.3, 1.3], life: 0.9, heat: 1.0, heat2: 1.1, fn: follow(P), fnHi: follow(P) }); await E.wait(0.9);
        body(V(g.x, 0.5, g.z), { cell: 'echo', size: [1.3, 1.3], life: 0.35, heat: 1.0, heat2: 1.1, sz: q => 1, fn: (p, dt, q) => { p.h = 1.3 * (0.55 + q * 0.45); p.w = 1.3 * (1.35 - q * 0.35); } });
        flash(V(g.x, 0.5, g.z)); shockRing(g, { n: 3, s: 1.1 }); for (let i = 0; i < E.count(10); i++) { const a = i / 10 * 6.283; E.spawn({ layer: 'smoke', cell: 'smoke' + (i % 3), pos: V(g.x, 0.2, g.z), vel: V(Math.cos(a) * 3.2, 0.3, Math.sin(a) * 1.8), drag: 2.5, s: 0.9, sz: q => 0.6 + q, life: R(1, 1.4), heat: 0.3, dens: 0.6, erode: 0.5 }); }
        pebbles(V(g.x, 0.3, g.z), { n: 10, speed: 4 }); await E.wait(1.4); } },
    { g: 1, n: 'Tia Phá Huỷ', d: 'Hyper Beam bản cũ: hạt sáng hút về tụ thành cầu, rồi TIA KEM TRẮNG DÀY bắn thẳng (rung nhẹ), hạt vàng xoắn quanh tia; trúng → mây nổ hình nấm.',
      run: async () => { const a = V(-2.0, 1.1, 0.3), b = V(1.1, 1.0, -0.2), D = b.clone().sub(a).normalize(), L = a.distanceTo(b); await charge(a, { dur: 0.5 });
        const side = V().crossVectors(D, V(0, 1, 0)).normalize(), up = V().crossVectors(side, D);
        await E.every(0.025, 0.7, (u) => { const N = 9, wob = 1 + 0.1 * Math.sin(E.time * 50); for (let i = 0; i < N; i++) { const c = a.clone().addScaledVector(D, L * (i + 0.5) / N); E.spawn({ layer: 'fire', cell: 'beam', pal: 'cream', pos: c, vel: D.clone().multiplyScalar(0.12), size: [1.0 * wob, L / N * 1.3], align: true, life: 0.05, heat: 1.15, dens: 0.95, erode: 0 }); }
          const ang = u * 40, k = (u * 7) % 1; E.spawn({ layer: 'glow', cell: 'spark', pal: 'starG', pos: a.clone().addScaledVector(D, L * k).addScaledVector(side, Math.cos(ang) * 0.5).addScaledVector(up, Math.sin(ang) * 0.5), s: 0.2, life: 0.15, heat: 0.9, dens: 1 }); LT(b, 7, 0.05); });
        mushroom(b, { s: 0.9 }); await E.wait(1.6); } },
    { g: 1, n: 'Sao Tốc Độ', d: 'Swift: chùm SAO VÀNG bắn ra toả nhiều hướng rồi đồng loạt bẻ cong ĐUỔI vào mục tiêu (không bao giờ trượt), mỗi sao loé khi trúng.',
      run: async () => { const a = V(-2.0, 1.0, 0.3), b = V(1.0, 1.1, -0.2); for (let i = 0; i < E.count(9); i++) { const ang = (i / 8 - 0.5) * 2.4; swiftStar(a, b, { delay: i * 0.05, dur: 0.75, curve: V(-0.6, Math.sin(ang) * 1.6, Math.cos(ang) * 1.2), onHit: (p) => LT(p, 5, 0.05) }); }
        await E.wait(1.3); flash(b, { pal: 'starG' }); await E.wait(0.8); } },
    { g: 1, n: 'Hát Ru', d: 'Sing: dòng nốt nhạc lượn sóng bay từ người niệm tới mục tiêu, rồi QUAY VÒNG quanh đầu mục tiêu chậm dần (ru ngủ).',
      run: async () => { const a = V(-2.0, 1.2, 0.3), b = V(0.9, 1.6, -0.2);
        for (let i = 0; i < E.count(9); i++) { const ph = i * 0.7, a0 = i / 9 * 6.283; noteFly(q => { const t = q * 2.2; if (t < 0.9) { const k = t / 0.9; return a.clone().lerp(b, k).add(V(0, Math.sin(k * 10 + ph) * 0.3, 0)); } const an = a0 + (t - 0.9) * 2.5; return b.clone().add(V(Math.cos(an) * 0.8, Math.sin(an * 2) * 0.1, Math.sin(an) * 0.45)); }, { delay: i * 0.1, life: 2.2 }); }
        await E.wait(2.6); } },
    { g: 1, n: 'Tam Giác Công', d: 'Tri Attack: tam giác sáng xoay trước người niệm (3 đỉnh 3 màu), 3 quả cầu LỬA – BĂNG – ĐIỆN bắn ra xoắn vào nhau tới mục tiêu; trúng: lửa toé đỏ, mảnh băng xanh, tia điện vàng + tam giác sáng nở to.',
      run: async () => { const a = V(-1.8, 1.2, 0.3), b = V(1.0, 1.1, -0.2), PALS = ['triR', 'triB', 'triY'];
        E.spawn({ layer: 'glow', cell: 'triangle', pal: 'cream', pos: a, s: 1.7, spin: 4, life: 1.0, heat: 0.95, dens: 1, sz: q => Math.min(1, q * 6) * (1 - Math.max(0, q - 0.7) * 2) });
        PALS.forEach((pal, i) => E.spawn({ layer: 'glow', cell: 'glow', pal, pos: a.clone(), s: 0.9, life: 0.5, heat: 0.68, dens: 1, fn: (p, dt, q) => { const an = Math.PI / 2 + i * 2.094 + q * 2; p.pos.set(a.x + Math.cos(an) * 0.68, a.y + Math.sin(an) * 0.68, a.z); } }));
        await E.wait(0.45); PALS.forEach((pal, i) => { const a0 = i * 2.094, P = q => a.clone().lerp(b, q).add(V(0, Math.cos(a0 + q * 10) * 0.55 * (1 - q), Math.sin(a0 + q * 10) * 0.55 * (1 - q)));
          E.spawn({ layer: 'glow', cell: 'glow', pal, pos: a.clone(), s: 1.0, life: 0.5, heat: 0.7, dens: 1, fn: follow(P) }); E.spawn({ layer: 'fire', cell: 'spark', pal, pos: a.clone(), s: 0.4, life: 0.5, heat: 0.9, dens: 1, fn: follow(P) });
          E.every(0.016, 0.5, (u) => E.spawn({ layer: 'glow', cell: 'spark', pal, pos: P(u), s: 0.34, sz: q => 1 - q, life: 0.35, heat: 0.7, dens: 1 })); });
        await E.wait(0.5); LT(b, 12, 0.15);
        E.spawn({ layer: 'glow', cell: 'triangle', pal: 'cream', pos: b.clone(), s: 1.4, rot: 0, life: 0.45, heat: 0.95, dens: 1, sz: q => 0.6 + q * 1.4 });
        // lửa: tia lửa đỏ cam toé lên
        for (let i = 0; i < E.count(10); i++) E.spawn({ layer: 'glow', cell: 'spark', pal: 'triR', pos: b.clone(), vel: V(R(-2, 2), R(0.5, 3), R(-1, 1)), acc: V(0, -3, 0), drag: 1.5, s: R(0.35, 0.6), sz: q => 1 - q, life: R(0.5, 0.8), heat: 0.72, dens: 1 });
        E.spawn({ layer: 'glow', cell: 'glow', pal: 'triR', pos: b.clone().add(V(-0.25, 0.15, 0)), s: 1.6, life: 0.4, heat: 0.66, dens: 1 });
        // băng: mảnh tinh thể (glint) xanh văng ra
        for (let i = 0; i < E.count(8); i++) E.spawn({ layer: 'glow', cell: 'glint', pal: 'triB', pos: b.clone(), vel: V(R(-2.5, 2.5), R(-1, 2), R(-1, 1)), drag: 2, s: R(0.45, 0.75), rot: R(0, 1), life: R(0.5, 0.7), heat: 0.8, dens: 1 });
        E.spawn({ layer: 'glow', cell: 'glow', pal: 'triB', pos: b.clone().add(V(0.25, 0.15, 0)), s: 1.6, life: 0.4, heat: 0.66, dens: 1 });
        // điện: vệt vàng gấp khúc ngắn nhấp nháy
        for (let i = 0; i < E.count(6); i++) { const d = V(R(-1, 1), R(-1, 1), 0).normalize(); E.spawn({ layer: 'glow', cell: 'streak', pal: 'triY', pos: b.clone().addScaledVector(d, R(0.3, 0.7)), vel: d.multiplyScalar(0.12), size: [0.1, R(0.6, 1.0)], align: true, life: 0.3, delay: R(0, 0.25), heat: 0.85, dens: 1 }); }
        E.spawn({ layer: 'glow', cell: 'glow', pal: 'triY', pos: b.clone().add(V(0, -0.25, 0)), s: 1.6, life: 0.4, heat: 0.66, dens: 1 });
        await E.wait(1.2); } },
    { g: 1, n: 'Đại Bộc Phá', d: 'Chỉ cho Mega (Breakneck Blitz bản cũ): tụ sức kem, rồi lao vòng cung CỰC NHANH để lại hàng dài ảnh tàn, va chạm → mây nổ hình nấm lớn, vòng bụi, sỏi, loé trắng.',
      run: async () => { const a = V(-2.2, 0.9, 0.4), b = V(0.6, 1.0, -0.1); await charge(a, { dur: 0.6, r: 1.4 });
        await dash(q => { const t = q; return V(a.x + (b.x - a.x) * t, a.y + Math.sin(Math.PI * t) * 1.6, a.z + (b.z - a.z) * t + Math.sin(Math.PI * t) * 0.8); }, { dur: 0.45, every: 0.04, s: 1.2, tail: 0.55 });
        mushroom(V(b.x, 0, b.z), { s: 1.3 }); await E.wait(1.8); } },
  ];
  return { body, dust, pebbles, flash, dash, swiftStar, noteFly, charge, shockRing, mushroom, MOTIFS };
}

export const NORMAL_TYPE = { key: 'normal', vn: 'Thường', color: '#b8aa90', fx: NORMAL_FX, ramps: { cream: CREAM_RAMP, starG: STARG_RAMP, note: NOTE_RAMP, triR: TRIR_RAMP, triB: TRIB_RAMP, triY: TRIY_RAMP }, shapes: normalShapes,
  motifs: (THREE, E) => normalKit(THREE, E).MOTIFS };
