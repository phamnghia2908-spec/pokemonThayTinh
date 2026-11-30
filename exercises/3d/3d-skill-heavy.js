/**
 * 3d-skill-heavy.js — GÓI CHIÊU NẶNG của 18 hệ (mỗi hệ 1 chiêu, ~2,5–3 giây).
 * Mở khi đúng 3 câu liên tiếp (luật ở 3d-data-skills.js). Lúc ra chiêu: màn hình tối nhẹ + tên chiêu hiện chữ to.
 *
 *  Thường   Siêu Phá Hoại        — tụ cầu sáng trắng, bắn tia khổng lồ, nổ tròn
 *  Lửa      Đại Hỏa Tinh         — ngôi sao lửa 5 cánh bay tới, nổ thành vòng lửa hình sao
 *  Nước     Vòi Rồng Nước        — 2 vòi nước xoắn vào nhau, sóng dâng tung bọt
 *  Điện     Lôi Đình             — trời tối sầm, tia sét rất lớn, vòng điện lan mặt đất
 *  Cỏ       Tia Mặt Trời         — ánh nắng tụ về, bắn tia vàng xanh lớn, lá bay
 *  Băng     Bão Tuyết            — gió tuyết cuộn quanh địch, cột băng mọc lên rồi vỡ
 *  Giác Đấu Đấm Hội Tâm          — tụ khí cam, lao tới, nắm đấm năng lượng khổng lồ
 *  Độc      Sóng Bùn             — sóng bùn tím dâng cao tràn qua địch, để lại vũng độc
 *  Đất      Động Đất             — rung mạnh, đất nứt toác, đá trồi lên
 *  Bay      Chim Thần            — bay vút lên trời, lao xuống thành chim ánh sáng
 *  Siêu Linh Niệm Lực Thiên Thạch — nhấc nhiều tảng đá tím lên không, ném dồn
 *  Bọ       Sừng Khoan           — sừng năng lượng xanh xoay như mũi khoan, lao húc
 *  Đá       Rừng Đá Nhọn         — hàng cột đá sắc trồi lần lượt tới địch
 *  Ma       Bóng Ma Trỗi Dậy     — biến mất, bóng ma khổng lồ trồi lên sau địch giáng đòn
 *  Rồng     Thiên Long Giáng     — thiên thạch rồng tím xanh rơi liên tiếp
 *  Bóng Tối Hố Đen               — vòng xoáy đen hút mọi thứ vào rồi nổ
 *  Thép     Mưa Kiếm Thép        — kiếm thép rơi cắm quanh địch, loé sáng
 *  Tiên     Cầu Vồng Tiên        — cầu vồng vắt tới địch, nổ sáng sao và tim
 *
 * Cùng quy ước: màu theo hệ, độ to theo ctx.power, xử lý ctx.missed, gọi ctx.onImpact() 1 lần. Máy yếu tự bớt hạt/khối.
 */
import { THREE, Core, shake } from './3d-core.js';
import { Sfx } from './3d-sound.js';
import { registerSkill, emit, tween, wait, glow, shockRing, sparkBurst, dust, FXU } from './3d-skill.js';
import { LFX } from './3d-skill-light.js';
import { FIRE_IMPL } from './3d-skill-fire-new.js';
import { MFX } from './3d-skill-medium.js';
import { SOFT } from './3d-fx-soft.js';
import { TIER_FX, pushBack, applyStatus } from './3d-fx-tier.js';
import { SKILL_EN } from './3d-data-skills.js';

const { ease, stepForward, canvasTex, bolt, stripeTex } = FXU;
const TX = FXU.textures();
const { V, C, WHITE, UP, rnd, clamp01, tone, noise, add, kill, keep, planeGeo, addMat, plainMat, crystalMat, rockMat,
  spr, stretch, bez, frame, setup, mouth, aim, hit, chip, missFx, groundAt, speedLines, burstLines, rockGeo, debris, dashIn, dashBack, tex, leafMat, SVGI,
  blobChain, groundGlow, glint, frostBloom, dustPuff } = LFX;
const { nq, sphGeo, coneGeo, tcyl, groundDisc, ringPlane, lift, mt, softBeam, softOrb } = MFX;
const TF = TIER_FX.heavy;

// ───────────────────────── Màn mở đầu chiêu nặng ─────────────────────────
let cssOn = false;
function bannerCss() {
  if (cssOn) return; cssOn = true;
  const st = document.createElement('style');
  st.textContent = `
.hv-dim { position: fixed; inset: 0; z-index: 38; pointer-events: none; opacity: 0; transition: opacity .25s;
  background: radial-gradient(ellipse at center, rgba(5,8,20,.15) 0%, rgba(5,8,20,.55) 75%); }
.hv-dim.on { opacity: 1; }
.hv-name { position: fixed; left: 50%; top: 30%; z-index: 46; pointer-events: none; white-space: nowrap;
  transform: translate(-50%, -50%) scale(.6); opacity: 0; transition: transform .3s cubic-bezier(.2,1.6,.4,1), opacity .25s;
  font: 900 clamp(26px, 7vw, 46px)/1 system-ui, sans-serif; letter-spacing: .02em; color: #fff;
  -webkit-text-stroke: 2px var(--c); paint-order: stroke fill; text-shadow: 0 0 18px var(--c), 0 4px 10px rgba(0,0,0,.5); }
.hv-name.on { opacity: 1; transform: translate(-50%, -50%) scale(1); }
.hv-name small { display: block; text-align: center; margin-top: 6px; font-size: .38em; letter-spacing: .2em; -webkit-text-stroke: 0; color: #ffe27a; }
@media (prefers-reduced-motion: reduce) { .hv-name { transition: opacity .2s; transform: translate(-50%, -50%); } }`;
  document.head.appendChild(st);
}
/** Tối màn + tên chiêu. Trả về hàm tắt (tự tắt sau `hold` giây nếu không gọi). */
function banner(name, color, hold = 1.1) {
  bannerCss();
  // tên tiếng Anh (bảng SKILL_EN) + tên Việt nhỏ
  const en = Object.values(SKILL_EN).find(e => e[1] === name);
  const dim = document.createElement('div'); dim.className = 'hv-dim';
  const nm = document.createElement('div'); nm.className = 'hv-name';
  nm.style.setProperty('--c', '#' + color.getHexString());
  nm.innerHTML = en ? `${en[0]}<small>${en[1]} · CHIÊU NẶNG</small>` : `${name}<small>CHIÊU NẶNG</small>`;
  document.body.append(dim, nm);
  requestAnimationFrame(() => { dim.classList.add('on'); nm.classList.add('on'); });
  let off = false;
  const t0 = performance.now();
  const end = () => {
    if (off) return;
    const left = 900 - (performance.now() - t0);       // tên chiêu hiện tối thiểu 0,9 giây
    if (left > 0) { setTimeout(end, left); return; }
    off = true;
    dim.classList.remove('on'); nm.classList.remove('on');
    setTimeout(() => { dim.remove(); nm.remove(); }, 320);
  };
  setTimeout(end, hold * 1000);
  return end;
}
/** Mở đầu chung: tên chiêu + người đánh loé sáng + tiếng tụ lực */
async function intro(S, name, dur = 0.5) {
  const end = banner(name, S.c1);
  S.A.flash('glow', dur + 0.3);
  Sfx.charge(S.type, S.p, dur + 0.2);
  tone({ type: 'sawtooth', f0: 80, f1: 160, dur: dur + 0.2, vol: 0.05 });
  const c = S.A.worldCenter(V());
  emit({ pos: c, count: 30, speed: [0.3, 0.7], colors: [S.c1, S.c2, WHITE], life: [dur, dur], size: [0.35 * S.p, 0.05], spread: 1.6, toward: c });
  shockRing(S.A.group.position, S.c1, 0.3, 2.4 * S.p, dur, true);
  await wait(dur);
  return end;
}
/** Vụ nổ lớn chung khi trúng đòn chính */
function bigBoom(S, at, { k = 1.3, kb = 0.8, tint, ring = 4.5 } = {}) {
  if (S.missed) { missFx(S, at); return; }
  hit(S, at, { k, kb, sparks: 60, tint });
  // quầng màu hệ là chính, lõi trắng nhỏ (tránh loá trắng cả khung hình)
  glow(at, S.c1, 4.2 * S.p, 0.45, { grow: 1.6, opacity: 0.7 });
  glow(at, WHITE, 1.4 * S.p, 0.18, { opacity: 0.8 });
  for (let i = 0; i < 5; i++) SOFT.softEmit({ pos: at, count: 1, dir: V(rnd(-1, 1), rnd(0.2, 1), rnd(-1, 1)).normalize(), cone: 0.4, speed: [2, 4], colors: [S.c1, S.c2], life: [0.35, 0.55], size: [0.8 * S.p, 1.6 * S.p], drag: 3, hot: 0.4, peak: 0.6 });
  shockRing(S.T.group.position, S.c1, 0.4, ring * S.p, 0.6, true);
  shockRing(S.T.group.position, WHITE, 0.3, ring * 0.6 * S.p, 0.4, true);
  emit({ pos: at, count: 40, speed: [3, 8], colors: [S.c1, S.c2, WHITE], life: [0.3, 0.7], size: [0.35 * S.p, 0], drag: 2 });
  noise({ dur: 0.6, vol: 0.18, f0: 1200, f1: 80, q: 0.6 });
  tone({ type: 'square', f0: 110, f1: 35, dur: 0.5, vol: 0.08 });
  shake(0.45 * S.p, 0.5);
}

