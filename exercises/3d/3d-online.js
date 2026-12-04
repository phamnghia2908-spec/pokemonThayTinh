/**
 * 3d-online.js — ONLINE cho bản đồ 3D: thấy các bạn cùng map + xem bạn đánh quái + thách đấu 1 vs 1.
 *
 *  - Kết nối cùng server & cùng định danh "lớp|tên" với pkm_presence.js (trang cũ),
 *    nhưng KHÔNG chuyển trang khi ghép trận: trận 1 vs 1 diễn ra ngay trên bản đồ (3d-pvp.js).
 *  - Người chơi khác: nhân vật chibi (đúng ngoại hình bạn ấy chọn, có dáng đi/chạy + hoạt động)
 *    + Pokémon đi cùng + tên; ⚔️ khi đang đấu.
 *  - Cách B: bạn khác đánh quái → máy mình hiện con quái đó tại chỗ + phát lại chiêu / ném bóng.
 *  - 04/12 (chống lag, thầy chốt): trận ĐÁNH BÀI / bài trùm / trận CỐT TRUYỆN chỉ hiện trên máy mình. Bạn khác chỉ thấy
 *    biểu tượng 📚 "đang làm nhiệm vụ" trên đầu, không có quái, không có chiêu; máy mình cũng không gửi chiêu lên mạng.
 *  - Máy yếu (3d-perf.js): chỉ vẽ vài người gần nhất, có thể bỏ Pokémon đi cùng & hiệu ứng.
 *  - Server: pkm_world3d_server.js (sự kiện w3:*) + server.js (thách đấu / trận đấu như cũ).
 *  - Không có mạng / bị chặn → game vẫn chơi một mình bình thường.
 */
import { addAura } from './3d-aura.js';
import { MOUNT_ACTS, placeMounted, releaseLead, poseOf, FLY_H, GLIDE_H } from './3d-mount.js';
import { isUpright } from './3d-data-shape.js';
import { THREE, Core } from './3d-core.js';
import { PkmSprite } from './3d-sprites.js';
import { playSkill, popText, glow, tween } from './3d-skill.js';
import { throwBall } from './3d-capture.js';
import { Perf } from './3d-perf.js';
import { Sfx } from './3d-sound.js';
import { sayOn } from './3d-social.js';
import { Chibi, emote } from './3d-char.js';
import { dressChibi } from './3d-char-gear.js';
import { gearFromLook } from './3d-data-gear.js';

/** các kiểu trận chỉ hiện trên máy mình (chống lag khi nhiều bạn cùng làm 1 bài) */
const PRIVATE_FIGHT = new Set(['lesson', 'boss', 'story']);
const SERVER_URL = window.PKM_SERVER_URL || 'https://server-battle.onrender.com';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const STATUS_TXT = { idle: 'Đang rảnh', busy: 'Đang bận', searching: 'Đang tìm trận', in_match: 'Đang đấu' };
const skillType = id => (/^([a-z]+)_(light|medium|heavy)$/.exec(id || '') || [])[1] || 'normal';

// ───────────────────────── Người chơi khác ─────────────────────────
const PICK_GEO = new THREE.CylinderGeometry(0.45, 0.45, 1.8, 8);
const PICK_MAT = new THREE.MeshBasicMaterial({ visible: false });
const LOOP_EMO = { sing: ['note', 0.6, 1.9], sleep: ['zzz', 1.1, 1.0], dance: ['star', 1.4, 1.6] };
const hash = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };

function textSprite(lines, { w = 320, h = 96, bg = 'rgba(11,26,46,.78)' } = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.renderOrder = 30; s.center.set(0.5, 0);
  s.userData.draw = (ls, bgc = bg) => {
    const g = cv.getContext('2d'); g.clearRect(0, 0, w, h);
    g.fillStyle = bgc; g.beginPath(); g.roundRect ? g.roundRect(4, 4, w - 8, h - 8, 22) : g.rect(4, 4, w - 8, h - 8); g.fill();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    ls.forEach((l, i) => { g.font = l.font || '800 30px system-ui, sans-serif'; g.fillStyle = l.color || '#fff'; g.fillText(l.text, w / 2, h / (ls.length + 1) * (i + 1) + (ls.length > 1 ? (i ? 4 : -2) : 0)); });
    tex.needsUpdate = true;
  };
  s.userData.draw(lines);
  return s;
}

