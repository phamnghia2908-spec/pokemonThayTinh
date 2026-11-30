/**
 * 3d-skill-fire-new.js — HỆ LỬA làm lại theo quy tắc hạng (3d-fx-tier.js). ĐÃ đưa vào game: file vừa/nặng/mega gọi FIRE_IMPL.
 *
 *  Nhẹ  Tàn Lửa          — giữ nguyên bản 1 (hạt mềm), dùng thẳng fire_light.
 *  Vừa  Phun Lửa         — kiểu hạt mềm (bản 1) nhưng to hơn: bỏ 2 ống sáng cứng (luồng + cột lửa), thay bằng hạt mềm dày;
 *                          vùng ảnh hưởng ~3 m (vòng xung kích, vòng lửa trên đất, vết cháy); địch BỊ ĐẨY LÙI rồi bước về.
 *  Nặng Đại Hỏa Tinh     — kiểu chân thực: cảnh tối nhẹ, nửa sân bùng đốm cháy, ngôi sao lửa MỀM (5 cánh là dòng đốm lửa
 *                          phụt ra, không còn hình sao phẳng góc cạnh) quay tròn bay tới; nổ: khối lửa lớn + 5 mạch lửa phun
 *                          từ đất theo hình sao + cột lửa giữa + khói cuộn; đẩy lùi + CHÁY ÂM Ỉ 2,6 giây sau khi chiêu xong.
 *  Mega Mặt Trời Rực Cháy — màn tiến hoá Mega + mặt trời lửa MỀM (lõi quầng 3 lớp + vành lửa đốm cuộn ra ngoài, không còn
 *                          quả cầu sọc/tia ống) hình thành trên trời, rơi xuống: biển lửa CẢ SÂN, cột lửa, hất tung + cháy 3,2 giây.
 */
import { THREE, Core, shake } from './3d-core.js';
import { Sfx } from './3d-sound.js';
import { registerSkill, emit, tween, wait, glow, shockRing, FXU } from './3d-skill.js';
import { LFX } from './3d-skill-light.js';
import { SOFT, initSoft } from './3d-fx-soft.js';
import { FX, initKit } from './3d-fx-kit.js';
import { TIER_FX, pushBack, applyStatus } from './3d-fx-tier.js';
import { SKILL_EN } from './3d-data-skills.js';
// MEGAFX do 3d-skill-mega.js "bơm" vào qua bindMega() — tránh vòng import (mega → medium → fire-new → mega)
let MEGAFX = null;
export function bindMega(m) { MEGAFX = m; }

const { ease, stepForward } = FXU;
const { V, C, WHITE, UP, rnd, clamp01, tone, noise, add, kill, planeGeo, plainMat, spr, setup, mouth, aim, hit, chip, missFx, groundAt, bez, frame, SVGI } = LFX;
const TX = FXU.textures();
initSoft(); initKit();

const FIRE = [C('#ff4a14'), C('#ff9a2a'), C('#ffd84a')];
const DEEP = [C('#c2280a'), C('#e0400e'), C('#a81e06')];
const GLOW = [C('#ff7a1a'), C('#ffa52e'), C('#ffc24a')];
const SMOKE = [C('#5e4d42'), C('#6e5c50'), C('#4e4038')];
const soft = SOFT.softEmit;
// tên tiếng Anh + tên Việt nhỏ (bảng SKILL_EN ở 3d-data-skills.js; chiêu chưa có tên tiếng Anh thì giữ tên Việt)
const ban = (S, name, tier, dur) => {
  const e = SKILL_EN[`fire_${tier}`];
  return FX.banner({ A: S.A, name: e ? e[0] : name, sub: e ? e[1] : '', tier, color: C('#ff7a1a'), icon: SVGI.fire, dur });
};

