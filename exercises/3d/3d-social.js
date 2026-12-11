/**
 * 3d-social.js — BẠN BÈ, CHAT và TÚI POKÉMON ngay trên bản đồ 3D.
 *
 *  - Bong bóng chat hiện trên đầu người nói (của mình và của bạn cùng map), tự mờ sau ~6 giây.
 *  - Bảng "Bạn bè & Chat" (4 thẻ):
 *      · Bạn bè: danh sách bạn (lưu Firebase, mọi lớp, tối đa 30) + online/ở khu nào, lời mời, kết bạn theo tên + lớp.
 *      · Gần đây: người ở gần → Tìm tới / Kết bạn / Mời vào nhóm / Thách đấu.
 *      · Nhóm (2 người): thành viên, đi theo trưởng nhóm, rời nhóm (3d-party.js).
 *      · Chat 3 kênh: 🌏 Thế giới · 👥 Nhóm · 💌 Nhắn riêng (chỉ với bạn bè).
 *    Server: sự kiện w3:chat trong pkm_world3d_server.js (lọc từ bậy, chống gửi dồn).
 *  - Bảng "Túi Pokémon": xem cả túi (tối đa 10), chọn con đi cùng, vào/rời đội, thả (trả lại ½ giá bóng = DV),
 *    NÂNG CẤP bằng EXP (+1 / +5 cấp, Lv.1–100) và TIẾN HOÁ (đúng cấp thật hoặc Đá Tiến Hoá; nhiều nhánh → chọn).
 *    Luật ở ../pkm_level_rules.js, dùng chung với trang 2D pkm_upgrade.html. Tab "Trang bị" để dành cho sau.
 */
import { THREE, Core } from './3d-core.js';
import { calcCP, typeColors } from './3d-skill.js';
import { Sfx } from './3d-sound.js';
import { speakEn } from './3d-ui-actions.js';
import { friendKey } from './3d-friends.js';
import '../pkm_evolution_data.js';
import { slotCount, toNextSlot, overflowRefund, keepOnly, SLOT_PER } from './3d-bagrules.js';
import { natureTag } from './3d-nature.js';
import { MarkUI } from './3d-markui.js';
import { openTree, picksOf, canPickNext, COST, TIERS } from './3d-tree-battle.js';   // 10/12: cây chiêu mới
import '../pkm_level_rules.js';          // window.PKM_RULES — luật cấp 1–100, tiến hoá, đá, thả (chung với 2D)
const RULES = () => window.PKM_RULES;

const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const IMG = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
const STATUS_TXT = { idle: 'Đang rảnh', busy: 'Đang bận', searching: 'Đang tìm trận', in_match: 'Đang đấu' };
const QUICK = ['Xin chào! 👋', 'Đấu không? ⚔️', 'Giỏi quá! 👍', 'Đi cùng nhé!', 'Chờ mình với!', 'Cảm ơn bạn! 😊'];
const TEAM_MAX = 3;
const X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

// ───────────────────────── Bong bóng chat (sprite 3D) ─────────────────────────
function wrap(g, text, maxW) {
  const words = String(text).split(/\s+/), lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (g.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length > 3) { lines.length = 3; lines[2] = lines[2].replace(/.{0,2}$/, '…'); }
  return lines;
}
/** Tạo bong bóng chat: trả về sprite (neo đáy), tự gỡ sau `life` giây */
export function makeBubble(text, { mine = false, priv = false, life = 6 } = {}) {
  const W = 420, pad = 18, lh = 34;
  const cv = document.createElement('canvas'); const g = cv.getContext('2d');
  g.font = '800 28px system-ui, sans-serif';
  const lines = wrap(g, text, W - pad * 2);
  const tw = Math.min(W, Math.max(...lines.map(l => g.measureText(l).width)) + pad * 2 + 8);
  const H = lines.length * lh + pad * 2 + 18;
  cv.width = Math.ceil(tw); cv.height = H;
  const bg = priv ? '#ffe8a8' : mine ? '#d9f5ff' : '#ffffff';
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.roundRect(4, 6, cv.width - 8, H - 22, 18); g.fill();
  g.fillStyle = bg; g.beginPath(); g.roundRect(2, 2, cv.width - 8, H - 24, 18); g.fill();
  g.beginPath(); g.moveTo(cv.width / 2 - 14, H - 23); g.lineTo(cv.width / 2, H - 4); g.lineTo(cv.width / 2 + 10, H - 23); g.fill();
  g.font = '800 28px system-ui, sans-serif'; g.fillStyle = '#152238'; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((l, i) => g.fillText(l, (cv.width - 6) / 2, pad + lh * i + lh / 2 - 2));
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
  const s = new THREE.Sprite(mat);
  s.renderOrder = 32; s.center.set(0.5, 0);
  const k = 0.0092;                                  // cỡ trong thế giới 3D (đọc được trên điện thoại dọc)
  s.scale.set(cv.width * k, H * k, 1);
  let t = 0;
  const off = Core.onTick(dt => {
    t += dt;
    const pop = Math.min(1, t * 6);
    s.scale.set(cv.width * k * (0.6 + 0.4 * pop), H * k * (0.6 + 0.4 * pop), 1);
    mat.opacity = t > life - 0.8 ? Math.max(0, (life - t) / 0.8) : 1;
    if (t >= life) s.userData.remove();
  });
  s.userData.remove = () => { off(); s.parent?.remove(s); tex.dispose(); mat.dispose(); };
  return s;
}
/** Gắn bong bóng lên 1 Object3D (mỗi người chỉ 1 bong bóng, tin mới thay tin cũ) */
export function sayOn(obj, text, y, opts) {
  if (!obj) return;
  obj.userData.bubble?.userData.remove();
  const b = makeBubble(text, opts);
  b.position.y = y;
  obj.add(b);
  obj.userData.bubble = b;
}

// ───────────────────────── Bảng bên (dùng chung kiểu với danh sách bài) ─────────────────────────
function panel(id, title) {
  let p = $(id);
  if (p) return p;
  p = document.createElement('div');
  p.id = id; p.className = 'side-panel map-only'; p.setAttribute('aria-hidden', 'true');
  p.innerHTML = `<div class="lp-head"><div><div class="lp-title">${title}</div><div class="lp-sub"></div></div>
    <button class="ibtn sp-close" aria-label="Đóng">${X}</button></div><div class="sp-tabs" role="tablist"></div><div class="sp-body"></div>`;
  document.body.appendChild(p);
  p.querySelector('.sp-close').onclick = () => togglePanel(p, false);
  return p;
}
function togglePanel(p, show) {
  show = show ?? !p.classList.contains('show');
  if (show) document.querySelectorAll('.side-panel.show, #lesson-panel.show').forEach(o => { if (o !== p) { o.classList.remove('show'); o.setAttribute('aria-hidden', 'true'); } });
  p.classList.toggle('show', show);
  p.setAttribute('aria-hidden', show ? 'false' : 'true');
  return show;
}