class Remote {
  constructor(m, ctx) {
    this.ctx = ctx;
    Object.assign(this, { sid: m.sid, playerId: m.playerId, name: m.name, className: m.className, pkmId: m.pkmId, status: m.status || 'idle' });
    const [lx, lz] = ctx.toLocal(m.x, m.z);
    this.pos = V(lx, 0, lz); this.goal = this.pos.clone(); this.ry = m.ry || 0; this.walkT = 0;
    this.group = new THREE.Group();
    // nhân vật chibi (máy bạn khác: vật liệu nhẹ) — chưa gửi ngoại hình (bản cũ) thì tạo ngẫu nhiên theo tên
    const h = hash(m.playerId);
    this.char = new Chibi(m.look || { g: h % 2 ? 'f' : 'm', skin: h % 3, hair: (h >> 2) % 4, style: (h >> 4) % 3 }, { lite: true, shadow: Perf.tier !== 'xlow' && Perf.tier !== 'low' });
    this.group.add(this.char.group);
    if (m.look && m.look.eq) dressChibi(this.char, gearFromLook(m.look.eq), true);
    this.act = m.act || null; this.emoT = 0; this.lastPos = this.pos.clone();
    if (this.act) this.char.play(this.act);
    // khối chạm (ẩn) để bấm vào bạn
    this.body = new THREE.Mesh(PICK_GEO, PICK_MAT); this.body.position.y = 0.85;
    this.body.userData.remote = this;
    this.group.add(this.body);
    this.tag = textSprite([{ text: this.name }, { text: 'Lớp ' + (this.className || '?'), font: '700 22px system-ui, sans-serif', color: '#ffd27a' }], { w: 300, h: 100 });
    this.tag.scale.set(2.3, 0.77, 1); this.tag.position.y = 2.05;
    this.group.add(this.tag);
    this.icon = textSprite([{ text: '⚔', font: '900 56px system-ui, sans-serif', color: '#fff' }], { w: 96, h: 96, bg: '#e5483b' });
    this.icon.scale.setScalar(0.7); this.icon.position.y = 2.9; this.icon.visible = false;
    this.group.add(this.icon);
    this.book = textSprite([{ text: '📚', font: '900 56px system-ui, sans-serif', color: '#fff' }], { w: 96, h: 96, bg: '#2b4f9e' });
    this.book.scale.setScalar(0.7); this.book.position.y = 2.9; this.book.visible = false;
    this.group.add(this.book);
    Core.scene.add(this.group);
    this.lead = null; this.leadPos = this.pos.clone();
    this.ghost = null; this.fight = null; this.queue = Promise.resolve();
    this.setStatus(this.status);
    if (m.fight) this.startFight(m.fight, true);
    this.place();
  }
  /** Bạn cùng nhóm: bảng tên nền xanh lá */
  setParty(on) {
    if (this._party === on) return; this._party = on;
    this.tag.userData.draw([{ text: (on ? '👥 ' : '') + this.name }, { text: 'Lớp ' + (this.className || '?'), font: '700 22px system-ui, sans-serif', color: on ? '#d8ffe6' : '#ffd27a' }], on ? 'rgba(26,140,72,.88)' : undefined);
  }
  setStatus(st) {
    this.status = st;
    this.icon.visible = st === 'in_match' || (!!this.fight && !PRIVATE_FIGHT.has(this.fight.kind));
  }
  ensureLead() {
    if (this.lead || !this.pkmId) return;
    this.lead = new PkmSprite(this.pkmId, { scale: 0.85 });
    addAura(this.lead, this.pkmId);                 // 4★/5★: hào quang VIP
    this.lead.group.position.copy(this.leadPos);
    Core.scene.add(this.lead.group);
    this.lead.load(60);
  }
  dropLead() { if (this.lead) { Core.scene.remove(this.lead.group); this.lead = null; } }
  setAvatar(id) { if (id === this.pkmId) return; this.pkmId = id; this.dropLead(); }
  place() {
    const H = this.ctx.heightAt;
    this.pos.y = H(this.pos.x, this.pos.z);
    this.group.position.copy(this.pos);
    if (this.act === 'swim' && this.ctx.waterY != null && this.pos.y < this.ctx.waterY) this.group.position.y = this.ctx.waterY;
    this.char.group.rotation.y = this.ry;
  }
  /** Bạn ấy làm hoạt động (null = thôi) */
  setAct(a) {
    if (MOUNT_ACTS[this.act] && !MOUNT_ACTS[a]) releaseLead(this.lead);
    this.act = a; this.char.play(MOUNT_ACTS[a] ? poseOf(a, !!this.lead && isUpright(this.lead.id)) : a);
    if (!MOUNT_ACTS[a]) this.char.hideFar(null);
  }
  setLook(l) { if (!l) return; this.char.setLook(l); dressChibi(this.char, gearFromLook(l.eq), true); }
  update(dt, show, showLead) {
    if (this.inPvp) show = false;
    if (this.inCoop) showLead = false;             // đang đánh cùng mình: Pokémon của bạn ấy do 3d-coop.js vẽ                  // đang đấu với mình: trận đấu đã vẽ Pokémon của bạn ấy
    this.group.visible = show;
    // nội suy mượt tới vị trí server gửi; xa quá thì nhảy luôn
    const d = Math.hypot(this.goal.x - this.pos.x, this.goal.z - this.pos.z);
    if (d > 10) { this.pos.x = this.goal.x; this.pos.z = this.goal.z; }
    else if (d > 0.02) {
      const k = 1 - Math.exp(-dt * 9);
      this.pos.x += (this.goal.x - this.pos.x) * k; this.pos.z += (this.goal.z - this.pos.z) * k;
    }
    this.moving = d > 0.08; if (this.moving) this.walkT += dt * 12;
    this.place();
    // dáng đi/chạy theo tốc độ thật; đi là thôi hoạt động lặp (trừ bơi)
    const sp = dt > 0 ? Math.hypot(this.pos.x - this.lastPos.x, this.pos.z - this.lastPos.z) / dt : 0;
    this.lastPos.copy(this.pos);
    if (show) {
      const swim = this.act === 'swim' && this.ctx.waterY != null && this.ctx.heightAt(this.pos.x, this.pos.z) < this.ctx.waterY - 0.1;
      const seated = this.act === 'ride' || this.act === 'surf' || this.act === 'fly' || this.act === 'glide';
      this.char.update(dt, seated ? 0 : Math.min(sp, 7), swim);
      const e = LOOP_EMO[this.act];
      if (e && this.ctx.fxAllowed()) { this.emoT -= dt; if (this.emoT <= 0) { this.emoT = e[1]; emote(Core.scene, V(this.pos.x, this.group.position.y + e[2], this.pos.z), e[0], 0.32); } }
    }
    // Pokémon đi cùng: theo sau trainer, hoặc đứng trước con quái khi đang đánh
    showLead = showLead && !this.inPvp;            // đang đấu với mình: Pokémon của bạn ấy do 3d-pvp.js vẽ
    if (show && showLead) this.ensureLead(); else if (this.lead && !show) this.lead.group.visible = false;
    if (!showLead) this.dropLead();
    if (this.lead) {
      this.lead.group.visible = show;
      const H = this.ctx.heightAt;
      if (this.ghost) {
        const g = this.ghost.group.position, dir = V(g.x - this.pos.x, 0, g.z - this.pos.z).normalize();
        const want = V().copy(g).addScaledVector(dir, -2.2);
        this.leadPos.lerp(want, 1 - Math.exp(-dt * 5));
        this.lead.faceToward(g.x, g.z);
      } else {
        const dx = this.pos.x - this.leadPos.x, dz = this.pos.z - this.leadPos.z, dd = Math.hypot(dx, dz);
        if (dd > 1.3) { const st = Math.min(dd - 1.3, 5 * dt); this.leadPos.x += dx / dd * st; this.leadPos.z += dz / dd * st; this.lead.faceByVelocity(dx, dz); }
      }
      this.leadPos.y = H(this.leadPos.x, this.leadPos.z);
      this.lead.group.position.copy(this.leadPos);
      // bạn ấy đang cưỡi / lướt nước / bay / ôm (3d-mount.js)
      if (MOUNT_ACTS[this.act] && !this.ghost) {
        const g = H(this.pos.x, this.pos.z), wy = this.ctx.waterY ?? -0.55;
        const fh = this.act === 'fly' ? FLY_H : this.act === 'glide' ? GLIDE_H : 0;
        this.flyAlt = fh ? (this.flyAlt || 0) + (fh - (this.flyAlt || 0)) * Math.min(1, dt * 1.6) : 0;
        const base = fh ? Math.max(g, wy) + this.flyAlt : this.act === 'surf' ? Math.max(g, wy) : g;
        placeMounted(this.act, this.group, this.lead, this.pos.x, this.pos.z, base, this.ry);
        this.leadPos.set(this.pos.x, base, this.pos.z);
      }
    }
    if (this.ghost) this.ghost.group.visible = show && !this.ghost.caught;
  }
  // ── cảnh đánh quái của bạn này (cách B) ──
  startFight(f, late) {
    this.endFight(true);
    if (this.inCoop) return;                       // đang đánh cùng mình: trận đã vẽ sẵn
    this.fight = f;
    if (PRIVATE_FIGHT.has(f.kind)) { this.book.visible = true; this.icon.visible = false; return; }     // đang làm bài / nhiệm vụ: chỉ hiện 📚
    this.icon.visible = true;
    if (!this.ctx.fxAllowed()) return;
    const g = new PkmSprite(f.wid, { scale: f.kind === 'boss' ? 1.4 : f.kind === 'lesson' ? 1 : 0.75 });
    const [fx, fz] = this.ctx.toLocal(f.x, f.z);
    g.group.position.set(fx, this.ctx.heightAt(fx, fz), fz);
    Core.scene.add(g.group);
    g.load(80).then(() => { if (!late) glow(g.worldCenter(V()), new THREE.Color('#ffffff'), 1.6, 0.4, { grow: 1.5 }); });
    this.ghost = g;
  }
  fx(o) {
    if (!this.ghost || !this.lead || !this.ghost.ready || !this.lead.ready || !this.group.visible || !this.ctx.fxAllowed()) return;
    this.queue = this.queue.then(async () => {
      if (!this.ghost || !this.lead) return;
      if (o.k === 'skill') {
        const me = o.by !== 'wild';
        await playSkill(o.skill, {
          attacker: me ? this.lead : this.ghost, target: me ? this.ghost : this.lead,
          type: skillType(o.skill), missed: !o.hit, power: 0.8,
        }).catch(() => {});
      } else if (o.k === 'throw') {
        const g = this.ghost;
        await throwBall({ from: V(this.pos.x, this.pos.y + 1.5, this.pos.z), target: g, success: o.ok, fled: o.fled, toward: Core.camera.position.clone() }).catch(() => {});
        if (o.ok && g) g.caught = true;
      }
    });
  }
  endFight(silent) {
    this.fight = null; this.book.visible = false;
    this.icon.visible = this.status === 'in_match';
    const g = this.ghost; this.ghost = null;
    if (!g) return;
    if (silent) { Core.scene.remove(g.group); return; }
    this.queue = this.queue.then(() => tween(0.5, k => g.setOpacity(1 - k)).then(() => Core.scene.remove(g.group)));
  }
  say(text, priv) { sayOn(this.group, text, 2.95, { priv }); }
  dispose() { this.endFight(true); this.dropLead(); this.char.dispose(); Core.scene.remove(this.group); }
}

