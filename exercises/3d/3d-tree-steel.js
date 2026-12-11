/**
 * 3d-tree-steel.js — HOẠ TIẾT HỆ THÉP (bảng 16 hoạ tiết, bản thử 08/12).
 *
 * Học từ bản cũ: Pháo Ánh Thép (Flash Cannon) = tia sáng bạc trắng + lấp lánh trắng xanh + vòng trên đất; vệt chém bạc
 *   hình cung; Mưa Kiếm Thép (Steel Beam) = KIẾM BẠC CHUÔI VÀNG rơi cắm xuống quanh mục tiêu; Mega Corkscrew Crash = lao xoáy.
 * Học từ mẫu ngoài (Mythforge Metal Magic): đĩa cưa xoay bay, mưa kiếm, hàng lưỡi kiếm trồi từ đất, tấm giáp bay tới
 *   GHÉP lên thành khiên, mạt sắt xếp theo đường từ trường, tia lửa ma sát khi kim loại cọ nhau.
 * Ngôn ngữ hình hệ Thép (KHÁC các hệ trước): VẬT CỨNG CƠ KHÍ, CHÍNH XÁC — kiếm 3D thật, đĩa cưa, bánh răng ăn khớp, tấm giáp
 *   lục giác ghép khít; chuyển động thẳng, khựng, "cạch"; ánh kim loé chạy dọc lưỡi; tia lửa cam rơi có trọng lực.
 *   Màu: bạc xanh thép + điểm cam tia lửa + vàng chuôi kiếm.
 */
import { makeRocks } from './3d-tree-ground.js';

export const STEEL_RAMP = [[0, '#05070a'], [0.15, '#151b22'], [0.3, '#2c3540'], [0.45, '#4c5866'], [0.58, '#74808e'],
  [0.7, '#9eaab6'], [0.82, '#c8d2dc'], [0.92, '#eef4fa'], [1, '#ffffff']];
export const SPARK_RAMP = [[0, '#100400'], [0.15, '#3a1000'], [0.3, '#7a2800'], [0.45, '#c04a00'], [0.58, '#f07a10'],
  [0.7, '#ffa83a'], [0.82, '#ffd27c'], [0.92, '#fff2d0'], [1, '#ffffff']];
export const STEEL_FX = { smokeA: [0.3, 0.32, 0.35], smokeB: [0.7, 0.72, 0.76], flow: 0.4, smokeFlow: 0.1, noiseAmt: 0.15, lightColor: '#dfe8ff', hiMask: 0.7 };

