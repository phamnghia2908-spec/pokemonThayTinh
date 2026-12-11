/**
 * 3d-tree-moves.js — BẢNG 28 ĐỘNG TÁC Pokémon cho hệ cây chiêu mới (08/12/2026, bản thử)
 *
 *  Thầy chốt 08/12: chiêu = ĐỘNG TÁC (file này) + HOẠ TIẾT HỆ (3d-tree-<hệ>.js) + PHẢN ỨNG KHI TRÚNG (file này).
 *  File RIÊNG, chưa ghép vào game. Dùng đúng PkmSprite của game (group / body / sprite / squash / flash / makeGhost)
 *  và các hàm hiệu ứng sẵn có trong 3d-skill.js → khi thầy duyệt, ghép vào trận không phải viết lại.
 *
 *  4 nhóm (28 động tác):
 *   ATK  — vào đòn cận chiến (8)   : người ra chiêu làm, gọi c.onContact(mạnh?) đúng lúc chạm.
 *   CAST — ra chiêu tại chỗ (6)    : người ra chiêu làm, gọi c.onRelease() lúc phóng chiêu (bay tới mục tiêu)
 *                                    hoặc tự vẽ đường đi (sóng đất / từ trời) rồi gọi c.onContact().
 *   DEF  — né & phòng thủ (6)      : MỤC TIÊU làm khi chiêu TRƯỢT (MISS) hoặc chiêu thủ; c.t = số giây tới lúc chiêu tới.
 *   HIT  — trúng đòn (8)           : MỤC TIÊU làm đúng lúc trúng.
 *
 *  Biến thể theo DÁNG CƠ THỂ (3d-data-shape.js): 2 chân chạy nhún · 4 chân phi nước đại · rắn/cá trườn uốn ·
 *  có cánh bay là là · thân tròn LĂN. Con có cánh không độn thổ được → đổi sang bay sà sát đất.
 *
 *  XOÁY LỐC (thay kiểu cũ xoay ảnh tròn như cánh quạt — thầy chê xấu): Pokémon QUAY QUANH TRỤC ĐỨNG như con quay
 *  (ảnh hẹp lại – lật mặt trước/sau – nở ra), bên ngoài có PHỄU LỐC sọc gió + bụi cuốn.
 *
 *  Ghi chú ghép game: trong lúc quay (lốc / quay tròn) file này đặt u._moveLock = true → vòng "quay mặt về nhau"
 *  của trận phải bỏ qua con đó (trang thử đã làm vậy).
 */
import { THREE, Core, shake } from './3d-core.js';
import { tween, wait, emit, glow, shockRing, sparkBurst, dust as dust0, popText, typeColors, FXU } from './3d-skill.js';
/** 09/12: bụi chân mặc định = bụi cũ (cộng sáng → trên nền cát trông vàng như lửa). Khi ra chiêu cây mới, 3d-tree-skill.js gắn MOVE_FX.dust = khói/bụi mềm của hệ đó. */
export const MOVE_FX = { dust: null };
const dust = (p, n) => (MOVE_FX.dust ? MOVE_FX.dust(p, n) : dust0(p, n));
import { bodyShape } from './3d-data-shape.js';

const { ease, dirFlat, removeObj, canvasTex } = FXU;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);
const C = (c) => new THREE.Color(c);
const DIRT = [C('#7a5a38'), C('#a8834f'), C('#58402a')];
const WHITE = C('#ffffff');

// ───────────── dáng cơ thể → kiểu di chuyển ─────────────
/** 'biped' | 'quad' | 'serpent' | 'fish' | 'wing' | 'round' */
export function moveKind(u) {
  const s = bodyShape(u.id);
  if (s === 2) return 'serpent';
  if (s === 3) return 'fish';
  if (s === 9 || s === 13 || u.flaps) return 'wing';
  if (s === 8) return 'quad';
  if (s === 1 || s === 5 || s === 11) return 'round';
  return 'biped';
}
export const KIND_VN = { biped: '2 chân', quad: '4 chân', serpent: 'thân rắn', fish: 'thân cá', wing: 'có cánh', round: 'thân tròn' };

// ───────────── tư thế (chạy SAU vòng cập nhật hình → ép được độ co giãn / quay / màu mỗi khung) ─────────────
const posed = new Set();
let poseTick = null;
function pose(u, o) {
  if (!u._pose) u._pose = { sx: 1, sy: 1 };
  Object.assign(u._pose, o);
  if (o.spin !== undefined && u._pose.v0 === undefined) { u._pose.v0 = u.view; u._pose.f0 = u.flip; u._moveLock = true; }
  posed.add(u);
  if (!poseTick) poseTick = Core.onTick(() => {
    for (const w of posed) {
      const p = w._pose; if (!p) { posed.delete(w); continue; }
      let k = 1;
      if (p.spin !== undefined && p.spin !== null) {
        const c = Math.cos(p.spin), back = c < 0;
        const vw = back ? (p.v0 === 'front' ? 'back' : 'front') : p.v0, fl = back ? !p.f0 : p.f0;
        if (w.view !== vw || w.flip !== fl) w.setView(vw, fl);
        k = Math.max(0.07, Math.abs(c));
      }
      w.sprite.scale.x *= p.sx * k; w.sprite.scale.y *= p.sy;
      if (p.tint) w.mat.color.setRGB(p.tint[0], p.tint[1], p.tint[2]);
    }
  });
}
function unpose(u) {
  const p = u._pose; if (!p) return;
  if (p.v0 !== undefined) u.setView(p.v0, p.f0);
  if (p.tint) u.mat.color.setRGB(1, 1, 1);
  u._pose = null; u._moveLock = false; posed.delete(u);
}

// ───────────── tiện ích vị trí ─────────────
const sideOf = (d) => V(-d.z, 0, d.x);
const feet = (u) => V().copy(u.group.position).add(V(u.body.position.x, 0, u.body.position.z));
const center = (u) => u.worldCenter(V());
function camAxes() { const q = Core.camera.quaternion; return { r: V(1, 0, 0).applyQuaternion(q), u: V(0, 1, 0).applyQuaternion(q) }; }
/** chỗ đứng đánh trước mặt mục tiêu (toạ độ body của A) */
function contact(A, T, dir, extra = 0) {
  const gap = Math.max(0.55, T.width * 0.42 + A.width * 0.22) + extra;
  return V().subVectors(T.group.position, A.group.position).setY(0).addScaledVector(dir, -gap);
}
/** chỗ ngay SAU LƯNG mục tiêu */
function behind(A, T, dir, extra = 0) {
  const gap = Math.max(0.75, T.width * 0.45 + A.width * 0.3) + extra;
  return V().subVectors(T.group.position, A.group.position).setY(0).addScaledVector(dir, gap).addScaledVector(sideOf(dir), 0.55);
}
const atT = (A, T) => V().subVectors(T.group.position, A.group.position).setY(0);
const colors = (type) => { const c = typeColors(type || 'normal'); return [c[0], c[1] || c[0]]; };

// ───────────── hình vẽ phụ (canvas, vẽ 1 lần) ─────────────
const TX = {};
const texHole = () => TX.hole || (TX.hole = canvasTex(128, (g, s) => {
  const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  r.addColorStop(0, 'rgba(28,18,10,.95)'); r.addColorStop(0.5, 'rgba(48,32,18,.9)'); r.addColorStop(0.68, 'rgba(110,80,48,.75)');
  r.addColorStop(0.82, 'rgba(150,115,70,.45)'); r.addColorStop(1, 'rgba(150,115,70,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s);
}));
const texShadow = () => TX.sh || (TX.sh = canvasTex(128, (g, s) => {
  const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  r.addColorStop(0, 'rgba(0,0,0,.55)'); r.addColorStop(0.6, 'rgba(0,0,0,.35)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s);
}));
const texStar = () => TX.star || (TX.star = canvasTex(64, (g, s) => {
  g.translate(s / 2, s / 2); g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 6; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? s * 0.18 : s * 0.42; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  g.closePath(); g.fill();
}));
const texShield = () => TX.shield || (TX.shield = canvasTex(256, (g, s) => {
  const c = s / 2; g.translate(c, c);
  const hex = (r) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); };
  const f = g.createRadialGradient(0, 0, 0, 0, 0, c); f.addColorStop(0, 'rgba(255,255,255,.08)'); f.addColorStop(0.8, 'rgba(255,255,255,.28)'); f.addColorStop(1, 'rgba(255,255,255,0)');
  hex(c * 0.92); g.fillStyle = f; g.fill(); g.lineWidth = 10; g.strokeStyle = 'rgba(255,255,255,.95)'; g.shadowColor = '#fff'; g.shadowBlur = 14; g.stroke();
  g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * c * 0.9, Math.sin(a) * c * 0.9); g.stroke(); }
  hex(c * 0.45); g.stroke();
}));
/** sọc gió xiên (lặp liền mạch cả 2 chiều) cho phễu lốc */
const texWind = () => TX.wind || (TX.wind = (() => { const t = canvasTex(128, (g, s) => {
  g.clearRect(0, 0, s, s); g.lineCap = 'round'; g.shadowColor = '#fff'; g.shadowBlur = 5;
  for (let i = -s; i < s * 2; i += 32) for (const [dx, w, a] of [[0, 6, 0.95], [16, 2.5, 0.5]]) {
    g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w; g.beginPath(); g.moveTo(i + dx, 0); g.lineTo(i + dx + s * 0.5, s); g.stroke(); }
}); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })());
/** vật phẳng nằm trên đất (lỗ, bóng) — trả về mesh */
function decal(map, pos, size, { color = '#ffffff', op = 1, add = false, order = 3 } = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity: op, depthWrite: false,
    blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2; m.position.set(pos.x, 0.025, pos.z); m.scale.setScalar(size); m.renderOrder = order;
  Core.scene.add(m); return m;
}
function kill(o) { if (!o) return; o.geometry?.dispose?.(); removeObj(o); }
function fadeKill(o, dur = 0.4) { const o0 = o.material.opacity; return tween(dur, (k) => { o.material.opacity = o0 * (1 - k); }).then(() => kill(o)); }

