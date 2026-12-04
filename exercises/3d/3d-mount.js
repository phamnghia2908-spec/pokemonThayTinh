/**
 * 3d-mount.js — Cưỡi / lướt nước / bay / ôm / ngồi vai cùng Pokémon (chốt 29–30/11).
 *
 *  Luật (theo cân nặng + hệ thật, 3d-data-species.js):
 *   - Cưỡi trên cạn: Pokémon ≥ 50 kg.
 *   - Lướt nước: Pokémon hệ Nước (bất kỳ cân nặng).  Đang cưỡi con hệ Nước đi xuống nước → tự lướt.
 *   - BAY CAO (01/12): hệ Bay ≥ 50 kg — bay cao ~20 m, camera lùi xa, qua được biển, núi, vách đá.
 *   - BAY RÀ (01/12): hệ Bay 20–49 kg — người bám chân Pokémon, lơ lửng ~2,5 m, qua nước + bụi cây, KHÔNG qua núi dốc.
 *   - KÉO NGƯỜI CHẠY THEO (01/12 tối): trên cạn, ≥ 20 kg mà không cưỡi được — Pokémon chạy trước, người nắm dây chạy theo sau.
 *   - Bay cao chở người ≥ 50 kg + cao ≥ 2 m: người NGỒI TRÊN LƯNG (không treo chân nữa).
 *   - Ôm trước ngực / ngồi trên vai: Pokémon < 7 kg.
 *   - 🤝 HỖ TRỢ (04/12/2026): Pokémon 7 kg tới dưới 20 kg chạy sát ngang hông, cả 2 cùng chạy nhanh hơn (×1,25,
 *     yếu hơn Kéo ×1,3). Đang Hỗ trợ thì KHÔNG tìm đồ ✨ (3d-perks.js chỉ tìm đồ khi đi theo thường).
 *   Luật chi tiết: 3d-pokedex.js → moveRules().
 *  Dù đang đi bằng gì vẫn có thể bị quái / NPC tấn công: vào trận thì tạm xuống, xong trận tự lên lại.
 *  Bạn bè online thấy mình đang cưỡi (gửi qua Online.act: ride / surf / fly / hug / shoulder).
 */
import { Core } from './3d-core.js';
import { groundWalkable } from './3d-world-terrain.js';
import { LEG_UP, CHAR_K } from './3d-char.js';
import { THREE, camGroundAxes } from './3d-core.js';
import { emit } from './3d-skill.js';
import { species } from './3d-data-species.js';
import { moveRules } from './3d-pokedex.js';
import { isUpright, bodyShape } from './3d-data-shape.js';
import { NAT } from './3d-nature.js';

export const FLY_H = 20, GLIDE_H = 2.5, GLIDE_KG = 20;
export const MOUNT_ACTS = { ride: 1, surf: 1, fly: 1, glide: 1, tow: 1, assist: 1, hug: 1, shoulder: 1 };
const SPEED = { ride: 1.5, surf: 1.35, fly: 2.2, glide: 1.6, tow: 1.3, assist: 1.25, hug: 1, shoulder: 1 };

/** Lời đọc tiếng Anh + nghĩa (hiện như thẻ hoạt động) */
export const MOUNT_SAY = {
  piggy:    { icon: '🎒', word: 'Piggyback!', say: '{n} is giving me a piggyback!', vi: '{n} cõng mình' },
  ride:     { icon: '🏇', word: 'Ride!',  say: "I'm riding {n}!",           vi: 'Cưỡi {n}' },
  surf:     { icon: '🌊', word: 'Surf!',  say: "I'm surfing on {n}!",       vi: 'Lướt nước trên lưng {n}' },
  fly:      { icon: '🪽', word: 'Fly!',   say: "I'm flying on {n}!",        vi: 'Bay cao trên lưng {n}' },
  tow:      { icon: '🪢', word: 'Pull!',  say: '{n} is pulling me!',        vi: '{n} kéo mình chạy theo' },
  assist:   { icon: '🤝', word: 'Run together!', say: '{n} is helping me run!', vi: '{n} giúp mình chạy nhanh' },
  glide:    { icon: '🪁', word: 'Glide!', say: '{n} is carrying me!',        vi: '{n} kéo mình bay rà' },
  hug:      { icon: '🤗', word: 'Hug',    say: "I'm holding {n}.",          vi: 'Ôm {n}' },
  shoulder: { icon: '🧸', word: 'Shoulder', say: '{n} is on my shoulder.',  vi: '{n} ngồi trên vai' },
  off:      { icon: '👣', word: 'Get off', say: "Let's walk, {n}!",         vi: 'Xuống đi bộ' },
};

