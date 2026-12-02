/**
 * 3d-battle-idle.js — Pokémon "sống" trong trận lúc chờ trả lời (chốt 01/12/2026)
 *  idleShow(unit, type, foe) → Promise: 1 động tác ngẫu nhiên theo hệ:
 *   · phì ra (lửa / bong bóng / tia điện / lá / tuyết / bụi độc / khói đen / vòng niệm lực / lấp lánh…)
 *   · hào quang bốc lên quanh người
 *   · nhảy khiêu khích 2 cái
 *   · lao lên doạ đối thủ rồi lùi về
 *  Máy yếu (Core.fxK nhỏ) tự bớt hạt.
 */
import { THREE } from './3d-core.js';
import { emit, tween, dust, glow, typeColors } from './3d-skill.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const wait = s => new Promise(r => setTimeout(r, s * 1000));

/** kiểu phì ra theo hệ: [tốc độ, độ toả, trọng lực, cỡ hạt đầu→cuối, số hạt, bay lên?] */
const PUFF = {
  fire:     { sp: [2.5, 4], cone: 0.35, g: -2.5, size: [0.32, 0.05], n: 26, life: [0.35, 0.6] },
  water:    { sp: [1.5, 2.6], cone: 0.4, g: -0.5, size: [0.16, 0.2], n: 16, life: [0.6, 1] },
  electric: { sp: [3, 5], cone: 1, g: 0, size: [0.14, 0.02], n: 22, life: [0.15, 0.3], around: true },
  grass:    { sp: [1.2, 2], cone: 1, g: 0.4, size: [0.18, 0.12], n: 14, life: [0.8, 1.2], around: true },
  ice:      { sp: [1, 2], cone: 0.6, g: 0.6, size: [0.14, 0.08], n: 18, life: [0.7, 1.1] },
  poison:   { sp: [0.6, 1.2], cone: 0.5, g: -1.4, size: [0.2, 0.3], n: 14, life: [0.8, 1.2], up: true },
  ghost:    { sp: [0.5, 1], cone: 0.8, g: -0.8, size: [0.35, 0.55], n: 12, life: [0.9, 1.4], up: true },
  dark:     { sp: [0.5, 1], cone: 0.8, g: -0.8, size: [0.35, 0.55], n: 12, life: [0.9, 1.4], up: true },
  psychic:  { sp: [1, 1.6], cone: 1, g: 0, size: [0.2, 0.05], n: 18, life: [0.5, 0.8], around: true },
  fairy:    { sp: [0.8, 1.6], cone: 1, g: -0.3, size: [0.16, 0.03], n: 20, life: [0.6, 1], around: true },
  dragon:   { sp: [2, 3.2], cone: 0.4, g: -1, size: [0.3, 0.06], n: 22, life: [0.4, 0.7] },
  bug:      { sp: [1.5, 2.5], cone: 1, g: 0, size: [0.1, 0.06], n: 14, life: [0.3, 0.5], around: true },
  steel:    { sp: [2, 3], cone: 1, g: 0, size: [0.16, 0.02], n: 12, life: [0.2, 0.35], around: true },
  flying:   { sp: [1.5, 2.5], cone: 0.8, g: 0.3, size: [0.14, 0.1], n: 12, life: [0.5, 0.8], around: true },
};
const STOMP = new Set(['rock', 'ground', 'fighting', 'normal']);

export async function idleShow(unit, type, foe) {
  if (!unit || !unit.group) return;
  const cols = typeColors(type || 'normal');
  const pos = unit.group.position, h = Math.max(0.6, unit.height || 1);
  const to = foe ? V().subVectors(foe.group.position, pos).setY(0).normalize() : V(1, 0, 0);
  const r = Math.random();
  // 1) lao lên doạ rồi lùi về
  if (r < 0.2 && foe) {
    const home = pos.clone(), mid = home.clone().addScaledVector(to, 1.1);
    await tween(0.22, k => { pos.lerpVectors(home, mid, k); unit.body.position.y = Math.sin(k * Math.PI) * 0.25; });
    unit.squash.set(1.2, 0.85); dust(pos, 6);
    await wait(0.25);
    await tween(0.4, k => pos.lerpVectors(mid, home, k));
    unit.body.position.y = 0;
    return;
  }
  // 2) nhảy khiêu khích 2 cái
  if (r < 0.38 || (STOMP.has(type) && r < 0.55)) {
    for (let i = 0; i < 2; i++) {
      await tween(0.32, k => { unit.body.position.y = Math.sin(k * Math.PI) * 0.45; });
      unit.squash.set(1.25, 0.8);
      if (STOMP.has(type)) dust(pos, 8);
    }
    unit.body.position.y = 0;
    return;
  }
  // 3) hào quang bốc lên quanh người
  if (r < 0.62) {
    glow(V(pos.x, pos.y + h * 0.5, pos.z), cols[0], h * 1.4, 0.8, { grow: 1.3 });
    for (let i = 0; i < 4; i++) {
      emit({ pos: V(pos.x, pos.y + 0.1, pos.z), spread: Math.max(0.3, (unit.width || 1) * 0.4), flatY: true, count: 10, dir: V(0, 1, 0), cone: 0.25, speed: [1.2, 2.4],
        colors: cols, life: [0.5, 0.9], size: [0.22, 0.04], gravity: -0.6, drag: 1.5 });
      await wait(0.18);
    }
    return;
  }
  // 4) phì ra theo hệ (hướng về phía đối thủ)
  const P = PUFF[type];
  if (!P) {                          // hệ khác: lắc lư + bụi nhẹ
    await tween(0.6, k => { unit.mat.rotation = Math.sin(k * Math.PI * 6) * 0.25 * (1 - k); });
    unit.mat.rotation = 0; dust(pos, 5);
    return;
  }
  const mouth = V(pos.x, pos.y + h * 0.6, pos.z).addScaledVector(to, Math.max(0.3, (unit.width || 1) * 0.35));
  unit.squash.set(0.9, 1.12);
  for (let i = 0; i < 3; i++) {
    emit({
      pos: P.around ? V(pos.x, pos.y + h * 0.55, pos.z) : mouth, spread: P.around ? h * 0.45 : 0.08,
      count: Math.round(P.n / 3), dir: P.around ? null : (P.up ? V(to.x * 0.4, 1, to.z * 0.4) : V(to.x, 0.25, to.z)), cone: P.cone,
      speed: P.sp, colors: cols, life: P.life, size: P.size, gravity: P.g, drag: 1.2,
    });
    await wait(0.14);
  }
}