const CH_NAME = { world: '🌏 Thế giới', party: '👥 Nhóm', friend: '💌 Bạn' };
const SOC_CSS = `
.soc-ch { display: flex; gap: 6px; padding: 0 12px 6px; overflow-x: auto; scrollbar-width: none; flex: none; }
.soc-ch button { flex: none; height: 32px; border-radius: 16px; padding: 0 12px; background: rgba(255,255,255,.1); color: #fff; font-weight: 800; font-size: 12.5px; }
.soc-ch button.on { background: #ffcb05; color: #3a2a00; }
.soc-ch button:disabled { opacity: .4; }
.ch-m.party span { background: #1f7a48; } .ch-m.friend span { background: #6a3fb5; }
.ch-m small i { font-style: normal; opacity: .8; }
.fr-sec { padding: 4px 12px 2px; font-size: 12px; font-weight: 900; color: #9fb4d4; }
.fr-add { display: flex; gap: 6px; padding: 4px 12px 8px; } .fr-add input { flex: 1; min-width: 0; height: 40px; border-radius: 12px; border: 0; padding: 0 10px; font: 700 14px system-ui; }
.fr-add input.cls { flex: 0 0 64px; } .fr-add .r-btn { height: 40px; padding: 0 12px; font-size: 13px; }
.sp-row .on-dot { width: 9px; height: 9px; border-radius: 50%; background: #5b6b85; display: inline-block; margin-right: 4px; }
.sp-row .on-dot.on { background: #2fd07a; box-shadow: 0 0 6px #2fd07a; }
.sp-a.ok { background: #2fd07a; color: #06301a; } .sp-a.no { background: #3a4b66; }
.pt-box { padding: 4px 12px 12px; display: flex; flex-direction: column; gap: 8px; overflow-y: auto; }
.pt-box .r-btn { height: 42px; font-size: 14px; }
.pt-note { font-size: 12px; color: #b9c7dc; font-weight: 700; line-height: 1.4; }
`;

