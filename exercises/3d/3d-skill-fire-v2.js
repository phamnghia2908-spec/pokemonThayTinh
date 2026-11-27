/**
 * 3d-skill-fire-v2.js — LÀM MẪU hệ Lửa theo bộ đồ nghề mới (3d-fx-kit.js): nhẹ · vừa · nặng.
 * Đăng ký với id riêng (fire_light_v2…) để so sánh với bản cũ trên trang 3d-fx-preview.html; chưa đưa vào game.
 *
 *  Nhẹ  Tàn Lửa      — tụ tàn lửa ở miệng, bắn 3–4 cầu lửa (mỗi quả 1 đường cong khác), mỗi quả nổ thành chùm
 *                       lưỡi lửa toả ra, tia lửa, vòng rách nhỏ, vết cháy xém; địch bốc cháy âm ỉ.
 *  Vừa  Phun Lửa     — hào quang lửa dưới chân, luồng lửa cuộn gồm hàng trăm lưỡi lửa nở to dần + khói đen phía trên
 *                       + 2 dải lửa rách xoắn quanh luồng; địch bị nhấn chìm, kết bằng cột lửa mép lởm chởm,
 *                       lưỡi liềm lửa xoáy, nền cháy lốm đốm.
 *  Nặng Đại Hỏa Tinh — cảnh tối đỏ, nền bùng đốm lửa, sao lửa 5 cánh (dải rách) quay tròn bay tới, nổ thành
 *                       ngôi sao lửa trên mặt đất + 5 cột lửa ở 5 đỉnh + 3 lưỡi liềm xoáy + cột khói đen.
 * Mỗi lần ra chiêu: số quả cầu, đường bay, hướng xoáy, hình lưỡi lửa, vị trí đốm cháy… đều ngẫu nhiên.
 */
import { THREE, Core, shake } from './3d-core.js';
import { Sfx } from './3d-sound.js';
import { registerSkill, tween, wait, FXU } from './3d-skill.js';
import { LFX } from './3d-skill-light.js';
import { FX, initKit } from './3d-fx-kit.js';

const { ease, stepForward } = FXU;
const { V, C, rnd, clamp01, tone, noise, setup, mouth, aim, missFx, groundAt, frame, bez, SVGI } = LFX;
initKit();

const FIRE = C('#ff7a1a');
const ban = (S, name, tier, dur) => FX.banner({ A: S.A, name, tier, color: FIRE, icon: SVGI.fire, dur });

/** Chùm nổ lửa chung: lưỡi lửa toả ra + tia lửa + vòng rách + khói + đèn */
function fireBurst(at, p, { big = 1, ground } = {}) {
  FX.emit('flameTongue', { pos: at, out: true, spread: 0.15 * big, count: 14 * big, speed: [3 * big, 7 * big], size: [0.5 * p * big, 1.1 * p * big], life: [0.25, 0.45] });
  FX.emit('flame', { pos: at, spread: 0.35 * big, count: 10 * big, size: [0.6 * p * big, 1.3 * p * big], speed: [0.5, 2], up: 1.6 });
  FX.emit('spark', { pos: at, out: true, spread: 0.1, count: 12 * big, speed: [5, 12], size: [0.3 * p, 0.12 * p] });
  FX.emit('smoke', { pos: V(at.x, at.y + 0.3, at.z), spread: 0.4 * big, count: 4 * big, size: [0.6 * p * big, 1.8 * p * big], up: 1.2, peak: 0.5 });
  FX.emit('ember', { pos: at, spread: 0.4 * big, count: 8 * big, speed: [1, 3] });
  if (ground) FX.shock({ pos: ground, r0: 0.2, r1: 2.2 * p * big, dur: 0.45, ramp: 'fire' });
  FX.light({ pos: V(at.x, at.y + 0.6, at.z), color: '#ff7a1a', power: 25 * big, dur: 0.5 });
  noise({ dur: 0.35, vol: 0.12 * Math.min(1.5, big), f0: 900, f1: 120, q: 0.6 });
  tone({ type: 'sawtooth', f0: 160, f1: 50, dur: 0.3, vol: 0.05 });
}

