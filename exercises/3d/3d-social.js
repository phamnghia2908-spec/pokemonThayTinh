/**
 * 3d-social.js — BẠN BÈ, CHAT và TÚI POKÉMON ngay trên bản đồ 3D.
 *
 *  - Bong bóng chat hiện trên đầu người nói (của mình và của bạn cùng map), tự mờ sau ~6 giây.
 *  - Bảng "Bạn bè & Chat":
 *      · Người chơi: những bạn đang ở cùng map (khoảng cách, trạng thái) → Tìm tới / Nhắn riêng / Thách đấu.
 *      · Chat: chat cả map hoặc nhắn riêng 1 bạn; có câu nói nhanh cho máy điện thoại.
 *    Server: sự kiện w3:chat trong pkm_world3d_server.js (lọc từ bậy, chống gửi dồn).
 *  - Bảng "Túi Pokémon": xem cả túi (tối đa 10), chọn con đi cùng, vào/rời đội, thả.
 *    Cùng dữ liệu pkm_inventory với trang 2D (luật thả giống pkm_list.js). Tab "Trang bị" để dành cho sau.
 */
import { THREE, Core } from './3d-core.js';
import { calcCP, typeColors } from './3d-skill.js';
import { Sfx } from './3d-sound.js';

const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const IMG = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
const STATUS_TXT = { idle: 'Đang rảnh', busy: 'Đang bận', searching: 'Đang tìm trận', in_match: 'Đang đấu' };
const QUICK = ['Xin chào! 👋', 'Đấu không? ⚔️', 'Giỏi quá! 👍', 'Đi cùng nhé!', 'Chờ mình với!', 'Cảm ơn bạn! 😊'];
const TEAM_MAX = 3;
const BAG_MAX = 10;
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

