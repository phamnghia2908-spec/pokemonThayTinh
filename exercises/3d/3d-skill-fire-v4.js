/**
 * 3d-skill-fire-v4.js — MẪU hệ Lửa bản 4: ghép MẢNG từ bộ hoạ tiết lửa (3d-fx-fire.js). Chưa đưa vào game.
 * "Tự tổ hợp": mỗi chiêu có nhiều kiểu diễn biến, mỗi lần ra chiêu chọn ngẫu nhiên kiểu + vẽ lại toàn bộ hoạ tiết.
 *
 *  Nhẹ  Tàn Lửa      — kiểu A: 3–4 cầu lửa cuộn bay vòng cung · kiểu B: loạt 5–6 cầu lửa nhỏ bắn nhanh ·
 *                       kiểu C: 1 cầu lửa lớn bay giữa đường tách làm 3. Mỗi quả nổ nở bung; quả cuối làm địch cháy.
 *  Vừa  Phun Lửa     — lửa bùng dưới chân → luồng phun (xoắn/loe ngẫu nhiên) → kết ngẫu nhiên:
 *                       cột lửa + lốc · lốc lửa + thảm lửa · vụ nổ + cột lửa.
 *  Nặng Đại Hỏa Tinh — cảnh tối, nền lốm đốm đám cháy, ngôi sao lửa ghép từ mảnh lửa quay tròn bay tới,
 *                       nổ lớn → ngôi sao lửa cháy trên mặt đất, 5 cột lửa ở 5 đỉnh, lốc lửa, khói cuộn.
 */
import { THREE, Core, shake } from './3d-core.js';
import { Sfx } from './3d-sound.js';
import { registerSkill, tween, wait, FXU } from './3d-skill.js';
import { LFX } from './3d-skill-light.js';
import { FIRE, initFire } from './3d-fx-fire.js';

const { ease, stepForward } = FXU;
const { V, C, rnd, clamp01, tone, noise, setup, mouth, aim, missFx, groundAt, bez, SVGI } = LFX;
initFire();

const COL = C('#ff7a1a');
const ban = (S, name, tier, dur) => FIRE.banner({ A: S.A, name, tier, color: COL, icon: SVGI.fire, dur });
const pick = a => a[(Math.random() * a.length) | 0];
const boomSfx = (k = 1) => { noise({ dur: 0.4 * k, vol: 0.13 * Math.min(1.5, k), f0: 900, f1: 100, q: 0.6 }); tone({ type: 'sawtooth', f0: 160, f1: 45, dur: 0.35 * k, vol: 0.05 * Math.min(1.5, k) }); };
const camAxes = p => { const toC = V().subVectors(Core.camera.position, p).normalize(); const ax = V().crossVectors(toC, V(0, 1, 0)).normalize(); return { toC, ax, ay: V().crossVectors(ax, toC).normalize() }; };

/** Bay 1 cầu lửa theo bezier o→ctrl→tgt trong dur giây; trả Promise khi tới */
async function flyBall(o, ctrl, tgt, dur, s) {
  const ball = FIRE.fireball({ s }), pos = V(), prev = V().copy(o), vel = V();
  await tween(dur, (k, dt) => {
    bez(pos, o, ctrl, tgt, k);
    vel.subVectors(pos, prev).divideScalar(Math.max(dt, 1e-3)); prev.copy(pos);
    ball.tick(pos, vel, dt);
  });
}

