/**
 * 3d-quests.js — BẢNG "📋 NHIỆM VỤ HÔM NAY" (chốt 02/12/2026 tối).
 *
 *  Nút 📋 Nhiệm vụ luôn hiện (nhấp nháy khi còn việc chưa xong / có thưởng chưa nhận). Mỗi dòng có thanh tiến độ + nút "Đi ngay".
 *   1. 📚 Làm bài hôm nay                      → về bài hôm nay
 *   2. 📖 Tìm 3 đồ vật ở Nhà Từ Vựng           → vào thẳng Nhà Từ Vựng
 *   3. 🌳 Hái quả ở 1 Cây Thế Giới              → tự đi tới cây gần nhất chưa hái
 *   4. ⚔️ Thắng 3 trận hoang dã                 → thưởng +20 DV
 *   5. 🔄 Cho 2 Pokémon khác nhau đi cùng       → thưởng +15 KN (đi với cơ chế mệt mỏi)
 *   6. 💬 Trò chuyện đúng với Pokémon 3 lần      → thưởng +15 KN
 *   🎁 Xong cả 6 → mở rương ngày: +1 Đá Tiến Hoá +30 DV
 *  Việc 1–3 có thưởng riêng ở chỗ làm (bài, nhà, cây). Việc 4–6 + rương: bấm "Nhận" trong bảng.
 *  Lưu: localStorage t3d_dquest = { d, wins, leads: [..], talks, got: { id: true }, chest }
 */
const KEY = 't3d_dquest';
const day = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const load = () => { let o = null; try { o = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* */ } return o && o.d === day() ? o : { d: day(), wins: 0, leads: [], talks: 0, got: {}, chest: false }; };
const add = (k, n) => localStorage.setItem(k, String((parseInt(localStorage.getItem(k), 10) || 0) + n));

const CSS = `
#btn-quest { position: fixed; right: calc(10px + var(--sar)); bottom: calc(10px + var(--sab)); height: 52px; min-width: 52px; border-radius: 26px; padding: 0 16px;
  background: var(--gold, #ffcb05); color: #3a2a00; font-weight: 900; font-size: 15px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; z-index: 21;
  box-shadow: 0 6px 16px rgba(0,0,0,.3); }
#btn-quest .ic { font-size: 22px; }
#btn-quest .n { position: absolute; top: -5px; right: -5px; min-width: 22px; height: 22px; border-radius: 11px; background: #e5483b; color: #fff; font-size: 12px;
  display: none; align-items: center; justify-content: center; padding: 0 5px; }
#btn-quest .n.on { display: flex; }
#btn-quest.due { animation: qBlink 1.2s ease-in-out infinite; }
@keyframes qBlink { 0%, 100% { box-shadow: 0 6px 16px rgba(0,0,0,.3), 0 0 0 0 rgba(255,214,60,.9); } 50% { box-shadow: 0 6px 16px rgba(0,0,0,.3), 0 0 0 10px rgba(255,214,60,0); transform: scale(1.06); } }
@media (prefers-reduced-motion: reduce) { #btn-quest.due { animation: none; outline: 3px solid #fff; } }
#qp { position: fixed; inset: 0; z-index: 78; background: rgba(6,12,26,.5); display: none; align-items: flex-end; justify-content: center; }
#qp.show { display: flex; }
#qp .qc { width: min(520px, 100%); max-height: 86vh; overflow-y: auto; background: #13253f; color: #fff; border-radius: 22px 22px 0 0; padding: 14px 14px calc(16px + var(--sab, 0px)); }
@media (orientation: landscape) { #qp { align-items: center; } #qp .qc { border-radius: 22px; max-height: 92vh; } }
.qh { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; } .qh b { flex: 1; font-size: 18px; font-weight: 900; }
.qh button { height: 36px; padding: 0 14px; border-radius: 18px; background: rgba(255,255,255,.12); color: #fff; font-weight: 900; }
.qr { display: flex; align-items: center; gap: 10px; padding: 9px 10px; border-radius: 14px; background: rgba(255,255,255,.06); margin-top: 6px; }
.qr.done { background: rgba(61,220,132,.14); }
.qr .i { font-size: 24px; flex: none; width: 30px; text-align: center; }
.qr .t { flex: 1; min-width: 0; } .qr .t b { display: block; font-size: 14px; font-weight: 900; } .qr .t small { font-size: 11px; color: #b9c7dc; font-weight: 800; }
.qr .bar { height: 6px; border-radius: 3px; background: rgba(255,255,255,.14); margin-top: 5px; overflow: hidden; } .qr .bar i { display: block; height: 100%; background: #3ddc84; }
.qr button { flex: none; height: 40px; min-width: 76px; padding: 0 12px; border-radius: 14px; font-weight: 900; font-size: 13px; background: #4f7fd6; color: #fff; }
.qr button.get { background: #ffcb05; color: #3a2a00; } .qr button:disabled { background: transparent; color: #3ddc84; }
.qchest { margin-top: 10px; padding: 12px; border-radius: 16px; background: linear-gradient(135deg, #3a2a00, #6b4a00); display: flex; align-items: center; gap: 10px; }
.qchest .i { font-size: 34px; } .qchest .t { flex: 1; font-weight: 900; } .qchest small { display: block; color: #ffe7a3; font-weight: 800; font-size: 12px; }
.qchest button { height: 44px; padding: 0 16px; border-radius: 14px; background: #ffcb05; color: #3a2a00; font-weight: 900; }
.qchest button:disabled { background: rgba(255,255,255,.15); color: #e6d6a8; }
`;

