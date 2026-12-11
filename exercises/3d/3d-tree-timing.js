/**
 * 3d-tree-timing.js — NHỊP CHIÊU 4 THỜI KỲ (10/12/2026) — THẦY TỰ SỬA SỐ Ở BẢNG TIMING BÊN DƯỚI
 *
 *  Thầy chốt 10/12: 1 chiêu gồm 4 thời kỳ
 *   1. GỒNG     — chiêu hình thành DẦN DẦN (lõi nhỏ → to, hạt tụ vào, đất dưới chân rực lên, Pokémon co người run run)
 *   2. DI CHUYỂN — đạn bay / Pokémon lao tới đủ CHẬM để nhìn rõ (có thời gian tối thiểu), sát lúc chạm hơi chậm lại
 *   3. CHẠM     — KHỰNG HÌNH (mọi thứ đứng yên + chớp trắng) rồi mới BÙNG NỔ (nổ trong lúc chậm dần → nhanh lại)
 *   4. HẬU CHẤN  — mục tiêu bị đẩy / hất / bám hiệu ứng, sân còn vết cháy, khói; Pokémon ra đòn thu thế
 *
 *  Số trong bảng (giây):
 *   charge    : thời gian GỒNG
 *   travel    : thời gian bay tối thiểu của đạn / chiêu (bay nhanh hơn số này thì tự kéo chậm lại)
 *   dash      : thời gian lao tới tối thiểu của đòn cận chiến
 *   brake     : sát lúc chạm chậm lại bấy nhiêu giây (×brakeK tốc độ)
 *   hitstop   : KHỰNG HÌNH lúc chạm (0 = không khựng)
 *   slow      : sau khựng, nổ trong cảnh chậm bấy nhiêu giây (bắt đầu ở tốc độ slowK rồi nhanh dần về 1)
 *   tap       : khựng nhỏ ở các cú chạm phụ (liên quyền, loạt đạn…)
 *   after     : HẬU CHẤN — giữ cảnh sau khi nổ (vết cháy, khói, mục tiêu phản ứng) trước khi kết thúc chiêu
 *  speed (trên cùng): chỉnh CHUNG — 1 = theo bảng; 1.2 = mọi chiêu chậm thêm 1,2 lần; 0.8 = nhanh hơn.
 *  part: chiêu dưới chạy làm "mở màn" / "góp phần" trong chiêu trên (ngắn gọn hơn).
 *
 *  Kỹ thuật: 1 ĐỒNG HỒ CHUNG (CLOCK.scale) nhân vào mọi thứ của chiêu: hạt (3d-tree-fx), tween/wait (3d-skill.js), động tác.
 *  Khựng = scale 0 trong bấy nhiêu giây THẬT; đồng hồ thật chạy riêng nên không bao giờ kẹt.
 */
import { Core } from './3d-core.js';

export const TIMING = {
  speed: 1.0,
  light:  { charge: 0.55, travel: 0.62, dash: 0.42, brake: 0.10, brakeK: 0.55, hitstop: 0.10, slow: 0.40, slowK: 0.40, tap: 0.035, after: 0.50 },
  medium: { charge: 0.80, travel: 0.70, dash: 0.46, brake: 0.12, brakeK: 0.50, hitstop: 0.15, slow: 0.55, slowK: 0.35, tap: 0.040, after: 0.65 },
  heavy:  { charge: 1.10, travel: 0.80, dash: 0.50, brake: 0.14, brakeK: 0.45, hitstop: 0.21, slow: 0.70, slowK: 0.30, tap: 0.045, after: 0.80 },
  mega:   { charge: 1.50, travel: 1.60, dash: 0.55, brake: 0.18, brakeK: 0.40, hitstop: 0.30, slow: 0.95, slowK: 0.25, tap: 0.050, after: 1.10 },
  part:   { charge: 0.30, travel: 0.45, dash: 0.32, brake: 0.00, brakeK: 1.00, hitstop: 0.05, slow: 0.20, slowK: 0.55, tap: 0.025, after: 0.10 },
};
const TIER_NAME = { 1: 'light', 2: 'medium', 3: 'heavy', 4: 'mega' };
/** hàng số của 1 chiêu (tier 1–4; part = đang chạy làm mở màn / góp phần) */
export const rowOf = (tier, part = false) => TIMING[part ? 'part' : TIER_NAME[tier] || 'light'];

