/**
 * 3d-skill-light.js — GÓI CHIÊU NHẸ của 18 hệ (mỗi hệ 1 chiêu, ~1–1,8 giây).
 *
 *  Thường   Tốc Kích        — hoá vệt sáng lướt tới, chém vòng cung rồi lướt về
 *  Lửa      Tàn Lửa         — tụ lửa, 3 hoả cầu bay vòng cung, nổ lửa + tàn tro, cháy xém mặt đất
 *  Nước     Súng Nước       — vòi nước 3D chảy cuộn, bắn liên tục, bọt nước bắn tung + gợn sóng
 *  Điện     Điện Giật       — tích điện lách tách quanh người, 3 tia điện liên tiếp, địch bị giật
 *  Cỏ       Lá Dao          — 6 chiếc lá xoay xếp hình quạt rồi lần lượt phóng theo đường cong
 *  Băng     Băng Tiễn       — 3 mũi pha lê băng phóng thẳng, gai băng mọc quanh địch rồi vỡ vụn
 *  Giác Đấu Liên Hoàn Quyền — áp sát, 3 cú đấm liên hoàn với sao va chạm và vệt lực
 *  Độc      Độc Châm        — 3 kim độc, địch nhiễm độc: khói tím + bong bóng sủi lên rồi vỡ
 *  Đất      Địa Chấn        — dậm đất, sóng đá trồi lên chạy tới, đá phun trào hất tung địch
 *  Bay      Phong Nhận      — vỗ cánh, 2 lưỡi gió hình trăng khuyết bắt chéo, lông vũ rơi
 *  Siêu Linh Niệm Lực       — sóng niệm lực, khối cầu năng lượng nhấc bổng & bóp nát địch
 *  Bọ       Bầy Bọ          — bầy đom đóm bay vây quanh địch cắn liên tục rồi lao vào
 *  Đá       Ném Đá          — tảng đá trồi khỏi đất, ném vòng cung, vỡ thành nhiều mảnh
 *  Ma       Bóng Ma         — hoá mờ, bóng đen trườn trên đất tới địch, ma trơi + lửa ma trồi lên
 *  Rồng     Long Tức        — lấy hơi, phun luồng khí rồng loang rộng + 2 dải xoắn
 *  Bóng Tối Cắn Xé          — hàm răng nanh hiện ra và đớp mạnh, vết cào đỏ
 *  Thép     Trảo Thép       — loé sáng kim loại, lao tới cào 3 vệt, tia lửa kim loại bắn tung
 *  Tiên     Gió Tiên        — cơn gió xoắn ốc mang sao & tim lấp lánh, nổ sao
 *
 * Mọi chiêu: màu theo hệ, độ to theo CHIẾN LỰC (ctx.power 0.7–1.9), có âm thanh riêng,
 * xử lý đánh hụt (ctx.missed) và gọi ctx.onImpact() đúng 1 lần lúc trúng đòn chính.
 * Hiệu ứng dựng bằng hình khối nhẹ (ít đa giác) + hệ hạt dùng chung → chạy tốt trên điện thoại.
 */
import { THREE, Core, shake } from './3d-core.js';
import { Sfx } from './3d-sound.js';
import { registerSkill, emit, tween, wait, glow, shockRing, sparkBurst, dust, popText, typeColors, FXU } from './3d-skill.js';
import { bindStatusKit } from './3d-fx-tier.js';

const { ease, stepForward, knockback, dirFlat, canvasTex, bolt, stripeTex } = FXU;
const TX = FXU.textures();                       // glow, ring, sigil, beam (dùng chung với 3d-skill.js)

// ───────────────────────── Tiện ích chung ─────────────────────────
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const C = c => new THREE.Color(c);
const WHITE = C('#ffffff');
const UP = V(0, 1, 0);
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp01 = x => Math.max(0, Math.min(1, x));
const tone = o => Sfx.synth && Sfx.synth.tone(o);
const noise = o => Sfx.synth && Sfx.synth.noise(o);

function add(o, order = 22) { o.renderOrder = order; Core.scene.add(o); return o; }
/** Gỡ khỏi cảnh + giải phóng (bỏ qua hình/vật liệu dùng chung) */
function kill(o) {
  if (!o) return;
  if (o.parent) o.parent.remove(o);
  o.traverse(c => {
    if (c.geometry && !c.isSprite && !c.geometry.userData.shared) c.geometry.dispose();
    const ms = c.material ? (Array.isArray(c.material) ? c.material : [c.material]) : [];
    ms.forEach(m => { if (!m.userData.shared) m.dispose(); });
  });
}
const keep = x => { x.userData.shared = true; return x; };

const GEO = {};
const cylGeo = () => GEO.cyl || (GEO.cyl = keep(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true)));
const planeGeo = () => GEO.plane || (GEO.plane = keep(new THREE.PlaneGeometry(1, 1)));