export const Social = {
  log: [], unread: 0, tab: 'friends', ch: 'world', to: null, pres: new Map(),

  /** ctx = { Online, S, setupLead, toast, goto(remote), Friends, Party, zoneName(x, z) } */
  init(ctx) {
    this.ctx = ctx;
    const { Online, Friends, Party } = ctx;
    const st = document.createElement('style'); st.textContent = SOC_CSS; document.head.appendChild(st);
    if (!$('btn-chat')) {
      const b = document.createElement('button');
      b.id = 'btn-chat'; b.className = 'map-only'; b.setAttribute('aria-label', 'Bạn bè và chat');
      b.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z"/></svg><span class="lbl">Bạn bè</span><i id="chat-badge"></i>`;
      document.body.appendChild(b);
      b.onclick = () => this.open(this.unread ? 'chat' : (Friends && Friends.incoming().length ? 'friends' : this.tab));
    }
    const ho = $('hud-online');
    if (ho) { ho.style.cursor = 'pointer'; ho.onclick = () => this.open('near'); }
    Online.on('chat', m => this.onChat(m));
    Online.on('roster', () => { Party && Party.tagRemotes(); if (this.isOpen() && this.tab === 'near') this.render(); });
    Online.on('connect', () => Friends && Online.setFriends(Friends.keys()));
    if (Friends) {
      let lastInc = -1;
      Friends.on(F => {
        Online.setFriends(F.keys());
        const n = F.incoming().length;
        if (lastInc >= 0 && n > lastInc) { const r = F.incoming()[0]; this.ctx.toast(`👋 ${r.name} (lớp ${r.cls}) muốn kết bạn với bạn — mở Bạn bè để đồng ý.`); Sfx.select(); }
        lastInc = n; this.badge();
        if (this.isOpen() && this.tab === 'friends') this.render();
      });
      Online.on('friendPing', d => { if (d.kind === 'acc') this.ctx.toast(`🤝 ${d.name} đã đồng ý kết bạn!`); });
    }
    if (Party) Party.ctx.onChange = st => { if (!st && this.ch === 'party') this.ch = 'world'; if (this.isOpen() && (this.tab === 'party' || this.tab === 'chat')) this.render(); };
  },
  isOpen() { return $('soc-panel')?.classList.contains('show'); },
  open(tab) {
    const p = panel('soc-panel', 'Bạn bè & Chat');
    this.tab = tab || this.tab;
    if (togglePanel(p, true)) this.render();
  },
  close() { const p = $('soc-panel'); if (p) togglePanel(p, false); },

  onChat(m) {
    const { Online, S } = this.ctx;
    const mine = m.sid === Online.sid;
    m.ch = m.ch || (m.to ? 'friend' : 'world');
    this.log.push(m); if (this.log.length > 80) this.log.shift();
    // bong bóng trên đầu (tin riêng / nhóm cũng hiện nhưng màu khác)
    if (mine) sayOn(S.trainer, m.text, 2.15, { mine: true, priv: m.ch !== 'world' });
    else { const r = Online.bySid(m.sid); if (r) r.say(m.text, m.ch !== 'world'); }
    if (!mine) Sfx.synth?.tone({ type: 'sine', f0: m.ch === 'world' ? 880 : 1046, f1: 1180, dur: 0.08, vol: 0.05 });
    if (!mine && m.ch !== 'world' && !(this.isOpen() && this.tab === 'chat')) this.ctx.toast(`${m.ch === 'party' ? '👥' : '💌'} ${m.name}: ${m.text}`);
    if (this.isOpen() && this.tab === 'chat') this.renderLog();
    else if (!mine) { this.unread++; this.badge(); }
  },
  badge() {
    const b = $('chat-badge'); if (!b) return;
    const n = this.unread + (this.ctx.Friends ? this.ctx.Friends.incoming().length : 0);
    b.textContent = n > 9 ? '9+' : n || ''; b.classList.toggle('on', n > 0);
  },
  send(text) {
    text = String(text || '').trim().slice(0, 80);
    if (!text) return;
    const { Online } = this.ctx;
    if (!Online.sid) { this.ctx.toast('Chưa kết nối máy chủ — chưa chat được.'); return; }
    if (this.ch === 'friend') { if (!this.to) return this.ctx.toast('Chọn 1 bạn để nhắn riêng.'); Online.chat(text, { ch: 'friend', toKey: this.to.key }); }
    else if (this.ch === 'party') Online.chat(text, { ch: 'party' });
    else Online.chat(text, { ch: 'world' });
    Sfx.click();
  },

  render() {
    const p = $('soc-panel'); if (!p) return;
    const { Online, Friends, Party } = this.ctx;
    const n = Online.remotes.size, inc = Friends ? Friends.incoming().length : 0;
    p.querySelector('.lp-sub').textContent = Online.sid ? `${Friends ? Friends.keys().length : 0} bạn bè · ${n} người ở gần${Party && Party.inParty ? ` · nhóm ${Party.state.members.length}/2` : ''}` : 'Chưa kết nối máy chủ';
    const tabs = p.querySelector('.sp-tabs');
    const T = [['friends', `Bạn bè${inc ? ` <i class="dot">${inc}</i>` : ''}`], ['near', `Gần đây (${n})`], ['party', 'Nhóm'], ['chat', `Chat${this.unread ? ` <i class="dot">${this.unread}</i>` : ''}`]];
    tabs.innerHTML = T.map(([k, t]) => `<button class="lp-f ${this.tab === k ? 'on' : ''}" data-t="${k}">${t}</button>`).join('');
    tabs.querySelectorAll('button').forEach(b => b.onclick = () => { this.tab = b.dataset.t; this.render(); });
    const body = p.querySelector('.sp-body');
    if (this.tab === 'friends') this.renderFriends(body);
    else if (this.tab === 'near') this.renderPlayers(body);
    else if (this.tab === 'party') this.renderParty(body);
    else this.renderChat(body);
  },

  // ── Bạn bè ──
  async renderFriends(body) {
    const { Friends, Online, Party } = this.ctx;
    if (!Friends) { body.innerHTML = '<div class="sp-empty">Chưa có chức năng bạn bè.</div>'; return; }
    if (Friends.error) { body.innerHTML = '<div class="sp-empty">Không kết nối được Firebase để tải danh sách bạn. Kiểm tra mạng rồi mở lại nhé.</div>'; return; }
    const inc = Friends.incoming(), out = Friends.outgoing(), list = Friends.list();
    const row = (f, acts, sub) => `<div class="sp-row" data-key="${esc(f.key)}"><img src="${IMG(f.pkmId || 25)}" alt="">
      <div class="nm"><b>${esc(f.name)}</b><small>${sub}</small></div><div class="sp-acts">${acts}</div></div>`;
    const presTxt = f => {
      const p = this.pres.get(f.key);
      if (!p) return `Lớp ${esc(f.cls)}`;
      if (!p.on) return `<i class="on-dot"></i>Lớp ${esc(f.cls)} · offline`;
      const where = p.where === '3d' ? (this.ctx.zoneName ? this.ctx.zoneName(p.x, p.z) : 'thế giới 3D') : p.where === '2d' ? 'đang ở trang 2D' : 'bản đồ cũ';
      return `<i class="on-dot on"></i>Lớp ${esc(f.cls)} · ${where}${p.st && p.st !== 'idle' ? ' · ' + (STATUS_TXT[p.st] || '') : ''}`;
    };
    body.innerHTML = `<div class="lp-list">
      ${inc.length ? `<div class="fr-sec">📩 Lời mời kết bạn (${inc.length})</div>` + inc.map(f => row(f, `<button class="sp-a ok" data-a="acc" aria-label="Đồng ý">✔</button><button class="sp-a no" data-a="dec" aria-label="Từ chối">✕</button>`, `Lớp ${esc(f.cls)} · muốn kết bạn`)).join('') : ''}
      <div class="fr-sec">👫 Bạn bè (${list.length}/30)</div>
      ${list.length ? list.map(f => {
        const p = this.pres.get(f.key), on3d = p && p.on && p.where === '3d';
        return row(f, `<button class="sp-a" data-a="go" aria-label="Tìm tới" ${on3d ? '' : 'disabled'}>📍</button><button class="sp-a" data-a="msg" aria-label="Nhắn riêng" ${p && p.on && p.where !== '2d' ? '' : 'disabled'}>💬</button><button class="sp-a" data-a="party" aria-label="Mời vào nhóm" ${on3d && !(Party && Party.isMember(f.key)) ? '' : 'disabled'}>👥</button><button class="sp-a fight" data-a="fight" aria-label="Thách đấu" ${on3d && p.st === 'idle' && !Online.busy ? '' : 'disabled'}>⚔️</button><button class="sp-a no" data-a="del" aria-label="Huỷ kết bạn">⋯</button>`, presTxt(f));
      }).join('') : '<div class="sp-empty">Chưa có bạn nào. Kết bạn với người ở gần (thẻ "Gần đây") hoặc nhập tên + lớp bên dưới.</div>'}
      ${out.length ? `<div class="fr-sec">📨 Đã gửi lời mời (${out.length})</div>` + out.map(f => row(f, `<button class="sp-a no" data-a="cancel" aria-label="Huỷ lời mời">✕</button>`, `Lớp ${esc(f.cls)} · chờ bạn ấy đồng ý`)).join('') : ''}
      <div class="fr-sec">➕ Kết bạn theo tên + lớp</div>
      <form class="fr-add" id="fr-add" autocomplete="off"><input id="fr-name" maxlength="30" placeholder="Tên đăng nhập của bạn ấy"><input id="fr-cls" class="cls" maxlength="4" placeholder="Lớp" inputmode="numeric"><button class="r-btn" type="submit">Mời</button></form>
    </div>`;
    const findF = key => list.find(f => f.key === key) || inc.find(f => f.key === key) || out.find(f => f.key === key);
    body.querySelectorAll('.sp-row').forEach(rowEl => rowEl.querySelectorAll('.sp-a').forEach(b => b.onclick = async () => {
      const key = rowEl.dataset.key, f = findF(key), a = b.dataset.a, p = this.pres.get(key);
      if (a === 'acc') { const r = await Friends.accept(key); this.ctx.toast(r.msg); if (r.ok) Online.friendPing(key, 'acc'); }
      else if (a === 'dec') await Friends.decline(key);
      else if (a === 'cancel') await Friends.cancel(key);
      else if (a === 'del') confirmBox(`Huỷ kết bạn với <b>${esc(f.name)}</b>?`, 'Huỷ kết bạn', async () => { await Friends.remove(key); this.ctx.toast(`Đã huỷ kết bạn với ${f.name}.`); });
      else if (a === 'msg') { this.ch = 'friend'; this.to = { key, name: f.name }; this.tab = 'chat'; this.render(); }
      else if (a === 'party') Party && Party.invite({ toKey: key }, f.name);
      else if (a === 'go' && p) { const r = Online.bySid(p.sid); this.close(); if (r) this.ctx.goto(r); else this.ctx.gotoXZ && this.ctx.gotoXZ(p.x, p.z, f.name); }
      else if (a === 'fight' && p) { const r = Online.bySid(p.sid); if (r) { this.close(); Online.challenge(r); } else this.ctx.toast('Đến gần bạn ấy rồi mới thách đấu được.'); }
      Sfx.click();
    }));
    $('fr-add').onsubmit = async e => {
      e.preventDefault();
      const r = await Friends.request($('fr-name').value, $('fr-cls').value, true);
      this.ctx.toast(r.msg);
      if (r.ok) Online.friendPing(r.key, r.kind === 'accepted' ? 'acc' : 'req');
    };
    // hỏi ai đang online (5 giây/lần khi bảng đang mở)
    const keys = Friends.keys();
    if (keys.length && Date.now() - (this._presAt || 0) > 5000) {
      this._presAt = Date.now();
      const res = await Online.presence(keys);
      res.forEach(p => { if (p.on && p.where === '3d') { const [x, z] = Online.toLocal(p.x, p.z); p.x = x; p.z = z; } this.pres.set(p.key, p); });
      if (this.isOpen() && this.tab === 'friends') this.renderFriends(body);
    }
  },

  // ── Người ở gần ──
  renderPlayers(body) {
    const { Online, S, Friends, Party } = this.ctx;
    const me = S.T.pos;
    const list = [...Online.remotes.values()].map(r => ({ r, d: Math.hypot(r.pos.x - me.x, r.pos.z - me.z) })).sort((a, b) => a.d - b.d);
    if (!list.length) {
      body.innerHTML = `<div class="sp-empty">${Online.sid ? 'Chưa có ai ở gần.<br>Bạn bè ở xa xem trong thẻ "Bạn bè".' : 'Không kết nối được máy chủ — đang chơi một mình.'}</div>`;
      return;
    }
    const keyOf = r => friendKey(r.name, r.className);
    body.innerHTML = `<div class="lp-list">${list.map(({ r, d }) => {
      const rel = Friends ? Friends.relation(keyOf(r)) : 'none';
      const fr = rel === 'friend' ? '<button class="sp-a" data-a="msg" aria-label="Nhắn riêng">💬</button>'
        : rel === 'sent' ? '<button class="sp-a" disabled aria-label="Đã mời">⏳</button>'
        : `<button class="sp-a ok" data-a="add" aria-label="Kết bạn">${rel === 'incoming' ? '✔' : '➕'}</button>`;
      return `<div class="sp-row" data-pid="${esc(r.playerId)}">
        <img src="${IMG(r.pkmId || 25)}" alt="">
        <div class="nm"><b>${Party && Party.isMemberSid(r.sid) ? '👥 ' : ''}${esc(r.name)}</b><small>Lớp ${esc(r.className || '?')} · <i class="st-${r.status}">${STATUS_TXT[r.status] || ''}</i> · ${d < 1000 ? Math.round(d) + ' m' : 'xa'}${rel === 'friend' ? ' · bạn bè' : ''}</small></div>
        <div class="sp-acts">
          <button class="sp-a" data-a="go" aria-label="Tìm tới">📍</button>${fr}
          <button class="sp-a" data-a="party" aria-label="Mời vào nhóm" ${Party && !Party.isMemberSid(r.sid) ? '' : 'disabled'}>👥</button>
          <button class="sp-a fight" data-a="fight" aria-label="Thách đấu" ${r.status === 'idle' && !Online.busy ? '' : 'disabled'}>⚔️</button>
        </div>
      </div>`;
    }).join('')}</div>`;
    body.querySelectorAll('.sp-row').forEach(row => {
      const r = Online.remotes.get(row.dataset.pid); if (!r) return;
      row.querySelectorAll('.sp-a').forEach(b => b.onclick = async () => {
        const a = b.dataset.a;
        if (a === 'go') { this.close(); this.ctx.goto(r); }
        else if (a === 'msg') { this.ch = 'friend'; this.to = { key: keyOf(r), name: r.name }; this.tab = 'chat'; this.render(); }
        else if (a === 'add') {
          const res = Friends.relation(keyOf(r)) === 'incoming' ? await Friends.accept(keyOf(r)) : await Friends.request(r.name, r.className);
          this.ctx.toast(res.msg); if (res.ok) Online.friendPing(keyOf(r), res.kind === 'accepted' ? 'acc' : 'req');
          this.render();
        }
        else if (a === 'party') Party && Party.invite({ to: r.sid }, r.name);
        else if (a === 'fight') { this.close(); Online.challenge(r); }
        Sfx.click();
      });
    });
  },

  // ── Nhóm ──
  renderParty(body) {
    const { Party, Online } = this.ctx;
    if (!Party) { body.innerHTML = '<div class="sp-empty">Chưa có chức năng nhóm.</div>'; return; }
    const st = Party.state;
    if (!st) {
      body.innerHTML = `<div class="pt-box"><div class="sp-empty">Bạn chưa ở trong nhóm nào.</div>
        <div class="pt-note">👥 Nhóm <b>2 người</b>. Mời bạn bè (thẻ "Bạn bè") hoặc người ở gần (thẻ "Gần đây") bằng nút 👥.<br>
        Trong nhóm: chat nhóm, thấy nhau trên bản đồ nhỏ, đi theo trưởng nhóm và <b>cùng đánh quái</b>.</div></div>`;
      return;
    }
    const lead = Party.amLeader;
    body.innerHTML = `<div class="pt-box"><div class="lp-list" style="padding:0">${st.members.map(m => `<div class="sp-row" data-key="${esc(m.key)}">
        <img src="${IMG(m.pkmId || 25)}" alt="">
        <div class="nm"><b>${m.key === st.leader ? '⭐ ' : ''}${esc(m.name)}${m.key === Online.key ? ' (bạn)' : ''}</b><small><i class="on-dot ${m.on ? 'on' : ''}"></i>Lớp ${esc(m.cls || '?')} · ${m.on ? (m.w && this.ctx.zoneName ? this.ctx.zoneName(...Online.toLocal(m.x, m.z)) : 'online') : 'mất kết nối (chờ 60 giây)'}</small></div>
        <div class="sp-acts">${lead && m.key !== Online.key ? `<button class="sp-a" data-a="lead" aria-label="Cho làm trưởng nhóm">⭐</button><button class="sp-a no" data-a="kick" aria-label="Mời ra khỏi nhóm">✕</button>` : ''}</div></div>`).join('')}</div>
      ${st.members.length < 2 ? `<div class="pt-note">Còn 1 chỗ — mời bằng nút 👥 ở thẻ Bạn bè / Gần đây.${st.pending ? ' Đang chờ trả lời…' : ''}</div>` : ''}
      ${lead ? '<div class="pt-note">⭐ Bạn là trưởng nhóm: các bạn có thể bấm "Đi theo trưởng nhóm". Khi một bạn đánh quái, bạn kia đang ở gần (30 m) được mời vào đánh cùng.</div>'
        : `<button class="r-btn ${Party.follow ? 'gray' : ''}" id="pt-follow">${Party.follow ? '✋ Thôi đi theo trưởng nhóm' : '👣 Đi theo trưởng nhóm'}</button>`}
      <button class="r-btn gray" id="pt-chat">👥 Chat nhóm</button>
      <button class="r-btn danger" id="pt-leave">Rời nhóm</button></div>`;
    body.querySelectorAll('.sp-row .sp-a').forEach(b => b.onclick = () => {
      const key = b.closest('.sp-row').dataset.key;
      if (b.dataset.a === 'kick') Online.partyKick(key); else Online.partyLead(key);
    });
    $('pt-follow') && ($('pt-follow').onclick = () => { Party.setFollow(!Party.follow); this.render(); });
    $('pt-chat').onclick = () => { this.ch = 'party'; this.tab = 'chat'; this.render(); };
    $('pt-leave').onclick = () => confirmBox('Rời nhóm?', 'Rời nhóm', () => Online.partyLeave());
  },

  // ── Chat 3 kênh ──
  renderChat(body) {
    this.unread = 0; this.badge();
    const { Party, Friends } = this.ctx;
    const inParty = Party && Party.inParty, hasFriends = Friends && Friends.keys().length;
    if (this.ch === 'party' && !inParty) this.ch = 'world';
    const friendChips = this.ch === 'friend' && Friends ? Friends.list().map(f => `<button class="${this.to && this.to.key === f.key ? 'on' : ''}" data-fk="${esc(f.key)}">${esc(f.name)}</button>`).join('') : '';
    body.innerHTML = `<div class="soc-ch">${['world', 'party', 'friend'].map(c => `<button data-ch="${c}" class="${this.ch === c ? 'on' : ''}" ${c === 'party' && !inParty ? 'disabled' : c === 'friend' && !hasFriends ? 'disabled' : ''}>${CH_NAME[c]}</button>`).join('')}</div>
      ${this.ch === 'friend' ? `<div class="soc-ch">${friendChips || '<span class="pt-note">Chưa có bạn bè.</span>'}</div>` : ''}
      <div class="ch-log" id="ch-log"></div>
      <div class="ch-quick">${QUICK.map(q => `<button class="ch-q">${q}</button>`).join('')}</div>
      <div class="ch-to">Gửi cho: <b>${this.ch === 'friend' ? (this.to ? '💌 ' + esc(this.to.name) : 'chọn 1 bạn ở trên') : this.ch === 'party' ? '👥 cả nhóm' : '🌏 cả thế giới'}</b></div>
      <form class="ch-row" id="ch-form" autocomplete="off"><input id="ch-in" maxlength="80" placeholder="${this.ch === 'friend' ? (this.to ? 'Nhắn riêng cho ' + esc(this.to.name) : 'Chọn bạn trước') : this.ch === 'party' ? 'Nhắn cho cả nhóm…' : 'Nhắn cho cả thế giới…'}" enterkeyhint="send"><button class="r-btn" type="submit">Gửi</button></form>`;
    this.renderLog();
    body.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => { this.ch = b.dataset.ch; if (this.ch !== 'friend') this.to = this.to; this.render(); });
    body.querySelectorAll('[data-fk]').forEach(b => b.onclick = () => { const f = Friends.list().find(x => x.key === b.dataset.fk); this.to = { key: f.key, name: f.name }; this.render(); });
    body.querySelectorAll('.ch-q').forEach(b => b.onclick = () => this.send(b.textContent));
    $('ch-form').onsubmit = e => { e.preventDefault(); const i = $('ch-in'); this.send(i.value); i.value = ''; };
    const p = $('soc-panel'); p.querySelector('.sp-tabs [data-t=chat] .dot')?.remove();
  },
  renderLog() {
    const el = $('ch-log'); if (!el) return;
    const { Online } = this.ctx;
    // kênh đang xem: thế giới thấy hết tin thế giới; nhóm chỉ tin nhóm; bạn → tin riêng với bạn đó
    const show = this.log.filter(m => this.ch === 'world' ? true : this.ch === 'party' ? m.ch === 'party' : m.ch === 'friend' && (!this.to || m.key === this.to.key || m.toKey === this.to.key));
    if (!show.length) { el.innerHTML = `<div class="sp-empty">${this.ch === 'world' ? 'Chưa có tin nhắn. Bấm 1 câu nói nhanh bên dưới để chào mọi người!' : 'Chưa có tin nhắn.'}</div>`; return; }
    el.innerHTML = show.map(m => {
      const mine = m.sid === Online.sid;
      const tag = m.ch === 'party' ? ' <i>👥 nhóm</i>' : m.ch === 'friend' ? ' <i>💌 riêng</i>' : '';
      const who = mine ? (m.ch === 'friend' ? `Bạn → ${esc(m.toName)}` : 'Bạn') : esc(m.name) + (m.cls ? ` · lớp ${esc(m.cls)}` : '');
      return `<div class="ch-m ${mine ? 'me' : ''} ${m.ch !== 'world' ? m.ch : ''}"><small>${who}${tag}</small><span>${esc(m.text)}</span></div>`;
    }).join('');
    el.scrollTop = el.scrollHeight;
  },
};

