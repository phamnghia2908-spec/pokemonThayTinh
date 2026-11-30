/**
 * 3d-mount.js — Cưỡi / lướt nước / bay / ôm / ngồi vai cùng Pokémon (chốt 29–30/11).
 *
 *  Luật (theo cân nặng + hệ thật, 3d-data-species.js):
 *   - Cưỡi trên cạn: Pokémon ≥ 50 kg.
 *   - Lướt nước: Pokémon hệ Nước (bất kỳ cân nặng).  Đang cưỡi con hệ Nước đi xuống nước → tự lướt.
 *   - Bay chở người: hệ Bay ≥ 50 kg — bay cao ~7 m, qua được biển, núi, vách đá.
 *   - Ôm trước ngực / ngồi trên vai: Pokémon < 7 kg.
 *  Dù đang đi bằng gì vẫn có thể bị quái / NPC tấn công: vào trận thì tạm xuống, xong trận tự lên lại.
 *  Bạn bè online thấy mình đang cưỡi (gửi qua Online.act: ride / surf / fly / hug / shoulder).
 */
import { Core } from './3d-core.js';
import { species } from './3d-data-species.js';
import { RIDE_KG, CARRY_KG } from './3d-pokedex.js';

export const FLY_H = 7;
export const MOUNT_ACTS = { ride: 1, surf: 1, fly: 1, hug: 1, shoulder: 1 };
const SPEED = { ride: 1.5, surf: 1.35, fly: 2.0, hug: 1, shoulder: 1 };

/** Lời đọc tiếng Anh + nghĩa (hiện như thẻ hoạt động) */
export const MOUNT_SAY = {
  ride:     { icon: '🏇', word: 'Ride!',  say: "I'm riding {n}!",           vi: 'Cưỡi {n}' },
  surf:     { icon: '🌊', word: 'Surf!',  say: "I'm surfing on {n}!",       vi: 'Lướt nước trên lưng {n}' },
  fly:      { icon: '🪽', word: 'Fly!',   say: "I'm flying on {n}!",        vi: 'Bay trên lưng {n}' },
  hug:      { icon: '🤗', word: 'Hug',    say: "I'm holding {n}.",          vi: 'Ôm {n}' },
  shoulder: { icon: '🧸', word: 'Shoulder', say: '{n} is on my shoulder.',  vi: '{n} ngồi trên vai' },
  off:      { icon: '👣', word: 'Get off', say: "Let's walk, {n}!",         vi: 'Xuống đi bộ' },
};

/** Pokémon này đi cùng được những kiểu nào */
export function abilities(id) {
  const s = species(id);
  if (!s) return { ride: false, surf: false, fly: false, carry: false };
  const water = s.types.includes('water');
  return {
    ride: s.kg >= RIDE_KG,
    surf: water,
    fly: s.types.includes('flying') && s.kg >= RIDE_KG,
    carry: s.kg < CARRY_KG,
  };
}

/**
 * Đặt Pokémon + người theo kiểu cưỡi (dùng cho mình và cho bạn bè online).
 *  charGroup: nhóm nhân vật · lead: PkmSprite · x,z: vị trí người · baseY: mặt đất / mặt nước / độ cao bay
 *  yaw: hướng người đang quay mặt
 */