// ───────────────────────── Texture riêng ─────────────────────────
const HT = {};
const HK = {
  fist: () => canvasTex(256, (g, s) => {
    g.translate(s / 2, s / 2);
    g.shadowColor = '#fff'; g.shadowBlur = 20; g.fillStyle = '#fff';
    const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fill(); };
    rr(-s * 0.3, -s * 0.22, s * 0.56, s * 0.5, s * 0.12);          // nắm tay
    rr(-s * 0.38, -s * 0.05, s * 0.16, s * 0.3, s * 0.07);         // ngón cái
    g.shadowBlur = 0; g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 4;
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(-s * 0.3 + i * s * 0.14, -s * 0.22); g.lineTo(-s * 0.3 + i * s * 0.14, -s * 0.02); g.stroke(); }
  }),
  bird: () => canvasTex(256, (g, s) => {
    g.translate(s / 2, s / 2);
    g.shadowColor = '#fff'; g.shadowBlur = 18; g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(0, -s * 0.08);
    g.quadraticCurveTo(-s * 0.2, -s * 0.34, -s * 0.47, -s * 0.3);
    g.quadraticCurveTo(-s * 0.3, -s * 0.12, -s * 0.12, s * 0.04);
    g.lineTo(-s * 0.06, s * 0.34); g.lineTo(0, s * 0.22); g.lineTo(s * 0.06, s * 0.34); g.lineTo(s * 0.12, s * 0.04);
    g.quadraticCurveTo(s * 0.3, -s * 0.12, s * 0.47, -s * 0.3);
    g.quadraticCurveTo(s * 0.2, -s * 0.34, 0, -s * 0.08);
    g.fill();
    g.beginPath(); g.arc(0, -s * 0.12, s * 0.06, 0, Math.PI * 2); g.fill();
  }),
  ghost: () => canvasTex(256, (g, s) => {
    g.translate(s / 2, s / 2);
    const gr = g.createLinearGradient(0, -s * 0.45, 0, s * 0.45);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.shadowColor = '#fff'; g.shadowBlur = 16;
    g.beginPath(); g.arc(0, -s * 0.12, s * 0.3, Math.PI, 0);
    g.lineTo(s * 0.3, s * 0.42);
    for (let i = 0; i < 5; i++) { const x = s * 0.3 - (i + 0.5) * s * 0.12; g.quadraticCurveTo(x, s * (i % 2 ? 0.46 : 0.3), x - s * 0.06, s * 0.4); }
    g.closePath(); g.fill();
    g.shadowBlur = 0; g.fillStyle = '#000';
    g.beginPath(); g.ellipse(-s * 0.11, -s * 0.14, s * 0.06, s * 0.09, 0.2, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(s * 0.11, -s * 0.14, s * 0.06, s * 0.09, -0.2, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(-s * 0.12, s * 0.04); g.quadraticCurveTo(0, s * 0.14, s * 0.12, s * 0.04); g.quadraticCurveTo(0, s * 0.08, -s * 0.12, s * 0.04); g.fill();
  }),
};
HK.sword = () => canvasTex(128, (g, s) => {
  // kiếm dựng đứng, mũi hướng xuống: lưỡi bo tròn, sáng dọc sống, chuôi gọn — vẽ mềm có quầng
  g.translate(s / 2, 0);
  g.shadowColor = 'rgba(200,225,255,.9)'; g.shadowBlur = 10;
  const bl = g.createLinearGradient(-s * 0.06, 0, s * 0.06, 0);
  bl.addColorStop(0, '#9fb0c4'); bl.addColorStop(0.5, '#ffffff'); bl.addColorStop(1, '#8a9bb0');
  g.fillStyle = bl;
  g.beginPath(); g.moveTo(-s * 0.055, s * 0.22); g.lineTo(s * 0.055, s * 0.22); g.quadraticCurveTo(s * 0.05, s * 0.8, 0, s * 0.95); g.quadraticCurveTo(-s * 0.05, s * 0.8, -s * 0.055, s * 0.22); g.fill();
  g.fillStyle = '#c9a95a'; g.beginPath(); g.ellipse(0, s * 0.2, s * 0.2, s * 0.035, 0, 0, 7); g.fill();
  g.fillStyle = '#5a4a3a'; g.beginPath(); g.ellipse(0, s * 0.11, s * 0.035, s * 0.09, 0, 0, 7); g.fill();
  g.fillStyle = '#c9a95a'; g.beginPath(); g.arc(0, s * 0.02, s * 0.04, 0, 7); g.fill();
});
const ht = n => HT[n] || (HT[n] = HK[n]());
let _starGeo = null;
function starGeo() {
  if (_starGeo) return _starGeo;
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 0.42 : 1;
    i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return (_starGeo = keep(new THREE.ShapeGeometry(sh)));
}
/** Tia lớn MỀM (thay ống trụ): chuỗi đốm sáng dày + đốm lửa/khói mềm dọc tia (kiểu chân thực). onTick(k, tip, dt, d) */
async function bigBeam(S, o, end, dur, r, { onTick, body, core } = {}) {
  const d = V().subVectors(end, o); const L = d.length(); d.normalize();
  const beam = softBeam(Math.max(20, Math.round(L * 7)), body || [S.c1, S.c2], core || [WHITE, S.c2], r * 2.6 * S.p, { bodyOp: 0.72, coreK: 0.42 });
  const wisp = body || [S.c1, S.c2];
  let chipT = 0;
  await tween(dur, (k, dt) => {
    const grow = clamp01(k / 0.15), f = k > 0.82 ? (1 - k) / 0.18 : 1;
    const tip = V().copy(o).addScaledVector(d, L * grow);
    beam.set(o, tip, 1, f * (1 + Math.sin(Core.time * 45) * 0.05), 0.07 * S.p);
    if (Math.random() < 0.7) SOFT.softEmit({ pos: V().copy(o).addScaledVector(d, L * grow * Math.random()), count: 1, dir: d, cone: 0.5, speed: [1, 3], colors: wisp, life: [0.25, 0.45], size: [0.5 * S.p, 1.1 * S.p], drag: 2, hot: 0.4, peak: 0.7 });
    if (grow >= 1) emit({ pos: end, count: 4, speed: [2, 6], colors: [S.c1, S.c2, WHITE], life: [0.2, 0.45], size: [0.4 * S.p, 0] });
    if (!S.missed && grow >= 1 && (chipT += dt) > 0.24) { chipT = 0; chip(S, end, 0.25); }
    onTick && onTick(k, tip, dt, d);
  });
  beam.kill();
}
/** Lốc mềm (thay ống sọc xoay): cuộn khói/tuyết xoáy quanh tâm g, cao H. Trả về { update(k, f), kill } */
function softSwirl(g, R, H, cols, n = 26, op = 0.45) {
  const w = [];
  for (let i = 0; i < n; i++) { const m = spr(tex('smoke'), cols[i % cols.length], 0.01, { add: false, opacity: 0, rot: rnd(0, 6) }); m.renderOrder = 22; w.push({ m, h: i / n, a0: rnd(0, 6.28), sp: rnd(6, 10), sz: rnd(0.7, 1.1) }); }
  return {
    update(grow, f) {
      w.forEach(x => {
        const hh = x.h * H * grow, r = R * (0.45 + x.h * 0.7), a = x.a0 + Core.time * x.sp;
        x.m.position.set(g.x + Math.cos(a) * r, g.y + hh, g.z + Math.sin(a) * r);
        x.m.scale.setScalar(R * (0.45 + x.h * 0.6) * x.sz); x.m.material.rotation += 0.05;
        x.m.material.opacity = op * f * grow;
      });
    },
    kill() { w.forEach(x => kill(x.m)); },
  };
}
/** Bọt nước / bùn dâng thành vòng (thay ống trụ sọc) */
async function softSurge(g, R, H, cols, dur, p) {
  const ring = groundGlow(g, cols[0], 0.1, 0.5, TX.ring, false);
  await tween(dur, k => {
    const r = (0.5 + R * ease.out(k)) * p;
    ring.scale.setScalar(r * 2.2); ring.material.opacity = 0.5 * (1 - k);
    for (let i = 0; i < 3; i++) {
      const a = rnd(0, 6.28);
      const m = spr(tex('smoke'), cols[i % cols.length], 0.01, { add: false, opacity: 0.7, rot: rnd(0, 6) });
      m.position.set(g.x + Math.cos(a) * r, g.y + 0.2, g.z + Math.sin(a) * r);
      const up = rnd(0.6, 1) * H * Math.sin(k * Math.PI + 0.3), s0 = rnd(0.5, 0.9) * p;
      tween(0.55, kk => { m.position.y = g.y + 0.2 + up * Math.sin(kk * Math.PI * 0.8); m.scale.setScalar(s0 * (0.6 + kk)); m.material.opacity = 0.7 * (1 - kk); }).then(() => kill(m));
    }
    emit({ pos: V(g.x + rnd(-R, R) * p, g.y + 0.2, g.z + rnd(-R, R) * p), count: 3, speed: [2, 4], dir: UP, cone: 0.5, colors: cols, life: [0.4, 0.7], size: [0.3 * p, 0], gravity: 12 });
  });
  kill(ring);
}
/** Kiếm thép mềm (vẽ tay: lưỡi bo, sáng dọc sống kiếm, quầng loé) */
const swordTex = () => ht('sword');
/** Bóng ma khói: cột khói tím đen + 2 mắt sáng (thay hình ma hoạt hình) */
function smokeGhost(pos, H, c1, p) {
  const parts = [];
  for (let i = 0; i < nq(14, 8); i++) {
    const m = spr(tex('smoke'), i % 3 ? C('#241238') : C('#3d1f5e'), 0.01, { add: false, opacity: 0, rot: rnd(0, 6) });
    m.renderOrder = 22; parts.push({ m, h: i / 14, ph: rnd(0, 6), sz: rnd(0.8, 1.2) });
  }
  const eyes = [0, 1].map(() => spr(TX.glow, C('#e0b0ff'), 0.01, { opacity: 0 }));
  const aura = spr(TX.glow, c1, 0.01, { opacity: 0 });
  const at = pos.clone();
  return {
    at,
    update(e, op = 1) {
      parts.forEach(x => {
        const y = at.y + x.h * H * e, w = (1 - x.h * 0.45) * H * 0.32;
        x.m.position.set(at.x + Math.sin(Core.time * 2 + x.ph) * w * 0.4, y, at.z + Math.cos(Core.time * 1.7 + x.ph) * w * 0.2);
        x.m.scale.setScalar(w * 1.6 * x.sz * e); x.m.material.rotation += 0.02;
        x.m.material.opacity = 0.85 * op * e;
      });
      eyes.forEach((s2, i) => { s2.position.set(at.x + (i ? 0.22 : -0.22) * H * 0.3, at.y + H * 0.72 * e, at.z + 0.2); s2.scale.setScalar(0.28 * p * (1 + 0.2 * Math.sin(Core.time * 9))); s2.material.opacity = op * e; });
      aura.position.set(at.x, at.y + H * 0.5 * e, at.z); aura.scale.setScalar(H * 1.1 * e); aura.material.opacity = 0.35 * op * e;
    },
    kill() { parts.forEach(x => kill(x.m)); eyes.forEach(kill); kill(aura); },
  };
}

// ════════════════════════════ 18 CHIÊU NẶNG ════════════════════════════

// 1) THƯỜNG — Siêu Phá Hoại
async function normalHeavy(ctx) {
  const S = setup(ctx); const { A, p, c1, dir } = S;
  const endB = await intro(S, 'Siêu Phá Hoại');
  const goBack = await stepForward(A, dir, 0.4);
  const o = mouth(S, 0.4), end = aim(S);
  const orb = glow(o, WHITE, 0.1), orb2 = glow(o, c1, 0.1);
  await tween(0.6, k => {
    const e = ease.out(k);
    orb.scale.setScalar(1.6 * p * e * (1 + Math.sin(Core.time * 40) * 0.08)); orb2.scale.setScalar(2.8 * p * e);
    emit({ pos: o, count: 4, speed: [0.3, 0.6], colors: [WHITE, c1], life: [0.3, 0.3], size: [0.25 * p, 0.05], spread: 1.8, toward: o });
  });
  endB();
  noise({ dur: 0.95, vol: 0.16, f0: 2500, f1: 600, q: 0.7 });
  A.body.position.addScaledVector(dir, -0.25);
  await bigBeam(S, o, end, 0.9, 0.5, { onTick: () => { orb.position.copy(o); } });
  kill(orb); kill(orb2);
  goBack();
  bigBoom(S, end, { k: 1.35, kb: 0.9 });
  await wait(0.5);
}

// 2) LỬA — Đại Hỏa Tinh
async function fireHeavy(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, missed } = S;
  const endB = await intro(S, 'Đại Hỏa Tinh');
  const goBack = await stepForward(A, dir, 0.4);
  const o = mouth(S, 0.3), end = aim(S);
  const star = add(new THREE.Mesh(starGeo(), addMat(c1, null, 0.95)), 23);
  const starIn = add(new THREE.Mesh(starGeo(), addMat(C('#ffe28a'), null, 1)), 24);
  const halo = glow(o, c2, 0.1);
  star.position.copy(o); starIn.position.copy(o);
  await tween(0.45, k => {
    const e = ease.back(k);
    star.scale.setScalar(0.8 * p * e); starIn.scale.setScalar(0.45 * p * e);
    star.lookAt(Core.camera.position); starIn.quaternion.copy(star.quaternion);
    star.rotateZ(Core.time * 4); starIn.rotation.copy(star.rotation);
    halo.scale.setScalar(2.4 * p * e);
    emit({ pos: o, count: 4, speed: [0.5, 1.5], dir: UP, colors: [c1, c2], life: [0.3, 0.5], size: [0.5 * p, 0], spread: 0.4 });
  });
  endB(); goBack();
  Sfx.whoosh(p * 1.3, 0.5);
  noise({ dur: 0.55, vol: 0.12, f0: 900, f1: 400, q: 0.6 });
  await tween(0.5, k => {
    const pos = V().lerpVectors(o, end, ease.in(k));
    [star, starIn].forEach(m => { m.position.copy(pos); m.lookAt(Core.camera.position); m.rotateZ(Core.time * 8); });
    halo.position.copy(pos);
    emit({ pos, count: 6, speed: [0.3, 1], colors: [c1, c2, C('#ffec9a')], life: [0.3, 0.5], size: [0.8 * p, 0], spread: 0.3 });
  });
  kill(star); kill(starIn); kill(halo);
  bigBoom(S, end, { k: 1.3, kb: 0.6, tint: [3, 1.5, 0.5] });
  if (!missed) T.flash([3, 1.4, 0.5], 0.8);
  // ngôi sao lửa trên mặt đất + 5 cột lửa ở 5 đỉnh
  const g = groundAt(S, end);
  const gs = add(new THREE.Mesh(starGeo(), addMat(c1, null, 0.85)), 19);
  gs.rotation.x = -Math.PI / 2; gs.position.set(g.x, g.y + 0.06, g.z);
  const R = 2.2 * p;
  const pillars = [];
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 - Math.PI / 2;
    const m = add(new THREE.Mesh(tcyl(), addMat(i % 2 ? c1 : c2, stripeTex(), 0.8)), 23);
    pillars.push({ m, x: g.x + Math.cos(a) * R, z: -Math.sin(a) * R + g.z });
  }
  tone({ type: 'sawtooth', f0: 150, f1: 50, dur: 0.8, vol: 0.06 });
  await tween(0.9, (k, dt) => {
    const e = ease.out(Math.min(1, k * 2.5)), f = 1 - ease.in(k);
    gs.scale.setScalar(R * e); gs.material.opacity = 0.85 * f;
    pillars.forEach((pl, i) => {
      const h = 2.6 * p * ease.out(clamp01(k * 3 - i * 0.12));
      pl.m.position.set(pl.x, g.y + h / 2, pl.z); pl.m.scale.set(0.35 * p, Math.max(0.01, h), 0.35 * p); pl.m.material.opacity = 0.8 * f;
      if (Math.random() < 0.3) emit({ pos: V(pl.x, g.y + rnd(0, h), pl.z), count: 2, speed: [0.5, 1.2], dir: UP, colors: [c1, c2], life: [0.3, 0.5], size: [0.5 * p, 0] });
    });
    stripeTex().offset.y -= dt * 2;
  });
  kill(gs); pillars.forEach(pl => kill(pl.m));
}

