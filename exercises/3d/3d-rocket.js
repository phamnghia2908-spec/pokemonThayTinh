/**
 * 3d-rocket.js — Đội Hoả Tiễn đi lang thang trên bản đồ (chốt 29/11).
 *  - Mỗi khu 1 nhóm riêng (3d-data-rocket.js). Chỗ đứng + 2 Pokémon của nhóm đổi mỗi ngày,
 *    cùng ngày mọi bạn thấy giống nhau (gieo hạt theo ngày, 3d-daily.js).
 *  - Thấy người chơi trong 12 m thì hiện "!" rồi chạy tới, nói 1 câu tiếng Anh (có đọc) → vào trận 2v2.
 *  - Mỗi người chỉ bị tấn công 1 LẦN MỖI NGÀY (localStorage t3d_rocket_day). Sau trận cả đội rút lui đến hôm sau.
 *  - Chưa xong bài hôm nay / đang nghỉ sau trận / đang hỏi gì đó thì không tấn công (ctx.canAttack).
 *  - Dù đang cưỡi / bay / lướt nước vẫn bị tấn công.
 *  - ĐI SĂN (30/11): xong bài hôm nay → trong 1–5 phút nhóm của khu đang đứng tự xuất hiện cách ~20 m và chạy tới
 *    (không từ chối, không bỏ chạy). Đang ở trong nhà / trận khác / đang hỏi gì thì đứng chờ.
 */
import { THREE, Core } from './3d-core.js';
import { Chibi, emote } from './3d-char.js';
import { ROCKET_TEAMS, ROCKET_SEE, ROCKET_HUNT, ROCKET_MASCOT, ROCKET_MOTTO } from './3d-data-rocket.js';
import { PkmSprite } from './3d-sprites.js';
import { speakEn } from './3d-ui-actions.js';
import { dayKey, seeded } from './3d-daily.js';
import { nearX, wrap } from './3d-world-noise.js';
import { makeBeacon } from './3d-beacon.js';

