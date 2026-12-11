/**
 * 3d-tree-sig-water.js — 7 CHIÊU NƯỚC "THẬT" theo Pokémon (12/12/2026, theo bảng 7 chiêu / hệ thầy chốt 11/12)
 *
 *   Vừa  cận  Waterfall    · Thác Đổ          — thác nước đổ sau lưng → cưỡi thác vút lên → lao tới, cả thác ĐỔ ẬP xuống địch
 *   Vừa  cận  Aqua Tail    · Đuôi Nước        — nước xoáy quanh người → xoay quất 2–3 vòng nước → vòng nước toé ra, địch văng ngang
 *   Vừa  xa   Bubble Beam  · Tia Bong Bóng    — chuỗi bong bóng bay lượn tới → vỡ liên tiếp trên người địch
 *   Vừa  xa   Water Pulse  · Sóng Nước        — cầu nước gợn vòng lớn dần → bay → vỡ thành VÒNG SÓNG toả rộng, địch choáng
 *   Nặng cận  Wave Crash   · Sóng Đập         — ngọn sóng nhấc con lên → cưỡi sóng xô tới 2 đợt → đợt 3 sóng dựng cao ĐỔ ẬP, bọt trắng khắp nơi
 *   Nặng xa   Hydro Pump   · Vòi Rồng Nước    — 2 vòi nước nén rung lên → bắn 2 dòng nước mạnh → địch bị đẩy TRƯỢT xa
 *   Mega      Hydro Vortex · Xoáy Thuỷ Triều  — sân hoá nước → XOÁY NƯỚC KHỔNG LỒ cuốn địch xoay, nhấn chìm → CỘT NƯỚC phụt hất tung lên
 *
 *  KHUNG CHUYỀN TẦNG (y như Lửa, thầy chốt 11/12): Nhẹ → VẬT hoạ tiết (3d-tree-elem-water.js) · Vừa → TẦM (cận/xa) cho Nặng ·
 *  Nặng → NHỊP (liên hoàn/1 đòn) cho Mega · Mega mang cả 3, lúc nổ có 1 VẬT KHỔNG LỒ trùm sân.
 *  Mỗi chiêu đủ 4 thời kỳ: gồng → di chuyển → chạm (khựng rồi nổ) → hậu chấn. Không dựng hình đạo cụ (trừ bóng khổng lồ 'giant').
 *  Ngôn ngữ hình Nước: CÓ TRỌNG LỰC (giọt rơi, toé, gợn tròn, vũng), bọt trắng, bong bóng — không bốc lên như lửa.
 *  Chỉ là HÌNH ẢNH: sát thương vẫn qua c.hit → onHit như cũ. File này KHÔNG đụng file Lửa.
 */
import { THREE, shake } from './3d-core.js';
import { tween, wait, dust } from './3d-skill.js';
import { pose, unpose, home, ghostTrail, feet } from './3d-tree-moves.js';
import { makeProp } from './3d-tree-props.js';
import { flashScreen } from './3d-tree-timing.js';
import { makeElem, elemKindOf } from './3d-tree-elem-water.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);
const ease = { out: (k) => 1 - Math.pow(1 - k, 3), inOut: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2), in: (k) => k * k * k };
const placeAt = (u, w) => u.body.position.copy(w).sub(u.group.position);
const lerpQ = (a, m, b, u) => { const q = 1 - u; return V().addScaledVector(a, q * q).addScaledVector(m, 2 * q * u).addScaledVector(b, u * u); };

/** VẬT HOẠ TIẾT của chiêu Nhẹ đã chọn = chất liệu của chiêu này (gồng / đường đi / nổ / hậu chấn) */
function useEl(c, P) {
  const EL = c.el || (c.el = makeElem(c, elemKindOf(P && P.parts, c.r.seed)));
  const T = c.tier, big = T >= 4 ? 5 : T >= 3 ? 3 : 2;
  c.spice = null;
  return (c._elS = {
    EL,
    gather(pos, dur) { if (!c.mini) EL.orbit(pos, dur, { n: T >= 3 ? 7 : 5, r: T >= 3 ? 0.85 : 0.65, s: T >= 3 ? 0.8 : 0.66 }); },
    travel(path, dur) { if (c.mini) return; let acc = 0; c.E.tween(dur, (u, dt) => { acc += dt; if (acc > 0.05) { acc = 0; EL.unit(path(u), { s: 0.72, life: R(0.4, 0.55), vel: V(R(-0.4, 0.4), R(0.2, 0.7), R(-0.3, 0.3)), acc: V(0, -5, 0), drag: 1.5 }); } }); },
    impact(at, sc = 1) { EL.burst(at, { n: 8 + 4 * (T - 2), s: 0.92 * sc, speed: 3.4 + 0.6 * (T - 2) }); if (!c.mini) c.E.wait(0.12).then(() => EL.giant(at.clone().add(V(0, 0.15 * T, 0)), { s: big * sc, dur: 0.6 + 0.2 * T })); },
    after(g) { if (!c.mini) EL.ring(g, { r: 1.1, n: 6, s: 0.52, dur: 1.1, h: 0.3, shrink: -0.3 }); },
  });
}
/** TẦM (từ chiêu Vừa đã chọn) và NHỊP (từ chiêu Nặng đã chọn); thiếu thì bốc theo hạt giống */
const reachOf = (P, seed) => (P.parts && P.parts[2] ? (P.parts[2].R.side === 'melee' ? 'melee' : 'ranged') : (seed >> 3) & 1 ? 'melee' : 'ranged');
const rhythmOf = (P, seed) => (P.parts && P.parts[3] ? P.parts[3].R.rhythm || 'one' : (seed >> 4) & 1 ? 'combo' : 'one');
/** sóng vẽ cuộn sang phải màn hình → đi sang trái thì lật ngang */
const flipOf = (c) => (c.E.camR ? Math.sign(c.dir.dot(c.E.camR)) || 1 : 1);

/** giọt nước rơi ra từ mép đạo cụ bóng khổng lồ */
const emitWater = (c, s = 0.55) => (p, edge) => { if (Math.random() > c.E.k) return;
  c.art.flame(p, { vel: V(R(-0.3, 0.3), R(-0.2, 0.4), R(-0.3, 0.3)), s: s * (edge ? 1.1 : 0.8) * c.sz, life: R(0.3, 0.5), drag: 1 }); };
/** chỗ đứng sát trước mặt địch (toạ độ body của A) */
const contactAt = (c, extra = 0) => { const { A, T } = c, gap = Math.max(0.6, T.width * 0.45 + A.width * 0.3) + extra;
  return V().subVectors(T.group.position, A.group.position).setY(0).addScaledVector(c.dir, -gap); };
