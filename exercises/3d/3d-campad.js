/**
 * 3d-campad.js — Bàn điều khiển camera riêng (chốt 30/11): tách hẳn khỏi "chạm để đi".
 *  - Nút 🎥 (trên bản đồ: cạnh nút góc; trong trận: thanh trên cùng) mở bàn điều khiển.
 *  - Kéo trong vòng tròn: ngang = xoay quanh, dọc = nâng/hạ góc nhìn. Nút + / − phóng to, thu nhỏ.
 *  - ↺ về góc chuẩn. Máy tính: con lăn chuột trên bàn = phóng to/thu nhỏ.
 *  - Góc tự chỉnh cộng THÊM lên góc của game (Core.CAM.user), nên dùng được cả bản đồ lẫn trận.
 *  - Bản đồ và trận nhớ riêng (localStorage t3d_camuser_map / t3d_camuser_battle).
 *  - Thu nhỏ tối đa theo mức đồ hoạ (máy yếu không cho nhìn quá xa).
 */
import { Core } from './3d-core.js';

const DEG = Math.PI / 180;
const LIM = { pitchMin: -40 * DEG, pitchMax: 30 * DEG, zoomMin: 0.45, zoomMax: 1.8 };
const ZMAX_BY_Q = { ultra: 1.8, high: 1.7, mid: 1.5, low: 1.3, xlow: 1.2 };

let set = 'map', el = null, cssDone = false;
const KEY = () => 't3d_camuser_' + set;

function load() {
  try { const v = JSON.parse(localStorage.getItem(KEY()) || 'null'); if (v) return { yaw: +v.yaw || 0, pitch: +v.pitch || 0, zoom: +v.zoom || 1 }; } catch (e) { /* */ }
  return { yaw: 0, pitch: 0, zoom: 1 };
}
let saveT = 0;
function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY(), JSON.stringify(Core.CAM.user)); } catch (e) { /* */ } }, 300); }
const zMax = () => ZMAX_BY_Q[Core.quality] || 1.6;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const isCustom = () => { const u = Core.CAM.user; return Math.abs(u.yaw) > 0.02 || Math.abs(u.pitch) > 0.02 || Math.abs(u.zoom - 1) > 0.03; };

function apply(u, instant) {
  const U = Core.CAM.user;
  U.yaw = u.yaw; U.pitch = clamp(u.pitch, LIM.pitchMin, LIM.pitchMax); U.zoom = clamp(u.zoom, LIM.zoomMin, zMax());
  if (instant) Object.assign(Core.CAM._u, U);
  CamPad.onChange && CamPad.onChange(isCustom());
}

function addCss() {
  if (cssDone) return; cssDone = true;
  const st = document.createElement('style');
  st.textContent = `
#campad { position: fixed; z-index: 58; left: calc(12px + env(safe-area-inset-left, 0px)); top: 50%; transform: translateY(-50%);
  display: flex; align-items: center; gap: 8px; padding: 10px; border-radius: 22px; background: rgba(18,26,52,.82);
  box-shadow: 0 8px 24px rgba(0,0,0,.35); color: #fff; touch-action: none; user-select: none; -webkit-user-select: none; }
#campad .cp-ring { position: relative; width: 132px; height: 132px; border-radius: 50%; flex: none;
  background: radial-gradient(circle at 50% 50%, rgba(255,255,255,.18), rgba(255,255,255,.05) 70%); border: 2px solid rgba(255,203,5,.7); touch-action: none; }
#campad .cp-knob { position: absolute; left: 50%; top: 50%; width: 46px; height: 46px; margin: -23px 0 0 -23px; border-radius: 50%;
  background: #ffcb05; color: #3a2a00; display: flex; align-items: center; justify-content: center; font-size: 20px; pointer-events: none;
  box-shadow: 0 3px 8px rgba(0,0,0,.35); transition: transform .12s; }
#campad .cp-ring.drag .cp-knob { transition: none; }
#campad .cp-hint { position: absolute; left: 0; right: 0; bottom: -2px; text-align: center; font-size: 10px; font-weight: 700; opacity: .8; pointer-events: none; }
#campad .cp-ar { position: absolute; font-size: 12px; opacity: .7; pointer-events: none; }
#campad .cp-col { display: flex; flex-direction: column; gap: 6px; }
#campad .cp-col button { width: 44px; height: 38px; border-radius: 12px; background: rgba(255,255,255,.16); color: #fff; font-size: 20px; font-weight: 900; }
#campad .cp-col button.x { background: rgba(229,72,59,.9); font-size: 16px; }
#campad .cp-col button.rs { font-size: 17px; }
@media (orientation: portrait) { #campad { top: auto; bottom: calc(150px + env(safe-area-inset-bottom, 0px)); transform: none; } }
body.in-battle #campad { top: calc(64px + env(safe-area-inset-top, 0px)); transform: none; bottom: auto; left: auto; right: calc(12px + env(safe-area-inset-right, 0px)); }
@media (orientation: landscape) and (max-height: 430px) { #campad .cp-ring { width: 112px; height: 112px; } #campad .cp-col button { height: 32px; } }`;
  document.head.appendChild(st);
}

