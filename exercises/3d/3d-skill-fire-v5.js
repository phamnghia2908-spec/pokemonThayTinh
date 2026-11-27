/**
 * 3d-skill-fire-v5.js — MẪU THỬ "Inferno": mảng lửa vẽ sẵn (3d-fx-mass.js). Chưa đưa vào game.
 *  Inferno       — cảnh nhuốm cam, lửa bùng nhẹ dưới chân người đánh, mảng bùng lửa lớn trùm lên địch.
 *  Inferno ×3    — 3 mảng bùng lửa nối tiếp quanh sân (như cảnh PMEX có nhiều đám lửa).
 */
import { THREE } from './3d-core.js';
import { Sfx } from './3d-sound.js';
import { registerSkill, wait, FXU } from './3d-skill.js';
import { LFX } from './3d-skill-light.js';
import { MASS, initMass } from './3d-fx-mass.js';

const { V, C, rnd, tone, noise, setup, aim, missFx, groundAt, SVGI } = LFX;
initMass();
const boom = k => { noise({ dur: 0.9 * k, vol: 0.16, f0: 500, f1: 1400, q: 0.4 }); tone({ type: 'sawtooth', f0: 110, f1: 45, dur: 0.8, vol: 0.06 }); };

async function inferno(ctx) {
  const S = setup(ctx); const { A, T, p, missed } = S;
  MASS.banner({ A, name: 'Inferno', tier: 'heavy', color: C('#ff7a1a'), icon: SVGI.fire, dur: 1.4 });
  MASS.dim({ k: 0.65, tint: '#3a1406', inT: 0.3, hold: 1.6, outT: 0.6 });
  Sfx.charge('fire', p, 0.5);
  MASS.inferno(V().copy(A.group.position), { s: 0.45, dur: 0.9 });
  await wait(0.45);
  const g = groundAt(S, aim(S));
  boom(1);
  const job = MASS.inferno(g, { s: 1 * p, dur: 1.45 });
  await wait(0.25);
  if (missed) missFx(S, aim(S)); else { MASS.impact(S, { final: true, kb: 0.3, tint: [1.6, 1.1, 0.8] }); }
  await job;
}
async function inferno3(ctx) {
  const S = setup(ctx); const { A, T, p, missed } = S;
  MASS.banner({ A, name: 'Inferno', tier: 'heavy', color: C('#ff7a1a'), icon: SVGI.fire, dur: 1.4 });
  MASS.dim({ k: 0.65, tint: '#3a1406', inT: 0.3, hold: 2.2, outT: 0.6 });
  const g = groundAt(S, aim(S));
  const spots = [V(g.x + rnd(-2.5, -1.5), g.y, g.z + rnd(-1.5, -0.5)), V(g.x + rnd(1.5, 2.5), g.y, g.z + rnd(-1.5, -0.5)), g];
  for (let i = 0; i < 3; i++) {
    boom(0.7);
    const last = i === 2;
    const j = MASS.inferno(spots[i], { s: (last ? 1 : 0.7) * p, dur: 1.3 });
    if (last) { await wait(0.25); if (missed) missFx(S, aim(S)); else MASS.impact(S, { final: true, kb: 0.3, tint: [1.6, 1.1, 0.8] }); await j; }
    else await wait(0.35);
  }
}
registerSkill('fire_inferno_demo', { name: 'Inferno', short: 'mẫu', type: 'fire_v5', tier: 'heavy', icon: SVGI.fire }, inferno);
registerSkill('fire_inferno3_demo', { name: 'Inferno ×3', short: 'mẫu', type: 'fire_v5', tier: 'heavy', icon: SVGI.fire }, inferno3);
export const FIRE_V5 = [{ id: 'fire_inferno_demo', name: 'Inferno' }, { id: 'fire_inferno3_demo', name: 'Inferno ×3' }];