export function steelShapes(E) {
  const { fbm, sm } = E.noise;
  /** kim loại giả bóng: độ sáng theo góc (2 vệt phản chiếu đối nhau) */
  const metal = (th, k = 0) => 0.38 + 0.3 * Math.max(0, Math.cos(th * 2 - 0.8 + k)) ** 3;
  /** đĩa cưa: răng cưa xiên + lỗ giữa + 3 rãnh; viền răng sáng */
  const saw = () => (u, v) => {
    const r = Math.hypot(u, v), th = Math.atan2(v, u), k = ((th / 6.283 * 18) % 1 + 1) % 1, R0 = 0.78 + 0.18 * k;
    if (r > R0 || r < 0.14) return [0, 0];
    const slot = r > 0.3 && r < 0.62 && Math.abs(((th / 6.283 * 3) % 1 + 1) % 1 - 0.5) < 0.05;
    if (slot) return [0, 0];
    return [sm(R0, R0 - 0.03, r), Math.min(1, metal(th) + (r > 0.72 ? 0.3 : 0) + Math.exp(-(((r - 0.2) / 0.03) ** 2)) * 0.4)];
  };
  /** bánh răng: 10 răng vuông + vành + nan + lỗ */
  const gear = (teeth) => (u, v) => {
    const r = Math.hypot(u, v), th = Math.atan2(v, u), k = ((th / 6.283 * teeth) % 1 + 1) % 1;
    const tooth = Math.abs(k - 0.5) < 0.22 ? 0.92 : 0.76;
    if (r > tooth || r < 0.13) return [0, 0];
    const hole = r > 0.28 && r < 0.6 && Math.abs(((th / 6.283 * 5) % 1 + 1) % 1 - 0.5) < 0.32;
    if (hole) return [0, 0];
    return [sm(tooth, tooth - 0.02, r), Math.min(1, metal(th, 1) + (r > 0.66 && r < 0.72 ? 0.2 : 0))];
  };
  /** tấm giáp lục giác: vát cạnh sáng, mặt phản chiếu */
  const plate = () => (u, v) => {
    let d = 0; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; d = Math.max(d, u * Math.cos(a) + v * Math.sin(a)); }
    d /= 0.86; if (d > 1) return [0, 0];
    const bevel = d > 0.82 ? 0.85 : 0, face = 0.4 + 0.25 * sm(-0.6, 0.6, u - v);
    return [sm(1, 0.97, d), Math.min(1, Math.max(bevel, face))];
  };
  /** vệt chém thép: lưỡi liềm sắc, mép ngoài sáng trắng */
  const arcblade = () => (u, v) => {
    const r1 = Math.hypot(u, v), r2 = Math.hypot(u - 0.22, v);
    const a = sm(0.92, 0.89, r1) * sm(0.74, 0.78, r2);
    if (a <= 0) return [0, 0];
    return [a, Math.min(1, 0.45 + sm(0.82, 0.9, r1) * 0.55)];
  };
  /** mũi khoan (hướng xuống v−): côn có rãnh xoắn — 4 ô lệch pha để "quay" */
  const drill = (ph) => (u, v) => {
    const t = (v + 1) / 2, w = 0.5 * t + 0.01, d = Math.abs(u) / w;
    if (d > 1 || t > 0.98) return [0, 0];
    const x = Math.asin(Math.max(-1, Math.min(1, u / w)));
    const stripe = Math.pow(Math.abs(Math.sin(x * 2 + v * 9 + ph * Math.PI / 2)), 4);
    return [sm(1, 0.95, d), Math.min(1, 0.32 + stripe * 0.5 + 0.18 * Math.cos(x))];
  };
  /** đoạn tia pháo: lõi trắng, viền bạc */
  const beam = () => (u, v) => [Math.exp(-((u / 0.42) ** 2)) * sm(1, 0.85, Math.abs(v)), Math.min(1, 0.5 + Math.exp(-((u / 0.16) ** 2)) * 0.5)];
  /** mạt sắt (vạch ngắn) */
  const filing = () => (u, v) => [Math.exp(-((u / 0.18) ** 2)) * sm(1, 0.6, Math.abs(v)), 0.6];
  const chip = (sd) => (u, v) => { const th = Math.atan2(v, u), r = Math.hypot(u, v), k = 4; const e = 0.6 / Math.cos(((th + sd) % (6.283 / k)) - Math.PI / k); const a = sm(e, e - 0.04, r); return [a, a > 0 ? (u * Math.cos(sd) + v * Math.sin(sd) > 0 ? 0.75 : 0.35) : 0]; };
  const smoke = (seed) => (u, v) => {
    let d = 0;
    for (const [x, y, r] of [[0, -0.1, 0.55], [-0.38, -0.2, 0.38], [0.4, -0.18, 0.4], [-0.15, 0.28, 0.4], [0.22, 0.3, 0.36]]) d = Math.max(d, 1 - Math.hypot(u - x, v - y) / r);
    const n = fbm(u * 2.5 + seed, v * 2.5, seed, 4);
    return [sm(0, 0.55, d + (n - 0.5) * 0.4) * (0.5 + 0.5 * n), 0];
  };
  const list = [{ name: 'saw', fn: saw() }, { name: 'gear', fn: gear(10) }, { name: 'gearS', fn: gear(7) }, { name: 'plate', fn: plate() }, { name: 'arcblade', fn: arcblade() }];
  for (let i = 0; i < 4; i++) list.push({ name: 'drill' + i, fn: drill(i) });
  list.push({ name: 'beam', fn: beam() }, { name: 'filing', fn: filing() });
  for (let i = 0; i < 3; i++) list.push({ name: 'chip' + i, group: 'chip', fn: chip(i * 1.3) });
  for (let i = 0; i < 3; i++) list.push({ name: 'smoke' + i, group: 'smoke', fn: smoke(2 + i * 3) });
  return list.concat([
    { name: 'spark', fn: (u, v) => [Math.exp(-(u * u + v * v) * 14), 1] },
    { name: 'streak', fn: (u, v) => [Math.exp(-((u / 0.22) ** 2)) * sm(1, 0.2, Math.abs(v)), 1] },
    { name: 'glint', fn: (u, v) => { const ax = Math.abs(u), ay = Math.abs(v); return [Math.min(1, Math.max(Math.exp(-((ax / 0.05) ** 2)) * sm(0.95, 0.05, ay), Math.exp(-((ay / 0.05) ** 2)) * sm(0.95, 0.05, ax)) + Math.exp(-(u * u + v * v) * 30)), 1]; } },
    { name: 'glow', fn: (u, v) => { const r = Math.hypot(u, v); return [Math.max(0, Math.exp(-r * r * 3.5) - 0.03) * (1 - sm(0.8, 1, r)), 1]; } },
    { name: 'hexring', fn: (u, v) => { let d = 0; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; d = Math.max(d, u * Math.cos(a) + v * Math.sin(a)); } return [Math.exp(-(((d - 0.75) / 0.05) ** 2)), 1]; } },
  ]);
}

