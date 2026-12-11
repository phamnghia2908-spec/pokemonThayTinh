/**
 * 3d-tree-ice.js — HOẠ TIẾT HỆ BĂNG (bảng 16 hoạ tiết, bản thử 08/12).
 *
 * Ngôn ngữ hình hệ Băng (KHÁC lửa, không phải lửa đổi màu):
 *  • Hình SẮC CẠNH, mặt phẳng (tinh thể có mặt sáng / mặt tối / sống giữa / viền sáng), không mép rách.
 *  • Gần như ĐỨNG YÊN bên trong (không cuộn bốc); xuất hiện bằng cách MỌC NHANH, biến mất bằng cách VỠ thành mảnh rơi.
 *  • Hơi lạnh CHÌM xuống và bò sát đất (ngược với khói lửa bốc lên).
 *  • Lấp lánh: sao 4 cánh chớp tắt trên mặt tinh thể.
 *  • Màu: xanh đậm (thân) → xanh lơ → trắng (cạnh sáng); Mega thêm ánh tím–xanh ngọc (cực quang).
 *  • 2 lớp như lửa: thân (trộn thường, màu đặc) + lớp sáng (cộng một phần) cho cạnh/lõi.
 */
export const ICE_RAMP = [[0, '#020a1a'], [0.15, '#0a2a5a'], [0.3, '#1a5a9a'], [0.45, '#3a8ad0'], [0.6, '#6ab8ee'],
  [0.72, '#9ad8fa'], [0.84, '#cdeeff'], [0.93, '#eefaff'], [1, '#ffffff']];
export const AURORA_RAMP = [[0, '#0a0420'], [0.16, '#2a1060'], [0.32, '#4a30b0'], [0.46, '#4a7ae0'], [0.6, '#40c0f0'],
  [0.72, '#60f0e0'], [0.84, '#b8fff0'], [0.93, '#f0fff8'], [1, '#ffffff']];
export const ICE_FX = { smokeA: [0.56, 0.68, 0.8], smokeB: [0.9, 0.96, 1.0], flow: 0.06, smokeFlow: 0.05, noiseAmt: 0.25, lightColor: '#7ac8ff', hiMask: 0.6 };

