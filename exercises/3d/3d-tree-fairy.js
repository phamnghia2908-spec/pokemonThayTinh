/**
 * 3d-tree-fairy.js — HOẠ TIẾT HỆ TIÊN (bảng 16 hoạ tiết, bản thử 08/12).
 *
 * Học từ bản cũ: TRÁI TIM hồng bay ra + lấp lánh (chiêu nhẹ); Ánh Trăng (Moonblast) = cột sáng HỒNG từ trên trời xuống,
 *   loé trắng, lấp lánh 4 cánh; Ánh Lấp Lánh (Dazzling Gleam) = CẦU VỒNG cong từ người niệm tới mục tiêu + chớp trắng xanh.
 * Học từ mẫu ngoài (Pautinka Fairy / Cute Magic, Coreb Butterfly & Moth): bướm bay thành đàn xoáy, bụi tiên kéo vệt theo
 *   đường cong của đũa phép, vòng phép dưới chân, sương nhiều màu.
 * Ngôn ngữ hình hệ Tiên (KHÁC các hệ trước): MỀM, NHẸ, ĐÁNG YÊU — vật bay lượn bồng bềnh (trái tim nảy nhún, bướm vỗ cánh
 *   chậm), mọi chuyển động đều VẼ RA một đường cong để lại bụi lấp lánh; cầu vồng 7 màu; trăng lưỡi liềm.
 *   Màu: hồng phấn + trắng bạc ánh trăng + cầu vồng (hệ duy nhất nhiều màu).
 */
export const PINK_RAMP = [[0, '#140008'], [0.15, '#3a0a22'], [0.3, '#6e1a48'], [0.45, '#b03a7a'], [0.58, '#e064a4'],
  [0.7, '#f890c4'], [0.82, '#ffbede'], [0.92, '#ffe6f2'], [1, '#ffffff']];
export const RAINBOW_RAMP = [[0, '#8a40ff'], [0.15, '#4a6cff'], [0.3, '#30b8ff'], [0.45, '#40e0a0'], [0.58, '#a8f040'],
  [0.7, '#ffe040'], [0.82, '#ffa040'], [0.92, '#ff5a7a'], [1, '#ff8ad0']];
/** cùng cầu vồng nhưng dồn vào đoạn 0.3–0.86 để LỚP THÂN (trộn thường) dùng được — lớp thân chỉ hiện khi nhiệt đủ cao */
export const RAINBOW_D_RAMP = [[0, '#8a40ff'], [0.3, '#8a40ff'], [0.393, '#3a6cff'], [0.487, '#20b0f0'], [0.58, '#30d890'], [0.673, '#a0e030'], [0.767, '#ffd830'], [0.86, '#ff4a6a'], [1, '#ff4a6a']];
export const MOON_RAMP = [[0, '#0a0814'], [0.15, '#221c3a'], [0.3, '#4a4070'], [0.45, '#7a70a8'], [0.58, '#a8a0d0'],
  [0.7, '#cac4ea'], [0.82, '#e6e2fa'], [0.92, '#f8f6ff'], [1, '#ffffff']];
export const FAIRY_FX = { smokeA: [0.62, 0.45, 0.58], smokeB: [1.0, 0.88, 0.96], flow: 0.35, smokeFlow: 0.08, noiseAmt: 0.2, lightColor: '#ff9ad0', hiMask: 0.6 };

