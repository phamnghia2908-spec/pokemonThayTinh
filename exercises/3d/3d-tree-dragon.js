/**
 * 3d-tree-dragon.js — HOẠ TIẾT HỆ RỒNG (bảng 16 hoạ tiết, bản thử 08/12).
 *
 * Học từ bản cũ: năng lượng TÍM XANH (chàm) đặc, Long Trảo có vệt tím, Sao Băng Rồng (Draco Meteor) = sao băng trắng tím
 *   rơi xuống kèm vòng nổ; Dragon Rage/Outrage = cầu năng lượng tím nổ.
 * Học từ mẫu ngoài (Dragon Magic – Mythforge): hơi thở rồng để lại VẾT CHÁY trên đất; vảy rồng mọc / bắn tung;
 *   vuốt cào 3 đường; đầu rồng năng lượng lao tới; tia lửa có hình đầu rồng.
 * Ngôn ngữ hình hệ Rồng (KHÁC các hệ trước): có CON RỒNG thật — thân dài nhiều khúc uốn lượn đi theo đầu (mỗi khúc đi lại
 *   đúng đường đầu đã đi), có đầu (sừng, râu, mắt vàng), vảy cá chép viền vàng; vảy rơi LẬT LẤP LÁNH; hơi thở xoáy có tia
 *   vàng cuốn quanh; tiếng gầm là các CUNG sóng hướng về phía trước (không phải vòng tròn).
 * Màu: thân chàm tím (lớp thân) + viền/vảy/mắt VÀNG KIM (lớp sáng) — Mega đổi sang rồng vàng.
 */
export const DRAKE_RAMP = [[0, '#05030f'], [0.15, '#140a3a'], [0.3, '#28157a'], [0.45, '#4024b8'], [0.58, '#5c3cec'],
  [0.7, '#8068ff'], [0.82, '#aaa4ff'], [0.92, '#dcdeff'], [1, '#ffffff']];
export const AURUM_RAMP = [[0, '#140800'], [0.15, '#3a2000'], [0.3, '#7a4a00'], [0.45, '#c07c10'], [0.58, '#e8a828'],
  [0.7, '#ffcc50'], [0.82, '#ffe490'], [0.92, '#fff6d8'], [1, '#ffffff']];
export const DRAGON_FX = { smokeA: [0.1, 0.08, 0.2], smokeB: [0.42, 0.4, 0.58], flow: 0.6, smokeFlow: 0.14, noiseAmt: 0.3, lightColor: '#8a78ff', hiMask: 0.85 };

