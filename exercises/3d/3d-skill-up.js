/**
 * 3d-skill-up.js — NÂNG CẤP CHIÊU + ĐỔI ĐIỂM (chốt 02/12/2026).
 *
 *  Nâng chiêu:
 *   - Chỉ chiêu RIÊNG CỦA HỆ (nhẹ / vừa / nặng / MEGA của 18 hệ) nâng được. 5 chiêu chung (Lao Húc, Cầu Năng Lượng…) không nâng.
 *   - Mỗi chiêu 10 cấp. Dùng KN CHUNG của người chơi (pkm_global_exp). Lên cấp N tốn N × 10 KN (cấp 2: 20 … cấp 10: 100; tổng 540).
 *   - Mỗi cấp mạnh thêm 5% sát thương (cấp 10: +45%). Cấp 4 / 7 / 10 hiệu ứng chiêu to và rực hơn.
 *   - Có tác dụng: đánh hoang dã, đánh bài, Trùm, Đội Hoả Tiễn, Hội quán. KHÔNG tác dụng khi đấu với bạn (PvP) và đánh cùng nhóm
 *     → công bằng cho bạn mới chơi, không phải sửa server.js.
 *   - Cấp áp cho MỌI Pokémon dùng chiêu đó (nâng "Tàn Lửa" thì con hệ Lửa nào cũng mạnh hơn).
 *  Đổi điểm: DV → KN và KN → DV đều được 80% (đổi 100 DV được 80 KN; đổi qua đổi lại thì hao, không "nhân tiền" được).
 *  Lưu: localStorage t3d_skill_lv = { '<id chiêu>': cấp }  (đồng bộ Firebase qua pkm_sync_progress.js)
 */
import { TIER_LABEL } from './3d-data-skills.js';
import { loadTypeSkills, typeColors } from './3d-skill.js';

export const MAX_LV = 10, STEP = 0.05, RATE = 0.8;
const KEY = 't3d_skill_lv';
const J = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const num = k => parseInt(localStorage.getItem(k) || '0', 10) || 0;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isTypeSkill = id => /_(light|medium|heavy|mega)$/.test(id || '');
/** 10/12: chiêu cây tr_<hệ>_<ô>_<hạng> dùng chung cấp với chiêu hạng đó của hệ (vd tr_fire_ball_light → fire_light) */
const upId = id => { const m = /^tr_([a-z]+)_[a-z]+_(light|medium|heavy|mega)$/.exec(id || ''); return m ? `${m[1]}_${m[2]}` : id; };

export const skillLv = id => isTypeSkill(id) ? Math.max(1, Math.min(MAX_LV, J(KEY, {})[upId(id)] || 1)) : 1;
/** 03/12: cấp chiêu tối đa con Pokémon dùng được = 1 + cấp Pokémon ÷ 10 (Lv.15 → cấp 2 · Lv.90+ → cấp 10) */
export const skillCapFor = pkLv => Math.max(1, Math.min(MAX_LV, 1 + Math.floor((pkLv || 1) / 10)));
/** cấp chiêu thật sự dùng trong trận (pkLv = cấp con đang đánh; không truyền = không giới hạn) */
export const skillLvFor = (id, pkLv) => pkLv ? Math.min(skillLv(id), skillCapFor(pkLv)) : skillLv(id);
/** hệ số sát thương theo cấp chiêu (chiêu chung = 1) */
export const skillDmg = (id, pkLv) => 1 + (skillLvFor(id, pkLv) - 1) * STEP;
/** hệ số độ to hiệu ứng: cấp 4 ×1.15 · cấp 7 ×1.3 · cấp 10 ×1.5 */
export const skillVis = (id, pkLv) => { const l = skillLvFor(id, pkLv); return l >= 10 ? 1.5 : l >= 7 ? 1.3 : l >= 4 ? 1.15 : 1; };
export const costTo = lv => lv * 10;

const TYPES = ['normal', 'fire', 'water', 'grass', 'electric', 'ice', 'fighting', 'poison', 'ground', 'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy'];
const TYPE_VI = { normal: 'Thường', fire: 'Lửa', water: 'Nước', grass: 'Cỏ', electric: 'Điện', ice: 'Băng', fighting: 'Giác đấu', poison: 'Độc', ground: 'Đất', flying: 'Bay', psychic: 'Siêu linh', bug: 'Bọ', rock: 'Đá', ghost: 'Ma', dragon: 'Rồng', dark: 'Bóng tối', steel: 'Thép', fairy: 'Tiên' };