export function fairyShapes(E) {
  const { fbm, sm } = E.noise;
  /** trái tim: bóng sáng góc trên trái */
  const heart = () => (u, v) => {
    const x = u * 1.15, y = (v + 0.1) * 1.15 - Math.sqrt(Math.abs(x)) * 0.55;
    const d = Math.hypot(x, y * 1.2) / 0.82;
    if (d > 1) return [0, 0];
    const hi = Math.exp(-(((u + 0.32) ** 2 + (v - 0.28) ** 2) / 0.012));
    return [sm(1, 0.94, d), Math.min(1, 0.45 + (1 - d) * 0.15 + hi * 0.6 + sm(0.85, 1, d) * 0.15)];
  };
  /** bướm (nhìn từ trên, đầu v+): 2 cánh trên to + 2 cánh dưới, đốm tròn trên cánh, thân mảnh, râu */
  const butterfly = (sd) => (u, v) => {
    const ax = Math.abs(u);
    let a = 0, g = 0;
    const up = Math.hypot((ax - 0.42) / 0.4, (v - 0.22) / 0.42), lo = Math.hypot((ax - 0.3) / 0.27, (v + 0.35) / 0.32);
    const w = Math.min(up, lo);
    if (w < 1 && ax > 0.04) { a = sm(1, 0.9, w); const spot = Math.hypot(ax - 0.5, v - 0.28) < 0.11 + sd * 0.02 ? 0.95 : 0; const edge = sm(0.78, 1, w) * 0.35;
      g = Math.max(0.42 + edge + (1 - w) * 0.1, spot); }
    if (ax < 0.04 && Math.abs(v) < 0.5) { a = 1; g = 0.2; }
    for (const s of [-1, 1]) { const t = (v - 0.45) / 0.35; if (t > 0 && t < 1 && Math.abs(u - s * t * 0.18) < 0.018) { a = 1; g = 0.25; } }
    return [a, Math.min(1, g)];
  };
  /** sao 5 cánh mềm */
  const star = () => (u, v) => {
    const r = Math.hypot(u, v), th = Math.atan2(v, u) - Math.PI / 2, k = Math.cos(5 * th);
    const R0 = 0.45 + 0.42 * Math.pow((k + 1) / 2, 2.2);
    return [sm(R0, R0 - 0.06, r), Math.min(1, 0.55 + sm(0.5, 0, r) * 0.45)];
  };
  /** lấp lánh 4 cánh cong (kiểu tiên) */
  const twinkle = () => (u, v) => { const ax = Math.abs(u), ay = Math.abs(v); const d = Math.pow(ax, 0.5) + Math.pow(ay, 0.5); return [sm(1, 0.6, d) + Math.exp(-(u * u + v * v) * 40) * 0.5, 1]; };
  /** trăng lưỡi liềm */
  const moon = () => (u, v) => {
    const a = sm(0.8, 0.76, Math.hypot(u, v)) * sm(0.6, 0.66, Math.hypot(u - 0.32, v - 0.15));
    if (a <= 0) return [0, 0];
    const n = fbm(u * 4, v * 4, 3, 3);
    return [a, Math.min(1, 0.65 + n * 0.2)];
  };
  /** 1 dải cầu vồng (nửa vòng mảnh) — xếp nhiều dải khác nhiệt để thành 7 màu */
  const arcband = () => (u, v) => { if (v < -0.02) return [0, 0]; const r = Math.hypot(u, v); return [Math.exp(-(((r - 0.85) / 0.06) ** 2)) * sm(-0.02, 0.15, v), 1]; };
  /** dải lụa gió tiên: dải cong mềm thon 2 đầu */
  const ribbon = (sd) => (u, v) => { const t = (v + 1) / 2, x = Math.sin(t * 4 + sd) * 0.3, w = 0.18 * Math.sin(Math.PI * t) + 0.01, d = Math.abs(u - x) / w; if (d > 1) return [0, 0]; return [sm(1, 0.5, d), 0.5 + sm(0.7, 0, d) * 0.4]; };
  const mist = (seed) => (u, v) => {
    let d = 0;
    for (const [x, y, r] of [[0, -0.1, 0.55], [-0.38, -0.2, 0.38], [0.4, -0.18, 0.4], [-0.15, 0.28, 0.4], [0.22, 0.3, 0.36]]) d = Math.max(d, 1 - Math.hypot(u - x, v - y) / r);
    const n = fbm(u * 2 + seed, v * 2, seed, 4);
    return [sm(0, 0.6, d + (n - 0.5) * 0.3) * (0.6 + 0.4 * n), 0];
  };
  const list = [{ name: 'heart', fn: heart() }];
  for (let i = 0; i < 2; i++) list.push({ name: 'butterfly' + i, group: 'butterfly', fn: butterfly(i) });
  list.push({ name: 'star', fn: star() }, { name: 'twinkle', fn: twinkle() }, { name: 'moon', fn: moon() }, { name: 'arcband', fn: arcband() });
  for (let i = 0; i < 2; i++) list.push({ name: 'ribbon' + i, group: 'ribbon', fn: ribbon(i * 2) });
  for (let i = 0; i < 3; i++) list.push({ name: 'mist' + i, group: 'mist', fn: mist(2 + i * 3) });
  return list.concat([
    { name: 'spark', fn: (u, v) => [Math.exp(-(u * u + v * v) * 14), 1] },
    { name: 'glow', fn: (u, v) => { const r = Math.hypot(u, v); return [Math.max(0, Math.exp(-r * r * 3.5) - 0.03) * (1 - sm(0.8, 1, r)), 1]; } },
    { name: 'ring', fn: (u, v) => { const r = Math.hypot(u, v); return [Math.exp(-(((r - 0.8) / 0.07) ** 2)) * (1 - sm(0.92, 1, r)), 1]; } },
    { name: 'column', fn: (u, v) => [Math.exp(-((u / 0.45) ** 2)) * sm(1, 0.7, Math.abs(v)), 1] },
  ]);
}

