/**
 * 3d-tree-fighting.js — HOẠ TIẾT HỆ GIÁC ĐẤU (bảng 16 hoạ tiết, bản thử 08/12).
 *
 * Học từ bản cũ: Đấm Hội Tâm = tụ KHÍ CAM bốc lên quanh người → lao vào → lõi sáng mềm ở nắm đấm → nổ: TIA TOẢ (burstLines),
 *   đốm khí cam mềm văng, 2 VÒNG cam/kem nở ra; Rolling Kick: vòng cam trên đất + vòm sáng; trạng thái Giác Đấu:
 *   SAO CAM xoay quanh đầu (choáng) + nhói đỏ.
 * Học từ mẫu ngoài (Street Fight VFX – Atom productions, cách làm đòn đánh "chắc tay" trong game đối kháng):
 *   khựng 1 nhịp lúc trúng, chớp sáng rất ngắn, vòng xung kích dày → mỏng, vệt quyền/cước (punch trail) theo đường đánh,
 *   đòn nặng có tia tốc độ toả + bụi đất + hố.
 * Ngôn ngữ hình hệ Giác Đấu: NHANH – GỌN – CHẮC: mọi thứ bật ra trong 0.1–0.3 giây rồi tắt; hình khối là sao nổ,
 *   vòng xung kích, vệt đánh cong; khí công cam vàng bốc lên như lửa nhưng mảnh và thẳng hơn. Màu: cam đỏ + vàng kem.
 */
export const KI_RAMP = [[0, '#1a0600'], [0.15, '#4a1000'], [0.3, '#8a2400'], [0.45, '#d04a10'], [0.58, '#f07a20'],
  [0.7, '#ffa840'], [0.82, '#ffd488'], [0.92, '#fff2d0'], [1, '#ffffff']];
export const GOLD_RAMP = [[0, '#141000'], [0.15, '#3a2c00'], [0.3, '#7a5a00'], [0.45, '#c09010'], [0.58, '#e8b828'],
  [0.7, '#ffd84a'], [0.82, '#ffec90'], [0.92, '#fff8d8'], [1, '#ffffff']];
export const FIGHTING_FX = { smokeA: [0.42, 0.34, 0.26], smokeB: [0.82, 0.74, 0.62], flow: 0.7, smokeFlow: 0.1, noiseAmt: 0.55, lightColor: '#ffa050', hiMask: 0.4 };

