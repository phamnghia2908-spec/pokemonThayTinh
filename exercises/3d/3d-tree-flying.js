/**
 * 3d-tree-flying.js — HOẠ TIẾT HỆ BAY (bảng 16 hoạ tiết, bản thử 08/12).
 *
 * Học từ bản cũ: Cánh Gió/Air Slash = lưỡi gió cong trắng; Whirlwind = các dải gió xanh trắng xoắn quanh mục tiêu;
 *   lúc trúng: vòng trắng mềm lan trên đất + chớp trắng; Sky Attack: gom sáng trắng rồi lao; trạng thái Bay (3d-fx-tier):
 *   luồng gió trắng xoáy quanh thân + LÔNG VŨ rơi lắc lư.
 * Học từ mẫu ngoài (Air Magic – Mythforge): nét gió màu xanh ngọc nhạt có MÉP TỐI để nổi trên nền trời sáng, quét
 *   đầu trước theo đường cong; lưỡi gió có "bóng vọng"; vòng khí trong suốt; lốc xoáy cuốn đá, lá, bụi; mây bão tụ trên đầu.
 * Ngôn ngữ hình hệ Bay: không khí vô hình → chỉ thấy qua NÉT GIÓ mảnh, cong, chạy nhanh; vòng khí nở ra; vật bị thổi
 *   (lông vũ, lá, bụi). Màu: trắng + xanh ngọc nhạt; Mega: thêm ánh vàng trời.
 */
export const AIR_RAMP = [[0, '#06202a'], [0.15, '#12404e'], [0.3, '#2a6a7a'], [0.45, '#5a9aa8'], [0.6, '#8ec6cc'],
  [0.72, '#bde4e6'], [0.84, '#e2f6f4'], [0.93, '#f6fdfc'], [1, '#ffffff']];
export const SKY_RAMP = [[0, '#1a1204'], [0.15, '#4a3a10'], [0.3, '#8a7028'], [0.45, '#c8a848'], [0.6, '#eed070'],
  [0.72, '#fbe6a0'], [0.84, '#fff4d0'], [0.93, '#fffbee'], [1, '#ffffff']];
export const FLYING_FX = { smokeA: [0.6, 0.58, 0.52], smokeB: [0.92, 0.92, 0.9], flow: 0.6, smokeFlow: 0.18, noiseAmt: 0.45, lightColor: '#d8f6ff', hiMask: 0.8 };

