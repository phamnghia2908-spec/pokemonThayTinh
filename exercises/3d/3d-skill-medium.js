/**
 * 3d-skill-medium.js — GÓI CHIÊU VỪA của 18 hệ (mỗi hệ 1 chiêu, ~2–2,5 giây, hiệu ứng to hơn chiêu nhẹ).
 *
 *  Thường   Húc Mạnh       — bật nhảy cao, lao xuống húc, sóng xung kích + bụi đá
 *  Lửa      Phun Lửa       — luồng lửa xoắn ốc phun liên tục, địch bốc cháy, cột lửa
 *  Nước     Bão Bong Bóng  — chuỗi bong bóng to bay vòng quanh địch rồi vỡ liên tiếp, gợn sóng
 *  Điện     Sấm Sét        — mây đen kéo tới trên đầu địch, 2 tia sét đánh xuống, đất nứt phát sáng
 *  Cỏ       Roi Dây Leo    — 2 dây leo trồi lên, quấn địch rồi quất chéo, lá bay
 *  Băng     Tia Băng       — tia băng bắn thẳng, địch đóng băng trong pha lê rồi vỡ tan
 *  Giác Đấu Cước Xoáy      — áp sát, bật xoáy người đá mạnh, vòng lực + rung màn hình
 *  Độc      Bom Bùn Độc    — khối bùn tím bay vòng cung, vỡ tung thành vũng độc sủi bọt
 *  Đất      Độn Thổ        — chui xuống đất, vết nứt chạy tới, trồi lên dưới chân địch hất tung
 *  Bay      Lốc Xoáy       — vòi lốc cuộn lên nhấc bổng địch rồi quật xuống
 *  Siêu Linh Tia Tâm Linh  — tia sáng xoắn nhiều màu + các vòng ảo ảnh chạy dọc tia
 *  Bọ       Kéo Chữ X      — áp sát chém 2 nhát chéo thành chữ X xanh phát sáng
 *  Đá       Đá Lở          — nhiều tảng đá từ trên rơi xuống quanh địch
 *  Ma       Cầu Bóng Ma    — tụ cầu tím đen cuộn xoáy, bay lượn rồi nổ
 *  Rồng     Vuốt Rồng      — móng vuốt rồng khổng lồ mờ ảo hiện ra cào 3 nhát
 *  Bóng Tối Xung Bóng Tối  — các vòng sóng tối toả ra từ người đánh
 *  Thép     Pháo Ánh Kim   — ánh bạc tụ lại thành khối kim loại, bắn tia thép
 *  Tiên     Ánh Trăng      — mặt trăng hồng hiện trên trời, chiếu tia sáng xuống địch
 *
 * Cùng quy ước với gói nhẹ: màu theo hệ, độ to theo ctx.power, xử lý ctx.missed, gọi ctx.onImpact() 1 lần.
 * Máy yếu (Core.fxK < 1, xem 3d-perf.js) tự bớt hạt và bớt số khối hình.
 */
import { THREE, Core, shake } from './3d-core.js';
import { Sfx } from './3d-sound.js';
import { registerSkill, emit, tween, wait, glow, shockRing, sparkBurst, dust, popText, FXU } from './3d-skill.js';
import { LFX } from './3d-skill-light.js';
import { FIRE_IMPL } from './3d-skill-fire-new.js';

const { ease, stepForward, knockback, canvasTex, bolt, stripeTex } = FXU;
const TX = FXU.textures();
const { V, C, WHITE, UP, rnd, clamp01, tone, noise, add, kill, keep, cylGeo, planeGeo, addMat, plainMat, crystalMat, rockMat,
  spr, stretch, bez, frame, setup, mouth, aim, hit, chip, missFx, groundAt, speedLines, burstLines, rockGeo, debris, dashIn, dashBack, tex, leafMat, SVGI } = LFX;

// ───────────────────────── Tiện ích riêng ─────────────────────────
/** Số khối hình theo sức máy (máy yếu bớt) */
const nq = (n, min = 1) => Math.max(min, Math.round(n * Math.min(1, Core.fxK ?? 1)));
const Z = V(0, 0, 1);
const sphGeo = () => sphGeo.g || (sphGeo.g = keep(new THREE.SphereGeometry(1, 14, 10)));
const discGeo = () => discGeo.g || (discGeo.g = keep(new THREE.CircleGeometry(1, 28)));
const coneGeo = () => coneGeo.g || (coneGeo.g = keep(new THREE.ConeGeometry(1, 1, 5, 1)));
const tcyl = () => tcyl.g || (tcyl.g = keep(new THREE.CylinderGeometry(1, 1, 1, 14, 1, true)));

/** Vòng phẳng nằm trên đất, hoà trộn thường (sóng tối, vũng) */
function groundDisc(at, color, r, { map = null, add: isAdd = false, opacity = 0.85 } = {}) {
  const m = add(new THREE.Mesh(discGeo(), isAdd ? addMat(color, map, opacity) : plainMat(color, map, opacity)), 18);
  m.rotation.x = -Math.PI / 2;
  m.position.set(at.x, at.y + 0.04, at.z);
  m.scale.setScalar(r);
  return m;
}
/** Vòng (texture ring) dựng đứng, vuông góc với hướng d */
function ringPlane(at, d, color, size) {
  const m = add(new THREE.Mesh(planeGeo(), addMat(color, TX.ring, 1)), 23);
  m.position.copy(at);
  m.quaternion.setFromUnitVectors(Z, d);
  m.scale.setScalar(size);
  return m;
}
/** Nhấc bổng / quật địch: dịch body theo y (luôn trả về 0 khi xong) */
function lift(T, h, dur, fn) {
  return tween(dur, k => { T.body.position.y = h(k); fn && fn(k); }).then(() => { T.body.position.y = 0; });
}

// ───────────────────────── Texture riêng của gói ─────────────────────────
const MT = {};
const MK = {
  crack: () => canvasTex(256, (g, s) => {
    g.translate(s / 2, s / 2);
    g.strokeStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 10; g.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      let a = i / 7 * Math.PI * 2 + rnd(-0.3, 0.3), x = 0, y = 0;
      g.lineWidth = 5;
      g.beginPath(); g.moveTo(0, 0);
      for (let j = 0; j < 5; j++) {
        a += rnd(-0.5, 0.5); const L = s * rnd(0.06, 0.1);
        x += Math.cos(a) * L; y += Math.sin(a) * L; g.lineTo(x, y); g.lineWidth = 5 - j * 0.8;
      }
      g.stroke();
    }
  }),
  claw: () => canvasTex(256, (g, s) => {
    g.translate(s / 2, s / 2);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, s * 0.5);
    gr.addColorStop(0, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(-s / 2, -s / 2, s, s);
    g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 14;
    for (let i = -1; i <= 1; i++) {
      g.save(); g.rotate(i * 0.32);
      g.beginPath();
      g.moveTo(-s * 0.05, s * 0.18);
      g.quadraticCurveTo(-s * 0.08, -s * 0.18, s * 0.04, -s * 0.44);
      g.quadraticCurveTo(s * 0.02, -s * 0.14, s * 0.06, s * 0.18);
      g.closePath(); g.fill(); g.restore();
    }
    g.beginPath(); g.ellipse(0, s * 0.26, s * 0.2, s * 0.12, 0, 0, Math.PI * 2); g.fill();
  }),
  moon: () => canvasTex(256, (g, s) => {
    const c = s / 2;
    const gr = g.createRadialGradient(c, c, s * 0.18, c, c, s * 0.5);
    gr.addColorStop(0, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
    const m = g.createRadialGradient(c - s * 0.06, c - s * 0.06, 0, c, c, s * 0.24);
    m.addColorStop(0, '#ffffff'); m.addColorStop(0.7, '#ffe3f2'); m.addColorStop(1, '#ffb6dc');
    g.fillStyle = m; g.beginPath(); g.arc(c, c, s * 0.24, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(230,150,200,0.45)';
    [[-0.07, -0.05, 0.05], [0.08, 0.04, 0.035], [-0.02, 0.1, 0.03], [0.05, -0.1, 0.025]].forEach(([x, y, r]) => { g.beginPath(); g.arc(c + x * s, c + y * s, r * s, 0, Math.PI * 2); g.fill(); });
  }),
  xmark: () => canvasTex(256, (g, s) => {
    g.translate(s / 2, s / 2);
    g.shadowColor = '#fff'; g.shadowBlur = 18; g.fillStyle = '#fff';
    [Math.PI / 4, -Math.PI / 4].forEach(a => {
      g.save(); g.rotate(a);
      g.beginPath(); g.moveTo(-s * 0.46, 0); g.quadraticCurveTo(0, -s * 0.07, s * 0.46, 0); g.quadraticCurveTo(0, s * 0.07, -s * 0.46, 0); g.fill();
      g.restore();
    });
  }),
};
const mt = n => MT[n] || (MT[n] = MK[n]());

// ════════════════════════════ 18 CHIÊU VỪA ════════════════════════════

// 1) THƯỜNG — Húc Mạnh ─────────────────────────────────────
async function normalMedium(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, side, missed } = S;
  // nhún lấy đà
  Sfx.charge('normal', p, 0.35);
  await tween(0.35, k => { const e = ease.out(k); A.squash.set(1 + 0.28 * e, 1 - 0.25 * e); A.body.position.copy(dir).multiplyScalar(-0.35 * e); });
  dust(A.group.position, 14);
  // bật cao rồi lao xuống
  const reach = V().subVectors(T.group.position, A.group.position); reach.y = 0;
  const gap = Math.max(0.8, T.width * 0.45 + A.width * 0.4);
  const local = V().copy(dir).multiplyScalar(Math.max(0, reach.length() - gap));
  if (missed) local.addScaledVector(side, 1.4);
  const b0 = A.body.position.clone();
  const H = 2.2 + 0.4 * p;
  Sfx.whoosh(p, 0.4);
  await tween(0.5, k => {
    A.body.position.lerpVectors(b0, local, ease.inOut(k));
    A.body.position.y = Math.sin(k * Math.PI * 0.92) * H * (k < 0.75 ? 1 : 1 - (k - 0.75) * 2.2);
    A.squash.set(0.85, 1.15);
    if (Math.random() < 0.5) emit({ pos: A.worldCenter(V()), count: 2, speed: [0.2, 0.6], colors: [c2, WHITE], life: [0.25, 0.4], size: [0.4 * p, 0] });
  });
  A.body.position.y = 0;
  const at = missed ? groundAt(S, aim(S)) : V().copy(T.group.position);
  A.squash.set(1.35, 0.7);
  if (missed) missFx(S, aim(S));
  else hit(S, T.worldCenter(V()), { k: 1.2, kb: 0.8, sparks: 50 });
  shockRing(at, c1, 0.4, 4.2 * p, 0.55, true);
  shockRing(at, WHITE, 0.3, 2.6 * p, 0.35, true);
  dust(at, 26); dust(V().copy(at).addScaledVector(side, 0.8), 10); dust(V().copy(at).addScaledVector(side, -0.8), 10);
  debris(V(at.x, at.y + 0.1, at.z), at.y, rockMat(C('#9a8a70')), nq(7, 3), 0.1, p, [3, 5]);
  noise({ dur: 0.35, vol: 0.16, f0: 600, f1: 90, q: 0.8 });
  shake(0.3 * p, 0.35);
  await wait(0.35);
  await dashBack(S, 0.4);
}

