/**
 * 3d-skill-melee.js — 5 CHIÊU CẬN CHIẾN (chốt 02/12/2026 tối) thay cho 5 chiêu chung cũ.
 *
 *  Giữ nguyên mã chiêu (tackle / orb / thunder / tornado / sigil) → đấu với bạn, xem bạn đánh, máy chủ… không phải sửa gì.
 *   tackle  → Combo Strike · Liên Hoàn Kích   : lao tới, 3 đòn liên tiếp, đòn cuối hất văng
 *   orb     → Cross Slash · Xé Gió Chéo       : lao XUYÊN qua đối thủ (đổi chỗ), để lại vết chém chéo, rồi nhảy về
 *   thunder → Sky Drop · Bổ Nhào Trời         : bật lên cao, bổ nhào xuống, mặt đất nứt toé
 *   tornado → Spin Rush · Xoáy Lốc Công       : xoáy tròn lao vào, 5 cú liên hoàn, hất đối thủ lên rồi nện xuống
 *   sigil   → Pillar Uppercut · Cột Sáng Thăng Thiên : móc hàm hất lên, ẤN TRẬN + CỘT SÁNG (giữ lại từ chiêu cũ) bùng dưới chân đối thủ
 *
 *  KIỂU ĐÒN THEO DÁNG CƠ THỂ (3d-data-shape.js):
 *   đứng 2 chân / dáng người / có tay → ĐẤM (vòng chấn + sao nổ) · 4 chân → CÀO (3 vệt) xen CẮN (2 hàm khép)
 *   thân rắn → QUẬT ĐUÔI (vệt cong rộng) · có cánh → MỔ / CHÉM CÁNH · tròn, đầu, khác → HÚC THÂN (vòng dẹt + bụi)
 *  Màu theo hệ của con ra chiêu. Nhịp (chậm, khựng lúc trúng) chỉnh ở 3d-skill-timing.js như mọi chiêu khác.
 *  Sát thương chỉ tính 1 lần ở đòn cuối (ctx.onImpact) — như các chiêu cũ.
 */
import { THREE, Core, shake } from './3d-core.js';
import { Sfx } from './3d-sound.js';
import { SKILLS, tween, wait, emit, glow, shockRing, sparkBurst, dust, popText, marker, typeColors, FXU, glyphBurst } from './3d-skill.js';
import { bodyShape } from './3d-data-shape.js';

const { ease, knockback, dirFlat, removeObj } = FXU;
const TX = FXU.textures();
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const WHITE = new THREE.Color('#ffffff');
const rnd = (a, b) => a + Math.random() * (b - a);

// ───────────── hình vẽ hiệu ứng (vẽ 1 lần bằng canvas, không tải ảnh) ─────────────
const TEXC = {};
function tex(key, w, h, draw) {
  if (TEXC[key]) return TEXC[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return (TEXC[key] = t);
}
/** vệt chém: lưỡi cong thon 2 đầu, lõi trắng */
const SLASH = () => tex('slash', 256, 64, (x, w, h) => {
  const g = x.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.35, 'rgba(255,255,255,.9)'); g.addColorStop(0.7, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.shadowColor = '#fff'; x.shadowBlur = 10;
  x.beginPath(); x.moveTo(4, h * 0.62); x.quadraticCurveTo(w * 0.5, -h * 0.25, w - 4, h * 0.55); x.quadraticCurveTo(w * 0.5, h * 0.2, 4, h * 0.62); x.fill();
});
/** sao nổ 8 cánh (cú đấm trúng) */
const STAR = () => tex('star', 128, 128, (x, w) => {
  const c = w / 2; x.translate(c, c);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, c); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.beginPath();
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? c * 0.28 : c * 0.98; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  x.closePath(); x.fill();
});
/** hàm răng (cắn): vành cong có răng nhọn */
const JAW = () => tex('jaw', 192, 96, (x, w, h) => {
  x.fillStyle = '#fff'; x.shadowColor = '#fff'; x.shadowBlur = 8;
  x.beginPath(); x.moveTo(8, 18); x.quadraticCurveTo(w / 2, -10, w - 8, 18); x.lineTo(w - 8, 28);
  for (let i = 6; i >= 0; i--) { const px = 14 + i * (w - 28) / 6; x.lineTo(px + 8, 30); x.lineTo(px, 30 + h * 0.5); x.lineTo(px - 8, 30); }
  x.lineTo(8, 28); x.closePath(); x.fill();
});