function scorch(pos, r, dur = 1.8) {
  const m = add(new THREE.Mesh(planeGeo(), plainMat(C('#1a0d05'), TX.glow, 0.6)), 18);
  m.rotation.x = -Math.PI / 2; m.position.set(pos.x, pos.y + 0.04, pos.z); m.scale.setScalar(r);
  tween(dur, k => { m.material.opacity = 0.6 * (1 - k * k); }).then(() => kill(m));
}
/** Khối lửa bùng chân thực (đốm mềm 2 lớp + hạt bản 1 + khói + quầng + đèn) */
function realBurst(at, p, k = 1) {
  emit({ pos: at, count: Math.round(20 * p * k), dir: UP, cone: 0.9, speed: [1, 3.5 * k], colors: FIRE, life: [0.35, 0.8], size: [0.7 * p * k, 0.1], drag: 2.5, gravity: -3, spread: 0.2 });
  emit({ pos: at, count: Math.round(14 * p * k), speed: [3, 6 * k], colors: [FIRE[2], WHITE], life: [0.3, 0.7], size: [0.16 * p, 0], gravity: 4, drag: 1 });
  glow(at, FIRE[0], 2.6 * p * k, 0.32, { grow: 1.6 });
  glow(at, FIRE[2], 1.1 * p * k, 0.16);
  soft({ pos: at, count: Math.round(16 * k), add: false, spread: 0.3 * p * k, dir: UP, cone: 1, speed: [1.2, 3.2 * k], up: 1, colors: DEEP, life: [0.45, 0.8], size: [0.7 * p * k, 1.5 * p * k], drag: 2.2, gravity: -2.5, hot: 0.55, peak: 0.85 });
  soft({ pos: at, count: Math.round(16 * k), spread: 0.3 * p * k, dir: UP, cone: 1, speed: [1.5, 4 * k], up: 1.2, colors: GLOW, life: [0.35, 0.65], size: [0.55 * p * k, 1.15 * p * k], drag: 2.4, gravity: -3, hot: 0.6, peak: 0.8 });
  soft({ pos: V(at.x, at.y + 0.35 * p, at.z), count: Math.round(5 * k), add: false, spread: 0.35 * p * k, dir: UP, cone: 0.5, speed: [0.6, 1.4], colors: SMOKE, life: [0.9, 1.4], size: [0.6 * p * k, 1.6 * p * k], drag: 1, gravity: -1, hot: 0.15, peak: 0.4, lean: 0.1 });
  FX.light({ pos: V(at.x, at.y + 0.6, at.z), color: '#ff7a1a', power: 18 * k, dur: 0.55 });
}
/** Cột/mạch lửa chân thực bốc từ đất tại g, cao H, rộng R, dur giây */
function realColumn(g, p, H, R, dur, rate = 1) {
  return tween(dur, k => {
    const f = (k < 0.15 ? k / 0.15 : k > 0.65 ? 1 - (k - 0.65) / 0.35 : 1) * rate;
    const up = H / 0.55;
    soft({ pos: V(g.x, g.y + 0.2, g.z), spread: R, count: 2.6 * f, dir: UP, cone: 0.12, speed: [up * 0.7, up], colors: GLOW, life: [0.45, 0.6], size: [0.55 * p, 1.1 * p], drag: 1.2, turb: 2.5, hot: 0.65, peak: 0.85, lean: 0.4 });
    soft({ pos: V(g.x, g.y + 0.2, g.z), spread: R * 1.1, count: 1.8 * f, add: false, dir: UP, cone: 0.14, speed: [up * 0.6, up * 0.9], colors: DEEP, life: [0.5, 0.7], size: [0.7 * p, 1.4 * p], drag: 1.2, turb: 2.5, hot: 0.5, peak: 0.85, lean: 0.4 });
    if (Math.random() < 0.6 * f) emit({ pos: V(g.x, g.y + rnd(0.2, H), g.z), count: 1, speed: [0.5, 1.4], dir: UP, cone: 0.5, colors: FIRE, life: [0.3, 0.6], size: [0.4 * p, 0], spread: R });
  });
}
/** Đốm cháy rải trên nền (vùng ảnh hưởng của hạng): đám lửa nhỏ + quầng đỏ trên đất */
function groundFires(center, r, n, dur, p = 1) {
  for (let i = 0; i < Math.round(n * Math.min(1, Core.fxK ?? 1)); i++) {
    const a = rnd(0, 6.28), rr = r * Math.sqrt(rnd(0.08, 1));
    const g = V(center.x + Math.cos(a) * rr, center.y, center.z + Math.sin(a) * rr);
    const d = rnd(0, dur * 0.35), s = rnd(0.35, 0.6) * p;
    setTimeout(() => {
      const gl = add(new THREE.Mesh(planeGeo(), new THREE.MeshBasicMaterial({ map: TX.glow, color: C('#ff6a1a'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })), 19);
      gl.rotation.x = -Math.PI / 2; gl.position.set(g.x, g.y + 0.05, g.z); gl.scale.setScalar(s * 2.4);
      tween(dur - d, k => { gl.material.opacity = 0.55 * (k < 0.2 ? k / 0.2 : k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1); }).then(() => kill(gl));
      realColumn(g, s, rnd(0.6, 1.1) * s * 2, 0.15 * s, dur - d, 0.4);
    }, d * 1000);
  }
}

// ═════════════════════════ VỪA — Phun Lửa (hạt mềm, to hơn, đẩy lùi) ═════════════════════════
async function fireMediumN(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, missed } = S;
  const TF = TIER_FX.medium;
  ban(S, 'Phun Lửa', 'medium', 1.4);
  const goBack = await stepForward(A, dir, 0.4);
  A.flash([2.4, 1.4, 0.7], 0.5);
  Sfx.charge('fire', p, 0.45);
  const o0 = mouth(S, 0.25);
  emit({ pos: o0, count: 30, speed: [0.3, 0.8], colors: [c1, c2], life: [0.4, 0.4], size: [0.45 * p, 0.1], spread: 1.2, toward: o0 });
  glow(o0, c2, 2 * p, 0.45, { grow: 0.4 });
  FX.light({ pos: o0, color: '#ff8a2a', power: 14, dur: 1.9, env: k => k < 0.2 ? k / 0.2 : k > 0.85 ? (1 - k) / 0.15 : 1 });
  await wait(0.42);
  // luồng lửa: hạt mềm dày (thay ống sáng) + quầng xoắn bản 1
  const end = aim(S);
  const d = V().subVectors(end, o0); const L = d.length(); d.normalize();
  const { s: sd, u } = frame(d);
  const flames = [];
  for (let i = 0; i < 10; i++) flames.push(spr(TX.glow, i % 2 ? c1 : c2, 0.01));
  noise({ dur: 1.2, vol: 0.13, f0: 900, f1: 500, q: 0.6 });
  tone({ type: 'sawtooth', f0: 90, f1: 70, dur: 1.15, vol: 0.04 });
  FX.light({ pos: () => V().lerpVectors(o0, end, 0.6).add(V(0, 0.4, 0)), color: '#ff6a14', power: 20, dur: 1.2, flicker: 0.45 });
  let burned = 0;
  await tween(1.15, (k, dt) => {
    const grow = clamp01(k / 0.22), fade = k > 0.85 ? (1 - k) / 0.15 : 1, reach = L * grow;
    flames.forEach((f, i) => {
      const t = ((Core.time * 1.8 + i / flames.length) % 1) * grow, ang = Core.time * 11 + i * 2.1, r = (0.14 + t * 0.5) * p;
      f.position.copy(o0).addScaledVector(d, L * t).addScaledVector(sd, Math.cos(ang) * r).addScaledVector(u, Math.sin(ang) * r);
      f.scale.setScalar((0.45 + t * 0.95) * p * fade);
    });
    // lõi luồng: hạt vàng sáng dày đặc (mềm) + thân cam + mép đỏ
    emit({ pos: o0, count: 5, speed: [reach * 1.7, reach * 2.1], dir: d, cone: 0.07, colors: [C('#ffe28a'), C('#fff0b0')], life: [0.35, 0.45], size: [0.3 * p, 0.65 * p], drag: 0.6, spread: 0.05 });
    emit({ pos: o0, count: 5, speed: [reach * 1.5, reach * 1.9], dir: d, cone: 0.15, colors: FIRE, life: [0.4, 0.55], size: [0.45 * p, 1.2 * p], drag: 0.7, spread: 0.08 });
    emit({ pos: o0, count: 2, speed: [reach * 1.3, reach * 1.7], dir: d, cone: 0.22, colors: [C('#c2280a'), C('#ff4a14')], life: [0.45, 0.6], size: [0.6 * p, 1.5 * p], drag: 0.8, spread: 0.1, gravity: -1.5 });
    emit({ pos: V().copy(o0).addScaledVector(d, reach), count: 3, speed: [1, 2.5], dir: d, cone: 0.7, colors: [c1, c2, C('#fff0b0')], life: [0.25, 0.45], size: [0.7 * p, 0], spread: 0.25 });
    if (!missed && grow >= 1 && (burned += dt) > 0.24) { burned = 0; chip(S, end, 0.25); }
  });
  flames.forEach(kill);
  goBack();
  // KẾT: cột lửa hạt mềm + vùng ~3 m: 2 vòng xung kích, vòng lửa trên đất, vết cháy; địch bị đẩy lùi
  const g = groundAt(S, end);
  if (missed) missFx(S, end);
  else { hit(S, end, { kb: 0, sparks: 36, tint: [2.2, 1.3, 0.7], ring: false }); pushBack(T, dir, TF.push * S.p, TF.pushHold); }
  emit({ pos: end, count: 34, dir: UP, cone: 0.9, speed: [1, 4.5], colors: FIRE, life: [0.35, 0.85], size: [0.85 * p, 0.1], drag: 2.5, gravity: -3, spread: 0.25 });
  glow(end, FIRE[0], 3.2 * p, 0.35, { grow: 1.6 });
  shockRing(g, c1, 0.3, TF.area * p, 0.55, true);
  shockRing(g, C('#ffd27a'), 0.25, TF.area * 0.65 * p, 0.4, true);
  scorch(g, 2.6 * p);
  FX.light({ pos: V(g.x, g.y + 1.4, g.z), color: '#ff7a1a', power: 28, dur: 1, flicker: 0.45 });
  tone({ type: 'sawtooth', f0: 160, f1: 60, dur: 0.7, vol: 0.06 });
  const H = 3.2 * p;
  await tween(0.95, k => {
    const f = k < 0.15 ? k / 0.15 : k > 0.65 ? 1 - (k - 0.65) / 0.35 : 1;
    const up = H / 0.5;
    emit({ pos: V(g.x, g.y + 0.2, g.z), count: Math.round(5 * f), speed: [up * 0.7, up], dir: UP, cone: 0.12, colors: FIRE, life: [0.4, 0.55], size: [0.75 * p, 0.2], spread: 0.35 * p, drag: 1.2 });
    emit({ pos: V(g.x, g.y + 0.2, g.z), count: Math.round(2 * f), speed: [up * 0.8, up * 1.1], dir: UP, cone: 0.08, colors: [C('#fff0b0'), C('#ffe28a')], life: [0.35, 0.45], size: [0.4 * p, 0.1], spread: 0.15 * p, drag: 1.2 });
    // vòng lửa trên đất (vùng ảnh hưởng)
    const a = rnd(0, 6.28), rr = TF.area * 0.45 * p * rnd(0.7, 1);
    emit({ pos: V(g.x + Math.cos(a) * rr, g.y + 0.1, g.z + Math.sin(a) * rr), count: Math.round(2 * f), dir: UP, cone: 0.4, speed: [1, 2.2], colors: FIRE, life: [0.3, 0.55], size: [0.5 * p, 0.1], gravity: -2 });
  });
  await wait(0.35);
}

