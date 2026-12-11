/**
 * 3d-tree-rock.js — HOẠ TIẾT HỆ ĐÁ (bảng 16 hoạ tiết, bản thử 08/12).
 *
 * Học từ bản cũ: Ném Đá = tảng đá nâu bay vòng cung, vỡ ra viên nhỏ + vòng sáng; Đá Lở = nhiều tảng rơi, bóng đổ dưới đất,
 *   vỡ thành cục đá 3D; Mũi Đá (Stone Edge) = hàng TRỤ ĐÁ NHỌN mọc lên xiên về phía mục tiêu; Mega Continental Crush =
 *   tảng đá khổng lồ rơi, vòng đá quanh chân.
 * Học từ mẫu ngoài (Mythforge Earth/Sand Magic, Earth Slam 80.lv): đá TINH THỂ mọc thành cụm, đá lơ lửng xoay quanh
 *   người niệm rồi bắn ra; bão cát là các DẢI cát cuộn tròn; hạt cát rơi sau va chạm.
 * Ngôn ngữ hình hệ Đá (KHÁC hệ Đất — Đất là bụi, nứt, hố, sóng đất): Đá là KHỐI CỨNG SẮC CẠNH ĐỨNG YÊN TRONG KHÔNG KHÍ —
 *   đá nhọn lơ lửng, quay quanh, tinh thể hổ phách 3D mọc thành cụm, vỏ đá tụ lại; màu xám be + hổ phách phát sáng nhẹ.
 */
import { makeRocks } from './3d-tree-ground.js';

export const STONE_RAMP = [[0, '#0a0806'], [0.15, '#221c16'], [0.3, '#433a30'], [0.45, '#6a5e50'], [0.58, '#8c806e'],
  [0.7, '#ab9f8a'], [0.82, '#cbc0aa'], [0.92, '#ece4d4'], [1, '#ffffff']];
export const AMBER_RAMP = [[0, '#120600'], [0.15, '#341400'], [0.3, '#6a2e00'], [0.45, '#a85410'], [0.58, '#d88022'],
  [0.7, '#f4a83c'], [0.82, '#ffd27a'], [0.92, '#fff0c8'], [1, '#ffffff']];
export const ROCK_FX = { smokeA: [0.4, 0.36, 0.3], smokeB: [0.8, 0.74, 0.62], flow: 0.4, smokeFlow: 0.1, noiseAmt: 0.35, lightColor: '#ffb050', hiMask: 0.75 };