// ───────────── khối động tác dùng chung ─────────────
/** bóng mờ (ảnh tàn) — dùng CHÍNH hình Pokémon; trả về hàm dừng */
function ghostTrail(u, { every = 0.04, life = 0.3, color = '#ffffff', op = 0.5, add = true } = {}) {
  let t = 0; const col = C(color);
  const off = Core.onTick((dt) => {
    t += dt; if (t < every) return; t = 0;
    const g = u.makeGhost && u.makeGhost(col); if (!g) return;
    g.material.rotation = u.sprite.material.rotation;   // giữ góc nghiêng/lăn (ảnh neo ở chân → không chép góc thì ảnh tàn lệch chỗ)
    if (!add) { g.material.blending = THREE.NormalBlending; g.material.needsUpdate = true; }
    g.material.opacity = op; g.renderOrder = 13; Core.scene.add(g);
    tween(life, (k) => { g.material.opacity = op * (1 - k); }).then(() => removeObj(g));
  });
  return off;
}
/** lấy đà: lùi nhẹ + nén người */
async function windup(A, dir, dur = 0.24, back = 0.35) {
  dust(feet(A), 6);
  await tween(dur, (k) => { const e = ease.out(k); A.body.position.set(-dir.x * back * e, A.body.position.y, -dir.z * back * e); pose(A, { sx: 1 + 0.16 * e, sy: 1 - 0.14 * e }); });
  A.flash('glow', 0.2); pose(A, { sx: 1, sy: 1 });
}
/** về chỗ (nhảy vòng nhỏ) */
async function home(u, dur = 0.34, h = 0.45) {
  const from = u.body.position.clone(), r0 = u.sprite.material.rotation;
  await tween(dur, (k) => { const e = ease.inOut(k); u.body.position.set(from.x * (1 - e), from.y * (1 - e) + Math.sin(k * Math.PI) * h, from.z * (1 - e)); u.sprite.material.rotation = r0 * (1 - e); });
  u.body.position.set(0, 0, 0); u.sprite.material.rotation = 0; unpose(u);
}
/** dáng chạy theo kiểu cơ thể — gọi mỗi khung SAU khi đã đặt vị trí body */
function gait(u, kind, dt, side, st, amp = 1) {
  st.t = (st.t || 0) + dt;
  if (kind === 'biped') { u.body.position.y = Math.abs(Math.sin(st.t * 17)) * 0.17 * amp; pose(u, { sx: 0.94, sy: 1.06 }); u.sprite.material.rotation = Math.sin(st.t * 17) * 0.06; }
  else if (kind === 'quad') { const ph = Math.sin(st.t * 13); u.body.position.y = Math.max(0, ph) * 0.45 * amp; pose(u, { sx: 1 + 0.15 * ph, sy: 1 - 0.13 * ph }); }
  else if (kind === 'serpent' || kind === 'fish') {
    const w = Math.sin(st.t * 14); u.body.position.addScaledVector(side, w * 0.22 * amp);
    u.body.position.y = kind === 'fish' ? Math.abs(Math.sin(st.t * 9)) * 0.4 * amp : 0;
    pose(u, { sx: 1.12 + 0.08 * w, sy: 0.86 }); u.sprite.material.rotation = w * 0.14;
  } else if (kind === 'wing') { u.body.position.y = 0.55 + Math.sin(st.t * 7) * 0.12; pose(u, { sx: 1 + Math.sin(st.t * 32) * 0.09, sy: 0.95 }); }
  else if (kind === 'round') {
    // LĂN: quay quanh TÂM thân (bù vị trí vì ảnh neo ở chân)
    st.r = (st.r || 0) + dt * 15 * amp; const th = -st.r, h = u.height * 0.5, { r, u: up } = camAxes();
    u.sprite.material.rotation = th;
    u.body.position.addScaledVector(r, Math.sin(th) * h).addScaledVector(up, h * (1 - Math.cos(th)));
    u.body.position.y += Math.abs(Math.sin(st.t * 9)) * 0.12;
  }
  if (kind !== 'wing') { st.d = (st.d || 0) + dt; if (st.d > 0.07) { st.d = 0; dust(feet(u), 2); } }
}
/** đi từ chỗ hiện tại tới `to` (toạ độ body) theo dáng cơ thể */
async function travel(u, to, dur, kind, side, { ease: ez = (q) => q, ghosts = false, color = '#ffffff' } = {}) {
  const from = u.body.position.clone().setY(0), st = {}, off = ghosts ? ghostTrail(u, { every: 0.05, life: 0.22, op: 0.22, color }) : null;
  await tween(dur, (k, dt) => { u.body.position.lerpVectors(from, to, ez(k)); gait(u, kind, dt, side, st); });
  if (off) off(); if (kind !== 'wing') u.body.position.y = 0; u.sprite.material.rotation = 0; pose(u, { sx: 1, sy: 1 });
}
/** BIẾN MẤT kiểu dịch chuyển: ép thành vạch dọc mảnh + mờ + loé (out=false → hiện ra ngược lại) */
async function blink(u, out, type, dur = 0.2) {
  const [c1, c2] = colors(type), at = center(u);
  if (u.mat.opacity >= 1) u.setOpacity(0.999);
  glow(at, c2, 1.6, 0.25, { grow: 1.6 });
  emit({ pos: at, count: 14, speed: [1, 3], colors: [c1, c2, WHITE], life: [0.2, 0.45], size: [0.25, 0], spread: 0.25 });
  shockRing(at, c2, 0.2, 1.6, 0.3, false);
  await tween(dur, (k) => { const e = out ? ease.in(k) : 1 - ease.out(k); pose(u, { sx: 1 - 0.94 * e, sy: 1 + 0.4 * e }); u.mat.opacity = 1 - e * 0.95; });
  if (out) { u.sprite.visible = false; u.shadow.visible = false; } else { u.setOpacity(1); pose(u, { sx: 1, sy: 1 }); }
}
function show(u) { u.sprite.visible = true; u.shadow.visible = true; }

/** PHỄU LỐC: nón sọc gió quay + bụi cuốn; trả về { obj, set(pos, s), stop() } */
function funnel(type, rad = 0.8, hgt = 2.2, s0 = 1) {
  const [c1, c2] = colors(type), grp = new THREE.Group();
  const mk = (col, op, rep, add, plain = false) => {
    const map = plain ? null : texWind().clone(); if (map) { map.needsUpdate = true; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(rep, 1); }
    const g = new THREE.CylinderGeometry(1, 0.34, 1, 28, 1, true); g.translate(0, 0.5, 0);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, color: col, transparent: true, opacity: op, depthWrite: false, side: plain ? THREE.DoubleSide : THREE.FrontSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
    m.renderOrder = 18; grp.add(m); return m;
  };
  const body = mk(C('#a08a64'), 0.2, 1, false, true), outer = mk(C('#5a4a34'), 0.78, 5, false), inner = mk(c2.clone().lerp(WHITE, 0.6), 0.6, 7, true);
  inner.scale.set(0.72, 0.95, 0.72); body.scale.set(0.96, 1, 0.96);
  Core.scene.add(grp);
  let s = 0, goal = s0, t = 0, dustT = 0;
  const off = Core.onTick((dt) => {
    t += dt; s += (goal - s) * Math.min(1, dt * 6);
    grp.scale.set(rad * s, hgt * Math.min(1, s * 1.4), rad * s);
    outer.rotation.y += dt * 9; inner.rotation.y += dt * 14;
    outer.material.map.offset.x += dt * 1.6; inner.material.map.offset.x += dt * 2.6; outer.material.map.offset.y -= dt * 0.9; inner.material.map.offset.y -= dt * 1.4;
    dustT += dt;
    if (dustT > 0.05 && s > 0.2) {
      dustT = 0; const p = grp.position;
      emit({ pos: V(p.x, 0.15, p.z), count: 3, speed: [1.5, 3], colors: [C('#d8c8a6'), C('#bba67c'), c1], life: [0.3, 0.6], size: [0.35 * rad * s, 0.7 * rad * s], drag: 2, spread: 0.7 * rad * s, flatY: true, up: 1.6 });
    }
  });
  return { obj: grp, set(p) { grp.position.set(p.x, 0, p.z); }, size(v) { goal = v; },
    async stop(d = 0.3) { goal = 0; await wait(d); off(); grp.children.forEach((m) => { m.material.map?.dispose(); m.geometry.dispose(); m.material.dispose(); }); Core.scene.remove(grp); } };
}

