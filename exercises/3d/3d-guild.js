/**
 * 3d-guild.js — Chủ hội quán lưu động trên bản đồ + bộ sưu tập Huân chương (chốt 29–30/11).
 *  - Mỗi ngày mỗi khu 3 người (trong 20 người cố định, 3d-data-guild.js) đứng ở chỗ ngẫu nhiên;
 *    cùng ngày mọi bạn thấy giống nhau. Bảng tên có 🏅 nếu mình chưa có huân chương của người đó, ✅ nếu có rồi.
 *  - Lại gần ~3,5 m → hỏi "Thách đấu không?" (ctx.ask). Chọn "Để sau" → 20 giây sau mới hỏi lại.
 *  - Thắng lần đầu → nhận Huân chương; đủ 20 cái của 1 khu → thưởng lớn (1 lần).
 *  - Bộ sưu tập: ☰ → Huân chương hội quán (Guild.openBook()).
 */
import { THREE, Core } from './3d-core.js';
import { Chibi, emote } from './3d-char.js';
import { GUILD_PER_DAY, GUILD_ZONES, GUILD_ASK_R, GUILD_SET_BONUS, GUILD_PER_ZONE, guildList, myMedals, setBonusTaken } from './3d-data-guild.js';
import { dayKey, seeded } from './3d-daily.js';
import { nearX, wrap } from './3d-world-noise.js';
import { speakEn } from './3d-ui-actions.js';

const SPAWN_R = 130, DESPAWN_R = 190;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const IMG = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;