const camAxes = () => {
  const q = Core.camera.quaternion;
  return { r: V(1, 0, 0).applyQuaternion(q), u: V(0, 1, 0).applyQuaternion(q) };
};
/** 1 hình hiệu ứng (sprite cộng sáng): phóng to + mờ dần rồi tự gỡ */
function burst(map, color, pos, { w = 1, h = 1, rot = 0, life = 0.3, grow = 1.35, order = 24, from = 0.4 } = {}) {
  const m = new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, rotation: rot });
  const s = new THREE.Sprite(m); s.position.copy(pos); s.renderOrder = order; s.scale.set(w * from, h * from, 1);
  Core.scene.add(s);
  return tween(life, k => {
    const e = ease.out(Math.min(1, k * 1.6)), sc = from + (grow - from) * e;
    s.scale.set(w * sc, h * sc, 1); m.opacity = k < 0.5 ? 1 : 1 - (k - 0.5) * 2;
  }).then(() => { removeObj(s); m.dispose(); });
}

// ───────────── kiểu đòn theo dáng ─────────────
function styleOf(A) {
  const s = bodyShape(A.id);
  if (s === 6 || s === 12 || s === 4 || s === 14) return 'punch';
  if (s === 8) return 'claw';
  if (s === 3) return 'bite';
  if (s === 2) return 'tail';
  if (s === 9 || s === 13) return 'wing';
  return 'slam';
}
/** 1 đòn chạm: hình theo kiểu + tia lửa + chớp trắng + Pokémon bị đánh giật lùi. strong = đòn cuối */
function strike(kind, A, T, ctx, dir, i, strong) {
  const p = ctx.power || 1, [c1, c2] = typeColors(ctx.type);
  const hp = T.worldCenter(V()), { r, u } = camAxes();
  const big = (strong ? 1.5 : 1) * p, sz = Math.max(1, T.height * 0.9) * big;
  const k = kind === 'claw' && i % 2 === 1 ? 'bite' : kind;   // 4 chân: cào xen cắn
  if (k === 'punch' || k === 'slam') {
    const at = hp.clone().addScaledVector(r, (i % 2 ? 0.18 : -0.18) * sz).addScaledVector(u, (i % 3 - 1) * 0.12 * sz);
    burst(STAR(), c2, at, { w: 1.5 * sz, h: 1.5 * sz, rot: rnd(0, 6), life: 0.28 });
    burst(TX.ring, c1, at, { w: 1.2 * sz, h: 1.2 * sz, life: 0.32, grow: 2 });
    if (k === 'slam') { dust(T.group.position, Math.round(10 * p)); shockRing(T.group.position, c1, 0.4, 2.6 * big, 0.4, true); }
  } else if (k === 'claw' || k === 'wing') {
    const rot = (i % 2 ? -0.7 : 0.7) + rnd(-0.15, 0.15), n = k === 'claw' ? 3 : 2;
    const perp = r.clone().multiplyScalar(Math.cos(rot + Math.PI / 2)).addScaledVector(u, Math.sin(rot + Math.PI / 2));
    for (let j = 0; j < n; j++) burst(SLASH(), j === 1 ? WHITE : c2, hp.clone().addScaledVector(perp, (j - (n - 1) / 2) * 0.22 * sz),
      { w: 2.2 * sz, h: 0.55 * sz, rot, life: 0.3, grow: 1.15, from: 0.2 });
  } else if (k === 'bite') {
    const up = burst(JAW(), c2, hp.clone().addScaledVector(u, 0.32 * sz), { w: 1.5 * sz, h: 0.75 * sz, rot: Math.PI, life: 0.3, grow: 1.05, from: 0.9 });
    burst(JAW(), c2, hp.clone().addScaledVector(u, -0.32 * sz), { w: 1.5 * sz, h: 0.75 * sz, rot: 0, life: 0.3, grow: 1.05, from: 0.9 });
    void up;
  } else if (k === 'tail') {
    burst(SLASH(), c2, hp, { w: 2.4 * sz, h: 0.55 * sz, rot: i % 2 ? 0.25 : -0.25, life: 0.36, grow: 1.2, from: 0.15 });
    burst(SLASH(), WHITE, hp, { w: 1.9 * sz, h: 0.18 * sz, rot: i % 2 ? 0.25 : -0.25, life: 0.3, grow: 1.2, from: 0.15 });
  }
  sparkBurst(hp, [c1, c2], Math.round((strong ? 50 : 20) * p), strong ? 1.1 * p : 0.7 * p);
  glow(hp, c2, (strong ? 2.6 : 1.5) * p, 0.2, { grow: 1.5 });
  Sfx.impact(ctx.type, p * (strong ? 1.25 : 0.65));
  T.flash('white', strong ? 0.16 : 0.09);
  T.squash.set(strong ? 1.3 : 1.15, strong ? 0.75 : 0.88);
  shake((strong ? 0.3 : 0.1) * p, strong ? 0.3 : 0.12);
  knockback(T, dir, (strong ? 0.6 : 0.18) * p, strong ? 0.45 : 0.2);
}
/** vệt bóng mờ khi lao */
const RAINBOW = ['#ff4d4d', '#ffb84d', '#ffe94d', '#4dff88', '#4db8ff', '#b04dff'].map(c => new THREE.Color(c));
function ghosts(A, c, dt, st) {
  st.t = (st.t || 0) + dt;
  if (st.t < 0.03) return; st.t = 0;
  // 03/12: DẤU ẤN — kiểu vệt khi lao tới
  const tr = FXU.mark()?.trail;
  st.n = (st.n || 0) + 1;
  if (tr === 'rainbow') c = RAINBOW[st.n % RAINBOW.length];
  if (tr === 'fire') emit({ pos: A.worldCenter(V()), count: 4, speed: [0.4, 1.4], colors: [new THREE.Color('#ff5a1f'), new THREE.Color('#ffd15a')], life: [0.25, 0.5], size: [0.55, 0], up: 1.2, spread: 0.3 });
  if (tr === 'sparkle' && st.n % 3 === 0) glyphBurst(A.worldCenter(V()), 2, 0.6);
  const g = A.makeGhost && A.makeGhost(c); if (!g) return;
  Core.scene.add(g); tween(0.28, k => { g.material.opacity = 0.5 * (1 - k); }).then(() => removeObj(g));
}
/** lấy đà (lùi + nén người) */
async function windup(A, dir, ctx, dur = 0.26) {
  const p = ctx.power || 1;
  dust(A.group.position, Math.round(8 * p));
  Sfx.charge(ctx.type, p, dur);
  await tween(dur, k => { const e = ease.out(k); A.body.position.copy(dir).multiplyScalar(-0.5 * e); A.squash.set(1 + 0.16 * e, 1 - 0.14 * e); });
  A.flash('glow', 0.25);
}
/** lao tới (vị trí so với gốc của A) — có bóng mờ + hạt màu hệ */
async function dash(A, to, ctx, dur = 0.16, arc = 0.25) {
  const [c1, c2] = typeColors(ctx.type), from = A.body.position.clone(), st = {};
  Sfx.whoosh(ctx.power || 1, dur + 0.05);
  await tween(dur, (k, dt) => {
    const e = ease.in(k); A.body.position.copy(from).lerp(to, e); A.body.position.y += Math.sin(k * Math.PI) * arc; A.squash.set(0.84, 1.14);
    ghosts(A, c1, dt, st);
    emit({ pos: A.worldCenter(V()), count: 2, speed: [0.3, 1], colors: [c1, c2], life: [0.2, 0.35], size: [0.35 * (ctx.power || 1), 0], spread: 0.25 });
  });
}
/** nhảy về chỗ */
async function home(A, dur = 0.32, h = 0.45) {
  const from = A.body.position.clone();
  await tween(dur, k => { const e = ease.inOut(k); A.body.position.copy(from).multiplyScalar(1 - e); A.body.position.y = from.y * (1 - e) + Math.sin(k * Math.PI) * h; A.squash.set(1, 1); });
  A.body.position.set(0, 0, 0);
}
const lunge = (A, dir, d = 0.22) => { const b = A.body.position.clone(); return tween(0.09, k => { A.body.position.copy(b).addScaledVector(dir, Math.sin(k * Math.PI) * d); }); };
/** hụt: đối thủ lách sang bên */
function dodge(T, side) { return tween(0.4, k => { const e = Math.sin(k * Math.PI); T.body.position.set(side.x * 1.1 * e, T.body.position.y, side.z * 1.1 * e); }); }
function missed(T) { Sfx.miss(); popText(T.worldTop(V()), 'MISS', 'miss'); }
/** khoảng cách đứng đánh (trên mặt đất, so với gốc A) */
function contact(A, T, dir, extra = 0) {
  const gap = Math.max(0.55, T.width * 0.42 + A.width * 0.22) + extra;
  return V().subVectors(T.group.position, A.group.position).setY(0).addScaledVector(dir, -gap);
}