// 3) NƯỚC — Vòi Rồng Nước
async function waterHeavy(ctx) {
  const S = setup(ctx); const { A, p, c1, c2, dir } = S;
  const endB = await intro(S, 'Vòi Rồng Nước');
  const goBack = await stepForward(A, dir, 0.4);
  const o = mouth(S, 0.3), end = aim(S);
  const d = V().subVectors(end, o); const L = d.length(); d.normalize();
  const { s: sd, u } = frame(d);
  // 2 vòi nước xoắn = 2 chuỗi đốm mềm quấn nhau + lõi bọt trắng (không còn ống sọc)
  const NB = Math.max(20, Math.round(L * 7));
  const strands = [0, 1].map(i => blobChain(NB, TX.glow, i ? [c2, C('#3a8ef0')] : [C('#1d6fd8'), c1], 0.5 * p, { add: false, opacity: 0.8, order: 22 }));
  const core = softBeam(NB, [C('#5cb8ff'), c1], [WHITE, C('#dff6ff')], 0.45 * p, { bodyOp: 0.55, coreK: 0.5 });
  endB();
  noise({ dur: 1.1, vol: 0.15, f0: 1600, f1: 700, q: 0.5 });
  let chipT = 0;
  await tween(1.0, (k, dt) => {
    const grow = clamp01(k / 0.18), f = k > 0.85 ? (1 - k) / 0.15 : 1;
    const segs = 6;
    strands.forEach((ch, i) => {
      ch.place(0, grow, (t, j, out) => { const a = Core.time * 12 + i * Math.PI + t * 14, r = 0.26 * p * Math.sin(Math.min(1, t * 5) * Math.PI * 0.5); return out.copy(o).addScaledVector(d, L * t).addScaledVector(sd, Math.cos(a) * r).addScaledVector(u, Math.sin(a) * r); }, (t, j) => f * (0.7 + 0.3 * Math.sin(Core.time * 30 - j)));
      ch.fade(0.8 * f);
    });
    core.set(o, V().copy(o).addScaledVector(d, L * grow), 1, f, 0.04 * p);
    for (let j = 0; j < 2; j++) {
      const t = Math.random() * grow, a = Core.time * 14 + t * segs * 4;
      emit({ pos: V().copy(o).addScaledVector(d, L * t).addScaledVector(sd, Math.cos(a) * 0.35 * p).addScaledVector(u, Math.sin(a) * 0.35 * p), count: 1, speed: [0.5, 1.5], colors: [c1, c2, WHITE], life: [0.3, 0.5], size: [0.25 * p, 0], gravity: 6 });
    }
    if (grow >= 1) emit({ pos: end, count: 5, speed: [2, 5], colors: [c1, c2, WHITE], life: [0.3, 0.6], size: [0.3 * p, 0], gravity: 10 });
    if (!S.missed && grow >= 1 && (chipT += dt) > 0.24) { chipT = 0; chip(S, end, 0.25); }
  });
  strands.forEach(ch => ch.kill()); core.kill();
  goBack();
  bigBoom(S, end, { k: 1.3, kb: 0.9, tint: [1.5, 2.2, 3.4] });
  // sóng dâng
  const g = groundAt(S, end);
  for (let i = 0; i < 3; i++) setTimeout(() => shockRing(g, i ? c2 : c1, 0.4, (3 + i) * p, 0.7, true), i * 140);
  await softSurge(g, 2.6, 1.8 * p, [C('#cfeeff'), C('#7fcfff'), WHITE], 0.7, p);
}