export const Social = {
  log: [], unread: 0, tab: 'players', to: null,

  /** ctx = { Online, S, setupLead, toast, goto(remote), challenge(remote) } */
  init(ctx) {
    this.ctx = ctx;
    const { Online } = ctx;
    // nút chat (góc dưới phải) + bấm vào dòng online cũng mở danh sách
    if (!$('btn-chat')) {
      const b = document.createElement('button');
      b.id = 'btn-chat'; b.className = 'map-only'; b.setAttribute('aria-label', 'Bạn bè và chat');
      b.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z"/></svg><span class="lbl">Bạn bè</span><i id="chat-badge"></i>`;
      document.body.appendChild(b);
      b.onclick = () => this.open(this.unread ? 'chat' : this.tab);
    }
    const ho = $('hud-online');
    if (ho) { ho.style.cursor = 'pointer'; ho.onclick = () => this.open('players'); }
    Online.on('chat', m => this.onChat(m));
    Online.on('roster', () => { if (this.isOpen() && this.tab === 'players') this.render(); });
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
    this.log.push(m); if (this.log.length > 60) this.log.shift();
    // bong bóng trên đầu
    if (mine) sayOn(S.trainer, m.text, 2.15, { mine: true, priv: !!m.to });
    else { const r = Online.bySid(m.sid); if (r) r.say(m.text, !!m.to); }
    if (!mine) Sfx.synth?.tone({ type: 'sine', f0: 880, f1: 1180, dur: 0.08, vol: 0.05 });
    if (this.isOpen() && this.tab === 'chat') this.renderLog();
    else if (!mine) { this.unread++; this.badge(); }
  },
  badge() { const b = $('chat-badge'); if (b) { b.textContent = this.unread > 9 ? '9+' : this.unread || ''; b.classList.toggle('on', this.unread > 0); } },
  send(text) {
    text = String(text || '').trim().slice(0, 80);
    if (!text) return;
    const { Online } = this.ctx;
    if (!Online.sid) { this.ctx.toast('Chưa kết nối máy chủ — chưa chat được.'); return; }
    Online.chat(text, this.to?.sid);
    Sfx.click();
  },

  render() {
    const p = $('soc-panel'); if (!p) return;
    const { Online } = this.ctx;
    const n = Online.remotes.size;
    p.querySelector('.lp-sub').textContent = Online.sid ? `${n} bạn cùng map` : 'Chưa kết nối máy chủ';
    const tabs = p.querySelector('.sp-tabs');
    tabs.innerHTML = `<button class="lp-f ${this.tab === 'players' ? 'on' : ''}" data-t="players">Người chơi (${n})</button>
      <button class="lp-f ${this.tab === 'chat' ? 'on' : ''}" data-t="chat">Chat${this.unread ? ` <i class="dot">${this.unread}</i>` : ''}</button>`;
    tabs.querySelectorAll('button').forEach(b => b.onclick = () => { this.tab = b.dataset.t; this.render(); });
    const body = p.querySelector('.sp-body');
    if (this.tab === 'players') this.renderPlayers(body); else this.renderChat(body);
  },
  renderPlayers(body) {
    const { Online, S } = this.ctx;
    const me = S.T.pos;
    const list = [...Online.remotes.values()].map(r => ({ r, d: Math.hypot(r.pos.x - me.x, r.pos.z - me.z) })).sort((a, b) => a.d - b.d);
    if (!list.length) {
      body.innerHTML = `<div class="sp-empty">${Online.sid ? 'Chưa có bạn nào ở map lớp này.<br>Rủ bạn vào cùng map để gặp nhau nhé!' : 'Không kết nối được máy chủ — đang chơi một mình.'}</div>`;
      return;
    }
    body.innerHTML = `<div class="lp-list">${list.map(({ r, d }) => `
      <div class="sp-row" data-pid="${esc(r.playerId)}">
        <img src="${IMG(r.pkmId || 25)}" alt="">
        <div class="nm"><b>${esc(r.name)}</b><small>Lớp ${esc(r.className || '?')} · <i class="st-${r.status}">${STATUS_TXT[r.status] || ''}</i> · ${d < 1000 ? Math.round(d) + ' m' : 'xa'}</small></div>
        <div class="sp-acts">
          <button class="sp-a" data-a="go" aria-label="Tìm tới">📍</button>
          <button class="sp-a" data-a="msg" aria-label="Nhắn riêng">💬</button>
          <button class="sp-a fight" data-a="fight" aria-label="Thách đấu" ${r.status === 'idle' && !Online.busy ? '' : 'disabled'}>⚔️</button>
        </div>
      </div>`).join('')}</div>`;
    body.querySelectorAll('.sp-row').forEach(row => {
      const r = Online.remotes.get(row.dataset.pid); if (!r) return;
      row.querySelectorAll('.sp-a').forEach(b => b.onclick = () => {
        const a = b.dataset.a;
        if (a === 'go') { this.close(); this.ctx.goto(r); }
        else if (a === 'msg') { this.to = { sid: r.sid, name: r.name }; this.tab = 'chat'; this.render(); }
        else if (a === 'fight') { this.close(); Online.challenge(r); Sfx.click(); }
      });
    });
  },
  renderChat(body) {
    this.unread = 0; this.badge();
    body.innerHTML = `<div class="ch-log" id="ch-log"></div>
      <div class="ch-quick">${QUICK.map(q => `<button class="ch-q">${q}</button>`).join('')}</div>
      <div class="ch-to">${this.to ? `Nhắn riêng: <b>${esc(this.to.name)}</b> <button id="ch-to-x" aria-label="Thôi nhắn riêng">${X}</button>` : 'Gửi cho: <b>cả map</b>'}</div>
      <form class="ch-row" id="ch-form" autocomplete="off"><input id="ch-in" maxlength="80" placeholder="${this.to ? 'Nhắn riêng cho ' + esc(this.to.name) : 'Nhắn cho cả map…'}" enterkeyhint="send"><button class="r-btn" type="submit">Gửi</button></form>`;
    this.renderLog();
    body.querySelectorAll('.ch-q').forEach(b => b.onclick = () => this.send(b.textContent));
    $('ch-to-x') && ($('ch-to-x').onclick = () => { this.to = null; this.render(); });
    $('ch-form').onsubmit = e => { e.preventDefault(); const i = $('ch-in'); this.send(i.value); i.value = ''; };
    const p = $('soc-panel'); p.querySelector('.sp-tabs .dot')?.remove();
  },
  renderLog() {
    const el = $('ch-log'); if (!el) return;
    const { Online } = this.ctx;
    if (!this.log.length) { el.innerHTML = '<div class="sp-empty">Chưa có tin nhắn. Bấm 1 câu nói nhanh bên dưới để chào các bạn!</div>'; return; }
    el.innerHTML = this.log.map(m => {
      const mine = m.sid === Online.sid;
      const who = mine ? (m.to ? `Bạn → ${esc(m.toName)}` : 'Bạn') : esc(m.name) + (m.to ? ' (riêng)' : '');
      return `<div class="ch-m ${mine ? 'me' : ''} ${m.to ? 'priv' : ''}"><small>${who}</small><span>${esc(m.text)}</span></div>`;
    }).join('');
    el.scrollTop = el.scrollHeight;
  },
};

// ───────────────────────── TÚI POKÉMON ─────────────────────────
const readInv = () => { try { return JSON.parse(localStorage.getItem('pkm_inventory')) || []; } catch (e) { return []; } };
const saveInv = inv => { localStorage.setItem('pkm_inventory', JSON.stringify(inv)); try { window.savePkmProgressToFirebase?.(); } catch (e) { /* */ } };