// ───────────────────────── TÚI POKÉMON ─────────────────────────
const readInv = () => { try { return JSON.parse(localStorage.getItem('pkm_inventory')) || []; } catch (e) { return []; } };
const saveInv = inv => { localStorage.setItem('pkm_inventory', JSON.stringify(inv)); try { window.savePkmProgressToFirebase?.(); } catch (e) { /* */ } };

/**
 * Túi đang nhiều con hơn số ô (luật 01/12) → bảng chọn con GIỮ LẠI. Bắt buộc chọn đủ, không đóng được.
 * Con không chọn: thả + nhận DV bằng giá bóng. → Promise<{ released, dv }>
 */
export function chooseKeep() {
  const inv = (() => { try { return JSON.parse(localStorage.getItem('pkm_inventory')) || []; } catch (e) { return []; } })();
  const M = slotCount();
  if (inv.length <= M) return Promise.resolve(null);
  injectBagCss();
  return new Promise(done => {
    const keep = new Set(inv.filter(p => p.inTeam).sort((a, b) => (a.position || 9) - (b.position || 9)).slice(0, M).map(p => p.uid));
    const box = document.createElement('div'); box.id = 'keep-pick';
    document.body.appendChild(box);
    const draw = () => {
      const out = inv.filter(p => !keep.has(p.uid)), dv = out.reduce((t, p) => t + overflowRefund(p), 0);
      box.innerHTML = `<div class="kp-card">
        <b class="kp-t">🎒 Chọn ${M} Pokémon giữ lại</b>
        <p class="kp-s">Túi mới có <b>${M} ô</b> (cứ qua ${SLOT_PER} bài mở thêm 1 ô). Bạn đang có ${inv.length} con.
          Con không chọn sẽ được thả về tự nhiên, bạn nhận lại <b>DV bằng giá bóng</b>.</p>
        <div class="kp-grid">${inv.map(p => `<button class="kp-it${keep.has(p.uid) ? ' on' : ''}" data-uid="${esc(p.uid)}">
          <img src="${IMG(p.id)}" alt=""><b>${esc(p.nickname || p.name)}</b><small>${'★'.repeat(Math.max(1, Math.min(5, p.stars || 1)))}${keep.has(p.uid) ? '' : ` · +${overflowRefund(p)} DV`}</small></button>`).join('')}</div>
        <div class="kp-foot"><span>Đã chọn <b>${keep.size}/${M}</b> · thả ${out.length} con → +${dv} DV</span>
          <button class="r-btn" id="kp-ok" ${keep.size === M ? '' : 'disabled'}>Giữ ${keep.size} con này</button></div></div>`;
      box.querySelectorAll('.kp-it').forEach(b => b.onclick = () => {
        const u = b.dataset.uid;
        if (keep.has(u)) keep.delete(u); else if (keep.size < M) keep.add(u);
        draw();
      });
      box.querySelector('#kp-ok').onclick = () => {
        if (keep.size !== M) return;
        const r = keepOnly([...keep]);
        box.remove();
        done(r);
      };
    };
    draw();
  });
}

