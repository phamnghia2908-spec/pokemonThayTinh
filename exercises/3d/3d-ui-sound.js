/**
 * 3d-ui-sound.js — CÀI ĐẶT ÂM THANH (dùng chung cho ☰ → Âm thanh và nút 🔊 ngoài màn hình).
 *
 *  3 nhóm, mỗi nhóm Bật/Tắt + thanh kéo to nhỏ:
 *   🔊 Âm thanh trò chơi — tiếng chiêu, tiếng nút, hiệu ứng (tắt cái này thì tiếng môi trường cũng tắt)
 *   🍃 Tiếng môi trường  — gió, sóng, mưa, chim, dế…
 *   🗣️ Giọng đọc tiếng Anh — đọc hoạt động, từ vựng, nhiệm vụ "Find…" (RIÊNG, tắt âm thanh game không ảnh hưởng)
 */
import { Sfx } from './3d-sound.js';
import { Ambient } from './3d-world-ambient.js';

const clamp = v => Math.max(0, Math.min(1, +v || 0));
export const Speech = {
  on() { return localStorage.getItem('t3d_say_on') !== '0'; },
  setOn(b) { localStorage.setItem('t3d_say_on', b ? '1' : '0'); if (!b) { try { speechSynthesis.cancel(); } catch (e) { /* */ } } },
  vol() { const v = parseFloat(localStorage.getItem('t3d_say_vol')); return isNaN(v) ? 1 : clamp(v); },
  setVol(v) { localStorage.setItem('t3d_say_vol', String(clamp(v))); },
};

const CSS = `
.snd-row { margin: 8px 0 12px; }
.snd-row .snd-top { display: flex; align-items: center; gap: 8px; font-weight: 800; font-size: 14px; }
.snd-row .snd-top small { font-weight: 700; color: #9fb0c8; font-size: 11.5px; }
.snd-row .snd-top .sp { flex: 1; }
.snd-tg { min-width: 58px; height: 32px; border-radius: 16px; font-weight: 900; font-size: 13px; background: rgba(255,255,255,.12); color: #fff; }
.snd-tg.on { background: #2fd07a; color: #04321a; }
.snd-rg { width: 100%; margin-top: 6px; accent-color: #ffcb05; height: 26px; }
.snd-rg:disabled { opacity: .35; }
.snd-note { font-size: 11.5px; color: #9fb0c8; font-weight: 700; }
#snd-pop { position: fixed; z-index: 60; right: calc(10px + var(--sar, 0px)); top: calc(250px + var(--sat, 0px)); width: min(320px, calc(100% - 20px));
  background: rgba(16,32,58,.97); color: #fff; border-radius: 18px; padding: 12px 14px 6px; box-shadow: 0 12px 30px rgba(0,0,0,.4); display: none; overflow-y: auto; overscroll-behavior: contain; }
#snd-pop.show { display: block; }
#snd-pop h4 { margin: 0 0 4px; font-size: 15px; display: flex; align-items: center; }
#snd-pop h4 button { margin-left: auto; width: 32px; height: 32px; border-radius: 50%; background: rgba(255,255,255,.12); color: #fff; font-weight: 900; }
`;
let styled = false;

export const SoundUI = {
  /** ctx = { tier: () => Perf.tier, onChange() } */
  init(ctx) {
    this.ctx = ctx;
    if (!styled) { const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); styled = true; }
  },
  html() {
    const game = !Sfx.muted, amb = Ambient.isOn(this.ctx?.tier?.()), say = Speech.on();
    const row = (k, icon, label, sub, on, v, dis = false) => `
      <div class="snd-row"><div class="snd-top"><span>${icon} ${label}<br><small>${sub}</small></span><span class="sp"></span>
        <button class="snd-tg ${on ? 'on' : ''}" data-k="${k}" aria-pressed="${on}">${on ? 'Bật' : 'Tắt'}</button></div>
        <input class="snd-rg" type="range" min="0" max="100" step="5" value="${Math.round(v * 100)}" data-k="${k}" aria-label="Âm lượng ${label}" ${!on || dis ? 'disabled' : ''}></div>`;
    return row('game', '🔊', 'Âm thanh trò chơi', 'tiếng chiêu, tiếng nút, hiệu ứng', game, Sfx.volume) +
      row('amb', '🍃', 'Tiếng môi trường', 'gió, sóng, mưa, chim, dế' + (game ? '' : ' — đang tắt theo âm thanh game'), amb, Ambient.vol(), !game) +
      row('say', '🗣️', 'Giọng đọc tiếng Anh', 'đọc hoạt động, từ vựng, nhiệm vụ', say, Speech.vol()) +
      `<div class="snd-note">Tắt âm thanh trò chơi vẫn nghe được giọng đọc tiếng Anh.</div>`;
  },
  /** gắn sự kiện cho các nút/thanh trong root; rerender() vẽ lại khi bật/tắt */
  bind(root, rerender) {
    root.querySelectorAll('.snd-tg').forEach(b => b.onclick = () => {
      const k = b.dataset.k, on = !b.classList.contains('on');
      if (k === 'game') { Sfx.setMuted(!on); if (on) Sfx.select(); }
      if (k === 'amb') Ambient.set(on);
      if (k === 'say') Speech.setOn(on);
      this.ctx?.onChange && this.ctx.onChange();
      rerender();
    });
    root.querySelectorAll('.snd-rg').forEach(r => {
      r.oninput = () => {
        const v = r.value / 100, k = r.dataset.k;
        if (k === 'game') Sfx.setVolume(v);
        if (k === 'amb') Ambient.setVol(v);
        if (k === 'say') Speech.setVol(v);
      };
      r.onchange = () => {                       // thả tay: phát thử để nghe độ to
        const k = r.dataset.k;
        if (k === 'game') Sfx.select();
        if (k === 'say') import('./3d-ui-actions.js').then(m => m.speakEn('Hello!'));
      };
    });
  },

  // ───── bảng nổi khi bấm nút 🔊 ngoài màn hình ─────
  togglePop(force) {
    if (!this.pop) {
      this.pop = document.createElement('div'); this.pop.id = 'snd-pop'; this.pop.className = 'map-only';
      this.pop.setAttribute('role', 'dialog'); this.pop.setAttribute('aria-label', 'Âm thanh');
      document.body.appendChild(this.pop);
      window.addEventListener('t3d-resize', () => { if (this.pop.classList.contains('show')) this.place(); });
    }
    const show = force ?? !this.pop.classList.contains('show');
    if (show) this.renderPop();
    this.pop.classList.toggle('show', show);
    if (show) this.place();
  },
  /** đặt bảng ngay dưới nút 🔊; màn ngang thấp thì đặt sang trái cột nút */
  place() {
    const b = document.getElementById('btn-snd'), st = this.pop.style;
    if (!b) return;
    const r = b.getBoundingClientRect(), H = innerHeight, W = innerWidth;
    const below = H - r.bottom - 18;
    if (below >= 300) {
      st.top = (r.bottom + 8) + 'px'; st.right = Math.max(10, W - r.right) + 'px'; st.maxHeight = below + 'px';
    } else {
      st.top = Math.max(10, r.top) + 'px'; st.right = (W - r.left + 8) + 'px'; st.maxHeight = (H - Math.max(10, r.top) - 10) + 'px';
    }
  },
  renderPop() {
    this.pop.innerHTML = `<h4>🔊 Âm thanh <button aria-label="Đóng">✕</button></h4>` + this.html();
    this.pop.querySelector('h4 button').onclick = () => this.togglePop(false);
    this.bind(this.pop, () => this.renderPop());
  },
};
