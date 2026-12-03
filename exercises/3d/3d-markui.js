/**
 * 3d-markui.js — 🎨 TỦ CHIÊU: chọn dấu ấn chiêu cho 1 Pokémon (màu · hoạ tiết · vệt lao · vòng ấn trận) + xem thử ngay.
 *  Mở từ bảng chi tiết Pokémon (3d-social.js). Lưu vào pk.mark trong pkm_inventory.
 */
import { PALETTES, PATTERNS, TRAILS, SIGILS, UNLOCK, markOf, canUse, PAT_DRAW } from './3d-mark.js';

const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const IMG = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
const TYPE_COL = { normal: ['#f2efe0', '#c9c2a6'], fire: ['#ff8a2a', '#ffd25a'], water: ['#3fa4ff', '#9fe0ff'], electric: ['#ffd60a', '#fff3a0'], grass: ['#5fd35a', '#c8ff8a'],
  ice: ['#8fe8ff', '#e8fbff'], fighting: ['#e0503a', '#ffb08a'], poison: ['#b35ae6', '#e6a6ff'], ground: ['#d9a54a', '#f2d68a'], flying: ['#9ab6ff', '#e0e8ff'],
  psychic: ['#ff5aa8', '#ffb3d9'], bug: ['#a8c83a', '#e0f28a'], rock: ['#c9a85a', '#efd9a0'], ghost: ['#7a5ae6', '#c4b0ff'], dragon: ['#6a5aff', '#b0a6ff'],
  dark: ['#7a5a4a', '#c9a68a'], steel: ['#a8b8c8', '#e8f0f8'], fairy: ['#ff9ad6', '#ffd6ef'] };
const CSS = `
#mk { position: fixed; inset: 0; z-index: 88; display: none; align-items: flex-end; justify-content: center; background: rgba(6,12,26,.6); }
#mk.show { display: flex; }
#mk .c { width: min(560px, 100%); max-height: 92vh; overflow-y: auto; background: #13253f; color: #fff; border-radius: 22px 22px 0 0; padding: 12px 14px calc(14px + var(--sab, 0px)); }
@media (orientation: landscape) { #mk { align-items: center; } #mk .c { border-radius: 22px; } }
#mk .h { display: flex; align-items: center; gap: 8px; } #mk .h b { flex: 1; font-size: 16px; font-weight: 900; } #mk .h button { height: 36px; padding: 0 14px; border-radius: 18px; background: rgba(255,255,255,.12); color: #fff; font-weight: 900; }
#mk .pv { position: relative; height: 150px; border-radius: 16px; background: radial-gradient(circle at 50% 70%, #24406e, #0d1a30); margin: 8px 0; overflow: hidden; }
#mk .pv canvas { position: absolute; inset: 0; width: 100%; height: 100%; } #mk .pv img { position: absolute; left: 50%; bottom: 14px; width: 84px; height: 84px; margin-left: -42px; image-rendering: pixelated; }
#mk .sec { margin-top: 10px; font-size: 13px; font-weight: 900; color: #b9c7dc; } #mk .sec small { color: #ffe28a; }
#mk .ch { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
#mk .ch button { min-height: 38px; padding: 4px 10px; border-radius: 12px; background: rgba(255,255,255,.08); color: #fff; font-weight: 800; font-size: 13px; border: 2px solid transparent; display: flex; align-items: center; gap: 6px; }
#mk .ch button.on { border-color: #ffcb05; background: rgba(255,203,5,.15); } #mk .ch button:disabled { opacity: .35; }
#mk .sw { width: 22px; height: 16px; border-radius: 6px; display: inline-block; }
#mk .go { width: 100%; height: 50px; border-radius: 16px; background: #ffcb05; color: #3a2a00; font-weight: 900; font-size: 16px; margin-top: 12px; }
#mk .play { position: absolute; right: 8px; top: 8px; height: 34px; padding: 0 12px; border-radius: 17px; background: #4f7fd6; color: #fff; font-weight: 900; }
`;