// 4) ĐIỆN — Lôi Đình
async function electricHeavy(ctx) {
  const S = setup(ctx); const { T, p, c1, c2, missed } = S;
  const endB = await intro(S, 'Lôi Đình', 0.4);
  const end = aim(S), g = groundAt(S, end);
  const top = V(g.x, g.y + 8, g.z);
  // mây đen dày
  const clouds = [];
  for (let i = 0; i < nq(9, 5); i++) {
    const c = spr(tex('smoke'), C(i % 2 ? '#2c2f40' : '#43475c'), 0.01, { add: false, opacity: 0.95 });
    clouds.push({ c, off: V(rnd(-2.2, 2.2), rnd(-0.4, 0.4), rnd(-1.6, 1.6)).multiplyScalar(p), sz: rnd(2, 3) * p });
  }
  const capY = Math.min(top.y, g.y + 5.5);
  noise({ dur: 0.7, vol: 0.09, f0: 160, f1: 90, q: 0.5 });
  await tween(0.55, k => clouds.forEach(x => { x.c.position.set(g.x + x.off.x, capY + x.off.y, g.z + x.off.z); x.c.scale.setScalar(x.sz * ease.out(k)); }));
  endB();
  // tia sét lớn: 3 nhánh cùng lúc + cột sáng
  const to = missed ? V(g.x, g.y + 0.1, g.z) : T.worldCenter(V());
  const from = V(g.x, capY, g.z);
  for (let j = 0; j < 3; j++) bolt(from, V().copy(to).add(V(rnd(-0.2, 0.2), 0, rnd(-0.2, 0.2))), j ? c2 : c1, (j ? 1.5 : 3) * p);
  // cột sáng mềm chớp tắt (thay ống trụ)
  const col = softBeam(nq(22, 14), [C('#fff27a'), C('#ffe14d')], [WHITE, C('#fffbe0')], 1.1 * p, { bodyOp: 0.55, bodyAdd: true, coreK: 0.4 });
  tween(0.35, k => { col.set(from, V(g.x, g.y, g.z), 1, (1 - k * 0.6) * (Math.random() > 0.3 ? 1 : 0.4), 0.15 * p); col.fade(1 - k); }).then(() => col.kill());
  clouds.forEach(x => x.c.material.color.set('#d8d4ff'));
  setTimeout(() => clouds.forEach(x => x.c.material.color.set('#3a3d52')), 110);
  noise({ dur: 0.8, vol: 0.25, f0: 5000, f1: 120, q: 0.4 });
  tone({ type: 'square', f0: 90, f1: 30, dur: 0.6, vol: 0.09 });
  bigBoom(S, to, { k: 1.35, kb: 0.3, tint: [3.2, 3.2, 1.2], ring: 5 });
  // vòng điện lan trên mặt đất + đất nứt sáng
  const crack = add(new THREE.Mesh(planeGeo(), addMat(c1, mt('crack'), 1)), 19);
  crack.rotation.x = -Math.PI / 2; crack.position.set(g.x, g.y + 0.05, g.z); crack.scale.setScalar(4 * p);
  for (let i = 0; i < 3; i++) setTimeout(() => shockRing(g, i % 2 ? c2 : c1, 0.4, (3.5 + i * 1.2) * p, 0.5, true), i * 150);
  await tween(0.9, k => {
    crack.material.opacity = (1 - k) * (0.5 + 0.5 * Math.random());
    if (Math.random() < 0.5) { const a = rnd(0, 6.28), r = rnd(0.5, 3) * p; bolt(V(g.x + Math.cos(a) * r * 0.3, g.y + 0.1, g.z + Math.sin(a) * r * 0.3), V(g.x + Math.cos(a) * r, g.y + 0.1, g.z + Math.sin(a) * r), c1, 0.4 * p); }
    clouds.forEach(x => { x.c.material.opacity = 0.95 * (1 - k); });
  });
  kill(crack); clouds.forEach(x => kill(x.c));
}

// 5) CỎ — Tia Mặt Trời
async function grassHeavy(ctx) {
  const S = setup(ctx); const { A, p, c1, c2, dir } = S;
  const endB = banner('Tia Mặt Trời', c1);
  Sfx.charge('grass', p, 0.9);
  const sun = V().copy(A.group.position).add(V(0, A.height + 2.6, 0)).addScaledVector(dir, -0.4);
  const sunG = glow(sun, C('#fff3a0'), 0.1), sunG2 = glow(sun, C('#ffd84a'), 0.1, 0, { opacity: 0.6 });
  [523, 659, 784, 1047].forEach((f, i) => tone({ type: 'sine', f0: f, f1: f, dur: 0.5, vol: 0.04, delay: i * 0.12 }));
  const c = A.worldCenter(V());
  await tween(0.75, k => {
    const e = ease.out(k);
    sunG.scale.setScalar(2 * p * e); sunG2.scale.setScalar(3.6 * p * e * (1 + Math.sin(Core.time * 8) * 0.06));
    emit({ pos: sun, count: 2, speed: [0.5, 1], colors: [C('#fff3a0'), C('#ffd84a')], life: [0.4, 0.4], size: [0.3 * p, 0.1], toward: c });
    A.flash([2.4, 2.4, 1.4], 0.2);
  });
  endB();
  const goBack = await stepForward(A, dir, 0.35);
  const o = mouth(S, 0.3), end = aim(S);
  tone({ type: 'sine', f0: 700, f1: 1400, dur: 0.9, vol: 0.05 });
  noise({ dur: 0.9, vol: 0.1, f0: 3000, f1: 1500, q: 1 });
  await bigBeam(S, o, end, 0.85, 0.42, { onTick: (k, tip, dt, d) => {
    sunG.material.opacity = sunG2.material.opacity = 1 - k;
    if (Math.random() < 0.4) {
      const lf = add(new THREE.Mesh(planeGeo(), leafMat()), 22);
      lf.position.copy(o).addScaledVector(d, rnd(0, o.distanceTo(end)));
      lf.scale.setScalar(0.3 * p);
      const v = V(rnd(-1.5, 1.5), rnd(0.5, 2), rnd(-1.5, 1.5)), w = rnd(4, 9);
      tween(0.7, (kk, ddt) => { lf.position.addScaledVector(v, ddt); lf.rotation.x += w * ddt; lf.rotation.y += w * ddt; lf.scale.setScalar(0.3 * p * (1 - kk)); }).then(() => kill(lf));
    }
  } });
  kill(sunG); kill(sunG2);
  goBack();
  bigBoom(S, end, { k: 1.3, kb: 0.8, tint: [2.6, 3, 1.4] });
  emit({ pos: end, count: 30, speed: [2, 5], colors: [c1, c2, C('#fff3a0')], life: [0.5, 0.9], size: [0.3 * p, 0], gravity: 4 });
  await wait(0.5);
}

// 6) BĂNG — Bão Tuyết
async function iceHeavy(ctx) {
  const S = setup(ctx); const { T, p, c1, c2, missed } = S;
  const endB = await intro(S, 'Bão Tuyết');
  const end = aim(S), g = groundAt(S, end);
  endB();
  noise({ dur: 1.4, vol: 0.14, f0: 2500, f1: 4500, q: 0.8 });
  const snowCol = [WHITE, c1, c2];
  const R0 = 2.6 * p;
  let chipT = 0;
  // gió tuyết cuộn quanh địch
  const swirl = softSwirl(g, R0 * 0.75, 2.6 * p, [WHITE, C('#dff4ff'), C('#bfe6ff')], nq(30, 14), 0.5);
  await tween(1.0, (k, dt) => {
    const e = ease.out(Math.min(1, k * 3)), f = k > 0.85 ? (1 - k) / 0.15 : 1;
    swirl.update(e, f);
    for (let i = 0; i < 4; i++) {
      const a = Core.time * 6 + i * 1.57 + rnd(-0.3, 0.3), r = R0 * rnd(0.3, 1);
      emit({ pos: V(g.x + Math.cos(a) * r, g.y + rnd(0.1, 2.6) * p, g.z + Math.sin(a) * r), count: 1, speed: [1, 2], dir: V(-Math.sin(a), -0.2, Math.cos(a)), cone: 0.2, colors: snowCol, life: [0.4, 0.8], size: [0.18 * p, 0.05] });
    }
    if (!missed && k > 0.2 && (chipT += dt) > 0.28) { chipT = 0; chip(S, end, 0.25); T.flash([1.8, 2.4, 3.2], 0.15); }
  });
  swirl.kill();
  // băng phủ quanh địch: sương giá lan rộng, hơi lạnh, lấp lánh rồi vỡ vụn (không còn chông băng góc cạnh)
  tone({ type: 'triangle', f0: 2600, f1: 1400, dur: 0.3, vol: 0.07 });
  await frostBloom(S, V().copy(g), p * 1.35);
  noise({ dur: 0.4, vol: 0.16, f0: 7000, f1: 2500, q: 1 });
  bigBoom(S, end, { k: 1.3, kb: 0.4, tint: [2.2, 3, 3.6] });
  await wait(0.45);
}

// 7) GIÁC ĐẤU — Đấm Hội Tâm
async function fightingHeavy(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, missed } = S;
  const endB = banner('Đấm Hội Tâm', c1);
  Sfx.charge('fighting', p, 0.8);
  tone({ type: 'sawtooth', f0: 70, f1: 140, dur: 0.8, vol: 0.06 });
  // tụ khí cam bốc lên
  await tween(0.75, k => {
    A.flash([3, 1.8, 0.8], 0.1);
    A.squash.set(1 + Math.sin(Core.time * 40) * 0.03, 1);
    const b = A.group.position;
    emit({ pos: V(b.x + rnd(-0.5, 0.5), b.y + 0.1, b.z + rnd(-0.5, 0.5)), count: 3, speed: [1.5, 3], dir: UP, cone: 0.2, colors: [C('#ff9b2e'), C('#ffd36a'), c1], life: [0.4, 0.7], size: [0.45 * p, 0] });
  });
  endB();
  await dashIn(S, 0.15);
  const at = missed ? aim(S) : T.worldCenter(V());
  const fist = spr(TX.glow, C('#ffb070'), 0.01, { opacity: 0.4 }); // lõi sáng mềm (bỏ hình nắm tay khối)
  const fist2 = spr(TX.glow, C('#ff9b2e'), 0.01, { opacity: 0.35 });
  fist.position.copy(at); fist2.position.copy(at);
  Sfx.whoosh(p * 1.5, 0.2);
  await tween(0.18, k => { const e = ease.out(k); fist.scale.setScalar(1.6 * p * e); fist2.scale.setScalar(3.6 * p * e); });
  A.squash.set(1.3, 0.8);
  bigBoom(S, at, { k: 1.4, kb: 1.3, ring: 5 });
  burstLines(at, c1, p * 1.6, nq(14, 6), 2.6);
  SOFT.softEmit({ pos: at, count: nq(10, 5), speed: [2, 4.5], colors: [C('#ffb347'), C('#ff8a3d'), c1], life: [0.35, 0.6], size: [0.5 * p, 1.1 * p], drag: 3, hot: 0.5, peak: 0.8 });
  for (let i = 0; i < 2; i++) {
    const rg = spr(TX.ring, i ? C('#ffe0b0') : C('#ffb347'), 0.4);
    rg.position.copy(at);
    tween(0.4 + i * 0.1, k => { rg.scale.setScalar((0.5 + (4 + i * 2) * ease.out(k)) * p); rg.material.opacity = 1 - k; }).then(() => kill(rg));
  }
  await tween(0.35, k => { fist.scale.setScalar(1.6 * p * (1 + k * 0.5)); fist.material.opacity = 0.4 * (1 - k); fist2.material.opacity = 0.35 * (1 - k); });
  kill(fist); kill(fist2);
  await wait(0.2);
  await dashBack(S, 0.45);
}