// 2) LỬA — Phun Lửa ──────────────────────────────────────
async function fireMedium(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, missed } = S;
  const goBack = await stepForward(A, dir, 0.4);
  A.flash([2.6, 1.4, 0.6], 0.5);
  Sfx.charge('fire', p, 0.45);
  const o0 = mouth(S, 0.25);
  emit({ pos: o0, count: 26, speed: [0.3, 0.8], colors: [c1, c2], life: [0.4, 0.4], size: [0.4 * p, 0.1], spread: 1.1, toward: o0 });
  glow(o0, c2, 1.8 * p, 0.45, { grow: 0.4 });
  await wait(0.42);
  // luồng lửa liên tục
  const end = aim(S);
  const d = V().subVectors(end, o0); const L = d.length(); d.normalize();
  const { s: sd, u } = frame(d);
  const core = add(new THREE.Mesh(tcyl(), addMat(C('#ffd36a'), null, 0.9)), 23);
  const flames = [];
  for (let i = 0; i < nq(10, 5); i++) flames.push(spr(TX.glow, i % 2 ? c1 : c2, 0.01));
  noise({ dur: 1.15, vol: 0.13, f0: 900, f1: 500, q: 0.6 });
  tone({ type: 'sawtooth', f0: 90, f1: 70, dur: 1.1, vol: 0.04 });
  let burned = 0;
  await tween(1.1, (k, dt) => {
    const grow = clamp01(k / 0.25), fade = k > 0.85 ? (1 - k) / 0.15 : 1;
    const tip = V().copy(o0).addScaledVector(d, L * grow);
    stretch(core, o0, tip, (0.12 + 0.05 * Math.sin(Core.time * 40)) * p * fade);
    core.material.opacity = 0.85 * fade;
    flames.forEach((f, i) => {
      const t = ((Core.time * 1.8 + i / flames.length) % 1) * grow;
      const ang = Core.time * 11 + i * 2.1;
      const r = (0.12 + t * 0.45) * p;
      f.position.copy(o0).addScaledVector(d, L * t).addScaledVector(sd, Math.cos(ang) * r).addScaledVector(u, Math.sin(ang) * r);
      f.scale.setScalar((0.4 + t * 0.9) * p * fade);
    });
    emit({ pos: tip, count: 3, speed: [1, 2.5], dir: d, cone: 0.6, colors: [c1, c2, C('#fff0b0')], life: [0.25, 0.45], size: [0.7 * p, 0], spread: 0.2 });
    emit({ pos: o0, count: 2, speed: [L * 1.6, L * 2], dir: d, cone: 0.12, colors: [c2, C('#ffe28a')], life: [0.35, 0.45], size: [0.35 * p, 0.8 * p], drag: 0.5 });
    if (!missed && grow >= 1 && (burned += dt) > 0.22) { burned = 0; chip(S, end, 0.25); }
  });
  kill(core); flames.forEach(kill);
  goBack();
  const g = groundAt(S, end);
  if (missed) { missFx(S, end); groundDisc(g, C('#2a1a10'), 0.6, { opacity: 0.5 }); }
  else {
    hit(S, end, { kb: 0.45, sparks: 40, tint: [3, 1.6, 0.6] });
    T.flash([3, 1.4, 0.5], 0.6);
  }
  // cột lửa bùng lên + mặt đất cháy xém
  const pillar = add(new THREE.Mesh(tcyl(), addMat(c1, stripeTex(), 0.85)), 23);
  const scorch = groundDisc(g, C('#1c0e06'), 0.1, { opacity: 0.6 });
  pillar.material.map = stripeTex();
  tone({ type: 'sawtooth', f0: 160, f1: 60, dur: 0.6, vol: 0.06 });
  await tween(0.7, k => {
    const h = 3.2 * p * ease.out(Math.min(1, k * 2.2));
    pillar.position.set(g.x, g.y + h / 2, g.z);
    pillar.scale.set(0.55 * p * (1 - k * 0.4), h, 0.55 * p * (1 - k * 0.4));
    pillar.material.opacity = 0.85 * (1 - ease.in(k));
    if (pillar.material.map) pillar.material.map.offset.y -= 0.05;
    scorch.scale.setScalar(1.2 * p * ease.out(k));
    emit({ pos: V(g.x, g.y + rnd(0.2, h), g.z), count: 3, speed: [0.5, 1.4], dir: UP, cone: 0.5, colors: [c1, c2, C('#ffec9a')], life: [0.3, 0.6], size: [0.6 * p, 0], spread: 0.35 });
  });
  kill(pillar);
  tween(0.6, k => { scorch.material.opacity = 0.6 * (1 - k); }).then(() => kill(scorch));
  await wait(0.1);
}

// 3) NƯỚC — Bão Bong Bóng ─────────────────────────────────
async function waterMedium(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, missed } = S;
  const goBack = await stepForward(A, dir, 0.3);
  Sfx.charge('water', p, 0.4);
  const o = mouth(S, 0.15), end = aim(S);
  const n = nq(9, 5);
  const bs = [];
  for (let i = 0; i < n; i++) {
    const b = spr(tex('bubble'), i % 3 ? c2 : WHITE, 0.01, { add: false, opacity: 0.95 });
    bs.push({ b, ph: i / n * Math.PI * 2, sz: rnd(0.55, 0.85) * p, d: i * 0.05 });
  }
  // thổi bong bóng quanh người
  await tween(0.45, k => {
    bs.forEach((x, i) => {
      const a = x.ph + k * 3;
      x.b.position.copy(o).add(V(Math.cos(a) * 0.7 * p, Math.sin(k * 6 + i) * 0.15, Math.sin(a) * 0.7 * p));
      x.b.scale.setScalar(x.sz * ease.back(clamp01(k * 2 - x.d * 2)));
    });
    if (Math.random() < 0.3) tone({ type: 'sine', f0: rnd(500, 900), f1: rnd(1000, 1500), dur: 0.08, vol: 0.03 });
  });
  goBack();
  // bay tới và quây quanh địch
  const R = Math.max(0.9, T.width * 0.6) * p;
  const pos0 = bs.map(x => x.b.position.clone());
  Sfx.whoosh(p * 0.7, 0.5);
  await tween(0.55, k => {
    bs.forEach((x, i) => {
      const a = x.ph + k * 5;
      const ring = V().copy(end).add(V(Math.cos(a) * R, Math.sin(a * 2) * 0.25, Math.sin(a) * R));
      x.b.position.lerpVectors(pos0[i], ring, ease.inOut(k));
    });
  });
  // xoay vòng rồi vỡ lần lượt
  let popped = 0;
  const popAt = bs.map((_, i) => 0.15 + i * 0.55 / n);
  await tween(0.8, k => {
    bs.forEach((x, i) => {
      if (x.dead) return;
      const a = x.ph + 5 + k * 7, r = R * (1 - k * 0.45);
      x.b.position.copy(end).add(V(Math.cos(a) * r, Math.sin(a * 2) * 0.25, Math.sin(a) * r));
      if (k >= popAt[i]) {
        x.dead = true; popped++;
        const at = x.b.position.clone();
        kill(x.b);
        emit({ pos: at, count: 12, speed: [1.5, 3.5], colors: [c1, c2, WHITE], life: [0.25, 0.5], size: [0.2 * p, 0], gravity: 8 });
        glow(at, c2, 0.9 * p, 0.15, { grow: 1.8 });
        tone({ type: 'sine', f0: rnd(700, 1100), f1: 1800, dur: 0.07, vol: 0.06 });
        if (!missed && popped < n) chip(S, end, 0.25);
      }
    });
  });
  bs.forEach(x => { if (!x.dead) kill(x.b); });
  const g = groundAt(S, end);
  if (missed) missFx(S, end);
  else hit(S, end, { kb: 0.5, sparks: 30, tint: [1.6, 2.2, 3.2] });
  // gợn sóng nước
  [0, 0.12, 0.24].forEach((dl, i) => setTimeout(() => shockRing(g, i ? c2 : c1, 0.3, (2.4 + i) * p, 0.6, true), dl * 1000));
  emit({ pos: V(g.x, g.y + 0.2, g.z), count: 26, speed: [2, 4.5], dir: UP, cone: 0.7, colors: [c1, c2, WHITE], life: [0.4, 0.7], size: [0.25 * p, 0], gravity: 12 });
  noise({ dur: 0.4, vol: 0.1, f0: 1400, f1: 300, q: 0.7 });
  await wait(0.4);
}