export function steelKit(THREE, E) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const R = (a, b) => a + Math.random() * (b - a);
  const LT = (p, e, h) => E.light(p, e * 0.5, h);
  const follow = (P) => (p, dt, q) => { const nx = P(q); p.vel.copy(nx).sub(p.pos).divideScalar(Math.max(dt, 1e-3)); p.pos.copy(nx).addScaledVector(p.vel, -dt); };
  const sword = makeRocks(THREE, E, { shape: 'sword', max: 40, roughness: 0.3, metalness: 0.35 });

  function body(pos, o = {}) {
    const cell = typeof o.cell === 'number' ? o.cell : E.cellIdx[o.cell], s = o.s || 1;
    const base = { cell, pos, vel: o.vel, acc: o.acc, drag: o.drag, size: o.size || [s, s], rot: o.rot ?? 0, spin: o.spin || 0, sz: o.sz, life: o.life || 1, flat: o.flat, align: o.align, delay: o.delay, erode: o.erode ?? 0.15 };
    const a = E.spawn({ ...base, layer: 'deep', pal: o.pal ?? 'steel', heat: o.heat ?? 1.0, dens: o.dens ?? 1, fn: o.fn });
    const b = E.spawn({ ...base, pal: o.pal2 ?? 'steel', heat: o.heat2 ?? 1.05, occ: 0.15, dens: o.hiDens ?? 0.8, fn: o.fnHi || o.fn });
    return [a, b];
  }
  /** tia lửa ma sát: vạch cam kéo dài theo vận tốc, rơi có trọng lực */
  function sparks(at, { n = 10, speed = 4, dir = null, spread = 1, s = 1, delay = 0, up = 1 } = {}) {
    for (let i = 0; i < E.count(n); i++) { const d = dir ? dir.clone().normalize().add(V(R(-1, 1), R(-0.3, 1), R(-0.5, 0.5)).multiplyScalar(spread)).normalize() : V(R(-1, 1), R(-0.2, 1) * up, R(-0.6, 0.6)).normalize();
      E.spawn({ layer: 'glow', cell: 'streak', pal: 'spark', pos: at.clone(), vel: d.multiplyScalar(speed * R(0.5, 1.1)), acc: V(0, -9, 0), drag: 0.8, size: [0.05 * s, 0.22 * s], align: true, stretch: 0.25, life: R(0.35, 0.65), heat: 0.85, dens: 1, delay: delay + R(0, 0.05) }); }
  }
  function glint(at, { s = 1, delay = 0, life = 0.35 } = {}) {
    E.spawn({ layer: 'glow', cell: 'glint', pal: 'steel', pos: at.clone(), s: 0.7 * s, rot: R(-0.2, 0.2), sz: q => Math.sin(Math.PI * q), life, heat: 0.95, dens: 1, delay });
  }
  /** ánh kim loé CHẠY dọc lưỡi kiếm (từ chuôi tới mũi) */
  function sweep(a, b, { delay = 0, dur = 0.3, s = 1 } = {}) {
    E.spawn({ layer: 'glow', cell: 'glint', pal: 'steel', pos: a.clone(), s: 0.45 * s, life: dur, delay, heat: 0.95, dens: 1, fn: (p, dt, q) => p.pos.copy(a).lerp(b, q) });
  }
  function chips(at, { n = 6, speed = 3, s = 1 } = {}) {
    for (let i = 0; i < E.count(n); i++) body(at.clone(), { cell: 'chip' + (i % 3), size: [0.15 * s, 0.15 * s], vel: V(R(-1, 1), R(0.2, 1.2), R(-0.5, 0.5)).normalize().multiplyScalar(speed * R(0.5, 1)), acc: V(0, -9, 0), rot: R(0, 6), spin: R(-12, 12), life: R(0.6, 0.9), heat: 1.0 });
  }
  function smoke(at, { n = 2, s = 1, spread = 0.4 } = {}) {
    for (let i = 0; i < E.count(n); i++) E.spawn({ layer: 'smoke', cell: 'smoke', pos: at.clone().add(V(R(-1, 1) * spread, 0, R(-1, 1) * spread * 0.5)), vel: V(R(-0.4, 0.4), R(0.3, 0.6), 0), drag: 1.2, s: R(0.6, 0.9) * s, sz: q => 0.6 + q, life: R(0.7, 1.1), heat: 0.3, dens: 0.45, erode: 0.6 });
  }
  /** đĩa cưa: quay cực nhanh, bay theo đường P */
  function sawDisc(P, { s = 1, life = 1, delay = 0 } = {}) {
    const f = follow(P);
    body(P(0), { cell: 'saw', size: [0.9 * s, 0.9 * s], spin: 28, life, delay, heat: 1.0, heat2: 1.1, fn: f, fnHi: f, sz: q => Math.min(1, q * life / 0.08) });
  }
  /** kiếm 3D: o = { from, to, dur, life, tilt } — bay thẳng rồi CẮM, khựng, rung nhẹ */
  function sword3(from, to, { s = 1.0, dur = 0.35, life = 1.6, delay = 0, yaw = 0, pointDown = true, onHit = null } = {}) {
    const D = to.clone().sub(from), ang = Math.atan2(D.x, -D.y);
    let hit = false;
    sword({ pos: from.clone(), s, fixed: true, ground: false, life, delay, rot: V(0, yaw, pointDown ? Math.PI + ang : ang),
      fn: (r, dt, u) => { const t = u * life; if (t < dur) { const k = t / dur; r.pos.copy(from).lerp(to, k * k); } else { if (!hit) { hit = true; if (onHit) onHit(to); } const w = Math.max(0, 1 - (t - dur) / 0.25); r.pos.copy(to); r.rot.x = Math.sin(t * 60) * 0.06 * w; } } });
  }

  const O = V(0, 0, 0);
  const MOTIFS = [
    { g: 0, n: 'Kiếm thép', d: 'Ba thanh KIẾM 3D thật (lưỡi bạc 4 cạnh, chuôi vàng) lơ lửng mũi chúc xuống, xoay chậm; ÁNH KIM chạy dọc lưỡi từ chuôi tới mũi (Mưa Kiếm Thép bản cũ có kiếm chuôi vàng).',
      run: async () => { for (let i = 0; i < 3; i++) { const x = -1.2 + i * 1.2, c = V(x, 1.5, 0);
          sword({ pos: c.clone(), s: 1.3, fixed: true, ground: false, life: 2.4, delay: i * 0.12, rot: V(0, 0, Math.PI), sz: u => Math.min(1, u * 8), fn: (r, dt, u) => { r.rot.y = u * 4 + i; r.pos.y = 1.5 + Math.sin(u * 8 + i) * 0.08; } });
          for (let k = 0; k < 3; k++) sweep(V(x, 1.5, 0.05), V(x, 0.2, 0.05), { delay: 0.3 + i * 0.12 + k * 0.7, dur: 0.3 }); }
        await E.wait(2.6); } },
    { g: 0, n: 'Đĩa cưa', d: 'Đĩa cưa răng xiên có rãnh QUAY CỰC NHANH bay cắt ngang, cọ vào đâu toé tia lửa cam tới đó (mẫu ngoài: saw disc).',
      run: async () => { for (let i = 0; i < 3; i++) { const y = 0.7 + i * 0.5; sawDisc(q => V(-2.8 + q * 5.6, y + Math.sin(q * 3) * 0.1, 0.2 - i * 0.2), { life: 1.2, delay: i * 0.3, s: 0.8 + i * 0.1 });
          E.wait(i * 0.3).then(() => E.every(0.06, 1.2, (u) => { if (Math.abs(u - 0.5) < 0.12) sparks(V(-2.8 + u * 5.6, y - 0.35, 0.2 - i * 0.2), { n: 3, speed: 3, dir: V(-1, 0.5, 0), spread: 0.5 }); })); }
        await E.wait(2.2); } },
    { g: 0, n: 'Bánh răng', d: 'Hai bánh răng ĂN KHỚP quay ngược chiều nhau, bánh nhỏ quay nhanh hơn; mỗi nhịp khớp loé ánh kim.',
      run: async () => { const a = V(-0.45, 1.3, 0), b = V(0.62, 1.05, 0.02);
        body(a, { cell: 'gear', size: [1.5, 1.5], spin: 1.2, life: 2.4, sz: q => Math.min(1, q * 8) }); body(b, { cell: 'gearS', size: [1.05, 1.05], spin: -1.2 * 10 / 7, rot: 0.2, life: 2.4, sz: q => Math.min(1, q * 8) });
        await E.every(0.35, 2.2, () => glint(V(0.12, 1.2, 0.1), { s: 0.7 })); await E.wait(0.3); } },
    { g: 0, n: 'Tia lửa ma sát', d: 'Tia lửa cam vàng KÉO DÀI theo đà bay, rơi cong theo trọng lực, toé từ một điểm cọ kim loại (khác đốm lửa tròn hệ Lửa).',
      run: async () => { await E.every(0.06, 1.8, () => sparks(V(0, 1.0, 0), { n: 4, speed: 5, dir: V(1, 0.6, 0), spread: 0.6 })); await E.wait(0.6); } },
    { g: 0, n: 'Giáp ghép', d: 'Các tấm giáp LỤC GIÁC bay tới và ghép "CẠCH" khít nhau thành tấm khiên; ánh kim quét ngang qua khiên (mẫu ngoài: plates snapping).',
      run: async () => { const c = V(0, 1.3, 0.3), cells = [[0, 0], [1, 0], [-1, 0], [0.5, 0.87], [-0.5, 0.87], [0.5, -0.87], [-0.5, -0.87]];
        cells.forEach(([x, y], i) => { const to = c.clone().add(V(x * 0.62, y * 0.62, 0)), from = to.clone().add(V(x * 3 + R(-1, 1), y * 2 + R(-1, 1), R(0.5, 1.5)));
          const P = q => { const k = Math.min(1, q * 2.2 / 0.35); return from.clone().lerp(to, 1 - (1 - k) ** 4); };
          body(from, { cell: 'plate', size: [0.66, 0.66], life: 2.2, delay: i * 0.07, fn: follow(P), fnHi: follow(P) }); E.wait(i * 0.07 + 0.35).then(() => { glint(to, { s: 0.5 }); sparks(to, { n: 2, speed: 2 }); }); });
        await E.wait(1.0); E.spawn({ layer: 'glow', cell: 'streak', pal: 'steel', pos: c.clone().add(V(-1.2, 0, 0.1)), vel: V(4, 0, 0), size: [0.5, 2.2], rot: Math.PI / 2 + 0.3, life: 0.55, heat: 0.8, dens: 0.7 }); await E.wait(1.4); } },
    { g: 0, n: 'Ánh kim loé', d: 'Ánh kim loé hình chữ thập mảnh, sắc (khác lấp lánh tròn): bật ra ở các cạnh kim loại, cực ngắn.',
      run: async () => { await E.every(0.1, 1.8, () => glint(V(R(-1.6, 1.6), R(0.6, 2), R(-0.3, 0.3)), { s: R(0.7, 1.3) })); await E.wait(0.5); } },
    { g: 0, n: 'Từ trường', d: 'Hai cực nam châm: MẠT SẮT bay xếp hàng theo các đường cong từ trường nối 2 cực (mẫu ngoài: Polar Field) — kiểu chuyển động không hệ nào có.',
      run: async () => { const a = V(-1.3, 1.2, 0), b = V(1.3, 1.2, 0); for (const p of [a, b]) E.spawn({ layer: 'glow', cell: 'glow', pal: 'steel', pos: p, s: 1.0, life: 2.4, heat: 0.75, dens: 0.8 });
        await E.every(0.03, 2.0, () => { const h = R(-1.2, 1.2), z = R(-0.3, 0.3), P = q => V(a.x + (b.x - a.x) * q, a.y + Math.sin(Math.PI * q) * h, z * Math.sin(Math.PI * q));
          E.spawn({ layer: 'deep', cell: 'filing', pal: 'steel', pos: P(0), size: [0.08, 0.3], align: true, life: 0.9, heat: 1.1, dens: 1, erode: 0, fn: follow(P) }); }); await E.wait(0.8); } },
    { g: 0, n: 'Vết chém thép', d: 'Vệt chém hình lưỡi liềm SẮC, mép ngoài trắng bạc, khựng một nhịp rồi tắt; tia lửa toé theo hướng chém (vệt chém bạc bản cũ).',
      run: async () => { body(V(-0.3, 1.2, 0), { cell: 'arcblade', size: [2.0, 2.0], rot: -0.6, life: 0.45, erode: 0.7, heat: 1.05, heat2: 1.2, sz: q => 0.7 + 0.3 * Math.min(1, q / 0.08) }); sparks(V(0.3, 0.6, 0), { n: 8, dir: V(1, -0.2, 0) });
        await E.wait(0.5); body(V(0.5, 1.2, 0), { cell: 'arcblade', size: [2.0, 2.0], rot: 2.4, life: 0.45, erode: 0.7, heat: 1.05, heat2: 1.2, sz: q => 0.7 + 0.3 * Math.min(1, q / 0.08) }); sparks(V(0, 1.7, 0), { n: 8, dir: V(-1, 0.3, 0) }); await E.wait(1.0); } },
    // ── cho chiêu ──
    { g: 1, n: 'Thép văng sau đòn', d: 'Sau khi trúng: mảnh thép nhỏ văng nảy "lách cách", tia lửa nhỏ rỉ xuống, ánh kim loé quanh, một thanh kiếm còn cắm dưới đất.',
      run: async () => { chips(V(0, 1.1, 0), { n: 8 }); sword3(V(0.9, 2.6, 0.2), V(0.9, 0.45, 0.2), { life: 2.4, dur: 0.25, onHit: (p) => { sparks(V(p.x, 0.1, p.z), { n: 8, speed: 3 }); smoke(V(p.x, 0.1, p.z)); } });
        E.every(0.12, 2, () => { if (Math.random() < 0.6) sparks(V(R(-0.4, 0.4), 1.0, 0), { n: 1, speed: 1.2 }); }); E.every(0.3, 2, () => glint(V(R(-1, 1), R(0.4, 1.6), 0), { s: 0.6 })); await E.wait(2.6); } },
    { g: 1, n: 'Pháo Ánh Thép', d: 'Flash Cannon bản cũ: cầu bạc tụ sáng, tấm LỤC GIÁC hiện ở nòng, rồi tia bạc trắng bắn thẳng; trúng → loé trắng xanh + tia lửa + vòng lục giác.',
      run: async () => { const a = V(-2.0, 1.2, 0.3), b = V(1.0, 1.1, -0.2), D = b.clone().sub(a).normalize();
        E.spawn({ layer: 'glow', cell: 'hexring', pal: 'steel', pos: a.clone().addScaledVector(D, 0.3), s: 1.1, spin: 3, life: 1.2, heat: 0.85, dens: 0.9 });
        await E.tween(0.4, u => { E.spawn({ layer: 'glow', cell: 'glow', pal: 'steel', pos: a, s: 0.4 + u * 1.0, life: 0.05, heat: 0.85, dens: 1 }); LT(a, 3 + u * 5, 0.05); });
        await E.every(0.025, 0.55, () => { const L = b.distanceTo(a), N = 8; for (let i = 0; i < N; i++) { const c = a.clone().addScaledVector(D, L * (i + 0.5) / N); E.spawn({ layer: 'fire', cell: 'beam', pal: 'steel', pos: c, vel: D.clone().multiplyScalar(0.12), size: [0.95, L / N * 1.3], align: true, life: 0.05, heat: 1.2, dens: 0.9, erode: 0 }); } LT(b, 8, 0.05); });
        E.spawn({ layer: 'glow', cell: 'glow', pal: 'steel', pos: b, s: 2.4, life: 0.35, heat: 0.9, dens: 1 }); E.spawn({ layer: 'glow', cell: 'hexring', pal: 'steel', pos: b, s: 1.0, sz: q => 0.5 + q * 1.5, life: 0.4, heat: 0.85, dens: 1 }); sparks(b, { n: 12, speed: 4 }); await E.wait(0.9); } },
    { g: 1, n: 'Mưa Kiếm', d: 'Steel Beam bản cũ: KIẾM 3D chuôi vàng rơi xiên từ trên trời, cắm phập quanh mục tiêu (khựng + rung), mỗi nhát toé lửa + bụi; ánh kim chạy dọc lưỡi.',
      run: async () => { for (let i = 0; i < E.count(9); i++) { const to = V(R(-1.4, 1.6), 0.5, R(-0.6, 0.5)), from = to.clone().add(V(R(-1.2, -0.4), 3.2, 0));
          sword3(from, to, { delay: i * 0.12, life: 2.2 - i * 0.08, dur: 0.28, onHit: (p) => { sparks(V(p.x, 0.15, p.z), { n: 6, speed: 3 }); smoke(V(p.x, 0.1, p.z), { n: 1 }); LT(p, 5, 0.06); } }); }
        await E.wait(2.5); } },
    { g: 1, n: 'Cưa Thép', d: 'Đĩa cưa lớn bay vòng tới mục tiêu, dừng lại NGHIẾN tại chỗ: suối tia lửa cam phụt ngược + mạt thép văng, rồi bật ra.',
      run: async () => { const a = V(-2.2, 1.0, 0.4), b = V(0.9, 1.1, -0.2);
        const P = q => { const t = q * 1.8; if (t < 0.5) { const k = t / 0.5; return a.clone().lerp(b, k).add(V(0, Math.sin(Math.PI * k) * 0.6, 0)); } if (t < 1.3) return b.clone().add(V(R(-0.03, 0.03), R(-0.03, 0.03), 0)); return b.clone().add(V((t - 1.3) * 5, (t - 1.3) * 3, 0)); };
        sawDisc(P, { s: 1.1, life: 1.8 }); E.wait(0.5).then(() => E.every(0.04, 0.8, () => { sparks(b.clone().add(V(-0.2, -0.3, 0)), { n: 4, speed: 5, dir: V(-1, 0.6, 0), spread: 0.4 }); LT(b, 6, 0.05); }));
        E.wait(0.6).then(() => chips(b, { n: 6 })); await E.wait(2.0); } },
    { g: 1, n: 'Đuôi Sắt', d: 'Iron Tail: vệt chém thép NẶNG bổ từ trên xuống, chạm đất → khựng, vết lõm sáng, tia lửa toé quạt hai bên, bụi.',
      run: async () => { const c = V(0.3, 1.0, 0); body(c, { cell: 'arcblade', size: [2.6, 2.6], rot: 1.3, life: 0.45, erode: 0.7, heat: 1.05, heat2: 1.2, sz: q => 0.6 + 0.4 * Math.min(1, q / 0.08) });
        await E.wait(0.1); E.spawn({ layer: 'glow', cell: 'hexring', pal: 'steel', pos: V(c.x, 0.05, 0), flat: true, s: 1.2, sz: q => 0.4 + q * 1.4, life: 0.4, heat: 0.8, dens: 0.9 });
        sparks(V(c.x, 0.1, 0), { n: 10, speed: 5, dir: V(1, 0.4, 0), spread: 0.4 }); sparks(V(c.x, 0.1, 0), { n: 10, speed: 5, dir: V(-1, 0.4, 0), spread: 0.4 }); smoke(V(c.x, 0.1, 0), { n: 3, s: 1.1, spread: 0.6 }); chips(V(c.x, 0.2, 0), { n: 5 }); LT(V(c.x, 0.4, 0), 10, 0.12); await E.wait(1.2); } },
    { g: 1, n: 'Thiết Bích', d: 'Iron Defense: tấm giáp lục giác bay tới ghép thành VÒM khiên quanh mục tiêu (2 tầng), cạch cạch nối nhau; xong thì ánh kim quét qua cả vòm.',
      run: async () => { const c = V(0, 0, 0), list = [];
        for (let row = 0; row < 3; row++) { const n = [8, 7, 4][row], y = 0.35 + row * 0.62, r = [1.15, 0.98, 0.55][row]; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + row * 0.3; list.push(V(c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r * 0.6)); } }
        list.forEach((to, i) => { const from = to.clone().add(V(R(-3, 3), R(1, 3), R(1, 2))); const P = q => { const k = Math.min(1, q * 2.4 / 0.3); return from.clone().lerp(to, 1 - (1 - k) ** 4); };
          body(from, { cell: 'plate', size: [0.6, 0.6], life: 2.4 - i * 0.03, delay: i * 0.03, dens: 0.85, fn: follow(P), fnHi: follow(P) }); E.wait(i * 0.03 + 0.3).then(() => { if (i % 3 === 0) sparks(to, { n: 1, speed: 1.5 }); }); });
        await E.wait(1.2); await E.every(0.05, 0.5, (u) => glint(V(-1.1 + u * 2.2, 0.4 + u * 1.2, 0.6), { s: 0.6 })); await E.wait(0.8); } },
    { g: 1, n: 'Kiếm Trồi', d: 'Hàng KIẾM 3D mũi chĩa lên đâm vụt ra khỏi đất nối tiếp nhau về phía mục tiêu (mẫu ngoài: line of blades bursting from ground), mỗi thanh toé lửa ở gốc.',
      run: async () => { const a = V(-2.4, 0, 0.4), b = V(1.0, 0, -0.2), N = E.count(7);
        for (let i = 0; i < N; i++) { const g = a.clone().lerp(b, i / (N - 1)).add(V(R(-0.1, 0.1), 0, R(-0.15, 0.15))), s = 0.6 + i * 0.05;
          sword({ pos: V(g.x, -1, g.z), s, fixed: true, ground: false, life: 1.4, delay: i * 0.08, rot: V(R(-0.25, 0.25), R(0, 6), R(-0.25, 0.25)),
            fn: (r, dt, u) => { const t = u * 1.4, k = Math.min(1, t / 0.1); r.pos.y = -0.9 * s + k * 1.3 * s - (t > 1.1 ? (t - 1.1) / 0.3 * 1.2 * s : 0); } });
          E.wait(i * 0.08).then(() => { sparks(V(g.x, 0.05, g.z), { n: 4, speed: 3 }); smoke(V(g.x, 0.05, g.z), { n: 1, s: 0.7 }); LT(V(g.x, 0.5, g.z), 5, 0.05); }); }
        await E.wait(1.9); } },
    { g: 1, n: 'Khoan Thép', d: 'Chỉ cho Mega (Corkscrew Crash bản cũ): MŨI KHOAN thép khổng lồ (rãnh xoắn chạy) cắm xuống mục tiêu, bánh răng quay sau lưng, suối tia lửa phụt tròn, vòng kiếm 3D trồi quanh.',
      run: async () => { const c = V(0.2, 0, 0), top = V(0.2, 3.6, -0.3), hit = V(0.2, 1.3, 0), dur = 2.4;
        body(V(-0.9, 2.6, -1.2), { cell: 'gear', size: [2.2, 2.2], spin: 1.5, life: dur, sz: q => Math.min(1, q * 6) }); body(V(1.3, 2.3, -1.2), { cell: 'gearS', size: [1.5, 1.5], spin: -2.1, life: dur, sz: q => Math.min(1, q * 6) });
        let f = 0; const P = q => { const t = q * dur; return t < 0.6 ? top.clone().lerp(hit, (t / 0.6) ** 2) : hit.clone().add(V(R(-0.03, 0.03), -Math.min(0.5, (t - 0.6) * 0.4), 0)); };
        body(top, { cell: 'drill0', size: [1.5, 2.4], life: dur - 0.3, heat: 1.0, heat2: 1.1, fn: (p, dt, q) => { follow(P)(p, dt, q); p.cell = E.cellIdx['drill' + ((f++ >> 1) & 3)]; }, fnHi: (p, dt, q) => { follow(P)(p, dt, q); p.cell = E.cellIdx['drill' + ((f >> 1) & 3)]; } });
        await E.wait(0.6); E.every(0.04, 1.4, () => { sparks(V(c.x, 0.4, c.z), { n: 4, speed: 6, up: 1.3 }); LT(V(c.x, 0.6, c.z), 8, 0.05); }); smoke(V(c.x, 0.1, 0), { n: 4, s: 1.2, spread: 0.8 });
        for (let i = 0; i < E.count(8); i++) { const a = i / 8 * 6.283, g = V(c.x + Math.cos(a) * 1.5, 0, Math.sin(a) * 0.9);
          sword({ pos: V(g.x, -1, g.z), s: 0.7, fixed: true, ground: false, life: 1.4, delay: 0.2 + i * 0.04, rot: V(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4), fn: (r, dt, u) => { const t = u * 1.4; r.pos.y = -0.6 + Math.min(1, t / 0.1) * 0.95 - (t > 1.1 ? (t - 1.1) / 0.3 : 0); } }); }
        await E.wait(1.8); } },
  ];
  return { body, sword, sword3, sparks, glint, sweep, chips, smoke, sawDisc, MOTIFS };
}

export const STEEL_TYPE = { key: 'steel', vn: 'Thép', color: '#8a98a8', fx: STEEL_FX, ramps: { steel: STEEL_RAMP, spark: SPARK_RAMP }, shapes: steelShapes,
  motifs: (THREE, E) => steelKit(THREE, E).MOTIFS };
