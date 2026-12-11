/**
 * 3d-tree-sig-fire.js — 7 CHIÊU LỬA "THẬT" theo Pokémon (11/12/2026, thầy chốt bảng 7 chiêu / hệ)
 *
 *  Nhẹ giữ khuôn chung. Vừa / Nặng / Mega mỗi chiêu 1 vũ đạo riêng (file này), dùng ĐẠO CỤ ẢO (3d-tree-props.js)
 *  vì ảnh Pokémon đứng yên: nắm đấm lửa, hàm răng lửa, ngôi sao lửa, bóng khổng lồ…
 *
 *   Vừa  cận  Fire Punch    · Hoả Quyền        — gồng lửa sáng trước ngực, lao vào ĐẤM THOI 2–3 cú, cú cuối khựng → lửa toé nón ra sau
 *   Vừa  cận  Fire Fang     · Nanh Lửa         — 2 RỒNG LỬA NHỎ cắt chéo qua địch 3–5 nhát (đổi góc liên tục) → cuộn vào khép lại → khựng → lửa phụt
 *   Vừa  xa   Flamethrower  · Phóng Hoả        — luồng lửa dài từ miệng, 2 dải lửa xoắn quanh luồng, cuối cùng lửa trùm kín địch
 *   Vừa  xa   Fire Spin     · Xoáy Lửa         — luồng lửa cuộn thành VÒNG LỬA nhốt địch, xoay siết dần rồi bùng
 *   Nặng cận  Flare Blitz   · Hoả Tốc Xung Kích — bóng khổng lồ lửa sau lưng, cả người bốc cháy, lao thẳng như tên lửa → nổ lớn, bật ngược (phản lực)
 *   Nặng xa   Fire Blast    · Đại Hoả          — theo bản 1: NGỌN LỬA HÌNH SAO (lõi + 5 dòng lửa phụt, quay) bay vồng → nổ + 5 mạch lửa hình sao trên đất
 *   Mega      Inferno Overdrive · Hoả Ngục Bùng Nổ — trời đỏ, bóng khổng lồ, SÓNG BÃO LỬA tràn qua sân → nổ hoả ngục → SÓNG LỬA LAN RA CẢ MÀN HÌNH
 *            3 chiêu đã chọn bên dưới chỉ là "GIA VỊ" (đều bằng nét lửa): Nhẹ cận = tự cưỡi đầu sóng / Nhẹ xa = bắn cầu lửa theo sóng;
 *            Vừa = 3 cú đấm loé / 2 cung lửa khép / luồng phun nuôi sóng / vòng lửa giữ chân; Nặng = lao xuyên (Flare Blitz) / ngôi sao lửa khổng lồ (Fire Blast).
 *  11/12 KẾ THỪA 3 LỚP (c.spice = 3d-tree-spice.js): Nhẹ → hoạ tiết · Vừa → hình dáng · Nặng → hình thức; rắc ở gồng / đường đi / nổ / hậu chấn.
 *  Cận chiến Vừa được nâng ngang chiêu xa: lửa bao người lúc gồng, đường chạy bén lửa, kết = nổ cuộn + sóng toả + đất nứt + cháy hậu chấn.
 *  Âm thanh: c.sfx (3d-tree-sound.js).
 *  Thầy chốt 11/12: KHÔNG dựng hình nắm đấm / búa / hàm răng (xấu) — thiên biến từ hoạ tiết lửa có sẵn; chỉ dựng cái bắt buộc
 *  (bóng khổng lồ: đạo cụ 'giant' của 3d-tree-props.js, máy yếu E.k < 0,6 thì bỏ).
 *  Mỗi chiêu vẫn đủ 4 thời kỳ (gồng → di chuyển → khựng rồi nổ → hậu chấn) và dùng c.* của 3d-tree-skill.js.
 *  Chỉ là HÌNH ẢNH: không đổi sát thương (game trừ máu qua c.hit → onHit như cũ). Phản lực / bỏng… chỉ là hình.
 */
import { THREE, shake } from './3d-core.js';
import { tween, wait, dust } from './3d-skill.js';
import { MOVES_BY, moveKind, pose, unpose, home, ghostTrail, feet } from './3d-tree-moves.js';
import { makeProp } from './3d-tree-props.js';
import { flashScreen } from './3d-tree-timing.js';
import { makeElem, elemKindOf } from './3d-tree-elem-fire.js';

/** 11/12 (thầy chốt): VẬT HOẠ TIẾT của chiêu Nhẹ đã chọn là CHẤT LIỆU của chiêu này. Trả bộ hàm cùng tên với gia vị cũ
 *  (gather / travel / impact / after) nhưng làm bằng vật: gồng = vật xoay quanh · đường đi = vật rơi vãi theo · nổ = vật bung + VẬT TO · hậu chấn = vật bay vòng quanh chân */
function useEl(c, P) {
  const EL = c.el || (c.el = makeElem(c, elemKindOf(P && P.parts, c.r.seed)));
  const T = c.tier, big = T >= 4 ? 5 : T >= 3 ? 3 : 2;
  c.spice = null;   // thay hẳn gia vị hoạ tiết cũ
  return (c._elS = {
    EL,
    gather(pos, dur) { if (!c.mini) EL.orbit(pos, dur, { n: T >= 3 ? 7 : 5, r: T >= 3 ? 0.85 : 0.65, s: T >= 3 ? 0.85 : 0.7 }); },
    travel(path, dur) { if (c.mini) return; let acc = 0; c.E.tween(dur, (u, dt) => { acc += dt; if (acc > 0.045) { acc = 0; EL.unit(path(u), { s: 0.75, life: R(0.35, 0.5), vel: V(R(-0.4, 0.4), R(0.3, 0.9), R(-0.3, 0.3)), drag: 2 }); } }); },
    impact(at, sc = 1) { EL.burst(at, { n: 8 + 4 * (T - 2), s: 0.95 * sc, speed: 3.6 + 0.6 * (T - 2) }); if (!c.mini) c.E.wait(0.12).then(() => EL.giant(at.clone().add(V(0, 0.15 * T, 0)), { s: big * sc, dur: 0.6 + 0.2 * T })); },   // hiện sau chớp trắng để thấy rõ màu
    after(g) { if (!c.mini) EL.ring(g, { r: 1.1, n: 6, s: 0.55, dur: 1.1, h: 0.3, shrink: -0.3 }); },
    shapeBurst() {},
  });
}
/** TẦM (từ chiêu Vừa đã chọn) và NHỊP (từ chiêu Nặng đã chọn); thiếu thì bốc theo hạt giống */
const reachOf = (P, seed) => (P.parts && P.parts[2] ? (P.parts[2].R.side === 'melee' ? 'melee' : 'ranged') : (seed >> 3) & 1 ? 'melee' : 'ranged');
const rhythmOf = (P, seed) => (P.parts && P.parts[3] ? P.parts[3].R.rhythm || 'one' : (seed >> 4) & 1 ? 'combo' : 'one');

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);
const ease = { out: (k) => 1 - Math.pow(1 - k, 3), inOut: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2), in: (k) => k * k * k };
const placeAt = (u, w) => u.body.position.copy(w).sub(u.group.position);

/** hạt lửa bốc từ mép đạo cụ (theo mức hạt E.k) */
const emitFire = (c, s = 0.55) => (p, edge) => { if (Math.random() > c.E.k) return;
  c.art.flame(p, { vel: V(R(-0.15, 0.15), R(0.35, 0.85), R(-0.15, 0.15)), s: s * (edge ? 1.15 : 0.8) * c.sz, life: R(0.26, 0.44), drag: 1, core: Math.random() < 0.35 }); };
/** chỗ đứng sát trước mặt địch (toạ độ body của A) */
const contactAt = (c, extra = 0) => { const { A, T } = c, gap = Math.max(0.6, T.width * 0.45 + A.width * 0.3) + extra;
  return V().subVectors(T.group.position, A.group.position).setY(0).addScaledVector(c.dir, -gap); };