function build() {
  addCss();
  el = document.createElement('div');
  el.id = 'campad'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Chỉnh góc camera');
  el.innerHTML = `<div class="cp-ring" aria-label="Kéo để xoay và nâng hạ góc nhìn">
      <span class="cp-ar" style="top:6px;left:50%;transform:translateX(-50%)">▲</span>
      <span class="cp-ar" style="bottom:14px;left:50%;transform:translateX(-50%)">▼</span>
      <span class="cp-ar" style="left:6px;top:50%;transform:translateY(-50%)">◀</span>
      <span class="cp-ar" style="right:6px;top:50%;transform:translateY(-50%)">▶</span>
      <div class="cp-knob">🎥</div><div class="cp-hint">Kéo để chỉnh</div></div>
    <div class="cp-col">
      <button data-a="in" aria-label="Phóng to">＋</button>
      <button data-a="out" aria-label="Thu nhỏ">－</button>
      <button data-a="rs" class="rs" aria-label="Về góc chuẩn">↺</button>
      <button data-a="x" class="x" aria-label="Đóng">✕</button>
    </div>`;
  const ring = el.querySelector('.cp-ring'), knob = el.querySelector('.cp-knob');
  let id = null, lx = 0, ly = 0, cx = 0, cy = 0;
  const stopAll = e => e.stopPropagation();
  ['pointerdown', 'pointerup', 'pointermove', 'click', 'touchstart'].forEach(ev => el.addEventListener(ev, stopAll, { passive: true }));
  ring.addEventListener('pointerdown', e => {
    id = e.pointerId; lx = e.clientX; ly = e.clientY;
    const r = ring.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2;
    ring.setPointerCapture?.(id); ring.classList.add('drag');
  });
  ring.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY;
    const u = { ...Core.CAM.user };
    u.yaw -= dx * 0.012;          // kéo ngang = xoay quanh
    u.pitch += dy * 0.006;        // kéo xuống = nhìn từ cao hơn; kéo lên = hạ thấp ngang tầm
    apply(u); save();
    const kx = clamp(e.clientX - cx, -40, 40), ky = clamp(e.clientY - cy, -40, 40);
    knob.style.transform = `translate(${kx}px, ${ky}px)`;
  });
  const end = e => { if (e.pointerId !== id) return; id = null; ring.classList.remove('drag'); knob.style.transform = ''; };
  ring.addEventListener('pointerup', end); ring.addEventListener('pointercancel', end);
  el.addEventListener('wheel', e => { e.preventDefault(); const u = { ...Core.CAM.user }; u.zoom *= e.deltaY > 0 ? 1.08 : 1 / 1.08; apply(u); save(); }, { passive: false });
  const zoomBy = f => { const u = { ...Core.CAM.user }; u.zoom *= f; apply(u); save(); };
  let hold = 0;
  el.querySelectorAll('.cp-col button').forEach(b => {
    const a = b.dataset.a;
    if (a === 'in' || a === 'out') {
      const f = a === 'in' ? 1 / 1.12 : 1.12;
      b.addEventListener('pointerdown', () => { zoomBy(f); clearInterval(hold); hold = setInterval(() => zoomBy(f), 120); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => clearInterval(hold)));
    } else b.addEventListener('click', () => { if (a === 'rs') CamPad.reset(); else CamPad.close(); });
  });
  document.body.appendChild(el);
}

export const CamPad = {
  onChange: null,
  get isOpen() { return !!el; },
  open() { if (!el) build(); },
  close() { if (el) { el.remove(); el = null; } },
  toggle() { this.isOpen ? this.close() : this.open(); },
  /** Về góc chuẩn (góc của game) */
  reset() { apply({ yaw: 0, pitch: 0, zoom: 1 }); save(); },
  /** Đổi bộ nhớ góc: 'map' (bản đồ) hoặc 'battle' (trong trận) */
  use(name) { set = name; apply(load(), true); },
  custom: isCustom,
};