// 4) ĐIỆN — Sấm Sét ───────────────────────────────────────
async function electricMedium(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, missed } = S;
  A.flash('glow', 0.5);
  Sfx.charge('electric', p, 0.4);
  emit({ pos: A.worldCenter(V()), count: 20, speed: [1, 3], colors: [c1, WHITE], life: [0.15, 0.3], size: [0.25 * p, 0], spread: 0.4 });
  const end = aim(S), g = groundAt(S, end);
  const top = V(g.x, g.y + 4.2 + T.height * 0.5, g.z);
  // mây đen kéo tới
  const clouds = [];
  for (let i = 0; i < nq(7, 4); i++) {
    const c = spr(tex('smoke'), C(i % 2 ? '#3b3f52' : '#565b72'), 0.01, { add: false, opacity: 0.95 });
    clouds.push({ c, off: V(rnd(-1.3, 1.3), rnd(-0.25, 0.3), rnd(-1.0, 1.0)).multiplyScalar(p), sz: rnd(1.4, 2.1) * p });
  }
  noise({ dur: 0.6, vol: 0.06, f0: 200, f1: 120, q: 0.5 });
  await tween(0.5, k => {
    clouds.forEach(x => { x.c.position.copy(top).add(x.off); x.c.scale.setScalar(x.sz * ease.out(k)); x.c.material.rotation += 0.01; });
  });
  const crack = add(new THREE.Mesh(planeGeo(), addMat(c1, mt('crack'), 0)), 19);
  crack.rotation.x = -Math.PI / 2; crack.position.set(g.x, g.y + 0.05, g.z); crack.scale.setScalar(2.6 * p);
  // 2 tia sét
  for (let s = 0; s < 2; s++) {
    const from = V().copy(top).add(V(rnd(-0.5, 0.5), -0.3, rnd(-0.5, 0.5)));
    const to = s === 0 || missed ? V(g.x + rnd(-0.3, 0.3), g.y + 0.1, g.z + rnd(-0.3, 0.3)) : T.worldCenter(V());
    bolt(from, to, c1, 1.6 * p); bolt(from, V().copy(to).add(V(rnd(-0.3, 0.3), 0, rnd(-0.3, 0.3))), c2, 0.8 * p);
    glow(to, c1, 3 * p, 0.25, { grow: 1.6 }); glow(top, WHITE, 3 * p, 0.2);
    clouds.forEach(x => x.c.material.color.set('#c7c4ff'));
    setTimeout(() => clouds.forEach(x => x.c.material.color.set('#4a4e64')), 90);
    noise({ dur: 0.5, vol: 0.2, f0: 4000, f1: 200, q: 0.4 });
    tone({ type: 'square', f0: 120, f1: 40, dur: 0.4, vol: 0.06 });
    crack.material.opacity = 1;
    if (s === 0) {
      if (!missed) chip(S, end, 0.5);
      shockRing(g, c1, 0.3, 2.2 * p, 0.35, true);
      await wait(0.42);
    } else {
      if (missed) missFx(S, end);
      else hit(S, end, { k: 1.15, kb: 0.4, sparks: 50, tint: [3, 3, 1.2] });
      emit({ pos: V(g.x, g.y + 0.2, g.z), count: 30, speed: [2, 5], colors: [c1, WHITE], life: [0.15, 0.35], size: [0.25 * p, 0], spread: 0.6 });
    }
  }
  // tàn điện + mây tan
  await tween(0.65, k => {
    crack.material.opacity = (1 - k) * (0.6 + 0.4 * Math.random());
    clouds.forEach(x => { x.c.material.opacity = 0.95 * (1 - k); x.c.position.y += 0.01; });
    if (Math.random() < 0.3) emit({ pos: V(g.x + rnd(-1, 1), g.y + 0.1, g.z + rnd(-1, 1)), count: 3, speed: [1, 2], colors: [c1, WHITE], life: [0.1, 0.2], size: [0.2, 0] });
  });
  kill(crack); clouds.forEach(x => kill(x.c));
}

// 5) CỎ — Roi Dây Leo ─────────────────────────────────────
function vineMesh(curve, r, color) {
  const geo = new THREE.TubeGeometry(curve, 48, r, 5, false);
  const m = add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.25 })), 21);
  m.geometry.setDrawRange(0, 0);
  m.userData.n = geo.index.count;
  return m;
}
async function grassMedium(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, side, missed } = S;
  Sfx.charge('grass', p, 0.35);
  A.flash('glow', 0.4);
  const end = aim(S), g = groundAt(S, end);
  const base = A.group.position;
  const vines = [];
  for (const sg of [-1, 1]) {
    const pts = [];
    const st = V().copy(base).addScaledVector(side, sg * 0.6).addScaledVector(dir, 0.3); st.y = base.y - 0.2;
    pts.push(st, V().copy(st).add(V(0, 1.2, 0)).addScaledVector(dir, 0.6));
    const mid = V().lerpVectors(st, g, 0.55).addScaledVector(side, sg * 0.9); mid.y = g.y + 1.6;
    pts.push(mid);
    const R = Math.max(0.55, T.width * 0.45);
    for (let i = 0; i < 6; i++) {           // quấn quanh địch
      const a = (sg > 0 ? 0 : Math.PI) + i / 6 * Math.PI * 2 * sg;
      pts.push(V(g.x + Math.cos(a) * R * (1 - i * 0.05), g.y + 0.25 + i * 0.13 * T.height, g.z + Math.sin(a) * R * (1 - i * 0.05)));
    }
    vines.push(vineMesh(new THREE.CatmullRomCurve3(pts), 0.07 * p, sg > 0 ? C('#3f9e3a') : C('#57b845')));
  }
  dust(base, 10);
  noise({ dur: 0.7, vol: 0.07, f0: 500, f1: 1500, q: 1.5 });
  await tween(0.7, k => { vines.forEach(v => v.geometry.setDrawRange(0, Math.floor(v.userData.n * ease.out(k) / 3) * 3)); });
  if (!missed) { chip(S, end, 0.4); T.squash.set(0.85, 1.05); }
  // siết chặt
  tone({ type: 'triangle', f0: 200, f1: 120, dur: 0.3, vol: 0.06 });
  await tween(0.3, k => { vines.forEach(v => v.scale.setScalar(1 + Math.sin(k * Math.PI * 3) * 0.02)); });
  // thu dây, quất chéo
  vines.forEach(v => tween(0.25, k => v.geometry.setDrawRange(0, Math.floor(v.userData.n * (1 - k) / 3) * 3)).then(() => kill(v)));
  emit({ pos: end, count: 18, speed: [1, 3], colors: [c1, c2], life: [0.4, 0.8], size: [0.3 * p, 0], gravity: 3, spread: 0.6 });
  await wait(0.15);
  for (let i = 0; i < 2; i++) {
    const sl = spr(tex('slash'), i ? c2 : C('#b6ff7a'), 0.01, { rot: i ? -0.8 : 0.8 + Math.PI });
    sl.position.copy(end).addScaledVector(dir, -0.2);
    Sfx.whoosh(p, 0.18);
    tone({ type: 'square', f0: 900, f1: 300, dur: 0.1, vol: 0.05 });
    tween(0.3, k => { sl.scale.setScalar(2.6 * p * (0.4 + 0.6 * ease.out(k))); sl.material.opacity = 1 - ease.in(k); }).then(() => kill(sl));
    if (!missed) { if (i === 0) chip(S, end, 0.45); else hit(S, end, { kb: 0.55, sparks: 36 }); }
    await wait(0.18);
  }
  if (missed) missFx(S, end);
  // lá bay
  for (let i = 0; i < nq(10, 4); i++) {
    const lf = add(new THREE.Mesh(planeGeo(), leafMat()), 22);
    lf.position.copy(end); lf.scale.setScalar(0.35 * p);
    const v = V(rnd(-2, 2), rnd(1.5, 3.5), rnd(-2, 2)), w = V(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8));
    tween(0.9, (k, dt) => { v.y -= 5 * dt; v.multiplyScalar(0.97); lf.position.addScaledVector(v, dt); lf.rotation.x += w.x * dt; lf.rotation.y += w.y * dt; lf.rotation.z += w.z * dt; if (k > 0.7) lf.scale.setScalar(0.35 * p * (1 - (k - 0.7) / 0.3)); }).then(() => kill(lf));
  }
  await wait(0.45);
}