const addMat = (color, map = null, opacity = 1) => new THREE.MeshBasicMaterial({ color, map, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
const plainMat = (color, map = null, opacity = 1) => new THREE.MeshBasicMaterial({ color, map, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
const crystalMat = (color, emissive) => new THREE.MeshLambertMaterial({ color, emissive, emissiveIntensity: 0.55, transparent: true, opacity: 0.93 });
// đá: bo tròn, bóng mượt (không flatShading) + chút tự phát sáng để mặt khuất không đen kịt
const rockMat = color => new THREE.MeshLambertMaterial({ color, emissive: new THREE.Color(color).multiplyScalar(0.22) });
/** Màu nháy khi trúng đòn: ánh theo màu hệ thay vì trắng loá [4,4,4] */
const tintOf = (c, s = 1.8, base = 1) => [base + c.r * s, base + c.g * s, base + c.b * s];

/** Sprite luôn quay về camera. add=false → hoà trộn thường (khói tối) */
function spr(map, color, size, { add: isAdd = true, opacity = 1, rot = 0 } = {}) {
  const m = new THREE.SpriteMaterial({ map, color, transparent: true, opacity, depthWrite: false, blending: isAdd ? THREE.AdditiveBlending : THREE.NormalBlending, rotation: rot });
  const s = new THREE.Sprite(m);
  s.scale.setScalar(size);
  return add(s, 22);
}
/** Kéo dài 1 khối trụ đơn vị giữa 2 điểm */
const _d = V();
function stretch(m, a, b, r = 1) {
  _d.subVectors(b, a);
  const len = _d.length();
  m.position.lerpVectors(a, b, 0.5);
  m.scale.set(r, Math.max(1e-3, len), r);
  if (len > 1e-5) m.quaternion.setFromUnitVectors(UP, _d.multiplyScalar(1 / len));
}
/** Bezier bậc 2 */
function bez(out, a, c, b, t) {
  const u = 1 - t;
  return out.set(a.x * u * u + 2 * c.x * u * t + b.x * t * t, a.y * u * u + 2 * c.y * u * t + b.y * t * t, a.z * u * u + 2 * c.z * u * t + b.z * t * t);
}
/** 2 trục vuông góc với hướng d (để xoắn ốc / xếp hình quanh đường bay) */
function frame(d) {
  const ref = Math.abs(d.y) > 0.9 ? V(1, 0, 0) : UP;
  const s = V().crossVectors(d, ref).normalize();
  const u = V().crossVectors(s, d).normalize();
  return { s, u };
}

/** Thông số chung của 1 lần ra chiêu */
function setup(ctx) {
  const A = ctx.attacker, T = ctx.target;
  const [c1, c2] = typeColors(ctx.type);
  const dir = dirFlat(A, T);
  return { ctx, A, T, p: ctx.power || 1, missed: !!ctx.missed, c1, c2, dir, side: V(-dir.z, 0, dir.x), type: ctx.type };
}
/** Điểm "miệng" — nơi phóng chiêu ra */
function mouth(S, fwd = 0.2) {
  const A = S.A;
  const o = A.worldCenter(V());
  o.y = A.group.position.y + A.body.position.y + Math.max(0.55, A.height * 0.62);
  return o.addScaledVector(S.dir, A.width * 0.3 + fwd);
}
/** Điểm ngắm: giữa thân địch, hoặc lệch hẳn sang bên khi đánh hụt */
function aim(S) {
  const e = S.T.worldCenter(V());
  if (S.missed) e.addScaledVector(S.side, 1.6 + S.T.width * 0.4).addScaledVector(S.dir, 1.0).setY(S.T.group.position.y + 0.35);
  return e;
}
/** Trúng đòn chính (gọi onImpact → trừ máu) */
function hit(S, at, o = {}) {
  const { k = 1, kb = 0.4, ring = true, sparks = 40, tint = tintOf(S.c2, 2), sound = true } = o;
  const p = S.p * k;
  S.ctx.onImpact && S.ctx.onImpact();
  if (sound) Sfx.impact(S.type, p);
  S.T.flash(tint, 0.2);
  glow(at, S.c2, 2.4 * p, 0.26, { grow: 1.5 });
  glow(at, WHITE, 1.1 * p, 0.12);
  if (sparks) sparkBurst(at, [S.c1, S.c2], Math.round(sparks * p), p);
  if (ring) shockRing(S.T.group.position, S.c1, 0.4, 3 * p, 0.45, true);
  shake(0.2 * p, 0.26);
  // chiêu vừa trở lên: luật hạng (đẩy lùi + vùng ảnh hưởng) thay cho giật lùi nhẹ
  if (S.ctx.tierPush) S.ctx.tierPush(S);
  else if (kb) knockback(S.T, S.dir, kb * S.p);
}
/** Đòn phụ (chưa trừ máu) */
function chip(S, at, k = 0.5) {
  const p = S.p * k;
  S.T.flash(tintOf(S.c2, 1.2, 0.9), 0.08);
  S.T.squash.set(1.12, 0.9);
  glow(at, S.c2, 1.6 * p, 0.16, { grow: 1.4 });
  sparkBurst(at, [S.c1, S.c2], Math.round(18 * p), 0.8 * p);
  Sfx.impact(S.type, p * 0.6);
  shake(0.08 * S.p, 0.1);
}
function missFx(S, at) {
  Sfx.miss();
  if (at) dust(V(at.x, S.T.group.position.y, at.z), 10);
  popText(S.T.worldTop(V()), 'MISS', 'miss');
}
const groundAt = (S, at) => V(at.x, S.T.group.position.y, at.z);

/** Vệt tốc độ (những sợi sáng mảnh kéo dài theo đường lướt) */
function speedLines(a, b, color, p = 1, n = 6) {
  if (a.distanceTo(b) < 0.05) return;
  for (let i = 0; i < n; i++) {
    const off = V(rnd(-0.35, 0.35), rnd(-0.3, 0.35), rnd(-0.35, 0.35)).multiplyScalar(p);
    const aa = V().copy(a).add(off), bb = V().copy(b).add(off);
    const m = add(new THREE.Mesh(cylGeo(), addMat(i % 2 ? color : WHITE, null, 0.9)), 23);
    const r = rnd(0.015, 0.04) * p;
    const s0 = V(), s1 = V();
    tween(0.3, k => {
      s0.lerpVectors(aa, bb, ease.in(k)); s1.lerpVectors(aa, bb, ease.out(Math.min(1, k * 1.8)));
      stretch(m, s0, s1, r); m.material.opacity = 0.9 * (1 - k);
    }).then(() => kill(m));
  }
  emit({ pos: a, count: Math.round(10 * p), speed: [0.5, 1.5], colors: [color, WHITE], life: [0.2, 0.4], size: [0.3 * p, 0], spread: 0.3 });
}
/** Vệt lực toả ra từ 1 điểm */
function burstLines(at, color, p = 1, n = 6, len = 1.4) {
  for (let i = 0; i < n; i++) {
    const d = V(rnd(-1, 1), rnd(-0.6, 1), rnd(-1, 1)).normalize();
    const m = add(new THREE.Mesh(cylGeo(), addMat(i % 2 ? color : WHITE, null, 0.9)), 23);
    const a = V(), b = V();
    tween(0.2, t => {
      a.copy(at).addScaledVector(d, (0.3 + t * 0.8) * p);
      b.copy(at).addScaledVector(d, (0.4 + t * len) * p);
      stretch(m, a, b, 0.03 * p); m.material.opacity = 0.9 * (1 - t);
    }).then(() => kill(m));
  }
}
/** Đá tròn trịa, gồ ghề mềm (Icosahedron chia 2 lần + nhiễu mượt theo hướng → không cạnh sắc, không hở mặt) */
const _rockN = (x, y, z, q) => Math.sin(x * 2.1 + q) * Math.sin(y * 1.7 + q * 1.3) * Math.sin(z * 2.3 + q * 0.7);
function rockGeo(r) {
  const g = new THREE.IcosahedronGeometry(r, 2);
  const pos = g.attributes.position, nrm = g.attributes.normal, q = rnd(0, 20), sq = rnd(0.72, 0.9);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / r, y = pos.getY(i) / r, z = pos.getZ(i) / r;
    const f = 1 + 0.16 * _rockN(x * 1.6, y * 1.6, z * 1.6, q) + 0.07 * _rockN(x * 3.4, y * 3.4, z * 3.4, q + 5);
    pos.setXYZ(i, x * r * f, y * r * f * sq, z * r * f);
    // pháp tuyến mượt: lấy theo hướng toả tâm (hình không chỉ số → computeVertexNormals sẽ ra mặt phẳng góc cạnh)
    const l = Math.hypot(x, y / sq, z) || 1;
    nrm.setXYZ(i, x / l, y / sq / l, z / l);
  }
  nrm.needsUpdate = true;
  return g;
}
/** Bụi mềm cuộn lên (khói nâu nhạt, không cộng sáng) */
function dustPuff(at, p = 1, n = 3, col = '#b89a72') {
  for (let i = 0; i < n; i++) {
    const s = spr(tex('smoke'), C(col), 0.4 * p, { add: false, opacity: 0.55, rot: rnd(0, 6) });
    const off = V(rnd(-0.35, 0.35) * p, rnd(0, 0.2), rnd(-0.35, 0.35) * p);
    s.position.copy(at).add(off);
    const rise = rnd(0.3, 0.8) * p, s0 = rnd(0.5, 0.9) * p, wr = rnd(-1.5, 1.5);
    tween(rnd(0.6, 0.95), (k, dt) => {
      s.position.y += rise * dt * (1 - k);
      s.scale.setScalar(s0 * (1 + ease.out(k) * 1.4));
      s.material.rotation += wr * dt;
      s.material.opacity = 0.55 * (1 - k) * Math.min(1, k * 6);
    }).then(() => kill(s));
  }
}
/** Mảnh vỡ văng ra có trọng lực, nảy trên mặt đất */
function debris(at, groundY, mat, n, r, p = 1, up = [3, 6]) {
  const ch = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 + rnd(-0.3, 0.3);
    const m = add(new THREE.Mesh(rockGeo(r * rnd(0.6, 1.2)), mat), 21);
    m.position.copy(at).add(V(Math.cos(a) * 0.15, 0, Math.sin(a) * 0.15));
    const sp = rnd(1, 2.6) * Math.sqrt(p);
    ch.push({ b: 0, m, v: V(Math.cos(a) * sp, rnd(up[0], up[1]) * Math.sqrt(p), Math.sin(a) * sp), w: V(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)) });
  }
  return tween(0.85, (k, dt) => {
    ch.forEach(c => {
      c.v.y -= 16 * dt;
      c.m.position.addScaledVector(c.v, dt);
      if (c.m.position.y < groundY + 0.05) { if (!c.b) { c.b = 1; if (Math.random() < 0.6) dustPuff(V().copy(c.m.position), r * 2.2, 1); } c.m.position.y = groundY + 0.05; c.v.y *= -0.3; c.v.x *= 0.6; c.v.z *= 0.6; c.w.multiplyScalar(0.6); }
      c.m.rotation.x += c.w.x * dt; c.m.rotation.y += c.w.y * dt; c.m.rotation.z += c.w.z * dt;
      if (k > 0.75) c.m.scale.setScalar(1 - (k - 0.75) / 0.25);
    });
  }).then(() => ch.forEach(c => kill(c.m)));
}
/** Áp sát địch (cận chiến), trả về vị trí đứng đánh (toạ độ cục bộ của body) */
async function dashIn(S, windup = 0.2) {
  const { A, T, dir, side, missed } = S;
  const gap = Math.max(0.9, T.width * 0.5 + A.width * 0.45 + 0.15);
  const reach = V().subVectors(T.group.position, A.group.position); reach.y = 0;
  const local = V().copy(dir).multiplyScalar(Math.max(0, Math.min(reach.length() - gap, reach.length() * 0.6)));
  local.y = Math.max(0, T.group.position.y - A.group.position.y);
  if (missed) local.addScaledVector(side, 1.2);
  await tween(windup, k => { const e = ease.out(k); A.squash.set(1 + 0.15 * e, 1 - 0.12 * e); A.body.position.copy(dir).multiplyScalar(-0.28 * e); });
  Sfx.whoosh(S.p, 0.18);
  const b0 = A.body.position.clone();
  await tween(0.17, k => { A.body.position.lerpVectors(b0, local, ease.out(k)); A.body.position.y += Math.sin(k * Math.PI) * 0.25; A.squash.set(0.85, 1.12); });
  A.body.position.copy(local);
  dust(V().copy(A.group.position).add(local), 8);
  return local;
}
async function dashBack(S, dur = 0.3) {
  const A = S.A, from = A.body.position.clone();
  await tween(dur, k => { A.body.position.copy(from).multiplyScalar(1 - ease.inOut(k)); A.body.position.y += Math.sin(k * Math.PI) * 0.35; });
  A.body.position.set(0, 0, 0);
}

// ───────────────────────── Texture riêng của gói ─────────────────────────
const LT = {};
const MAKERS = {
  star: () => canvasTex(128, (g, s) => {
    const c = s / 2;
    const gr = g.createRadialGradient(c, c, 0, c, c, c * 0.55);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
    g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 10;
    const ray = (a, len, w) => { g.save(); g.translate(c, c); g.rotate(a); g.beginPath(); g.moveTo(0, -len); g.lineTo(w, 0); g.lineTo(0, len); g.lineTo(-w, 0); g.closePath(); g.fill(); g.restore(); };
    ray(0, c * 0.96, c * 0.08); ray(Math.PI / 2, c * 0.96, c * 0.08);
    ray(Math.PI / 4, c * 0.5, c * 0.05); ray(-Math.PI / 4, c * 0.5, c * 0.05);
  }),
  slash: () => canvasTex(256, (g, s) => {
    g.translate(s / 2, s * 0.95);
    g.beginPath();
    g.arc(0, 0, s * 0.78, Math.PI * 1.13, Math.PI * 1.87);
    g.arc(0, s * 0.1, s * 0.74, Math.PI * 1.85, Math.PI * 1.15, true);
    g.closePath();
    const gr = g.createLinearGradient(-s / 2, 0, s / 2, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.shadowColor = '#fff'; g.shadowBlur = 16; g.fill();
  }),
  leaf: () => canvasTex(128, (g, s) => {
    g.translate(s / 2, s / 2);
    g.beginPath(); g.moveTo(-s * 0.46, 0);
    g.quadraticCurveTo(-s * 0.05, -s * 0.34, s * 0.46, 0);
    g.quadraticCurveTo(-s * 0.05, s * 0.34, -s * 0.46, 0); g.closePath();
    const gr = g.createLinearGradient(-s / 2, -s * 0.2, s / 2, s * 0.2);
    gr.addColorStop(0, '#24802a'); gr.addColorStop(0.55, '#5fd34a'); gr.addColorStop(1, '#c8ff8a');
    g.fillStyle = gr; g.fill();
    g.strokeStyle = 'rgba(230,255,200,0.95)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(-s * 0.42, 0); g.lineTo(s * 0.4, 0); g.stroke();
    g.lineWidth = 1.6;
    for (let i = -3; i <= 3; i++) {
      if (!i) continue;
      const x = i * s * 0.1;
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x + s * 0.08, -s * 0.1); g.moveTo(x, 0); g.lineTo(x + s * 0.08, s * 0.1); g.stroke();
    }
  }),
  feather: () => canvasTex(128, (g, s) => {
    g.translate(s / 2, s / 2); g.rotate(-0.5);
    g.beginPath(); g.moveTo(0, -s * 0.45);
    g.quadraticCurveTo(s * 0.18, -s * 0.1, s * 0.05, s * 0.36); g.lineTo(-s * 0.05, s * 0.36);
    g.quadraticCurveTo(-s * 0.18, -s * 0.1, 0, -s * 0.45);
    g.fillStyle = 'rgba(242,247,255,0.96)'; g.fill();
    g.strokeStyle = 'rgba(150,172,215,0.95)'; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(0, -s * 0.42); g.lineTo(0, s * 0.46); g.stroke();
    g.lineWidth = 1; g.strokeStyle = 'rgba(170,190,230,0.6)';
    for (let i = 0; i < 8; i++) { const y = -s * 0.3 + i * s * 0.07; g.beginPath(); g.moveTo(0, y); g.lineTo(s * 0.12, y - s * 0.05); g.moveTo(0, y); g.lineTo(-s * 0.12, y - s * 0.05); g.stroke(); }
  }),
  bubble: () => canvasTex(64, (g, s) => {
    const c = s / 2;
    const gr = g.createRadialGradient(c, c, s * 0.2, c, c, s * 0.48);
    gr.addColorStop(0, 'rgba(255,255,255,0.06)'); gr.addColorStop(0.8, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
    g.fillStyle = 'rgba(255,255,255,0.95)'; g.beginPath(); g.arc(c - s * 0.14, c - s * 0.14, s * 0.07, 0, Math.PI * 2); g.fill();
  }),
  smoke: () => canvasTex(128, (g, s) => {
    for (let i = 0; i < 9; i++) {
      const x = s / 2 + rnd(-0.17, 0.17) * s, y = s / 2 + rnd(-0.17, 0.17) * s, r = rnd(0.18, 0.32) * s;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, s, s);
    }
  }),
  /** Hàm trên: lợi đỏ thẫm mềm + 6 răng nanh cong, thon, có viền sáng (vẽ tay, không khối nón) */
  jaw: () => canvasTex(256, (g, s) => {
    const W = s, H = s / 2, top = H * 0.06;
    g.save(); g.translate(0, s / 4);
    // lợi: dải cong, mép dưới mờ
    const gum = g.createLinearGradient(0, top, 0, top + H * 0.3);
    gum.addColorStop(0, 'rgba(70,6,22,0)'); gum.addColorStop(0.35, 'rgba(150,14,40,0.95)'); gum.addColorStop(1, 'rgba(90,6,24,0)');
    g.fillStyle = gum;
    g.beginPath(); g.moveTo(W * 0.02, top + H * 0.2);
    g.quadraticCurveTo(W / 2, top - H * 0.08, W * 0.98, top + H * 0.2);
    g.lineTo(W * 0.98, top + H * 0.34); g.quadraticCurveTo(W / 2, top + H * 0.06, W * 0.02, top + H * 0.34); g.closePath(); g.fill();
    // răng nanh: cong vào trong, 2 nanh dài ở giữa-hai bên
    const teeth = [[0.13, 0.42, 0.055], [0.27, 0.62, 0.07], [0.41, 0.4, 0.05], [0.59, 0.4, 0.05], [0.73, 0.62, 0.07], [0.87, 0.42, 0.055]];
    g.shadowColor = 'rgba(255,40,80,0.9)'; g.shadowBlur = 14;
    teeth.forEach(([x, h, w], i) => {
      const cx = W * x, base = top + H * (0.2 + 0.16 * Math.pow(x - 0.5, 2) * 4) - H * 0.02, tip = base + H * h;
      const bend = (x - 0.5) * W * -0.07;
      const gr = g.createLinearGradient(0, base, 0, tip);
      gr.addColorStop(0, '#d9cde6'); gr.addColorStop(0.35, '#ffffff'); gr.addColorStop(1, '#f4ecff');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(cx - W * w, base);
      g.quadraticCurveTo(cx - W * w * 0.7 + bend * 0.4, base + (tip - base) * 0.6, cx + bend, tip);
      g.quadraticCurveTo(cx + W * w * 0.8 + bend * 0.6, base + (tip - base) * 0.5, cx + W * w, base);
      g.closePath(); g.fill();
    });
    // vệt sáng dọc mỗi răng
    g.shadowBlur = 0; g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2; g.lineCap = 'round';
    teeth.forEach(([x, h, w]) => {
      const cx = W * x, base = top + H * (0.2 + 0.16 * Math.pow(x - 0.5, 2) * 4), bend = (x - 0.5) * W * -0.07;
      g.beginPath(); g.moveTo(cx - W * w * 0.35, base + H * 0.04); g.quadraticCurveTo(cx - W * w * 0.3 + bend * 0.3, base + H * h * 0.5, cx + bend * 0.7 - W * w * 0.1, base + H * h * 0.8); g.stroke();
    });
    g.restore();
  }),
  heart: () => canvasTex(64, (g, s) => {
    g.translate(s / 2, s / 2 + s * 0.04); g.scale(s / 64, s / 64);
    g.shadowColor = '#fff'; g.shadowBlur = 8; g.fillStyle = '#fff';
    g.beginPath(); g.moveTo(0, 18); g.bezierCurveTo(-27, 2, -18, -22, 0, -8); g.bezierCurveTo(18, -22, 27, 2, 0, 18); g.fill();
  }),
};
const tex = name => LT[name] || (LT[name] = MAKERS[name]());
let _leafMat = null;
const leafMat = () => _leafMat || (_leafMat = keep(new THREE.MeshBasicMaterial({ map: tex('leaf'), transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, depthWrite: false })));

// ════════════════════════════ 18 CHIÊU NHẸ ════════════════════════════

// 1) THƯỜNG — Tốc Kích ─────────────────────────────────────
async function normalLight(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, side, missed } = S;
  const home = A.group.position;
  dust(home, Math.round(8 * p));
  Sfx.charge('normal', p, 0.22);
  await tween(0.22, k => { const e = ease.out(k); A.squash.set(1 + 0.2 * e, 1 - 0.18 * e); A.body.position.copy(dir).multiplyScalar(-0.3 * e); });
  const sg = Math.random() < 0.5 ? -1 : 1;
  const from = A.worldCenter(V());
  const strikeW = missed ? aim(S) : T.worldCenter(V()).addScaledVector(side, sg * (T.width * 0.5 + 0.45)).addScaledVector(dir, -0.15);
  const local = V().subVectors(strikeW, home);
  local.y = Math.max(0, strikeW.y - home.y - A.height * 0.5);
  // hoá thành vệt sáng
  A.flash('white', 0.1);
  Sfx.whoosh(p * 1.2, 0.18);
  speedLines(from, strikeW, c2, p, 7);
  A.setOpacity(0);
  await wait(0.09);
  A.body.position.copy(local);
  A.setOpacity(1);
  A.squash.set(1.2, 0.85);
  glow(A.worldCenter(V()), c2, 1.6 * p, 0.2, { grow: 1.6 });
  // chém vòng cung
  const at = missed ? strikeW : T.worldCenter(V());
  const sl = spr(tex('slash'), c2, 2.4 * p, { rot: sg * 0.6 });
  const sl2 = spr(tex('slash'), WHITE, 1.8 * p, { rot: sg * 0.6, opacity: 0.8 });
  sl.position.copy(at); sl2.position.copy(at);
  tone({ type: 'triangle', f0: 1100, f1: 300, dur: 0.14, vol: 0.12 });
  noise({ dur: 0.14, vol: 0.1, f0: 5000, f1: 1500, q: 1.5 });
  tween(0.24, k => {
    const r = sg * (0.6 - 2.4 * ease.out(k));
    sl.material.rotation = r; sl2.material.rotation = r;
    sl.material.opacity = 1 - k; sl2.material.opacity = 0.8 * (1 - k);
    sl.scale.setScalar(2.4 * p * (0.8 + 0.4 * k)); sl2.scale.setScalar(1.8 * p * (0.8 + 0.4 * k));
  }).then(() => { kill(sl); kill(sl2); });
  if (missed) missFx(S, at); else hit(S, at, { kb: 0.5, sparks: 44 });
  await wait(0.3);
  // lướt về
  speedLines(A.worldCenter(V()), from, c1, p * 0.7, 5);
  A.setOpacity(0);
  await wait(0.08);
  A.body.position.set(0, 0, 0);
  A.setOpacity(1);
  A.squash.set(0.85, 1.15);
  dust(home, 6);
  await wait(0.12);
}

