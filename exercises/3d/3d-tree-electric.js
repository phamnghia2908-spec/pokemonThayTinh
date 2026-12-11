/**
 * 3d-tree-electric.js — HOẠ TIẾT HỆ ĐIỆN (bảng 16 hoạ tiết, bản thử 08/12).
 *
 * Ngôn ngữ hình hệ Điện (khác hẳn lửa/băng):
 *  • Đường GẤP KHÚC mảnh, lõi trắng, quầng vàng; có nhánh rẽ. Không có khối đặc.
 *  • NHẤP NHÁY: mỗi tia chỉ sống 1–3 khung hình rồi vẽ lại hình khác → điện "giật", không trôi mượt.
 *  • Xuất hiện TỨC THÌ (không mọc dần), tắt phụt; chớp sáng mạnh, ánh hắt lập loè như đèn chớp.
 *  • Hạt điện nhảy cóc (dịch chuyển giật), tia lửa điện văng và nảy trên đất.
 *  • Vết cháy trên đất hình cành cây (hình Lichtenberg), mây giông xám có chớp bên trong.
 *  • Màu: trắng → vàng chanh → vàng cam ở rìa; Mega thêm tím–xanh (sấm bão).
 */
export const ELEC_RAMP = [[0, '#0e0800'], [0.14, '#3a2400'], [0.28, '#8a5a00'], [0.42, '#d09000'], [0.56, '#f2c000'],
  [0.68, '#ffe020'], [0.8, '#fff27a'], [0.9, '#fffbd0'], [1, '#ffffff']];
export const STORM_RAMP = [[0, '#06041a'], [0.16, '#1e1260'], [0.32, '#4a2ab0'], [0.46, '#7a50ff'], [0.6, '#9a8cff'],
  [0.72, '#b8d0ff'], [0.84, '#e0f0ff'], [0.93, '#f8fcff'], [1, '#ffffff']];
export const ELEC_FX = { smokeA: [0.17, 0.17, 0.21], smokeB: [0.44, 0.44, 0.5], flow: 0, smokeFlow: 0.08, noiseAmt: 0, lightColor: '#fff0a0' };

