/**
 * 3d-skill-fire-v6.js — Hệ Lửa "bản 1 nâng cấp": giữ nguyên cách làm bản gốc (hạt mềm + quầng sáng + vòng xung kích),
 * thêm ĐỐM LỬA MỀM (3d-fx-soft.js) cho khối lửa có hình ngọn lửa, dày và hoành tráng hơn. Chưa đưa vào game.
 *
 *  Nhẹ  Tàn Lửa+  — tụ lửa ở miệng (đốm lửa bị hút vào), 3 cầu lửa: lõi 3 lớp quầng như bản 1 + vỏ lửa mềm cuộn quanh
 *                   + đuôi đốm lửa bốc lên + khói mỏng; mỗi quả nổ bùng thành khối lửa mềm, quả cuối cháy âm ỉ trên địch.
 *  Vừa  Phun Lửa+ — luồng lửa = dòng đốm lửa mềm nở to dần + hạt sáng + quầng xoắn của bản 1 (bỏ ống thẳng cứng);
 *                   kết bằng cột lửa dựng từ đốm lửa mềm (bỏ ống trụ sọc), khói cuộn, nền cháy, đèn lửa hắt lên đất.
 */
import { THREE, Core, shake } from './3d-core.js';
import { Sfx } from './3d-sound.js';
import { registerSkill, emit, tween, wait, glow, shockRing, FXU } from './3d-skill.js';
import { LFX } from './3d-skill-light.js';
import { SOFT, initSoft } from './3d-fx-soft.js';
import { FX, initKit } from './3d-fx-kit.js';

const { ease, stepForward } = FXU;
const { V, C, WHITE, UP, rnd, clamp01, tone, noise, add, kill, planeGeo, plainMat, spr, setup, mouth, aim, hit, chip, missFx, groundAt, bez, frame, SVGI } = LFX;
const TX = FXU.textures();
initSoft(); initKit();

const FIRE = [C('#ff4a14'), C('#ff9a2a'), C('#ffd84a')];
const DEEP = [C('#c2280a'), C('#e0400e'), C('#a81e06')];        // đốm màu thật (giữ đỏ cam trên nền sáng)
const GLOW = [C('#ff7a1a'), C('#ffa52e'), C('#ffc24a')];        // đốm cộng sáng
const SMOKE = [C('#5e4d42'), C('#6e5c50'), C('#4e4038')];
const soft = SOFT.softEmit;