// ═════════════════════════ NHẸ — Tàn Lửa ═════════════════════════
async function fireLight2(ctx) {
  const S = setup(ctx); const { A, T, p, dir, side, missed } = S;
  ban(S, 'Tàn Lửa', 'light', 1.2);
  const goBack = await stepForward(A, dir, 0.3);
  // tụ lửa ở miệng: tàn lửa bay về + ngọn lửa nhỏ bùng lên
  const o = mouth(S, 0.25);
  Sfx.charge('fire', p, 0.35);
  FX.light({ pos: o, color: '#ff8a2a', power: 12, dur: 0.6, env: k => Math.min(1, k * 2) });
  await tween(0.32, () => {
    FX.emit('ember', { pos: o, spread: 0.9, count: 2, toward: o, life: [0.3, 0.3], size: [0.1, 0.04] });
    FX.emit('flame', { pos: o, spread: 0.06, count: 2, size: [0.2 * p, 0.45 * p], up: 1, life: [0.2, 0.35] });
  });
  // 3–4 cầu lửa, mỗi quả một đường cong
  const n = 3 + (Math.random() < 0.4 ? 1 : 0);
  const end = aim(S);
  const jobs = [];
  for (let i = 0; i < n; i++) {
    jobs.push((async () => {
      await wait(i * rnd(0.09, 0.14));
      const last = i === n - 1;
      const tgt = V().copy(end).add(V(rnd(-0.25, 0.25), rnd(-0.2, 0.25), rnd(-0.25, 0.25)));
      const ctrl = V().lerpVectors(o, tgt, 0.5).addScaledVector(side, rnd(-1.2, 1.2)).add(V(0, rnd(0.3, 1.2), 0));
      const pos = V();
      tone({ type: 'sawtooth', f0: rnd(500, 700), f1: 180, dur: 0.25, vol: 0.03 });
      await tween(rnd(0.28, 0.36), () => {});
      const dur = rnd(0.3, 0.38);
      await tween(dur, k => {
        bez(pos, o, ctrl, tgt, k);
        FX.emit('flame', { pos, spread: 0.05, count: 3, size: [0.35 * p, 0.7 * p], speed: [0.2, 0.6], up: 0.6, life: [0.15, 0.3], heat: [1.05, 1.25], peak: 0.8 });
        if (Math.random() < 0.5) FX.emit('ember', { pos, count: 1, speed: [0.5, 1.5] });
        if (Math.random() < 0.25) FX.emit('smoke', { pos, count: 1, size: [0.2 * p, 0.6 * p], peak: 0.35, life: [0.5, 0.8] });
      });
      if (missed) { if (last) missFx(S, tgt); }
      else FX.impact(S, { final: last, kb: 0.4 });
      fireBurst(tgt, p, { big: last ? 0.9 : 0.55, ground: last ? groundAt(S, tgt) : null });
      if (last) FX.decal({ pos: groundAt(S, tgt), r: 0.9 * p, ramp: 'smoke', glow: 'fireDeep', hold: 0.6, fade: 0.6 });
    })());
  }
  await wait(0.25); goBack();
  await Promise.all(jobs);
  if (!missed) FX.status(T, 'burn', 1.0);
  await wait(0.3);
}