export function fairyKit(THREE, E) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const R = (a, b) => a + Math.random() * (b - a);
  const LT = (p, e, h) => E.light(p, e * 0.5, h);
  const follow = (P) => (p, dt, q) => { const nx = P(q); p.vel.copy(nx).sub(p.pos).divideScalar(Math.max(dt, 1e-3)); p.pos.copy(nx).addScaledVector(p.vel, -dt); };
  const keep = (h, f, k = 0.38) => (p, dt, q) => { p.heat = h + q * k; if (f) f(p, dt, q); };

  function body(pos, o = {}) {
    const cell = typeof o.cell === 'number' ? o.cell : (typeof o.cell === 'string' ? E.cellIdx[o.cell] : E.pick(o.group)), s = o.s || 1;
    const base = { cell, pos, vel: o.vel, acc: o.acc, drag: o.drag, size: o.size || [s, s], rot: o.rot ?? 0, spin: o.spin || 0, sz: o.sz, life: o.life || 1, flat: o.flat, align: o.align, delay: o.delay, erode: o.erode ?? 0.2 };
    const h1 = o.heat ?? 0.9, h2 = o.heat2 ?? 1.0;
    const a = E.spawn({ ...base, layer: 'deep', pal: o.pal ?? 'pink', heat: h1, dens: o.dens ?? 1, fn: keep(h1, o.fn) });
    const b = E.spawn({ ...base, pal: o.pal2 ?? 'pink', heat: h2, occ: 0.15, dens: o.hiDens ?? 0.8, fn: keep(h2, o.fnHi || o.fn, 0.3) });
    return [a, b];
  }
  /** bụi tiên: lấp lánh nhỏ 4 cánh, nhấp nháy, rơi chậm */
  function glitter(at, { n = 5, r = 0.3, s = 1, delay = 0, fall = 0.4, pal } = {}) {
    for (let i = 0; i < E.count(n); i++) E.spawn({ layer: 'glow', cell: Math.random() < 0.6 ? 'twinkle' : 'spark', pal: pal || (Math.random() < 0.3 ? 'rainbow' : 'pink'), pos: at.clone().add(V(R(-r, r), R(-r, r), R(-r, r) * 0.5)), vel: V(R(-0.15, 0.15), -fall * R(0.5, 1), 0),
      s: R(0.12, 0.26) * s, rot: R(0, 0.8), life: R(0.6, 1.1), heat: R(0.75, 0.95), dens: 1, delay: delay + R(0, 0.2), fn: (p) => { p.dens = 0.4 + 0.6 * Math.abs(Math.sin(E.time * 10 + p.seed * 30)); } });
  }
  /** trái tim bay lên, đung đưa, NẢY NHÚN (co giãn), cuối cùng bụp thành lấp lánh */
  function heart(at, { s = 1, life = 1.4, delay = 0, vel = V(0, 0.8, 0), pop = true, P = null } = {}) {
    const ph = R(0, 6), sw = R(2, 3);
    const fn = P ? follow(P) : (p) => { p.vel.x = vel.x + Math.sin(E.time * sw + ph) * 0.5; p.rot = Math.sin(E.time * sw + ph) * 0.25; };
    body(at.clone(), { cell: 'heart', size: [0.5 * s, 0.5 * s], vel: vel.clone(), life, delay, heat: 0.95, heat2: 1.0, sz: q => { const k = Math.min(1, q * life / 0.25); return (k < 1 ? 1.25 * Math.sin(k * Math.PI * 0.62) / Math.sin(Math.PI * 0.62) : 1) * (1 + 0.06 * Math.sin(E.time * 9 + ph)); }, fn, fnHi: fn });
    if (pop) E.wait(delay + life).then(() => {});
  }
  /** bướm: vỗ cánh CHẬM (bề ngang co giãn), bay theo đường P, rắc bụi phía sau */
  function butterfly(P, { s = 1, life = 2, delay = 0, pal = 'pink', pal2 = 'moon', heat2 = 1.0, trail = true } = {}) {
    const W = 0.85 * s, ph = R(0, 6), mv = follow(P);
    const fn = (p, dt, q) => { mv(p, dt, q); p.w = W * (0.25 + 0.75 * Math.abs(Math.cos(E.time * 9 + ph))); };
    body(P(0), { group: 'butterfly', size: [W, 0.75 * s], life, delay, align: true, pal, pal2, heat: 1.0, heat2, sz: q => Math.min(1, q * 8) * Math.min(1, (1 - q) * 8), fn, fnHi: fn });
    if (trail) E.wait(delay).then(() => E.every(0.12, life, (u) => glitter(P(u), { n: 1, r: 0.05, s: 0.8 })));
  }
  /** đường bụi tiên: một "đầu đũa" sáng vẽ theo P, để lại vệt lấp lánh */
  function wandTrail(P, { dur = 1, delay = 0, s = 1, pal } = {}) {
    E.spawn({ layer: 'glow', cell: 'twinkle', pal: 'pink', pos: P(0), s: 0.5 * s, life: dur, delay, heat: 0.95, dens: 1, spin: 4, fn: follow(P) });
    return E.wait(delay).then(() => E.every(0.02, dur, (u) => glitter(P(u), { n: 1, r: 0.04, s, fall: 0.25, pal })));
  }
  function mist(at, { n = 3, s = 1, spread = 0.6 } = {}) {
    for (let i = 0; i < E.count(n); i++) E.spawn({ layer: 'smoke', cell: E.pick('mist'), pos: at.clone().add(V(R(-1, 1) * spread, R(0, 0.3), R(-1, 1) * spread * 0.5)), vel: V(R(-0.2, 0.2), R(0.05, 0.25), 0), drag: 0.6, s: R(1, 1.4) * s, sz: q => 0.7 + q * 0.8, life: R(1.4, 2), heat: 0.4, dens: 0.35, erode: 0.5, spin: R(-0.3, 0.3) });
  }
  /** cầu vồng 7 dải: mỗi dải 1 màu (nhiệt khác nhau), hiện dần từ trái qua phải (quét) */
  function rainbow(c, { s = 1, life = 1.8, delay = 0, rot = 0, flip = 1 } = {}) {
    const X = [0.04, 0.2, 0.34, 0.48, 0.62, 0.76, 0.9];
    X.forEach((x, i) => { const S = (2.0 + i * 0.13) * s, h = (0.3 + i / 6 * 0.56 - 0.12) / 0.694;
      E.spawn({ layer: 'deep', cell: 'arcband', pal: 'rainbowD', pos: c.clone(), size: [S, S * flip], rot, life, delay: delay + i * 0.02, heat: h, dens: 0.8, erode: 0.3, sz: q => Math.min(1, q * life / 0.25),
        fn: (p, dt, q) => { p.heat = h + q * 0.38; } });
      E.spawn({ layer: 'glow', cell: 'arcband', pal: 'rainbow', pos: c.clone(), size: [S, S * flip], rot, life: life * 0.7, delay: delay + i * 0.02, heat: x, dens: 0.35, sz: q => Math.min(1, q * life / 0.25) }); });
  }
  function moonAt(c, { s = 1, life = 2, delay = 0 } = {}) {
    body(c.clone(), { cell: 'moon', size: [1.2 * s, 1.2 * s], life, delay, pal: 'moon', pal2: 'moon', heat: 1.1, heat2: 1.05, rot: -0.3, sz: q => Math.min(1, q * life / 0.3) * (1 + 0.03 * Math.sin(E.time * 4)) });
    E.spawn({ layer: 'glow', cell: 'glow', pal: 'pink', pos: c.clone(), s: 1.7 * s, life, delay, heat: 0.62, dens: 0.55 });
  }
  function stars(at, { n = 5, r = 0.8, s = 1, delay = 0, life = 0.9 } = {}) {
    for (let i = 0; i < E.count(n); i++) { const ph = R(0, 6); body(at.clone().add(V(R(-r, r), R(-r, r) * 0.7, R(-r, r) * 0.4)), { cell: 'star', size: [0.32 * s, 0.32 * s], life, delay: delay + R(0, 0.3), heat: 1.0, heat2: 1.1, pal: Math.random() < 0.5 ? 'pink' : 'moon', spin: R(-2, 2), sz: q => Math.sin(Math.PI * q) * (1 + 0.2 * Math.sin(E.time * 12 + ph)) }); }
  }
  function flash(at, { s = 1, pal = 'pink' } = {}) { E.spawn({ layer: 'glow', cell: 'glow', pal, pos: at.clone(), s: 2.4 * s, life: 0.35, heat: 0.85, dens: 1 }); E.spawn({ layer: 'glow', cell: 'twinkle', pal: 'moon', pos: at.clone(), s: 1.4 * s, rot: 0.3, life: 0.35, heat: 0.95, dens: 1 }); LT(at, 8 * s, 0.12); }

  const O = V(0, 0, 0);
  const MOTIFS = [
    { g: 0, n: 'Trái tim bay', d: 'Trái tim hồng (có bóng sáng) bật ra NẢY NHÚN co giãn, bay lên đung đưa như bóng bay, rồi tan thành lấp lánh (trái tim bản cũ).',
      run: async () => { for (let i = 0; i < E.count(9); i++) { const p = V(R(-1.4, 1.4), R(0.4, 0.9), R(-0.3, 0.3)); heart(p, { s: R(0.8, 1.2), delay: i * 0.15, life: 1.3 }); E.wait(i * 0.15 + 1.3).then(() => glitter(p.clone().add(V(0, 1.1, 0)), { n: 4, r: 0.25 })); } await E.wait(2.8); } },
    { g: 0, n: 'Bướm tiên', d: 'Bướm hồng cánh đốm cầu vồng VỖ CÁNH CHẬM, bay lượn vòng số 8, rắc bụi tiên phía sau (mẫu ngoài: butterfly whirlwind).',
      run: async () => { for (let i = 0; i < E.count(5); i++) { const ph = i * 1.25, cy = 1.2 + R(-0.2, 0.3); butterfly(q => V(Math.sin(q * 6.28 + ph) * 1.6, cy + Math.sin(q * 12.56 + ph) * 0.35, Math.cos(q * 6.28 + ph) * 0.4), { life: 2.4, delay: i * 0.05, s: R(0.8, 1.1) }); } await E.wait(2.6); } },
    { g: 0, n: 'Cầu vồng', d: 'Cầu vồng 7 MÀU mềm hiện ra vồng qua bầu trời (Dazzling Gleam bản cũ có cầu vồng) — hệ duy nhất dùng nhiều màu.',
      run: async () => { rainbow(V(0, 0.2, -0.6), { s: 1.3, life: 2.2 }); E.wait(0.4).then(() => E.every(0.2, 1.6, () => glitter(V(R(-2, 2), R(1.6, 2.6), -0.5), { n: 2, pal: 'rainbow' }))); await E.wait(2.5); } },
    { g: 0, n: 'Bụi tiên', d: 'Đầu đũa phép sáng VẼ một đường xoắn ốc trong không khí, để lại vệt bụi tiên lấp lánh nhấp nháy rơi chậm (mẫu ngoài: fairy dust trail).',
      run: async () => { await wandTrail(q => V(Math.cos(q * 12) * (1.4 - q), 0.4 + q * 1.8, Math.sin(q * 12) * (0.7 - q * 0.5)), { dur: 1.6 }); await E.wait(1.0); } },
    { g: 0, n: 'Ánh trăng', d: 'Trăng lưỡi liềm bạc tím hiện trên cao, quầng sáng dịu, lấp lánh 4 cánh quanh trăng (Ánh Trăng bản cũ).',
      run: async () => { moonAt(V(0.3, 2.3, -0.6), { s: 1.4, life: 2.4 }); E.every(0.2, 2.2, () => glitter(V(0.3, 2.3, -0.6), { n: 1, r: 1.1, pal: 'moon' })); await E.wait(2.6); } },
    { g: 0, n: 'Sao lấp lánh', d: 'Sao 5 cánh tròn mềm (hồng / bạc) bật ra, xoay, NHẤP NHÁY co giãn rồi tắt.',
      run: async () => { await E.every(0.2, 1.8, () => stars(V(R(-1, 1), 1.3, 0), { n: 2, r: 1 })); await E.wait(0.9); } },
    { g: 0, n: 'Sương hồng', d: 'Sương HỒNG nhạt mềm bồng bềnh lan ra, lấp lánh ẩn hiện bên trong (khác khói các hệ khác: sáng, ngọt màu).',
      run: async () => { mist(V(0, 0.4, 0), { n: 6, s: 1.2, spread: 1.2 }); E.every(0.15, 2, () => glitter(V(R(-1.2, 1.2), R(0.3, 1.3), 0), { n: 1, fall: 0.1 })); await E.wait(2.4); } },
    { g: 0, n: 'Vòng phép tiên', d: 'Vòng phép dưới chân: trái tim + sao xếp thành VÒNG xoay trên mặt đất, quầng hồng (mẫu ngoài: aura circle decal).',
      run: async () => { E.spawn({ layer: 'glow', cell: 'ring', pal: 'pink', pos: V(0, 0.04, 0), flat: true, s: 3.0, life: 2.3, heat: 0.8, dens: 0.8, sz: q => Math.min(1, q * 6) });
        for (let i = 0; i < 12; i++) { const a0 = i / 12 * 6.283; body(V(0, 0.06, 0), { cell: i % 2 ? 'heart' : 'star', size: [0.35, 0.35], flat: true, life: 2.2, delay: i * 0.04, heat: 0.95, sz: q => Math.min(1, q * 8), fn: (p, dt, q) => { const a = a0 + q * 2.5; p.pos.set(Math.cos(a) * 1.2, 0.06, Math.sin(a) * 1.2); p.rot = -a; } }); }
        E.every(0.2, 2, () => glitter(V(R(-1.2, 1.2), 0.3, R(-0.8, 0.8)), { n: 1, fall: -0.4 })); await E.wait(2.5); } },
    // ── cho chiêu ──
    { g: 1, n: 'Tim bay sau đòn', d: 'Sau khi trúng: tim nhỏ + sao bay lên từ mục tiêu bồng bềnh, bụi tiên rơi lả tả, sương hồng mỏng quanh chân.',
      run: async () => { for (let i = 0; i < E.count(6); i++) heart(V(R(-0.5, 0.5), 1.2, 0), { s: R(0.5, 0.8), delay: i * 0.22, life: 1.4, vel: V(R(-0.3, 0.3), 0.7, 0) });
        E.every(0.3, 2, () => stars(V(0, 1.4, 0), { n: 1, r: 0.8, s: 0.8 })); E.every(0.12, 2.2, () => glitter(V(R(-1, 1), 2, 0), { n: 1, fall: 0.6 })); mist(V(0, 0.2, 0), { n: 3, spread: 0.8 }); await E.wait(2.6); } },
    { g: 1, n: 'Ánh Trăng', d: 'Moonblast bản cũ: trăng lưỡi liềm hiện trên đầu mục tiêu, CỘT SÁNG HỒNG đổ xuống, chạm thì loé + nở chùm sao + vòng hồng dưới đất.',
      run: async () => { const c = V(0.4, 1.1, 0), m = V(0.4, 3.0, -0.3); moonAt(m, { s: 1.0, life: 1.8 }); await E.wait(0.5);
        E.spawn({ layer: 'glow', cell: 'column', pal: 'pink', pos: V(0.4, 1.6, -0.1), size: [1.0, 3.4], rot: 0, life: 0.7, heat: 0.9, dens: 1, sz: q => Math.min(1, q * 8) });
        E.spawn({ layer: 'fire', cell: 'column', pal: 'pink', pos: V(0.4, 1.6, -0.1), size: [0.5, 3.4], rot: 0, life: 0.6, heat: 1.05, dens: 0.9, erode: 0.3 });
        await E.wait(0.15); flash(c, { s: 1.2 }); stars(c, { n: 8, r: 0.9 }); glitter(c, { n: 12, r: 0.9 });
        E.spawn({ layer: 'glow', cell: 'ring', pal: 'pink', pos: V(0.4, 0.05, 0), flat: true, s: 1.2, sz: q => 0.4 + q * 1.6, life: 0.6, heat: 0.85, dens: 0.9 }); await E.wait(1.3); } },
    { g: 1, n: 'Ánh Lấp Lánh', d: 'Dazzling Gleam bản cũ: CẦU VỒNG vồng từ người niệm sang mục tiêu, sao + bụi tiên chạy theo cầu vồng, trúng → loé trắng hồng.',
      run: async () => { const a = V(-1.8, 0.8, 0.2), b = V(1.2, 0.9, -0.2), c = a.clone().lerp(b, 0.5); c.y -= 0.6; rainbow(c, { s: 0.85, life: 1.6 });
        wandTrail(q => V(a.x + (b.x - a.x) * q, 0.3 + Math.sin(Math.PI * q) * 1.75, 0), { dur: 0.6, delay: 0.15, pal: 'rainbow' });
        await E.wait(0.8); flash(b, { s: 1.2, pal: 'moon' }); stars(b, { n: 6 }); glitter(b, { n: 10, r: 0.8, pal: 'rainbow' }); await E.wait(1.2); } },
    { g: 1, n: 'Nụ Hôn Hút', d: 'Draining Kiss: trái tim LỚN bay tới hôn mục tiêu, rồi các tim nhỏ theo đường cong bay NGƯỢC về người niệm (hút máu) — hai chiều.',
      run: async () => { const a = V(-1.9, 1.1, 0.3), b = V(1.0, 1.1, -0.2);
        heart(a, { s: 1.4, life: 0.5, P: q => a.clone().lerp(b, q).add(V(0, Math.sin(Math.PI * q) * 0.4, 0)), pop: false }); await E.wait(0.5); flash(b, { s: 0.9 });
        for (let i = 0; i < E.count(8); i++) { const h = R(-0.9, 0.9); heart(b, { s: 0.55, life: 0.8, delay: 0.1 + i * 0.08, P: q => b.clone().lerp(a, q).add(V(0, Math.sin(Math.PI * q) * h, Math.sin(Math.PI * q) * 0.4)), pop: false }); }
        await E.wait(1.0); E.spawn({ layer: 'glow', cell: 'glow', pal: 'pink', pos: a, s: 1.6, life: 0.4, heat: 0.8, dens: 0.8 }); glitter(a, { n: 6, r: 0.5 }); await E.wait(0.8); } },
    { g: 1, n: 'Gió Tiên', d: 'Fairy Wind: các DẢI LỤA gió hồng cuộn xoắn bay về mục tiêu, kéo theo bụi tiên + cánh sao xoay.',
      run: async () => { const a = V(-2.2, 1.0, 0.3), b = V(1.0, 1.1, -0.2);
        for (let i = 0; i < E.count(7); i++) { const ph = i * 0.9, P = q => a.clone().lerp(b, q).add(V(0, Math.cos(q * 9 + ph) * 0.45 * (1 - q * 0.5), Math.sin(q * 9 + ph) * 0.4));
          body(P(0), { group: 'ribbon', size: [0.5, 1.2], life: 0.9, delay: i * 0.08, align: true, heat: 0.85, heat2: 1.0, hiDens: 0.6, erode: 0.5, fn: follow(P), fnHi: follow(P) }); E.wait(i * 0.08).then(() => E.every(0.05, 0.9, (u) => glitter(P(u), { n: 1, r: 0.05 }))); }
        await E.wait(1.0); stars(b, { n: 5 }); mist(b, { n: 2, s: 0.8 }); await E.wait(1.0); } },
    { g: 1, n: 'Bướm Vây', d: 'Đàn bướm bay tới, XOÁY vòng quanh mục tiêu càng lúc càng chặt, rồi đồng loạt tan thành bụi cầu vồng.',
      run: async () => { const c = V(0.3, 1.1, 0), dur = 1.8;
        for (let i = 0; i < E.count(9); i++) { const a0 = i / 9 * 6.283, st = V(-2.4, R(0.6, 1.8), R(-0.4, 0.4));
          butterfly(q => { const t = q * dur; if (t < 0.5) return st.clone().lerp(c.clone().add(V(Math.cos(a0) * 1.4, 0, Math.sin(a0) * 0.8)), t / 0.5); const a = a0 + (t - 0.5) * 4.5, r = 1.4 * (1 - (t - 0.5) / 1.3 * 0.75); return c.clone().add(V(Math.cos(a) * r, Math.sin(t * 5 + a0) * 0.3, Math.sin(a) * r * 0.6)); }, { life: dur, s: 0.75, delay: i * 0.03 }); }
        await E.wait(dur); flash(c, { pal: 'moon' }); glitter(c, { n: 16, r: 0.8, pal: 'rainbow' }); await E.wait(1.0); } },
    { g: 1, n: 'Mưa Sao', d: 'Sao 5 cánh rơi chéo từ trời xuống như mưa, mỗi sao kéo vệt bụi tiên; chạm đất nảy lên một chút rồi tan lấp lánh.',
      run: async () => { for (let i = 0; i < E.count(12); i++) { const g = V(R(-1.6, 1.8), 0.15, R(-0.6, 0.4)), st = g.clone().add(V(-1.2, 3, 0)), dl = i * 0.1;
          const P = q => q < 0.8 ? st.clone().lerp(g, q / 0.8) : g.clone().add(V((q - 0.8) * 0.8, Math.sin((q - 0.8) / 0.2 * Math.PI) * 0.3, 0));
          body(st, { cell: 'star', size: [0.4, 0.4], life: 0.8, delay: dl, spin: 6, pal: i % 2 ? 'pink' : 'moon', heat: 1.0, heat2: 1.1, fn: follow(P), fnHi: follow(P) });
          E.wait(dl).then(() => E.every(0.04, 0.6, (u) => glitter(P(u * 0.75), { n: 1, r: 0.03, s: 0.7 }))); E.wait(dl + 0.8).then(() => glitter(g, { n: 4, r: 0.2, fall: -0.3 })); }
        await E.wait(2.3); } },
    { g: 1, n: 'Thiên Đường Tiên', d: 'Chỉ cho Mega: trăng lớn + 2 CẦU VỒNG bắc qua bầu trời, vòng phép dưới đất, đàn bướm xoáy, mưa tim + sao, cuối cùng loé sáng hồng trắng.',
      run: async () => { const dur = 2.6, c = V(0, 1.1, 0); moonAt(V(1.6, 2.7, -1.0), { s: 1.3, life: dur }); rainbow(V(-0.3, 0.1, -0.9), { s: 1.6, life: dur }); rainbow(V(0.4, 0.1, -0.5), { s: 1.1, life: dur - 0.3, delay: 0.3 });
        E.spawn({ layer: 'glow', cell: 'ring', pal: 'pink', pos: V(0, 0.04, 0), flat: true, s: 3.2, life: dur, heat: 0.8, dens: 0.8, sz: q => Math.min(1, q * 6) });
        for (let i = 0; i < E.count(8); i++) { const a0 = i / 8 * 6.283; butterfly(q => { const a = a0 + q * 6; return c.clone().add(V(Math.cos(a) * 1.5, Math.sin(q * 10 + a0) * 0.4, Math.sin(a) * 0.8)); }, { life: dur, s: 0.75, trail: i % 2 === 0 }); }
        E.every(0.12, dur - 0.4, () => heart(V(R(-2, 2), 2.6, R(-0.6, 0.4)), { s: R(0.5, 0.8), life: 1.2, vel: V(0, -1.2, 0) }));
        E.every(0.2, dur, () => stars(V(R(-2, 2), R(1, 2.5), 0), { n: 1 })); await E.wait(dur - 0.3); flash(c, { s: 1.8, pal: 'moon' }); glitter(c, { n: 20, r: 1.2, pal: 'rainbow' }); await E.wait(0.9); } },
  ];
  return { body, glitter, heart, butterfly, wandTrail, mist, rainbow, moonAt, stars, flash, MOTIFS };
}

export const FAIRY_TYPE = { key: 'fairy', vn: 'Tiên', color: '#e064a4', fx: FAIRY_FX, ramps: { pink: PINK_RAMP, rainbow: RAINBOW_RAMP, moon: MOON_RAMP, rainbowD: RAINBOW_D_RAMP }, shapes: fairyShapes,
  motifs: (THREE, E) => fairyKit(THREE, E).MOTIFS };
