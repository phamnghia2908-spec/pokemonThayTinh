/**
 * 3d-idle-talk.js — POKÉMON NÓI TIẾNG ANH KHI NGHỊCH (11/12/2026, thầy duyệt)
 *
 *  Mỗi trò nghịch (3d-tree-idle.js) có 1 câu tiếng Anh ngắn, đơn giản (thì hiện tại tiếp diễn / câu cảm thán) + nghĩa tiếng Việt:
 *    - BONG BÓNG CHỮ trên đầu: tiếng Anh chữ lớn, tiếng Việt nhỏ bên dưới.
 *    - TIẾNG HIỆU ỨNG nhỏ (ngáy, hắt xì, nấc, bịch, boing…) — tổng hợp bằng Web Audio, không cần file âm thanh.
 *    - ĐỌC CÂU (giọng cao, trẻ như Pokémon): chỉ NGOÀI TRẬN (Pokémon đi cùng). Trong trận chỉ hiện chữ (không chen câu hỏi / mic).
 *  Không nói quá dày: mỗi con ≥ 8 giây 1 câu (tình huống trận như ăn mừng / kêu đau: ≥ 3 giây). Đọc: còn phải qua "cổng" (game đặt).
 *  Sửa câu: bảng LINES dưới đây ([tiếng Anh, tiếng Việt], mỗi trò 1–3 câu, bốc ngẫu nhiên).
 */
import { THREE, Core } from './3d-core.js';
import { Sfx } from './3d-sound.js';
import { setIdleTalk } from './3d-tree-idle.js';