// 8) ĐỘC — Sóng Bùn
async function poisonHeavy(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, side, missed } = S;
  const endB = await intro(S, 'Sóng Bùn');
  endB();
  const home = V().copy(A.group.position), end = aim(S), g = groundAt(S, end);
  const L = V(home.x, 0, home.z).distanceTo(V(g.x, 0, g.z));
  const W = nq(9, 5);
  const blobs = [];
  for (let i = 0; i < W; i++) {
    const m = softOrb([C('#5a1f7c'), C('#7a2f9c'), C('#3a1050')], c2, 3, { op: 0.88, coreOp: 0.35 });
    blobs.push({ m, off: (i / (W - 1) - 0.5) * 3.4 * p, ph: rnd(0, 6) });
  }
  noise({ dur: 1.0, vol: 0.14, f0: 400, f1: 200, q: 0.5 });
  tone({ type: 'sine', f0: 90, f1: 60, dur: 1.0, vol: 0.06 });
  let hitDone = false;
  await tween(1.0, k => {
    const t = ease.inOut(k) * (L + 1.2);
    const H = Math.sin(clamp01(k * 1.2) * Math.PI) * 1.8 * p + 0.3;
    blobs.forEach(b => {
      const base = V().copy(home).addScaledVector(dir, t).addScaledVector(side, b.off);
      const r = (0.45 + 0.2 * Math.sin(Core.time * 8 + b.ph)) * p;
      b.m.pos.set(base.x, home.y + H * (1 - Math.abs(b.off) / (2.4 * p)) * 0.8 + r * 0.4, base.z);
      b.m.set(r * (1.1 + H * 0.25));
      if (Math.random() < 0.25) emit({ pos: b.m.pos, count: 2, speed: [1, 2.5], colors: [c1, c2, C('#3a1050')], life: [0.4, 0.7], size: [0.3 * p, 0.05], gravity: 10 });
    });
    if (!hitDone && t >= L) {
      hitDone = true;
      if (!missed) T.flash([2, 0.9, 2.6], 1);
      bigBoom(S, end, { k: 1.3, kb: 0.9, tint: [2.2, 1, 2.8] });
    }
  });
  blobs.forEach(b => b.m.kill());
  if (!hitDone) bigBoom(S, end, { k: 1.3, kb: 0.9 });
  const pool = groundGlow(g, C('#5d1a7c'), 0.1, 0.85, TX.glow, false);
  await tween(0.9, k => {
    pool.scale.setScalar(4.2 * p * ease.out(Math.min(1, k * 3)));
    pool.material.opacity = 0.85 * (k > 0.6 ? (1 - k) / 0.4 : 1);
    if (Math.random() < 0.4) emit({ pos: V(g.x + rnd(-1.4, 1.4) * p, g.y + 0.1, g.z + rnd(-1.4, 1.4) * p), count: 2, speed: [0.5, 1.2], dir: UP, colors: [c1, c2], life: [0.4, 0.7], size: [0.3 * p, 0] });
  });
  kill(pool);
}

// 9) ĐẤT — Động Đất
async function groundHeavy(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, missed } = S;
  const endB = banner('Động Đất', c1);
  Sfx.charge('ground', p, 0.5);
  const home = V().copy(A.group.position);
  // dậm 2 lần
  for (let i = 0; i < 2; i++) {
    await tween(0.2, k => { A.body.position.y = Math.sin(k * Math.PI) * 0.8; A.squash.set(0.9, 1.1); });
    A.body.position.y = 0; A.squash.set(1.35, 0.7);
    dust(home, 18); shockRing(home, c1, 0.4, 3 * p, 0.45, true);
    tone({ type: 'square', f0: 70, f1: 30, dur: 0.3, vol: 0.1 });
    shake(0.3, 0.3);
  }
  endB();
  const end = aim(S), g = groundAt(S, end);
  noise({ dur: 1.3, vol: 0.2, f0: 220, f1: 50, q: 0.4 });
  // rung mạnh liên tục + đất nứt toác dưới địch
  const crack = add(new THREE.Mesh(planeGeo(), plainMat(C('#2a1c0c'), mt('crack'), 0.95)), 18);
  crack.rotation.x = -Math.PI / 2; crack.position.set(g.x, g.y + 0.04, g.z);
  let chipT = 0;
  await tween(0.7, (k, dt) => {
    crack.scale.setScalar(4.5 * p * ease.out(k));
    if (Math.random() < 0.5) shake(0.25 * p, 0.12);
    if (Math.random() < 0.5) dust(V(g.x + rnd(-2, 2) * p, g.y, g.z + rnd(-2, 2) * p), 4);
    if (!missed && (chipT += dt) > 0.22) { chipT = 0; chip(S, end, 0.25); }
  });
  // đá trồi lên thành vòng
  const spikes = [];
  const n = nq(10, 5);
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, r = (i % 2 ? 0.8 : 1.5) * p;
    const m = add(new THREE.Mesh(rockGeo(1), rockMat(i % 2 ? C('#a88b5e') : C('#6f5a3c'))), 21);
    m.position.set(g.x + Math.cos(a) * r, g.y, g.z + Math.sin(a) * r);
    m.rotation.set(rnd(-0.4, 0.4), rnd(0, 6), rnd(-0.4, 0.4));
    spikes.push({ m, h: rnd(0.7, 1.2) * p });
  }
  spikes.forEach(s => tween(0.22, k => { const e = ease.back(k); s.m.scale.set(0.55 * p * e, s.h * e * 0.8, 0.55 * p * e); s.m.position.y = g.y + s.h * e * 0.3; }));
  for (let i = 0; i < nq(6, 3); i++) { const a = i / 6 * Math.PI * 2; dustPuff(V(g.x + Math.cos(a) * 1.4 * p, g.y + 0.2, g.z + Math.sin(a) * 1.4 * p), 1.1 * p, 1); }
  debris(V(g.x, g.y + 0.2, g.z), g.y, rockMat(C('#8f7752')), nq(14, 6), 0.14, p, [5, 8]);
  dust(g, 30);
  if (!missed) lift(T, k => Math.sin(k * Math.PI) * 1.8 * p, 0.6, () => T.squash.set(0.9, 1.1)).then(() => { dust(T.group.position, 16); shake(0.3, 0.25); });
  bigBoom(S, end, { k: 1.35, kb: 0, tint: [2.4, 1.9, 1.2], ring: 5.5 });
  await wait(0.8);
  await tween(0.45, k => { spikes.forEach(s => { s.m.position.y = g.y + s.h * 0.3 - s.h * 0.9 * k; }); crack.material.opacity = 0.95 * (1 - k); });
  spikes.forEach(s => kill(s.m)); kill(crack);
}

// 10) BAY — Chim Thần
async function flyingHeavy(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, missed } = S;
  const endB = await intro(S, 'Chim Thần', 0.4);
  // bay vút lên
  Sfx.whoosh(p * 1.4, 0.45);
  const home = V().copy(A.group.position);
  await tween(0.4, k => { A.body.position.y = ease.in(k) * 7; A.squash.set(0.8, 1.25); A.setOpacity(1 - k * 0.8); emit({ pos: A.worldCenter(V()), count: 3, speed: [0.3, 0.8], colors: [c1, WHITE], life: [0.3, 0.5], size: [0.4 * p, 0] }); });
  A.setOpacity(0);
  endB();
  await wait(0.2);
  // chim ánh sáng lao xuống
  const end = aim(S);
  const sky = V().copy(home).addScaledVector(dir, -1).add(V(0, 7, 0));
  const bird = spr(ht('bird'), c2, 3.2 * p), bird2 = spr(TX.glow, c1, 4.4 * p);
  tone({ type: 'sawtooth', f0: 900, f1: 1600, dur: 0.5, vol: 0.05 });
  noise({ dur: 0.55, vol: 0.15, f0: 4000, f1: 800, q: 0.7 });
  const prev = V().copy(sky);
  await tween(0.5, k => {
    const pos = V().lerpVectors(sky, end, ease.in(k));
    bird.position.copy(pos); bird2.position.copy(pos);
    bird.material.rotation = Math.atan2(-(end.y - sky.y), 1) * 0.3;
    speedLines(prev, pos, c1, p, 2); prev.copy(pos);
    emit({ pos, count: 6, speed: [0.5, 1.5], colors: [c1, c2, WHITE], life: [0.3, 0.6], size: [0.6 * p, 0], spread: 0.4 });
  });
  kill(bird); kill(bird2);
  bigBoom(S, end, { k: 1.35, kb: 1.0, tint: [2.8, 2.8, 3.2], ring: 5 });
  dust(groundAt(S, end), 24);
  for (let i = 0; i < nq(8, 4); i++) {
    const f = spr(tex('feather'), WHITE, 0.45 * p, { add: false, rot: rnd(0, 6) });
    f.position.copy(end).add(V(rnd(-1.5, 1.5), rnd(0.5, 2.5), rnd(-1.5, 1.5)));
    const sw = rnd(0, 6);
    tween(1.1, k => { f.position.y -= 0.02; f.position.x += Math.sin(Core.time * 4 + sw) * 0.012; f.material.rotation += 0.02; f.material.opacity = 1 - k; }).then(() => kill(f));
  }
  // người đánh hạ xuống chỗ cũ
  A.body.position.y = 5;
  await tween(0.45, k => { A.body.position.y = 5 * (1 - ease.out(k)); A.setOpacity(k); });
  A.body.position.set(0, 0, 0); A.setOpacity(1);
  dust(home, 10);
  await wait(0.3);
}