const KEY = 't3d_rocket_day', HUNT_KEY = 't3d_rocket_hunt';
const SPAWN_R = 140, DESPAWN_R = 200;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function tagTex(t1, t2, color) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(20,22,30,.86)'; g.beginPath(); g.roundRect(4, 8, 376, 80, 22); g.fill();
  g.strokeStyle = color; g.lineWidth = 5; g.stroke();
  g.fillStyle = '#e5483b'; g.font = '900 30px system-ui, sans-serif'; g.textAlign = 'center';
  g.fillText('🚀 ' + t1, 192, 44);
  g.fillStyle = '#ffffff'; g.font = '800 24px system-ui, sans-serif'; g.fillText(t2, 192, 76);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export const Rocket = {
  ctx: null, list: new Map(), spots: null, day: null,

  /** ctx = { S, H, world, canAttack(), canHunt(), lessonDone(), onAttack(npc) → Promise (chạy trận), say(en, vi), toast } */
  init(ctx) { this.ctx = ctx; },
  /** Lúc đội Hoả Tiễn đi săn hôm nay (ms) — hẹn ngẫu nhiên 1–5 phút tính từ lần đầu thấy đã xong bài hôm nay */
  huntDue() {
    const d = dayKey(); let h = null;
    try { h = JSON.parse(localStorage.getItem(HUNT_KEY) || 'null'); } catch (e) { /* */ }
    if (!h || h.day !== d) {
      const sec = ROCKET_HUNT.minSec + Math.random() * (ROCKET_HUNT.maxSec - ROCKET_HUNT.minSec);
      h = { day: d, at: Date.now() + sec * 1000 };
      localStorage.setItem(HUNT_KEY, JSON.stringify(h));
    }
    return h.at;
  },
  /** Thả nhóm của khu đang đứng ra cách ~20 m rồi lao tới */
  startHunt() {
    const { S, world } = this.ctx, P = S.T.pos;
    const Z = world.zoneAt(P.x, P.z);
    const cls = ROCKET_TEAMS[Z?.cls] ? Z.cls : ROCKET_TEAMS[S.todayCls] ? S.todayCls : Object.keys(ROCKET_TEAMS)[0];
    const sp = this.daySpots()[cls] || { ids: ROCKET_TEAMS[cls].pool.slice(0, 2), zoneName: '' };
    let n = this.list.get(cls);
    if (!n) n = this.spawn(cls, { ...sp, ...this.nearSpot() });
    else this.moveNear(n);
    n.hunt = true; n.state = 'chase'; n.chaseT = 0; n.target = null;
    emote(Core.scene, V(n.pos.x, n.pos.y + 2.2, n.pos.z), 'alert', 0.8);
    this.ctx.toast && this.ctx.toast(`🚀 ${n.T.team} của Đội Hoả Tiễn đang tới tìm bạn!`);
    this.hunter = n;
  },
  /** chỗ đứng được cách người chơi ~20 m */
  nearSpot() {
    const { S, world } = this.ctx, P = S.T.pos;
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2, r = ROCKET_HUNT.dist * (0.85 + Math.random() * 0.3);
      const x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r;
      if (world.isWalkable(x, z)) return { x, z };
    }
    return { x: P.x + ROCKET_HUNT.dist, z: P.z };
  },
  /** đưa NPC (đang ở xa) tới gần người chơi */
  moveNear(n) {
    const P = this.ctx.S.T.pos;
    if (Math.hypot(P.x - nearX(n.pos.x, P.x), P.z - nearX(n.pos.z, P.z)) < 30) return;
    const at = this.nearSpot();
    n.pos.set(at.x, this.ctx.H(at.x, at.z), at.z); n.home.copy(n.pos);
    n.ch.group.position.copy(n.pos);
  },
  attackedToday() { return localStorage.getItem(KEY) === dayKey(); },
  markAttacked() { localStorage.setItem(KEY, dayKey()); },

  /** Chỗ đứng hôm nay của từng nhóm (toạ độ canon) */
  daySpots() {
    if (this.spots && this.day === dayKey()) return this.spots;
    const { world } = this.ctx, L = world.layout, out = {};
    for (const Z of L.zones) {
      const T = ROCKET_TEAMS[Z.cls]; if (!T) continue;
      const rnd = seeded('rocket', dayKey(), Z.cls);
      let spot = null;
      for (let i = 0; i < 80 && !spot; i++) {
        const a = rnd() * Math.PI * 2, r = 30 + rnd() * 75;
        const x = wrap(Z.x + Math.cos(a) * r), z = wrap(Z.z + Math.sin(a) * r);
        if (!world.isWalkable(x, z) || window.__t3dInArea?.(x, z)) continue;
        if (L.clearDist(x, z) < 12 || L.pathDist(x, z) < 5) continue;   // không chắn bài học / đường đi
        spot = { x, z };
      }
      if (!spot) continue;
      // 2 Pokémon hôm nay của nhóm
      const pool = T.pool.slice(), ids = [];
      while (ids.length < 2 && pool.length) ids.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
      out[Z.cls] = { ...spot, ids, cls: Z.cls, zoneName: Z.name };
    }
    this.spots = out; this.day = dayKey();
    return out;
  },

  spawn(cls, sp) {
    const T = ROCKET_TEAMS[cls], { S, H } = this.ctx;
    const ch = new Chibi(T.look, { lite: true, shadow: true });
    const x = nearX(sp.x, S.T.pos.x), z = nearX(sp.z, S.T.pos.z);
    const pos = V(x, H(x, z), z);
    ch.group.position.copy(pos);
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagTex('Đội Hoả Tiễn', `${T.team} · ${T.name}`, T.color), transparent: true, depthWrite: false }));
    tag.scale.set(2.8, 0.7, 1); tag.position.set(0, 2.55, 0); tag.renderOrder = 24;
    ch.group.add(tag);
    const beacon = makeBeacon({ color: '#e5483b', icon: '🚀' });
    ch.group.add(beacon);
    Core.scene.add(ch.group);
    // người thứ 2 + Meowth đi theo
    const ch2 = new Chibi(T.partner.look, { lite: true, shadow: true });
    ch2.group.position.copy(pos); Core.scene.add(ch2.group);
    const cat = new PkmSprite(ROCKET_MASCOT, {}); cat.group.position.copy(pos); Core.scene.add(cat.group); cat.load(60);
    const n = { cls, T, ids: sp.ids, ch, ch2, cat, pos, home: pos.clone(), target: null, wait: 1 + Math.random() * 2, state: 'patrol', tag, beacon, zoneName: sp.zoneName };
    this.list.set(cls, n);
    return n;
  },
  remove(n) { Core.scene.remove(n.ch.group); if (n.ch2) Core.scene.remove(n.ch2.group); if (n.cat) Core.scene.remove(n.cat.group); n.tag.material.map?.dispose(); n.tag.material.dispose(); n.beacon?.userData.dispose(); this.list.delete(n.cls); },
  /** Chấm trên bản đồ: [{ x, z, hunt }] — đã bị tấn công hôm nay thì không còn */
  markers() {
    if (!this.ctx || !this.ctx.world || this.attackedToday()) return [];
    const out = [], spots = this.daySpots();
    for (const cls in spots) {
      const n = this.list.get(cls);
      out.push(n ? { x: n.pos.x, z: n.pos.z, hunt: !!n.hunt } : { x: spots[cls].x, z: spots[cls].z });
    }
    return out;
  },
  clear() { [...this.list.values()].forEach(n => this.remove(n)); },

  update(dt) {
    if (!this.ctx || !this.ctx.world) return;
    const { S, H } = this.ctx;
    if (this.attackedToday()) { if (this.list.size && !this.leaving && !this.fighting) this.clear(); return; }      // đã bị tấn công hôm nay → cả đội rút lui
    if (this.day && this.day !== dayKey()) { this.clear(); this.spots = null; }
    const P = S.T.pos;
    // dựng / bỏ theo khoảng cách
    const spots = this.daySpots();
    for (const cls in spots) {
      const sp = spots[cls], dx = wrap(sp.x - P.x), dz = wrap(sp.z - P.z), d = Math.hypot(dx, dz);
      const n = this.list.get(cls);
      if (!n && d < SPAWN_R) this.spawn(cls, sp);
      else if (n && d > DESPAWN_R && n.state === 'patrol' && !n.hunt) this.remove(n);
    }
    // đi săn: đến giờ hẹn thì tự tìm tới; đang đi săn mà người chơi dịch chuyển đi xa → xuất hiện lại gần
    if (this.ctx.lessonDone && this.ctx.lessonDone()) {
      const h = this.hunter;
      if (!h && Date.now() >= this.huntDue() && this.ctx.canHunt()) this.startHunt();
      else if (h && this.list.get(h.cls) === h && Math.hypot(P.x - nearX(h.pos.x, P.x), P.z - nearX(h.pos.z, P.z)) > 70) this.moveNear(h);
      else if (h && this.list.get(h.cls) !== h && !this.leaving) this.hunter = null;   // bị dọn đi → lần sau hẹn lại
    }
    for (const n of this.list.values()) this.step(n, dt);
  },

  step(n, dt) {
    const { S, H, world } = this.ctx, P = S.T.pos;
    // giữ toạ độ gần người chơi (thế giới nối vòng)
    const nx = nearX(n.pos.x, P.x), nz = nearX(n.pos.z, P.z);
    if (nx !== n.pos.x || nz !== n.pos.z) { const ox = nx - n.pos.x, oz = nz - n.pos.z; n.pos.x = nx; n.pos.z = nz; n.home.x += ox; n.home.z += oz; }
    const d = Math.hypot(P.x - n.pos.x, P.z - n.pos.z);
    let speed = 0;
    if (n.state === 'patrol') {
      if (d < ROCKET_SEE && this.ctx.canAttack()) {
        n.state = 'chase'; n.chaseT = 0;
        emote(Core.scene, V(n.pos.x, n.pos.y + 2.2, n.pos.z), 'alert', 0.7);
      } else {
        n.wait -= dt;
        if (!n.target && n.wait <= 0) {
          for (let i = 0; i < 8; i++) { const a = Math.random() * 6.28, r = 2 + Math.random() * 6; const x = n.home.x + Math.cos(a) * r, z = n.home.z + Math.sin(a) * r; if (world.isWalkable(x, z)) { n.target = V(x, 0, z); break; } }
          n.wait = 2 + Math.random() * 3;
        }
        if (n.target) speed = 1.2;
      }
    }
    if (n.state === 'chase' && n.hunt) {
      // đi săn: không bỏ cuộc; người chơi đang bận (trong nhà, trận khác, đang hỏi…) thì đứng chờ
      if (!this.ctx.canHunt()) { n.target = null; }
      else if (d < 2.4) { n.state = 'talk'; this.attack(n); return; }
      else { n.target = V(P.x, 0, P.z); speed = ROCKET_HUNT.speed; }
    } else if (n.state === 'chase') {
      n.chaseT += dt;
      if (!this.ctx.canAttack() || n.chaseT > 8) { n.state = 'patrol'; n.target = n.home.clone(); }
      else if (d < 2.4) { n.state = 'talk'; this.attack(n); return; }
      else { n.target = V(P.x, 0, P.z); speed = 5.2; }
    }
    if (n.target && speed > 0) {
      const dx = n.target.x - n.pos.x, dz = n.target.z - n.pos.z, L = Math.hypot(dx, dz);
      if (L < 0.3) { n.target = null; }
      else {
        const st = Math.min(L, speed * dt);
        const x = n.pos.x + dx / L * st, z = n.pos.z + dz / L * st;
        if (n.state === 'chase' || world.isWalkable(x, z)) { n.pos.x = x; n.pos.z = z; } else n.target = null;
        n.ch.group.rotation.y = Math.atan2(dx, dz);
      }
    }
    n.pos.y = Math.max(H(n.pos.x, n.pos.z), world.waterY ?? -1e9);
    n.ch.group.position.copy(n.pos);
    n.ch.update(dt, n.target && speed ? speed : 0, false);
    n.beacon?.userData.tick(dt);
    this.followers(n, dt, n.target && speed ? speed : 0);
  },
  /** Người thứ 2 đứng / chạy bên cạnh, Meowth chạy phía trước-bên kia */
  followers(n, dt, speed, faceTo) {
    const ry = n.ch.group.rotation.y, fx = Math.sin(ry), fz = Math.cos(ry), rx = Math.cos(ry), rz = -Math.sin(ry);
    const { H } = this.ctx;
    if (n.ch2) {
      const x = n.pos.x - rx * 1.25 - fx * 0.35, z = n.pos.z - rz * 1.25 - fz * 0.35;
      const g = n.ch2.group.position, k = Math.min(1, dt * 8);
      g.x += (x - g.x) * k; g.z += (z - g.z) * k; g.y = H(g.x, g.z);
      n.ch2.group.rotation.y = faceTo ? Math.atan2(faceTo.x - g.x, faceTo.z - g.z) : ry;
      n.ch2.update(dt, speed, false);
    }
    if (n.cat) {
      const x = n.pos.x + rx * 1.1 + fx * 0.6, z = n.pos.z + rz * 1.1 + fz * 0.6;
      const g = n.cat.group.position, k = Math.min(1, dt * 8), ox = g.x, oz = g.z;
      g.x += (x - g.x) * k; g.z += (z - g.z) * k; g.y = H(g.x, g.z);
      if (Math.hypot(g.x - ox, g.z - oz) > 0.01) n.cat.faceByVelocity(g.x - ox, g.z - oz);
      else if (faceTo) n.cat.faceToward(faceTo.x, faceTo.z);
      n.cat.body.position.y = speed ? Math.abs(Math.sin(performance.now() / 90)) * 0.15 : 0;
    }
  },
  /** Đọc lời mở màn: 2 người đọc đối đáp (2 giọng), Meowth chen 1 câu. Lúc dài lúc ngắn. */
  async motto(n) {
    const lines = Math.random() < ROCKET_MOTTO.longRate ? ROCKET_MOTTO.long : ROCKET_MOTTO.short;
    const T = n.T, P = this.ctx.S.T.pos;
    for (const L of lines) {
      const who = L.who === 'a' ? T.name : L.who === 'b' ? T.partner.name : L.who === 'mascot' ? 'Meowth' : `${T.name} & ${T.partner.name}`;
      this.ctx.say(L.en, L.vi, { ...T, name: who });
      speakEn(L.en, { pitch: L.who === 'a' ? 0.8 : L.who === 'b' ? 1.4 : L.who === 'mascot' ? 1.8 : 1.1, rate: 0.95 });
      // động tác: người đang nói nhảy nhẹ / Meowth nhún
      const unit = L.who === 'b' ? n.ch2 : L.who === 'mascot' ? null : n.ch;
      if (unit) unit.play && unit.play('wave');
      if (L.who === 'mascot' && n.cat) n.cat.squash.set(1.2, 0.85);
      if (L.who === 'both') emote(Core.scene, V(n.pos.x, n.pos.y + 2.3, n.pos.z), 'star', 0.6);
      await new Promise(r => setTimeout(r, 700 + L.en.split(' ').length * 330));
      this.followers(n, 0.016, 0, P);
    }
  },

  async attack(n) {
    const { S } = this.ctx;
    if (n.beacon) n.beacon.visible = false;            // vào trận: tắt cột sáng cho khỏi chắn sân
    this.fighting = true;
    n.ch.group.rotation.y = Math.atan2(S.T.pos.x - n.pos.x, S.T.pos.z - n.pos.z);
    n.ch.update(0, 0, false);
    this.followers(n, 1, 0, S.T.pos);
    this.markAttacked();                       // mỗi ngày 1 lần, kể cả bỏ chạy
    await this.motto(n);
    const res = await this.ctx.onAttack(n).catch(e => { console.error(e); return null; });
    const line = res && res.won ? n.T.lose : n.T.win;
    if (line) this.ctx.say(line[0], line[1], n.T);
    // rút lui: chạy đi rồi biến mất
    n.state = 'leave'; this.leaving = true; this.hunter = null;
    const away = V(n.pos.x - S.T.pos.x, 0, n.pos.z - S.T.pos.z).normalize();
    const from = n.pos.clone();
    const t0 = performance.now();
    await new Promise(r => {
      const tick = () => {
        const k = Math.min(1, (performance.now() - t0) / 1600);
        n.pos.copy(from).addScaledVector(away, k * 8);
        n.ch.group.position.copy(n.pos); n.ch.group.rotation.y = Math.atan2(away.x, away.z);
        n.ch.update(0.016, 5, false);
        this.followers(n, 0.016, 5);
        if (k < 1) requestAnimationFrame(tick); else r();
      };
      tick();
    });
    this.leaving = false; this.fighting = false;
    this.clear();
  },
};