export function placeMounted(mode, charGroup, lead, x, z, baseY, yaw) {
  if (!lead) return;
  const camYaw = Core.CAM.viewYaw ?? Core.CAM.yaw;
  const toCamX = Math.sin(camYaw), toCamZ = Math.cos(camYaw);
  if (mode === 'hug' || mode === 'shoulder') {
    const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    // nhích về phía camera để luôn nhìn thấy (đi quay lưng lại camera vẫn thấy Pokémon trên tay / trên vai)
    const sc = mode === 'hug' ? 0.62 : 0.5;
    lead.group.scale.setScalar(sc);
    // vẽ Pokémon đè lên người (không thì tay/áo người che mất Pokémon nhỏ trước ngực)
    if (!lead._carried) { lead._carried = true; lead.mat.depthTest = false; lead.mat.transparent = true; lead.mat.needsUpdate = true; lead.sprite.renderOrder = 25; lead.shadow.visible = false; }
    if (mode === 'hug') lead.group.position.set(x + fx * 0.22 + toCamX * 0.38, baseY + 0.5, z + fz * 0.22 + toCamZ * 0.38);
    else {
      // vai phía gần camera hơn
      const side = (rx * toCamX + rz * toCamZ) >= 0 ? 1 : -1;
      lead.group.position.set(x + rx * 0.3 * side + toCamX * 0.22, baseY + 1.12, z + rz * 0.3 * side + toCamZ * 0.22);
    }
    lead.body.position.y = 0;
    charGroup.position.set(x, baseY, z);
    return;
  }
  releaseLead(lead);
  const h = lead.height || 1, w = lead.width || 1;
  const sink = mode === 'surf' ? Math.min(0.45, h * 0.25) : 0;         // lướt nước: Pokémon chìm một chút
  lead.group.position.set(x, baseY - sink, z);
  // người ngồi trên lưng, nhích về phía camera một chút để không bị ảnh Pokémon che
  const seat = Math.max(0.35, h * (mode === 'fly' ? 0.5 : 0.58) - sink);
  const off = Math.min(0.35, w * 0.18);
  charGroup.position.set(x + toCamX * off, baseY + seat - 0.35, z + toCamZ * off);
}
export function releaseLead(lead) {
  if (!lead) return;
  lead.group.scale.setScalar(1);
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
  speedMul() { return this.mode ? SPEED[this.mode] : 1; },
  ab() { const S = this.ctx.S; return abilities(S.leadData?.id); },
  name() { return this.ctx.S.leadData?.name || species(this.ctx.S.leadData?.id)?.name || 'Pokémon'; },
  /** Đang đứng ở chỗ nước sâu không */
  isWater(x, z) { return this.ctx.H(x, z) < this.ctx.waterY - 0.15; },
  /** Những kiểu đi cùng dùng được NGAY BÂY GIỜ ở chỗ đang đứng */
  options() {
    const S = this.ctx.S, a = this.ab(), T = S.T.pos, out = [];
    const inWater = this.isWater(T.x, T.z);
    let nearWater = inWater;
    for (let i = 0; i < 16 && !nearWater; i++) { const ang = i / 8 * Math.PI, r = i < 8 ? 2.5 : 5; if (this.isWater(T.x + Math.cos(ang) * r, T.z + Math.sin(ang) * r)) nearWater = true; }
    if (a.ride && !inWater) out.push('ride');
    if (a.surf && nearWater) out.push('surf');
    if (a.fly) out.push('fly');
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
    if (mode === 'fly') this.alt = 0;
    if (S.char) S.char.play(mode === 'fly' ? 'fly' : mode === 'hug' ? 'hug' : (mode === 'shoulder' ? null : 'ride'));
    act(mode);
    caption(MOUNT_SAY[mode], this.name());
    return true;
  },
  /** Xuống. Đang bay → hạ cánh trước (nơi đáp phải đi được, hoặc là nước nếu Pokémon lướt được) */
  stop(silent) {
    const { S, act, caption, toast, isWalkable } = this.ctx;
    if (!this.mode) return true;
    const T = S.T.pos;
    if (!silent && (this.mode === 'fly' || this.mode === 'surf' || this.mode === 'ride')) {
      if (!isWalkable(T.x, T.z)) {
        if (this.isWater(T.x, T.z) && this.ab().surf && this.mode === 'fly') { this.mode = 'surf'; if (S.char) S.char.play('ride'); act('surf'); caption(MOUNT_SAY.surf, this.name()); return true; }
        toast(this.isWater(T.x, T.z) ? '🌊 Đang ở giữa nước — vào bờ rồi mới xuống nhé!' : '⛰️ Chỗ này không đáp được — bay tới chỗ đất bằng nhé!');
        return false;
      }
    }
    const was = this.mode;
    this.mode = null; this.alt = 0;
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
      this.mode = m; if (S.char) S.char.play(m === 'fly' ? 'fly' : m === 'hug' ? 'hug' : m === 'shoulder' ? null : 'ride'); act(m);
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
    // tự đổi giữa cưỡi ↔ lướt nước theo chỗ đang đi
    if (this.mode === 'ride' && onWater && a.surf) { this.mode = 'surf'; act('surf'); }
    else if (this.mode === 'surf' && !onWater && g > waterY + 0.05) {
      if (a.ride) { this.mode = 'ride'; act('ride'); }
      else if (isWalkable(T.x, T.z)) { this.stop(true); return; }          // con nhỏ: lên bờ thì xuống đi bộ
    }
    let base = onWater ? waterY : g;
    if (this.mode === 'fly') {
      this.alt += (FLY_H - this.alt) * Math.min(1, dt * 1.6);
      base = Math.max(g, waterY) + this.alt;
    }
    placeMounted(this.mode, S.trainer, S.lead, T.x, T.z, base, S.trainer.rotation.y);
    if (S.lead && (this.mode === 'ride' || this.mode === 'surf' || this.mode === 'fly')) {
      S.L.pos.set(T.x, base, T.z);
      const yaw = S.trainer.rotation.y;
      if ((S.T.vel || 0) > 0.3) S.lead.faceByVelocity(Math.sin(yaw), Math.cos(yaw));
      S.lead.body.position.y = this.mode === 'fly' ? Math.sin(Core.time * 2.2) * 0.12 : Math.abs(Math.sin(Core.time * 7)) * 0.08 * Math.min(1, (S.T.vel || 0) / 2);
    } else if (S.lead) S.L.pos.copy(S.lead.group.position);
  },
};