export function flyingShapes(E) {
  const { fbm, sm } = E.noise;
  let sd0 = 91;
  const rr = () => { sd0 = (sd0 * 16807) % 2147483647; return sd0 / 2147483647; };
  const R = (a, b) => a + rr() * (b - a);
  /** nét gió: cung cong mảnh, đầu (v+) dày sáng, đuôi thon mờ; mép ngoài đậm hơn lõi (để nổi trên trời sáng) */
  const stroke = (bend, sd) => (u, v) => {
    const t = (v + 0.95) / 1.9;
    if (t < 0 || t > 1) return [0, 0];
    const x = u - bend * (t - 0.5) ** 2 * 2 + bend * 0.25;
    const w = 0.2 * Math.pow(t, 0.8) * sm(1, 0.85, t) + 0.015;
    const d = Math.abs(x) / w;
    if (d > 1.05) return [0, 0];
    const n = fbm(u * 3 + sd, v * 6, sd, 3);
    const a = sm(1.05, 0.6, d) * (0.55 + 0.45 * t) * (0.7 + 0.3 * n);
    return [a, Math.min(1, 0.25 + sm(0.7, 0, d) * 0.7 * t + 0.1 * n) * a];
  };
  /** lưỡi gió: cung lưỡi liềm + 2 nét vọng mảnh phía sau */
  const crescent = (sd) => (u, v) => {
    let a = 0, g = 0;
    for (const [off, k, wk] of [[0, 1, 1], [-0.2, 0.55, 0.45], [-0.36, 0.3, 0.3]]) {
      const yc = 0.4 + off - 0.8 * u * u, w = 0.13 * wk * Math.pow(Math.max(0, 1 - u * u), 0.9) + 0.005, dv = v - yc, d = Math.abs(dv) / w;
      if (d < 1.05) { const aa = sm(1.05, 0.55, d) * sm(1, 0.8, Math.abs(u)) * k; if (aa > a) { a = aa; g = (0.3 + sm(0.8, 0, d) * 0.7) * k; } }
    }
    return [a, g * a];
  };
  /** vòng khí: vòng mảnh trong suốt, mép sáng, lòng hơi mờ */
  const airRing = (sd) => (u, v) => {
    const r = Math.hypot(u, v), n = fbm(Math.atan2(v, u) * 2 + sd, r * 3, sd, 3);
    const a = Math.exp(-(((r - 0.8) / 0.1) ** 2)) * (0.45 + 0.55 * n) + Math.exp(-(((r - 0.62) / 0.16) ** 2)) * 0.2;
    return [Math.min(1, a), Math.exp(-(((r - 0.84) / 0.05) ** 2)) * 0.75 * (0.5 + 0.5 * n) + 0.15];
  };
  /** lông vũ: phiến lông có sống giữa, sợi lông chéo, mép lởm chởm, gốc lông tơ */
  const feather = (sd) => (u, v) => {
    const t = (v + 0.92) / 1.84;
    if (t < 0 || t > 1) return [0, 0];
    const x = u - 0.12 * Math.sin(t * Math.PI) * (sd % 2 ? 1 : -1);
    const W = 0.32 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.85 + 0.12)), 0.6) * (x < 0 ? 0.8 : 1);
    const barb = ((t * 26 + Math.abs(x) * 9) % 1);
    const notch = (fbm(t * 7 + sd, x * 2, sd, 2) > 0.62 && Math.abs(x) > W * 0.5) ? 1 : 0;
    const d = Math.abs(x) / Math.max(0.01, W);
    if (d > 1.02 || notch) return [0, 0];
    const fluff = t < 0.18 ? (0.5 + 0.5 * fbm(u * 12, v * 12, sd, 2)) : 1;
    const a = sm(1.02, 0.75, d) * sm(0, 0.04, t) * fluff;
    const rachis = Math.exp(-((x / 0.018) ** 2)) * (t > 0.05 ? 1 : 0);
    if (t < 0.12 && Math.abs(x) < 0.02) return [1, 0.9];
    const g = 0.5 + (barb < 0.5 ? 0.12 : -0.04) + rachis * 0.4 + (x < 0 ? -0.08 : 0.06);
    return [a, Math.min(1, g) * a];
  };
  /** xoáy: sợi gió cuộn tròn (học atlas wisp bản cũ: cung xoắn mảnh dần) */
  const swirl = (sd) => {
    const turns = R(0.7, 1.2), sg = rr() < 0.5 ? -1 : 1;
    return (u, v) => {
      const r = Math.hypot(u, v), th = Math.atan2(v, u) * sg;
      let a = 0, g = 0;
      for (let k = 0; k < 3; k++) {
        const ang = ((th + Math.PI * 2 * k) / (Math.PI * 2 * turns));
        if (ang < 0 || ang > 1) continue;
        const rc = 0.85 - ang * 0.6, w = 0.07 * Math.sin(Math.PI * ang) + 0.008, d = Math.abs(r - rc) / w;
        if (d < 1) { const aa = sm(1, 0.5, d) * Math.sin(Math.PI * ang); if (aa > a) { a = aa; g = 0.3 + sm(0.7, 0, d) * 0.6; } }
      }
      return [a, g * a];
    };
  };
  const puff = (seed) => (u, v) => {
    let d = 0;
    for (const [x, y, r] of [[0, -0.1, 0.55], [-0.38, -0.2, 0.38], [0.4, -0.18, 0.4], [-0.15, 0.28, 0.4], [0.22, 0.3, 0.36]]) d = Math.max(d, 1 - Math.hypot(u - x, v - y) / r);
    const n = fbm(u * 2.5 + seed, v * 2.5, seed, 4);
    return [sm(0, 0.55, d + (n - 0.5) * 0.4) * (0.5 + 0.5 * n), 0];
  };
  const leaf = (sd) => (u, v) => {
    const t = (v + 0.9) / 1.8; if (t < 0 || t > 1) return [0, 0];
    const w = 0.34 * Math.pow(Math.sin(Math.PI * t), 0.85), d = Math.abs(u) / Math.max(0.01, w);
    if (d > 1.02) return [0, 0];
    return [sm(1.02, 0.8, d), (0.4 + Math.exp(-((u / 0.03) ** 2)) * 0.3 + (u < 0 ? 0.1 : 0)) * sm(1.02, 0.8, d)];
  };
  const list = [];
  for (let i = 0; i < 6; i++) list.push({ name: 'stroke' + i, group: 'stroke', fn: stroke([0.35, -0.3, 0.5, -0.45, 0.2, -0.15][i], i * 2.3) });
  for (let i = 0; i < 2; i++) list.push({ name: 'crescent' + i, group: 'crescent', fn: crescent(i) });
  for (let i = 0; i < 2; i++) list.push({ name: 'airring' + i, group: 'airring', fn: airRing(i * 4) });
  for (let i = 0; i < 4; i++) list.push({ name: 'feather' + i, group: 'feather', fn: feather(i) });
  for (let i = 0; i < 4; i++) list.push({ name: 'swirl' + i, group: 'swirl', fn: swirl(i) });
  for (let i = 0; i < 3; i++) list.push({ name: 'puff' + i, group: 'puff', fn: puff(2 + i * 3) });
  for (let i = 0; i < 2; i++) list.push({ name: 'leaf' + i, group: 'leaf', fn: leaf(i) });
  return list.concat([
    { name: 'spark', fn: (u, v) => [Math.exp(-(u * u + v * v) * 14), 1] },
    { name: 'streak', fn: (u, v) => [Math.exp(-((u / 0.08) ** 2)) * sm(1, 0.4, Math.abs(v)) * (0.4 + 0.6 * (v + 1) / 2), 1] },
    { name: 'glow', fn: (u, v) => { const r = Math.hypot(u, v); return [Math.max(0, Math.exp(-r * r * 3.5) - 0.03) * (1 - sm(0.8, 1, r)), 1]; } },
  ]);
}

