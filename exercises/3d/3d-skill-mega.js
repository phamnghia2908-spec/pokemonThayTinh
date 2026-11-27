/**
 * 3d-skill-mega.js — GÓI CHIÊU MEGA của 18 hệ (mỗi hệ 1 chiêu).
 * Mở khi đúng 5 câu liên tiếp, mỗi trận 1 lần (luật ở 3d-data-skills.js). Sát thương ×2,2.
 *
 * Mỗi chiêu gồm 2 phần:
 *  1) MÀN TIẾN HOÁ MEGA (~1 giây, dùng chung): màn tối hẳn, camera zoom sát Pokémon, các vòng sáng cầu vồng
 *     quay quanh, biểu tượng Mega xoay trên đầu, cột sáng, Pokémon to lên 1,2 lần, tên chiêu chữ vàng "MEGA · …".
 *     Từ lúc đó tới hết chiêu Pokémon có hào quang màu hệ.
 *  2) CHIÊU CHÍNH (~2,5–3 giây), phủ gần cả sân:
 *
 *  Thường   Đại Bộc Phá        — lao xuyên qua địch như sao chổi, nổ trắng xoá cả sân
 *  Lửa      Mặt Trời Rực Cháy  — mặt trời lửa khổng lồ hình thành trên trời rồi rơi xuống, biển lửa
 *  Nước     Đại Hồng Thuỷ      — bức tường sóng thần cao, uốn cong, cuốn qua địch, bọt tung khắp nơi
 *  Điện     Thiên Lôi Vạn Tia  — mây phủ kín sân, mưa sét khắp nơi, rồi nhập thành 1 cột điện lớn
 *  Cỏ       Rừng Thần Trỗi Dậy — cây thần mọc lên, rễ quấn địch, hoa nở bung rồi bão cánh hoa
 *  Băng     Kỷ Băng Hà         — băng lan khắp sân, các hàng gai băng, núi băng nhốt địch rồi vỡ vụn
 *  Giác Đấu Bách Liên Quyền    — mưa nắm đấm liên hoàn, kết bằng 1 cú đấm khổng lồ
 *  Độc      Mưa Axit           — mây tím phủ sân, mưa độc trút xuống, vũng độc sủi bọt
 *  Đất      Đại Địa Chấn       — nhảy dậm, mặt đất tách đôi có dung nham, cột đá khổng lồ hất tung
 *  Bay      Bão Thần Phong     — 3 vòi lốc hợp thành 1 siêu lốc cuốn địch lên cao rồi quật xuống
 *  Siêu Linh Vũ Trụ Tâm Linh   — trời hoá bầu sao, con mắt tâm linh mở ra bắn tia
 *  Bọ       Đàn Trùng Vương    — bầy côn trùng ánh sáng bay vây kín địch rồi lao vào
 *  Đá       Thiên Thạch Khổng Lồ — thiên thạch rực lửa rơi trúng, hố va chạm, sóng đá toả ra
 *  Ma       Cổng U Linh        — cánh cổng tím mở ra, đoàn bóng ma bay xuyên qua địch
 *  Rồng     Long Vương Hống    — rồng ánh sáng khổng lồ lượn quanh sân, gầm rồi lao xuống
 *  Bóng Tối Đêm Vĩnh Hằng      — cả màn hình tối đen, chỉ còn đôi mắt đỏ, nhát chém xé màn đêm
 *  Thép     Pháo Đài Thép      — các mảnh thép ráp thành đại bác sau lưng, nạp đạn, bắn
 *  Tiên     Phép Màu Thiên Thần — đôi cánh thiên thần, vầng hào quang, cột sáng thiêng, mưa sao
 *
 * Cùng quy ước các gói khác: màu theo hệ, độ to theo ctx.power, xử lý ctx.missed, gọi ctx.onImpact() đúng 1 lần.
 * Máy Nhẹ/Siêu nhẹ (Core.fxK thấp): không zoom camera, màn tiến hoá ngắn hơn, bớt hạt và bớt khối hình.
 *
 * Chỉ cần thả file này vào exercises/3d/ — game tự nhận (danh sách SKILL_FILES ở 3d-data-skills.js).
 */
import { THREE, Core, shake, worldToScreen } from './3d-core.js';
import { Sfx } from './3d-sound.js';
import { registerSkill, emit, tween, wait, glow, shockRing, dust, FXU } from './3d-skill.js';
import { LFX } from './3d-skill-light.js';
import { FIRE_IMPL, bindMega } from './3d-skill-fire-new.js';
import { MFX } from './3d-skill-medium.js';

const { ease, canvasTex, bolt, stripeTex } = FXU;
const TX = FXU.textures();
const { V, C, WHITE, UP, rnd, clamp01, tone, noise, add, kill, keep, planeGeo, addMat, plainMat, crystalMat, rockMat,
  spr, stretch, bez, frame, setup, mouth, aim, hit, chip, missFx, groundAt, speedLines, burstLines, rockGeo, debris, dashIn, dashBack, tex, leafMat, SVGI } = LFX;
const { nq, sphGeo, coneGeo, tcyl, groundDisc, lift } = MFX;

const low = () => (Core.fxK ?? 1) < 0.6;
const RAINBOW = ['#ff4d6d', '#ff9b2e', '#ffe14d', '#4be37a', '#4dbbff', '#a06bff'].map(c => C(c));
const hsl = (h, s = 1, l = 0.6) => new THREE.Color().setHSL(((h % 1) + 1) % 1, s, l);

// ───────────────────────── Lớp phủ màn hình (DOM) ─────────────────────────
let cssOn = false;
function css() {
  if (cssOn) return; cssOn = true;
  const st = document.createElement('style');
  st.textContent = `
.mg-dim { position: fixed; inset: 0; z-index: 38; pointer-events: none; opacity: 0; transition: opacity .3s;
  background: radial-gradient(ellipse at center, rgba(8,4,24,.25) 0%, rgba(4,2,14,.78) 70%); }
.mg-dim.on { opacity: 1; }
.mg-name { position: fixed; left: 50%; top: 24%; z-index: 46; pointer-events: none; white-space: nowrap; text-align: center;
  transform: translate(-50%, -50%) scale(.5); opacity: 0; transition: transform .35s cubic-bezier(.2,1.6,.4,1), opacity .25s; }
.mg-name.on { opacity: 1; transform: translate(-50%, -50%) scale(1); }
.mg-name b { display: block; font: 900 clamp(15px, 4vw, 22px)/1 system-ui, sans-serif; letter-spacing: .42em; margin-left: .42em;
  background: linear-gradient(90deg,#ff4d6d,#ff9b2e,#ffe14d,#4be37a,#4dbbff,#a06bff); -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 0 6px rgba(255,255,255,.6)); }
.mg-name span { display: block; margin-top: 6px; font: 900 clamp(28px, 8vw, 54px)/1.05 system-ui, sans-serif;
  background: linear-gradient(180deg,#fffbe0 0%,#ffe066 45%,#ffb020 100%); -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 0 2px var(--c)) drop-shadow(0 0 14px var(--c)) drop-shadow(0 4px 6px rgba(0,0,0,.6)); }
.mg-flash { position: fixed; inset: 0; z-index: 47; pointer-events: none; opacity: 0; }
.mg-night { position: fixed; inset: 0; z-index: 45; pointer-events: none; background: #000; opacity: 0; transition: opacity .35s; }
.mg-night.on { opacity: .93; }
.mg-eye { position: fixed; z-index: 46; width: 46px; height: 18px; margin: -9px 0 0 -23px; pointer-events: none; opacity: 0;
  border-radius: 50% 50% 50% 50% / 100% 100% 30% 30%; background: radial-gradient(ellipse at 50% 60%, #fff 0 12%, #ff2a2a 28%, #b00000 60%, transparent 72%);
  box-shadow: 0 0 18px 6px rgba(255,30,30,.75); transition: opacity .2s, transform .2s; transform: scaleY(.1); }
.mg-eye.on { opacity: 1; transform: scaleY(1); }
.mg-cut { position: fixed; z-index: 48; left: -20%; width: 140%; height: 10px; pointer-events: none; transform-origin: 0 50%;
  background: linear-gradient(90deg, transparent, #fff 20%, #fff 80%, transparent); box-shadow: 0 0 30px 10px var(--c); }
@media (prefers-reduced-motion: reduce) { .mg-name { transition: opacity .2s; transform: translate(-50%, -50%); } }`;
  document.head.appendChild(st);
}
function el(cls, parent = document.body) { const d = document.createElement('div'); d.className = cls; parent.appendChild(d); return d; }
/** Chớp trắng/màu toàn màn hình */
function screenFlash(color = '#fff', peak = 0.85, dur = 0.35) {
  css();
  const f = el('mg-flash'); f.style.background = color;
  const t0 = performance.now();
  const step = () => {
    const k = (performance.now() - t0) / (dur * 1000);
    f.style.opacity = String(peak * (k < 0.15 ? k / 0.15 : Math.max(0, 1 - (k - 0.15) / 0.85)));
    if (k < 1) requestAnimationFrame(step); else f.remove();
  };
  requestAnimationFrame(step);
}

// ───────────────────────── Texture riêng ─────────────────────────
const MT = {};
const MK = {
  // Biểu tượng tiến hoá: vòng cầu vồng + hạt nhân 3 cánh xoắn
  emblem: () => canvasTex(256, (g, s) => {
    const c = s / 2;
    g.lineWidth = s * 0.05;
    for (let i = 0; i < 6; i++) {
      g.strokeStyle = '#' + RAINBOW[i].getHexString();
      g.beginPath(); g.arc(c, c, s * 0.4, i / 6 * Math.PI * 2, (i + 1) / 6 * Math.PI * 2 + 0.02); g.stroke();
    }
    g.translate(c, c);
    g.shadowColor = '#fff'; g.shadowBlur = 12;
    for (let i = 0; i < 3; i++) {
      g.save(); g.rotate(i / 3 * Math.PI * 2);
      const gr = g.createLinearGradient(0, 0, 0, -s * 0.32);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#' + RAINBOW[i * 2].getHexString());
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(0, 0);
      g.bezierCurveTo(s * 0.16, -s * 0.06, s * 0.12, -s * 0.26, 0, -s * 0.32);
      g.bezierCurveTo(-s * 0.02, -s * 0.2, -s * 0.08, -s * 0.08, 0, 0);
      g.fill(); g.restore();
    }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, s * 0.06, 0, Math.PI * 2); g.fill();
  }),
  fist: () => canvasTex(256, (g, s) => {
    g.translate(s / 2, s / 2);
    g.shadowColor = '#fff'; g.shadowBlur = 20; g.fillStyle = '#fff';
    const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fill(); };
    rr(-s * 0.3, -s * 0.22, s * 0.56, s * 0.5, s * 0.12);
    rr(-s * 0.38, -s * 0.05, s * 0.16, s * 0.3, s * 0.07);
    g.shadowBlur = 0; g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 4;
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(-s * 0.3 + i * s * 0.14, -s * 0.22); g.lineTo(-s * 0.3 + i * s * 0.14, -s * 0.02); g.stroke(); }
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
  // Con mắt tâm linh: tròng hồng tím, đồng tử, mi sáng
  eye: () => canvasTex(256, (g, s) => {
    const c = s / 2;
    g.save(); g.beginPath();
    g.moveTo(s * 0.04, c); g.quadraticCurveTo(c, s * 0.12, s * 0.96, c); g.quadraticCurveTo(c, s * 0.88, s * 0.04, c); g.closePath();
    g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 16; g.fill(); g.clip();
    const ir = g.createRadialGradient(c, c, 0, c, c, s * 0.26);
    ir.addColorStop(0, '#fff'); ir.addColorStop(0.25, '#ff7ad9'); ir.addColorStop(0.7, '#a34bff'); ir.addColorStop(1, '#3a0c6e');
    g.fillStyle = ir; g.beginPath(); g.arc(c, c, s * 0.26, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#12021f'; g.beginPath(); g.ellipse(c, c, s * 0.05, s * 0.15, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(c - s * 0.08, c - s * 0.08, s * 0.035, 0, Math.PI * 2); g.fill();
    g.restore();
    g.strokeStyle = '#fff'; g.lineWidth = 5; g.shadowColor = '#fff'; g.shadowBlur = 10;
    g.beginPath(); g.moveTo(s * 0.04, c); g.quadraticCurveTo(c, s * 0.12, s * 0.96, c); g.stroke();
  }),
  // Côn trùng ánh sáng: thân + 2 cặp cánh
  bug: () => canvasTex(64, (g, s) => {
    const c = s / 2;
    g.fillStyle = 'rgba(255,255,255,.55)';
    [[-1, -0.2], [1, -0.2], [-0.8, 0.25], [0.8, 0.25]].forEach(([x, y]) => { g.beginPath(); g.ellipse(c + x * s * 0.2, c + y * s * 0.3, s * 0.2, s * 0.1, x * 0.6, 0, Math.PI * 2); g.fill(); });
    const gr = g.createRadialGradient(c, c, 0, c, c, s * 0.2);
    gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(c, c, s * 0.1, s * 0.2, 0, 0, Math.PI * 2); g.fill();
  }),
  // Cánh thiên thần: lớp lông vũ xếp hình quạt
  wing: () => canvasTex(256, (g, s) => {
    g.translate(s * 0.08, s * 0.62);
    g.shadowColor = '#fff'; g.shadowBlur = 10;
    for (let i = 0; i < 9; i++) {
      const a = -0.15 - i * 0.14, L = s * (0.86 - i * 0.055);
      g.save(); g.rotate(a);
      const gr = g.createLinearGradient(0, 0, L, 0);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,.35)');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(0, -s * 0.03); g.quadraticCurveTo(L * 0.6, -s * 0.07, L, 0); g.quadraticCurveTo(L * 0.6, s * 0.05, 0, s * 0.03); g.fill();
      g.restore();
    }
  }),
  // Đầu rồng ánh sáng (nhìn nghiêng): mõm dài, sừng, mắt
  dhead: () => canvasTex(256, (g, s) => {
    g.translate(s / 2, s / 2);
    g.shadowColor = '#fff'; g.shadowBlur = 16; g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(-s * 0.3, -s * 0.05);
    g.quadraticCurveTo(-s * 0.1, -s * 0.22, s * 0.18, -s * 0.12);
    g.lineTo(s * 0.44, -s * 0.06); g.lineTo(s * 0.4, s * 0.02); g.lineTo(s * 0.12, s * 0.04);
    g.lineTo(s * 0.38, s * 0.12); g.lineTo(s * 0.1, s * 0.16);
    g.quadraticCurveTo(-s * 0.15, s * 0.2, -s * 0.3, s * 0.08);
    g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-s * 0.12, -s * 0.14); g.quadraticCurveTo(-s * 0.3, -s * 0.36, -s * 0.44, -s * 0.34); g.quadraticCurveTo(-s * 0.26, -s * 0.24, -s * 0.2, -s * 0.1); g.fill();
    g.beginPath(); g.moveTo(-s * 0.02, -s * 0.16); g.quadraticCurveTo(-s * 0.14, -s * 0.4, -s * 0.28, -s * 0.44); g.quadraticCurveTo(-s * 0.08, -s * 0.3, -s * 0.06, -s * 0.12); g.fill();
    g.shadowBlur = 0; g.fillStyle = '#ffdd33'; g.beginPath(); g.ellipse(s * 0.06, -s * 0.06, s * 0.04, s * 0.02, -0.2, 0, Math.PI * 2); g.fill();
  }),
  crack: () => canvasTex(256, (g, s) => {
    g.translate(s / 2, s / 2);
    g.strokeStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 10; g.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      let a = i / 8 * Math.PI * 2 + rnd(-0.3, 0.3), x = 0, y = 0;
      g.beginPath(); g.moveTo(0, 0);
      for (let j = 0; j < 5; j++) { a += rnd(-0.5, 0.5); const L = s * rnd(0.06, 0.1); x += Math.cos(a) * L; y += Math.sin(a) * L; g.lineTo(x, y); }
      g.lineWidth = 5; g.stroke();
    }
  }),
};
const mt = n => MT[n] || (MT[n] = MK[n]());

