/**
 * 3d-tree-bug.js — HOẠ TIẾT HỆ BỌ (bảng 16 hoạ tiết, bản thử 08/12).
 *
 * Học từ bản cũ: đốm sáng vàng xanh (lime) lấp lánh; Kéo Chữ X = 2 vệt chém bạc xanh bắt chéo; Sừng Khoan = lao tới, chớp
 *   trắng xanh, vòng vàng trên đất; Mega Savage Spin-Out = TƠ quấn vòng quanh mục tiêu + bụi phấn vàng xanh.
 * Học từ mẫu ngoài (SwarmEffectsFX – bầy côn trùng; Coreb Butterfly & Moth): bầy côn trùng bay theo ĐÀN quanh một tâm,
 *   mỗi con tự lượn lệch một chút, cánh rung rất nhanh; tấn công = cả bầy lao vào; tơ nhện căng thành sợi thẳng.
 * Ngôn ngữ hình hệ Bọ (KHÁC các hệ trước): là SINH VẬT NHỎ thật — con bọ có cánh vỗ (bề ngang nhấp nháy theo nhịp cánh),
 *   bay theo bầy; TƠ là đường thẳng mảnh căng giữa 2 điểm; mạng nhện; kim châm; kén. Màu: xanh lá vàng (lime) + nâu giáp + trắng tơ.
 */
export const LIME_RAMP = [[0, '#060a00'], [0.15, '#1a2600'], [0.3, '#3a5200'], [0.45, '#5f8a08'], [0.58, '#8ab818'],
  [0.7, '#b4dc30'], [0.82, '#dcf070'], [0.92, '#f6ffc8'], [1, '#ffffff']];
export const CHITIN_RAMP = [[0, '#080400'], [0.15, '#201000'], [0.3, '#462808'], [0.45, '#6e4214'], [0.58, '#946022'],
  [0.7, '#b88838'], [0.82, '#dcb868'], [0.92, '#f6e8c0'], [1, '#ffffff']];
export const SILK_RAMP = [[0, '#101010'], [0.15, '#2a2a26'], [0.3, '#504f48'], [0.45, '#7a7a70'], [0.58, '#a8a89c'],
  [0.7, '#cacabe'], [0.82, '#e6e6dc'], [0.92, '#f6f6f0'], [1, '#ffffff']];
export const BUG_FX = { smokeA: [0.32, 0.34, 0.14], smokeB: [0.78, 0.8, 0.52], flow: 0.5, smokeFlow: 0.12, noiseAmt: 0.25, lightColor: '#c8f040', hiMask: 0.75 };