function tagTex(g, have) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 96;
  const x = c.getContext('2d');
  x.fillStyle = 'rgba(255,255,255,.92)'; x.beginPath(); x.roundRect(4, 8, 376, 80, 22); x.fill();
  x.strokeStyle = g.color; x.lineWidth = 6; x.stroke();
  x.textAlign = 'center';
  x.fillStyle = '#1d2a44'; x.font = '900 28px system-ui, sans-serif'; x.fillText(`${have ? '✅' : '🏅'} Hội quán · ${g.title}`, 192, 44);
  x.fillStyle = '#4a5a78'; x.font = '800 24px system-ui, sans-serif'; x.fillText(g.name, 192, 76);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export const Guild = {
  ctx: null, list: new Map(), spots: null, day: null,
  /** ctx = { S, H, world, canAsk(), ask(npc) } */
  init(ctx) { this.ctx = ctx; },

  /** 3 người hôm nay của mỗi khu + chỗ đứng (canon) */
  daySpots() {
    if (this.spots && this.day === dayKey()) return this.spots;
    const { world } = this.ctx, L = world.layout, out = [];
    for (const Z of L.zones) {
      if (!GUILD_ZONES[Z.cls]) continue;
      const rnd = seeded('guild-day', dayKey(), Z.cls);
      const pool = guildList(Z.cls).slice(), pick = [];
      while (pick.length < GUILD_PER_DAY && pool.length) pick.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
      const used = [];
      for (const g of pick) {
        let spot = null;
        for (let i = 0; i < 80 && !spot; i++) {
          const a = rnd() * Math.PI * 2, r = 25 + rnd() * 85;
          const x = wrap(Z.x + Math.cos(a) * r), z = wrap(Z.z + Math.sin(a) * r);
          if (!world.isWalkable(x, z) || L.clearDist(x, z) < 10 || L.pathDist(x, z) < 4) continue;
          if (used.some(u => Math.hypot(wrap(u.x - x), wrap(u.z - z)) < 25)) continue;
          spot = { x, z };
        }
        if (spot) { used.push(spot); out.push({ g, ...spot }); }
      }
    }
    this.spots = out; this.day = dayKey();
    return out;
  },

  spawn(sp) {
    const { S, H } = this.ctx, g = sp.g;
    const ch = new Chibi(g.look, { lite: true, shadow: true });
    const x = nearX(sp.x, S.T.pos.x), z = nearX(sp.z, S.T.pos.z);
    const pos = V(x, H(x, z), z);
    ch.group.position.copy(pos); ch.group.rotation.y = Math.random() * 6.28;
    const have = myMedals().has(g.id);
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagTex(g, have), transparent: true, depthWrite: false }));
    tag.scale.set(2.8, 0.7, 1); tag.position.set(0, 2.55, 0); tag.renderOrder = 24;
    ch.group.add(tag);
    Core.scene.add(ch.group);
    const n = { g, ch, pos, tag, have, cool: 0, waveT: 2 + Math.random() * 4 };
    this.list.set(g.id, n);
    return n;
  },
  remove(n) { Core.scene.remove(n.ch.group); n.tag.material.map?.dispose(); n.tag.material.dispose(); this.list.delete(n.g.id); },
  clear() { [...this.list.values()].forEach(n => this.remove(n)); },
  /** Vẽ lại bảng tên (sau khi nhận huân chương) */
  refresh() {
    const M = myMedals();
    for (const n of this.list.values()) { const h = M.has(n.g.id); if (h !== n.have) { n.have = h; n.tag.material.map?.dispose(); n.tag.material.map = tagTex(n.g, h); n.tag.material.needsUpdate = true; } }
  },

  update(dt) {
    if (!this.ctx || !this.ctx.world) return;
    const { S, H } = this.ctx, P = S.T.pos;
    if (this.day && this.day !== dayKey()) { this.clear(); this.spots = null; }
    for (const sp of this.daySpots()) {
      const d = Math.hypot(wrap(sp.x - P.x), wrap(sp.z - P.z));
      const n = this.list.get(sp.g.id);
      if (!n && d < SPAWN_R) this.spawn(sp);
      else if (n && d > DESPAWN_R) this.remove(n);
    }
    for (const n of this.list.values()) {
      const nx = nearX(n.pos.x, P.x), nz = nearX(n.pos.z, P.z);
      n.pos.set(nx, H(nx, nz), nz); n.ch.group.position.copy(n.pos);
      const dx = P.x - n.pos.x, dz = P.z - n.pos.z, d = Math.hypot(dx, dz);
      n.cool = Math.max(0, n.cool - dt);
      if (d < 10) n.ch.group.rotation.y += (Math.atan2(dx, dz) - n.ch.group.rotation.y) * Math.min(1, dt * 4);   // quay mặt về phía mình
      n.waveT -= dt;
      if (d < 16 && n.waveT <= 0) { n.waveT = 6 + Math.random() * 5; n.ch.play('wave'); }
      n.ch.update(dt, 0, false);
      if (d < GUILD_ASK_R && n.cool <= 0 && this.ctx.canAsk()) { n.cool = 20; this.ctx.ask(n); }
    }
  },

  // ───────────── bộ sưu tập ─────────────
  openBook(tab) {
    addCss();
    const M = myMedals(), sets = setBonusTaken();
    const zones = Object.keys(GUILD_ZONES);
    let cur = tab && GUILD_ZONES[tab] ? tab : zones[0];
    const el = document.createElement('div'); el.className = 'md-wrap';
    const draw = () => {
      const Z = GUILD_ZONES[cur], list = guildList(cur), got = list.filter(g => M.has(g.id)).length;
      const total = [...M].length;
      el.innerHTML = `<div class="md-book" role="dialog" aria-label="Huân chương hội quán">
        <div class="md-h"><b>🏅 Huân chương hội quán<small>Đã có ${total} / ${zones.length * GUILD_PER_ZONE} · mỗi ngày mỗi khu có ${GUILD_PER_DAY} chủ hội quán đứng ở chỗ khác nhau</small></b><button data-x aria-label="Đóng">✕</button></div>
        <div class="md-tabs">${zones.map(k => `<button data-z="${k}" class="${k === cur ? 'on' : ''}" style="--c:${GUILD_ZONES[k].color}">${GUILD_ZONES[k].place}<small>${guildList(k).filter(g => M.has(g.id)).length}/${GUILD_PER_ZONE}</small></button>`).join('')}</div>
        <div class="md-prog"><div style="width:${got / GUILD_PER_ZONE * 100}%;background:${Z.color}"></div></div>
        <div class="md-note">${sets.has(cur) ? `🎉 Đã đủ bộ ${Z.place} — đã nhận thưởng +${GUILD_SET_BONUS.dv} DV +${GUILD_SET_BONUS.exp} KN` : `Đủ ${GUILD_PER_ZONE} huân chương ${Z.place}: thưởng <b>+${GUILD_SET_BONUS.dv} DV +${GUILD_SET_BONUS.exp} KN</b>`}</div>
        <div class="md-grid">${list.map(g => {
          const have = M.has(g.id);
          return `<div class="md-it ${have ? 'have' : ''}" style="--c:${g.color}"><div class="md-coin">${have ? g.icon : '?'}</div><b>${have ? esc(g.medal) : '???'}</b><small>${esc(g.title)} ${esc(g.name)}</small>${have ? `<span class="md-p"><img src="${IMG(g.ids[0])}" alt=""><img src="${IMG(g.ids[1])}" alt=""></span>` : ''}</div>`;
        }).join('')}</div></div>`;
      el.querySelector('[data-x]').onclick = () => el.remove();
      el.querySelectorAll('[data-z]').forEach(b => b.onclick = () => { cur = b.dataset.z; draw(); });
    };
    draw();
    el.onclick = e => { if (e.target === el) el.remove(); };
    document.body.appendChild(el);
  },

  /** Màn nhận huân chương */
  showMedal(g, setDone) {
    addCss();
    const el = document.createElement('div'); el.className = 'md-wrap';
    el.innerHTML = `<div class="md-get" style="--c:${g.color}"><div class="md-coin big">${g.icon}</div>
      <div class="md-t">Nhận được huân chương!</div><b>${esc(g.medal)}</b>
      <p>"Here is my medal!" <small>Huân chương của mình đây!</small></p>
      ${setDone ? `<div class="md-set">🎉 Đủ bộ ${GUILD_ZONES[g.cls].place}! +${GUILD_SET_BONUS.dv} DV +${GUILD_SET_BONUS.exp} KN</div>` : ''}
      <div class="md-btns"><button data-b>🏅 Xem bộ sưu tập</button><button data-ok class="pri">OK</button></div></div>`;
    el.querySelector('[data-ok]').onclick = () => el.remove();
    el.querySelector('[data-b]').onclick = () => { el.remove(); this.openBook(g.cls); };
    document.body.appendChild(el);
    speakEn('Here is my medal!');
  },
};