/** Pokémon này đi cùng được những kiểu nào (luật chung ở 3d-pokedex.js → moveRules) */
export function abilities(id) { return moveRules(species(id)); }

/**
 * Đặt Pokémon + người theo kiểu cưỡi (dùng cho mình và cho bạn bè online).
 *  charGroup: nhóm nhân vật · lead: PkmSprite · x,z: vị trí người · baseY: mặt đất / mặt nước / độ cao bay
 *  yaw: hướng người đang quay mặt
 */
const ROPE_GEO = new THREE.CylinderGeometry(0.022, 0.022, 1, 5), ROPE_MAT = new THREE.MeshLambertMaterial({ color: '#8a5a2b' }), UP = new THREE.Vector3(0, 1, 0);
export function placeMounted(mode, charGroup, lead, x, z, baseY, yaw) {
  if (!lead) return;
  lead.noHover = true;                      // đang chở / được ôm: thôi lơ lửng
  const camYaw = Core.CAM.viewYaw ?? Core.CAM.yaw;
  const toCamX = Math.sin(camYaw), toCamZ = Math.cos(camYaw);
  // Pokémon LUÔN quay cùng hướng với người (cả lúc đứng yên): đi ra xa camera → ảnh lưng, đi ngang → ảnh nghiêng lật đúng phía
  const hx = Math.sin(yaw), hz = Math.cos(yaw);
  lead.faceByVelocity(hx, hz);
  const { fwd, right } = camGroundAxes();
  const away = hx * fwd.x + hz * fwd.z, side = hx * right.x + hz * right.z;
  if (mode !== 'tow' && lead._rope) lead._rope.visible = false;
  const chibi = charGroup.userData.chibi;
  if (chibi) chibi.hideFar(null);           // mặc định hiện đủ tay chân (chỉ ẩn khi cưỡi / cõng nhìn ngang, xem dưới)
  if (mode === 'tow') {
    // KÉO NGƯỜI CHẠY THEO: Pokémon chạy phía trước, người nắm dây chạy sau (chân người vẫn bước theo nhịp chạy)
    releaseLead(lead); lead.noHover = true;
    const gap = 1.1 + (lead.width || 1) * 0.35;
    const px = x + hx * gap, pz = z + hz * gap;
    lead.group.position.set(px, baseY, pz);
    charGroup.position.set(x, baseY, z);
    // dây: từ 2 tay người (trước ngực) tới thân Pokémon
    if (!lead._rope) {
      lead._rope = new THREE.Mesh(ROPE_GEO, ROPE_MAT); lead._rope.renderOrder = 17; Core.scene.add(lead._rope);
    }
    const r = lead._rope; r.visible = true;
    const A = new THREE.Vector3(x + hx * 0.32 * CHAR_K, baseY + (0.62 + LEG_UP) * CHAR_K, z + hz * 0.32 * CHAR_K);
    const B = new THREE.Vector3(px, baseY + Math.min(1.1, (lead.height || 1) * 0.42), pz);
    const len = A.distanceTo(B);
    r.position.copy(A).add(B).multiplyScalar(0.5);
    r.scale.set(1, len, 1);
    r.quaternion.setFromUnitVectors(UP, B.sub(A).normalize());
    return;
  }
  if (mode === 'assist') {
    // 🤝 HỖ TRỢ: Pokémon chạy sát ngang hông PHẢI người (hơi lên trước), không dây; cả 2 cùng bước
    releaseLead(lead); lead.noHover = true;
    const rx = Math.cos(yaw), rz = -Math.sin(yaw), gap = 0.75 + (lead.width || 1) * 0.3;
    lead.group.position.set(x - rx * gap + hx * 0.25, baseY, z - rz * gap + hz * 0.25);
    charGroup.position.set(x, baseY, z);
    return;
  }
  if (mode === 'hug' || mode === 'shoulder') {
    const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    // cỡ khi ôm: luôn khoảng 0,55 m (ôm vừa tay) · ngồi vai ~0,45 m
    const want = mode === 'hug' ? 0.55 : 0.45, h0 = lead.height || 0.5;
    const sc = Math.min(1.2, want / Math.max(0.2, h0));
    lead.group.scale.setScalar(sc);
    // camera ở sau lưng thì vẽ Pokémon đè lên người (không thì thân người che mất); camera phía trước thì vẽ bình thường (tay ôm phía trước)
    // người quay LƯNG về camera: Pokémon ôm trước ngực bị thân người che (chỉ ló đầu qua vai); ngồi vai thì vẫn thấy
    const backTurned = away > 0.35;
    const over = mode === 'shoulder' || !backTurned;
    if (over !== !!lead._carried) {
      lead._carried = over; lead.mat.depthTest = !over; lead.mat.transparent = over; lead.mat.needsUpdate = true; lead.sprite.renderOrder = over ? 25 : 0;
    }
    lead.shadow.visible = false;
    if (mode === 'hug') {
      // ôm trước ngực: Pokémon ở giữa 2 tay, ngang ngực
      const up = backTurned ? 0.28 : 0;            // quay lưng: nhấc cao hơn chút để ló đầu qua vai
      lead.group.position.set(x + (fx * 0.34 + (backTurned ? 0 : toCamX * 0.08)) * CHAR_K, baseY + (0.5 + LEG_UP + up) * CHAR_K, z + (fz * 0.34 + (backTurned ? 0 : toCamZ * 0.08)) * CHAR_K);
    } else {
      // luôn ngồi VAI PHẢI (không nhảy qua lại khi xoay người)
      const side = -1;
      lead.group.position.set(x + (rx * 0.3 * side + toCamX * 0.12) * CHAR_K, baseY + (1.12 + LEG_UP) * CHAR_K, z + (rz * 0.3 * side + toCamZ * 0.12) * CHAR_K);
    }
    lead.body.position.y = 0;
    charGroup.position.set(x, baseY, z);
    return;
  }
  releaseLead(lead);
  lead.noHover = true;
  if (mode === 'glide') {
    // Pokémon BAY RÀ: nhấc người lên — Pokémon bay phía trên, người giơ 2 tay bám chân, đung đưa theo nhịp vỗ cánh
    const sw = Math.sin(Core.time * 2.4) * 0.06;
    lead.group.position.set(x, baseY + (1.02 + LEG_UP) * CHAR_K, z);        // chân Pokémon chạm 2 bàn tay giơ lên
    charGroup.position.set(x + sw, baseY, z);
    return;
  }
  // cưỡi / lướt / bay cao: Pokémon to ra cho vừa chở người (cao tối thiểu ~1,6 m), người ngồi trên lưng
  const h0 = lead.height || 1;
  const rs = Math.min(1.6, Math.max(1, 1.7 / Math.max(0.3, h0)));
  lead.group.scale.setScalar(rs);
  const h = h0 * rs;
  const sink = mode === 'surf' ? Math.min(0.45, h * 0.25) : 0;         // lướt nước: Pokémon chìm một chút
  lead.group.position.set(x, baseY - sink, z);
  // ngồi trên lưng: người ngồi phía trước mặt phẳng hình Pokémon (về phía camera), hông ở ~62% chiều cao,
  // 2 chân dạng ra 2 bên thân → nhìn từ sau lưng thấy rõ người ngồi trên lưng Pokémon
  // con dài (4 chân, ngang > cao) → ngồi trên lưng ~58% chiều cao; con đứng 2 chân → cõng trên vai ~80%
  lead.sprite.renderOrder = 16;              // vẽ SAU người (người có renderOrder 15) → kiểm tra chiều sâu đúng: phần người khuất sau thân Pokémon bị che
  const long = (lead.width || 1) > h * 1.05;
  // ── 02/12: ĐẶT NGƯỜI THEO 4 KIỂU, mỗi kiểu có 3 chỗ (Pokémon quay MẶT về camera / đi NGANG / quay LƯNG).
  //    Ở góc chéo → TRỘN MƯỢT giữa 2 chỗ gần nhất theo góc (không nhảy cục ở ngưỡng như trước).
  //    Đo đường lưng thật trên ảnh (3d-sprites.js → profile): P = [[lệch ngang m, độ cao m], …] trái → phải trên màn hình.
  const pr = lead.profile && lead.profile();
  const P = pr && pr.length > 4 ? pr.map(q => [q[0] * rs, q[1] * rs]) : null;
  const near = dx => P ? P.reduce((m, q) => Math.abs(q[0] - dx) < Math.abs(m[0] - dx) ? q : m, P[0]) : [dx, h * 0.8];
  const peak = () => P ? P.reduce((m, q) => q[1] > m[1] ? q : m, P[0]) : [0, h];
  const cd = new THREE.Vector3(); Core.camera.getWorldDirection(cd);
  const C0 = lead.group.position;                          // điểm nằm trên mặt phẳng hình (billboard luôn vuông góc hướng nhìn)
  const at = (dx, y) => new THREE.Vector3(x + right.x * dx, baseY + y - sink, z + right.z * dx);
  // đẩy theo ĐÚNG hướng nhìn camera: trên màn hình giữ nguyên chỗ, chỉ đổi trước / sau mặt phẳng ảnh (+ = sau ảnh, bị che)
  const depth = (V, want, atLeast) => { const d = V.clone().sub(C0).dot(cd); V.addScaledVector(cd, atLeast ? Math.max(0, want - d) : want - d); return V; };
  const tail = side >= 0 ? -1 : 1;                         // phía lưng Pokémon trên màn hình khi đi ngang
  const W = lead.width || 1;
  const sp = species(lead.id), upright = isUpright(lead.id);
  const winged = mode === 'fly' || (upright && !!sp && sp.types.includes('flying'));
  const style = bodyShape(lead.id) === 2 && mode !== 'fly' ? 'snake' : upright ? (winged ? 'nape' : 'piggy') : 'ride';
  // CƯỠI: độ cao lưng = mức thấp-vừa (35%) trong 60% giữa thân (bỏ đầu / tai / cánh dựng)
  let backH = h * (mode === 'fly' ? 0.6 : long ? 0.56 : 0.8);
  if (P) { const n = P.length, ys = P.slice(Math.floor(n * 0.2), Math.ceil(n * 0.8)).map(q => q[1]).filter(v => v > 0).sort((u, v) => u - v); if (ys.length) backH = ys[Math.floor(ys.length * 0.35)]; }
  if (mode === 'fly') backH = Math.max(backH, h * 0.55);
  const hip = Math.max(0.5, backH - 0.06);
  const POS = {
    ride: {
      // đi ngang: ngồi đúng chỗ lưng (gần giữa thân), người vẽ TRƯỚC ảnh, chân gần buông trên sườn
      side() {
        let dx = 0;
        if (P) { let best = null; const n = P.length; for (const q of P.slice(Math.floor(n * 0.2), Math.ceil(n * 0.8))) { const sc = Math.abs(q[1] - backH) + Math.abs(q[0]) * 0.8; if (!best || sc < best.sc) best = { sc, dx: q[0] }; } if (best) dx = best.dx; }
        return depth(at(dx, hip - 0.18 * CHAR_K), -0.65);
      },
      // quay lưng (ảnh chụp chéo ¾): ngồi giữa đầu và mông, không ngồi ở đuôi
      back() {
        const dx = peak()[0] * 0.4, y = Math.max(0.5, Math.min(near(dx)[1], backH + h * 0.06, h * 0.75) - 0.06);
        return depth(at(dx, y - 0.18 * CHAR_K), -0.25);
      },
      // quay mặt: ngồi sau đầu, ngực ngang đỉnh đầu, chân khuất sau thân
      front() { return depth(at(0, Math.max(hip, near(0)[1] - 0.28) - 0.18 * CHAR_K), 0.8, true); },
    },
    piggy: {
      side() {
        let edge = W * 0.5;
        if (P) { const tall = P.filter(q => q[1] > h * 0.45); if (tall.length) edge = Math.abs(tail > 0 ? tall[tall.length - 1][0] : tall[0][0]); }
        const sh = Math.min(h * 0.88, near(tail * Math.max(0.1, edge * 0.55))[1]);
        return depth(at(tail * Math.max(0.15, edge - 0.22), Math.max(0.45, sh - 0.62 * CHAR_K)), 0.45);
      },
      back() { return depth(at(0, Math.max(0.45, Math.min(near(0)[1], h * 0.88) - 0.72 * CHAR_K)), -0.25); },
      front() { const dx = Math.min(0.35, W * 0.2); return depth(at(dx, Math.max(0.45, Math.min(h * 0.88, near(dx)[1]) - 0.5 * CHAR_K)), 0.8, true); },
    },
    // con CÓ CÁNH đứng thẳng (Charizard, Dragonite…) — cả lúc bay LẪN dưới đất: luôn bám GÁY, giữa 2 cánh
    nape: {
      side() { return depth(at(tail * W * 0.1, h * 0.62 - 0.55 * CHAR_K), 0.45); },
      back() {
        let dx = 0; if (P) { const n = P.length, mid = P.slice(Math.floor(n * 0.25), Math.ceil(n * 0.75)); dx = mid.reduce((m, q) => q[1] > m[1] ? q : m, mid[0])[0] * 0.7; }
        return depth(at(dx, h * 0.62 - 0.6 * CHAR_K), -0.25);
      },
      front() { return depth(at(0, Math.max(h * 0.62, Math.min(h * 0.95, near(0)[1])) - 0.5 * CHAR_K - 0.25), 0.8, true); },
    },
    // THÂN RẮN (Onix, Steelix…): ngồi ngay sau đầu, hạ xuống ~70% đỉnh (đỉnh thường là sừng)
    snake: {
      side() { const k = peak(); return depth(at(k[0] - Math.sign(side || 1) * 0.4, k[1] * 0.72 - 0.55 * CHAR_K), 0.45); },
      back() { const k = peak(); return depth(at(k[0] * 0.8, k[1] * 0.7 - 0.6 * CHAR_K), -0.25); },
      front() { const k = peak(); return depth(at(k[0] * 0.6, k[1] * 0.72 - 0.4 * CHAR_K), 0.8, true); },
    },
  }[style];
  // trộn mượt theo góc: ảnh lưng hiện khi away > 0.35 (3d-sprites.js faceByVelocity)
  const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  let P0, sideW;
  if (away > 0.35) { const w = ss(0.35, 0.75, away); sideW = 1 - w; P0 = w >= 0.999 ? POS.back() : POS.side().lerp(POS.back(), w); }
  else { const w = ss(-0.35, -0.8, away); sideW = 1 - w; P0 = w <= 0.001 ? POS.side() : w >= 0.999 ? POS.front() : POS.side().lerp(POS.front(), w); }
  // nhìn ngang: tay + chân phía xa camera bị thân Pokémon che → ẩn (đi sang phải màn hình thì bên trái người là phía xa)
  if (chibi && sideW > 0.5) chibi.hideFar(side > 0 ? 'L' : 'R');
  charGroup.position.copy(P0);
}
export const poseOf = (m, up) => m === 'assist' ? null : m === 'glide' ? 'hang' : (m === 'fly' || m === 'ride' || m === 'surf') && up ? 'piggy' : m === 'fly' ? 'fly' : m === 'tow' ? 'tow' : m === 'hug' ? 'hug' : m === 'shoulder' ? null : m === 'surf' ? 'ride' : 'ride';
export function releaseLead(lead) {
  if (!lead) return;
  lead.noHover = false;
  lead.group.scale.setScalar(1);
  lead.sprite.renderOrder = 0;
  if (lead._rope) lead._rope.visible = false;
  if (lead._ridden) { lead._ridden = false; lead.mat.depthTest = true; lead.mat.transparent = false; lead.mat.needsUpdate = true; lead.sprite.renderOrder = 0; }
  if (lead._carried) { lead._carried = false; lead.mat.depthTest = true; lead.mat.transparent = false; lead.mat.needsUpdate = true; lead.sprite.renderOrder = 0; lead.shadow.visible = true; }
}