export function elecShapes(E) {
  const { fbm, sm } = E.noise;
  let sd0 = 11;
  const rr = () => { sd0 = (sd0 * 16807) % 2147483647; return sd0 / 2147483647; };
  const R = (a, b) => a + rr() * (b - a);
  // đường gấp khúc bằng chia đôi + lệch ngẫu nhiên
  function zig(a, b, depth, amp) {
    let pts = [a, b];
    for (let d = 0; d < depth; d++) {
      const np = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
        const nx = -(y1 - y0), ny = x1 - x0, l = Math.hypot(nx, ny) || 1, o = R(-1, 1) * amp;
        np.push([mx + nx / l * o, my + ny / l * o], pts[i]);
      }
      pts = np; amp *= 0.55;
    }
    return pts;
  }
  function segDist(px, py, segs) {
    let best = 9, bw = 1;
    for (const [x0, y0, x1, y1, w] of segs) {
      const dx = x1 - x0, dy = y1 - y0, t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy || 1)));
      const d = Math.hypot(px - x0 - dx * t, py - y0 - dy * t) / w;
      if (d < best) { best = d; bw = w; }
    }
    return [best, bw];
  }
  const toSegs = (pts, w) => pts.slice(1).map((p, i) => [pts[i][0], pts[i][1], p[0], p[1], w]);
  /** đường điện: lõi mảnh trắng + quầng; bảng khoảng cách tính sẵn bằng đoạn thẳng */
  const lineCell = (segs, core = 0.022, halo = 0.13) => (u, v) => {
    const [d] = segDist(u, v, segs);
    const c = Math.exp(-((d / (core / 1)) ** 2)), h = Math.exp(-((d / (halo / 1)) ** 2)) * 0.42;
    return [Math.max(c, h), c];
  };
  const bolt = (nb) => {
    const main = zig([R(-0.1, 0.1), -0.97], [R(-0.1, 0.1), 0.97], 5, 0.42);
    let segs = toSegs(main, 1);
    for (let k = 0; k < nb; k++) {
      const i = 3 + ((rr() * (main.length - 8)) | 0), s = main[i];
      const end = [s[0] + R(-0.6, 0.6), Math.min(0.95, s[1] + R(0.2, 0.5))];
      segs = segs.concat(toSegs(zig(s, end, 3, 0.18), 0.6 / 0.6 * 1.6));
    }
    // w: hệ số nhân khoảng cách (nhánh mảnh hơn)
    return (u, v) => {
      let dm = 9, isB = 0;
      for (const [x0, y0, x1, y1, w] of segs) {
        const dx = x1 - x0, dy = y1 - y0, t = Math.max(0, Math.min(1, ((u - x0) * dx + (v - y0) * dy) / (dx * dx + dy * dy || 1)));
        const d = Math.hypot(u - x0 - dx * t, v - y0 - dy * t) * w;
        if (d < dm) { dm = d; isB = w > 1; }
      }
      const c = Math.exp(-((dm / 0.036) ** 2)), h = Math.exp(-((dm / 0.22) ** 2)) * (isB ? 0.3 : 0.58);
      const tip = sm(1.0, 0.85, Math.abs(v));
      return [Math.max(c, h) * tip, c * tip];
    };
  };
  const arc = () => { const pts = zig([-0.9, R(-0.3, 0.3)], [0.9, R(-0.3, 0.3)], 4, 0.5); return lineCell(toSegs(pts, 1), 0.03, 0.16); };
  const orb = (sd) => (u, v) => {
    const r = Math.hypot(u, v);
    if (r > 0.98) return [0, 0];
    const n = fbm(u * 2.2 + sd, v * 2.2 - sd, sd, 4), f = Math.pow(1 - Math.abs(n * 2 - 1), 10);
    const body = sm(0.75, 0.45, r), halo = Math.exp(-r * r * 3) * 0.5;
    return [Math.max(body * (0.35 + f), halo), Math.min(1, f * body * 1.2 + sm(0.35, 0, r))];
  };
  const zap = () => {
    const n = 5 + ((rr() * 3) | 0), segs = [];
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R(-0.3, 0.3), L = R(0.45, 0.95); segs.push(...toSegs(zig([0, 0], [Math.cos(a) * L, Math.sin(a) * L], 2, 0.12), 1)); }
    const f = lineCell(segs, 0.025, 0.1);
    return (u, v) => { const [d, h] = f(u, v), c = Math.exp(-(u * u + v * v) * 30); return [Math.max(d, c), Math.max(h, c)]; };
  };
  const lich = () => {
    const segs = [];
    const grow = (x, y, a, L, w, depth) => {
      if (depth > 5 || L < 0.04) return;
      const x1 = x + Math.cos(a) * L, y1 = y + Math.sin(a) * L;
      if (Math.hypot(x1, y1) > 0.95) return;
      segs.push([x, y, x1, y1, w]);
      grow(x1, y1, a + R(-0.5, 0.5), L * R(0.7, 0.95), w * 1.2, depth + 1);
      if (rr() < 0.55) grow(x1, y1, a + R(0.5, 1.1) * (rr() < 0.5 ? -1 : 1), L * R(0.5, 0.75), w * 1.45, depth + 1);
    };
    const n = 6 + ((rr() * 3) | 0);
    for (let i = 0; i < n; i++) grow(0, 0, i / n * 6.283 + R(-0.3, 0.3), R(0.18, 0.26), 1, 0);
    return (u, v) => {
      let dm = 9;
      for (const [x0, y0, x1, y1, w] of segs) {
        const dx = x1 - x0, dy = y1 - y0, t = Math.max(0, Math.min(1, ((u - x0) * dx + (v - y0) * dy) / (dx * dx + dy * dy || 1)));
        dm = Math.min(dm, Math.hypot(u - x0 - dx * t, v - y0 - dy * t) * w);
      }
      const c = Math.exp(-((dm / 0.03) ** 2)), h = Math.exp(-((dm / 0.09) ** 2)) * 0.5;
      return [Math.max(c, h, sm(0.25, 0, Math.hypot(u, v)) * 0.8), c];
    };
  };
  const zslash = (sd) => (u, v) => {
    const tri = Math.abs(((u * 4 + sd) % 1 + 1) % 1 - 0.5) * 2 - 0.5;
    const yc = 0.45 - 0.8 * u * u + tri * 0.12 * (1 - u * u);
    const d = Math.abs(v - yc), w = 0.045 * (1 - u * u) + 0.008;
    const c = Math.exp(-((d / w) ** 2)) * sm(1, 0.85, Math.abs(u)), h = Math.exp(-((d / (w * 4)) ** 2)) * 0.45 * sm(1, 0.8, Math.abs(u));
    return [Math.max(c, h), c];
  };
  const jring = () => { const pts = []; const n = 40; for (let i = 0; i <= n; i++) { const a = i / n * 6.283, r = 0.72 + (i % 2 ? 0.07 : -0.07) * (i === n ? 0 : 1) * R(0.5, 1.3); pts.push([Math.cos(a) * r, Math.sin(a) * r]); } pts[n] = pts[0]; return lineCell(toSegs(pts, 1), 0.02, 0.09); };
  const puff = (seed) => (u, v) => {
    let d = 0;
    for (const [x, y, r] of [[0, -0.1, 0.55], [-0.38, -0.2, 0.38], [0.4, -0.18, 0.4], [-0.15, 0.28, 0.4], [0.22, 0.3, 0.36]]) d = Math.max(d, 1 - Math.hypot(u - x, v - y) / r);
    const n = 1 - Math.abs(fbm(u * 3 + seed, v * 3, seed, 4) * 2 - 1);
    const m = sm(0, 0.45, d + (n - 0.5) * 0.35);
    return [m * (0.55 + 0.5 * n), 0];
  };
  const list = [];
  for (let i = 0; i < 14; i++) list.push({ name: 'bolt' + i, group: 'bolt', fn: bolt(i % 3 + 1) });
  for (let i = 0; i < 10; i++) list.push({ name: 'arc' + i, group: 'arc', fn: arc() });
  for (let i = 0; i < 3; i++) list.push({ name: 'orb' + i, group: 'orb', fn: orb(i * 3.3) });
  for (let i = 0; i < 4; i++) list.push({ name: 'zap' + i, group: 'zap', fn: zap() });
  for (let i = 0; i < 3; i++) list.push({ name: 'lich' + i, group: 'lich', fn: lich() });
  for (let i = 0; i < 2; i++) list.push({ name: 'zslash' + i, group: 'zslash', fn: zslash(i * 0.4) });
  for (let i = 0; i < 2; i++) list.push({ name: 'jring' + i, group: 'jring', fn: jring() });
  for (let i = 0; i < 2; i++) list.push({ name: 'puff' + i, group: 'puff', fn: puff(2 + i * 4) });
  return list.concat([
    { name: 'spark', fn: (u, v) => [Math.exp(-(u * u + v * v) * 14), 1] },
    { name: 'ring', fn: (u, v) => { const r = Math.hypot(u, v); return [Math.exp(-((r - 0.72) ** 2) * 60) + Math.exp(-((r - 0.72) ** 2) * 900) * 0.6, 1]; } },
    { name: 'streak', fn: (u, v) => [Math.exp(-u * u * 90) * sm(1, 0.3, Math.abs(v)), 1] },
    { name: 'glow', fn: (u, v) => { const r = Math.hypot(u, v); return [Math.max(0, Math.exp(-r * r * 3.5) - 0.03) * (1 - sm(0.8, 1, r)), 1]; } },
    { name: 'scorch', fn: (u, v) => { const r = Math.hypot(u, v); const n = fbm(u * 3, v * 3, 12, 4); return [sm(0.95, 0.35, r + (n - 0.5) * 0.6), n]; } },
  ]);
}