const CSS = `
#su-panel { position: fixed; inset: 0; z-index: 80; background: rgba(6,12,26,.55); display: none; align-items: flex-end; justify-content: center; }
#su-panel.show { display: flex; }
#su-panel .su-card { width: min(560px, 100%); max-height: 88vh; overflow-y: auto; background: #13253f; color: #fff; border-radius: 22px 22px 0 0; padding: 14px 14px calc(16px + var(--sab, 0px)); box-shadow: 0 -10px 30px rgba(0,0,0,.35); }
@media (orientation: landscape) { #su-panel { align-items: center; } #su-panel .su-card { border-radius: 22px; max-height: 92vh; } }
.su-h { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.su-h b { font-size: 18px; font-weight: 900; flex: 1; }
.su-h button { height: 36px; padding: 0 14px; border-radius: 18px; background: rgba(255,255,255,.12); color: #fff; font-weight: 900; }
.su-bal { display: flex; gap: 8px; margin-bottom: 10px; }
.su-bal div { flex: 1; background: rgba(255,255,255,.07); border-radius: 14px; padding: 8px 10px; font-size: 12px; font-weight: 800; color: #b9c7dc; }
.su-bal div b { display: block; font-size: 20px; color: #fff; }
.su-sec { font-size: 13px; font-weight: 900; color: #ffe48a; margin: 12px 0 6px; }
.su-types { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 4px; scrollbar-width: none; }
.su-types button { flex: none; height: 32px; padding: 0 12px; border-radius: 16px; background: rgba(255,255,255,.1); color: #dfe8f7; font-weight: 800; font-size: 12px; }
.su-types button.on { background: var(--tc, #fff); color: #10203a; }
.su-row { display: flex; align-items: center; gap: 10px; background: rgba(255,255,255,.06); border-radius: 14px; padding: 8px 10px; margin-top: 6px; }
.su-row .nm { flex: 1; min-width: 0; }
.su-row .nm b { display: block; font-size: 15px; font-weight: 900; }
.su-row .nm small { color: #b9c7dc; font-size: 11px; font-weight: 800; }
.su-row .lv { font-size: 12px; font-weight: 900; color: #ffe48a; white-space: nowrap; text-align: right; }
.su-pips { display: flex; gap: 2px; margin-top: 4px; }
.su-pips i { width: 9px; height: 5px; border-radius: 2px; background: rgba(255,255,255,.18); }
.su-pips i.on { background: #ffd23d; }
.su-row button { flex: none; height: 40px; padding: 0 12px; border-radius: 14px; background: #ffcb05; color: #3a2a00; font-weight: 900; font-size: 13px; }
.su-row button:disabled { background: rgba(255,255,255,.14); color: #8ea2bd; }
.su-ex { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.su-ex input { width: 110px; height: 40px; border-radius: 12px; border: 0; padding: 0 10px; font-size: 16px; font-weight: 900; color: #10203a; }
.su-ex button { height: 40px; padding: 0 12px; border-radius: 12px; background: #4f7fd6; color: #fff; font-weight: 900; font-size: 13px; }
.su-note { font-size: 12px; color: #b9c7dc; font-weight: 700; line-height: 1.45; margin-top: 6px; }
`;