export function rockShapes(E) {
  const { fbm, sm } = E.noise;
  const segD = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(px - ax - dx * t, py - ay - dy * t); };
  /** dải bão cát (nằm phẳng): cung vành khăn có vệt cát chạy dọc */
  const band = (sd) => (u, v) => {
    const r = Math.hypot(u, v), th = Math.atan2(v, u), n = fbm(th * 3 + sd, r * 8, sd, 3);
    const a = sm(0.6, 0.72, r) * sm(0.98, 0.86, r) * sm(-2.6, -1.2, th) * sm(2.8, 1.6, th);
    const streak = 0.5 + 0.5 * Math.sin(r * 60 + n * 8);
    return [a * (0.4 + 0.6 * streak) * (0.6 + 0.4 * n), 0.4 + streak * 0.3];
  };
  /** chữ cổ khắc trên đá (Cổ Lực): vòng + các vạch góc cạnh */
  const rune = (sd) => (u, v) => {
    let a = Math.exp(-(((Math.hypot(u, v) - 0.72) / 0.05) ** 2));
    const L = [[[-0.3, 0.45], [0, -0.45]], [[0, -0.45], [0.3, 0.45]], [[-0.38, 0.05], [0.38, 0.05]], [[0, 0.5], [0, 0.1]]];
    for (let i = 0; i < L.length - (sd % 2); i++) { const [[ax, ay], [bx, by]] = L[i]; a = Math.max(a, Math.exp(-((segD(u, v, ax, ay, bx, by) / 0.05) ** 2))); }
    return [Math.min(1, a), 1];
  };
  /** mảnh đá dẹt góc cạnh (2D, dùng cho vụn nhỏ bay nhanh) */
  const chip = (sd) => (u, v) => {
    const th = Math.atan2(v, u), r = Math.hypot(u, v), k = 5 + (sd % 3);
    const edge = 0.62 / Math.cos(((th + sd) % (6.283 / k)) - Math.PI / k) * (0.85 + 0.15 * Math.sin(sd * 7));
    const a = sm(edge, edge - 0.04, r);
    return [a, a > 0 ? (Math.sin(th * 1 + sd) > 0 ? 0.42 : 0.22) : 0];
  };
  /** loé ngọc: hình thoi nhiều mặt + chữ thập sáng */
  const gem = () => (u, v) => {
    const d = Math.abs(u) / 0.42 + Math.abs(v) / 0.7;
    const facet = (u > 0 ? 0.2 : 0) + (v > 0 ? 0.25 : 0);
    const x = Math.max(Math.exp(-((u / 0.03) ** 2)) * sm(1, 0, Math.abs(v)), Math.exp(-((v / 0.03) ** 2)) * sm(1, 0, Math.abs(u)));
    return [Math.min(1, Math.max(sm(1, 0.92, d), x)), Math.min(1, 0.55 + facet + (d > 0.85 ? 0.2 : 0))];
  };
  const grain = () => (u, v) => [sm(0.9, 0.3, Math.hypot(u, v * 0.7)), 0.6];
  const smoke = (seed) => (u, v) => {
    let d = 0;
    for (const [x, y, r] of [[0, -0.1, 0.55], [-0.38, -0.2, 0.38], [0.4, -0.18, 0.4], [-0.15, 0.28, 0.4], [0.22, 0.3, 0.36]]) d = Math.max(d, 1 - Math.hypot(u - x, v - y) / r);
    const n = fbm(u * 2.5 + seed, v * 2.5, seed, 4);
    return [sm(0, 0.55, d + (n - 0.5) * 0.4) * (0.5 + 0.5 * n), 0];
  };
  const list = [];
  for (let i = 0; i < 3; i++) list.push({ name: 'band' + i, group: 'band', fn: band(i * 2) });
  for (let i = 0; i < 2; i++) list.push({ name: 'rune' + i, group: 'rune', fn: rune(i) });
  for (let i = 0; i < 4; i++) list.push({ name: 'chip' + i, group: 'chip', fn: chip(i * 1.7) });
  list.push({ name: 'gem', fn: gem() }, { name: 'grain', fn: grain() });
  for (let i = 0; i < 3; i++) list.push({ name: 'smoke' + i, group: 'smoke', fn: smoke(2 + i * 3) });
  return list.concat([
    { name: 'spark', fn: (u, v) => [Math.exp(-(u * u + v * v) * 14), 1] },
    { name: 'glint', fn: (u, v) => { const ax = Math.abs(u), ay = Math.abs(v); return [Math.min(1, Math.max(Math.exp(-((ax / 0.06) ** 2)) * sm(0.9, 0.1, ay), Math.exp(-((ay / 0.06) ** 2)) * sm(0.9, 0.1, ax)) + Math.exp(-(u * u + v * v) * 30)), 1]; } },
    { name: 'glow', fn: (u, v) => { const r = Math.hypot(u, v); return [Math.max(0, Math.exp(-r * r * 3.5) - 0.03) * (1 - sm(0.8, 1, r)), 1]; } },
    { name: 'ring', fn: (u, v) => { const r = Math.hypot(u, v); return [Math.exp(-(((r - 0.8) / 0.1) ** 2)) * (1 - sm(0.92, 1, r)), 1]; } },
  ]);
}