export function flyingKit(THREE, E) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const R = (a, b) => a + Math.random() * (b - a);
  const LT = (p, e, h) => E.light(p, e * 0.45, h);

  /** vật 2 lớp: thân (trộn thường, mép tối) + lõi sáng */
  function body(pos, o = {}) {
    const cell = typeof o.cell === 'number' ? o.cell : E.pick(o.group || 'stroke'), s = o.s || 1, size = o.size || [s, s];
    const ph = R(0, 6.28), fr = o.flip ?? 0;
    const fn = (p, dt, q) => { if (fr) p.w = p._w0 * (0.3 + 0.7 * Math.abs(Math.cos(E.time * fr + ph))); if (o.fn) o.fn(p, dt, q); };
    const base = { cell, pos, vel: o.vel, acc: o.acc, drag: o.drag, size, rot: o.rot ?? 0, spin: o.spin || 0, sz: o.sz, life: o.life || 1, pal: o.pal, flat: o.flat, align: o.align, fn, delay: o.delay, erode: o.erode ?? 0.6 };
    const a = E.spawn({ ...base, layer: 'deep', heat: (o.heat ?? 1) * 0.95, dens: o.dens ?? 0.6 });
    const b = E.spawn({ ...base, heat: (o.heat ?? 1) * 1.15, occ: 0.05, dens: o.hiDens ?? 0.85 });
    if (a) a._w0 = size[0]; if (b) b._w0 = size[0];
    return [a, b];
  }
  /** nét gió bay theo hướng dir (dài theo hướng bay) */
  function gust(at, dir, { n = 1, s = 1, speed = 7, spread = 0.4, life = [0.3, 0.45], pal, delay = 0 } = {}) {
    for (let i = 0; i < E.count(n); i++)
      body(at.clone().add(V(R(-1, 1), R(-1, 1), R(-1, 1)).multiplyScalar(spread)), { group: 'stroke', pal, size: [0.5 * s, R(1.2, 1.9) * s], vel: dir.clone().normalize().multiplyScalar(speed * R(0.8, 1.2)),
        align: true, sz: q => Math.min(1, q * 6) * (1 - q * 0.3), life: R(life[0], life[1]), delay: delay + R(0, 0.05) });
  }
  /** lông vũ rơi: lật, lắc lư, rơi chậm */
  function feathers(at, { n = 5, s = 1, speed = 2, up = 1.2, spread = 0.3, life = [1.4, 2.0] } = {}) {
    for (let i = 0; i < E.count(n); i++) {
      const sd = R(0, 6), d = V(R(-1, 1), R(0, 1), R(-1, 1)).normalize();
      body(at.clone().add(V(R(-1, 1), R(-0.5, 0.5), R(-1, 1)).multiplyScalar(spread)), { group: 'feather', s: R(0.5, 0.7) * s, heat: 1.55, dens: 0.95, hiDens: 0.35,
        vel: d.multiplyScalar(R(0.5, 1) * speed).add(V(0, up, 0)), drag: 2, acc: V(0, -0.9, 0), rot: R(-1, 1), spin: R(-1.5, 1.5), flip: R(2, 4), life: R(life[0], life[1]), erode: 0.4,
        fn: (p) => { p.vel.x += Math.sin(E.time * 2.2 + sd) * 0.04; p.rot += Math.sin(E.time * 2.2 + sd) * 0.01; if (p.pos.y < 0.05) { p.pos.y = 0.05; p.vel.set(0, 0, 0); p.spin = 0; } } });
    }
  }
  function leaves(at, { n = 4, s = 1, speed = 2, up = 1 } = {}) {
    for (let i = 0; i < E.count(n); i++) { const d = V(R(-1, 1), R(0, 1), R(-1, 1)).normalize();
      body(at.clone(), { group: 'leaf', pal: 'leafc', s: R(0.22, 0.32) * s, heat: 1.0, dens: 0.95, hiDens: 0.4, vel: d.multiplyScalar(speed * R(0.5, 1)).add(V(0, up, 0)), drag: 1.5, acc: V(0, -1.5, 0), spin: R(-4, 4), flip: R(5, 9), life: R(1, 1.5), erode: 0.4 }); }
  }
  /** vòng khí nở ra (đặt đứng, quay mặt về hướng face, hoặc nằm trên đất) */
  function airRingAt(at, { s = 1, life = 0.5, flat = false, pal, delay = 0 } = {}) {
    body(flat ? V(at.x, 0.06, at.z) : at.clone(), { group: 'airring', pal, s: s, flat, sz: u => 0.3 + Math.sqrt(u) * 2.6, life, dens: 0.35, hiDens: 0.55, erode: 0.8, delay, rot: R(0, 6) });
  }
  function dustKick(g, { n = 3, s = 1, out = 1.4, delay = 0 } = {}) {
    for (let i = 0; i < E.count(n); i++) { const a = R(0, 6.28);
      E.spawn({ layer: 'smoke', cell: 'puff', pos: V(g.x + Math.cos(a) * 0.3, 0.2, g.z + Math.sin(a) * 0.3), vel: V(Math.cos(a) * out, R(0.2, 0.5), Math.sin(a) * out * 0.7), drag: 1.8,
        s: R(0.8, 1.2) * s, sz: u => 0.5 + u * 1.3, spin: R(-0.5, 0.5), life: R(0.8, 1.2), heat: 0, dens: R(0.35, 0.5), erode: 0.6, delay: delay + i * 0.03 }); }
  }
  function flash(at, s = 1, life = 0.3, pal) {
    E.spawn({ layer: 'glow', cell: 'glow', pal, pos: at.clone(), s: 2.6 * s, sz: u => 0.6 + u * 0.8, life, heat: 0.7, dens: 0.75 });
    LT(at, 7 * s, 0.08);
  }
  /** xoáy gió quanh trục (c, bán kính r, cao h): nét gió chạy vòng tròn quanh trục, ngẩng dần */
  function vortex(c, { dur = 2, r = 0.9, h = 2.2, rate = 0.02, s = 1, pal, debris = true } = {}) {
    return E.every(rate, dur, (u) => {
      const a0 = R(0, 6.28), y0 = R(0, h), rr = r * (0.55 + 0.45 * y0 / h) * R(0.85, 1.15);
      body(V(c.x + Math.cos(a0) * rr, c.y + y0, c.z + Math.sin(a0) * rr * 0.6), { group: 'stroke', pal, size: [0.42 * s, 1.3 * s], align: true, life: R(0.28, 0.4), sz: q => Math.min(1, q * 6),
        fn: (p, dt, q) => { const a = a0 + q * 4.5, y = y0 + q * 0.5; const nx = c.x + Math.cos(a) * rr, nz = c.z + Math.sin(a) * rr * 0.6;
          p.vel.set((nx - p.pos.x) / Math.max(dt, 1e-3), (c.y + y - p.pos.y) / Math.max(dt, 1e-3), (nz - p.pos.z) / Math.max(dt, 1e-3)); } });
      if (debris && Math.random() < 0.12) { const a1 = R(0, 6.28), y1 = R(0, h * 0.4);
        body(V(c.x, c.y + y1, c.z), { ...(Math.random() < 0.6 ? { group: 'feather', heat: 1.55 } : { group: 'leaf', pal: 'leafc', heat: 1.0 }), s: R(0.35, 0.5) * s, dens: 0.95, hiDens: 0.4, flip: 5, life: 1.1, erode: 0.4,
          fn: (p, dt, q) => { const a = a1 + q * 7, y = y1 + q * h * 0.9, rr2 = r * (0.6 + 0.5 * y / h); p.pos.set(c.x + Math.cos(a) * rr2, c.y + y, c.z + Math.sin(a) * rr2 * 0.6); } }); }
      if (debris && Math.random() < 0.08) dustKick(V(c.x, 0, c.z), { n: 1, s: 0.9 * s, out: 1.2 });
    });
  }

  // ── 16 hoạ tiết để xem ──
  const O = V(0, 0, 0), RIGHT = V(1, 0, -0.2);
  const MOTIFS = [
    { g: 0, n: 'Luồng gió', d: 'Nét gió mảnh cong, đầu sáng đuôi thon, mép tối hơn lõi để nổi trên trời sáng (mẫu ngoài), chạy nhanh qua.',
      run: () => E.every(0.04, 1.8, () => gust(V(-2.2, R(0.5, 2.0), R(-0.6, 0.6)), RIGHT, { speed: 8, life: [0.35, 0.5] })).then(() => E.wait(0.6)) },
    { g: 0, n: 'Lông vũ rơi', d: 'Lông vũ có sống lông + sợi lông, mép lởm chởm, gốc lông tơ; lật và lắc lư khi rơi (trạng thái Bay bản cũ: lông vũ rơi).',
      run: () => E.every(0.25, 1.6, () => feathers(V(R(-1, 1), 2.2, 0), { n: 2, speed: 0.8, up: 0.3 })).then(() => E.wait(1.8)) },
    { g: 0, n: 'Xoáy gió nhỏ', d: 'Sợi gió cuộn tròn xoắn ốc (học sợi wisp bản cũ), xoay rồi tan.',
      run: () => E.every(0.12, 1.8, () => body(V(R(-1.2, 1.2), R(0.6, 1.8), 0), { group: 'swirl', s: R(0.7, 1.1), spin: R(3, 6) * (Math.random() < 0.5 ? 1 : -1), sz: q => 0.6 + q * 0.6, life: R(0.5, 0.8), erode: 0.8 })).then(() => E.wait(0.8)) },
    { g: 0, n: 'Vòng khí', d: 'Vòng khí trong suốt mép sáng nở ra liên tiếp (mẫu ngoài: rings of bent air).',
      run: async () => { for (let i = 0; i < 4; i++) { airRingAt(V(0, 1.3, 0), { s: 0.8, life: 0.6 }); await E.wait(0.35); } await E.wait(0.6); } },
    { g: 0, n: 'Bụi bị thổi', d: 'Gió quét sát đất: bụi cát bị thổi bay theo một hướng, nét gió thấp, lá rơi.',
      run: () => E.every(0.06, 1.8, () => { gust(V(-2.2, R(0.15, 0.6), R(-0.8, 0.8)), RIGHT, { speed: 7 }); if (Math.random() < 0.3) E.spawn({ layer: 'smoke', cell: 'puff', pos: V(R(-2, 0), 0.25, R(-0.8, 0.8)), vel: V(3, 0.3, -0.6), drag: 0.8, s: R(0.7, 1), sz: q => 0.5 + q * 1.4, life: 1, heat: 0, dens: 0.35, erode: 0.6 }); if (Math.random() < 0.08) leaves(V(-1.5, 0.3, 0), { n: 1, speed: 2.5 }); }).then(() => E.wait(1)) },
    { g: 0, n: 'Quầng trắng', d: 'Chớp trắng + vòng trắng mềm lan trên đất (lúc trúng của bản cũ) + vòng khí đứng.',
      run: async () => { for (let i = 0; i < 2; i++) { flash(V(0, 1.1, 0), 1, 0.35); airRingAt(O, { s: 1.4, life: 0.8, flat: true }); airRingAt(V(0, 1.1, 0), { s: 0.8, life: 0.45 }); await E.wait(1.1); } } },
    { g: 0, n: 'Gió bao quanh', d: 'Trạng thái Bay bản cũ: luồng gió trắng xoáy quanh thân, thỉnh thoảng lông vũ rơi.',
      run: async () => { E.every(0.4, 2, () => feathers(V(R(-0.5, 0.5), 1.8, 0), { n: 1, speed: 0.5, up: 0 })); await vortex(V(0, 0.2, 0), { dur: 2.2, r: 0.8, h: 1.8, rate: 0.035, debris: false }); await E.wait(0.6); } },
    { g: 0, n: 'Ánh trời hắt', d: 'Ánh trắng xanh mát hắt lên cột đá, chập chờn nhẹ như mây bay qua.',
      run: async () => { E.spawn({ layer: 'glow', cell: 'glow', pos: V(-1.2, 0.8, -0.4), s: 1.2, life: 2, heat: 0.75, dens: 0.8 }); await E.every(0.05, 2, u => LT(V(-1.2, 0.5, -0.4), 18 * Math.sin(Math.PI * u) * (0.85 + 0.15 * Math.sin(E.time * 3)), 0.05)); await E.wait(0.6); } },
    // ── cho chiêu ──
    { g: 1, n: 'Gió cuốn sau đòn', d: 'Sau khi trúng: vài cơn lốc nhỏ cuốn bụi trên sàn, lông vũ + lá rơi lả tả, vòng khí lan sát đất.',
      run: async () => { airRingAt(O, { s: 1.6, life: 0.9, flat: true }); feathers(V(0, 1.6, 0), { n: 8, speed: 2.5, up: 1.5 }); leaves(V(0, 1.2, 0), { n: 4, speed: 2 });
        for (let i = 0; i < E.count(3); i++) { const g = V(R(-1.8, 1.8), 0, R(-1, 1)); E.wait(R(0, 0.6)).then(() => vortex(V(g.x, 0.05, g.z), { dur: 1.4, r: 0.35, h: 0.9, rate: 0.05, s: 0.6 })); }
        dustKick(O, { n: 5, out: 1.8 }); await E.wait(2.6); } },
    { g: 1, n: 'Khí đạn', d: 'Viên khí nén bay tới kéo theo các vòng khí nối tiếp + nét gió, đầu trúng nổ vòng + bụi. Dùng cho Khí Đạn, Cánh Phong.',
      run: async () => { const a = V(-2.6, 1.2, 0.5), b = V(2.1, 1.0, -0.6), d = b.clone().sub(a);
        await E.tween(0.6, (u) => { const p = a.clone().lerp(b, u); body(p, { group: 'airring', s: 0.6, life: 0.06, dens: 0.4, hiDens: 1, rot: E.time * 8, erode: 0 });
          if (Math.random() < 0.6) body(p.clone(), { group: 'airring', s: 0.5, sz: q => 0.6 + q * 0.8, life: 0.3, dens: 0.3, hiDens: 0.6, erode: 0.8, rot: R(0, 6) });
          gust(p, d, { n: 1, speed: 3, spread: 0.2, life: [0.2, 0.3] }); LT(p, 4, 0.05); });
        flash(b, 0.9, 0.3); for (let i = 0; i < 3; i++) airRingAt(b, { s: 0.7 + i * 0.25, life: 0.5, delay: i * 0.07 }); airRingAt(V(b.x, 0, b.z), { s: 1.2, life: 0.7, flat: true });
        for (let i = 0; i < 10; i++) { const dd = V(R(-1, 1), R(-0.5, 1), R(-1, 1)).normalize(); gust(b, dd, { n: 1, speed: 6, spread: 0.1 }); } dustKick(V(b.x, 0, b.z), { n: 4 }); feathers(b, { n: 4 }); await E.wait(1.4); } },
    { g: 1, n: 'Nổ gió', d: 'Gió nổ toả: vòng khí nhiều lớp, nét gió bắn ra mọi hướng, vòng bụi sát đất, lông vũ tung. Dùng cho Cuồng Phong Nổ, Đáp Đất.',
      run: async () => { const c = V(0, 1.0, 0); flash(c, 1.2, 0.35); for (let i = 0; i < 4; i++) airRingAt(c, { s: 0.6 + i * 0.35, life: 0.55, delay: i * 0.06 });
        for (let i = 0; i < E.count(22); i++) { const dd = V(R(-1, 1), R(-0.3, 1), R(-1, 1)).normalize(); gust(c, dd, { n: 1, speed: R(6, 9), spread: 0.1, life: [0.3, 0.45] }); }
        airRingAt(O, { s: 1.8, life: 0.9, flat: true }); dustKick(O, { n: 8, out: 2.4 }); feathers(c, { n: 10, speed: 3.5, up: 2 }); await E.wait(2.2); } },
    { g: 1, n: 'Vệt đuôi gió', d: 'Đường bay kéo nét gió dài song song + lông vũ rơi lại phía sau. Dùng cho Lao Gió, Chim Thần.',
      run: async () => { const path = u => V(Math.cos(u * Math.PI * 1.6 + 2.6) * 2.0, 0.9 + Math.sin(u * Math.PI) * 0.9, Math.sin(u * Math.PI * 1.6 + 2.6) * 1.1);
        let prev = path(0); await E.tween(1.0, (u) => { const p = path(u), v = p.clone().sub(prev);
          for (let i = 0; i < 3; i++) body(prev.clone().lerp(p, Math.random()).add(V(R(-1, 1), R(-1, 1), R(-1, 1)).multiplyScalar(0.18)), { group: 'stroke', size: [0.42, Math.max(1.0, v.length() * 9)], vel: v.clone().normalize().multiplyScalar(0.4), align: true, life: R(0.25, 0.4), sz: q => 1 - q * 0.5 });
          E.spawn({ layer: 'glow', cell: 'glow', pos: p, s: 0.9, life: 0.08, heat: 0.8, dens: 0.7 });
          if (Math.random() < 0.15) feathers(p, { n: 1, speed: 0.5, up: 0.2 }); LT(p, 4, 0.05); prev = p; });
        await E.wait(1.6); } },
    { g: 1, n: 'Chém gió', d: 'Lưỡi gió lưỡi liềm có 2 nét vọng phía sau (mẫu ngoài) + Cánh Gió bản cũ; chém chéo 2 nhát, nét gió văng ra.',
      run: async () => { for (const tilt of [-0.55, 0.55]) { const c = V(0, 1.4, 0);
          body(c, { group: 'crescent', size: [2.4, 2.1], rot: tilt, sz: q => Math.min(1, 0.35 + q * 7), life: 0.45, dens: 0.55, hiDens: 1, erode: 0.9 });
          for (let i = 0; i < 6; i++) { const dd = V(tilt > 0 ? 1 : -1, R(-0.4, 0.4), R(-0.5, 0.5)); gust(c, dd, { n: 1, speed: 6, spread: 0.3 }); }
          flash(c, 0.5, 0.2); await E.wait(0.75); } feathers(V(0, 1.4, 0), { n: 4 }); await E.wait(0.8); } },
    { g: 1, n: 'Cuồng phong', d: 'Gió lớn quét ngang sân: nét gió dày đặc, tường bụi cuộn theo, lá + lông vũ bị cuốn bay. Dùng cho Cuồng Phong, Gió Lốc Đẩy.',
      run: async () => { await E.every(0.02, 1.8, (u) => { gust(V(-2.6, R(0.2, 2.2), R(-1, 1)), RIGHT, { speed: 9, s: 1.1, life: [0.35, 0.5] });
          if (Math.random() < 0.25) E.spawn({ layer: 'smoke', cell: 'puff', pos: V(-2.4 + u * 4, 0.35, R(-1, 1)), vel: V(3.5, R(0.2, 0.6), -0.5), drag: 0.6, s: R(0.9, 1.3), sz: q => 0.5 + q * 1.5, life: 1.1, heat: 0, dens: 0.42, erode: 0.6 });
          if (Math.random() < 0.06) feathers(V(-2, R(0.5, 1.5), 0), { n: 1, speed: 3, up: 0.6 }); if (Math.random() < 0.05) leaves(V(-2, 0.4, 0), { n: 1, speed: 3.5 }); LT(V(0, 1, 0), 3, 0.05); });
        await E.wait(1.2); } },
    { g: 1, n: 'Lốc xoáy', d: 'Phễu gió: nét gió chạy vòng quanh trục, rộng dần lên trên, cuốn bụi + lông vũ + lá lên cao (Whirlwind bản cũ + tornado mẫu ngoài).',
      run: async () => { airRingAt(O, { s: 1.4, life: 2.2, flat: true }); await vortex(V(0, 0.05, 0), { dur: 2.2, r: 1.0, h: 2.6, rate: 0.012 }); await E.wait(0.6); } },
    { g: 1, n: 'Lõi bão trời', d: 'Chỉ cho Mega: cầu khí sáng vàng trời, 3 vòng khí xoay như con quay quanh cầu, lốc gió cuộn bên dưới, mây bão tụ trên đầu, lông vũ bay.',
      run: async () => { const c = V(0, 1.8, 0), dur = 2.4;
        E.spawn({ layer: 'glow', cell: 'glow', pal: 'sky', pos: c, s: 3.0, life: dur, heat: 0.75, dens: 0.8, sz: q => Math.min(1, q * 4) });
        E.spawn({ cell: 'glow', pal: 'sky', pos: c, s: 1.1, life: dur, heat: 0.95, occ: 0, dens: 1, erode: 0, sz: q => Math.min(1, q * 4) });
        for (let k = 0; k < 3; k++) { const ph = k / 3 * Math.PI; body(c.clone(), { group: 'airring', pal: k === 1 ? 'sky' : undefined, s: 2.1, life: dur, dens: 0.4, hiDens: 0.9, erode: 0, sz: q => Math.min(1, q * 5),
          fn: (p) => { p.w = p._w0 * Math.abs(Math.cos(E.time * 2.5 + ph)) + 0.05; p.rot = ph + E.time * 0.8; } }); }
        for (let i = 0; i < E.count(6); i++) E.spawn({ layer: 'smoke', cell: 'puff', pos: V(R(-1.6, 1.6), 3.4 + R(0, 0.3), R(-0.6, 0.6)), vel: V(R(-0.2, 0.2), 0, 0), s: R(1.4, 1.9), sz: q => Math.min(1, 0.4 + q * 3), spin: R(-0.3, 0.3), life: dur, heat: 0, dens: 0.55, erode: 0.4, delay: i * 0.1 });
        vortex(V(0, 0.05, 0), { dur, r: 1.3, h: 1.6, rate: 0.02 }); await E.every(0.2, dur, () => { feathers(c, { n: 1, speed: 2, up: 1 }); LT(c, 10, 0.2); });
        await E.wait(0.5); } },
  ];
  return { body, gust, feathers, leaves, airRingAt, dustKick, flash, vortex, MOTIFS };
}

export const FLYING_TYPE = { key: 'flying', vn: 'Bay', color: '#5a9aa8', fx: FLYING_FX, ramps: { air: AIR_RAMP, sky: SKY_RAMP, leafc: [[0, '#0c2a08'], [0.4, '#2f7d1f'], [0.75, '#7cd04a'], [1, '#e6ffb0']] }, shapes: flyingShapes,
  motifs: (THREE, E) => flyingKit(THREE, E).MOTIFS };