// ═════════════════════════ NẶNG — Đại Hỏa Tinh (chân thực) ═════════════════════════
async function fireHeavyN(ctx) {
  SOFT.reroll();
  const S = setup(ctx); const { A, T, p, dir, missed } = S;
  const TF = TIER_FX.heavy;
  ban(S, 'Đại Hỏa Tinh', 'heavy', 1.6);
  FX.dim({ k: TF.dim, tint: '#4a1a06', inT: 0.3, hold: 2.4, outT: 0.6 });
  // nửa sân bùng đốm cháy
  groundFires(V().lerpVectors(A.group.position, T.group.position, 0.55), TF.area * 0.9, 9, 2.6, 0.9);
  // tụ lửa: đốm lửa bốc quanh người, bị hút lên trước mặt
  const base = V().copy(A.group.position);
  tween(0.85, () => soft({ pos: V(base.x, base.y + 0.2, base.z), spread: Math.max(0.45, A.width * 0.45), count: 2, dir: UP, cone: 0.3, speed: [1.4, 2.6], colors: GLOW, life: [0.35, 0.55], size: [0.45, 0.9], gravity: -2, hot: 0.6, peak: 0.85 }));
  Sfx.charge('fire', p, 0.8);
  tone({ type: 'sawtooth', f0: 60, f1: 130, dur: 0.9, vol: 0.06 });
  const goBack = await stepForward(A, dir, 0.45);
  const o = mouth(S, 0.5), end = aim(S);
  // NGÔI SAO LỬA MỀM: lõi quầng 3 lớp + 5 dòng đốm lửa phụt theo 5 hướng (quay tròn) → bóng ngôi sao mềm
  const base1 = spr(TX.glow, C('#ff4a10'), 0.01, { add: false, opacity: 0.95 });
  const ball = spr(TX.glow, FIRE[1], 0.01), hot = spr(TX.glow, C('#fff2c0'), 0.01);
  let pos = V().copy(o), R = 0, rot = rnd(0, 6.28);
  const prev = V().copy(o);
  const tickStar = (sz, dt, spin) => {
    rot += dt * spin;
    [base1, ball, hot].forEach((m, i) => { m.position.copy(pos); m.scale.setScalar(sz * [1.5, 1.35, 0.6][i] * (1 + Math.sin(Core.time * 30 + i) * 0.06)); });
    const cam = Core.camera.position, toC = V().subVectors(cam, pos).normalize();
    const ax = V().crossVectors(toC, UP).normalize(), ay = V().crossVectors(ax, toC).normalize();
    const mv = V().subVectors(pos, prev); prev.copy(pos);
    for (let i = 0; i < 5; i++) {
      const a = rot + i / 5 * Math.PI * 2, arm = V().addScaledVector(ax, Math.cos(a)).addScaledVector(ay, Math.sin(a));
      soft({ pos: V().copy(pos).addScaledVector(arm, sz * 0.35), count: 1.6, dir: arm, cone: 0.12, speed: [sz * 5, sz * 7], colors: GLOW, life: [0.16, 0.24], size: [0.5 * sz, 0.9 * sz], drag: 3, hot: 0.7, peak: 0.9, lean: 1, turb: 0 });
      soft({ pos: V().copy(pos).addScaledVector(arm, sz * 0.3), count: 0.8, add: false, dir: arm, cone: 0.15, speed: [sz * 4, sz * 6], colors: DEEP, life: [0.18, 0.26], size: [0.6 * sz, 1 * sz], drag: 3, hot: 0.45, peak: 0.85, lean: 1, turb: 0 });
    }
    if (mv.lengthSq() > 1e-5) soft({ pos, count: 2, dir: mv.normalize().negate(), cone: 0.5, speed: [1, 2.5], up: 0.8, colors: GLOW, life: [0.3, 0.5], size: [0.6 * sz, 1.1 * sz], gravity: -2, hot: 0.6, peak: 0.85 });
    if (Math.random() < 0.3) emit({ pos, spread: sz * 0.5, count: 1, speed: [0.5, 1.5], colors: [FIRE[2]], life: [0.4, 0.7], size: [0.08, 0] });
  };
  FX.light({ pos: () => pos, color: '#ff8a2a', power: 26, dur: 1.5, env: k => k < 0.3 ? k / 0.3 : 1 });
  await tween(0.6, (k, dt) => { R = 1.0 * p * ease.back(k); tickStar(R, dt, 4); });
  goBack();
  Sfx.whoosh(p * 1.4, 0.5);
  noise({ dur: 0.55, vol: 0.12, f0: 700, f1: 350, q: 0.6 });
  const start = V().copy(o), ctrl = V().lerpVectors(o, end, 0.5).add(V(0, rnd(0.6, 1.3), 0));
  await tween(0.5, (k, dt) => { bez(pos, start, ctrl, end, ease.in(k)); tickStar(R, dt, 8); });
  [base1, ball, hot].forEach(kill);
  // NỔ: khối lửa lớn + 5 mạch lửa phun theo hình sao + cột giữa + khói; đẩy lùi + cháy âm ỉ
  const g = groundAt(S, end);
  if (missed) missFx(S, end);
  else { hit(S, end, { k: 1.2, kb: 0, sparks: 40, tint: [2.2, 1.3, 0.7], ring: false }); pushBack(T, dir, TF.push * S.p, TF.pushHold).then(() => {}); }
  realBurst(end, p, 1.7);
  shake(0.4 * p, 0.45);
  shockRing(g, FIRE[1], 0.4, TF.area * 0.9 * p, 0.6, true);
  shockRing(g, C('#ffd27a'), 0.3, TF.area * 0.55 * p, 0.45, true);
  scorch(g, 3.6 * p, 2.2);
  FX.light({ pos: V(g.x, g.y + 1.5, g.z), color: '#ff6a14', power: 45, dur: 1.5, flicker: 0.45, dist: 13 });
  const rot0 = rnd(0, 6.28);
  for (let i = 0; i < 5; i++) {
    const a = rot0 + i / 5 * Math.PI * 2;
    // mạch lửa: chạy từ tâm ra đỉnh sao, phun lên dọc đường
    const tip = V(g.x + Math.cos(a) * 2.2 * p, g.y, g.z + Math.sin(a) * 2.2 * p);
    tween(0.45, k => {
      const q = V().lerpVectors(g, tip, k);
      soft({ pos: V(q.x, q.y + 0.15, q.z), count: 1.4, dir: UP, cone: 0.25, speed: [2.5, 4], colors: GLOW, life: [0.35, 0.5], size: [0.45 * p, 0.9 * p], gravity: -2, hot: 0.6, peak: 0.9 });
      soft({ pos: V(q.x, q.y + 0.15, q.z), count: 0.7, add: false, dir: UP, cone: 0.25, speed: [2, 3.4], colors: DEEP, life: [0.4, 0.55], size: [0.55 * p, 1.1 * p], gravity: -2, hot: 0.45, peak: 0.85 });
    }).then(() => realColumn(tip, 0.75 * p, 2.2 * p, 0.25 * p, 1.1));
  }
  realColumn(g, 1.0 * p, 3.6 * p, 0.45 * p, 1.2, 1.2);
  soft({ pos: V(g.x, g.y + 2.4 * p, g.z), count: 8, add: false, spread: 0.6 * p, dir: UP, cone: 0.4, speed: [0.8, 1.6], colors: SMOKE, life: [1.2, 1.8], size: [1 * p, 2.4 * p], hot: 0.1, peak: 0.4, lean: 0.1 });
  if (!missed) applyStatus('fire', T, TF.status, p);
  tone({ type: 'sawtooth', f0: 120, f1: 40, dur: 1.0, vol: 0.07 });
  noise({ dur: 1.2, vol: 0.12, f0: 500, f1: 900, q: 0.4 });
  await wait(1.5);
}

