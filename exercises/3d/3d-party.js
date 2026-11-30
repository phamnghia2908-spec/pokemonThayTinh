/**
 * 3d-party.js — NHÓM (tối đa 2 người) trên thế giới 3D.
 *
 *  - Lời mời vào nhóm: hộp thoại 30 giây (Vào nhóm / Để sau).
 *  - Thanh nhóm góc trái: tên + Pokémon đi cùng của từng bạn, chấm xanh = online, ⭐ = trưởng nhóm.
 *  - Bạn cùng nhóm: bảng tên màu xanh lá trên đầu, chấm xanh lá có viền trên bản đồ nhỏ (thấy cả khi ở xa).
 *  - "Đi theo trưởng nhóm": nhân vật tự chạy theo; trưởng nhóm sang khu khác (cổng/dịch chuyển) thì tự dịch chuyển theo.
 *  Server: w3:party* trong pkm_world3d_server.js.
 */
import { Sfx } from './3d-sound.js';

const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const IMG = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;

const CSS = `
#party-bar { position: fixed; left: calc(10px + var(--sal, 0px)); top: 128px; z-index: 31; display: none; flex-direction: column; gap: 4px; pointer-events: auto; }
#party-bar.on { display: flex; }
#party-bar .pb-m { display: flex; align-items: center; gap: 5px; background: rgba(9,20,38,.78); border-radius: 14px; padding: 3px 8px 3px 3px; color: #fff; font: 800 11.5px system-ui, sans-serif; border: 2px solid #2fd07a; max-width: 150px; }
#party-bar .pb-m.off { border-color: #5b6b85; opacity: .7; }
#party-bar .pb-m img { width: 26px; height: 26px; image-rendering: pixelated; background: rgba(255,255,255,.1); border-radius: 50%; }
#party-bar .pb-m span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#party-bar .pb-f { height: 28px; border-radius: 14px; background: #2fd07a; color: #06301a; font: 900 11.5px system-ui, sans-serif; padding: 0 10px; }
#party-bar .pb-f.on { background: #ffcb05; color: #3a2a00; }
body.in-battle #party-bar { display: none; }
#party-inv { position: fixed; left: 50%; top: 84px; transform: translateX(-50%) translateY(-20px); z-index: 70; opacity: 0; pointer-events: none; transition: .25s;
  background: #13233d; color: #fff; border-radius: 18px; padding: 12px 14px; width: min(340px, 92vw); box-shadow: 0 10px 30px rgba(0,0,0,.45); border: 2px solid #2fd07a; font-family: system-ui, sans-serif; }
#party-inv.show { opacity: 1; transform: translateX(-50%); pointer-events: auto; }
#party-inv b { font-size: 15px; } #party-inv small { display: block; color: #b9c7dc; font-weight: 700; margin-top: 2px; }
#party-inv .pi-row { display: flex; gap: 8px; margin-top: 10px; } #party-inv .r-btn { flex: 1; height: 42px; padding: 0 8px; font-size: 14px; }
#party-inv .pi-bar { height: 4px; border-radius: 2px; background: #2fd07a; margin-top: 8px; transform-origin: left; }
`;