export const SkillUp = {
  /** ctx = { toast, leadTypes(): string[], save() } */
  init(ctx) {
    this.ctx = ctx;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    this.el = document.createElement('div'); this.el.id = 'su-panel'; this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-label', 'Nâng chiêu và đổi điểm');
    document.body.appendChild(this.el);
    this.el.addEventListener('click', e => { if (e.target === this.el) this.close(); });
  },
  async open(type) {
    const lt = this.ctx.leadTypes() || [];
    this.type = type || this.type || lt[0] || 'normal';
    this.el.classList.add('show');
    await this.render();
  },
  close() { this.el.classList.remove('show'); },
  isOpen() { return this.el.classList.contains('show'); },
  async render() {
    const lt = this.ctx.leadTypes() || [], skills = await loadTypeSkills(this.type), lv = J(KEY, {});
    const kn = num('pkm_global_exp'), dv = num('pkm_global_dv');
    const order = [...lt, ...TYPES.filter(t => !lt.includes(t))];
    const col = t => '#' + typeColors(t)[0].getHexString();
    this.el.innerHTML = `<div class="su-card">
      <div class="su-h"><b>⚔️ Nâng chiêu & đổi điểm</b><button data-x>Đóng</button></div>
      ${(() => { const pl = window.__t3d?.leadData?.lv || 1; return `<div style="font-size:12px;font-weight:800;color:#ffe28a;margin:2px 0 6px">🔒 Con đang đi cùng Lv.${pl} dùng được chiêu tối đa <b>cấp ${skillCapFor(pl)}</b> (cứ 10 cấp Pokémon mở thêm 1 cấp chiêu)</div>`; })()}
      <div class="su-bal"><div>Kinh nghiệm<b>${kn} KN</b></div><div>Điểm DV<b>${dv} DV</b></div></div>
      <div class="su-sec">Chiêu riêng của hệ · mỗi chiêu 10 cấp, mỗi cấp +${STEP * 100}% sức mạnh</div>
      <div class="su-types">${order.map(t => `<button data-t="${t}" class="${t === this.type ? 'on' : ''}" style="--tc:${col(t)}">${lt.includes(t) ? '★ ' : ''}${TYPE_VI[t] || t}</button>`).join('')}</div>
      ${skills.filter(k => isTypeSkill(k.id)).map(k => {
        const l = Math.max(1, Math.min(MAX_LV, lv[k.id] || 1)), c = costTo(l + 1), max = l >= MAX_LV;
        return `<div class="su-row"><div class="nm"><b>${esc(k.name || k.id)}</b><small>${esc(k.vi || '')} · hạng ${TIER_LABEL[k.tier] || 'nhẹ'} · +${Math.round((l - 1) * STEP * 100)}% sức mạnh</small>
          <div class="su-pips">${Array.from({ length: MAX_LV }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div></div>
          <div class="lv">Cấp ${l}/${MAX_LV}</div>
          <button data-up="${k.id}" ${max || kn < c ? 'disabled' : ''}>${max ? 'Tối đa' : `Nâng · ${c} KN`}</button></div>`;
      }).join('') || '<div class="su-note">Hệ này chưa có chiêu riêng.</div>'}
      <div class="su-note">★ là hệ của Pokémon đang đi cùng. Cấp chiêu dùng cho mọi Pokémon có chiêu đó; có tác dụng khi đánh hoang dã, đánh bài, Trùm, Đội Hoả Tiễn, Hội quán (đấu với bạn thì giữ sức mạnh gốc cho công bằng). 5 chiêu chung không nâng được.</div>
      <div class="su-sec">Đổi điểm · mỗi lần đổi được ${Math.round(RATE * 100)}%</div>
      <div class="su-ex"><input type="number" min="1" inputmode="numeric" value="${this.amt || 50}" aria-label="Số điểm muốn đổi">
        <button data-ex="dv2kn">DV → KN</button><button data-ex="kn2dv">KN → DV</button></div>
      <div class="su-note" data-prev></div>
    </div>`;
    const inp = this.el.querySelector('input'), prev = this.el.querySelector('[data-prev]');
    const show = () => { const a = Math.max(0, parseInt(inp.value, 10) || 0); this.amt = a; prev.textContent = `Đổi ${a} DV → được ${Math.floor(a * RATE)} KN · Đổi ${a} KN → được ${Math.floor(a * RATE)} DV`; };
    inp.oninput = show; show();
    this.el.querySelector('[data-x]').onclick = () => this.close();
    this.el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { this.type = b.dataset.t; this.render(); });
    this.el.querySelectorAll('[data-up]').forEach(b => b.onclick = () => this.up(b.dataset.up));
    this.el.querySelectorAll('[data-ex]').forEach(b => b.onclick = () => this.exchange(b.dataset.ex, Math.max(0, parseInt(inp.value, 10) || 0)));
  },
  up(id) {
    const lv = J(KEY, {}), l = Math.max(1, lv[id] || 1);
    if (l >= MAX_LV) return;
    const c = costTo(l + 1), kn = num('pkm_global_exp');
    if (kn < c) { this.ctx.toast(`Chưa đủ KN — cần ${c} KN`); return; }
    localStorage.setItem('pkm_global_exp', String(kn - c));
    lv[id] = l + 1; localStorage.setItem(KEY, JSON.stringify(lv));
    this.ctx.toast(`⚔️ Nâng chiêu lên cấp ${l + 1}! (+${Math.round(l * STEP * 100)}% sức mạnh)${[4, 7, 10].includes(l + 1) ? ' · hiệu ứng chiêu to hơn!' : ''}`);
    this.ctx.save?.();
    this.render();
  },
  exchange(dir, a) {
    if (!a) return;
    const from = dir === 'dv2kn' ? 'pkm_global_dv' : 'pkm_global_exp', to = dir === 'dv2kn' ? 'pkm_global_exp' : 'pkm_global_dv';
    const have = num(from);
    if (have < a) { this.ctx.toast(`Không đủ ${dir === 'dv2kn' ? 'DV' : 'KN'} — bạn có ${have}`); return; }
    const got = Math.floor(a * RATE);
    if (got <= 0) { this.ctx.toast('Đổi ít nhất 2 điểm nhé'); return; }
    localStorage.setItem(from, String(have - a));
    localStorage.setItem(to, String(num(to) + got));
    this.ctx.toast(dir === 'dv2kn' ? `🔁 Đã đổi ${a} DV → ${got} KN` : `🔁 Đã đổi ${a} KN → ${got} DV`);
    this.ctx.save?.();
    this.render();
  },
};