// ───────────── ĐỒNG HỒ CHUNG ─────────────
// stop: còn khựng bao nhiêu giây thật · slow: đang chậm (t/dur từ k0 → 1) · brake: chậm tạm thời
export const CLOCK = { scale: 1, stop: 0, slow: null, brake: null, stretch: 1, frozen: new Set(), real: 0 };
let _tick = null;
function ensureTick() {
  if (_tick) return;
  _tick = Core.onTick((dt) => {
    CLOCK.real += dt;
    let s = CLOCK.stretch;
    if (CLOCK.stop > 0) {
      CLOCK.stop -= dt; s = 0;
      if (CLOCK.stop <= 0) { CLOCK.stop = 0; thaw(); }
    } else {
      if (CLOCK.slow) {
        const q = CLOCK.slow; q.t += dt;
        const u = Math.min(1, q.t / q.dur);
        s *= q.k0 + (1 - q.k0) * u * u;               // chậm → nhanh dần (bình phương: lâu ở đoạn chậm)
        if (u >= 1) CLOCK.slow = null;
      }
      if (CLOCK.brake) {
        const b = CLOCK.brake; b.t += dt;
        if (b.t >= b.dur) CLOCK.brake = null; else s *= b.k;
      }
    }
    CLOCK.scale = s;
  });
}
function thaw() { for (const u of CLOCK.frozen) { if (u) u.animSpeed = u._animSave ?? 1; } CLOCK.frozen.clear(); }
/** hệ số thời gian hiện tại (nhân vào dt của hạt / tween) — đã gồm TIMING.speed */
export const timeScale = () => CLOCK.scale / (TIMING.speed || 1);
/**
 * KHỰNG HÌNH rồi CHẬM DẦN: stop giây đứng yên hoàn toàn (Pokémon cũng ngừng cử động), sau đó slow giây chậm (từ slowK → 1).
 * Trả Promise khi HẾT KHỰNG (lúc đó gọi vụ nổ → nổ trong cảnh chậm). Đang khựng mà gọi tiếp thì cộng dồn tối đa = số lớn hơn.
 */
export function freeze(stop, { slow = 0, slowK = 0.4, units = [] } = {}) {
  ensureTick();
  if (!(stop > 0)) { if (slow > 0) CLOCK.slow = { t: 0, dur: slow, k0: slowK }; return Promise.resolve(); }
  for (const u of units) if (u && !CLOCK.frozen.has(u)) { u._animSave = u.animSpeed ?? 1; u.animSpeed = 0; CLOCK.frozen.add(u); }
  CLOCK.stop = Math.max(CLOCK.stop, stop);
  CLOCK.scale = 0;
  CLOCK.brake = null;
  const end = CLOCK.real + CLOCK.stop;
  return new Promise((res) => {
    const off = Core.onTick(() => {
      if (CLOCK.stop > 0 && CLOCK.real < end + 0.5) return;
      off();
      if (slow > 0) CLOCK.slow = { t: 0, dur: slow, k0: slowK };
      res();
    });
  });
}
/** chậm tạm thời (sát lúc chạm): k = tốc độ (0.5 = chậm 1 nửa) trong dur giây thật */
export function brake(k, dur) { ensureTick(); if (dur > 0 && k < 1) CLOCK.brake = { t: 0, dur, k }; }
/** kéo chậm cả cảnh trong 1 đoạn (vd đòn lao tới cận chiến cho đủ thời gian nhìn rõ): k < 1 chậm hơn; gọi setStretch(1) để thôi */
export function setStretch(k = 1) { ensureTick(); CLOCK.stretch = Math.max(0.3, Math.min(1, k)); }
/** chớp sáng cả màn hình (lúc khựng) — lớp DOM mỏng, chạy theo giờ thật */
export function flashScreen(alpha = 0.35, dur = 0.2, color = '#ffffff') {
  if (typeof document === 'undefined' || !(alpha > 0)) return;
  let el = document.getElementById('tree-flash');
  if (!el) { el = document.createElement('div'); el.id = 'tree-flash'; el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:40;opacity:0;'; document.body.appendChild(el); }
  el.style.background = color; el.style.transition = 'none'; el.style.opacity = String(alpha);
  void el.offsetWidth; el.style.transition = `opacity ${Math.max(0.08, dur)}s ease-out`; el.style.opacity = '0';
}
/** đặt lại (hết chiêu / lỗi) */
export function resetClock() { CLOCK.stretch = 1; CLOCK.stop = 0; CLOCK.slow = null; CLOCK.brake = null; CLOCK.scale = 1; thaw(); }
ensureTick();