// ═════════════════════════ VỪA — Phun Lửa ═════════════════════════
async function fireMedium2(ctx) {
  const S = setup(ctx); const { A, T, p, dir, missed } = S;
  ban(S, 'Phun Lửa', 'medium', 1.5);
  FX.aura(S, { dur: 0.75, kind: 'fire' });
  const goBack = await stepForward(A, dir, 0.35);
  const o = mouth(S, 0.3), end = aim(S);
  // hít lửa vào: lưỡi lửa từ quanh người bị hút về miệng
  Sfx.charge('fire', p, 0.45);
  FX.light({ pos: o, color: '#ff8a2a', power: 18, dur: 1.9, env: k => k < 0.2 ? k / 0.2 : k > 0.85 ? (1 - k) / 0.15 : 1 });
  await tween(0.4, () => {
    FX.emit('flame', { pos: o, spread: 1.1, count: 2, toward: o, life: [0.35, 0.35], size: [0.5 * p, 0.15 * p] });
    FX.emit('ember', { pos: o, spread: 1.4, count: 1, toward: o, life: [0.35, 0.35] });
  });
  // LUỒNG LỬA
  const d = V().subVectors(end, o); const L = d.length(); d.normalize();
  const { s: sd, u } = frame(d);
  const rbs = [0, 1].map(i => FX.ribbon({ pts: [o, V().copy(o).addScaledVector(d, 0.1)], width: 0.3, ramp: 'fire', scroll: [-3, 0], scale: [3, 1], heat: 1.6, head: 0.05, tail: 0.3 }));
  noise({ dur: 1.25, vol: 0.14, f0: 800, f1: 450, q: 0.5 });
  tone({ type: 'sawtooth', f0: 85, f1: 65, dur: 1.2, vol: 0.045 });
  let chipT = 0;
  const midL = () => V().copy(o).addScaledVector(d, L * 0.6).add(V(0, 0.4, 0));
  FX.light({ pos: midL, color: '#ff6a14', power: 26, dur: 1.3, flicker: 0.5 });
  await tween(1.2, (k, dt) => {
    const grow = clamp01(k / 0.2), f = k > 0.85 ? (1 - k) / 0.15 : 1;
    const reach = L * grow;
    // hàng chục lưỡi lửa phun theo hướng, nở to dần, uốn theo rối
    FX.emit('flame', { pos: o, spread: 0.08, count: 6 * f, dir: d, cone: 0.14, speed: [reach * 1.9, reach * 2.3], drag: 1.2, up: 0.3, size: [0.25 * p, 1.4 * p], life: [0.5, 0.65], turb: 5, heat: [0.95, 1.15], peak: 0.5 });
    if (Math.random() < 0.6) FX.emit('smoke', { pos: V().copy(o).addScaledVector(d, reach * rnd(0.3, 0.9)).add(V(0, 0.5, 0)), count: 1, size: [0.4 * p, 1.4 * p], up: 1.2, peak: 0.45 });
    if (Math.random() < 0.7) FX.emit('ember', { pos: V().copy(o).addScaledVector(d, reach * Math.random()), spread: 0.3, count: 1, speed: [1, 3] });
    // 2 dải lửa rách xoắn quanh luồng
    rbs.forEach((rb, i) => {
      const pts = [];
      for (let j = 0; j <= 10; j++) {
        const t = j / 10, a = Core.time * 9 + t * 7 + i * Math.PI, r = (0.15 + t * 0.55) * p;
        pts.push(V().copy(o).addScaledVector(d, reach * t).addScaledVector(sd, Math.cos(a) * r).addScaledVector(u, Math.sin(a) * r));
      }
      rb.set(pts, t => 0.35 * p * (0.4 + t) * f);
    });
    if (!missed && grow >= 1) {
      FX.emit('flame', { pos: end, spread: 0.45, count: 2, up: 2.4, size: [0.4 * p, 0.9 * p], life: [0.3, 0.5] });
      if ((chipT += dt) > 0.24) { chipT = 0; FX.impact(S); }
    }
  });
  rbs.forEach(r => r.kill());
  goBack();
  // KẾT: cột lửa + lưỡi liềm xoáy + nền cháy lốm đốm
  const g = groundAt(S, end);
  if (missed) missFx(S, end);
  else FX.impact(S, { final: true, kb: 0.5 });
  fireBurst(end, p, { big: 1.2, ground: g });
  const col = FX.column({ pos: g, r: 0.55 * p, h: 0.01, ramp: 'fire', rTop: 0.45 });
  [0, 1].forEach(i => setTimeout(() => FX.crescent({ center: g, r: (1 + i * 0.35) * p, y: 0.3 + i * 0.5, dur: 0.65, width: 0.55 * p, turns: 1.5 }), i * 120));
  FX.decal({ pos: g, r: 1.5 * p, ramp: 'smoke', glow: 'fireDeep', hold: 1, fade: 0.8 });
  FX.groundSpots(g, { r: 2 * p, n: 5, dur: 1.4 });
  FX.light({ pos: V(g.x, g.y + 1.2, g.z), color: '#ff7a1a', power: 32, dur: 0.9, flicker: 0.45 });
  if (!missed) FX.status(T, 'burn', 1.6);
  tone({ type: 'sawtooth', f0: 140, f1: 55, dur: 0.7, vol: 0.06 });
  await tween(0.8, k => {
    const h = 3 * p * (k < 0.3 ? ease.out(k / 0.3) : 1);
    col.mesh.scale.set(0.55 * p * (1 + k * 0.3), h, 0.55 * p * (1 + k * 0.3));
    col.u.uErode.value = k > 0.45 ? (k - 0.45) / 0.55 * 1.1 : 0;
    FX.emit('flame', { pos: g, spread: V(0.4 * p, 0, 0.4 * p), count: 3 * (1 - k), up: 4, size: [0.4 * p, 0.9 * p], life: [0.3, 0.55] });
  });
  col.kill();
  await wait(0.3);
}