/** lao body của A tới `to` (toạ độ body), kéo chậm theo TM.dash, có ảnh tàn */
async function dashTo(c, to, { dur, arc = 0, color = '#ffb050', ghosts = true, licks = false } = {}) {
  const { A, art, E } = c, from = A.body.position.clone(), T0 = dur ?? c.dashT(0.4), base = A.group.position.clone();
  const off = ghosts ? ghostTrail(A, { every: 0.04, life: 0.26, op: 0.4, color }) : null;
  c.brakeAt(T0); c.sfx.whoosh();
  // gia vị HOẠ TIẾT dọc đường lao (Nhẹ đã chọn)
  const SP = c.spice || c._elS; if (SP) SP.travel((u) => base.clone().add(V().lerpVectors(from, to, ease.in(Math.min(1, u * 1.05)))).add(V(0, A.height * 0.5, 0)), T0);
  let acc = 0;
  await tween(T0, (k, dt) => { const e = ease.in(Math.min(1, k * 1.05)); A.body.position.lerpVectors(from, to, e); A.body.position.y = Math.sin(k * Math.PI) * arc; pose(A, { sx: 1.12, sy: 0.9 });
    // đường chạy BÉN LỬA: vệt lửa liếm đất sau chân + lưỡi lửa bốc ngược sau lưng
    if (licks) { acc += dt; if (acc > 0.045) { acc = 0; const w = base.clone().add(A.body.position); art.lick(V(w.x, 0, w.z), { s: 0.8 });
      if (Math.random() < E.k) art.flame(w.clone().add(V(0, A.height * 0.45, 0)), { vel: c.dir.clone().multiplyScalar(-1.6).add(V(0, 1.2, 0)), s: 0.75 * c.sz, life: 0.3, drag: 1.5, core: Math.random() < 0.4 }); } } });
  if (off) off();
}
/** LỬA BAO QUANH NGƯỜI (gồng của chiêu cận chiến): lưỡi lửa bốc từ khắp thân trong dur giây */
function aura(c, dur, s = 0.85) {
  const { A, art, E } = c;
  return E.every(0.03 / Math.max(0.5, E.k), dur, () => { const p = A.worldCenter(V()).add(V(R(-0.3, 0.3) * A.width, R(-0.5, 0.4) * A.height, R(-0.2, 0.2)));
    art.flame(p, { vel: V(R(-0.2, 0.2), R(1.2, 2), R(-0.2, 0.2)), s: s * c.sz, life: R(0.35, 0.55), drag: 0.6, core: Math.random() < 0.4 }); });
}
/** KẾT cận chiến cỡ "Vừa" ngang tầm chiêu xa: nổ cuộn + sóng lửa toả sát đất + đất nứt rực + rung */
function meleeFinish(c, at, g, s = 1) {
  const { art } = c;
  art.blast(g, { s: 0.95 * s * c.sz }); art.shock(g, { s: 0.85 * s, n: 16, speed: 5.5 });
  art.crack(g, { s: 0.75 * s, dur: 1.5 }); art.light(at, 16, 0.25);
  shake(0.32 * s, 0.32);
  const SP = c.spice || c._elS; if (SP) SP.impact(at, s);
}
/** màn đỏ rực (Mega): giữ màu phủ trong hold giây rồi nhạt dần */
function tint(color, alpha, inT, hold, outT) {
  if (typeof document === 'undefined') return;
  const el = document.createElement('div'); el.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:39;background:${color};opacity:0;mix-blend-mode:multiply;transition:opacity ${inT}s ease-in`;
  document.body.appendChild(el); void el.offsetWidth; el.style.opacity = String(alpha);
  setTimeout(() => { el.style.transition = `opacity ${outT}s ease-out`; el.style.opacity = '0'; setTimeout(() => el.remove(), outT * 1000 + 100); }, (inT + hold) * 1000);
}

// ═════════════ VỪA · CẬN — FIRE PUNCH · HOẢ QUYỀN ═════════════
// Không dựng hình nắm đấm (thầy 11/12): gồng = lửa tụ sáng trước ngực; lao vào ĐẤM THOI liên tiếp, mỗi cú loé lửa,
// cú cuối khựng → lửa toé hình nón ra sau lưng địch (+ đấm móc: cột lửa hất lên).
export async function firePunch(c, P) {
  const { A, r, art, E } = c, d = c.dir, n = c.mini ? 1 : r.hits, S = useEl(c, P);
  const chest = () => c.from().addScaledVector(d, 0.15);
  // 1) GỒNG: cả người bốc lửa, lửa xoáy hút vào trước ngực thành khối sáng (tay rực lửa), đất dưới chân rực
  if (!c.mini) {
    const T0 = c.TM.charge / c.sp, g = c.gather(chest, { s: 0.95 });
    aura(c, T0 + 0.2, 0.7); if (S) S.gather(chest, T0);
    E.every(0.035, T0 * 0.9, () => { const p = chest(), a = R(0, 6.28); art.flame(p.clone().add(V(Math.cos(a) * 0.55, Math.sin(a) * 0.45, 0)), { vel: V(-Math.cos(a) * 1.7, -Math.sin(a) * 1.3, 0), s: 0.55, life: 0.26, core: true }); });
    await g;
  }
  const dodge = c.dodge(0.6);
  // 2) LAO tới — khối lửa bám trước ngực suốt lúc lao, đường chạy bén lửa
  A._moveLock = true;
  const to = contactAt(c, 0.1); if (r.miss) to.addScaledVector(c.side, 0.3);
  const fist = art.head(chest, c.dashT(0.4) + 0.05, { s: 0.75 * c.sz });
  if (!c.mini) aura(c, c.dashT(0.4), 0.6);
  await dashTo(c, to, { arc: r.approach === 'leap' ? 0.7 : 0, licks: !c.mini }); await fist;
  // 3) ĐẤM THOI: các cú phụ khựng nhỏ, cú cuối khựng to
  const base = A.body.position.clone();
  for (let i = 0; i < n; i++) {
    const last = i === n - 1, at = c.at().addScaledVector(d, -0.15).add(V(0, R(-0.15, 0.2), 0)).addScaledVector(c.side, R(-0.15, 0.15));
    await tween(0.07, (k) => { A.body.position.copy(base).addScaledVector(d, 0.22 * Math.sin(k * Math.PI / 2)); pose(A, { sx: 1.18, sy: 0.88 }); });
    art.punch(at, { s: (last ? 1.3 : 0.9) * c.sz, dir: d });
    if (!last) S.EL.burst(at, { n: 4, s: 0.7, speed: 2.8 });
    for (let j = 0; j < (last ? 0 : 4); j++) art.flame(at, { vel: d.clone().multiplyScalar(R(2, 3.2)).add(V(R(-0.6, 0.6), R(0.3, 1.2), R(-0.4, 0.4))), s: 0.75, life: 0.3, drag: 2, core: j === 0 });
    await c.hit({ strong: last, final: last, frac: 1 / n, at });
    if (last) {
      const g = c.ground();
      if (r.finish === 'upper') { art.pillar(g, { dur: 0.75, s: 0.95, H: 3.8 }); art.boom(at.clone().add(V(0, 0.3, 0)), { s: 1.15 * c.sz, kind: 'round' }); }
      else { art.boom(at, { s: 1.25 * c.sz, kind: 'cone', dir: d }); art.boom(at.clone().addScaledVector(d, 0.9), { s: 0.7 * c.sz, kind: 'small' }); }
      meleeFinish(c, at, g, 1);
    }
    await tween(0.08, (k) => { A.body.position.copy(base).addScaledVector(d, 0.22 * (1 - k)); });
  }
  if (r.rare === 'flurry' && !c.mini) for (let i = 0; i < 5; i++) { await wait(0.05); art.punch(c.at().add(V(R(-0.3, 0.3), R(-0.3, 0.4), 0)), { s: 0.6, dir: d }); }
  c.status();
  // 4) HẬU CHẤN: lửa cháy quanh chân địch
  if (!c.mini) { const g = c.ground(); art.ground(g, { r: 1.1, n: 6, dur: 2.0, s: 0.6 }); if (S) S.after(g); }
  await wait(0.3);
  await home(A, 0.42, 0.5); A._moveLock = false;
  if (dodge) await dodge;
  await c.after();
}

// ═════════════ VỪA · CẬN — FIRE FANG · NANH LỬA ═════════════
// Không dựng hình hàm răng (thầy 11/12): 2 ĐƯỜNG LỬA cong chéo nhau như 2 hàm răng → khép lại 1 điểm → khựng → lửa phụt.
/** 2 RỒNG LỬA NHỎ (thầy 11/12): 2 con rắn lửa (đầu cầu lửa sáng + thân vệt lửa) lượn quanh C, CẮT CHÉO NHAU qua C `cuts` lần
 *  (mỗi lần cắt đổi góc, đường đi liền mạch như rồng uốn), lần cuối cả 2 cuộn vào khép tại C. onCut(k) gọi đúng lúc 2 rồng cắt nhau.
 *  Trả Promise xong khi 2 rồng khép lại. */
function fireDragons(c, C, { cuts = 3, s = 1, cut = 0.22, L = 1.25, onCut = null } = {}) {
  const { art, E } = c, Rv = (E.camR || V(1, 0, 0)).clone(), U = (E.camU || V(0, 1, 0)).clone(), d = c.dir;
  const dirA = (a) => V().addScaledVector(Rv, Math.cos(a) * 1.0).addScaledVector(U, Math.sin(a) * 0.95);   // vùng cắt dựng đứng, không trùm lên con ra chiêu
  const a0 = R(-0.5, 0.5) + Math.PI * 0.85, stepA = R(2.2, 2.6) * (Math.random() < 0.5 ? 1 : -1);
  const mk = (mirror) => {   // điểm đầu – cuối mỗi nhát; rồng 2 = đối xứng ngang rồng 1 → 2 rồng gặp nhau đúng ở C (hình chữ X)
    const ang = (k) => { const a = a0 + k * stepA; return mirror ? Math.PI - a : a; };
    const pts = []; for (let k = 0; k <= cuts; k++) pts.push(C.clone().addScaledVector(dirA(ang(k)), L * s * (k === 0 ? 1.15 : 1)));
    const curl = dirA(ang(cuts) + (mirror ? -1 : 1) * Math.PI / 2).multiplyScalar(0.7 * s);
    return (u) => {
      const t = u * (cuts + 1), k = Math.min(cuts, Math.floor(t)), q = t - k;
      let a, m, b;
      if (k < cuts) { a = pts[k]; b = pts[k + 1]; m = C.clone().multiplyScalar(2).sub(V().addVectors(a, b).multiplyScalar(0.5)); }
      else { a = pts[cuts]; b = C; m = V().addVectors(a, C).multiplyScalar(0.5).add(curl); }   // nhát cuối: cuộn vào khép
      const w = 1 - q, p = V().addScaledVector(a, w * w).addScaledVector(m, 2 * w * q).addScaledVector(b, q * q);
      return p.addScaledVector(d, Math.sin(q * Math.PI) * 0.25 * (k % 2 ? 1 : -1));   // lượn ra trước – sau địch cho có chiều sâu
    };
  };
  const dur = cut * (cuts + 1), p1 = mk(false), p2 = mk(true);
  if (onCut) for (let k = 0; k < cuts; k++) E.wait(cut * (k + 0.5)).then(() => onCut(k));
  // THÂN RỒNG: lưỡi lửa cam đọng lại sau đầu, tắt nhanh (thân ngắn, không thành bó vệt trắng); đầu = cầu lửa nhỏ sáng
  let acc = 0, accE = 0; const EL = c.el;   // 11/12: rồng làm bằng VẬT HOẠ TIẾT — đầu rồng = 1 vật to, thân rắc vật
  const body = E.tween(dur, (u, dt) => { acc += dt; accE += dt; const st = 0.011 / Math.max(0.5, E.k);
    if (EL) { for (const P of [p1, p2]) { const p = P(u), p2b = P(Math.min(1, u + 0.02)); EL.unit(p, { s: 1.15 * s, life: 0.05, grow: false, vel: V().subVectors(p2b, p).divideScalar(Math.max(0.02 * dur, 1e-3)) }); }
      if (accE > 0.035) { accE = 0; for (const P of [p1, p2]) EL.unit(P(Math.max(0, u - 0.03)), { s: 0.6 * s, life: R(0.25, 0.35), vel: V(R(-0.4, 0.4), R(0.2, 0.7), 0), drag: 2 }); } }
    while (acc > st) { acc -= st; const uu = Math.max(0, u - acc / dur);
      for (const P of [p1, p2]) { const p = P(uu); art.flame(p, { deep: Math.random() < 0.3, vel: V(R(-0.1, 0.1), R(0, 0.2), R(-0.1, 0.1)), s: R(0.8, 1.0) * s, life: R(0.15, 0.2), core: Math.random() < 0.2 }); } } });
  return Promise.all([art.ball(p1, { s: 0.5 * s, dur, tail: 3, light: 0.6 }), art.ball(p2, { s: 0.5 * s, dur, tail: 3, light: 0.6 }),
    art.trail(p1, { dur, s: 0.4 * s, head: false }), art.trail(p2, { dur, s: 0.4 * s, head: false }), body]);
}
export async function fireFang(c, P) {
  const { A, T, r, art, E } = c, d = c.dir, cuts = c.mini ? 2 : r.cuts, S = useEl(c, P);
  const mouth = () => { const p = c.from(); p.y = A.group.position.y + A.body.position.y + A.height * 0.62; return p.addScaledVector(d, 0.1); };
  // 1) GỒNG: cả người bốc lửa, lửa tụ ở miệng, 2 "nanh" lửa dài dần trên – dưới miệng
  if (!c.mini) { const T0 = c.TM.charge / c.sp, g = c.gather(mouth, { s: 0.8, k: 0.85 });
    aura(c, T0 + 0.2, 0.65); if (S) S.gather(mouth, T0);
    E.tween(T0 * 0.9, (u) => { if (Math.random() > E.k) return; const m = mouth(); for (const sg of [1, -1]) art.flame(m.clone().add(V(0, 0.18 * sg, 0)), { vel: d.clone().multiplyScalar(0.6 + 1.6 * u).add(V(0, -0.5 * sg * u, 0)), s: 0.45 + 0.25 * u, life: 0.22, core: true }); });
    await g; }
  const dodge = c.dodge(0.5);
  // 2) CHỒM tới, đường chạy bén lửa, 2 nanh lửa kéo theo từ miệng
  A._moveLock = true;
  const to = contactAt(c, 0.15); if (r.miss) to.addScaledVector(c.side, 0.35);
  if (!c.mini) aura(c, c.dashT(0.4), 0.55);
  await dashTo(c, to, { arc: r.approach === 'pounce' ? 0.55 : 0.12, licks: !c.mini });
  // 3) 2 RỒNG LỬA NHỎ phóng ra từ miệng, CẮT CHÉO NHAU qua địch nhiều lần (mỗi nhát khựng nhỏ) → cuộn vào KHÉP lại → khựng to → lửa phụt
  const C = c.at().add(V(0, 0.05, 0)), Cd = C.clone().addScaledVector(d, 0.35);   // tâm vùng cắt lệch ra sau địch: rồng không trùm lên con ra chiêu
  pose(A, { sx: 1.15, sy: 0.9 });
  await fireDragons(c, Cd, { cuts, s: c.sz * 1.15, cut: c.mini ? 0.18 : 0.22,
    onCut: (k) => { for (let j = 0; j < 4; j++) art.flame(C.clone(), { vel: V(R(-1.5, 1.5), R(0, 1.6), R(-0.5, 0.5)), s: 0.6, life: 0.3, drag: 2.5, core: j === 0 });
      c.hit({ frac: 0.5 / cuts, final: false, at: C }); } });
  for (let j = 0; j < 12; j++) { const a = (j / 12) * Math.PI * 2; art.flame(C.clone(), { vel: V(Math.cos(a) * 2, Math.sin(a) * 2 + 0.8, 0).add(d.clone().multiplyScalar(0.8)), s: 0.8 * c.sz, life: R(0.3, 0.45), drag: 2.5, core: j % 3 === 0 }); }
  await c.hit({ strong: true, final: true, frac: 0.5, at: C });
  art.boom(C, { s: 1.15 * c.sz, kind: 'round' });
  { const g = c.ground();
    // vết nanh cháy trên đất: 2 vệt lửa chéo chữ X dưới chân địch
    for (const sg of [-1, 1]) for (let j = 0; j <= 5; j++) E.wait(j * 0.03).then(() => { const q = (j / 5 - 0.5) * 2.2; art.lick(g.clone().addScaledVector(d, q * 0.8).addScaledVector(c.side, q * 0.6 * sg), { s: 0.85 }); });
    meleeFinish(c, C, g, 1); }
  if (r.style === 'shake' && !c.mini) {   // ngoạm giữ + lắc: lửa bám điểm cắn trong lúc lắc
    T._moveLock = true;
    await tween(0.45, (k) => { const w = Math.sin(k * Math.PI * 6) * 0.12 * (1 - k); T.body.position.x = w * c.side.x; T.body.position.z = w * c.side.z;
      if (Math.random() < 0.5) art.flame(c.at(), { vel: V(R(-0.4, 0.4), 1.2, R(-0.4, 0.4)), s: 0.6, life: 0.3, core: true }); });
    T.body.position.set(0, 0, 0); T._moveLock = false;
  }
  if (r.rare === 'marks') { const g = c.ground(); for (let i = 0; i < 8; i++) { const an = (i / 8) * Math.PI * 2; art.lick(V(g.x + Math.cos(an) * 0.9, 0, g.z + Math.sin(an) * 0.6), { s: 0.8 }); } }
  c.status();
  if (!c.mini) { const g = c.ground(); art.ground(g, { r: 1.0, n: 5, dur: 1.8, s: 0.55 }); if (S) S.after(g); }
  await wait(0.3);
  await home(A, 0.4, 0.4); A._moveLock = false;
  if (dodge) await dodge;
  await c.after();
}

// ═════════════ VỪA · XA — FLAMETHROWER · PHÓNG HOẢ ═════════════
export async function flamethrower(c, P) {
  const { A, T, r, art, E } = c, dur = Math.max(r.dur, c.TM.travel * 1.5) / (c.mini ? 1.6 : 1) / c.sp, S = useEl(c, P);
  const dodge = c.dodge(0.6);
  const mouth = () => { const p = c.from(); p.y = A.group.position.y + A.body.position.y + A.height * 0.62; return p.addScaledVector(c.dir, 0.12); };
  // 1) GỒNG: ngửa ra hít lửa (đốm lửa tụ vào miệng)
  if (!c.mini) {
    const g = c.gather(mouth, { s: 0.55, pose: false }); if (S) S.gather(mouth, c.TM.charge / c.sp);
    await tween(c.TM.charge / c.sp, (k) => pose(A, { sx: 0.94 - 0.04 * k, sy: 1.08 + 0.06 * k }));
    await g; A.body.position.addScaledVector(c.dir, -0.12);
  }
  pose(A, { sx: 1.12, sy: 0.92 });
  // 2) PHUN: luồng lửa + 2 dải xoắn ốc quanh luồng (chữ ký)
  const aim = c.at(); if (r.miss) aim.addScaledVector(c.dir, 1.6).addScaledVector(c.side, 0.7);
  const tgt = aim.clone(), a = mouth();
  let tick = 0, acc = 0;
  const ribbons = c.mini ? 0 : r.spiral;
  const move = E.tween(dur, (u, dt) => {
    if (r.aim === 'sweep') tgt.copy(aim).addScaledVector(c.side, Math.sin(u * Math.PI * 2) * 0.8);
    else if (r.aim === 'rise') tgt.copy(aim).add(V(0, -0.6 + u * 1.2, 0));
    acc += dt; const step = 0.03 / Math.max(0.5, E.k);
    while (ribbons && acc > step) { acc -= step;
      for (let j = 0; j < ribbons; j++) { const ph = (j / ribbons) * Math.PI * 2 + E.time * 9, A0 = a.clone(), B0 = tgt.clone(), ax = V().subVectors(B0, A0), L = ax.length(); ax.normalize();
        const n1 = V(0, 1, 0).cross(ax).normalize(), n2 = ax.clone().cross(n1);
        art.flame(A0.clone(), { s: 0.55 * c.sz, life: 0.42, core: true, fn: (p, dt2, q) => { const w = ph + q * 11, rad = 0.12 + q * 0.42; p.pos.copy(A0).addScaledVector(ax, q * L).addScaledVector(n1, Math.cos(w) * rad).addScaledVector(n2, Math.sin(w) * rad); p.vel.set(0, 0, 0); } }); } }
    tick += dt; if (tick > 0.26 && u < 0.8) { tick = 0; c.hit({ frac: 0.15, final: false, stop: false }); }
  });
  c.brakeAt(dur * 0.85); c.sfx.stream(dur);
  if (!c.mini) S.EL.stream(mouth, () => tgt.clone(), dur * 0.85, { rate: 20, s: 0.9, spread: 0.3 });   // luồng phun làm bằng VẬT
  await art.jet(a, tgt, { dur, s: c.sz, spread: r.spread });
  await move;
  // 3) KẾT: khựng → lửa TRÙM KÍN địch (cột lửa ôm người) + nổ
  await c.hit({ strong: true, frac: 0.25, at: aim.clone() });
  const g = c.ground();
  art.pillar(g, { dur: c.mini ? 0.4 : 0.8, s: 0.8 * c.sz, H: 2.6 });
  art.boom(aim, { s: 0.8 * c.sz, kind: 'round', dir: c.dir });
  if (r.rare === 'ring') for (let i = 0; i < 10; i++) { const an = (i / 10) * Math.PI * 2; art.lick(V(g.x + Math.cos(an) * 1.2, 0, g.z + Math.sin(an) * 0.9), { s: 0.9 }); }
  if (S) { S.impact(aim, 1); if (!c.mini) S.after(g); }
  c.status();
  unpose(A); await home(A, 0.3, 0);
  if (dodge) await dodge;
  await c.after();
}

// ═════════════ VỪA · XA — FIRE SPIN · XOÁY LỬA ═════════════
export async function fireSpin(c, P) {
  const { A, T, r, art, E } = c, sg = r.dirn, rings = c.mini ? 1 : r.rings, S = useEl(c, P);
  const dodge = c.dodge(0.9);
  const from = () => c.from();
  // 1) GỒNG: xoay người, lửa cuộn quanh thân
  if (!c.mini) {
    const g = c.gather(from, { s: 0.6, pose: false }); if (S) S.gather(from, c.TM.charge / c.sp);
    await tween(c.TM.charge / c.sp, (k) => pose(A, { spin: ease.inOut(k) * Math.PI * 2 * sg }));
    unpose(A); await g;
  }
  // 2) luồng lửa xoắn bay tới chân địch
  const g = c.ground(); if (r.miss) g.addScaledVector(c.dir, 1.4);
  const a0 = from(), b0 = V(g.x, 0.7, g.z), fly = c.travel(0.5) * (c.mini ? 0.7 : 1);
  const path = (u) => { const p = V().lerpVectors(a0, b0, u); return p.addScaledVector(c.side, Math.sin(u * Math.PI * 3) * 0.35 * (1 - u)); };
  c.sfx.whoosh(); if (!c.mini) S.EL.stream(from, () => b0.clone(), fly, { rate: 16, s: 0.8, spread: 0.2 });
  art.trail(path, { dur: fly, s: 0.8 * c.sz });
  await wait(fly * 0.95);
  // 3) VÒNG LỬA NHỐT địch: các vòng chồng nhau xoay, siết dần; địch bị kẹt run run
  const hold = (c.mini ? 0.7 : r.hold) / c.sp; let tick = 0, acc = 0;
  const rad0 = Math.max(0.85, T.width * 0.75);
  art.glowGround(g, { s: 1.2, life: hold + 0.5 }); c.sfx.stream(hold);
  S.EL.ring(g, { r: Math.max(0.85, T.width * 0.75) * 1.1, n: c.mini ? 5 : 9, s: 0.95, dur: hold, h: 0.4, dirn: sg });   // VÒNG VẬT xoay nhốt địch
  if (!r.miss) T._moveLock = true;
  await E.tween(hold, (u, dt) => {
    acc += dt; const step = 0.02 / Math.max(0.5, E.k), rad = rad0 * (1.15 - 0.35 * u);
    while (acc > step) { acc -= step;
      const ri = (Math.random() * rings) | 0, h0 = 0.25 + ri * 0.55 + (r.finish === 'rise' ? u * 0.6 : 0), a1 = R(0, Math.PI * 2);
      art.flame(V(g.x + Math.cos(a1) * rad, h0, g.z + Math.sin(a1) * rad * 0.8), { s: 0.62 * c.sz, life: R(0.35, 0.5), core: Math.random() < 0.3,
        fn: (p, dt2, q) => { const an = a1 + q * 4.5 * sg, rr = rad * (1 - q * 0.08); p.pos.set(g.x + Math.cos(an) * rr, h0 + q * 0.35, g.z + Math.sin(an) * rr * 0.8); p.vel.set(0, 0, 0); } }); }
    if (!r.miss) { T.body.position.x = Math.sin(E.time * 40) * 0.025; T.body.position.y = r.finish === 'rise' ? u * 0.5 : 0; }
    tick += dt; if (tick > 0.3 && u > 0.1 && u < 0.9) { tick = 0; c.hit({ frac: 0.15, final: false, stop: false }); }
    art.light(V(g.x, 1, g.z), 8 + Math.sin(E.time * 12) * 2, 0.05);
  });
  // 4) siết lại → khựng → bùng toả vòng
  const at = V(g.x, 0.7 + (r.finish === 'rise' ? 0.5 : 0), g.z);
  await c.hit({ strong: true, frac: 0.4, at });
  T.body.position.set(0, 0, 0); T._moveLock = false;
  art.boom(at, { s: 0.95 * c.sz, kind: 'round' });
  art.shock(g, { s: 0.8, n: 16, speed: 5 });
  art.ground(g, { r: 1.2, n: 6, dur: 1.5, s: 0.55 });
  if (S) { S.impact(at, 1); if (!c.mini) S.after(g); }
  c.status();
  if (dodge) await dodge;
  await c.after();
}

// ═════════════ NẶNG · CẬN — FLARE BLITZ · HOẢ TỐC XUNG KÍCH ═════════════
// 11/12 (thầy chốt): NHỊP = LIÊN HOÀN — lao XUYÊN qua địch 3 lượt (đi → về → đi), 2 lượt đầu chạm nhỏ, lượt cuối khựng to → nổ.
// TẦM lấy từ chiêu Vừa đã chọn: Vừa cận → con TỰ LAO; Vừa xa → con đứng yên chỉ huy, BÓNG LỬA KHỔNG LỒ lao thay
// (máy yếu không có bóng → khối lửa sao chổi lao thay). Chất liệu = vật hoạ tiết (rơi vãi theo đường lao, bung khi chạm, vật khổng lồ khi nổ).
export async function flareBlitz(c, P) {
  const { A, T, r, art, E } = c, d = c.dir, S = useEl(c, P), EL = S.EL;
  const reach = reachOf(P, r.seed);
  const dodge = c.dodge(1.8);
  const G = c.mini || E.k < 0.6 ? null : makeProp('giant', { type: c.type, size: reach === 'ranged' ? 2.2 : 1.9, unit: A }).emitter(emitFire(c, 0.7), 26).aim(d);
  const ghost = reach === 'ranged' && !!G, comet = reach === 'ranged' && !G, self = !ghost && !comet;
  // 1) GỒNG: bóng khổng lồ hiện sau lưng, lửa bốc quanh người, vật hoạ tiết xoay quanh
  if (!c.mini) {
    const T0 = c.TM.charge / c.sp, g = c.gather(() => A.worldCenter(V()), { s: 1.0, pose: false });
    aura(c, T0 + 0.2, 0.85); S.gather(() => A.worldCenter(V()), T0); if (G) G.form(T0 * 0.8);
    await tween(T0, (q) => pose(A, { sx: 1 + 0.2 * q + Math.sin(q * 50) * 0.03 * q, sy: 1 - 0.2 * q }));
    await g; if (G) await tween(0.18, (k) => { G.lean = 0.35 * k; });
  }
  // 2) LAO XUYÊN 3 LƯỢT
  const W0 = A.worldCenter(V()), off0 = V().subVectors(W0, A.group.position).sub(A.body.position);
  const Tw = c.at(); if (r.miss) Tw.addScaledVector(c.side, 0.7);
  const span = 1.4 + T.width * 0.4, beyond = Tw.clone().addScaledVector(d, span), before = Tw.clone().addScaledVector(d, -span).addScaledVector(c.side, 0.35);
  const stop = self ? Tw.clone().addScaledVector(d, -(Math.max(0.6, T.width * 0.45 + A.width * 0.3))) : Tw.clone();
  const passes = c.mini ? [[W0, stop]] : [[W0, beyond.clone().addScaledVector(c.side, -0.35)], [beyond.clone().addScaledVector(c.side, -0.35), before], [before, stop]];
  const durs = passes.map((_, i) => (i === 0 ? c.dashT(0.45) : 0.3) / c.sp), total = durs.reduce((a, b) => a + b, 0);
  const cur = W0.clone();
  const setPos = (w) => { cur.copy(w);
    if (ghost) G.shift = (G.shift || V()).copy(w).sub(W0);
    else if (self) { A.body.position.copy(w).sub(A.group.position).sub(off0); A.body.position.y = Math.max(0, A.body.position.y); } };
  if (self) { A._moveLock = true; dust(feet(A), 12); } else pose(A, { sx: 1.06, sy: 0.95 });
  const off = self ? ghostTrail(A, { every: 0.03, life: 0.3, op: 0.55, color: '#ffb050' }) : null;
  const headP = () => (ghost ? cur.clone().add(V(0, A.height * 0.6, 0)) : cur.clone());
  const head = art.head(headP, total + 0.1, { s: (ghost ? 1.9 : comet ? 1.6 : 1.35) * c.sz });
  if (self) aura(c, total, 0.85);
  if (G && self) { const gs = G.size; tween(durs[0] * 0.6, (k) => { G.size = gs * (1 - 0.55 * k); G.alpha = 1 - k; }).then(() => G.fade(0.15)); }
  EL.shed(headP, total, { rate: 18, s: 0.85, back: d.clone().multiplyScalar(-1) });
  for (let i = 0; i < passes.length; i++) {
    const [a, b] = passes[i], last = i === passes.length - 1, D = durs[i];
    c.sfx.whoosh(1.3);
    if (last) { c.stretch(Math.min(1, 0.36 / c.TM.dash)); c.brakeAt(D); }
    if (!last && !r.miss) { const AB = V().subVectors(b, a), kx = Math.min(0.95, Math.max(0.05, V().subVectors(Tw, a).dot(AB) / AB.lengthSq()));
      E.wait(D * kx).then(() => { c.hit({ frac: 0.2, final: false, at: Tw.clone() }); EL.burst(Tw, { n: 6, s: 0.85, speed: 3 }); art.boom(Tw, { s: 0.65, kind: 'small' }); }); }
    let lickAcc = 0;
    await tween(D, (k, dt) => { setPos(V().lerpVectors(a, b, i === 0 ? ease.in(k) : ease.inOut(k)));
      if (self) pose(A, { sx: 1.25, sy: 0.82 });
      lickAcc += dt; if (lickAcc > 0.05) { lickAcc = 0; art.lick(V(cur.x, 0, cur.z), { s: ghost ? 1.0 : 0.7 }); } });
  }
  c.stretch(1); if (off) off(); await head;
  // 3) CHẠM lượt cuối: khựng to → nổ cuộn lớn + nứt đất + sóng lửa toả + VẬT KHỔNG LỒ; địch bay
  if (self) pose(A, { sx: 1.45, sy: 0.65 });
  const at = c.at();
  await c.hit({ strong: true, at, frac: c.mini ? 1 : 0.6 });
  const g = c.ground();
  art.blast(g, { s: 1.15 * c.sz }); art.boom(at, { s: 1.1 * c.sz, kind: 'cone', dir: d });
  art.crack(g, { s: 1.0 * c.sz, dur: 2.0 }); art.shock(g, { s: 1, n: 18, speed: 6 });
  shake(0.45, 0.4);
  S.impact(at, 1);
  c.status();
  // 4) KẾT: tự lao → bật ngược (phản lực, chỉ là hình); bóng khổng lồ → tan ngay tại chỗ nổ
  if (ghost) { G.fade(0.35); await wait(0.3); unpose(A); }
  else if (self) {
    const back = A.body.position.clone();
    await tween(0.42, (k) => { A.body.position.lerpVectors(back, V(0, 0, 0), ease.out(k)); A.body.position.y = Math.sin(k * Math.PI) * 0.8; A.sprite.material.rotation = -k * Math.PI * 2 * (c.side.x >= 0 ? 1 : -1) * 0.5; });
    A.sprite.material.rotation = 0; A.body.position.set(0, 0, 0); pose(A, { sx: 1.25, sy: 0.8 }); dust(feet(A), 8);
    if (!c.mini) { A.flash('hurt', 0.25); art.smoke(A.worldTop(V()), { n: 3, s: 0.8 }); }
    await wait(0.12); unpose(A); A._moveLock = false;
  } else { await wait(0.2); unpose(A); }
  if (!c.mini) S.after(g);
  if (dodge) await dodge;
  await c.after(0.7);
}

// ═════════════ NẶNG · XA — FIRE BLAST · ĐẠI HOẢ (theo bản 1 — Đại Hỏa Tinh của 3d-skill-fire-new.js) ═════════════
// Ngôi sao KHÔNG phải hình dán: lõi lửa + 5 dòng lửa phụt ra 5 hướng, quay tròn → ngọn lửa hình sao mềm.
/** ngọn lửa hình sao tại pos() cỡ sz(): gọi mỗi khung trong tween; trả hàm tick(dt, spin) */
const STAR_ROT = 0;
function starFlame(c, pos, { pal = 1 } = {}) {
  const { art, E } = c; let rot = R(0, 6.28), acc = 0;
  return (sz, dt, spin) => {
    rot += dt * spin; acc += dt;
    const p = pos();
    const ax = (E.camR || V(1, 0, 0)).clone(), ay = (E.camU || V(0, 1, 0)).clone();
    const step = 0.016 / Math.max(0.5, E.k);
    while (acc > step) { acc -= step;
      for (let i = 0; i < 5; i++) { const a = rot + (i / 5) * Math.PI * 2, arm = V().addScaledVector(ax, Math.cos(a)).addScaledVector(ay, Math.sin(a));
        // lưỡi lửa XUÔI theo cánh sao (align theo vận tốc, không bốc lên) → 5 cánh rõ hình
        E.spawn({ cell: Math.random() < 0.5 ? 'wispT' : 'wisp', pos: p.clone().addScaledVector(arm, sz * 0.28), vel: arm.clone().multiplyScalar(sz * R(5, 7)), drag: 3, align: true, rot: STAR_ROT,
          size: [0.5 * sz, 1.0 * sz], sz: (q) => 1 - q * 0.3, life: R(0.16, 0.26), heat: R(1.0, 1.15), occ: 0.45, erode: 0.9 });
        if (Math.random() < 0.35) E.spawn({ layer: 'deep', cell: 'wisp', pos: p.clone().addScaledVector(arm, sz * 0.25), vel: arm.clone().multiplyScalar(sz * R(4, 6)), drag: 3, align: true, rot: STAR_ROT,
          size: [0.6 * sz, 1.1 * sz], life: R(0.18, 0.26), heat: R(0.95, 1.05), occ: 0.5, erode: 0.85 }); }
    }
  };
}
export async function fireBlast(c, P) {
  const { A, T, r, art, E } = c, d = c.dir, S = useEl(c, P), EL = S.EL;
  // 11/12: NHỊP = 1 ĐÒN cực lớn. TẦM theo chiêu Vừa đã chọn: Vừa xa → đứng xa NÉM ngôi sao (như cũ);
  // Vừa cận → con ÔM ngôi sao lửa trước ngực LAO VÀO, nổ ngay sát mặt địch rồi bật ngược.
  const reach = reachOf(P, r.seed), carry = reach === 'melee' && !c.mini;
  const dodge = c.dodge(1.1);
  const front = () => c.from().addScaledVector(d, 0.55).add(V(0, 0.1, 0));
  // 1) GỒNG: cảnh tối nhẹ, nửa sân lấm tấm đốm cháy, lửa bốc quanh người hút lên trước mặt → NGÔI SAO LỬA lớn dần (quay chậm)
  if (!c.mini) {
    tint('#6a2a08', 0.28, 0.3, 2.2, 0.6);
    art.ground(V().lerpVectors(c.ground(A), c.ground(), 0.55), { r: 2.2, n: 7, dur: 3.2, s: 0.55 });
  }
  let pos = front(), SZ = 0;
  const tick = starFlame(c, () => pos);
  const core = art.charge(() => pos, (c.mini ? 0.3 : c.TM.charge / c.sp) + 0.05, { s: 0.9 * c.sz });
  if (!c.mini) {
    const T0 = c.TM.charge / c.sp, fA = feet(A);
    c.sfx.charge(T0); if (S) S.gather(() => pos, T0);
    E.every(0.04, T0 * 0.8, () => { const a = R(0, 6.28); art.flame(V(fA.x + Math.cos(a) * 0.45, 0.2, fA.z + Math.sin(a) * 0.3), { vel: V().subVectors(pos, fA).normalize().multiplyScalar(2.2), s: 0.6, life: 0.4, core: Math.random() < 0.3 }); });
    await tween(T0, (k, dt) => { pos = front(); SZ = (0.25 + 0.75 * ease.out(k)) * c.sz; tick(SZ, dt, 2.5); pose(A, { sx: 0.95, sy: 1.06 }); });
  } else { await tween(0.3, (k, dt) => { pos = front(); SZ = 0.7 * c.sz * k; tick(SZ, dt, 3); }); }
  await core; unpose(A);
  // 2a) ÔM SAO LAO VÀO (Vừa cận)
  if (carry) {
    A._moveLock = true; dust(feet(A), 10);
    const to = contactAt(c, 0.35); if (r.miss) to.addScaledVector(c.side, 0.5);
    const D = c.dashT(0.45), from = A.body.position.clone(), off = ghostTrail(A, { every: 0.03, life: 0.3, op: 0.5, color: '#ffb050' });
    c.brakeAt(D); c.sfx.whoosh(1.3); aura(c, D, 0.7);
    let accS = 0;
    await tween(D, (k, dt) => { A.body.position.lerpVectors(from, to, ease.in(k)); pose(A, { sx: 1.2, sy: 0.85 }); pos = front(); tick(SZ, dt, 4 + 6 * k);
      accS += dt; if (accS > 0.05) { accS = 0; EL.unit(pos.clone(), { s: 0.8, life: 0.4, vel: d.clone().multiplyScalar(-2).add(V(R(-0.4, 0.4), R(0.3, 1), 0)), drag: 2 }); const w = A.group.position.clone().add(A.body.position); art.lick(V(w.x, 0, w.z), { s: 0.7 }); } });
    off();
    // dí ngôi sao vào mặt địch
    const aimC = c.at(), p0 = pos.clone();
    await tween(0.12, (k, dt) => { pos = V().lerpVectors(p0, aimC, k); tick(SZ * (1 + 0.3 * k), dt, 12); });
  } else {
  // 2) BAY: vồng lên, quay nhanh dần, có đuôi lửa
  const aim = c.at(); if (r.miss) aim.addScaledVector(d, 1.6).addScaledVector(c.side, 0.8);
  const a0 = pos.clone(), m = V().lerpVectors(a0, aim, 0.5).add(V(0, r.arc === 'lob' ? 1.3 : 0.55, 0)), fly = c.travel(0.6) * (c.mini ? 0.75 : 1.05);
  c.brakeAt(fly); c.sfx.whoosh(1.3);
  EL.shed(() => pos.clone(), fly, { rate: 16, s: 0.85, back: d.clone().multiplyScalar(-1) });   // ngôi sao rắc VẬT HOẠ TIẾT dọc đường bay
  const ball = art.ball((u) => { const q = 1 - u; return V().addScaledVector(a0, q * q).addScaledVector(m, 2 * q * u).addScaledVector(aim, u * u); }, { s: 0.75 * SZ / Math.max(0.3, c.sz), dur: fly, tail: 8 });
  await tween(fly, (k, dt) => { const q = 1 - k; pos = V().addScaledVector(a0, q * q).addScaledVector(m, 2 * q * k).addScaledVector(aim, k * k); tick(SZ, dt, 5 + 6 * k * r.spin); });
  await ball;
  }
  // 3) CHẠM: khựng → khối lửa lớn + 5 MẠCH LỬA chạy trên đất thành hình sao, cột lửa ở đỉnh sao + cột giữa + khói
  const hitP = c.at();
  await c.hit({ strong: true, frac: 1, at: hitP });
  const g = c.ground(), big = c.mini ? 0.6 : 1;
  art.boom(hitP, { s: 1.25 * c.sz * big, kind: 'round' }); art.blast(g, { s: 1.0 * c.sz * big });
  art.shock(g, { s: 0.9 * big, n: 16, speed: 5 });
  const rot0 = R(0, 6.28), L = 2.0 * big;
  for (let i = 0; i < 5; i++) {
    const a = rot0 + (i / 5) * Math.PI * 2, tip = V(g.x + Math.cos(a) * L, 0, g.z + Math.sin(a) * L * 0.8);
    if (!c.mini) for (let j = 1; j <= 3; j++) E.wait(0.12 * j).then(() => EL.unit(V().lerpVectors(g, tip, j / 3).setY(0.35), { s: 0.95, life: 0.6, vel: V(0, 1.6, 0), drag: 1.5 }));   // vật nở dọc 5 mạch sao
    E.tween(0.42, (u) => { const q = V().lerpVectors(g, tip, u); if (Math.random() < E.k) art.flame(V(q.x, 0.15, q.z), { vel: V(R(-0.2, 0.2), R(2.5, 3.8), R(-0.2, 0.2)), s: 0.8 * big, life: R(0.35, 0.5), drag: 0.8, core: Math.random() < 0.3 }); })
      .then(() => { if (!c.mini) art.pillar(tip, { dur: 0.75, s: 0.55, H: 2.2 }); art.scorch(tip, 0.9, 2.4); });
  }
  art.pillar(g, { dur: c.mini ? 0.4 : 0.95, s: 0.9 * big, H: 3.4 });
  art.smoke(hitP.clone().add(V(0, 2.2, 0)), { n: 4, s: 1.4 });
  if (S) { S.impact(hitP, 1); S.shapeBurst(hitP, 1, { pincer: (p, s) => fireDragons(c, p, { cuts: 2, s: 1.3 * s, cut: 0.18 }) }); }
  c.status();
  if (carry) {   // bật ngược khỏi vụ nổ
    const back = A.body.position.clone();
    await tween(0.4, (k) => { A.body.position.lerpVectors(back, V(0, 0, 0), ease.out(k)); A.body.position.y = Math.sin(k * Math.PI) * 0.7; });
    A.body.position.set(0, 0, 0); unpose(A); A._moveLock = false;
  }
  // 4) HẬU CHẤN: cháy âm ỉ quanh chân địch
  if (!c.mini) { art.ground(g, { r: 1.2, n: 5, dur: 2.6, s: 0.6 }); if (S) S.after(g); }
  if (dodge) await dodge;
  await c.after(1.1);
}

// ═════════════ MEGA — INFERNO OVERDRIVE · HOẢ NGỤC BÙNG NỔ ═════════════
/** P.parts = { 1: {R, roll}, 2: {...}, 3: {...} } — chiêu đã chọn ở 3 hàng dưới (gia vị). Không có thì bốc theo hạt giống. */
export async function infernoOverdrive(c, P) {
  const { A, T, r, art, E } = c, d = c.dir, side = c.side, parts = P.parts || {};
  // 11/12 (thầy chốt) Mega mang cả 3: VẬT (từ Nhẹ: sóng chở vật, lúc nổ 1 VẬT KHỔNG LỒ trùm sân) · TẦM (từ Vừa: cận = con cưỡi đầu sóng
  // lao vào; xa = đứng sau chỉ huy, phóng dòng vật theo sóng) · NHỊP (từ Nặng: liên hoàn = sóng đập 3 đợt rồi mới kết; 1 đòn = mọi thứ dồn về 1 vụ nổ)
  const S = useEl(c, P), EL = S.EL;
  const reach = reachOf(P, r.seed), rhythm = rhythmOf(P, r.seed);
  const lightMelee = reach === 'melee';
  const med = parts[2] ? SHAPE_TO_MED[parts[2].R.shapeTag] || 'punch' : ['punch', 'fang', 'thrower', 'spin'][r.seed % 4];
  const heavy = rhythm === 'combo' ? 'blitz' : 'blast';
  const dodge = c.dodge(3.0);
  // 1) GỒNG (dài): trời đỏ rực, bóng khổng lồ lửa sau lưng, vòng lửa quanh chân, con bay lên
  tint('#ff7a30', 0.35, 0.6, 3.6, 1.2);
  const G = E.k >= 0.6 ? makeProp('giant', { type: c.type, size: 2.2, unit: A }).aim(d).emitter(emitFire(c, 0.9), 34) : null;   // máy yếu: bỏ bóng khổng lồ
  const T0 = c.TM.charge / c.sp, fA = feet(A);
  for (let i = 0; i < 12; i++) { const an = (i / 12) * Math.PI * 2; E.wait(i * 0.06).then(() => art.lick(V(fA.x + Math.cos(an) * 1.1, 0, fA.z + Math.sin(an) * 0.8), { s: 1 })); }
  A._moveLock = true;
  const coreP = () => A.worldTop(V()).add(V(0, 0.5, 0)).addScaledVector(d, 0.3);
  const gat = c.gather(coreP, { s: 1.5, pose: false }); if (S) S.gather(coreP, T0);
  if (G) G.form(T0 * 0.9);
  await tween(T0, (k) => { A.body.position.y = ease.out(k) * 0.6; pose(A, { sx: 1 + 0.06 * Math.sin(k * 40), sy: 1 + 0.08 * k }); });
  await gat;
  if (G) await tween(0.25, (k) => { G.lean = 0.45 * k; });
  // 2) SÓNG BÃO LỬA: bức tường lửa cong rộng cả sân cuộn từ trước mặt con tràn qua địch
  const g0 = c.ground(A).addScaledVector(d, 0.6), gT = c.ground(T), Lw = V().subVectors(gT, g0).setY(0).length();
  const end = gT.clone().addScaledVector(d, 1.8), span = V().subVectors(end, g0).setY(0).length();
  const dur = Math.max(c.TM.travel, 1.6) / c.sp, W = 3.4, H = 2.6;
  const front = V(); let acc = 0, accL = 0, tick = 0;
  const reachU = Lw / span;
  let spiceDone = false, reached = false;
  if (lightMelee) { /* con cưỡi đầu sóng */ placeAt(A, A.group.position.clone().add(A.body.position)); }
  else EL.stream(() => c.from(), () => c.at().add(V(R(-0.3, 0.3), R(-0.2, 0.4), 0)), dur * 0.8, { rate: 14, s: 1.0, spread: 0.35, wob: 0.4 });   // Vừa xa: đứng sau phóng DÒNG VẬT theo sóng
  if (med === 'thrower') E.wait(0.1).then(() => art.jet(c.from(), V().copy(g0).add(V(0, 1.2, 0)).addScaledVector(d, 1.5), { dur: dur * 0.6, s: 0.8, spread: 2 }));
  if (med === 'spin') { const g = gT; E.tween(dur * reachU, (u) => { if (Math.random() < E.k) { const an = R(0, 6.28); art.flame(V(g.x + Math.cos(an) * 0.9, 0.4, g.z + Math.sin(an) * 0.7), { s: 0.7, life: 0.4, fn: (p, dt2, q) => { const a2 = an + q * 4; p.pos.set(g.x + Math.cos(a2) * 0.9, 0.4 + q * 0.4, g.z + Math.sin(a2) * 0.7); p.vel.set(0, 0, 0); } }); } T.body.position.x = Math.sin(E.time * 40) * 0.02; }); }
  const dodgeHit = r.miss;
  c.brakeAt(dur * reachU); c.sfx.stream(dur + 0.3);
  if (S) S.travel((u) => V().lerpVectors(g0, gT, u).add(V(0, 1.3, 0)), dur * reachU);
  await E.tween(dur, (u, dt) => {
    const e = ease.inOut(u); front.copy(g0).addScaledVector(d, e * span);
    acc += dt; accL += dt;
    const step = 0.013 / Math.max(0.45, E.k);
    while (acc > step) { acc -= step;
      const s0 = R(-1, 1), p = front.clone().addScaledVector(side, s0 * W).addScaledVector(d, -Math.abs(s0) * 0.6), hh = H * (1 - 0.35 * s0 * s0);
      const deep = Math.random() < 0.45;
      art.flame(p.clone().add(V(0, R(0, hh * 0.5), 0)), { deep, s: R(1.0, 1.35), life: R(0.45, 0.7), vel: V().addScaledVector(d, R(2.5, 4)).add(V(0, R(1.5, 3.2), 0)), drag: 1.2, core: Math.random() < 0.25 });
    }
    if (Math.random() < 0.12) art.smoke(front.clone().add(V(0, H + 0.4, 0)).addScaledVector(side, R(-W, W)), { n: 1, s: 1.5 });
    if (accL > 0.13) { accL = 0; for (let k = -1; k <= 1; k++) art.lick(front.clone().addScaledVector(side, k * W * 0.6 + R(-0.3, 0.3)).addScaledVector(d, -0.8).setY(0), { s: 1.1 }); }
    art.light(front.clone().add(V(0, 1.4, 0)), 14, 0.05);
    if (Math.random() < 0.35 * E.k) EL.unit(front.clone().addScaledVector(side, R(-W, W) * 0.8).add(V(0, R(0.4, H), 0)), { s: R(0.9, 1.3), life: R(0.4, 0.6), vel: V().addScaledVector(d, R(3, 4.5)).add(V(0, R(0.5, 1.5), 0)), drag: 1 });   // sóng CHỞ VẬT hoạ tiết
    if (lightMelee) { const w = front.clone().addScaledVector(d, -0.2).setY(0); if (!reached) placeAt(A, w.add(V(0, 0.9 + Math.sin(u * 20) * 0.05, 0))); }
    if (!spiceDone && u >= reachU - 0.12) { spiceDone = true; medSpice(c, med); }
    if (u >= reachU) { if (!reached) { reached = true; } tick += dt; if (tick > 0.2) { tick = 0; c.hit({ frac: 0.06, final: false, stop: false }); } }
    if (reached && !dodgeHit) T.body.position.y = Math.min(0.6, (u - reachU) * 2.4);
  });
  if (G) G.fade(0.5);
  // 3) KẾT theo chiêu Nặng đã chọn: tự lao xuyên như tên lửa (blitz) / ngôi sao lửa khổng lồ (blast) → KHỰNG to → nổ hoả ngục
  const hitP = c.at().add(V(0, 0.3, 0));
  if (heavy === 'blitz') {
    // NHỊP LIÊN HOÀN: 3 đợt đập (cận: con tự lao xuyên qua lại; xa: 3 vật to từ trời giáng xuống) rồi mới kết
    if (lightMelee) { const from = A.body.position.clone(), to = contactAt(c, 0); const head = art.head(() => A.worldCenter(V()), 0.4 + 3 * 0.28, { s: 1.4 });
      const off = ghostTrail(A, { every: 0.03, life: 0.3, op: 0.5, color: '#ffb050' });
      await tween(0.32, (k) => { A.body.position.lerpVectors(from, to.clone().setY(0.3), ease.in(k)); pose(A, { sx: 1.25, sy: 0.8 }); });
      const p0 = A.body.position.clone();
      for (let i = 0; i < 3; i++) { const sg = i % 2 ? -1 : 1;
        EL.burst(hitP, { n: 7, s: 1.0, speed: 3.4 }); EL.unit(hitP, { s: 2.2, life: 0.35, grow: false }); art.boom(hitP, { s: 0.8, kind: 'small' }); c.hit({ frac: 0.1, final: false, at: hitP.clone() }); shake(0.25, 0.2);
        await tween(0.26, (k) => { A.body.position.copy(p0).addScaledVector(c.side, Math.sin(k * Math.PI) * 0.9 * sg).addScaledVector(d, -Math.sin(k * Math.PI) * 0.5); }); }
      off(); await head;
    } else {
      for (let i = 0; i < 3; i++) { const p = hitP.clone().add(V((i - 1) * 0.5, 0, 0)), sky = p.clone().add(V(R(-1, 1), 4.5, 0));
        EL.unit(sky, { s: 2.0, life: 0.24, vel: V().subVectors(p, sky).divideScalar(0.24), grow: false }); await wait(0.24);
        EL.burst(p, { n: 7, s: 1.0, speed: 3.4 }); art.boom(p, { s: 0.85, kind: 'small' }); c.hit({ frac: 0.1, final: false, at: p }); shake(0.25, 0.2); await wait(0.1); }
    }
  } else {
    // NHỊP 1 ĐÒN: vật hoạ tiết từ khắp sân HÚT VỀ 1 điểm + NGÔI SAO LỬA khổng lồ lớn dần → 1 vụ nổ duy nhất
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, from = hitP.clone().add(V(Math.cos(a) * 4.5, Math.sin(a) * 2.2 + 0.8, Math.sin(a) * 1.5));
      EL.unit(from, { s: 1.0, life: 0.5, grow: false, vel: V().subVectors(hitP, from).divideScalar(0.5), fn: (p, dt, q) => { p.pos.lerpVectors(from, hitP, q * q); } }); }
    const tickS = starFlame(c, () => hitP); art.charge(() => hitP, 0.5, { s: 1.4 });
    await tween(0.5, (k, dt) => tickS((0.6 + 1.9 * ease.out(k)), dt, 6));
  }
  await c.hit({ strong: true, frac: 0.4, at: hitP });
  T.body.position.y = 0;
  const g = c.ground();
  flashScreen(0.18, 0.4, '#ffd08a'); edgeGlow();
  art.blast(g, { s: 1.3 }); art.boom(hitP, { s: 1.0, kind: 'round' }); art.pillar(g, { dur: 1.0, s: 1.2, H: 4.5 });
  art.crack(g, { s: 1.3, dur: 2.6 }); art.shock(g, { s: 1.3, n: 22, speed: 7 });
  for (let i = 0; i < 4; i++) { const an = (i / 4) * Math.PI * 2 + 0.3; E.wait(0.1 + i * 0.07).then(() => art.pillar(V(g.x + Math.cos(an) * 2, 0, g.z + Math.sin(an) * 1.5), { dur: 0.7, s: 0.6, H: 2.4 })); }
  art.ground(g, { r: 2.6, n: 12, dur: 2.6, s: 0.7 });
  shake(0.6, 0.6);
  S.impact(hitP, 1.15);   // VẬT KHỔNG LỒ trùm sân
  c.status(1);
  // KẾT CUỐI: SÓNG LỬA LAN RA CẢ MÀN HÌNH — vòng tường lửa toả từ chỗ địch ra tận mép sân (qua cả chỗ con đứng)
  { let acc = 0; const RMAX = 9; await wait(0.2); c.sfx.stream(1.5); c.sfx.rumble(1.4);
    await E.tween(1.4, (u, dt) => { const rad = 0.8 + RMAX * (u * 0.75 + 0.25 * ease.out(u)), hgt = 1.9 * (1 - u * 0.5); acc += dt; const step = 0.0065 / Math.max(0.45, E.k);
      while (acc > step) { acc -= step; const a = R(0, 6.28), p = V(g.x + Math.cos(a) * rad, 0.15, g.z + Math.sin(a) * rad * 0.85);
        art.flame(p, { deep: Math.random() < 0.4, vel: V(Math.cos(a) * 1.6, hgt * R(1.6, 2.6), Math.sin(a) * 1.4), s: R(1.0, 1.4) * (1 - u * 0.3), life: R(0.3, 0.45), drag: 1.5, core: Math.random() < 0.3 }); }
      if (Math.random() < 0.45 * E.k) { const a = R(0, 6.28); EL.unit(V(g.x + Math.cos(a) * rad, R(0.4, 1.6), g.z + Math.sin(a) * rad * 0.85), { s: R(0.9, 1.3), life: 0.4, vel: V(Math.cos(a) * 4, 1, Math.sin(a) * 3.4), drag: 1 }); }   // sóng cuối chở vật toả ra
      if (Math.random() < 0.2) { const a = R(0, 6.28); art.smoke(V(g.x + Math.cos(a) * rad, 1.6, g.z + Math.sin(a) * rad * 0.85), { n: 1, s: 1.3 }); }
      art.light(V(g.x, 1, g.z), 14 * (1 - u), 0.05); }); }
  S.after(g);
  await wait(0.2);
  await home(A, 0.55, 0.8); A._moveLock = false;
  if (dodge) await dodge;
  await c.after();
}
/** HÌNH DÁNG (từ chiêu Vừa đã chọn) → chi tiết góp vào lúc sóng ập tới địch */
const SHAPE_TO_MED = { cone: 'punch', pincer: 'fang', line: 'thrower', ring: 'spin' };
function medSpice(c, med) {
  const { art, E } = c, d = c.dir, at = c.at();
  if (med === 'punch') {   // Hoả Quyền: 3 cú đấm lửa loé liên tiếp trên người địch giữa sóng
    for (let i = 0; i < 3; i++) E.wait(i * 0.12).then(() => art.punch(c.at().add(V(R(-0.25, 0.25), R(-0.2, 0.35), 0)), { s: 1.3, dir: d }));
  } else if (med === 'fang') {   // Nanh Lửa: 2 rồng lửa lớn cắt chéo qua địch giữa sóng rồi khép
    fireDragons(c, at, { cuts: 3, s: 1.7, cut: 0.2 });
  }
}
/** Mega: mép màn hình rực cam rồi tắt (sóng lửa tràn ra tận mép) */
function edgeGlow() {
  if (typeof document === 'undefined') return;
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:39;opacity:0;transform:scale(0.55);background:radial-gradient(ellipse at center, rgba(255,140,40,0) 35%, rgba(255,110,20,0.55) 70%, rgba(255,60,0,0.85) 100%);transition:opacity .25s ease-out, transform 1.1s ease-out';
  document.body.appendChild(el); void el.offsetWidth; el.style.opacity = '1'; el.style.transform = 'scale(1.15)';
  setTimeout(() => { el.style.transition = 'opacity 1.1s ease-in'; el.style.opacity = '0'; setTimeout(() => el.remove(), 1200); }, 600);
}
