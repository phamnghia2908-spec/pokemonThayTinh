/**
 * 3d-ui-shop.js — CỬA HÀNG TRANG PHỤC (mở từ ☰ → Cửa hàng hoặc bước vào nhà Cửa hàng ở quảng trường).
 *
 *  - 8 ô × 6 hạng. Chạm 1 món = MẶC THỬ ngay trên nhân vật (nhân vật xoay tròn để ngắm).
 *  - Mua bằng Danh vọng (DV) — bấm 2 lần để chắc chắn. Mặc / cởi đồ đã có. Bán lại nửa giá.
 *  - NÂNG HẠNG: đã có món thấp hơn cùng ô → mua món cao hơn chỉ trả phần chênh lệch (món cũ được đổi).
 *  - Dưới cùng: tổng chỉ số đang cộng. Đấu với bạn không tính trang phục.
 *  - Dữ liệu dùng chung bản 2D (pkm_owned_ids, pkm_equipped, pkm_global_dv).
 */
import { RANKS, SLOTS, SLOT_BY_ID, STAT_NAMES, SELL_RATE, itemOf, getDV, getOwned, getEquipped, buy, sell, equip, unequip, gearBonus, upgradeOf } from './3d-data-gear.js';
import { Sfx } from './3d-sound.js';
import '../pkm_evolution_data.js';
import '../pkm_level_rules.js';          // window.PKM_RULES: Đá Tiến Hoá (dùng chung với trang 2D)
const RULES = () => window.PKM_RULES;

const CSS = `
#shop-ui { position: fixed; z-index: 70; left: 0; right: 0; bottom: 0; height: 64vh; transform: translateY(105%); transition: transform .28s;
  background: #13253f; color: #fff; border-radius: 22px 22px 0 0; box-shadow: 0 -10px 30px rgba(0,0,0,.35); display: flex; flex-direction: column; }
#shop-ui.show { transform: translateY(0); }
#shop-ui .sh-head { display: flex; align-items: center; gap: 10px; padding: 12px 12px 6px 16px; }
#shop-ui .sh-head h3 { margin: 0; font-size: 17px; font-weight: 900; flex: 1; }
#shop-ui .sh-dv { background: rgba(255,203,5,.16); color: #ffcb05; font-weight: 900; font-size: 14px; padding: 6px 12px; border-radius: 16px; white-space: nowrap; }
#shop-ui .sh-x { width: 38px; height: 38px; border-radius: 50%; background: rgba(255,255,255,.1); color: #fff; font-size: 18px; font-weight: 900; }
#shop-ui .sh-tabs { display: flex; gap: 6px; padding: 0 12px 8px; }
#shop-ui .sh-tab { flex: 1; height: 36px; border-radius: 12px; background: rgba(255,255,255,.08); color: #cfe0f5; font-weight: 900; font-size: 13px; }
#shop-ui .sh-tab.on { background: #fff; color: #10203a; }
#shop-ui .sh-slots { display: flex; gap: 6px; padding: 0 12px 8px; overflow-x: auto; scrollbar-width: none; flex: none; }
#shop-ui .sh-slot { flex: none; height: 40px; padding: 0 10px; border-radius: 20px; background: rgba(255,255,255,.08); color: #fff; font-weight: 800; font-size: 12.5px; display: flex; align-items: center; gap: 5px; position: relative; }
#shop-ui .sh-slot.on { background: #ffcb05; color: #3a2a00; }
#shop-ui .sh-slot i { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
#shop-ui .sh-list { flex: 1; overflow-y: auto; padding: 2px 12px 8px; display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; align-content: start; }
#shop-ui .sh-it { background: rgba(255,255,255,.06); border-radius: 16px; padding: 10px; display: flex; flex-direction: column; gap: 6px; border: 2px solid transparent; text-align: left; color: #fff; font-family: inherit; }
#shop-ui .sh-it.try { border-color: #7fdcff; background: rgba(127,220,255,.1); }
#shop-ui .sh-it.worn { border-color: #2fd07a; }
#shop-ui .sh-top { display: flex; align-items: center; gap: 8px; }
#shop-ui .sh-sw { width: 40px; height: 40px; border-radius: 12px; display: flex; align-items: center; justify-content: center; font-size: 21px; flex: none; box-shadow: inset 0 -4px 0 rgba(0,0,0,.25); }
#shop-ui .sh-sw.rainbow { background: linear-gradient(135deg,#ff5f5f,#ffcb05,#3fd47a,#4fa8ff,#b56cff) !important; }
#shop-ui .sh-nm { font-weight: 900; font-size: 13.5px; line-height: 1.15; }
#shop-ui .sh-bn { font-size: 11.5px; font-weight: 800; color: #9fe6b8; }
#shop-ui .sh-st { font-size: 11px; font-weight: 800; color: #b9c7dc; }
#shop-ui .sh-btn { height: 36px; border-radius: 11px; background: #ffcb05; color: #3a2a00; font-weight: 900; font-size: 13px; width: 100%; }
#shop-ui .sh-btn.sec { background: rgba(255,255,255,.12); color: #fff; }
#shop-ui .sh-btn.ok { background: #2fd07a; color: #04321a; }
#shop-ui .sh-btn.warn { background: #ff7a45; color: #fff; }
#shop-ui .sh-btn:disabled { background: rgba(255,255,255,.08); color: #8899b0; }
#shop-ui .sh-row2 { display: flex; gap: 6px; }
#shop-ui .sh-sum { flex: none; padding: 8px 14px calc(10px + var(--sab, 0px)); border-top: 1px solid rgba(255,255,255,.08); font-size: 12px; font-weight: 800; color: #cfe0f5; }
#shop-ui .sh-sum b { color: #9fe6b8; }
#shop-ui .sh-sum small { display: block; color: #8ea2bd; font-weight: 700; margin-top: 2px; }
#shop-ui .sh-empty { grid-column: 1/-1; text-align: center; color: #b9c7dc; font-weight: 800; padding: 24px 8px; }
body.shop-open .map-only:not(#shop-ui) { visibility: hidden; }
@media (orientation: landscape) and (max-height: 520px) {
  #shop-ui { left: auto; top: 0; height: auto; width: min(430px, 54vw); border-radius: 22px 0 0 22px; transform: translateX(105%); }
  #shop-ui.show { transform: translateX(0); }
}`;