/** Khối lửa bùng tại 1 điểm (nâng cấp flameBurst bản 1): hạt mềm bản 1 + đốm lửa mềm 2 lớp + khói + quầng */
function flameBurst(at, p, big) {
  const k = big ? 1.35 : 0.8;
  // bản 1
  emit({ pos: at, count: Math.round(22 * p * k), dir: UP, cone: 0.9, speed: [1, 3.5 * k], colors: FIRE, life: [0.35, 0.8], size: [0.75 * p * k, 0.1], drag: 2.5, gravity: -3, spread: 0.2 });
  emit({ pos: at, count: Math.round(14 * p * k), speed: [3, 6 * k], colors: [FIRE[2], WHITE], life: [0.3, 0.7], size: [0.16 * p, 0], gravity: 4, drag: 1 });
  glow(at, FIRE[0], 2.6 * p * k, 0.3, { grow: 1.6 });
  glow(at, FIRE[2], 1.2 * p * k, 0.16);
  // đốm lửa mềm: lớp màu thật phía sau (to) + lớp sáng phía trước, bùng lên rồi bốc cao
  soft({ pos: at, count: Math.round(16 * k), add: false, spread: 0.25 * p, dir: UP, cone: 1, speed: [1.2, 3.2 * k], up: 1, colors: DEEP, life: [0.45, 0.8], size: [0.7 * p * k, 1.5 * p * k], drag: 2.2, gravity: -2.5, hot: 0.55, peak: 0.85 });
  soft({ pos: at, count: Math.round(16 * k), spread: 0.3 * p, dir: UP, cone: 1, speed: [1.5, 4 * k], up: 1.2, colors: GLOW, life: [0.35, 0.65], size: [0.55 * p * k, 1.15 * p * k], drag: 2.4, gravity: -3, hot: 0.6, peak: 0.8 });
  soft({ pos: V(at.x, at.y + 0.35 * p, at.z), count: Math.round(5 * k), add: false, spread: 0.3 * p, dir: UP, cone: 0.5, speed: [0.6, 1.4], colors: SMOKE, life: [0.9, 1.4], size: [0.6 * p, 1.6 * p * k], drag: 1, gravity: -1, hot: 0.15, peak: 0.4, lean: 0.1 });
  FX.light({ pos: V(at.x, at.y + 0.6, at.z), color: '#ff7a1a', power: big ? 26 : 12, dur: 0.5 });
}
/** Lửa cháy âm ỉ bám người sau khi trúng */
function burnOn(T, dur = 1.2, s = 1) {
  return tween(dur, k => {
    const c = T.worldCenter(V()), w = Math.max(0.3, T.width * 0.35), f = 1 - k;
    if (Math.random() < 0.75 * f) soft({ pos: V(c.x + rnd(-w, w), c.y - T.height * 0.25 + rnd(0, T.height * 0.4), c.z + rnd(-w, w) * 0.5), count: 1, dir: UP, cone: 0.3, speed: [0.8, 1.6], colors: GLOW, life: [0.35, 0.6], size: [0.35 * s, 0.75 * s], drag: 1.5, gravity: -2, hot: 0.9 });
    if (Math.random() < 0.4 * f) soft({ pos: V(c.x + rnd(-w, w), c.y - T.height * 0.2, c.z), count: 1, add: false, dir: UP, cone: 0.3, speed: [0.8, 1.4], colors: DEEP, life: [0.4, 0.6], size: [0.45 * s, 0.9 * s], gravity: -2, hot: 0.5, peak: 0.8 });
    if (Math.random() < 0.3) emit({ pos: c, spread: w, count: 1, speed: [0.5, 1.5], dir: UP, cone: 0.6, colors: [FIRE[2], FIRE[1]], life: [0.5, 0.9], size: [0.08, 0], gravity: -1.5 });
    if (Math.random() < 0.06 * f) T.flash([1.9, 1.25, 0.85], 0.08);
  });
}
function scorch(pos, p) {
  const m = add(new THREE.Mesh(planeGeo(), plainMat(C('#1a0d05'), TX.glow, 0.6)), 18);
  m.rotation.x = -Math.PI / 2; m.position.set(pos.x, pos.y + 0.04, pos.z); m.scale.setScalar(2.2 * p);
  tween(1.6, k => { m.material.opacity = 0.6 * (1 - k * k); }).then(() => kill(m));
}