// ───────────── chiêu giả để thử (bay tới / trúng) — dùng cho trang thử & mặc định ─────────────
/** quả cầu năng lượng bay A → T; pass = bay xuyên qua (trượt). Trả Promise lúc tới mục tiêu */
export function orb(A, T, type, { dur = 0.45, pass = false, from = null } = {}) {
  const [c1, c2] = colors(type), a = from || center(A), b = center(T), s = glow(a, c2, 0.9), core = glow(a, WHITE, 0.45);
  const d = V().subVectors(b, a);
  let arrived = null; const p = new Promise((r) => (arrived = r));
  tween(pass ? dur * 1.7 : dur, (k) => {
    const q = pass ? k * 1.7 : k, pos = V().copy(a).addScaledVector(d, q); pos.y += Math.sin(Math.min(1, q) * Math.PI) * 0.4;
    s.position.copy(pos); core.position.copy(pos);
    emit({ pos, count: 2, speed: [0.2, 0.8], colors: [c1, c2], life: [0.15, 0.3], size: [0.45, 0], spread: 0.1 });
    if (q >= 1 && arrived) { arrived(); arrived = null; }
    if (pass) { const o = q > 1.3 ? 1 - (q - 1.3) / 0.4 : 1; s.material.opacity = o; core.material.opacity = o; }
  }).then(() => { if (arrived) arrived(); removeObj(s); removeObj(core); });
  return p;
}
/** trúng đòn chung (chớp + tia + rung nhẹ) */
export function impactAt(T, type, strong = false) {
  const [c1, c2] = colors(type), hp = center(T);
  glow(hp, c2, strong ? 2.4 : 1.5, 0.22, { grow: 1.5 });
  sparkBurst(hp, [c1, c2], strong ? 34 : 16, strong ? 1 : 0.7);
  T.flash('white', strong ? 0.16 : 0.1);
  shake(strong ? 0.22 : 0.08, strong ? 0.25 : 0.12);
}
/** phản ứng nhẹ mặc định khi bị chạm (giật lùi + co người) */
export function flinch(T, dir, strong = false) {
  T.squash.set(strong ? 1.25 : 1.12, strong ? 0.8 : 0.9);
  FXU.knockback(T, dir, strong ? 0.5 : 0.22, strong ? 0.4 : 0.22);
}