// ═════════════════════════ MEGA — Mặt Trời Rực Cháy (chân thực) ═════════════════════════
const fireMegaBody = async S => {
  SOFT.reroll();
  const { A, T, p, dir, missed } = S;
  const TF = TIER_FX.mega;
  FX.dim({ k: TF.dim, tint: '#3a1004', inT: 0.3, hold: 3, outT: 0.7 });
  const end = aim(S), g = groundAt(S, end);
  const sky = V().lerpVectors(A.group.position, g, 0.55).add(V(0, 4.4, 0));
  // MẶT TRỜI MỀM: lõi 3 lớp quầng + vành lửa đốm cuộn ra ngoài + dòng lửa từ người đánh nuôi mặt trời
  const sunB = spr(TX.glow, C('#d8300a'), 0.01, { add: false, opacity: 0.95 });
  const sunM = spr(TX.glow, C('#ff8a1f'), 0.01), sunC = spr(TX.glow, C('#fff2c0'), 0.01), halo = spr(TX.glow, C('#ff6a14'), 0.01, { opacity: 0.6 });
  let pos = V().copy(sky), R = 0;
  const tickSun = (r, dt) => {
    sunB.position.copy(pos); sunM.position.copy(pos); sunC.position.copy(pos); halo.position.copy(pos);
    sunB.scale.setScalar(r * 2.3); sunM.scale.setScalar(r * 2.1 * (1 + Math.sin(Core.time * 9) * 0.04)); sunC.scale.setScalar(r * 1.1); halo.scale.setScalar(r * 5);
    const cam = Core.camera.position, toC = V().subVectors(cam, pos).normalize();
    const ax = V().crossVectors(toC, UP).normalize(), ay = V().crossVectors(ax, toC).normalize();
    for (let i = 0; i < 4; i++) {
      const a = rnd(0, 6.28), out = V().addScaledVector(ax, Math.cos(a)).addScaledVector(ay, Math.sin(a));
      soft({ pos: V().copy(pos).addScaledVector(out, r * 0.85), count: 1, dir: out, cone: 0.3, speed: [r * 1.2, r * 2.4], colors: GLOW, life: [0.3, 0.5], size: [0.6 * r, 1.2 * r], drag: 2, hot: 0.7, peak: 0.85, lean: 1, turb: 1 });
      if (i % 2) soft({ pos: V().copy(pos).addScaledVector(out, r * 0.8), count: 1, add: false, dir: out, cone: 0.3, speed: [r * 1, r * 2], colors: DEEP, life: [0.35, 0.55], size: [0.7 * r, 1.3 * r], drag: 2, hot: 0.45, peak: 0.85, lean: 1, turb: 1 });
    }
  };
  A.flash([3, 1.6, 0.6], 1);
  tone({ type: 'sawtooth', f0: 70, f1: 140, dur: 1.0, vol: 0.06 });
  noise({ dur: 1.0, vol: 0.12, f0: 600, f1: 1200, q: 0.5 });
  FX.light({ pos: () => pos, color: '#ff8a2a', power: 40, dur: 2, env: k => Math.min(1, k * 3) });
  await tween(0.95, (k, dt) => {
    R = 1.35 * p * ease.out(k); tickSun(R, dt);
    const src = A.worldCenter(V());
    soft({ pos: src, count: 1.5, dir: V().subVectors(pos, src).normalize(), cone: 0.12, speed: [8, 10], colors: GLOW, life: [0.6, 0.75], size: [0.4 * p, 0.8 * p], drag: 0, turb: 0, hot: 0.6, peak: 0.8, lean: 1 });
  });
  // rơi xuống
  Sfx.whoosh(p * 1.6, 0.6);
  tone({ type: 'sawtooth', f0: 400, f1: 80, dur: 0.6, vol: 0.06 });
  await tween(0.55, (k, dt) => {
    pos.lerpVectors(sky, V(end.x, end.y + 0.3, end.z), ease.in(k)); tickSun(R, dt);
    soft({ pos, count: 3, spread: R * 0.5, dir: UP, cone: 0.4, speed: [1, 3], colors: GLOW, life: [0.3, 0.5], size: [0.8 * R, 1.4 * R], gravity: -2, hot: 0.6, peak: 0.85 });
  });
  [sunB, sunM, sunC, halo].forEach(kill);
  // NỔ — BIỂN LỬA CẢ SÂN
  if (missed) missFx(S, end);
  else {
    hit(S, end, { k: 1.5, kb: 0, sparks: 60, tint: [2.2, 1.3, 0.7], ring: false });
    // hất tung rồi đẩy lùi
    const T0 = T;
    tween(0.7, k => { T0.body.position.y = Math.sin(k * Math.PI) * 1.6 * p; }).then(() => { T0.body.position.y = 0; pushBack(T0, dir, TF.push * S.p, TF.pushHold); });
  }
  MEGAFX.screenFlash('#ffcf8a', 0.55, 0.35);
  realBurst(end, p, 2.4);
  shake(0.6 * p, 0.6);
  shockRing(g, FIRE[1], 0.5, TF.area * p, 0.8, true);
  shockRing(g, C('#ffd27a'), 0.4, TF.area * 0.6 * p, 0.55, true);
  shockRing(g, FIRE[0], 0.3, TF.area * 0.35 * p, 0.4, true);
  noise({ dur: 1.4, vol: 0.2, f0: 1200, f1: 80, q: 0.5 });
  tone({ type: 'square', f0: 110, f1: 30, dur: 0.8, vol: 0.09 });
  scorch(g, 5 * p, 2.6);
  FX.light({ pos: V(g.x, g.y + 2, g.z), color: '#ff6a14', power: 70, dur: 2, flicker: 0.45, dist: 18 });
  const mid = V().lerpVectors(A.group.position, g, 0.5);
  groundFires(mid, TF.area * 0.85, 16, 2.4, 1);
  realColumn(g, 1.2 * p, 4.4 * p, 0.6 * p, 1.6, 1.4);
  for (let i = 0; i < 4; i++) { const a = rnd(0, 6.28), r = rnd(1.4, 2.6) * p; setTimeout(() => realColumn(V(g.x + Math.cos(a) * r, g.y, g.z + Math.sin(a) * r), 0.8 * p, 2.6 * p, 0.3 * p, 1.2), 100 + i * 120); }
  soft({ pos: V(g.x, g.y + 3 * p, g.z), count: 12, add: false, spread: 1 * p, dir: UP, cone: 0.4, speed: [0.8, 1.6], colors: SMOKE, life: [1.4, 2], size: [1.2 * p, 3 * p], hot: 0.1, peak: 0.4, lean: 0.1 });
  if (!missed) applyStatus('fire', T, TF.status, p * 1.1);
  await wait(1.9);
};
let _megaRun = null;
const fireMegaN = ctx => (_megaRun || (_megaRun = MEGAFX.mega('Mặt Trời Rực Cháy', fireMegaBody)))(ctx);


export const FIRE_NEW = [
  { id: 'fire_light', tier: 'light', name: 'Tàn Lửa' },
  { id: 'fire_medium_n', tier: 'medium', name: 'Phun Lửa', fn: fireMediumN },
  { id: 'fire_heavy_n', tier: 'heavy', name: 'Đại Hỏa Tinh', fn: fireHeavyN },
  { id: 'fire_mega_n', tier: 'mega', name: 'Mặt Trời Rực Cháy', fn: fireMegaN },
];
/** Bản chính thức: các file hạng gọi vào đây (Phun Lửa / Đại Hỏa Tinh / Mặt Trời Rực Cháy) */
export const FIRE_IMPL = { medium: fireMediumN, heavy: fireHeavyN, megaBody: fireMegaBody };
// id *_n chỉ để trang so sánh 3d-fx-preview.html dùng
FIRE_NEW.filter(s => s.fn).forEach(s => registerSkill(s.id, { name: s.name, short: 'Hệ Lửa · làm lại', type: 'fire_n', tier: s.tier, icon: SVGI.fire }, s.fn));