export function bugShapes(E) {
  const { fbm, sm } = E.noise;
  const segT = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))); return [Math.hypot(px - ax - dx * t, py - ay - dy * t), t]; };
  /** con bọ nhìn từ trên (đầu hướng v+): bụng + ngực + đầu, 2 đôi cánh trong có gân, 6 chân, 2 râu */
  const insect = (sd) => (u, v) => {
    const body = Math.min(Math.hypot(u / 0.13, (v + 0.25) / 0.32), Math.hypot(u / 0.12, (v - 0.12) / 0.13), Math.hypot(u / 0.09, (v - 0.32) / 0.09));
    let a = sm(1.05, 0.85, body), g = a > 0 ? 0.28 + sm(0.6, 1, body) * 0.15 + Math.exp(-((u / 0.03) ** 2)) * 0.15 : 0;
    for (const s of [-1, 1]) {
      for (const [ang, L, W, y0] of [[1.15 + sd * 0.06, 0.82, 0.2, 0.14], [1.95, 0.62, 0.16, 0.04]]) {
        const dx = s * Math.sin(ang), dy = Math.cos(ang), cx = dx * L * 0.5, cy = y0 + dy * L * 0.5;
        const y = (u - cx) * dx + (v - cy) * dy, x = (u - cx) * dy - (v - cy) * dx;
        const d = Math.hypot(x / W, y / (L * 0.5));
        if (d < 1 && body > 0.9) { const vein = Math.exp(-((Math.sin(y * 18 + x * 6) * 0.5) ** 2) * 30) * 0.35;
          a = Math.max(a, sm(1, 0.8, d) * 0.55); g = Math.max(g, 0.62 + vein + sm(0.75, 1, d) * 0.25); }
      }
      for (let k = 0; k < 3; k++) { const [ld, lt] = segT(u, v, s * 0.08, 0.05 - k * 0.14, s * 0.3, 0.18 - k * 0.3); if (ld < 0.022) { a = Math.max(a, sm(0.022, 0.01, ld)); g = Math.max(g, 0.2); } void lt; }
      const [an] = segT(u, v, s * 0.03, 0.4, s * 0.18, 0.7); if (an < 0.018) { a = Math.max(a, 0.9); g = Math.max(g, 0.25); }
    }
    return [a, Math.min(1, g)];
  };
  /** mạng nhện (nằm phẳng): 10 nan + vòng xoắn võng xuống giữa các nan */
  const web = (sd) => (u, v) => {
    const r = Math.hypot(u, v), th = Math.atan2(v, u), N = 10, k = ((th / 6.283 * N) % 1 + 1) % 1, dk = Math.min(k, 1 - k) * 6.283 / N * r;
    let a = r < 0.95 ? Math.exp(-((dk / 0.011) ** 2)) : 0;
    const sag = 0.05 * Math.sin(k * Math.PI), rr = r + sag + th / 6.283 * 0.15, ph = ((rr / 0.15) % 1 + 1) % 1, dr = Math.min(ph, 1 - ph) * 0.15;
    if (r > 0.1 && r < 0.92) a = Math.max(a, Math.exp(-((dr / 0.008) ** 2)) * 0.85);
    const n = fbm(u * 3 + sd, v * 3, sd, 2);
    return [Math.min(1, a) * (0.7 + 0.3 * n) * sm(0.98, 0.85, r), 0.9];
  };
  /** sợi tơ: đường thẳng mảnh dọc v, hơi sáng */
  const thread = () => (u, v) => [Math.exp(-((u / 0.09) ** 2)) * sm(1, 0.9, Math.abs(v)), 0.85];
  /** kim châm: kim dài mảnh, mũi sáng ở v+ */
  const needle = () => (u, v) => { const t = (v + 1) / 2, w = 0.11 * Math.pow(1 - t, 0.6) + 0.005, d = Math.abs(u) / w; if (d > 1 || t < 0.02) return [0, 0]; return [sm(1, 0.6, d), Math.min(1, 0.45 + t * 0.55)]; };
  /** kéo chữ X: 2 lưỡi cong bắt chéo, sống sáng */
  const scissor = () => (u, v) => {
    let a = 0, g = 0;
    for (const s of [-1, 1]) { const x = u * Math.cos(s * 0.78) - v * Math.sin(s * 0.78), y = u * Math.sin(s * 0.78) + v * Math.cos(s * 0.78);
      const t = (y + 0.95) / 1.9; if (t < 0 || t > 1) continue; const cx = 0.16 * Math.sin(t * Math.PI), w = 0.1 * Math.pow(Math.sin(Math.PI * t), 0.6), d = Math.abs(x - cx) / Math.max(0.004, w);
      if (d < 1) { a = Math.max(a, sm(1, 0.4, d)); g = Math.max(g, 0.55 + sm(0.6, 0, d) * 0.45); } }
    return [a, g];
  };
  /** kén tơ: bầu dục quấn sợi chéo */
  const cocoon = (sd) => (u, v) => {
    const d = Math.hypot(u / 0.42, v / 0.9); if (d > 1) return [0, 0];
    const wrap = Math.pow(Math.abs(Math.sin((v * 9 + u * 6) + sd)), 8) * 0.4 + Math.pow(Math.abs(Math.sin((v * 7 - u * 8) + sd * 2)), 10) * 0.3;
    return [sm(1, 0.85, d), Math.min(1, 0.55 + wrap * 0.8 + (1 - d) * 0.1)];
  };
  /** mảnh giáp bọ: mảnh cong bóng */
  const chitin = (sd) => (u, v) => {
    const r1 = Math.hypot(u, v + 0.3), r2 = Math.hypot(u - 0.05 * sd, v + 0.75);
    const a = sm(0.82, 0.76, r1) * sm(0.52, 0.58, r2) * sm(0.7, 0.6, Math.abs(u));
    if (a <= 0) return [0, 0];
    return [a, Math.min(1, 0.3 + Math.exp(-(((r1 - 0.68) / 0.05) ** 2)) * 0.6)];
  };
  /** sừng khoan: sừng cong to, có gờ xoắn */
  const horn = () => (u, v) => {
    const t = (v + 0.95) / 1.9; if (t < 0 || t > 1) return [0, 0];
    const cx = -0.18 * t * t, w = 0.34 * Math.pow(1 - t, 0.85) + 0.01, x = u - cx, d = Math.abs(x) / w;
    if (d > 1) return [0, 0];
    const ridge = Math.pow(Math.abs(Math.sin(v * 9 + x * 4)), 6) * 0.15;
    return [sm(1, 0.85, d), Math.min(1, 0.35 + ridge + t * 0.35 + sm(0.6, 0, d) * 0.1)];
  };
  /** vảy phấn cánh: hạt hình thoi nhỏ */
  const dust = () => (u, v) => { const d = Math.abs(u) / 0.45 + Math.abs(v) / 0.8; return [sm(1, 0.6, d), 1]; };
  const smoke = (seed) => (u, v) => {
    let d = 0;
    for (const [x, y, r] of [[0, -0.1, 0.55], [-0.38, -0.2, 0.38], [0.4, -0.18, 0.4], [-0.15, 0.28, 0.4], [0.22, 0.3, 0.36]]) d = Math.max(d, 1 - Math.hypot(u - x, v - y) / r);
    const n = fbm(u * 2.5 + seed, v * 2.5, seed, 4);
    return [sm(0, 0.55, d + (n - 0.5) * 0.4) * (0.5 + 0.5 * n), 0];
  };
  const list = [];
  for (let i = 0; i < 3; i++) list.push({ name: 'insect' + i, group: 'insect', fn: insect(i) });
  for (let i = 0; i < 2; i++) list.push({ name: 'web' + i, group: 'web', fn: web(i * 3) });
  list.push({ name: 'thread', fn: thread() }, { name: 'needle', fn: needle() }, { name: 'scissor', fn: scissor() });
  for (let i = 0; i < 2; i++) list.push({ name: 'cocoon' + i, group: 'cocoon', fn: cocoon(i * 2) });
  for (let i = 0; i < 3; i++) list.push({ name: 'chitin' + i, group: 'chitin', fn: chitin(i - 1) });
  list.push({ name: 'horn', fn: horn() }, { name: 'dust', fn: dust() });
  for (let i = 0; i < 3; i++) list.push({ name: 'smoke' + i, group: 'smoke', fn: smoke(2 + i * 3) });
  return list.concat([
    { name: 'spark', fn: (u, v) => [Math.exp(-(u * u + v * v) * 14), 1] },
    { name: 'glint', fn: (u, v) => { const ax = Math.abs(u), ay = Math.abs(v); return [Math.min(1, Math.max(Math.exp(-((ax / 0.06) ** 2)) * sm(0.9, 0.1, ay), Math.exp(-((ay / 0.06) ** 2)) * sm(0.9, 0.1, ax)) + Math.exp(-(u * u + v * v) * 30)), 1]; } },
    { name: 'glow', fn: (u, v) => { const r = Math.hypot(u, v); return [Math.max(0, Math.exp(-r * r * 3.5) - 0.03) * (1 - sm(0.8, 1, r)), 1]; } },
  ]);
}