// ───────────────────────── Màn tiến hoá Mega (dùng chung) ─────────────────────────
/**
 * Chạy màn tiến hoá, trả về M = { end(), aura } — gọi M.end() khi chiêu xong (đã tự gọi trong wrapper).
 * Camera: zoom vào Pokémon trong lúc tiến hoá, trả về góc trận đấu ngay trước khi ra chiêu chính.
 */
async function megaIntro(S, name) {
  css();
  const { A, p, c1, c2 } = S;
  const lite = low();
  const dur = lite ? 0.6 : 1.05;
  // lớp tối + tên chiêu
  const dim = el('mg-dim'), nm = el('mg-name');
  nm.style.setProperty('--c', '#' + c1.getHexString());
  nm.innerHTML = `<b>MEGA</b><span>${name}</span>`;
  requestAnimationFrame(() => { dim.classList.add('on'); nm.classList.add('on'); });
  // camera zoom vào Pokémon
  const CAM = Core.CAM;
  const saved = CAM ? { yaw: CAM.yawGoal, pitch: CAM.pitchGoal, dist: CAM.distGoal, lookY: CAM.lookYGoal, focus: CAM.focus.clone() } : null;
  if (CAM && !lite) {
    CAM.focus.copy(A.group.position);
    CAM.distGoal = THREE.MathUtils.clamp(A.height * 4.5 + 6, 8, Math.max(9, saved.dist * 0.7));
    CAM.pitchGoal = Math.max(THREE.MathUtils.degToRad(10), saved.pitch * 0.6);
    CAM.lookYGoal = A.height * 0.55;
  }
  const restoreCam = () => {
    if (!saved) return;
    CAM.yawGoal = saved.yaw; CAM.pitchGoal = saved.pitch; CAM.distGoal = saved.dist; CAM.lookYGoal = saved.lookY; CAM.focus.copy(saved.focus);
  };
  // âm thanh tiến hoá: hợp âm đi lên + tiếng rền
  [262, 330, 392, 523, 659, 784].forEach((f, i) => tone({ type: 'triangle', f0: f, f1: f * 1.01, dur: 0.5, vol: 0.035, delay: i * dur / 7 }));
  tone({ type: 'sawtooth', f0: 55, f1: 110, dur: dur + 0.2, vol: 0.06 });
  noise({ dur: dur, vol: 0.06, f0: 300, f1: 3000, q: 1.2 });
  Sfx.charge(S.type, p, dur);

  const base = V().copy(A.group.position);
  const H = A.height;
  // vòng sáng cầu vồng nằm ngang quay quanh, lên xuống dọc thân
  const rings = RAINBOW.slice(0, lite ? 3 : 6).map((col, i) => {
    const m = add(new THREE.Mesh(planeGeo(), addMat(col, TX.ring, 0.9)), 23);
    m.rotation.x = -Math.PI / 2;
    return { m, ph: i / 6 };
  });
  const emb = spr(mt('emblem'), WHITE, 0.01);
  const pillar = add(new THREE.Mesh(tcyl(), addMat(c1, stripeTex(), 0.0)), 22);
  const core = glow(A.worldCenter(V()), WHITE, 0.1);
  const R = Math.max(0.9, A.width * 0.7);
  await tween(dur, (k, dt) => {
    const e = ease.out(k);
    rings.forEach((r, i) => {
      const t = (k * 1.6 + r.ph) % 1;
      r.m.position.set(base.x, base.y + 0.1 + t * H * 1.3, base.z);
      r.m.scale.setScalar(R * 2.4 * (1 - t * 0.35) * (0.6 + 0.4 * e));
      r.m.rotation.z += dt * (3 + i);
      r.m.material.opacity = 0.9 * Math.sin(t * Math.PI);
    });
    emb.position.set(base.x, base.y + H + 0.9 + Math.sin(k * 6) * 0.08, base.z);
    emb.scale.setScalar(1.4 * p * ease.back(clamp01(k * 1.6)));
    emb.material.rotation = k * 6;
    const ph = 3 + H * 2;
    pillar.position.set(base.x, base.y + ph / 2, base.z);
    pillar.scale.set(R * 0.9 * e, ph, R * 0.9 * e);
    pillar.material.opacity = 0.45 * Math.sin(k * Math.PI);
    stripeTex().offset.y -= dt * 3;
    core.position.copy(A.worldCenter(V()));
    core.scale.setScalar((1.5 + 1.5 * Math.sin(k * Math.PI)) * p);
    A.body.scale.setScalar(1 + 0.2 * ease.back(clamp01((k - 0.45) / 0.55)));
    A.flash([hsl(k * 2).r * 3, hsl(k * 2).g * 3, hsl(k * 2).b * 3], 0.05);
    // hạt cầu vồng xoắn ốc đi lên
    const a = Core.time * 9;
    emit({ pos: V(base.x + Math.cos(a) * R, base.y + rnd(0, H), base.z + Math.sin(a) * R), count: lite ? 1 : 3, speed: [0.8, 1.6], dir: UP, cone: 0.3, colors: RAINBOW, life: [0.5, 0.8], size: [0.25 * p, 0] });
  });
  // bung sáng: hoàn tất tiến hoá
  screenFlash('#ffffff', 0.55, 0.3);
  shockRing(base, c1, 0.4, 3.6 * p, 0.5, true);
  shockRing(base, WHITE, 0.3, 2.4 * p, 0.35, true);
  emit({ pos: A.worldCenter(V()), count: 50, speed: [3, 7], colors: [...RAINBOW, WHITE], life: [0.4, 0.8], size: [0.3 * p, 0], drag: 2 });
  tone({ type: 'square', f0: 1046, f1: 1568, dur: 0.25, vol: 0.05 });
  rings.forEach(r => kill(r.m)); kill(pillar); kill(core);
  tween(0.35, k => { emb.material.opacity = 1 - k; emb.scale.multiplyScalar(1.03); }).then(() => kill(emb));
  // hào quang theo người đến hết chiêu
  const aura = glow(A.worldCenter(V()), c1, 0.1, 0, { opacity: 0.55 });
  const aura2 = glow(A.worldCenter(V()), c2, 0.1, 0, { opacity: 0.35 });
  let alive = true, auraT = 0;
  (async () => {
    while (alive) {
      await tween(0.25, (k, dt) => {
        if (!alive) return;
        auraT += dt;
        const c = A.worldCenter(V());
        aura.position.copy(c); aura2.position.copy(c);
        aura.scale.setScalar(Math.max(A.width, A.height) * 1.9 * (1 + Math.sin(auraT * 9) * 0.07));
        aura2.scale.setScalar(Math.max(A.width, A.height) * 1.3);
        if (Math.random() < (lite ? 0.15 : 0.4)) emit({ pos: V(c.x + rnd(-0.5, 0.5) * A.width, A.group.position.y + 0.1, c.z + rnd(-0.5, 0.5) * A.width), count: 1, speed: [0.8, 1.5], dir: UP, cone: 0.2, colors: [S.c1, S.c2, WHITE], life: [0.4, 0.7], size: [0.25 * p, 0] });
      });
    }
  })();
  // trả camera + bỏ lớp tối, giữ tên thêm chút
  restoreCam();
  dim.classList.remove('on');
  setTimeout(() => { nm.classList.remove('on'); }, 500);
  setTimeout(() => { dim.remove(); nm.remove(); }, 900);
  await wait(lite ? 0.1 : 0.3);
  let ended = false;
  return {
    end() {
      if (ended) return; ended = true;
      alive = false;
      restoreCam();
      tween(0.35, k => { A.body.scale.setScalar(1.2 - 0.2 * ease.inOut(k)); aura.material.opacity = 0.55 * (1 - k); aura2.material.opacity = 0.35 * (1 - k); })
        .then(() => { A.body.scale.setScalar(1); kill(aura); kill(aura2); });
    },
  };
}

/** Nổ lớn của chiêu mega (gọi onImpact đúng 1 lần qua hit) */
function megaBoom(S, at, { k = 1.5, kb = 1, tint = 'white', ring = 6, flash = '#ffffff' } = {}) {
  if (S.missed) { missFx(S, at); return; }
  hit(S, at, { k, kb, sparks: 70, tint });
  const g = S.T.group.position;
  glow(at, S.c1, 6 * S.p, 0.55, { grow: 1.7 });
  glow(at, WHITE, 3 * S.p, 0.25, { grow: 1.3 });
  shockRing(g, S.c1, 0.5, ring * S.p, 0.75, true);
  shockRing(g, WHITE, 0.4, ring * 0.65 * S.p, 0.5, true);
  shockRing(g, S.c2, 0.3, ring * 0.4 * S.p, 0.35, true);
  emit({ pos: at, count: 60, speed: [4, 10], colors: [S.c1, S.c2, WHITE], life: [0.4, 0.9], size: [0.4 * S.p, 0], drag: 2 });
  burstLines(at, S.c1, S.p * 1.8, nq(14, 6), 3);
  screenFlash(flash, 0.6, 0.35);
  noise({ dur: 0.9, vol: 0.22, f0: 1400, f1: 60, q: 0.5 });
  tone({ type: 'square', f0: 120, f1: 30, dur: 0.7, vol: 0.1 });
  tone({ type: 'sawtooth', f0: 60, f1: 25, dur: 0.9, vol: 0.07 });
  shake(0.6 * S.p, 0.6);
}

/** Bọc 1 chiêu: setup → màn tiến hoá → chiêu chính → kết thúc (luôn trả camera/kích thước dù có lỗi) */
function mega(name, body) {
  return async ctx => {
    const S = setup(ctx);
    const M = await megaIntro(S, name);
    try { await body(S, M); }
    finally { M.end(); S.A.setOpacity(1); S.T.body.position.y = 0; }
    await wait(0.35);
  };
}

/** Chọn bên (±1 theo trục side) sao cho điểm đặt gần giữa màn hình hơn */
function screenSide(base, side, dist) {
  const a = worldToScreen(V().copy(base).addScaledVector(side, dist)), b = worldToScreen(V().copy(base).addScaledVector(side, -dist));
  return Math.abs(a.x - Core.W / 2) <= Math.abs(b.x - Core.W / 2) ? 1 : -1;
}
/** Cụm mây che trời (dùng cho Điện, Độc) */
function cloudLayer(center, radius, y, colors, n) {
  const list = [];
  for (let i = 0; i < n; i++) {
    const c = spr(tex('smoke'), C(colors[i % colors.length]), 0.01, { add: false, opacity: 0.95, rot: rnd(0, 6) });
    const a = rnd(0, 6.28), r = Math.sqrt(Math.random()) * radius;
    list.push({ c, off: V(Math.cos(a) * r, rnd(-0.4, 0.5), Math.sin(a) * r), sz: rnd(2.2, 3.4) });
  }
  return {
    list,
    set(k, op = 0.95) { list.forEach(x => { x.c.position.set(center.x + x.off.x, y + x.off.y, center.z + x.off.z); x.c.scale.setScalar(x.sz * k); x.c.material.opacity = op; x.c.material.rotation += 0.003; }); },
    tint(col) { list.forEach(x => x.c.material.color.set(col)); },
    kill() { list.forEach(x => kill(x.c)); },
  };
}

// ════════════════════════════ 18 CHIÊU MEGA ════════════════════════════

// 1) THƯỜNG — Đại Bộc Phá: lao xuyên qua địch như sao chổi
const normalMega = mega('Đại Bộc Phá', async S => {
  const { A, T, p, c1, c2, dir, side, missed } = S;
  // gồng người, khí trắng xoáy
  tone({ type: 'sawtooth', f0: 90, f1: 220, dur: 0.5, vol: 0.06 });
  await tween(0.45, k => {
    A.squash.set(1 + 0.25 * ease.out(k), 1 - 0.2 * ease.out(k));
    A.body.position.copy(dir).multiplyScalar(-0.5 * ease.out(k));
    const c = A.worldCenter(V()), a = Core.time * 16;
    emit({ pos: V(c.x + Math.cos(a), c.y, c.z + Math.sin(a)), count: 3, colors: [WHITE, c1], life: [0.25, 0.25], size: [0.35 * p, 0.05], toward: c });
  });
  // lao xuyên: đi qua chỗ địch rồi vượt ra sau
  const reach = V().subVectors(T.group.position, A.group.position); reach.y = 0;
  const L = reach.length();
  const over = L + 2.8;
  const head = glow(A.worldCenter(V()), WHITE, 2.4 * p), head2 = glow(A.worldCenter(V()), c1, 3.6 * p);
  const cone = add(new THREE.Mesh(new THREE.ConeGeometry(1, 1, 16, 1, true), addMat(c1, stripeTex(), 0.7)), 22);
  Sfx.whoosh(p * 1.6, 0.4);
  noise({ dur: 0.45, vol: 0.18, f0: 5000, f1: 800, q: 0.6 });
  const start = A.body.position.clone();
  let passed = false;
  const prev = A.worldCenter(V());
  await tween(0.42, (k, dt) => {
    const d = ease.in(k) * over;
    A.body.position.copy(start).addScaledVector(dir, d + 0.5 * k);
    if (missed) A.body.position.addScaledVector(side, 1.2 * k);
    A.body.position.y = Math.sin(k * Math.PI) * 0.4;
    A.squash.set(0.75, 1.2);
    const c = A.worldCenter(V());
    head.position.copy(c).addScaledVector(dir, 0.4); head2.position.copy(head.position);
    // nón sáng mũi tàu
    cone.position.copy(c).addScaledVector(dir, 0.2);
    cone.quaternion.setFromUnitVectors(UP, V().copy(dir).negate());
    cone.scale.set(0.9 * p, 2.2 * p, 0.9 * p);
    stripeTex().offset.y -= dt * 6;
    speedLines(prev, c, c1, p * 1.3, 4); prev.copy(c);
    emit({ pos: c, count: 6, speed: [0.5, 1.5], colors: [WHITE, c1, c2], life: [0.3, 0.6], size: [0.6 * p, 0], spread: 0.5 });
    if (!passed && d >= L - 0.3) { passed = true; megaBoom(S, missed ? aim(S) : T.worldCenter(V()), { k: 1.6, kb: 1.4 }); }
  });
  if (!passed) megaBoom(S, aim(S));
  kill(head); kill(head2); kill(cone);
  // trắng xoá: nhiều vòng nổ nối tiếp
  const g = T.group.position.clone();
  for (let i = 0; i < 3; i++) setTimeout(() => { glow(V(g.x + rnd(-1, 1), g.y + rnd(0.5, 1.5), g.z + rnd(-1, 1)), WHITE, 3 * p, 0.3, { grow: 1.8 }); dust(g, 10); }, 120 + i * 130);
  debris(V(g.x, g.y + 0.2, g.z), g.y, rockMat(C('#9a8a70')), nq(12, 5), 0.12, p, [5, 8]);
  await wait(0.5);
  // quay về: nhảy vòng cung
  const from = A.body.position.clone();
  await tween(0.55, k => { A.body.position.lerpVectors(from, V(0, 0, 0), ease.inOut(k)); A.body.position.y = Math.sin(k * Math.PI) * 1.6; A.squash.set(0.95, 1.05); });
  A.body.position.set(0, 0, 0); A.squash.set(1.2, 0.85);
  dust(A.group.position, 10);
});