export function dragonShapes(E) {
  const { fbm, sm } = E.noise;
  /** khoảng cách tới đoạn thẳng + vị trí t (0..1) trên đoạn */
  const segT = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))); return [Math.hypot(px - ax - dx * t, py - ay - dy * t), t]; };
  /** đầu rồng nhìn từ trên, mõm hướng v+ : sọ + mõm thon, 2 sừng cong ra sau, râu dài, bờm gai 2 bên, mắt vàng sáng */
  const head = (sd) => (u, v) => {
    let d = Math.hypot(u / 0.36, (v + 0.1) / 0.42);
    if (v > -0.1 && v < 0.76) { const t = (v + 0.1) / 0.86; d = Math.min(d, Math.abs(u) / (0.26 - t * 0.1)); }
    d = Math.min(d, Math.hypot(u / 0.16, (v - 0.72) / 0.1));
    let horn = 9;
    for (const s of [-1, 1]) {
      const [h1, t1] = segT(u, v, s * 0.16, -0.25, s * 0.28, -0.6), [h2, t2] = segT(u, v, s * 0.28, -0.6, s * 0.36 + sd * 0.02, -0.92);
      horn = Math.min(horn, h1 / (0.12 - t1 * 0.03), h2 / Math.max(0.015, 0.09 * (1 - t2)));
      const [w1] = segT(u, v, s * 0.13, 0.6, s * 0.36, 0.5), [w2, tw] = segT(u, v, s * 0.36, 0.5, s * 0.56, 0.12);
      d = Math.min(d, w1 / 0.045, w2 / Math.max(0.015, 0.045 * (1 - tw * 0.7)));
      { const [m, tm] = segT(u, v, s * 0.3, -0.08, s * 0.5, -0.34); d = Math.min(d, m / Math.max(0.01, 0.12 * (1 - tm))); }
    }
    d = Math.min(d, horn);
    if (d > 1.04) return [0, 0];
    const n = fbm(u * 4 + sd, v * 4, sd, 3);
    let g = 0.24 + 0.5 * Math.exp(-((u / 0.05) ** 2)) * sm(-0.45, 0.5, v) + sm(0.78, 1, d) * 0.5 + (n - 0.5) * 0.1;
    if (horn < 1) g = Math.max(g, 0.7 + (1 - horn) * 0.3);
    for (const s of [-1, 1]) { const e = Math.hypot((u - s * 0.17) / 0.06, (v - 0.04) / 0.04); if (e < 1.5) g = Math.max(g, e < 1 ? 0.98 : 0.75); }
    return [sm(1.04, 0.72, d), Math.min(1, g)];
  };
  /** một khúc thân rồng (dọc theo v): thân bầu dục + 2 vây gai chĩa về sau + vảy cá chép viền sáng + sống lưng sáng */
  const seg = (sd) => (u, v) => {
    let d = Math.hypot(u / 0.44, v / 0.72), fin = 9;
    if (sd < 2) for (const s of [-1, 1]) { const [fd, t] = segT(u, v, s * 0.34, 0.12, s * 0.54, -0.3 + sd * 0.04); fin = Math.min(fin, fd / Math.max(0.01, 0.08 * (1 - t))); }
    d = Math.min(d, fin);
    if (d > 1.04) return [0, 0];
    const su = u * 3.2 + sd, sv = v * 2.8, row = Math.floor(sv), off = (row & 1) * 0.5;
    const cu = su + off - Math.floor(su + off) - 0.5, cv = sv - row;
    const sc = Math.hypot(cu, cv * 0.9);
    const rim = sm(0.3, 0.42, sc) * sm(0.58, 0.46, sc);
    let g = 0.2 + rim * 0.62 + Math.exp(-((u / 0.05) ** 2)) * 0.55 + sm(0.85, 1, d) * 0.22;
    if (fin < 1) g = Math.max(g, 0.72 + (1 - fin) * 0.25);
    return [sm(1.04, 0.75, d), Math.min(1, g)];
  };
  /** vảy rồng rời: đáy tròn, đỉnh nhọn, viền + gân giữa sáng */
  const scale = (sd) => (u, v) => {
    let d;
    if (v <= 0.1) d = Math.hypot(u / 0.5, (v - 0.1) / 0.85); else d = v >= 0.88 ? 9 : Math.abs(u) / (0.5 * (1 - (v - 0.1) / 0.78)) + (v - 0.1) * 0.15;
    if (d > 1.04) return [0, 0];
    const n = fbm(u * 5 + sd, v * 5, sd, 2);
    return [sm(1.04, 0.8, d), Math.min(1, 0.36 + sm(0.62, 0.95, d) * 0.6 + Math.exp(-((u / 0.05) ** 2)) * 0.3 + (n - 0.5) * 0.12)];
  };
  /** dải long khí: dải lượn mảnh, lõi sáng */
  const strand = (sd) => (u, v) => {
    const x = Math.sin(v * 3 + sd) * 0.14, w = 0.3 * Math.pow(Math.max(0, Math.sin(Math.PI * (v + 1) / 2)), 0.7);
    const d = Math.abs(u - x) / Math.max(0.01, w);
    if (d > 1) return [0, 0];
    const n = fbm(u * 3 + sd, v * 3, sd, 3);
    return [sm(1, 0.35, d) * (0.7 + 0.3 * n), Math.min(1, 0.4 + sm(0.65, 0, d) * 0.6)];
  };
  /** khối hơi thở: mây xoáy có các sợi sáng cuộn (khác lửa: không ngọn, không rách) */
  const breath = (sd) => (u, v) => {
    const r = Math.hypot(u, v), n = fbm(u * 2.5 + sd, v * 2.5, sd, 4);
    const a = sm(0.95, 0.3, r + (n - 0.5) * 0.5);
    if (a <= 0) return [0, 0];
    const th = Math.atan2(v, u), fil = Math.pow(Math.abs(Math.sin(th * 3 + r * 7 + n * 6)), 6);
    return [a * (0.6 + 0.4 * n), Math.min(1, 0.3 + fil * 0.55 * sm(0.9, 0.2, r) + sm(0.5, 0, r) * 0.4)];
  };
  /** vuốt cào: 3 vệt cong song song ))) */
  const claw = (sd) => (u, v) => {
    let a = 0, g = 0;
    const t = (v + 0.95) / 1.9;
    if (t < 0 || t > 1) return [0, 0];
    for (let i = -1; i <= 1; i++) {
      const x = i * 0.3 - 0.28 * v * v + 0.14 + sd * 0.03 * i;
      const w = (0.15 - Math.abs(i) * 0.02) * Math.pow(Math.sin(Math.PI * t), 0.6) * (0.6 + 0.4 * t);
      const d = Math.abs(u - x) / Math.max(0.004, w);
      if (d < 1) { a = Math.max(a, sm(1, 0.35, d)); g = Math.max(g, 0.5 + sm(0.6, 0, d) * 0.5); }
    }
    return [a, g];
  };
  /** cung sóng gầm (lồi về v+) */
  const arc = (sd) => (u, v) => {
    const cy = -0.75, r = Math.hypot(u, v - cy), th = Math.abs(Math.atan2(u, v - cy));
    if (th > 0.78) return [0, 0];
    const n = fbm(th * 5 + sd, r * 3, sd, 3), w = 0.17 * (1 - th / 0.78 * 0.6);
    const d = Math.abs(r - 1.33) / w;
    if (d > 1) return [0, 0];
    return [sm(1, 0.2, d) * sm(0.78, 0.45, th) * (0.65 + 0.35 * n), 0.5 + sm(0.5, 0, d) * 0.5];
  };
  /** sao băng: đầu tròn sáng ở trên + đuôi thon có nhiễu kéo xuống */
  const meteor = (sd) => (u, v) => {
    const hy = 0.52, hr = 0.24;
    let d = Math.hypot(u, v - hy) / hr;
    const t = Math.max(0, (hy - v) / (hy + 1));
    if (v < hy) { const n = fbm(u * 6 + sd, v * 2, sd, 3), x = (n - 0.5) * 0.14 * t; d = Math.min(d, Math.abs(u - x) / Math.max(0.005, hr * Math.pow(1 - t, 0.8))); }
    if (d > 1.04) return [0, 0];
    return [sm(1.04, 0.5, d) * (1 - t * 0.45), Math.min(1, 0.98 - t * 0.55 + sm(0.6, 0, d) * 0.15)];
  };
  /** long châu: ngọc tròn, vân xoáy nhẹ, điểm bóng sáng */
  const pearl = () => (u, v) => {
    const r = Math.hypot(u, v);
    if (r > 0.66) return [0, 0];
    const th = Math.atan2(v, u), sw = 0.5 + 0.5 * Math.sin(th * 2 + r * 9);
    const spec = Math.exp(-((u + 0.2) ** 2 + (v - 0.22) ** 2) / 0.018);
    return [sm(0.66, 0.58, r), Math.min(1, 0.5 + sw * 0.15 * sm(0.62, 0.2, r) + sm(0.42, 0.64, r) * 0.25 + spec * 0.6)];
  };
  /** vết cháy rồng trên đất (nằm phẳng): mảng tối mép nham nhở + gân than hồng sáng */
  const scorch = (sd) => (u, v) => {
    const n = fbm(u * 3 + sd, v * 2, sd, 4), d = Math.hypot(u / 0.42, v / 0.95) + (n - 0.5) * 0.45;
    if (d > 1) return [0, 0];
    const vein = Math.pow(1 - Math.abs(Math.sin(fbm(u * 2.4 + sd, v * 1.6, sd + 3, 3) * 14)), 10);
    return [sm(1, 0.55, d) * 0.95, Math.min(1, vein * 0.9 * sm(1, 0.4, d))];
  };
  const list = [];
  for (let i = 0; i < 2; i++) list.push({ name: 'head' + i, group: 'head', fn: head(i) });
  for (let i = 0; i < 3; i++) list.push({ name: 'seg' + i, group: 'seg', fn: seg(i) });
  for (let i = 0; i < 3; i++) list.push({ name: 'scale' + i, group: 'scale', fn: scale(i * 3) });
  for (let i = 0; i < 3; i++) list.push({ name: 'strand' + i, group: 'strand', fn: strand(i * 2.2) });
  for (let i = 0; i < 4; i++) list.push({ name: 'breath' + i, group: 'breath', fn: breath(i * 3.1) });
  for (let i = 0; i < 2; i++) list.push({ name: 'claw' + i, group: 'claw', fn: claw(i) });
  for (let i = 0; i < 2; i++) list.push({ name: 'arc' + i, group: 'arc', fn: arc(i * 4) });
  for (let i = 0; i < 2; i++) list.push({ name: 'meteor' + i, group: 'meteor', fn: meteor(i * 5) });
  list.push({ name: 'pearl', fn: pearl() });
  for (let i = 0; i < 2; i++) list.push({ name: 'scorch' + i, group: 'scorch', fn: scorch(i * 4) });
  return list.concat([
    { name: 'spark', fn: (u, v) => [Math.exp(-(u * u + v * v) * 14), 1] },
    { name: 'glint', fn: (u, v) => { const ax = Math.abs(u), ay = Math.abs(v); return [Math.min(1, Math.max(Math.exp(-((ax / 0.06) ** 2)) * sm(0.9, 0.1, ay), Math.exp(-((ay / 0.06) ** 2)) * sm(0.9, 0.1, ax)) + Math.exp(-(u * u + v * v) * 30)), 1]; } },
    { name: 'glow', fn: (u, v) => { const r = Math.hypot(u, v); return [Math.max(0, Math.exp(-r * r * 3.5) - 0.03) * (1 - sm(0.8, 1, r)), 1]; } },
    { name: 'ring', fn: (u, v) => { const r = Math.hypot(u, v); return [Math.exp(-(((r - 0.8) / 0.1) ** 2)) * (1 - sm(0.92, 1, r)), 1]; } },
  ]);
}