/** NƯỚC CUỘN QUANH NGƯỜI (gồng cận chiến): lưỡi nước xoay vòng quanh thân, giọt nhỏ rơi ra */
function wetAura(c, dur, s = 0.85) {
  const { A, E, K } = c;
  return E.every(0.04 / Math.max(0.5, E.k), dur, () => {
    const ph = R(0, 6.28), y0 = R(-0.35, 0.3) * A.height, rad = Math.max(0.45, A.width * 0.55), sg = c.r.seed & 1 ? 1 : -1;
    K.wetBlob(A.worldCenter(V()), { group: Math.random() < 0.3 ? 'wslash' : 'glob', size: [0.42 * s, 0.42 * s], life: R(0.35, 0.5), align: true, rot: Math.PI / 2, erode: 0.5, sz: (q) => Math.min(1, q * 6) * (1 - q * 0.4),
      fn: (p, dt, q) => { const a = ph + q * 8 * sg, w = A.worldCenter(V()); const np = V(w.x + Math.cos(a) * rad, w.y + y0 + q * 0.25, w.z + Math.sin(a) * rad * 0.6);
        p.vel.subVectors(np, p.pos).divideScalar(Math.max(dt, 1e-3)); p.pos.copy(np); } });
    if (Math.random() < 0.18) K.droplets(A.worldCenter(V()).add(V(R(-0.3, 0.3), 0, 0)), { n: 1, s: 0.6, speed: 1.2, up: 0.8 });
  });
}
/** lao body của A tới `to`, có ảnh tàn xanh + vệt sóng nhỏ dưới chân */
async function dashTo(c, to, { dur, arc = 0, wake = true } = {}) {
  const { A, art, E, K } = c, from = A.body.position.clone(), T0 = dur ?? c.dashT(0.4), base = A.group.position.clone();
  const off = ghostTrail(A, { every: 0.04, life: 0.26, op: 0.4, color: '#8fd0ff' });
  c.brakeAt(T0); c.sfx.whoosh();
  const SP = c._elS; if (SP) SP.travel((u) => base.clone().add(V().lerpVectors(from, to, ease.in(Math.min(1, u * 1.05)))).add(V(0, A.height * 0.5, 0)), T0);
  let acc = 0;
  await tween(T0, (k, dt) => { const e = ease.in(Math.min(1, k * 1.05)); A.body.position.lerpVectors(from, to, e); A.body.position.y = Math.max(0, from.y * (1 - e) + Math.sin(k * Math.PI) * arc); pose(A, { sx: 1.12, sy: 0.9 });
    if (wake) { acc += dt; if (acc > 0.05) { acc = 0; const w = base.clone().add(A.body.position); art.lick(V(w.x, 0, w.z), { s: 0.75 });
      if (Math.random() < 0.5 * E.k) K.droplets(V(w.x, 0.2, w.z), { n: 1, s: 0.7, speed: 1.6, up: 1.8, dir: c.dir.clone().multiplyScalar(-1) }); } } });
  off();
}
/** KẾT cận chiến cỡ "Vừa": nước nổ toé + vòng giọt toả sát đất + vũng gợn + rung */
function meleeFinish(c, at, g, s = 1) {
  const { art, K } = c;
  art.blast(g, { s: 0.85 * s * c.sz }); art.shock(g, { s: 0.75 * s, n: 14, speed: 5 });
  art.crack(g, { s: 0.75 * s, dur: 1.5 }); K.mist(at, { n: 2, s: 1.1 * s }); art.light(at, 14, 0.25);
  shake(0.3 * s, 0.3);
  if (c._elS) c._elS.impact(at, s);
}
/** CỘT NƯỚC phụt thẳng lên từ g (lưỡi nước dựng đứng + bọt đỉnh + giọt rơi lả tả) */
function column(c, g, { dur = 0.8, H = 3.2, s = 1 } = {}) {
  const { E, K, art } = c;
  art.pillar(g, { dur, s: 0.7 * s, H: H * 0.8 });
  return E.every(0.016 / Math.max(0.5, E.k), dur, (u) => {
    const p = V(g.x + R(-0.3, 0.3) * s, 0.1, g.z + R(-0.25, 0.25) * s), L = R(0.4, 0.55);
    K.wetBlob(p, { group: 'stream', size: [0.7 * s, 1.5 * s], vel: V(R(-0.4, 0.4), H / L * R(0.9, 1.1), R(-0.3, 0.3)), acc: V(0, -3, 0), align: true, rot: 0, life: L, erode: 0.55, sz: (q) => 0.7 + q * 0.7 });
    if (Math.random() < 0.25) K.foamAt(V(g.x, H * R(0.75, 1), g.z), { n: 1, s: 0.9 * s });
    if (Math.random() < 0.2 * E.k) K.droplets(V(g.x, H * 0.8, g.z), { n: 2, s: 0.8, speed: 3, up: 1 });
    art.light(V(g.x, H * 0.5, g.z), 8, 0.05);
  });
}
/** THÁC ĐỔ từ top() xuống chân (lưỡi nước rơi thẳng + bọt + sương ở chân thác) */
function pour(c, top, dur, { w = 0.35, s = 1, speed = 8, rate = 0.018 } = {}) {
  const { E, K } = c;
  return E.every(rate / Math.max(0.5, E.k), dur, () => {
    const t0 = top(), p = t0.clone().add(V(R(-w, w), R(-0.1, 0.1), R(-w, w) * 0.4)), L = Math.max(0.12, t0.y / speed);
    K.wetBlob(p, { group: 'stream', size: [0.6 * s, 1.4 * s], vel: V(0, -speed, 0), align: true, rot: 0, life: L, erode: 0.5, sz: (q) => 0.8 + q * 0.5,
      fn: (pp) => { if (pp.pos.y < 0.08) pp.life = 0; } });
    if (Math.random() < 0.2) K.foamAt(V(p.x, 0.15, p.z), { n: 1, s: 0.8 * s });
    if (Math.random() < 0.08) K.mist(V(p.x, 0.1, p.z), { n: 1, s: 0.9 * s });
    if (Math.random() < 0.1) K.rippleAt(V(p.x, 0, p.z), 0.6 * s);
  });
}
/** 1 khung của BỨC TƯỜNG SÓNG ở front (rộng W, cao H, đi theo d): ngọn sóng cuộn + thân nước + bọt đỉnh */
function waveFrame(c, front, d, side, { W = 1.6, H = 1.6, s = 1, rate = 0.016, acc } = {}) {
  const { E, K } = c, fl = flipOf(c);
  acc.t += acc.dt; const step = rate / Math.max(0.45, E.k);
  while (acc.t > step) { acc.t -= step;
    const s0 = R(-1, 1), hh = H * (1 - 0.35 * s0 * s0), p = front.clone().addScaledVector(side, s0 * W).addScaledVector(d, -Math.abs(s0) * 0.4);
    const r = Math.random();
    if (r < 0.55) K.wetBlob(p.clone().add(V(0, hh * 0.5, 0)), { group: 'wave', size: [1.9 * s * fl, 1.5 * s * hh / H], vel: d.clone().multiplyScalar(R(1, 2)), rot: R(-0.08, 0.08), life: R(0.25, 0.4), erode: 0.6, sz: (q) => Math.min(1, 0.6 + q * 3) });
    else if (r < 0.78) K.wetBlob(p.clone().add(V(0, hh * R(0.8, 1.0), 0)), { group: 'stream', size: [0.45 * s, 0.9 * s], vel: d.clone().multiplyScalar(R(2.5, 4)).add(V(0, R(1.5, 3), 0)), acc: V(0, -9, 0), align: true, rot: 0, life: R(0.3, 0.45), erode: 0.6, fn: (pp) => { if (pp.pos.y < 0.1) pp.life = 0; } });
    else if (r < 0.88) K.wetBlob(p.clone().add(V(0, R(0, hh * 0.4), 0)), { group: 'glob', s: R(0.35, 0.55) * s, vel: d.clone().multiplyScalar(R(2, 3.5)).add(V(0, R(0.5, 1.5), 0)), acc: V(0, -6, 0), drag: 1, life: R(0.3, 0.45), erode: 0.5 });
    else K.foamAt(p.clone().add(V(0, hh * R(0.85, 1.05), 0)), { n: 1, s: 0.9 * s });
  }
  if (Math.random() < 0.3 * E.k) K.droplets(front.clone().add(V(0, H, 0)).addScaledVector(side, R(-W, W)), { n: 1, s: 0.8, speed: 2.5, up: 2, dir: d });
}
/** phủ màu cả màn (Mega) */
function tint(color, alpha, inT, hold, outT, blend = 'multiply') {
  if (typeof document === 'undefined') return;
  const el = document.createElement('div'); el.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:39;background:${color};opacity:0;mix-blend-mode:${blend};transition:opacity ${inT}s ease-in`;
  document.body.appendChild(el); void el.offsetWidth; el.style.opacity = String(alpha);
  setTimeout(() => { el.style.transition = `opacity ${outT}s ease-out`; el.style.opacity = '0'; setTimeout(() => el.remove(), outT * 1000 + 100); }, (inT + hold) * 1000);
}
/** Mega: mép màn hình xanh nước rồi tan */
function edgeGlow() {
  if (typeof document === 'undefined') return;
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:39;opacity:0;background:radial-gradient(ellipse at center, rgba(60,170,255,0) 35%, rgba(40,140,240,0.5) 70%, rgba(10,80,200,0.8) 100%);transition:opacity .25s ease-out';
  document.body.appendChild(el); void el.offsetWidth; el.style.opacity = '1';
  setTimeout(() => { el.style.transition = 'opacity 1.1s ease-in'; el.style.opacity = '0'; setTimeout(() => el.remove(), 1200); }, 600);
}

// ═════════════ VỪA · CẬN — WATERFALL · THÁC ĐỔ ═════════════
export async function waterfall(c, P) {
  const { A, T, r, art, E, K } = c, d = c.dir, S = useEl(c, P);
  const behind = () => { const f = feet(A); return V(f.x, 0, f.z).addScaledVector(d, -0.55).add(V(0, 0, -0.35)); };
  const TOP = 2.6 + A.height;
  // 1) GỒNG: thác nước đổ xuống ngay sau lưng, nước cuộn quanh người, vật hoạ tiết xoay quanh
  if (!c.mini) {
    const T0 = c.TM.charge / c.sp, g = c.gather(() => A.worldCenter(V()), { s: 0.9, pose: false });
    pour(c, () => behind().add(V(0, TOP, 0)), T0 + 0.6, { w: 0.4, s: 1.05 });
    wetAura(c, T0 + 0.6, 0.75); S.gather(() => A.worldCenter(V()), T0);
    await tween(T0, (q) => pose(A, { sx: 1 + 0.12 * q, sy: 1 - 0.12 * q })); await g;
  }
  const dodge = c.dodge(0.8);
  A._moveLock = true;
  // 2) CƯỠI THÁC: vút lên theo dòng thác rồi lao vồng tới địch, dòng nước kéo theo sau
  const up = c.mini ? 0.5 : 1.3;
  if (!c.mini) { const b0 = A.body.position.clone(); await tween(0.32, (k) => { A.body.position.y = b0.y + ease.out(k) * up; pose(A, { sx: 0.9, sy: 1.12 }); if (Math.random() < E.k) K.droplets(feet(A).add(V(0, 0.1, 0)), { n: 1, s: 0.6, speed: 1, up: 0.5 }); }); }
  const to = contactAt(c, 0.05); if (r.miss) to.addScaledVector(c.side, 0.35);
  const D = c.dashT(0.45), from = A.body.position.clone(), base = A.group.position.clone(), off = ghostTrail(A, { every: 0.035, life: 0.3, op: 0.45, color: '#8fd0ff' });
  c.brakeAt(D); c.sfx.whoosh(1.2);
  S.travel((u) => base.clone().add(V().lerpVectors(from, to, u)).add(V(0, A.height * 0.5 + up * (1 - u), 0)), D);
  let acc = 0;
  await tween(D, (k, dt) => { const e = ease.in(k); A.body.position.lerpVectors(from, to, e); A.body.position.y = from.y * (1 - e) + Math.sin(k * Math.PI) * 0.6; pose(A, { sx: 1.15, sy: 0.88 });
    acc += dt; if (acc > 0.03) { acc = 0; const w = A.worldCenter(V()); K.wetBlob(w.clone().addScaledVector(d, -0.3).add(V(R(-0.1, 0.1), R(-0.2, 0.2), 0)), { group: 'glob', s: R(0.45, 0.7), vel: d.clone().multiplyScalar(-1.5).add(V(0, 0.5, 0)), acc: V(0, -9, 0), life: 0.45, erode: 0.6, sz: (q) => 1 - q * 0.5, fn: (p) => { if (p.pos.y < 0.1) p.life = 0; } });
      if (Math.random() < 0.6 * E.k) K.droplets(w, { n: 1, s: 0.7, speed: 1.2, up: 0.6 }); } });
  off();
  // 3) THÁC ĐỔ ẬP: cả khối thác trút thẳng xuống đầu địch → khựng → toé vương miện lớn
  const at = c.at(), g = c.ground(), H0 = T.height + 2.4;
  c.sfx.stream(0.6);
  pour(c, () => V(g.x, H0, g.z), c.mini ? 0.25 : 0.45, { w: Math.max(0.35, T.width * 0.4), s: 1.25, speed: 11, rate: 0.01 });
  await wait(0.18);
  if (!c.mini && !r.miss) { T._moveLock = true; tween(0.3, (k) => { T.body.position.y = -0.12 * Math.sin(k * Math.PI); pose(T, { sx: 1 + 0.15 * Math.sin(k * Math.PI), sy: 1 - 0.18 * Math.sin(k * Math.PI) }); }).then(() => { T.body.position.y = 0; unpose(T); T._moveLock = false; }); }
  await c.hit({ strong: true, final: true, at });
  K.crownAt(g, { s: 1.6 * c.sz, life: 0.6 }); K.droplets(V(g.x, 0.4, g.z), { n: 16, s: 1, speed: 4.5, up: 3.5 });
  art.boom(at, { s: 1.1 * c.sz, kind: 'round' });
  meleeFinish(c, at, g, 1);
  if (r.finish === 'geyser' && !c.mini) { await wait(0.15); column(c, g, { dur: 0.6, H: 2.8, s: 0.9 }); }
  if (r.rare === 'rainbow' && !c.mini) K.mist(V(g.x, 1.2, g.z), { n: 5, s: 1.6, spread: 1.2 });
  c.status();
  // 4) HẬU CHẤN: vũng nước loang, giọt rơi lách tách
  if (!c.mini) { art.ground(g, { r: 1.2, n: 6, dur: 2.0, s: 0.6 }); S.after(g); }
  await wait(0.3);
  await home(A, 0.42, 0.5); A._moveLock = false;
  if (dodge) await dodge;
  await c.after();
}

// ═════════════ VỪA · CẬN — AQUA TAIL · ĐUÔI NƯỚC ═════════════
export async function aquaTail(c, P) {
  const { A, T, r, art, E, K } = c, d = c.dir, side = c.side, n = c.mini ? 1 : r.whips, S = useEl(c, P), sg = r.dirn || 1;
  // 1) GỒNG: nước xoáy vòng quanh thân (như cuộn quanh đuôi), vòng nước to dần
  if (!c.mini) {
    const T0 = c.TM.charge / c.sp, g = c.gather(() => A.worldCenter(V()), { s: 0.8, pose: false });
    wetAura(c, T0 + 0.3, 0.9); S.gather(() => A.worldCenter(V()), T0);
    let acc = 0;
    await tween(T0, (q, dt) => { pose(A, { spin: ease.inOut(q) * Math.PI * 0.5 * sg }); acc += dt;
      if (acc > 0.03 / Math.max(0.5, E.k)) { acc = 0; const ph = R(0, 6.28), rad = 0.5 + 0.5 * q, y = A.height * 0.3;
        K.wetBlob(feet(A).add(V(0, y, 0)), { group: Math.random() < 0.4 ? 'wslash' : 'glob', size: [0.5, 0.5], life: 0.35, align: true, rot: Math.PI / 2, erode: 0.5, sz: (qq) => Math.min(1, qq * 6) * (1 - qq * 0.4),
          fn: (p, dt2, qq) => { const a = ph + qq * 7 * sg, f = feet(A), np = V(f.x + Math.cos(a) * rad, y + qq * 0.2, f.z + Math.sin(a) * rad * 0.6); p.vel.subVectors(np, p.pos).divideScalar(Math.max(dt2, 1e-3)); p.pos.copy(np); } }); } });
    unpose(A); await g;
  }
  const dodge = c.dodge(0.6);
  A._moveLock = true;
  const to = contactAt(c, 0.25); if (r.miss) to.addScaledVector(side, 0.35);
  await dashTo(c, to, { arc: r.approach === 'leap' ? 0.7 : 0, wake: !c.mini });
  // 2) XOAY QUẤT: mỗi vòng xoay người, 1 vòng cung nước quét ngang qua địch (giọt văng theo tiếp tuyến)
  const C = () => A.worldCenter(V()), Rr = Math.max(0.9, V().subVectors(c.at(), C()).setY(0).length() + 0.2);
  for (let i = 0; i < n; i++) {
    const last = i === n - 1, a0 = -Math.PI * 0.6 * sg, a1 = Math.PI * 0.6 * sg, D = (last ? 0.3 : 0.24) / c.sp;
    let acc = 0, hitDone = false; c.sfx.whoosh(last ? 1.3 : 1);
    await tween(D, (k, dt) => { pose(A, { spin: k * Math.PI * 2 * sg, sx: 1.1, sy: 0.92 });
      const a = a0 + (a1 - a0) * ease.inOut(k), o = C(), p = o.clone().addScaledVector(d, Math.cos(a) * Rr).addScaledVector(side, Math.sin(a) * Rr * 0.9).add(V(0, -0.1 + Math.sin(k * Math.PI) * 0.15, 0));
      const tan = V().addScaledVector(d, -Math.sin(a)).addScaledVector(side, Math.cos(a) * 0.9).multiplyScalar(sg);
      acc += dt; const st = 0.008 / Math.max(0.5, E.k);
      while (acc > st) { acc -= st;
        K.wetBlob(p.clone().add(V(R(-0.1, 0.1), R(-0.15, 0.15), 0)), { group: Math.random() < 0.5 ? 'wslash' : 'glob', size: [0.75 * (last ? 1.25 : 1), 0.75 * (last ? 1.25 : 1)], vel: tan.clone().multiplyScalar(R(1, 2.5)), align: true, rot: Math.PI / 2, life: R(0.22, 0.32), erode: 0.6, sz: (q) => 1 - q * 0.3 }); }
      if (Math.random() < 0.5 * E.k) K.droplets(p, { n: 1, s: 0.7, speed: 3, up: 1.5, dir: tan });
      if (!hitDone && k > 0.5) { hitDone = true; c.hit({ strong: last, final: last, frac: 1 / n, at: c.at() });
        if (!last) { S.EL.burst(c.at(), { n: 4, s: 0.65, speed: 2.6 }); art.boom(c.at(), { s: 0.6, kind: 'small' }); } } });
  }
  unpose(A);
  // 3) KẾT: VÒNG NƯỚC TOÉ ra quanh địch + địch văng ngang (rồi trượt về)
  const at = c.at(), g = c.ground();
  for (let i = 0; i < 18; i++) { const an = (i / 18) * Math.PI * 2; K.droplets(V(g.x, 0.5, g.z), { n: 1, s: 0.9, speed: 5, up: 2, dir: V(Math.cos(an), 0, Math.sin(an)) }); }
  K.rippleAt(g, 1.4); E.wait(0.12).then(() => K.rippleAt(g, 2.2, 1));
  art.boom(at, { s: 1.0 * c.sz, kind: 'cone', dir: side.clone().multiplyScalar(sg) });
  meleeFinish(c, at, g, 1);
  if (!r.miss && !c.mini) { T._moveLock = true; const sv = side.clone().multiplyScalar(sg * 0.7);
    await tween(0.22, (k) => { T.body.position.copy(sv).multiplyScalar(ease.out(k)); T.body.position.y = Math.sin(k * Math.PI) * 0.25; if (Math.random() < E.k) art.lick(c.ground(), { s: 0.6 }); });
    tween(0.4, (k) => { T.body.position.copy(sv).multiplyScalar(1 - ease.inOut(k)); }).then(() => { T.body.position.set(0, 0, 0); T._moveLock = false; }); }
  c.status();
  if (!c.mini) { art.ground(g, { r: 1.1, n: 5, dur: 1.8, s: 0.55 }); S.after(g); }
  await wait(0.3);
  await home(A, 0.4, 0.4); A._moveLock = false;
  if (dodge) await dodge;
  await c.after();
}

// ═════════════ VỪA · XA — BUBBLE BEAM · TIA BONG BÓNG ═════════════
/** 1 bong bóng bay a→b (lượn sóng) trong L giây; tới nơi VỠ (giọt + bọt) rồi gọi onPop */
function flyBubble(c, a, b, L, { s = 0.5, wob = 0.3, ph = 0, onPop = null } = {}) {
  const { E, K } = c, side = c.side;
  const fn = (p, dt, q) => { p.pos.lerpVectors(a, b, q).addScaledVector(side, Math.sin(q * 7 + ph) * wob * (1 - q)).add(V(0, Math.sin(q * 5 + ph) * wob * 0.6, 0)); p.vel.set(0, 0, 0);
    if (q > 0.97 && p._lead && !p._pop) { p._pop = 1; K.droplets(b, { n: 3, s: 0.5, speed: 2, up: 1, land: false }); if (Math.random() < 0.5) K.foamAt(b, { n: 1, s: 0.6 }); onPop && onPop(); } };
  const base = { cell: 'bubble', pos: a.clone(), s, sz: (q) => Math.min(1, 0.3 + q * 6), life: L, erode: 0, fn };
  const lead = E.spawn({ ...base, layer: 'deep', heat: Math.random() < 0.3 ? 2.4 : 1.85, dens: 1.0 }); if (lead) lead._lead = true;
  E.spawn({ ...base, heat: 1.35, occ: 0.05, dens: 1.0 });
}
export async function bubbleBeam(c, P) {
  const { A, T, r, art, E, K } = c, d = c.dir, S = useEl(c, P);
  const dodge = c.dodge(0.8);
  const mouth = () => { const p = c.from(); p.y = A.group.position.y + A.body.position.y + A.height * 0.6; return p.addScaledVector(d, 0.15); };
  // 1) GỒNG: bong bóng nhỏ tụ về miệng
  if (!c.mini) {
    const T0 = c.TM.charge / c.sp, g = c.gather(mouth, { s: 0.55, pose: false }); S.gather(mouth, T0);
    E.every(0.06, T0 * 0.85, () => { const m = mouth(), a = R(0, 6.28), st = m.clone().add(V(Math.cos(a) * 1.0, Math.sin(a) * 0.7, R(-0.2, 0.2))); flyBubble(c, st, m, 0.4, { s: R(0.2, 0.32), wob: 0.1 }); });
    await tween(T0, (k) => pose(A, { sx: 0.95 - 0.04 * k, sy: 1.06 + 0.05 * k })); await g;
  }
  pose(A, { sx: 1.1, sy: 0.93 });
  // 2) BẮN: chuỗi bong bóng nối nhau bay lượn tới (đội hình theo ô)
  const aim = c.at(); if (r.miss) aim.addScaledVector(d, 1.6).addScaledVector(c.side, 0.7);
  const nB = c.mini ? 6 : r.n, gap = (c.mini ? 0.05 : 0.06) / c.sp, L = c.travel(0.5) * 0.9;
  c.brakeAt(gap * nB + L); c.sfx.stream(gap * nB + L);
  if (!c.mini) S.EL.stream(mouth, () => aim.clone(), gap * nB, { rate: 9, s: 0.7, spread: 0.2 });
  let popped = 0;
  for (let i = 0; i < nB; i++) {
    const ph = r.pattern === 'spiral' ? i * 0.9 : R(0, 6.28), wob = r.pattern === 'spiral' ? 0.45 : R(0.15, 0.35);
    flyBubble(c, mouth(), aim.clone().add(V(R(-0.15, 0.15), R(-0.2, 0.25), 0)), L, { s: R(0.42, 0.62) * c.sz, wob, ph,
      onPop: () => { popped++; if (popped % 3 === 0) c.hit({ frac: 0.1, final: false, stop: false }); } });
    if (i % 2 === 0) pose(A, { sx: 1.13, sy: 0.9 }); else pose(A, { sx: 1.08, sy: 0.95 });
    await wait(gap);
  }
  await wait(L * 0.9);
  // 3) KẾT: 5 bong bóng TO bao quanh địch vỡ liên tiếp → khựng → nổ nước
  const pops = c.mini ? 2 : 5;
  for (let i = 0; i < pops; i++) {
    const p = c.at().add(V(R(-0.35, 0.35) * T.width, R(-0.2, 0.4) * T.height, 0)), big = R(0.6, 0.85) * c.sz;
    E.spawn({ layer: 'deep', cell: 'el_bubble', pos: p, s: big, sz: (q) => Math.min(1.2, 0.5 + q * 3), life: 0.14, heat: 1.85, dens: 1, erode: 0 });
    E.spawn({ cell: 'el_bubble', pos: p, s: big, sz: (q) => Math.min(1.2, 0.5 + q * 3), life: 0.14, heat: 1.35, occ: 0.05, dens: 1, erode: 0 });
    await wait(0.12); K.droplets(p, { n: 5, s: 0.6, speed: 2.8, up: 1.6 }); K.foamAt(p, { n: 1, s: 0.8 }); c.sfx.tap && c.sfx.tap();
  }
  await c.hit({ strong: true, frac: 0.4, at: aim.clone() });
  const g = c.ground();
  art.boom(aim, { s: 0.85 * c.sz, kind: 'round' }); K.crownAt(g, { s: 1.1 });
  S.impact(aim, 1);
  if (r.rare === 'cage' && !c.mini) for (let i = 0; i < 8; i++) { const an = (i / 8) * Math.PI * 2; flyBubble(c, V(g.x + Math.cos(an) * 1.3, 0.3, g.z + Math.sin(an) * 1.0), V(g.x, 1.0, g.z), 0.6, { s: 0.45, wob: 0.2 }); }
  c.status();
  // 4) HẬU CHẤN: bong bóng nhỏ nổi lên quanh chân địch
  if (!c.mini) { K.bubbles(V(g.x, 0.3, g.z), { n: 6, s: 0.6, spread: 0.7 }); art.ground(g, { r: 1.0, n: 4, dur: 1.6, s: 0.5 }); S.after(g); }
  unpose(A); await home(A, 0.3, 0);
  if (dodge) await dodge;
  await c.after();
}

// ═════════════ VỪA · XA — WATER PULSE · SÓNG NƯỚC ═════════════
/** vòng gợn dựng đứng (quay mặt về camera) nở ra từ p */
const ringPulse = (c, p, { s = 1, life = 0.5, dens = 0.9 } = {}) => c.E.spawn({ cell: 'ripple', pos: p.clone(), s, sz: (u) => 0.35 + u * 1.4, life, heat: 1.15, occ: 0, dens, erode: 0, fn: (pp, dt, q) => { pp.dens = dens * (1 - q); } });
export async function waterPulse(c, P) {
  const { A, T, r, art, E, K } = c, d = c.dir, S = useEl(c, P);
  const dodge = c.dodge(0.9);
  const front = () => c.from().addScaledVector(d, 0.6).add(V(0, 0.15, 0));
  const SZ = (c.mini ? 0.6 : 0.85) * c.sz * (r.size || 1);
  // 1) GỒNG: cầu nước GỢN VÒNG lớn dần trước mặt, cứ mỗi nhịp 1 vòng gợn nở ra
  let pos = front(), grow = 0.3;
  const keep = (p) => p.pos.copy(pos);
  const T0 = c.mini ? 0.3 : c.TM.charge / c.sp;
  for (const [cell, k] of [['glob', 1], ['el_orb', 0.85]]) K.wetBlob(pos.clone(), { group: cell, s: SZ * k, life: T0 + 0.05, spin: 1.2, erode: 0, sz: () => grow, fn: keep });
  if (!c.mini) { S.gather(() => pos, T0); c.sfx.charge(T0); }
  let tk = 0;
  await tween(T0, (k, dt) => { pos = front(); grow = 0.3 + 0.7 * ease.out(k); pose(A, { sx: 0.95, sy: 1.05 }); tk += dt; if (tk > 0.22) { tk = 0; ringPulse(c, pos, { s: SZ * 1.4 * grow, life: 0.45 }); } });
  unpose(A);
  // 2) BAY: cầu nước bay tới, vòng gợn toả ra dọc đường bay
  const aim = c.at(); if (r.miss) aim.addScaledVector(d, 1.6).addScaledVector(c.side, 0.8);
  const a0 = pos.clone(), m = V().lerpVectors(a0, aim, 0.5).add(V(0, r.arc === 'lob' ? 1.1 : 0.25, 0)), fly = c.travel(0.55) * (c.mini ? 0.75 : 1);
  const path = (u) => lerpQ(a0, m, aim, u);
  c.brakeAt(fly); c.sfx.whoosh(1.1);
  let tk2 = 0;
  E.tween(fly, (u, dt) => { tk2 += dt; if (tk2 > 0.09) { tk2 = 0; ringPulse(c, path(u), { s: SZ * 1.3, life: 0.35, dens: 0.7 }); } });
  S.travel(path, fly);
  await art.ball(path, { s: SZ * 1.15, dur: fly, tail: 6 });
  // 3) CHẠM: khựng → cầu vỡ thành VÒNG SÓNG TOẢ RỘNG (vòng đứng + 3 vòng gợn trên đất) → địch CHOÁNG
  const at = c.at(), g = c.ground();
  await c.hit({ strong: true, frac: 1, at });
  art.boom(at, { s: 0.95 * c.sz, kind: 'round' });
  for (let i = 0; i < (r.finish === 'double' ? 2 : 1); i++) E.wait(i * 0.2).then(() => { ringPulse(c, at, { s: 3.0 * c.sz, life: 0.6, dens: 1 }); for (let j = 0; j < 3; j++) E.wait(j * 0.1).then(() => K.rippleAt(g, (1.2 + j * 0.9) * c.sz, 0.9)); });
  for (let i = 0; i < 16; i++) { const an = (i / 16) * Math.PI * 2; K.droplets(V(g.x, 0.6, g.z), { n: 1, s: 0.8, speed: 4.5, up: 1.5, dir: V(Math.cos(an), 0, Math.sin(an)) }); }
  K.crownAt(g, { s: 1.2 });
  S.impact(at, 1);
  c.status();
  // CHOÁNG: địch lắc lư, 3 bong bóng nhỏ bay vòng trên đầu
  if (!r.miss && !c.mini) {
    T._moveLock = true; const top = () => T.worldTop(V()).add(V(0, 0.25, 0));
    for (let i = 0; i < 3; i++) { const ph = (i / 3) * Math.PI * 2;
      for (const L of ['deep', 'fire']) E.spawn({ layer: L, cell: 'bubble', pos: top(), s: 0.3, life: 1.2, heat: L === 'deep' ? 1.85 : 1.35, dens: 1, occ: 0.05, erode: 0,
        fn: (p, dt, q) => { const a = ph + q * 12, t = top(); p.pos.set(t.x + Math.cos(a) * 0.4, t.y + Math.sin(q * 20) * 0.04, t.z + Math.sin(a) * 0.25); p.vel.set(0, 0, 0); } }); }
    await tween(1.1, (k) => { if (T.sprite && T.sprite.material) T.sprite.material.rotation = Math.sin(k * 30) * 0.16 * (1 - k); });
    if (T.sprite && T.sprite.material) T.sprite.material.rotation = 0; T._moveLock = false;
  }
  // 4) HẬU CHẤN
  if (!c.mini) { art.ground(g, { r: 1.2, n: 5, dur: 1.6, s: 0.55 }); S.after(g); }
  if (dodge) await dodge;
  await c.after();
}

// ═════════════ NẶNG · CẬN — WAVE CRASH · SÓNG ĐẬP ═════════════
// NHỊP = LIÊN HOÀN: sóng xô tới đập 2 đợt nhỏ (đập – rút – đập) rồi đợt 3 dựng cao ĐỔ ẬP.
// TẦM theo chiêu Vừa: Vừa cận → con TỰ CƯỠI đầu sóng; Vừa xa → con đứng sau chỉ huy, BÓNG KHỔNG LỒ cưỡi sóng thay (máy yếu: sóng không người cưỡi).
export async function waveCrash(c, P) {
  const { A, T, r, art, E, K } = c, d = c.dir, side = c.side, S = useEl(c, P), EL = S.EL;
  const reach = reachOf(P, r.seed);
  const dodge = c.dodge(2.0);
  const G = c.mini || E.k < 0.6 ? null : makeProp('giant', { type: c.type, size: reach === 'ranged' ? 2.1 : 1.8, unit: A }).emitter(emitWater(c, 0.7), 24).aim(d);
  const ghost = reach === 'ranged' && !!G, self = reach === 'melee' || c.mini;
  const g0 = c.ground(A).addScaledVector(d, 0.3);
  // 1) GỒNG: sóng dâng lên dưới chân NHẤC con lên, bóng khổng lồ hiện sau lưng, vật hoạ tiết xoay quanh
  const acc = { t: 0, dt: 0 };
  if (!c.mini) {
    const T0 = c.TM.charge / c.sp, g = c.gather(() => A.worldCenter(V()), { s: 1.0, pose: false });
    wetAura(c, T0 + 0.2, 0.85); S.gather(() => A.worldCenter(V()), T0); if (G) G.form(T0 * 0.8);
    A._moveLock = true; c.sfx.rumble(T0);
    const b0 = A.body.position.clone();
    await tween(T0, (q, dt) => { acc.dt = dt; const f = feet(A); waveFrame(c, V(f.x, 0, f.z).addScaledVector(d, -0.25), d, side, { W: 0.7 + 0.5 * q, H: 0.4 + 0.9 * q, s: 0.75, rate: 0.03, acc });
      if (self) A.body.position.y = b0.y + ease.out(q) * 0.6; pose(A, { sx: 1 + 0.12 * q, sy: 1 - 0.1 * q }); });
    await g; if (G) await tween(0.18, (k) => { G.lean = 0.35 * k; });
  }
  A._moveLock = true;
  // 2) CƯỠI SÓNG: đi → rút → đi (3 lượt), sóng cao dần
  const Tw = c.at(); if (r.miss) Tw.addScaledVector(side, 0.7);
  const gT = V(Tw.x, 0, Tw.z), stopG = gT.clone().addScaledVector(d, -Math.max(0.55, T.width * 0.45));
  const backG = stopG.clone().addScaledVector(d, -1.0);
  const legs = c.mini ? [[g0, stopG]] : [[g0, stopG], [stopG, backG], [backG, stopG]];
  const durs = legs.map((_, i) => (i === 0 ? c.dashT(0.55) : 0.34) / c.sp), total = durs.reduce((a, b) => a + b, 0);
  const W0 = A.worldCenter(V()), front = g0.clone();
  const off = self ? ghostTrail(A, { every: 0.04, life: 0.3, op: 0.45, color: '#8fd0ff' }) : null;
  if (!self) pose(A, { sx: 1.06, sy: 0.95 });
  c.sfx.stream(total + 0.4);
  EL.shed(() => front.clone().add(V(0, 1.3, 0)), total, { rate: 14, s: 0.8, back: d.clone().multiplyScalar(-1) });
  for (let i = 0; i < legs.length; i++) {
    const [a, b] = legs[i], last = i === legs.length - 1, D = durs[i], Hh = 1.2 + 0.35 * i;
    if (last) { c.stretch(Math.min(1, 0.36 / c.TM.dash)); c.brakeAt(D); }
    await tween(D, (k, dt) => { front.lerpVectors(a, b, i === 1 ? ease.out(k) : ease.inOut(k)); acc.dt = dt;
      waveFrame(c, front, d, side, { W: 1.3, H: i === 1 ? Hh * (1 - 0.3 * k) : Hh, s: 1, acc });
      if (self) { placeAt(A, front.clone().addScaledVector(d, -0.3).add(V(0, 0.25 + Hh * 0.45 + Math.sin(k * 20) * 0.03, 0))); pose(A, { sx: 1.2, sy: 0.86 }); }
      if (ghost) G.shift = (G.shift || V()).copy(front).sub(V(W0.x, 0, W0.z));
      art.light(front.clone().add(V(0, 1, 0)), 8, 0.05); });
    if (!last && i === 0 && !r.miss) { c.hit({ frac: 0.2, final: false, at: Tw.clone() }); EL.burst(Tw, { n: 6, s: 0.8, speed: 3 }); K.crownAt(gT, { s: 1.1 }); art.boom(Tw, { s: 0.65, kind: 'small' }); shake(0.2, 0.2); }
  }
  c.stretch(1); if (off) off();
  // 3) ĐỢT CUỐI: sóng DỰNG CAO rồi ĐỔ ẬP lên địch → khựng → bọt trắng khắp nơi
  const fl = flipOf(c);
  await tween(0.22, (k, dt) => { acc.dt = dt; waveFrame(c, front, d, side, { W: 1.3, H: 1.9 + 0.8 * k, s: 1.15, acc });
    if (self) placeAt(A, front.clone().addScaledVector(d, -0.25).add(V(0, 0.8 + 0.5 * k, 0))); });
  for (let j = 0; j < 10; j++) { const p = V(gT.x, 2.6, gT.z).addScaledVector(side, R(-1, 1) * 1.1);
    K.wetBlob(p, { group: 'wave', size: [1.7 * fl, 1.5], vel: V(0, -6, 0).addScaledVector(d, 1.5), acc: V(0, -6, 0), rot: R(-0.4, -0.1) * fl, life: 0.35, erode: 0.6 }); }
  await wait(0.12);
  if (self) pose(A, { sx: 1.4, sy: 0.7 });
  const at = c.at();
  await c.hit({ strong: true, at, frac: c.mini ? 1 : 0.6 });
  const g = c.ground();
  art.blast(g, { s: 1.15 * c.sz }); art.boom(at, { s: 1.1 * c.sz, kind: 'cone', dir: d });
  art.crack(g, { s: 1.0 * c.sz, dur: 2.0 }); art.shock(g, { s: 1, n: 18, speed: 6 });
  for (let i = 0; i < 9; i++) { const an = R(0, 6.28), rr = R(0.4, 1.8); K.foamAt(V(g.x + Math.cos(an) * rr, R(0.2, 1.2), g.z + Math.sin(an) * rr * 0.7), { n: 2, s: 1.1 }); }
  K.mist(at, { n: 4, s: 1.4, spread: 0.9 });
  shake(0.45, 0.4);
  S.impact(at, 1);
  c.status();
  // 4) KẾT: nước rút, con trượt về theo dòng rút (tự cưỡi) / bóng khổng lồ tan thành nước
  if (G) { if (self) G.fade(0.3); else { G.fade(0.4); } }
  if (self) {
    const back = A.body.position.clone(), bw = A.group.position.clone();
    let la = 0;
    await tween(0.5, (k, dt) => { A.body.position.lerpVectors(back, V(0, 0, 0), ease.out(k)); A.body.position.y = back.y * (1 - ease.out(k)) + Math.sin(k * Math.PI) * 0.3;
      la += dt; if (la > 0.05) { la = 0; const w = bw.clone().add(A.body.position); art.lick(V(w.x, 0, w.z), { s: 0.8 }); } });
    A.body.position.set(0, 0, 0); pose(A, { sx: 1.2, sy: 0.84 }); dust(feet(A), 6);
    await wait(0.12);
  } else await wait(0.3);
  unpose(A); A._moveLock = false;
  if (!c.mini) { art.ground(g, { r: 1.4, n: 6, dur: 2.2, s: 0.6 }); S.after(g); }
  if (dodge) await dodge;
  await c.after(0.7);
}

// ═════════════ NẶNG · XA — HYDRO PUMP · VÒI RỒNG NƯỚC ═════════════
// NHỊP = 1 ĐÒN dồn sức. TẦM theo chiêu Vừa: Vừa xa → đứng xa bắn; Vừa cận → lao sát mặt địch rồi mới bắn (bật ngược ra vì sức nước).
export async function hydroPump(c, P) {
  const { A, T, r, art, E, K } = c, d = c.dir, side = c.side, S = useEl(c, P), EL = S.EL;
  const reach = reachOf(P, r.seed), carry = reach === 'melee' && !c.mini;
  const dodge = c.dodge(1.4);
  const noz = (sg) => () => c.from().addScaledVector(d, 0.35).addScaledVector(side, 0.32 * sg).add(V(0, 0.05, 0));
  const N1 = noz(1), N2 = noz(-1);
  /** xoáy nén ở miệng vòi: lưỡi nước xoay tròn khép vào */
  const swirl = (N, dur) => E.every(0.03 / Math.max(0.5, E.k), dur, (u) => { const ph = R(0, 6.28), rad = 0.42 * (1 - 0.5 * u);
    K.wetBlob(N(), { group: Math.random() < 0.35 ? 'wslash' : 'glob', size: [0.36, 0.36], life: 0.3, align: true, rot: Math.PI / 2, erode: 0.5, sz: (q) => Math.min(1, q * 6),
      fn: (p, dt, q) => { const a = ph + q * 10, n = N(), rr = rad * (1 - q * 0.7); const np = n.clone().addScaledVector(E.camR || V(1, 0, 0), Math.cos(a) * rr).addScaledVector(E.camU || V(0, 1, 0), Math.sin(a) * rr);
        p.vel.subVectors(np, p.pos).divideScalar(Math.max(dt, 1e-3)); p.pos.copy(np); } }); });
  // 1) GỒNG: 2 vòi nước nén xoáy hai bên, cả người RUNG lên
  if (!c.mini) {
    const T0 = c.TM.charge / c.sp, g = c.gather(() => c.from().addScaledVector(d, 0.35), { s: 0.9, pose: false });
    swirl(N1, T0); swirl(N2, T0); S.gather(() => c.from(), T0); c.sfx.charge(T0);
    await tween(T0, (q) => { pose(A, { sx: 1 + 0.06 * q + Math.sin(q * 70) * 0.04 * q, sy: 1 - 0.06 * q }); A.body.position.x = Math.sin(q * 90) * 0.025 * q; });
    A.body.position.x = 0; await g;
  }
  // 1b) TẦM cận: lao sát mặt địch (2 vòi xoáy theo)
  if (carry) {
    A._moveLock = true; dust(feet(A), 10); swirl(N1, c.dashT(0.45)); swirl(N2, c.dashT(0.45));
    const to = contactAt(c, 0.55); if (r.miss) to.addScaledVector(side, 0.5);
    await dashTo(c, to, { dur: c.dashT(0.45) });
  }
  // 2) BẮN 2 DÒNG NƯỚC MẠNH: địch bị ĐẨY TRƯỢT xa trên mặt đất
  const dur = (c.mini ? 0.5 : 1.05) / c.sp, push = c.mini ? 0.3 : (r.push || 1.1) * (carry ? 1.1 : 1);
  const tgt = c.at(); if (r.miss) tgt.addScaledVector(d, 1.6).addScaledVector(side, 0.8);
  const t1 = tgt.clone().addScaledVector(side, 0.3).add(V(0, 0.12, 0)), t2 = tgt.clone().addScaledVector(side, -0.3).add(V(0, -0.12, 0));
  const a1 = N1(), a2 = N2();
  pose(A, { sx: 1.15, sy: 0.9 });
  c.brakeAt(dur * 0.85); c.sfx.stream(dur); shake(0.15, dur);
  K.jet(a1, t1, { dur, s: 0.85 * c.sz, spread: 0.3, core: 0.35 }); K.jet(a2, t2, { dur, s: 0.85 * c.sz, spread: 0.3, core: 0.35 });
  if (!c.mini) EL.stream(() => a1.clone().lerp(a2, 0.5), () => t1.clone().lerp(t2, 0.5), dur * 0.85, { rate: 14, s: 0.8, spread: 0.2 });
  if (!r.miss) T._moveLock = true;
  let tick = 0, la = 0;
  await E.tween(dur, (u, dt) => {
    if (!r.miss && u > 0.15) { const k = ease.out((u - 0.15) / 0.85); T.body.position.copy(d).multiplyScalar(push * k); T.body.position.y = 0; pose(T, { sx: 0.9, sy: 1.08 }); }
    const w = c.at(); t1.copy(w).addScaledVector(side, 0.3).add(V(0, 0.12, 0)); t2.copy(w).addScaledVector(side, -0.3).add(V(0, -0.12, 0));
    if (carry) A.body.position.addScaledVector(d, -dt * 0.6);   // bật ngược vì sức nước
    la += dt; if (la > 0.05) { la = 0; const gw = c.ground(); art.lick(gw, { s: 0.8 }); if (Math.random() < E.k) K.foamAt(V(gw.x, 0.2, gw.z), { n: 1, s: 0.8 }); }
    tick += dt; if (tick > 0.25 && u < 0.85) { tick = 0; c.hit({ frac: 0.12, final: false, stop: false }); }
  });
  // 3) KẾT: khựng → nổ nước lớn sau lưng địch + VẬT KHỔNG LỒ
  const at = c.at();
  await c.hit({ strong: true, frac: 0.5, at });
  const g = c.ground();
  art.boom(at, { s: 1.2 * c.sz, kind: 'cone', dir: d }); art.blast(g, { s: 1.0 * c.sz });
  K.crownAt(g, { s: 1.5 }); art.shock(g, { s: 0.9, n: 14, speed: 5 });
  S.impact(at, 1);
  c.status();
  unpose(T);
  // vệt nước dọc đường trượt
  if (!c.mini && !r.miss) { const g0 = V(T.group.position.x, 0, T.group.position.z); for (let i = 0; i <= 3; i++) K.puddleAt(V().lerpVectors(g0, g, i / 3), { s: 0.45, life: 2.2, delay: i * 0.05 }); }
  // 4) HẬU CHẤN: địch trượt về chỗ cũ, nước loang
  if (!r.miss) await tween(0.45, (k) => { T.body.position.copy(d).multiplyScalar(push * (1 - ease.inOut(k))); });
  T.body.position.set(0, 0, 0); T._moveLock = false;
  if (carry) { await home(A, 0.35, 0.3); A._moveLock = false; } else { unpose(A); await home(A, 0.3, 0); }
  if (!c.mini) { art.ground(g, { r: 1.2, n: 5, dur: 2.2, s: 0.6 }); S.after(g); }
  if (dodge) await dodge;
  await c.after(1.0);
}

// ═════════════ MEGA — HYDRO VORTEX · XOÁY THUỶ TRIỀU ═════════════
/** HÌNH DÁNG (từ chiêu Vừa đã chọn) → chi tiết góp vào lúc xoáy cuốn địch */
const SHAPE_TO_MED = { cone: 'fall', pincer: 'tail', line: 'bubble', ring: 'pulse' };
function medSpice(c, med, g) {
  const { E, K } = c, at = c.at();
  if (med === 'fall') pour(c, () => V(g.x, 4.5, g.z), 0.5, { w: 0.6, s: 1.3, speed: 11, rate: 0.012 });                 // Thác Đổ: thác trút từ trời vào tâm xoáy
  else if (med === 'tail') { for (let i = 0; i < 2; i++) E.wait(i * 0.22).then(() => { for (let j = 0; j < 14; j++) { const an = (j / 14) * Math.PI * 2;   // Đuôi Nước: 2 vòng nước quất quanh
    K.wetBlob(V(g.x + Math.cos(an) * 1.5, 0.9 + i * 0.4, g.z + Math.sin(an) * 1.1), { group: 'wslash', size: [1.1, 0.8], vel: V(-Math.sin(an) * 3, 0, Math.cos(an) * 2.2), align: true, rot: 0, life: 0.3, erode: 0.6 }); } }); }
  else if (med === 'bubble') for (let i = 0; i < 10; i++) E.wait(i * 0.04).then(() => flyBubble(c, c.from(), at.clone().add(V(R(-0.3, 0.3), R(-0.2, 0.4), 0)), 0.45, { s: 0.45, wob: 0.35, ph: i }));   // Tia Bong Bóng
  else for (let i = 0; i < 3; i++) E.wait(i * 0.15).then(() => { ringPulse(c, at, { s: 2.6, life: 0.5 }); K.rippleAt(g, 1.6 + i * 0.8, 0.9); });   // Sóng Nước: vòng gợn dội vào tâm
}
export async function hydroVortex(c, P) {
  const { A, T, r, art, E, K } = c, d = c.dir, side = c.side, parts = P.parts || {};
  const S = useEl(c, P), EL = S.EL;
  const reach = reachOf(P, r.seed), rhythm = rhythmOf(P, r.seed), selfRide = reach === 'melee';
  const med = parts[2] ? SHAPE_TO_MED[parts[2].R.shapeTag] || 'pulse' : ['fall', 'tail', 'bubble', 'pulse'][r.seed % 4];
  const dodge = c.dodge(3.2);
  const gT = c.ground(T), gA = c.ground(A), mid = V().lerpVectors(gA, gT, 0.5);
  // 1) GỒNG (dài): SÂN HOÁ NƯỚC — vũng nước loang khắp sân, mưa gợn lấm tấm, trời xanh thẫm; bóng khổng lồ sau lưng; con bay lên tụ nước
  tint('#2f6fd0', 0.3, 0.6, 4.6, 1.2);
  const T0 = c.TM.charge / c.sp, LIFE = T0 + 5.5;
  for (let i = 0; i < 7; i++) { const p = V().lerpVectors(gA, gT, (i - 1) / 4).addScaledVector(side, R(-1.2, 1.2)); K.puddleAt(p, { s: R(1.2, 1.7), life: LIFE, delay: i * 0.12 }); }
  E.every(0.07, LIFE - 0.5, () => K.rippleAt(mid.clone().addScaledVector(d, R(-3, 3)).addScaledVector(side, R(-2.2, 2.2)), R(0.4, 0.8)));
  const G = E.k >= 0.6 ? makeProp('giant', { type: c.type, size: 2.2, unit: A }).aim(d).emitter(emitWater(c, 0.85), 30) : null;
  A._moveLock = true;
  const coreP = () => A.worldTop(V()).add(V(0, 0.5, 0)).addScaledVector(d, 0.3);
  const gat = c.gather(coreP, { s: 1.4, pose: false }); S.gather(coreP, T0);
  wetAura(c, T0, 1.0);
  if (G) G.form(T0 * 0.9);
  c.sfx.rumble(T0 + 1);
  await tween(T0, (k) => { A.body.position.y = ease.out(k) * 0.6; pose(A, { sx: 1 + 0.05 * Math.sin(k * 40), sy: 1 + 0.08 * k }); });
  await gat;
  if (G) await tween(0.25, (k) => { G.lean = 0.45 * k; });
  // 2) XOÁY NƯỚC KHỔNG LỒ quanh địch: 3 nhánh xoắn ốc cuộn vào tâm + vách nước xoay; địch XOAY TRÒN và CHÌM dần
  const hold = (c.mini ? 1.0 : 1.9) / c.sp, sg = r.seed & 2 ? 1 : -1, RMAX = 2.8;
  const fromP = A.group.position.clone().add(A.body.position);
  c.brakeAt(0.3); c.sfx.stream(hold + 0.4);
  if (!selfRide) EL.stream(() => c.from(), () => V(gT.x, 0.5, gT.z), hold * 0.8, { rate: 12, s: 0.9, spread: 0.4, wob: 0.3 });
  if (!r.miss) T._moveLock = true;
  let acc = 0, tick = 0, spun = 0, spiced = false;
  const ang0 = Math.atan2(fromP.z - gT.z, fromP.x - gT.x);
  await E.tween(hold, (u, dt) => {
    acc += dt; const st = 0.01 / Math.max(0.45, E.k), f = Math.min(1, u * 4);
    while (acc > st) { acc -= st; if (Math.random() > f) continue;
      const arm = (Math.random() * 3) | 0, ph = arm * (Math.PI * 2 / 3) + R(-0.25, 0.25), L = R(0.8, 1.1), r0 = RMAX * R(0.85, 1.05), flatArm = Math.random() < 0.75;
      // nhánh xoắn NẰM TRÊN MẶT NƯỚC (hạt phẳng, xoay theo tiếp tuyến) + ít hạt dựng ở gần tâm (phễu xoáy)
      K.wetBlob(V(gT.x + Math.cos(ph) * r0, 0.08, gT.z + Math.sin(ph) * r0 * 0.75), { group: 'wslash', size: flatArm ? [1.7, 1.1] : [0.8, 0.6], flat: flatArm, align: !flatArm, rot: flatArm ? 0 : Math.PI / 2, life: L, erode: 0.55, heat: 0.9,
        sz: (q) => Math.min(1, q * 5) * (1 - 0.45 * q),
        fn: (p, dt2, q) => { const rr = r0 * (1 - 0.88 * q), a = ph + sg * q * 7.5, np = V(gT.x + Math.cos(a) * rr, flatArm ? 0.08 : 0.15 + q * q * 1.1, gT.z + Math.sin(a) * rr * 0.75);
          const tx = np.x - p.pos.x, tz = np.z - p.pos.z; if (flatArm && (tx || tz)) p.rot = Math.atan2(-tx, -tz) + Math.PI / 2;
          p.vel.subVectors(np, p.pos).divideScalar(Math.max(dt2, 1e-3)); p.pos.copy(np); } });
      if (Math.random() < 0.3) { const a = R(0, 6.28), rr = R(0.9, 1.3);   // vách nước xoay quanh địch
        K.wetBlob(V(gT.x + Math.cos(a) * rr, R(0.3, 1.4), gT.z + Math.sin(a) * rr * 0.75), { group: 'wave', size: [1.2 * sg, 1.1], vel: V(-Math.sin(a) * 3 * sg, 0.6, Math.cos(a) * 2.2 * sg), rot: R(-0.2, 0.2), life: 0.35, erode: 0.6 }); }
    }
    if (Math.random() < 0.2 * E.k) K.foamAt(V(gT.x + R(-1.5, 1.5), 0.25, gT.z + R(-1, 1)), { n: 1, s: 1 });
    if (Math.random() < 0.12) E.spawn({ cell: 'ripple', pos: V(gT.x, 0.06, gT.z), flat: true, s: RMAX * 1.1, sz: (q) => 1 - 0.85 * q, life: 0.9, heat: 1.05, occ: 0, dens: 0.7, erode: 0, fn: (pp, dt2, q) => { pp.dens = 0.7 * Math.min(1, q * 4) * (1 - q); } });   // vòng gợn hút vào tâm
    if (Math.random() < 0.35 * E.k) EL.unit(V(gT.x, 0.4, gT.z).add(V(Math.cos(E.time * 6 * sg) * 1.6, R(0.1, 0.9), Math.sin(E.time * 6 * sg) * 1.2)), { s: R(0.8, 1.1), life: 0.4, vel: V(-Math.sin(E.time * 6 * sg) * 3, 0.4, Math.cos(E.time * 6 * sg) * 2.4), drag: 1 });   // xoáy CHỞ VẬT hoạ tiết
    if (selfRide) { const a = ang0 + sg * u * Math.PI * 3, rr = 1.7 - 0.3 * u; placeAt(A, V(gT.x + Math.cos(a) * rr, 0.35 + Math.sin(u * 30) * 0.05, gT.z + Math.sin(a) * rr * 0.75)); pose(A, { sx: 1.15, sy: 0.88 }); }
    if (!r.miss) { spun += dt * (4 + 10 * u) * sg; if (T.sprite && T.sprite.material) T.sprite.material.rotation = spun; T.body.position.y = -0.45 * ease.inOut(Math.min(1, u * 1.2)); }
    if (!spiced && u > 0.45) { spiced = true; medSpice(c, med, gT); }
    tick += dt; if (tick > 0.25 && u > 0.15) { tick = 0; c.hit({ frac: 0.05, final: false, stop: false }); }
    art.light(V(gT.x, 0.6, gT.z), 10 + Math.sin(E.time * 10) * 2, 0.05);
  });
  if (G) G.fade(0.5);
  if (T.sprite && T.sprite.material) T.sprite.material.rotation = 0;
  // 3) CỘT NƯỚC PHỤT hất tung địch — theo NHỊP của chiêu Nặng đã chọn
  const g = gT, hitP = c.at().add(V(0, 0.3, 0));
  if (selfRide) { const w = A.group.position.clone().add(A.body.position); tween(0.3, (k) => { placeAt(A, V().lerpVectors(w, gA.clone().addScaledVector(d, 0.8).add(V(0, 0.3 * (1 - k), 0)), ease.out(k))); }); }
  const lift = (h, D) => r.miss ? wait(D) : tween(D, (k) => { T.body.position.y = -0.45 * (1 - Math.min(1, k * 3)) + Math.sin(k * Math.PI) * h; });
  if (rhythm === 'combo') {
    // LIÊN HOÀN: 3 cột nước bật liên tiếp, địch nảy lên 3 lần, mỗi lần vật hoạ tiết bung ra
    for (let i = 0; i < 3; i++) { const p = V(g.x, 0, g.z).addScaledVector(side, (i - 1) * 0.35);
      column(c, p, { dur: 0.35, H: 2.2 + i * 0.4, s: 0.9 }); K.crownAt(p, { s: 1.2 });
      EL.burst(hitP.clone().add(V(0, 0.5, 0)), { n: 6, s: 0.9, speed: 3.2 }); c.hit({ frac: 0.08, final: false, at: hitP.clone() }); shake(0.22, 0.2);
      await lift(0.6 + i * 0.2, 0.32); }
  } else {
    // 1 ĐÒN: vật hoạ tiết từ khắp sân hút về tâm xoáy → dồn thành 1 cột nước khổng lồ duy nhất
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, from = V(g.x + Math.cos(a) * 4.2, 0.5 + Math.sin(a * 2) * 0.6 + 0.6, g.z + Math.sin(a) * 2.2);
      EL.unit(from, { s: 1.0, life: 0.5, grow: false, vel: V().subVectors(g, from).divideScalar(0.5), fn: (p, dt, q) => { p.pos.lerpVectors(from, V(g.x, 0.4, g.z), q * q); } }); }
    K.puddleAt(g, { s: 1.4, life: 1 }); await wait(0.5);
  }
  // CỘT NƯỚC CHÍNH: khựng → địch bị hất tung lên đỉnh cột
  column(c, g, { dur: c.mini ? 0.5 : 1.0, H: 4.6, s: 1.35 });
  K.crownAt(g, { s: 2.2, life: 0.7 }); c.sfx.whoosh(1.5);
  const up = lift(2.0, 0.55);
  await wait(0.22);
  await c.hit({ strong: true, frac: 0.4, at: c.at() });
  flashScreen(0.18, 0.4, '#bfe6ff'); edgeGlow();
  art.blast(g, { s: 1.3 }); art.shock(g, { s: 1.3, n: 22, speed: 7 });
  for (let i = 0; i < 4; i++) { const an = (i / 4) * Math.PI * 2 + 0.3; E.wait(0.1 + i * 0.07).then(() => column(c, V(g.x + Math.cos(an) * 2, 0, g.z + Math.sin(an) * 1.5), { dur: 0.5, H: 2.2, s: 0.7 })); }
  shake(0.6, 0.6);
  S.impact(c.at().add(V(0, 0.6, 0)), 1.15);   // VẬT KHỔNG LỒ trùm sân
  c.status(1);
  await up;
  // địch rơi xuống mặt nước: toé lớn
  if (!r.miss) { T.body.position.y = 0; K.crownAt(g, { s: 1.6 }); K.droplets(V(g.x, 0.3, g.z), { n: 14, s: 1, speed: 4, up: 3 }); dust(feet(T), 6); }
  T._moveLock = false;
  // KẾT CUỐI: SÓNG TRÒN LAN RA CẢ MÀN HÌNH (vòng sóng nước toả tới mép sân)
  { const a2 = { t: 0, dt: 0 }, RM = 9; c.sfx.stream(1.4); const fl = flipOf(c);
    await E.tween(1.3, (u, dt) => { const rad = 0.8 + RM * (u * 0.75 + 0.25 * ease.out(u)), hgt = 1.4 * (1 - u * 0.5); a2.t += dt; const step = 0.008 / Math.max(0.45, E.k);
      while (a2.t > step) { a2.t -= step; const a = R(0, 6.28), p = V(g.x + Math.cos(a) * rad, 0.1, g.z + Math.sin(a) * rad * 0.85);
        if (Math.random() < 0.5) K.wetBlob(p.clone().add(V(0, hgt * 0.5, 0)), { group: 'wave', size: [1.4 * (Math.cos(a) * fl >= 0 ? 1 : -1), 1.2 * hgt], vel: V(Math.cos(a) * 2, 0, Math.sin(a) * 1.7), rot: R(-0.1, 0.1), life: R(0.25, 0.35), erode: 0.6 });
        else c.art.flame(p.clone().add(V(0, 0.2, 0)), { vel: V(Math.cos(a) * 1.6, hgt * R(2, 3), Math.sin(a) * 1.4), s: R(1.0, 1.3), life: R(0.4, 0.55), drag: 1 }); }
      if (Math.random() < 0.4 * E.k) { const a = R(0, 6.28); EL.unit(V(g.x + Math.cos(a) * rad, R(0.4, 1.4), g.z + Math.sin(a) * rad * 0.85), { s: R(0.9, 1.2), life: 0.4, vel: V(Math.cos(a) * 4, 0.6, Math.sin(a) * 3.4), drag: 1 }); }
      if (Math.random() < 0.25) K.foamAt(V(g.x + R(-1, 1) * rad, 0.4, g.z + R(-1, 1) * rad * 0.8), { n: 1, s: 1.2 });
      art.light(V(g.x, 1, g.z), 12 * (1 - u), 0.05); }); }
  S.after(g);
  await wait(0.2);
  await home(A, 0.55, 0.8); A._moveLock = false;
  if (dodge) await dodge;
  await c.after();
}