export const LINES = {
  // ── nghịch một mình ──
  yawn: [["I'm yawning.", 'Mình đang ngáp.'], ["I'm so sleepy.", 'Mình buồn ngủ quá.']],
  stretch: [["I'm stretching.", 'Mình đang vươn vai.'], ['Stretch, stretch!', 'Vươn nào, vươn nào!']],
  scratch: [["I'm scratching.", 'Mình đang gãi.'], ["It's itchy!", 'Ngứa quá!']],
  look: [["What's that?", 'Cái gì thế nhỉ?'], ["I'm looking around.", 'Mình đang nhìn quanh.']],
  tail: [["I'm chasing my tail!", 'Mình đang đuổi theo đuôi!'], ['Round and round!', 'Vòng vòng vòng!']],
  skip: [["I'm skipping!", 'Mình nhảy chân sáo!'], ['La la la!', 'La la la!']],
  doze: [["I'm sleeping.", 'Mình đang ngủ.'], ["Zzz… I'm tired.", 'Khò khò… mình mệt rồi.']],
  sneeze: [["Achoo! I'm sneezing.", 'Hắt xì! Mình bị hắt hơi.'], ['Achoo! Excuse me!', 'Hắt xì! Xin lỗi nhé!']],
  plop: [["I'm sitting down.", 'Mình ngồi xuống đây.'], ['Time to rest.', 'Nghỉ một chút nào.']],
  spin: [["I'm dancing!", 'Mình đang nhảy múa!'], ['Look, I can spin!', 'Nhìn này, mình xoay được nè!']],
  fly: [['Go away, fly!', 'Ruồi ơi, đi đi!'], ['A fly! Shoo, shoo!', 'Con ruồi! Xuỵt, xuỵt!']],
  slip: [['Oops! I slipped.', 'Ối! Mình trượt chân.'], ["Whoa! It's slippery.", 'Ối! Trơn quá.']],
  proud: [["I'm strong!", 'Mình khoẻ lắm!'], ['Look at me!', 'Nhìn mình này!']],
  shake: [["I'm shaking.", 'Mình đang rũ mình.'], ['Shake, shake!', 'Lắc lắc nào!']],
  hiccup: [['Hic! I have hiccups.', 'Hức! Mình bị nấc cụt.']],
  think: [["I'm thinking.", 'Mình đang suy nghĩ.'], ['Hmm… let me think.', 'Ừm… để mình nghĩ đã.']],
  tap: [["I'm waiting.", 'Mình đang đợi.'], ['Hurry up!', 'Nhanh lên nào!']],
  roll: [["I'm rolling!", 'Mình đang lộn nhào!'], ['Roll, roll, roll!', 'Lăn, lăn, lăn!']],
  hide: [["I'm hiding.", 'Mình đang trốn.'], ["I'm a little shy.", 'Mình hơi ngại.']],
  loop: [["I'm flying!", 'Mình đang bay!'], ['Look, I can fly!', 'Nhìn này, mình bay được nè!']],
  splash: [["I'm swimming!", 'Mình đang bơi!'], ['Splash, splash!', 'Tõm, tõm!']],
  cobra: [["I'm a big snake!", 'Mình là rắn lớn đây!'], ['Sss… look at me!', 'Xì xì… nhìn mình này!']],
  bounce: [["I'm jumping!", 'Mình đang nhảy!'], ['Boing, boing!', 'Boing, boing!']],
  // ── khiêu khích ──
  stomp: [["I'm angry!", 'Mình giận rồi đó!'], ['Stomp, stomp!', 'Dậm, dậm!']],
  flex: [["I'm very strong!", 'Mình rất khoẻ!'], ['Look at my power!', 'Xem sức mạnh của mình này!']],
  wiggle: [["You can't catch me!", 'Bạn không bắt được mình đâu!'], ['Ha ha, look at me!', 'Ha ha, nhìn mình này!']],
  beckon: [['Come here!', 'Lại đây nào!'], ["Come on, let's play!", 'Nào, chơi với mình đi!']],
  pace: [["I'm walking.", 'Mình đang đi dạo.'], ["I'm ready!", 'Mình sẵn sàng rồi!']],
  huff: [["Hmph! I'm ready.", 'Hừ! Mình sẵn sàng rồi.']],
  mock: [["Ha ha! You're slow!", 'Ha ha! Bạn chậm quá!']],
  jab: [['Punch, punch!', 'Đấm, đấm!'], ["I'm practicing.", 'Mình đang luyện tập.']],
  paw: [["I'm getting ready!", 'Mình đang lấy đà!'], ['Here I come!', 'Mình tới đây!']],
  buzz: [['Catch me if you can!', 'Bắt được mình thì bắt đi!']],
  // ── trò cặp đôi ──
  stare: [["I'm not scared!", 'Mình không sợ đâu!'], ['Look at me!', 'Nhìn mình này!']],
  boo: [['Boo! Are you scared?', 'Hù! Bạn sợ chưa?']],
  pebble: [['Catch this!', 'Bắt lấy này!']],
  copy: [['Copy me!', 'Bắt chước mình đi!'], ['Do what I do!', 'Làm giống mình nào!']],
  // ── tình huống trong trận ──
  hitGood: [['I did it!', 'Mình làm được rồi!'], ["Yes! I'm the best!", 'Yeah! Mình giỏi nhất!']],
  hurt: [['Ouch! That hurts!', 'Ui da! Đau quá!'], ['Ow, ow, ow!', 'Á, á, á!']],
  pant: [["I'm tired.", 'Mình mệt quá.'], ['I need a rest.', 'Mình cần nghỉ một chút.']],
  correct: [['Great job!', 'Giỏi lắm!'], ['Well done!', 'Làm tốt lắm!']],
  wrong: [['Oops! I fell down.', 'Ối! Mình ngã rồi.'], ['Ouch, my nose!', 'Ui, cái mũi của mình!']],
  foeLow: [["You're tired!", 'Bạn mệt rồi kìa!'], ['Give up!', 'Chịu thua đi!']],
  start: [["Let's go!", 'Bắt đầu nào!'], ["I'm ready to fight!", 'Mình sẵn sàng chiến đấu!']],
};
const EVENTS = { hitGood: 1, hurt: 1, pant: 1, correct: 1, wrong: 1, foeLow: 1, start: 1 };