// ═════════════ 5 CHIÊU ═════════════
const MELEE = {
  // 1) LIÊN HOÀN KÍCH — 3 đòn, đòn cuối hất văng
  async tackle(ctx) {
    const { attacker: A, target: T } = ctx, dir = dirFlat(A, T), side = V(-dir.z, 0, dir.x), kind = styleOf(A);
    await windup(A, dir, ctx);
    await dash(A, contact(A, T, dir), ctx);
    if (ctx.missed) { dodge(T, side); await lunge(A, dir, 0.5); missed(T); await wait(0.15); await home(A); return; }
    for (let i = 0; i < 3; i++) {
      const last = i === 2;
      await lunge(A, dir, last ? 0.4 : 0.22);
      if (last) ctx.onImpact && ctx.onImpact();
      strike(kind, A, T, ctx, dir, i, last);
      await wait(last ? 0.22 : 0.13);
    }
    await home(A);
  },

  // 2) XÉ GIÓ CHÉO — lao xuyên qua (đổi chỗ), vết chém chữ X, đứng sau lưng đối thủ 1 nhịp rồi bật về
  async orb(ctx) {
    const { attacker: A, target: T } = ctx, p = ctx.power || 1, dir = dirFlat(A, T), side = V(-dir.z, 0, dir.x);
    const [c1, c2] = typeColors(ctx.type);
    await windup(A, dir, ctx, 0.3);
    const through = V().subVectors(T.group.position, A.group.position).setY(0).addScaledVector(dir, Math.max(1.2, T.width * 0.6 + A.width * 0.4));
    if (ctx.missed) { dodge(T, side); await dash(A, through, ctx, 0.22, 0.15); missed(T); await wait(0.2); await home(A, 0.45, 0.9); return; }
    const hp = T.worldCenter(V());
    // lao xuyên qua: giữa đường chém 2 nhát chéo
    let cut = 0;
    const from = A.body.position.clone(), st = {};
    Sfx.whoosh(p, 0.3);
    await tween(0.22, (k, dt) => {
      A.body.position.copy(from).lerp(through, ease.inOut(k)); A.body.position.y = Math.sin(k * Math.PI) * 0.2; A.squash.set(0.8, 1.15);
      ghosts(A, c1, dt, st);
      if (cut === 0 && k > 0.45) {
        cut = 1;
        const sz = Math.max(1.1, T.height) * p;
        burst(SLASH(), c1, hp, { w: 2.1 * sz, h: 0.42 * sz, rot: 0.75, life: 0.5, grow: 1.1, from: 0.1 });
        burst(SLASH(), c1, hp, { w: 2.1 * sz, h: 0.42 * sz, rot: -0.75, life: 0.5, grow: 1.1, from: 0.1 });
        burst(SLASH(), WHITE, hp, { w: 1.7 * sz, h: 0.16 * sz, rot: 0.75, life: 0.4, grow: 1.1, from: 0.1 });
        burst(SLASH(), WHITE, hp, { w: 1.7 * sz, h: 0.16 * sz, rot: -0.75, life: 0.4, grow: 1.1, from: 0.1 });
      }
    });
    // đứng sau lưng 1 nhịp → vết chém "nổ" (sát thương ở đây)
    await wait(0.18);
    ctx.onImpact && ctx.onImpact();
    sparkBurst(hp, [c1, c2], Math.round(60 * p), 1.2 * p);
    glow(hp, c2, 2 * p, 0.25, { grow: 1.4 });
    shockRing(T.group.position, c1, 0.4, 3.2 * p, 0.45, true);
    Sfx.impact(ctx.type, p * 1.3);
    T.flash('white', 0.18); T.squash.set(1.3, 0.75);
    shake(0.3 * p, 0.3);
    knockback(T, dir.clone().negate(), 0.5 * p, 0.4);
    await wait(0.25);
    await home(A, 0.42, 1.1);     // bật vòng qua đầu về chỗ
  },

  // 3) BỔ NHÀO TRỜI — bật cao, bổ nhào xuống, đất nứt
  async thunder(ctx) {
    const { attacker: A, target: T } = ctx, p = ctx.power || 1, dir = dirFlat(A, T), side = V(-dir.z, 0, dir.x);
    const [c1, c2] = typeColors(ctx.type);
    await windup(A, dir, ctx, 0.3);
    const top = contact(A, T, dir, -0.2).setY(3 + T.height * 0.6);
    const shadow = marker(T.group.position, c1, Math.max(1, T.width * 0.7) * p);
    Sfx.whoosh(p, 0.35);
    const f0 = A.body.position.clone(), st = {};
    await tween(0.34, (k, dt) => { const e = ease.out(k); A.body.position.lerpVectors(f0, top, e); A.body.position.y = top.y * Math.sin(e * Math.PI / 2); A.squash.set(0.9, 1.1); ghosts(A, c1, dt, st); });
    await wait(0.12);                                           // lơ lửng 1 nhịp trên cao
    const land = ctx.missed ? contact(A, T, dir).addScaledVector(side, 1.4) : contact(A, T, dir, -Math.max(0.3, T.width * 0.3));
    if (ctx.missed) dodge(T, side);
    const f1 = A.body.position.clone();
    await tween(0.16, (k, dt) => { const e = ease.in(k); A.body.position.lerpVectors(f1, land, e); A.squash.set(0.75, 1.3); ghosts(A, c2, dt, st); });
    shadow.remove();
    const g = V().addVectors(A.group.position, land).setY(T.group.position.y);
    dust(g, Math.round(26 * p));
    shockRing(g, c1, 0.4, 4.2 * p, 0.55, true);
    shockRing(g, c2, 0.3, 2.6 * p, 0.4, true);
    emit({ pos: g.clone().setY(g.y + 0.2), spread: 1.2 * p, flatY: true, count: Math.round(26 * p), dir: V(0, 1, 0), cone: 0.5, speed: [3, 6], colors: [c1, c2, new THREE.Color('#8a7a62')], life: [0.4, 0.8], size: [0.35 * p, 0.1], gravity: 9 });
    A.squash.set(1.35, 0.7);
    if (ctx.missed) { missed(T); shake(0.15, 0.2); }
    else { ctx.onImpact && ctx.onImpact(); strike('slam', A, T, ctx, dir, 0, true); T.squash.set(1.45, 0.55); }
    await wait(0.25);
    await home(A, 0.36, 0.6);
  },

  // 4) XOÁY LỐC CÔNG — xoáy tròn lao vào, 5 cú, hất lên rồi nện
  async tornado(ctx) {
    const { attacker: A, target: T } = ctx, p = ctx.power || 1, dir = dirFlat(A, T), side = V(-dir.z, 0, dir.x), kind = styleOf(A);
    const [c1, c2] = typeColors(ctx.type);
    const spin = Core.onTick(dt => { A.sprite.material.rotation += dt * 18; });
    const ring = marker(A.group.position, c1, 1.1 * p);
    const follow = Core.onTick(() => { ring.mesh ? ring.mesh.position.copy(A.group.position).add(A.body.position).setY(A.group.position.y + 0.05) : null; });
    try {
      await windup(A, dir, ctx, 0.22);
      Sfx.wind && Sfx.wind(1.1, p);
      await dash(A, contact(A, T, dir), ctx, 0.24, 0.1);
      if (ctx.missed) { dodge(T, side); await lunge(A, dir, 0.6); missed(T); await wait(0.15); return; }
      for (let i = 0; i < 5; i++) {
        emit({ pos: T.worldCenter(V()), count: Math.round(10 * p), speed: [2, 4], colors: [c1, c2], life: [0.25, 0.45], size: [0.3 * p, 0], spread: 0.5, cone: 1 });
        strike(kind === 'punch' ? 'claw' : kind, A, T, ctx, dir, i, false);
        await wait(0.09);
      }
      // hất lên rồi nện xuống (đòn cuối)
      const y0 = T.body.position.y;
      await tween(0.24, k => { T.body.position.y = y0 + Math.sin(ease.out(k) * Math.PI / 2) * 1.4 * p; });
      ctx.onImpact && ctx.onImpact();
      await tween(0.14, k => { T.body.position.y = y0 + (1 - ease.in(k)) * 1.4 * p; });
      T.body.position.y = y0;
      strike('slam', A, T, ctx, dir, 0, true);
    } finally {
      spin(); follow(); ring.remove(); A.sprite.material.rotation = 0;
    }
    await home(A);
  },

  // 5) CỘT SÁNG THĂNG THIÊN — móc hàm hất lên + ẤN TRẬN + CỘT SÁNG (giữ từ chiêu cũ)
  async sigil(ctx) {
    const { attacker: A, target: T } = ctx, p = ctx.power || 1, dir = dirFlat(A, T), side = V(-dir.z, 0, dir.x), kind = styleOf(A);
    const [c1, c2] = typeColors(ctx.type);
    await windup(A, dir, ctx, 0.3);
    await dash(A, contact(A, T, dir), ctx);
    if (ctx.missed) { dodge(T, side); await lunge(A, dir, 0.5); missed(T); await wait(0.15); await home(A); return; }
    // móc hàm: người ra chiêu bật lên theo
    strike(kind, A, T, ctx, dir, 0, false);
    const ay = A.body.position.y, ty = T.body.position.y, tp = T.group.position.clone();
    await tween(0.22, k => { const e = ease.out(k); A.body.position.y = ay + e * 0.8; T.body.position.y = ty + e * 1.6 * p; });
    // ấn trận dưới chân
    const R = Math.max(1.8, T.width * 1.2) * p;
    const sig = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: FXU.sigil(), color: c1, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sig.rotation.x = -Math.PI / 2; sig.position.set(tp.x, tp.y + 0.07, tp.z); sig.renderOrder = 19; Core.scene.add(sig);
    const spinOff = Core.onTick(dt => { sig.rotation.z += dt * 2.2; });
    Sfx.select();
    tween(0.3, k => { const s = R * ease.back(k); sig.scale.set(s, s, s); });
    home(A, 0.35, 0.3);
    await wait(0.18);
    // cột sáng bùng lên nuốt đối thủ
    const Hh = 10, w = Math.max(0.9, T.width * 0.6) * p;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(w, w * 0.7, Hh, 18, 1, true),
      new THREE.MeshBasicMaterial({ map: TX.beam, color: c2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    beam.position.set(tp.x, tp.y + Hh / 2, tp.z); beam.renderOrder = 22; Core.scene.add(beam);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.45, w * 0.3, Hh, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: WHITE, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, opacity: 0.4 }));
    core.position.copy(beam.position); core.renderOrder = 23; Core.scene.add(core);
    ctx.onImpact && ctx.onImpact();
    const hp = T.worldCenter(V());
    Sfx.impact(ctx.type, p * 1.4);
    T.flash('white', 0.25);
    glow(hp, c2, 4.5 * p, 0.4, { grow: 1.6 });
    sparkBurst(hp, [c1, c2], Math.round(80 * p), 1.4 * p);
    shockRing(tp, c1, 0.4, 5 * p, 0.55, true);
    emit({ pos: V().copy(tp).setY(tp.y + 0.1), spread: R * 0.7, flatY: true, count: Math.round(40 * p), dir: V(0, 1, 0), cone: 0.12, speed: [3, 6], colors: [c1, c2], life: [0.5, 0.9], size: [0.4 * p, 0] });
    shake(0.45 * p, 0.45);
    await tween(0.45, k => { const s = 1 + Math.sin(k * Math.PI) * 0.25; beam.scale.set(s, 1, s); core.scale.set(1 - k * 0.5, 1, 1 - k * 0.5); });
    // đối thủ rơi xuống + cột sáng tắt
    const ty1 = T.body.position.y;
    await tween(0.3, k => {
      T.body.position.y = ty + (ty1 - ty) * (1 - ease.in(k));
      beam.scale.set(1 - k, 1, 1 - k); beam.material.opacity = 1 - k; core.material.opacity = 0.4 * (1 - k); sig.material.opacity = 1 - k;
    });
    T.body.position.y = ty; T.squash.set(1.3, 0.75); dust(tp, 12);
    spinOff();
    for (const o of [beam, core, sig]) { o.geometry.dispose(); o.material.dispose(); removeObj(o); }
    A.body.position.set(0, 0, 0);
  },
};

Object.assign(SKILLS, MELEE);
export { MELEE };
