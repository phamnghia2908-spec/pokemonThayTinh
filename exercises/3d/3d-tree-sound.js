/**
 * 3d-tree-sound.js — ÂM THANH cho chiêu cây (11/12/2026)
 *
 *  Trước đây chiêu cây chỉ có giọng đọc tên (3d-tree-battle.js → speakEn), KHÔNG có tiếng hiệu ứng như bản 1.
 *  File này gắn tiếng vào đúng 4 thời kỳ của bộ máy chung (3d-tree-skill.js gọi), nên hệ nào cũng có:
 *    gồng (charge, lên dần) · lao / phóng (whoosh) · khựng (tiếng "tách" sắc) → nổ (impact trầm, theo hạng)
 *    · luồng phun / lốc (tiếng gầm kéo dài) · cú chạm phụ (tiếng bụp nhỏ) · Mega: tiếng ầm trầm kéo dài.
 *  Màu tiếng theo hệ dùng bảng VOICE của 3d-sound.js (Sfx.charge / Sfx.impact). Tự hạn chế dồn tiếng (tối đa ~12 tiếng/giây).
 */
import { Sfx } from './3d-sound.js';

const { tone, noise } = Sfx.synth;
const TIER_P = { 1: 1, 2: 1.25, 3: 1.55, 4: 1.9 };
let last = 0, n = 0;
/** chống dồn tiếng: mỗi 1/12 giây tối đa 1 tiếng phụ */
function ok(force) { const t = performance.now(); if (force) { last = t; return true; } if (t - last < 80) return false; last = t; n++; return true; }

/** bộ tiếng cho 1 lần ra chiêu */
export function treeSfx(type, tier = 1, mini = false) {
  const p = (TIER_P[tier] || 1) * (mini ? 0.6 : 1);
  const fire = type === 'fire';
  return {
    p,
    /** GỒNG: tiếng tụ lên dần (Lửa thêm tiếng lách tách) */
    charge(dur = 0.6) {
      if (!ok(true)) return; Sfx.charge(type, p, Math.max(0.25, dur));
      if (fire) for (let i = 0; i < 4; i++) noise({ dur: 0.05, vol: 0.05 * p, f0: 2600, f1: 1800, q: 3, delay: Math.random() * dur });
    },
    /** LAO / PHÓNG: tiếng vút */
    whoosh(k = 1) { if (ok()) Sfx.whoosh(p * k, 0.22 + 0.08 * p); },
    /** KHỰNG: tiếng "tách" sắc đúng lúc đứng hình */
    snap() { if (!ok(true)) return; tone({ type: 'square', f0: 2200, f1: 900, dur: 0.05, vol: 0.06 * Math.min(1.6, p) }); noise({ dur: 0.06, vol: 0.12 * Math.min(1.6, p), f0: 5000, f1: 2500, q: 1, type: 'highpass' }); },
    /** NỔ sau khựng: trầm theo hạng (+ đuôi ầm cho Nặng / Mega) */
    impact(strong = false) {
      if (!ok(true)) return; const q = p * (strong ? 1.15 : 1);
      Sfx.impact(type, q);
      if (tier >= 3 && !mini) { noise({ dur: 0.9 + 0.3 * (tier - 3), vol: 0.16 * q, f0: 700, f1: 60, q: 0.5, type: 'lowpass', delay: 0.04 }); tone({ type: 'sine', f0: 70, f1: 28, dur: 0.9, vol: 0.2, delay: 0.03 }); }
      if (fire) noise({ dur: 0.5, vol: 0.08 * q, f0: 1400, f1: 500, q: 0.8, delay: 0.08 });   // phựt lửa bùng
    },
    /** cú chạm phụ (liên hoàn, nhịp tia phun) */
    tap() { if (ok()) { tone({ type: 'sine', f0: 220, f1: 90, dur: 0.12, vol: 0.09 * p }); noise({ dur: 0.08, vol: 0.06 * p, f0: 2400, f1: 600, q: 1 }); } },
    /** luồng phun / lốc / sóng: tiếng gầm kéo dài dur giây */
    stream(dur = 1) {
      ok(true);
      noise({ dur, vol: 0.12 * Math.min(1.5, p), f0: fire ? 900 : 1400, f1: fire ? 480 : 700, q: 0.6, attack: 0.08 });
      tone({ type: 'sawtooth', f0: fire ? 90 : 140, f1: fire ? 68 : 100, dur, vol: 0.035 * Math.min(1.5, p), attack: 0.1 });
    },
    /** Mega: tiếng ầm dâng lên (gồng dài / sóng tràn) */
    rumble(dur = 1.5) { ok(true); noise({ dur, vol: 0.14, f0: 200, f1: 900, q: 0.5, type: 'lowpass', attack: dur * 0.6 }); tone({ type: 'sawtooth', f0: 50, f1: 110, dur, vol: 0.05, attack: dur * 0.5 }); },
  };
}
