/**
 * 3d-world-ambient.js — TIẾNG MÔI TRƯỜNG (tạo bằng Web Audio, không cần file âm thanh).
 *
 *  Nền liên tục: gió (mạnh hơn khi bão tuyết / bão cát), sóng biển (khi gần nước), mưa.
 *  Thỉnh thoảng: chim hót (ban ngày ở đồng cỏ, vườn hoa, hoang dã, quảng trường), hải âu (bờ biển),
 *               dế kêu (ban đêm), cú (đêm ở hoang dã), lá xào xạc (khi gió).
 *  Mặc định bật NHỎ; máy ở mức Nhẹ / Siêu nhẹ thì tắt sẵn (bật lại được trong ☰ → Âm thanh).
 *  Tắt toàn bộ âm thanh game (Sfx.muted) thì tiếng môi trường cũng tắt.
 */
import { Sfx } from './3d-sound.js';

const KEY = 't3d_amb';
const VOL = 0.55;                   // âm lượng chung của tiếng môi trường (so với tiếng chiêu)

export const Ambient = {
  beds: null, level: 0, t: 0, next: {},
  /** người chơi đã tự chọn bật/tắt chưa; chưa thì theo mức đồ họa */
  isOn(tier) {
    const v = localStorage.getItem(KEY);
    if (v === '1') return true;
    if (v === '0') return false;
    return !(tier === 'low' || tier === 'xlow');
  },
  set(on) { localStorage.setItem(KEY, on ? '1' : '0'); },
  /** âm lượng riêng của tiếng môi trường 0..1 (nhân thêm với âm lượng game) */
  vol() { const v = parseFloat(localStorage.getItem('t3d_amb_vol')); return isNaN(v) ? 1 : Math.max(0, Math.min(1, v)); },
  setVol(v) { localStorage.setItem('t3d_amb_vol', String(Math.max(0, Math.min(1, +v || 0)))); },

  ensure() {
    if (this.beds) return true;
    const A = Sfx.audio(); if (!A) return false;
    const { ctx, master, noiseBuf } = A;
    const out = ctx.createGain(); out.gain.value = 0; out.connect(master);
    const loop = () => { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.start(0, Math.random() * 1.5); return s; };
    const chain = (src, ...nodes) => { let n = src; nodes.forEach(x => { n.connect(x); n = x; }); const g = ctx.createGain(); g.gain.value = 0; n.connect(g); g.connect(out); return g; };
    const bp = (f, q) => { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; return b; };
    const lp = f => { const b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; return b; };
    const hp = f => { const b = ctx.createBiquadFilter(); b.type = 'highpass'; b.frequency.value = f; return b; };
    const windF = bp(450, 0.6);
    this.beds = {
      ctx, out, windF,
      wind: chain(loop(), windF),
      waves: chain(loop(), lp(420)),
      rain: chain(loop(), hp(1100), lp(7000)),
    };
    return true;
  },
  setGain(g, v, k = 0.8) { const c = this.beds.ctx; g.gain.setTargetAtTime(v, c.currentTime, k); },

  /** env: { tier, zone, night, weather, water(0..1), busy } — gọi ~4 lần/giây */
  update(dt, env) {
    const on = this.isOn(env.tier) && !Sfx.muted;
    if (!on) { if (this.beds) this.setGain(this.beds.out, 0, 0.3); return; }
    if (!this.ensure()) return;
    const B = this.beds, W = env.weather || {}, z = env.zone || 'grass';
    this.setGain(B.out, VOL * this.vol() * (env.busy ? 0.45 : 1), 0.6);
    this.t += dt;
    // nền
    const windy = (W.wind || 0) + (z === 'snow' ? 1.2 : z === 'canyon' ? 1 : 0);
    const gust = 0.6 + 0.4 * Math.sin(this.t * 0.37) * Math.sin(this.t * 0.11 + 1);
    this.setGain(B.wind, (0.035 + windy * 0.018) * gust, 1.2);
    B.windF.frequency.setTargetAtTime(380 + windy * 90 + gust * 200, B.ctx.currentTime, 1.5);
    const wave = 0.55 + 0.45 * Math.max(0, Math.sin(this.t * 0.9));
    this.setGain(B.waves, (env.water || 0) * 0.14 * wave, 0.6);
    this.setGain(B.rain, W.p === 'rain' ? (W.lightning ? 0.16 : 0.1) : 0, 1.5);
    // tiếng lẻ
    const due = (k, a, b) => { this.next[k] = (this.next[k] ?? (a + Math.random() * (b - a))) - dt; if (this.next[k] > 0) return false; this.next[k] = a + Math.random() * (b - a); return true; };
    const v = s => s * VOL * this.vol();
    const T = Sfx.synth;
    const rainy = W.p === 'rain' || W.p === 'snow' || W.p === 'dust';
    if (!env.night && !rainy && ['grass', 'flower', 'wild', 'plaza'].includes(z) && due('bird', 3, 9)) {
      const base = 2400 + Math.random() * 1800, n = 3 + (Math.random() * 4 | 0);
      for (let i = 0; i < n; i++) T.tone({ type: 'sine', f0: base * (1 + Math.random() * 0.2), f1: base * (1.3 + Math.random() * 0.4), dur: 0.07 + Math.random() * 0.05, vol: v(0.025), delay: i * (0.09 + Math.random() * 0.05) });
    }
    if (!env.night && z === 'beach' && due('gull', 6, 14)) {
      for (let i = 0; i < 2; i++) T.tone({ type: 'triangle', f0: 1500, f1: 900, dur: 0.28, vol: v(0.03), delay: i * 0.36 });
    }
    if (env.night && !rainy && z !== 'snow' && due('cricket', 0.8, 2.2)) {
      const n = 3 + (Math.random() * 3 | 0);
      for (let i = 0; i < n; i++) T.tone({ type: 'square', f0: 4300, f1: 4200, dur: 0.025, vol: v(0.012), delay: i * 0.05 });
    }
    if (env.night && z === 'wild' && due('owl', 10, 22)) {
      T.tone({ type: 'sine', f0: 400, f1: 360, dur: 0.35, vol: v(0.05) });
      T.tone({ type: 'sine', f0: 380, f1: 330, dur: 0.55, vol: v(0.05), delay: 0.5 });
    }
    if (windy > 0.5 && z !== 'canyon' && due('leaf', 4, 10)) T.noise({ dur: 0.9, vol: v(0.03), f0: 2600, f1: 1600, q: 0.8, attack: 0.3 });
  },
};