// ═════════════════════════ NHẸ — Tàn Lửa ═════════════════════════
async function fireLight4(ctx) {
  FIRE.reroll();
  const S = setup(ctx); const { A, T, p, dir, side, missed } = S;
  ban(S, 'Tàn Lửa', 'light', 1.2);
  const goBack = await stepForward(A, dir, 0.3);
  const o = mouth(S, 0.25), end = aim(S);
  Sfx.charge('fire', p, 0.4);
  FIRE.blaze({ at: o, r: 0.12, h: 0.35, dur: 0.4, rate: 0.6, s: 0.45 * p });
  FIRE.light({ pos: o, color: '#ff8a2a', power: 12, dur: 0.7 });
  await wait(0.32);
  const kind = pick(['arc', 'volley', 'split']);
  const hitAt = async (tgt, last, s) => {
    if (missed) { if (last) missFx(S, tgt); } else FIRE.impact(S, { final: last, kb: 0.4 });
    FIRE.bloom({ at: tgt, s });
    FIRE.light({ pos: V(tgt.x, tgt.y + 0.5, tgt.z), color: '#ff7a1a', power: last ? 26 : 12, dur: 0.45 });
    boomSfx(last ? 1 : 0.55);
  };
  const jitter = r => V().copy(end).add(V(rnd(-r, r), rnd(-r * 0.6, r), rnd(-r, r)));
  if (kind === 'arc') {
    const n = 3 + (Math.random() < 0.45 ? 1 : 0), jobs = [];
    for (let i = 0; i < n; i++) jobs.push((async () => {
      await wait(i * rnd(0.1, 0.15));
      const tgt = jitter(0.3), ctrl = V().lerpVectors(o, tgt, 0.5).addScaledVector(side, rnd(-1.4, 1.4)).add(V(0, rnd(0.4, 1.4), 0));
      tone({ type: 'sawtooth', f0: rnd(520, 700), f1: 190, dur: 0.22, vol: 0.03 });
      await flyBall(o, ctrl, tgt, rnd(0.32, 0.42), 0.55 * p);
      await hitAt(tgt, i === n - 1, i === n - 1 ? 0.8 * p : 0.5 * p);
    })());
    await wait(0.2); goBack(); await Promise.all(jobs);
  } else if (kind === 'volley') {
    const n = 5 + (Math.random() < 0.5 ? 1 : 0), jobs = [];
    for (let i = 0; i < n; i++) jobs.push((async () => {
      await wait(i * rnd(0.06, 0.09));
      const tgt = jitter(0.4), ctrl = V().lerpVectors(o, tgt, 0.5).add(V(rnd(-0.3, 0.3), rnd(0, 0.4), rnd(-0.3, 0.3)));
      tone({ type: 'square', f0: rnd(600, 800), f1: 300, dur: 0.08, vol: 0.025 });
      await flyBall(o, ctrl, tgt, rnd(0.22, 0.28), 0.38 * p);
      await hitAt(tgt, i === n - 1, i === n - 1 ? 0.75 * p : 0.4 * p);
    })());
    await wait(0.2); goBack(); await Promise.all(jobs);
  } else {
    const mid = V().lerpVectors(o, end, 0.45).add(V(0, rnd(0.6, 1.1), 0));
    tone({ type: 'sawtooth', f0: 400, f1: 260, dur: 0.3, vol: 0.04 });
    await flyBall(o, V().lerpVectors(o, mid, 0.5).add(V(0, 0.3, 0)), mid, 0.3, 0.8 * p);
    goBack();
    FIRE.bloom({ at: mid, s: 0.45 * p, up: 0.1 });
    tone({ type: 'square', f0: 900, f1: 500, dur: 0.1, vol: 0.04 });
    await Promise.all([0, 1, 2].map(async i => {
      const tgt = jitter(0.35), ctrl = V().lerpVectors(mid, tgt, 0.5).addScaledVector(side, (i - 1) * rnd(0.8, 1.3)).add(V(0, rnd(0.2, 0.6), 0));
      await flyBall(mid, ctrl, tgt, rnd(0.25, 0.32) + i * 0.04, 0.45 * p);
      await hitAt(tgt, i === 2, i === 2 ? 0.8 * p : 0.45 * p);
    }));
  }
  if (!missed) FIRE.burn(T, 1.1);
  await wait(0.35);
}