export function iceShapes(E) {
  const { fbm, sm } = E.noise;
  let sd0 = 7;
  const rr = () => { sd0 = (sd0 * 16807) % 2147483647; return sd0 / 2147483647; };
  const R = (a, b) => a + rr() * (b - a);
  /** mảnh tinh thể: lưỡi nhọn thẳng, sống giữa, 2 mặt sáng/tối, viền sáng, vết rạn mảnh bên trong */
  const shard = (thin) => {
    const w = thin ? R(0.16, 0.24) : R(0.3, 0.46), lean = R(-0.15, 0.15), base = R(-0.95, -0.7), tip = R(0.85, 0.97), sd = R(0, 99), kink = R(0.3, 0.6);
    return (u, v) => {
      const t = (v - base) / (tip - base);
      if (t < 0 || t > 1) return [0, 0];
      const cx = lean * t;
      // thân lục giác dẹt: phình ở khoảng kink rồi thon nhọn về đỉnh
      const wid = w * (t < kink ? 0.75 + 0.25 * t / kink : Math.pow((1 - t) / (1 - kink), 0.85));
      const x = (u - cx) / Math.max(0.01, wid);
      const ax = Math.abs(x);
      if (ax > 1.02) return [0, 0];
      const a = sm(1.02, 0.93, ax) * sm(0, 0.04, t);
      const crack = Math.exp(-(((fbm(u * 3 + sd, v * 3, sd, 2) - 0.5) * 8 + x * 0.5) ** 2) * 6) * 0.25;
      const face = x < 0 ? 0.85 - 0.25 * ax : 0.42 + 0.1 * ax;                 // mặt trái sáng, mặt phải tối
      const ridge = Math.exp(-(x * x) * 90) * 0.5, rim = sm(0.78, 0.98, ax) * 0.7;
      return [a * (0.82 + 0.18 * (1 - ax)), Math.min(1, face + ridge + rim + crack) * a];
    };
  };
  /** viên ngọc băng lục giác: các mặt cắt theo góc, tâm sáng */
  const gem = (sd) => (u, v) => {
    const th = Math.atan2(v, u), r = Math.hypot(u, v);
    const k = Math.PI / 3, a0 = ((th + sd) % k + k) % k - k / 2;
    const hex = r * Math.cos(a0) / 0.82;
    if (hex > 1.02) return [0, 0];
    const sector = Math.floor(((th + sd) / k) + 6) % 6;
    const face = [0.95, 0.75, 0.5, 0.35, 0.45, 0.7][sector] * (hex > 0.55 ? 1 : 0.8) + (hex < 0.55 ? 0.25 : 0);
    const rim = sm(0.85, 1.0, hex) * 0.6 + Math.exp(-((hex - 0.55) ** 2) * 600) * 0.3;
    return [sm(1.02, 0.95, hex), Math.min(1, face + rim)];
  };
  /** bông tuyết 6 cánh có nhánh */
  const flake = (sd) => {
    const b1 = R(0.35, 0.5), b2 = R(0.6, 0.75), bl = R(0.18, 0.3), w = R(0.035, 0.05);
    return (u, v) => {
      const r = Math.hypot(u, v), th = Math.atan2(v, u);
      if (r > 0.98) return [0, 0];
      const k = Math.PI / 3, a = Math.abs(((th + sd) % k + k) % k - k / 2);        // góc tới cánh gần nhất
      const px = r * Math.cos(a), py = r * Math.sin(a);                          // toạ độ theo cánh
      let d = px < 0.92 ? py : 9;
      for (const [b, L] of [[b1, bl], [b2, bl * 0.7]]) {
        const qx = px - b, q = Math.max(0, Math.min(L, (qx * 0.5 + py * 0.866)));   // nhánh nghiêng 60°
        d = Math.min(d, Math.hypot(qx - q * 0.5, py - q * 0.866));
      }
      d = Math.min(d, Math.abs(r - 0.18) + 0.01);
      const line = Math.exp(-((d / w) ** 2));
      return [Math.max(line, sm(0.2, 0, r) * 0.8), line * (1 - r * 0.4) + sm(0.2, 0, r)];
    };
  };
  /** sương giá trên đất: các nhánh lông chim toả ra (kiểu băng trên kính) */
  const frost = (sd) => (u, v) => {
    const r = Math.hypot(u, v), th = Math.atan2(v, u);
    if (r > 0.98) return [0, 0];
    let dm = 9;
    for (let k = 0; k < 9; k++) {
      const a = k / 9 * Math.PI * 2 + (fbm(k, sd, sd, 2) - 0.5) * 0.6 + (fbm(r * 2, k, sd + k, 2) - 0.5) * 0.4 * r;
      const da = Math.abs(((th - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      dm = Math.min(dm, da * r);
      // lông nhỏ hai bên trục
      const side = da * r, along = r;
      const fern = Math.abs(((along * 14 + side * 9) % 1) - 0.5) * 0.06 + side * 0.6;
      if (side < 0.16 * (1 - r)) dm = Math.min(dm, fern);
    }
    const lenK = sm(0.98, 0.6, r + (fbm(th * 2, sd, sd + 4, 2) - 0.5) * 0.4);
    const line = Math.exp(-((dm / 0.02) ** 2)) * lenK;
    const fill = sm(0.9, 0.2, r + (fbm(u * 4, v * 4, sd, 3) - 0.5) * 0.5) * 0.35;
    return [Math.max(line, fill), line];
  };
  /** mặt băng phẳng: các ô đa giác (voronoi) — khe nứt sáng, mặt ô trong mờ */
  const sheet = (sd) => {
    const P = []; for (let i = 0; i < 26; i++) { const a = R(0, 6.283), r = Math.sqrt(rr()) * 1.05; P.push([Math.cos(a) * r, Math.sin(a) * r]); }
    return (u, v) => {
      const r = Math.hypot(u, v);
      const edge = sm(1.0, 0.82, r + (fbm(u * 3, v * 3, sd, 3) - 0.5) * 0.3);
      if (edge <= 0) return [0, 0];
      let d1 = 9, d2 = 9;
      for (const [x, y] of P) { const d = Math.hypot(u - x, v - y); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
      const crack = Math.exp(-(((d2 - d1) / 0.022) ** 2));
      const gloss = Math.max(0, 1 - Math.hypot(u + 0.3, v - 0.35) / 0.5) * 0.4;
      return [edge * (0.42 + 0.58 * crack), Math.min(1, crack + gloss + sm(0.7, 0.95, r) * 0.6 * edge)];
    };
  };
  /** vết chém băng: lưỡi liềm sắc, mép ngoài mọc răng tinh thể */
  const slash = (sd) => (u, v) => {
    const yc = 0.45 - 0.8 * u * u;
    const w = 0.16 * Math.pow(Math.max(0, 1 - u * u), 0.8) + 0.01;
    const teeth = Math.max(0, Math.abs(((u * 6 + sd) % 1 + 1) % 1 - 0.5) * -2 + 1) * 0.2 * (1 - u * u);   // răng cưa nhọn hướng ra ngoài
    const dv = v - yc;
    const top = dv > 0 ? dv / (w + teeth) : -dv / w;
    const a = sm(1.03, 0.9, top) * sm(1.0, 0.88, Math.abs(u));
    return [a, Math.min(1, (dv > 0 ? 0.9 : 0.5) + sm(0.75, 1, top) * 0.5) * a];
  };
  /** cột băng nhọn (rơi xuống: đỉnh nhọn hướng v+) */
  const icicle = (sd) => (u, v) => {
    const t = (v + 0.95) / 1.9;                       // 0 gốc → 1 mũi
    if (t < 0 || t > 1) return [0, 0];
    const wid = 0.22 * Math.pow(1 - t, 0.9) + 0.005, x = u / wid, ax = Math.abs(x);
    if (ax > 1.02) return [0, 0];
    const face = x < 0 ? 0.9 - 0.3 * ax : 0.4;
    return [sm(1.02, 0.9, ax) * sm(0, 0.06, t), Math.min(1, face + Math.exp(-x * x * 60) * 0.4 + sm(0.8, 1, ax) * 0.5)];
  };
  const puff = (seed) => (u, v) => {
    let d = 0;
    for (const [x, y, r] of [[0, -0.1, 0.55], [-0.38, -0.2, 0.38], [0.4, -0.18, 0.4], [-0.15, 0.28, 0.4], [0.22, 0.3, 0.36]]) d = Math.max(d, 1 - Math.hypot(u - x, v - y) / r);
    const n = fbm(u * 2 + seed, v * 2, seed, 4);
    const m = sm(0, 0.6, d + (n - 0.5) * 0.4);
    return [m * (0.5 + 0.5 * n), 0];
  };
  const list = [];
  for (let i = 0; i < 14; i++) list.push({ name: 'shard' + i, group: 'shard', fn: shard(false) });
  for (let i = 0; i < 8; i++) list.push({ name: 'shardT' + i, group: 'shardT', fn: shard(true) });
  for (let i = 0; i < 3; i++) list.push({ name: 'gem' + i, group: 'gem', fn: gem(i * 0.3) });
  for (let i = 0; i < 4; i++) list.push({ name: 'flake' + i, group: 'flake', fn: flake(i * 0.17) });
  for (let i = 0; i < 2; i++) list.push({ name: 'frost' + i, group: 'frost', fn: frost(3 + i * 4) });
  for (let i = 0; i < 2; i++) list.push({ name: 'sheet' + i, group: 'sheet', fn: sheet(5 + i) });
  for (let i = 0; i < 2; i++) list.push({ name: 'slash' + i, group: 'slash', fn: slash(i * 0.37) });
  for (let i = 0; i < 2; i++) list.push({ name: 'icicle' + i, group: 'icicle', fn: icicle(i) });
  for (let i = 0; i < 3; i++) list.push({ name: 'puff' + i, group: 'puff', fn: puff(2 + i * 3) });
  return list.concat([
    { name: 'spark', fn: (u, v) => [Math.exp(-(u * u + v * v) * 14), 1] },
    { name: 'glint', fn: (u, v) => { const r = Math.hypot(u, v); return [Math.min(1, Math.exp(-u * u * 900) * Math.exp(-v * v * 3) + Math.exp(-v * v * 900) * Math.exp(-u * u * 3) + Math.exp(-r * r * 40)), 1]; } },
    { name: 'streak', fn: (u, v) => [Math.exp(-u * u * 90) * sm(1, 0.3, Math.abs(v)), 1] },
    { name: 'glow', fn: (u, v) => { const r = Math.hypot(u, v); return [Math.max(0, Math.exp(-r * r * 3.5) - 0.03) * (1 - sm(0.8, 1, r)), 1]; } },
    { name: 'ring', fn: (u, v) => { const r = Math.hypot(u, v); const n = fbm(u * 5, v * 5, 4, 3); return [Math.exp(-((r - 0.75) ** 2) * 120) * (0.6 + 0.6 * n), 1]; } },
  ]);
}

export function iceKit(THREE, E) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const R = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[(Math.random() * a.length) | 0];
  const grow = (t0 = 0.12) => q => Math.min(1, q / t0) ** 0.6;

  /** 1 tinh thể 2 lớp (thân + cạnh sáng) CÙNG hình. o: pos, s, rot, life, vel, acc, spin, sz, group, pal, flat */
  function crystal(pos, o = {}) {
    const cell = E.pick(o.group || 'shard'), s = o.s || 1, size = o.size || [s * 0.7, s];
    const base = { cell, pos, vel: o.vel, acc: o.acc, drag: o.drag, size, rot: o.rot ?? R(-0.3, 0.3), spin: o.spin || 0, sz: o.sz || grow(),
      life: o.life || 1, pal: o.pal, flat: o.flat, align: o.align, fn: o.fn, delay: o.delay, erode: 0 };
    const a = E.spawn({ ...base, layer: 'deep', heat: o.heat ?? 1.0, dens: 0.68 });
    const b = E.spawn({ ...base, heat: (o.heat ?? 1.0) * 1.15, occ: 0.15, dens: 0.9 });
    return [a, b];
  }
  /** lấp lánh: sao 4 cánh chớp lên rồi tắt */
  function glints(at, { n = 4, r = 0.8, s = 1, delay = 0, life = [0.25, 0.45] } = {}) {
    for (let i = 0; i < E.count(n); i++)
      E.spawn({ cell: 'glint', pos: at.clone().add(V(R(-r, r), R(-r, r) * 0.8, R(-r, r))), s: R(0.35, 0.6) * s, rot: R(0, 0.8), sz: q => Math.sin(Math.PI * q), life: R(life[0], life[1]),
        heat: 1.4, occ: 0, erode: 0, delay: delay + R(0, 0.4) });
  }
  /** hơi lạnh: chìm xuống rồi bò sát đất, loang rộng */
  function mist(at, { n = 3, s = 1, spread = 0.4, out = 0.6, delay = 0, life = [1.4, 2.2] } = {}) {
    for (let i = 0; i < E.count(n); i++) {
      const a = R(0, 6.283);
      E.spawn({ layer: 'smoke', cell: 'puff', pos: at.clone().add(V(R(-1, 1) * spread, R(0, 0.2), R(-1, 1) * spread)),
        vel: V(Math.cos(a) * out, R(-0.5, -0.15), Math.sin(a) * out), drag: 0.9, s: R(0.9, 1.3) * s, sz: u => 0.6 + u * 1.4, spin: R(-0.3, 0.3),
        life: R(life[0], life[1]), heat: 0, dens: R(0.4, 0.6), erode: 0.6, delay: delay + i * 0.05,
        fn: (p) => { if (p.pos.y < 0.35) { p.pos.y = 0.35; p.vel.y = 0; } } });
    }
  }
  function flash(at, s = 1, life = 0.3) {
    E.spawn({ layer: 'glow', cell: 'glow', pos: at.clone(), s: 3.0 * s, sz: u => 0.6 + u * 0.8, life, heat: 0.62, dens: 1 });
    E.light(at, 9 * s, 0.08);
  }
  function ring(at, s = 1, life = 0.5) {
    E.spawn({ layer: 'glow', cell: 'ring', pos: V(at.x, 0.06, at.z), flat: true, s: 1 * s, sz: u => 0.4 + u * 3.2, life, heat: 0.88, dens: 1 });
  }
  function frostPatch(at, { s = 1, life = 2.4, delay = 0 } = {}) {
    E.spawn({ layer: 'glow', cell: 'frost', pos: V(at.x, 0.05, at.z), flat: true, s: 3 * s, rot: R(0, 6.28), sz: u => Math.min(1, 0.3 + u * 5), life, heat: 0.72, dens: 0.9, delay,
      fn: (p, dt, q) => { p.dens = 0.9 * Math.min(1, (1 - q) * 4) / Math.max(0.05, (1 - q) * Math.min(1, q * 12)); } });
  }
  /** vỡ: mảnh nhỏ văng ra rồi rơi */
  function shatter(at, { n = 10, s = 1, speed = 2.5, up = 1.5 } = {}) {
    for (let i = 0; i < E.count(n); i++) {
      const d = V(R(-1, 1), R(0, 1), R(-1, 1)).normalize();
      crystal(at.clone(), { group: 'shardT', s: R(0.22, 0.38) * s, vel: d.multiplyScalar(R(0.6, 1) * speed).add(V(0, up, 0)), acc: V(0, -9, 0), spin: R(-8, 8), life: R(0.5, 0.8), sz: () => 1 });
    }
    glints(at, { n: 3, r: 0.5 * s });
  }
  /** cụm băng mọc từ đất: 3–5 lưỡi toả hình quạt, mọc vọt lên */
  function spikes(g, { s = 1, hold = 1.4, n = 4, shatterIt = true } = {}) {
    const life = hold + 0.15;
    for (let i = 0; i < n; i++) {
      const tilt = (i - (n - 1) / 2) * 0.32 + R(-0.1, 0.1), sz = s * R(0.75, 1.15) * (i === ((n / 2) | 0) ? 1.25 : 1);
      crystal(V(g.x + R(-0.1, 0.1), sz * 0.55, g.z + R(-0.1, 0.1)), { s: sz * 1.2, size: [sz * 0.75, sz * 1.2], rot: tilt, life, sz: grow(0.08), delay: i * 0.03 });
    }
    E.spawn({ layer: 'glow', cell: 'glow', pos: V(g.x, 0.05, g.z), flat: true, s: 1.8 * s, life, heat: 0.58, dens: 0.6 });
    glints(V(g.x, 0.8 * s, g.z), { n: 2, r: 0.4 * s, delay: 0.2 });
    if (shatterIt) E.wait(hold).then(() => { shatter(V(g.x, 0.6 * s, g.z), { n: 6, s }); mist(V(g.x, 0.5, g.z), { n: 1, s: 0.8 * s }); });
    return E.wait(life);
  }

  // ── 16 hoạ tiết để xem ──
  const O = V(0, 0, 0);
  const MOTIFS = [
    { g: 0, n: 'Mảnh băng', d: 'Thân chính: lưỡi tinh thể sắc cạnh, 1 mặt sáng 1 mặt tối, sống giữa và viền sáng. Mọc vọt ra rồi vỡ.',
      run: async () => {
        for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; crystal(V(Math.cos(a) * 0.7, 1.4 + Math.sin(a) * 0.6, 0), { s: R(0.8, 1.1), rot: -a + Math.PI / 2 + R(-0.2, 0.2), life: 1.8, spin: 0.15, delay: i * 0.04 }); }
        glints(V(0, 1.4, 0), { n: 6, r: 0.8, delay: 0.3 });
        await E.wait(1.7); shatter(V(0, 1.4, 0), { n: 12 }); await E.wait(1.0);
      } },
    { g: 0, n: 'Khối băng đặc', d: 'Viên ngọc băng lục giác nhiều mặt cắt, lõi sáng, dùng cho quả cầu băng.',
      run: async () => {
        const a = V(0, 1.4, 0);
        crystal(a, { group: 'gem', s: 1.3, size: [1.3, 1.3], rot: 0, spin: 0.6, life: 2, sz: grow(0.15) });
        E.spawn({ layer: 'glow', cell: 'glow', pos: a, s: 2.4, life: 2, heat: 0.6, dens: 0.7 });
        glints(a, { n: 6, r: 0.5 }); E.every(0.1, 2, () => E.light(a, 5, 0.1)); await E.wait(2.4);
      } },
    { g: 0, n: 'Sương lạnh', d: 'Hơi lạnh trắng xanh CHÌM xuống và bò loang sát đất (ngược với khói lửa bốc lên).',
      run: () => E.every(0.22, 1.6, () => mist(V(R(-0.3, 0.3), 1.4, 0), { n: 2, s: 1.1, out: 1.0 })).then(() => E.wait(1.8)) },
    { g: 0, n: 'Tia băng', d: 'Vệt sáng mảnh văng nhanh + sao lấp lánh chớp tắt.',
      run: async () => { for (let i = 0; i < 3; i++) {
        for (let j = 0; j < E.count(12); j++) { const d = V(R(-1, 1), R(-0.2, 1), R(-1, 1)).normalize(); E.spawn({ cell: 'streak', pos: V(0, 1.3, 0), vel: d.multiplyScalar(R(5, 9)), drag: 3, size: [0.08, 0.4], align: true, life: R(0.25, 0.45), heat: 1.3, occ: 0.1, erode: 0 }); }
        glints(V(0, 1.3, 0), { n: 5, r: 1 }); E.light(V(0, 1.3, 0), 5, 0.05); await E.wait(0.5); } await E.wait(0.4); } },
    { g: 0, n: 'Bông tuyết', d: 'Bông tuyết 6 cánh có nhánh, rơi chậm, xoay nhẹ, lắc lư.',
      run: () => E.every(0.08, 1.8, () => { const sd = R(0, 9); E.spawn({ cell: 'flake', pos: V(R(-2, 2), R(2.6, 3.2), R(-1, 1)), vel: V(0, -R(0.7, 1.1), 0), s: R(0.22, 0.4), spin: R(-1.5, 1.5), life: 2.4, heat: 1.15, occ: 0.2, erode: 0,
        fn: (p, dt) => { p.vel.x = Math.sin(E.time * 2 + sd) * 0.4; } }); }).then(() => E.wait(1.6)) },
    { g: 0, n: 'Quầng lạnh', d: 'Chớp sáng xanh trắng + vòng sương lạnh lan trên sàn.',
      run: async () => { for (let i = 0; i < 2; i++) { flash(V(0, 1.2, 0), 1.1, 0.4); ring(O, 1.1, 0.7); await E.wait(1.1); } } },
    { g: 0, n: 'Vết sương giá', d: 'Băng giá mọc lan trên đất thành nhánh lông chim (như băng trên kính), mờ dần.',
      run: async () => { frostPatch(O, { s: 1.1, life: 2.6 }); await E.wait(2.8); } },
    { g: 0, n: 'Ánh lạnh hắt', d: 'Ánh xanh lạnh hắt lên sàn và cột đá bên cạnh.',
      run: async () => { E.spawn({ layer: 'glow', cell: 'glow', pos: V(-1.2, 0.8, -0.4), s: 1.2, life: 2, heat: 0.65, dens: 1 }); await E.every(0.05, 2, u => E.light(V(-1.2, 0.5, -0.4), 14 * Math.sin(Math.PI * u), 0.05)); await E.wait(0.6); } },
    // ── cho chiêu ──
    { g: 1, n: 'Băng mọc trên sàn', d: 'Cụm băng nhọn mọc vọt khắp sàn, đứng một lúc rồi vỡ vụn, hơi lạnh bò ra. Dùng sau khi trúng đòn.',
      run: async () => { const all = []; for (let i = 0; i < E.count(7); i++) { const a = R(0, 6.28), r = R(0.4, 2.2); all.push(E.wait(i * 0.08).then(() => spikes(V(Math.cos(a) * r, 0, Math.sin(a) * r * 0.7), { s: R(0.55, 0.85), n: (Math.random() * 3 | 0) + 3 }))); }
        frostPatch(O, { s: 1.5, life: 2.4 }); await Promise.all(all); await E.wait(1.0); } },
    { g: 1, n: 'Tia băng + gió tuyết', d: 'Học Ice Beam bản cũ: tia sáng xanh lơ lõi trắng phát sáng mềm, dọc tia mọc mảnh băng nhỏ, quanh tia có tuyết + hơi lạnh cuốn; đầu trúng đóng sương. Dùng cho Tia Băng, Hơi Thở Băng.',
      run: async () => { const a = V(-2.8, 1.2, 0.6), b = V(2.2, 1.0, -0.6);
        await E.tween(1.5, (u, dt) => { const d = b.clone().sub(a), L = d.length(); d.normalize(); const f = Math.min(1, u * 6) * (u > 0.85 ? (1 - u) / 0.15 : 1);
          const mid = a.clone().lerp(b, 0.5);
          // lõi tia: 2 lớp sáng (quầng rộng + lõi mảnh), vẽ lại mỗi khung, run nhẹ
          E.spawn({ layer: 'glow', cell: 'streak', pos: mid, vel: d.clone().multiplyScalar(0.1), align: true, size: [1.3 * f, L * 1.05], life: 0.05, heat: 0.55, dens: 0.9 });
          E.spawn({ layer: 'glow', cell: 'streak', pos: mid, vel: d.clone().multiplyScalar(0.1), align: true, size: [0.45 * f * (0.85 + 0.3 * Math.random()), L], life: 0.05, heat: 0.95, dens: 1 });
          for (let k = 0; k < E.count(2); k++) if (Math.random() < f) {
            const jit = V(R(-1, 1), R(-0.6, 0.8), R(-1, 1)).multiplyScalar(1.2), life = R(0.4, 0.55);
            E.spawn({ layer: 'smoke', cell: 'puff', pos: a.clone(), vel: d.clone().multiplyScalar(L / life).add(jit), drag: 1.2, s: 0.35, sz: q => 0.5 + q * 2.4, spin: R(-1, 1), life: life * 1.4, heat: 0, dens: 0.3, erode: 0.5 });
            if (Math.random() < 0.6) E.spawn({ cell: 'flake', pos: a.clone(), vel: d.clone().multiplyScalar(L / life * R(0.8, 1.1)).add(jit), drag: 0.8, s: R(0.15, 0.28), spin: R(-6, 6), life, heat: 1.2, occ: 0.2, erode: 0 });
          }
          if (Math.random() < 0.35 * f) { const q = a.clone().lerp(b, R(0.15, 0.95)); crystal(q.add(V(R(-0.15, 0.15), R(-0.15, 0.15), 0)), { group: 'shardT', s: R(0.3, 0.45), rot: R(-1.2, 1.2), life: R(0.35, 0.55), sz: q2 => Math.min(1, q2 * 8) }); }
          if (Math.random() < 0.3 * f) glints(b, { n: 1, r: 0.5 }); E.light(mid, 6 * f, 0.05); });
        flash(b, 0.8, 0.3); ring(V(b.x, 0, b.z), 1, 0.6); frostPatch(V(b.x, 0, b.z), { s: 1, life: 1.8 }); await E.wait(1.0); } },
    { g: 1, n: 'Nổ băng vỡ', d: 'Chớp lạnh, khối băng nổ tung thành nhiều mảnh tinh thể sắc văng ra rồi rơi, vòng sương lan. Dùng cho Đấm Băng, Thiên Thạch Băng.',
      run: async () => { const c = V(0, 1.1, 0); flash(c, 1.3, 0.35); ring(O, 1.3, 0.6);
        for (let i = 0; i < E.count(18); i++) { const d = V(R(-1, 1), R(-0.2, 1), R(-1, 1)).normalize(); crystal(c.clone(), { s: R(0.4, 0.7), vel: d.multiplyScalar(R(4, 7)), drag: 2.2, acc: V(0, -6, 0), align: true, life: R(0.7, 1.0), sz: grow(0.05) }); }
        glints(c, { n: 8, r: 1.2, delay: 0.1 }); mist(V(0, 0.8, 0), { n: 5, s: 1.3, out: 1.5, delay: 0.1 }); frostPatch(O, { s: 1.3, life: 2.2 }); await E.wait(2.2); } },
    { g: 1, n: 'Vệt đuôi băng', d: 'Đường bay để lại vệt hơi lạnh + tinh thể nhỏ đọng lại lơ lửng rồi rơi vỡ. Dùng cho Lướt Băng, Quét Đuôi Băng.',
      run: async () => { const path = u => V(Math.cos(u * Math.PI * 1.6 + 2.6) * 2.0, 0.9 + Math.sin(u * Math.PI) * 0.9, Math.sin(u * Math.PI * 1.6 + 2.6) * 1.1);
        let acc = 0; await E.tween(1.1, (u, dt) => { const p = path(u); acc += dt;
          while (acc > 0.025) { acc -= 0.025;
            E.spawn({ layer: 'smoke', cell: 'puff', pos: p.clone(), vel: V(0, -0.2, 0), s: 0.55, sz: q => 0.6 + q * 1.2, spin: R(-1, 1), life: R(0.8, 1.1), heat: 0, dens: 0.5, erode: 0.6 });
            crystal(p.clone().add(V(R(-0.15, 0.15), R(-0.15, 0.15), R(-0.15, 0.15))), { group: 'shardT', s: R(0.25, 0.4), rot: R(-1, 1), life: R(0.7, 1.0), fn: (q, dt2, k) => { if (k > 0.6) { q.vel.y -= 9 * dt2; } } });
          }
          E.spawn({ cell: 'gem0', pos: p.clone(), s: 0.45, life: 0.05, heat: 1.3, erode: 0 }); if (Math.random() < 0.3) glints(p, { n: 1, r: 0.2 }); E.light(p, 4, 0.05); });
        await E.wait(1.2); } },
    { g: 1, n: 'Vết chém băng', d: 'Vết chém cong sáng trắng, mép ngoài mọc răng tinh thể, sau đó vỡ thành mảnh. Dùng cho Cào Băng, Liên Trảm.',
      run: async () => { for (const tilt of [-0.55, 0.55]) { const c = V(0, 1.4, 0);
          for (let i = 0; i < 2; i++) { const cl = E.pick('slash'); const sz = q => Math.min(1, 0.35 + q * 7);
            const p = c.clone().addScaledVector(E.camU, (i - 0.5) * 0.45);
            E.spawn({ layer: 'deep', cell: cl, pos: p, size: [2.2, 2.0], rot: tilt, sz, life: 0.7, heat: 1.0, erode: 0 });
            E.spawn({ cell: cl, pos: p, size: [2.2, 2.0], rot: tilt, sz, life: 0.55, heat: 1.25, occ: 0.2, erode: 0 }); }
          flash(c, 0.6, 0.2); glints(c, { n: 4, r: 0.9 }); await E.wait(0.55); shatter(c, { n: 8, speed: 2 }); await E.wait(0.4); } } },
    { g: 1, n: 'Mưa băng nhọn', d: 'Cột băng nhọn rơi xuống, cắm xuống đất, đứng một lúc rồi nứt vỡ, đất đóng sương. Dùng cho Mưa Băng.',
      run: async () => { const all = [];
        for (let i = 0; i < E.count(10); i++) { const g = V(R(-2, 2), 0, R(-1.2, 1.2));
          all.push(E.wait(R(0, 1.0)).then(() => new Promise(done => { let landed = false; const cl = E.pick('icicle');
            const mk = (layer) => E.spawn({ layer, cell: cl, pos: g.clone().add(V(0, 4.5, 0)), vel: V(0, -9, 0), acc: V(0, -6, 0), align: true, size: [0.75, 1.7], life: 3, heat: layer === 'deep' ? 1.0 : 1.12, occ: 0.15, dens: layer === 'deep' ? 0.95 : 0.7, erode: 0,
              fn: (p) => { if (p.pos.y <= 0.7 && !p._l) { p._l = 1; p.pos.y = 0.7; p.vel.set(0, 0, 0); p.acc = null; p.life = p.t + 0.9;
                if (!landed) { landed = true; frostPatch(g, { s: 0.4, life: 1.3 }); glints(V(g.x, 0.6, g.z), { n: 1, r: 0.2 }); E.light(g, 3, 0.05);
                  E.wait(0.9).then(() => { shatter(V(g.x, 0.5, g.z), { n: 4, s: 0.8, speed: 1.5 }); done(); }); } } } });
            mk('deep'); mk('fire'); }))); }
        await Promise.all(all); await E.wait(0.6); } },
    { g: 1, n: 'Mặt đất đóng băng', d: 'Mặt băng loang nhanh từ tâm ra, khe nứt sáng, viền sương, băng nhỏ nhô lên. Dùng cho Băng Phủ Sân, Tường Băng.',
      run: async () => { const life = 2.6;
        for (let L of ['deep', 'glow']) E.spawn({ layer: L, cell: 'sheet0', pos: V(0, L === 'deep' ? 0.04 : 0.05, 0), flat: true, s: 4.4, sz: u => Math.min(1, 0.15 + u * 3.5), life, heat: L === 'deep' ? 0.95 : 0.6, dens: L === 'deep' ? 0.55 : 0.6, erode: 0,
          fn: L === 'glow' ? (p, dt, q) => { p.dens = 0.6 * Math.min(1, (1 - q) * 4) / Math.max(0.05, (1 - q) * Math.min(1, q * 12)); } : null });
        ring(O, 1.3, 0.6);
        for (let i = 0; i < E.count(6); i++) { const a = R(0, 6.28), r = R(0.8, 1.9); E.wait(0.15 + r * 0.12).then(() => spikes(V(Math.cos(a) * r, 0, Math.sin(a) * r * 0.7), { s: R(0.35, 0.5), n: 3, hold: 1.6 })); }
        glints(V(0, 0.2, 0), { n: 6, r: 1.6, delay: 0.3 }); mist(V(0, 0.5, 0), { n: 4, s: 1.2, out: 1.6, delay: 0.2 }); await E.wait(life + 0.4); } },
    { g: 1, n: 'Lõi băng cực quang', d: 'Chỉ cho Mega: bông tuyết khổng lồ xoay chậm phía sau, viên ngọc lõi ánh tím–xanh ngọc, vòng tinh thể bay quanh.',
      run: async () => { const c = V(0, 1.7, 0), dur = 2.4;
        for (const L of ['deep', 'fire']) E.spawn({ layer: L, cell: 'flake0', pal: 'aurora', pos: c.clone().add(V(0, 0, -0.3)), s: 3.6, spin: 0.35, sz: grow(0.2), life: dur, heat: L === 'deep' ? 0.62 : 0.95, occ: 0.2, dens: L === 'deep' ? 0.6 : 0.7, erode: 0 });
        crystal(c, { group: 'gem', pal: 'aurora', s: 1.1, size: [1.1, 1.1], rot: 0, spin: -0.8, life: dur, heat: 1.15, sz: grow(0.15) });
        E.spawn({ layer: 'glow', cell: 'glow', pal: 'aurora', pos: c, s: 3.4, life: dur, heat: 0.45, dens: 0.8 });
        for (let i = 0; i < 8; i++) { const a0 = i / 8 * 6.283; crystal(c.clone(), { pal: 'aurora', s: 0.6, life: dur, delay: 0.2, rot: 0, sz: grow(0.1),
          fn: (p, dt, q) => { const a = a0 + E.time * 1.6; p.pos.set(c.x + Math.cos(a) * 1.5, c.y + Math.sin(a) * 1.5 * 0.35, c.z + Math.sin(a) * 0.6); p.rot = Math.atan2(Math.sin(a) * 0.35, Math.cos(a)) - Math.PI / 2; } }); }
        E.every(0.15, dur, () => { glints(c, { n: 2, r: 1.6 }); E.light(c, 12, 0.15); });
        await E.wait(dur + 0.4); } },
  ];
  return { crystal, glints, mist, flash, ring, frostPatch, shatter, spikes, MOTIFS };
}

export const ICE_TYPE = { key: 'ice', vn: 'Băng', color: '#2a7ac8', fx: ICE_FX, ramps: { ice: ICE_RAMP, aurora: AURORA_RAMP }, shapes: iceShapes,
  motifs: (THREE, E) => iceKit(THREE, E).MOTIFS };