export function rockKit(THREE, E) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const R = (a, b) => a + Math.random() * (b - a);
  const LT = (p, e, h) => E.light(p, e * 0.5, h);
  // khối 3D: đá xám be (cục) + tinh thể hổ phách (2 đầu nhọn, hơi bóng, tự sáng nhẹ)
  const rock = makeRocks(THREE, E, { max: 90, cols: ['#9a8f80', '#7d7468', '#b0a594', '#8a7f70', '#a39886'], onBounce: (r) => { if (Math.random() < 0.4) dust(r.pos, { n: 1, s: 0.5 }); } });
  const cry = makeRocks(THREE, E, { max: 90, shape: 'crystal', cols: ['#d9a356', '#c08840', '#e8be78', '#b07a34'], emissive: '#7a3c00', emissiveIntensity: 0.45, roughness: 0.35, metalness: 0.1 });

  function dust(at, { n = 3, s = 1, spread = 0.4, up = 0.5 } = {}) {
    for (let i = 0; i < E.count(n); i++) E.spawn({ layer: 'smoke', cell: 'smoke', pos: V(at.x + R(-1, 1) * spread, Math.max(0.1, at.y * 0.5), at.z + R(-1, 1) * spread * 0.6), vel: V(R(-0.6, 0.6), R(0.2, 0.6) * up * 2, R(-0.3, 0.3)), drag: 1.2, s: R(0.6, 1) * s, sz: q => 0.6 + q * 1.1, life: R(0.8, 1.3), heat: 0.3, dens: 0.55, erode: 0.6 });
  }
  function glints(at, { n = 4, r = 0.6, s = 1, delay = 0 } = {}) {
    for (let i = 0; i < E.count(n); i++) E.spawn({ layer: 'glow', cell: 'glint', pal: 'amber', pos: at.clone().add(V(R(-r, r), R(-r, r) * 0.8, R(-r, r))), s: R(0.25, 0.4) * s, rot: R(0, 0.8), sz: q => Math.sin(Math.PI * q), life: R(0.3, 0.5), heat: 0.85, dens: 1, delay: delay + R(0, 0.3) });
  }
  function chips(at, { n = 8, speed = 3.5, s = 1 } = {}) {
    for (let i = 0; i < E.count(n); i++) { const o = { cell: E.pick('chip'), pos: at.clone(), vel: V(R(-1, 1), R(0, 1.2), R(-0.6, 0.6)).normalize().multiplyScalar(speed * R(0.5, 1)), acc: V(0, -9, 0), s: R(0.1, 0.2) * s, rot: R(0, 6), spin: R(-10, 10), life: R(0.5, 0.8), erode: 0.1 };
      E.spawn({ ...o, layer: 'deep', pal: 'stone', heat: 0.85, dens: 1 }); }
  }
  function grains(at, { n = 10, r = 0.6, s = 1, delay = 0 } = {}) {
    for (let i = 0; i < E.count(n); i++) E.spawn({ layer: 'deep', cell: 'grain', pal: 'stone', pos: at.clone().add(V(R(-r, r), R(0, r), R(-r, r) * 0.5)), vel: V(R(-0.5, 0.5), R(0, 1), 0), acc: V(0, -4, 0), s: R(0.05, 0.09) * s, life: R(0.6, 1.0), heat: 1.0, dens: 1, delay: delay + R(0, 0.2), erode: 0 });
  }
  /** tinh thể mọc từ đất (cố định): nhú lên nhanh, đứng, rồi lún/tan */
  function crystalUp(g, { h = 1, w = 0.22, tilt = [0, 0], delay = 0, life = 1.6, grow = 0.12 } = {}) {
    const s = V(w, h, w);
    cry({ pos: V(g.x, -h, g.z), s, fixed: true, life, delay, rot: V(tilt[0], R(0, 6), tilt[1]),
      sz: u => Math.min(1, u * life / grow) * (u > 0.85 ? 1 - (u - 0.85) / 0.15 : 1),
      fn: (r, dt, u) => { const k = Math.min(1, u * life / grow); r.pos.y = -h + (1 - (1 - k) ** 3) * h * 0.95 - (u > 0.8 ? (u - 0.8) / 0.2 * h * 0.6 : 0); } });
    E.wait(delay).then(() => { E.spawn({ layer: 'glow', cell: 'glow', pal: 'amber', pos: V(g.x, 0.15, g.z), s: 0.9 * w / 0.22, life: 0.5, heat: 0.7, dens: 0.8 }); chips(V(g.x, 0.1, g.z), { n: 3, speed: 2, s: 0.8 }); });
  }
  /** cụm tinh thể: 1 trụ chính + nhiều trụ con xiên ra */
  function cluster(g, { s = 1, delay = 0, life = 1.8, n = 6 } = {}) {
    crystalUp(g, { h: 1.1 * s, w: 0.28 * s, delay, life });
    for (let i = 0; i < E.count(n); i++) { const a = i / n * 6.283 + R(-0.3, 0.3), d = R(0.15, 0.35) * s;
      crystalUp(V(g.x + Math.cos(a) * d, 0, g.z + Math.sin(a) * d * 0.7), { h: R(0.45, 0.8) * s, w: R(0.12, 0.2) * s, tilt: [Math.sin(a) * 0.5, -Math.cos(a) * 0.5], delay: delay + 0.05 + i * 0.03, life: life - 0.1 }); }
  }
  /** đá nhọn lơ lửng quay quanh tâm C: tinh thể cố định, dập dềnh */
  function orbiters(C, { n = 6, r = 1.1, life = 2.2, delay = 0, h = 0.4, speed = 1.2, s = 1, launch = null } = {}) {
    const list = [];
    for (let i = 0; i < E.count(n); i++) { const a0 = i / n * 6.283, ph = R(0, 6), hh = R(0.32, 0.5) * s;
      const r0 = cry({ pos: C.clone(), s: V(0.15 * s, hh, 0.15 * s), fixed: true, life, delay, rot: V(0, 0, 0),
        sz: u => Math.min(1, u * life / 0.2),
        fn: (rr, dt, u) => { if (rr.free) return; const t = u * life, a = a0 + t * speed; rr.pos.set(C.x + Math.cos(a) * r, C.y + Math.sin(t * 2 + ph) * 0.12 + (i % 2 ? h * 0.3 : 0), C.z + Math.sin(a) * r * 0.6); rr.rot.set(0.25 * Math.sin(t + ph), a, 0.6); } });
      list.push(r0); }
    return list;
  }
  /** tảng đá bay vòng cung (Ném Đá) rồi vỡ */
  async function boulder(a, b, { s = 0.5, dur = 0.6, delay = 0, arc = 1.4 } = {}) {
    if (delay) await E.wait(delay);
    const P = u => a.clone().lerp(b, u).add(V(0, Math.sin(Math.PI * u) * arc, 0));
    rock({ pos: a.clone(), s, fixed: true, life: dur, spin: 6, ground: false, fn: (r, dt, u) => { r.pos.copy(P(u)); r.rot.x += dt * 5; r.rot.z += dt * 3; } });
    E.every(0.04, dur, (u) => { if (Math.random() < 0.6) grains(P(u), { n: 1, r: 0.1 }); });
    await E.wait(dur);
    shatter(b, { s });
  }
  function shatter(at, { s = 0.5, n = 6 } = {}) {
    for (let i = 0; i < E.count(n); i++) rock({ pos: at.clone().add(V(R(-0.2, 0.2), R(0, 0.2), R(-0.2, 0.2))), vel: V(R(-2.5, 2.5), R(1.5, 4), R(-1.2, 1.2)), s: R(0.3, 0.5) * s, spin: 8, life: R(1.0, 1.5) });
    chips(at, { n: 8 }); dust(at, { n: 3, s: 1.1 }); grains(at, { n: 8 }); glints(at, { n: 2 });
    E.spawn({ layer: 'glow', cell: 'ring', pal: 'amber', pos: V(at.x, 0.05, at.z), flat: true, s: 1.2, sz: q => 0.4 + q * 1.4, life: 0.4, heat: 0.7, dens: 0.6 });
    LT(at, 8, 0.12);
  }
  /** bão cát: các dải cát phẳng cuộn tròn quanh tâm, nhiều tầng, hạt cát bay theo */
  function sandstorm(c, { life = 2.2, layers = 4, r = 1.3, s = 1 } = {}) {
    for (let i = 0; i < layers; i++) { const y = 0.25 + i * 0.45, sp = (i % 2 ? 1 : -1) * R(2.5, 3.5);
      E.spawn({ layer: 'deep', cell: E.pick('band'), pal: 'stone', pos: V(c.x, y, c.z), flat: true, s: 2 * r * s * (1 - i * 0.08), rot: R(0, 6), spin: sp, life, heat: 1.0, dens: 0.6, erode: 0.5, sz: q => Math.min(1, q * 5) });
      E.spawn({ layer: 'smoke', cell: 'smoke', pos: V(c.x, y, c.z), s: 1.4 * r, life, heat: 0.3, dens: 0.35, erode: 0.6, spin: sp * 0.3 }); }
    E.every(0.05, life * 0.9, () => { const a0 = R(0, 6.28), y = R(0.1, layers * 0.45), rr = r * R(0.6, 1.05), sp = R(3, 5);
      E.spawn({ layer: 'deep', cell: 'grain', pal: 'stone', pos: V(c.x + Math.cos(a0) * rr, y, c.z + Math.sin(a0) * rr * 0.6), size: [0.05, 0.16], align: true, life: 0.6, heat: 1.05, dens: 1, erode: 0,
        fn: (p, dt, q) => { const a = a0 + q * sp; const nx = V(c.x + Math.cos(a) * rr, y + q * 0.3, c.z + Math.sin(a) * rr * 0.6); p.vel.copy(nx).sub(p.pos).divideScalar(Math.max(dt, 1e-3)); p.pos.copy(nx).addScaledVector(p.vel, -dt); } }); });
  }
  function runeStone(at, { s = 1, life = 2, delay = 0, P = null } = {}) {
    const r0 = rock({ pos: at.clone(), s: 0.32 * s, fixed: true, life, delay, ground: false, fn: P ? (r, dt, u) => r.pos.copy(P(u)) : null });
    E.spawn({ layer: 'glow', cell: E.pick('rune'), pal: 'amber', pos: at.clone(), s: 0.55 * s, life, delay, heat: 0.75, dens: 0.9, fn: P ? (p, dt, q) => p.pos.copy(P(q)).add(V(0, 0, 0.35 * s)) : (p) => p.pos.copy(r0.pos).add(V(0, 0, 0.35 * s)) });
    E.spawn({ layer: 'glow', cell: 'glow', pal: 'amber', pos: at.clone(), s: 1.0 * s, life, delay, heat: 0.6, dens: 0.6, fn: P ? (p, dt, q) => p.pos.copy(P(q)) : (p) => p.pos.copy(r0.pos) });
    return r0;
  }

  const O = V(0, 0, 0);
  const MOTIFS = [
    { g: 0, n: 'Đá nhọn lơ lửng', d: 'Tinh thể đá nhọn 2 đầu (khối 3D thật, hổ phách) LƠ LỬNG quay chậm quanh một điểm, dập dềnh, loé sáng (Stealth Rock) — đá đứng yên trong không khí, khác hệ Đất.',
      run: async () => { orbiters(V(0, 1.2, 0), { n: 7, r: 1.2, life: 2.4 }); E.every(0.3, 2.2, () => glints(V(0, 1.2, 0), { n: 1, r: 1.2 })); await E.wait(2.6); } },
    { g: 0, n: 'Tinh thể mọc', d: 'Cụm tinh thể hổ phách 3D nhú lên từ đất (1 trụ chính + trụ con xiên), chân loé vàng, vụn đá bắn.',
      run: async () => { cluster(V(-1.1, 0, 0), { s: 1.0 }); cluster(V(0.9, 0, -0.2), { s: 1.3, delay: 0.35 }); await E.wait(2.4); } },
    { g: 0, n: 'Bão cát', d: 'Bão cát: các DẢI CÁT phẳng cuộn tròn nhiều tầng ngược chiều nhau quanh một tâm, hạt cát bay theo vòng (mẫu ngoài: Sand Magic).',
      run: async () => { sandstorm(V(0, 0, 0), { life: 2.4 }); await E.wait(2.6); } },
    { g: 0, n: 'Ném đá tảng', d: 'Tảng đá 3D bay vòng cung, rơi rắc cát, chạm thì VỠ thành nhiều cục 3D nảy trên đất + vụn + bụi (Ném Đá bản cũ).',
      run: async () => { await boulder(V(-2.4, 0.6, 0.4), V(0.8, 0.5, -0.2), { s: 0.55 }); await E.wait(1.4); } },
    { g: 0, n: 'Đá cổ phát sáng', d: 'Các viên đá có CHỮ CỔ phát sáng hổ phách bay lên và xoay quanh (Cổ Lực / Ancient Power).',
      run: async () => { for (let i = 0; i < 5; i++) { const a0 = i / 5 * 6.283; runeStone(V(0, 0, 0), { life: 2.3, delay: i * 0.1, P: u => { const t = u * 2.3, k = Math.min(1, t / 0.6), a = a0 + t * 1.5; return V(Math.cos(a) * 1.2 * k, 0.2 + k * 1.1 + Math.sin(t * 3 + i) * 0.08, Math.sin(a) * 0.7 * k); } }); } await E.wait(2.6); } },
    { g: 0, n: 'Ánh ngọc', d: 'Loé NGỌC: hình thoi nhiều mặt hổ phách + chữ thập sáng nở ra từng chùm (Power Gem).',
      run: async () => { await E.every(0.12, 1.6, () => { const p = V(R(-1.5, 1.5), R(0.6, 2), R(-0.3, 0.3)); E.spawn({ layer: 'fire', cell: 'gem', pal: 'amber', pos: p, s: R(0.4, 0.7), rot: R(-0.3, 0.3), sz: q => Math.sin(Math.PI * Math.min(1, q * 1.2)), life: 0.5, heat: 1.0, dens: 1, erode: 0.2 }); glints(p, { n: 1, r: 0.1 }); }); await E.wait(0.6); } },
    { g: 0, n: 'Vỏ đá tụ lại', d: 'Ngược với vỡ: các cục đá 3D bay từ khắp nơi HÚT về một điểm, ghép lại thành vỏ đá cứng rồi loé (Thủ Đá / Rock Polish).',
      run: async () => { const c = V(0, 1.2, 0), N = E.count(14);
        for (let i = 0; i < N; i++) { const d = V(R(-1, 1), R(-1, 1), R(-0.4, 0.6)).normalize(), p0 = c.clone().addScaledVector(d, R(2, 2.8)), p1 = c.clone().addScaledVector(d, 0.42);
          rock({ pos: p0.clone(), s: R(0.22, 0.32), fixed: true, ground: false, life: 1.9, delay: i * 0.04, fn: (r, dt, u) => { const k = Math.min(1, u * 1.9 / 0.7); r.pos.copy(p0).lerp(p1, 1 - (1 - k) ** 3); r.rot.x += dt * 4 * (1 - k); } }); }
        await E.wait(0.75 + N * 0.04); E.spawn({ layer: 'glow', cell: 'glow', pal: 'amber', pos: c, s: 2.2, life: 0.35, heat: 0.8, dens: 0.9 }); glints(c, { n: 5, r: 0.6 }); dust(c, { n: 2 }); await E.wait(1.0); } },
    { g: 0, n: 'Đá lăn', d: 'Tảng đá 3D LĂN dọc mặt đất, nảy nhẹ, để lại vệt bụi + sỏi văng hai bên (Lăn Đá / Rollout).',
      run: async () => { const a = V(-2.6, 0.45, 0.3), b = V(2.4, 0.45, -0.3);
        rock({ pos: a.clone(), s: 0.45, fixed: true, ground: false, life: 1.6, fn: (r, dt, u) => { r.pos.copy(a).lerp(b, u); r.pos.y = 0.45 + Math.abs(Math.sin(u * 14)) * 0.18; r.rot.z -= dt * 9; } });
        await E.every(0.08, 1.6, (u) => { const p = a.clone().lerp(b, u); dust(V(p.x, 0.1, p.z), { n: 1, s: 0.6, up: 0.3 }); if (Math.random() < 0.5) chips(V(p.x, 0.1, p.z), { n: 2, speed: 2 }); }); await E.wait(0.6); } },
    // ── cho chiêu ──
    { g: 1, n: 'Đá găm sau đòn', d: 'Sau khi trúng: tinh thể nhỏ GĂM xiên quanh chân mục tiêu (đứng lại một lúc), sỏi nảy lăn tăn, cát rơi lấp lánh.',
      run: async () => { for (let i = 0; i < E.count(7); i++) { const a = i / 7 * 6.283 + R(-0.3, 0.3); crystalUp(V(Math.cos(a) * R(0.7, 1.2), 0, Math.sin(a) * R(0.4, 0.7)), { h: R(0.3, 0.55), w: R(0.1, 0.15), tilt: [Math.sin(a) * 0.6, -Math.cos(a) * 0.6], delay: R(0, 0.3), life: 2.3 }); }
        for (let i = 0; i < E.count(6); i++) rock({ pos: V(R(-0.4, 0.4), 1.2, R(-0.3, 0.3)), vel: V(R(-1.5, 1.5), R(0.5, 2), R(-0.6, 0.6)), s: R(0.1, 0.16), spin: 6, life: 2.2 });
        E.every(0.3, 2, () => grains(V(0, 1.3, 0), { n: 3, r: 0.8 })); E.every(0.4, 2, () => glints(V(0, 0.4, 0), { n: 1, r: 1 })); await E.wait(2.5); } },
    { g: 1, n: 'Ném Đá', d: 'Ném Đá bản cũ: người niệm nhấc 2 tảng đá lên rồi ném liên tiếp theo vòng cung, mỗi tảng vỡ tung trên mục tiêu.',
      run: async () => { boulder(V(-2.3, 0.8, 0.4), V(0.9, 0.9, -0.2), { s: 0.5 }); await boulder(V(-2.1, 1.1, 0.1), V(0.8, 1.2, -0.1), { s: 0.42, delay: 0.3, arc: 1.0 }); await E.wait(1.2); } },
    { g: 1, n: 'Đá Lở', d: 'Đá Lở bản cũ: bóng đổ hiện trước dưới đất, rồi nhiều tảng đá 3D RƠI từ trên trời xuống vùng mục tiêu, nảy và vỡ, bụi mù.',
      run: async () => { for (let i = 0; i < E.count(8); i++) { const g = V(R(-1.4, 1.6), 0, R(-0.8, 0.6)), dl = i * 0.14;
          E.spawn({ layer: 'deep', cell: 'glow', pal: 'stone', pos: V(g.x, 0.03, g.z), flat: true, s: 0.9, life: 0.5 + dl, heat: 0.2, dens: 0.5, sz: q => 0.4 + q * 0.6 });
          rock({ pos: V(g.x - 0.8, 3.6, g.z), vel: V(1.6, -4, 0), s: R(0.38, 0.55), spin: 4, life: 1.8, delay: dl + 0.2, bounce: 0.3 });
          E.wait(dl + 0.62).then(() => { dust(g, { n: 2, s: 1 }); chips(V(g.x, 0.2, g.z), { n: 4 }); LT(V(g.x, 0.5, g.z), 6, 0.1); }); }
        await E.wait(2.6); } },
    { g: 1, n: 'Mũi Đá', d: 'Mũi Đá (Stone Edge) bản cũ: hàng TRỤ TINH THỂ nhọn mọc vụt lên nối tiếp về phía mục tiêu, xiên dần; trụ cuối to nhất xuyên lên.',
      run: async () => { const a = V(-2.4, 0, 0.4), b = V(1.0, 0, -0.2), N = E.count(8);
        for (let i = 0; i < N; i++) { const g = a.clone().lerp(b, i / (N - 1)); crystalUp(g.add(V(0, 0, R(-0.15, 0.15))), { h: 0.6 + i * 0.12, w: 0.2 + i * 0.015, tilt: [0, -0.4], delay: i * 0.07, life: 1.6 }); }
        E.wait(N * 0.07).then(() => { cluster(b, { s: 1.5, life: 1.4 }); chips(V(b.x, 0.8, b.z), { n: 10, speed: 4 }); dust(b, { n: 3 }); LT(V(b.x, 1, b.z), 10, 0.15); });
        await E.wait(2.1); } },
    { g: 1, n: 'Ngọc Quang', d: 'Viên ngọc hổ phách tụ sáng trước người niệm rồi bắn chuỗi LOÉ NGỌC hình thoi về mục tiêu; trúng thì nở chùm ngọc + loé (Power Gem).',
      run: async () => { const a = V(-1.9, 1.2, 0.3), b = V(1.0, 1.1, -0.2);
        cry({ pos: a.clone(), s: V(0.22, 0.34, 0.22), fixed: true, ground: false, life: 1.4, fn: (r, dt) => { r.rot.y += dt * 4; } }); E.spawn({ layer: 'glow', cell: 'glow', pal: 'amber', pos: a, s: 1.4, life: 1.4, heat: 0.75, dens: 0.8 });
        await E.wait(0.35); await E.every(0.035, 0.6, () => { const v = b.clone().sub(a).normalize().multiplyScalar(7);
          E.spawn({ layer: 'fire', cell: 'gem', pal: 'amber', pos: a.clone(), vel: v.add(V(0, R(-0.4, 0.4), R(-0.3, 0.3))), s: R(0.3, 0.45), rot: R(-0.3, 0.3), life: 0.42, heat: 1.05, dens: 1, erode: 0 }); LT(a, 6, 0.05); });
        for (let i = 0; i < 6; i++) E.spawn({ layer: 'fire', cell: 'gem', pal: 'amber', pos: b.clone().add(V(R(-0.5, 0.5), R(-0.5, 0.5), 0)), s: R(0.5, 0.8), sz: q => Math.sin(Math.PI * q), life: 0.5, delay: i * 0.05, heat: 1.05, dens: 1 });
        glints(b, { n: 5 }); await E.wait(1.0); } },
    { g: 1, n: 'Lăng Mộ Đá', d: 'Các phiến đá 3D trồi lên thành VÒNG quanh mục tiêu, nghiêng dần vào trong rồi SẬP kẹp lại; bụi + vụn (Rock Tomb).',
      run: async () => { const c = V(0.3, 0, 0), N = E.count(7);
        for (let i = 0; i < N; i++) { const a = i / N * 6.283, base = V(c.x + Math.cos(a) * 0.95, 0, c.z + Math.sin(a) * 0.6), H = R(0.7, 0.95);
          rock({ pos: V(base.x, -H, base.z), s: V(0.32, H, 0.22), fixed: true, ground: false, life: 2.0, delay: i * 0.05, rot: V(0, -a, 0),
            fn: (r, dt, u) => { const t = u * 2.0, up = Math.min(1, t / 0.3), lean = Math.max(0, Math.min(1, (t - 0.6) / 0.25)); r.pos.set(base.x - Math.cos(a) * lean * 0.45, -H + up * H * 1.05 - lean * 0.1, base.z - Math.sin(a) * lean * 0.28); r.rot.set(Math.sin(a) * lean * 0.7, -a, -Math.cos(a) * lean * 0.7); } }); }
        await E.wait(0.85); dust(V(c.x, 0.3, c.z), { n: 5, s: 1.2, spread: 0.8 }); chips(V(c.x, 1, c.z), { n: 10 }); LT(V(c.x, 0.8, c.z), 9, 0.15); await E.wait(1.4); } },
    { g: 1, n: 'Cổ Lực', d: 'Ancient Power: đá chữ cổ bay lên quay quanh người niệm, rồi LẦN LƯỢT phóng vào mục tiêu, mỗi viên vỡ + loé hổ phách.',
      run: async () => { const c = V(-1.8, 0, 0.3), b = V(1.0, 1.1, -0.2), N = 5;
        for (let i = 0; i < N; i++) { const a0 = i / N * 6.283, tf = 1.0 + i * 0.12;
          runeStone(c, { life: tf + 0.3, P: u => { const t = u * (tf + 0.3); if (t < tf) { const k = Math.min(1, t / 0.5), a = a0 + t * 2.4; return V(c.x + Math.cos(a) * 0.9 * k, 0.3 + k * 1.0, c.z + Math.sin(a) * 0.5 * k); } const a = a0 + tf * 2.4, p0 = V(c.x + Math.cos(a) * 0.9, 1.3, c.z + Math.sin(a) * 0.5); return p0.lerp(b, Math.min(1, (t - tf) / 0.3)); } });
          E.wait(tf + 0.3).then(() => { chips(b, { n: 5 }); glints(b, { n: 2 }); E.spawn({ layer: 'glow', cell: 'glow', pal: 'amber', pos: b, s: 1.3, life: 0.25, heat: 0.8, dens: 0.9 }); LT(b, 7, 0.08); }); }
        await E.wait(2.4); } },
    { g: 1, n: 'Thiên Thạch Khổng Lồ', d: 'Chỉ cho Mega (Continental Crush bản cũ): bão cát nổi lên, tảng đá KHỔNG LỒ lõi nứt hổ phách rơi từ trời xuống, chạm đất: VÒNG TINH THỂ trồi lên quanh, đá văng, bụi mù.',
      run: async () => { sandstorm(V(0, 0, 0), { life: 2.6, layers: 3, r: 1.8 }); const top = V(-0.6, 4.2, -0.6), g = V(0.2, 1.0, 0);
        rock({ pos: top.clone(), s: 1.15, fixed: true, ground: false, life: 1.05, delay: 0.5, fn: (r, dt, u) => { const k = u * u; r.pos.copy(top).lerp(g, k); r.rot.x += dt * 1.5; } });
        cry({ pos: top.clone(), s: V(0.75, 1.0, 0.75), fixed: true, ground: false, life: 1.05, delay: 0.5, fn: (r, dt, u) => { r.pos.copy(top).lerp(g, u * u); r.rot.y += dt * 2; } });
        E.every(0.05, 1.5, (u) => { if (u > 0.33) LT(top.clone().lerp(g, ((u * 1.5 - 0.5) / 1.05) ** 2), 6, 0.05); });
        await E.wait(1.55); E.spawn({ layer: 'glow', cell: 'glow', pal: 'amber', pos: V(0.2, 0.8, 0), s: 4, life: 0.45, heat: 0.85, dens: 1 }); LT(V(0.2, 1, 0), 14, 0.2);
        for (let i = 0; i < E.count(10); i++) { const a = i / 10 * 6.283; crystalUp(V(0.2 + Math.cos(a) * 1.5, 0, Math.sin(a) * 0.9), { h: R(0.7, 1.2), w: 0.22, tilt: [Math.sin(a) * 0.45, -Math.cos(a) * 0.45], delay: 0.05 + i * 0.02, life: 1.3 }); }
        shatter(V(0.2, 0.8, 0), { s: 0.9, n: 10 }); dust(V(0.2, 0.2, 0), { n: 6, s: 1.5, spread: 1.4 }); await E.wait(1.3); } },
  ];
  return { rock, cry, dust, glints, chips, grains, crystalUp, cluster, orbiters, boulder, shatter, sandstorm, runeStone, MOTIFS };
}

export const ROCK_TYPE = { key: 'rock', vn: 'Đá', color: '#b8a038', fx: ROCK_FX, ramps: { stone: STONE_RAMP, amber: AMBER_RAMP }, shapes: rockShapes,
  motifs: (THREE, E) => rockKit(THREE, E).MOTIFS };