/** cài đặt (game / trang thử đổi được) */
export const TALK = {
  on: true,            // bong bóng chữ + tiếng hiệu ứng
  voiceAll: false,     // trang thử: bật đọc cho mọi con
  gap: 8,              // giây tối thiểu giữa 2 câu của 1 con
  eventGap: 3,         // tình huống trận
  size: 1,             // cỡ bong bóng (nhân thêm)
  gate: () => true,    // game đặt: lúc nào được ĐỌC (không vướng hội thoại, cốt truyện, câu hỏi…)
};
export function setTalkGate(fn) { TALK.gate = fn || (() => true); }

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// ───────── bong bóng 2 dòng (canvas, cache theo câu) ─────────
const TEX = new Map();
function bubbleTex(en, vi) {
  const k = en + '|' + vi; if (TEX.has(k)) return TEX.get(k);
  const fe = '800 46px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', fv = '600 27px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const m = document.createElement('canvas').getContext('2d');
  m.font = fe; const we = m.measureText(en).width; m.font = fv; const wv = m.measureText(vi).width;
  const W = Math.ceil(Math.min(900, Math.max(we, wv) + 56)), H = 132;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H + 22;
  const g = cv.getContext('2d');
  const r = 26, x0 = 4, y0 = 4, w = W - 8, h = H - 8;
  g.beginPath(); g.moveTo(x0 + r, y0); g.arcTo(x0 + w, y0, x0 + w, y0 + h, r); g.arcTo(x0 + w, y0 + h, x0, y0 + h, r);
  g.lineTo(W / 2 + 16, y0 + h); g.lineTo(W / 2 - 4, H + 18); g.lineTo(W / 2 - 18, y0 + h);
  g.arcTo(x0, y0 + h, x0, y0, r); g.arcTo(x0, y0, x0 + w, y0, r); g.closePath();
  g.fillStyle = 'rgba(255,255,255,0.95)'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#2a1e14'; g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const fit = (txt, font, y, col, maxW) => { g.font = font; const tw = g.measureText(txt).width; g.save(); g.translate(W / 2, y); if (tw > maxW) g.scale(maxW / tw, 1); g.fillStyle = col; g.fillText(txt, 0, 0); g.restore(); };
  fit(en, fe, 50, '#1b2a6b', W - 40); fit(vi, fv, 98, '#6a5a4a', W - 40);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.userData.aspect = cv.width / cv.height;
  if (TEX.size > 120) { const f = TEX.keys().next().value; TEX.get(f).dispose(); TEX.delete(f); }
  TEX.set(k, t); return t;
}
function showBubble(u, en, vi, life = 2.6) {
  if (u._talkBubble) u._talkBubble.kill();
  const map = bubbleTex(en, vi), asp = map.userData.aspect;
  const mat = new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false });
  const s = new THREE.Sprite(mat); s.renderOrder = 40; Core.scene.add(s);
  const H = TALK.size * Math.max(0.85, Math.min(1.15, (u.height || 1) * 0.7));   // to vừa đủ đọc trên điện thoại
  let t = 0;
  const off = Core.onTick((dt) => {
    t += dt;
    if (!u.group || !u.group.parent || !u.group.visible) { kill(); return; }
    const p = u.worldTop(V()); p.y += 0.55 + H * 0.5; s.position.copy(p);
    const k = t < 0.18 ? 0.6 + 0.4 * (t / 0.18) : 1;
    s.scale.set(H * asp * k, H * k, 1);
    mat.opacity = t > life - 0.35 ? Math.max(0, (life - t) / 0.35) : 1;
    if (t >= life) kill();
  });
  function kill() { off(); Core.scene.remove(s); mat.dispose(); if (u._talkBubble === B) u._talkBubble = null; }
  const B = { kill }; u._talkBubble = B;
}