/**
 * Bộ điều khiển cưỡi của chính mình. ctx = {
 *   S, H, waterY, isWalkable(x,z), caption(entry, name), act(name|null), toast(msg) }
 */
export const Mount = {
  ctx: null, mode: null, suspended: null, alt: 0,
  init(ctx) { this.ctx = ctx; },
  get on() { return !!this.mode; },
  speedMul() { return this.mode ? SPEED[this.mode] * NAT.speed() : 1; },   // 03/12: Nhanh nhẹn +15%
  ab() { const S = this.ctx.S; return abilities(S.leadData?.id); },
  name() { return this.ctx.S.leadData?.name || species(this.ctx.S.leadData?.id)?.name || 'Pokémon'; },
  /** Đang đứng ở chỗ nước sâu không */
  isWater(x, z) { return this.ctx.H(x, z) < this.ctx.waterY - 0.15; },
  /** Những kiểu đi cùng dùng được NGAY BÂY GIỜ ở chỗ đang đứng */
  options() {
    const S = this.ctx.S, a = this.ab(), T = S.T.pos, out = [];
    if (S.leadRest) return out;                    // Pokémon mệt đang nghỉ trong bóng → không cưỡi / ôm được
    const inWater = this.isWater(T.x, T.z);
    let nearWater = inWater;
    for (let i = 0; i < 16 && !nearWater; i++) { const ang = i / 8 * Math.PI, r = i < 8 ? 2.5 : 5; if (this.isWater(T.x + Math.cos(ang) * r, T.z + Math.sin(ang) * r)) nearWater = true; }
    if (a.ride && !inWater) out.push('ride');
    if (a.surf && nearWater) out.push('surf');
    if (a.fly) out.push('fly');
    if (a.glide) out.push('glide');
    if (a.tow && !inWater) out.push('tow');
    if (a.assist && !inWater) out.push('assist');
    if (a.carry && !inWater) out.push('hug', 'shoulder');
    return out;
  },
  /** Bắt đầu 1 kiểu (bấm lại kiểu đang dùng = xuống) */
  start(mode) {
    const { S, caption, act, toast } = this.ctx;
    if (this.mode === mode) { this.stop(); return true; }
    if (!this.options().includes(mode)) { toast('Pokémon này chưa đi kiểu đó được ở đây.'); return false; }
    if (S.swim) S.swim = false;
    if (S.char) S.char.stop();
    if (mode === 'surf' && !this.isWater(S.T.pos.x, S.T.pos.z)) {
      // ra chỗ nước gần nhất
      const T = S.T.pos;
      for (let r = 1.5; r <= 6; r += 0.75) { let hit = null; for (let i = 0; i < 24 && !hit; i++) { const a = i / 24 * Math.PI * 2; if (this.isWater(T.x + Math.cos(a) * r, T.z + Math.sin(a) * r)) hit = { x: T.x + Math.cos(a) * (r + 1.5), z: T.z + Math.sin(a) * (r + 1.5) }; } if (hit) { S.T.target = { x: hit.x, y: 0, z: hit.z }; break; } }
    }
    this.mode = mode;
    if (mode === 'fly' || mode === 'glide') this.alt = 0;
    if (S.char) S.char.play(poseOf(mode, this.ab().upright));
    act(mode);
    caption(MOUNT_SAY[mode === 'ride' && this.ab().upright ? 'piggy' : mode], this.name());
    return true;
  },
  /** Xuống. Đang bay → hạ cánh trước (nơi đáp phải đi được, hoặc là nước nếu Pokémon lướt được) */
  stop(silent) {
    const { S, act, caption, toast, isWalkable } = this.ctx;
    if (!this.mode) return true;
    const T = S.T.pos;
    if (!silent && (this.mode === 'fly' || this.mode === 'glide' || this.mode === 'surf' || this.mode === 'ride')) {
      if (!isWalkable(T.x, T.z)) {
        if (this.isWater(T.x, T.z) && this.ab().surf && (this.mode === 'fly' || this.mode === 'glide')) { this.mode = 'surf'; if (S.char) S.char.play('ride'); act('surf'); caption(MOUNT_SAY.surf, this.name()); return true; }
        toast(this.isWater(T.x, T.z) ? '🌊 Đang ở giữa nước — vào bờ rồi mới xuống nhé!' : '⛰️ Chỗ này không đáp được — bay tới chỗ đất bằng nhé!');
        return false;
      }
    }
    const was = this.mode;
    this.mode = null; this.alt = 0;
    if (S.char) S.char.hideFar(null);
    releaseLead(S.lead);
    if (S.lead) { S.L.pos.set(T.x + 1, 0, T.z + 0.6); if (!isWalkable(S.L.pos.x, S.L.pos.z)) S.L.pos.copy(T); }
    if (S.char && S.char.act && MOUNT_ACTS[was] !== undefined) S.char.stop();
    if (S.char) S.char.stop();
    act(null);
    if (!silent) caption(MOUNT_SAY.off, this.name());
    return true;
  },
  /** Vào trận: tạm xuống (Pokémon cần ra đánh) */
  suspend() {
    if (!this.ctx) return;
    if (!this.mode) { this.suspended = null; return; }
    this.suspended = this.mode;
    this.mode = null; this.alt = 0;
    const { S, act } = this.ctx;
    releaseLead(S.lead);
    if (S.char) S.char.stop();
    act(null);
  },
  /** Xong trận: lên lại như cũ nếu còn hợp lệ; đang giữa nước mà không lướt được → bơi vào bờ */
  resume() {
    if (!this.ctx) return;
    const { S, act } = this.ctx, m = this.suspended; this.suspended = null;
    const T = S.T.pos;
    if (m && (this.ab()[m === 'hug' || m === 'shoulder' ? 'carry' : m])) {
      this.mode = m; if (S.char) S.char.play(poseOf(m, this.ab().upright)); act(m);
      return;
    }
    if (this.isWater(T.x, T.z)) { if (this.ab().surf) { this.mode = 'surf'; if (S.char) S.char.play('ride'); act('surf'); } else { S.swim = true; S.swimLand = -3; act('swim'); } }
  },
  /** Đi được tới (x,z) không khi đang cưỡi */
  canGo(x, z) {
    const { isWalkable, H, waterY } = this.ctx, a = this.ab();
    const wet = H(x, z) < waterY + 0.1;               // cả dải nước nông sát bờ
    switch (this.mode) {
      case 'fly': return true;
      case 'glide': return wet || groundWalkable(x, z);      // bay rà: qua nước + bụi cây, không qua vách dốc
      case 'ride': return isWalkable(x, z) || (a.surf && wet);
      case 'surf': return wet || isWalkable(x, z);          // tới bờ: con nhỏ thì tự xuống ở update
      default: return isWalkable(x, z);
    }
  },
  /** Mỗi khung hình (sau khi người chơi đã di chuyển) */
  update(dt) {
    if (!this.mode) return;
    const { S, H, waterY, act, isWalkable } = this.ctx, T = S.T.pos, a = this.ab();
    const g = H(T.x, T.z), onWater = g < waterY - 0.15;
    // GIỮ tư thế suốt lúc cưỡi / ôm / bay (đi bộ, chạy, bấm hoạt động… không được làm mất tư thế)
    const want = poseOf(this.mode === 'surf' ? 'ride' : this.mode, a.upright);
    if (S.char && S.char.act !== want) { S.char.act = null; S.char.play(want); S.char.actW = 1; }
    // tự đổi giữa cưỡi ↔ lướt nước theo chỗ đang đi
    if (this.mode === 'ride' && onWater && a.surf) { this.mode = 'surf'; act('surf'); }
    else if (this.mode === 'surf' && !onWater && g > waterY + 0.05) {
      if (a.ride) { this.mode = 'ride'; act('ride'); }
      else if (isWalkable(T.x, T.z)) { this.stop(true); return; }          // con nhỏ: lên bờ thì xuống đi bộ
    }
    let base = onWater ? waterY : g;
    if (this.mode === 'fly' || this.mode === 'glide') {
      const want = this.mode === 'fly' ? FLY_H : GLIDE_H;
      this.alt += (want - this.alt) * Math.min(1, dt * (this.mode === 'fly' ? 0.9 : 2));
      base = Math.max(g, waterY) + this.alt;
    }
    placeMounted(this.mode, S.trainer, S.lead, T.x, T.z, base, S.trainer.rotation.y);
    // vệt chuyển động: bụi khi cưỡi chạy · bọt nước khi lướt · gió khi bay
    const v = S.T.vel || 0;
    this.trailT = (this.trailT || 0) - dt;
    if (v > 1.5 && this.trailT <= 0 && (Core.fxK ?? 1) > 0.25) {
      this.trailT = 0.09;
      const yaw = S.trainer.rotation.y, bx = T.x - Math.sin(yaw) * 0.8, bz = T.z - Math.cos(yaw) * 0.8;
      const back = new THREE.Vector3(-Math.sin(yaw), 0.3, -Math.cos(yaw));
      if (this.mode === 'ride') emit({ pos: new THREE.Vector3(bx, g + 0.15, bz), count: 3, dir: back, cone: 0.6, speed: [0.6, 1.4], colors: [new THREE.Color('#c9b38a'), new THREE.Color('#9e8a66')], life: [0.4, 0.7], size: [0.25, 0.55], gravity: 0.4, drag: 2 });
      else if (this.mode === 'surf') emit({ pos: new THREE.Vector3(bx, waterY + 0.05, bz), count: 4, dir: new THREE.Vector3(back.x, 0.8, back.z), cone: 0.7, speed: [0.8, 1.8], colors: [new THREE.Color('#ffffff'), new THREE.Color('#bfe8ff')], life: [0.35, 0.6], size: [0.18, 0.05], gravity: 3 });
      else if (this.mode === 'fly' || this.mode === 'glide') emit({ pos: new THREE.Vector3(bx, base + 1, bz), count: 2, dir: back, cone: 0.15, speed: [3, 5], colors: [new THREE.Color('#ffffff')], life: [0.25, 0.4], size: [0.12, 0.02], gravity: 0 });
    }
    if (S.lead && (this.mode === 'glide' || this.mode === 'fly')) {
      S.L.pos.copy(S.lead.group.position);
      const yaw = S.trainer.rotation.y;
      if ((S.T.vel || 0) > 0.3) S.lead.faceByVelocity(Math.sin(yaw), Math.cos(yaw));
      S.lead.body.position.y = this.mode === 'fly' ? 0 : Math.sin(Core.time * 3.2) * 0.1;   // bay cao: người ngồi trên lưng → không nhún lệch
      S.lead.squash.set(1 + Math.sin(Core.time * 9) * 0.06, 1 - Math.sin(Core.time * 9) * 0.06);   // vỗ cánh
    } else if (S.lead && this.mode === 'tow') {
      S.L.pos.copy(S.lead.group.position);
      const v = S.T.vel || 0;
      S.lead.body.position.y = Math.abs(Math.sin(Core.time * 8)) * 0.1 * Math.min(1, v / 2);
      S.lead.animSpeed = v > 0.3 ? 1.6 : 1;
    } else if (S.lead && this.mode === 'assist') {
      // cả 2 cùng chạy: Pokémon nhún theo nhịp bước, chân vàng lấp lánh + bụi gió phía sau
      S.L.pos.copy(S.lead.group.position);
      const v = S.T.vel || 0, yaw = S.trainer.rotation.y;
      if (v > 0.3) S.lead.faceByVelocity(Math.sin(yaw), Math.cos(yaw));
      S.lead.body.position.y = Math.abs(Math.sin(Core.time * 9)) * 0.14 * Math.min(1, v / 2);
      S.lead.animSpeed = v > 0.3 ? 1.7 : 1;
      this.glowT = (this.glowT || 0) - dt;
      if (v > 1.5 && this.glowT <= 0 && (Core.fxK ?? 1) > 0.25) {
        this.glowT = 0.12;
        const back = new THREE.Vector3(-Math.sin(yaw), 0.25, -Math.cos(yaw));
        for (const P of [T, S.L.pos]) emit({ pos: new THREE.Vector3(P.x - Math.sin(yaw) * 0.3, g + 0.12, P.z - Math.cos(yaw) * 0.3), count: 2, dir: back, cone: 0.5, speed: [0.5, 1.2], colors: [new THREE.Color('#ffe37a'), new THREE.Color('#fff6c8')], life: [0.35, 0.6], size: [0.16, 0.04], gravity: -0.3, drag: 2 });
      }
    } else if (S.lead && (this.mode === 'ride' || this.mode === 'surf')) {
      S.L.pos.set(T.x, base, T.z);
      const yaw = S.trainer.rotation.y;
      S.lead.body.position.y = this.mode === 'fly' ? Math.sin(Core.time * 2.2) * 0.12 : Math.abs(Math.sin(Core.time * 7)) * 0.08 * Math.min(1, (S.T.vel || 0) / 2);
    } else if (S.lead) S.L.pos.copy(S.lead.group.position);
  },
};