// ═════════════════════════ NHẸ — Tàn Lửa+ ═════════════════════════
async function fireball(S, from, to, p, i, last) {
  // lõi 3 lớp quầng như bản 1
  const base = spr(TX.glow, C('#ff4a10'), 1.0 * p, { add: false, opacity: 0.95 });
  const ball = spr(TX.glow, FIRE[1], 0.9 * p), hot = spr(TX.glow, C('#fff2c0'), 0.32 * p);
  const side = (i - 1) * rnd(0.8, 1.4);
  const ctrl = V().lerpVectors(from, to, 0.5).addScaledVector(S.side, side).add(V(0, rnd(0.7, 1.3) + i * 0.15, 0));
  noise({ dur: 0.32, vol: 0.09, f0: 900, f1: 250, q: 0.8, type: 'lowpass' });
  const pt = V(), prev = V().copy(from);
  await tween(rnd(0.32, 0.38), (k, dt) => {
    bez(pt, from, ctrl, to, ease.in(k) * 0.5 + k * 0.5);
    ball.position.copy(pt); hot.position.copy(pt); base.position.copy(pt);
    ball.scale.setScalar(0.9 * p * (1 + Math.sin(Core.time * 40 + i) * 0.12));
    const back = V().subVectors(prev, pt).normalize(); prev.copy(pt);
    // vỏ lửa mềm cuộn quanh quả cầu + đuôi bốc lên
    soft({ pos: pt, count: 2, spread: 0.12 * p, dir: back, cone: 0.7, speed: [0.5, 1.5], up: 1, colors: GLOW, life: [0.2, 0.35], size: [0.55 * p, 0.85 * p], drag: 2, gravity: -2, hot: 1 });
    soft({ pos: pt, count: 1, add: false, spread: 0.1 * p, dir: back, cone: 0.6, speed: [0.8, 1.8], up: 0.8, colors: DEEP, life: [0.25, 0.4], size: [0.65 * p, 1 * p], drag: 2, gravity: -2, hot: 0.5, peak: 0.85 });
    if (Math.random() < 0.3) soft({ pos: pt, count: 1, add: false, dir: back, cone: 0.5, speed: [0.3, 0.8], up: 0.8, colors: SMOKE, life: [0.6, 0.9], size: [0.35 * p, 0.9 * p], hot: 0.1, peak: 0.45, lean: 0.2 });
    emit({ pos: pt, count: Math.round(3 * p), spread: 0.1, speed: [0.2, 0.8], up: 1.2, colors: FIRE, life: [0.25, 0.5], size: [0.45 * p, 0], drag: 2, gravity: -2 });
  });
  kill(ball); kill(hot); kill(base);
  flameBurst(to, p, last);
  if (last) shockRing(S.T.group.position, FIRE[1], 0.3, 2.4 * p, 0.45, true);
  if (S.missed) { if (last) missFx(S, to); return; }
  if (last) { hit(S, to, { tint: [1.8, 1.2, 0.8], kb: 0.45, sparks: 26, ring: false }); scorch(S.T.group.position, S.p); burnOn(S.T, 1.2, S.p); }
  else chip(S, to);
}
async function fireLight6(ctx) {
  SOFT.reroll();
  const S = setup(ctx); const { A, p, dir } = S;
  const goBack = await stepForward(A, dir, 0.5);
  const o = mouth(S);
  A.flash('glow', 0.3); A.squash.set(0.9, 1.12);
  const core = spr(TX.glow, C('#ffd27a'), 0.01); core.position.copy(o);
  Sfx.charge('fire', p, 0.4);
  FX.light({ pos: o, color: '#ff8a2a', power: 10, dur: 0.6 });
  await tween(0.4, k => {
    core.scale.setScalar(0.9 * p * ease.out(k));
    emit({ pos: o, spread: 0.7 * p, count: 2, toward: o, life: [0.3, 0.3], colors: FIRE, size: [0.15, 0.4 * p] });
    soft({ pos: o, spread: 0.6 * p, count: 1, toward: o, life: [0.3, 0.3], colors: GLOW, size: [0.5 * p, 0.2 * p], hot: 1 });
    soft({ pos: o, count: 1, dir: UP, cone: 0.4, speed: [0.5, 1], colors: GLOW, life: [0.25, 0.4], size: [0.3 * p, 0.5 * p], gravity: -2, hot: 1 });
  });
  kill(core);
  goBack();
  const end = aim(S);
  await Promise.all([0, 1, 2].map(async i => {
    await wait(i * rnd(0.11, 0.15));
    await fireball(S, o, V().copy(end).add(V(rnd(-0.2, 0.2), rnd(-0.1, 0.2), rnd(-0.2, 0.2))), p * (i === 2 ? 1.15 : 0.85), i, i === 2);
  }));
  await wait(0.35);
}