// ───────── tiếng hiệu ứng nhỏ (Web Audio) ─────────
const SFX = {
  yawn: () => tone('sine', 420, 260, 0.6, 0.05),
  stretch: () => tone('triangle', 300, 520, 0.4, 0.04),
  scratch: () => { for (let i = 0; i < 3; i++) noise(0.06, 0.04, 3000, 1800, i * 0.12); },
  look: () => tone('sine', 700, 900, 0.12, 0.04),
  tail: () => noise(0.4, 0.05, 1600, 600),
  skip: () => { tone('triangle', 520, 780, 0.1, 0.05); tone('triangle', 620, 900, 0.1, 0.05, 0.25); },
  doze: () => { noise(0.5, 0.035, 500, 300); noise(0.5, 0.03, 420, 260, 0.9); },
  sneeze: () => { tone('sine', 500, 700, 0.25, 0.04); noise(0.18, 0.1, 2600, 900, 0.4); },
  plop: () => tone('sine', 220, 90, 0.18, 0.08),
  spin: () => noise(0.45, 0.05, 900, 2200),
  fly: () => tone('sawtooth', 240, 250, 0.5, 0.015),
  slip: () => { tone('triangle', 800, 300, 0.25, 0.05); tone('sine', 160, 70, 0.15, 0.08, 0.3); },
  proud: () => [523, 659, 784].forEach((f, i) => tone('triangle', f, f, 0.12, 0.04, i * 0.09)),
  shake: () => noise(0.3, 0.05, 1400, 900),
  hiccup: () => tone('sine', 500, 900, 0.08, 0.06),
  think: () => tone('sine', 300, 300, 0.4, 0.03),
  tap: () => { for (let i = 0; i < 3; i++) tone('square', 900, 900, 0.03, 0.03, i * 0.22); },
  roll: () => noise(0.5, 0.05, 700, 1800),
  hide: () => tone('sine', 600, 380, 0.2, 0.04),
  loop: () => noise(0.5, 0.05, 900, 2600),
  splash: () => { noise(0.25, 0.07, 1200, 400); noise(0.2, 0.05, 1500, 500, 0.3); },
  cobra: () => noise(0.6, 0.04, 5000, 4000),
  bounce: () => { tone('sine', 200, 600, 0.12, 0.06); tone('sine', 220, 640, 0.12, 0.05, 0.3); },
  stomp: () => { tone('sine', 120, 60, 0.12, 0.09); tone('sine', 120, 60, 0.12, 0.09, 0.3); },
  flex: () => tone('sawtooth', 110, 160, 0.4, 0.03),
  wiggle: () => tone('triangle', 600, 400, 0.25, 0.04),
  beckon: () => tone('triangle', 500, 750, 0.15, 0.04),
  huff: () => noise(0.25, 0.06, 900, 400),
  mock: () => [700, 560, 700].forEach((f, i) => tone('triangle', f, f, 0.08, 0.04, i * 0.12)),
  jab: () => { noise(0.07, 0.06, 2000, 800); noise(0.07, 0.06, 2000, 800, 0.2); },
  paw: () => noise(0.3, 0.05, 1200, 500),
  buzz: () => tone('sawtooth', 300, 320, 0.5, 0.015),
  boo: () => tone('sawtooth', 200, 140, 0.3, 0.05),
  pebble: () => tone('sine', 900, 500, 0.08, 0.05),
  hitGood: () => [523, 659, 784, 1046].forEach((f, i) => tone('triangle', f, f, 0.1, 0.05, i * 0.08)),
  hurt: () => tone('triangle', 700, 300, 0.3, 0.06),
  pant: () => { noise(0.2, 0.04, 900, 600); noise(0.2, 0.04, 900, 600, 0.35); },
  correct: () => [659, 784].forEach((f, i) => tone('triangle', f, f, 0.12, 0.05, i * 0.1)),
  wrong: () => { tone('triangle', 500, 250, 0.2, 0.05); tone('sine', 140, 60, 0.15, 0.09, 0.25); },
  foeLow: () => tone('triangle', 500, 420, 0.25, 0.04),
  start: () => noise(0.5, 0.07, 400, 200),
};
let _sfxT = 0;
function tone(type, f0, f1, dur, vol, delay = 0) { try { Sfx.synth.tone({ type, f0, f1, dur, vol, delay }); } catch (e) { /* */ } }
function noise(dur, vol, f0, f1, delay = 0) { try { Sfx.synth.noise({ dur, vol, f0, f1, q: 1, delay }); } catch (e) { /* */ } }

// ───────── đọc câu (giọng Pokémon: cao, hơi nhanh) ─────────
let _speak = null;
import('./3d-ui-actions.js').then((m) => { _speak = m.speakEn; }).catch(() => {});
function say(u, en) {
  if (!_speak || !window.speechSynthesis) return;
  if (speechSynthesis.speaking || speechSynthesis.pending) return;       // có ai đang nói → im
  let ok = true; try { ok = TALK.gate(); } catch (e) { ok = false; }
  if (!ok) return;
  const pitch = 1.45 + (((u.id || 1) * 7) % 5) * 0.08;
  _speak(en.replace(/…\s*/g, ', '), { pitch, rate: 0.95, queue: true });
}

/** gọi khi 1 con bắt đầu 1 trò */
export function talk(u, key, { voice = false } = {}) {
  if (!TALK.on || !u) return;
  const now = performance.now() / 1000;
  if (now - _sfxT > 0.25 && SFX[key]) { _sfxT = now; SFX[key](); }
  const L = LINES[key]; if (!L) return;
  const gap = EVENTS[key] ? TALK.eventGap : TALK.gap;
  if (now - (u._talkT || -99) < gap) return;
  u._talkT = now;
  const [en, vi] = pick(L);
  showBubble(u, en, vi);
  if (voice || TALK.voiceAll) say(u, en);
}

setIdleTalk((B, key) => talk(B.u, key, { voice: !!B.voice }));