// ═════════════════════════ VỪA — Phun Lửa ═════════════════════════
async function fireMedium4(ctx) {
  FIRE.reroll();
  const S = setup(ctx); const { A, T, p, dir, missed } = S;
  ban(S, 'Phun Lửa', 'medium', 1.5);
  const base = V().copy(A.group.position);
  // lửa bùng dưới chân (hào quang)
  FIRE.blaze({ at: base, r: Math.max(0.45, A.width * 0.45), h: A.height * 0.9, dur: 0.8, rate: 0.7, s: 0.6 });
  const goBack = await stepForward(A, dir, 0.35);
  const o = mouth(S, 0.3), end = aim(S);
  Sfx.charge('fire', p, 0.45);
  FIRE.blaze({ at: o, r: 0.15, h: 0.4, dur: 0.4, rate: 0.7, s: 0.5 * p });
  FIRE.light({ pos: o, color: '#ff8a2a', power: 16, dur: 1.9, env: k => k < 0.2 ? k / 0.2 : k > 0.85 ? (1 - k) / 0.15 : 1 });
  await wait(0.38);
  // luồng phun
  noise({ dur: 1.25, vol: 0.14, f0: 800, f1: 450, q: 0.5 });
  tone({ type: 'sawtooth', f0: 85, f1: 65, dur: 1.2, vol: 0.045 });
  const L = o.distanceTo(end);
  FIRE.light({ pos: () => V().lerpVectors(o, end, 0.6).add(V(0, 0.4, 0)), color: '#ff6a14', power: 24, dur: 1.25, flicker: 0.45 });
  const jetP = FIRE.jet({ from: o, to: end, dur: 1.2, s: p * Math.min(1.3, 0.7 + L * 0.08) });
  if (!missed) {
    let chipT = 0;
    tween(1.1, (k, dt) => { if (k > 0.2 && (chipT += dt) > 0.26) { chipT = 0; FIRE.impact(S); } });
    setTimeout(() => FIRE.blaze({ at: groundAt(S, end), r: Math.max(0.4, T.width * 0.4), h: T.height * 1.1, dur: 0.9, rate: 0.7, s: 0.7 * p }), 250);
  }
  await jetP;
  goBack();
  // KẾT (ngẫu nhiên 1 trong 3)
  const g = groundAt(S, end), tw = Math.max(0.6, T.width * 0.55);
  if (missed) missFx(S, end); else FIRE.impact(S, { final: true, kb: 0.5 });
  boomSfx(1.2);
  FIRE.light({ pos: V(g.x, g.y + 1.2, g.z), color: '#ff7a1a', power: 32, dur: 1.1, flicker: 0.45 });
  const fin = pick(['pillar', 'storm', 'boom']);
  if (fin === 'pillar') {
    FIRE.bloom({ at: end, s: 0.9 * p, up: 0.6 });
    FIRE.blaze({ at: g, r: tw * 0.7, h: 3.2 * p, dur: 1, rate: 1.4, s: 0.95 * p });
    FIRE.swirl({ at: g, r: tw * 1.1, h: 2.4 * p, dur: 0.9, s: 0.75 * p });
  } else if (fin === 'storm') {
    FIRE.bloom({ at: end, s: 0.8 * p });
    FIRE.swirl({ at: g, r: tw * 1.2, h: 3 * p, dur: 1.1, s: 0.85 * p, rate: 1.4 });
    FIRE.blaze({ at: g, r: 2 * p, h: 0.7 * p, dur: 1.1, rate: 1.3, s: 0.7 * p, ring: 0.35 });
  } else {
    FIRE.bloom({ at: end, s: 1.3 * p, up: 0.5 });
    setTimeout(() => FIRE.blaze({ at: g, r: tw * 0.6, h: 2.6 * p, dur: 0.8, rate: 1.2, s: 0.9 * p }), 120);
  }
  FIRE.smoke({ at: V(g.x, g.y + 1.6 * p, g.z), dur: 0.9, rate: 7, s: p });
  if (!missed) FIRE.burn(T, 1.6);
  tone({ type: 'sawtooth', f0: 140, f1: 55, dur: 0.7, vol: 0.06 });
  await wait(1.2);
}