// ═════════════════════════ VỪA — Phun Lửa+ ═════════════════════════
async function fireMedium6(ctx) {
  SOFT.reroll();
  const S = setup(ctx); const { A, T, p, c1, c2, dir, missed } = S;
  const goBack = await stepForward(A, dir, 0.4);
  A.flash([2.4, 1.4, 0.7], 0.5);
  Sfx.charge('fire', p, 0.45);
  const o0 = mouth(S, 0.25);
  // tụ lửa: hạt + đốm lửa bị hút vào miệng, lửa bùng nhẹ quanh chân
  emit({ pos: o0, count: 22, speed: [0.3, 0.8], colors: [c1, c2], life: [0.4, 0.4], size: [0.4 * p, 0.1], spread: 1.1, toward: o0 });
  glow(o0, c2, 1.8 * p, 0.45, { grow: 0.4 });
  const feet = V().copy(A.group.position);
  tween(0.6, () => { soft({ pos: V(feet.x, feet.y + 0.2, feet.z), spread: Math.max(0.4, A.width * 0.4), count: 1.5, dir: UP, cone: 0.3, speed: [1, 2], colors: GLOW, life: [0.35, 0.55], size: [0.4, 0.8], gravity: -2, hot: 0.9 }); soft({ pos: o0, spread: 0.9 * p, count: 1, toward: o0, life: [0.35, 0.35], colors: GLOW, size: [0.6 * p, 0.2 * p], hot: 1 }); });
  FX.light({ pos: o0, color: '#ff8a2a', power: 14, dur: 1.9, env: k => k < 0.2 ? k / 0.2 : k > 0.85 ? (1 - k) / 0.15 : 1 });
  await wait(0.42);
  // luồng lửa: dòng đốm lửa mềm nở to dần + hạt bản 1 + quầng xoắn bản 1
  const end = aim(S);
  const d = V().subVectors(end, o0); const L = d.length(); d.normalize();
  const { s: sd, u } = frame(d);
  const flames = [];
  for (let i = 0; i < 8; i++) flames.push(spr(TX.glow, i % 2 ? c1 : c2, 0.01));
  noise({ dur: 1.2, vol: 0.13, f0: 900, f1: 500, q: 0.6 });
  tone({ type: 'sawtooth', f0: 90, f1: 70, dur: 1.15, vol: 0.04 });
  FX.light({ pos: () => V().lerpVectors(o0, end, 0.6).add(V(0, 0.4, 0)), color: '#ff6a14', power: 22, dur: 1.2, flicker: 0.45 });
  let burned = 0;
  await tween(1.15, (k, dt) => {
    const grow = clamp01(k / 0.22), fade = k > 0.85 ? (1 - k) / 0.15 : 1;
    const tip = V().copy(o0).addScaledVector(d, L * grow);
    flames.forEach((f, i) => {
      const t = ((Core.time * 1.8 + i / flames.length) % 1) * grow, ang = Core.time * 11 + i * 2.1, r = (0.12 + t * 0.45) * p;
      f.position.copy(o0).addScaledVector(d, L * t).addScaledVector(sd, Math.cos(ang) * r).addScaledVector(u, Math.sin(ang) * r);
      f.scale.setScalar((0.35 + t * 0.8) * p * fade);
    });
    const spd = [L * grow * 1.5, L * grow * 1.9];
    soft({ pos: o0, spread: 0.06, count: 4 * fade, dir: d, cone: 0.14, speed: spd, up: 0.3, colors: GLOW, life: [0.5, 0.65], size: [0.3 * p, 1.4 * p], drag: 0.9, turb: 3, hot: 0.65, peak: 0.8, lean: 0.9 });
    soft({ pos: o0, spread: 0.06, count: 2.2 * fade, add: false, dir: d, cone: 0.16, speed: spd, up: 0.5, colors: DEEP, life: [0.5, 0.7], size: [0.35 * p, 1.6 * p], drag: 0.9, turb: 3, hot: 0.5, peak: 0.8, lean: 0.9 });
    if (Math.random() < 0.5) soft({ pos: V().copy(o0).addScaledVector(d, L * grow * rnd(0.45, 0.95)).add(V(0, 0.5 * p, 0)), count: 1, add: false, dir: UP, cone: 0.4, speed: [0.6, 1.2], colors: SMOKE, life: [0.8, 1.2], size: [0.6 * p, 1.6 * p], hot: 0.12, peak: 0.38, lean: 0.1 });
    emit({ pos: tip, count: 3, speed: [1, 2.5], dir: d, cone: 0.6, colors: [c1, c2, C('#fff0b0')], life: [0.25, 0.45], size: [0.6 * p, 0], spread: 0.2 });
    emit({ pos: o0, count: 2, speed: spd, dir: d, cone: 0.12, colors: [c2, C('#ffe28a')], life: [0.35, 0.45], size: [0.3 * p, 0.7 * p], drag: 0.5 });
    if (!missed && grow >= 1) {
      soft({ pos: end, spread: 0.35, count: 1, dir: UP, cone: 0.5, speed: [1, 2], colors: GLOW, life: [0.3, 0.5], size: [0.5 * p, 0.9 * p], gravity: -2, hot: 0.9 });
      if ((burned += dt) > 0.24) { burned = 0; chip(S, end, 0.25); }
    }
  });
  flames.forEach(kill);
  goBack();
  // KẾT: cột lửa dựng từ đốm lửa mềm + khói cuộn + nền cháy
  const g = groundAt(S, end);
  if (missed) missFx(S, end);
  else { hit(S, end, { kb: 0.45, sparks: 36, tint: [1.8, 1.2, 0.8], ring: false }); burnOn(T, 1.6, p); }
  flameBurst(end, p, true);
  shockRing(g, c1, 0.3, 2.8 * p, 0.5, true);
  shockRing(g, C('#ffd27a'), 0.25, 1.8 * p, 0.35, true);
  scorch(g, p * 1.2);
  FX.light({ pos: V(g.x, g.y + 1.4, g.z), color: '#ff7a1a', power: 30, dur: 1, flicker: 0.45 });
  tone({ type: 'sawtooth', f0: 160, f1: 60, dur: 0.7, vol: 0.06 });
  const H = 3.2 * p, R = Math.max(0.45, T.width * 0.4) * p;
  await tween(0.95, k => {
    const f = k < 0.15 ? k / 0.15 : k > 0.65 ? 1 - (k - 0.65) / 0.35 : 1;
    const up = H / 0.55;
    soft({ pos: V(g.x, g.y + 0.2, g.z), spread: R, count: 3 * f, dir: UP, cone: 0.12, speed: [up * 0.7, up], colors: GLOW, life: [0.45, 0.6], size: [0.6 * p, 1.2 * p], drag: 1.2, turb: 2.5, hot: 0.65, peak: 0.85, lean: 0.4 });
    soft({ pos: V(g.x, g.y + 0.2, g.z), spread: R * 1.1, count: 2 * f, add: false, dir: UP, cone: 0.14, speed: [up * 0.6, up * 0.9], colors: DEEP, life: [0.5, 0.7], size: [0.75 * p, 1.5 * p], drag: 1.2, turb: 2.5, hot: 0.5, peak: 0.85, lean: 0.4 });
    if (Math.random() < 0.5 * f) soft({ pos: V(g.x, g.y + H * 0.8, g.z), spread: R, count: 1, add: false, dir: UP, cone: 0.4, speed: [0.8, 1.5], colors: SMOKE, life: [0.9, 1.3], size: [0.8 * p, 2 * p], hot: 0.1, peak: 0.38, lean: 0.1 });
    emit({ pos: V(g.x, g.y + rnd(0.2, H), g.z), count: 2, speed: [0.5, 1.4], dir: UP, cone: 0.5, colors: [c1, c2, C('#ffec9a')], life: [0.3, 0.6], size: [0.45 * p, 0], spread: 0.35 });
  });
  await wait(0.35);
}

export const FIRE_V6 = [
  { id: 'fire_light_v6', tier: 'light', name: 'Tàn Lửa', fn: fireLight6 },
  { id: 'fire_medium_v6', tier: 'medium', name: 'Phun Lửa', fn: fireMedium6 },
];
FIRE_V6.forEach(s => registerSkill(s.id, { name: s.name, short: 'Hệ Lửa · bản 1 nâng cấp', type: 'fire_v6', tier: s.tier, icon: SVGI.fire }, s.fn));