// ═════════════════════════ NẶNG — Đại Hỏa Tinh ═════════════════════════
/** 5 điểm (đỉnh) và 5 điểm lõm của ngôi sao, trên mặt phẳng (ax, ay) quanh tâm c */
function starPts(c, ax, ay, R, rot, inner = 0.42) {
  const out = [];
  for (let i = 0; i < 10; i++) {
    const a = rot + i / 10 * Math.PI * 2, r = i % 2 ? R * inner : R;
    out.push(V().copy(c).addScaledVector(ax, Math.cos(a) * r).addScaledVector(ay, Math.sin(a) * r));
  }
  return out;
}
async function fireHeavy2(ctx) {
  const S = setup(ctx); const { A, T, p, dir, missed } = S;
  ban(S, 'Đại Hỏa Tinh', 'heavy', 1.7);
  FX.dim({ k: 0.6, tint: '#2a0c04', inT: 0.35, hold: 2.3, outT: 0.6 });
  const mid = V().lerpVectors(A.group.position, T.group.position, 0.5);
  FX.groundSpots(mid, { r: 4.5, n: 12, dur: 3 });
  FX.aura(S, { dur: 0.9, kind: 'fire', scale: 1.3 });
  Sfx.charge('fire', p, 0.8);
  tone({ type: 'sawtooth', f0: 60, f1: 130, dur: 0.9, vol: 0.06 });
  const goBack = await stepForward(A, dir, 0.4);
  // SAO LỬA hình thành trước mặt: 5 cánh là 5 dải rách + lõi lửa
  const o = mouth(S, 0.5), end = aim(S);
  const camR = () => V().setFromMatrixColumn(Core.camera.matrixWorld, 0);
  const camU = () => V().setFromMatrixColumn(Core.camera.matrixWorld, 1);
  const arms = Array.from({ length: 5 }, () => FX.ribbon({ pts: [o, V().copy(o).add(V(0, 0.1, 0))], width: 0.4, ramp: 'fire', scroll: [-2.5, 0], scale: [2, 1], heat: 1.25, head: 0.02, tail: 0.25, namp: 1 }));
  const outline = FX.ribbon({ pts: [o, V().copy(o).add(V(0, 0.1, 0))], width: 0.18, ramp: 'fireDeep', scroll: [-1.5, 0], scale: [6, 1], heat: 1.5, head: 0.01, tail: 0.01 });
  let pos = V().copy(o), R = 0, rot = 0;
  const drawStar = (sz, dt) => {
    rot += dt * 5;
    const ax = camR(), ay = camU();
    const pts = starPts(pos, ax, ay, sz, rot);
    for (let i = 0; i < 5; i++) arms[i].set([V().copy(pos), V().lerpVectors(pos, pts[i * 2], 0.55), pts[i * 2]], t => 0.6 * sz * (1 - t * 0.85));
    outline.set([...pts, pts[0]].map(q => q.clone()), () => 0.16 * sz);
    FX.emit('flame', { pos, spread: sz * 0.25, count: 2, size: [0.35 * sz, 0.7 * sz], speed: [0.3, 1], up: 0.5, life: [0.2, 0.35], heat: [1, 1.2], peak: 0.7 });
    if (Math.random() < 0.5) FX.emit('ember', { pos: pts[(Math.random() * 5 | 0) * 2], count: 1, speed: [0.5, 2] });
  };
  FX.light({ pos: () => pos, color: '#ff8a2a', power: 30, dur: 1.5, env: k => k < 0.3 ? k / 0.3 : 1 });
  await tween(0.55, (k, dt) => { R = 1.1 * p * ease.back(k); drawStar(R, dt); });
  goBack();
  // bay tới, quay tròn, để lại vệt lửa + khói
  Sfx.whoosh(p * 1.4, 0.5);
  noise({ dur: 0.55, vol: 0.12, f0: 700, f1: 350, q: 0.6 });
  const start = V().copy(o);
  const ctrl = V().lerpVectors(o, end, 0.5).add(V(0, rnd(0.6, 1.4), 0));
  await tween(0.5, (k, dt) => {
    bez(pos, start, ctrl, end, ease.in(k));
    drawStar(R * (1 - k * 0.15), dt * 2);
    FX.emit('flame', { pos, spread: 0.3 * p, count: 4, size: [0.6 * p, 1.2 * p], speed: [0.2, 0.6], life: [0.25, 0.45] });
    if (Math.random() < 0.5) FX.emit('smoke', { pos, count: 1, size: [0.5 * p, 1.6 * p], peak: 0.45, up: 0.8 });
  });
  arms.forEach(a => a.kill()); outline.kill();
  // NỔ: ngôi sao lửa trên mặt đất + 5 cột lửa ở 5 đỉnh + lưỡi liềm xoáy + khói đen
  const g = groundAt(S, end);
  if (missed) missFx(S, end);
  else FX.impact(S, { final: true, kb: 0.8, k: 1.3, tint: [2.6, 1.3, 0.6] });
  fireBurst(end, p, { big: 1.8, ground: g });
  setTimeout(() => FX.shock({ pos: g, r0: 0.5, r1: 4.2 * p, dur: 0.6, ramp: 'fireDeep' }), 120);
  shake(0.45 * p, 0.5);
  screenGlow();
  const RS = 2.4 * p, rot0 = rnd(0, 6.28);
  const gx = V(1, 0, 0), gz = V(0, 0, 1);
  const sp = starPts(V(g.x, g.y + 0.06, g.z), gx, gz, RS, rot0, 0.45);
  const gStar = FX.ribbon({ pts: [...sp, sp[0], sp[1]].map(q => q.clone()), width: () => 0.55 * p, face: V(0, 1, 0), ramp: 'fire', scroll: [-1, 0], scale: [8, 1], heat: 1.5, head: 0.01, tail: 0.01, order: 19 });
  const gArms = [0, 1, 2, 3, 4].map(i => FX.ribbon({ pts: [V(g.x, g.y + 0.05, g.z), sp[i * 2]], width: t => 0.9 * p * (1 - t * 0.8), face: V(0, 1, 0), ramp: 'fireDeep', scroll: [-1.5, 0], scale: [2, 1], heat: 1.4, head: 0.01, tail: 0.2, order: 19 }));
  const cols = [0, 1, 2, 3, 4].map(i => ({ c: FX.column({ pos: sp[i * 2], r: 0.35 * p, h: 0.01, ramp: 'fire', rTop: 0.4 }), d: i * 0.05 + rnd(0, 0.05) }));
  const mainCol = FX.column({ pos: g, r: 0.8 * p, h: 0.01, ramp: 'fire', rTop: 0.5 });
  for (let i = 0; i < 3; i++) setTimeout(() => FX.crescent({ center: g, r: (1.2 + i * 0.5) * p, y: 0.3 + i * 0.6, dur: 0.75, width: 0.7 * p, turns: 1.6, dir: i % 2 ? 1 : -1 }), 60 + i * 130);
  FX.decal({ pos: g, r: 3 * p, ramp: 'smoke', glow: 'fireDeep', hold: 1.2, fade: 0.8, alpha: 0.85 });
  FX.light({ pos: V(g.x, g.y + 1.5, g.z), color: '#ff6a14', power: 60, dur: 1.4, flicker: 0.5, dist: 14 });
  if (!missed) FX.status(T, 'burn', 2.2);
  tone({ type: 'sawtooth', f0: 120, f1: 40, dur: 1.0, vol: 0.07 });
  noise({ dur: 1.2, vol: 0.12, f0: 500, f1: 900, q: 0.4 });
  await tween(1.3, (k, dt) => {
    cols.forEach(({ c, d }) => {
      const kk = clamp01((k - d) / 0.25), h = 2.6 * p * (kk < 1 ? ease.out(kk) : 1);
      c.mesh.scale.set(0.35 * p, Math.max(0.01, h), 0.35 * p);
      c.u.uErode.value = k > 0.55 ? (k - 0.55) / 0.45 * 1.15 : 0;
      if (kk > 0 && Math.random() < 0.5 * (1 - k)) FX.emit('flame', { pos: c.mesh.position, spread: V(0.2, 0, 0.2), count: 1, up: 4, size: [0.35 * p, 0.8 * p], life: [0.3, 0.5] });
    });
    const mh = 4 * p * (k < 0.25 ? ease.out(k / 0.25) : 1);
    mainCol.mesh.scale.set(0.8 * p * (1 + k * 0.4), mh, 0.8 * p * (1 + k * 0.4));
    mainCol.u.uErode.value = k > 0.5 ? (k - 0.5) / 0.5 * 1.15 : 0;
    gStar.u.uErode.value = k > 0.6 ? (k - 0.6) / 0.4 * 1.1 : 0;
    gArms.forEach(a => a.u.uErode.value = gStar.u.uErode.value);
    if (Math.random() < 0.6) FX.emit('smoke', { pos: V(g.x, g.y + 1.2 + k * 2, g.z), spread: 0.5 * p, count: 1, size: [0.8 * p, 2.4 * p], up: 2, peak: 0.5, life: [1, 1.6] });
    if (Math.random() < 0.7) FX.emit('ember', { pos: g, spread: V(1.5 * p, 0.2, 1.5 * p), count: 1, up: 2.5, speed: [0.5, 2] });
  });
  cols.forEach(c => c.c.kill()); mainCol.kill(); gStar.kill(); gArms.forEach(a => a.kill());
  await wait(0.35);
}
/** Ánh cam loé nhẹ khắp màn hình lúc nổ lớn */
function screenGlow() {
  const f = document.createElement('div');
  f.style.cssText = 'position:fixed;inset:0;z-index:44;pointer-events:none;background:radial-gradient(ellipse at center, rgba(255,140,40,.45), rgba(120,20,0,.15) 70%);opacity:0;transition:opacity .12s';
  document.body.appendChild(f);
  requestAnimationFrame(() => { f.style.opacity = '1'; setTimeout(() => { f.style.transition = 'opacity .5s'; f.style.opacity = '0'; }, 120); setTimeout(() => f.remove(), 700); });
}

export const FIRE_V2 = [
  { id: 'fire_light_v2', tier: 'light', name: 'Tàn Lửa', fn: fireLight2 },
  { id: 'fire_medium_v2', tier: 'medium', name: 'Phun Lửa', fn: fireMedium2 },
  { id: 'fire_heavy_v2', tier: 'heavy', name: 'Đại Hỏa Tinh', fn: fireHeavy2 },
];
FIRE_V2.forEach(s => registerSkill(s.id, { name: s.name, short: 'Hệ Lửa · mẫu mới', type: 'fire_v2', tier: s.tier, icon: SVGI.fire }, s.fn));