export const MarkUI = {
  open(pk, onSave) {
    if (!this.el) {
      const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
      this.el = document.createElement('div'); this.el.id = 'mk'; this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-label', 'Tủ chiêu');
      this.el.addEventListener('click', e => { if (e.target === this.el) this.close(); });
      document.body.appendChild(this.el);
    }
    this.pk = pk; this.onSave = onSave; this.m = { ...markOf(pk) };
    this.el.classList.add('show'); this.render();
  },
  close() { this.el.classList.remove('show'); cancelAnimationFrame(this.raf); },
  render() {
    const pk = this.pk, lv = pk.lv || 1, m = this.m;
    const row = (slot, tbl, label, swatch) => {
      const need = UNLOCK[slot], open = lv >= need;
      return `<div class="sec">${label} ${open ? '' : `<small>🔒 mở ở Lv.${need}</small>`}</div><div class="ch">${Object.entries(tbl).map(([k, v]) => {
        const ok = open && canUse(slot, k, pk), on = m[slot] === k;
        if (v.rare && !ok && !on) return '';
        return `<button data-s="${slot}" data-k="${k}" class="${on ? 'on' : ''}" ${ok || on ? '' : 'disabled'}>${swatch ? swatch(k, v) : ''}${esc(v.vi)}</button>`;
      }).join('')}</div>`;
    };
    const sw = (k, v) => { const c = v.c || TYPE_COL[pk.type] || TYPE_COL.normal; return `<span class="sw" style="background:linear-gradient(90deg,${c.join(',')})"></span>`; };
    this.el.innerHTML = `<div class="c"><div class="h"><b>🎨 Tủ chiêu · ${esc(pk.name)} Lv.${lv}</b><button data-x>Đóng</button></div>
      <div class="pv"><canvas></canvas><img src="${IMG(pk.id)}" alt=""><button class="play" data-p>▶ Xem thử</button></div>
      <small style="color:#b9c7dc;font-weight:700">Dấu ấn chỉ đổi hình ảnh chiêu, không đổi sức mạnh. Lên cấp để mở thêm ô.</small>
      ${row('pal', PALETTES, '🎨 Màu chiêu', sw)}${row('pat', PATTERNS, '✨ Hoạ tiết khi trúng đòn')}${row('trail', TRAILS, '💨 Vệt khi lao tới')}${row('sig', SIGILS, '🔯 Vòng ấn trận')}
      <button class="go" data-ok>Lưu dấu ấn</button></div>`;
    this.el.querySelector('[data-x]').onclick = () => this.close();
    this.el.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { m[b.dataset.s] = b.dataset.k; this.render(); this.preview(); });
    this.el.querySelector('[data-p]').onclick = () => this.preview();
    this.el.querySelector('[data-ok]').onclick = () => { this.onSave && this.onSave({ ...m }); this.close(); };
    this.preview();
  },
  /** xem thử: hoạ tiết nổ ra theo bảng màu + vòng ấn trận */
  preview() {
    cancelAnimationFrame(this.raf);
    const cv = this.el.querySelector('.pv canvas'); if (!cv) return;
    const W = cv.width = cv.clientWidth * devicePixelRatio, H = cv.height = cv.clientHeight * devicePixelRatio, g = cv.getContext('2d');
    const m = this.m, cols = PALETTES[m.pal]?.c || TYPE_COL[this.pk.type] || TYPE_COL.normal, k = devicePixelRatio;
    const parts = Array.from({ length: 26 }, (_, i) => { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6; const v = (80 + Math.random() * 140) * k; return { x: W / 2, y: H * 0.62, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c: cols[i % cols.length], r: Math.random() * 6, s: (9 + Math.random() * 7) * k }; });
    let t0 = performance.now(), last = t0;
    const draw = now => {
      const dt = (now - last) / 1000, t = (now - t0) / 1000; last = now;
      g.clearRect(0, 0, W, H);
      // vòng ấn trận
      g.save(); g.translate(W / 2, H * 0.86); g.scale(1, 0.32); g.rotate(t * 1.2); g.strokeStyle = cols[0]; g.globalAlpha = 0.85; g.lineWidth = 3 * k;
      g.beginPath(); g.arc(0, 0, 70 * k, 0, Math.PI * 2); g.stroke();
      if (m.sig === 'star') { g.beginPath(); for (let i = 0; i < 11; i++) { const a = -Math.PI / 2 + i * Math.PI * 4 / 5; g.lineTo(Math.cos(a) * 55 * k, Math.sin(a) * 55 * k); } g.stroke(); }
      else if (m.sig === 'hex') { g.beginPath(); for (let i = 0; i < 7; i++) { const a = i * Math.PI / 3; g.lineTo(Math.cos(a) * 55 * k, Math.sin(a) * 55 * k); } g.stroke(); }
      else if (m.sig === 'flower') for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * Math.PI / 4); g.beginPath(); g.ellipse(0, -32 * k, 9 * k, 24 * k, 0, 0, Math.PI * 2); g.stroke(); g.restore(); }
      else if (m.sig === 'spiral') { g.beginPath(); for (let a = 0; a < Math.PI * 8; a += 0.15) { const q = (4 + a / (Math.PI * 8) * 55) * k; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.stroke(); }
      else { g.beginPath(); g.arc(0, 0, 50 * k, 0, Math.PI * 2); g.stroke(); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.fillStyle = cols[0]; g.fillRect(Math.cos(a) * 60 * k - 3, Math.sin(a) * 60 * k - 3, 6, 6); } }
      g.restore(); g.globalAlpha = 1;
      // vệt lao tới
      const tx = (t % 2.2) / 2.2;
      if (tx < 0.4) for (let i = 0; i < 6; i++) { const x = W * (0.15 + tx * 1.6) - i * 14 * k; g.globalAlpha = (1 - i / 6) * 0.7; g.fillStyle = m.trail === 'rainbow' ? ['#ff4d4d', '#ffb84d', '#ffe94d', '#4dff88', '#4db8ff', '#b04dff'][i] : m.trail === 'fire' ? (i % 2 ? '#ff5a1f' : '#ffd15a') : cols[i % cols.length]; g.beginPath(); g.arc(x, H * 0.4, (12 - i) * k, 0, Math.PI * 2); g.fill(); if (m.trail === 'sparkle' && i % 2 === 0) { g.fillStyle = '#fff'; g.fillRect(x - 2, H * 0.4 - 18 * k, 4, 4); } }
      g.globalAlpha = 1;
      // hoạ tiết
      const draw1 = PAT_DRAW[m.pat];
      for (const p of parts) {
        p.vy += 260 * k * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 3;
        if (p.y > H + 20) { p.x = W / 2; p.y = H * 0.62; const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, v = (80 + Math.random() * 140) * k; p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v; }
        g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = g.strokeStyle = p.c; g.shadowColor = p.c; g.shadowBlur = 8;
        if (draw1 && m.pat !== 'none') { if (m.pat === 'rainbow') { g.scale(p.s / 32, p.s / 32); draw1(g, 32); } else draw1(g, p.s); } else { g.beginPath(); g.arc(0, 0, p.s * 0.35, 0, Math.PI * 2); g.fill(); }
        g.restore();
      }
      if (t < 8 && this.el.classList.contains('show')) this.raf = requestAnimationFrame(draw);
    };
    this.raf = requestAnimationFrame(draw);
  },
};
