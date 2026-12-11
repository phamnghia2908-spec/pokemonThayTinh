/**
 * 3d-tree-poison.js — HOẠ TIẾT HỆ ĐỘC (bảng 16 hoạ tiết, bản thử 08/12).
 *
 * Học từ bản cũ: Bom Bùn = cục bùn tím bay vòng cung; Sóng Bùn = hàng cục bùn tím cuộn sát đất rồi để lại vũng tím
 *   có hạt sủi lên; trạng thái Độc = bong bóng tím sủi lên rồi vỡ thành hạt (3d-fx-tier poison), nháy tím trên người.
 * Học từ mẫu ngoài (bộ Poison & Acid của Mythforge): khí độc NẶNG — chìm xuống, nằm bẹt sát đất, cuộn thành thảm;
 *   đất bị ĂN MÒN: lỗ loang ra sau một viền sáng, rồi đen lại và bốc khói; đầm độc có bong bóng to vỡ dưới lớp khí;
 *   lọ độc vỡ thành vũng + khí; axit màu vàng xanh, nọc màu tím.
 * Ngôn ngữ hình hệ Độc: SỆT, nặng, nhớt (khác nước trong và nhẹ): cục bùn lổn nhổn có đốm, kéo sợi nhỏ giọt;
 *   bong bóng sủi + vỡ; khí bò sát đất; mặt đất bị ăn mòn. Màu: tím nọc (thân) + xanh axit (điểm nhấn).
 */
export const VENOM_RAMP = [[0, '#0c0214'], [0.14, '#260838'], [0.28, '#44105e'], [0.42, '#64198a'], [0.56, '#8a2cb8'],
  [0.68, '#b050e0'], [0.8, '#d68cf6'], [0.9, '#f2c8ff'], [1, '#ffffff']];
export const ACID_RAMP = [[0, '#060c02'], [0.14, '#14280a'], [0.28, '#2a4c0e'], [0.42, '#4a7a10'], [0.56, '#7aac14'],
  [0.68, '#a8d42a'], [0.8, '#d4f060'], [0.9, '#f2ffb0'], [1, '#ffffff']];
export const POISON_FX = { smokeA: [0.2, 0.1, 0.26], smokeB: [0.52, 0.36, 0.6], flow: 0.22, smokeFlow: 0.08, noiseAmt: 0.5, lightColor: '#c060ff', hiMask: 1 };