// 11) SIÊU LINH — Niệm Lực Thiên Thạch
async function psychicHeavy(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, missed } = S;
  const endB = await intro(S, 'Niệm Lực Thiên Thạch');
  const home = V().copy(A.group.position), end = aim(S);
  const n = nq(6, 4);
  const rocks = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, r = 1.4 * p;
    const m = add(new THREE.Mesh(rockGeo(rnd(0.28, 0.42) * p), new THREE.MeshLambertMaterial({ color: C('#9a8ab4'), emissive: c1, emissiveIntensity: 0.45 })), 21);
    const ground = V(home.x + Math.cos(a) * r, home.y, home.z + Math.sin(a) * r);
    m.position.copy(ground);
    rocks.push({ m, ground, a, h: rnd(2, 3.2) * p, g: glow(ground, c2, 0.1), w: V(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3)) });
  }
  [392, 494, 587].forEach((f, i) => tone({ type: 'sine', f0: f, f1: f * 1.3, dur: 0.5, vol: 0.04, delay: i * 0.1 }));
  // nhấc lên
  await tween(0.6, (k, dt) => rocks.forEach(r => {
    const e = ease.out(k);
    r.m.position.set(r.ground.x + Math.cos(r.a + k) * 0.2, r.ground.y + r.h * e, r.ground.z + Math.sin(r.a + k) * 0.2);
    r.m.rotation.x += r.w.x * dt; r.m.rotation.y += r.w.y * dt;
    r.g.position.copy(r.m.position); r.g.scale.setScalar(1.3 * p * e);
    if (k < 0.3 && Math.random() < 0.3) dust(r.ground, 3);
  }));
  endB();
  // ném dồn lần lượt
  let left = n;
  await Promise.all(rocks.map((r, i) => (async () => {
    await wait(i * 0.12);
    const from = r.m.position.clone();
    const tgt = V().copy(end).add(V(rnd(-0.3, 0.3), rnd(-0.2, 0.3), rnd(-0.3, 0.3)));
    Sfx.whoosh(p * 0.7, 0.2);
    await tween(0.32, (k, dt) => { r.m.position.lerpVectors(from, tgt, ease.in(k)); r.g.position.copy(r.m.position); r.m.rotation.x += r.w.x * dt * 3; emit({ pos: r.m.position, count: 1, speed: [0.1, 0.3], colors: [c1, c2], life: [0.2, 0.4], size: [0.4 * p, 0] }); });
    kill(r.m); kill(r.g);
    left--;
    tone({ type: 'triangle', f0: rnd(110, 160), f1: 50, dur: 0.15, vol: 0.07 });
    debris(tgt, T.group.position.y, rockMat(C('#8c7da6')), 3, 0.08, p, [2, 4]);
    if (left > 0) { if (!missed) chip(S, end, 0.35); }
    else bigBoom(S, end, { k: 1.3, kb: 0.9, tint: [2.6, 1.8, 3] });
  })()));
  await wait(0.45);
}

// 12) BỌ — Sừng Khoan
async function bugHeavy(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, missed } = S;
  const endB = await intro(S, 'Sừng Khoan');
  // sừng năng lượng mềm: chuỗi đốm thon dần về mũi + đốm xoắn ốc chạy quanh (không còn nón sọc)
  const NH = nq(16, 10);
  const horn = blobChain(NH, TX.glow, [c1, C('#7fd23a')], 1, { add: false, opacity: 0.8, order: 22 });
  const hornC = blobChain(NH, TX.glow, [WHITE, c2], 1, { opacity: 0.9, order: 24 });
  const spiral = blobChain(nq(12, 6), TX.glow, [c2, WHITE], 0.16 * p, { opacity: 0.9, order: 25 });
  const { s: hs, u: hu } = frame(dir);
  const place = (len, w) => {
    const base = A.worldCenter(V()).addScaledVector(dir, A.width * 0.3);
    const tip = V().copy(base).addScaledVector(dir, len);
    const pt = (t, i, out) => out.copy(base).addScaledVector(dir, len * t);
    horn.place(0, 1, pt, t => w * 2.2 * (1 - t * 0.85));
    hornC.place(0, 1, pt, t => w * 0.9 * (1 - t * 0.85));
    spiral.place(0, 1, (t, i, out) => { const a = Core.time * 22 + t * 12, r = w * (1 - t) * 0.9; return out.copy(base).addScaledVector(dir, len * t).addScaledVector(hs, Math.cos(a) * r).addScaledVector(hu, Math.sin(a) * r); });
    return tip;
  };
  tone({ type: 'sawtooth', f0: 300, f1: 900, dur: 0.5, vol: 0.05 });
  await tween(0.4, k => { const e = Math.max(0.05, ease.out(k)); place(1.6 * p * e, 0.45 * p * e); });
  endB();
  // lao húc
  const local = await dashIn(S, 0.1);
  const at = missed ? aim(S) : T.worldCenter(V());
  noise({ dur: 0.5, vol: 0.15, f0: 1800, f1: 900, q: 1.5 });
  let chipT = 0;
  await tween(0.45, (k, dt) => {
    const tip = place(1.6 * p, 0.45 * p);
    const a = Core.time * 30;
    emit({ pos: V().copy(tip).add(V(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0)), count: 3, speed: [1, 3], colors: [c1, c2, WHITE], life: [0.2, 0.4], size: [0.25 * p, 0] });
    A.body.position.copy(local).addScaledVector(dir, Math.sin(k * Math.PI * 6) * 0.08);
    if (!missed && (chipT += dt) > 0.14) { chipT = 0; chip(S, at, 0.2); }
  });
  horn.kill(); hornC.kill(); spiral.kill();
  bigBoom(S, at, { k: 1.35, kb: 1.2, tint: [2, 3, 1.4] });
  await wait(0.3);
  await dashBack(S, 0.45);
}

// 13) ĐÁ — Rừng Đá Nhọn
async function rockHeavy(ctx) {
  const S = setup(ctx); const { A, T, p, c1, side, missed } = S;
  const endB = await intro(S, 'Rừng Đá Nhọn');
  endB();
  const home = V().copy(A.group.position), end = aim(S), g = groundAt(S, end);
  const n = nq(8, 5);
  const spikes = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 1) / n;
    const c = V().lerpVectors(home, g, t);
    const cluster = i === n - 1 ? 5 : 2;
    for (let j = 0; j < cluster; j++) {
      const m = add(new THREE.Mesh(rockGeo(1), rockMat(j % 2 ? C('#9c8d78') : C('#7a6b58'))), 21);
      const off = i === n - 1 ? j / cluster * Math.PI * 2 : (j ? 1 : -1) * 0.4;
      if (i === n - 1) m.position.set(c.x + Math.cos(off) * 0.7 * p, c.y, c.z + Math.sin(off) * 0.7 * p);
      else m.position.copy(c).addScaledVector(side, off * p);
      m.rotation.set(rnd(-0.3, 0.3), rnd(0, 6), rnd(-0.3, 0.3));
      spikes.push({ m, t, h: (0.5 + t * 1.0) * p * rnd(0.8, 1.2), w: (0.3 + t * 0.25) * p, last: i === n - 1 });
    }
  }
  let lastDone = false;
  await tween(0.9, k => {
    spikes.forEach(s => {
      const lt = clamp01((k - s.t * 0.75) / 0.12);
      if (lt > 0 && !s.on) {
        s.on = true; dust(s.m.position, 4); if (Math.random() < 0.6) dustPuff(V().copy(s.m.position).setY(s.m.position.y + 0.2), 0.6 * p, 1);
        tone({ type: 'triangle', f0: rnd(80, 140), f1: 40, dur: 0.12, vol: 0.07 });
        if (s.last && !lastDone) {
          lastDone = true;
          debris(V(g.x, g.y + 0.2, g.z), g.y, rockMat(C('#8e7f6a')), nq(10, 5), 0.12, p, [4, 7]);
          if (!missed) lift(T, kk => Math.sin(kk * Math.PI) * 1.2 * p, 0.5);
          bigBoom(S, end, { k: 1.35, kb: 0, tint: [2.4, 2, 1.6] });
        } else if (!missed && s.t > 0.6 && Math.random() < 0.5) chip(S, end, 0.2);
        shake(0.08 + s.t * 0.1, 0.1);
      }
      const e = ease.back(lt);
      s.m.scale.set(s.w * Math.max(0.05, e), Math.max(0.01, s.h * e), s.w * Math.max(0.05, e)); s.m.position.y = home.y + (g.y - home.y) * s.t + s.h * e * 0.35;
    });
  });
  await wait(0.6);
  await tween(0.45, k => spikes.forEach(s => { s.m.scale.y = Math.max(0.01, s.h * (1 - k)); s.m.position.y -= 0.02; }));
  spikes.forEach(s => kill(s.m));
}

// 14) MA — Bóng Ma Trỗi Dậy
async function ghostHeavy(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, missed } = S;
  const endB = banner('Bóng Ma Trỗi Dậy', c1);
  Sfx.charge('ghost', p, 0.6);
  tone({ type: 'sine', f0: 220, f1: 110, dur: 0.8, vol: 0.06 });
  // biến mất
  await tween(0.5, k => { A.setOpacity(1 - k); A.squash.set(1 - k * 0.3, 1 + k * 0.2); emit({ pos: A.worldCenter(V()), count: 2, speed: [0.3, 0.8], dir: UP, colors: [c1, C('#2a1240')], life: [0.4, 0.7], size: [0.5 * p, 0.1], spread: 0.4 }); });
  A.setOpacity(0);
  endB();
  const end = aim(S), g = groundAt(S, end);
  const behind = V().copy(g).addScaledVector(dir, 1.6 + T.width * 0.4);
  const pool = groundGlow(behind, C('#14081f'), 0.1, 0.85, TX.glow, false);
  const gh = smokeGhost(behind, 4.2 * p, c1, p);
  noise({ dur: 0.7, vol: 0.1, f0: 300, f1: 900, q: 0.8 });
  await tween(0.6, k => {
    const e = ease.out(k), H = 4.2 * p;
    pool.scale.setScalar(3.4 * p * Math.min(1, k * 3));
    gh.update(e);
    emit({ pos: V(behind.x + rnd(-0.8, 0.8), behind.y + 0.1, behind.z + rnd(-0.8, 0.8)), count: 2, speed: [0.5, 1.2], dir: UP, colors: [c1, C('#2a1240')], life: [0.5, 0.8], size: [0.5 * p, 0.1] });
  });
  await wait(0.15);
  // giáng đòn xuyên qua địch
  tone({ type: 'sawtooth', f0: 330, f1: 70, dur: 0.4, vol: 0.07 });
  const p0 = gh.at.clone(), p1 = V().copy(end).addScaledVector(dir, -0.8).setY(g.y);
  await tween(0.22, k => { gh.at.lerpVectors(p0, p1, ease.in(k)); gh.update(1); });
  bigBoom(S, end, { k: 1.35, kb: 0.9, tint: [1.4, 0.8, 2.4] });
  for (let i = 0; i < nq(6, 3); i++) {
    const sm = spr(tex('smoke'), C(i % 2 ? '#2b1640' : '#4a2470'), 0.3, { add: false, opacity: 0.9, rot: rnd(0, 6) });
    const dd = V(rnd(-1, 1), rnd(0, 1), rnd(-1, 1)).normalize();
    tween(0.7, k => { sm.position.copy(end).addScaledVector(dd, ease.out(k) * 1.5 * p); sm.scale.setScalar((0.6 + k * 1.6) * p); sm.material.opacity = 0.9 * (1 - k); }).then(() => kill(sm));
  }
  await tween(0.4, k => { gh.update(1, 1 - k); pool.material.opacity = 0.85 * (1 - k); });
  gh.kill(); kill(pool);
  // hiện lại
  await tween(0.35, k => { A.setOpacity(k); A.squash.set(1, 1); });
  A.setOpacity(1);
  await wait(0.2);
}