// 2) LỬA — Tàn Lửa ─────────────────────────────────────────
const FIRE = [C('#ff4a14'), C('#ff9a2a'), C('#ffd84a')];
function flameBurst(at, p, big) {
  const k = big ? 1.3 : 0.8;
  emit({ pos: at, count: Math.round(26 * p * k), dir: UP, cone: 0.9, speed: [1, 3.5 * k], colors: FIRE, life: [0.35, 0.8], size: [0.8 * p * k, 0.1], drag: 2.5, gravity: -3, spread: 0.2 });
  emit({ pos: at, count: Math.round(14 * p * k), speed: [3, 6 * k], colors: [FIRE[2], WHITE], life: [0.3, 0.7], size: [0.16 * p, 0], gravity: 4, drag: 1 });
  glow(at, FIRE[0], 2.6 * p * k, 0.3, { grow: 1.6 });
  glow(at, FIRE[2], 1.2 * p * k, 0.16);
}
function scorch(pos, p) {
  const m = add(new THREE.Mesh(planeGeo(), plainMat(C('#1a0d05'), TX.glow, 0.6)), 18);
  m.rotation.x = -Math.PI / 2; m.position.set(pos.x, pos.y + 0.04, pos.z); m.scale.setScalar(2.2 * p);
  tween(1.4, k => { m.material.opacity = 0.6 * (1 - k * k); }).then(() => kill(m));
}
async function fireball(S, from, to, p, i, last) {
  const base = spr(TX.glow, C('#ff4a10'), 1.0 * p, { add: false, opacity: 0.95 });
  const ball = spr(TX.glow, FIRE[1], 0.9 * p), hot = spr(TX.glow, C('#fff2c0'), 0.32 * p);
  const ctrl = V().lerpVectors(from, to, 0.5).addScaledVector(S.side, (i - 1) * 1.1).add(V(0, 0.9 + i * 0.2, 0));
  noise({ dur: 0.32, vol: 0.09, f0: 900, f1: 250, q: 0.8, type: 'lowpass' });
  const pt = V();
  await tween(0.34, k => {
    bez(pt, from, ctrl, to, ease.in(k) * 0.5 + k * 0.5);
    ball.position.copy(pt); hot.position.copy(pt); base.position.copy(pt);
    ball.scale.setScalar(0.9 * p * (1 + Math.sin(Core.time * 40 + i) * 0.12));
    emit({ pos: pt, count: Math.round(4 * p), spread: 0.1, speed: [0.2, 0.8], up: 1.2, colors: FIRE, life: [0.25, 0.5], size: [0.55 * p, 0], drag: 2, gravity: -2 });
  });
  kill(ball); kill(hot); kill(base);
  flameBurst(to, p, last);
  if (S.missed) { if (last) missFx(S, to); return; }
  if (last) { hit(S, to, { tint: [2.6, 1.3, 0.5], kb: 0.45, sparks: 30 }); scorch(S.T.group.position, S.p); }
  else chip(S, to);
}
async function fireLight(ctx) {
  const S = setup(ctx); const { A, p, dir } = S;
  const goBack = await stepForward(A, dir, 0.5);
  const o = mouth(S);
  A.flash('glow', 0.3); A.squash.set(0.9, 1.12);
  const core = spr(TX.glow, C('#ffd27a'), 0.01); core.position.copy(o);
  Sfx.charge('fire', p, 0.4);
  await tween(0.4, k => {
    core.scale.setScalar(0.9 * p * ease.out(k));
    emit({ pos: o, spread: 0.7 * p, count: 2, toward: o, life: [0.3, 0.3], colors: FIRE, size: [0.15, 0.4 * p] });
  });
  kill(core);
  goBack();
  const end = aim(S);
  await Promise.all([0, 1, 2].map(async i => {
    await wait(i * 0.13);
    await fireball(S, o, end, p * (i === 2 ? 1.15 : 0.85), i, i === 2);
  }));
  await wait(0.25);
}

// 3) NƯỚC — Súng Nước ──────────────────────────────────────
function splash(S, at, p) {
  const gp = groundAt(S, at);
  emit({ pos: at, count: Math.round(30 * p), dir: UP, cone: 0.85, speed: [2.5, 5.5], colors: [S.c1, S.c2, WHITE], life: [0.5, 0.9], size: [0.32 * p, 0.08], gravity: 10 });
  [0, 1, 2].forEach(async i => { await wait(i * 0.14); shockRing(gp, i ? S.c1 : WHITE, 0.3, (2.2 + i) * p, 0.6, true); });
  for (let i = 0; i < 4; i++) tone({ type: 'sine', f0: rnd(300, 500), f1: rnd(900, 1400), dur: 0.07, vol: 0.05, delay: i * 0.06 + rnd(0, 0.03) });
}
/** Chuỗi "giọt sáng" mềm bám theo 1 đường cong — thay cho ống TubeGeometry cứng.
 *  Mỗi giọt là sprite tròn mờ; kích thước dao động lệch pha → trông như dòng chảy cuộn. */
function blobChain(n, map, color, size, o = {}) {
  const list = [];
  for (let i = 0; i < n; i++) {
    const s = spr(map, Array.isArray(color) ? color[i % color.length] : color, 0.01, { add: o.add !== false, opacity: o.opacity ?? 1 });
    s.renderOrder = o.order ?? 22; s.visible = false;
    list.push(s);
  }
  return {
    list,
    /** đặt chuỗi trên đoạn [t0,t1] của hàm điểm pt(t,i,out) */
    place(t0, t1, pt, scl = () => 1) {
      const vis = t1 - t0 > 0.002;
      list.forEach((s, i) => {
        s.visible = vis; if (!vis) return;
        const t = t0 + (t1 - t0) * (n > 1 ? i / (n - 1) : 0);
        pt(t, i, s.position);
        s.scale.setScalar(size * scl(t, i));
      });
    },
    fade(op) { list.forEach(s => { s.material.opacity = op; }); },
    kill() { list.forEach(kill); },
  };
}
async function waterLight(ctx) {
  const S = setup(ctx); const { A, p, c1, c2, dir, side, missed } = S;
  const goBack = await stepForward(A, dir, 0.45);
  const o = mouth(S);
  Sfx.charge('water', p, 0.35);
  const orb = spr(TX.glow, c1, 0.01); orb.position.copy(o);
  await tween(0.35, k => {
    orb.scale.setScalar(1.1 * p * ease.out(k));
    emit({ pos: o, spread: 0.6 * p, count: 2, toward: o, life: [0.3, 0.3], colors: [c1, c2, WHITE], size: [0.12, 0.3 * p] });
  });
  const end = aim(S);
  const ctrl = V().lerpVectors(o, end, 0.5); ctrl.y += 0.8 + o.distanceTo(end) * 0.06;
  const curve = new THREE.QuadraticBezierCurve3(o.clone(), ctrl, end.clone());
  const len = o.distanceTo(end);
  const N = Math.max(18, Math.round(len * 5));
  const DEEP = C('#1d6fd8'), FOAM = C('#dff6ff');
  // thân dòng nước: lớp ngoài xanh đậm (hoà trộn thường → không loá trắng) + lõi sáng cộng màu + bọt li ti
  const body = blobChain(N, TX.glow, [c1, DEEP], 0.9 * p, { add: false, opacity: 0.82, order: 21 });
  const core = blobChain(N, TX.glow, [C('#9fdcff'), FOAM], 0.42 * p, { opacity: 0.85, order: 23 });
  const up = V(), tg = V();
  const wob = (t, i, out, amp) => {
    curve.getPoint(t, out);
    const w = Math.sin(Core.time * 23 - i * 0.8) * amp * p * Math.sin(t * Math.PI);
    return out.addScaledVector(side, w).add(up.set(0, Math.cos(Core.time * 19 - i * 1.1) * amp * 0.7 * p, 0));
  };
  // "nhịp chảy": phồng xẹp lan dọc dòng → thấy nước đang tuôn đi
  const pulse = (amp) => (t, i) => (0.55 + 0.45 * Math.sin(t * Math.PI * 0.9 + 0.25)) * (1 + amp * Math.sin(Core.time * 30 - i * 1.3));
  let t0 = 0, t1 = 0;
  const flow = Core.onTick(() => {
    body.place(t0, t1, (t, i, out) => wob(t, i, out, 0.07), pulse(0.18));
    core.place(t0, t1, (t, i, out) => wob(t, i, out, 0.04), pulse(0.3));
    if (t1 - t0 < 0.02) return;
    // tia nước li ti + giọt rơi khỏi dòng
    for (let j = 0; j < 3; j++) {
      const t = t0 + Math.random() * (t1 - t0);
      curve.getTangent(t, tg);
      emit({ pos: curve.getPoint(t), spread: 0.08 * p, count: 1, dir: tg, cone: 0.25, speed: [3, 6], colors: [c2, FOAM, WHITE], life: [0.12, 0.22], size: [0.2 * p, 0.05] });
    }
    if (Math.random() < 0.7) emit({ pos: curve.getPoint(t0 + Math.random() * (t1 - t0)), count: 1, speed: [0.3, 1], up: 0.5, colors: [c1, c2], life: [0.35, 0.55], size: [0.14 * p, 0.04], gravity: 9 });
  });
  noise({ dur: 0.95, vol: 0.1, f0: 2600, f1: 1400, q: 0.5, type: 'highpass' });
  await tween(0.2, k => { t1 = ease.out(k); });
  t1 = 1;
  let chips = 0;
  await tween(0.5, k => {
    emit({ pos: end, count: Math.round(5 * p), dir: V(-dir.x, 1.3, -dir.z).normalize(), cone: 0.7, speed: [2, 4.5], colors: [c1, c2, WHITE], life: [0.4, 0.7], size: [0.28 * p, 0.05], gravity: 9 });
    if (Math.random() < 0.3) glow(end, c1, rnd(0.9, 1.4) * p, 0.14, { grow: 1.3, opacity: 0.45 });
    orb.scale.setScalar(1.1 * p * (1 + Math.sin(Core.time * 30) * 0.1));
    if (!missed && chips < 2 && k > (chips + 1) * 0.3) { chips++; chip(S, end, 0.45); }
  });
  if (missed) missFx(S, end); else hit(S, end, { kb: 0.5, sparks: 24, tint: [1.2, 2, 3.2] });
  splash(S, end, p);
  goBack();
  // đuôi dòng nước rút về phía địch, nhạt dần
  await tween(0.22, k => { t0 = ease.in(k); body.fade(0.82 * (1 - k * 0.6)); core.fade(0.85 * (1 - k * 0.5)); orb.material.opacity = 1 - k; });
  flow(); body.kill(); core.kill(); kill(orb);
  await wait(0.2);
}