export const Party = {
  state: null, follow: false, pos: new Map(),
  /** ctx = { Online, S, toast, teleport(x, z) → Promise, walkTo(x, z), nearX(v, ref), Friends } */
  init(ctx) {
    this.ctx = ctx;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const bar = document.createElement('div'); bar.id = 'party-bar'; bar.className = 'map-only'; document.body.appendChild(bar);
    const { Online } = ctx;
    Online.on('party', st => this.onParty(st));
    Online.on('partyInvite', d => this.showInvite(d));
    Online.on('partyPos', arr => {
      this.pos.clear();
      arr.forEach(([key, x, z, w, sid, st]) => { if (key !== Online.key) { const [lx, lz] = Online.toLocal(x, z); this.pos.set(key, { x: lx, z: lz, w: !!w, sid, st: st || 'idle' }); } });
    });
  },
  get inParty() { return !!this.state; },
  get leaderKey() { return this.state ? this.state.leader : null; },
  get amLeader() { return !!this.state && this.state.leader === this.ctx.Online.key; },
  isMember(key) { return !!this.state && this.state.members.some(m => m.key === key); },
  isMemberSid(sid) { return !!this.state && this.state.members.some(m => m.sid === sid && m.on); },

  onParty(st) {
    const was = this.state;
    this.state = st;
    if (!st) { this.follow = false; this.pos.clear(); }
    if (st && !was) Sfx.select && Sfx.select();
    this.renderBar();
    this.tagRemotes();
    this.ctx.onChange && this.ctx.onChange(st);
  },
  /** Tô bảng tên bạn cùng nhóm */
  tagRemotes() {
    for (const r of this.ctx.Online.remotes.values()) r.setParty && r.setParty(this.isMemberSid(r.sid));
  },
  renderBar() {
    const bar = $('party-bar'); if (!bar) return;
    const st = this.state;
    bar.classList.toggle('on', !!st);
    if (!st) { bar.innerHTML = ''; return; }
    const meKey = this.ctx.Online.key;
    bar.innerHTML = st.members.filter(m => m.key !== meKey).map(m => `<div class="pb-m ${m.on ? '' : 'off'}" title="${esc(m.name)}">
        <img src="${IMG(m.pkmId || 25)}" alt=""><span>${m.key === st.leader ? '⭐ ' : ''}${esc(m.name)}</span></div>`).join('')
      + (this.amLeader ? '' : `<button class="pb-f ${this.follow ? 'on' : ''}" id="pb-follow">${this.follow ? '✋ Thôi đi theo' : '👣 Đi theo trưởng nhóm'}</button>`);
    const f = $('pb-follow');
    if (f) f.onclick = () => this.setFollow(!this.follow);
  },
  setFollow(on) {
    this.follow = !!on && this.inParty && !this.amLeader;
    if (this.follow) this.ctx.toast('👣 Đang đi theo trưởng nhóm. Bấm lại để thôi.');
    this.renderBar();
  },

  // ── lời mời ──
  showInvite(d) {
    let c = $('party-inv');
    if (!c) { c = document.createElement('div'); c.id = 'party-inv'; document.body.appendChild(c); }
    clearTimeout(this._invT);
    c.innerHTML = `<b>👥 ${esc(d.from)} mời bạn vào nhóm</b><small>Lớp ${esc(d.fromCls || '?')} · Nhóm 2 người: chat nhóm, đi cùng và cùng đánh quái!</small>
      <div class="pi-row"><button class="r-btn gray" id="pi-no">Để sau</button><button class="r-btn" id="pi-yes">Vào nhóm</button></div><div class="pi-bar" id="pi-bar"></div>`;
    c.classList.add('show');
    Sfx.synth?.tone({ type: 'sine', f0: 660, f1: 990, dur: 0.15, vol: 0.07 });
    const bar = $('pi-bar'); bar.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: 30000, fill: 'forwards' });
    const close = () => { c.classList.remove('show'); clearTimeout(this._invT); };
    this._invT = setTimeout(close, 30000);
    $('pi-no').onclick = () => { close(); this.ctx.Online.partyAnswer(d.id, false); };
    $('pi-yes').onclick = async () => {
      close();
      const r = await this.ctx.Online.partyAnswer(d.id, true);
      if (!r.ok) this.ctx.toast(r.reason === 'full' ? 'Nhóm đã đủ 3 người mất rồi.' : 'Lời mời đã hết hạn.');
    };
  },
  async invite(target, name) {
    const r = await this.ctx.Online.partyInvite(target);
    const why = { gone: 'Bạn ấy không ở thế giới 3D lúc này.', already: 'Bạn ấy đã ở trong nhóm rồi.', full: 'Nhóm đã đủ 2 người.', fast: 'Vừa mời rồi, đợi bạn ấy trả lời nhé.', offline: 'Chưa kết nối máy chủ.' };
    this.ctx.toast(r.ok ? `📨 Đã mời ${name || 'bạn ấy'} vào nhóm.` : (why[r.reason] || 'Chưa mời được.'));
    return r;
  },

  // ── mỗi khung hình: đi theo trưởng nhóm ──
  update(dt) {
    if (!this.follow || !this.inParty || this.amLeader) return;
    const { S } = this.ctx;
    if (S.battle) return;
    const L = this.pos.get(this.leaderKey);
    if (!L || !L.w) return;
    this._ft = (this._ft || 0) + dt;
    if (this._ft < 0.35) return;
    this._ft = 0;
    const me = S.T.pos, d = Math.hypot(L.x - me.x, L.z - me.z);
    if (d > 45) { if (!this._tp) { this._tp = true; this.ctx.teleport(L.x - 2, L.z - 2).finally(() => { this._tp = false; }); } return; }
    if (d > 3.2) this.ctx.walkTo(L.x + (me.x - L.x) / d * 2.2, L.z + (me.z - L.z) / d * 2.2, d > 9);
  },
  /** Vẽ bạn cùng nhóm lên bản đồ nhỏ (M = hàm đổi toạ độ → điểm ảnh) */
  drawMini(g, M, SZ) {
    if (!this.inParty) return;
    for (const [key, p] of this.pos) {
      if (!p.w) continue;
      let [x, y] = M(p.x, p.z);
      const out = x < 6 || y < 6 || x > SZ - 6 || y > SZ - 6;
      x = Math.max(6, Math.min(SZ - 6, x)); y = Math.max(6, Math.min(SZ - 6, y));
      g.fillStyle = key === this.leaderKey ? '#ffcb05' : '#2fd07a'; g.strokeStyle = '#06301a'; g.lineWidth = 2;
      g.beginPath(); g.arc(x, y, out ? 5 : 6, 0, 7); g.fill(); g.stroke();
    }
  },
};