// ═════════════════════════════ 28 ĐỘNG TÁC ═════════════════════════════
export const MOVES = [
  // ───── NHÓM 1: VÀO ĐÒN (cận chiến) ─────
  { key: 'dash', g: 'atk', n: 'Lao thẳng', d: 'Lấy đà rồi lao thẳng tới. Theo dáng: 2 chân chạy nhún · 4 chân phi nước đại · rắn/cá trườn uốn · có cánh bay là là · thân tròn LĂN tới.',
    async run(c) { const { A, T } = c, dir = dirFlat(A, T), side = sideOf(dir), k = moveKind(A);
      await windup(A, dir);
      await travel(A, contact(A, T, dir), k === 'serpent' || k === 'fish' ? 0.5 : k === 'round' ? 0.45 : 0.36, k, side, { ease: (q) => q * q * 0.5 + q * 0.5, ghosts: true });
      await c.onContact(true); await wait(0.12); await home(A, 0.36, k === 'serpent' ? 0.1 : 0.45); } },

  { key: 'zigzag', g: 'atk', n: 'Zig zag', d: 'Lướt ZÍCH ZẮC 4 nhịp sang trái – phải (mỗi nhịp đạp đất tung bụi, để ảnh mờ) rồi đâm thẳng vào mục tiêu — khó đoán hướng.',
    async run(c) { const { A, T } = c, dir = dirFlat(A, T), side = sideOf(dir), end = contact(A, T, dir), k = moveKind(A), [c1] = colors(c.type);
      await windup(A, dir, 0.18, 0.2);
      const off = ghostTrail(A, { every: 0.03, life: 0.3, op: 0.45, color: '#' + c1.getHexString() });
      const N = 4;
      for (let i = 1; i <= N; i++) {
        const q = i / (N + 1), to = V().copy(end).multiplyScalar(q).addScaledVector(side, (i % 2 ? 1 : -1) * 1.0);
        const from = A.body.position.clone();
        await tween(0.1, (t) => { A.body.position.lerpVectors(from, to, ease.out(t)); A.body.position.y = k === 'wing' ? 0.5 : Math.sin(t * Math.PI) * 0.18; pose(A, { sx: 0.85, sy: 1.12 }); A.sprite.material.rotation = (i % 2 ? -1 : 1) * 0.18; });
        if (k !== 'wing') dust(feet(A), 6); pose(A, { sx: 1.15, sy: 0.88 }); await wait(0.04);
      }
      const from = A.body.position.clone();
      await tween(0.11, (t) => { A.body.position.lerpVectors(from, end, ease.in(t)); A.sprite.material.rotation = 0; pose(A, { sx: 0.82, sy: 1.15 }); });
      off(); await c.onContact(true); await wait(0.1); await home(A); } },

  { key: 'leap', g: 'atk', n: 'Nhảy vòng cung', d: 'Nén người thật thấp rồi bật một vòng cung CAO, rơi thẳng xuống đè lên mục tiêu (rắn thì cuộn lò xo bật lên, có cánh thì vỗ cánh lượn vòng).',
    async run(c) { const { A, T } = c, dir = dirFlat(A, T), k = moveKind(A), land = contact(A, T, dir, -0.25), H = 2.6;
      dust(feet(A), 8);
      await tween(0.28, (t) => { const e = ease.out(t); pose(A, k === 'serpent' ? { sx: 0.7 + 0.1 * Math.sin(t * 40), sy: 1.3 - 0.6 * e } : { sx: 1 + 0.3 * e, sy: 1 - 0.32 * e }); });
      shockRing(feet(A), C('#e8dcc0'), 0.3, 1.8, 0.35, true);
      const from = A.body.position.clone(), off = ghostTrail(A, { every: 0.05, life: 0.25, op: 0.3 });
      await tween(0.55, (t) => { A.body.position.lerpVectors(from, land, t); A.body.position.y = Math.sin(t * Math.PI) * H + (t > 0.5 ? 0 : 0);
        const up = t < 0.5; pose(A, up ? { sx: 0.82, sy: 1.22 } : { sx: 0.78, sy: 1.28 }); if (k === 'wing') pose(A, { sx: 1 + Math.sin(t * 60) * 0.12, sy: 1 }); });
      off(); A.body.position.y = 0; pose(A, { sx: 1.4, sy: 0.65 }); dust(feet(A), 18); shockRing(feet(A), C('#e8dcc0'), 0.4, 2.8, 0.45, true); shake(0.15, 0.2);
      await c.onContact(true); await wait(0.12); pose(A, { sx: 1, sy: 1 }); await home(A, 0.4, 0.8); } },

  { key: 'teleport', g: 'atk', n: 'Dịch chuyển ra sau lưng', d: 'Biến mất thành một VẠCH SÁNG mảnh + loé, hiện ra ngay SAU LƯNG mục tiêu, quay lại đánh, rồi biến về chỗ cũ.',
    async run(c) { const { A, T } = c, dir = dirFlat(A, T);
      await blink(A, true, c.type);
      await wait(0.14);
      A.body.position.copy(behind(A, T, dir)); show(A);
      const v0 = A.view, f0 = A.flip; A._moveLock = true; A.setView(v0 === 'back' ? 'front' : 'back', !f0);
      await blink(A, false, c.type, 0.16);
      const b = A.body.position.clone();
      await tween(0.1, (t) => { A.body.position.copy(b).addScaledVector(dir, -Math.sin(t * Math.PI) * 0.45); });
      await c.onContact(true); await wait(0.15);
      await blink(A, true, c.type, 0.16); A.body.position.set(0, 0, 0); show(A); A.setView(v0, f0); A._moveLock = false;
      await blink(A, false, c.type, 0.16); unpose(A); } },

  { key: 'skydive', g: 'atk', n: 'Bay cao rồi bổ xuống', d: 'Bật vút lên TRỜI (ra khỏi khung hình), bóng đen dưới chân mục tiêu lớn dần báo trước, rồi BỔ NHÀO thẳng xuống — đất rung, bụi toả vòng.',
    async run(c) { const { A, T } = c, dir = dirFlat(A, T), k = moveKind(A), [c1, c2] = colors(c.type);
      dust(feet(A), 10); await tween(0.2, (t) => pose(A, { sx: 1 + 0.25 * t, sy: 1 - 0.28 * t }));
      shockRing(feet(A), C('#e8dcc0'), 0.3, 2.2, 0.4, true); emit({ pos: feet(A).setY(0.2), count: 16, dir: V(0, 1, 0), cone: 0.35, speed: [3, 6], colors: [C('#e6d7b0'), WHITE], life: [0.3, 0.6], size: [0.4, 0], drag: 2 });
      const off = ghostTrail(A, { every: 0.04, life: 0.25, op: 0.35, color: '#' + c1.getHexString() }), f0 = A.body.position.clone(), top = contact(A, T, dir, -0.35).setY(6.5);
      await tween(0.32, (t) => { const e = ease.out(t); A.body.position.lerpVectors(f0, top, e * 0.3); A.body.position.y = 6.5 * e; pose(A, { sx: 0.78, sy: 1.3 }); });
      off(); A.shadow.visible = false;
      const sh = decal(texShadow(), T.group.position, 0.3);
      await tween(0.45, (t) => { sh.scale.setScalar(0.4 + 2.2 * t); });
      const f1 = A.body.position.clone(), land = contact(A, T, dir, -0.35), off2 = ghostTrail(A, { every: 0.03, life: 0.3, op: 0.45, color: '#' + c2.getHexString() });
      A.shadow.visible = true;
      await tween(0.16, (t) => { A.body.position.lerpVectors(f1, land, ease.in(t)); pose(A, { sx: 0.72, sy: 1.38 }); });
      off2(); kill(sh); A.body.position.y = 0; pose(A, { sx: 1.4, sy: 0.62 });
      const g = feet(A); dust(g, 24); shockRing(g, c1, 0.4, 3.8, 0.5, true); shockRing(g, C('#e8dcc0'), 0.3, 2.4, 0.4, true);
      emit({ pos: g.clone().setY(0.2), spread: 0.9, flatY: true, count: 18, dir: V(0, 1, 0), cone: 0.5, speed: [3, 5.5], colors: DIRT, life: [0.4, 0.8], size: [0.3, 0.12], gravity: 9 });
      shake(0.3, 0.3); await c.onContact(true); await wait(0.15); pose(A, { sx: 1, sy: 1 }); await home(A, 0.4, k === 'serpent' ? 0.2 : 0.7); } },

  { key: 'burrow', g: 'atk', n: 'Độn thổ rồi chui lên', d: 'Đào đất CHUI XUỐNG (để lại lỗ), một ụ đất chạy ngầm tới dưới chân mục tiêu, đất rung, rồi BẬT LÊN từ dưới hất tung mục tiêu. Con có cánh: bay sà sát đất rồi hất từ dưới lên.',
    async run(c) { const { A, T } = c, dir = dirFlat(A, T), k = moveKind(A), side = sideOf(dir);
      if (k === 'wing') { // không đào được → sà sát đất, đuôi bụi, móc từ dưới lên
        const to = contact(A, T, dir, 0.1), st = {}; await windup(A, dir, 0.18, 0.2);
        const from = A.body.position.clone();
        await tween(0.42, (t, dt) => { A.body.position.lerpVectors(from, to, ease.inOut(t)); A.body.position.y = 0.12; pose(A, { sx: 1.18, sy: 0.84 }); st.d = (st.d || 0) + dt; if (st.d > 0.04) { st.d = 0; dust(feet(A), 3); } });
        await tween(0.14, (t) => { A.body.position.y = 0.12 + ease.out(t) * 1.2; pose(A, { sx: 0.8, sy: 1.25 }); });
        await c.onContact(true, 'up'); await wait(0.15); await home(A, 0.4, 0.5); return; }
      const h = A.height * 1.15, hole0 = decal(texHole(), feet(A), 0.1);
      // 1) đào xuống
      await tween(0.5, (t, dt) => { A.body.position.y = -h * ease.in(t); A.body.position.x = Math.sin(t * 60) * 0.04; hole0.scale.setScalar(0.2 + Math.min(1, t * 2) * Math.max(1.1, A.width * 1.1));
        if (Math.random() < 0.6) emit({ pos: feet(A).setY(0.15), count: 2, dir: V(0, 1, 0), cone: 0.8, speed: [2, 4], colors: DIRT, life: [0.4, 0.7], size: [0.28, 0.1], gravity: 9 }); });
      A.shadow.visible = false; A.sprite.visible = false;
      // 2) ụ đất chạy ngầm
      const mound = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#8f6c44', flatShading: true }));
      Core.scene.add(mound); mound.scale.set(1, 0.55, 1);
      const p0 = feet(A), p1 = V().copy(T.group.position).addScaledVector(dir, -0.05);
      await tween(0.7, (t, dt) => { const p = V().lerpVectors(p0, p1, ease.inOut(t)).addScaledVector(side, Math.sin(t * Math.PI * 3) * 0.25); mound.position.set(p.x, 0, p.z);
        mound.scale.y = 0.45 + Math.sin(t * 40) * 0.08; if (Math.random() < 0.7) emit({ pos: V(p.x, 0.12, p.z), count: 2, dir: V(0, 1, 0), cone: 0.9, speed: [1.2, 2.6], colors: DIRT, life: [0.3, 0.6], size: [0.25, 0.08], gravity: 8 }); });
      shake(0.12, 0.35);
      await tween(0.3, (t) => { T.body.position.x = Math.sin(t * 70) * 0.05; mound.scale.set(1 + t * 0.4, 0.5 + t * 0.4, 1 + t * 0.4); });
      T.body.position.x = 0; kill(mound);
      // 3) bật lên từ dưới
      const hole1 = decal(texHole(), T.group.position, Math.max(1.4, T.width * 1.3));
      A.body.position.copy(atT(A, T)).setY(-h); A.sprite.visible = true;
      const g = V().copy(T.group.position);
      emit({ pos: g.clone().setY(0.2), spread: 0.6, flatY: true, count: 30, dir: V(0, 1, 0), cone: 0.45, speed: [4, 8], colors: DIRT, life: [0.5, 0.9], size: [0.38, 0.12], gravity: 10 });
      dust(g, 16); shockRing(g, C('#a8834f'), 0.4, 3, 0.45, true); shake(0.3, 0.3);
      const cp = c.onContact(true, 'up');
      await tween(0.3, (t) => { A.body.position.y = -h + (h + 1.3) * ease.out(t); pose(A, { sx: 0.8, sy: 1.25 }); });
      await cp; A.shadow.visible = true;
      fadeKill(hole0, 0.8); fadeKill(hole1, 1.2);
      await home(A, 0.45, 0.6); } },

  { key: 'afterimage', g: 'atk', n: 'Lướt để lại ảnh tàn', d: 'Lướt CỰC NHANH, mỗi chỗ đi qua để lại ẢNH TÀN của chính Pokémon (mờ dần), đánh 3 phía (trái – phải – trước) chỉ trong chớp mắt (dùng cho hệ Thường, Giác Đấu, Bay).',
    async run(c) { const { A, T } = c, dir = dirFlat(A, T), side = sideOf(dir), [c1, c2] = colors(c.type), base = contact(A, T, dir);
      const off = ghostTrail(A, { every: 0.016, life: 0.5, op: 0.55, color: '#' + c2.getHexString(), add: false });
      const spots = [V().copy(base).addScaledVector(side, 1.0).addScaledVector(dir, 0.3), V().copy(base).addScaledVector(side, -1.0).addScaledVector(dir, 0.3), base];
      for (let i = 0; i < 3; i++) {
        const from = A.body.position.clone(), to = spots[i];
        await tween(0.09, (t) => { A.body.position.lerpVectors(from, to, ease.inOut(t)); pose(A, { sx: 0.8, sy: 1.15 }); });
        pose(A, { sx: 1.1, sy: 0.92 }); await c.onContact(i === 2); await wait(0.07);
      }
      await wait(0.1); const from = A.body.position.clone();
      await tween(0.16, (t) => { A.body.position.lerpVectors(from, V(), ease.inOut(t)); });
      off(); A.body.position.set(0, 0, 0); unpose(A); } },

  { key: 'tornado', g: 'atk', n: 'Xoáy lốc lao vào', d: 'MỚI (thay kiểu xoay ảnh tròn cũ): Pokémon QUAY QUANH TRỤC ĐỨNG như con quay, PHỄU LỐC sọc gió + bụi cuốn bọc quanh, lao tới cuốn mục tiêu lên xoay theo rồi văng ra.',
    async run(c) { const { A, T } = c, dir = dirFlat(A, T), F = funnel(c.type, Math.max(0.9, A.width * 1.1), Math.max(2.0, A.height * 1.8 + 0.6)); let sp = 0, rate = 0;
      const tick = Core.onTick((dt) => { sp += rate * dt; pose(A, { spin: sp }); F.set(feet(A)); });
      try {
        await tween(0.45, (t) => { rate = 4 + 22 * t; A.body.position.y = 0.25 * t; });
        const from = A.body.position.clone(), to = contact(A, T, dir, -0.2).setY(0.25);
        await tween(0.5, (t) => { A.body.position.lerpVectors(from, to, ease.inOut(t)); A.body.position.y = 0.25; });
        // cuốn mục tiêu
        let ts = 0; const ty = T.body.position.y, tt = Core.onTick((dt) => { ts += dt * 16; pose(T, { spin: ts }); });
        T.flash('white', 0.12); shake(0.15, 0.4); F.size(Math.max(1.3, (T.width * 1.1) / Math.max(0.9, A.width * 1.1)));
        await tween(0.6, (t) => { T.body.position.y = ty + Math.sin(Math.min(1, t * 1.4) * Math.PI / 2) * 1.3; T.body.position.x = Math.sin(t * 20) * 0.08; });
        tt(); unpose(T);
        await c.onContact(true);
        await tween(0.22, (t) => { T.body.position.y = (1 - ease.in(t)) * 1.3; });
        T.body.position.set(0, 0, 0); T.squash.set(1.3, 0.75); dust(feet(T), 14);
        F.size(0.5); await tween(0.35, (t) => { rate = 26 * (1 - t) + 4; });
      } finally { tick(); F.stop(); unpose(A); }
      await home(A, 0.4, 0.4); } },

  // ───── NHÓM 2: RA CHIÊU TẠI CHỖ (đánh xa) ─────
  { key: 'charge', g: 'cast', n: 'Gồng tụ sức', d: 'Co người, RUNG lên từng chập, bụi xoáy dưới chân, hào quang màu hệ bốc lên quanh người, nháy sáng dần; cuối cùng bung người ra phóng chiêu.',
    async run(c) { const { A } = c, [c1, c2] = colors(c.type), g = feet(A); let pulse = 0;
      await tween(1.0, (t, dt) => { A.body.position.x = R(-1, 1) * 0.035 * (0.3 + t); A.body.position.z = R(-1, 1) * 0.035 * (0.3 + t); pose(A, { sx: 1.16 + Math.sin(t * 50) * 0.02, sy: 0.84 });
        pulse += dt; if (pulse > 0.22) { pulse = 0; A.flash('glow', 0.15); shockRing(g, c1, 1.8, 0.4, 0.3, true); }
        emit({ pos: g.clone().setY(0.1), spread: Math.max(0.5, A.width * 0.5), flatY: true, count: 2, dir: V(0, 1, 0), cone: 0.15, speed: [1.5, 3], colors: [c1, c2], life: [0.4, 0.7], size: [0.4, 0], drag: 1 });
        if (Math.random() < 0.3) dust(g, 2); });
      A.body.position.set(0, 0, 0); pose(A, { sx: 0.9, sy: 1.18 }); A.flash('white', 0.15);
      glow(center(A), c2, 2.4, 0.3, { grow: 1.6 }); shockRing(g, c2, 0.4, 3, 0.4, true);
      await c.onRelease(); pose(A, { sx: 1, sy: 1 }); await wait(0.1); unpose(A); } },

  { key: 'recoil', g: 'cast', n: 'Ngả ra rồi phun', d: 'NGẢ người ra sau lấy hơi (người dài ra), rồi CHỒM mạnh tới trước phóng chiêu (người bè ra), bị giật lùi nhẹ (dùng cho phun lửa, phun nước, gầm…).',
    async run(c) { const { A, T } = c, dir = dirFlat(A, T);
      await tween(0.4, (t) => { const e = ease.out(t); A.body.position.set(-dir.x * 0.3 * e, 0.08 * e, -dir.z * 0.3 * e); pose(A, { sx: 1 - 0.12 * e, sy: 1 + 0.16 * e }); A.sprite.material.rotation = 0.14 * e; });
      await tween(0.1, (t) => { const e = ease.in(t); A.body.position.set(dir.x * 0.35 * e, 0.08 * (1 - e), dir.z * 0.35 * e); pose(A, { sx: 0.88 + 0.3 * e, sy: 1.16 - 0.26 * e }); A.sprite.material.rotation = 0.14 * (1 - e) - 0.08 * e; });
      const rel = c.onRelease(); dust(feet(A), 6);
      await tween(0.3, (t) => { const e = ease.out(t); A.body.position.set(dir.x * 0.35 * (1 - e) - dir.x * 0.15 * Math.sin(t * Math.PI), 0, dir.z * 0.35 * (1 - e) - dir.z * 0.15 * Math.sin(t * Math.PI)); pose(A, { sx: 1.18 - 0.18 * e, sy: 0.9 + 0.1 * e }); A.sprite.material.rotation = -0.08 * (1 - e); });
      await rel; await home(A, 0.2, 0); } },

  { key: 'levitate', g: 'cast', n: 'Bay lơ lửng niệm chú', d: 'Từ từ BAY LÊN khỏi mặt đất, lơ lửng nhấp nhô, vòng sáng hệ xoay dưới chân, hạt sáng bay vòng quanh người; niệm xong thì phóng chiêu rồi hạ xuống (Siêu Linh, Ma, Tiên).',
    async run(c) { const { A } = c, [c1, c2] = colors(c.type), g = feet(A);
      const ring = decal(FXU.textures().ring, g, Math.max(1.6, A.width * 1.5), { color: '#' + c1.getHexString(), add: true, op: 0.9, order: 4 });
      let a = 0;
      await tween(1.0, (t, dt) => { A.body.position.y = 0.9 * ease.out(Math.min(1, t * 1.6)) + Math.sin(t * 9) * 0.06; ring.rotation.z += dt * 2; ring.material.opacity = 0.9 * Math.min(1, t * 3);
        a += dt * 5; const cc = center(A); for (let i = 0; i < 2; i++) { const an = a + i * Math.PI, rr = Math.max(0.7, A.width * 0.7);
          emit({ pos: V(cc.x + Math.cos(an) * rr, cc.y + Math.sin(an * 1.3) * 0.4, cc.z + Math.sin(an) * rr * 0.6), count: 1, speed: [0, 0.2], colors: [c2, WHITE], life: [0.3, 0.5], size: [0.3, 0] }); }
        if (Math.random() < 0.08) A.flash('glow', 0.12); });
      glow(center(A), c2, 2, 0.3, { grow: 1.5 });
      await c.onRelease();
      await tween(0.35, (t) => { A.body.position.y = 0.9 * (1 - ease.inOut(t)); ring.material.opacity = 0.9 * (1 - t); });
      kill(ring); A.body.position.set(0, 0, 0); dust(g, 6); unpose(A); } },

  { key: 'stomp', g: 'cast', n: 'Dậm đất', d: 'Nhảy nhỏ rồi DẬM mạnh xuống: đất rung, một LUỒNG SÓNG ĐẤT (bụi + đất văng từng cụm) chạy dọc mặt đất tới mục tiêu và bùng lên dưới chân nó.',
    async run(c) { const { A, T } = c, [c1] = colors(c.type), k = moveKind(A);
      await tween(0.22, (t) => { A.body.position.y = Math.sin(t * Math.PI / 2) * 0.55; pose(A, { sx: 0.9, sy: 1.12 }); });
      await tween(0.08, (t) => { A.body.position.y = 0.55 * (1 - ease.in(t)); });
      A.body.position.y = 0; pose(A, { sx: 1.38, sy: 0.66 }); shake(0.28, 0.3);
      const g0 = feet(A); dust(g0, 18); shockRing(g0, C('#e8dcc0'), 0.4, 2.6, 0.4, true); shockRing(g0, c1, 0.3, 1.8, 0.35, true);
      const g1 = V().copy(T.group.position), N = 7;
      for (let i = 1; i <= N; i++) { const p = V().lerpVectors(g0, g1, i / N);
        emit({ pos: p.clone().setY(0.15), spread: 0.35, flatY: true, count: 7, dir: V(0, 1, 0), cone: 0.45, speed: [2.5, 4.5], colors: DIRT, life: [0.35, 0.65], size: [0.32, 0.1], gravity: 10 });
        dust(p, 4); if (i === 2) pose(A, { sx: 1, sy: 1 }); await wait(0.055); }
      emit({ pos: g1.clone().setY(0.2), spread: 0.5, flatY: true, count: 22, dir: V(0, 1, 0), cone: 0.4, speed: [4, 7], colors: DIRT, life: [0.5, 0.8], size: [0.36, 0.12], gravity: 10 });
      shockRing(g1, C('#a8834f'), 0.4, 2.6, 0.4, true);
      await c.onContact(true); await wait(0.1); unpose(A); void k; } },

  { key: 'spin', g: 'cast', n: 'Quay tròn tại chỗ', d: 'Bật nhẹ lên và QUAY 2 VÒNG QUANH TRỤC ĐỨNG tại chỗ (như con quay, thấy cả mặt trước lẫn sau lưng), toả vòng gió + bụi ra xung quanh rồi phóng chiêu.',
    async run(c) { const { A } = c, [c1, c2] = colors(c.type), g = feet(A);
      await tween(0.7, (t) => { pose(A, { spin: ease.inOut(t) * Math.PI * 4 }); A.body.position.y = Math.sin(t * Math.PI) * 0.4; if (Math.random() < 0.5) dust(g, 2); });
      A.body.position.y = 0; unpose(A);
      shockRing(g, WHITE, 0.4, 3.2, 0.45, true); shockRing(g, c1, 0.3, 2.4, 0.4, true);
      emit({ pos: center(A), count: 24, speed: [3, 5], colors: [c1, c2, WHITE], life: [0.25, 0.5], size: [0.35, 0], drag: 3, flatY: true });
      pose(A, { sx: 1.2, sy: 0.85 }); await c.onRelease(); await wait(0.05); unpose(A); } },

  { key: 'callsky', g: 'cast', n: 'Giơ cao gọi từ trời', d: 'Vươn người lên CAO, một cột sáng bắn thẳng lên trời từ đỉnh đầu; bóng đen hiện dưới chân mục tiêu rồi một khối sáng RƠI TỪ TRỜI xuống trúng nó (Sấm Sét, Mưa Sao Băng, Ánh Trăng…).',
    async run(c) { const { A, T } = c, [c1, c2] = colors(c.type);
      await tween(0.35, (t) => { const e = ease.out(t); pose(A, { sx: 1 - 0.1 * e, sy: 1 + 0.22 * e }); A.body.position.y = 0.2 * e; });
      const top = A.worldTop(V()), beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 1, 10, 1, true),
        new THREE.MeshBasicMaterial({ color: c2.clone().lerp(WHITE, 0.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      beam.geometry.translate(0, 0.5, 0); beam.position.copy(top); Core.scene.add(beam); glow(top, c2, 1.4, 0.4, { grow: 1.5 });
      await tween(0.35, (t) => { beam.scale.set(1, 0.5 + t * 9, 1); beam.material.opacity = 1 - t * 0.3; });
      const sh = decal(texShadow(), T.group.position, 0.4), fall = glow(V(T.group.position.x, 9, T.group.position.z), c2, 1.6), core = glow(V(T.group.position.x, 9, T.group.position.z), WHITE, 0.8);
      await tween(0.38, (t) => { const y = 9 - (9 - T.height * 0.6) * ease.in(t); fall.position.y = y; core.position.y = y; sh.scale.setScalar(0.4 + t * 1.8); beam.material.opacity = 0.7 * (1 - t);
        emit({ pos: fall.position, count: 2, speed: [0.2, 0.6], colors: [c1, c2], life: [0.2, 0.35], size: [0.5, 0], spread: 0.15, up: 2 }); });
      removeObj(fall); removeObj(core); kill(beam); fadeKill(sh, 0.3); shockRing(T.group.position, c1, 0.4, 3, 0.45, true);
      pose(A, { sx: 1, sy: 1 }); await c.onContact(true); await home(A, 0.25, 0); } },

  // ───── NHÓM 3: NÉ & PHÒNG THỦ (mục tiêu làm khi chiêu TRƯỢT / chiêu thủ) ─────
  { key: 'hopback', g: 'def', n: 'Nhảy lùi', d: 'Thấy chiêu tới thì NHÚN rồi BẬT NGƯỢC ra sau một vòng cung (người hơi ngả ra), chiêu trượt qua chỗ cũ; tiếp đất tung bụi rồi nhảy lò cò về chỗ.',
    async run(c) { const { A, T } = c, dir = dirFlat(A, T); await wait(Math.max(0, c.t - 0.3));
      await tween(0.08, (t) => pose(T, { sx: 1.15, sy: 0.85 }));
      await tween(0.38, (t) => { T.body.position.set(dir.x * 1.3 * ease.out(t), Math.sin(t * Math.PI) * 0.8, dir.z * 1.3 * ease.out(t)); pose(T, { sx: 0.9, sy: 1.12 }); T.sprite.material.rotation = -0.25 * Math.sin(t * Math.PI); });
      pose(T, { sx: 1.25, sy: 0.8 }); dust(feet(T), 10); await wait(0.25);
      for (let i = 0; i < 2; i++) { const f = T.body.position.clone(); await tween(0.2, (t) => { T.body.position.lerpVectors(f, V().copy(f).multiplyScalar(i ? 0 : 0.5), t); T.body.position.y = Math.sin(t * Math.PI) * 0.25; pose(T, { sx: 1, sy: 1 }); }); }
      T.body.position.set(0, 0, 0); T.sprite.material.rotation = 0; unpose(T); } },

  { key: 'sidestep', g: 'def', n: 'Lách ngang', d: 'Trượt NGANG rất nhanh sang một bên (người nghiêng theo hướng lách, để 2 ảnh mờ), chiêu bay sượt qua; rồi bước về.',
    async run(c) { const { A, T } = c, dir = dirFlat(A, T), side = sideOf(dir), s = Math.random() < 0.5 ? 1 : -1; await wait(Math.max(0, c.t - 0.2));
      const off = ghostTrail(T, { every: 0.04, life: 0.3, op: 0.4 });
      await tween(0.16, (t) => { const e = ease.out(t); T.body.position.copy(side).multiplyScalar(1.1 * s * e).addScaledVector(dir, 0.7 * e); T.body.position.y = Math.sin(t * Math.PI) * 0.15; T.sprite.material.rotation = -0.3 * s * Math.sin(t * Math.PI); pose(T, { sx: 0.85, sy: 1.08 }); });
      off(); dust(feet(T), 6); T.sprite.material.rotation = 0.08 * s; await wait(0.4);
      const f = T.body.position.clone(); await tween(0.28, (t) => { T.body.position.copy(f).multiplyScalar(1 - ease.inOut(t)); T.body.position.y = Math.sin(t * Math.PI) * 0.2; T.sprite.material.rotation = 0.08 * s * (1 - t); });
      T.body.position.set(0, 0, 0); unpose(T); } },

  { key: 'burrowdodge', g: 'def', n: 'Độn thổ né', d: 'CHUI tọt xuống đất ngay trước khi trúng (đất bắn lên, còn lại cái lỗ), chiêu bay qua khoảng trống; rồi TRỒI lên lại, rũ đất. Con có cánh: vụt bay lên thay vì chui.',
    async run(c) { const { T } = c, k = moveKind(T);
      if (k === 'wing') return MOVES_BY.flydodge.run(c);
      await wait(Math.max(0, c.t - 0.25)); const h = T.height * 1.15, hole = decal(texHole(), feet(T), Math.max(1.2, T.width * 1.2));
      emit({ pos: feet(T).setY(0.15), spread: 0.4, flatY: true, count: 18, dir: V(0, 1, 0), cone: 0.6, speed: [3, 5], colors: DIRT, life: [0.4, 0.7], size: [0.3, 0.1], gravity: 10 });
      await tween(0.16, (t) => { T.body.position.y = -h * ease.in(t); }); T.shadow.visible = false;
      await wait(0.55);
      emit({ pos: feet(T).setY(0.15), spread: 0.4, flatY: true, count: 16, dir: V(0, 1, 0), cone: 0.5, speed: [3, 5.5], colors: DIRT, life: [0.4, 0.7], size: [0.3, 0.1], gravity: 10 });
      await tween(0.28, (t) => { T.body.position.y = -h + (h + 0.5) * ease.out(t); pose(T, { sx: 0.85, sy: 1.2 }); });
      T.shadow.visible = true; await tween(0.16, (t) => { T.body.position.y = 0.5 * (1 - ease.in(t)); });
      T.body.position.y = 0; pose(T, { sx: 1.25, sy: 0.8 }); dust(feet(T), 8);
      await tween(0.3, (t) => { T.body.position.x = Math.sin(t * 50) * 0.05 * (1 - t); }); fadeKill(hole, 0.6); T.body.position.set(0, 0, 0); unpose(T); } },

  { key: 'flydodge', g: 'def', n: 'Bay lên né', d: 'BẬT VỌT lên cao (con có cánh vỗ cánh dồn dập), chiêu bay qua bên dưới; rồi từ từ đáp xuống chỗ cũ.',
    async run(c) { const { T } = c, k = moveKind(T); await wait(Math.max(0, c.t - 0.3));
      dust(feet(T), 10); shockRing(feet(T), C('#e8dcc0'), 0.3, 1.8, 0.35, true);
      await tween(0.3, (t) => { T.body.position.y = 1.6 * ease.out(t); pose(T, k === 'wing' ? { sx: 1 + Math.sin(t * 90) * 0.16, sy: 1 } : { sx: 0.85, sy: 1.18 }); });
      await tween(0.45, (t) => { T.body.position.y = 1.6 + Math.sin(t * Math.PI) * 0.1; pose(T, k === 'wing' ? { sx: 1 + Math.sin(t * 60) * 0.12, sy: 1 } : { sx: 1, sy: 1 }); });
      await tween(0.45, (t) => { T.body.position.y = 1.6 * (1 - ease.inOut(t)); });
      T.body.position.y = 0; pose(T, { sx: 1.18, sy: 0.85 }); dust(feet(T), 8); await wait(0.15); unpose(T); } },

  { key: 'blinkdodge', g: 'def', n: 'Dịch chuyển né', d: 'Biến thành VẠCH SÁNG mảnh rồi mất hút đúng lúc chiêu tới, HIỆN RA ở bên cạnh (loé + vòng sáng), chiêu trúng vào khoảng không; rồi dịch chuyển về chỗ cũ.',
    async run(c) { const { A, T } = c, dir = dirFlat(A, T), side = sideOf(dir); await wait(Math.max(0, c.t - 0.2));
      await blink(T, true, c.type, 0.14);
      T.body.position.copy(side).multiplyScalar(Math.random() < 0.5 ? 1.4 : -1.4).addScaledVector(dir, 1.1); show(T);
      await blink(T, false, c.type, 0.16); await wait(0.5);
      await blink(T, true, c.type, 0.14); T.body.position.set(0, 0, 0); show(T); await blink(T, false, c.type, 0.16); unpose(T); } },

  { key: 'guard', g: 'def', n: 'Co người chịu đòn', d: 'Co người lại, gồng cứng, một KHIÊN LỤC GIÁC màu hệ hiện ra trước mặt: chiêu đập vào khiên toé tia, người chỉ trượt lùi một chút (không bị nháy đỏ), khiên vỡ tan rồi đứng thẳng dậy.',
    async run(c) { const { A, T } = c, dir = dirFlat(A, T), [c1, c2] = colors(c.type); await wait(Math.max(0, c.t - 0.28));
      const sm = new THREE.SpriteMaterial({ map: texShield(), color: c2.clone().lerp(WHITE, 0.3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
      const sh = new THREE.Sprite(sm); sh.renderOrder = 22; Core.scene.add(sh);
      const place = () => { const p = center(T).addScaledVector(dir, -Math.max(0.55, T.width * 0.45)); sh.position.copy(p); };
      const sz = Math.max(1.6, T.height * 1.2);
      await tween(0.25, (t) => { pose(T, { sx: 1 + 0.12 * t, sy: 1 - 0.12 * t }); place(); sh.scale.setScalar(sz * (0.6 + 0.4 * ease.back(t))); sm.opacity = t; });
      await wait(Math.max(0, 0.05));
      // va vào khiên
      place(); glow(sh.position, c2, 2.2, 0.25, { grow: 1.4 }); sparkBurst(sh.position, [c1, c2], 22, 0.8); shake(0.12, 0.2);
      const f = V(); await tween(0.22, (t) => { T.body.position.copy(dir).multiplyScalar(0.3 * ease.out(t)); place(); sm.opacity = 1 - t * 0.2; if (Math.random() < 0.5) dust(feet(T), 2); });
      await wait(0.25);
      emit({ pos: sh.position, count: 20, speed: [2, 4], colors: [c2, WHITE], life: [0.3, 0.6], size: [0.3, 0], gravity: 4, spread: sz * 0.3 });
      await tween(0.2, (t) => { sh.scale.setScalar(sz * (1 + t * 0.3)); sm.opacity = 0.8 * (1 - t); });
      removeObj(sh); await tween(0.25, (t) => { T.body.position.copy(dir).multiplyScalar(0.3 * (1 - t)); pose(T, { sx: 1.12 - 0.12 * t, sy: 0.88 + 0.12 * t }); });
      T.body.position.set(0, 0, 0); unpose(T); void f; } },

  // ───── NHÓM 4: TRÚNG ĐÒN (mục tiêu làm đúng lúc trúng) ─────
  { key: 'stagger', g: 'hit', n: 'Khựng + rung', d: 'Trúng là KHỰNG lại một nhịp (chớp trắng, người co), rồi RUNG BẦN BẬT nhỏ dần — kiểu "chấn động" của bản cũ. Dùng cho đòn nhẹ.',
    async run(c) { const { T } = c; T.flash('white', 0.15); pose(T, { sx: 1.18, sy: 0.84 }); await wait(0.12);
      await tween(0.45, (t) => { const a = 0.09 * (1 - t); T.body.position.set(R(-a, a), 0, R(-a, a)); pose(T, { sx: 1 + 0.12 * (1 - t), sy: 1 - 0.1 * (1 - t) }); });
      T.body.position.set(0, 0, 0); unpose(T); } },

  { key: 'knockslide', g: 'hit', n: 'Bật lùi', d: 'Bị đánh BẬT LÙI trượt dài trên đất (chân cày thành vệt bụi, người ngả ra sau), dừng lại, rồi nhảy lò cò về chỗ. Dùng cho đòn vừa.',
    async run(c) { const { A, T } = c, dir = dirFlat(A, T), st = {}; T.flash('white', 0.14);
      await tween(0.45, (t, dt) => { const e = ease.out(t); T.body.position.copy(dir).multiplyScalar(1.2 * e); T.sprite.material.rotation = -0.22 * (1 - t) * Math.sign(dir.x || 1); pose(T, { sx: 1.1, sy: 0.9 });
        st.d = (st.d || 0) + dt; if (st.d > 0.03 && t < 0.8) { st.d = 0; emit({ pos: feet(T).setY(0.08), count: 3, speed: [0.3, 1.2], colors: [C('#c9b48a'), C('#e6d7b0')], life: [0.4, 0.8], size: [0.35, 0.7], drag: 3, spread: 0.2, flatY: true, up: 0.4 }); } });
      T.sprite.material.rotation = 0; dust(feet(T), 6); await wait(0.25);
      for (let i = 0; i < 3; i++) { const f = T.body.position.clone(), to = V().copy(f).multiplyScalar(i === 2 ? 0 : 0.6 - i * 0.3); await tween(0.17, (t) => { T.body.position.lerpVectors(f, to, t); T.body.position.y = Math.sin(t * Math.PI) * 0.22; }); }
      T.body.position.set(0, 0, 0); unpose(T); } },

  { key: 'launch', g: 'hit', n: 'Hất tung rồi rơi', d: 'Bị HẤT TUNG lên không (người ngả ngửa ra), rơi xuống NẢY 2 cái trên đất (bụi + nén người), nằm nghiêng một nhịp rồi lồm cồm đứng dậy. Dùng cho đòn nặng.',
    async run(c) { const { A, T } = c, dir = dirFlat(A, T), sg = -Math.sign(dir.x || 1); T.flash('white', 0.16); shake(0.2, 0.25);
      await tween(0.7, (t) => { T.body.position.copy(dir).multiplyScalar(0.8 * t); T.body.position.y = Math.sin(t * Math.PI) * 1.8; T.sprite.material.rotation = sg * 1.1 * ease.out(t); pose(T, { sx: 0.95, sy: 1.05 }); });
      for (const [h, d] of [[0.55, 0.28], [0.18, 0.18]]) {
        T.body.position.y = 0; pose(T, { sx: 1.3, sy: 0.72 }); dust(feet(T), 12); shake(0.12, 0.15);
        const f = T.body.position.clone(); await tween(d, (t) => { T.body.position.copy(f).addScaledVector(dir, 0.25 * t); T.body.position.y = Math.sin(t * Math.PI) * h; pose(T, { sx: 1, sy: 1 }); });
      }
      T.body.position.y = 0; dust(feet(T), 8); T.sprite.material.rotation = sg * 1.3; pose(T, { sx: 1.1, sy: 0.85 }); await wait(0.35);
      await tween(0.3, (t) => { T.sprite.material.rotation = sg * 1.3 * (1 - ease.out(t)); T.body.position.y = Math.sin(t * Math.PI) * 0.2; pose(T, { sx: 1, sy: 1 }); });
      await home(T, 0.35, 0.3); } },

  { key: 'flatten', g: 'hit', n: 'Nằm bẹp', d: 'Bị đòn từ trên đè xuống: người BẸP DÍ xuống đất (bè ra 2 bên), bụi toả vòng, rung rung một nhịp, rồi BẬT lại dáng cũ (nảy quá đà một chút).',
    async run(c) { const { T } = c; T.flash('white', 0.14); shake(0.25, 0.25); dust(feet(T), 16); shockRing(feet(T), C('#e8dcc0'), 0.4, 2.6, 0.4, true);
      await tween(0.6, (t) => pose(T, { sx: 1.65 + Math.sin(t * 40) * 0.03 * (1 - t), sy: 0.3 + Math.sin(t * 40) * 0.02 * (1 - t) }));
      await tween(0.14, (t) => pose(T, { sx: 1.65 - 0.85 * ease.out(t), sy: 0.3 + 0.98 * ease.out(t) }));
      await tween(0.2, (t) => pose(T, { sx: 0.8 + 0.2 * t, sy: 1.28 - 0.28 * t }));
      unpose(T); } },

  { key: 'dizzy', g: 'hit', n: 'Choáng (sao quay)', d: 'Bị choáng: mấy NGÔI SAO vàng bay vòng quanh đầu, người lảo đảo nghiêng qua nghiêng lại, rồi lắc đầu tỉnh lại.',
    async run(c) { const { T } = c; T.flash('white', 0.12);
      const stars = []; for (let i = 0; i < 4; i++) { const m = new THREE.SpriteMaterial({ map: texStar(), color: '#ffe14d', transparent: true, depthWrite: false, depthTest: false }); const s = new THREE.Sprite(m); s.renderOrder = 25; s.scale.setScalar(0.32); Core.scene.add(s); stars.push(s); }
      await tween(1.6, (t) => { const top = T.worldTop(V()), r = Math.max(0.5, T.width * 0.45), op = t > 0.85 ? (1 - t) / 0.15 : Math.min(1, t * 5);
        stars.forEach((s, i) => { const a = t * 11 + i * Math.PI / 2; s.position.set(top.x + Math.cos(a) * r, top.y + 0.15 + Math.sin(a) * 0.1, top.z + Math.sin(a) * r * 0.55); s.material.rotation = a; s.material.opacity = op; });
        T.sprite.material.rotation = Math.sin(t * 13) * 0.2 * (1 - t * 0.5); T.body.position.x = Math.sin(t * 13) * 0.12; });
      stars.forEach((s) => removeObj(s));
      await tween(0.25, (t) => { T.sprite.material.rotation = Math.sin(t * 40) * 0.12 * (1 - t); });
      T.sprite.material.rotation = 0; T.body.position.set(0, 0, 0); unpose(T); } },

  { key: 'frozen', g: 'hit', n: 'Đông cứng', d: 'Bị ĐÓNG BĂNG: người chuyển xanh lạnh, đứng im (hết cử động), một KHỐI BĂNG trong suốt bọc lấy, hơi lạnh toả; rung rung rồi băng VỠ VỤN rơi lả tả, màu trở lại.',
    async run(c) { const { T } = c, w = Math.max(0.8, T.width * 1.15), h = T.height * 1.1, sp0 = T.animSpeed;
      T.flash([3, 3.6, 4.5], 0.15); T.animSpeed = 0; pose(T, { tint: [0.62, 0.86, 1.35] });
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.75), new THREE.MeshBasicMaterial({ color: '#cfeeff', transparent: true, opacity: 0, depthWrite: false }));
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(box.geometry), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0 }));
      box.add(edges); box.renderOrder = 23; Core.scene.add(box);
      const place = () => { const f = feet(T); box.position.set(f.x, h / 2 + T.body.position.y + T.sprite.position.y, f.z); };
      await tween(0.25, (t) => { place(); box.scale.set(1, t, 1); box.position.y = h * t / 2; box.material.opacity = 0.34 * t; edges.material.opacity = 0.75 * t; });
      await tween(0.9, (t) => { place(); if (Math.random() < 0.25) emit({ pos: V(box.position.x + R(-w, w) * 0.5, 0.2, box.position.z), count: 1, speed: [0.1, 0.4], colors: [C('#e8f6ff')], life: [0.6, 1], size: [0.4, 0.9], drag: 2, up: 0.3 }); });
      await tween(0.3, (t) => { const a = 0.05 * t; T.body.position.x = R(-a, a); place(); box.position.x += T.body.position.x; });
      T.body.position.x = 0;
      emit({ pos: V(box.position.x, box.position.y, box.position.z), count: 36, speed: [2, 4.5], colors: [C('#ffffff'), C('#bfe8ff'), C('#8fd0ff')], life: [0.4, 0.8], size: [0.28, 0.08], gravity: 9, spread: w * 0.4 });
      glow(center(T), C('#bfe8ff'), 2, 0.25, { grow: 1.4 }); kill(edges); kill(box);
      await tween(0.4, (t) => { const k = 1 - t; pose(T, { tint: [1 - 0.38 * k, 1 - 0.14 * k, 1 + 0.35 * k] }); });
      T.animSpeed = sp0 || 1; unpose(T); } },

  { key: 'paralyze', g: 'hit', n: 'Tê liệt (giật điện)', d: 'Bị ĐIỆN GIẬT: người nháy vàng – trắng liên hồi, GIẬT bần bật tại chỗ, tia điện nhỏ chớp quanh người; rồi giũ người một cái cho hết tê.',
    async run(c) { const { T } = c, sp0 = T.animSpeed; T.animSpeed = 0; let fl = 0;
      await tween(1.1, (t, dt) => { fl += dt; const on = Math.floor(fl * 14) % 2 === 0; pose(T, { tint: on ? [1.9, 1.8, 0.7] : [1, 1, 1], sx: 1 + R(-0.05, 0.05), sy: 1 + R(-0.05, 0.05) });
        T.body.position.set(R(-0.06, 0.06), Math.random() < 0.2 ? 0.05 : 0, R(-0.06, 0.06));
        if (Math.random() < 0.35) { const cc = center(T), r = Math.max(0.5, T.width * 0.5); emit({ pos: V(cc.x + R(-r, r), cc.y + R(-0.5, 0.6) * T.height * 0.6, cc.z + R(-0.3, 0.3)), count: 3, speed: [1.5, 3.5], colors: [C('#fff27a'), C('#ffffff')], life: [0.08, 0.16], size: [0.22, 0], drag: 2 }); }
        if (Math.random() < 0.06) glow(center(T), C('#fff27a'), 1.4, 0.1, { grow: 1.2 }); });
      T.body.position.set(0, 0, 0); pose(T, { tint: null, sx: 1, sy: 1 }); T.mat.color.setRGB(1, 1, 1);
      await tween(0.3, (t) => { T.body.position.x = Math.sin(t * 45) * 0.1 * (1 - t); });
      T.animSpeed = sp0 || 1; T.body.position.set(0, 0, 0); unpose(T); } },

  { key: 'burn', g: 'hit', n: 'Bỏng / trúng độc', d: 'Bị BỎNG (hệ Lửa: nháy cam đỏ, tàn lửa bốc lên, khói) hoặc TRÚNG ĐỘC (hệ Độc: nháy tím, bong bóng độc nổi lên) — 3 cơn, mỗi cơn người giật co lại một cái.',
    async run(c) { const { T } = c, poison = c.type === 'poison', tint = poison ? [1.25, 0.6, 1.45] : [1.6, 0.7, 0.4];
      const cols = poison ? [C('#b04dff'), C('#d98cff'), C('#7a2fb0')] : [C('#ff6a1f'), C('#ffc04a'), C('#ff3d1f')];
      for (let i = 0; i < 3; i++) {
        T.flash(poison ? [2, 1, 2.4] : [2.6, 1.3, 0.6], 0.18); pose(T, { sx: 1.12, sy: 0.88 });
        const cc = center(T), r = Math.max(0.4, T.width * 0.4);
        emit({ pos: V(cc.x, cc.y - T.height * 0.2, cc.z), spread: r, count: 10, dir: V(0, 1, 0), cone: 0.25, speed: [0.8, 1.8], colors: cols, life: [0.5, 0.9], size: poison ? [0.3, 0.45] : [0.28, 0], drag: 1 });
        emit({ pos: V(cc.x, cc.y + T.height * 0.3, cc.z), spread: r * 0.6, count: 3, dir: V(0, 1, 0), cone: 0.3, speed: [0.4, 0.9], colors: [C('#55504a'), C('#77706a')], life: [0.6, 1], size: [0.4, 0.9], drag: 1 });
        await tween(0.4, (t) => pose(T, { tint: [1 + (tint[0] - 1) * (1 - t), 1 + (tint[1] - 1) * (1 - t), 1 + (tint[2] - 1) * (1 - t)], sx: 1.12 - 0.12 * t, sy: 0.88 + 0.12 * t }));
        await wait(0.12);
      }
      unpose(T); } },
];
export const MOVES_BY = Object.fromEntries(MOVES.map((m) => [m.key, m]));
/** đưa 1 Pokémon về trạng thái thường (sau mỗi động tác / khi huỷ giữa chừng) */
export function resetUnit(u) {
  unpose(u); u.body.position.set(0, 0, 0); u.sprite.material.rotation = 0; u.setOpacity(1);
  u.sprite.visible = true; u.shadow.visible = true; u.mat.color.setRGB(1, 1, 1); u.animSpeed = 1; u._moveLock = false;
}
export const GROUPS = [['atk', 'Vào đòn (cận chiến)'], ['cast', 'Ra chiêu tại chỗ (đánh xa)'], ['def', 'Né & phòng thủ (khi MISS)'], ['hit', 'Trúng đòn']];
export { moveKind as kindOf };
/** tiện ích động tác dùng lại cho công thức chiêu (3d-tree-skill-shapes.js) — thêm 09/12 */
export { pose, unpose, contact, behind, windup, home, travel, ghostTrail, blink, show, dirFlat, feet, gait };