export function poisonShapes(E) {
  const { fbm, sm } = E.noise;
  let sd0 = 57;
  const rr = () => { sd0 = (sd0 * 16807) % 2147483647; return sd0 / 2147483647; };
  const R = (a, b) => a + rr() * (b - a);
  /** "nhớt": thân đặc, đốm bóng nhỏ + gắt hơn nước, có đốm lốm đốm trong lòng (bùn) */
  const goo = (d, u, v, sd, hx = -0.28, hy = 0.3, hr = 0.16) => {
    if (d > 1.02) return [0, 0];
    const a = sm(1.02, 0.7, d);
    const spec = Math.exp(-(((u - hx) ** 2 + (v - hy) ** 2) / (hr * hr)) * 2.5);
    const rim = Math.exp(-(((d - 0.88) / 0.08) ** 2)) * 0.22;
    const spots = sm(0.55, 0.7, fbm(u * 5 + sd, v * 5, sd + 7, 3)) * 0.14;
    const body = 0.32 + 0.18 * (1 - d) - spots;
    return [a * (0.78 + 0.12 * d), Math.min(1, body + rim + spec * 0.85) * a];
  };
  const sludge = (sd) => (u, v) => {
    const th = Math.atan2(v, u), r = Math.hypot(u, v);
    let rad = 0.66 + (fbm(Math.cos(th) * 1.6 + sd, Math.sin(th) * 1.6, sd, 3) - 0.5) * 0.5;
    // giọt sệt chảy xuống dưới (kéo sợi)
    const x0 = (sd % 1 - 0.5) * 0.5, dx = Math.abs(u - x0);
    let d = r / rad;
    if (v < -0.3 && v > -0.78) { const k = (-0.3 - v) / 0.48; d = Math.min(d, dx / (0.12 * (1 - k * 0.55))); }
    d = Math.min(d, Math.hypot(u - x0, v + 0.8) / 0.1);
    return goo(d, u, v, sd);
  };
  const drop = () => (u, v) => {
    const hy = -0.35, hr = 0.42;
    const t = (v - hy) / (0.95 - hy);
    const wid = t <= 0 ? hr : hr * Math.pow(Math.max(0, 1 - t), 1.3) * Math.sqrt(Math.max(0, 1 - t * 0.3));
    const d = t <= 0 ? Math.hypot(u, v - hy) / hr : Math.abs(u) / Math.max(0.01, wid) * (1 - 0.3 * t) + 0.3 * t * t;
    return goo(d, u, v, 3, -0.12, -0.25, 0.12);
  };
  /** bong bóng độc (theo bong bóng bản cũ: lòng mờ, mép đậm, đốm sáng bầu dục) nhưng màng dày + vân dầu */
  const bubble = () => (u, v) => {
    const r = Math.hypot(u, v), R0 = 0.8;
    if (r > R0 * 1.02) return [0, 0];
    const k = r / R0;
    let a = k < 0.55 ? 0.32 : k < 0.85 ? 0.32 + (k - 0.55) / 0.3 * 0.5 : 0.82 * (1 - (k - 0.85) / 0.17);
    a = Math.max(0, a);
    const ex = (u + 0.28) * Math.cos(0.6) - (v - 0.32) * Math.sin(0.6), ey = (u + 0.28) * Math.sin(0.6) + (v - 0.32) * Math.cos(0.6);
    const spec = sm(1, 0.7, Math.hypot(ex / 0.15, ey / 0.085));
    const swirl = (fbm(u * 3 + Math.atan2(v, u), v * 3, 5, 3) - 0.5) * 0.3;
    return [Math.max(a, spec), Math.min(1, 0.35 + sm(0.7, 0.92, k) * 0.35 + swirl + spec)];
  };
  /** vết bắn toé dẹt trên đất: cục giữa + tia + giọt vương */
  const splat = (sd) => {
    const D = []; for (let i = 0; i < 14; i++) { const a = R(0, 6.283), r = R(0.45, 0.9); D.push([Math.cos(a) * r, Math.sin(a) * r, R(0.04, 0.1)]); }
    return (u, v) => {
      const th = Math.atan2(v, u), r = Math.hypot(u, v);
      const rad = 0.42 + (fbm(Math.cos(th) * 2 + sd, Math.sin(th) * 2, sd, 3) - 0.5) * 0.35 + Math.pow(Math.abs(Math.sin(th * 4 + sd)), 12) * 0.25;
      let d = r / rad;
      for (const [x, y, w] of D) d = Math.min(d, Math.hypot(u - x, v - y) / w);
      return goo(d, u, v, sd, -0.12, 0.1, 0.12);
    };
  };
  /** lỗ ăn mòn trên đất: lòng đen sủi lỗ, viền sáng nóng (kênh G cao ở viền) */
  const pit = (sd) => (u, v) => {
    const th = Math.atan2(v, u), r = Math.hypot(u, v);
    const rad = 0.72 + (fbm(Math.cos(th) * 2 + sd, Math.sin(th) * 2, sd, 4) - 0.5) * 0.45;
    const d = r / rad;
    if (d > 1.05) return [0, 0];
    const holes = sm(0.55, 0.7, fbm(u * 6 + sd, v * 6, sd + 3, 3));
    const rim = Math.exp(-(((d - 0.9) / 0.08) ** 2));
    return [sm(1.05, 0.88, d) * 0.95, Math.min(1, rim * 0.95 + holes * 0.35 * (1 - d) + 0.08)];
  };
  /** nanh độc (cong nhọn) — dùng cho vết cắn/chém */
  const fang = (sd) => (u, v) => {
    const t = (v + 0.95) / 1.9;
    if (t < 0 || t > 1) return [0, 0];
    const x = u + 0.45 * (t - 0.3) ** 2 * (sd ? 1 : -1);
    const w = 0.26 * Math.pow(1 - t, 0.9) * sm(0, 0.12, t);
    const d = Math.abs(x) / Math.max(0.004, w);
    if (d > 1.03) return [0, 0];
    const g = 0.35 + Math.exp(-(((x + w * 0.35) / (w * 0.25 + 0.01)) ** 2)) * 0.6 + t * 0.15;
    return [sm(1.03, 0.8, d), Math.min(1, g) * sm(1.03, 0.8, d)];
  };
  /** lưỡi chém độc: cung cong, mép sau nhỏ giọt */
  const vslash = (sd) => (u, v) => {
    const yc = 0.4 - 0.75 * u * u;
    const w = 0.13 * Math.pow(Math.max(0, 1 - u * u), 0.8) + 0.01;
    const dv = v - yc;
    let d = Math.abs(dv) / w;
    // giọt rủ xuống từ mép dưới
    for (let i = 0; i < 7; i++) { const x = -0.7 + i * 0.23 + Math.sin(i * 5.1 + sd) * 0.04, L = 0.1 + ((i * 37) % 5) * 0.04, y0 = 0.4 - 0.75 * x * x;
      if (Math.abs(u - x) < 0.04 && v < y0 && v > y0 - L) d = Math.min(d, Math.abs(u - x) / 0.04 + 0.2); const dd = Math.hypot(u - x, v - (y0 - L)) / 0.045; d = Math.min(d, dd); }
    if (d > 1.02) return [0, 0];
    const a = sm(1.02, 0.78, d) * sm(1, 0.85, Math.abs(u));
    return [a, Math.min(1, 0.35 + Math.exp(-(((dv - w * 0.4) / (w * 0.3)) ** 2)) * 0.8) * a];
  };
  /** dòng độc phun: thân dài sệt, lổn nhổn */
  const stream = (sd) => (u, v) => {
    const t = (v + 1) / 2;
    const w = 0.38 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.6 + 0.08)), 0.7) * (0.6 + 0.4 * t) * (0.85 + 0.3 * fbm(v * 3 + sd, sd, sd, 2));
    const d = Math.abs(u) / Math.max(0.02, w);
    if (d > 1.02 || t > 0.98) return [0, 0];
    const a = sm(1.02, 0.8, d) * sm(0, 0.2, t) * sm(1, 0.85, t);
    const spec = Math.exp(-(((u + w * 0.35) / (w * 0.18 + 0.01)) ** 2)) * 0.35;
    const spots = sm(0.55, 0.7, fbm(u * 5 + sd, v * 3, sd + 7, 3)) * 0.12;
    return [a, Math.min(1, 0.32 + spec - spots + sm(0.8, 1, d) * 0.25) * a];
  };
  /** khí độc: cuộn nặng, dẹt (rộng hơn cao), đáy phẳng */
  const gas = (seed) => (u, v) => {
    let d = 0;
    for (const [x, y, r] of [[0, -0.2, 0.55], [-0.45, -0.3, 0.4], [0.45, -0.28, 0.42], [-0.18, 0.08, 0.42], [0.25, 0.05, 0.38], [0.7, -0.4, 0.28], [-0.72, -0.42, 0.26]]) d = Math.max(d, 1 - Math.hypot(u - x, (v - y) * 1.15) / r);
    const n = fbm(u * 2.5 + seed, v * 2.5, seed, 4);
    return [sm(0, 0.5, d + (n - 0.5) * 0.45) * (0.5 + 0.5 * n) * sm(-0.85, -0.6, v), 0];
  };
  const list = [];
  for (let i = 0; i < 6; i++) list.push({ name: 'sludge' + i, group: 'sludge', fn: sludge(i * 2.37 + 0.3) });
  for (let i = 0; i < 2; i++) list.push({ name: 'drop' + i, group: 'drop', fn: drop() });
  list.push({ name: 'bubble', fn: bubble() });
  for (let i = 0; i < 3; i++) list.push({ name: 'splat' + i, group: 'splat', fn: splat(i * 3) });
  for (let i = 0; i < 2; i++) list.push({ name: 'pit' + i, group: 'pit', fn: pit(i * 5) });
  for (let i = 0; i < 2; i++) list.push({ name: 'fang' + i, group: 'fang', fn: fang(i) });
  for (let i = 0; i < 2; i++) list.push({ name: 'vslash' + i, group: 'vslash', fn: vslash(i) });
  for (let i = 0; i < 3; i++) list.push({ name: 'stream' + i, group: 'stream', fn: stream(i * 3.1) });
  for (let i = 0; i < 4; i++) list.push({ name: 'gas' + i, group: 'gas', fn: gas(2 + i * 3) });
  return list.concat([
    { name: 'spark', fn: (u, v) => [Math.exp(-(u * u + v * v) * 14), 1] },
    { name: 'ring', fn: (u, v) => { const r = Math.hypot(u, v); return [Math.exp(-(((r - 0.82) / 0.07) ** 2)) * (0.75 + 0.25 * E.noise.fbm(u * 6, v * 6, 2, 3)), 1]; } },
    { name: 'glow', fn: (u, v) => { const r = Math.hypot(u, v); return [Math.max(0, Math.exp(-r * r * 3.5) - 0.03) * (1 - sm(0.8, 1, r)), 1]; } },
  ]);
}

