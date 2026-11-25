/**
 * 3d-ui-rank.js — BẢNG XẾP HẠNG (quảng trường + ☰) và HUY HIỆU CỦA TÔI.
 *
 *  - Đọc dữ liệu cả trường trên Firebase (cùng chỗ lưu tiến độ: collection "pokemonsuper").
 *  - 3 bảng: 🏅 Huy hiệu (Kim cương tính nặng nhất) · 🐾 Số Pokémon · 📚 Số bài đã qua. Lọc theo lớp.
 *  - Dữ liệu tải 1 lần, giữ 10 phút trong phiên (đỡ tốn mạng). Không có mạng → báo, vẫn xem được huy hiệu của mình.
 */
import { BADGES, BADGE_BY_ID, BADGE_POINTS } from './3d-data-gym.js';
import { ZONES } from './3d-data-world.js';
import { Sfx } from './3d-sound.js';

const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const FB = 'https://www.gstatic.com/firebasejs/10.12.0/';
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCCVdzWiiFvcWiHVJN-x33YKarsjyziS8E', authDomain: 'pokemon-capture-10d03.firebaseapp.com', projectId: 'pokemon-capture-10d03',
  storageBucket: 'pokemon-capture-10d03.firebasestorage.app', messagingSenderId: '1068125543917', appId: '1:1068125543917:web:57de4365ee56729ea8dbe4',
};
const CACHE_KEY = 't3d_rank_cache', CACHE_MS = 10 * 60e3;

export function badgeScore(b) { return Object.values(b || {}).reduce((s, r) => s + (BADGE_POINTS[r?.best] || 0), 0); }

async function fetchPlayers() {
  if (window.__t3dRankData) return window.__t3dRankData;               // dùng khi thử nghiệm
  try { const c = JSON.parse(sessionStorage.getItem(CACHE_KEY)); if (c && Date.now() - c.t < CACHE_MS) return c.list; } catch (e) { /* */ }
  const { initializeApp, getApps, getApp } = await import(FB + 'firebase-app.js');
  const { getFirestore, collection, getDocs } = await import(FB + 'firebase-firestore.js');
  const app = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
  const snap = await getDocs(collection(getFirestore(app), 'pokemonsuper'));
  const list = [];
  snap.forEach(d => {
    const x = d.data(); if (!x.trainerName) return;
    const inv = Array.isArray(x.pkm_inventory) ? x.pkm_inventory : [];
    const lead = inv.find(p => p.inTeam) || inv[0];
    list.push({
      name: x.trainerName, cls: String(x.trainerClass || ''), badges: x.t3d_badges || {},
      badge: badgeScore(x.t3d_badges), pkm: inv.length, lessons: (x.pkm_passed_maps || []).length, pkmId: lead ? lead.id : null,
    });
  });
  try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), list })); } catch (e) { /* */ }
  return list;
}

const CSS = `
#rank-ui { position: fixed; z-index: 72; left: 0; right: 0; bottom: 0; height: 74vh; transform: translateY(105%); transition: transform .28s; background: #13253f; color: #fff;
  border-radius: 22px 22px 0 0; box-shadow: 0 -10px 30px rgba(0,0,0,.35); display: flex; flex-direction: column; }
#rank-ui.show { transform: translateY(0); }
#rank-ui .r-head { display: flex; align-items: center; gap: 8px; padding: 12px 12px 6px 16px; }
#rank-ui .r-head h3 { margin: 0; font-size: 17px; font-weight: 900; flex: 1; }
#rank-ui .r-x { width: 38px; height: 38px; border-radius: 50%; background: rgba(255,255,255,.1); color: #fff; font-size: 18px; font-weight: 900; }
#rank-ui .r-mine { margin: 0 12px 8px; padding: 10px; border-radius: 16px; background: rgba(255,255,255,.06); }
#rank-ui .r-mine .t { font-size: 12px; font-weight: 900; color: #ffcb05; margin-bottom: 6px; }
#rank-ui .r-bz { display: flex; gap: 6px; }
#rank-ui .r-bz div { flex: 1; text-align: center; font-size: 10.5px; font-weight: 800; color: #b9c7dc; line-height: 1.25; }
#rank-ui .r-bz .e { font-size: 22px; display: block; }
#rank-ui .r-bz .none { filter: grayscale(1) opacity(.35); }
#rank-ui .r-tabs, #rank-ui .r-cls { display: flex; gap: 6px; padding: 0 12px 8px; overflow-x: auto; scrollbar-width: none; flex: none; }
#rank-ui .r-tab { flex: 1; height: 36px; border-radius: 12px; background: rgba(255,255,255,.08); color: #cfe0f5; font-weight: 900; font-size: 12.5px; white-space: nowrap; padding: 0 8px; }
#rank-ui .r-c { flex: none; height: 32px; padding: 0 12px; border-radius: 16px; background: rgba(255,255,255,.08); color: #fff; font-weight: 800; font-size: 12px; }
#rank-ui .r-tab.on, #rank-ui .r-c.on { background: #fff; color: #10203a; }
#rank-ui .r-list { flex: 1; overflow-y: auto; padding: 0 12px calc(12px + var(--sab, 0px)); }
#rank-ui .r-row { display: flex; align-items: center; gap: 10px; padding: 7px 8px; border-radius: 12px; }
#rank-ui .r-row:nth-child(odd) { background: rgba(255,255,255,.04); }
#rank-ui .r-row.me { background: rgba(255,203,5,.18); }
#rank-ui .r-n { width: 30px; text-align: center; font-weight: 900; font-size: 15px; color: #b9c7dc; }
#rank-ui .r-row img { width: 36px; height: 36px; image-rendering: pixelated; }
#rank-ui .r-nm { flex: 1; min-width: 0; font-weight: 900; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#rank-ui .r-nm small { display: block; font-size: 11px; color: #8ea2bd; font-weight: 800; }
#rank-ui .r-sc { font-weight: 900; font-size: 15px; color: #ffe48a; white-space: nowrap; }
#rank-ui .r-msg { text-align: center; padding: 26px 10px; color: #b9c7dc; font-weight: 800; }
body.rank-open .map-only { visibility: hidden; }
@media (orientation: landscape) and (max-height: 520px) {
  #rank-ui { left: auto; top: 0; height: auto; width: min(440px, 56vw); border-radius: 22px 0 0 22px; transform: translateX(105%); }
  #rank-ui.show { transform: translateX(0); }
}`;