export function bugKit(THREE, E) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const R = (a, b) => a + Math.random() * (b - a);
  const LT = (p, e, h) => E.light(p, e * 0.5, h);
  const follow = (P) => (p, dt, q) => { const nx = P(q); p.vel.copy(nx).sub(p.pos).divideScalar(Math.max(dt, 1e-3)); p.pos.copy(nx).addScaledVector(p.vel, -dt); };

  function body(pos, o = {}) {
    const cell = typeof o.cell === 'number' ? o.cell : (typeof o.cell === 'string' ? E.cellIdx[o.cell] : E.pick(o.group || 'insect')), s = o.s || 1;
    const base = { cell, pos, vel: o.vel, acc: o.acc, drag: o.drag, size: o.size || [s, s], rot: o.rot ?? 0, spin: o.spin || 0, sz: o.sz, life: o.life || 1, flat: o.flat, align: o.align, delay: o.delay, erode: o.erode ?? 0.3 };
    const a = E.spawn({ ...base, layer: 'deep', pal: o.pal ?? 'chitin', heat: o.heat ?? 0.8, dens: o.dens ?? 0.95, fn: o.fn });
    const b = E.spawn({ ...base, pal: o.pal2 ?? 'lime', heat: o.heat2 ?? 0.9, occ: 0.15, dens: o.hiDens ?? 0.9, fn: o.fnHi || o.fn });
    return [a, b];
  }
  /** 1 con bọ bay theo đường P(q) (q 0..1), cánh vỗ = bề ngang nhấp nháy rất nhanh */
  function bug(P, { s = 1, life = 1.5, delay = 0, flap = 38, heat = 0.75 } = {}) {
    const W = 0.55 * s, ph = R(0, 6), mv = follow(P);
    const fn = (p, dt, q) => { mv(p, dt, q); p.w = W * (0.45 + 0.55 * Math.abs(Math.sin(E.time * flap + ph))); };
    body(P(0), { group: 'insect', size: [W, 0.55 * s], life, delay, align: true, erode: 0, heat, heat2: heat + 0.2, sz: q => Math.min(1, q * 10) * Math.min(1, (1 - q) * 10), fn, fnHi: fn });
  }
  /** BẦY: n con bay quanh tâm C(q); mỗi con lượn lệch riêng (Lissajous) → cả đàn như một đám mây sống */
  function swarm(C, { n = 14, life = 2, spread = 0.7, s = 0.8, delay = 0, speed = 1 } = {}) {
    for (let i = 0; i < E.count(n); i++) {
      const a = R(0, 6.28), b = R(0, 6.28), fx = R(2.5, 4.5) * speed, fy = R(3, 5) * speed, fz = R(2, 4) * speed, r = spread * R(0.5, 1.1);
      bug(q => { const t = q * life; return C(q).add(V(Math.sin(t * fx + a) * r, Math.sin(t * fy + b) * r * 0.6, Math.cos(t * fz + a) * r * 0.6)); }, { s: s * R(0.8, 1.2), life, delay: delay + R(0, 0.15) });
    }
    E.wait(delay).then(() => E.every(0.12, life, (u) => LT(C(u), 2.5, 0.12)));
  }
  function fireflies(at, { n = 8, r = 1.4, life = 2.4 } = {}) {
    for (let i = 0; i < E.count(n); i++) { const a = R(0, 6.28), f = R(0.8, 1.5), c = at.clone().add(V(R(-r, r), R(-0.3, 0.7), R(-r, r) * 0.5)), ph = R(0, 6);
      const P = q => c.clone().add(V(Math.sin(q * life * f + a) * 0.4, Math.sin(q * life * f * 1.3 + a) * 0.25, 0));
      bug(P, { s: 0.45, life, flap: 30 });
      E.spawn({ layer: 'glow', cell: 'glow', pal: 'lime', pos: P(0), s: 0.55, life, heat: 0.8, dens: 1, fn: (p, dt, q) => { p.pos.copy(P(q)).add(V(0, -0.06, 0)); p.dens = 0.25 + 0.75 * Math.max(0, Math.sin(E.time * 3 + ph)) ** 2; } }); }
  }
  /** sợi tơ căng thẳng từ a tới b: chuỗi đoạn ngắn hiện dần từ a (như được bắn ra), đứng yên rồi đứt */
  function threadLine(a, b, { dur = 0.25, life = 1.4, delay = 0, w = 0.12, n = 8 } = {}) {
    const D = b.clone().sub(a), L = D.length(), dir = D.clone().normalize(), seg = L / n;
    for (let i = 0; i < n; i++) { const c = a.clone().addScaledVector(dir, seg * (i + 0.5));
      const fn = (p, dt) => { p.pos.copy(c).addScaledVector(dir, -0.12 * dt); };
      body(c, { cell: 'thread', size: [w, seg * 1.25], vel: dir.clone().multiplyScalar(0.12), align: true, life: life - i * dur / n, delay: delay + i * dur / n, erode: 0.5, pal: 'silk', pal2: 'silk', heat: 1.0, heat2: 1.1, hiDens: 0.8, fn, fnHi: fn }); }
  }
  function webAt(at, { s = 1, life = 2.2, delay = 0, flat = true, rot = 0 } = {}) {
    body(flat ? V(at.x, 0.04, at.z) : at.clone(), { group: 'web', size: [2 * s, 2 * s], flat, rot, life, delay, erode: 0.4, pal: 'silk', pal2: 'silk', heat: 1.05, heat2: 1.15, hiDens: 0.9, sz: q => { const k = Math.min(1, q * life / 0.3); return 0.3 + 0.7 * (1 - (1 - k) ** 3); } });
  }
  function wingDust(at, { n = 10, r = 0.8, s = 1, life = [0.8, 1.4], delay = 0 } = {}) {
    for (let i = 0; i < E.count(n); i++) E.spawn({ layer: 'glow', cell: 'dust', pal: Math.random() < 0.7 ? 'lime' : 'chitin', pos: at.clone().add(V(R(-r, r), R(-r, r) * 0.7, R(-r, r) * 0.5)), vel: V(R(-0.3, 0.3), R(-0.5, -0.1), 0), s: R(0.1, 0.18) * s, rot: R(0, 6), spin: R(-6, 6), life: R(life[0], life[1]), heat: 0.85, dens: 1, delay: delay + R(0, 0.4), fn: (p) => { p.dens = 0.4 + 0.6 * Math.abs(Math.sin(E.time * 8 + p.seed * 20)); } });
  }
  function pollen(at, { n = 3, s = 1, spread = 0.6 } = {}) {
    for (let i = 0; i < E.count(n); i++) E.spawn({ layer: 'smoke', cell: 'smoke', pos: at.clone().add(V(R(-1, 1) * spread, R(0, 0.3), R(-1, 1) * spread * 0.5)), vel: V(R(-0.3, 0.3), R(0.1, 0.4), 0), drag: 1, s: R(0.7, 1) * s, sz: q => 0.6 + q, life: R(1, 1.5), heat: 0.4, dens: 0.4, erode: 0.6 });
  }
  /** kim châm bay theo đường cong nhẹ, cắm vào thì loé + phấn */
  function needle(a, b, { delay = 0, dur = 0.35, s = 1, arc = 0.4 } = {}) {
    const side = V(R(-1, 1), R(0.2, 1), 0).normalize().multiplyScalar(arc), P = q => a.clone().lerp(b, q).addScaledVector(side, Math.sin(Math.PI * q));
    body(a.clone(), { cell: 'needle', size: [0.24 * s, 1.0 * s], life: dur, delay, align: true, erode: 0, pal: 'lime', heat: 0.85, heat2: 1.1, fn: follow(P), fnHi: follow(P) });
    E.wait(delay + dur).then(() => { E.spawn({ layer: 'glow', cell: 'glint', pal: 'lime', pos: b.clone(), s: 0.5 * s, rot: R(0, 1), life: 0.25, heat: 0.85, dens: 1 }); wingDust(b, { n: 2, r: 0.2 }); });
  }
  function chitinBurst(at, { n = 7, speed = 3, s = 1 } = {}) {
    for (let i = 0; i < E.count(n); i++) body(at.clone(), { group: 'chitin', size: [0.32 * s, 0.32 * s], vel: V(R(-1, 1), R(0, 1), R(-0.5, 0.5)).normalize().multiplyScalar(speed * R(0.6, 1)), acc: V(0, -6, 0), drag: 0.8, rot: R(0, 6), spin: R(-8, 8), life: R(0.7, 1), erode: 0.2, heat: 0.9, pal2: 'chitin', heat2: 1.15 });
  }
  /** kéo chữ X: hiện ra nhanh, nở to, sáng bạc xanh */
  function scissorX(c, { s = 1, delay = 0, life = 0.5, rot = 0 } = {}) {
    body(c.clone(), { cell: 'scissor', size: [1.8 * s, 1.8 * s], rot, life, delay, erode: 0.8, pal: 'lime', pal2: 'silk', heat: 0.95, heat2: 1.15, sz: q => 0.4 + 0.6 * Math.min(1, q / 0.12) });
    E.wait(delay).then(() => { E.spawn({ layer: 'glow', cell: 'glow', pal: 'lime', pos: c.clone(), s: 1.6 * s, life: 0.3, heat: 0.8, dens: 0.9 }); wingDust(c, { n: 6, r: 0.6 }); LT(c, 8, 0.12); });
  }

  // ── 16 hoạ tiết để xem ──
  const O = V(0, 0, 0);
  const MOTIFS = [
    { g: 0, n: 'Bầy côn trùng', d: 'Bầy bọ cánh xanh BAY THEO ĐÀN quanh một tâm đang lượn hình số 8; mỗi con tự lượn lệch, cánh vỗ nhấp nháy rất nhanh (mẫu ngoài: insect swarm).',
      run: async () => { swarm(q => V(Math.sin(q * 6.28) * 1.4, 1.3 + Math.sin(q * 12.56) * 0.3, 0), { n: 16, life: 2.4 }); await E.wait(2.6); } },
    { g: 0, n: 'Đom đóm', d: 'Đom đóm nhỏ lượn chậm, đuôi sáng xanh vàng phập phồng (sáng lên rồi tắt) — điểm sáng "sống", không phải tia lấp lánh.',
      run: async () => { fireflies(V(0, 1.0, 0), { n: 9 }); await E.wait(2.6); } },
    { g: 0, n: 'Mạng nhện', d: 'Mạng nhện trắng (10 nan + sợi xoắn võng) giăng ra trên mặt đất và một tấm đứng trước mặt.',
      run: async () => { webAt(V(-0.6, 0, 0), { s: 1.5, life: 2.4 }); webAt(V(0.9, 1.3, 0), { s: 1.0, flat: false, life: 2.2, delay: 0.3, rot: 0.3 }); await E.wait(2.6); } },
    { g: 0, n: 'Sợi tơ bắn', d: 'Sợi tơ trắng bắn ra thành đường THẲNG CĂNG từ một điểm tới nhiều chỗ, dính lại rồi đứt (Savage Spin-Out cũ có tơ).',
      run: async () => { const c = V(-1.6, 1.2, 0); for (let i = 0; i < 6; i++) { const a = -0.9 + i * 0.36; threadLine(c, c.clone().add(V(Math.cos(a) * 3, Math.sin(a) * 1.6, R(-0.3, 0.3))), { delay: i * 0.12, life: 1.6 }); } await E.wait(2.3); } },
    { g: 0, n: 'Kim châm', d: 'Kim châm mảnh mũi sáng bay theo đường hơi cong, cắm vào thì loé nhỏ + phấn (Phi Châm).',
      run: async () => { for (let i = 0; i < E.count(10); i++) needle(V(-2.2, R(0.8, 1.6), R(-0.3, 0.3)), V(1.2 + R(-0.3, 0.3), R(0.7, 1.7), R(-0.2, 0.2)), { delay: i * 0.12 }); await E.wait(2.0); } },
    { g: 0, n: 'Bụi phấn cánh', d: 'Phấn cánh hình thoi nhỏ xíu lấp lánh rơi chậm, xoay, nhấp nháy + mây phấn vàng xanh (đốm sáng lime bản cũ).',
      run: async () => { E.every(0.25, 1.6, () => { wingDust(V(R(-1, 1), 1.6, 0), { n: 5, r: 0.6 }); }); pollen(V(0, 0.6, 0), { n: 4, spread: 1 }); await E.wait(2.4); } },
    { g: 0, n: 'Kén tơ', d: 'Kén tơ trắng quấn chéo treo lơ lửng, phập phồng, rồi NỨT: mảnh giáp + bọ con bay ra.',
      run: async () => { const c = V(0, 1.3, 0); body(c, { group: 'cocoon', size: [0.9, 1.4], life: 1.4, pal: 'silk', pal2: 'silk', heat: 1.25, heat2: 1.05, hiDens: 0.7, sz: q => Math.min(1, q * 6) * (1 + 0.05 * Math.sin(E.time * 9)) });
        threadLine(c.clone().add(V(0, 0.7, 0)), c.clone().add(V(0, 2.2, 0)), { life: 2, n: 4 }); await E.wait(1.3);
        chitinBurst(c, { n: 8 }); wingDust(c, { n: 8 }); for (let i = 0; i < E.count(5); i++) { const d = V(R(-1, 1), R(-0.2, 1), 0).normalize(); bug(q => c.clone().addScaledVector(d, q * 2.4).add(V(0, Math.sin(q * 9) * 0.2, 0)), { s: 0.5, life: 1.1 }); } await E.wait(1.2); } },
    { g: 0, n: 'Mảnh giáp', d: 'Mảnh vỏ giáp nâu bóng cong (viền sáng) văng tung và xoay khi trúng mạnh.',
      run: async () => { chitinBurst(V(-0.6, 1.2, 0), { n: 9 }); await E.wait(0.5); chitinBurst(V(0.8, 1.1, 0), { n: 9 }); await E.wait(1.3); } },
    // ── cho chiêu ──
    { g: 1, n: 'Bọ bám sau đòn', d: 'Sau khi trúng: vài con bọ nhỏ còn bay vo ve quanh mục tiêu, sợi tơ dính từ mục tiêu xuống đất, phấn rơi lấp lánh.',
      run: async () => { const c = V(0, 1.0, 0); swarm(() => c.clone(), { n: 6, life: 2.4, spread: 0.9, s: 0.55 });
        for (let i = 0; i < 4; i++) threadLine(c.clone().add(V(R(-0.4, 0.4), R(-0.2, 0.3), 0)), V(R(-1.6, 1.6), 0.02, R(-0.6, 0.6)), { life: 2.2, delay: i * 0.1, w: 0.08, n: 6 });
        E.every(0.35, 2, () => wingDust(c, { n: 2, r: 0.8 })); webAt(O, { s: 0.9, life: 2.4 }); await E.wait(2.6); } },
    { g: 1, n: 'Kéo Chữ X', d: 'Kéo Chữ X bản cũ: hai lưỡi bạc xanh BẮT CHÉO hiện ra cắt, chớp lime, mảnh giáp + phấn văng.',
      run: async () => { const c = V(0.3, 1.2, 0); scissorX(c, { s: 1.2 }); await E.wait(0.12); chitinBurst(c, { n: 6, s: 0.8 }); await E.wait(0.5); scissorX(c, { s: 0.9, rot: 0.3 }); await E.wait(1.0); } },
    { g: 1, n: 'Phi Châm', d: 'Mưa kim châm bắn liên tục theo nhiều đường cong hội tụ vào mục tiêu, mỗi kim loé nhỏ khi cắm.',
      run: async () => { const b = V(1.0, 1.2, -0.2); for (let i = 0; i < E.count(16); i++) needle(V(-2.2, R(0.6, 1.8), R(-0.4, 0.4)), b.clone().add(V(R(-0.35, 0.35), R(-0.35, 0.35), 0)), { delay: i * 0.06, arc: R(0.3, 0.9) });
        await E.wait(1.2); chitinBurst(b, { n: 5 }); await E.wait(0.8); } },
    { g: 1, n: 'Tơ Quấn', d: 'Sợi tơ cuốn XOẮN ỐC quanh mục tiêu từ chân lên đầu, rồi bọc kín thành kén trắng (Savage Spin-Out cũ có tơ quấn).',
      run: async () => { const c = V(0.2, 0, 0), N = E.count(26);
        for (let i = 0; i < N; i++) { const a0 = i * 0.55, a1 = a0 + 0.55, y0 = 0.15 + i * 0.075, y1 = y0 + 0.075; const p0 = V(c.x + Math.cos(a0) * 0.75, y0, c.z + Math.sin(a0) * 0.45), p1 = V(c.x + Math.cos(a1) * 0.75, y1, c.z + Math.sin(a1) * 0.45);
          threadLine(p0, p1, { n: 1, life: 1.6 - i * 0.02, delay: i * 0.035, w: 0.1, dur: 0.01 }); }
        await E.wait(N * 0.035); body(V(c.x, 1.1, c.z), { group: 'cocoon', size: [1.2, 2.1], life: 1.1, pal: 'silk', pal2: 'silk', heat: 1.25, heat2: 1.05, hiDens: 0.7, sz: q => Math.min(1, q * 8) });
        wingDust(V(c.x, 1.1, c.z), { n: 6, r: 0.8 }); await E.wait(1.2); } },
    { g: 1, n: 'Bầy Bọ Lao', d: 'Bầy bọ tụ lại sau người niệm rồi cả đàn LAO vào mục tiêu như một dòng, va xong toả ra vo ve.',
      run: async () => { const a = V(-2.0, 1.4, 0.3), b = V(1.0, 1.1, -0.2);
        swarm(q => q < 0.4 ? a.clone() : a.clone().lerp(b, Math.min(1, (q - 0.4) / 0.25)), { n: 18, life: 2.0, spread: 0.6, s: 0.7, speed: 1.4 });
        await E.wait(1.35); E.spawn({ layer: 'glow', cell: 'glow', pal: 'lime', pos: b, s: 2, life: 0.3, heat: 0.8, dens: 0.9 }); chitinBurst(b, { n: 5 }); pollen(b, { n: 2 }); await E.wait(1.0); } },
    { g: 1, n: 'Lưới Nhện', d: 'Cục tơ bay tới rồi BUNG thành tấm lưới trùm lên mục tiêu, kéo sợi neo xuống đất; dưới đất giăng mạng.',
      run: async () => { const a = V(-2.0, 1.2, 0.3), b = V(0.8, 1.2, 0);
        await E.tween(0.4, u => { const p = a.clone().lerp(b, u); p.y += Math.sin(Math.PI * u) * 0.5; E.spawn({ layer: 'fire', cell: 'cocoon0', pal: 'silk', pos: p, s: 0.4, life: 0.05, heat: 1.1, dens: 1 }); });
        webAt(b, { s: 1.4, flat: false, life: 2.0 }); webAt(V(b.x, 0, b.z), { s: 1.6, life: 2.1 });
        for (let i = 0; i < 4; i++) { const ang = i / 4 * 6.283 + 0.4; threadLine(b.clone().add(V(Math.cos(ang) * 0.9, Math.sin(ang) * 0.9, 0)), V(b.x + Math.cos(ang) * 1.7, 0.02, b.z + R(-0.4, 0.4)), { life: 1.9, w: 0.08, n: 5 }); }
        await E.wait(2.1); } },
    { g: 1, n: 'Sừng Khoan', d: 'Sừng Khoan bản cũ: sừng nâu xanh to lao tới, gió tơ xoắn quanh sừng; đâm trúng → chớp trắng xanh, giáp vỡ, phấn bung.',
      run: async () => { const a = V(-2.4, 1.1, 0.3), b = V(0.9, 1.1, -0.1), D = b.clone().sub(a);
        const hp = q => a.clone().lerp(b, q * q);
        body(a.clone(), { cell: 'horn', size: [0.8, 1.5], life: 0.5, align: true, erode: 0, heat: 0.95, heat2: 0.9, fn: follow(hp), fnHi: follow(hp) });
        E.every(0.03, 0.5, (u) => { const p = hp(u), ang = u * 30; const off = V(0, Math.cos(ang) * 0.4, Math.sin(ang) * 0.4); threadLine(p.clone().add(off), p.clone().add(off).addScaledVector(D, -0.12), { n: 1, life: 0.3, w: 0.07, dur: 0.01 }); });
        await E.wait(0.5); E.spawn({ layer: 'glow', cell: 'glow', pal: 'lime', pos: b, s: 2.6, life: 0.35, heat: 0.9, dens: 1 }); chitinBurst(b, { n: 9, speed: 3.5 }); wingDust(b, { n: 10 }); pollen(V(b.x, 0.2, b.z), { n: 3 }); LT(b, 12, 0.15); await E.wait(1.3); } },
    { g: 1, n: 'Vương Trùng', d: 'Chỉ cho Mega: mạng nhện khổng lồ giăng dưới đất, cả ĐÀN bọ lớn xoáy thành LỐC quanh mục tiêu (dưới hẹp trên rộng), tơ quấn; cuối cùng bầy nổ tung ra mọi phía.',
      run: async () => { const c = V(0, 0, 0), dur = 2.4; webAt(c, { s: 2.6, life: dur + 0.5 });
        for (let i = 0; i < E.count(36); i++) { const a0 = R(0, 6.28), h = R(0.2, 2.6), sp = R(4, 6), r = 0.4 + h * 0.5;
          bug(q => { const t = q * dur, a = a0 + t * sp, out = q > 0.85 ? (q - 0.85) / 0.15 * 3 : 0; return V(Math.cos(a) * (r + out), h + Math.sin(t * 3 + a0) * 0.15, Math.sin(a) * (r + out) * 0.6); }, { s: R(0.5, 0.8), life: dur, delay: R(0, 0.3) }); }
        E.every(0.2, dur, () => wingDust(V(0, R(0.5, 2.5), 0), { n: 3, r: 1.2 })); E.every(0.1, dur, () => LT(V(0, 1.4, 0), 6, 0.1));
        await E.wait(dur * 0.85); E.spawn({ layer: 'glow', cell: 'glow', pal: 'lime', pos: V(0, 1.3, 0), s: 3.4, life: 0.4, heat: 0.85, dens: 1 }); chitinBurst(V(0, 1.3, 0), { n: 12, speed: 4 }); pollen(V(0, 0.3, 0), { n: 5, spread: 1.4 }); await E.wait(1.0); } },
  ];
  return { body, bug, swarm, fireflies, threadLine, webAt, wingDust, pollen, needle, chitinBurst, scissorX, MOTIFS };
}

export const BUG_TYPE = { key: 'bug', vn: 'Bọ', color: '#8ab818', fx: BUG_FX, ramps: { chitin: CHITIN_RAMP, lime: LIME_RAMP, silk: SILK_RAMP }, shapes: bugShapes,
  motifs: (THREE, E) => bugKit(THREE, E).MOTIFS };