// 6) BĂNG — Tia Băng ──────────────────────────────────────
async function iceMedium(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, missed } = S;
  const goBack = await stepForward(A, dir, 0.4);
  Sfx.charge('ice', p, 0.4);
  const o = mouth(S, 0.25), end = aim(S);
  emit({ pos: o, count: 24, speed: [0.3, 0.8], colors: [c1, WHITE], life: [0.35, 0.35], size: [0.3 * p, 0.05], spread: 1, toward: o });
  glow(o, c2, 1.5 * p, 0.4, { grow: 0.5 });
  await wait(0.38);
  const d = V().subVectors(end, o).normalize();
  const { s: sd, u } = frame(d);
  const beam = add(new THREE.Mesh(tcyl(), addMat(c1, null, 0.8)), 23);
  const core = add(new THREE.Mesh(tcyl(), addMat(WHITE, null, 1)), 24);
  tone({ type: 'sine', f0: 1500, f1: 2200, dur: 0.75, vol: 0.05 });
  noise({ dur: 0.75, vol: 0.06, f0: 6000, f1: 3000, q: 2 });
  const L = o.distanceTo(end);
  await tween(0.75, k => {
    const grow = clamp01(k / 0.2), f = k > 0.85 ? (1 - k) / 0.15 : 1;
    const tip = V().copy(o).addScaledVector(d, L * grow);
    stretch(beam, o, tip, 0.22 * p * f); stretch(core, o, tip, 0.07 * p * f);
    beam.material.opacity = 0.75 * f;
    const t = Math.random() * grow, a = Core.time * 14 + t * 20;
    emit({ pos: V().copy(o).addScaledVector(d, L * t).addScaledVector(sd, Math.cos(a) * 0.3 * p).addScaledVector(u, Math.sin(a) * 0.3 * p), count: 2, speed: [0.1, 0.4], colors: [c1, c2, WHITE], life: [0.3, 0.5], size: [0.22 * p, 0] });
  });
  kill(beam); kill(core);
  goBack();
  if (missed) {
    missFx(S, end);
    const g = groundAt(S, end);
    for (let i = 0; i < nq(5, 3); i++) { const sp = add(new THREE.Mesh(coneGeo(), crystalMat(c2, c1)), 21); sp.position.set(g.x + rnd(-0.5, 0.5), g.y, g.z + rnd(-0.5, 0.5)); sp.scale.set(0.12, 0.5, 0.12); tween(0.5, k => { sp.scale.y = 0.5 * (k < 0.3 ? k / 0.3 : 1 - (k - 0.3) / 0.7); }).then(() => kill(sp)); }
    await wait(0.4); return;
  }
  // đóng băng trong khối pha lê
  const c = T.worldCenter(V());
  const ice = add(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), crystalMat(C('#bfefff'), c1)), 24);
  ice.material.opacity = 0.65;
  ice.position.copy(c);
  const sx = Math.max(0.55, T.width * 0.6), sy = Math.max(0.6, T.height * 0.62);
  T.flash([1.6, 2.4, 3.4], 0.9);
  chip(S, c, 0.35);
  tone({ type: 'triangle', f0: 2600, f1: 1600, dur: 0.25, vol: 0.06 });
  await tween(0.3, k => { const e = ease.back(k); ice.scale.set(sx * e, sy * e, sx * e); ice.rotation.y = k * 0.6; });
  T.squash.set(1, 1);
  await wait(0.35);
  // vỡ tan
  kill(ice);
  hit(S, c, { k: 1.1, kb: 0.4, sparks: 40, tint: [2.4, 3, 3.6] });
  noise({ dur: 0.35, vol: 0.14, f0: 7000, f1: 2500, q: 1 });
  tone({ type: 'square', f0: 2400, f1: 900, dur: 0.18, vol: 0.05 });
  debris(c, T.group.position.y, crystalMat(C('#d8f6ff'), c1), nq(10, 5), 0.16 * p, p, [2, 5]);
  shockRing(T.group.position, c2, 0.3, 2.8 * p, 0.45, true);
  await wait(0.5);
}

// 7) GIÁC ĐẤU — Cước Xoáy ─────────────────────────────────
async function fightingMedium(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, missed } = S;
  A.flash([2.6, 1.6, 1.2], 0.35);
  Sfx.charge('fighting', p, 0.3);
  const local = await dashIn(S, 0.25);
  // bật lên xoay người
  const spinRing = add(new THREE.Mesh(planeGeo(), addMat(c2, TX.ring, 0.9)), 23);
  spinRing.rotation.x = -Math.PI / 2;
  Sfx.whoosh(p * 1.3, 0.5);
  await tween(0.5, k => {
    A.body.position.set(local.x, local.y + Math.sin(k * Math.PI) * 1.3, local.z);
    A.squash.set(Math.cos(k * Math.PI * 6) * 0.9 + (Math.cos(k * Math.PI * 6) >= 0 ? 0.1 : -0.1), 1.05);
    const c = A.worldCenter(V());
    spinRing.position.copy(c);
    spinRing.scale.setScalar((1.2 + k * 0.8) * p);
    spinRing.rotation.z += 0.5;
    spinRing.material.opacity = 0.9 * Math.sin(k * Math.PI);
    if (Math.random() < 0.6) { const a = Core.time * 30; emit({ pos: V(c.x + Math.cos(a) * 0.7 * p, c.y, c.z + Math.sin(a) * 0.7 * p), count: 2, speed: [0.2, 0.5], colors: [c1, WHITE], life: [0.15, 0.3], size: [0.3 * p, 0] }); }
  });
  kill(spinRing);
  A.squash.set(1.25, 0.85);
  const at = missed ? aim(S) : T.worldCenter(V());
  if (missed) missFx(S, at);
  else {
    hit(S, at, { k: 1.25, kb: 1.0, sparks: 55, tint: [3.2, 2, 1.6] });
    burstLines(at, c1, p * 1.3, nq(10, 5), 2);
    const fr = spr(TX.ring, c2, 0.4);
    fr.position.copy(at);
    tween(0.35, k => { fr.scale.setScalar((0.5 + 4 * ease.out(k)) * p); fr.material.opacity = 1 - k; }).then(() => kill(fr));
    const star = spr(tex('star'), WHITE, 2.2 * p);
    star.position.copy(at);
    tween(0.25, k => { star.material.opacity = 1 - k; star.material.rotation = k; }).then(() => kill(star));
  }
  tone({ type: 'square', f0: 140, f1: 50, dur: 0.25, vol: 0.09 });
  noise({ dur: 0.25, vol: 0.18, f0: 1500, f1: 200, q: 0.7 });
  shake(0.4 * p, 0.4);
  await wait(0.35);
  await dashBack(S, 0.4);
}

// 8) ĐỘC — Bom Bùn Độc ────────────────────────────────────
async function poisonMedium(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, missed } = S;
  const goBack = await stepForward(A, dir, 0.35);
  Sfx.charge('poison', p, 0.4);
  const o = mouth(S, 0.2), end = aim(S);
  const blob = add(new THREE.Mesh(sphGeo(), new THREE.MeshLambertMaterial({ color: C('#7a2f9c'), emissive: c1, emissiveIntensity: 0.35 })), 21);
  const halo = glow(o, c1, 0.1);
  blob.position.copy(o);
  tone({ type: 'sine', f0: 120, f1: 220, dur: 0.4, vol: 0.06 });
  await tween(0.4, k => {
    const r = 0.45 * p * ease.back(k);
    blob.scale.set(r * (1 + Math.sin(Core.time * 20) * 0.08), r * (1 - Math.sin(Core.time * 20) * 0.08), r);
    halo.position.copy(o); halo.scale.setScalar(r * 3.2);
  });
  goBack();
  const ctrl = V().lerpVectors(o, end, 0.5); ctrl.y += 2.2 + 0.4 * p;
  Sfx.whoosh(p * 0.8, 0.5);
  await tween(0.55, (k, dt) => {
    bez(blob.position, o, ctrl, end, k);
    halo.position.copy(blob.position);
    blob.rotation.x += dt * 8;
    emit({ pos: blob.position, count: 2, speed: [0.2, 0.6], colors: [c1, c2, C('#3a1050')], life: [0.4, 0.7], size: [0.3 * p, 0.05], gravity: 7 });
  });
  kill(blob); kill(halo);
  const g = groundAt(S, end);
  if (missed) missFx(S, end);
  else { hit(S, end, { kb: 0.4, sparks: 30, tint: [2.2, 1, 2.8] }); T.flash([2, 0.9, 2.6], 0.8); }
  noise({ dur: 0.35, vol: 0.14, f0: 500, f1: 100, q: 0.6 });
  emit({ pos: end, count: 34, speed: [2, 5], dir: UP, cone: 0.9, colors: [c1, c2, C('#4b1466')], life: [0.4, 0.8], size: [0.4 * p, 0.05], gravity: 12 });
  // vũng độc sủi bọt
  const pool = groundDisc(g, C('#6a1f8c'), 0.1, { opacity: 0.85 });
  const shine = groundDisc(g, c2, 0.1, { add: true, opacity: 0.35 });
  await tween(1.1, k => {
    const r = 1.4 * p * ease.out(Math.min(1, k * 3));
    pool.scale.setScalar(r); shine.scale.setScalar(r * 0.75);
    const f = k > 0.7 ? (1 - k) / 0.3 : 1;
    pool.material.opacity = 0.85 * f; shine.material.opacity = 0.35 * f;
    if (Math.random() < 0.35) {
      const b = spr(tex('bubble'), c2, 0.01, { add: false });
      const a = rnd(0, 6.28), rr = rnd(0, r * 0.8);
      b.position.set(g.x + Math.cos(a) * rr, g.y + 0.1, g.z + Math.sin(a) * rr);
      const sz = rnd(0.15, 0.3) * p;
      tween(0.4, kk => { b.scale.setScalar(sz * ease.out(kk)); b.position.y += 0.006; }).then(() => {
        emit({ pos: b.position, count: 4, speed: [0.5, 1.2], colors: [c1, c2], life: [0.2, 0.35], size: [0.12, 0] });
        kill(b);
      });
      if (Math.random() < 0.4) tone({ type: 'sine', f0: rnd(200, 350), f1: rnd(500, 700), dur: 0.06, vol: 0.03 });
    }
    if (Math.random() < 0.2) emit({ pos: V(g.x, g.y + 0.3, g.z), count: 1, speed: [0.3, 0.6], dir: UP, colors: [C('#9b4fc0')], life: [0.6, 1], size: [0.8 * p, 1.4 * p], spread: 0.6 });
  });
  kill(pool); kill(shine);
}