export function poisonKit(THREE, E) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const R = (a, b) => a + Math.random() * (b - a);
  const LT = (p, e, h) => E.light(p, e * 0.55, h);

  /** 1 cục độc 2 lớp (thân tím sệt trộn thường + đốm bóng) cùng hình */
  function goo(pos, o = {}) {
    const cell = E.pick(o.group || 'sludge'), s = o.s || 1;
    const base = { cell, pos, vel: o.vel, acc: o.acc, drag: o.drag, size: o.size || [s, s], rot: o.rot ?? R(-0.3, 0.3), spin: o.spin || 0, sz: o.sz,
      life: o.life || 1, pal: o.pal, flat: o.flat, align: o.align, fn: o.fn, delay: o.delay, erode: o.erode ?? 0.4, stretch: o.stretch };
    return [E.spawn({ ...base, layer: 'deep', heat: (o.heat ?? 1.0) * 1.0, dens: o.dens ?? 0.85 }), E.spawn({ ...base, heat: (o.heat ?? 1.0) * 1.12, occ: 0.15, dens: o.hiDens ?? 0.8 })];
  }
  /** giọt độc rơi theo trọng lực; chạm đất thành vết toé nhỏ */
  function drips(at, { n = 8, s = 1, speed = 3, up = 2.5, dir = null, land = true, pal } = {}) {
    for (let i = 0; i < E.count(n); i++) {
      let d = V(R(-1, 1), R(0, 1), R(-1, 1)).normalize(); if (dir) d.addScaledVector(dir, 1.2).normalize();
      goo(at.clone(), { group: 'drop', pal, s: R(0.16, 0.28) * s, vel: d.multiplyScalar(R(0.5, 1) * speed).add(V(0, up * R(0.6, 1), 0)), acc: V(0, -10, 0), align: true, rot: Math.PI,
        stretch: 0.04, life: 2, erode: 0, fn: (p) => { if (p.pos.y < 0.06) { p.life = 0; if (!p._l) { p._l = 1; if (land && p.layer0 !== false && Math.random() < 0.35) splatAt(p.pos, { s: 0.25 * s, life: 1.2, pal }); } } } });
    }
  }
  /** bong bóng độc: nảy phình ra, lắc lư nổi lên, vỡ thành hạt + một ngụm khí */
  function bubbles(at, { n = 4, s = 1, spread = 0.5, rise = [0.4, 0.9], life = [0.8, 1.3], pal } = {}) {
    for (let i = 0; i < E.count(n); i++) {
      const sd = R(0, 9), sz = R(0.3, 0.6) * s, L = R(life[0], life[1]);
      const pos = at.clone().add(V(R(-1, 1) * spread, R(-0.3, 0.3) * spread, R(-1, 1) * spread * 0.6));
      const pop = q => { const t = Math.min(1, q * L / 0.25); return Math.max(0, 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2)) * (1 + 0.06 * Math.sin(E.time * 7 + sd)); };
      const fn = (p, dt, q) => { p.vel.x = Math.sin(E.time * 2.5 + sd) * 0.25; if (q > 0.97 && !p._b && p._main) { p._b = 1; burstSpecks(p.pos, s * 0.8, pal); gas(p.pos, { n: 1, s: 0.45 * s, sink: false }); } };
      const base = { cell: 'bubble', pos, vel: V(0, R(rise[0], rise[1]), 0), s: sz, sz: pop, life: L, pal, erode: 0, fn };
      const a = E.spawn({ ...base, layer: 'deep', heat: 1.5, dens: 1.0 }); if (a) a._main = true;
      E.spawn({ ...base, heat: 1.3, occ: 0.1, dens: 1.0 });
    }
  }
  function burstSpecks(at, s = 1, pal) {
    for (let i = 0; i < 5; i++) { const d = V(R(-1, 1), R(-0.2, 1), R(-1, 1)).normalize();
      E.spawn({ cell: 'spark', pal, pos: at.clone(), vel: d.multiplyScalar(R(0.8, 1.8)), acc: V(0, -4, 0), s: R(0.08, 0.14) * s, life: R(0.25, 0.4), heat: 1.05, occ: 0.2, dens: 1, erode: 0 }); }
  }
  /** khí độc NẶNG: bốc nhẹ rồi chìm, nằm bẹt sát đất và loang rộng (học khí độc mẫu ngoài) */
  function gas(at, { n = 3, s = 1, spread = 0.4, out = 0.7, delay = 0, life = [1.4, 2.0], sink = true, glowP = 0.25, pal } = {}) {
    for (let i = 0; i < E.count(n); i++) {
      const a = R(0, 6.283), floor = R(0.25, 0.45) * s;
      const pos = at.clone().add(V(R(-1, 1) * spread, R(0, 0.2), R(-1, 1) * spread));
      const vel = V(Math.cos(a) * out, sink ? R(-0.4, 0.1) : R(0.2, 0.5), Math.sin(a) * out * 0.7);
      const fn = (p) => { if (sink && p.pos.y < floor) { p.pos.y = floor; p.vel.y = 0; } };
      E.spawn({ layer: 'smoke', cell: 'gas', pos, vel, drag: 0.8, s: R(1.0, 1.4) * s, sz: u => 0.6 + u * 1.5, spin: R(-0.2, 0.2), life: R(life[0], life[1]), heat: 0.6, pal, dens: R(0.45, 0.65), erode: 0.6, delay: delay + i * 0.05, fn });
      if (Math.random() < glowP) E.spawn({ layer: 'glow', cell: 'glow', pal: pal ?? 'acid', pos, vel, drag: 0.8, s: R(0.9, 1.3) * s, sz: u => 0.6 + u * 1.3, life: R(life[0], life[1]) * 0.8, heat: 0.55, dens: 0.35, delay: delay + i * 0.05, fn });
    }
  }
  function splatAt(g, { s = 1, life = 2, delay = 0, pal } = {}) {
    const cell = E.pick('splat'), rot = R(0, 6.28);
    const fade = (p, dt, q) => { p.dens = 0.85 * Math.min(1, (1 - q) * 3); };
    E.spawn({ layer: 'deep', cell, pal, pos: V(g.x, 0.03 + Math.random() * 0.01, g.z), flat: true, s: 1.6 * s, rot, sz: u => Math.min(1, 0.3 + u * 10), life, heat: 0.95, dens: 0.85, erode: 0.2, delay, fn: fade });
    E.spawn({ cell, pal, pos: V(g.x, 0.04, g.z), flat: true, s: 1.6 * s, rot, sz: u => Math.min(1, 0.3 + u * 10), life, heat: 1.05, occ: 0.1, dens: 0.8, erode: 0.2, delay, fn: fade });
  }
  /** ăn mòn: lỗ loang ra sau viền sáng (axit), rồi viền tắt, lòng đen lại + bốc khói, bong bóng sủi */
  function corrode(g, { s = 1, life = 2.4, delay = 0 } = {}) {
    const cell = E.pick('pit'), rot = R(0, 6.28), grow = u => Math.min(1, 0.15 + u * 2.2);
    E.spawn({ layer: 'deep', cell, pal: 'venom', pos: V(g.x, 0.03, g.z), flat: true, s: 1.8 * s, rot, sz: grow, life, heat: 0.55, dens: 0.95, erode: 0.25, delay,
      fn: (p, dt, q) => { p.dens = 0.95 * Math.min(1, (1 - q) * 4); } });
    E.spawn({ cell, pal: 'acid', pos: V(g.x, 0.04, g.z), flat: true, s: 1.8 * s, rot, sz: grow, life: life * 0.55, heat: 0.92, occ: 0, dens: 1, erode: 0.6, delay });
    E.wait(delay + life * 0.4).then(() => { for (let i = 0; i < 2; i++) E.spawn({ layer: 'smoke', cell: 'gas', pos: V(g.x + R(-0.3, 0.3) * s, 0.2, g.z), vel: V(R(-0.2, 0.2), R(0.4, 0.7), 0), s: 0.8 * s, sz: u => 0.5 + u, life: 1.1, heat: 0, dens: 0.35, erode: 0.6, delay: i * 0.2 }); });
    E.wait(delay + 0.2).then(() => bubbles(V(g.x, 0.15, g.z), { n: 2, s: 0.5 * s, spread: 0.4 * s, rise: [0.2, 0.4], life: [0.5, 0.8], pal: 'acid' }));
  }
  function flash(at, s = 1, life = 0.3, pal) {
    E.spawn({ layer: 'glow', cell: 'glow', pal, pos: at.clone(), s: 2.8 * s, sz: u => 0.6 + u * 0.8, life, heat: 0.7, dens: 0.9 });
    LT(at, 8 * s, 0.08);
  }
  function ringAt(g, s = 1, life = 0.7, pal) {
    E.spawn({ layer: 'glow', cell: 'ring', pal, pos: V(g.x, 0.06, g.z), flat: true, s: 1 * s, sz: u => 0.4 + u * 3.2, life, heat: 0.78, dens: 1 });
  }
  /** vũng độc sủi: vũng tím loang, bong bóng to nổi lên vỡ, khí bò sát mặt vũng (đầm độc mẫu ngoài + vũng Sóng Bùn bản cũ) */
  function pool(g, { s = 1, life = 2.6, delay = 0, rate = 0.18 } = {}) {
    splatAt(g, { s: 1.5 * s, life, delay });
    E.spawn({ layer: 'glow', cell: 'glow', pos: V(g.x, 0.05, g.z), flat: true, s: 2.8 * s, life: life * 0.8, heat: 0.6, dens: 0.5, delay });
    return E.wait(delay).then(() => E.every(rate, life * 0.75, () => { const a = R(0, 6.28), r = Math.sqrt(Math.random()) * 0.8 * s;
      bubbles(V(g.x + Math.cos(a) * r, 0.12, g.z + Math.sin(a) * r * 0.6), { n: 1, s: 0.8 * s, spread: 0.05, rise: [0.2, 0.45] });
      if (Math.random() < 0.3) gas(V(g.x, 0.3, g.z), { n: 1, s: 0.8 * s, spread: 0.6 * s, out: 0.4 });
      LT(V(g.x, 0.3, g.z), 3 * s, 0.1); }));
  }
  /** dòng độc a→b (thân sệt + giọt rơi + toé ở đầu trúng) */
  function spray(a, b, { dur = 1.2, s = 1, spread = 0.6, pal } = {}) {
    let acc = 0;
    return E.tween(dur, (u, dt) => {
      const d = b.clone().sub(a), L = d.length(); d.normalize();
      const f = Math.min(1, u * 6) * (u > 0.85 ? (1 - u) / 0.15 : 1);
      acc += dt;
      while (acc > 0.016 / Math.max(0.5, E.k)) {
        acc -= 0.016 / Math.max(0.5, E.k);
        if (Math.random() > f) continue;
        const life = R(0.32, 0.4);
        goo(a.clone(), { group: 'stream', pal, heat: 0.88, dens: 0.95, hiDens: 0.3, size: [0.8 * s, 1.0 * s], sz: q => 0.6 + q * 1.4, vel: d.clone().multiplyScalar(L / life).add(V(R(-1, 1), R(-0.3, 0.8), R(-1, 1)).multiplyScalar(spread)), acc: V(0, -3, 0), align: true, life, erode: 0.5 });
      }
      if (Math.random() < 0.4 * f) drips(b, { n: 2, speed: 2.5, up: 2, dir: d.clone().multiplyScalar(-0.3), pal });
      if (Math.random() < 0.12 * f) splatAt(V(b.x + R(-0.4, 0.4), 0, b.z + R(-0.4, 0.4)), { s: 0.7, life: 1.6, pal });
      if (Math.random() < 0.15 * f) gas(b, { n: 1, s: 0.9, pal });
      LT(a.clone().lerp(b, 0.5), 5 * f, 0.05);
    });
  }

  // ── 16 hoạ tiết để xem ──
  const O = V(0, 0, 0);
  const MOTIFS = [
    { g: 0, n: 'Cục bùn độc', d: 'Thân chính: cục bùn tím SỆT, lổn nhổn có đốm, đốm bóng nhỏ, kéo sợi nhỏ giọt; phập phồng nặng nề.',
      run: async () => { for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, p = V(Math.cos(a) * 0.45, 1.35 + Math.sin(a) * 0.3, 0);
          goo(p, { s: 1.0, life: 2, sz: u => Math.min(1, u * 5) * (1 + 0.1 * Math.sin(E.time * 5 + i)), spin: R(-0.3, 0.3), erode: 0, fn: (q) => { q.pos.y = p.y + Math.sin(E.time * 2 + i) * 0.06; } }); }
        E.every(0.15, 2, () => drips(V(R(-0.6, 0.6), 1.0, 0), { n: 1, speed: 0.2, up: 0 })); await E.wait(2.0); drips(V(0, 1.35, 0), { n: 10, speed: 3 }); await E.wait(1.0); } },
    { g: 0, n: 'Cầu độc', d: 'Bom Bùn bản cũ: cục bùn tím bay vòng cung, rơi giọt + vệt khí theo sau, rơi xuống toé vết bùn.',
      run: async () => { for (let k = 0; k < 2; k++) { const a = V(-2.4, 1.0, 0.4), b = V(1.8, 0.4, -0.4);
          await E.tween(0.8, (u) => { const p = a.clone().lerp(b, u); p.y += Math.sin(Math.PI * u) * 1.6;
            goo(p, { s: 0.85, life: 0.06, erode: 0, rot: E.time * 3 });
            if (Math.random() < 0.5) gas(p, { n: 1, s: 0.45, spread: 0.05, out: 0.1, sink: false, life: [0.5, 0.8], glowP: 0 });
            if (Math.random() < 0.3) drips(p, { n: 1, speed: 0.5, up: 0 }); LT(p, 3, 0.05); });
          splatAt(V(b.x, 0, b.z), { s: 1.2, life: 1.6 }); drips(b, { n: 12, speed: 3.5, up: 2.5 }); flash(b, 0.7, 0.25); gas(b, { n: 3, s: 0.9 }); await E.wait(0.5); } await E.wait(1); } },
    { g: 0, n: 'Khí độc', d: 'Khí tím NẶNG (học mẫu ngoài): bốc lên chút rồi chìm, nằm bẹt sát đất, loang thành thảm; thấp thoáng ánh xanh axit.',
      run: () => E.every(0.15, 1.8, () => gas(V(R(-0.5, 0.5), 0.8, 0), { n: 2, s: 1.1, out: 1 })).then(() => E.wait(1.6)) },
    { g: 0, n: 'Giọt độc', d: 'Giọt độc nhớt bắn theo đường cong, rơi xuống thành vết toé tím dẹt trên đất.',
      run: async () => { for (let i = 0; i < 3; i++) { drips(V(R(-0.4, 0.4), 1.2, 0), { n: 10, speed: 3 }); await E.wait(0.6); } await E.wait(1.0); } },
    { g: 0, n: 'Bong bóng độc', d: 'Học bong bóng tím bản cũ: màng dày có vân dầu, nảy phình, lắc lư nổi lên rồi vỡ thành hạt + ngụm khí.',
      run: () => E.every(0.14, 1.8, () => bubbles(V(R(-1.2, 1.2), 0.6, R(-0.4, 0.4)), { n: 1, spread: 0.2, pal: Math.random() < 0.3 ? 'acid' : undefined })).then(() => E.wait(1.4)) },
    { g: 0, n: 'Quầng độc', d: 'Ánh tím loé + vòng độc lan trên đất, hạt tím văng.',
      run: async () => { for (let i = 0; i < 2; i++) { flash(V(0, 1.1, 0), 1, 0.4); ringAt(O, 1.4, 0.8); burstSpecks(V(0, 1.1, 0), 2); E.wait(0.15).then(() => ringAt(O, 1, 0.6, 'acid')); await E.wait(1.1); } } },
    { g: 0, n: 'Vũng độc sủi', d: 'Vũng tím loang (vũng Sóng Bùn bản cũ), bong bóng to sủi lên vỡ, khí bò sát mặt vũng (đầm độc mẫu ngoài).',
      run: () => pool(O, { s: 1.2, life: 2.8 }).then(() => E.wait(0.8)) },
    { g: 0, n: 'Ánh độc hắt', d: 'Ánh tím hắt lên cột đá, chập chờn chậm.',
      run: async () => { E.spawn({ layer: 'glow', cell: 'glow', pos: V(-1.2, 0.8, -0.4), s: 1.2, life: 2, heat: 0.65, dens: 1 }); await E.every(0.05, 2, u => LT(V(-1.2, 0.5, -0.4), 16 * Math.sin(Math.PI * u) * (0.85 + 0.15 * Math.sin(E.time * 4)), 0.05)); await E.wait(0.6); } },
    // ── cho chiêu ──
    { g: 1, n: 'Ăn mòn trên sàn', d: 'Sau khi trúng: nhiều lỗ ăn mòn loang ra sau viền sáng xanh axit, rồi đen lại và bốc khói, bong bóng sủi, khí độc bò sát đất (mẫu ngoài).',
      run: async () => { corrode(O, { s: 1.3, life: 2.6 }); for (let i = 0; i < E.count(6); i++) corrode(V(R(-2, 2), 0, R(-1.2, 1.2)), { s: R(0.4, 0.7), life: 2.2, delay: R(0.1, 0.8) });
        gas(V(0, 0.5, 0), { n: 4, s: 1.2, out: 1.2, delay: 0.2 }); await E.wait(2.8); } },
    { g: 1, n: 'Phun độc', d: 'Dòng độc sệt phun thẳng, rơi giọt, đầu trúng toé vết bùn + khí. Dùng cho Phun Độc, Axit.',
      run: async () => { await spray(V(-2.8, 1.2, 0.6), V(2.2, 1.0, -0.6), { dur: 1.5 }); pool(V(2.2, 0, -0.6), { s: 0.7, life: 1.4 }); await E.wait(1.2); } },
    { g: 1, n: 'Nổ bom độc', d: 'Lọ/cầu độc vỡ: cục bùn văng tứ phía, giọt + vết toé, mây khí độc cuộn ra sát đất, để lại vũng sủi. Dùng cho Bom Bùn, Nổ Độc.',
      run: async () => { const c = V(0, 1.0, 0); flash(c, 1.2, 0.35); ringAt(O, 1.6, 0.8);
        for (let i = 0; i < E.count(12); i++) { const d = V(R(-1, 1), R(-0.1, 1), R(-1, 1)).normalize(); goo(c.clone(), { s: R(0.45, 0.75), vel: d.multiplyScalar(R(3, 5)), drag: 2, acc: V(0, -8, 0), sz: u => 0.6 + u * 0.6, life: R(0.5, 0.8), erode: 0.8,
          fn: (p) => { if (p.pos.y < 0.1 && !p._s) { p._s = 1; p.life = 0; splatAt(p.pos, { s: 0.5, life: 1.8 }); } } }); }
        drips(c, { n: 16, speed: 4.5, up: 3 }); burstSpecks(c, 2); gas(V(0, 0.6, 0), { n: 7, s: 1.3, out: 1.6, delay: 0.1 }); pool(O, { s: 1.2, life: 2.2, delay: 0.3 }); await E.wait(2.6); } },
    { g: 1, n: 'Vệt đuôi độc', d: 'Đường bay kéo dải bùn sệt + khí tím, nhỏ giọt xuống đất thành vết toé. Dùng cho Lao Độc, Đuôi Độc.',
      run: async () => { const path = u => V(Math.cos(u * Math.PI * 1.6 + 2.6) * 2.0, 0.9 + Math.sin(u * Math.PI) * 0.9, Math.sin(u * Math.PI * 1.6 + 2.6) * 1.1);
        let prev = path(0), acc = 0; await E.tween(1.1, (u, dt) => { const p = path(u), v = p.clone().sub(prev); acc += dt;
          while (acc > 0.014) { acc -= 0.014; const q = prev.clone().lerp(p, Math.random());
            goo(q, { group: 'stream', size: [0.5, Math.max(0.8, v.length() / Math.max(dt, 1e-3) * 0.12)], vel: v.clone().normalize().multiplyScalar(0.3), align: true, sz: k => 1 - k * 0.4, life: R(0.3, 0.45), erode: 0.7 });
            if (Math.random() < 0.12) drips(q, { n: 1, speed: 0.4, up: 0 }); }
          goo(p.clone(), { s: 0.5, life: 0.05, erode: 0 }); if (Math.random() < 0.25) gas(p, { n: 1, s: 0.55, spread: 0.05, out: 0.1, glowP: 0, life: [0.7, 1.0] }); LT(p, 4, 0.05); prev = p; });
        await E.wait(1.4); } },
    { g: 1, n: 'Vết cắn độc', d: 'Hai hàm nanh độc sáng tím ngoạm lại, nọc phun ra, rồi lưỡi chém cong nhỏ giọt. Dùng cho Nanh Độc, Cào Độc.',
      run: async () => { const c = V(0, 1.4, 0);
        for (const [sy, rot] of [[1, Math.PI], [-1, 0]]) for (const dx of [-0.35, 0.35]) {
          goo(c.clone(), { group: 'fang', size: [0.45, 1.1], rot: rot + dx * -0.6 * sy, life: 0.45, erode: 0.8, heat: 0.9, fn: (p, dt, q) => { const k = Math.min(1, q * 4); p.pos.set(c.x + dx, c.y + sy * (0.95 - 0.55 * k), c.z); } }); }
        await E.wait(0.12); flash(c, 0.7, 0.25); drips(c, { n: 12, speed: 3, up: 1.5 }); burstSpecks(c, 1.5); await E.wait(0.5);
        for (let i = 0; i < 2; i++) goo(c.clone().addScaledVector(E.camU, (i - 0.5) * 0.4), { group: 'vslash', heat: 0.82, size: [2.2, 2.0], rot: -0.5, sz: q => Math.min(1, 0.35 + q * 7), life: 0.55, erode: 0.8, delay: i * 0.06 });
        flash(c, 0.5, 0.2); E.wait(0.2).then(() => drips(c, { n: 10, speed: 2, up: 0.5 })); await E.wait(1.4); } },
    { g: 1, n: 'Mưa axit', d: 'Mưa giọt axit xanh vàng rơi nghiêng, chạm đất sủi khói + lỗ ăn mòn nhỏ. Dùng cho Mưa Axit.',
      run: async () => { await E.every(0.03, 2.0, () => { const g = V(R(-2.4, 2.4), 0, R(-1.4, 1.2));
          goo(g.clone().add(V(-0.6, 4.2, 0)), { group: 'drop', pal: 'acid', heat: 1.05, size: [0.18, 0.62], vel: V(1.2, -10, 0), align: true, rot: Math.PI, life: 0.6, erode: 0,
            fn: (p) => { if (p.pos.y < 0.06) { p.life = 0; if (!p._h) { p._h = 1; if (Math.random() < 0.18) corrode(p.pos, { s: R(0.25, 0.4), life: 1.4 }); else if (Math.random() < 0.3) burstSpecks(p.pos, 0.8, 'acid'); } } } }); });
        gas(V(0, 0.4, 0), { n: 3, s: 1.2, out: 1.4, pal: 'acid' }); await E.wait(1.2); } },
    { g: 1, n: 'Sóng bùn', d: 'Học Sóng Bùn bản cũ: hàng cục bùn tím cuộn sát đất lao tới, khí độc thành thảm cuộn phía trước, để lại vết bùn + vũng sủi.',
      run: async () => { const N = 7, z0 = 0.2;
        await E.tween(1.4, (u) => { const x = -3 + u * 5.6, H = Math.sin(Math.min(1, u * 1.2) * Math.PI) * 0.8 + 0.4;
          for (let i = 0; i < N; i++) { const z = z0 + (i - (N - 1) / 2) * 0.42, hh = H * (1 - Math.abs(i - (N - 1) / 2) / N * 0.8);
            if (Math.random() < 0.5) goo(V(x + R(-0.15, 0.15), hh * 0.6 + R(0, 0.2), z), { s: R(0.6, 0.9) * (0.7 + hh * 0.4), vel: V(3.2, R(-0.5, 0.5), 0), drag: 3, life: R(0.3, 0.45), erode: 0.7 }); }
          if (Math.random() < 0.5) gas(V(x + 0.5, 0.4, z0 + R(-1.3, 1.3)), { n: 1, s: 1, out: 0.8, glowP: 0.3 });
          if (Math.random() < 0.3) drips(V(x, H, z0 + R(-1.2, 1.2)), { n: 2, speed: 2, up: 2, dir: V(1, 0, 0) });
          if (Math.random() < 0.25) splatAt(V(x - 0.4, 0, z0 + R(-1.2, 1.2)), { s: 0.9, life: 1.8 }); LT(V(x, 1, z0), 6, 0.05); });
        pool(V(2.4, 0, z0), { s: 1, life: 1.6 }); await E.wait(1.4); } },
    { g: 1, n: 'Lõi đầm độc', d: 'Chỉ cho Mega: cầu nọc tím xoáy lớn, dải bùn xoắn ốc quanh, đầm độc sủi dưới chân, khí cuộn thành thảm, cột axit phun từ kẽ đất.',
      run: async () => { const c = V(0, 1.7, 0), dur = 2.4;
        goo(c, { s: 1.8, spin: 1.2, life: dur, erode: 0, sz: u => Math.min(1, u * 5) * (1 + 0.05 * Math.sin(E.time * 6)) });
        E.spawn({ layer: 'glow', cell: 'glow', pos: c, s: 3.6, life: dur, heat: 0.62, dens: 0.7 });
        pool(O, { s: 1.6, life: dur, rate: 0.1 });
        E.every(0.5, dur * 0.8, () => { const a = R(0, 6.28), g = V(Math.cos(a) * R(0.8, 1.6), 0, Math.sin(a) * R(0.5, 1.0)); corrode(g, { s: 0.5, life: 1.4 });
          E.every(0.03, 0.4, () => goo(V(g.x, 0.1, g.z), { group: 'drop', pal: 'acid', s: R(0.2, 0.3), vel: V(R(-0.4, 0.4), R(3.5, 5), R(-0.4, 0.4)), acc: V(0, -10, 0), align: true, rot: Math.PI, life: 0.8, erode: 0, fn: (p) => { if (p.pos.y < 0.05) p.life = 0; } })); });
        await E.every(0.03, dur, () => { const a0 = R(0, 6.28), arm = Math.random() < 0.5 ? 1 : -1;
          goo(c.clone(), { s: 0.42, sz: q => 0.6 + q * 0.6, life: 0.6, erode: 0.7,
            fn: (p, dt, q) => { const a = a0 + q * 5 * arm, r = 1.0 + q * 0.6, y = (q - 0.5) * 1.6 * arm; const nx = c.x + Math.cos(a) * r, nz = c.z + Math.sin(a) * r * 0.45;
              p.vel.set((nx - p.pos.x) / Math.max(dt, 1e-3), (c.y + y - p.pos.y) / Math.max(dt, 1e-3), (nz - p.pos.z) / Math.max(dt, 1e-3)); } });
          if (Math.random() < 0.08) gas(V(R(-1.5, 1.5), 0.4, R(-0.8, 0.8)), { n: 1, s: 1.1, out: 0.6 }); LT(c, 8, 0.05); });
        await E.wait(0.6); } },
  ];
  return { goo, drips, bubbles, gas, splatAt, corrode, flash, ringAt, pool, spray, MOTIFS };
}

export const POISON_TYPE = { key: 'poison', vn: 'Độc', color: '#8a2cb8', fx: POISON_FX, ramps: { venom: VENOM_RAMP, acid: ACID_RAMP }, shapes: poisonShapes,
  motifs: (THREE, E) => poisonKit(THREE, E).MOTIFS };