// 2) LỬA — Mặt Trời Rực Cháy
const fireMega = mega('Mặt Trời Rực Cháy', async S => {
  const { A, T, p, c1, c2, dir, missed } = S;
  const end = aim(S), g = groundAt(S, end);
  const sky = V().lerpVectors(A.group.position, g, 0.3).add(V(0, 7.5, 0));
  // mặt trời: lõi trắng, cầu lửa sọc chảy, quầng, tia loé
  const sun = add(new THREE.Mesh(sphGeo(), addMat(C('#ff8a1f'), stripeTex(), 0.95)), 22);
  const sunIn = add(new THREE.Mesh(sphGeo(), addMat(C('#fff2b0'), null, 0.9)), 23);
  const halo = glow(sky, C('#ffb347'), 0.1), halo2 = glow(sky, c1, 0.1, 0, { opacity: 0.6 });
  const flares = [];
  for (let i = 0; i < nq(10, 5); i++) flares.push({ m: add(new THREE.Mesh(tcyl(), addMat(i % 2 ? c2 : C('#ffe28a'), null, 0.7)), 21), a: i / 10 * Math.PI * 2, L: rnd(1.4, 2.4), ph: rnd(0, 6) });
  // các dòng lửa từ người đánh bay lên nuôi mặt trời
  A.flash([3, 1.6, 0.6], 1);
  tone({ type: 'sawtooth', f0: 70, f1: 140, dur: 1.0, vol: 0.06 });
  noise({ dur: 1.0, vol: 0.12, f0: 600, f1: 1200, q: 0.5 });
  const R = 1.35 * p;
  await tween(0.95, (k, dt) => {
    const e = ease.out(k), r = R * e;
    sun.position.copy(sky); sunIn.position.copy(sky);
    sun.scale.setScalar(r); sunIn.scale.setScalar(r * 0.72);
    sun.rotation.y += dt * 1.5;
    stripeTex().offset.y -= dt * 0.8;
    halo.scale.setScalar(r * 4.2 * (1 + Math.sin(Core.time * 7) * 0.05)); halo2.scale.setScalar(r * 6);
    // tia lửa loé quanh viền (cam, vàng) theo hướng nhìn của camera
    const cam = Core.camera.position, toCam = V().subVectors(cam, sky).normalize();
    const { s: sd, u } = frame(toCam);
    flares.forEach(f => {
      const a = f.a + Core.time * 0.6, L = f.L * (0.8 + 0.2 * Math.sin(Core.time * 5 + f.ph));
      const dirF = V().addScaledVector(sd, Math.cos(a)).addScaledVector(u, Math.sin(a));
      stretch(f.m, V().copy(sky).addScaledVector(dirF, r * 0.9), V().copy(sky).addScaledVector(dirF, r * (1 + L)), 0.07 * p * e);
    });
    const src = A.worldCenter(V());
    emit({ pos: src, count: 3, speed: [6, 9], dir: V().subVectors(sky, src).normalize(), cone: 0.15, colors: [c1, c2, C('#ffe28a')], life: [0.6, 0.8], size: [0.5 * p, 0.2] });
  });
  // rơi xuống
  Sfx.whoosh(p * 1.6, 0.6);
  tone({ type: 'sawtooth', f0: 400, f1: 80, dur: 0.6, vol: 0.06 });
  const shadow = groundDisc(g, C('#000'), 0.1, { opacity: 0 });
  await tween(0.55, (k, dt) => {
    const pos = V().lerpVectors(sky, V(end.x, end.y + 0.3, end.z), ease.in(k));
    sun.position.copy(pos); sunIn.position.copy(pos); halo.position.copy(pos); halo2.position.copy(pos);
    flares.forEach(f => f.m.visible = false);
    shadow.scale.setScalar(R * (1 + k)); shadow.material.opacity = 0.45 * k;
    emit({ pos, count: 8, speed: [1, 3], dir: UP, cone: 0.6, colors: [c1, c2, C('#ffe28a')], life: [0.3, 0.6], size: [1 * p, 0], spread: R * 0.6 });
  });
  [sun, sunIn, halo, halo2, shadow].forEach(kill); flares.forEach(f => kill(f.m));
  megaBoom(S, end, { k: 1.6, kb: 0.8, tint: [3.2, 1.5, 0.5], flash: '#ffd08a' });
  if (!missed) T.flash([3, 1.2, 0.4], 1.2);
  // biển lửa: đất cháy đỏ + hàng chục ngọn lửa + cột lửa vòng ngoài
  const sea = groundDisc(g, C('#ff5a14'), 0.1, { add: true, opacity: 0.75 });
  const scorch = groundDisc(g, C('#1c0e06'), 0.1, { opacity: 0.7 });
  const n = nq(8, 4), pill = [];
  for (let i = 0; i < n; i++) pill.push({ m: add(new THREE.Mesh(tcyl(), addMat(i % 2 ? c1 : c2, stripeTex(), 0.8)), 22), a: i / n * Math.PI * 2, d: rnd(0, 0.25) });
  await tween(1.2, (k, dt) => {
    const e = ease.out(Math.min(1, k * 2.5)), f = k > 0.7 ? (1 - k) / 0.3 : 1, RR = 3.6 * p * e;
    sea.scale.setScalar(RR); sea.material.opacity = 0.75 * f * (0.85 + 0.15 * Math.sin(Core.time * 20));
    scorch.scale.setScalar(RR * 0.9);
    pill.forEach(pl => {
      const h = 2.4 * p * ease.out(clamp01(k * 3 - pl.d * 3)) * f;
      const x = g.x + Math.cos(pl.a) * RR * 0.85, z = g.z + Math.sin(pl.a) * RR * 0.85;
      pl.m.position.set(x, g.y + h / 2, z); pl.m.scale.set(0.35 * p, Math.max(0.01, h), 0.35 * p);
    });
    stripeTex().offset.y -= dt * 2;
    for (let i = 0; i < 3; i++) {
      const a = rnd(0, 6.28), r = Math.sqrt(Math.random()) * RR;
      emit({ pos: V(g.x + Math.cos(a) * r, g.y + 0.1, g.z + Math.sin(a) * r), count: 1, speed: [1, 2.5], dir: UP, cone: 0.3, colors: [c1, c2, C('#ffe28a')], life: [0.3, 0.6], size: [0.6 * p, 0] });
    }
  });
  [sea].forEach(kill); pill.forEach(pl => kill(pl.m));
  tween(0.6, k => scorch.material.opacity = 0.7 * (1 - k)).then(() => kill(scorch));
});

// 3) NƯỚC — Đại Hồng Thuỷ: bức tường sóng uốn cong cuốn qua
function waveGeo(w, h, curl) {
  const g = new THREE.PlaneGeometry(w, h, 24, 12);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i) + h / 2, t = y / h;
    pos.setY(i, y - curl * 0.3 * t * t * t);
    pos.setZ(i, curl * t * t + Math.sin(x * 1.3) * 0.15 * t);
  }
  g.computeVertexNormals();
  return g;
}
const waterMega = mega('Đại Hồng Thuỷ', async S => {
  const { A, T, p, c1, c2, dir, side, missed } = S;
  const home = V().copy(A.group.position), end = aim(S), g = groundAt(S, end);
  const L = V(home.x, 0, home.z).distanceTo(V(g.x, 0, g.z));
  // nước dâng quanh người đánh
  tone({ type: 'sine', f0: 110, f1: 70, dur: 0.6, vol: 0.07 });
  for (let i = 0; i < 3; i++) setTimeout(() => shockRing(home, i ? c2 : c1, 0.3, 2.6 * p, 0.5, true), i * 120);
  await tween(0.4, () => emit({ pos: V(home.x + rnd(-1, 1), home.y + 0.1, home.z + rnd(-1, 1)), count: 3, speed: [2, 4], dir: UP, cone: 0.3, colors: [c1, c2, WHITE], life: [0.4, 0.6], size: [0.3 * p, 0], gravity: 10 }));
  // bức tường sóng: lớp ngoài sọc trong suốt + lớp trong đậm, cong về phía trước
  const W = 7 * p, Hh = 4 * p;
  const geo = waveGeo(W, Hh, 1.6 * p);
  const outer = add(new THREE.Mesh(geo, addMat(c2, stripeTex(), 0.55)), 22);
  const inner = add(new THREE.Mesh(geo, plainMat(C('#1e5fae'), null, 0.55)), 21);
  const look = V().copy(home).addScaledVector(dir, 10);
  noise({ dur: 1.5, vol: 0.18, f0: 600, f1: 1400, q: 0.4 });
  let hitDone = false;
  const bubbles = [];
  await tween(1.25, (k, dt) => {
    const rise = ease.out(clamp01(k / 0.3)), fall = k > 0.8 ? 1 - (k - 0.8) / 0.2 : 1;
    const d = -1 + ease.inOut(k) * (L + 2.5);
    const pos = V().copy(home).addScaledVector(dir, d);
    [outer, inner].forEach(m => {
      m.position.set(pos.x, home.y, pos.z);
      m.lookAt(V(look.x, home.y, look.z));
      m.scale.set(1, Math.max(0.02, rise * fall), 1);
    });
    inner.position.addScaledVector(dir, -0.15);
    stripeTex().offset.y += dt * 1.5;
    // bọt trắng ở đỉnh sóng
    const top = V().copy(pos).addScaledVector(dir, 1.6 * p * rise).add(V(0, Hh * rise * fall * 0.92, 0));
    for (let i = 0; i < 3; i++) emit({ pos: V().copy(top).addScaledVector(side, rnd(-W / 2, W / 2)), count: 1, speed: [1, 3], dir: V().copy(dir).add(V(0, 0.6, 0)).normalize(), cone: 0.5, colors: [WHITE, c2], life: [0.4, 0.7], size: [0.35 * p, 0], gravity: 8 });
    // chân sóng tung nước
    emit({ pos: V().copy(pos).addScaledVector(side, rnd(-W / 2, W / 2)).add(V(0, 0.1, 0)), count: 2, speed: [2, 4], dir: V().copy(dir).add(UP).normalize(), cone: 0.5, colors: [c1, c2, WHITE], life: [0.3, 0.5], size: [0.3 * p, 0], gravity: 10 });
    if (!hitDone && d >= L - 0.5) {
      hitDone = true;
      megaBoom(S, end, { k: 1.6, kb: 1.2, tint: [1.4, 2.2, 3.6], flash: '#bfe6ff' });
      if (!missed) lift(T, kk => Math.sin(kk * Math.PI) * 1.6 * p, 0.55);
    }
  });
  if (!hitDone) megaBoom(S, end);
  kill(outer); kill(inner); geo.dispose();
  // sóng vỡ: mưa nước + mặt nước loang
  const pool = groundDisc(g, c1, 0.1, { add: true, opacity: 0.45 });
  for (let i = 0; i < 4; i++) setTimeout(() => shockRing(g, i % 2 ? c2 : c1, 0.4, (3 + i) * p, 0.7, true), i * 120);
  await tween(0.8, k => {
    pool.scale.setScalar(3.8 * p * ease.out(k)); pool.material.opacity = 0.45 * (1 - k);
    emit({ pos: V(g.x + rnd(-2.5, 2.5) * p, g.y + rnd(2, 3.5), g.z + rnd(-2.5, 2.5) * p), count: 2, speed: [0.2, 0.5], dir: V(0, -1, 0), colors: [c2, WHITE], life: [0.4, 0.6], size: [0.18 * p, 0.1], gravity: 14 });
  });
  kill(pool);
});

// 4) ĐIỆN — Thiên Lôi Vạn Tia
const electricMega = mega('Thiên Lôi Vạn Tia', async S => {
  const { A, T, p, c1, c2, missed } = S;
  const end = aim(S), g = groundAt(S, end);
  const mid = V().lerpVectors(A.group.position, g, 0.5);
  const cy = g.y + 5.2;
  const cl = cloudLayer(mid, 5 * p, cy, ['#2a2d3e', '#3d4156', '#22253a'], nq(16, 8));
  // tia điện chạy quanh người đánh, mây kéo tới
  noise({ dur: 0.8, vol: 0.08, f0: 140, f1: 80, q: 0.5 });
  await tween(0.55, k => {
    cl.set(ease.out(k));
    if (Math.random() < 0.5) { const c = A.worldCenter(V()); bolt(V(c.x + rnd(-0.8, 0.8), c.y + rnd(-0.6, 0.8), c.z + rnd(-0.8, 0.8)), V(c.x + rnd(-0.8, 0.8), c.y + rnd(-0.6, 0.8), c.z + rnd(-0.8, 0.8)), c1, 0.5 * p); }
  });
  // mưa sét khắp sân
  const N = nq(22, 9);
  let chips = 0;
  for (let i = 0; i < N; i++) {
    const near = Math.random() < 0.3;
    const a = rnd(0, 6.28), r = near ? rnd(0, 1.2) * p : rnd(1, 5.5) * p;
    const at = V(mid.x + Math.cos(a) * r, g.y + 0.05, mid.z + Math.sin(a) * r);
    if (near) at.set(g.x + Math.cos(a) * r, g.y + 0.05, g.z + Math.sin(a) * r);
    bolt(V(at.x + rnd(-0.6, 0.6), cy, at.z + rnd(-0.6, 0.6)), at, i % 3 ? c1 : C('#ffffff'), rnd(0.7, 1.3) * p);
    glow(at, c1, 1.4 * p, 0.2, { grow: 1.5 });
    if (!low()) emit({ pos: at, count: 6, speed: [1.5, 3], colors: [c1, WHITE], life: [0.1, 0.25], size: [0.18 * p, 0] });
    if (i % 3 === 0) { cl.tint('#9c98d8'); setTimeout(() => cl.tint('#353950'), 60); noise({ dur: 0.25, vol: 0.12, f0: 5000, f1: 300, q: 0.5 }); }
    if (near && !missed && chips < 4) { chips++; chip(S, end, 0.3); }
    if (i % 4 === 0) shake(0.12, 0.1);
    await wait(1.1 / N);
  }
  // tất cả nhập lại thành 1 cột điện lớn
  const from = V(g.x, cy, g.z), to = missed ? V(g.x, g.y, g.z) : T.worldCenter(V());
  const col = add(new THREE.Mesh(tcyl(), addMat(C('#fff8c0'), null, 1)), 24);
  const col2 = add(new THREE.Mesh(tcyl(), addMat(c1, stripeTex(), 0.7)), 23);
  cl.tint('#e8e4ff');
  for (let j = 0; j < 5; j++) bolt(from, V(to.x + rnd(-0.3, 0.3), g.y, to.z + rnd(-0.3, 0.3)), j % 2 ? c2 : c1, (j ? 1.6 : 3.2) * p);
  megaBoom(S, to, { k: 1.6, kb: 0.4, tint: [3.2, 3.2, 1.2], flash: '#fff6b0' });
  const crack = add(new THREE.Mesh(planeGeo(), addMat(c1, mt('crack'), 1)), 19);
  crack.rotation.x = -Math.PI / 2; crack.position.set(g.x, g.y + 0.05, g.z); crack.scale.setScalar(5.5 * p);
  await tween(0.9, (k, dt) => {
    const f = 1 - ease.in(k);
    stretch(col, from, V(g.x, g.y, g.z), 0.45 * p * f * (0.7 + 0.3 * Math.random()));
    stretch(col2, from, V(g.x, g.y, g.z), 0.9 * p * f);
    stripeTex().offset.y -= dt * 8;
    crack.material.opacity = f * (0.5 + 0.5 * Math.random());
    cl.set(1, 0.95 * (1 - k));
    if (Math.random() < 0.6) { const a = rnd(0, 6.28), r = rnd(0.5, 4) * p; bolt(V(g.x + Math.cos(a) * r * 0.25, g.y + 0.1, g.z + Math.sin(a) * r * 0.25), V(g.x + Math.cos(a) * r, g.y + 0.1, g.z + Math.sin(a) * r), c1, 0.45 * p); }
  });
  kill(col); kill(col2); kill(crack); cl.kill();
});