// 9) ĐẤT — Độn Thổ ────────────────────────────────────────
async function groundMedium(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, missed } = S;
  const home = V().copy(A.group.position);
  Sfx.charge('ground', p, 0.3);
  // chui xuống đất
  noise({ dur: 0.45, vol: 0.12, f0: 300, f1: 80, q: 0.6 });
  await tween(0.4, k => {
    A.body.position.y = -A.height * 1.05 * ease.in(k);
    A.squash.set(1 + Math.sin(k * 30) * 0.06, 1);
    if (Math.random() < 0.6) dust(home, 3);
  });
  A.setOpacity(0);
  debris(V(home.x, home.y + 0.05, home.z), home.y, rockMat(C('#8f7752')), nq(6, 3), 0.1, p, [2, 4]);
  // vết nứt chạy tới
  const end = aim(S), g = groundAt(S, end);
  const L = V(home.x, 0, home.z).distanceTo(V(g.x, 0, g.z));
  const n = nq(9, 5);
  const marks = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 1) / (n + 1);
    const m = add(new THREE.Mesh(planeGeo(), plainMat(C('#3d2c18'), mt('crack'), 0.9)), 18);
    m.rotation.x = -Math.PI / 2; m.rotation.z = rnd(0, 6);
    m.position.lerpVectors(home, g, t); m.position.y = home.y + (g.y - home.y) * t + 0.04;
    m.scale.setScalar(0.01);
    marks.push({ m, t });
  }
  await tween(0.5, k => {
    marks.forEach(x => {
      if (k >= x.t && !x.on) {
        x.on = true;
        tween(0.15, kk => x.m.scale.setScalar((0.9 + 0.5 * x.t) * p * ease.back(kk)));
        dust(x.m.position, 4);
        if (Math.random() < 0.5) tone({ type: 'triangle', f0: rnd(80, 130), f1: 50, dur: 0.1, vol: 0.07 });
      }
    });
  });
  shake(0.1, 0.4);
  // trồi lên dưới chân địch
  const spikes = [];
  for (let i = 0; i < nq(7, 4); i++) {
    const a = i / 7 * Math.PI * 2;
    const m = add(new THREE.Mesh(coneGeo(), rockMat(i % 2 ? C('#a88b5e') : C('#7d6644'))), 21);
    const r = 0.5 * p;
    m.position.set(g.x + Math.cos(a) * r, g.y, g.z + Math.sin(a) * r);
    m.rotation.set(Math.sin(a) * 0.35, rnd(0, 6), -Math.cos(a) * 0.35);
    spikes.push({ m, h: rnd(0.8, 1.4) * p });
  }
  noise({ dur: 0.4, vol: 0.2, f0: 400, f1: 60, q: 0.5 });
  tone({ type: 'square', f0: 90, f1: 35, dur: 0.35, vol: 0.08 });
  spikes.forEach(s => tween(0.18, k => { const e = ease.back(k); s.m.scale.set(0.28 * p, s.h * e, 0.28 * p); s.m.position.y = g.y + s.h * e * 0.5; }));
  debris(V(g.x, g.y + 0.1, g.z), g.y, rockMat(C('#9b8058')), nq(9, 4), 0.13, p, [4, 7]);
  dust(g, 24);
  if (missed) missFx(S, end);
  else {
    hit(S, end, { k: 1.2, kb: 0, sparks: 40, tint: [2.4, 1.9, 1.2] });
    lift(T, k => Math.sin(k * Math.PI) * 1.4 * p, 0.55, k => { T.squash.set(0.9, 1.1); }).then(() => { dust(T.group.position, 12); shockRing(T.group.position, c1, 0.3, 2.2 * p, 0.35, true); });
  }
  // người đánh trồi lên lại ở chỗ cũ
  A.body.position.y = -A.height;
  A.setOpacity(1);
  await tween(0.4, k => { A.body.position.y = -A.height * (1 - ease.out(k)); });
  A.body.position.set(0, 0, 0);
  dust(home, 10);
  await wait(0.2);
  await tween(0.4, k => { spikes.forEach(s => { s.m.position.y = g.y + s.h * 0.5 - s.h * k; }); marks.forEach(x => x.m.material.opacity = 0.9 * (1 - k)); });
  spikes.forEach(s => kill(s.m)); marks.forEach(x => kill(x.m));
}

// 10) BAY — Lốc Xoáy ───────────────────────────────────────
async function flyingMedium(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, missed } = S;
  const goBack = await stepForward(A, dir, 0.4);
  Sfx.charge('flying', p, 0.3);
  for (let i = 0; i < 2; i++) { A.squash.set(1.2, 0.85); Sfx.whoosh(0.6, 0.15); await wait(0.15); A.squash.set(0.9, 1.1); await wait(0.1); }
  goBack();
  const end = aim(S), g = groundAt(S, end);
  // vòi lốc: 4 tầng ống sọc xoáy, càng cao càng loe
  const st = stripeTex();
  const layers = [];
  for (let i = 0; i < nq(4, 3); i++) {
    const geo = new THREE.CylinderGeometry(0.9 + i * 0.5, 0.35 + i * 0.4, 1.2, 16, 1, true);
    const m = add(new THREE.Mesh(geo, addMat(i % 2 ? c2 : WHITE, st, 0.55)), 22);
    layers.push({ m, i });
  }
  const H = 3.4 * p;
  noise({ dur: 1.5, vol: 0.13, f0: 700, f1: 1400, q: 1.2 });
  const lifted = !missed;
  if (lifted) chip(S, end, 0.3);
  await tween(1.25, (k, dt) => {
    const grow = ease.out(clamp01(k / 0.25)), f = k > 0.85 ? (1 - k) / 0.15 : 1;
    layers.forEach(({ m, i }) => {
      const sc = p * grow;
      m.scale.set(sc, H / 4 * grow / 1.2 * 1.2, sc);
      m.position.set(g.x + Math.sin(Core.time * 3 + i) * 0.12, g.y + (i + 0.5) * H / 4 * grow, g.z + Math.cos(Core.time * 3 + i) * 0.12);
      m.rotation.y += dt * (9 - i);
      m.material.opacity = 0.5 * f;
    });
    st.offset.x += dt * 2;
    const a = Core.time * 12, hh = rnd(0, H);
    emit({ pos: V(g.x + Math.cos(a) * (0.5 + hh * 0.3), g.y + hh, g.z + Math.sin(a) * (0.5 + hh * 0.3)), count: 2, speed: [0.5, 1], colors: [c1, WHITE, C('#c9b48a')], life: [0.3, 0.5], size: [0.25 * p, 0] });
    if (lifted) { T.body.position.y = Math.sin(clamp01(k / 0.85) * Math.PI * 0.5) * 1.8 * p * (k < 0.85 ? 1 : 1 - (k - 0.85) / 0.15 * 0.2); T.squash.set(1 + Math.sin(Core.time * 25) * 0.1, 1); }
  });
  layers.forEach(({ m }) => kill(m));
  if (lifted) {
    // quật xuống
    const y0 = T.body.position.y;
    await tween(0.16, k => { T.body.position.y = y0 * (1 - ease.in(k)); });
    T.body.position.y = 0;
    hit(S, T.worldCenter(V()), { k: 1.1, kb: 0.3, sparks: 36 });
    dust(T.group.position, 22);
  } else missFx(S, end);
  for (let i = 0; i < nq(6, 3); i++) {
    const f = spr(tex('feather'), WHITE, 0.4 * p, { add: false, rot: rnd(0, 6) });
    f.position.set(g.x + rnd(-1, 1), g.y + rnd(1.5, 3), g.z + rnd(-1, 1));
    const sw = rnd(0, 6);
    tween(1, k => { f.position.y -= 0.02; f.position.x += Math.sin(Core.time * 4 + sw) * 0.01; f.material.rotation += 0.02; f.material.opacity = 1 - k; }).then(() => kill(f));
  }
  await wait(0.45);
}

