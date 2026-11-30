/**
 * 3d-sound.js — Âm thanh cho phần 3D, tổng hợp bằng Web Audio (không cần file mp3, rất nhẹ).
 *  Sfx.charge(type, power) — tụ lực      Sfx.whoosh(power)        — lướt / bay
 *  Sfx.impact(type, power) — trúng đòn   Sfx.miss()               — hụt
 *  Sfx.thunder(power)      — sét / sấm   Sfx.wind(dur, power)     — gió lốc
 *  Sfx.click() / Sfx.select() / Sfx.tick() — giao diện chọn chiêu
 *  Sfx.win() / Sfx.lose()  — kết thúc trận
 * Bật/tắt: Sfx.setMuted(true|false) (lưu 't3d_mute'). Âm lượng: Sfx.setVolume(0..1) (lưu 't3d_vol').
 * Tắt âm thanh game = tắt tiếng chiêu, tiếng nút, tiếng môi trường. GIỌNG ĐỌC tiếng Anh có nút riêng (3d-ui-sound.js).
 */
let ctx = null, master = null, noiseBuf = null;
let muted = localStorage.getItem('t3d_mute') === '1';
let vol = (() => { const v = parseFloat(localStorage.getItem('t3d_vol')); return isNaN(v) ? 0.8 : Math.max(0, Math.min(1, v)); })();

function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    window.__t3dAudioCtx = ctx;   // 3d-playtime.js tắt tiếng khi hết giờ
    master = ctx.createGain(); master.gain.value = muted ? 0 : vol; master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
// iOS: chỉ mở được âm thanh sau 1 lần chạm
['pointerdown', 'touchend', 'keydown'].forEach(ev => window.addEventListener(ev, () => { ac(); }, { once: true, passive: true }));

function tone({ type = 'sine', f0 = 440, f1 = f0, dur = 0.2, vol = 0.2, delay = 0, attack = 0.005 }) {
  const c = ac(); if (!c || muted) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(Math.max(20, f0), t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + 0.05);
}
function noise({ dur = 0.3, vol = 0.2, f0 = 1200, f1 = 300, q = 1, type = 'bandpass', delay = 0, attack = 0.01 }) {
  const c = ac(); if (!c || muted) return;
  const t = c.currentTime + delay;
  const s = c.createBufferSource(); s.buffer = noiseBuf;
  const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(Math.max(30, f0), t);
  f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master);
  s.start(t, Math.random()); s.stop(t + dur + 0.05);
}

// màu âm theo hệ: [kiểu sóng, tần số gốc]
const VOICE = {
  fire: ['sawtooth', 180], water: ['sine', 320], electric: ['square', 520], grass: ['triangle', 380],
  ice: ['sine', 900], fighting: ['square', 150], poison: ['sawtooth', 240], ground: ['sine', 90],
  flying: ['triangle', 640], psychic: ['sine', 700], bug: ['square', 420], rock: ['square', 110],
  ghost: ['sine', 260], dragon: ['sawtooth', 130], dark: ['sawtooth', 160], steel: ['square', 600],
  fairy: ['sine', 1100], normal: ['triangle', 300],
};
const v = t => VOICE[t] || VOICE.normal;

export const Sfx = {
  get muted() { return muted; },
  setMuted(m) { muted = !!m; localStorage.setItem('t3d_mute', muted ? '1' : '0'); if (master) master.gain.setTargetAtTime(muted ? 0 : vol, ctx.currentTime, 0.05); },
  get volume() { return vol; },
  setVolume(v) { vol = Math.max(0, Math.min(1, +v || 0)); localStorage.setItem('t3d_vol', String(vol)); if (master && !muted) master.gain.setTargetAtTime(vol, ctx.currentTime, 0.05); },
  unlock() { ac(); },
  /** Cho tiếng môi trường (3d-world-ambient.js) tự nối vòng lặp: { ctx, master, noiseBuf } hoặc null */
  audio() { const c = ac(); return c ? { ctx: c, master, noiseBuf } : null; },
  /** tổng hợp âm thô cho các gói chiêu: Sfx.synth.tone({...}), Sfx.synth.noise({...}) */
  synth: { tone: o => tone(o), noise: o => noise(o) },

  charge(type, p = 1, dur = 0.7) {
    const [w, f] = v(type);
    tone({ type: w, f0: f * 0.6, f1: f * 2.2, dur, vol: 0.07 * Math.min(1.4, p), attack: dur * 0.6 });
    tone({ type: 'sine', f0: f * 1.2, f1: f * 3.4, dur, vol: 0.04, attack: dur * 0.7 });
    noise({ dur, vol: 0.05 * p, f0: 400, f1: 3000, q: 2, attack: dur * 0.8 });
  },
  whoosh(p = 1, dur = 0.28) { noise({ dur, vol: 0.12 * Math.min(1.5, p), f0: 2400, f1: 500, q: 1.2 }); },
  impact(type, p = 1) {
    const [w, f] = v(type);
    tone({ type: 'sine', f0: 160 * (1.2 - Math.min(0.5, p * 0.15)), f1: 40, dur: 0.35 + p * 0.1, vol: 0.28 * Math.min(1.6, p) });
    noise({ dur: 0.25 + p * 0.08, vol: 0.2 * Math.min(1.6, p), f0: 3000, f1: 200, q: 0.7, type: 'lowpass' });
    tone({ type: w, f0: f * 1.5, f1: f * 0.5, dur: 0.18, vol: 0.06 });
  },
  miss() { noise({ dur: 0.25, vol: 0.08, f0: 1800, f1: 600, q: 1 }); tone({ type: 'triangle', f0: 500, f1: 260, dur: 0.2, vol: 0.05 }); },
  thunder(p = 1) {
    tone({ type: 'square', f0: 1800, f1: 120, dur: 0.12, vol: 0.08 });
    noise({ dur: 0.9 + p * 0.3, vol: 0.3 * Math.min(1.5, p), f0: 900, f1: 60, q: 0.5, type: 'lowpass', attack: 0.005 });
    tone({ type: 'sine', f0: 70, f1: 30, dur: 1.1, vol: 0.25, delay: 0.05 });
  },
  wind(dur = 1.2, p = 1) {
    noise({ dur, vol: 0.12 * Math.min(1.5, p), f0: 300, f1: 1400, q: 3, attack: dur * 0.4 });
    noise({ dur, vol: 0.08, f0: 1500, f1: 400, q: 4, attack: dur * 0.5, delay: 0.1 });
  },
  click() { tone({ type: 'triangle', f0: 900, f1: 1300, dur: 0.06, vol: 0.08 }); },
  select() { tone({ type: 'sine', f0: 660, f1: 990, dur: 0.12, vol: 0.12 }); tone({ type: 'sine', f0: 990, f1: 1320, dur: 0.14, vol: 0.08, delay: 0.08 }); },
  tick() { tone({ type: 'square', f0: 1400, f1: 1400, dur: 0.03, vol: 0.03 }); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone({ type: 'triangle', f0: f, f1: f, dur: 0.22, vol: 0.12, delay: i * 0.12 })); },
  lose() { [392, 330, 262].forEach((f, i) => tone({ type: 'sine', f0: f, f1: f * 0.97, dur: 0.3, vol: 0.1, delay: i * 0.18 })); },
};
window.Sfx3D = Sfx;