// 4) ĐIỆN — Điện Giật ──────────────────────────────────────
async function electricLight(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, missed } = S;
  const Y = [c1, c2, WHITE];
  A.flash('glow', 0.45); A.squash.set(0.88, 1.15);
  Sfx.charge('electric', p, 0.5);
  for (let i = 0; i < 4; i++) {
    const c = A.worldCenter(V());
    const r = Math.max(0.5, A.width * 0.6);
    const a1 = rnd(0, 6.28), a2 = a1 + rnd(1.5, 3);
    bolt(V(c.x + Math.cos(a1) * r, c.y + rnd(-0.4, 0.5) * A.height, c.z + Math.sin(a1) * r),
      V(c.x + Math.cos(a2) * r, c.y + rnd(-0.4, 0.5) * A.height, c.z + Math.sin(a2) * r), c1, 0.45 * p);
    emit({ pos: c, spread: r, count: Math.round(5 * p), speed: [1, 3], colors: Y, life: [0.15, 0.3], size: [0.2 * p, 0] });
    noise({ dur: 0.07, vol: 0.08, f0: 4000, f1: 2500, q: 2 });
    await wait(0.11);
  }
  const goBack = await stepForward(A, dir, 0.4, 0.14);
  const o = mouth(S, 0.1), end = aim(S);
  tone({ type: 'square', f0: 120, f1: 90, dur: 0.55, vol: 0.05 });
  for (let i = 0; i < 3; i++) {
    const last = i === 2;
    bolt(o, end, c1, p * (last ? 1.15 : 0.75));
    if (i === 1) bolt(o, end, c2, p * 0.5);
    glow(o, c2, 1.4 * p, 0.15);
    glow(end, c2, (last ? 2.6 : 1.6) * p, 0.18, { grow: 1.4 });
    Sfx.thunder(0.35 * p);
    if (!missed && !last) chip(S, end, 0.45);
    await wait(0.09);
  }
  goBack();
  if (missed) { missFx(S, end); sparkBurst(end, Y, 14, 0.6); await wait(0.3); return; }
  hit(S, end, { kb: 0, sparks: 40, tint: [3, 3, 1] });
  // bị giật điện: rung + tia lách tách quanh người
  const base = T.body.position.clone();
  await tween(0.45, () => {
    T.body.position.set(base.x + rnd(-0.07, 0.07), base.y, base.z + rnd(-0.07, 0.07));
    if (Math.random() < 0.22) {
      const c = T.worldCenter(V()), r = T.width * 0.5, h = T.height * 0.5;
      bolt(V(c.x + rnd(-r, r), c.y + rnd(-h, h), c.z + rnd(-r, r)), V(c.x + rnd(-r, r), c.y + rnd(-h, h), c.z + rnd(-r, r)), c2, 0.35 * p);
      noise({ dur: 0.05, vol: 0.06, f0: 5000, f1: 3000, q: 2 });
    }
  });
  T.body.position.copy(base);
}

// 5) CỎ — Lá Dao ───────────────────────────────────────────
async function grassLight(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, side, missed } = S;
  const n = 6;
  const home = A.worldCenter(V());
  const leaves = [];
  for (let i = 0; i < n; i++) {
    const m = add(new THREE.Mesh(planeGeo(), leafMat()), 22);
    m.scale.setScalar(0.62 * p);
    m.position.copy(home);
    m.rotation.set(rnd(0, 6), rnd(0, 6), rnd(0, 6));
    leaves.push(m);
  }
  Sfx.charge('grass', p, 0.4);
  A.squash.set(1.1, 0.92);
  const spots = leaves.map((m, i) => V().copy(home).addScaledVector(side, (i - (n - 1) / 2) * 0.45 * p)
    .add(V(0, 0.35 + Math.sin(i / (n - 1) * Math.PI) * 0.6 * p, 0)).addScaledVector(dir, -0.25));
  await tween(0.4, (k, dt) => leaves.forEach((m, i) => {
    m.position.lerpVectors(home, spots[i], ease.back(k));
    m.rotation.z += dt * 9; m.rotation.y += dt * 5;
    if (Math.random() < 0.2) emit({ pos: m.position, count: 1, speed: [0.1, 0.4], colors: [c1, c2], life: [0.2, 0.4], size: [0.2 * p, 0] });
  }));
  stepForward(A, dir, 0.4, 0.15).then(back => back());
  const end0 = aim(S);
  await Promise.all(leaves.map(async (m, i) => {
    await wait(i * 0.07);
    const from = m.position.clone();
    const end = V().copy(end0).add(V(rnd(-0.25, 0.25), rnd(-0.3, 0.3) * Math.max(0.6, T.height * 0.5), rnd(-0.25, 0.25)));
    const ctrl = V().lerpVectors(from, end, 0.5).addScaledVector(side, (i % 2 ? 1 : -1) * rnd(0.8, 1.8) * p).add(V(0, rnd(0.3, 1.0), 0));
    noise({ dur: 0.18, vol: 0.06, f0: 5000, f1: 2000, q: 1.5 });
    const pt = V();
    await tween(0.3, (k, dt) => {
      bez(pt, from, ctrl, end, ease.in(k) * 0.4 + k * 0.6);
      m.position.copy(pt);
      m.rotation.x += dt * 16; m.rotation.y += dt * 11;
      if (Math.random() < 0.6) emit({ pos: pt, count: 1, speed: [0.1, 0.4], colors: [c1, c2], life: [0.2, 0.4], size: [0.25 * p, 0] });
    });
    kill(m);
    emit({ pos: end, count: 8, speed: [1.5, 3.5], colors: [c1, c2], life: [0.4, 0.8], size: [0.2 * p, 0.05], gravity: 4 });
    const last = i === n - 1;
    if (missed) { if (last) missFx(S, end); return; }
    if (last) hit(S, end, { kb: 0.4, sparks: 34, tint: [1.4, 2.6, 1.2] }); else chip(S, end, 0.4);
  }));
  await wait(0.15);
}

// 6) BĂNG — Băng Tiễn ──────────────────────────────────────
function shatter(at, p, c1, c2) {
  emit({ pos: at, count: Math.round(18 * p + 6), speed: [1.5, 4.5], colors: [c1, c2, WHITE], life: [0.35, 0.8], size: [0.22, 0.04], gravity: 7, drag: 1 });
  glow(at, c2, 1.2 * p + 0.4, 0.18);
}
/** Đĩa sáng nằm trên mặt đất (vầng sương giá, vệt cháy…) */
function groundGlow(at, color, size, opacity = 0.8, map = TX.glow, isAdd = true) {
  const m = add(new THREE.Mesh(planeGeo(), (isAdd ? addMat : plainMat)(color, map, opacity)), 20);
  m.rotation.x = -Math.PI / 2; m.position.set(at.x, at.y + 0.05, at.z); m.scale.setScalar(size);
  return m;
}
/** Lấp lánh băng: tia sao nhỏ chớp lên rồi tắt */
function glint(at, color, size, life = 0.4, delay = 0) {
  setTimeout(() => {
    const g = spr(tex('star'), color, 0.01, { rot: rnd(0, 1.5) });
    g.position.copy(at);
    tween(life, (k, dt) => { const e = Math.sin(k * Math.PI); g.scale.setScalar(size * (0.3 + e)); g.material.opacity = e; g.material.rotation += dt * 2; }).then(() => kill(g));
  }, delay * 1000);
}
/** Băng nở quanh chân địch: sương giá lan trên đất, hơi lạnh bốc lên, lấp lánh rồi vỡ vụn */
async function frostBloom(S, gp, p) {
  const { c1, c2 } = S;
  const R = Math.max(0.7, S.T.width * 0.6) * Math.min(1.3, p);
  const H = Math.max(0.8, S.T.height * 0.9);
  const FROST = C('#e8fbff');
  noise({ dur: 0.25, vol: 0.12, f0: 3000, f1: 800, q: 1 });
  tone({ type: 'sine', f0: 1800, f1: 1760, dur: 0.5, vol: 0.05 });
  tone({ type: 'sine', f0: 2700, f1: 2650, dur: 0.4, vol: 0.035, delay: 0.05 });
  shockRing(gp, c1, 0.4, 2.4 * p, 0.45, true);
  // sương giá trên đất: hoà trộn thường (không cộng sáng → không bị loá kem trên nền cát)
  const disc = groundGlow(gp, C('#a9dcff'), 0.1, 0.5, TX.glow, false);
  const rim = groundGlow(gp, C('#e2f6ff'), 0.1, 0.55, TX.ring, false);
  // hơi lạnh: khói trắng xanh cuộn lên quanh địch (hoà trộn thường → mềm, không loá)
  for (let i = 0; i < Math.round(7 * p); i++) {
    const a = i / 7 * Math.PI * 2 + rnd(-0.3, 0.3);
    const m = spr(tex('smoke'), i % 2 ? FROST : C('#bfe6ff'), 0.3, { add: false, opacity: 0, rot: rnd(0, 6) });
    const at = V(gp.x + Math.cos(a) * R * rnd(0.4, 1), gp.y + rnd(0.1, 0.4), gp.z + Math.sin(a) * R * rnd(0.4, 1));
    m.position.copy(at);
    const s0 = rnd(0.6, 1.0) * p, rise = rnd(0.5, 1.1) * H, del = rnd(0, 0.2), wr = rnd(-1, 1);
    tween(0.95 + del, (k, dt) => {
      const kk = Math.max(0, (k * (0.95 + del) - del) / 0.95);
      m.position.y = at.y + rise * ease.out(kk);
      m.scale.setScalar(s0 * (0.6 + kk * 1.2));
      m.material.rotation += wr * dt;
      m.material.opacity = 0.6 * Math.sin(Math.min(1, kk) * Math.PI);
    }).then(() => kill(m));
  }
  emit({ pos: V().copy(gp).setY(gp.y + 0.2), spread: R, flatY: true, count: Math.round(24 * p), speed: [0.3, 1], colors: [c2, WHITE], life: [0.6, 1], size: [0.6 * p, 1.0 * p], drag: 2, up: 0.3 });
  await tween(0.22, k => { const e = ease.out(k); disc.scale.setScalar(R * 2.6 * e); rim.scale.setScalar(R * 2.9 * e); });
  if (!S.missed) { S.T.squash.set(0.92, 1.06); S.T.flash([1.6, 2.4, 3], 0.4); }
  // lấp lánh băng bám quanh thân địch
  for (let i = 0; i < Math.round(9 * p); i++) {
    const a = rnd(0, Math.PI * 2), rr = R * rnd(0.3, 0.9);
    glint(V(gp.x + Math.cos(a) * rr, gp.y + rnd(0.1, H), gp.z + Math.sin(a) * rr), i % 3 ? FROST : c2, rnd(0.35, 0.7) * p, rnd(0.3, 0.5), rnd(0, 0.35));
  }
  const crawl = Core.onTick(() => { if (Math.random() < 0.6) emit({ pos: V(gp.x + rnd(-R, R), gp.y + rnd(0.05, H), gp.z + rnd(-R, R)), count: 1, speed: [0.05, 0.3], colors: [FROST, c2], life: [0.3, 0.5], size: [0.16 * p, 0.02] }); });
  await wait(0.38);
  crawl();
  // vỡ vụn: sương bung ra, mảnh băng li ti rơi
  noise({ dur: 0.35, vol: 0.12, f0: 5000, f1: 1500, q: 0.8 });
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; shatter(V(gp.x + Math.cos(a) * R * 0.7, gp.y + rnd(0.3, H * 0.8), gp.z + Math.sin(a) * R * 0.7), p * 0.5, c1, c2); }
  glow(V().copy(gp).setY(gp.y + H * 0.5), FROST, 2.2 * p, 0.25, { grow: 1.4, opacity: 0.7 });
  await tween(0.35, k => { disc.material.opacity = 0.5 * (1 - k); rim.material.opacity = 0.55 * (1 - k); rim.scale.setScalar(R * 2.9 * (1 + k * 0.3)); });
  kill(disc); kill(rim);
}
async function iceLight(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, side, missed } = S;
  const FROST = C('#e8fbff');
  const goBack = await stepForward(A, dir, 0.5);
  const o = mouth(S, 0.35);
  const end0 = aim(S);
  // 3 "băng tiễn" = lõi sáng + ngôi sao băng xoay + quầng lạnh (không còn khối bát diện góc cạnh)
  const bolts = [0, 1, 2].map(i => {
    const halo = spr(TX.glow, C('#58bfff'), 0.01, { add: false, opacity: 0.55 });
    const core = spr(TX.glow, c1, 0.01, { opacity: 0.9 });
    const star = spr(tex('star'), FROST, 0.01, { rot: i, opacity: 0.9 });
    const pos = V().copy(o).addScaledVector(side, (i - 1) * 0.55 * p).add(V(0, (i === 1 ? 0.35 : 0) * p, 0));
    return { halo, core, star, pos };
  });
  const placeBolt = (b, sc) => { b.halo.position.copy(b.pos); b.core.position.copy(b.pos); b.star.position.copy(b.pos); b.halo.scale.setScalar(0.95 * p * sc); b.core.scale.setScalar(0.4 * p * sc); b.star.scale.setScalar(0.8 * p * sc); };
  Sfx.charge('ice', p, 0.45);
  await tween(0.45, (k, dt) => bolts.forEach((b, i) => {
    placeBolt(b, Math.max(0.01, ease.back(Math.min(1, k * 1.3))) * (1 + 0.08 * Math.sin(Core.time * 24 + i)));
    b.star.material.rotation += dt * 5;
    emit({ pos: b.pos, spread: 0.6 * p, count: 1, toward: b.pos, life: [0.3, 0.3], colors: [c2, WHITE], size: [0.1, 0.25 * p] });
  }));
  tone({ type: 'sine', f0: 2200, f1: 2600, dur: 0.15, vol: 0.06 });
  goBack();
  await Promise.all(bolts.map(async (b, i) => {
    await wait(i * 0.09);
    const from = b.pos.clone();
    const end = V().copy(end0).add(V(rnd(-0.2, 0.2), rnd(-0.2, 0.2), rnd(-0.2, 0.2)));
    const d = V().subVectors(end, from).normalize();
    noise({ dur: 0.15, vol: 0.06, f0: 6000, f1: 3000, q: 2 });
    await tween(0.2, (k, dt) => {
      b.pos.lerpVectors(from, end, ease.in(k)); placeBolt(b, 1);
      b.star.material.rotation += dt * 10;
      // đuôi sương giá: hạt lạnh + khói mảnh tụt lại phía sau
      emit({ pos: b.pos, count: 3, spread: 0.06 * p, dir: V().copy(d).negate(), cone: 0.35, speed: [0.5, 1.6], colors: [c2, FROST, WHITE], life: [0.2, 0.4], size: [0.26 * p, 0] });
      if (Math.random() < 0.5) dustPuff(V().copy(b.pos), 0.45 * p, 1, '#d8f2ff');
    });
    kill(b.halo); kill(b.core); kill(b.star);
    shatter(end, p * 0.6, c1, c2);
    glint(end, FROST, 0.9 * p, 0.3);
    tone({ type: 'sine', f0: rnd(2000, 3000), f1: 1500, dur: 0.12, vol: 0.05 });
    if (!missed && i < 2) chip(S, end, 0.45);
  }));
  if (missed) missFx(S, end0);
  else hit(S, T.worldCenter(V()), { kb: 0, sparks: 20, tint: [1.4, 2.4, 3.2], ring: false });
  await frostBloom(S, missed ? groundAt(S, end0) : T.group.position.clone(), p);
}