export function elecKit(THREE, E) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const R = (a, b) => a + Math.random() * (b - a);
  const flick = () => R(0.05, 0.1);
  const LT = (p, e, h) => E.light(p, e * 0.45, h);   // ánh điện mạnh, giảm để không nhuộm vàng cả sân

  /** 1 tia điện từ a tới b (hình gấp khúc vẽ sẵn, kéo giãn theo đoạn a→b); w = bề ngang */
  function bolt(a, b, { w = 0.9, life = flick(), cell = 'bolt', heat = 1.25, pal, delay = 0 } = {}) {
    const d = b.clone().sub(a), L = d.length();
    return E.spawn({ cell, pal, pos: a.clone().add(b).multiplyScalar(0.5), vel: d.normalize().multiplyScalar(0.12), align: true, rot: Math.random() < 0.5 ? 0 : Math.PI,
      size: [w * (Math.random() < 0.5 ? 1 : -1), L * 1.04], life, heat, occ: 0.05, erode: 0, delay });
  }
  /** tia nhấp nháy liên tục a()→b() trong dur giây (mỗi lần vẽ lại hình khác) */
  function crackle(a, b, { dur = 0.6, w = 0.9, rate = 0.06, n = 1, pal, cell = 'bolt', light = 6 } = {}) {
    return E.every(rate, dur, () => {
      const A = typeof a === 'function' ? a() : a, B = typeof b === 'function' ? b() : b;
      for (let i = 0; i < n; i++) bolt(A, B, { w: w * R(0.8, 1.2), life: rate * R(0.9, 1.6), pal, cell });
      LT(A.clone().lerp(B, 0.5), light * R(0.6, 1.2), 0.03);
    });
  }
  function flash(at, s = 1, life = 0.18, pal) {
    E.spawn({ layer: 'glow', cell: 'glow', pal, pos: at.clone(), s: 3.6 * s, sz: u => 0.8 + u * 0.4, life, heat: 0.9, dens: 1 });
    LT(at, 16 * s, 0.05);
  }
  /** vòng xung kích vàng mềm loang trên đất (như Thunderbolt / Bolt Strike bản cũ) */
  function groundRing(g, s = 1, life = 0.55, pal) {
    E.spawn({ layer: 'glow', cell: 'ring', pal, pos: V(g.x, 0.06, g.z), flat: true, s: 1.2 * s, sz: u => 0.5 + u * 2.6, life, heat: 0.8, dens: 1 });
    E.spawn({ layer: 'glow', cell: 'glow', pal, pos: V(g.x, 0.05, g.z), flat: true, s: 3 * s, life: life * 0.8, heat: 0.7, dens: 0.8 });
  }
  function zaps(at, { n = 3, r = 0.6, s = 1, pal } = {}) {
    for (let i = 0; i < E.count(n); i++) E.spawn({ cell: 'zap', pal, pos: at.clone().add(V(R(-r, r), R(-r, r) * 0.8, R(-r, r))), s: R(0.5, 0.9) * s, rot: R(0, 6.28), life: R(0.06, 0.12), heat: 1.25, occ: 0, erode: 0, delay: R(0, 0.15) });
  }
  /** tia lửa điện: văng, rơi, NẢY trên đất */
  function sparks(at, { n = 10, s = 1, speed = 6, pal } = {}) {
    for (let i = 0; i < E.count(n); i++) {
      const d = V(R(-1, 1), R(-0.1, 1.2), R(-1, 1)).normalize();
      E.spawn({ cell: 'streak', pal, pos: at.clone(), vel: d.multiplyScalar(R(0.5, 1) * speed * s), acc: V(0, -12, 0), drag: 1.2, size: [0.07 * s, 0.3 * s], align: true, stretch: 0.03,
        life: R(0.4, 0.8), heat: Math.random() < 0.4 ? 0.85 : 1.3, occ: 0, erode: 0, fn: (p) => { if (p.pos.y < 0.03 && p.vel.y < 0) { p.pos.y = 0.03; p.vel.y *= -0.45; p.vel.x *= 0.6; p.vel.z *= 0.6; } } });
    }
  }
  /** hạt điện nhảy cóc: đứng yên rồi giật sang chỗ khác */
  function hoppers(at, { n = 8, r = 1, s = 1, life = 1.2 } = {}) {
    for (let i = 0; i < E.count(n); i++) {
      const home = at.clone().add(V(R(-r, r), R(-r, r) * 0.7, R(-r, r) * 0.6));
      let t = 0;
      E.spawn({ cell: 'spark', pos: home.clone(), s: R(0.12, 0.2) * s, life: life * R(0.7, 1), heat: 1.35, occ: 0, erode: 0, delay: R(0, 0.3),
        fn: (p, dt) => { t += dt; if (t > 0.09) { t = 0; if (Math.random() < 0.6) p.pos.copy(home).add(V(R(-0.25, 0.25), R(-0.25, 0.25), R(-0.25, 0.25))); p.dens = Math.random() < 0.25 ? 0.2 : 1; } } });
    }
  }
  /** vết cháy cành cây trên đất: lúc đầu rực sáng, nguội dần thành vết đen */
  function lichMark(g, { s = 1, life = 1.8, rot = R(0, 6.28) } = {}) {
    const cell = E.pick('lich');
    E.spawn({ layer: 'smoke', cell, pos: V(g.x, 0.035, g.z), flat: true, s: 2.6 * s, rot, life: life + 0.6, heat: 0, dens: 0.85, erode: 0.3 });
    E.spawn({ layer: 'glow', cell, pos: V(g.x, 0.045, g.z), flat: true, s: 2.6 * s, rot, life: life * 0.6, heat: 0.95, dens: 1 });
  }
  function cloud(at, { n = 4, s = 1, life = [1.6, 2.2], delay = 0 } = {}) {
    for (let i = 0; i < E.count(n); i++)
      E.spawn({ layer: 'smoke', cell: 'puff', pos: at.clone().add(V(R(-1, 1) * 1.2 * s, R(-0.2, 0.3), R(-0.5, 0.5))), vel: V(R(-0.15, 0.15), R(0, 0.1), 0), drag: 0.5,
        s: R(1.4, 2) * s, sz: u => 0.7 + u * 0.5, spin: R(-0.2, 0.2), life: R(life[0], life[1]), heat: 0, dens: R(0.7, 0.9), erode: 0.6, delay: delay + i * 0.04 });
  }

  // ── 16 hoạ tiết để xem ──
  const O = V(0, 0, 0);
  const sky = (g) => V(g.x + R(-0.4, 0.4), 4.6, g.z + R(-0.3, 0.3));
  const MOTIFS = [
    { g: 0, n: 'Tia sét', d: 'Thân chính: đường gấp khúc lõi trắng, quầng vàng, có nhánh rẽ; nhấp nháy đổi hình liên tục (2–3 khung hình mỗi hình).',
      run: async () => { for (let k = 0; k < 3; k++) { const g = V(R(-0.6, 0.6), 0, 0); await crackle(sky(g), g, { dur: 0.35, w: 2.0, rate: 0.05, n: 1, light: 14 }); flash(V(g.x, 0.3, g.z), 0.8, 0.15); groundRing(g, 1); await E.wait(0.35); } } },
    { g: 0, n: 'Quả cầu điện', d: 'Cầu plasma có sợi điện cuộn bên trong, cung điện nhỏ bò quanh mặt cầu.',
      run: async () => { const c = V(0, 1.4, 0);
        E.spawn({ cell: 'orb0', pos: c, s: 1.6, spin: 2, life: 2, heat: 1.15, occ: 0.2, erode: 0, fn: (p) => { p.cell = E.cellIdx.orb0 + ((E.time * 20) | 0) % 3; } });
        E.spawn({ layer: 'glow', cell: 'glow', pos: c, s: 3, life: 2, heat: 0.75, dens: 0.8 });
        await E.every(0.05, 2, () => { const a = R(0, 6.28); E.spawn({ cell: 'arc', pos: c.clone().add(V(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.05)), s: R(0.5, 0.8), rot: a + Math.PI / 2, life: R(0.05, 0.1), heat: 1.25, occ: 0, erode: 0 }); LT(c, R(4, 8), 0.05); });
        await E.wait(0.4); } },
    { g: 0, n: 'Mây giông', d: 'Mây xám đậm (khác khói nâu của lửa), bên trong lập loè chớp sáng.',
      run: async () => { const c = V(0, 2.6, 0); cloud(c, { n: 6, s: 1 }); await E.every(0.12, 1.8, () => { if (Math.random() < 0.5) { E.spawn({ layer: 'glow', cell: 'glow', pos: c.clone().add(V(R(-1.2, 1.2), R(-0.2, 0.3), 0.6)), s: R(1.2, 2), life: 0.1, heat: 0.85, dens: 1 }); LT(c, 6, 0.03); } }); await E.wait(0.6); } },
    { g: 0, n: 'Tia lửa điện', d: 'Ngôi sao điện chớp + tia lửa văng ra, rơi và NẢY trên mặt đất.',
      run: async () => { for (let i = 0; i < 3; i++) { const c = V(R(-0.5, 0.5), 1.2, 0); zaps(c, { n: 2, r: 0.2 }); sparks(c, { n: 14 }); LT(c, 8, 0.05); await E.wait(0.55); } await E.wait(0.5); } },
    { g: 0, n: 'Hạt điện nhảy', d: 'Hạt sáng nhỏ không trôi mà GIẬT nhảy cóc, chớp tắt thất thường.',
      run: async () => { hoppers(V(0, 1.2, 0), { n: 14, r: 1.1, life: 1.8 }); await E.wait(2.2); } },
    { g: 0, n: 'Chớp sáng', d: 'Chớp trắng vàng rất ngắn + vòng điện răng cưa loé ra.',
      run: async () => { for (let i = 0; i < 2; i++) { flash(V(0, 1.2, 0), 1.3, 0.2); E.spawn({ cell: 'jring', pos: V(0, 1.2, 0), s: 1.2, sz: u => 0.5 + u * 1.6, rot: R(0, 6), life: 0.25, heat: 1.2, occ: 0, erode: 0 }); await E.wait(1.0); } } },
    { g: 0, n: 'Vết cháy cành cây', d: 'Sét đánh để lại vết hình cành cây trên đất: rực sáng lúc đầu rồi nguội thành vết đen.',
      run: async () => { lichMark(O, { s: 1.2, life: 2.0 }); flash(V(0, 0.4, 0), 0.6, 0.12); await E.wait(2.8); } },
    { g: 0, n: 'Ánh chớp hắt', d: 'Ánh vàng trắng hắt lên cột đá kiểu ĐÈN CHỚP: tắt bật giật cục, không chập chờn mềm như lửa.',
      run: async () => { E.spawn({ layer: 'glow', cell: 'glow', pos: V(-1.2, 0.8, -0.4), s: 1.2, life: 2, heat: 0.85, dens: 1 }); await E.every(0.07, 2, () => { if (Math.random() < 0.5) LT(V(-1.2, 0.5, -0.4), R(10, 18), 0.02); }); await E.wait(0.6); } },
    // ── cho chiêu ──
    { g: 1, n: 'Điện giật lan trên sàn', d: 'Cung điện bò sát đất giữa các điểm, nhảy từ chỗ này sang chỗ khác, để lại vết cháy nhỏ. Dùng sau khi trúng đòn.',
      run: async () => { const pts = []; for (let i = 0; i < 7; i++) { const a = R(0, 6.28), r = R(0.4, 2); pts.push(V(Math.cos(a) * r, 0.12, Math.sin(a) * r * 0.7)); }
        await E.every(0.06, 2.2, () => { const i = (Math.random() * pts.length) | 0, j = (i + 1 + ((Math.random() * 2) | 0)) % pts.length;
          if (pts[i].distanceTo(pts[j]) < 2.4) { bolt(pts[i], pts[j], { cell: 'arc', w: 0.8, life: R(0.05, 0.1) }); if (Math.random() < 0.15) { lichMark(pts[j], { s: 0.35, life: 0.8 }); sparks(pts[j], { n: 3, speed: 3 }); } LT(pts[i], 4, 0.03); } });
        await E.wait(0.5); } },
    { g: 1, n: 'Luồng điện phóng', d: '2–3 sợi sét song song nối liền từ miệng tới mục tiêu, đổi hình liên tục; tia lửa văng ở đầu trúng. Dùng cho Phóng Điện, Tia Sét.',
      run: async () => { const a = V(-2.8, 1.2, 0.6), b = V(2.2, 1.0, -0.6);
        flash(a, 0.5, 0.15);
        await crackle(a, b, { dur: 1.3, w: 1.1, rate: 0.05, n: 2, light: 10 });
        await E.wait(0.3); },
      also: null },
    { g: 1, n: 'Nổ điện', d: 'Chớp trắng, 8 tia sét bắn toả ra mọi hướng, vòng điện răng cưa, sao điện và tia lửa văng nảy. Dùng cho Đấm Sấm, Bom Điện.',
      run: async () => { const c = V(0, 1.2, 0); flash(c, 1.5, 0.25);
        E.spawn({ cell: 'jring', pos: c, s: 1, sz: u => 0.4 + u * 2.4, rot: R(0, 6), life: 0.3, heat: 1.2, occ: 0, erode: 0 });
        E.spawn({ cell: 'jring', pos: V(0, 0.06, 0), flat: true, s: 1, sz: u => 0.4 + u * 3, life: 0.35, heat: 1.15, occ: 0, erode: 0 });
        const dirs = []; for (let i = 0; i < 8; i++) dirs.push(V(R(-1, 1), R(-0.3, 1), R(-1, 1)).normalize());
        await E.every(0.045, 0.32, (u) => { for (const d of dirs) bolt(c, c.clone().addScaledVector(d, 1.0 + u * 1.6), { w: 0.7, life: 0.06 }); LT(c, 18, 0.03); });
        zaps(c, { n: 5, r: 1 }); sparks(c, { n: 20, speed: 7 }); groundRing(O, 1.4, 0.7); lichMark(O, { s: 1.1, life: 1.5 }); hoppers(c, { n: 8, r: 1.3, life: 0.8 }); await E.wait(1.5); } },
    { g: 1, n: 'Vệt đuôi điện', d: 'Đường bay để lại vệt sét gấp khúc nối các điểm vừa đi qua, lập loè rồi tắt. Dùng cho Lao Sấm, Quét Đuôi Điện.',
      run: async () => { const path = u => V(Math.cos(u * Math.PI * 1.6 + 2.6) * 2.0, 0.9 + Math.sin(u * Math.PI) * 0.9, Math.sin(u * Math.PI * 1.6 + 2.6) * 1.1);
        const hist = []; await E.tween(1.1, (u) => { const p = path(u); hist.push(p.clone()); if (hist.length > 14) hist.shift();
          E.spawn({ cell: 'orb0', pos: p, s: 0.6, life: 0.04, heat: 1.3, erode: 0 });
          if (hist.length > 3 && Math.random() < 0.7) { const i = (Math.random() * (hist.length - 3)) | 0; bolt(hist[i], hist[i + 3], { cell: 'arc', w: 0.45, life: R(0.05, 0.12) }); }
          if (Math.random() < 0.15) sparks(p, { n: 2, speed: 3 }); LT(p, R(4, 8), 0.03); });
        await E.wait(0.6); } },
    { g: 1, n: 'Vết chém điện', d: '3 vết chém răng cưa (đường gấp khúc theo vệt cào), loé trắng rồi giật tắt, sao điện ở đầu vết. Dùng cho Móng Sấm.',
      run: async () => { for (const tilt of [-0.55, 0.55]) { const c = V(0, 1.4, 0);
          for (let i = 0; i < 3; i++) { const p = c.clone().addScaledVector(E.camR, (i - 1) * 0.45);
            for (let k = 0; k < 3; k++) E.spawn({ cell: 'zslash', pos: p, size: [1.6, 2.0], rot: tilt, life: 0.07, delay: i * 0.04 + k * 0.08, heat: 1.25, occ: 0, erode: 0 }); }
          flash(c, 0.6, 0.12); zaps(c, { n: 3, r: 0.8 }); sparks(c, { n: 8, speed: 4 }); await E.wait(0.75); } } },
    { g: 1, n: 'Mưa sét', d: 'Mây giông phía trên, sét giáng xuống liên tiếp nhiều điểm, mỗi chỗ chớp sáng + vết cháy cành cây. Dùng cho Sấm Sét Giáng.',
      run: async () => { cloud(V(0, 4.4, -0.3), { n: 6, s: 1.2, life: [2.4, 2.8] });
        for (let i = 0; i < E.count(7); i++) { const g = V(R(-2, 2), 0, R(-1.2, 1)); await E.wait(R(0.12, 0.3));
          crackle(V(g.x + R(-0.5, 0.5), 4.2, g.z - 0.3), g, { dur: 0.2, w: 1.7, rate: 0.05, light: 14 }); flash(V(g.x, 0.4, g.z), 0.7, 0.12); groundRing(g, 0.7, 0.45); lichMark(g, { s: 0.6, life: 1.2 }); sparks(V(g.x, 0.1, g.z), { n: 5, speed: 4 }); }
        await E.wait(1.0); } },
    { g: 1, n: 'Lưới điện trên đất', d: 'Các cọc điện quanh sân nối nhau bằng sét thành hàng rào + sét nối vào tâm, đất phát sáng. Dùng cho Trường Điện, Bẫy Điện.',
      run: async () => { const n = 6, pts = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283; pts.push(V(Math.cos(a) * 1.9, 0.35, Math.sin(a) * 1.2)); }
        pts.forEach(p => E.spawn({ cell: 'orb1', pos: p, s: 0.55, life: 2.2, heat: 1.2, occ: 0.2, erode: 0 }));
        E.spawn({ layer: 'glow', cell: 'glow', pos: V(0, 0.05, 0), flat: true, s: 4.4, life: 2.2, heat: 0.7, dens: 0.6 });
        await E.every(0.05, 2.2, () => { for (let k = 0; k < 2; k++) { const i = (Math.random() * n) | 0; bolt(pts[i], pts[(i + 1) % n], { cell: 'arc', w: 0.5, life: R(0.05, 0.1) }); }
          if (Math.random() < 0.4) bolt(pts[(Math.random() * n) | 0], V(0, 0.6, 0), { cell: 'arc', w: 0.5, life: 0.06 }); LT(V(0, 0.5, 0), R(5, 9), 0.03); });
        await E.wait(0.4); } },
    { g: 1, n: 'Lõi sấm sét', d: 'Chỉ cho Mega: cầu plasma trắng tím, xúc tu sét dài vươn ra mọi phía, vòng điện quay, ánh chớp dồn dập (dải màu sấm bão tím–xanh).',
      run: async () => { const c = V(0, 1.7, 0), dur = 2.4;
        E.spawn({ cell: 'orb0', pal: 'storm', pos: c, s: 1.9, spin: 1.5, life: dur, heat: 1.0, occ: 0.3, erode: 0, fn: (p) => { p.cell = E.cellIdx.orb0 + ((E.time * 20) | 0) % 3; } });
        E.spawn({ layer: 'glow', cell: 'glow', pal: 'storm', pos: c, s: 3.6, life: dur, heat: 0.5, dens: 0.6 });
        await E.every(0.05, dur, () => { for (let k = 0; k < 3; k++) { const d = V(R(-1, 1), R(-1, 1), R(-0.4, 0.4)).normalize(); bolt(c, c.clone().addScaledVector(d, R(1.6, 2.6)), { pal: 'storm', w: 0.9, life: R(0.05, 0.1) }); }
          E.spawn({ cell: 'jring', pal: 'storm', pos: c, s: 2.2, rot: E.time * 3, life: 0.06, heat: 1.2, occ: 0, erode: 0 });
          if (Math.random() < 0.3) zaps(c, { n: 1, r: 1.6, pal: 'storm' }); LT(c, R(10, 20), 0.03); });
        await E.wait(0.4); } },
  ];
  return { bolt, crackle, groundRing, flash, zaps, sparks, hoppers, lichMark, cloud, MOTIFS };
}

export const ELEC_TYPE = { key: 'electric', vn: 'Điện', color: '#e0b000', fx: ELEC_FX, ramps: { elec: ELEC_RAMP, storm: STORM_RAMP }, shapes: elecShapes,
  motifs: (THREE, E) => elecKit(THREE, E).MOTIFS };