// 11) SIÊU LINH — Tia Tâm Linh ────────────────────────────
async function psychicMedium(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, missed } = S;
  const goBack = await stepForward(A, dir, 0.35);
  A.flash([2.6, 1.6, 2.8], 0.7);
  Sfx.charge('psychic', p, 0.45);
  const o = mouth(S, 0.2), end = aim(S);
  for (let i = 0; i < 3; i++) setTimeout(() => shockRing(A.group.position, c1, 0.3, 2 * p, 0.5, true), i * 120);
  [523, 659, 784].forEach((f, i) => tone({ type: 'sine', f0: f, f1: f * 1.5, dur: 0.4, vol: 0.04, delay: i * 0.1 }));
  await wait(0.45);
  const d = V().subVectors(end, o); const L = d.length(); d.normalize();
  const { s: sd, u } = frame(d);
  const strands = [];
  for (let i = 0; i < 3; i++) strands.push(add(new THREE.Mesh(tcyl(), addMat(C().setHSL(i / 3, 1, 0.6), null, 0.8)), 23));
  const rings = [];
  const col = new THREE.Color();
  tone({ type: 'sine', f0: 400, f1: 1200, dur: 0.95, vol: 0.05 });
  tone({ type: 'triangle', f0: 600, f1: 300, dur: 0.95, vol: 0.03 });
  let nextRing = 0, chipT = 0;
  await tween(0.95, (k, dt) => {
    const grow = clamp01(k / 0.2), f = k > 0.85 ? (1 - k) / 0.15 : 1;
    strands.forEach((m, i) => {
      const a = Core.time * 9 + i * 2.094, r = 0.12 * p;
      const off = V().addScaledVector(sd, Math.cos(a) * r).addScaledVector(u, Math.sin(a) * r);
      stretch(m, V().copy(o).add(off), V().copy(o).addScaledVector(d, L * grow).add(off), 0.09 * p * f);
      m.material.color.setHSL((Core.time * 0.8 + i / 3) % 1, 1, 0.62);
      m.material.opacity = 0.8 * f;
    });
    if (k > nextRing && k < 0.8) {
      nextRing = k + 0.1;
      col.setHSL((Core.time * 0.8) % 1, 1, 0.65);
      const rg = ringPlane(o, d, col.clone(), 0.6 * p);
      const t0 = Core.time;
      tween(0.55, kk => {
        rg.position.copy(o).addScaledVector(d, L * kk);
        rg.scale.setScalar((0.6 + Math.sin(kk * Math.PI) * 0.9) * p);
        rg.material.opacity = 1 - kk * 0.6;
        rg.rotation.z = (Core.time - t0) * 4;
      }).then(() => kill(rg));
      rings.push(rg);
    }
    if (!missed && grow >= 1 && (chipT += dt) > 0.25) { chipT = 0; chip(S, end, 0.25); }
  });
  strands.forEach(kill);
  goBack();
  if (missed) missFx(S, end);
  else {
    hit(S, end, { kb: 0.5, sparks: 44, tint: [2.8, 1.8, 3] });
    for (let i = 0; i < 3; i++) {
      const rg = spr(TX.ring, C().setHSL(i / 3, 1, 0.65), 0.4);
      rg.position.copy(end);
      tween(0.45, k => { rg.scale.setScalar((0.5 + (2 + i) * ease.out(k)) * p); rg.material.opacity = 1 - k; }).then(() => kill(rg));
    }
  }
  await wait(0.4);
}

// 12) BỌ — Kéo Chữ X ──────────────────────────────────────
async function bugMedium(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, missed } = S;
  A.flash([1.8, 2.8, 1.2], 0.4);
  Sfx.charge('bug', p, 0.3);
  emit({ pos: A.worldCenter(V()), count: 16, speed: [0.5, 1.5], colors: [c1, c2], life: [0.3, 0.5], size: [0.3 * p, 0], spread: 0.4 });
  await dashIn(S, 0.25);
  const at = missed ? aim(S) : T.worldCenter(V());
  const sz = 2.8 * p;
  for (let i = 0; i < 2; i++) {
    const sl = spr(tex('slash'), i ? c1 : C('#d6ff7a'), 0.01, { rot: i ? Math.PI * 0.75 : -Math.PI * 0.25 });
    sl.position.copy(at);
    A.squash.set(1.2, 0.85);
    Sfx.whoosh(p, 0.16);
    tone({ type: 'sawtooth', f0: 1400, f1: 500, dur: 0.12, vol: 0.05 });
    tween(0.28, k => { sl.scale.setScalar(sz * (0.3 + 0.7 * ease.out(k))); sl.material.opacity = k < 0.6 ? 1 : (1 - k) / 0.4; }).then(() => kill(sl));
    if (!missed && i === 0) chip(S, at, 0.45);
    await wait(0.2);
  }
  // chữ X phát sáng
  const x = spr(mt('xmark'), c1, 0.01);
  const x2 = spr(mt('xmark'), WHITE, 0.01, { opacity: 0.8 });
  x.position.copy(at); x2.position.copy(at);
  tone({ type: 'square', f0: 700, f1: 1400, dur: 0.25, vol: 0.04 });
  await tween(0.25, k => { const e = ease.back(k); x.scale.setScalar(sz * e); x2.scale.setScalar(sz * 0.7 * e); });
  if (missed) missFx(S, at);
  else hit(S, at, { k: 1.1, kb: 0.7, sparks: 44, tint: [2, 3, 1.4] });
  emit({ pos: at, count: 24, speed: [2, 4], colors: [c1, c2, WHITE], life: [0.3, 0.6], size: [0.25 * p, 0] });
  tween(0.45, k => { x.scale.setScalar(sz * (1 + k * 0.4)); x2.scale.setScalar(sz * 0.7 * (1 + k * 0.4)); x.material.opacity = x2.material.opacity = 1 - k; }).then(() => { kill(x); kill(x2); });
  await wait(0.3);
  await dashBack(S, 0.4);
}

// 13) ĐÁ — Đá Lở ──────────────────────────────────────────
async function rockMedium(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, missed } = S;
  Sfx.charge('rock', p, 0.35);
  await tween(0.3, k => A.squash.set(1 + 0.25 * ease.out(k), 1 - 0.2 * ease.out(k)));
  A.squash.set(0.85, 1.15);
  dust(A.group.position, 16); shockRing(A.group.position, c1, 0.3, 1.8 * p, 0.35, true);
  tone({ type: 'square', f0: 110, f1: 45, dur: 0.2, vol: 0.07 });
  shake(0.12, 0.2);
  const end = aim(S), g = groundAt(S, end);
  const n = nq(9, 5);
  const rocks = [];
  for (let i = 0; i < n; i++) {
    const center = i === n - 1;
    const a = rnd(0, 6.28), r = center ? 0 : rnd(0.6, 1.8) * p;
    const land = V(g.x + Math.cos(a) * r, g.y, g.z + Math.sin(a) * r);
    const size = (center ? 0.45 : rnd(0.22, 0.38)) * p;
    const m = add(new THREE.Mesh(rockGeo(size), rockMat(i % 3 ? C('#9c8d78') : C('#7a6b58'))), 21);
    m.position.set(land.x + rnd(-0.4, 0.4), g.y + rnd(4.5, 6), land.z + rnd(-0.4, 0.4));
    rocks.push({ m, land, size, delay: center ? 0.7 : i * 0.07, center, w: V(rnd(-6, 6), rnd(-6, 6), rnd(-6, 6)), start: m.position.clone() });
  }
  // bóng báo trước
  const sh = rocks.map(r => { const d = groundDisc(r.land, C('#000000'), r.size * 1.2, { opacity: 0 }); return d; });
  noise({ dur: 1.0, vol: 0.08, f0: 300, f1: 120, q: 0.6 });
  await tween(1.1, (k, dt) => {
    const t = k * 1.1;
    rocks.forEach((r, i) => {
      if (r.done) return;
      const lt = clamp01((t - r.delay) / 0.38);
      sh[i].material.opacity = 0.35 * lt;
      if (lt <= 0) { r.m.visible = false; return; }
      r.m.visible = true;
      r.m.position.lerpVectors(r.start, V(r.land.x, r.land.y + r.size * 0.7, r.land.z), ease.in(lt));
      r.m.rotation.x += r.w.x * dt; r.m.rotation.z += r.w.z * dt;
      if (lt >= 1) {
        r.done = true;
        dust(r.land, r.center ? 20 : 7);
        tone({ type: 'triangle', f0: rnd(90, 150), f1: 40, dur: 0.15, vol: r.center ? 0.1 : 0.06 });
        if (r.center) {
          if (missed) missFx(S, end);
          else hit(S, end, { k: 1.2, kb: 0.4, sparks: 40, tint: [2.4, 2, 1.6] });
          debris(V(r.land.x, r.land.y + 0.2, r.land.z), g.y, rockMat(C('#8e7f6a')), nq(8, 4), 0.1, p, [3, 6]);
          shockRing(g, c1, 0.3, 3 * p, 0.45, true);
          shake(0.3 * p, 0.3);
        } else {
          shake(0.06, 0.08);
          if (!missed && r.land.distanceTo(g) < 1.1 * p) chip(S, end, 0.25);
        }
      }
    });
  });
  await wait(0.35);
  await tween(0.4, k => { rocks.forEach(r => { r.m.position.y = r.land.y + r.size * 0.7 - k * r.size * 1.6; }); sh.forEach(d => d.material.opacity = 0.35 * (1 - k)); });
  rocks.forEach(r => kill(r.m)); sh.forEach(kill);
}