// 7) GIÁC ĐẤU — Liên Hoàn Quyền ────────────────────────────
function punchFx(S, at, k) {
  const p = S.p * k;
  const st = spr(tex('star'), S.c2, 0.5 * p, { rot: rnd(0, 3) });
  st.position.copy(at);
  tween(0.22, t => { st.scale.setScalar((0.5 + 1.9 * ease.out(t)) * p); st.material.opacity = 1 - t; }).then(() => kill(st));
  shockRing(at, S.c1, 0.3, 2 * p, 0.25, false);
  burstLines(at, S.c2, p, 6);
  tone({ type: 'square', f0: 170, f1: 55, dur: 0.12, vol: 0.12 * k });
  noise({ dur: 0.08, vol: 0.12 * k, f0: 1500, f1: 400, q: 0.8 });
}
async function fightingLight(ctx) {
  const S = setup(ctx); const { A, T, p, dir, side, missed } = S;
  Sfx.charge('fighting', p, 0.25);
  A.flash('glow', 0.25);
  const local = await dashIn(S, 0.22);
  const spots = [V(0.28, 0.2, 0), V(-0.28, 0.02, 0), V(0, 0.12, 0)];
  for (let i = 0; i < 3; i++) {
    const last = i === 2;
    const jab = V().copy(local).addScaledVector(dir, last ? 0.42 : 0.3);
    await tween(0.05, k => A.body.position.lerpVectors(local, jab, k));
    A.squash.set(1.15, 0.9);
    const at = T.worldCenter(V()).addScaledVector(side, spots[i].x * T.width).add(V(0, spots[i].y * T.height, 0)).addScaledVector(dir, -T.width * 0.25);
    if (missed) at.addScaledVector(side, 1.2);
    punchFx(S, at, last ? 1.4 : 0.8);
    if (missed) { if (last) missFx(S, at); }
    else if (last) hit(S, at, { kb: 0.7, sparks: 30, sound: false });
    else chip(S, at, 0.55);
    await tween(0.07, k => A.body.position.lerpVectors(jab, local, k));
    await wait(last ? 0.15 : 0.05);
  }
  await dashBack(S);
}

// 8) ĐỘC — Độc Châm ────────────────────────────────────────
function bubble(at, color, size) {
  const b = spr(tex('bubble'), color, size * 0.3);
  b.position.copy(at);
  const v = rnd(0.8, 1.6), ph = rnd(0, 6);
  tween(rnd(0.35, 0.6), (k, dt) => {
    b.position.y += dt * v; b.position.x += Math.sin(Core.time * 10 + ph) * dt * 0.3;
    b.scale.setScalar(size * (0.3 + 0.7 * ease.out(k)));
  }).then(() => {
    emit({ pos: b.position, count: 4, speed: [0.5, 1.5], colors: [color, WHITE], life: [0.15, 0.3], size: [0.12, 0] });
    if (Math.random() < 0.5) tone({ type: 'sine', f0: rnd(500, 900), f1: rnd(1200, 1800), dur: 0.06, vol: 0.04 });
    kill(b);
  });
}
async function toxicCloud(S, gp, p, dur, onTarget) {
  const { c1, c2, T } = S;
  const puffs = [];
  for (let i = 0; i < 5; i++) {
    const s = spr(tex('smoke'), C('#4a1f66'), 0.1, { add: false, opacity: 0, rot: rnd(0, 6) });
    s.position.set(gp.x + rnd(-0.6, 0.6) * p, gp.y + rnd(0.3, 1.2) * p, gp.z + rnd(-0.6, 0.6) * p);
    puffs.push({ s, sz: rnd(1.2, 2) * p, v: rnd(0.2, 0.5) });
  }
  let acc = 0;
  await tween(dur, (k, dt) => {
    puffs.forEach(o => {
      o.s.scale.setScalar(o.sz * (0.5 + k * 0.6));
      o.s.material.opacity = 0.6 * Math.sin(k * Math.PI);
      o.s.position.y += dt * o.v; o.s.material.rotation += dt * 0.5;
    });
    acc += dt;
    if (acc > 0.06) {
      acc = 0;
      bubble(V(gp.x + rnd(-0.6, 0.6) * p, gp.y + rnd(0.1, 0.9) * p, gp.z + rnd(-0.6, 0.6) * p), Math.random() < 0.5 ? c1 : c2, rnd(0.3, 0.55) * p);
    }
    if (onTarget && Math.random() < 0.12) T.flash([2, 0.9, 2.6], 0.08);
  });
  puffs.forEach(o => kill(o.s));
}
async function poisonLight(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, side, missed } = S;
  const goBack = await stepForward(A, dir, 0.45);
  const o = mouth(S, 0.2);
  Sfx.charge('poison', p, 0.35);
  const orb = spr(TX.glow, c1, 0.01); orb.position.copy(o);
  await tween(0.35, k => {
    orb.scale.setScalar(0.9 * p * ease.out(k));
    emit({ pos: o, spread: 0.6 * p, count: 2, toward: o, life: [0.3, 0.3], colors: [c1, c2], size: [0.12, 0.3 * p] });
  });
  kill(orb); goBack();
  const end0 = aim(S);
  await Promise.all([0, 1, 2].map(async i => {
    await wait(i * 0.1);
    const from = V().copy(o).addScaledVector(side, (i - 1) * 0.25 * p).add(V(0, (i - 1) * 0.08, 0));
    const end = V().copy(end0).add(V(rnd(-0.2, 0.2), rnd(-0.2, 0.25), rnd(-0.2, 0.2)));
    const d = V().subVectors(end, from).normalize();
    const g = new THREE.ConeGeometry(0.09 * p, 0.95 * p, 6);
    const needle = add(new THREE.Mesh(g, plainMat(C('#8a2ad0'), null, 1)), 23);
    const core = add(new THREE.Mesh(g, addMat(c2, null, 0.9)), 24);
    core.scale.set(0.5, 1.02, 0.5);
    const ng = spr(TX.glow, c1, 0.7 * p, { opacity: 0.8 });
    needle.quaternion.setFromUnitVectors(UP, d); core.quaternion.copy(needle.quaternion);
    tone({ type: 'sawtooth', f0: 1400, f1: 500, dur: 0.12, vol: 0.05 });
    const pt = V();
    await tween(0.2, k => {
      pt.lerpVectors(from, end, ease.in(k) * 0.5 + k * 0.5);
      needle.position.copy(pt); core.position.copy(pt); ng.position.copy(pt);
      emit({ pos: pt, count: 2, speed: [0.1, 0.4], colors: [c1, c2], life: [0.2, 0.4], size: [0.25 * p, 0] });
    });
    kill(needle); kill(ng); core.parent && core.parent.remove(core); core.material.dispose();
    sparkBurst(end, [c1, c2], Math.round(12 * p), 0.6 * p);
    if (!missed && i < 2) chip(S, end, 0.4);
  }));
  if (missed) { missFx(S, end0); await toxicCloud(S, groundAt(S, end0), p * 0.6, 0.6, false); return; }
  hit(S, T.worldCenter(V()), { kb: 0.3, sparks: 20, tint: [2, 0.9, 2.6] });
  await toxicCloud(S, T.group.position.clone(), p, 0.9, true);
}

// 9) ĐẤT — Địa Chấn ────────────────────────────────────────
async function groundLight(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, side, missed } = S;
  const mat = keep(rockMat(C('#9a7650')));
  const home = A.group.position.clone();
  Sfx.charge('ground', p, 0.3);
  await tween(0.3, k => { A.body.position.y = Math.sin(k * Math.PI * 0.5) * 0.9 * p; A.squash.set(0.9, 1.12); });
  await tween(0.12, k => { A.body.position.y = 0.9 * p * (1 - ease.in(k)); });
  A.body.position.y = 0; A.squash.set(1.3, 0.75);
  shake(0.25 * p, 0.25); dust(home, Math.round(18 * p)); shockRing(home, c1, 0.4, 3 * p, 0.5, true);
  tone({ type: 'sine', f0: 90, f1: 40, dur: 0.35, vol: 0.2 });
  noise({ dur: 0.4, vol: 0.14, f0: 400, f1: 120, q: 0.7, type: 'lowpass' });
  // sóng đá chạy trên mặt đất tới địch
  const end = aim(S);
  const gEnd = groundAt(S, end);
  const steps = 6;
  for (let i = 1; i <= steps; i++) {
    const t = i / (steps + 1);
    const at = V().lerpVectors(home, gEnd, t).addScaledVector(side, Math.sin(i * 1.7) * 0.2);
    const r = (0.16 + t * 0.12) * p;
    const m = add(new THREE.Mesh(rockGeo(r), mat), 21);
    m.position.set(at.x, at.y - r, at.z);
    const wx = rnd(-3, 3), wz = rnd(-3, 3), h = 0.45 + t * 0.6;
    tween(0.45, (k, dt) => { m.position.y = at.y - r + Math.sin(k * Math.PI) * h; m.rotation.x += wx * dt; m.rotation.z += wz * dt; }).then(() => kill(m));
    dust(at, 4); dustPuff(V().copy(at).setY(at.y + 0.1), 0.6 * p * (0.7 + t), 1);
    emit({ pos: V().copy(at).setY(at.y + 0.1), count: 5, dir: UP, cone: 0.6, speed: [1.5, 3], colors: [c1, c2], life: [0.3, 0.6], size: [0.18 * p, 0.05], gravity: 8 });
    noise({ dur: 0.12, vol: 0.08, f0: 300, f1: 100, q: 1, type: 'lowpass' });
    await wait(0.06);
  }
  // phun trào dưới chân địch
  shockRing(gEnd, c1, 0.5, 3.6 * p, 0.55, true);
  shake(0.35 * p, 0.35);
  tone({ type: 'sine', f0: 70, f1: 35, dur: 0.5, vol: 0.24 });
  noise({ dur: 0.6, vol: 0.12, f0: 600, f1: 150, q: 0.6, type: 'lowpass' });
  dust(gEnd, Math.round(26 * p)); dustPuff(V().copy(gEnd).setY(gEnd.y + 0.2), 1.1 * p, 4);
  emit({ pos: V().copy(gEnd).setY(gEnd.y + 0.2), count: Math.round(30 * p), dir: UP, cone: 0.5, speed: [3, 6], colors: [c1, c2, C('#6e5434')], life: [0.5, 0.9], size: [0.25 * p, 0.08], gravity: 10 });
  const flying = debris(V().copy(gEnd).setY(gEnd.y + 0.1), gEnd.y, mat, 7, 0.24 * p, p, [4, 7]);
  if (missed) missFx(S, end);
  else {
    hit(S, T.worldCenter(V()), { kb: 0, sparks: 0, tint: [2, 1.6, 1.1], ring: false });
    await tween(0.5, k => { T.body.position.y = Math.sin(k * Math.PI) * 0.8 * p; T.squash.set(0.9, 1.1); });
    T.body.position.y = 0; T.squash.set(1.25, 0.8);
    dust(T.group.position, 12);
  }
  await flying;
  mat.dispose();
}