// 5) CỎ — Rừng Thần Trỗi Dậy
function tubeGrow(pts, r, mat) {
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, r, 6, false);
  const m = add(new THREE.Mesh(geo, mat), 21);
  m.geometry.setDrawRange(0, 0);
  return { m, n: geo.index.count, set(k) { m.geometry.setDrawRange(0, Math.floor(this.n * clamp01(k) / 3) * 3); } };
}
const grassMega = mega('Rừng Thần Trỗi Dậy', async S => {
  const { A, T, p, c1, c2, dir, side, missed } = S;
  const end = aim(S), g = groundAt(S, end);
  const treeAt = V().copy(g).addScaledVector(dir, 2.2 * p + T.width * 0.4).addScaledVector(side, 0.6);
  const bark = keep(new THREE.MeshLambertMaterial({ color: C('#6b4a2b'), flatShading: true }));
  const leafM = keep(new THREE.MeshLambertMaterial({ color: C('#3f9e3a'), emissive: c1, emissiveIntensity: 0.25, flatShading: true }));
  // thân cây khổng lồ mọc lên, đất nứt
  const trunk = add(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.75, 1, 9), bark), 21);
  const crowns = [];
  const cn = nq(7, 4);
  for (let i = 0; i < cn; i++) {
    const a = i / cn * Math.PI * 2;
    crowns.push({ m: add(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), leafM), 21), off: V(Math.cos(a) * 1.3, rnd(-0.3, 0.5), Math.sin(a) * 1.3).multiplyScalar(p), r: rnd(0.9, 1.3) * p });
  }
  crowns.push({ m: add(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), leafM), 21), off: V(0, 0.7 * p, 0), r: 1.5 * p });
  const TH = 4.2 * p;
  noise({ dur: 0.9, vol: 0.14, f0: 200, f1: 600, q: 0.6 });
  tone({ type: 'triangle', f0: 70, f1: 140, dur: 0.9, vol: 0.06 });
  shake(0.15, 0.6);
  await tween(0.8, k => {
    const e = ease.out(k);
    trunk.scale.set(p * (0.6 + 0.4 * e), TH * e, p * (0.6 + 0.4 * e));
    trunk.position.set(treeAt.x, treeAt.y + TH * e / 2, treeAt.z);
    crowns.forEach((c, i) => {
      const ce = ease.back(clamp01((k - 0.35 - i * 0.03) / 0.5));
      c.m.position.set(treeAt.x + c.off.x * ce, treeAt.y + TH * e + c.off.y, treeAt.z + c.off.z * ce);
      c.m.scale.setScalar(Math.max(0.01, c.r * ce));
    });
    if (Math.random() < 0.5) dust(treeAt, 4);
  });
  // rễ trồi lên quấn địch
  const rootM = keep(new THREE.MeshLambertMaterial({ color: C('#7a5532'), flatShading: true }));
  const roots = [];
  const Rr = Math.max(0.6, T.width * 0.5);
  for (let r = 0; r < 3; r++) {
    const pts = [V(treeAt.x, treeAt.y - 0.2, treeAt.z)];
    const a0 = r / 3 * Math.PI * 2;
    pts.push(V().lerpVectors(treeAt, g, 0.5).add(V(Math.cos(a0) * 0.8, 0.3, Math.sin(a0) * 0.8)));
    for (let i = 0; i < 6; i++) { const a = a0 + i / 6 * Math.PI * 2; pts.push(V(g.x + Math.cos(a) * Rr, g.y + 0.2 + i * 0.12 * T.height, g.z + Math.sin(a) * Rr)); }
    roots.push(tubeGrow(pts, 0.1 * p, rootM));
  }
  tone({ type: 'sawtooth', f0: 180, f1: 90, dur: 0.5, vol: 0.05 });
  await tween(0.5, k => roots.forEach(r => r.set(ease.out(k))));
  if (!missed) { chip(S, end, 0.4); T.squash.set(0.85, 1.05); }
  // hoa nở bung trên tán
  const flowers = [];
  for (let i = 0; i < nq(12, 6); i++) {
    const c = crowns[i % crowns.length];
    const f = spr(TX.glow, i % 2 ? C('#ff8fc8') : C('#fff0a8'), 0.01);
    const off = V(rnd(-1, 1), rnd(-0.6, 1), rnd(-1, 1)).normalize().multiplyScalar(c.r);
    f.position.copy(c.m.position).add(off);
    flowers.push({ f, sz: rnd(0.4, 0.7) * p, d: rnd(0, 0.3) });
  }
  [784, 988, 1175, 1568].forEach((f, i) => tone({ type: 'sine', f0: f, f1: f, dur: 0.3, vol: 0.04, delay: i * 0.08 }));
  await tween(0.45, k => flowers.forEach(x => x.f.scale.setScalar(x.sz * ease.back(clamp01((k - x.d) / 0.5)))));
  // bão cánh hoa lao vào địch
  noise({ dur: 0.6, vol: 0.12, f0: 2000, f1: 900, q: 0.8 });
  await tween(0.55, () => {
    for (let i = 0; i < (low() ? 2 : 5); i++) {
      const fl = flowers[(Math.random() * flowers.length) | 0].f.position;
      emit({ pos: fl, count: 1, speed: [6, 9], dir: V().subVectors(end, fl).normalize(), cone: 0.15, colors: [C('#ff8fc8'), C('#ffd1ea'), C('#fff0a8'), c1], life: [0.35, 0.5], size: [0.3 * p, 0.15] });
    }
  });
  megaBoom(S, end, { k: 1.6, kb: 0.5, tint: [2, 3, 1.4], flash: '#e9ffd8' });
  for (let i = 0; i < nq(12, 5); i++) {
    const lf = add(new THREE.Mesh(planeGeo(), leafMat()), 22);
    lf.position.copy(end); lf.scale.setScalar(0.4 * p);
    const v = V(rnd(-3, 3), rnd(2, 5), rnd(-3, 3)), w = V(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8));
    tween(1.1, (k, dt) => { v.y -= 6 * dt; v.multiplyScalar(0.97); lf.position.addScaledVector(v, dt); lf.rotation.x += w.x * dt; lf.rotation.z += w.z * dt; if (k > 0.7) lf.scale.setScalar(0.4 * p * (1 - (k - 0.7) / 0.3)); }).then(() => kill(lf));
  }
  await wait(0.35);
  // cây thu về lòng đất
  roots.forEach(r => tween(0.35, k => r.set(1 - k)).then(() => kill(r.m)));
  flowers.forEach(x => kill(x.f));
  await tween(0.5, k => {
    const e = 1 - ease.in(k);
    trunk.scale.y = Math.max(0.01, TH * e); trunk.position.y = treeAt.y + TH * e / 2;
    crowns.forEach(c => { c.m.scale.setScalar(Math.max(0.01, c.r * e)); c.m.position.y = treeAt.y + TH * e + c.off.y * e; });
    if (Math.random() < 0.4) dust(treeAt, 3);
  });
  kill(trunk); crowns.forEach(c => kill(c.m)); bark.dispose(); leafM.dispose(); rootM.dispose();
});

// 6) BĂNG — Kỷ Băng Hà
const iceMega = mega('Kỷ Băng Hà', async S => {
  const { A, T, p, c1, c2, dir, side, missed } = S;
  const home = V().copy(A.group.position), end = aim(S), g = groundAt(S, end);
  const mid = V().lerpVectors(home, g, 0.5);
  // băng lan khắp sân + tuyết rơi
  const sheet = groundDisc(home, C('#cdefff'), 0.1, { opacity: 0.65 });
  const sheen = groundDisc(home, c2, 0.1, { add: true, opacity: 0.35 });
  tone({ type: 'sine', f0: 1800, f1: 2600, dur: 0.7, vol: 0.04 });
  noise({ dur: 2.2, vol: 0.08, f0: 3000, f1: 5000, q: 0.7 });
  const L = home.distanceTo(g);
  await tween(0.55, k => {
    const r = (L + 3) * ease.out(k);
    sheet.scale.setScalar(r); sheen.scale.setScalar(r * 0.98);
    sheet.position.lerpVectors(home, mid, k * 0.9); sheet.position.y = home.y + 0.04;
    sheen.position.copy(sheet.position); sheen.position.y += 0.01;
    for (let i = 0; i < 3; i++) emit({ pos: V(mid.x + rnd(-6, 6), g.y + rnd(3, 5), mid.z + rnd(-6, 6)), count: 1, speed: [0.4, 0.8], dir: V(rnd(-0.3, 0.3), -1, rnd(-0.3, 0.3)).normalize(), colors: [WHITE, c2], life: [1.2, 1.6], size: [0.12 * p, 0.08] });
  });
  // các hàng gai băng nối tiếp chạy tới địch
  const spikes = [];
  const rows = nq(6, 4);
  for (let r = 0; r < rows; r++) {
    const t = (r + 1) / (rows + 1);
    const c = V().lerpVectors(home, g, t);
    const n = 3 + (r % 2);
    for (let j = 0; j < n; j++) {
      const m = add(new THREE.Mesh(coneGeo(), crystalMat(C('#d8f6ff'), c1)), 21);
      m.position.copy(c).addScaledVector(side, (j - (n - 1) / 2) * 0.7 * p);
      m.rotation.set(rnd(-0.35, 0.35), rnd(0, 6), rnd(-0.35, 0.35));
      spikes.push({ m, t, h: (0.6 + t) * p * rnd(0.8, 1.2), w: 0.22 * p, y: c.y });
    }
  }
  let chipped = 0;
  await tween(0.6, k => spikes.forEach(s => {
    const lt = clamp01((k - s.t * 0.8) / 0.15);
    if (lt > 0 && !s.on) { s.on = true; tone({ type: 'triangle', f0: rnd(1800, 2600), f1: 1200, dur: 0.1, vol: 0.04 }); emit({ pos: s.m.position, count: 4, speed: [1, 2], colors: [WHITE, c2], life: [0.2, 0.4], size: [0.15 * p, 0] }); if (!missed && s.t > 0.7 && chipped < 2) { chipped++; chip(S, end, 0.25); } }
    const e = ease.back(lt);
    s.m.scale.set(s.w, Math.max(0.01, s.h * e), s.w); s.m.position.y = s.y + s.h * e * 0.45;
  }));
  // núi băng nhốt địch
  const c = missed ? V().copy(end) : T.worldCenter(V());
  const berg = add(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), crystalMat(C('#bfefff'), c1)), 24);
  berg.material.opacity = 0.6;
  const bergG = groundAt(S, c);
  const sx = Math.max(0.9, T.width * 0.85) * p, sy = Math.max(1.1, T.height * 0.9) * p;
  const shards = [];
  for (let i = 0; i < nq(6, 3); i++) {
    const a = i / 6 * Math.PI * 2;
    const m = add(new THREE.Mesh(coneGeo(), crystalMat(C('#e6faff'), c1)), 24);
    m.position.set(bergG.x + Math.cos(a) * sx * 0.8, bergG.y, bergG.z + Math.sin(a) * sx * 0.8);
    m.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    shards.push({ m, h: rnd(1.4, 2.2) * sy });
  }
  if (!missed) T.flash([1.6, 2.4, 3.6], 1.4);
  tone({ type: 'triangle', f0: 2400, f1: 900, dur: 0.4, vol: 0.07 });
  noise({ dur: 0.3, vol: 0.12, f0: 6000, f1: 2000, q: 1 });
  await tween(0.35, k => {
    const e = ease.back(k);
    berg.position.copy(c); berg.scale.set(sx * e, sy * e, sx * e); berg.rotation.y = k * 0.8;
    shards.forEach(s => { s.m.scale.set(0.35 * p, s.h * e, 0.35 * p); s.m.position.y = bergG.y + s.h * e * 0.45; });
  });
  // vết nứt sáng lan trên núi băng
  const glints = [];
  await tween(0.45, () => { if (Math.random() < 0.6) { const gl = glow(V().copy(c).add(V(rnd(-1, 1) * sx, rnd(-0.8, 0.8) * sy, rnd(-1, 1) * sx)), WHITE, 0.6 * p, 0.2, { grow: 1.6 }); glints.push(gl); tone({ type: 'square', f0: rnd(3000, 4000), f1: 2000, dur: 0.04, vol: 0.03 }); } });
  // vỡ vụn
  kill(berg); shards.forEach(s => kill(s.m));
  debris(c, bergG.y, crystalMat(C('#dff7ff'), c1), nq(18, 8), 0.2 * p, p, [4, 8]);
  noise({ dur: 0.5, vol: 0.18, f0: 7000, f1: 2000, q: 1 });
  megaBoom(S, c, { k: 1.6, kb: 0.6, tint: [2.2, 3, 3.8], flash: '#e8f8ff' });
  await wait(0.4);
  await tween(0.5, k => {
    spikes.forEach(s => { s.m.scale.y = Math.max(0.01, s.h * (1 - k)); s.m.position.y = s.y + s.h * (1 - k) * 0.45; });
    sheet.material.opacity = 0.65 * (1 - k); sheen.material.opacity = 0.35 * (1 - k);
  });
  spikes.forEach(s => kill(s.m)); kill(sheet); kill(sheen);
});

// 7) GIÁC ĐẤU — Bách Liên Quyền
const fightingMega = mega('Bách Liên Quyền', async S => {
  const { A, T, p, c1, c2, dir, side, missed } = S;
  A.flash([3, 1.8, 0.8], 0.4);
  await dashIn(S, 0.18);
  const at = missed ? aim(S) : T.worldCenter(V());
  const { s: sd, u } = frame(V().subVectors(Core.camera.position, at).normalize());
  // mưa nắm đấm: mỗi cú hiện ở 1 chỗ quanh địch, loé + vòng nhỏ
  const N = nq(14, 7);
  for (let i = 0; i < N; i++) {
    const off = V().addScaledVector(sd, rnd(-0.9, 0.9) * (T.width * 0.7 + 0.4)).addScaledVector(u, rnd(-0.7, 0.8) * (T.height * 0.6 + 0.3));
    const pos = V().copy(at).add(off);
    const f = spr(mt('fist'), i % 2 ? C('#ffb347') : C('#ffe0a0'), 0.01, { rot: rnd(-0.5, 0.5) });
    f.position.copy(pos);
    tween(0.16, k => { f.scale.setScalar(1.1 * p * (0.5 + 0.5 * ease.out(k))); f.material.opacity = 1 - ease.in(k); }).then(() => kill(f));
    glow(pos, c1, 0.9 * p, 0.12, { grow: 1.6 });
    emit({ pos, count: 6, speed: [2, 4], colors: [c1, WHITE, C('#ffd36a')], life: [0.1, 0.25], size: [0.18 * p, 0] });
    A.body.position.addScaledVector(dir, (i % 2 ? 0.08 : -0.08));
    A.squash.set(i % 2 ? 1.15 : 0.9, i % 2 ? 0.9 : 1.1);
    tone({ type: 'square', f0: rnd(160, 240), f1: 70, dur: 0.06, vol: 0.06 });
    noise({ dur: 0.06, vol: 0.08, f0: 2500, f1: 800, q: 0.8 });
    if (!missed && i % 4 === 1) chip(S, at, 0.25);
    if (i % 3 === 0) shake(0.08, 0.06);
    await wait(0.075);
  }
  // lấy đà: rút tay, khí cam tụ
  tone({ type: 'sawtooth', f0: 90, f1: 260, dur: 0.4, vol: 0.06 });
  const base = A.body.position.clone();
  await tween(0.35, k => {
    A.body.position.copy(base).addScaledVector(dir, -0.6 * ease.out(k));
    A.squash.set(1 + 0.2 * k, 1 - 0.15 * k);
    const c = A.worldCenter(V());
    emit({ pos: V(c.x + rnd(-0.6, 0.6), c.y + rnd(-0.5, 0.5), c.z + rnd(-0.6, 0.6)), count: 3, colors: [C('#ff9b2e'), C('#ffd36a')], life: [0.25, 0.25], size: [0.35 * p, 0.05], toward: c });
  });
  // cú đấm khổng lồ
  const big = spr(mt('fist'), C('#ffb347'), 0.01), bigG = spr(TX.glow, C('#ff9b2e'), 0.01);
  big.position.copy(at); bigG.position.copy(at);
  Sfx.whoosh(p * 1.8, 0.2);
  await tween(0.14, k => { A.body.position.copy(base).addScaledVector(dir, 0.3 * k); big.scale.setScalar(5 * p * ease.out(k)); bigG.scale.setScalar(7 * p * ease.out(k)); });
  A.squash.set(1.35, 0.8);
  megaBoom(S, at, { k: 1.7, kb: 1.6, tint: [3.2, 2, 1.2], flash: '#ffe3b8' });
  for (let i = 0; i < 3; i++) {
    const rg = spr(TX.ring, i === 1 ? WHITE : C('#ffb347'), 0.4);
    rg.position.copy(at);
    tween(0.5 + i * 0.1, k => { rg.scale.setScalar((0.5 + (5 + i * 2) * ease.out(k)) * p); rg.material.opacity = 1 - k; }).then(() => kill(rg));
  }
  await tween(0.4, k => { big.scale.setScalar(5 * p * (1 + k * 0.3)); big.material.opacity = 1 - k; bigG.material.opacity = 1 - k; });
  kill(big); kill(bigG);
  await dashBack(S, 0.45);
});

