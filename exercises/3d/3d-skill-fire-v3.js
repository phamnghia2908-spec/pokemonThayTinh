/**
 * 3d-skill-fire-v3.js — MẪU hệ Lửa bản 3, dựng bằng bộ "nét cọ" (3d-fx-brush.js). Chưa đưa vào game.
 * Mỗi lần ra chiêu: vẽ lại toàn bộ hình lửa/khói/tàn (reroll) + đường bay, hướng xoáy, số nét… ngẫu nhiên.
 *
 *  Nhẹ  Tàn Lửa      — vòng lửa nhỏ xoáy quanh miệng, 3–4 cầu lửa bay cong để lại vệt cọ lửa,
 *                       mỗi quả nổ thành cụm lửa biến dạng + nổ sao; quả cuối có vệt quét + cháy âm ỉ.
 *  Vừa  Phun Lửa     — lửa liếm dưới chân, luồng lửa = hàng trăm lưỡi lửa tự biến dạng + các nét cọ xoắn chạy dọc luồng,
 *                       kết bằng lốc lửa quấn quanh địch (nét trước, nét sau lưng) + cột lửa ghép từ nét cọ + nền lửa.
 *  Nặng Đại Hỏa Tinh — cảnh tối cam, nền bùng vệt lửa, sao lửa 5 cánh vẽ bằng nét cọ quay tròn bay tới, nổ:
 *                       ngôi sao lửa trên đất, 5 trụ lửa xoắn ở 5 đỉnh, lốc lửa lớn, vệt quét chéo, nổ sao lớn, khói cuộn.
 */
import { THREE, Core, shake } from './3d-core.js';
import { Sfx } from './3d-sound.js';
import { registerSkill, tween, wait, FXU } from './3d-skill.js';
import { LFX } from './3d-skill-light.js';
import { FXB, initBrush } from './3d-fx-brush.js';

const { ease, stepForward } = FXU;
const { V, C, rnd, clamp01, tone, noise, setup, mouth, aim, missFx, groundAt, frame, bez, SVGI } = LFX;
initBrush();

const FIRE = C('#ff7a1a');
const ban = (S, name, tier, dur) => FXB.banner({ A: S.A, name, tier, color: FIRE, icon: SVGI.fire, dur });
const camAxes = p => {
  const toC = V().subVectors(Core.camera.position, p).normalize();
  const ax = V().crossVectors(toC, V(0, 1, 0)).normalize(), ay = V().crossVectors(ax, toC).normalize();
  return { toC, ax, ay };
};
const boomSfx = (k = 1) => { noise({ dur: 0.4 * k, vol: 0.13 * k, f0: 900, f1: 110, q: 0.6 }); tone({ type: 'sawtooth', f0: 160, f1: 45, dur: 0.35 * k, vol: 0.05 * k }); };