// 14) MA — Cầu Bóng Ma ────────────────────────────────────
async function ghostMedium(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, side, missed } = S;
  const goBack = await stepForward(A, dir, 0.3);
  A.flash([0.6, 0.4, 1], 0.7);
  Sfx.charge('ghost', p, 0.55);
  const o = mouth(S, 0.4), end = aim(S);
  const orb = add(new THREE.Mesh(sphGeo(), plainMat(C('#1b0f2e'), null, 0.92)), 22);
  const aura = glow(o, c1, 0.1);
  const aura2 = glow(o, c2, 0.1, 0, { opacity: 0.6 });
  orb.position.copy(o);
  tone({ type: 'sine', f0: 180, f1: 140, dur: 0.6, vol: 0.06 });
  tone({ type: 'triangle', f0: 260, f1: 200, dur: 0.6, vol: 0.03 });
  const R = 0.42 * p;
  const sync = (k = 1) => { aura.position.copy(orb.position); aura2.position.copy(orb.position); aura.scale.setScalar(R * 4 * k * (1 + Math.sin(Core.time * 12) * 0.1)); aura2.scale.setScalar(R * 2.6 * k); };
  await tween(0.55, k => {
    const e = ease.out(k);
    orb.scale.setScalar(R * e); sync(e);
    const a = Core.time * 10;
    emit({ pos: V().copy(o).add(V(Math.cos(a) * 1.1, Math.sin(a * 1.3) * 0.4, Math.sin(a) * 1.1).multiplyScalar(p)), count: 2, speed: [0.5, 1], colors: [c1, c2, C('#2a1240')], life: [0.3, 0.3], size: [0.3 * p, 0.05], toward: o });
  });
  goBack();
  Sfx.whoosh(p * 0.8, 0.5);
  await tween(0.55, k => {
    orb.position.lerpVectors(o, end, ease.inOut(k)).addScaledVector(side, Math.sin(k * Math.PI * 2) * 0.6).add(V(0, Math.sin(k * Math.PI) * 0.6, 0));
    sync();
    emit({ pos: orb.position, count: 3, speed: [0.2, 0.5], colors: [c1, C('#2a1240')], life: [0.3, 0.6], size: [0.5 * p, 0.1], spread: 0.15 });
  });
  kill(orb); kill(aura); kill(aura2);
  if (missed) missFx(S, end);
  else hit(S, end, { k: 1.1, kb: 0.55, sparks: 40, tint: [1.4, 0.8, 2.2] });
  noise({ dur: 0.45, vol: 0.14, f0: 900, f1: 120, q: 0.6 });
  tone({ type: 'sawtooth', f0: 220, f1: 60, dur: 0.4, vol: 0.05 });
  for (let i = 0; i < nq(6, 3); i++) {
    const sm = spr(tex('smoke'), C(i % 2 ? '#2b1640' : '#4a2470'), 0.3, { add: false, opacity: 0.9, rot: rnd(0, 6) });
    const d = V(rnd(-1, 1), rnd(-0.2, 1), rnd(-1, 1)).normalize();
    tween(0.7, k => { sm.position.copy(end).addScaledVector(d, ease.out(k) * 1.2 * p); sm.scale.setScalar((0.6 + k * 1.4) * p); sm.material.opacity = 0.9 * (1 - k); }).then(() => kill(sm));
  }
  shockRing(groundAt(S, end), c1, 0.3, 2.6 * p, 0.5, true);
  await wait(0.55);
}

// 15) RỒNG — Vuốt Rồng ────────────────────────────────────
async function dragonMedium(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, side, missed } = S;
  A.flash([2, 1.4, 3], 0.6);
  Sfx.charge('dragon', p, 0.4);
  tone({ type: 'sawtooth', f0: 110, f1: 75, dur: 0.5, vol: 0.05 });
  const goBack = await stepForward(A, dir, 0.4);
  const end = aim(S);
  // móng vuốt khổng lồ hiện ra phía trên địch
  const claw = spr(mt('claw'), c1, 0.01, { opacity: 0.85 });
  const claw2 = spr(mt('claw'), c2, 0.01, { opacity: 0.5 });
  const top = V().copy(end).add(V(0, 1.8 * p, 0)).addScaledVector(side, 0.9);
  await tween(0.4, k => {
    const e = ease.out(k);
    claw.position.copy(top); claw2.position.copy(top);
    claw.scale.setScalar(3.4 * p * e); claw2.scale.setScalar(4.2 * p * e);
    claw.material.rotation = claw2.material.rotation = -0.5;
    claw.material.opacity = 0.85 * e; claw2.material.opacity = 0.4 * e;
  });
  goBack();
  // 3 nhát cào chéo
  for (let i = 0; i < 3; i++) {
    const off = (i - 1) * 0.42 * p;
    const sl = spr(tex('slash'), i === 1 ? WHITE : c1, 0.01, { rot: -Math.PI * 0.35 });
    const pos = V().copy(end).addScaledVector(side, off);
    sl.position.copy(pos);
    const c0 = V().copy(top);
    Sfx.whoosh(p * 1.1, 0.15);
    tone({ type: 'sawtooth', f0: 600 - i * 80, f1: 150, dur: 0.14, vol: 0.05 });
    tween(0.16, k => { claw.position.lerpVectors(c0, V().copy(end).addScaledVector(side, -0.6), ease.in(k)); claw2.position.copy(claw.position); });
    tween(0.3, k => { sl.scale.setScalar(2.8 * p * (0.4 + 0.6 * ease.out(k))); sl.material.opacity = 1 - ease.in(k); }).then(() => kill(sl));
    await wait(0.16);
    if (!missed) { if (i < 2) chip(S, end, 0.4); else hit(S, end, { k: 1.15, kb: 0.7, sparks: 46, tint: [2.2, 1.6, 3] }); }
    claw.position.copy(top); claw2.position.copy(top);
    await wait(0.1);
  }
  if (missed) missFx(S, end);
  await tween(0.35, k => { claw.material.opacity = 0.85 * (1 - k); claw2.material.opacity = 0.4 * (1 - k); claw.scale.setScalar(3.4 * p * (1 + k * 0.2)); });
  kill(claw); kill(claw2);
  await wait(0.2);
}

// 16) BÓNG TỐI — Xung Bóng Tối ────────────────────────────
async function darkMedium(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, missed } = S;
  A.flash([0.5, 0.4, 0.7], 0.9);
  Sfx.charge('dark', p, 0.4);
  const home = V().copy(A.group.position);
  const c = A.worldCenter(V());
  emit({ pos: c, count: 26, speed: [0.3, 0.6], colors: [C('#2a1d33'), c1], life: [0.4, 0.4], size: [0.5 * p, 0.1], spread: 1.3, toward: c });
  await tween(0.4, k => A.squash.set(1 + 0.15 * k, 1 - 0.12 * k));
  A.squash.set(1.15, 0.9);
  const end = aim(S);
  const dist = V(home.x, 0, home.z).distanceTo(V(end.x, 0, end.z));
  const reach = dist + 2.5;
  let didHit = false;
  for (let w = 0; w < 3; w++) {
    const ringG = add(new THREE.Mesh(planeGeo(), plainMat(C('#1a1022'), TX.ring, 0.95)), 19);
    ringG.rotation.x = -Math.PI / 2; ringG.position.set(home.x, home.y + 0.05, home.z);
    const ringU = add(new THREE.Mesh(planeGeo(), addMat(c2, TX.ring, 0.6)), 20);
    ringU.rotation.x = -Math.PI / 2; ringU.position.set(home.x, home.y + 0.07, home.z);
    const ringS = spr(TX.ring, C('#3a2450'), 0.1, { add: false, opacity: 0.8 });
    ringS.position.copy(c);
    tone({ type: 'sawtooth', f0: 95 - w * 10, f1: 40, dur: 0.45, vol: 0.06 });
    noise({ dur: 0.35, vol: 0.08, f0: 400, f1: 100, q: 0.5 });
    const w0 = w;
    tween(0.7, k => {
      const r = reach * ease.out(k);
      ringG.scale.setScalar(r * 2); ringU.scale.setScalar(r * 2.02);
      ringS.scale.setScalar(Math.min(r * 1.6, 2.6) * p);
      ringG.material.opacity = 0.95 * (1 - k); ringU.material.opacity = 0.6 * (1 - k); ringS.material.opacity = 0.8 * Math.max(0, 1 - k * 2.2);
      if (Math.random() < 0.5) { const a = rnd(0, 6.28); emit({ pos: V(home.x + Math.cos(a) * r * 0.9, home.y + 0.2, home.z + Math.sin(a) * r * 0.9), count: 2, speed: [0.3, 0.8], dir: UP, colors: [C('#2a1d33'), c1], life: [0.3, 0.5], size: [0.5 * p, 0.1] }); }
      if (!missed && !ringG.userData.hit && r >= dist * 0.95) {
        ringG.userData.hit = true;
        if (!didHit && w0 === 0) { didHit = true; hit(S, end, { kb: 0.5, sparks: 36, tint: [1.2, 0.7, 1.6] }); }
        else chip(S, end, 0.35);
      }
    }).then(() => { kill(ringG); kill(ringU); kill(ringS); });
    shake(0.12, 0.2);
    await wait(0.28);
  }
  if (missed) missFx(S, end);
  await wait(0.7);
}