// 8) ĐỘC — Mưa Axit
const poisonMega = mega('Mưa Axit', async S => {
  const { A, T, p, c1, c2, missed } = S;
  const end = aim(S), g = groundAt(S, end);
  // phun khói độc lên trời thành mây tím
  const cy = g.y + 5;
  const mid = V().lerpVectors(A.group.position, g, 0.65);
  const cl = cloudLayer(mid, 3.6 * p, cy, ['#4b1d63', '#6a2a8a', '#3a1450'], nq(14, 7));
  const o = mouth(S, 0.2);
  tone({ type: 'sawtooth', f0: 120, f1: 200, dur: 0.6, vol: 0.05 });
  await tween(0.6, k => {
    cl.set(ease.out(k));
    emit({ pos: o, count: 3, speed: [5, 7], dir: V().subVectors(V(mid.x, cy, mid.z), o).normalize(), cone: 0.25, colors: [c1, C('#7a2f9c')], life: [0.7, 0.9], size: [0.5 * p, 1.2 * p] });
  });
  // mưa độc: vạch rơi + tóe nước + vũng loang nhiều chỗ
  const drops = [];
  for (let i = 0; i < nq(36, 14); i++) drops.push({ m: add(new THREE.Mesh(tcyl(), addMat(i % 3 ? c1 : c2, null, 0.85)), 22), t: Math.random(), x: 0, z: 0 });
  const respawn = d => { const a = rnd(0, 6.28), r = Math.sqrt(Math.random()) * 3.4 * p; d.x = mid.x + Math.cos(a) * r; d.z = mid.z + Math.sin(a) * r; d.t = 0; };
  drops.forEach(d => { respawn(d); d.t = Math.random(); });
  const pools = [];
  for (let i = 0; i < nq(6, 3); i++) {
    const a = rnd(0, 6.28), r = i === 0 ? 0 : rnd(0.8, 3) * p;
    pools.push({ m: groundDisc(V(g.x + Math.cos(a) * r, g.y, g.z + Math.sin(a) * r), C('#5d1a7c'), 0.01, { opacity: 0.85 }), r: (i === 0 ? 1.6 : rnd(0.5, 1)) * p, d: rnd(0, 0.4) });
  }
  noise({ dur: 1.4, vol: 0.12, f0: 5000, f1: 3000, q: 0.4 });
  let chipT = 0;
  await tween(1.3, (k, dt) => {
    drops.forEach(d => {
      d.t += dt * 2.4;
      const y = cy - d.t * (cy - g.y);
      if (y <= g.y) {
        if (Math.random() < 0.5) emit({ pos: V(d.x, g.y + 0.05, d.z), count: 3, speed: [0.8, 1.6], dir: UP, cone: 0.8, colors: [c1, c2], life: [0.15, 0.3], size: [0.1 * p, 0], gravity: 8 });
        respawn(d);
      }
      stretch(d.m, V(d.x, Math.max(g.y, y), d.z), V(d.x, Math.max(g.y, y) + 0.5, d.z), 0.03 * p);
    });
    pools.forEach(pl => pl.m.scale.setScalar(pl.r * ease.out(clamp01((k - pl.d) / 0.5))));
    if (Math.random() < 0.35) {
      const pl = pools[(Math.random() * pools.length) | 0];
      const b = spr(tex('bubble'), c2, 0.01, { add: false });
      b.position.set(pl.m.position.x + rnd(-0.5, 0.5) * pl.r, g.y + 0.1, pl.m.position.z + rnd(-0.5, 0.5) * pl.r);
      const sz = rnd(0.15, 0.32) * p;
      tween(0.35, kk => b.scale.setScalar(sz * ease.out(kk))).then(() => { emit({ pos: b.position, count: 4, speed: [0.5, 1.2], colors: [c1, c2], life: [0.2, 0.35], size: [0.12, 0] }); kill(b); });
      if (Math.random() < 0.4) tone({ type: 'sine', f0: rnd(200, 350), f1: rnd(500, 700), dur: 0.05, vol: 0.03 });
    }
    if (!missed && (chipT += dt) > 0.3) { chipT = 0; chip(S, end, 0.25); T.flash([2, 0.9, 2.6], 0.15); }
  });
  drops.forEach(d => kill(d.m));
  megaBoom(S, end, { k: 1.6, kb: 0.4, tint: [2.2, 1, 2.8], flash: '#e6c8ff' });
  // khói độc nổ bung
  for (let i = 0; i < nq(8, 4); i++) {
    const sm = spr(tex('smoke'), C(i % 2 ? '#7a2f9c' : '#4b1d63'), 0.3, { add: false, opacity: 0.85, rot: rnd(0, 6) });
    const dd = V(rnd(-1, 1), rnd(0, 0.8), rnd(-1, 1)).normalize();
    tween(0.9, k => { sm.position.copy(end).addScaledVector(dd, ease.out(k) * 2.2 * p); sm.scale.setScalar((0.8 + k * 2) * p); sm.material.opacity = 0.85 * (1 - k); }).then(() => kill(sm));
  }
  await tween(0.7, k => { cl.set(1, 0.95 * (1 - k)); pools.forEach(pl => pl.m.material.opacity = 0.85 * (1 - k)); });
  cl.kill(); pools.forEach(pl => kill(pl.m));
});

// 9) ĐẤT — Đại Địa Chấn
const groundMega = mega('Đại Địa Chấn', async S => {
  const { A, T, p, c1, c2, dir, side, missed } = S;
  const home = V().copy(A.group.position), end = aim(S), g = groundAt(S, end);
  // nhảy cao, dậm xuống
  Sfx.whoosh(p, 0.4);
  await tween(0.4, k => { A.body.position.y = Math.sin(k * Math.PI * 0.5) * 2.6; A.squash.set(0.85, 1.15); });
  await tween(0.14, k => { A.body.position.y = 2.6 * (1 - ease.in(k)); });
  A.body.position.y = 0; A.squash.set(1.4, 0.65);
  dust(home, 26); shockRing(home, c1, 0.5, 4 * p, 0.5, true);
  tone({ type: 'square', f0: 70, f1: 25, dur: 0.5, vol: 0.12 });
  shake(0.5, 0.4);
  // mặt đất tách đôi: rãnh tối + dung nham sáng bên dưới, mở rộng dần về phía địch
  const L = V(home.x, 0, home.z).distanceTo(V(g.x, 0, g.z)) + 1.5;
  const midP = V().copy(home).addScaledVector(dir, L / 2);
  const ang = Math.atan2(dir.x, dir.z);
  const mk = (color, isAdd, y, op) => { const m = add(new THREE.Mesh(planeGeo(), isAdd ? addMat(color, null, op) : plainMat(color, null, op)), 18); m.rotation.set(-Math.PI / 2, 0, ang); m.position.set(midP.x, home.y + y, midP.z); return m; };
  const chasm = mk(C('#1a0f05'), false, 0.04, 0.95);
  const lava = mk(C('#ff6a1a'), true, 0.05, 0.8);
  noise({ dur: 1.3, vol: 0.22, f0: 200, f1: 50, q: 0.4 });
  const rocks = [];
  let chipT = 0;
  await tween(0.7, (k, dt) => {
    const len = L * ease.out(k), w = 0.25 + 0.75 * ease.out(k);
    const c = V().copy(home).addScaledVector(dir, len / 2);
    [chasm, lava].forEach((m, i) => { m.position.set(c.x, home.y + 0.04 + i * 0.01, c.z); m.scale.set(w * (i ? 0.5 : 1) * p, len, 1); });
    lava.material.opacity = 0.6 + 0.3 * Math.sin(Core.time * 18);
    if (Math.random() < 0.6) shake(0.25 * p, 0.1);
    // đá văng dọc rãnh
    if (Math.random() < 0.6) {
      const t = Math.random() * len;
      const pp = V().copy(home).addScaledVector(dir, t).addScaledVector(side, rnd(-0.6, 0.6) * p);
      dust(pp, 3);
      emit({ pos: V(pp.x, home.y + 0.1, pp.z), count: 2, speed: [2, 4], dir: UP, cone: 0.4, colors: [C('#ff9b2e'), C('#ffd36a')], life: [0.3, 0.5], size: [0.2 * p, 0], gravity: 10 });
    }
    if (!missed && k > 0.5 && (chipT += dt) > 0.15) { chipT = 0; chip(S, end, 0.25); }
  });
  // cột đá khổng lồ trồi lên dưới chân địch, hất tung
  const pil = add(new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.1, 1, 7), rockMat(C('#8f7752'))), 21);
  pil.rotation.y = rnd(0, 6);
  const PH = 2.4 * p;
  const ring = [];
  for (let i = 0; i < nq(8, 4); i++) {
    const a = i / 8 * Math.PI * 2;
    const m = add(new THREE.Mesh(coneGeo(), rockMat(i % 2 ? C('#a88b5e') : C('#6f5a3c'))), 21);
    m.position.set(g.x + Math.cos(a) * 1.6 * p, g.y, g.z + Math.sin(a) * 1.6 * p);
    m.rotation.set(Math.sin(a) * 0.5, rnd(0, 6), -Math.cos(a) * 0.5);
    ring.push({ m, h: rnd(1, 1.7) * p });
  }
  tone({ type: 'square', f0: 90, f1: 30, dur: 0.6, vol: 0.12 });
  if (!missed) lift(T, kk => (kk < 0.35 ? ease.out(kk / 0.35) : 1 - ease.in((kk - 0.35) / 0.65)) * (PH + 1.8 * p), 1.0, () => T.squash.set(0.9, 1.1)).then(() => { dust(T.group.position, 20); shake(0.4, 0.3); shockRing(T.group.position, c1, 0.4, 3 * p, 0.4, true); });
  await tween(0.22, k => {
    const e = ease.back(k);
    pil.scale.set(p, PH * e, p); pil.position.set(g.x, g.y + PH * e / 2, g.z);
    ring.forEach(r => { r.m.scale.set(0.4 * p, r.h * e, 0.4 * p); r.m.position.y = g.y + r.h * e * 0.5; });
  });
  debris(V(g.x, g.y + 0.3, g.z), g.y, rockMat(C('#9b8058')), nq(16, 6), 0.15, p, [6, 10]);
  dust(g, 30);
  megaBoom(S, missed ? end : T.worldCenter(V()), { k: 1.6, kb: 0, tint: [2.6, 1.9, 1.1], flash: '#ffd9a8' });
  await wait(0.8);
  await tween(0.5, k => {
    pil.scale.y = Math.max(0.01, PH * (1 - k)); pil.position.y = g.y + PH * (1 - k) / 2;
    ring.forEach(r => { r.m.position.y = g.y + r.h * 0.5 - r.h * k; });
    chasm.material.opacity = 0.95 * (1 - k); lava.material.opacity = 0.8 * (1 - k);
  });
  [pil, chasm, lava].forEach(kill); ring.forEach(r => kill(r.m));
});

// 10) BAY — Bão Thần Phong
function tornado(color, sc) {
  const st = stripeTex();
  const layers = [];
  for (let i = 0; i < 4; i++) {
    const geo = new THREE.CylinderGeometry(0.9 + i * 0.5, 0.35 + i * 0.4, 1.2, 16, 1, true);
    layers.push(add(new THREE.Mesh(geo, addMat(i % 2 ? color : WHITE, st, 0.5)), 22));
  }
  return {
    layers,
    set(pos, k, H, op, dt) {
      layers.forEach((m, i) => {
        m.scale.set(sc * k, H / 4, sc * k);
        m.position.set(pos.x + Math.sin(Core.time * 3 + i) * 0.15, pos.y + (i + 0.5) * H / 4, pos.z + Math.cos(Core.time * 3 + i) * 0.15);
        m.rotation.y += dt * (10 - i);
        m.material.opacity = 0.5 * op;
      });
      st.offset.x += dt * 1.5;
    },
    kill() { layers.forEach(kill); },
  };
}
const flyingMega = mega('Bão Thần Phong', async S => {
  const { A, T, p, c1, c2, dir, side, missed } = S;
  const end = aim(S), g = groundAt(S, end);
  // vỗ cánh tạo gió
  for (let i = 0; i < 3; i++) { A.squash.set(1.25, 0.85); Sfx.whoosh(0.7, 0.15); emit({ pos: A.worldCenter(V()), count: 10, speed: [3, 5], dir, cone: 0.6, colors: [WHITE, c2], life: [0.3, 0.5], size: [0.3 * p, 0] }); await wait(0.12); A.squash.set(0.9, 1.1); await wait(0.08); }
  // 3 vòi lốc ở 3 phía rồi hội tụ
  const R0 = 3 * p;
  const tws = [0, 1, 2].map(i => ({ t: tornado(i === 1 ? c2 : c1, 0.7 * p), a: i / 3 * Math.PI * 2 + Math.atan2(dir.x, dir.z) }));
  noise({ dur: 2.2, vol: 0.15, f0: 700, f1: 1600, q: 1 });
  await tween(0.9, (k, dt) => {
    const r = R0 * (1 - ease.inOut(clamp01((k - 0.25) / 0.75)));
    tws.forEach(x => {
      const a = x.a + k * 3;
      x.t.set(V(g.x + Math.cos(a) * r, g.y, g.z + Math.sin(a) * r), ease.out(clamp01(k * 3)), 3 * p, 1, dt);
      if (Math.random() < 0.5) emit({ pos: V(g.x + Math.cos(a) * r, g.y + rnd(0, 2.5), g.z + Math.sin(a) * r), count: 1, speed: [0.5, 1], colors: [WHITE, c1, C('#c9b48a')], life: [0.3, 0.5], size: [0.25 * p, 0] });
    });
    if (k > 0.3 && Math.random() < 0.3) dust(V(g.x + rnd(-2, 2), g.y, g.z + rnd(-2, 2)), 2);
  });
  tws.forEach(x => x.t.kill());
  // siêu lốc: to gấp đôi, nhấc địch lên cao xoay tròn
  const big = tornado(c1, 1.5 * p);
  const H = 5 * p;
  screenFlash('#ffffff', 0.3, 0.25);
  tone({ type: 'sawtooth', f0: 200, f1: 500, dur: 1.1, vol: 0.05 });
  let chipT = 0;
  const leaves = [];
  for (let i = 0; i < nq(10, 4); i++) { const lf = add(new THREE.Mesh(planeGeo(), leafMat()), 22); lf.scale.setScalar(0.3 * p); leaves.push({ lf, a: rnd(0, 6), h: rnd(0, H), r: rnd(0.6, 1.6) }); }
  await tween(1.1, (k, dt) => {
    big.set(g, ease.out(clamp01(k * 4)), H, k > 0.85 ? (1 - k) / 0.15 : 1, dt);
    leaves.forEach(l => { l.a += dt * 7; l.h = (l.h + dt * 2) % H; l.lf.position.set(g.x + Math.cos(l.a) * l.r * (0.6 + l.h / H), g.y + l.h, g.z + Math.sin(l.a) * l.r * (0.6 + l.h / H)); l.lf.rotation.x += dt * 9; l.lf.rotation.y += dt * 7; });
    emit({ pos: V(g.x + rnd(-1, 1), g.y + rnd(0, H), g.z + rnd(-1, 1)), count: 2, speed: [0.5, 1], colors: [WHITE, c2], life: [0.3, 0.5], size: [0.3 * p, 0] });
    if (!missed) {
      T.body.position.y = ease.out(clamp01(k / 0.6)) * 3 * p;
      T.squash.set(Math.cos(Core.time * 20) * 0.8 + 0.2 * Math.sign(Math.cos(Core.time * 20)), 1);
      if ((chipT += dt) > 0.28) { chipT = 0; chip(S, end, 0.25); }
    }
  });
  big.kill(); leaves.forEach(l => kill(l.lf));
  // quật xuống
  if (!missed) {
    const y0 = T.body.position.y;
    T.squash.set(1, 1);
    await tween(0.18, k => { T.body.position.y = y0 * (1 - ease.in(k)); });
    T.body.position.y = 0;
  }
  megaBoom(S, missed ? end : T.worldCenter(V()), { k: 1.6, kb: 0.4, tint: [2.6, 2.8, 3.2] });
  dust(g, 30);
  for (let i = 0; i < nq(8, 4); i++) {
    const f = spr(tex('feather'), WHITE, 0.5 * p, { add: false, rot: rnd(0, 6) });
    f.position.set(g.x + rnd(-2, 2), g.y + rnd(1.5, 3.5), g.z + rnd(-2, 2));
    const sw = rnd(0, 6);
    tween(1.2, k => { f.position.y -= 0.02; f.position.x += Math.sin(Core.time * 4 + sw) * 0.012; f.material.rotation += 0.02; f.material.opacity = 1 - k; }).then(() => kill(f));
  }
  await wait(0.4);
});