// ═════════════════════════ NẶNG — Đại Hỏa Tinh ═════════════════════════
function starPts(c, ax, ay, R, rot, inner = 0.42) {
  const out = [];
  for (let i = 0; i < 10; i++) { const a = rot + i / 10 * Math.PI * 2, r = i % 2 ? R * inner : R; out.push(V().copy(c).addScaledVector(ax, Math.cos(a) * r).addScaledVector(ay, Math.sin(a) * r)); }
  return out;
}
/** Rải mảnh lửa dọc viền ngôi sao (pts 10 đỉnh), mảnh chạy theo viền → ngôi sao "đang cháy" */
function starFlames(pts, s, density, dt, rising = 0) {
  const nPer = density * dt * 60;
  for (let e = 0; e < 10; e++) {
    const a = pts[e], b = pts[(e + 1) % 10], tan = V().subVectors(b, a);
    let acc = nPer * (Core.fxK ?? 1) + Math.random();
    while (acc-- >= 1) {
      const t = Math.random(), pos = V().lerpVectors(a, b, t);
      const roll = Math.random();
      FIRE.piece({ layer: roll < 0.4 ? 'back' : roll < 0.8 ? 'mid' : 'front', motif: roll < 0.4 ? ['jag', 'tongue', 'fat'] : ['tongue', 'swoosh', 'curl'], pos,
        vel: V().copy(tan).multiplyScalar(rnd(0.6, 1.4)).add(V(0, rising * rnd(0.6, 1.2), 0)), size: [0.45 * s, (roll < 0.4 ? 0.95 : 0.7) * s], life: rnd(0.22, 0.36),
        pal: roll < 0.4 ? 'fireDeep' : roll < 0.8 ? 'fire' : 'fireHot', heat: 1, cool: 0.45, drag: 1.5 });
    }
  }
}
async function fireHeavy4(ctx) {
  FIRE.reroll();
  const S = setup(ctx); const { A, T, p, dir, missed } = S;
  ban(S, 'Đại Hỏa Tinh', 'heavy', 1.7);
  FIRE.dim({ k: 0.55, tint: '#3a1406', inT: 0.35, hold: 2.5, outT: 0.6 });
  // nền lốm đốm đám cháy
  const mid = V().lerpVectors(A.group.position, T.group.position, 0.5);
  for (let i = 0; i < Math.round(9 * Math.min(1, Core.fxK ?? 1)); i++) {
    const a = rnd(0, 6.28), r = Math.sqrt(Math.random()) * 4.5;
    setTimeout(() => FIRE.blaze({ at: V(mid.x + Math.cos(a) * r, 0, mid.z + Math.sin(a) * r), r: rnd(0.2, 0.4), h: rnd(0.5, 1), dur: rnd(1.6, 2.6), rate: 0.35, s: rnd(0.4, 0.6) }), rnd(0, 700));
  }
  FIRE.blaze({ at: V().copy(A.group.position), r: Math.max(0.5, A.width * 0.5), h: A.height * 1.2, dur: 1, rate: 0.9, s: 0.7 });
  Sfx.charge('fire', p, 0.8);
  tone({ type: 'sawtooth', f0: 60, f1: 130, dur: 0.9, vol: 0.06 });
  const goBack = await stepForward(A, dir, 0.45);
  // ngôi sao lửa hình thành, quay tròn
  const o = mouth(S, 0.5), end = aim(S);
  const ball = FIRE.fireball({ s: 0.9 * p });
  let pos = V().copy(o), R = 0, rot = rnd(0, 6.28);
  const prev = V().copy(o), vel = V();
  const tickStar = (sz, dt, spin = 4.5) => {
    rot += dt * spin;
    const { ax, ay } = camAxes(pos), pts = starPts(pos, ax, ay, sz, rot);
    starFlames(pts, 0.75 * p, 0.9, dt);
    vel.subVectors(pos, prev).divideScalar(Math.max(dt, 1e-3)); prev.copy(pos);
    ball.tick(pos, vel, dt);
  };
  FIRE.light({ pos: () => pos, color: '#ff8a2a', power: 28, dur: 1.5, env: k => k < 0.3 ? k / 0.3 : 1 });
  await tween(0.6, (k, dt) => { R = 1.1 * p * ease.back(k); tickStar(R, dt); });
  goBack();
  Sfx.whoosh(p * 1.4, 0.5);
  noise({ dur: 0.55, vol: 0.12, f0: 700, f1: 350, q: 0.6 });
  const start = V().copy(o), ctrl = V().lerpVectors(o, end, 0.5).add(V(0, rnd(0.6, 1.4), 0));
  await tween(0.5, (k, dt) => { bez(pos, start, ctrl, end, ease.in(k)); tickStar(R * (1 - k * 0.1), dt, 9); });
  // NỔ
  const g = groundAt(S, end);
  if (missed) missFx(S, end); else FIRE.impact(S, { final: true, kb: 0.8, k: 1.3, tint: [2.4, 1.35, 0.7] });
  FIRE.bloom({ at: end, s: 1.8 * p, up: 0.5 });
  boomSfx(1.6);
  shake(0.45 * p, 0.5);
  FIRE.light({ pos: V(g.x, g.y + 1.5, g.z), color: '#ff6a14', power: 55, dur: 1.5, flicker: 0.45, dist: 14 });
  // ngôi sao lửa cháy trên mặt đất + 5 cột lửa ở 5 đỉnh + lốc lửa + khói
  const RS = 2.4 * p, sp = starPts(V(g.x, g.y + 0.05, g.z), V(1, 0, 0), V(0, 0, 1), RS, rnd(0, 6.28), 0.42);
  tween(1.3, (k, dt) => starFlames(sp, 0.6 * p, 0.55 * (1 - k * 0.7), dt, 1.6));
  for (let i = 0; i < 5; i++) setTimeout(() => FIRE.blaze({ at: sp[i * 2], r: 0.3 * p, h: 2.4 * p, dur: 1.1, rate: 0.9, s: 0.65 * p }), 80 + i * 60);
  FIRE.swirl({ at: g, r: Math.max(0.8, T.width * 0.6) * 1.15, h: 3.2 * p, dur: 1.1, s: 0.9 * p, rate: 1.3 });
  FIRE.blaze({ at: g, r: 0.7 * p, h: 3.4 * p, dur: 1.1, rate: 1.2, s: 0.95 * p });
  FIRE.smoke({ at: V(g.x, g.y + 2 * p, g.z), dur: 1.3, rate: 9, s: 1.2 * p, r: 0.6 });
  if (!missed) FIRE.burn(T, 2.2);
  tone({ type: 'sawtooth', f0: 120, f1: 40, dur: 1.0, vol: 0.07 });
  noise({ dur: 1.2, vol: 0.12, f0: 500, f1: 900, q: 0.4 });
  await wait(1.6);
}