// 17) THÉP — Pháo Ánh Kim ─────────────────────────────────
async function steelMedium(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, missed } = S;
  const goBack = await stepForward(A, dir, 0.35);
  A.flash([2.6, 2.6, 2.8], 0.6);
  Sfx.charge('steel', p, 0.55);
  const o = mouth(S, 0.35), end = aim(S);
  const ball = add(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: C('#c9d3df'), emissive: C('#7f8ea3'), emissiveIntensity: 0.6, flatShading: true })), 22);
  ball.position.copy(o);
  const halo = glow(o, WHITE, 0.1);
  tone({ type: 'triangle', f0: 400, f1: 1600, dur: 0.6, vol: 0.05 });
  await tween(0.6, (k, dt) => {
    const e = ease.out(k);
    ball.scale.setScalar(0.32 * p * e); ball.rotation.y += dt * 6; ball.rotation.x += dt * 3;
    halo.scale.setScalar(1.8 * p * e * (1 + Math.sin(Core.time * 30) * 0.08));
    emit({ pos: o, count: 3, speed: [0.3, 0.6], colors: [WHITE, c1, C('#dfe7f2')], life: [0.3, 0.3], size: [0.2 * p, 0.05], spread: 1.4, toward: o });
  });
  // bắn tia thép
  const d = V().subVectors(end, o); const L = d.length(); d.normalize();
  const beam = add(new THREE.Mesh(tcyl(), addMat(c1, stripeTex(), 0.85)), 23);
  const core = add(new THREE.Mesh(tcyl(), addMat(WHITE, null, 1)), 24);
  noise({ dur: 0.7, vol: 0.12, f0: 3000, f1: 1500, q: 1.5 });
  tone({ type: 'square', f0: 220, f1: 180, dur: 0.7, vol: 0.04 });
  let chipT = 0;
  A.body.position.addScaledVector(dir, -0.2);
  await tween(0.7, (k, dt) => {
    const grow = clamp01(k / 0.15), f = k > 0.8 ? (1 - k) / 0.2 : 1;
    const tip = V().copy(o).addScaledVector(d, L * grow);
    stretch(beam, o, tip, 0.3 * p * f); stretch(core, o, tip, 0.1 * p * f);
    beam.material.opacity = 0.85 * f;
    stripeTex().offset.y -= dt * 3;
    ball.scale.setScalar(0.32 * p * f); halo.scale.setScalar(1.8 * p * f);
    if (grow >= 1) emit({ pos: end, count: 3, speed: [3, 6], colors: [WHITE, C('#ffe9a0'), c1], life: [0.2, 0.4], size: [0.15 * p, 0], gravity: 10 });
    if (!missed && grow >= 1 && (chipT += dt) > 0.22) { chipT = 0; chip(S, end, 0.25); }
  });
  kill(beam); kill(core); kill(ball); kill(halo);
  goBack();
  if (missed) missFx(S, end);
  else {
    hit(S, end, { k: 1.1, kb: 0.6, sparks: 50, tint: [3, 3, 3.4] });
    emit({ pos: end, count: 30, speed: [3, 7], colors: [WHITE, C('#ffe9a0'), c1], life: [0.3, 0.6], size: [0.18 * p, 0], gravity: 9 });
  }
  tone({ type: 'triangle', f0: 1900, f1: 1850, dur: 0.6, vol: 0.06 });
  await wait(0.4);
}

// 18) TIÊN — Ánh Trăng ────────────────────────────────────
async function fairyMedium(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, missed } = S;
  A.flash('glow', 0.8);
  Sfx.charge('fairy', p, 0.5);
  [784, 988, 1175, 1568].forEach((f, i) => tone({ type: 'sine', f0: f, f1: f, dur: 0.4, vol: 0.04, delay: i * 0.12 }));
  const end = aim(S), g = groundAt(S, end);
  const sky = V().lerpVectors(A.group.position, g, 0.35); sky.y = g.y + 6 + T.height * 0.3;
  // mặt trăng hiện lên
  const moon = spr(mt('moon'), C('#ffc9e6'), 0.01);
  const halo = spr(TX.glow, c1, 0.01, { opacity: 0.35 });
  moon.position.copy(sky); halo.position.copy(sky);
  const stars = [];
  for (let i = 0; i < nq(8, 4); i++) {
    const s = spr(tex('star'), i % 2 ? WHITE : c2, 0.01, { rot: rnd(0, 6) });
    s.position.copy(sky).add(V(rnd(-2.5, 2.5), rnd(-1, 1.2), rnd(-1.5, 1.5)));
    stars.push({ s, sz: rnd(0.25, 0.5) * p, ph: rnd(0, 6) });
  }
  await tween(0.7, k => {
    const e = ease.out(k);
    moon.scale.setScalar(2.4 * p * e); halo.scale.setScalar(3.4 * p * e);
    moon.position.y = sky.y - (1 - e) * 1.2; halo.position.copy(moon.position);
    stars.forEach(x => x.s.scale.setScalar(x.sz * e * (0.7 + 0.3 * Math.sin(Core.time * 10 + x.ph))));
  });
  // tia sáng chiếu xuống
  const beam = add(new THREE.Mesh(tcyl(), addMat(c1, null, 0.6)), 23);
  const core = add(new THREE.Mesh(tcyl(), addMat(WHITE, null, 0.9)), 24);
  const pool = groundDisc(g, c1, 0.1, { add: true, opacity: 0.6 });
  tone({ type: 'sine', f0: 1320, f1: 1760, dur: 0.8, vol: 0.05 });
  tone({ type: 'sine', f0: 660, f1: 880, dur: 0.8, vol: 0.04 });
  let chipT = 0;
  const groundPt = V(g.x, g.y, g.z);
  await tween(0.8, (k, dt) => {
    const grow = clamp01(k / 0.2), f = k > 0.8 ? (1 - k) / 0.2 : 1;
    const tip = V().lerpVectors(moon.position, groundPt, grow);
    stretch(beam, moon.position, tip, (0.6 + Math.sin(Core.time * 20) * 0.04) * p * f);
    stretch(core, moon.position, tip, 0.2 * p * f);
    beam.material.opacity = 0.55 * f;
    pool.scale.setScalar(1.3 * p * grow); pool.material.opacity = 0.6 * f * grow;
    if (grow >= 1) emit({ pos: V(g.x + rnd(-0.5, 0.5), g.y + rnd(0, 3), g.z + rnd(-0.5, 0.5)), count: 2, speed: [0.2, 0.6], dir: UP, colors: [c1, c2, WHITE], life: [0.4, 0.7], size: [0.25 * p, 0] });
    stars.forEach(x => { x.s.material.rotation += dt; x.s.scale.setScalar(x.sz * (0.7 + 0.3 * Math.sin(Core.time * 10 + x.ph))); });
    if (!missed && grow >= 1 && (chipT += dt) > 0.25) { chipT = 0; chip(S, end, 0.25); }
  });
  kill(beam); kill(core);
  if (missed) missFx(S, end);
  else {
    hit(S, end, { k: 1.1, kb: 0.3, sparks: 36, tint: [3, 2, 2.8] });
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      const st = spr(tex('star'), i % 2 ? c1 : WHITE, 0.4 * p);
      tween(0.5, k => { st.position.set(end.x + Math.cos(a) * ease.out(k) * 1.6 * p, end.y + Math.sin(k * Math.PI) * 0.6, end.z + Math.sin(a) * ease.out(k) * 1.6 * p); st.material.opacity = 1 - k; st.material.rotation = k * 4; }).then(() => kill(st));
    }
  }
  await tween(0.4, k => {
    moon.material.opacity = 1 - k; halo.material.opacity = 0.35 * (1 - k); pool.material.opacity = 0.6 * (1 - k);
    stars.forEach(x => x.s.material.opacity = 1 - k);
  });
  kill(moon); kill(halo); kill(pool); stars.forEach(x => kill(x.s));
}

// ───────────────────────── Đăng ký ─────────────────────────
/** Danh sách chiêu vừa (thứ tự 18 hệ) — dùng cho trang xem thử */
export const MEDIUM_SKILLS = [
  ['normal', 'Húc Mạnh', 'Thường', normalMedium],
  ['fire', 'Phun Lửa', 'Lửa', FIRE_IMPL.medium],   // bản làm lại (3d-skill-fire-new.js)
  ['water', 'Bão Bong Bóng', 'Nước', waterMedium],
  ['electric', 'Sấm Sét', 'Điện', electricMedium],
  ['grass', 'Roi Dây Leo', 'Cỏ', grassMedium],
  ['ice', 'Tia Băng', 'Băng', iceMedium],
  ['fighting', 'Cước Xoáy', 'Giác Đấu', fightingMedium],
  ['poison', 'Bom Bùn Độc', 'Độc', poisonMedium],
  ['ground', 'Độn Thổ', 'Đất', groundMedium],
  ['flying', 'Lốc Xoáy', 'Bay', flyingMedium],
  ['psychic', 'Tia Tâm Linh', 'Siêu Linh', psychicMedium],
  ['bug', 'Kéo Chữ X', 'Bọ', bugMedium],
  ['rock', 'Đá Lở', 'Đá', rockMedium],
  ['ghost', 'Cầu Bóng Ma', 'Ma', ghostMedium],
  ['dragon', 'Vuốt Rồng', 'Rồng', dragonMedium],
  ['dark', 'Xung Bóng Tối', 'Bóng Tối', darkMedium],
  ['steel', 'Pháo Ánh Kim', 'Thép', steelMedium],
  ['fairy', 'Ánh Trăng', 'Tiên', fairyMedium],
].map(([type, name, vn, fn]) => {
  const id = type + '_medium';
  registerSkill(id, { name, short: `Hệ ${vn} · vừa`, type, tier: 'medium', icon: SVGI[type] }, fn);
  return { id, type, name, vn };
});

/** Bộ công cụ của gói vừa, cho gói nặng/mega dùng lại */
export const MFX = { nq, sphGeo, discGeo, coneGeo, tcyl, groundDisc, ringPlane, lift, mt };