// 10) BAY — Phong Nhận ─────────────────────────────────────
function feathers(at, n, p) {
  for (let i = 0; i < n; i++) {
    const m = add(new THREE.Mesh(planeGeo(), plainMat(WHITE, tex('feather'), 1)), 22);
    m.scale.setScalar(0.5 * p);
    m.position.copy(at).add(V(rnd(-0.5, 0.5), rnd(0, 0.6), rnd(-0.5, 0.5)));
    const ph = rnd(0, 6), sp = rnd(0.5, 0.9);
    tween(rnd(1, 1.4), (k, dt) => {
      m.position.y -= dt * sp * 0.6; m.position.x += Math.sin(Core.time * 4 + ph) * dt * 0.6;
      m.rotation.z = Math.sin(Core.time * 3 + ph) * 0.8; m.rotation.y += dt * 2;
      m.material.opacity = 1 - k * k;
    }).then(() => kill(m));
  }
}
async function flyingLight(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, missed } = S;
  const goBack = await stepForward(A, dir, 0.55);
  Sfx.charge('flying', p, 0.3);
  await tween(0.32, () => {
    const s = Math.sin(Core.time * 40);
    A.squash.set(1 + s * 0.12, 1 - s * 0.08);
    emit({ pos: A.worldCenter(V()), spread: 0.5, count: 2, dir: V(-dir.x, 0.3, -dir.z), cone: 0.5, speed: [2, 4], colors: [c2, WHITE], life: [0.2, 0.4], size: [0.25 * p, 0] });
  });
  goBack();
  const o = mouth(S, 0.3), end0 = aim(S);
  await Promise.all([-1, 1].map(async (sg, i) => {
    await wait(i * 0.12);
    const end = V().copy(end0).add(V(0, sg * 0.1, 0));
    const from = V().copy(o).add(V(0, -sg * 0.1, 0));
    const d = V().subVectors(end, from).normalize();
    const { s: sd, u } = frame(d);
    const tilt = sg * 0.8;
    const xA = V().copy(sd).multiplyScalar(Math.cos(tilt)).addScaledVector(u, Math.sin(tilt)).normalize();
    const zA = V().crossVectors(xA, d).normalize();
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xA, d, zA));
    const blade = add(new THREE.Mesh(new THREE.RingGeometry(0.6 * p, 1.0 * p, 28, 1, 0.12 * Math.PI, 0.76 * Math.PI), plainMat(c1, TX.beam, 0.9)), 23);
    const edge = add(new THREE.Mesh(new THREE.RingGeometry(0.76 * p, 0.88 * p, 28, 1, 0.2 * Math.PI, 0.6 * Math.PI), addMat(WHITE, null, 0.95)), 24);
    blade.quaternion.copy(q); edge.quaternion.copy(q);
    noise({ dur: 0.3, vol: 0.1, f0: 1200, f1: 4500, q: 3 });
    await tween(0.3, k => {
      const pt = V().lerpVectors(from, end, ease.in(k) * 0.3 + k * 0.7);
      blade.position.copy(pt).addScaledVector(d, -0.4 * p); edge.position.copy(blade.position);
      const sc = 0.7 + k * 0.5; blade.scale.setScalar(sc); edge.scale.setScalar(sc);
      emit({ pos: pt, count: 3, spread: 0.3 * p, speed: [0.2, 0.8], colors: [c1, c2, WHITE], life: [0.2, 0.35], size: [0.25 * p, 0] });
    });
    kill(blade); kill(edge);
    const sl = spr(tex('slash'), c2, 2.2 * p, { rot: sg * 0.9 });
    sl.position.copy(end);
    tween(0.25, k => { sl.material.opacity = 1 - k; sl.scale.setScalar(2.2 * p * (0.9 + 0.3 * k)); }).then(() => kill(sl));
    if (missed) { if (i === 1) missFx(S, end); return; }
    if (i === 1) { hit(S, end, { kb: 0.45, sparks: 30 }); feathers(end, 5, p); }
    else chip(S, end, 0.55);
  }));
  await wait(0.2);
}

// 11) SIÊU LINH — Niệm Lực ─────────────────────────────────
async function psychicLight(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, missed } = S;
  A.flash('glow', 0.6);
  Sfx.charge('psychic', p, 0.5);
  const head = A.worldTop(V()).add(V(0, -0.15, 0));
  for (let i = 0; i < 4; i++) tone({ type: 'sine', f0: 500 + i * 90, f1: 760 + i * 90, dur: 0.18, vol: 0.06, delay: i * 0.11 });
  for (let i = 0; i < 3; i++) { shockRing(head, i % 2 ? c2 : c1, 0.3, 2.2 * p, 0.45, false); await wait(0.12); }
  const end = aim(S);
  [0, 1, 2, 3].forEach(async i => {
    await wait(i * 0.07);
    const r = spr(TX.ring, i % 2 ? c2 : c1, 0.6 * p);
    tween(0.3, k => { r.position.lerpVectors(head, end, ease.out(k)); r.scale.setScalar((0.6 + k * 1.2) * p); r.material.opacity = 1 - k * 0.6; }).then(() => kill(r));
  });
  await wait(0.32);
  if (missed) { shockRing(end, c1, 0.3, 2 * p, 0.4, false); missFx(S, end); await wait(0.3); return; }
  // khối cầu niệm lực bao quanh địch → nhấc bổng, vặn xoắn
  const cR = Math.max(0.8, Math.max(T.width, T.height) * 0.65) * Math.min(1.4, p);
  const rings = [0, 1, 2].map(i => {
    // hoà trộn thường → vòng giữ đúng màu hồng tím, không loá trắng trên nền sáng
    const m = add(new THREE.Mesh(planeGeo(), plainMat(i === 1 ? C('#c86cff') : c1, TX.ring, 0)), 23);
    m.userData.tilt = V(rnd(-1.1, 1.1), rnd(0, 6.28), rnd(-1.1, 1.1));
    m.userData.spin = (i % 2 ? -1 : 1) * rnd(1.6, 2.6);
    return m;
  });
  const shell = spr(TX.glow, C('#e070c0'), 0.01, { add: false, opacity: 0 });
  const inner = spr(TX.glow, c1, 0.01, { opacity: 0 });
  let rs = 0;
  const follow = Core.onTick(dt => {
    const c = T.worldCenter(V());
    rings.forEach((m, i) => {
      const u = m.userData; u.tilt.y += u.spin * dt;
      m.position.copy(c);
      m.rotation.set(u.tilt.x + Math.sin(Core.time * 1.7 + i) * 0.25, u.tilt.y, u.tilt.z);
      m.scale.setScalar(rs * (1.9 + i * 0.22) * (1 + 0.04 * Math.sin(Core.time * 9 + i * 2)));
    });
    shell.position.copy(c); inner.position.copy(c);
  });
  tone({ type: 'sine', f0: 300, f1: 900, dur: 0.6, vol: 0.07 });
  tone({ type: 'triangle', f0: 310, f1: 880, dur: 0.6, vol: 0.04 });
  let fl = 0;
  await tween(0.55, (k, dt) => {
    const e = ease.out(k);
    rs = cR * e; shell.scale.setScalar(cR * 2.6 * e); inner.scale.setScalar(cR * 1.3 * e);
    rings.forEach(m => { m.material.opacity = 0.8 * e; });
    shell.material.opacity = 0.28 * e; inner.material.opacity = 0.22 * e * (1 + 0.3 * Math.sin(Core.time * 14));
    T.body.position.y = 0.6 * p * ease.inOut(k);
    const w = Math.sin(Core.time * 22);
    T.squash.set(1 + w * 0.12, 1 - w * 0.1);
    fl += dt; if (fl > 0.12) { fl = 0; T.flash([2.4, 1.2, 2], 0.06); }
    if (Math.random() < 0.5) { const c = T.worldCenter(V()); emit({ pos: c, spread: cR * 0.9, count: 1, toward: c, life: [0.3, 0.3], colors: [c1, c2, WHITE], size: [0.1, 0.3 * p] }); }
  });
  // bóp nát
  await tween(0.12, k => { rs = cR * (1 - 0.6 * ease.in(k)); shell.scale.setScalar(cR * 2.6 * (1 - 0.6 * k)); inner.scale.setScalar(cR * 1.3 * (1 + k)); inner.material.opacity = 0.22 + 0.5 * k; });
  hit(S, T.worldCenter(V()), { kb: 0, sparks: 44, tint: [2.8, 1.2, 2.2] });
  shockRing(T.worldCenter(V()), c2, 0.5, 3.5 * p, 0.4, false);
  follow(); rings.forEach(kill); kill(shell); kill(inner);
  const y0 = T.body.position.y;
  await tween(0.16, k => { T.body.position.y = y0 * (1 - ease.in(k)); });
  T.body.position.y = 0; T.squash.set(1.25, 0.8); dust(T.group.position, 10);
  await wait(0.15);
}

// 12) BỌ — Bầy Bọ ──────────────────────────────────────────
async function bugLight(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, missed } = S;
  const goBack = await stepForward(A, dir, 0.4);
  const src = A.worldCenter(V());
  const n = Math.round(10 + 4 * p);
  const bugs = [];
  for (let i = 0; i < n; i++) {
    const s = spr(TX.glow, i % 3 ? c1 : c2, 0.5 * p), core = spr(TX.glow, C('#3a5a10'), 0.2 * p, { add: false, opacity: 0.9 });
    s.position.copy(src); core.position.copy(src);
    bugs.push({ s, core, ph: rnd(0, 6.28), r: rnd(0.4, 1) * Math.max(0.6, T.width * 0.6), h: rnd(0.15, 0.95), sp: rnd(5, 9) * (Math.random() < 0.5 ? -1 : 1), delay: i / n * 0.3 });
  }
  tone({ type: 'sawtooth', f0: 210, f1: 235, dur: 1.4, vol: 0.03 });
  tone({ type: 'sawtooth', f0: 330, f1: 300, dur: 1.3, vol: 0.022 });
  noise({ dur: 1.3, vol: 0.04, f0: 600, f1: 700, q: 6 });
  goBack();
  const end = aim(S);
  const ctr = () => (missed ? end : T.worldCenter(V()));
  const T1 = 0.5, T2 = 0.65;
  let bites = 0;
  await tween(T1 + T2, k => {
    const t = k * (T1 + T2), c = ctr();
    bugs.forEach(b => {
      const a = b.ph + Core.time * b.sp;
      const orbit = V(c.x + Math.cos(a) * b.r, c.y + (b.h - 0.5) * Math.max(0.8, T.height), c.z + Math.sin(a) * b.r);
      const lt = clamp01((t - b.delay) / (T1 - 0.1));
      const wob = V(Math.sin(Core.time * 13 + b.ph) * 0.3, Math.sin(Core.time * 17 + b.ph * 2) * 0.25, Math.cos(Core.time * 11 + b.ph) * 0.3).multiplyScalar(1 - lt);
      b.s.position.lerpVectors(src, orbit, ease.inOut(lt)).add(wob);
      b.core.position.copy(b.s.position);
      if (Math.random() < 0.15) emit({ pos: b.s.position, count: 1, speed: [0.1, 0.3], colors: [c1, c2], life: [0.15, 0.3], size: [0.14 * p, 0] });
    });
    if (!missed && t > T1 + bites * 0.2 && bites < 3) {
      bites++;
      chip(S, V().copy(c).add(V(rnd(-0.3, 0.3) * T.width, rnd(-0.3, 0.3) * T.height, rnd(-0.3, 0.3) * T.width)), 0.35);
    }
  });
  const c = ctr();
  const starts = bugs.map(b => b.s.position.clone());
  await tween(0.14, k => bugs.forEach((b, i) => { b.s.position.lerpVectors(starts[i], c, ease.in(k)); b.core.position.copy(b.s.position); }));
  bugs.forEach(b => { kill(b.s); kill(b.core); });
  if (missed) { missFx(S, c); sparkBurst(c, [c1, c2], 14, 0.6); }
  else hit(S, c, { kb: 0.4, sparks: 46 });
  await wait(0.25);
}