// 15) RỒNG — Thiên Long Giáng
async function dragonHeavy(ctx) {
  const S = setup(ctx); const { A, p, c1, c2, missed } = S;
  const endB = await intro(S, 'Thiên Long Giáng');
  // bắn 1 quả cầu lên trời
  const o = mouth(S, 0.2), up = V().copy(o).add(V(0, 6, 0));
  const shot = glow(o, c1, 1.2 * p);
  Sfx.whoosh(p, 0.4);
  await tween(0.35, k => { shot.position.lerpVectors(o, up, ease.in(k)); emit({ pos: shot.position, count: 3, speed: [0.2, 0.5], colors: [c1, c2], life: [0.3, 0.5], size: [0.5 * p, 0] }); });
  kill(shot);
  endB();
  const end = aim(S), g = groundAt(S, end);
  const n = nq(5, 3);
  let landed = 0;
  await Promise.all(Array.from({ length: n }, (_, i) => (async () => {
    await wait(i * 0.18);
    const last = i === n - 1;
    const land = last ? V().copy(end) : V(g.x + rnd(-1.6, 1.6) * p, g.y + 0.3, g.z + rnd(-1.6, 1.6) * p);
    const sky = V().copy(land).add(V(rnd(-2, 2), 7, rnd(-2, 2)));
    // sao băng rồng: lõi sáng + lửa rồng mềm kéo đuôi (không còn khối đá tím phẳng)
    const m = { position: sky.clone(), rotation: V() };
    const core = spr(TX.glow, C('#e8e0ff'), (last ? 1.1 : 0.75) * p);
    const gl = glow(sky, i % 2 ? c2 : c1, (last ? 2.4 : 1.6) * p);
    tone({ type: 'sawtooth', f0: 700, f1: 200, dur: 0.4, vol: 0.04 });
    await tween(0.4, (k, dt) => {
      m.position.lerpVectors(sky, land, ease.in(k)); gl.position.copy(m.position); core.position.copy(m.position);
      SOFT.softEmit({ pos: m.position, count: 2, dir: V().subVectors(sky, land).normalize(), cone: 0.35, speed: [1, 2.5], colors: [C('#5a7bff'), C('#8a5aff'), C('#4ad8ff')], life: [0.25, 0.45], size: [0.6 * p, 1.2 * p], drag: 2, hot: 0.55, peak: 0.75 });
      emit({ pos: m.position, count: 2, speed: [0.2, 0.6], colors: [c1, c2, C('#7fe3ff')], life: [0.3, 0.6], size: [0.4 * p, 0.1] });
    });
    kill(core); kill(gl);
    landed++;
    const gp = V(land.x, g.y, land.z);
    shockRing(gp, i % 2 ? c2 : c1, 0.3, 2.4 * p, 0.45, true);
    dust(gp, 10);
    noise({ dur: 0.3, vol: 0.12, f0: 900, f1: 100, q: 0.6 });
    if (last) bigBoom(S, end, { k: 1.35, kb: 0.7, tint: [2, 1.6, 3.2], ring: 5 });
    else { glow(land, c1, 2.2 * p, 0.3, { grow: 1.6 }); shake(0.15, 0.15); if (!missed && land.distanceTo(end) < 1.8 * p) S.ctx && chip(S, end, 0.3); }
  })()));
  await wait(0.5);
}

// 16) BÓNG TỐI — Hố Đen
async function darkHeavy(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, missed } = S;
  const endB = await intro(S, 'Hố Đen');
  endB();
  const end = aim(S), g = groundAt(S, end);
  // lõi hố đen: khói đen cuộn đặc (mép mềm) thay quả cầu đen phẳng
  const core = softOrb([C('#05030a'), C('#120a1c'), C('#1c1028')], C('#6a3aa8'), nq(6, 4), { map: tex('smoke'), op: 0.97, coreOp: 0.25 });
  const rim = spr(TX.ring, c1, 0.01), rim2 = spr(TX.ring, C('#5a2a8a'), 0.01, { add: false, opacity: 0.9 });
  const disc = groundGlow(g, C('#120a18'), 0.1, 0.85, TX.glow, false);
  const swirl = add(new THREE.Mesh(planeGeo(), addMat(c2, TX.sigil, 0.6)), 19);
  swirl.rotation.x = -Math.PI / 2; swirl.position.set(g.x, g.y + 0.06, g.z);
  const at = V().copy(end).add(V(0, 0.3, 0));
  core.pos.copy(at); rim.position.copy(at); rim2.position.copy(at);
  tone({ type: 'sine', f0: 60, f1: 40, dur: 1.2, vol: 0.09 });
  noise({ dur: 1.2, vol: 0.1, f0: 300, f1: 900, q: 1 });
  let chipT = 0;
  await tween(1.1, (k, dt) => {
    const e = ease.out(Math.min(1, k * 2.5)), R = 0.75 * p * e;
    core.set(R * 1.15); rim.scale.setScalar(R * 3.4 * (1 + Math.sin(Core.time * 20) * 0.05)); rim2.scale.setScalar(R * 2.6);
    rim.material.rotation += dt * 4; rim2.material.rotation -= dt * 3;
    disc.scale.setScalar(4.6 * p * e); swirl.scale.setScalar(5 * p * e); swirl.rotation.z += dt * 3;
    // hút bụi, lá, hạt tối vào tâm
    for (let i = 0; i < 3; i++) {
      const a = rnd(0, 6.28), r = rnd(2, 3.5) * p;
      emit({ pos: V(at.x + Math.cos(a) * r, g.y + rnd(0.1, 2), at.z + Math.sin(a) * r), count: 1, colors: [C('#2a1d33'), c1, C('#c9b48a')], life: [0.45, 0.45], size: [0.35 * p, 0.05], toward: at });
    }
    if (!missed) { T.squash.set(1 - 0.15 * e, 1 + 0.1 * e); if ((chipT += dt) > 0.26) { chipT = 0; chip(S, end, 0.25); } }
  });
  core.kill(); kill(rim2);
  bigBoom(S, end, { k: 1.4, kb: 1.0, tint: [1.2, 0.7, 1.6], ring: 5.5 });
  for (let i = 0; i < nq(7, 4); i++) {
    const sm = spr(tex('smoke'), C(i % 2 ? '#1c1226' : '#3a2450'), 0.3, { add: false, opacity: 0.9, rot: rnd(0, 6) });
    const dd = V(rnd(-1, 1), rnd(-0.1, 0.8), rnd(-1, 1)).normalize();
    tween(0.75, k => { sm.position.copy(at).addScaledVector(dd, ease.out(k) * 2 * p); sm.scale.setScalar((0.8 + k * 1.8) * p); sm.material.opacity = 0.9 * (1 - k); }).then(() => kill(sm));
  }
  const rs = rim.scale.x;
  await tween(0.45, k => { rim.scale.setScalar(rs * (1 + k * 0.5)); rim.material.opacity = 1 - k; disc.material.opacity = 0.85 * (1 - k); swirl.material.opacity = 0.6 * (1 - k); });
  kill(rim); kill(disc); kill(swirl);
}