function confirmBox(html, yes, onYes) {
  let c = $('sp-confirm');
  if (!c) { c = document.createElement('div'); c.id = 'sp-confirm'; document.body.appendChild(c); }
  c.innerHTML = `<div class="card"><div class="r-lines">${html}</div><div class="c-row"><button class="r-btn gray" id="spc-no">Thôi</button><button class="r-btn danger" id="spc-yes">${yes}</button></div></div>`;
  c.classList.add('show');
  $('spc-no').onclick = () => c.classList.remove('show');
  $('spc-yes').onclick = () => { c.classList.remove('show'); onYes(); };
}

/** CSS riêng cho phần nâng cấp / tiến hoá trong túi */
function injectBagCss() {
  if ($('bag-evo-css')) return;
  const st = document.createElement('style'); st.id = 'bag-evo-css';
  st.textContent = `
.bag-detail { max-height: 58%; overflow-y: auto; }
.bd-lv { color: #ffcb05; }
.bd-up { display: flex; gap: 6px; align-items: center; margin-top: 8px; }
.bd-up .bu-exp { font-size: 12px; font-weight: 900; color: #b9f3cf; white-space: nowrap; }
.bd-up .r-btn { flex: 1; height: 38px; padding: 0 8px; font-size: 12.5px; background: #4fa8ff; color: #061c33; }
.bd-evo { margin-top: 8px; background: rgba(160,120,255,.12); border-radius: 12px; padding: 8px; }
.bd-evo.final { font-size: 12px; font-weight: 800; color: #d9ccff; }
.be-h { font-size: 13px; font-weight: 900; color: #d9ccff; } .be-h small { display: block; font-size: 11px; color: #b9c7dc; font-weight: 700; }
.be-opts { display: flex; gap: 6px; overflow-x: auto; margin-top: 6px; scrollbar-width: none; }
.be-opt { flex: 0 0 92px; display: flex; flex-direction: column; align-items: center; padding: 4px; border-radius: 10px; background: rgba(255,255,255,.07); border: 2px solid transparent; color: #fff; font-family: inherit; }
.be-opt img { width: 52px; height: 52px; image-rendering: pixelated; } .be-opt b { font-size: 11.5px; } .be-opt small { font-size: 10px; color: #c9d6ee; font-weight: 700; }
.be-opt.ready { border-color: #2fd07a; background: rgba(47,208,122,.14); animation: bePulse 1.4s ease-in-out infinite; }
.be-opt:disabled { opacity: .6; } .be-opt.ready:disabled { animation: none; }
@keyframes bePulse { 50% { box-shadow: 0 0 14px rgba(47,208,122,.55); } }
.be-buy { width: 100%; height: 36px; margin-top: 6px; font-size: 12.5px; } .be-buy small { font-weight: 700; opacity: .8; }
#evo-scene { position: fixed; inset: 0; z-index: 80; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px;
  background: radial-gradient(circle, #24325a 0, #070b18 70%); color: #fff; text-align: center; padding: 20px; opacity: 0; transition: opacity .3s; }
#evo-scene.show { opacity: 1; }
#evo-scene .es-stage { position: relative; width: 220px; height: 220px; }
#evo-scene .es-stage img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; image-rendering: pixelated; }
#evo-scene .es-glow { position: absolute; inset: -30%; border-radius: 50%; background: radial-gradient(circle, rgba(255,255,255,.9), rgba(160,200,255,.35) 40%, transparent 70%); opacity: 0; }
#evo-scene .es-t { font-size: 22px; font-weight: 900; text-shadow: 0 2px 6px rgba(0,0,0,.5); } #evo-scene .es-v { font-size: 14px; color: #c9d6ee; font-weight: 700; }
#evo-scene .es-tap { font-size: 12px; color: #8ea2bd; margin-top: 6px; }
.es-sil { filter: brightness(0) invert(1) drop-shadow(0 0 12px #9fd0ff); }
#keep-pick { position: fixed; inset: 0; z-index: 120; background: rgba(4,10,22,.82); display: flex; align-items: center; justify-content: center; padding: 12px; }
#keep-pick .kp-card { width: min(640px, 100%); max-height: 100%; overflow: auto; background: #12233d; color: #fff; border-radius: 18px; padding: 14px; border: 2px solid #ffcb05; }
#keep-pick .kp-t { font-size: 18px; } #keep-pick .kp-s { font-size: 13px; color: #c9d6ee; margin: 6px 0 10px; line-height: 1.4; }
#keep-pick .kp-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 8px; }
#keep-pick .kp-it { display: flex; flex-direction: column; align-items: center; padding: 6px 4px; border-radius: 12px; background: #1d3354; color: #fff; border: 2px solid transparent; }
#keep-pick .kp-it img { width: 64px; height: 64px; image-rendering: pixelated; } #keep-pick .kp-it b { font-size: 12px; } #keep-pick .kp-it small { font-size: 10.5px; color: #ffd75e; }
#keep-pick .kp-it.on { border-color: #2fd07a; background: #1c4a3a; }
#keep-pick .kp-foot { position: sticky; bottom: -14px; background: #12233d; display: flex; gap: 10px; align-items: center; justify-content: space-between; padding: 10px 0 2px; font-size: 13px; }
#keep-pick .kp-foot .r-btn:disabled { opacity: .45; }`;
  document.head.appendChild(st);
}
const ART = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
/** Màn tiến hoá kiểu game thật: hình cũ → bóng trắng nhấp nháy đổi qua lại → loé sáng → hình mới. */
function evoScene(pk, opt) {
  const box = document.createElement('div'); box.id = 'evo-scene';
  box.innerHTML = `<div class="es-t">What? ${esc(pk.name)} is evolving!</div><div class="es-v">Ồ! ${esc(pk.name)} đang tiến hoá!</div>
    <div class="es-stage"><div class="es-glow"></div><img class="es-a" src="${ART(pk.id)}" alt=""><img class="es-b es-sil" src="${ART(opt.id)}" alt="" style="opacity:0"></div>
    <div class="es-tap"></div>`;
  document.body.appendChild(box);
  requestAnimationFrame(() => box.classList.add('show'));
  speakEn(`What? ${pk.name} is evolving!`);
  Sfx.charge && Sfx.charge('psychic', 1, 2.6);
  const A = box.querySelector('.es-a'), B = box.querySelector('.es-b'), G = box.querySelector('.es-glow');
  let stop = false;
  const play = (async () => {
    await new Promise(r => setTimeout(r, 900));
    A.classList.add('es-sil');
    // đổi qua lại cũ ↔ mới, nhanh dần
    let gap = 420;
    for (let i = 0; i < 11 && !stop; i++) {
      const showB = i % 2 === 0;
      A.style.opacity = showB ? 0 : 1; B.style.opacity = showB ? 1 : 0;
      await new Promise(r => setTimeout(r, gap)); gap = Math.max(90, gap * 0.78);
    }
  })();
  const close = () => { box.classList.remove('show'); setTimeout(() => box.remove(), 320); };
  return {
    play,
    done() {
      stop = true;
      A.style.opacity = 0; B.style.opacity = 1;
      G.animate([{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1.1)', offset: 0.35 }, { opacity: 0, transform: 'scale(1.6)' }], { duration: 900, easing: 'ease-out' });
      setTimeout(() => B.classList.remove('es-sil'), 250);
      box.querySelector('.es-t').textContent = `Congratulations! ${pk.name} evolved into ${opt.name}!`;
      box.querySelector('.es-v').textContent = `Chúc mừng! ${pk.name} đã tiến hoá thành ${opt.name}!`;
      box.querySelector('.es-tap').textContent = 'Chạm để đóng';
      speakEn(`Congratulations! Your ${pk.name} evolved into ${opt.name}!`);
      Sfx.win && Sfx.win();
      setTimeout(() => { box.onclick = close; }, 600);
      setTimeout(close, 6000);
    },
    fail(msg) {
      stop = true; A.classList.remove('es-sil'); A.style.opacity = 1; B.style.opacity = 0;
      box.querySelector('.es-t').textContent = 'Chưa tiến hoá được';
      box.querySelector('.es-v').textContent = msg;
      box.querySelector('.es-tap').textContent = 'Chạm để đóng';
      box.onclick = close;
    },
  };
}

export const Bag = {
  tab: 'pkm', sel: null,
  init(ctx) {
    this.ctx = ctx;
    injectBagCss();
    // Hệ cấp mới 1–100: lần đầu đưa mọi Pokémon về Lv.1 + trả lại EXP (1 lần/nick, chỉ khi đã tải dữ liệu Firebase)
    try {
      if (RULES() && localStorage.getItem('pkm_data_synced') === 'true') {
        const back = RULES().migrate();
        if (back > 0) setTimeout(() => confirmBox(`🎉 <b>Hệ thống nâng cấp mới!</b><br>Pokémon giờ lên tới <b>Lv.100</b> và tiến hoá đúng cấp như game thật.<br>Mọi Pokémon về Lv.1, bạn được trả lại <b>${back} EXP</b> để nâng cấp lại trong Túi Pokémon.`, 'Tuyệt!', () => ctx.setupLead && ctx.setupLead()), 1500);
      }
    } catch (e) { console.warn('[migrate]', e); }
  },
  /** uid: mở thẳng tới con đó (vd. từ gợi ý "tiến hoá được") */
  open(uid) {
    const p = panel('bag-panel', 'Túi Pokémon');
    if (uid && p.classList.contains('show')) { this.tab = 'pkm'; this.sel = uid; this.render(); return; }
    if (togglePanel(p, true)) { this.tab = uid ? 'pkm' : this.tab; this.sel = uid || this.ctx.S.leadData?.uid || null; this.render(); }
  },
  close() { const p = $('bag-panel'); if (p) togglePanel(p, false); },
  render() {
    const p = $('bag-panel'); if (!p) return;
    const inv = readInv();
    const leadUid = this.ctx.S.leadData?.uid;
    p.querySelector('.lp-sub').textContent = `${inv.length}/${slotCount()} ô · đội hình ${inv.filter(x => x.inTeam).length}/${TEAM_MAX} · còn ${toNextSlot()} bài nữa mở thêm 1 ô`;
    const tabs = p.querySelector('.sp-tabs');
    tabs.innerHTML = `<button class="lp-f ${this.tab === 'pkm' ? 'on' : ''}" data-t="pkm">Pokémon</button><button class="lp-f ${this.tab === 'gear' ? 'on' : ''}" data-t="gear">Trang bị</button>`;
    tabs.querySelectorAll('button').forEach(b => b.onclick = () => { this.tab = b.dataset.t; this.render(); });
    const body = p.querySelector('.sp-body');
    if (this.tab === 'gear') {
      body.innerHTML = '<div class="sp-empty">🎒 <b>Trang bị</b> sẽ có ở bản sau: mua đồ cho Pokémon và trang phục cho người huấn luyện bằng DV.</div>';
      return;
    }
    if (!inv.length) { body.innerHTML = '<div class="sp-empty">Túi đang trống. Đánh thắng Pokémon hoang dã rồi ném bóng để bắt nhé!</div>'; return; }
    const order = [...inv].sort((a, b) => (b.uid === leadUid) - (a.uid === leadUid) || (b.inTeam ? 1 : 0) - (a.inTeam ? 1 : 0) || (a.position || 9) - (b.position || 9));
    body.innerHTML = `<div class="bag-grid">${order.map(pk => {
      const col = '#' + typeColors(pk.type || 'normal')[0].getHexString();
      const cp = calcCP(pk.baseStats || {}, pk.lv || 1);
      const st = Math.max(1, Math.min(5, pk.stars || 1));
      let evo = false; try { evo = !!RULES()?.evoInfo(pk).ready.length; } catch (e) { /* */ }
      return `<button class="bag-card${evo ? ' can-evo' : ''} ${pk.uid === this.sel ? 'sel' : ''}" data-uid="${esc(pk.uid)}" style="--c:${col}">
        ${pk.uid === leadUid ? '<i class="bag-tag lead">Đi cùng</i>' : pk.inTeam ? '<i class="bag-tag">Đội hình</i>' : ''}${evo ? '<i class="bag-evo">✨ Tiến hoá được!</i>' : ''}
        <img src="${IMG(pk.id)}" alt="" loading="lazy"><b>${esc(pk.name || '#' + pk.id)}</b>
        <small>Lv ${pk.lv || 1} · CP ${cp.toLocaleString('vi-VN')}</small><span class="bag-st">${'★'.repeat(st)}</span></button>`;
    }).join('')}</div><div class="bag-detail" id="bag-detail"></div>`;
    body.querySelectorAll('.bag-card').forEach(b => b.onclick = () => { this.sel = b.dataset.uid; Sfx.click(); this.render(); });
    this.renderDetail();
  },
  renderDetail() {
    const el = $('bag-detail'); if (!el) return;
    const inv = readInv(), pk = inv.find(x => x.uid === this.sel), R = RULES();
    if (!pk) { el.innerHTML = '<div class="sp-empty">Chạm vào 1 Pokémon để xem, nâng cấp và tiến hoá.</div>'; return; }
    const S = this.ctx.S, lead = S.leadData?.uid === pk.uid, busy = !!S.battle;
    const b = pk.baseStats || {}, lv = pk.lv || 1;
    const teamN = inv.filter(x => x.inTeam).length;
    const st = v => R ? R.stat(v, lv) : (v ?? '?');
    const max = R && lv >= R.LV_MAX, exp = R ? R.exp() : 0;
    const cap = R && R.lvCap ? R.lvCap() : 100, locked = R && lv >= cap && lv < R.LV_MAX;   // 03/12: khoá cấp theo chặng cốt truyện
    const n5 = R ? Math.min(5, R.LV_MAX - lv, Math.max(0, cap - lv)) : 0, c1 = R ? R.costFor(lv, 1) : 0, c5 = R ? R.costFor(lv, n5) : 0;
    const evo = R ? R.evoInfo(pk) : { final: true, options: [], ready: [], text: '' };
    const needStone = evo.options.some(o => o.stone);
    const evoHtml = !R ? '' : evo.final ? `<div class="bd-evo final">🌟 ${esc(evo.text)}</div>` : `<div class="bd-evo">
        <div class="be-h">✨ Tiến hoá <small>${esc(evo.text)}</small></div>
        <div class="be-opts">${evo.options.map(o => `<button class="be-opt ${o.ready ? 'ready' : ''}" data-id="${o.id}" ${o.ready && !busy ? '' : 'disabled'}>
          <img src="${IMG(o.id)}" alt="" loading="lazy"><b>${esc(o.name)}</b><small>${o.stone ? (o.ready ? '💎 Dùng 1 đá' : '💎 Cần 1 đá') : (o.ready ? 'Tiến hoá ngay!' : `Lên Lv.${o.lv}`)}</small></button>`).join('')}</div>
        ${needStone ? `<button class="r-btn gray be-buy" id="bd-stone" ${R.dv() < R.STONE_PRICE ? 'disabled' : ''}>💎 Mua Đá Tiến Hoá · ${R.STONE_PRICE} DV <small>(đang có ${R.stones()})</small></button>` : ''}
      </div>`;
    el.innerHTML = `<div class="bd-top"><img src="${IMG(pk.id)}" alt=""><div><b>${esc(pk.name)}</b>
        <small>Hệ ${esc(pk.type || 'normal')} · <b class="bd-lv">Lv ${lv}${R ? '/' + cap : ''}</b> · ${esc(natureTag(pk))} · CP ${calcCP(b, lv).toLocaleString('vi-VN')}</small>
        <div class="bd-stats"><span>HP ${st(b.hp)}</span><span>Công ${st(b.atk)}</span><span>Thủ ${st(b.def)}</span><span>Đặc công ${st(b.sAtk || b.atk)}</span></div>
        <button class="r-btn" id="bd-mark" style="margin-top:6px">🎨 Tủ chiêu (dấu ấn)</button>
        <button class="r-btn" id="bd-tree" style="margin-top:6px">🌳 Cây chiêu ${TIERS.filter(r => picksOf(pk)[r]).length}/4${canPickNext(pk, inv) ? ' · <b style="color:#ffe14d">chọn được!</b>' : ''}</button></div></div>
      ${R ? `<div class="bd-up"><span class="bu-exp">✨ ${exp.toLocaleString('vi-VN')} EXP</span>
        <button class="r-btn" id="bd-up1" ${max || locked || busy || exp < c1 ? 'disabled' : ''}>${max ? 'Đã Lv.100' : locked ? `🔒 Lv.${cap}` : `+1 cấp · ${c1} EXP`}</button>
        <button class="r-btn" id="bd-up5" ${max || locked || !n5 || busy || exp < c5 ? 'disabled' : ''}>+${n5} cấp · ${c5} EXP</button></div>
        ${locked ? `<div class="bd-evo">🔒 Cấp tối đa hiện tại Lv.${cap} — hoàn thành thêm 1 chặng 📖 Cốt truyện để mở Lv.${cap + 1}.</div>` : ''}` : ''}
      ${evoHtml}
      <div class="bd-btns">
        <button class="r-btn" id="bd-lead" ${lead || busy ? 'disabled' : ''}>${lead ? '✓ Đang đi cùng' : '🐾 Cho đi cùng'}</button>
        <button class="r-btn gray" id="bd-team" ${busy ? 'disabled' : ''}>${pk.inTeam ? 'Rời đội hình' : 'Vào đội hình'}</button>
        <button class="r-btn danger" id="bd-rel" ${busy ? 'disabled' : ''}>Thả${R ? ` +${R.releaseRefund(pk)} DV` : ''}</button>
      </div><div class="bd-why" id="bd-why"></div>`;
    const why = t => { $('bd-why').textContent = t; };
    if (busy) why('Đang trong trận — đánh xong mới nâng cấp / tiến hoá được.');
    $('bd-lead').onclick = () => { localStorage.setItem('t3d_lead_uid', pk.uid); this.ctx.setupLead(); Sfx.select(); this.render(); };
    $('bd-team').onclick = () => {
      const all = readInv(), x = all.find(o => o.uid === pk.uid); if (!x) return;
      if (x.inTeam) {
        if (all.filter(o => o.inTeam).length <= 1) return why('Đội hình phải còn ít nhất 1 con.');
        x.inTeam = false; delete x.position;
      } else {
        if (teamN >= TEAM_MAX) return why(`Đội hình tối đa ${TEAM_MAX} con — cho 1 con rời đội trước.`);
        const used = new Set(all.filter(o => o.inTeam).map(o => o.position));
        x.inTeam = true; x.position = [1, 2, 3].find(n => !used.has(n)) || teamN + 1;
      }
      saveInv(all); Sfx.click(); this.render();
    };
    const up = n => {
      const r = R.levelUp(pk.uid, n);
      if (!r.ok) return why(r.msg);
      Sfx.select(); this.render();
      const e = R.evoInfo(r.pk);
      this.ctx.toast(e.ready.some(o => !o.stone) ? `⬆️ ${r.msg} ✨ ${r.pk.name} đã có thể tiến hoá!` : `⬆️ ${r.msg}`);
      if (lead) this.ctx.setupLead();
    };
    if ($('bd-mark')) $('bd-mark').onclick = () => MarkUI.open(pk, m => {   // 03/12: dấu ấn chiêu
      let inv = []; try { inv = JSON.parse(localStorage.getItem('pkm_inventory')) || []; } catch (e) { /* */ }
      const r = inv.find(x => x.uid === pk.uid); if (!r) return;
      r.mark = m; localStorage.setItem('pkm_inventory', JSON.stringify(inv));
      try { window.savePkmProgressToFirebase?.(); } catch (e) { /* */ }
      if (window.__t3d?.leadData?.uid === pk.uid) window.__t3d.leadData.mark = m;
      this.ctx.toast(`🎨 Đã lưu dấu ấn chiêu cho ${pk.name}!`);
    });
    if ($('bd-tree')) $('bd-tree').onclick = () => openTree(pk).then(() => {   // 10/12: cây chiêu (điểm = số bài đã học)
      if (window.__t3d?.leadData?.uid === pk.uid) { const r = readInv().find(x => x.uid === pk.uid); if (r) window.__t3d.leadData.tree = r.tree; }
      this.render();
    });
    if ($('bd-up1')) $('bd-up1').onclick = () => up(1);
    if ($('bd-up5')) $('bd-up5').onclick = () => up(5);
    if ($('bd-stone')) $('bd-stone').onclick = () => {
      confirmBox(`Mua 1 <b>Đá Tiến Hoá</b> giá ${R.STONE_PRICE} DV?`, 'Mua', () => { const r = R.buyStone(1); this.ctx.toast(r.msg); this.render(); });
    };
    el.querySelectorAll('.be-opt.ready').forEach(btn => btn.onclick = () => {
      const o = evo.options.find(x => x.id === Number(btn.dataset.id)); if (!o) return;
      const go = () => this.evolve(pk, o, lead);
      if (o.stone) confirmBox(`Dùng 1 <b>Đá Tiến Hoá</b> cho <b>${esc(pk.name)}</b> tiến hoá thành <b>${esc(o.name)}</b>?`, 'Tiến hoá', go);
      else go();
    });
    $('bd-rel').onclick = () => {
      if (lead) return why('Đây là Pokémon đang đi cùng — chọn con khác đi cùng trước khi thả.');
      if (pk.inTeam) return why('Pokémon này đang trong đội hình — cho rời đội trước khi thả.');
      const dv = R ? R.releaseRefund(pk) : 0;
      const tp = TIERS.reduce((s, r) => s + (picksOf(pk)[r] ? COST[r] : 0), 0);   // 10/12: điểm chiêu đã dồn → hoàn lại
      confirmBox(`Thả <b>${esc(pk.name)}</b> về tự nhiên?<br>Bạn nhận lại <b>${dv} DV</b>${tp ? ` và <b>${tp} điểm chiêu</b> (dồn cho con khác được)` : ''}, không lấy lại được con này.`, 'Thả', () => {
        const r = R ? R.release(pk.uid) : null;
        let all = readInv();
        if (!R) all = all.filter(o => o.uid !== pk.uid);
        if (!all.length) all = [{ uid: 'pichu_' + Date.now(), id: 172, name: 'Pichu', lv: 1, stars: 1, gen: 1, type: 'electric', height: 3, baseStats: { hp: 20, atk: 40, def: 15, sAtk: 35 }, inTeam: true, position: 1 }];
        saveInv(all);
        this.ctx.toast(r ? r.msg : `Đã thả ${pk.name}. Tạm biệt nhé! 👋`);
        this.sel = null; this.render();
      });
    };
  },
  /** Tiến hoá: trên bản đồ thì tiến hoá NGAY TẠI CHỖ (3d-game.js evolveFx); trong trận / không có bản đồ thì dùng màn riêng */
  async evolve(pk, opt, isLead) {
    if (this.ctx.evolveFx && !this.ctx.S.battle) {
      togglePanel(panel('bag-panel', 'Túi Pokémon'), false);
      const r = await this.ctx.evolveFx(pk, opt, RULES().evolve(pk.uid, opt.id));
      if (!r.ok) this.ctx.toast(r.msg);
      return;
    }
    const scene = evoScene(pk, opt);
    const [r] = await Promise.all([RULES().evolve(pk.uid, opt.id), scene.play]);
    if (!r.ok) { scene.fail(r.msg); this.render(); return; }
    scene.done();
    if (isLead) this.ctx.setupLead();
    this.render();
  },

};