// 13) ĐÁ — Ném Đá ──────────────────────────────────────────
async function rockLight(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, side, missed } = S;
  const mat = keep(rockMat(C('#a07e55')));
  const r = 0.45 * p;
  const front = V().copy(A.group.position).addScaledVector(dir, A.width * 0.5 + 0.6).addScaledVector(side, 0.3);
  const rock = add(new THREE.Mesh(rockGeo(r), mat), 21);
  rock.position.set(front.x, front.y - r, front.z);
  const aura = spr(TX.glow, c1, 2.4 * r, { opacity: 0.45 });
  Sfx.charge('rock', p, 0.45);
  noise({ dur: 0.45, vol: 0.1, f0: 350, f1: 150, q: 0.8, type: 'lowpass' });
  dust(front, 10); dustPuff(V().copy(front).setY(front.y + 0.15), 0.8 * p, 3);
  A.squash.set(0.9, 1.15);
  const lift = r + 1.2 + A.height * 0.4;
  await tween(0.45, (k, dt) => {
    rock.position.y = front.y - r + ease.back(k) * lift;
    rock.rotation.y += dt * 3; rock.rotation.x += dt * 1.5;
    aura.position.copy(rock.position);
    if (Math.random() < 0.4) emit({ pos: rock.position, spread: r * 0.8, count: 1, speed: [0.1, 0.4], colors: [c1, c2], life: [0.3, 0.6], size: [0.14 * p, 0.04], gravity: 6 });
  });
  const goBack = await stepForward(A, dir, 0.4, 0.14);
  goBack();
  const from = rock.position.clone(), end = aim(S);
  const ctrl = V().lerpVectors(from, end, 0.5); ctrl.y += 1.6 + from.distanceTo(end) * 0.1;
  Sfx.whoosh(p, 0.4);
  await tween(0.45, (k, dt) => {
    bez(rock.position, from, ctrl, end, ease.in(k) * 0.3 + k * 0.7);
    rock.rotation.x += dt * 9; rock.rotation.z += dt * 6;
    aura.position.copy(rock.position);
    if (Math.random() < 0.5) emit({ pos: rock.position, count: 1, speed: [0.1, 0.3], colors: [c1, c2], life: [0.3, 0.5], size: [0.3 * p, 0.05] });
    if (Math.random() < 0.25) dustPuff(V().copy(rock.position), 0.5 * p, 1);
  });
  kill(rock); kill(aura);
  tone({ type: 'sine', f0: 110, f1: 45, dur: 0.3, vol: 0.2 });
  noise({ dur: 0.45, vol: 0.14, f0: 1200, f1: 200, q: 0.6, type: 'lowpass' });
  const gy = S.T.group.position.y;
  if (missed) missFx(S, end); else hit(S, end, { kb: 0.55, sparks: 24, tint: [2, 1.7, 1.2] });
  dust(groundAt(S, end), Math.round(20 * p)); dustPuff(V().copy(groundAt(S, end)).setY(gy + 0.25), 1.0 * p, 4);
  await debris(end, gy, mat, 9, 0.16 * p, p, [2.5, 5]);
  mat.dispose();
}

// 14) MA — Bóng Ma ─────────────────────────────────────────
async function ghostLight(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, missed } = S;
  const D = [c1, c2, C('#3a1a6a')];
  A.flash([0.8, 0.6, 1.6], 0.5);
  A.setOpacity(0.5);
  tone({ type: 'sine', f0: 700, f1: 260, dur: 0.9, vol: 0.07 });
  tone({ type: 'sine', f0: 720, f1: 280, dur: 0.9, vol: 0.05, delay: 0.06 });
  const home = A.group.position.clone();
  const shadow = add(new THREE.Mesh(planeGeo(), plainMat(C('#12061e'), TX.glow, 0)), 19);
  const rim = add(new THREE.Mesh(planeGeo(), addMat(c1, TX.ring, 0)), 19);
  shadow.rotation.x = rim.rotation.x = -Math.PI / 2;
  shadow.position.set(home.x, home.y + 0.05, home.z); rim.position.copy(shadow.position);
  await tween(0.35, k => {
    const s = 1.7 * p * ease.out(k);
    shadow.scale.setScalar(s); rim.scale.setScalar(s);
    shadow.material.opacity = 0.9 * k; rim.material.opacity = 0.6 * k;
    A.squash.set(1 + 0.1 * k, 1 - 0.15 * k);
    emit({ pos: V().copy(home).setY(home.y + 0.1), spread: 0.6 * p, flatY: true, count: 2, dir: UP, cone: 0.3, speed: [0.6, 1.4], colors: D, life: [0.4, 0.8], size: [0.4 * p, 0.1] });
  });
  // bóng đen trườn trên mặt đất tới địch
  const end = aim(S);
  const g0 = shadow.position.clone(), g1 = V(end.x, T.group.position.y + 0.05, end.z);
  noise({ dur: 0.5, vol: 0.08, f0: 200, f1: 1200, q: 1.5 });
  await tween(0.45, k => {
    shadow.position.lerpVectors(g0, g1, ease.inOut(k)); rim.position.copy(shadow.position);
    const s = 1.3 * p * (1 + Math.sin(k * Math.PI) * 0.35); shadow.scale.setScalar(s); rim.scale.setScalar(s);
    emit({ pos: V().copy(shadow.position).setY(shadow.position.y + 0.1), spread: 0.4 * p, flatY: true, count: 2, dir: UP, cone: 0.3, speed: [0.6, 1.4], colors: D, life: [0.4, 0.8], size: [0.45 * p, 0.1] });
  });
  // ma trơi xoay quanh + lửa ma trồi lên từ bóng
  const wisps = [0, 1, 2].map(() => spr(TX.glow, c2, 0.5 * p));
  const wc = wisps.map(() => spr(TX.glow, WHITE, 0.16 * p));
  await tween(0.55, k => {
    const c = missed ? end : T.worldCenter(V());
    const rr = (0.9 - 0.6 * k) * Math.max(0.6, T.width * 0.7) * Math.min(1.3, p);
    wisps.forEach((w, i) => {
      const a = Core.time * 5 + i * 2.09;
      w.position.set(c.x + Math.cos(a) * rr, c.y + Math.sin(Core.time * 3 + i) * 0.3 + (k - 0.5) * 0.6, c.z + Math.sin(a) * rr);
      w.scale.setScalar(0.5 * p * (1 + Math.sin(Core.time * 20 + i) * 0.15));
      wc[i].position.copy(w.position);
      emit({ pos: w.position, count: 2, speed: [0.1, 0.5], up: 0.8, colors: D, life: [0.3, 0.6], size: [0.35 * p, 0], gravity: -1 });
    });
    emit({ pos: V().copy(shadow.position).setY(shadow.position.y + 0.1), spread: 0.5 * p, flatY: true, count: 3, dir: UP, cone: 0.25, speed: [1.5, 3], colors: D, life: [0.35, 0.7], size: [0.6 * p, 0.1], gravity: -1 });
  });
  wisps.forEach(kill); wc.forEach(kill);
  A.setOpacity(1);
  if (missed) missFx(S, end);
  else {
    hit(S, T.worldCenter(V()), { kb: 0.35, sparks: 30, tint: [1.4, 0.8, 2.6] });
    const puff = spr(tex('smoke'), C('#1e0a33'), 1.2 * p, { add: false, opacity: 0.7 });
    puff.position.copy(T.worldCenter(V()));
    tween(0.5, k => { puff.scale.setScalar((1.2 + k * 1.4) * p); puff.material.opacity = 0.7 * (1 - k); }).then(() => kill(puff));
  }
  await tween(0.35, k => { shadow.material.opacity = 0.9 * (1 - k); rim.material.opacity = 0.6 * (1 - k); });
  kill(shadow); kill(rim);
}

// 15) RỒNG — Long Tức ──────────────────────────────────────
async function dragonLight(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, missed } = S;
  const DR = [c1, c2, C('#4ad8ff'), C('#8a5aff')];
  Sfx.charge('dragon', p, 0.4);
  const o0 = mouth(S, 0.1);
  await tween(0.35, k => {
    A.body.position.copy(dir).multiplyScalar(-0.3 * ease.out(k));
    A.squash.set(0.88, 1.15);
    emit({ pos: o0, spread: 0.9 * p, count: 2, toward: o0, life: [0.3, 0.3], colors: DR, size: [0.1, 0.3 * p] });
  });
  tone({ type: 'sawtooth', f0: 170, f1: 70, dur: 0.85, vol: 0.09 });
  noise({ dur: 0.85, vol: 0.11, f0: 900, f1: 260, q: 0.6, type: 'lowpass' });
  await tween(0.1, k => A.body.position.copy(dir).multiplyScalar(-0.3 + 0.6 * k));
  const o = mouth(S, 0.1), end = aim(S);
  const L = o.distanceTo(end), d = V().subVectors(end, o).normalize();
  const { s: sd, u } = frame(d);
  // 2 dải xoắn rồng = chuỗi đốm sáng mềm chạy xoắn (không còn ống cứng)
  const helix = (j, t, i, out) => {
    const r = (0.12 + 0.38 * Math.sin(t * Math.PI)) * p, a = t * Math.PI * 4 + j * Math.PI - Core.time * 9;
    return out.lerpVectors(o, end, t).addScaledVector(sd, Math.cos(a) * r).addScaledVector(u, Math.sin(a) * r);
  };
  const NS = Math.max(22, Math.round(L * 7));
  const strands = [0, 1].map(j => blobChain(NS, TX.glow, j ? [c2, C('#8a5aff')] : [c1, C('#4ad8ff')], 0.34 * p, { opacity: 0.9, order: 23 }));
  let sa = 0, sb = 0;
  const twist = Core.onTick(() => strands.forEach((ch, j) => ch.place(sa, sb, (t, i, out) => helix(j, t, i, out), (t, i) => 0.6 + 0.4 * Math.sin(t * Math.PI) + 0.2 * Math.sin(Core.time * 26 - i))));
  let chips = 0, puffT = 0;
  const breathPuff = (a, b) => {
    const s = spr(tex('smoke'), Math.random() < 0.5 ? C('#5a3ae0') : C('#2a8ad8'), 0.3 * p, { add: false, opacity: 0.75, rot: rnd(0, 6) });
    const off = V(rnd(-0.2, 0.2), rnd(-0.2, 0.2), rnd(-0.2, 0.2));
    tween(0.45, k => { s.position.lerpVectors(a, b, ease.out(k)).add(off); s.scale.setScalar((0.3 + k * 1.3) * p); s.material.opacity = 0.75 * (1 - k * k); }).then(() => kill(s));
  };
  await tween(0.6, k => {
    sb = ease.out(Math.min(1, k * 2.2));
    if (Math.random() < 0.6) { const j = Math.random() < 0.5 ? 0 : 1; emit({ pos: helix(j, Math.random() * sb, 0, V()), count: 1, speed: [0.2, 0.8], colors: DR, life: [0.25, 0.45], size: [0.22 * p, 0] }); }
    emit({ pos: o, count: Math.round(4 * p), dir: d, cone: 0.22, speed: [L * 1.2, L * 1.8], colors: DR, life: [0.45, 0.6], size: [0.3 * p, 0.8 * p], drag: 0.6 });
    puffT += 1; if (puffT % 3 === 0) breathPuff(o, end, k);
    A.squash.set(1.08, 0.94);
    if (!missed && k > 0.35 && chips < 2 && k > 0.35 + chips * 0.2) { chips++; chip(S, end, 0.45); }
  });
  A.body.position.set(0, 0, 0);
  if (missed) missFx(S, end);
  else {
    hit(S, end, { kb: 0.5, sparks: 40, tint: [1.8, 1.4, 3] });
    emit({ pos: end, count: Math.round(30 * p), speed: [2, 5], colors: DR, life: [0.4, 0.8], size: [0.6 * p, 0.1], drag: 2 });
  }
  await tween(0.3, k => { sa = k; strands.forEach(ch => ch.fade(0.9 * (1 - k))); });
  twist(); strands.forEach(ch => ch.kill());
}

// 16) BÓNG TỐI — Cắn Xé ────────────────────────────────────
async function darkLight(ctx) {
  const S = setup(ctx); const { A, T, p, dir, missed } = S;
  const RED = C('#ff2a4a');
  const goBack = await stepForward(A, dir, 0.6, 0.18);
  A.flash([0.6, 0.4, 0.5], 0.5);
  for (let i = 0; i < 3; i++) {
    const s = spr(tex('smoke'), C('#160a10'), 0.8 * p, { add: false, opacity: 0.6, rot: rnd(0, 6) });
    s.position.copy(A.worldCenter(V())).add(V(rnd(-0.4, 0.4), rnd(-0.3, 0.3), rnd(-0.4, 0.4)));
    tween(0.6, k => { s.scale.setScalar((0.8 + k) * p); s.material.opacity = 0.6 * (1 - k); s.position.y += 0.01; }).then(() => kill(s));
  }
  tone({ type: 'sawtooth', f0: 120, f1: 90, dur: 0.4, vol: 0.06 });
  const end = missed ? aim(S) : T.worldCenter(V());
  const cam = Core.camera;
  const toCam = V().subVectors(cam.position, end).normalize();
  const center = V().copy(end).addScaledVector(toCam, Math.max(0.4, T.width * 0.45));
  const size = Math.max(0.9, Math.max(T.width, T.height) * 0.6) * Math.min(1.4, p);
  const jawMat = keep(plainMat(WHITE, tex('jaw'), 0)); jawMat.depthTest = false;   // không bị mặt đất cắt mất hàm dưới
  const jaw = sign => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(planeGeo(), jawMat);
    m.scale.set(size * 2.1, size * 2.1, 1);         // texture vuông, hàm nằm ở nửa giữa
    m.position.y = sign * size * 0.3;
    if (sign < 0) m.rotation.z = Math.PI;             // hàm dưới = hàm trên lật ngược
    m.renderOrder = 24;
    g.add(m);
    return g;
  };
  const top = jaw(1), bot = jaw(-1);
  [top, bot].forEach(g => { g.quaternion.copy(cam.quaternion); g.position.copy(center); Core.scene.add(g); });
  // bóng tối mờ phía sau hàm cho răng nổi khối
  const shade = spr(tex('smoke'), C('#12040a'), 0.1, { add: false, opacity: 0 });
  shade.position.copy(center).addScaledVector(toCam, -0.05);
  const up = V().setFromMatrixColumn(cam.matrixWorld, 1).normalize();
  const open = size * 0.6;
  const red = spr(TX.glow, RED, 0.1, { opacity: 0.5 });
  red.position.copy(center);
  await tween(0.2, k => {
    const e = ease.out(k);
    jawMat.opacity = e; shade.material.opacity = 0.55 * e; shade.scale.setScalar(size * 2.4 * e);
    top.position.copy(center).addScaledVector(up, open * (0.6 + 0.4 * e));
    bot.position.copy(center).addScaledVector(up, -open * (0.6 + 0.4 * e));
    red.scale.setScalar(size * 2 * e);
  });
  await wait(0.08);
  noise({ dur: 0.08, vol: 0.18, f0: 4000, f1: 1500, q: 1 });
  tone({ type: 'square', f0: 220, f1: 55, dur: 0.14, vol: 0.13 });
  await tween(0.07, k => {
    top.position.copy(center).addScaledVector(up, open * (1 - ease.in(k) * 0.95));
    bot.position.copy(center).addScaledVector(up, -open * (1 - ease.in(k) * 0.95));
  });
  goBack();
  if (missed) missFx(S, end);
  else {
    hit(S, end, { kb: 0.5, sparks: 30, tint: [2.6, 0.7, 0.8], sound: false });
    [-0.7, 0.7].forEach(r => {
      const sl = spr(tex('slash'), RED, 2 * size, { rot: r });
      sl.position.copy(center);
      tween(0.3, k => { sl.material.opacity = 1 - k; sl.scale.setScalar(2 * size * (0.9 + 0.3 * k)); }).then(() => kill(sl));
    });
  }
  shake(0.2 * p, 0.2);
  await wait(0.12);
  await tween(0.22, k => { jawMat.opacity = 1 - k; shade.material.opacity = 0.55 * (1 - k); red.material.opacity = 0.5 * (1 - k); });
  [top, bot].forEach(kill); kill(red); kill(shade); jawMat.dispose();
}