// ═════════════════════════ NHẸ — Tàn Lửa ═════════════════════════
async function fireLight3(ctx) {
  FXB.reroll();
  const S = setup(ctx); const { A, T, p, dir, side, missed } = S;
  ban(S, 'Tàn Lửa', 'light', 1.2);
  const goBack = await stepForward(A, dir, 0.3);
  const o = mouth(S, 0.25);
  Sfx.charge('fire', p, 0.4);
  // vòng lửa nhỏ xoáy quanh miệng (nét cọ quấn vòng, mặt hướng camera)
  const { ax, ay, toC } = camAxes(o);
  for (let i = 0; i < 2; i++) {
    const a0 = rnd(0, 6.28), r = 0.45 * p * rnd(0.9, 1.2), pts = [];
    for (let j = 0; j <= 16; j++) { const a = a0 + (i ? -1 : 1) * j / 16 * Math.PI * 1.6; pts.push(V().copy(o).addScaledVector(ax, Math.cos(a) * r).addScaledVector(ay, Math.sin(a) * r * 0.8)); }
    FXB.stroke({ pts, width: 0.22 * p, pal: 'fire', dur: 0.35, len: 0.6, delay: i * 0.06 });
  }
  FXB.light({ pos: o, color: '#ff8a2a', power: 12, dur: 0.6 });
  await tween(0.32, () => { FXB.emit('ember', { pos: o, spread: 0.8, count: 1, toward: o, life: [0.3, 0.3], size: [0.1, 0.05] }); FXB.emit('flame', { pos: o, spread: 0.05, count: 1, size: [0.3 * p, 0.5 * p], up: 0.6, life: [0.3, 0.45] }); });
  // cầu lửa: mỗi quả 1 đường cong, để lại vệt cọ lửa
  const n = 3 + (Math.random() < 0.45 ? 1 : 0), end = aim(S), jobs = [];
  for (let i = 0; i < n; i++) {
    jobs.push((async () => {
      await wait(i * rnd(0.08, 0.13));
      const last = i === n - 1;
      const tgt = V().copy(end).add(V(rnd(-0.3, 0.3), rnd(-0.2, 0.3), rnd(-0.3, 0.3)));
      const ctrl = V().lerpVectors(o, tgt, 0.5).addScaledVector(side, rnd(-1.3, 1.3)).add(V(0, rnd(0.3, 1.3), 0));
      const path = []; for (let j = 0; j <= 12; j++) path.push(bez(V(), o, ctrl, tgt, j / 12));
      const dur = rnd(0.3, 0.38);
      FXB.stroke({ pts: path, width: 0.32 * p, pal: 'fire', dur: dur + 0.12, len: 0.4, ease: k => Math.min(1, k * 1.25), taper: 0.6, head: 0.9 });
      tone({ type: 'sawtooth', f0: rnd(520, 700), f1: 190, dur: 0.22, vol: 0.03 });
      const pos = V();
      await tween(dur, k => {
        bez(pos, o, ctrl, tgt, k);
        FXB.emit('flame', { pos, spread: 0.06, count: 2, size: [0.45 * p, 0.6 * p], speed: [0.1, 0.4], up: 0.3, life: [0.22, 0.32] });
        if (Math.random() < 0.4) FXB.emit('ember', { pos, count: 1, speed: [0.5, 1.5] });
      });
      if (missed) { if (last) missFx(S, tgt); }
      else FXB.impact(S, { final: last, kb: 0.4 });
      FXB.fireBurst(tgt, last ? 0.85 * p : 0.5 * p, { star: last || Math.random() < 0.5 });
      FXB.light({ pos: V(tgt.x, tgt.y + 0.5, tgt.z), color: '#ff7a1a', power: last ? 26 : 12, dur: 0.45 });
      boomSfx(last ? 1 : 0.6);
      if (last) {
        FXB.slash(tgt, { r: 0.9 * p, width: 0.4 * p, dur: 0.28 });
        FXB.scorch(groundAt(S, tgt), { r: 0.9 * p });
      }
    })());
  }
  await wait(0.25); goBack();
  await Promise.all(jobs);
  if (!missed) FXB.burn(T, 1.1);
  await wait(0.3);
}