// 17) THÉP — Mưa Kiếm Thép
let _swordGeo = null;
function swordGeo() {
  if (_swordGeo) return _swordGeo;
  const blade = new THREE.BoxGeometry(0.12, 1.3, 0.04); blade.translate(0, 0.65, 0);
  const tip = new THREE.ConeGeometry(0.085, 0.3, 4); tip.rotateY(Math.PI / 4); tip.scale(1, 1, 0.35); tip.translate(0, 1.45, 0);
  const guard = new THREE.BoxGeometry(0.42, 0.07, 0.1); guard.translate(0, 0, 0);
  const grip = new THREE.BoxGeometry(0.07, 0.32, 0.07); grip.translate(0, -0.18, 0);
  // gộp tay: chép đỉnh của 4 hình (không dùng thư viện ngoài)
  const parts = [blade, tip, guard, grip].map(x => x.toNonIndexed());
  const n = parts.reduce((s, x) => s + x.attributes.position.count, 0);
  const pos = new Float32Array(n * 3); let o = 0;
  parts.forEach(x => { pos.set(x.attributes.position.array, o); o += x.attributes.position.array.length; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals();
  g.rotateX(Math.PI);                                   // mũi kiếm hướng xuống
  return (_swordGeo = keep(g));
}
async function steelHeavy(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, missed } = S;
  const endB = await intro(S, 'Mưa Kiếm Thép');
  // kiếm hiện trên trời
  const end = aim(S), g = groundAt(S, end);
  const mat = { emissiveIntensity: 0.5 };
  const n = nq(9, 5);
  const swords = [];
  for (let i = 0; i < n; i++) {
    const last = i === n - 1;
    const a = rnd(0, 6.28), r = last ? 0 : rnd(0.8, 2) * p;
    const land = V(g.x + Math.cos(a) * r, g.y, g.z + Math.sin(a) * r);
    // kiếm vẽ tay (lưỡi bo, sống sáng, quầng loé) — không còn khối hộp góc cạnh
    const m = spr(swordTex(), WHITE, 0.01, { add: false, opacity: 1, rot: rnd(-0.12, 0.12) });
    m.center.set(0.5, 0.05);
    const sky = V(land.x, g.y + 6.5, land.z);
    m.position.copy(sky);
    swords.push({ m, sky, land, last, delay: last ? 0.55 : i * 0.06, sc: (last ? 2 : 1.25) * p });
  }
  tone({ type: 'triangle', f0: 1200, f1: 2400, dur: 0.4, vol: 0.05 });
  await tween(0.3, k => swords.forEach(s => { s.m.position.y = s.sky.y + (1 - k) * 1; s.m.scale.setScalar(s.sc * 1.6 * ease.out(k)); }));
  endB();
  await tween(1.0, k => {
    const t = k * 1.0;
    swords.forEach(s => {
      if (s.done) return;
      const lt = clamp01((t - s.delay) / 0.22);
      s.m.position.lerpVectors(s.sky, V(s.land.x, s.land.y - 0.15 * s.sc, s.land.z), ease.in(lt));
      if (lt >= 1) {
        s.done = true;
        emit({ pos: s.m.position, count: 10, speed: [2, 5], colors: [WHITE, C('#ffe9a0'), c1], life: [0.15, 0.35], size: [0.15 * p, 0], gravity: 10 });
        glow(V(s.land.x, s.land.y + 0.4, s.land.z), WHITE, 1.2 * p, 0.15);
        tone({ type: 'triangle', f0: rnd(1700, 2300), f1: 1500, dur: 0.15, vol: 0.05 });
        dust(s.land, 5);
        if (s.last) bigBoom(S, end, { k: 1.35, kb: 0.4, tint: [3, 3, 3.4] });
        else if (!missed && s.land.distanceTo(g) < 1.3 * p) chip(S, end, 0.25);
      }
    });
  });
  // loé sáng trên từng thanh kiếm
  swords.forEach((s, i) => setTimeout(() => glint(V(s.land.x, s.land.y + 0.9 * s.sc, s.land.z), WHITE, 0.8 * p, 0.35), i * 40));
  await wait(0.4);
  await tween(0.4, k => swords.forEach(s => { s.m.material.opacity = 1 - k; s.m.position.y = s.land.y - 0.15 * s.sc - k * 0.6 * s.sc; }));
  swords.forEach(s => kill(s.m));
}

// 18) TIÊN — Cầu Vồng Tiên
async function fairyHeavy(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, missed } = S;
  const endB = await intro(S, 'Cầu Vồng Tiên');
  [1047, 1319, 1568, 2093].forEach((f, i) => tone({ type: 'sine', f0: f, f1: f, dur: 0.35, vol: 0.04, delay: i * 0.08 }));
  endB();
  const o = mouth(S, 0.1), end = aim(S);
  const ctrl = V().lerpVectors(o, end, 0.5); ctrl.y += 3.2 * p;
  const cols = ['#ff4d6d', '#ff9b2e', '#ffe14d', '#4be37a', '#4dbbff', '#a06bff'];
  const arcs = cols.map((cc, i) => {
    const pts = [];
    for (let j = 0; j <= 24; j++) { const t = j / 24; pts.push(bez(V(), V().copy(o).add(V(0, i * 0.11 * p, 0)), V().copy(ctrl).add(V(0, i * 0.11 * p, 0)), V().copy(end).add(V(0, i * 0.05 * p, 0)), t)); }
    // dải màu mềm = chuỗi đốm (không còn ống)
    const curve = new THREE.CatmullRomCurve3(pts);
    const ch = blobChain(nq(40, 22), TX.glow, [C(cc)], 0.3 * p, { add: false, opacity: 0.85, order: 22 + i });
    ch.curve = curve;
    return ch;
  });
  tone({ type: 'sine', f0: 880, f1: 1760, dur: 0.6, vol: 0.05 });
  await tween(0.6, k => {
    arcs.forEach(ch => ch.place(0, ease.out(k), (t, j, out) => ch.curve.getPoint(t, out)));
    const tip = bez(V(), o, ctrl, end, ease.out(k));
    emit({ pos: tip, count: 4, speed: [0.3, 1], colors: [c1, c2, WHITE, C('#ffe14d')], life: [0.4, 0.7], size: [0.3 * p, 0] });
  });
  // ánh sáng chói
  const flash = glow(end, WHITE, 0.1);
  await tween(0.25, k => { flash.scale.setScalar(6 * p * ease.out(k)); });
  bigBoom(S, end, { k: 1.3, kb: 0.5, tint: [3, 2, 2.8] });
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    const st = i % 3 === 0 ? spr(tex('heart'), C('#ff5aa8'), 0.5 * p, { add: false }) : spr(tex('star'), C(cols[i % 6]), 0.55 * p);
    tween(0.6, k => { st.position.set(end.x + Math.cos(a) * ease.out(k) * 2.2 * p, end.y + Math.sin(k * Math.PI) * 0.8 + Math.sin(a) * ease.out(k) * 0.8, end.z + Math.sin(a) * ease.out(k) * 1.2 * p); st.material.opacity = 1 - k; }).then(() => kill(st));
  }
  [1568, 1976, 2349, 3136].forEach((f, i) => tone({ type: 'sine', f0: f, f1: f, dur: 0.5, vol: 0.04, delay: i * 0.06 }));
  await tween(0.5, k => { flash.material.opacity = 1 - k; arcs.forEach(ch => ch.fade(0.85 * (1 - k))); });
  kill(flash); arcs.forEach(ch => ch.kill());
}

// ───────────────────────── Luật hạng nặng ─────────────────────────
/** Vùng ảnh hưởng nửa sân (~5 m): sóng màu hệ lan trên đất + vòng bụi + đốm mềm bung ra */
function heavyArea(S) {
  const g = S.T.group.position, R = TF.area * Math.min(1.25, S.p);
  const glowD = groundGlow(g, S.c1, 0.1, 0.5);
  tween(0.8, k => { glowD.scale.setScalar(R * 2 * ease.out(k)); glowD.material.opacity = 0.5 * (1 - k); }).then(() => kill(glowD));
  shockRing(g, S.c2, 0.6, R, 0.7, true);
  for (let i = 0; i < nq(12, 6); i++) {
    const a = i / 12 * Math.PI * 2 + rnd(-0.2, 0.2), r = R * rnd(0.45, 0.85);
    dustPuff(V(g.x + Math.cos(a) * r, g.y + 0.1, g.z + Math.sin(a) * r), 0.9 * S.p, 1);
  }
  for (let i = 0; i < nq(10, 5); i++) {
    const a = rnd(0, 6.28);
    SOFT.softEmit({ pos: V(g.x, g.y + 0.3, g.z), count: 1, dir: V(Math.cos(a), 0.25, Math.sin(a)), cone: 0.2, speed: [3, 6], colors: [S.c1, S.c2], life: [0.4, 0.7], size: [0.6 * S.p, 1.3 * S.p], drag: 2.5, hot: 0.4, peak: 0.6 });
  }
}
/**
 * LUẬT HẠNG NẶNG (3d-fx-tier.js, chốt 27/11) — bọc chung:
 *  - Màn tối nhẹ + tên chiêu chữ to (tiếng Anh + tên Việt nhỏ) do intro()/banner() của từng chiêu làm.
 *  - Trúng đòn chính: địch bị đẩy lùi ~1,3 m rồi bước về; vùng ảnh hưởng nửa sân.
 *  - Sau khi chiêu xong: HIỆU ỨNG BÁM NGƯỜI theo hệ ~2,6 giây (chỉ để nhìn, không trừ máu) — trận vẫn chạy tiếp.
 */
function heavyRule(type, fn) {
  return async ctx => {
    let push = null, S0 = null;
    ctx.tierPush = S => {
      if (S.missed || push) return;
      S0 = S;
      heavyArea(S);
      push = pushBack(S.T, S.dir, TF.push * Math.min(1.3, S.p), TF.pushHold);
    };
    await fn(ctx);
    if (push) await push;
    if (S0) applyStatus(type, S0.T, TF.status, Math.min(1.3, S0.p));
  };
}

// ───────────────────────── Đăng ký ─────────────────────────
/** Danh sách chiêu nặng (thứ tự 18 hệ) — dùng cho trang xem thử */
export const HEAVY_SKILLS = [
  ['normal', 'Siêu Phá Hoại', 'Thường', normalHeavy],
  ['fire', 'Đại Hỏa Tinh', 'Lửa', FIRE_IMPL.heavy],   // bản làm lại (3d-skill-fire-new.js)
  ['water', 'Vòi Rồng Nước', 'Nước', waterHeavy],
  ['electric', 'Lôi Đình', 'Điện', electricHeavy],
  ['grass', 'Tia Mặt Trời', 'Cỏ', grassHeavy],
  ['ice', 'Bão Tuyết', 'Băng', iceHeavy],
  ['fighting', 'Đấm Hội Tâm', 'Giác Đấu', fightingHeavy],
  ['poison', 'Sóng Bùn', 'Độc', poisonHeavy],
  ['ground', 'Động Đất', 'Đất', groundHeavy],
  ['flying', 'Chim Thần', 'Bay', flyingHeavy],
  ['psychic', 'Niệm Lực Thiên Thạch', 'Siêu Linh', psychicHeavy],
  ['bug', 'Sừng Khoan', 'Bọ', bugHeavy],
  ['rock', 'Rừng Đá Nhọn', 'Đá', rockHeavy],
  ['ghost', 'Bóng Ma Trỗi Dậy', 'Ma', ghostHeavy],
  ['dragon', 'Thiên Long Giáng', 'Rồng', dragonHeavy],
  ['dark', 'Hố Đen', 'Bóng Tối', darkHeavy],
  ['steel', 'Mưa Kiếm Thép', 'Thép', steelHeavy],
  ['fairy', 'Cầu Vồng Tiên', 'Tiên', fairyHeavy],
].map(([type, name, vn, fn]) => {
  const id = type + '_heavy';
  // Lửa (3d-skill-fire-new.js) đã tự làm luật hạng; các hệ khác bọc heavyRule
  registerSkill(id, { name, short: `Hệ ${vn} · nặng`, type, tier: 'heavy', icon: SVGI[type] }, type === 'fire' ? fn : heavyRule(type, fn));
  return { id, type, name, vn };
});