export function fightingShapes(E) {
  const { fbm, sm } = E.noise;
  let sd0 = 13;
  const rr = () => { sd0 = (sd0 * 16807) % 2147483647; return sd0 / 2147483647; };
  const R = (a, b) => a + rr() * (b - a);
  /** sao nổ va chạm: nhiều gai nhọn không đều + lõi tròn sáng */
  const burst = (sd) => {
    const n = 8 + ((rr() * 4) | 0), L = []; for (let i = 0; i < n; i++) L.push([i / n * 6.283 + R(-0.2, 0.2), R(0.55, 0.95), R(0.1, 0.18)]);
    return (u, v) => {
      const r = Math.hypot(u, v), th = Math.atan2(v, u);
      let a = sm(0.42, 0.2, r);
      for (const [ang, len, w] of L) { let d = Math.abs(((th - ang + Math.PI) % 6.283 + 6.283) % 6.283 - Math.PI); const ww = w * (1 - r / len); if (r < len && d < ww) a = Math.max(a, sm(ww, ww * 0.3, d)); }
      return [a, Math.min(1, sm(0.6, 0, r) * 0.9 + 0.25)];
    };
  };
  /** vòng xung kích dày, mép trong mềm, có nhiễu */
  const shock = (sd) => (u, v) => {
    const r = Math.hypot(u, v), n = fbm(Math.atan2(v, u) * 2 + sd, r * 3, sd, 3);
    const a = sm(0.55, 0.85, r) * sm(0.98, 0.88, r) * (0.65 + 0.35 * n);
    return [a, Math.exp(-(((r - 0.9) / 0.05) ** 2)) * 0.8 + 0.25];
  };
  /** vệt quyền: cung rộng mờ dần về đuôi (u−), đầu (u+) đậm sáng */
  const smear = (sd) => (u, v) => {
    const yc = 0.3 - 0.6 * u * u, t = (u + 1) / 2, w = 0.32 * Math.pow(t, 0.7) + 0.01, dv = v - yc, d = Math.abs(dv) / w;
    if (d > 1.05) return [0, 0];
    const n = fbm(u * 4 + sd, v * 8, sd, 3);
    const a = sm(1.05, 0.4, d) * Math.pow(t, 1.2) * (0.6 + 0.4 * n) * sm(1, 0.9, Math.abs(u));
    return [a, Math.min(1, 0.3 + t * 0.5 + sm(0.6, 0, d) * 0.2) * a];
  };
  /** tia tốc độ (vạch mảnh dài) */
  const speedline = () => (u, v) => { const a = Math.exp(-((u / 0.05) ** 2)) * sm(1, 0.3, Math.abs(v)) * (0.4 + 0.6 * (v + 1) / 2); return [a, a]; };
  /** khí công: ngọn khí dài, mảnh, thẳng đứng, gợn hai mép */
  const ki = (sd) => (u, v) => {
    const t = (v + 0.95) / 1.9;
    if (t < 0 || t > 1) return [0, 0];
    const x = u + (fbm(v * 2 + sd, sd, sd, 2) - 0.5) * 0.3 * t;
    const w = 0.3 * Math.pow(1 - t, 0.6) * sm(0, 0.15, t);
    const d = Math.abs(x) / Math.max(0.01, w);
    if (d > 1.05) return [0, 0];
    const n = fbm(u * 4 + sd, v * 3, sd + 2, 3);
    return [sm(1.05, 0.5, d) * (0.6 + 0.4 * n), Math.min(1, 0.3 + sm(0.8, 0, d) * 0.6 * (1 - t * 0.5))];
  };
  /** sao choáng 5 cánh */
  const star = () => (u, v) => {
    const r = Math.hypot(u, v), th = Math.atan2(v, u) + Math.PI / 2;
    const k = Math.cos(Math.PI / 5) / Math.cos(((th % (2 * Math.PI / 5)) + 2 * Math.PI / 5) % (2 * Math.PI / 5) - Math.PI / 5);
    const rad = 0.42 + 0.48 * Math.pow(Math.abs(Math.cos(th * 2.5)), 3);
    const d = r / rad;
    if (d > 1.04) return [0, 0];
    return [sm(1.04, 0.85, d), Math.min(1, 0.45 + sm(0.6, 0, d) * 0.55) * (k > 0 ? 1 : 1)];
  };
  /** vòm khiên tập trung: cầu trong, mép sáng, vân lục giác mờ */
  const dome = () => (u, v) => {
    const r = Math.hypot(u, v);
    if (r > 0.92) return [0, 0];
    const hx = Math.abs(Math.sin(u * 9) + Math.sin((u * 0.5 + v * 0.866) * 9) + Math.sin((u * 0.5 - v * 0.866) * 9));
    const rim = Math.exp(-(((r - 0.86) / 0.06) ** 2));
    return [Math.min(1, rim + 0.12 + sm(1.2, 2.5, hx) * 0.12 * r), Math.min(1, rim * 0.9 + 0.25)];
  };
  const crack = (sd) => {
    const S = [];
    const walk = (x, y, a, L, w, dp) => { for (let i = 0; i < 6; i++) { const nx = x + Math.cos(a) * L / 6, ny = y + Math.sin(a) * L / 6; S.push([x, y, nx, ny, w]); x = nx; y = ny; a += R(-0.5, 0.5); w *= 0.88; if (dp < 1 && rr() < 0.3) walk(x, y, a + R(-1, 1), L * 0.5, w * 0.7, dp + 1); } };
    for (let i = 0; i < 6; i++) walk(0, 0, i / 6 * 6.283 + R(-0.3, 0.3), R(0.6, 0.9), 0.045, 0);
    return (u, v) => { let a = 0; for (const [ax, ay, bx, by, w] of S) { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy))); const d = Math.hypot(u - ax - dx * t, v - ay - dy * t); if (d < w * 2) a = Math.max(a, sm(w * 2, w * 0.4, d)); }
      return [Math.max(a, sm(0.25, 0, Math.hypot(u, v)) * 0.8), 0.3]; };
  };
  const dust = (seed) => (u, v) => {
    let d = 0;
    for (const [x, y, r] of [[0, -0.1, 0.55], [-0.4, -0.22, 0.38], [0.42, -0.2, 0.4], [-0.16, 0.3, 0.42], [0.24, 0.28, 0.36]]) d = Math.max(d, 1 - Math.hypot(u - x, v - y) / r);
    const n = fbm(u * 3 + seed, v * 3, seed, 4);
    return [sm(0, 0.45, d + (n - 0.5) * 0.55) * (0.55 + 0.45 * n), 0];
  };
  const list = [];
  for (let i = 0; i < 3; i++) list.push({ name: 'burst' + i, group: 'burst', fn: burst(i) });
  for (let i = 0; i < 2; i++) list.push({ name: 'shock' + i, group: 'shock', fn: shock(i * 4) });
  for (let i = 0; i < 3; i++) list.push({ name: 'smear' + i, group: 'smear', fn: smear(i * 2) });
  list.push({ name: 'speedline', fn: speedline() });
  for (let i = 0; i < 6; i++) list.push({ name: 'ki' + i, group: 'ki', fn: ki(i * 1.7) });
  list.push({ name: 'star', fn: star() }, { name: 'dome', fn: dome() });
  for (let i = 0; i < 2; i++) list.push({ name: 'crack' + i, group: 'crack', fn: crack(i) });
  for (let i = 0; i < 3; i++) list.push({ name: 'dust' + i, group: 'dust', fn: dust(2 + i * 3) });
  return list.concat([
    { name: 'spark', fn: (u, v) => [Math.exp(-(u * u + v * v) * 14), 1] },
    { name: 'glow', fn: (u, v) => { const r = Math.hypot(u, v); return [Math.max(0, Math.exp(-r * r * 3.5) - 0.03) * (1 - sm(0.8, 1, r)), 1]; } },
  ]);
}