// ───────────── Quần nhau (01/12): húc nhau giữa sân · chạy vòng quanh đối thủ · thở dốc sau giao tranh (không mất máu) ─────────────
/** 2 bên cùng lao vào giữa sân, va nhau (bụi + loé sáng), bật ngược về, rồi thở dốc */
export async function clash(a, b, typeA, typeB) {
  if (!a?.group || !b?.group) return;
  const A0 = a.group.position.clone(), B0 = b.group.position.clone();
  const mid = V().addVectors(A0, B0).multiplyScalar(0.5);
  const dirAB = V().subVectors(B0, A0).setY(0).normalize();
  const Ahit = mid.clone().addScaledVector(dirAB, -Math.max(0.35, (a.width || 1) * 0.4));
  const Bhit = mid.clone().addScaledVector(dirAB, Math.max(0.35, (b.width || 1) * 0.4));
  a.squash.set(0.85, 1.15); b.squash.set(0.85, 1.15);
  await wait(0.15);
  await tween(0.28, k => { const e = k * k; a.group.position.lerpVectors(A0, Ahit, e); b.group.position.lerpVectors(B0, Bhit, e); });
  // va chạm
  const pt = mid.clone(); pt.y += Math.min(a.height || 1, b.height || 1) * 0.5;
  glow(pt, new THREE.Color('#ffffff'), 1.4, 0.25, { grow: 1.8 });
  emit({ pos: pt, count: 18, cone: 1, speed: [2, 4.5], colors: [...typeColors(typeA || 'normal'), ...typeColors(typeB || 'normal')], life: [0.2, 0.45], size: [0.16, 0.03], gravity: 4 });
  dust(mid, 10);
  a.squash.set(1.3, 0.75); b.squash.set(1.3, 0.75);
  // bật ngược về (nảy lên)
  await tween(0.45, k => {
    a.group.position.lerpVectors(Ahit, A0, k); b.group.position.lerpVectors(Bhit, B0, k);
    a.body.position.y = b.body.position.y = Math.sin(k * Math.PI) * 0.35;
  });
  a.body.position.y = b.body.position.y = 0;
  await Promise.all([tired(a), tired(b)]);
}
/** Chạy nửa vòng quanh đối thủ rồi về chỗ */
export async function circleAround(unit, foe) {
  if (!unit?.group || !foe?.group) return;
  const P0 = unit.group.position.clone(), C = foe.group.position.clone();
  const r = Math.max(1.6, P0.distanceTo(C) * 0.55), a0 = Math.atan2(P0.z - C.z, P0.x - C.x), dir = Math.random() < 0.5 ? 1 : -1;
  const at = a => V(C.x + Math.cos(a) * r, P0.y, C.z + Math.sin(a) * r);
  const start = at(a0 + 0.35 * dir);
  await tween(0.3, k => unit.group.position.lerpVectors(P0, start, k));
  let prev = start.clone();
  await tween(1.2, k => {
    const p = at(a0 + (0.35 + k * 1.6) * dir);
    unit.faceByVelocity(p.x - prev.x, p.z - prev.z); prev = p.clone();
    unit.group.position.copy(p);
    unit.body.position.y = Math.abs(Math.sin(k * Math.PI * 6)) * 0.18;
  });
  if (Math.random() < 0.5) dust(unit.group.position, 6);
  const end = unit.group.position.clone();
  await tween(0.55, k => { unit.group.position.lerpVectors(end, P0, k); unit.body.position.y = Math.abs(Math.sin(k * Math.PI * 3)) * 0.15; });
  unit.body.position.y = 0;
}
/** Thở dốc (mệt sau giao tranh): phập phồng + giọt mồ hôi */
export async function tired(unit) {
  if (!unit?.group) return;
  const h = unit.height || 1, p = unit.group.position;
  emit({ pos: V(p.x, p.y + h * 0.95, p.z), count: 3, cone: 0.6, dir: V(0, 1, 0), speed: [0.8, 1.2], colors: [new THREE.Color('#8fd3ff'), new THREE.Color('#ffffff')], life: [0.5, 0.8], size: [0.1, 0.06], gravity: 3 });
  await tween(1.4, k => { unit.squash.set(1 + Math.sin(k * Math.PI * 7) * 0.06, 1 - Math.sin(k * Math.PI * 7) * 0.08); });
}