function confirmBox(html, yes, onYes) {
  let c = $('sp-confirm');
  if (!c) { c = document.createElement('div'); c.id = 'sp-confirm'; document.body.appendChild(c); }
  c.innerHTML = `<div class="card"><div class="r-lines">${html}</div><div class="c-row"><button class="r-btn gray" id="spc-no">Thôi</button><button class="r-btn danger" id="spc-yes">${yes}</button></div></div>`;
  c.classList.add('show');
  $('spc-no').onclick = () => c.classList.remove('show');
  $('spc-yes').onclick = () => { c.classList.remove('show'); onYes(); };
}

export const Bag = {
  tab: 'pkm', sel: null,
  init(ctx) {
    this.ctx = ctx;
  },
  open() {
    const p = panel('bag-panel', 'Túi Pokémon');
    if (togglePanel(p, true)) { this.sel = this.ctx.S.leadData?.uid || null; this.render(); }
  },
  close() { const p = $('bag-panel'); if (p) togglePanel(p, false); },
  render() {
    const p = $('bag-panel'); if (!p) return;
    const inv = readInv();
    const leadUid = this.ctx.S.leadData?.uid;
    p.querySelector('.lp-sub').textContent = `${inv.length}/${BAG_MAX} con · đội hình ${inv.filter(x => x.inTeam).length}/${TEAM_MAX}`;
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
      return `<button class="bag-card ${pk.uid === this.sel ? 'sel' : ''}" data-uid="${esc(pk.uid)}" style="--c:${col}">
        ${pk.uid === leadUid ? '<i class="bag-tag lead">Đi cùng</i>' : pk.inTeam ? '<i class="bag-tag">Đội hình</i>' : ''}
        <img src="${IMG(pk.id)}" alt="" loading="lazy"><b>${esc(pk.name || '#' + pk.id)}</b>
        <small>Lv ${pk.lv || 1} · CP ${cp.toLocaleString('vi-VN')}</small><span class="bag-st">${'★'.repeat(st)}</span></button>`;
    }).join('')}</div><div class="bag-detail" id="bag-detail"></div>`;
    body.querySelectorAll('.bag-card').forEach(b => b.onclick = () => { this.sel = b.dataset.uid; Sfx.click(); this.render(); });
    this.renderDetail();
  },
  renderDetail() {
    const el = $('bag-detail'); if (!el) return;
    const inv = readInv(), pk = inv.find(x => x.uid === this.sel);
    if (!pk) { el.innerHTML = '<div class="sp-empty">Chạm vào 1 Pokémon để xem và chọn.</div>'; return; }
    const S = this.ctx.S, lead = S.leadData?.uid === pk.uid, busy = !!S.battle;
    const b = pk.baseStats || {};
    const teamN = inv.filter(x => x.inTeam).length;
    el.innerHTML = `<div class="bd-top"><img src="${IMG(pk.id)}" alt=""><div><b>${esc(pk.name)}</b>
        <small>Hệ ${esc(pk.type || 'normal')} · Lv ${pk.lv || 1}${pk.caughtIn3D ? ' · bắt ở bản đồ 3D' : ''}</small>
        <div class="bd-stats"><span>HP ${b.hp ?? '?'}</span><span>Công ${b.atk ?? '?'}</span><span>Thủ ${b.def ?? '?'}</span><span>Đặc công ${b.sAtk ?? '?'}</span></div></div></div>
      <div class="bd-btns">
        <button class="r-btn" id="bd-lead" ${lead || busy ? 'disabled' : ''}>${lead ? '✓ Đang đi cùng' : '🐾 Cho đi cùng'}</button>
        <button class="r-btn gray" id="bd-team" ${busy ? 'disabled' : ''}>${pk.inTeam ? 'Rời đội hình' : 'Vào đội hình'}</button>
        <button class="r-btn danger" id="bd-rel" ${busy ? 'disabled' : ''}>Thả</button>
      </div><div class="bd-why" id="bd-why"></div>`;
    const why = t => { $('bd-why').textContent = t; };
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
    $('bd-rel').onclick = () => {
      if (lead) return why('Đây là Pokémon đang đi cùng — chọn con khác đi cùng trước khi thả.');
      if (pk.inTeam) return why('Pokémon này đang trong đội hình — cho rời đội trước khi thả.');
      confirmBox(`Thả <b>${esc(pk.name)}</b> về tự nhiên?<br>Bạn sẽ không lấy lại được con này.`, 'Thả', () => {
        let all = readInv().filter(o => o.uid !== pk.uid);
        if (!all.length) all = [{ uid: 'pichu_' + Date.now(), id: 172, name: 'Pichu', lv: 1, stars: 1, gen: 1, type: 'electric', height: 3, baseStats: { hp: 20, atk: 40, def: 15, sAtk: 35 }, inTeam: true, position: 1 }];
        saveInv(all);
        this.ctx.toast(`Đã thả ${pk.name}. Tạm biệt nhé! 👋`);
        this.sel = null; this.render();
      });
    };
  },
};