export function dragonKit(THREE, E) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const R = (a, b) => a + Math.random() * (b - a);
  const LT = (p, e, h) => E.light(p, e * 0.5, h);

  /** 2 lớp: thân chàm (trộn thường) + lớp sáng vàng kim chỉ hiện ở viền/vảy/mắt */
  function body(pos, o = {}) {
    const cell = typeof o.cell === 'number' ? o.cell : E.pick(o.group || 'seg'), s = o.s || 1;
    const base = { cell, pos, vel: o.vel, acc: o.acc, drag: o.drag, size: o.size || [s, s], rot: o.rot ?? 0, spin: o.spin || 0, sz: o.sz, life: o.life || 1, flat: o.flat, align: o.align, delay: o.delay, erode: o.erode ?? 0.5 };
    const a = E.spawn({ ...base, layer: 'deep', pal: o.pal ?? 'drake', heat: (o.heat ?? 1) * 0.92, dens: o.dens ?? 0.85, fn: o.fn });
    const b = E.spawn({ ...base, pal: o.pal2 ?? 'aurum', heat: o.heat2 ?? (o.heat ?? 1) * 0.85, occ: 0.15, dens: o.hiDens ?? 0.95, fn: o.fnHi || o.fn });
    return [a, b];
  }
  function glints(at, { n = 4, r = 0.6, s = 1, pal = 'aurum', delay = 0 } = {}) {
    for (let i = 0; i < E.count(n); i++) E.spawn({ layer: 'glow', cell: 'glint', pal, pos: at.clone().add(V(R(-r, r), R(-r, r) * 0.8, R(-r, r))), s: R(0.25, 0.42) * s, rot: R(0, 0.8), sz: q => Math.sin(Math.PI * q), life: R(0.35, 0.6), heat: 0.85, dens: 1, delay: delay + R(0, 0.3) });
  }
  /** 1 vảy rời: lật lấp lánh (bề rộng theo |cos|, sáng loé khi quay mặt ra) */
  function scaleBit(pos, { vel = V(), s = 1, life = 1.3, acc = V(0, -2.4, 0), drag = 1.3, delay = 0, pal = 'drake', pal2 = 'aurum' } = {}) {
    const ph = R(0, 6.28), sp = R(6, 11), w0 = 0.3 * s;
    body(pos, { group: 'scale', size: [w0, 0.34 * s], vel, acc, drag, life, delay, rot: R(-0.6, 0.6), spin: R(-2, 2), erode: 0.45, dens: 0.9, pal, pal2,
      fn: (p) => { p.w = w0 * Math.max(0.15, Math.abs(Math.cos(E.time * sp + ph))); },
      fnHi: (p) => { const c = Math.abs(Math.cos(E.time * sp + ph)); p.w = w0 * Math.max(0.15, c); p.dens = 0.5 + 0.5 * c ** 4; p.heat = 1.0 + 0.35 * c ** 6; } });
  }
  function scalesBurst(at, { n = 12, speed = 3, s = 1, up = 1.2, pal, pal2 } = {}) {
    for (let i = 0; i < E.count(n); i++) { const d = V(R(-1, 1), R(-0.2, 1), R(-0.6, 0.6)).normalize().multiplyScalar(speed * R(0.6, 1.1)); d.y += up; scaleBit(at.clone(), { vel: d, s: R(0.8, 1.2) * s, life: R(1.1, 1.6), pal, pal2 }); }
    E.spawn({ layer: 'glow', cell: 'glow', pal: 'drake', pos: at.clone(), s: 1.8 * s, life: 0.3, heat: 0.7, dens: 0.9 });
  }
  /** CON RỒNG: đầu đi theo đường path(t); mỗi khúc thân đi lại đúng chỗ đầu đã qua (trễ i·lag) → uốn lượn thật */
  function serpent(path, { dur = 2, n = 16, lag = 0.05, s = 1, pal = 'drake', pal2 = 'aurum', heat = 0.85, heat2 = 0.8, shed = 0.12, sparks = true } = {}) {
    const N = E.count(n);
    const dirAt = (t) => path(t + 0.02).sub(path(Math.max(0, t - 0.02)));
    const place = (i, dens) => (p, dt, q) => {
      const T = q * dur, t = T - i * lag;
      if (t < 0) { p.scl = 0; return; }
      p.scl = Math.min(1, t / 0.12);
      p.dens = dens * Math.min(1, (dur - T) / 0.3);
      p.pos.copy(path(t)); const d = dirAt(t); if (d.lengthSq() > 1e-9) p.vel.copy(d.normalize().multiplyScalar(0.12)); p.pos.addScaledVector(p.vel, -dt);
    };
    for (let i = N; i >= 1; i--) {
      const k = (i - 1) / Math.max(1, N - 1), tp = 1 - 0.72 * Math.pow(k, 1.2);
      const tail = i >= N - 1;
      body(path(0), { group: tail ? 'strand' : 'seg', size: tail ? [0.5 * s * tp + 0.12, 0.75 * s] : [0.78 * s * tp, 0.6 * s * Math.max(0.5, tp)], life: dur, align: true, erode: 0, pal, pal2, heat, heat2,
        fn: place(i, 0.88), fnHi: place(i, 0.95) });
    }
    body(path(0), { group: 'head', size: [1.2 * s, 1.3 * s], life: dur, align: true, erode: 0, pal, pal2, heat, heat2, fn: place(-0.7, 0.9), fnHi: place(-0.7, 1) });
    return E.every(0.04, dur, (u) => {
      const T = u * dur;
      LT(path(T), 5 * s, 0.06);
      if (sparks) { const t = T - R(0, N * lag); if (t > 0) E.spawn({ layer: 'glow', cell: Math.random() < 0.5 ? 'glint' : 'spark', pal: pal2, pos: path(t).add(V(R(-0.25, 0.25), R(-0.25, 0.25), R(-0.2, 0.2)).multiplyScalar(s)), vel: V(R(-0.3, 0.3), R(-0.1, 0.4), 0), s: R(0.18, 0.32) * s, rot: R(0, 1), life: R(0.4, 0.7), heat: 0.85, dens: 1, sz: q => Math.sin(Math.PI * q) }); }
      if (Math.random() < shed) { const t = T - R(0.2, 0.9) * N * lag; if (t > 0) scaleBit(path(t), { vel: V(R(-0.6, 0.6), R(0, 0.8), R(-0.3, 0.3)), s: 0.8 * s, pal, pal2 }); }
    });
  }
  /** long khí: dải năng lượng cuộn xoắn ốc đi lên quanh 1 điểm */
  function qiCoil(at, { n = 6, r = 0.85, h = 2, life = 1.3, s = 1, delay = 0, pal, pal2 = 'drake' } = {}) {
    for (let i = 0; i < E.count(n); i++) {
      const a0 = i / n * 6.283 + R(-0.3, 0.3), rr = r * R(0.85, 1.1), sp = R(3, 4.5) * (i % 2 ? 1 : 1), dl = delay + R(0, 0.4);
      const P = (q) => V(at.x + Math.cos(a0 + q * sp) * rr * (1 - q * 0.35), at.y + q * h, at.z + Math.sin(a0 + q * sp) * rr * 0.7 * (1 - q * 0.35));
      const fn = (p, dt, q) => { const nx = P(q); p.vel.copy(nx).sub(p.pos).divideScalar(Math.max(dt, 1e-3)); p.pos.copy(nx).addScaledVector(p.vel, -dt); };
      body(P(0), { group: 'strand', size: [0.5 * s, 1.2 * s], life, delay: dl, erode: 0.3, dens: 0.95, hiDens: 1, heat: 0.9, heat2: 0.8, align: true, pal, pal2, sz: q => Math.min(1, q * 5) * (1 - q * 0.4), fn, fnHi: fn });
    }
  }
  /** hơi thở rồng: dòng khí xoáy (thân chàm + lõi sáng tím trắng), tia vàng cuộn xoắn quanh trục */
  function breathStream(from, dir, { dur = 1, speed = 5, s = 1, spread = 0.16 } = {}) {
    const D = dir.clone().normalize(), side = V().crossVectors(D, V(0, 1, 0)).normalize(), up = V().crossVectors(side, D);
    let k = 0;
    return E.every(0.028, dur, () => {
      const j = side.clone().multiplyScalar(R(-1, 1) * spread).add(up.clone().multiplyScalar(R(-1, 1) * spread));
      const v = D.clone().multiplyScalar(speed * R(0.85, 1.1)).add(j.multiplyScalar(speed));
      const lf = R(0.45, 0.6);
      E.spawn({ layer: 'deep', cell: 'breath', pal: 'drake', pos: from.clone(), vel: v.clone(), drag: 1.1, s: 0.42 * s, sz: q => 0.5 + q * 2.4, spin: R(-3, 3), life: lf, heat: 1.0, dens: 0.6, erode: 0.7 });
      E.spawn({ layer: 'fire', cell: 'breath', pal: 'drake', pos: from.clone(), vel: v, drag: 1.1, s: 0.38 * s, sz: q => 0.5 + q * 2.1, spin: R(-3, 3), life: lf * 0.85, heat: 1.12, dens: 0.85, erode: 0.8, occ: 0.1 });
      if (k++ % 2 === 0) { const a0 = k * 0.8, L = speed * 0.75;
        E.spawn({ layer: 'glow', cell: 'spark', pal: 'aurum', pos: from.clone(), s: 0.2 * s, life: 0.5, heat: 0.9, dens: 1,
          fn: (p, dt, q) => { const a = a0 + q * 9, r = (0.12 + q * 0.6) * s; const nx = from.clone().addScaledVector(D, q * L).addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r); p.vel.copy(nx).sub(p.pos).divideScalar(Math.max(dt, 1e-3)); p.pos.copy(nx).addScaledVector(p.vel, -dt); } }); }
      LT(from.clone().addScaledVector(D, 1.2), 6 * s, 0.05);
    });
  }
  /** vết cháy rồng trên đất: mảng tối + gân than vàng nguội dần */
  function scorchAt(at, { s = 1, rot = 0, life = 2.2, delay = 0, len = 1 } = {}) {
    body(V(at.x, 0.03, at.z), { group: 'scorch', size: [0.9 * s, 1.5 * s * len], rot, flat: true, life, delay, erode: 0.2, dens: 0.75, heat: 0.4, heat2: 1.05, hiDens: 1,
      sz: q => Math.min(1, q * 8), fnHi: (p, dt, q) => { p.heat = 1.1 - q * 0.5; } });
  }
  /** vết vuốt cháy in trên đất (nằm phẳng): rãnh tối, lõi than vàng nguội dần */
  function clawScar(at, { s = 1, rot = 0, life = 2.4, delay = 0 } = {}) {
    body(V(at.x, 0.03, at.z), { group: 'claw', size: [1.1 * s, 1.7 * s], rot, flat: true, life, delay, erode: 0.15, dens: 0.9, heat: 0.45, heat2: 0.95, hiDens: 0.9,
      sz: q => Math.min(1, q * 10), fnHi: (p, dt, q) => { p.heat = 0.95 - q * 0.45; p.dens = 0.9 * (1 - q * 0.6); } });
  }
  /** vuốt rồng: 3 vệt cong quét từ trên xuống (lộ dần), lõi vàng, vảy + tia văng */
  function clawRake(at, { s = 1, rot = -0.5, life = 0.6, delay = 0, pal2 = 'aurum', heat2 = 0.75 } = {}) {
    const H = 1.7 * s;
    const fn = (p, dt, q) => { const k = Math.min(1, q / 0.14); p.h = H * k; const dx = -Math.sin(rot), dy = Math.cos(rot); const off = (H - p.h) / 2;
      p.pos.copy(at).addScaledVector(E.camR, dx * off).addScaledVector(E.camU, dy * off); };
    body(at.clone(), { group: 'claw', size: [1.2 * s, H], rot, life, delay, erode: 0.9, dens: 0.95, hiDens: 1, heat: 0.85, heat2, pal2, fn, fnHi: fn });
    E.wait(delay).then(() => { E.spawn({ layer: 'glow', cell: 'glow', pal: 'drake', pos: at.clone(), s: 1.6 * s, life: 0.3, heat: 0.7, dens: 0.8 }); glints(at, { n: 3, r: 0.5 * s }); LT(at, 6, 0.15);
      for (let i = 0; i < E.count(4); i++) scaleBit(at.clone().add(V(R(-0.4, 0.4), R(-0.6, 0.6), 0).multiplyScalar(s)), { vel: V(R(-1.5, 1.5), R(0.5, 2), R(-0.5, 0.5)), s: 0.7 * s }); });
  }
  /** tiếng gầm: các CUNG sóng nối nhau lao về phía trước, nở to */
  function roar(at, dir, { n = 4, s = 1, delay = 0, speed = 3.2 } = {}) {
    const D = dir.clone().normalize();
    for (let i = 0; i < E.count(n); i++) {
      const o = { cell: E.pick('arc'), pos: at.clone(), vel: D.clone().multiplyScalar(speed), align: true, size: [1.0 * s, 0.9 * s], sz: q => 0.45 + q * 2.0, life: 0.6, delay: delay + i * 0.11, erode: 0.6 };
      E.spawn({ ...o, layer: 'deep', pal: 'drake', heat: 0.9, dens: 0.7 });
      E.spawn({ ...o, layer: 'fire', pal: 'drake', heat: 1.1, dens: 0.8, occ: 0.1 });
    }
    E.wait(delay).then(() => E.every(0.06, n * 0.11, () => LT(at, 6 * s, 0.06)));
  }
  function dust(at, { n = 4, s = 1, spread = 0.8 } = {}) {
    for (let i = 0; i < E.count(n); i++) E.spawn({ layer: 'smoke', cell: 'breath', pos: V(at.x + R(-1, 1) * spread, 0.15, at.z + R(-1, 1) * spread * 0.6), vel: V(R(-0.6, 0.6), R(0.3, 0.7), R(-0.3, 0.3)), drag: 1, s: R(0.8, 1.1) * s, sz: q => 0.6 + q * 1.1, life: R(0.9, 1.3), heat: 0.3, dens: 0.4, erode: 0.6 });
  }
  /** chạm đất của sao băng: chớp, vòng sáng phẳng, vảy bắn, vết cháy */
  function impact(at, s = 1) {
    const g = V(at.x, 0.06, at.z);
    E.spawn({ layer: 'glow', cell: 'glow', pal: 'drake', pos: V(at.x, 0.4, at.z), s: 2.2 * s, life: 0.35, heat: 0.8, dens: 1 });
    E.spawn({ layer: 'glow', cell: 'ring', pal: 'drake', pos: g, flat: true, s: 1.2 * s, sz: q => 0.4 + q * 1.6, life: 0.45, heat: 0.85, dens: 1 });
    E.spawn({ layer: 'glow', cell: 'ring', pal: 'aurum', pos: g, flat: true, s: 0.9 * s, sz: q => 0.4 + q * 1.4, life: 0.4, heat: 0.75, dens: 0.8, delay: 0.06 });
    scorchAt(g, { s: 0.8 * s, len: 0.6, rot: R(0, 3), life: 1.8 });
    for (let i = 0; i < E.count(4); i++) scaleBit(V(at.x, 0.3, at.z), { vel: V(R(-2, 2), R(1.5, 3), R(-1, 1)), s: 0.7 * s });
    dust(at, { n: 2, s: 0.8 * s, spread: 0.4 });
    LT(V(at.x, 0.5, at.z), 10 * s, 0.12);
  }
  /** sao băng rồng: đầu sáng trắng tím, đuôi chàm, vệt khí; chạm đất → impact */
  async function meteor(from, to, { s = 1, dur = 0.5, delay = 0 } = {}) {
    if (delay) await E.wait(delay);
    const v = to.clone().sub(from).divideScalar(dur);
    body(from.clone(), { group: 'meteor', size: [0.55 * s, 1.35 * s], vel: v, align: true, life: dur, erode: 0, dens: 0.9, hiDens: 1, heat: 1.15, pal2: 'drake', heat2: 1.35 });
    await E.every(0.03, dur, (u) => { const p = from.clone().lerp(to, u);
      E.spawn({ layer: 'fire', cell: 'breath', pal: 'drake', pos: p, vel: V(R(-0.2, 0.2), R(0, 0.3), 0), s: 0.35 * s, sz: q => 0.6 + q * 1.2, life: 0.4, heat: 1.05, dens: 0.6, erode: 0.8, occ: 0.1 });
      if (Math.random() < 0.4) E.spawn({ layer: 'glow', cell: 'spark', pal: 'aurum', pos: p, vel: V(R(-0.5, 0.5), R(-0.2, 0.5), R(-0.3, 0.3)), s: 0.16 * s, life: 0.5, heat: 0.85, dens: 1 }); });
    impact(to, s);
  }
  /** long châu: ngọc sáng, quầng, tia vàng bay vòng quanh */
  function pearl(at, { s = 1, life = 2, delay = 0 } = {}) {
    body(at.clone(), { cell: E.cellIdx.pearl, size: [0.75 * s, 0.75 * s], life, delay, erode: 0, dens: 0.95, hiDens: 1, heat: 1.45, pal2: 'drake', heat2: 1.4, sz: q => Math.min(1, q * 5) * (1 + 0.04 * Math.sin(E.time * 6)) });
    E.spawn({ layer: 'glow', cell: 'glow', pal: 'drake', pos: at.clone(), s: 2.0 * s, life, delay, heat: 0.65, dens: 0.8 });
    for (let i = 0; i < E.count(6); i++) { const a0 = i / 6 * 6.283, tilt = R(-0.6, 0.6);
      E.spawn({ layer: 'glow', cell: 'spark', pal: 'aurum', pos: at.clone(), s: 0.2 * s, life, delay, heat: 0.9, dens: 1,
        fn: (p, dt, q) => { const a = a0 + q * life * 3.2; p.pos.set(at.x + Math.cos(a) * 0.62 * s, at.y + Math.sin(a) * tilt * 0.62 * s, at.z + Math.sin(a) * 0.4 * s); } }); }
    E.wait(delay).then(() => E.every(0.06, life, () => LT(at, 4 * s, 0.07)));
  }

  // ── 16 hoạ tiết để xem ──
  const O = V(0, 0, 0);
  const MOTIFS = [
    { g: 0, n: 'Long khí', d: 'Dải long khí chàm viền vàng CUỘN XOẮN ỐC đi lên quanh người (không bốc thẳng như khí Giác Đấu), tia vàng lấp lánh.',
      run: async () => { E.spawn({ layer: 'glow', cell: 'ring', pal: 'aurum', pos: V(0, 0.05, 0), flat: true, s: 2.0, life: 2.2, heat: 0.6, dens: 0.6 });
        await E.every(0.3, 1.8, () => { qiCoil(V(0, 0.1, 0), { n: 3, r: 1.0, h: 2.2 }); glints(V(0, 1.2, 0), { n: 2, r: 0.9 }); LT(V(0, 1, 0), 5, 0.3); }); await E.wait(1.4); } },
    { g: 0, n: 'Vảy rồng', d: 'Vảy cá chép (đáy tròn, đỉnh nhọn, viền vàng) bung ra rồi rơi LẬT LẤP LÁNH — loé vàng mỗi lần quay mặt ra.',
      run: async () => { scalesBurst(V(-0.6, 1.3, 0), { n: 12, speed: 2.4 }); await E.wait(0.5); scalesBurst(V(0.8, 1.1, 0), { n: 12, speed: 2.4 }); await E.wait(1.8); } },
    { g: 0, n: 'Hơi thở rồng', d: 'Dòng khí rồng xoáy cuộn (thân chàm, lõi tím trắng, có sợi cuộn — không có ngọn rách như lửa), tia vàng xoắn ốc quanh trục.',
      run: async () => { await breathStream(V(-2.3, 1.3, 0.2), V(1, -0.12, -0.1), { dur: 1.5, speed: 5 }); await E.wait(0.8); } },
    { g: 0, n: 'Vuốt rồng', d: 'Ba vệt vuốt cong ))) quét từ trên xuống, lõi vàng, viền chàm; vảy văng ra (Long Trảo bản cũ có vệt tím).',
      run: async () => { clawRake(V(-1.3, 1.2, 0), { rot: -0.45 }); clawRake(V(0.1, 1.3, 0), { rot: 0.35, delay: 0.35, s: 1.1 }); clawRake(V(1.4, 1.1, 0), { rot: -0.2, delay: 0.7 }); await E.wait(1.8); } },
    { g: 0, n: 'Thân rồng uốn lượn', d: 'CON RỒNG năng lượng: đầu có sừng, râu, mắt vàng; thân 16 khúc có vây và vảy đi lại đúng đường của đầu → uốn lượn thật; rắc tia vàng + rụng vảy.',
      run: async () => { await serpent(t => V(-3.4 + t * 2.9, 1.3 + 0.45 * Math.sin(t * 3), -0.3 + 0.6 * Math.sin(t * 2.2 + 1)), { dur: 2.5, n: 16, s: 1.25 }); await E.wait(0.4); } },
    { g: 0, n: 'Tiếng gầm', d: 'Đầu rồng gầm: các CUNG sóng (không phải vòng tròn) nối nhau lao về phía trước và nở to; bụi dưới đất bị thổi.',
      run: async () => { const m = V(-1.8, 1.3, 0.2);
        body(m, { group: 'head', size: [1.0, 1.1], vel: V(0.12, 0, 0), align: true, life: 1.6, erode: 0.3, sz: q => Math.min(1, q * 6) * (1 + 0.05 * Math.sin(E.time * 30)) });
        roar(m.clone().add(V(0.5, 0, 0)), V(1, -0.05, 0), { n: 6, delay: 0.2 }); E.wait(0.4).then(() => dust(V(0.5, 0, 0), { n: 5, spread: 1.2 })); await E.wait(2.0); } },
    { g: 0, n: 'Sao băng nhỏ', d: 'Sao băng rồng (Draco Meteor bản cũ): đầu trắng tím, đuôi chàm, kéo vệt khí; chạm đất có vòng sáng + vết cháy + vảy văng.',
      run: async () => { for (let i = 0; i < 4; i++) meteor(V(-2.8 + i * 0.9, 3.4, -1), V(-1.2 + i * 0.9, 0.05, R(-0.4, 0.4)), { dur: 0.55, delay: i * 0.3 }); await E.wait(2.6); } },
    { g: 0, n: 'Long châu', d: 'Ngọc rồng (long châu) phát sáng, vân xoáy, quầng tím; tia vàng bay vòng quanh — dùng làm "đích" cho rồng đuổi ở Mega.',
      run: async () => { pearl(V(0, 1.4, 0), { s: 1.3, life: 2.2 }); qiCoil(V(0, 0.4, 0), { n: 4, r: 0.8, h: 1.6, delay: 0.3 }); await E.wait(2.5); } },
    // ── cho chiêu ──
    { g: 1, n: 'Vết rồng sau đòn', d: 'Sau khi trúng: 3 VẾT CÀO cháy trên đất (gân than vàng nguội dần), vảy rồng rơi lật lấp lánh xung quanh, khí chàm vương.',
      run: async () => { clawScar(V(-0.2, 0, 0.1), { s: 1.3, rot: 0.6 }); clawScar(V(0.7, 0, -0.2), { s: 0.9, rot: -0.4, delay: 0.1 });
        for (let i = 0; i < E.count(10); i++) scaleBit(V(R(-1.2, 1.2), R(1.4, 2.2), R(-0.6, 0.6)), { vel: V(R(-0.4, 0.4), R(-0.2, 0.4), 0), acc: V(0, -1.2, 0), drag: 1.8, life: 2, delay: R(0, 0.6) });
        E.every(0.25, 1.8, () => qiCoil(V(R(-1, 1), 0.1, R(-0.5, 0.5)), { n: 1, r: 0.3, h: 1, life: 1, s: 0.6 })); await E.wait(2.6); } },
    { g: 1, n: 'Long Tức', d: 'Đầu rồng năng lượng hiện ra, phun dòng khí xoáy về mục tiêu; mặt đất CHÁY thành vệt dài theo đường phun, trúng thì khí tung + vảy văng.',
      run: async () => { const m = V(-2.3, 1.3, 0.3), D = V(1, -0.18, -0.12);
        body(m, { group: 'head', size: [1.0, 1.1], vel: D.clone().normalize().multiplyScalar(0.12), align: true, life: 1.6, erode: 0.3, sz: q => Math.min(1, q * 6) });
        breathStream(m.clone().add(V(0.45, -0.05, 0)), D, { dur: 1.3, speed: 5.5, s: 1.1 });
        for (let i = 0; i < 5; i++) scorchAt(V(-1.3 + i * 0.75, 0, 0.1 - i * 0.08), { s: 0.7, len: 0.8, rot: Math.PI / 2, life: 2.2, delay: 0.15 + i * 0.12 });
        E.wait(0.5).then(() => E.every(0.2, 0.9, () => { scalesBurst(V(1.8, 0.9, -0.3), { n: 3, speed: 2 }); dust(V(1.8, 0, -0.3), { n: 1 }); })); await E.wait(2.3); } },
    { g: 1, n: 'Long Nộ nổ', d: 'Cầu khí chàm nén lại rồi NỔ: cung sóng gầm toả 4 phía, vảy bung, và một con RỒNG NHỎ vọt thẳng lên trời từ tâm nổ.',
      run: async () => { const c = V(0, 1.0, 0);
        await E.tween(0.45, u => { if (Math.random() < 0.6) E.spawn({ layer: 'fire', cell: 'breath', pal: 'drake', pos: c.clone().add(V(R(-1, 1), R(-1, 1), 0).multiplyScalar(1.2 * (1 - u))), vel: V(), s: 0.5, sz: q => 1 - q * 0.6, life: 0.2, heat: 1.2, dens: 0.8 }); LT(c, 4 + u * 6, 0.05); });
        E.spawn({ layer: 'glow', cell: 'glow', pal: 'drake', pos: c, s: 3, life: 0.4, heat: 0.85, dens: 1 }); scalesBurst(c, { n: 14, speed: 3.2 });
        for (const d of [V(1, 0.15, 0), V(-1, 0.15, 0), V(0.3, 1, 0), V(-0.3, 1, 0)]) roar(c.clone(), d, { n: 2, speed: 3, s: 0.8 });
        dust(V(0, 0, 0), { n: 5, spread: 1.2 });
        await serpent(t => V(Math.sin(t * 7) * 0.35, 0.8 + t * 2.6, Math.cos(t * 7) * 0.2), { dur: 1.0, n: 9, s: 0.75, lag: 0.045 }); await E.wait(0.6); } },
    { g: 1, n: 'Vệt đuôi rồng', d: 'Thân rồng QUÉT ngang sát đất thành vòng cung trước mặt (Dragon Tail): đuôi lướt tới đâu bụi + vảy tung tới đó, để lại vết cháy cong.',
      run: async () => { const P = t => { const a = 2.6 - t * 3.0; return V(Math.cos(a) * 2.1, 0.55 + 0.25 * Math.sin(t * 6), Math.sin(a) * 1.2); };
        const tw = serpent(P, { dur: 1.3, n: 14, s: 1.15, lag: 0.04 });
        E.every(0.1, 1.2, (u) => { const p = P(u * 1.3 - 0.25); if (u > 0.2) { dust(p, { n: 1, spread: 0.2 }); scorchAt(p, { s: 0.5, len: 0.7, rot: R(0, 3), life: 1.6 }); if (Math.random() < 0.6) scaleBit(p.clone(), { vel: V(R(-1, 1), R(1.5, 2.5), R(-0.5, 0.5)), s: 0.8 }); } }); await tw; await E.wait(0.9); } },
    { g: 1, n: 'Long Trảo', d: 'Hai cú vuốt khổng lồ cào CHÉO nhau (X) lên mục tiêu, lõi vàng trắng; trúng thì chớp chàm, vảy văng, 3 vết cào cháy in xuống đất.',
      run: async () => { const c = V(0.2, 1.2, 0); clawRake(c, { s: 1.4, rot: -0.55, heat2: 1.25 }); clawRake(c, { s: 1.4, rot: 0.55, delay: 0.22, heat2: 1.25 });
        await E.wait(0.3); scalesBurst(c, { n: 10, speed: 2.8 }); clawScar(V(0.2, 0, 0.2), { s: 1.3, rot: 0.6, delay: 0.05 }); clawScar(V(0.2, 0, 0.2), { s: 1.3, rot: -0.6, delay: 0.25 }); await E.wait(1.8); } },
    { g: 1, n: 'Thiên Long Giáng', d: 'Draco Meteor bản cũ: cầu khí bay vút lên trời rồi vỡ, MƯA sao băng rồng rơi xuống khắp vùng, mỗi viên có vòng sáng + vết cháy.',
      run: async () => { const a = V(-2.2, 0.8, 0.3), top = V(-0.2, 3.4, -1.2);
        await E.tween(0.55, (u) => { const p = a.clone().lerp(top, u); body(p, { group: 'meteor', size: [0.45, 1.0], vel: top.clone().sub(a).multiplyScalar(0.05), align: true, life: 0.06, erode: 0, heat2: 1.35, pal2: 'drake' }); if (Math.random() < 0.5) E.spawn({ layer: 'glow', cell: 'spark', pal: 'aurum', pos: p, s: 0.18, life: 0.4, heat: 0.85, dens: 1 }); });
        E.spawn({ layer: 'glow', cell: 'glow', pal: 'drake', pos: top, s: 2.6, life: 0.4, heat: 0.85, dens: 1 }); glints(top, { n: 6, r: 0.8 });
        for (let i = 0; i < E.count(9); i++) { const g = V(R(-2, 2), 0.05, R(-1, 0.8)); meteor(top.clone().add(V(R(-1, 1), R(-0.2, 0.3), 0)), g, { dur: R(0.45, 0.6), delay: 0.1 + i * 0.12, s: R(0.8, 1.1) }); }
        await E.wait(2.4); } },
    { g: 1, n: 'Long Quyển', d: 'Con rồng QUẤN XOẮN ỐC quanh mục tiêu đi lên, rồi siết lại; siết xong nổ chớp chàm + cung gầm + vảy bung.',
      run: async () => { const P = t => { const a = t * 6.2, r = 1.35 - Math.max(0, t - 1.3) * 1.3; return V(Math.cos(a) * r, 0.15 + t * 0.85, Math.sin(a) * r * 0.75); };
        await serpent(P, { dur: 1.9, n: 15, s: 1.05, lag: 0.04 });
        const c = V(0, 1.4, 0); E.spawn({ layer: 'glow', cell: 'glow', pal: 'drake', pos: c, s: 3, life: 0.4, heat: 0.85, dens: 1 }); scalesBurst(c, { n: 12, speed: 3 }); roar(c, V(0, 1, 0.2), { n: 3, s: 0.9 }); await E.wait(1.4); } },
    { g: 1, n: 'Thần Long', d: 'Chỉ cho Mega: long châu hiện trên cao; RỒNG VÀNG lớn 22 khúc trồi lên từ vòng long khí dưới đất, bay xoắn ốc đuổi ngọc; tới nơi gầm vang, mưa vảy vàng.',
      run: async () => { const pt = V(0, 2.9, -1.0), dur = 2.6; pearl(pt, { s: 1.2, life: dur + 0.6 });
        E.spawn({ layer: 'glow', cell: 'ring', pal: 'aurum', pos: V(0, 0.05, 0), flat: true, s: 3.0, life: dur, heat: 0.7, dens: 0.8 });
        E.every(0.35, 1.4, () => qiCoil(V(0, 0.1, 0), { n: 2, r: 1.6, h: 2, pal: 'aurum', pal2: 'drake' }));
        const P = t => { const a = -1.2 + t * 3.6, r = 2.1 - t * 0.55; return V(Math.cos(a) * r, 0.1 + t * 1.05, Math.sin(a) * r * 0.55 - t * 0.25); };
        const sp = serpent(P, { dur, n: 22, s: 1.35, lag: 0.045, pal: 'aurum', pal2: 'aurum', heat: 0.95, heat2: 0.95, shed: 0.3 });
        await E.wait(dur - 0.5); const h = P(dur - 0.5); roar(h, pt.clone().sub(h).add(V(0, 0.6, 0)), { n: 3, s: 1.1 });
        for (let i = 0; i < E.count(16); i++) scaleBit(V(R(-2.4, 2.4), R(2.6, 3.3), R(-1, 0.5)), { vel: V(R(-0.3, 0.3), 0, 0), acc: V(0, -1.4, 0), drag: 1.5, life: 1.8, delay: R(0, 0.5), pal: 'aurum', pal2: 'drake' });
        await sp; await E.wait(0.8); } },
  ];
  return { body, clawScar, serpent, qiCoil, breathStream, scorchAt, clawRake, roar, meteor, impact, pearl, scaleBit, scalesBurst, glints, MOTIFS };
}

export const DRAGON_TYPE = { key: 'dragon', vn: 'Rồng', color: '#5c3cec', fx: DRAGON_FX, ramps: { drake: DRAKE_RAMP, aurum: AURUM_RAMP }, shapes: dragonShapes,
  motifs: (THREE, E) => dragonKit(THREE, E).MOTIFS };