// 11) SIÊU LINH — Vũ Trụ Tâm Linh
const psychicMega = mega('Vũ Trụ Tâm Linh', async S => {
  const { A, T, p, c1, c2, missed } = S;
  const end = aim(S), g = groundAt(S, end);
  const mid = V().lerpVectors(A.group.position, g, 0.5);
  // bầu trời sao: sao nhỏ lấp lánh trên vòm + tinh vân màu
  const stars = [], nebula = [];
  for (let i = 0; i < nq(40, 16); i++) {
    const a = rnd(0, 6.28), e = rnd(0.25, 1.2), R = rnd(8, 11);
    const s = spr(tex('star'), i % 4 ? WHITE : hsl(rnd(0.7, 0.95)), 0.01, { rot: rnd(0, 6) });
    s.position.set(mid.x + Math.cos(a) * Math.cos(e) * R, g.y + Math.sin(e) * R, mid.z + Math.sin(a) * Math.cos(e) * R);
    stars.push({ s, sz: rnd(0.15, 0.45), ph: rnd(0, 6) });
  }
  for (let i = 0; i < nq(7, 3); i++) {
    const n = spr(tex('smoke'), hsl(0.75 + i * 0.05, 0.8, 0.28), 0.01, { opacity: 0.3, rot: rnd(0, 6) });
    n.position.set(mid.x + rnd(-6, 6), g.y + rnd(5, 8), mid.z + rnd(-6, 6));
    nebula.push({ n, sz: rnd(4, 6) });
  }
  [220, 277, 330, 415].forEach((f, i) => tone({ type: 'sine', f0: f, f1: f * 2, dur: 1.2, vol: 0.03, delay: i * 0.1 }));
  await tween(0.6, k => {
    stars.forEach(x => x.s.scale.setScalar(x.sz * ease.out(k) * (0.6 + 0.4 * Math.sin(Core.time * 8 + x.ph))));
    nebula.forEach(x => { x.n.scale.setScalar(x.sz * ease.out(k)); x.n.material.rotation += 0.002; });
  });
  // con mắt tâm linh mở ra trên đầu địch
  const eyeP = V(g.x, g.y + 4.2 + T.height * 0.4, g.z);
  const eye = spr(mt('eye'), WHITE, 0.01, { add: false }), eyeG = spr(TX.glow, c1, 0.01, { opacity: 0.45 });
  eye.position.copy(eyeP); eyeG.position.copy(eyeP);
  const rings = [0, 1, 2].map(i => spr(TX.ring, hsl(0.8 + i * 0.07), 0.01, { opacity: 0.4 }));
  tone({ type: 'triangle', f0: 120, f1: 60, dur: 0.6, vol: 0.06 });
  await tween(0.55, k => {
    const e = ease.out(k), Ez = 2.8 * p;
    eye.scale.set(Ez * e, Ez * 0.5 * ease.back(clamp01((k - 0.3) / 0.7)), 1);
    eyeG.scale.setScalar(Ez * 1.6 * e);
    rings.forEach((r, i) => { r.position.copy(eyeP); r.scale.setScalar(Ez * (0.75 + i * 0.22) * e); r.material.rotation += 0.02 * (i + 1); });
    stars.forEach(x => x.s.scale.setScalar(x.sz * (0.6 + 0.4 * Math.sin(Core.time * 8 + x.ph))));
  });
  // tia nhìn xuống: nhiều màu xoắn
  const to = missed ? V(end.x, g.y, end.z) : T.worldCenter(V());
  const beams = [0, 1, 2].map(i => add(new THREE.Mesh(tcyl(), addMat(hsl(i / 3), null, 0.8)), 23));
  const core = add(new THREE.Mesh(tcyl(), addMat(WHITE, null, 1)), 24);
  const d = V().subVectors(to, eyeP).normalize(); const { s: sd, u } = frame(d);
  tone({ type: 'sine', f0: 300, f1: 1200, dur: 0.9, vol: 0.06 });
  noise({ dur: 0.9, vol: 0.1, f0: 3000, f1: 1200, q: 1 });
  let chipT = 0, hitDone = false;
  await tween(0.9, (k, dt) => {
    const grow = clamp01(k / 0.18), f = k > 0.8 ? (1 - k) / 0.2 : 1;
    const tip = V().lerpVectors(eyeP, to, grow);
    beams.forEach((m, i) => {
      const a = Core.time * 10 + i * 2.09, r = 0.2 * p;
      const off = V().addScaledVector(sd, Math.cos(a) * r).addScaledVector(u, Math.sin(a) * r);
      stretch(m, V().copy(eyeP).add(off), V().copy(tip).add(off), 0.16 * p * f);
      m.material.color.copy(hsl(Core.time * 0.8 + i / 3));
    });
    stretch(core, eyeP, tip, 0.12 * p * f);
    rings.forEach((r, i) => { r.material.rotation += dt * (i + 1) * 2; });
    if (grow >= 1) {
      emit({ pos: to, count: 4, speed: [2, 5], colors: [c1, c2, WHITE], life: [0.3, 0.5], size: [0.35 * p, 0] });
      if (!hitDone && k > 0.55) { hitDone = true; megaBoom(S, to, { k: 1.6, kb: 0.7, tint: [2.8, 1.8, 3.2], flash: '#f3d8ff' }); }
      else if (!missed && !hitDone && (chipT += dt) > 0.2) { chipT = 0; chip(S, end, 0.25); }
    }
  });
  if (!hitDone) megaBoom(S, to);
  beams.forEach(kill); kill(core);
  await tween(0.55, k => {
    eye.scale.y = 1.4 * p * (1 - ease.in(k)) + 0.001; eye.material.opacity = 1 - k; eyeG.material.opacity = 0.45 * (1 - k);
    rings.forEach(r => r.material.opacity = 0.4 * (1 - k));
    stars.forEach(x => x.s.material.opacity = 1 - k); nebula.forEach(x => x.n.material.opacity = 0.3 * (1 - k));
  });
  [eye, eyeG, ...rings].forEach(kill); stars.forEach(x => kill(x.s)); nebula.forEach(x => kill(x.n));
});

// 12) BỌ — Đàn Trùng Vương
const bugMega = mega('Đàn Trùng Vương', async S => {
  const { A, T, p, c1, c2, missed } = S;
  const end = aim(S);
  const src = A.worldCenter(V());
  const N = nq(32, 12);
  const bugs = [];
  for (let i = 0; i < N; i++) {
    const b = spr(mt('bug'), i % 3 ? c1 : C('#e6ff7a'), 0.01);
    bugs.push({ b, ph: rnd(0, 6.28), el: rnd(-0.6, 0.6), r: rnd(0.8, 1.5), sp: rnd(4, 7), sz: rnd(0.35, 0.55) * p, pos: V().copy(src) });
  }
  // vo ve: tiếng rì rì nhiều tầng
  const buzz = () => { tone({ type: 'sawtooth', f0: rnd(180, 240), f1: rnd(200, 260), dur: 0.5, vol: 0.025 }); tone({ type: 'square', f0: rnd(300, 360), f1: rnd(280, 340), dur: 0.5, vol: 0.012 }); };
  buzz();
  // bầy bay quanh người đánh
  await tween(0.55, k => bugs.forEach(x => {
    const a = x.ph + Core.time * x.sp;
    x.pos.set(src.x + Math.cos(a) * x.r * p, src.y + x.el + Math.sin(a * 2) * 0.2, src.z + Math.sin(a) * x.r * p);
    x.b.position.copy(x.pos); x.b.scale.setScalar(x.sz * ease.out(clamp01(k * 2)));
  }));
  // bay tới, mỗi con 1 đường cong riêng, rồi vây thành quả cầu quanh địch
  buzz();
  const R = Math.max(1, T.width * 0.8) * p;
  const starts = bugs.map(x => x.pos.clone());
  const ctrls = bugs.map(() => V().lerpVectors(src, end, 0.5).add(V(rnd(-2.5, 2.5), rnd(0.5, 3), rnd(-2.5, 2.5))));
  await tween(0.6, k => bugs.forEach((x, i) => {
    const a = x.ph + Core.time * x.sp;
    const ring = V(end.x + Math.cos(a) * R, end.y + x.el * R * 0.8, end.z + Math.sin(a) * R);
    bez(x.pos, starts[i], ctrls[i], ring, ease.inOut(k));
    x.b.position.copy(x.pos);
    if (Math.random() < 0.08) emit({ pos: x.pos, count: 1, colors: [c1, c2], life: [0.2, 0.3], size: [0.15 * p, 0] });
  }));
  // vây kín, quay nhanh dần, quả cầu siết lại
  buzz();
  let chipT = 0;
  await tween(0.75, (k, dt) => {
    const rr = R * (1 - 0.35 * k);
    bugs.forEach(x => {
      const a = x.ph + Core.time * x.sp * (1 + k * 1.5);
      x.b.position.set(end.x + Math.cos(a) * rr * Math.cos(x.el), end.y + Math.sin(x.el) * rr, end.z + Math.sin(a) * rr * Math.cos(x.el));
    });
    if (!missed && (chipT += dt) > 0.22) { chipT = 0; chip(S, end, 0.25); }
  });
  // tất cả lao vào tâm
  const from = bugs.map(x => x.b.position.clone());
  Sfx.whoosh(p * 1.2, 0.2);
  await tween(0.18, k => bugs.forEach((x, i) => x.b.position.lerpVectors(from[i], end, ease.in(k))));
  bugs.forEach(x => kill(x.b));
  megaBoom(S, end, { k: 1.6, kb: 0.8, tint: [2, 3, 1.4], flash: '#eaffc4' });
  // tàn sáng xanh bay tán loạn
  emit({ pos: end, count: 40, speed: [2, 5], colors: [c1, c2, C('#e6ff7a')], life: [0.6, 1.1], size: [0.2 * p, 0], gravity: -0.5, drag: 1.5 });
  await wait(0.5);
});

// 13) ĐÁ — Thiên Thạch Khổng Lồ
const rockMega = mega('Thiên Thạch Khổng Lồ', async S => {
  const { A, T, p, c1, c2, dir, side, missed } = S;
  const end = aim(S), g = groundAt(S, end);
  // trời đỏ rực (đổi màu sương mù + chớp đỏ nhẹ)
  screenFlash('#ff6a2a', 0.18, 1.2);
  const sky = V().copy(g).addScaledVector(dir, -3).addScaledVector(side, 2).add(V(0, 11, 0));
  const R = 1.4 * p;
  const met = add(new THREE.Mesh(rockGeo(R), new THREE.MeshLambertMaterial({ color: C('#5a4636'), emissive: C('#ff5a1a'), emissiveIntensity: 0.35, flatShading: true })), 22);
  const fire = glow(sky, C('#ff7a1a'), R * 3.5), fire2 = glow(sky, C('#ffd36a'), R * 2.2);
  const shadow = groundDisc(g, C('#000'), 0.1, { opacity: 0 });
  const warn = groundDisc(g, C('#ff3a1a'), 0.1, { add: true, opacity: 0 });
  tone({ type: 'sawtooth', f0: 600, f1: 70, dur: 1.2, vol: 0.06 });
  noise({ dur: 1.2, vol: 0.14, f0: 400, f1: 1800, q: 0.5 });
  const prev = V().copy(sky);
  await tween(1.1, (k, dt) => {
    const e = ease.in(k);
    const pos = V().lerpVectors(sky, V(end.x, end.y + R * 0.3, end.z), e);
    met.position.copy(pos); met.rotation.x += dt * 2; met.rotation.z += dt * 1.3;
    fire.position.copy(pos).addScaledVector(V().subVectors(sky, pos).normalize(), R * 0.6); fire2.position.copy(pos);
    shadow.scale.setScalar(R * (0.6 + 1.6 * k)); shadow.material.opacity = 0.5 * k;
    warn.scale.setScalar(R * 2.4); warn.material.opacity = 0.35 * Math.abs(Math.sin(k * 14)) * k;
    // đuôi lửa + khói
    emit({ pos, count: 6, speed: [0.5, 1.5], colors: [C('#ff7a1a'), C('#ffd36a'), c1], life: [0.3, 0.6], size: [1.1 * p, 0.2], spread: R * 0.5 });
    if (!low()) emit({ pos, count: 2, speed: [0.2, 0.5], colors: [C('#3a2a20'), C('#5a4636')], life: [0.8, 1.2], size: [0.8 * p, 1.6 * p], spread: R * 0.4 });
    speedLines(prev, pos, C('#ffb347'), p * 1.5, 2); prev.copy(pos);
    if (k > 0.5 && Math.random() < 0.3) shake(0.1 * k, 0.1);
  });
  [met, fire, fire2, shadow, warn].forEach(kill);
  megaBoom(S, end, { k: 1.7, kb: 0.8, tint: [3, 1.9, 1.2], ring: 7, flash: '#ffc88a' });
  // hố va chạm + vòng gai đá lan ra ngoài
  const crater = groundDisc(g, C('#2a1c10'), 0.1, { opacity: 0.85 });
  const glowC = groundDisc(g, C('#ff6a1a'), 0.1, { add: true, opacity: 0.7 });
  debris(V(g.x, g.y + 0.3, g.z), g.y, rockMat(C('#7a6b58')), nq(20, 8), 0.18, p, [6, 11]);
  dust(g, 40);
  const waves = [];
  for (let w = 0; w < 2; w++) {
    const n = nq(12, 6), rr = (2 + w * 1.4) * p;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + w * 0.3;
      const m = add(new THREE.Mesh(coneGeo(), rockMat(i % 2 ? C('#9c8d78') : C('#6f5a3c'))), 21);
      m.position.set(g.x + Math.cos(a) * rr, g.y, g.z + Math.sin(a) * rr);
      m.rotation.set(Math.sin(a) * 0.6, rnd(0, 6), -Math.cos(a) * 0.6);
      waves.push({ m, d: w * 0.15, h: rnd(0.8, 1.4) * p * (1 - w * 0.25) });
    }
  }
  await tween(0.5, k => {
    crater.scale.setScalar(2.2 * p * ease.out(k)); glowC.scale.setScalar(1.6 * p * ease.out(k)); glowC.material.opacity = 0.7 * (1 - k * 0.6);
    waves.forEach(w => { const e = ease.back(clamp01((k - w.d) / 0.4)); w.m.scale.set(0.35 * p, Math.max(0.01, w.h * e), 0.35 * p); w.m.position.y = g.y + w.h * e * 0.45; });
  });
  await wait(0.6);
  await tween(0.5, k => { waves.forEach(w => { w.m.position.y -= 0.03; }); crater.material.opacity = 0.85 * (1 - k); glowC.material.opacity = 0.3 * (1 - k); });
  waves.forEach(w => kill(w.m)); kill(crater); kill(glowC);
});