// ───────────────────────── Kết nối + API ─────────────────────────
export const Online = {
  socket: null, ok: false, map: null, sid: null,
  remotes: new Map(),
  heightAt: () => 0,
  // thế giới nối vòng: toạ độ gửi đi là canon, toạ độ nhận về đổi sang bản sao gần mình (3d-game.js gán lại)
  toWire: (x, z) => [x, z],
  toLocal: (x, z) => [x, z],
  name: localStorage.getItem('trainerName') || 'Ẩn danh',
  className: localStorage.getItem('trainerClass') || null,
  get playerId() { return `${this.className || '?'}|${this.name}`; },
  busy: false,
  _l: {},
  on(ev, cb) { (this._l[ev] = this._l[ev] || []).push(cb); },
  emit(ev, d) { (this._l[ev] || []).forEach(cb => { try { cb(d); } catch (e) { console.error(e); } }); },
  fxAllowed() { return Perf.cfg.others.fx; },

  connect() {
    if (this.socket || typeof window.io !== 'function') { if (!window.io) this.status('Chơi một mình (không kết nối được máy chủ)'); return; }
    const s = this.socket = window.io(SERVER_URL, { transports: ['websocket', 'polling'] });
    s.on('connect', () => {
      // ownedCount 1 → trận online từ bản đồ 3D luôn là 1 vs 1 (Pokémon dẫn đầu)
      s.emit('presence:hello', { playerId: this.playerId, name: this.name, className: this.className, ownedCount: 1, busy: this.busy });
      this.ok = true;
      setTimeout(() => this.rejoin(), 150);
      this.emit('connect');
    });
    s.on('disconnect', () => { this.ok = false; this.status('Mất kết nối — đang thử lại…'); });
    s.on('presence:replaced', () => { this.emit('toast', 'Tài khoản này vừa mở ở thiết bị/tab khác.'); });
    // thế giới 3D
    s.on('w3:enter', m => { if (m.playerId !== this.playerId) this.add(m); this.count(); this.emit('roster'); });
    s.on('w3:leave', d => { const r = this.bySid(d.sid); if (r) { r.dispose(); this.remotes.delete(r.playerId); } this.count(); this.emit('roster'); });
    s.on('w3:tick', arr => arr.forEach(([sid, x, z, ry]) => { const r = this.bySid(sid); if (r) { const [lx, lz] = this.toLocal(x, z); r.goal.set(lx, 0, lz); r.ry = ry; } }));
    s.on('w3:status', d => { const r = this.bySid(d.sid); if (r) r.setStatus(d.status); this.emit('roster'); });
    // chat trong map (3d-social.js vẽ bong bóng + lịch sử)
    s.on('w3:chat', m => this.emit('chat', m));
    s.on('w3:chat_err', d => this.emit('toast', ({ fast: 'Gửi chậm lại chút nhé!', limit: 'Bạn nhắn nhiều quá, nghỉ 1 phút nhé.', gone: 'Bạn ấy đang offline.', not_friend: 'Chỉ nhắn riêng được với bạn bè (2 bên đã kết bạn).', no_party: 'Bạn chưa ở trong nhóm nào.' })[d.reason] || 'Chưa gửi được tin nhắn.'));
    // bạn bè · nhóm · cùng nhóm đánh quái (3d-friends.js, 3d-party.js)
    s.on('w3:friend:ping', d => this.emit('friendPing', d));
    s.on('w3:party', st => { this.party = st; this.emit('party', st); });
    s.on('w3:party:invite', d => this.emit('partyInvite', d));
    s.on('w3:party:note', d => this.emit('toast', '👥 ' + d.text));
    s.on('w3:party:pos', arr => { this.partyPos = arr; this.emit('partyPos', arr); });
    s.on('w3:coop', d => this.emit('coop', d));
    s.on('w3:avatar', d => { const r = this.bySid(d.sid); if (r) r.setAvatar(d.pkmId); });
    s.on('w3:act', d => { const r = this.bySid(d.sid); if (r) r.setAct(d.a || null); });
    s.on('w3:look', d => { const r = this.bySid(d.sid); if (r) r.setLook(d.look); });
    s.on('w3:fx', d => {
      const r = this.bySid(d.sid); if (!r) return;
      if (d.k === 'start') r.startFight(d);
      else if (d.k === 'end') r.endFight();
      else r.fx(d);
    });
    // thách đấu (server.js như cũ)
    s.on('challenge:incoming', d => this.showIncoming(d));
    s.on('challenge:sent', () => this.emit('toast', '📨 Đã gửi lời thách đấu, chờ bạn ấy trả lời…'));
    s.on('challenge:declined', () => this.emit('toast', '😕 Bạn ấy không nhận lời thách đấu.'));
    s.on('challenge:queued', () => this.emit('toast', '📨 Bạn ấy đang bận — sẽ tự vào trận khi rảnh.'));
    s.on('challenge:forced', d => this.emit('toast', `⚔️ ${d.fromName} vào trận với bạn!`));
    s.on('challenge:expired', () => this.emit('toast', 'Lời mời đã hết hạn.'));
    s.on('challenge:cancelled', () => { this.hideIncoming(); this.emit('toast', 'Người mời đã rời đi.'); });
    s.on('challenge:error', d => this.emit('toast', ({ busy: 'Bạn ấy đang bận mất rồi!', offline: 'Bạn ấy không còn online.', already_pending: 'Bạn ấy đang có lời mời khác.', self_busy: 'Bạn đang trong trận.', too_fast: 'Gửi nhanh quá, thử lại sau.' })[d.reason] || 'Không gửi được lời mời.'));
    // trận 1 vs 1 → 3d-pvp.js xử lý
    s.on('match:found', d => { sessionStorage.setItem('t3d_room', d.roomId); this.emit('match', d); });
    ['match:cancelled', 'battle:start', 'state:update', 'round:result', 'battle:end', 'pvp:guard',
      'opponent:disconnected', 'opponent:reconnected', 'room:rejoin_ok', 'room:rejoin_failed']
      .forEach(ev => s.on(ev, d => this.emit(ev, d)));
    window.addEventListener('pagehide', () => { if (s.connected && !sessionStorage.getItem('t3d_room')) s.emit('presence:bye'); });
  },

  /** Vào map 3D của 1 lớp (gọi lại mỗi lần đổi map) */
  join(map, pos, pkmId) {
    this.map = map; this._pos = pos; this.pkmId = pkmId;
    this.clear();
    this.rejoin();
  },
  rejoin() {
    const s = this.socket; if (!s || !s.connected || !this.map) return;
    const p = this._pos || V();
    const [wx, wz] = this.toWire(p.x, p.z);
    s.emit('w3:join', { map: this.map, x: wx, z: wz, ry: 0, pkmId: this.pkmId, look: this.look || undefined }, res => {
      if (!res || !res.ok) {
        if (res && res.reason === 'no_hello') setTimeout(() => this.rejoin(), 600);
        else this.status(res && res.reason === 'full' ? 'Map đông quá — đang chơi một mình' : 'Chơi một mình');
        return;
      }
      this.sid = res.you.sid; this.key = res.key || this.key;
      if (this._friendKeys) s.emit('w3:friends', { keys: this._friendKeys });
      this.clear();
      res.members.forEach(m => this.add(m));
      this.count(); this.emit('roster');
    });
    const room = sessionStorage.getItem('t3d_room');
    if (room) s.emit('room:rejoin', { roomId: room, playerId: this.playerId });
  },
  clear() { this.remotes.forEach(r => r.dispose()); this.remotes.clear(); },
  add(m) {
    const old = this.remotes.get(m.playerId); if (old) old.dispose();
    this.remotes.set(m.playerId, new Remote(m, this));
  },
  bySid(sid) { for (const r of this.remotes.values()) if (r.sid === sid) return r; return null; },
  count() { this.status(this.remotes.size ? `🟢 ${this.remotes.size} bạn trên map` : '🟢 Online · chưa có bạn nào trên map'); },
  status(t) { const el = $('hud-online'); if (el) el.textContent = t; },

  /** Mỗi khung hình: gửi vị trí mình (thưa) + vẽ người khác theo mức máy */
  update(dt, me, ry) {
    const s = this.socket;
    if (s && s.connected && this.sid && me) {
      this._mt = (this._mt || 0) + dt;
      const lp = this._last || (this._last = V(1e9, 0, 0));
      if (this._mt > 0.12 && (Math.hypot(me.x - lp.x, me.z - lp.z) > 0.15 || Math.abs(ry - (this._lry ?? 1e9)) > 0.2)) {
        this._mt = 0; lp.copy(me); this._lry = ry;
        const [wx, wz] = this.toWire(me.x, me.z);
        s.emit('w3:move', { x: Math.round(wx * 10) / 10, z: Math.round(wz * 10) / 10, ry: Math.round(ry * 10) / 10 });
      }
    }
    if (!this.remotes.size) return;
    const cfg = Perf.cfg.others;
    const list = [...this.remotes.values()].map(r => ({ r, d: me ? Math.hypot(r.pos.x - me.x, r.pos.z - me.z) : 0 })).sort((a, b) => a.d - b.d);
    list.forEach(({ r, d }, i) => r.update(dt, i < cfg.max && d < cfg.r, cfg.lead));
  },
  /** Chạm vào bạn khác trên màn hình */
  pick(raycaster) {
    const meshes = [...this.remotes.values()].filter(r => r.group.visible).map(r => r.body);
    const hit = raycaster.intersectObjects(meshes, false)[0];
    return hit ? hit.object.userData.remote : null;
  },
  /** Chat: o = { ch: 'world' | 'party' | 'friend', toKey } */
  chat(text, o = {}) {
    const s = this.socket; if (!(s && s.connected && this.sid)) return;
    if (typeof o !== 'object') o = { to: o };   // kiểu cũ: chat(text, sid)
    s.emit('w3:chat', { text, ch: o.ch, toKey: o.toKey || undefined, to: o.to || undefined });
  },
  get ready() { const s = this.socket; return !!(s && s.connected && this.sid); },
  /** Báo server danh sách bạn (để nhắn riêng + hỏi ai online) */
  setFriends(keys) { this._friendKeys = keys.slice(0, 40); if (this.ready) this.socket.emit('w3:friends', { keys: this._friendKeys }); },
  presence(keys) {
    return new Promise(res => {
      if (!this.ready || !keys.length) return res([]);
      const t = setTimeout(() => res([]), 5000);
      this.socket.emit('w3:presence', { keys }, r => { clearTimeout(t); res(Array.isArray(r) ? r : []); });
    });
  },
  friendPing(toKey, kind) { if (this.ready) this.socket.emit('w3:friend:ping', { toKey, kind }); },
  partyInvite(target) {
    return new Promise(res => {
      if (!this.ready) return res({ ok: false, reason: 'offline' });
      this.socket.emit('w3:party:invite', target, r => res(r || { ok: false }));
    });
  },
  partyAnswer(id, yes) { return new Promise(res => { if (!this.ready) return res({ ok: false }); this.socket.emit('w3:party:answer', { id, yes }, r => res(r || { ok: false })); }); },
  partyLeave() { if (this.ready) this.socket.emit('w3:party:leave'); this.party = null; this.emit('party', null); },
  partyKick(key) { if (this.ready) this.socket.emit('w3:party:kick', { key }); },
  partyLead(key) { if (this.ready) this.socket.emit('w3:party:lead', { key }); },
  coop(o) { if (this.ready) this.socket.emit('w3:coop', o); },
  setBusy(v) { this.busy = !!v; const s = this.socket; if (s && s.connected) s.emit('presence:status', { busy: this.busy }); },
  fx(o) {
    const s = this.socket; if (!(s && s.connected && this.sid)) return;
    if (o.k === 'start') this._quiet = PRIVATE_FIGHT.has(o.kind);
    else if (o.k === 'end') this._quiet = false;
    else if (this._quiet) return;                    // trận riêng (đánh bài / cốt truyện): không gửi chiêu, ném bóng
    if (o.x != null) { const [wx, wz] = this.toWire(o.x, o.z); o = { ...o, x: wx, z: wz }; }
    s.emit('w3:fx', o);
  },
  /** Hoạt động của mình (null = thôi) → bạn ở gần thấy */
  act(a) { if (a === this._act) return; this._act = a; const s = this.socket; if (s && s.connected && this.sid) s.emit('w3:act', { a: a || null }); },
  setLook(l) { this.look = l; const s = this.socket; if (s && s.connected && this.sid) s.emit('w3:look', l); },
  avatar(pkmId) { this.pkmId = pkmId; const s = this.socket; if (s && s.connected && this.sid) s.emit('w3:avatar', { pkmId }); },
  challenge(r) { if (window.__t3dGate && window.__t3dGate('thách đấu bạn')) return; const s = this.socket; if (s && s.connected) s.emit('challenge:send', { toPlayerId: r.playerId, message: 'Đấu 1 vs 1 trên bản đồ 3D nhé!' }); },

  // ── thẻ thông tin khi chạm vào bạn khác ──
  showCard(r) {
    let c = $('ol-card');
    if (!c) { c = document.createElement('div'); c.id = 'ol-card'; document.body.appendChild(c); }
    const can = r.status === 'idle' && !this.busy && !this.pvpOpp;
    c.innerHTML = `<div class="olc-row"><img src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${r.pkmId || 25}.png" alt="">
      <div><b>${esc(r.name)}</b><small>Lớp ${esc(r.className || '?')} · <i class="st-${r.status}">${STATUS_TXT[r.status] || ''}</i></small></div></div>
      <div class="olc-btns"><button class="r-btn gray" id="olc-close">Đóng</button>
      <button class="r-btn" id="olc-fight" ${can ? '' : 'disabled'}>⚔️ Thách đấu 1 vs 1</button></div>
      ${can ? '' : `<div class="olc-why">${this.busy ? 'Bạn đang đánh nhau.' : 'Bạn ấy đang bận, đợi lát nhé.'}</div>`}`;
    c.classList.add('show');
    $('olc-close').onclick = () => c.classList.remove('show');
    $('olc-fight').onclick = () => { c.classList.remove('show'); this.challenge(r); Sfx.click(); };
  },
  // ── popup nhận lời mời (10 giây như server) ──
  showIncoming(d) {
    // chưa xong bài hôm nay → tự từ chối, nhắc làm bài
    if (window.__t3dLocked && window.__t3dLocked()) { this.socket?.emit('challenge:decline'); this.emit('toast', `⚔️ ${d.fromName} thách đấu — làm xong bài hôm nay rồi mới nhận đấu được nhé!`); return; }
    let c = $('ol-inc');
    if (!c) { c = document.createElement('div'); c.id = 'ol-inc'; document.body.appendChild(c); }
    let left = 10;
    c.innerHTML = `<div class="oli-t">⚔️ <b>${esc(d.fromName)}</b>${d.fromClass ? ` (lớp ${esc(d.fromClass)})` : ''} thách đấu bạn!</div>
      ${d.message ? `<div class="oli-m">"${esc(d.message)}"</div>` : ''}
      <div class="olc-btns"><button class="r-btn gray" id="oli-no">Từ chối</button><button class="r-btn" id="oli-yes">Nhận đấu · <span id="oli-cd">10</span>s</button></div>`;
    c.classList.add('show');
    Sfx.synth?.tone({ type: 'square', f0: 660, f1: 990, dur: 0.15, vol: 0.07 });
    clearInterval(this._incT);
    this._incT = setInterval(() => { left--; const el = $('oli-cd'); if (el) el.textContent = Math.max(0, left); if (left <= 0) this.hideIncoming(); }, 1000);
    $('oli-yes').onclick = () => { this.hideIncoming(); this.socket?.emit('challenge:accept', { fromPlayerId: d.fromPlayerId }); };
    $('oli-no').onclick = () => { this.hideIncoming(); this.socket?.emit('challenge:decline'); };
  },
  hideIncoming() { clearInterval(this._incT); $('ol-inc')?.classList.remove('show'); },
  remoteOf(playerId) { return this.remotes.get(playerId) || null; },
};