const pct = v => `+${Math.round(v * 100)}%`;

export const Shop = {
  /** ctx = { preview(eq), commit(), camera(on), toast(msg) } */
  init(ctx) {
    this.ctx = ctx;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    this.el = document.createElement('div'); this.el.id = 'shop-ui'; this.el.className = 'map-only';
    this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-label', 'Cửa hàng trang phục');
    document.body.appendChild(this.el);
    this.tab = 'shop'; this.slot = 'helmet'; this.trying = null; this.confirm = null;
  },
  get isOpen() { return this.el.classList.contains('show'); },
  open() {
    this.trying = null; this.confirm = null;
    document.body.classList.add('shop-open');
    this.ctx.camera(true);
    this.render();
    requestAnimationFrame(() => this.el.classList.add('show'));
    Sfx.select && Sfx.select();
  },
  close() {
    this.el.classList.remove('show');
    document.body.classList.remove('shop-open');
    this.trying = null;
    this.ctx.preview(getEquipped());
    this.ctx.commit();
    this.ctx.camera(false);
  },
  /** Bộ đồ đang hiện trên người (đồ đã mặc + món đang thử) */
  shown() {
    const eq = { ...getEquipped() };
    if (this.trying) { const it = itemOf(this.trying); if (it) eq[it.slot.id] = it.id; }
    return eq;
  },
  render() {
    const dv = getDV(), owned = getOwned(), eq = getEquipped();
    const slotTabs = SLOTS.map(s => {
      const w = itemOf(eq[s.id]);
      return `<button class="sh-slot ${s.id === this.slot ? 'on' : ''}" data-slot="${s.id}">${s.icon} ${s.name}${w ? `<i style="background:${w.rank.color}"></i>` : ''}</button>`;
    }).join('');
    let list;
    if (this.tab === 'items') {
      list = this.stoneCard(dv);
    } else if (this.tab === 'shop') {
      list = RANKS.map(r => this.card(itemOf(`${this.slot}_${r.id}`), dv, owned, eq)).join('');
    } else {
      const mine = owned.map(itemOf).filter(Boolean).sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot) || a.rank.i - b.rank.i);
      list = mine.length ? mine.map(it => this.card(it, dv, owned, eq, true)).join('') : '<div class="sh-empty">Bạn chưa có món nào. Sang "Cửa hàng" để mặc thử và mua nhé!</div>';
    }
    const b = gearBonus(eq);
    const sum = Object.entries(b).filter(([, v]) => v > 0).map(([k, v]) => `${STAT_NAMES[k]} <b>${pct(v)}</b>`).join(' · ') || 'Chưa mặc gì';
    this.el.innerHTML = `
      <div class="sh-head"><h3>🛍️ Cửa hàng</h3><span class="sh-dv">🪙 ${dv.toLocaleString('vi-VN')} DV</span><button class="sh-x" aria-label="Đóng">✕</button></div>
      <div class="sh-tabs"><button class="sh-tab ${this.tab === 'shop' ? 'on' : ''}" data-tab="shop">Cửa hàng</button><button class="sh-tab ${this.tab === 'items' ? 'on' : ''}" data-tab="items">💎 Vật phẩm</button><button class="sh-tab ${this.tab === 'mine' ? 'on' : ''}" data-tab="mine">Đồ của tôi (${owned.filter(itemOf).length})</button></div>
      ${this.tab === 'shop' ? `<div class="sh-slots">${slotTabs}</div>` : ''}
      <div class="sh-list">${list}</div>
      <div class="sh-sum">Đang cộng: ${sum}<small>Chạm vào món đồ để mặc thử. Trang phục có tác dụng khi đánh quái và ở nhà thi đấu; đấu với bạn không tính.</small></div>`;
    this.bind();
    this.ctx.preview(this.shown());
  },
  /** Thẻ Đá Tiến Hoá (tab Vật phẩm) */
  stoneCard(dv) {
    const R = RULES(); if (!R) return '<div class="sh-empty">Thiếu file pkm_level_rules.js</div>';
    const price = R.STONE_PRICE, n = R.stones(), c = this.confirm === 'stone';
    const btn = dv >= price
      ? `<button class="sh-btn ${c ? 'warn' : ''}" data-act="stone">${c ? `Chắc chắn? −${price} DV` : `Mua · ${price} DV`}</button>`
      : `<button class="sh-btn" disabled>${price} DV · thiếu ${price - dv}</button>`;
    return `<div class="sh-it" style="grid-column:1/-1">
      <div class="sh-top"><span class="sh-sw" style="background:linear-gradient(135deg,#7f5cff,#d36bff,#7fe3ff)">💎</span>
        <div><div class="sh-nm">Đá Tiến Hoá · Evolution Stone</div><div class="sh-bn">Đang có: ${n} viên</div>
        <div class="sh-st">Dùng cho Pokémon cần đá hoặc độ thân thiết để tiến hoá (Pikachu, Eevee, Vulpix…). Đá tự hoá thành loại hợp với Pokémon. Eevee được chọn dạng tiến hoá. Dùng trong Túi Pokémon → Tiến hoá.</div></div></div>
      ${btn}</div>`;
  },
  card(it, dv, owned, eq, mineTab = false) {
    const has = owned.includes(it.id), worn = eq[it.slot.id] === it.id, trying = this.trying === it.id;
    const c = this.confirm;
    let btns;
    if (has) {
      btns = `<div class="sh-row2">${worn ? `<button class="sh-btn sec" data-act="off" data-id="${it.id}">Cởi ra</button>` : `<button class="sh-btn ok" data-act="wear" data-id="${it.id}">Mặc</button>`}
        ${mineTab ? `<button class="sh-btn ${c === 'sell:' + it.id ? 'warn' : 'sec'}" data-act="sell" data-id="${it.id}">${c === 'sell:' + it.id ? `Bán? +${Math.floor(it.price * SELL_RATE)}` : 'Bán'}</button>` : ''}</div>`;
    } else {
      const up = upgradeOf(it.id), cost = up ? up.cost : it.price, f = n => n.toLocaleString('vi-VN');
      const upTxt = up ? `<div class="sh-st">⬆️ Nâng từ ${up.from.rank.name}: chỉ trả ${f(cost)} DV</div>` : '';
      if (dv >= cost) btns = upTxt + `<button class="sh-btn ${c === 'buy:' + it.id ? 'warn' : ''}" data-act="buy" data-id="${it.id}">${c === 'buy:' + it.id ? `Chắc chắn? −${f(cost)} DV` : `${up ? 'Nâng hạng' : 'Mua'} · ${f(cost)} DV`}</button>`;
      else btns = upTxt + `<button class="sh-btn" disabled>${f(cost)} DV · thiếu ${f(cost - dv)}</button>`;
    }
    const state = worn ? '✔ Đang mặc' : has ? 'Đã có' : trying ? '👀 Đang mặc thử' : '';
    return `<div class="sh-it ${trying ? 'try' : ''} ${worn ? 'worn' : ''}" data-try="${it.id}" role="button" tabindex="0">
      <div class="sh-top"><span class="sh-sw ${it.rank.rainbow ? 'rainbow' : ''}" style="background:${it.rank.color}">${it.slot.icon}</span>
        <div><div class="sh-nm">${it.name}</div><div class="sh-bn">${it.slot.label} ${pct(it.bonus)}</div>${state ? `<div class="sh-st">${state}</div>` : ''}</div></div>
      ${btns}</div>`;
  },
  bind() {
    const E = this.el;
    E.querySelector('.sh-x').onclick = () => this.close();
    E.querySelectorAll('.sh-tab').forEach(b => b.onclick = () => { this.tab = b.dataset.tab; this.confirm = null; this.render(); });
    E.querySelectorAll('.sh-slot').forEach(b => b.onclick = () => { this.slot = b.dataset.slot; this.trying = null; this.confirm = null; this.render(); });
    E.querySelectorAll('.sh-it').forEach(card => card.onclick = ev => {
      if (ev.target.closest('button')) return;
      const id = card.dataset.try;
      this.trying = this.trying === id ? null : id; this.confirm = null;
      Sfx.select && Sfx.select();
      this.render();
    });
    E.querySelectorAll('[data-act]').forEach(b => b.onclick = ev => {
      ev.stopPropagation();
      const id = b.dataset.id, act = b.dataset.act, it = itemOf(id);
      if (act === 'stone') {
        if (this.confirm !== 'stone') { this.confirm = 'stone'; this.render(); clearTimeout(this._cT); this._cT = setTimeout(() => { if (this.confirm === 'stone') { this.confirm = null; this.isOpen && this.render(); } }, 4000); return; }
        const r = RULES().buyStone(1); this.confirm = null;
        this.ctx.toast(r.msg); if (r.ok) Sfx.win && Sfx.win();
        this.render(); return;
      }
      if (act === 'buy') {
        if (this.confirm !== 'buy:' + id) { this.confirm = 'buy:' + id; this.trying = id; this.render(); clearTimeout(this._cT); this._cT = setTimeout(() => { if (this.confirm === 'buy:' + id) { this.confirm = null; this.isOpen && this.render(); } }, 4000); return; }
        const r = buy(id);
        if (!r.ok) { this.ctx.toast(r.reason); this.confirm = null; this.render(); return; }
        equip(id); this.trying = null; this.confirm = null;
        Sfx.win && Sfx.win();
        this.ctx.toast(r.up ? `⬆️ Đã nâng ${r.up.from.name} lên ${it.name}! ${it.slot.label} ${pct(it.bonus)}` : `🎉 Đã mua và mặc ${it.name}! ${it.slot.label} ${pct(it.bonus)}`);
        this.ctx.commit(true);
      } else if (act === 'wear') { equip(id); this.trying = null; this.ctx.commit(); Sfx.select && Sfx.select(); }
      else if (act === 'off') { unequip(it.slot.id); this.ctx.commit(); }
      else if (act === 'sell') {
        if (this.confirm !== 'sell:' + id) { this.confirm = 'sell:' + id; this.render(); return; }
        const r = sell(id); this.confirm = null;
        if (r.ok) { this.ctx.toast(`Đã bán ${it.name}: +${r.back} DV`); this.ctx.commit(); }
      }
      this.render();
    });
  },
};
export { SLOT_BY_ID };
