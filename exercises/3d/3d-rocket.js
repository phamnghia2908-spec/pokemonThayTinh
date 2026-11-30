/**
 * 3d-rocket.js — Đội Hoả Tiễn đi lang thang trên bản đồ (chốt 29/11).
 *  - Mỗi khu 1 nhóm riêng (3d-data-rocket.js). Chỗ đứng + 2 Pokémon của nhóm đổi mỗi ngày,
 *    cùng ngày mọi bạn thấy giống nhau (gieo hạt theo ngày, 3d-daily.js).
 *  - Thấy người chơi trong 12 m thì hiện "!" rồi chạy tới, nói 1 câu tiếng Anh (có đọc) → vào trận 2v2.
 *  - Mỗi người chỉ bị tấn công 1 LẦN MỖI NGÀY (localStorage t3d_rocket_day). Sau trận cả đội rút lui đến hôm sau.
 *  - Chưa xong bài hôm nay / đang nghỉ sau trận / đang hỏi gì đó thì không tấn công (ctx.canAttack).
 *  - Dù đang cưỡi / bay / lướt nước vẫn bị tấn công.
 */
import { THREE, Core } from './3d-core.js';
import { Chibi, emote } from './3d-char.js';
import { ROCKET_TEAMS, ROCKET_SEE } from './3d-data-rocket.js';
import { dayKey, seeded } from './3d-daily.js';
import { nearX, wrap } from './3d-world-noise.js';

const KEY = 't3d_rocket_day';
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

  /** ctx = { S, H, world, canAttack(), onAttack(npc) → Promise (chạy trận), say(en, vi) } */
  init(ctx) { this.ctx = ctx; },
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
        if (!world.isWalkable(x, z)) continue;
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
    Core.scene.add(ch.group);
    const n = { cls, T, ids: sp.ids, ch, pos, home: pos.clone(), target: null, wait: 1 + Math.random() * 2, state: 'patrol', tag, zoneName: sp.zoneName };
    this.list.set(cls, n);
    return n;
  },
  remove(n) { Core.scene.remove(n.ch.group); n.tag.material.map?.dispose(); n.tag.material.dispose(); this.list.delete(n.cls); },
  clear() { [...this.list.values()].forEach(n => this.remove(n)); },

  update(dt) {
    if (!this.ctx || !this.ctx.world) return;
    const { S, H } = this.ctx;
    if (this.attackedToday()) { if (this.list.size) this.clear(); return; }      // đã bị tấn công hôm nay → cả đội rút lui
    if (this.day && this.day !== dayKey()) { this.clear(); this.spots = null; }
    const P = S.T.pos;
    // dựng / bỏ theo khoảng cách
    const spots = this.daySpots();
    for (const cls in spots) {
      const sp = spots[cls], dx = wrap(sp.x - P.x), dz = wrap(sp.z - P.z), d = Math.hypot(dx, dz);
      const n = this.list.get(cls);
      if (!n && d < SPAWN_R) this.spawn(cls, sp);
      else if (n && d > DESPAWN_R && n.state === 'patrol') this.remove(n);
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
    if (n.state === 'chase') {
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
  },

  async attack(n) {
    const { S } = this.ctx;
    n.ch.group.rotation.y = Math.atan2(S.T.pos.x - n.pos.x, S.T.pos.z - n.pos.z);
    n.ch.update(0, 0, false);
    this.ctx.say(n.T.hello[0], n.T.hello[1], n.T);
    this.markAttacked();                       // mỗi ngày 1 lần, kể cả bỏ chạy
    await new Promise(r => setTimeout(r, 1300));
    const res = await this.ctx.onAttack(n).catch(e => { console.error(e); return null; });
    const line = res && res.won ? n.T.lose : n.T.win;
    if (line) this.ctx.say(line[0], line[1], n.T);
    // rút lui: chạy đi rồi biến mất
    n.state = 'leave';
    const away = V(n.pos.x - S.T.pos.x, 0, n.pos.z - S.T.pos.z).normalize();
    const from = n.pos.clone();
    const t0 = performance.now();
    await new Promise(r => {
      const tick = () => {
        const k = Math.min(1, (performance.now() - t0) / 1600);
        n.pos.copy(from).addScaledVector(away, k * 8);
        n.ch.group.position.copy(n.pos); n.ch.group.rotation.y = Math.atan2(away.x, away.z);
        n.ch.update(0.016, 5, false);
        if (k < 1) requestAnimationFrame(tick); else r();
      };
      tick();
    });
    this.clear();
  },
};