export const Quests = {
  st: load(),
  /** ctx = { lessonDone(), vocabDone(), treeDone(), goLesson(), goVocab(), goTree(), toast, save(), sfx } */
  init(ctx) {
    this.ctx = ctx;
    const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
    const b = document.createElement('button'); b.id = 'btn-quest'; b.className = 'map-only'; b.setAttribute('aria-label', 'Nhiệm vụ hôm nay');
    b.innerHTML = '<span class="ic">📋</span><span class="lbl">Nhiệm vụ</span><span class="n"></span>';
    b.onclick = () => this.open();
    document.body.appendChild(b); this.btn = b;
    const p = document.createElement('div'); p.id = 'qp'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Nhiệm vụ hôm nay');
    p.addEventListener('click', e => { if (e.target === p) this.close(); });
    document.body.appendChild(p); this.panel = p;
    setInterval(() => this.badge(), 2500); setTimeout(() => this.badge(), 1500);
  },
  fresh() { if (this.st.d !== day()) this.st = load(); return this.st; },
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.st)); } catch (e) { /* */ } },
  // ── sự kiện từ game ──
  win() { this.fresh().wins++; this.save(); this.badge(); },
  lead(key) { const s = this.fresh(); if (key && !s.leads.includes(key)) { s.leads.push(key); this.save(); this.badge(); } },
  talk() { this.fresh().talks++; this.save(); this.badge(); },

  list() {
    const s = this.fresh(), c = this.ctx;
    return [
      { id: 'lesson', i: '📚', t: 'Làm bài hôm nay', sub: 'Thưởng ở bài học', have: c.lessonDone() ? 1 : 0, need: 1, go: c.goLesson },
      { id: 'vocab', i: '📖', t: 'Tìm 3 đồ vật ở Nhà Từ Vựng', sub: 'Thưởng trong Nhà Từ Vựng', have: c.vocabDone() ? 1 : 0, need: 1, go: c.goVocab },
      { id: 'tree', i: '🌳', t: 'Hái quả ở 1 Cây Thế Giới', sub: '+KN +DV ngay tại cây', have: c.treeDone() ? 1 : 0, need: 1, go: c.goTree },
      { id: 'wins', i: '⚔️', t: 'Thắng 3 trận hoang dã', sub: 'Thưởng +20 DV', have: Math.min(3, s.wins), need: 3, kn: 0, dv: 20 },
      { id: 'leads', i: '🔄', t: 'Cho 2 Pokémon khác nhau đi cùng', sub: 'Thưởng +15 KN · con mệt thì đổi con khác', have: Math.min(2, s.leads.length), need: 2, kn: 15, dv: 0 },
      { id: 'talks', i: '💬', t: 'Trò chuyện đúng với Pokémon 3 lần', sub: 'Thưởng +15 KN', have: Math.min(3, s.talks), need: 3, kn: 15, dv: 0 },
    ];
  },
  claimable() { const s = this.fresh(); return this.list().filter(q => (q.kn || q.dv) && q.have >= q.need && !s.got[q.id]); },
  allDone() { const s = this.fresh(); return this.list().every(q => q.have >= q.need && (!(q.kn || q.dv) || s.got[q.id])); },
  badge() {
    if (!this.btn || !this.ctx) return;
    const L = this.list(), left = L.filter(q => q.have < q.need).length + (this.ctx.storyDue?.() ? 1 : 0), cl = this.claimable().length, chest = this.allDone() && !this.fresh().chest;
    const n = this.btn.querySelector('.n');
    n.textContent = cl + (chest ? 1 : 0) || left; n.classList.toggle('on', !!(left || cl || chest));
    this.btn.classList.toggle('due', !!(cl || chest || left));
    if (this.panel.classList.contains('show')) this.render();
  },
  open() { this.panel.classList.add('show'); this.render(); },
  close() { this.panel.classList.remove('show'); },
  render() {
    const s = this.fresh(), L = this.list(), all = this.allDone();
    this.panel.innerHTML = `<div class="qc"><div class="qh"><b>📋 Nhiệm vụ hôm nay</b><button data-x>Đóng</button></div>
      ${L.map(q => {
        const ok = q.have >= q.need, reward = q.kn || q.dv, got = s.got[q.id];
        const btn = ok ? (reward && !got ? `<button class="get" data-get="${q.id}">Nhận</button>` : '<button disabled>✓ Xong</button>')
          : q.go ? `<button data-go="${q.id}">Đi ngay</button>` : `<button disabled style="color:#b9c7dc">${q.have}/${q.need}</button>`;
        return `<div class="qr ${ok ? 'done' : ''}"><span class="i">${q.i}</span><div class="t"><b>${q.t}</b><small>${q.sub}</small>
          <div class="bar"><i style="width:${Math.round(q.have / q.need * 100)}%"></i></div></div>${btn}</div>`;
      }).join('')}
      <div class="qchest"><span class="i">${s.chest ? '📭' : '🎁'}</span><div class="t">Rương hằng ngày<small>Xong cả 6 nhiệm vụ: +1 Đá Tiến Hoá +30 DV</small></div>
        <button data-chest ${!all || s.chest ? 'disabled' : ''}>${s.chest ? 'Đã mở' : 'Mở rương'}</button></div></div>`;
    try { this.ctx.storyCard?.(this.panel.querySelector('.qc')); } catch (e) { console.error(e); }   // thẻ 📖 Cốt truyện (3d-story.js)
    this.panel.querySelector('[data-x]').onclick = () => this.close();
    this.panel.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { const q = L.find(x => x.id === b.dataset.go); this.close(); q && q.go && q.go(); });
    this.panel.querySelectorAll('[data-get]').forEach(b => b.onclick = () => {
      const q = L.find(x => x.id === b.dataset.get); if (!q || s.got[q.id]) return;
      s.got[q.id] = true; this.save();
      if (q.kn) add('pkm_global_exp', q.kn); if (q.dv) add('pkm_global_dv', q.dv);
      this.ctx.toast(`🎉 ${q.t}: ${q.kn ? '+' + q.kn + ' KN' : ''}${q.dv ? '+' + q.dv + ' DV' : ''}`);
      this.ctx.sfx?.(); this.ctx.save?.(); this.badge(); this.render();
    });
    const ch = this.panel.querySelector('[data-chest]');
    if (ch) ch.onclick = () => {
      if (!this.allDone() || s.chest) return;
      s.chest = true; this.save();
      add('pkm_evo_stones', 1); add('pkm_global_dv', 30);
      this.ctx.toast('🎁 Mở rương ngày: +1 Đá Tiến Hoá +30 DV!');
      this.ctx.sfx?.(); this.ctx.save?.(); this.badge(); this.render();
    };
  },
};