const TABS = [
  { k: 'badge', label: '🏅 Huy hiệu', unit: 'điểm' },
  { k: 'pkm', label: '🐾 Pokémon', unit: 'con' },
  { k: 'lessons', label: '📚 Bài đã qua', unit: 'bài' },
];

export const Rank = {
  init() {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    this.el = document.createElement('div'); this.el.id = 'rank-ui'; this.el.setAttribute('role', 'dialog');
    document.body.appendChild(this.el);
    this.tab = 'badge'; this.cls = 'all';
  },
  get isOpen() { return !!this._open; },
  async open() {
    document.body.classList.add('rank-open');
    this._open = true;
    this.list = null; this.err = null;
    this.render();
    requestAnimationFrame(() => this.el.classList.add('show'));
    Sfx.select && Sfx.select();
    try { this.list = await fetchPlayers(); } catch (e) { console.warn('[3D] bảng xếp hạng:', e); this.err = true; }
    if (this.isOpen) this.render();
  },
  close() { this._open = false; this.el.classList.remove('show'); document.body.classList.remove('rank-open'); },
  render() {
    let mine = {}; try { mine = JSON.parse(localStorage.getItem('t3d_badges')) || {}; } catch (e) { /* */ }
    const me = (localStorage.getItem('trainerName') || '').toLowerCase().trim(), myCls = (localStorage.getItem('trainerClass') || '').trim();
    const bz = ZONES.map(Z => {
      const b = BADGE_BY_ID[mine[Z.cls]?.best];
      return `<div><span class="e ${b ? '' : 'none'}">${b ? b.icon : '🏅'}</span>${Z.icon} Lớp ${Z.cls}<br>${b ? `${b.name} ${mine[Z.cls].pct}%` : 'chưa có'}</div>`;
    }).join('');
    const tab = TABS.find(t => t.k === this.tab);
    let body;
    if (this.err) body = '<div class="r-msg">Không tải được bảng xếp hạng — kiểm tra mạng rồi mở lại nhé.</div>';
    else if (!this.list) body = '<div class="r-msg">Đang tải bảng xếp hạng của cả trường…</div>';
    else {
      const rows = this.list.filter(p => this.cls === 'all' || p.cls === this.cls).sort((a, b) => b[this.tab] - a[this.tab] || b.badge - a.badge || a.name.localeCompare(b.name)).slice(0, 100);
      body = rows.length ? rows.map((p, i) => `<div class="r-row ${p.name.toLowerCase().trim() === me && p.cls === myCls ? 'me' : ''}">
          <span class="r-n">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span>
          ${p.pkmId ? `<img src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${p.pkmId}.png" alt="" loading="lazy">` : '<span style="width:36px"></span>'}
          <span class="r-nm">${esc(p.name)}<small>Lớp ${esc(p.cls)}${this.tab === 'badge' ? ' · ' + (Object.values(p.badges || {}).map(r => BADGE_BY_ID[r?.best]?.icon || '').join('') || '—') : ''}</small></span>
          <span class="r-sc">${p[this.tab]} ${tab.unit}</span></div>`).join('') : '<div class="r-msg">Chưa có ai trong lớp này.</div>';
    }
    const classes = this.list ? [...new Set(this.list.map(p => p.cls).filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })) : [];
    this.el.innerHTML = `
      <div class="r-head"><h3>🏆 Bảng xếp hạng</h3><button class="r-x" aria-label="Đóng">✕</button></div>
      <div class="r-mine"><div class="t">Huy hiệu của bạn</div><div class="r-bz">${bz}</div></div>
      <div class="r-tabs">${TABS.map(t => `<button class="r-tab ${t.k === this.tab ? 'on' : ''}" data-t="${t.k}">${t.label}</button>`).join('')}</div>
      ${classes.length ? `<div class="r-cls"><button class="r-c ${this.cls === 'all' ? 'on' : ''}" data-c="all">Cả trường</button>${classes.map(c => `<button class="r-c ${this.cls === c ? 'on' : ''}" data-c="${esc(c)}">Lớp ${esc(c)}</button>`).join('')}</div>` : ''}
      <div class="r-list">${body}</div>`;
    this.el.querySelector('.r-x').onclick = () => this.close();
    this.el.querySelectorAll('.r-tab').forEach(b => b.onclick = () => { this.tab = b.dataset.t; this.render(); });
    this.el.querySelectorAll('.r-c').forEach(b => b.onclick = () => { this.cls = b.dataset.c; this.render(); });
  },
};
export { BADGES };