export const FIRE_V4 = [
  { id: 'fire_light_v4', tier: 'light', name: 'Tàn Lửa', fn: fireLight4 },
  { id: 'fire_medium_v4', tier: 'medium', name: 'Phun Lửa', fn: fireMedium4 },
  { id: 'fire_heavy_v4', tier: 'heavy', name: 'Đại Hỏa Tinh', fn: fireHeavy4 },
];
FIRE_V4.forEach(s => registerSkill(s.id, { name: s.name, short: 'Hệ Lửa · mẫu 4', type: 'fire_v4', tier: s.tier, icon: SVGI.fire }, s.fn));

/** Thử từng MẢNG đứng riêng (trang xem thử) */
export const MASS_DEMOS = [
  ['Cột lửa', S => FIRE.blaze({ at: V().copy(S.T.group.position), r: 0.6, h: 3, dur: 2, rate: 1.3, s: 1 })],
  ['Thảm lửa', S => FIRE.blaze({ at: V().copy(S.T.group.position), r: 2.2, h: 0.7, dur: 2, rate: 1.6, s: 0.75 })],
  ['Cầu lửa bay', async S => { const o = mouth(S, 0.3), e = aim(S); await flyBall(o, V().lerpVectors(o, e, 0.5).add(V(0, 1.2, 0)), e, 1.2, 0.8); FIRE.bloom({ at: e, s: 1 }); }],
  ['Luồng phun', S => FIRE.jet({ from: mouth(S, 0.3), to: aim(S), dur: 2, s: 1 })],
  ['Vụ nổ', S => { FIRE.bloom({ at: aim(S), s: 1.6 }); }],
  ['Lốc lửa', S => FIRE.swirl({ at: V().copy(S.T.group.position), r: 1.2, h: 3, dur: 2, s: 0.9 })],
];
MASS_DEMOS.forEach(([name, fn], i) => registerSkill('fire_demo_' + i, { name, short: 'Mảng lửa', type: 'fire_demo', tier: 'light', icon: SVGI.fire }, async ctx => {
  FIRE.reroll(); const S = setup(ctx); ctx.onImpact && ctx.onImpact(); await fn(S); await wait(2.3);
}));