export function fightingKit(THREE, E) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const R = (a, b) => a + Math.random() * (b - a);
  const LT = (p, e, h) => E.light(p, e * 0.5, h);

  /** vật 2 lớp: thân cam đỏ (trộn thường) + sáng vàng kem */
  function body(pos, o = {}) {
    const cell = typeof o.cell === 'number' ? o.cell : E.pick(o.group || 'burst'), s = o.s || 1;
    const base = { cell, pos, vel: o.vel, acc: o.acc, drag: o.drag, size: o.size || [s, s], rot: o.rot ?? R(0, 6.28), spin: o.spin || 0, sz: o.sz, life: o.life || 0.3, pal: o.pal, flat: o.flat, align: o.align, fn: o.fn, delay: o.delay, erode: o.erode ?? 0.5 };
    return [E.spawn({ ...base, layer: 'deep', heat: (o.heat ?? 1) * 0.95, dens: o.dens ?? 0.7 }), E.spawn({ ...base, heat: (o.heat ?? 1) * 1.15, occ: 0.25, dens: o.hiDens ?? 0.9 })];
  }
  /** cú trúng chuẩn: khựng (chớp rất ngắn) → sao nổ + 2 vòng xung kích dày→mỏng + tia toả + đốm khí văng (Đấm Hội Tâm bản cũ) */
  function impact(at, { s = 1, lines = 10, ring = true, pal } = {}) {
    E.spawn({ layer: 'glow', cell: 'glow', pal, pos: at.clone(), s: 2.2 * s, sz: u => 0.5 + u * 0.6, life: 0.14, heat: 0.75, dens: 1 });
    body(at.clone(), { group: 'burst', pal, s: 1.4 * s, sz: u => 0.5 + Math.sqrt(u) * 0.9, life: 0.28, erode: 0.7 });
    if (ring) for (let i = 0; i < 2; i++) body(at.clone(), { group: 'shock', pal: i ? 'gold' : pal, s: 0.6 * s, sz: u => 0.4 + Math.sqrt(u) * (2.4 + i * 1.2), life: 0.32 + i * 0.08, dens: 0.55, hiDens: 0.7, erode: 0.9, delay: i * 0.04 });
    speedLines(at, { n: lines, s });
    for (let i = 0; i < E.count(6); i++) { const d = V(R(-1, 1), R(-0.4, 1), R(-1, 1)).normalize();
      body(at.clone(), { group: 'ki', pal, s: R(0.3, 0.5) * s, vel: d.multiplyScalar(R(2, 4.5) * s), drag: 3, life: R(0.3, 0.5), align: true, erode: 0.8 }); }
    LT(at, 10 * s, 0.06);
  }
  /** tia toả từ tâm (burstLines bản cũ) */
  function speedLines(at, { n = 10, s = 1, pal = 'gold' } = {}) {
    for (let i = 0; i < E.count(n); i++) { const a = R(0, 6.283), d = E.camR.clone().multiplyScalar(Math.cos(a)).addScaledVector(E.camU, Math.sin(a));
      E.spawn({ cell: 'speedline', pal, pos: at.clone().addScaledVector(d, 0.4 * s), vel: d.multiplyScalar(R(5, 8) * s), drag: 6, align: true, size: [0.26 * s, R(1.2, 1.9) * s], life: R(0.24, 0.34), heat: 1.2, occ: 0.1, dens: 1, erode: 0 }); }
  }
  /** vệt quyền / cước: cung mờ theo hướng đánh */
  function smearAt(at, { rot = 0, s = 1, life = 0.3, pal } = {}) {
    body(at.clone(), { group: 'smear', pal, size: [3.0 * s, 2.0 * s], rot, sz: q => Math.min(1, 0.5 + q * 5), life, dens: 0.6, hiDens: 0.8, erode: 0.9 });
  }
  /** khí công bốc lên quanh tâm (tụ khí cam bản cũ) */
  function aura(c, { dur = 1.5, r = 0.7, s = 1, rate = 0.03, pal } = {}) {
    return E.every(rate, dur, () => { const a = R(0, 6.28), rr = r * R(0.6, 1);
      body(V(c.x + Math.cos(a) * rr, c.y + R(0, 0.3), c.z + Math.sin(a) * rr * 0.6), { group: 'ki', pal, size: [0.45 * s, R(0.9, 1.4) * s], rot: R(-0.1, 0.1), vel: V(0, R(1.8, 3), 0), life: R(0.35, 0.55), sz: q => Math.min(1, q * 5) * (1 - q * 0.3), erode: 0.9 });
      if (Math.random() < 0.3) E.spawn({ cell: 'spark', pal: 'gold', pos: V(c.x + R(-r, r), c.y + R(0, 1), c.z), vel: V(0, R(1.5, 3), 0), s: 0.1, life: 0.5, heat: 1.2, occ: 0.1, erode: 0 });
      LT(V(c.x, c.y + 0.8, c.z), 4, 0.05); });
  }
  function groundRing(g, { s = 1, life = 0.5, delay = 0, pal } = {}) {
    body(V(g.x, 0.06, g.z), { group: 'shock', pal, s: 0.8 * s, flat: true, sz: u => 0.4 + Math.sqrt(u) * 3, life, dens: 0.5, hiDens: 0.75, erode: 0.9, delay });
  }
  function dust(g, { n = 4, s = 1, out = 1.4, delay = 0 } = {}) {
    for (let i = 0; i < E.count(n); i++) { const a = R(0, 6.28);
      E.spawn({ layer: 'smoke', cell: 'dust', pos: V(g.x + Math.cos(a) * 0.3, 0.2, g.z + Math.sin(a) * 0.3), vel: V(Math.cos(a) * out, R(0.2, 0.6), Math.sin(a) * out * 0.7), drag: 2,
        s: R(0.8, 1.2) * s, sz: u => 0.5 + u * 1.3, spin: R(-0.5, 0.5), life: R(0.8, 1.2), heat: 0, dens: R(0.5, 0.7), erode: 0.6, delay: delay + i * 0.02 }); }
  }
  function crackAt(g, { s = 1, life = 1.8, delay = 0 } = {}) {
    const cell = E.pick('crack'), rot = R(0, 6.28);
    E.spawn({ layer: 'deep', cell, pos: V(g.x, 0.03, g.z), flat: true, s: 2.2 * s, rot, sz: u => Math.min(1, 0.3 + u * 10), life, heat: 0.3, dens: 1, erode: 0.2, delay, fn: (p, dt, q) => { p.dens = Math.min(1, (1 - q) * 4); } });
    E.spawn({ cell, pos: V(g.x, 0.04, g.z), flat: true, s: 2.2 * s, rot, sz: u => Math.min(1, 0.3 + u * 10), life: life * 0.35, heat: 0.95, occ: 0, dens: 0.8, erode: 0.4, delay });
  }
  /** sao choáng bay vòng trên đầu (trạng thái Giác Đấu bản cũ) */
  function dizzy(c, { n = 3, r = 0.7, life = 2, s = 1 } = {}) {
    for (let i = 0; i < n; i++) { const a0 = i / n * 6.283;
      body(c.clone(), { cell: E.cellIdx.star, pal: 'gold', s: 0.4 * s, life, rot: 0, spin: 5, sz: q => Math.min(1, q * 8), erode: 0, heat: 1.0, dens: 0.9, hiDens: 0.9,
        fn: (p, dt, q) => { const a = a0 + q * 12; p.pos.set(c.x + Math.cos(a) * r, c.y + Math.sin(a * 2) * 0.08, c.z + Math.sin(a) * r * 0.5); } }); }
  }

  // ── 16 hoạ tiết để xem ──
  const O = V(0, 0, 0);
  const MOTIFS = [
    { g: 0, n: 'Đốm va chạm', d: 'Cú trúng chuẩn: chớp rất ngắn → sao nổ cam, 2 vòng xung kích cam/vàng kem nở ra, tia toả, đốm khí văng (Đấm Hội Tâm bản cũ).',
      run: async () => { for (let i = 0; i < 3; i++) { impact(V(R(-0.5, 0.5), R(1, 1.6), 0), { s: R(0.7, 1) }); await E.wait(0.55); } await E.wait(0.4); } },
    { g: 0, n: 'Vòng xung kích', d: 'Vòng xung kích dày → mỏng nối tiếp (đứng) + vòng cam lan trên đất (Rolling Kick bản cũ).',
      run: async () => { for (let i = 0; i < 3; i++) { body(V(0, 1.2, 0), { group: 'shock', s: 0.6, sz: u => 0.4 + Math.sqrt(u) * 3, life: 0.45, dens: 0.55, hiDens: 0.7, erode: 0.9 }); groundRing(O, { s: 1.1 }); await E.wait(0.5); } await E.wait(0.5); } },
    { g: 0, n: 'Vệt quyền', d: 'Vệt đánh cong mờ dần về đuôi theo đường quyền / cước (punch trail của mẫu ngoài), mỗi vệt kết thúc bằng 1 cú trúng nhỏ.',
      run: async () => { for (const rot of [0.3, -0.4, 1.6, -0.2]) { const c = V(R(-0.3, 0.3), R(1, 1.6), 0); smearAt(c, { rot }); await E.wait(0.12); impact(c.clone().addScaledVector(E.camR, Math.cos(rot) * 0.9).addScaledVector(E.camU, Math.sin(rot) * 0.9), { s: 0.5, lines: 5, ring: false }); await E.wait(0.35); } await E.wait(0.5); } },
    { g: 0, n: 'Tia tốc độ', d: 'Vạch tốc độ toả từ tâm, rất nhanh (burstLines bản cũ) — dùng chung cho mọi đòn mạnh.',
      run: async () => { for (let i = 0; i < 4; i++) { speedLines(V(0, 1.3, 0), { n: 16 }); await E.wait(0.4); } await E.wait(0.4); } },
    { g: 0, n: 'Khí công bốc', d: 'Tụ khí cam bốc lên quanh người (bản cũ): ngọn khí mảnh thẳng đứng + tia vàng bay lên.',
      run: () => aura(V(0, 0.05, 0), { dur: 2.0, r: 0.75 }).then(() => E.wait(0.6)) },
    { g: 0, n: 'Sao choáng', d: 'Trạng thái Giác Đấu bản cũ: sao vàng cam bay vòng trên đầu, thỉnh thoảng nhói sáng.',
      run: async () => { dizzy(V(0, 1.9, 0), { n: 3, life: 2.2 }); await E.every(0.5, 2, () => E.spawn({ layer: 'glow', cell: 'glow', pos: V(0, 1.2, 0), s: 1.6, life: 0.15, heat: 0.6, dens: 0.8 })); await E.wait(0.4); } },
    { g: 0, n: 'Bụi dậm chân', d: 'Dậm mạnh: bụi đất bung sát đất, vòng cam, vết nứt nhỏ.',
      run: async () => { for (let i = 0; i < 2; i++) { dust(O, { n: 6, out: 2 }); groundRing(O, { s: 1.2 }); crackAt(O, { s: 0.7, life: 1 }); LT(V(0, 0.3, 0), 6, 0.1); await E.wait(1.0); } await E.wait(0.4); } },
    { g: 0, n: 'Ánh cam hắt', d: 'Ánh cam nóng hắt lên cột đá, nhói theo nhịp đấm.',
      run: async () => { E.spawn({ layer: 'glow', cell: 'glow', pos: V(-1.2, 0.8, -0.4), s: 1.2, life: 2, heat: 0.65, dens: 1 }); await E.every(0.05, 2, u => LT(V(-1.2, 0.5, -0.4), 16 * Math.sin(Math.PI * u) * (0.8 + 0.2 * Math.abs(Math.sin(E.time * 8))), 0.05)); await E.wait(0.6); } },
    // ── cho chiêu ──
    { g: 1, n: 'Chấn động sau đòn', d: 'Sau khi trúng: đất nứt, bụi bung, vòng cam lan 2 lần, sao choáng bay trên đầu, tia lửa cam lả tả.',
      run: async () => { impact(V(0, 1.2, 0), { s: 1 }); crackAt(O, { s: 1.2, life: 2.4 }); dust(O, { n: 8, out: 2.2 }); groundRing(O, { s: 1.4 }); groundRing(O, { s: 1, delay: 0.25 });
        dizzy(V(0, 2.0, 0), { n: 3, life: 2.2 }); await E.every(0.1, 1.6, () => E.spawn({ cell: 'spark', pal: 'gold', pos: V(R(-1, 1), R(0.5, 1.8), R(-0.5, 0.5)), vel: V(R(-1, 1), R(0, 1.5), 0), acc: V(0, -6, 0), s: 0.12, life: 0.6, heat: 1.2, occ: 0.1, erode: 0 })); await E.wait(0.8); } },
    { g: 1, n: 'Chưởng khí', d: 'Quả cầu khí cam đặc, đuôi khí công kéo dài, tia vàng bám; đầu trúng nổ sao + vòng + tia toả. Dùng cho Chưởng Khí, Ba Động.',
      run: async () => { const a = V(-2.6, 1.2, 0.5), b = V(2.1, 1.0, -0.6), d = b.clone().sub(a).normalize();
        aura(V(-2.6, 0.05, 0.5), { dur: 0.5, r: 0.5 }); await E.wait(0.4);
        await E.tween(0.55, (u) => { const p = a.clone().lerp(b, u); body(p, { group: 'burst', s: 0.8, life: 0.06, erode: 0 }); E.spawn({ layer: 'glow', cell: 'glow', pos: p, s: 1.4, life: 0.06, heat: 0.7, dens: 0.9 });
          for (let i = 0; i < 2; i++) body(p.clone(), { group: 'ki', size: [0.5, 1.2], vel: d.clone().multiplyScalar(-2).add(V(R(-0.5, 0.5), R(-0.5, 0.5), 0)), align: true, rot: Math.PI, life: 0.3, erode: 0.9 }); LT(p, 5, 0.05); });
        impact(b, { s: 1.2, lines: 14 }); await E.wait(1.0); } },
    { g: 1, n: 'Đòn trời giáng', d: 'Đòn nặng: tụ khí → khựng → chớp lớn, sao nổ to, 3 vòng xung kích, tia toả dày, đất nứt + bụi bung + vòng cam trên đất. Dùng cho Đấm Hội Tâm, Song Quyền.',
      run: async () => { aura(V(0, 0.05, 0), { dur: 0.7, r: 0.6 }); await E.wait(0.75); const c = V(0, 1.0, 0);
        impact(c, { s: 1.6, lines: 20 }); body(c.clone(), { group: 'shock', pal: 'gold', s: 0.8, sz: u => 0.4 + Math.sqrt(u) * 5, life: 0.5, dens: 0.5, hiDens: 0.7, erode: 0.9, delay: 0.08 });
        crackAt(O, { s: 1.6, life: 2 }); dust(O, { n: 10, s: 1.3, out: 2.8 }); groundRing(O, { s: 1.8 }); await E.wait(1.6); } },
    { g: 1, n: 'Vệt cước', d: 'Cú đá vòng: vệt cước cong lớn + 2 bóng vọng mờ, cuối vệt là cú trúng; bụi bị quét theo. Dùng cho Cước Vòng, Đá Xoáy.',
      run: async () => { for (const sg of [1, -1]) { const c = V(0, 1.0, 0);
          for (let i = 0; i < 3; i++) body(c.clone(), { group: 'smear', size: [2.6, 1.8], rot: sg > 0 ? 0.25 : Math.PI - 0.25, sz: q => Math.min(1, 0.5 + q * 5), life: 0.28, dens: 0.6 - i * 0.18, hiDens: 0.8 - i * 0.25, erode: 0.9, delay: i * 0.04 });
          await E.wait(0.12); impact(c.clone().addScaledVector(E.camR, 1.2 * sg), { s: 0.8, lines: 8 }); dust(V(sg * 0.8, 0, 0), { n: 2, out: 1.5 * sg }); await E.wait(0.7); } await E.wait(0.4); } },
    { g: 1, n: 'Liên hoàn quyền', d: 'Đấm liên tục rất nhanh: nhiều vệt quyền ngắn đan nhau, cú trúng nhỏ dồn dập, cuối cùng 1 cú nổ lớn. Dùng cho Bách Liên Quyền.',
      run: async () => { const c = V(0.3, 1.2, 0); await E.every(0.07, 1.2, () => { const p = c.clone().add(V(R(-0.5, 0.5), R(-0.5, 0.5), 0)); smearAt(p.clone().addScaledVector(E.camR, -0.7), { rot: R(-0.3, 0.3), s: 0.55, life: 0.12 }); impact(p, { s: R(0.35, 0.55), lines: 3, ring: Math.random() < 0.4 }); });
        impact(c, { s: 1.4, lines: 16 }); groundRing(O, { s: 1.3 }); await E.wait(1.0); } },
    { g: 1, n: 'Cước xoáy', d: 'Xoay người đá: vòng vệt cước tròn quanh thân (2 tầng), vòng gió cam sát đất, bụi cuộn quanh. Dùng cho Cước Xoáy, Lốc Cước.',
      run: async () => { const c = V(0, 0.9, 0); await E.every(0.03, 1.2, (u) => { const a = u * 6.283 * 3;
          for (const h of [0, 0.6]) { const p = V(Math.cos(a + h * 3) * 1.0, c.y + h, Math.sin(a + h * 3) * 0.6); E.spawn({ layer: 'glow', cell: 'glow', pos: p, s: 0.6, life: 0.2, heat: 0.6, dens: 0.8 });
            body(p, { group: 'ki', size: [0.5, 1.0], vel: V(-Math.sin(a + h * 3), 0, Math.cos(a + h * 3) * 0.6).multiplyScalar(3), align: true, rot: Math.PI / 2, life: 0.25, erode: 0.9 }); }
          if (Math.random() < 0.25) dust(V(0, 0, 0), { n: 1, out: 1.6 }); LT(c, 5, 0.05); });
        groundRing(O, { s: 1.5 }); impact(V(1.1, 1.0, 0), { s: 0.9 }); await E.wait(1.0); } },
    { g: 1, n: 'Khiên tập trung', d: 'Đấm Hội Tâm bản cũ: vòm sáng vàng quanh người (vân lục giác mờ) trong lúc tụ khí; vỡ vòm thành vòng xung kích lớn rồi tung đòn.',
      run: async () => { const c = V(0, 1.0, 0), dur = 1.4;
        body(c.clone(), { cell: E.cellIdx.dome, pal: 'gold', s: 2.4, rot: 0, life: dur, sz: q => Math.min(1, q * 6) * (1 + 0.03 * Math.sin(E.time * 20)), dens: 0.4, hiDens: 0.7, erode: 0, heat: 1.0 });
        aura(V(0, 0.05, 0), { dur, r: 0.5 }); await E.wait(dur);
        for (let i = 0; i < 3; i++) body(c.clone(), { group: 'shock', pal: i % 2 ? 'gold' : undefined, s: 1.0, sz: u => 0.6 + Math.sqrt(u) * 3.5, life: 0.45, dens: 0.5, hiDens: 0.7, erode: 0.9, delay: i * 0.05 });
        impact(V(1.4, 1.1, -0.3), { s: 1.3, lines: 16 }); groundRing(O, { s: 1.5 }); await E.wait(1.0); } },
    { g: 1, n: 'Lõi chiến ý', d: 'Chỉ cho Mega: cột khí công cam vàng bùng lên cao, vòng xung kích dội ra liên tục, sao nổ quanh, đất nứt + bụi, vòm vàng mờ.',
      run: async () => { const c = V(0, 1.4, 0), dur = 2.4;
        E.spawn({ layer: 'glow', cell: 'glow', pos: c, s: 3.2, life: dur, heat: 0.55, dens: 0.8, sz: q => Math.min(1, q * 4) });
        body(c.clone(), { cell: E.cellIdx.dome, s: 3.2, rot: 0, life: dur, sz: q => Math.min(1, q * 4), dens: 0.3, hiDens: 0.5, erode: 0, heat: 1.0 });
        crackAt(O, { s: 1.8, life: dur }); aura(V(0, 0.05, 0), { dur, r: 0.9, s: 1.4, rate: 0.015 });
        await E.every(0.3, dur, () => { body(c.clone(), { group: 'shock', pal: Math.random() < 0.5 ? 'gold' : undefined, s: 1.0, sz: u => 0.6 + Math.sqrt(u) * 4, life: 0.5, dens: 0.45, hiDens: 0.6, erode: 0.9 });
          impact(c.clone().add(V(R(-1.4, 1.4), R(-0.6, 0.8), R(-0.3, 0.3))), { s: 0.6, lines: 5, ring: false }); groundRing(O, { s: 1.6 }); if (Math.random() < 0.5) dust(O, { n: 2, out: 2.2 }); LT(c, 10, 0.3); });
        await E.wait(0.4); } },
  ];
  return { body, impact, speedLines, smearAt, aura, groundRing, dust, crackAt, dizzy, MOTIFS };
}

export const FIGHTING_TYPE = { key: 'fighting', vn: 'Giác Đấu', color: '#d04a10', fx: FIGHTING_FX, ramps: { ki: KI_RAMP, gold: GOLD_RAMP }, shapes: fightingShapes,
  motifs: (THREE, E) => fightingKit(THREE, E).MOTIFS };