// 14) MA — Cổng U Linh
const ghostMega = mega('Cổng U Linh', async S => {
  const { A, T, p, c1, c2, dir, side, missed } = S;
  const end = aim(S), g = groundAt(S, end);
  // cổng đứng phía sau-bên người đánh, xoáy tím
  const ss = screenSide(A.group.position, side, 1.2);
  const gate = V().copy(A.group.position).addScaledVector(dir, -0.6).addScaledVector(side, 1.2 * ss);
  const gc = V(gate.x, gate.y + A.height + 1.6 * p, gate.z);
  const toCam = () => V().subVectors(Core.camera.position, gc).normalize();
  const frameM = add(new THREE.Mesh(new THREE.TorusGeometry(1, 0.09, 8, 40), addMat(c1, null, 0.95)), 23);
  const frame2 = add(new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.04, 6, 40), addMat(C('#d9b3ff'), null, 0.8)), 23);
  const inside = add(new THREE.Mesh(new THREE.CircleGeometry(1, 40), plainMat(C('#12061f'), null, 0.95)), 22);
  const swirl = add(new THREE.Mesh(planeGeo(), addMat(c2, TX.sigil, 0.7)), 23);
  tone({ type: 'sine', f0: 140, f1: 70, dur: 0.7, vol: 0.07 });
  noise({ dur: 0.7, vol: 0.08, f0: 200, f1: 900, q: 1.2 });
  const GR = 1.2 * p;
  const place = (sc, dt) => {
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), toCam());
    [frameM, frame2, inside, swirl].forEach(m => { m.position.copy(gc); m.quaternion.copy(q); });
    frameM.scale.setScalar(GR * sc); frame2.scale.setScalar(GR * sc); inside.scale.setScalar(GR * 0.98 * sc);
    swirl.scale.setScalar(GR * 1.9 * sc); swirl.rotateZ(Core.time * 2);
    swirl.position.addScaledVector(toCam(), 0.02);
  };
  await tween(0.5, (k, dt) => { place(ease.back(k), dt); emit({ pos: gc, count: 2, speed: [0.5, 1.2], colors: [c1, c2], life: [0.4, 0.7], size: [0.3 * p, 0], spread: GR }); });
  // đoàn bóng ma bay ra, lượn sóng, xuyên qua địch
  const N = nq(8, 4);
  const done = [];
  for (let i = 0; i < N; i++) {
    const last = i === N - 1;
    done.push((async () => {
      await wait(i * 0.13);
      const gh = spr(mt('ghost'), last ? C('#c9a0ff') : C(i % 2 ? '#9b6bff' : '#7a4dd8'), 0.01, { opacity: 0.9 });
      const sz = (last ? 2.4 : rnd(0.9, 1.3)) * p;
      const off = rnd(-1, 1), ph = rnd(0, 6);
      const beyond = V().copy(end).addScaledVector(V().subVectors(end, gc).normalize(), 3);
      tone({ type: 'sine', f0: rnd(500, 700), f1: rnd(200, 300), dur: 0.5, vol: 0.03 });
      let passed = false;
      await tween(last ? 0.75 : 0.6, k => {
        const pos = V().lerpVectors(gc, beyond, ease.inOut(k)).addScaledVector(side, Math.sin(k * Math.PI * 2 + ph) * 0.8 * off).add(V(0, Math.sin(k * Math.PI * 3 + ph) * 0.4, 0));
        gh.position.copy(pos);
        gh.scale.setScalar(sz * Math.min(1, k * 5));
        gh.material.opacity = 0.9 * (k > 0.8 ? (1 - k) / 0.2 : 1);
        gh.material.rotation = Math.sin(Core.time * 6 + ph) * 0.15;
        if (Math.random() < 0.4) emit({ pos, count: 1, colors: [c1, C('#2a1240')], life: [0.3, 0.5], size: [0.4 * p, 0.1] });
        if (!passed && k > 0.55) {
          passed = true;
          if (last) megaBoom(S, end, { k: 1.6, kb: 0.9, tint: [1.4, 0.8, 2.4], flash: '#d4b8ff' });
          else if (!missed) chip(S, end, 0.3);
        }
      });
      kill(gh);
    })());
  }
  await Promise.all(done);
  for (let i = 0; i < nq(6, 3); i++) {
    const sm = spr(tex('smoke'), C(i % 2 ? '#2b1640' : '#4a2470'), 0.3, { add: false, opacity: 0.9, rot: rnd(0, 6) });
    const dd = V(rnd(-1, 1), rnd(0, 1), rnd(-1, 1)).normalize();
    tween(0.7, k => { sm.position.copy(end).addScaledVector(dd, ease.out(k) * 1.6 * p); sm.scale.setScalar((0.6 + k * 1.6) * p); sm.material.opacity = 0.9 * (1 - k); }).then(() => kill(sm));
  }
  // cổng đóng lại
  tone({ type: 'sine', f0: 300, f1: 60, dur: 0.4, vol: 0.06 });
  await tween(0.4, (k, dt) => place(1 - ease.in(k) + 0.001, dt));
  [frameM, frame2, inside, swirl].forEach(kill);
});

// 15) RỒNG — Long Vương Hống: rồng ánh sáng (đầu + thân nhiều đốt) lượn quanh sân rồi lao xuống
const dragonMega = mega('Long Vương Hống', async S => {
  const { A, T, p, c1, c2, dir, missed } = S;
  const end = aim(S), g = groundAt(S, end);
  const center = V().lerpVectors(A.group.position, g, 0.5);
  const SEG = nq(18, 8);
  const head = spr(mt('dhead'), C('#b9a2ff'), 2.8 * p, { add: false }), headG = spr(TX.glow, c1, 3.6 * p, { opacity: 0.5 });
  const body = [];
  for (let i = 0; i < SEG; i++) {
    const t = i / SEG;
    const col = new THREE.Color().copy(c1).lerp(C('#7fe3ff'), t);
    body.push({ s: spr(TX.glow, col, (1.9 - t * 1.1) * p, { opacity: 0.55 }), s2: spr(tex('star'), WHITE, (0.6 - t * 0.35) * p, { opacity: 0.8 }) });
  }
  // đường bay: vòng xoắn đi lên quanh sân, rồi bổ nhào vào địch
  const R = 2.8 * p;
  const pathAt = u => {
    if (u < 0.72) {
      const k = u / 0.72, a = k * Math.PI * 2.2 + Math.atan2(-dir.x, -dir.z);
      return V(center.x + Math.cos(a) * R, g.y + 1.2 + k * 2.6, center.z + Math.sin(a) * R);
    }
    const k = (u - 0.72) / 0.28;
    const a = Math.PI * 2.2 + Math.atan2(-dir.x, -dir.z);
    const top = V(center.x + Math.cos(a) * R, g.y + 3.8, center.z + Math.sin(a) * R);
    return V().lerpVectors(top, end, ease.in(k));
  };
  const hist = [];
  tone({ type: 'sawtooth', f0: 110, f1: 80, dur: 1.8, vol: 0.04 });
  noise({ dur: 1.8, vol: 0.08, f0: 800, f1: 1800, q: 1 });
  let roared = false, hitDone = false;
  const D = 1.9;
  await tween(D, (k, dt) => {
    const hp = pathAt(k);
    hist.unshift(hp.clone()); if (hist.length > SEG * 2 + 2) hist.pop();
    head.position.copy(hp); headG.position.copy(hp);
    // quay đầu theo hướng bay trên màn hình
    if (hist.length > 1) {
      const a = worldToScreen(hist[1]), b = worldToScreen(hp);
      head.material.rotation = Math.atan2(-(b.y - a.y), b.x - a.x);
      head.scale.set(2.8 * p * (b.x < a.x ? -1 : 1), 2.8 * p, 1);
      if (b.x < a.x) head.material.rotation += Math.PI;
    }
    body.forEach((x, i) => { const q = hist[Math.min(hist.length - 1, (i + 1) * 2)]; x.s.position.copy(q); x.s2.position.copy(q); });
    if (Math.random() < 0.6) emit({ pos: hist[Math.min(hist.length - 1, SEG * 3)] || hp, count: 1, colors: [c1, C('#7fe3ff')], life: [0.3, 0.5], size: [0.4 * p, 0] });
    // gầm trước khi bổ nhào
    if (!roared && k > 0.68) {
      roared = true;
      tone({ type: 'sawtooth', f0: 220, f1: 60, dur: 0.6, vol: 0.09 });
      noise({ dur: 0.6, vol: 0.16, f0: 600, f1: 150, q: 0.4 });
      shockRing(V(hp.x, g.y, hp.z), c1, 0.5, 4 * p, 0.5, true);
      const rg = spr(TX.ring, c2, 0.5); rg.position.copy(hp);
      tween(0.5, kk => { rg.scale.setScalar((0.5 + 4 * ease.out(kk)) * p); rg.material.opacity = 1 - kk; }).then(() => kill(rg));
      shake(0.3, 0.4);
    }
    if (!hitDone && k > 0.985) { hitDone = true; megaBoom(S, end, { k: 1.7, kb: 1.0, tint: [2, 1.6, 3.4], flash: '#d9e4ff' }); }
  });
  if (!hitDone) megaBoom(S, end);
  // thân rồng tan thành sao
  body.forEach(x => emit({ pos: x.s.position, count: 3, speed: [0.5, 1.5], colors: [c1, C('#7fe3ff'), WHITE], life: [0.4, 0.7], size: [0.25 * p, 0] }));
  await tween(0.4, k => { body.forEach(x => { x.s.material.opacity = 0.55 * (1 - k); x.s2.material.opacity = 0.8 * (1 - k); }); head.material.opacity = 1 - k; headG.material.opacity = 0.5 * (1 - k); });
  body.forEach(x => { kill(x.s); kill(x.s2); }); kill(head); kill(headG);
});

// 16) BÓNG TỐI — Đêm Vĩnh Hằng: màn hình tối đen, đôi mắt đỏ, nhát chém sáng (lớp DOM phủ trên cảnh)
const darkMega = mega('Đêm Vĩnh Hằng', async S => {
  const { A, T, p, c1, c2, missed } = S;
  css();
  const end = aim(S);
  const night = el('mg-night');
  requestAnimationFrame(() => night.classList.add('on'));
  tone({ type: 'sine', f0: 70, f1: 45, dur: 1.4, vol: 0.08 });
  noise({ dur: 1.2, vol: 0.05, f0: 200, f1: 120, q: 0.6 });
  await wait(0.45);
  // đôi mắt đỏ mở ra ở chỗ người đánh
  const sc = worldToScreen(V().copy(A.worldCenter(V())).add(V(0, A.height * 0.2, 0)));
  const eyes = [-1, 1].map(s => { const e = el('mg-eye'); e.style.left = (sc.x + s * 26) + 'px'; e.style.top = sc.y + 'px'; return e; });
  requestAnimationFrame(() => eyes.forEach(e => e.classList.add('on')));
  tone({ type: 'square', f0: 90, f1: 60, dur: 0.3, vol: 0.05 });
  await wait(0.55);
  // nhát chém chéo xé màn đêm (đường sáng chạy qua màn hình tại vị trí địch)
  const tsc = worldToScreen(end);
  const cut = el('mg-cut');
  cut.style.setProperty('--c', '#' + c2.getHexString());
  cut.style.top = tsc.y + 'px';
  const ang = -22;
  cut.style.transform = `rotate(${ang}deg) scaleX(0)`;
  cut.style.left = '-20%';
  Sfx.whoosh(p * 2, 0.15);
  noise({ dur: 0.25, vol: 0.2, f0: 8000, f1: 1500, q: 0.6 });
  const t0 = performance.now();
  await new Promise(res => {
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / 160);
      cut.style.transform = `rotate(${ang}deg) scaleX(${ease.out(k)})`;
      if (k < 1) requestAnimationFrame(step); else res();
    };
    requestAnimationFrame(step);
  });
  eyes.forEach(e => e.classList.remove('on'));
  // đêm vỡ: màn hình sáng lại, nổ ở địch
  night.classList.remove('on');
  setTimeout(() => { cut.style.transition = 'opacity .3s'; cut.style.opacity = '0'; }, 120);
  setTimeout(() => { night.remove(); cut.remove(); eyes.forEach(e => e.remove()); }, 600);
  const sl = spr(tex('slash'), WHITE, 0.01, { rot: 0.38 });
  sl.position.copy(end);
  tween(0.35, k => { sl.scale.setScalar(5 * p * (0.5 + 0.5 * ease.out(k))); sl.material.opacity = 1 - ease.in(k); }).then(() => kill(sl));
  megaBoom(S, end, { k: 1.7, kb: 1.0, tint: [1.2, 0.6, 1.4], flash: '#ffffff' });
  // khói tối bung ra + các vòng tối
  for (let i = 0; i < nq(8, 4); i++) {
    const sm = spr(tex('smoke'), C(i % 2 ? '#1c1226' : '#3a2450'), 0.3, { add: false, opacity: 0.9, rot: rnd(0, 6) });
    const dd = V(rnd(-1, 1), rnd(-0.1, 0.8), rnd(-1, 1)).normalize();
    tween(0.8, k => { sm.position.copy(end).addScaledVector(dd, ease.out(k) * 2.2 * p); sm.scale.setScalar((0.8 + k * 2) * p); sm.material.opacity = 0.9 * (1 - k); }).then(() => kill(sm));
  }
  const g = groundAt(S, end);
  for (let i = 0; i < 3; i++) setTimeout(() => shockRing(g, i % 2 ? c2 : C('#3a2450'), 0.4, (3 + i * 1.5) * p, 0.6, true), i * 120);
  await wait(0.7);
});