let css = false;
function addCss() {
  if (css) return; css = true;
  const st = document.createElement('style');
  st.textContent = `
.md-wrap { position: fixed; inset: 0; z-index: 62; display: flex; align-items: center; justify-content: center; background: rgba(8,14,30,.55); padding: 12px; font-family: inherit; }
.md-book { width: min(640px, 100%); height: min(660px, 94vh); display: flex; flex-direction: column; background: #fff; color: #18233d; border-radius: 22px; overflow: hidden; border: 4px solid #ffcb05; }
.md-h { display: flex; align-items: center; gap: 10px; padding: 12px 14px; background: linear-gradient(160deg, #2a3f6b, #1b2a4a); color: #fff; }
.md-h b { flex: 1; font-size: 18px; } .md-h small { display: block; font-weight: 600; font-size: 12px; opacity: .85; margin-top: 2px; }
.md-h button { width: 36px; height: 36px; border-radius: 50%; background: rgba(255,255,255,.18); color: #fff; font-weight: 900; font-size: 17px; }
.md-tabs { display: flex; gap: 6px; padding: 8px 10px; overflow-x: auto; background: #f4f6fb; }
.md-tabs button { flex: 1 0 auto; padding: 6px 10px; border-radius: 12px; background: #e3e9f4; color: #24406b; font-weight: 800; font-size: 13px; line-height: 1.15; }
.md-tabs button small { display: block; font-weight: 700; opacity: .8; font-size: 11px; }
.md-tabs button.on { background: var(--c); color: #fff; }
.md-prog { height: 8px; margin: 8px 12px 0; background: #e3e9f4; border-radius: 4px; overflow: hidden; } .md-prog div { height: 100%; }
.md-note { padding: 6px 12px 0; font-size: 13px; font-weight: 600; color: #4a5a78; }
.md-grid { flex: 1; overflow: auto; padding: 10px; display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 8px; align-content: start; }
.md-it { background: #f1f4fa; border-radius: 14px; padding: 8px 6px; text-align: center; }
.md-it b { display: block; font-size: 12px; line-height: 1.25; margin-top: 4px; }
.md-it small { display: block; font-size: 11px; color: #5a6b8c; font-weight: 600; }
.md-it .md-p img { width: 32px; height: 32px; image-rendering: pixelated; }
.md-coin { width: 52px; height: 52px; margin: 0 auto; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 26px; font-weight: 900;
  background: #d5dbe6; color: #8a96a8; box-shadow: inset 0 -4px 0 rgba(0,0,0,.12); }
.md-it.have .md-coin, .md-get .md-coin { background: radial-gradient(circle at 35% 30%, #fff6c8, #ffcb05 55%, #d99a00); color: #000; border: 4px solid var(--c); }
.md-get { width: min(340px, 100%); background: #fff; color: #18233d; border-radius: 22px; padding: 20px 18px 16px; text-align: center; border: 4px solid var(--c); animation: mdIn .45s cubic-bezier(.2,1.4,.4,1); }
.md-get .md-coin.big { width: 96px; height: 96px; font-size: 46px; }
.md-get .md-t { margin-top: 10px; font-weight: 900; color: #2f9e5a; font-size: 14px; }
.md-get b { display: block; font-size: 19px; margin-top: 4px; }
.md-get p { margin: 10px 0 0; font-weight: 800; } .md-get p small { display: block; font-weight: 600; color: #5a6b8c; }
.md-set { margin-top: 10px; background: #fff3c4; border-radius: 12px; padding: 8px; font-weight: 800; }
.md-btns { display: flex; gap: 8px; margin-top: 14px; } .md-btns button { flex: 1; height: 44px; border-radius: 14px; font-weight: 900; background: #e8edf7; color: #24406b; }
.md-btns button.pri { background: #2f9e5a; color: #fff; }
@keyframes mdIn { from { transform: scale(.6); opacity: 0; } to { transform: none; opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .md-get { animation: none; } }`;
  document.head.appendChild(st);
}