// ═════════════════════════ VỪA — Phun Lửa ═════════════════════════
async function fireMedium3(ctx) {
  FXB.reroll();
  const S = setup(ctx); const { A, T, p, dir, missed } = S;
  ban(S, 'Phun Lửa', 'medium', 1.5);
  const base = V().copy(A.group.position);
  // lửa liếm dưới chân + nét cọ lửa quấn người đánh
  FXB.vortex({ c: base, r: Math.max(0.6, A.width * 0.55), h: A.height * 0.9, n: 3, dur: 0.6, turns: 0.7, width: 0.3 * p });
  tween(0.7, () => FXB.emit('flame', { pos: V(base.x, base.y + 0.05, base.z), spread: V(A.width * 0.45, 0, A.width * 0.45), count: 1.5, size: [0.45, 0.75], up: 1.6 }));
  const goBack = await stepForward(A, dir, 0.35);
  const o = mouth(S, 0.3), end = aim(S);
  Sfx.charge('fire', p, 0.45);
  FXB.light({ pos: o, color: '#ff8a2a', power: 18, dur: 1.9, env: k => k < 0.2 ? k / 0.2 : k > 0.85 ? (1 - k) / 0.15 : 1 });
  await tween(0.35, () => FXB.emit('flame', { pos: o, spread: 1, count: 1.5, toward: o, life: [0.33, 0.33], size: [0.5 * p, 0.25 * p] }));
  // LUỒNG LỬA: lưỡi lửa tự biến dạng phun theo hướng + nét cọ xoắn dọc luồng
  const d = V().subVectors(end, o); const L = d.length(); d.normalize();
  const { s: sd, u } = frame(d);
  noise({ dur: 1.25, vol: 0.14, f0: 800, f1: 450, q: 0.5 });
  tone({ type: 'sawtooth', f0: 85, f1: 65, dur: 1.2, vol: 0.045 });
  let chipT = 0, nextStroke = 0, t = 0;
  FXB.light({ pos: () => V().copy(o).addScaledVector(d, L * 0.6).add(V(0, 0.4, 0)), color: '#ff6a14', power: 24, dur: 1.3, flicker: 0.45 });
  await tween(1.15, (k, dt) => {
    t += dt;
    const grow = clamp01(k / 0.18), f = k > 0.85 ? (1 - k) / 0.15 : 1, reach = L * grow;
    FXB.emit('flame', { pos: o, spread: 0.08, count: 4 * f, dir: d, cone: 0.12, speed: [reach * 1.6, reach * 2], drag: 1, up: 0.25, size: [0.4 * p, 1.35 * p], life: [0.5, 0.65], turb: 3 });
    if (Math.random() < 0.5 * f) FXB.emit('flameAdd', { pos: o, spread: 0.1, count: 1, dir: d, cone: 0.1, speed: [reach * 1.6, reach * 2], drag: 1, size: [0.6 * p, 1.8 * p], life: [0.45, 0.6] });
    if (Math.random() < 0.35) FXB.emit('puff', { pos: V().copy(o).addScaledVector(d, reach * rnd(0.4, 0.9)).add(V(0, 0.55, 0)), count: 1, size: [0.5 * p, 1.2 * p], up: 1.1, peak: 0.6 });
    if (Math.random() < 0.5) FXB.emit('ember', { pos: V().copy(o).addScaledVector(d, reach * Math.random()), spread: 0.25, count: 1 });
    // nét cọ xoắn chạy dọc luồng, liên tục sinh mới
    if (t > nextStroke && k < 0.85) {
      nextStroke = t + rnd(0.09, 0.15);
      const ph = rnd(0, 6.28), tw = rnd(1.2, 2.2) * (Math.random() < 0.5 ? 1 : -1), pts = [];
      for (let j = 0; j <= 14; j++) { const tt = j / 14, a = ph + tt * tw * Math.PI, r = (0.12 + tt * 0.5) * p; pts.push(V().copy(o).addScaledVector(d, L * tt).addScaledVector(sd, Math.cos(a) * r).addScaledVector(u, Math.sin(a) * r)); }
      FXB.stroke({ pts, width: rnd(0.2, 0.34) * p, pal: 'fire', dur: rnd(0.3, 0.42), len: rnd(0.3, 0.5), edge: 0.6 });
    }
    if (!missed && grow >= 1) {
      FXB.emit('flame', { pos: end, spread: 0.45, count: 1.5, up: 2, size: [0.5 * p, 0.85 * p] });
      if ((chipT += dt) > 0.26) { chipT = 0; FXB.impact(S); }
    }
  });
  goBack();
  // KẾT: lốc lửa quấn địch + cột lửa nét cọ + nền lửa
  const g = groundAt(S, end);
  if (missed) missFx(S, end);
  else FXB.impact(S, { final: true, kb: 0.5 });
  FXB.fireBurst(end, 1.1 * p);
  boomSfx(1.2);
  const tw = Math.max(0.7, T.width * 0.55);
  FXB.vortex({ c: g, r: tw, h: 2.4 * p, n: 7, dur: 0.75, turns: 1, width: 0.42 * p, stagger: 0.04 });
  // cột lửa: các nét cọ thẳng đứng uốn lượn đi lên
  for (let i = 0; i < 4; i++) {
    const a = rnd(0, 6.28), r = rnd(0.1, 0.4) * p, pts = [];
    for (let j = 0; j <= 10; j++) { const tt = j / 10; pts.push(V(g.x + Math.cos(a) * r + Math.sin(tt * 5 + a) * 0.18, g.y + tt * 3.2 * p, g.z + Math.sin(a) * r + Math.cos(tt * 4 + a) * 0.18)); }
    FXB.stroke({ pts, width: rnd(0.35, 0.55) * p, pal: 'fire', dur: rnd(0.5, 0.7), len: 0.6, delay: i * 0.06, ease: k => k, alpha: 0.85 });
  }
  FXB.fireField(g, { r: 2.2 * p, n: 7, dur: 1 });
  FXB.scorch(g, { r: 1.4 * p, hold: 1 });
  FXB.light({ pos: V(g.x, g.y + 1.2, g.z), color: '#ff7a1a', power: 32, dur: 1, flicker: 0.45 });
  if (!missed) FXB.burn(T, 1.6);
  tone({ type: 'sawtooth', f0: 140, f1: 55, dur: 0.7, vol: 0.06 });
  await tween(0.9, k => FXB.emit('flame', { pos: g, spread: V(0.5 * p, 0, 0.5 * p), count: 2.5 * (1 - k), up: 3.5, size: [0.55 * p, 1 * p], life: [0.4, 0.6] }));
  await wait(0.3);
}