// 17) THÉP — Pháo Đài Thép
const steelMega = mega('Pháo Đài Thép', async S => {
  const { A, T, p, c1, c2, dir, side, missed } = S;
  const end = aim(S);
  const metal = keep(new THREE.MeshLambertMaterial({ color: C('#c9d3df'), emissive: C('#5c6b80'), emissiveIntensity: 0.45, flatShading: true }));
  const dark = keep(new THREE.MeshLambertMaterial({ color: C('#5a6573'), emissive: C('#1f2733'), emissiveIntensity: 0.4, flatShading: true }));
  // vị trí đại bác: sau lưng-chéo người đánh, nòng chĩa về địch (nhấc cao 1 chút)
  const ss = screenSide(A.group.position, side, 1.3);
  const base = V().copy(A.group.position).addScaledVector(dir, -0.9).addScaledVector(side, 1.3 * ss);
  const muzzleDist = 2.6 * p;
  const aimDir = V().subVectors(end, V(base.x, base.y + 1.2 * p, base.z)).normalize();
  const pivot = V(base.x, base.y + 1.2 * p, base.z);
  const parts = [];
  const mkPart = (geo, mat, localPos, rotFn) => { const m = add(new THREE.Mesh(geo, mat), 21); parts.push({ m, local: localPos, rotFn, from: V(base.x + rnd(-4, 4), base.y + rnd(3, 6), base.z + rnd(-4, 4)), spin: V(rnd(-6, 6), rnd(-6, 6), rnd(-6, 6)) }); return m; };
  const q = new THREE.Quaternion().setFromUnitVectors(UP, aimDir);
  // nòng (2 đoạn), vành, bệ, 2 bánh
  mkPart(new THREE.CylinderGeometry(0.32 * p, 0.42 * p, 2.2 * p, 12), metal, V().copy(aimDir).multiplyScalar(1.0 * p), m => m.quaternion.copy(q));
  mkPart(new THREE.CylinderGeometry(0.46 * p, 0.46 * p, 0.3 * p, 12), dark, V().copy(aimDir).multiplyScalar(2.1 * p), m => m.quaternion.copy(q));
  mkPart(new THREE.CylinderGeometry(0.5 * p, 0.5 * p, 0.25 * p, 12), dark, V().copy(aimDir).multiplyScalar(0.2 * p), m => m.quaternion.copy(q));
  mkPart(new THREE.BoxGeometry(1.3 * p, 0.5 * p, 1.1 * p), dark, V(0, -0.9 * p, 0), m => m.rotation.set(0, Math.atan2(aimDir.x, aimDir.z), 0));
  [-1, 1].forEach(s => mkPart(new THREE.CylinderGeometry(0.42 * p, 0.42 * p, 0.18 * p, 14), metal, V().copy(side).multiplyScalar(s * 0.75 * p).add(V(0, -0.85 * p, 0)), m => m.rotation.set(0, Math.atan2(side.x, side.z), Math.PI / 2)));
  // các mảnh bay tới ráp lại, mỗi mảnh 1 tiếng "cạch"
  await tween(0.75, (k, dt) => parts.forEach((pt, i) => {
    const lk = clamp01((k - i * 0.07) / 0.45), e = ease.out(lk);
    const target = V().copy(pivot).add(pt.local);
    pt.m.position.lerpVectors(pt.from, target, e);
    if (lk < 1) { pt.m.rotation.x += pt.spin.x * dt; pt.m.rotation.y += pt.spin.y * dt; }
    else if (!pt.locked) { pt.locked = true; pt.rotFn(pt.m); tone({ type: 'square', f0: rnd(900, 1300), f1: 500, dur: 0.06, vol: 0.05 }); emit({ pos: target, count: 6, speed: [1, 3], colors: [WHITE, C('#ffe9a0')], life: [0.15, 0.3], size: [0.12 * p, 0], gravity: 8 }); }
  }));
  parts.forEach(pt => { pt.m.position.copy(pivot).add(pt.local); pt.rotFn(pt.m); });
  // nạp đạn: ánh sáng tụ ở miệng nòng
  const muzzle = V().copy(pivot).addScaledVector(aimDir, muzzleDist);
  const ch = glow(muzzle, WHITE, 0.1), ch2 = glow(muzzle, c1, 0.1);
  tone({ type: 'triangle', f0: 300, f1: 1800, dur: 0.55, vol: 0.05 });
  await tween(0.55, k => {
    ch.scale.setScalar(1.4 * p * ease.out(k) * (1 + Math.sin(Core.time * 40) * 0.1)); ch2.scale.setScalar(2.4 * p * ease.out(k));
    emit({ pos: muzzle, count: 3, colors: [WHITE, c1, C('#dfe7f2')], life: [0.3, 0.3], size: [0.2 * p, 0.05], spread: 1.6, toward: muzzle });
    metal.emissiveIntensity = 0.45 + k * 0.6;
  });
  kill(ch); kill(ch2);
  // BẮN: giật lùi, khói miệng nòng, vòng xung kích
  const shell = add(new THREE.Mesh(sphGeo(), metal), 22);
  const shellG = glow(muzzle, WHITE, 1.4 * p);
  shell.scale.setScalar(0.38 * p);
  ringFire(muzzle, aimDir, c1, p);
  screenFlash('#ffffff', 0.35, 0.2);
  noise({ dur: 0.5, vol: 0.25, f0: 900, f1: 80, q: 0.4 });
  tone({ type: 'square', f0: 90, f1: 30, dur: 0.4, vol: 0.1 });
  shake(0.35, 0.3);
  parts.forEach(pt => pt.m.position.addScaledVector(aimDir, -0.35 * p));
  const prev = muzzle.clone();
  await tween(0.32, k => {
    const pos = V().lerpVectors(muzzle, end, k);
    shell.position.copy(pos); shellG.position.copy(pos);
    speedLines(prev, pos, C('#dfe7f2'), p * 1.3, 3); prev.copy(pos);
    emit({ pos, count: 3, speed: [0.2, 0.5], colors: [C('#9aa6b5'), C('#d5dde8')], life: [0.4, 0.7], size: [0.4 * p, 0.9 * p] });
  });
  kill(shell); kill(shellG);
  megaBoom(S, end, { k: 1.7, kb: 1.1, tint: [3, 3, 3.4], flash: '#ffffff' });
  emit({ pos: end, count: 40, speed: [4, 9], colors: [WHITE, C('#ffe9a0'), c1], life: [0.3, 0.6], size: [0.18 * p, 0], gravity: 10 });
  await wait(0.45);
  // đại bác tan thành hạt bạc
  parts.forEach(pt => emit({ pos: pt.m.position, count: 8, speed: [0.5, 2], colors: [WHITE, C('#c9d3df'), c1], life: [0.4, 0.8], size: [0.2 * p, 0] }));
  await tween(0.4, k => parts.forEach(pt => pt.m.scale.setScalar(Math.max(0.01, 1 - ease.in(k)))));
  parts.forEach(pt => kill(pt.m)); metal.dispose(); dark.dispose();
});
/** Khói + vòng sáng miệng nòng */
function ringFire(at, d, color, p) {
  const r = ringPlaneLocal(at, d, color, 0.5);
  tween(0.35, k => { r.scale.setScalar((0.5 + 2.5 * ease.out(k)) * p); r.material.opacity = 1 - k; }).then(() => kill(r));
  emit({ pos: at, count: 20, speed: [2, 5], dir: d, cone: 0.5, colors: [WHITE, C('#ffe9a0'), C('#9aa6b5')], life: [0.3, 0.7], size: [0.5 * p, 1.2 * p] });
}
function ringPlaneLocal(at, d, color, size) {
  const m = add(new THREE.Mesh(planeGeo(), addMat(color, TX.ring, 1)), 23);
  m.position.copy(at); m.quaternion.setFromUnitVectors(V(0, 0, 1), d); m.scale.setScalar(size);
  return m;
}

// 18) TIÊN — Phép Màu Thiên Thần
const fairyMega = mega('Phép Màu Thiên Thần', async S => {
  const { A, T, p, c1, c2, missed } = S;
  const end = aim(S), g = groundAt(S, end);
  // đôi cánh mở ra sau lưng + vầng hào quang trên đầu
  const wings = [-1, 1].map(s => ({ s, w: spr(mt('wing'), s < 0 ? C('#ffe3f2') : WHITE, 0.01, { opacity: 0.95 }) }));
  const halo = add(new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 8, 36), addMat(C('#fff0a0'), null, 0.95)), 23);
  halo.rotation.x = -Math.PI / 2;
  [1047, 1319, 1568, 2093, 2637].forEach((f, i) => tone({ type: 'sine', f0: f, f1: f, dur: 0.6, vol: 0.035, delay: i * 0.09 }));
  const wingPos = () => { const c = A.worldCenter(V()); return c; };
  await tween(0.6, k => {
    const e = ease.back(k), c = wingPos();
    const sc = worldToScreen(c);
    wings.forEach(({ s, w }) => {
      // đặt cánh lệch sang 2 bên theo trục ngang màn hình
      const right = V().setFromMatrixColumn(Core.camera.matrixWorld, 0);
      w.position.copy(c).addScaledVector(right, s * 0.9 * A.width * e).add(V(0, 0.2, 0)).addScaledVector(V().subVectors(c, Core.camera.position).normalize(), 0.3);
      w.scale.set(-s * 2.4 * p * e, 2.4 * p * e, 1);
      w.material.rotation = -s * (0.4 - 0.4 * e) + Math.sin(Core.time * 6) * 0.05 * s;
    });
    halo.position.set(A.group.position.x, A.group.position.y + A.height * 1.2 + 0.4, A.group.position.z);
    halo.scale.setScalar(0.55 * p * e);
    emit({ pos: c, count: 2, speed: [0.5, 1.2], colors: [WHITE, c1, C('#fff0a0')], life: [0.5, 0.8], size: [0.25 * p, 0], spread: 0.8 });
  });
  // cột sáng thiêng từ trời rọi xuống địch + mưa sao
  const top = V(g.x, g.y + 12, g.z);
  const col = add(new THREE.Mesh(tcyl(), addMat(C('#fff6d8'), stripeTex(), 0.5)), 22);
  const colIn = add(new THREE.Mesh(tcyl(), addMat(WHITE, null, 0.8)), 23);
  const pool = groundDisc(g, C('#fff0b0'), 0.1, { add: true, opacity: 0.6 });
  tone({ type: 'sine', f0: 880, f1: 1760, dur: 1.2, vol: 0.05 });
  tone({ type: 'sine', f0: 440, f1: 880, dur: 1.2, vol: 0.04 });
  let chipT = 0, hitDone = false;
  const falling = [];
  await tween(1.2, (k, dt) => {
    const grow = clamp01(k / 0.25), f = k > 0.85 ? (1 - k) / 0.15 : 1;
    const bottom = V().lerpVectors(top, V(g.x, g.y, g.z), grow);
    stretch(col, top, bottom, 1.1 * p * f * (1 + Math.sin(Core.time * 9) * 0.04));
    stretch(colIn, top, bottom, 0.4 * p * f);
    stripeTex().offset.y += dt * 1.2;
    pool.scale.setScalar(1.8 * p * grow); pool.material.opacity = 0.6 * f;
    wings.forEach(({ s, w }) => { w.material.rotation = Math.sin(Core.time * 5) * 0.1 * s; });
    if (grow >= 1) emit({ pos: V(g.x + rnd(-0.9, 0.9), g.y + rnd(0, 3), g.z + rnd(-0.9, 0.9)), count: 2, speed: [0.3, 0.8], dir: UP, colors: [WHITE, c1, C('#fff0a0')], life: [0.5, 0.8], size: [0.25 * p, 0] });
    // mưa sao khắp sân
    if (Math.random() < (low() ? 0.3 : 0.7)) {
      const st = spr(tex('star'), Math.random() < 0.5 ? WHITE : (Math.random() < 0.5 ? c1 : C('#fff0a0')), 0.4 * p, { rot: rnd(0, 6) });
      st.position.set(g.x + rnd(-4, 4), g.y + rnd(5, 7), g.z + rnd(-4, 4));
      falling.push(st);
      const v = rnd(4, 6);
      tween(1, (kk, ddt) => { st.position.y -= v * ddt; st.material.rotation += ddt * 3; if (st.position.y < g.y + 0.1) { st.material.opacity = 0; } }).then(() => kill(st));
    }
    if (!missed && grow >= 1 && !hitDone && (chipT += dt) > 0.25) { chipT = 0; chip(S, end, 0.25); }
    if (!hitDone && k > 0.7) { hitDone = true; megaBoom(S, end, { k: 1.6, kb: 0.4, tint: [3, 2.2, 2.8], flash: '#fff3fb' }); }
  });
  if (!hitDone) megaBoom(S, end);
  kill(col); kill(colIn);
  // sao và tim bung ra
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2;
    const st = i % 3 === 0 ? spr(tex('heart'), C('#ff5aa8'), 0.5 * p, { add: false }) : spr(tex('star'), RAINBOW[i % 6], 0.55 * p);
    tween(0.7, k => { st.position.set(end.x + Math.cos(a) * ease.out(k) * 2.6 * p, end.y + Math.sin(k * Math.PI) * 1 + Math.sin(a) * ease.out(k) * 0.8, end.z + Math.sin(a) * ease.out(k) * 1.4 * p); st.material.opacity = 1 - k; st.material.rotation = k * 4; }).then(() => kill(st));
  }
  await tween(0.5, k => { wings.forEach(({ w }) => w.material.opacity = 0.95 * (1 - k)); halo.material.opacity = 0.95 * (1 - k); pool.material.opacity = 0.6 * (1 - k); });
  wings.forEach(({ w }) => kill(w)); kill(halo); kill(pool);
});

// ───────────────────────── Đăng ký ─────────────────────────
/** Danh sách chiêu mega (thứ tự 18 hệ) — dùng cho trang xem thử */
export const MEGA_SKILLS = [
  ['normal', 'Đại Bộc Phá', 'Thường', normalMega],
  ['fire', 'Mặt Trời Rực Cháy', 'Lửa', mega('Mặt Trời Rực Cháy', FIRE_IMPL.megaBody)],   // bản làm lại (3d-skill-fire-new.js)
  ['water', 'Đại Hồng Thuỷ', 'Nước', waterMega],
  ['electric', 'Thiên Lôi Vạn Tia', 'Điện', electricMega],
  ['grass', 'Rừng Thần Trỗi Dậy', 'Cỏ', grassMega],
  ['ice', 'Kỷ Băng Hà', 'Băng', iceMega],
  ['fighting', 'Bách Liên Quyền', 'Giác Đấu', fightingMega],
  ['poison', 'Mưa Axit', 'Độc', poisonMega],
  ['ground', 'Đại Địa Chấn', 'Đất', groundMega],
  ['flying', 'Bão Thần Phong', 'Bay', flyingMega],
  ['psychic', 'Vũ Trụ Tâm Linh', 'Siêu Linh', psychicMega],
  ['bug', 'Đàn Trùng Vương', 'Bọ', bugMega],
  ['rock', 'Thiên Thạch Khổng Lồ', 'Đá', rockMega],
  ['ghost', 'Cổng U Linh', 'Ma', ghostMega],
  ['dragon', 'Long Vương Hống', 'Rồng', dragonMega],
  ['dark', 'Đêm Vĩnh Hằng', 'Bóng Tối', darkMega],
  ['steel', 'Pháo Đài Thép', 'Thép', steelMega],
  ['fairy', 'Phép Màu Thiên Thần', 'Tiên', fairyMega],
].map(([type, name, vn, fn]) => {
  const id = type + '_mega';
  registerSkill(id, { name, short: `Hệ ${vn} · MEGA`, type, tier: 'mega', icon: SVGI[type] }, fn);
  return { id, type, name, vn };
});

/** Dùng lại cho các gói làm lại chiêu mega (3d-skill-fire-new.js…) */
export const MEGAFX = { megaIntro, megaBoom, mega, screenFlash, cloudLayer };
bindMega(MEGAFX);