// 17) THÉP — Trảo Thép ─────────────────────────────────────
async function steelLight(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, missed } = S;
  const gl = spr(tex('star'), WHITE, 0.1);
  gl.position.copy(A.worldTop(V())).addScaledVector(dir, 0.15);
  tone({ type: 'sine', f0: 2600, f1: 2560, dur: 0.5, vol: 0.06 });
  tone({ type: 'sine', f0: 3900, f1: 3860, dur: 0.35, vol: 0.04 });
  Sfx.charge('steel', p, 0.3);
  A.flash('glow', 0.3);
  await tween(0.3, k => { gl.scale.setScalar(1.5 * p * Math.sin(k * Math.PI)); gl.material.rotation = k * 2; });
  kill(gl);
  await dashIn(S, 0.16);
  const at = missed ? aim(S) : T.worldCenter(V());
  const cam = Core.camera;
  const right = V().setFromMatrixColumn(cam.matrixWorld, 0).normalize();
  const up = V().setFromMatrixColumn(cam.matrixWorld, 1).normalize();
  const rot = -0.85;
  const perp = V().copy(right).multiplyScalar(-Math.sin(rot)).addScaledVector(up, Math.cos(rot));
  noise({ dur: 0.15, vol: 0.12, f0: 6000, f1: 3000, q: 4 });
  A.body.position.addScaledVector(dir, 0.3);
  for (let i = -1; i <= 1; i++) {
    const u = spr(tex('slash'), C('#1e2a44'), 1, { rot, add: false, opacity: 0.85 });
    const s = spr(tex('slash'), i ? c2 : WHITE, 1, { rot });
    u.position.copy(at).addScaledVector(perp, i * 0.36 * p); s.position.copy(u.position);
    const L = 2.8 * p, H = 1.4 * p;
    tween(0.42, k => {
      const a = clamp01(k / 0.3);
      s.scale.set(L * (0.2 + 0.8 * ease.out(a)), H, 1); u.scale.set(s.scale.x * 1.05, H * 1.25, 1);
      s.material.opacity = k < 0.3 ? 1 : 1 - (k - 0.3) / 0.7; u.material.opacity = 0.85 * s.material.opacity;
    }).then(() => { kill(s); kill(u); });
  }
  emit({ pos: at, count: Math.round(36 * p), speed: [3, 7], colors: [WHITE, C('#ffe9a0'), c1], life: [0.3, 0.7], size: [0.18 * p, 0], gravity: 9, drag: 0.5 });
  tone({ type: 'triangle', f0: 1800, f1: 1750, dur: 0.6, vol: 0.07 });
  tone({ type: 'sine', f0: 2700, f1: 2690, dur: 0.8, vol: 0.05 });
  if (missed) missFx(S, at);
  else hit(S, at, { kb: 0.5, sparks: 20, tint: [3, 3, 3.4], sound: false });
  await wait(0.22);
  await dashBack(S);
}

// 18) TIÊN — Gió Tiên ──────────────────────────────────────
async function fairyLight(ctx) {
  const S = setup(ctx); const { A, T, p, c1, c2, dir, missed } = S;
  const goBack = await stepForward(A, dir, 0.45);
  [1318, 1568, 1976, 2637, 3136].forEach((f, i) => tone({ type: 'sine', f0: f, f1: f, dur: 0.25, vol: 0.05, delay: i * 0.07 }));
  A.flash('glow', 0.5);
  Sfx.charge('fairy', p, 0.3);
  const o = mouth(S, 0.2), end = aim(S);
  const d = V().subVectors(end, o).normalize();
  const { s: sd, u } = frame(d);
  const n = Math.round(14 + 6 * p);
  const items = [];
  for (let i = 0; i < n; i++) {
    const heart = i % 4 === 0;
    const s = heart ? spr(tex('heart'), C('#ff5aa8'), 0.01, { add: false }) : spr(tex('star'), i % 2 ? c1 : (i % 3 ? C('#ffd6ef') : WHITE), 0.01, { rot: rnd(0, 6) });
    s.position.copy(o);
    items.push({ s, heart, ph: i / n * Math.PI * 2, d: i / n * 0.35, sz: (heart ? 0.42 : 0.55) * p * rnd(0.8, 1.2) });
  }
  goBack();
  const DUR = 0.75;
  let landed = 0;
  await tween(DUR + 0.35, (k, dt) => {
    const t = k * (DUR + 0.35);
    items.forEach(it => {
      const lt = clamp01((t - it.d) / DUR);
      const ang = it.ph + lt * Math.PI * 3;
      const r = (0.15 + Math.sin(lt * Math.PI) * 0.7) * p;
      it.s.position.lerpVectors(o, end, ease.inOut(lt)).addScaledVector(sd, Math.cos(ang) * r).addScaledVector(u, Math.sin(ang) * r);
      const tw = 0.75 + Math.sin(Core.time * 18 + it.ph * 5) * 0.25;
      it.s.scale.setScalar(lt <= 0 || lt >= 1 ? 0.001 : it.sz * tw * Math.min(1, lt * 6));
      if (!it.heart) it.s.material.rotation += dt * 3;
      if (lt > 0 && lt < 1 && Math.random() < 0.25) emit({ pos: it.s.position, count: 1, speed: [0.1, 0.3], colors: [c1, c2, WHITE], life: [0.3, 0.5], size: [0.16 * p, 0] });
      if (lt >= 1 && !it.done) {
        it.done = true; landed++;
        if (!missed && landed % 7 === 0) chip(S, end, 0.35);
        if (landed % 3 === 0) tone({ type: 'sine', f0: rnd(1800, 3200), f1: rnd(2400, 3600), dur: 0.08, vol: 0.03 });
      }
    });
  });
  items.forEach(it => kill(it.s));
  if (missed) missFx(S, end);
  else {
    hit(S, end, { kb: 0.35, sparks: 30, tint: [2.6, 1.8, 2.4] });
    [1568, 1976, 2349].forEach(f => tone({ type: 'sine', f0: f, f1: f, dur: 0.5, vol: 0.04 }));
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      const dd = V().addScaledVector(sd, Math.cos(a)).addScaledVector(u, Math.sin(a));
      const st = spr(tex('star'), i % 2 ? c1 : WHITE, 0.4 * p);
      tween(0.45, k => { st.position.copy(end).addScaledVector(dd, ease.out(k) * 1.4 * p); st.material.opacity = 1 - k; st.material.rotation = k * 4; }).then(() => kill(st));
    }
  }
  await wait(0.2);
}

// ───────────────────────── Đăng ký ─────────────────────────
const SVGI = {
  normal: '<path d="M3 8h8M2 12h11M3 16h8"/><path d="M15 6l5 6-5 6"/>',
  fire: '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-5 3-7 1 2 2 3 3 3 0-3-1-5 0-7z"/>',
  water: '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/><path d="M9 14a3 3 0 0 0 3 3"/>',
  electric: '<path d="M13 2L5 13h6l-1 9 8-12h-6z"/>',
  grass: '<path d="M5 19C5 9 11 4 20 4c0 9-5 15-15 15z"/><path d="M5 19l9-9"/>',
  ice: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17l17.4-10"/><path d="M9 4l3 2 3-2M9 20l3-2 3 2"/>',
  fighting: '<rect x="5" y="8" width="13" height="10" rx="3"/><path d="M9 8v4M13 8v4M5 12h4"/>',
  poison: '<path d="M4 20L15 9"/><path d="M15 9l5-5-1 6z"/><circle cx="8" cy="7" r="2"/><circle cx="17" cy="17" r="2.5"/>',
  ground: '<path d="M2 19h20"/><path d="M4 19l3-6 3 3 3-7 3 5 2-2 2 7"/>',
  flying: '<path d="M4 16c4-8 12-10 16-8-5 0-10 3-12 9z"/><path d="M3 20h8"/>',
  psychic: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/>',
  bug: '<ellipse cx="12" cy="14" rx="4" ry="6"/><path d="M12 8V5M9 3l3 3 3-3M8 12H4M8 16H4M16 12h4M16 16h4"/>',
  rock: '<path d="M4 16l3-8 6-3 6 5 1 7-8 3z"/><path d="M7 8l5 4 8-2M12 12v8"/>',
  ghost: '<path d="M6 20V11a6 6 0 0 1 12 0v9l-2-2-2 2-2-2-2 2-2-2z"/><circle cx="10" cy="11" r="1"/><circle cx="14" cy="11" r="1"/>',
  dragon: '<path d="M3 10c3-5 6 5 9 0s6 5 9 0"/><path d="M3 15c3-5 6 5 9 0s6 5 9 0"/>',
  dark: '<path d="M3 5h18l-3 6-2-4-2 6-2-6-2 4z"/><path d="M3 19h18l-3-5-2 3-2-4-2 4-2-3z"/>',
  steel: '<path d="M5 20L15 4M9 21L19 6M13 22l8-12"/>',
  fairy: '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/><path d="M19 3v4M17 5h4"/>',
};
/** Danh sách chiêu nhẹ (thứ tự 18 hệ) — dùng cho trang xem thử */
export const LIGHT_SKILLS = [
  ['normal', 'Tốc Kích', 'Thường', normalLight],
  ['fire', 'Tàn Lửa', 'Lửa', fireLight],
  ['water', 'Súng Nước', 'Nước', waterLight],
  ['electric', 'Điện Giật', 'Điện', electricLight],
  ['grass', 'Lá Dao', 'Cỏ', grassLight],
  ['ice', 'Băng Tiễn', 'Băng', iceLight],
  ['fighting', 'Liên Hoàn Quyền', 'Giác Đấu', fightingLight],
  ['poison', 'Độc Châm', 'Độc', poisonLight],
  ['ground', 'Địa Chấn', 'Đất', groundLight],
  ['flying', 'Phong Nhận', 'Bay', flyingLight],
  ['psychic', 'Niệm Lực', 'Siêu Linh', psychicLight],
  ['bug', 'Bầy Bọ', 'Bọ', bugLight],
  ['rock', 'Ném Đá', 'Đá', rockLight],
  ['ghost', 'Bóng Ma', 'Ma', ghostLight],
  ['dragon', 'Long Tức', 'Rồng', dragonLight],
  ['dark', 'Cắn Xé', 'Bóng Tối', darkLight],
  ['steel', 'Trảo Thép', 'Thép', steelLight],
  ['fairy', 'Gió Tiên', 'Tiên', fairyLight],
].map(([type, name, vn, fn]) => {
  const id = type + '_light';
  registerSkill(id, { name, short: `Hệ ${vn} · nhẹ`, type, tier: 'light', icon: SVGI[type] }, fn);
  return { id, type, name, vn };
});

/** Bộ công cụ của gói nhẹ, cho các gói chiêu khác dùng lại (3d-skill-medium.js…) */
export const LFX = { tintOf, dustPuff, blobChain, groundGlow, glint, frostBloom, V, C, WHITE, UP, rnd, clamp01, tone, noise, add, kill, keep, cylGeo, planeGeo, addMat, plainMat, crystalMat, rockMat,
  spr, stretch, bez, frame, setup, mouth, aim, hit, chip, missFx, groundAt, speedLines, burstLines, rockGeo, debris, dashIn, dashBack, tex, leafMat, SVGI };

// bộ công cụ cho hiệu ứng bám người (3d-fx-tier.js)
bindStatusKit({ ...LFX, TXring: () => TX.ring, TXglow: () => TX.glow }, () => Core.time);