// ═════════════════════════ NẶNG — Đại Hỏa Tinh ═════════════════════════
function starPts(c, ax, ay, R, rot, inner = 0.42) {
  const out = [];
  for (let i = 0; i < 10; i++) { const a = rot + i / 10 * Math.PI * 2, r = i % 2 ? R * inner : R; out.push(V().copy(c).addScaledVector(ax, Math.cos(a) * r).addScaledVector(ay, Math.sin(a) * r)); }
  return out;
}
async function fireHeavy3(ctx) {
  FXB.reroll();
  const S = setup(ctx); const { A, T, p, dir, missed } = S;
  ban(S, 'Đại Hỏa Tinh', 'heavy', 1.7);
  FXB.dim({ k: 0.55, tint: '#3a1406', inT: 0.35, hold: 2.4, outT: 0.6 });
  const mid = V().lerpVectors(A.group.position, T.group.position, 0.5);
  FXB.fireField(V(mid.x, 0, mid.z), { r: 4.5, n: 12, dur: 2.4 });
  const base = V().copy(A.group.position);
  FXB.vortex({ c: base, r: Math.max(0.7, A.width * 0.6), h: A.height * 1.2, n: 5, dur: 0.8, turns: 0.9, width: 0.4 * p });
  Sfx.charge('fire', p, 0.8);
  tone({ type: 'sawtooth', f0: 60, f1: 130, dur: 0.9, vol: 0.06 });
  const goBack = await stepForward(A, dir, 0.45);
  // SAO LỬA: 5 cánh là nét cọ (giữ, tự vẽ lại mỗi khung) + viền sao + lưỡi lửa ở đỉnh
  const o = mouth(S, 0.5), end = aim(S);
  const arms = Array.from({ length: 5 }, () => FXB.stroke({ pts: [o, V().copy(o).add(V(0, 0.1, 0))], width: 0.5, pal: 'fire', keep: true, taper: 0.12, head: 0, edge: 0.4 }));
  const rim = FXB.stroke({ pts: [o, V().copy(o).add(V(0, 0.1, 0))], width: 0.14, pal: 'fireGlow', keep: true, add: true, taper: 0.05, head: 0, edge: 0.3, alpha: 0.8 });
  let pos = V().copy(o), R = 0, rot = rnd(0, 6.28);
  const drawStar = (sz, dt) => {
    rot += dt * 4.5;
    const { ax, ay } = camAxes(pos), pts = starPts(pos, ax, ay, sz, rot);
    for (let i = 0; i < 5; i++) {
      const tip = pts[i * 2], l = pts[(i * 2 + 9) % 10], r = pts[i * 2 + 1];
      arms[i].set([V().copy(pos), V().lerpVectors(pos, tip, 0.5).lerp(V().lerpVectors(l, r, 0.5), 0.15), tip], t => sz * 0.75 * (1 - t * 0.8));
    }
    rim.set([...pts, pts[0], pts[1]].map(q => q.clone()), () => 0.12 * sz);
    if (Math.random() < 0.8) FXB.emit('flame', { pos: pts[((Math.random() * 5) | 0) * 2], count: 1, size: [0.35 * sz, 0.55 * sz], up: 0.5, life: [0.3, 0.45] });
    if (Math.random() < 0.4) FXB.emit('ember', { pos, spread: sz * 0.5, count: 1 });
  };
  FXB.light({ pos: () => pos, color: '#ff8a2a', power: 28, dur: 1.4, env: k => k < 0.3 ? k / 0.3 : 1 });
  await tween(0.55, (k, dt) => { R = 1.05 * p * ease.back(k); drawStar(R, dt); });
  goBack();
  // bay tới quay tròn, vệt cọ lửa theo sau
  Sfx.whoosh(p * 1.4, 0.5);
  noise({ dur: 0.55, vol: 0.12, f0: 700, f1: 350, q: 0.6 });
  const start = V().copy(o), ctrl = V().lerpVectors(o, end, 0.5).add(V(0, rnd(0.6, 1.4), 0));
  const path = []; for (let j = 0; j <= 12; j++) path.push(bez(V(), start, ctrl, end, ease.in(j / 12)));
  [0, 1].forEach(i => FXB.stroke({ pts: path.map(q => V().copy(q).add(V(0, (i - 0.5) * 0.4 * p, 0))), width: 0.26 * p, pal: 'fire', dur: 0.62, len: 0.45, ease: k => Math.min(1, ease.in(k) * 1.15), head: 0.9 }));
  await tween(0.5, (k, dt) => {
    bez(pos, start, ctrl, end, ease.in(k));
    drawStar(R * (1 - k * 0.1), dt * 2);
    FXB.emit('flame', { pos, spread: 0.3 * p, count: 2, size: [0.6 * p, 0.9 * p], speed: [0.2, 0.5], life: [0.3, 0.45] });
    if (Math.random() < 0.35) FXB.emit('puff', { pos, count: 1, size: [0.5 * p, 1.3 * p], peak: 0.55, up: 0.8 });
  });
  arms.forEach(a => a.kill()); rim.kill();
  // NỔ
  const g = groundAt(S, end);
  if (missed) missFx(S, end);
  else FXB.impact(S, { final: true, kb: 0.8, k: 1.3, tint: [2.4, 1.35, 0.7] });
  FXB.fireBurst(end, 1.7 * p);
  setTimeout(() => FXB.starburst(V(end.x, end.y + 0.3, end.z), { size: 2.2 * p, dur: 0.35 }), 40);
  boomSfx(1.6);
  shake(0.45 * p, 0.5);
  // ngôi sao lửa trên mặt đất: 5 cạnh là nét cọ nằm trên đất, tự vẽ lần lượt
  const RS = 2.5 * p, sp = starPts(V(g.x, g.y + 0.05, g.z), V(1, 0, 0), V(0, 0, 1), RS, rnd(0, 6.28), 0.42);
  for (let i = 0; i < 10; i++) FXB.stroke({ pts: [sp[i], V().lerpVectors(sp[i], sp[(i + 1) % 10], 0.5), sp[(i + 1) % 10]], width: 0.5 * p, face: V(0, 1, 0), pal: 'fire', dur: 0.9, len: 1, delay: i * 0.025, ease: k => k < 0.25 ? k / 0.25 : 1, taper: 0.25, head: 0, order: 18, alpha: 0.95 });
  // 5 trụ lửa xoắn ở 5 đỉnh
  for (let i = 0; i < 5; i++) {
    const tip = sp[i * 2];
    FXB.vortex({ c: tip, r: 0.35 * p, h: 2.6 * p, n: 3, dur: 0.7, turns: 1.2, width: 0.32 * p, stagger: 0.04, y: 0 });
    setTimeout(() => FXB.emit('flame', { pos: tip, spread: 0.2, count: 4, up: 3, size: [0.5 * p, 0.9 * p] }), i * 50);
  }
  // lốc lửa lớn quấn địch + vệt quét chéo
  const tw = Math.max(0.8, T.width * 0.6);
  FXB.vortex({ c: g, r: tw * 1.15, h: 3.2 * p, n: 9, dur: 0.9, turns: 1.1, width: 0.5 * p, stagger: 0.035 });
  setTimeout(() => FXB.slash(V(end.x, end.y + 0.2, end.z), { r: 1.4 * p, width: 0.6 * p, dur: 0.3 }), 120);
  setTimeout(() => FXB.slash(V(end.x, end.y + 0.2, end.z), { r: 1.6 * p, width: 0.55 * p, dur: 0.3 }), 230);
  FXB.scorch(g, { r: 2.6 * p, hold: 1.2 });
  FXB.light({ pos: V(g.x, g.y + 1.5, g.z), color: '#ff6a14', power: 55, dur: 1.4, flicker: 0.45, dist: 14 });
  if (!missed) FXB.burn(T, 2.2);
  tone({ type: 'sawtooth', f0: 120, f1: 40, dur: 1.0, vol: 0.07 });
  await tween(1.2, k => {
    if (Math.random() < 0.5) FXB.emit('puff', { pos: V(g.x, g.y + 1 + k * 2.2, g.z), spread: 0.5 * p, count: 1, size: [0.9 * p, 2 * p], up: 1.6, peak: 0.6, life: [1, 1.4] });
    FXB.emit('flame', { pos: g, spread: V(0.7 * p, 0, 0.7 * p), count: 2 * (1 - k), up: 3, size: [0.6 * p, 1.1 * p] });
    if (Math.random() < 0.6) FXB.emit('ember', { pos: g, spread: V(1.6 * p, 0.2, 1.6 * p), count: 1, up: 2.2 });
  });
  await wait(0.35);
}

export const FIRE_V3 = [
  { id: 'fire_light_v3', tier: 'light', name: 'Tàn Lửa', fn: fireLight3 },
  { id: 'fire_medium_v3', tier: 'medium', name: 'Phun Lửa', fn: fireMedium3 },
  { id: 'fire_heavy_v3', tier: 'heavy', name: 'Đại Hỏa Tinh', fn: fireHeavy3 },
];
FIRE_V3.forEach(s => registerSkill(s.id, { name: s.name, short: 'Hệ Lửa · mẫu 3', type: 'fire_v3', tier: s.tier, icon: SVGI.fire }, s.fn));
