/**
 * 3d-tree-idle.js — HOẠT ĐỘNG KHI ĐỨNG CHỜ TRONG TRẬN (09/12/2026, bản thử)
 *
 *  Thầy duyệt 09/12: trong trận ~40–50% thời gian là chờ trả lời → Pokémon phải "sống", càng nhiều trò càng hài hước càng tốt.
 *  CHỈ LÀ HÌNH ẢNH, không đổi luật game. File RIÊNG, chưa ghép game (thay dần cho 3d-battle-idle.js cũ khi thầy duyệt).
 *
 *  4 lớp:
 *   1. NỀN (luôn chạy, rất nhẹ): thở phập phồng, đung đưa, nhún — mỗi dáng 1 kiểu, 2 con lệch nhịp nhau.
 *   2. NGHỊCH NGỢM (1 con): ngáp, vươn vai, gãi, ngó nghiêng, đuổi đuôi, ngủ gật, hắt xì, nấc cụt, trượt chân, đuổi ruồi…
 *   3. KHIÊU KHÍCH (về phía đối thủ): dậm chân, gồng mình, lắc mông trêu, vẫy gọi, đi qua đi lại, đấm gió, cào đất lấy đà…
 *      + CẶP ĐÔI (cả 2 con): nhìn nhau toé lửa, doạ hù (con kia giật mình), ném sỏi trêu (con kia bị cốc đầu), bắt chước nhau.
 *   4. TÌNH HUỐNG (game gọi): đánh trúng → ăn mừng · bị trúng → đau · máu thấp → thở dốc, run · người chơi trả lời đúng → cổ vũ ·
 *      trả lời sai → ngã dập mặt · đối thủ sắp thua → khinh khỉnh · đầu trận → gầm.
 *
 *  Biến thể theo DÁNG (dùng moveKind của bảng động tác): 2 chân · 4 chân · thân rắn · thân cá · có cánh · thân tròn.
 *  TÍNH CÁCH (mỗi con 1 kiểu, tự chọn theo số Pokédex + hệ, đổi được): Hiếu động · Lười · Nhút nhát · Hung hăng
 *   → cùng lúc chờ mà mỗi con một nết (con lười hay ngáp, ngủ gật; con hung hăng hay dậm chân, gồng…).
 *
 *  Biểu tượng cảm xúc vẽ bằng canvas (không dùng emoji font → máy nào cũng giống nhau): 💤 ♪ 💢 ❗ ❓ … 💡 ❤ 💧 ✨ ⭐ hơi nước, ruồi, sỏi.
 *  Chữ tượng thanh dùng TIẾNG ANH ĐƠN GIẢN (Yawn~, Achoo!, Oops!, Yeah!, Come on!…) để các con học luôn — đổi ở bảng WORDS.
 *
 *  Cách dùng (ghép game sau này):
 *    const duel = idleDuel(meUnit, foeUnit, { typeA, typeB });   // 2 con tự chơi; tự dừng khi gọi duel.pause(true)
 *    duel.pause(true)  // trước khi ra chiêu / trúng đòn (hoặc tự dừng nếu u._moveLock / u._busy bật)
 *    duel.pause(false) // xong lượt
 *    duel.event(unit, 'hitGood' | 'hurt' | 'correct' | 'wrong' | 'foeLow' | 'start');  duel.setLow(unit, true/false)
 *    duel.stop()       // hết trận: trả 2 con về y nguyên
 *  Lưu ý: khi một hoạt động cần tự quay mặt (lắc mông, ngó nghiêng, đuổi đuôi…) file này bật u._moveLock
 *  → vòng "quay mặt về nhau" của trận phải bỏ qua con đó (như bảng động tác).
 */
import { THREE, Core, shake } from './3d-core.js';
import { emit, glow, dust, typeColors, FXU } from './3d-skill.js';
import { moveKind, KIND_VN } from './3d-tree-moves.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);
const C = (c) => new THREE.Color(c);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const ease = {
  out: (k) => 1 - Math.pow(1 - k, 3), in: (k) => k * k * k,
  inOut: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  back: (k) => { const c = 1.7; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); },
};
const hump = (k) => Math.sin(clamp(k, 0, 1) * Math.PI);
const CANCEL = Object.freeze({ cancel: true });
/** cỡ biểu tượng / chữ (nhân thêm) — màn hình điện thoại nhỏ thì tăng */
export let EMK = 1.3;
export function setEmoteScale(k) { EMK = k; }
export { KIND_VN };

/** Chữ tượng thanh (tiếng Anh đơn giản cho các con học) — muốn tiếng Việt thì đổi ở đây */
export const WORDS = {
  yawn: 'Yawn~', achoo: 'Achoo!', pre: 'Ah… ah…', hic: 'Hic!', oops: 'Oops!', ouch: 'Ouch!', yeah: 'Yeah!', come: 'Come on!',
  haha: 'Ha ha!', hmph: 'Hmph!', grr: 'Grr!', bleh: 'Bleh!', great: 'Great!', wow: 'Wow!', sss: 'Sss…', huh: 'Huh?',
  bonk: 'Bonk!', boo: 'Boo!', roar: 'ROAR!', ahh: 'Ahh~', tired: 'Huff…', go: 'Go!', yay: 'Yay!', eek: 'Eek!',
};
/** 11/12: móc NÓI (3d-idle-talk.js tự cài): gọi mỗi khi 1 con bắt đầu 1 trò → bong bóng câu tiếng Anh + tiếng hiệu ứng (+ đọc nếu B.voice) */
let TALK_HOOK = null;
export function setIdleTalk(fn) { TALK_HOOK = fn; }
const talkHook = (B, key) => { if (TALK_HOOK) try { TALK_HOOK(B, key); } catch (e) { /* */ } };
export const MOODS = { hyper: 'Hiếu động', lazy: 'Lười', shy: 'Nhút nhát', bold: 'Hung hăng' };

// ───────────── hình vẽ (canvas, vẽ 1 lần) ─────────────
const TX = {};
function cvTex(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.userData.aspect = w / h; return t;
}
const tex = (k, w, h, d) => TX[k] || (TX[k] = cvTex(w, h, d));
function outline(g, w = 7, col = '#2a1e14') { g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = w; g.strokeStyle = col; g.stroke(); }
function bubble(g, s) {   // bong bóng thoại tròn có đuôi
  g.beginPath(); g.ellipse(s / 2, s * 0.44, s * 0.42, s * 0.36, 0, 0, Math.PI * 2);
  g.moveTo(s * 0.3, s * 0.72); g.lineTo(s * 0.2, s * 0.95); g.lineTo(s * 0.46, s * 0.78);
  g.fillStyle = '#fff'; g.fill(); outline(g, 6);
}
const ICON = {
  z: () => tex('z', 96, 96, (g, s) => { g.font = '900 78px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 10; g.strokeStyle = '#1d2a5c'; g.lineJoin = 'round'; g.strokeText('Z', s / 2, s / 2 + 4); g.fillStyle = '#bfe1ff'; g.fillText('Z', s / 2, s / 2 + 4); }),
  note: (col = '#ff5fa2') => tex('note' + col, 96, 96, (g) => {
    g.beginPath(); g.ellipse(30, 72, 17, 12, -0.4, 0, Math.PI * 2); g.ellipse(70, 62, 17, 12, -0.4, 0, Math.PI * 2);
    g.moveTo(44, 70); g.lineTo(44, 18); g.lineTo(84, 8); g.lineTo(84, 60); g.lineTo(80, 60); g.lineTo(80, 22); g.lineTo(48, 30); g.lineTo(48, 70);
    g.fillStyle = col; g.fill(); outline(g, 6); g.fill(); }),
  anger: () => tex('anger', 96, 96, (g) => {
    g.lineCap = 'round'; g.strokeStyle = '#2a0a0a'; g.lineWidth = 20;
    const arc = (x, y, a) => { g.beginPath(); g.arc(x, y, 20, a, a + Math.PI / 2); g.stroke(); };
    const all = () => { arc(26, 26, 0); arc(70, 26, Math.PI / 2); arc(70, 70, Math.PI); arc(26, 70, -Math.PI / 2); };
    all(); g.strokeStyle = '#ff2a2a'; g.lineWidth = 11; all(); }),
  sweat: () => tex('sweat', 64, 96, (g) => {
    g.beginPath(); g.moveTo(32, 6); g.bezierCurveTo(52, 40, 58, 52, 58, 64); g.arc(32, 64, 26, 0, Math.PI); g.bezierCurveTo(6, 52, 12, 40, 32, 6);
    g.fillStyle = '#7fd0ff'; g.fill(); outline(g, 5, '#1b4f7a'); g.beginPath(); g.ellipse(24, 62, 6, 10, 0.3, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill(); }),
  excl: () => tex('excl', 128, 128, (g, s) => { bubble(g, s); g.fillStyle = '#e0242a'; g.font = '900 72px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', s / 2, s * 0.46); }),
  quest: () => tex('quest', 128, 128, (g, s) => { bubble(g, s); g.fillStyle = '#2a64d8'; g.font = '900 70px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', s / 2, s * 0.46); }),
  dots: () => tex('dots', 128, 128, (g, s) => { bubble(g, s); g.fillStyle = '#333'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(s * (0.32 + i * 0.18), s * 0.46, 8, 0, Math.PI * 2); g.fill(); } }),
  heart: () => tex('heart', 96, 96, (g) => {
    g.beginPath(); g.moveTo(48, 84); g.bezierCurveTo(8, 56, 6, 26, 26, 16); g.bezierCurveTo(38, 10, 46, 18, 48, 28); g.bezierCurveTo(50, 18, 58, 10, 70, 16); g.bezierCurveTo(90, 26, 88, 56, 48, 84);
    g.fillStyle = '#ff4f8b'; g.fill(); outline(g, 6, '#7a0f33'); g.beginPath(); g.ellipse(30, 32, 7, 10, -0.6, 0, Math.PI * 2); g.fillStyle = '#ffd0e0'; g.fill(); }),
  bulb: () => tex('bulb', 96, 128, (g) => {
    const r = g.createRadialGradient(48, 46, 4, 48, 46, 46); r.addColorStop(0, 'rgba(255,250,180,.9)'); r.addColorStop(1, 'rgba(255,240,120,0)'); g.fillStyle = r; g.fillRect(0, 0, 96, 96);
    g.beginPath(); g.arc(48, 46, 26, Math.PI * 0.8, Math.PI * 2.2); g.lineTo(60, 86); g.lineTo(36, 86); g.closePath(); g.fillStyle = '#ffe14a'; g.fill(); outline(g, 6);
    g.fillStyle = '#9aa3b0'; g.fillRect(34, 88, 28, 18); g.strokeRect(34, 88, 28, 18);
    g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(42, 42, 12, Math.PI * 1.1, Math.PI * 1.6); g.stroke(); }),
  spark: () => tex('spark', 64, 64, (g) => { g.translate(32, 32); g.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 7 : 30; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fillStyle = '#fff6b0'; g.shadowColor = '#fff'; g.shadowBlur = 8; g.fill(); }),
  star: () => tex('star', 64, 64, (g) => { g.translate(32, 32); g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 11 : 27; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fillStyle = '#ffe14a'; g.fill(); outline(g, 5, '#7a5200'); }),
  puff: () => tex('puff', 96, 96, (g) => { for (const [x, y, r] of [[34, 56, 22], [56, 50, 26], [46, 34, 20], [66, 66, 16]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.92)'; g.fill(); }
    g.globalCompositeOperation = 'destination-over'; for (const [x, y, r] of [[34, 56, 25], [56, 50, 29], [46, 34, 23], [66, 66, 19]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = 'rgba(120,120,140,.5)'; g.fill(); } }),
  scribble: () => tex('scrib', 96, 96, (g) => { g.lineCap = 'round'; g.strokeStyle = '#3a2a1a'; g.lineWidth = 7;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(20 + i * 22, 20); g.quadraticCurveTo(34 + i * 22, 48, 18 + i * 22, 78); g.stroke(); } }),
  fly: () => tex('fly', 64, 64, (g) => { g.fillStyle = 'rgba(220,240,255,.85)'; g.beginPath(); g.ellipse(22, 22, 14, 8, -0.6, 0, Math.PI * 2); g.ellipse(42, 22, 14, 8, 0.6, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#334'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#1a1a22'; g.beginPath(); g.ellipse(32, 38, 9, 12, 0, 0, Math.PI * 2); g.fill(); }),
  pebble: () => tex('pebble', 64, 64, (g) => { g.beginPath(); g.ellipse(32, 34, 22, 17, 0.3, 0, Math.PI * 2); g.fillStyle = '#9a8f80'; g.fill(); outline(g, 5, '#3d362e');
    g.beginPath(); g.ellipse(25, 28, 7, 4, 0.3, 0, Math.PI * 2); g.fillStyle = '#d8cfc2'; g.fill(); }),
  bolt: () => tex('bolt', 256, 64, (g) => { g.lineJoin = 'miter'; g.beginPath(); g.moveTo(0, 32);
    for (let i = 1; i <= 12; i++) g.lineTo(i * 21.3, i % 2 ? 8 : 56); g.strokeStyle = '#ff8a00'; g.lineWidth = 12; g.stroke(); g.strokeStyle = '#fff6a0'; g.lineWidth = 5; g.stroke(); }),
  tear: () => tex('tear', 48, 64, (g) => { g.beginPath(); g.moveTo(24, 4); g.quadraticCurveTo(44, 36, 24, 58); g.quadraticCurveTo(4, 36, 24, 4); g.fillStyle = '#9fe0ff'; g.fill(); outline(g, 4, '#2a6a9a'); }),
};
/** chữ tượng thanh (nét đậm viền dày kiểu truyện tranh) */
function wordTex(text, col = '#ffe14a') {
  return tex('w:' + text + col, 320, 112, (g, w, h) => {
    g.font = '900 64px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const tw = Math.min(w - 16, g.measureText(text).width); g.save(); g.translate(w / 2, h / 2); g.scale(Math.min(1, (w - 24) / Math.max(1, tw)), 1); g.rotate(-0.06);
    g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#2a1408'; g.strokeText(text, 0, 2); g.fillStyle = col; g.fillText(text, 0, 2); g.restore();
  });
}

// ───────────── sprite bay lên (biểu tượng / chữ / đồ vật) ─────────────
const live = new Set();
function stick(map, pos, size, { life = 1, rise = 0.4, pop = true, rot = 0, spin = 0, fade = 0.3, vel = null, grav = 0, wob = 0, follow = null, op = 1, order = 30 } = {}) {
  const mat = new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, opacity: op, rotation: rot });
  const s = new THREE.Sprite(mat); const asp = map.userData.aspect || 1;
  s.renderOrder = order; s.position.copy(pos); Core.scene.add(s); live.add(s);
  const v = vel ? vel.clone() : V(0, rise / Math.max(0.2, life), 0), base = pos.clone(), ph = R(0, 6); let t = 0;
  const off = Core.onTick((dt) => {
    t += dt; const q = t / life;
    if (follow) { const f = follow(q); if (f) base.copy(f); } else { v.y -= grav * dt; base.addScaledVector(v, dt); }
    s.position.copy(base); if (wob) s.position.x += Math.sin(t * 7 + ph) * wob;
    const k = pop ? (q < 0.18 ? ease.back(q / 0.18) : 1) : 1;
    s.scale.set(size * asp * k, size * k, 1); mat.rotation = rot + spin * t;
    mat.opacity = op * (q > 1 - fade / life ? clamp((1 - q) * life / fade, 0, 1) : 1);
    if (q >= 1) { off(); Core.scene.remove(s); mat.dispose(); live.delete(s); }
  });
  s.userData.kill = () => { off(); Core.scene.remove(s); mat.dispose(); live.delete(s); };
  return s;
}

// ───────────── tư thế (chạy SAU vòng cập nhật hình của game → ép co giãn / nghiêng / lệch mỗi khung) ─────────────
const ALL = new Set();
let postTick = null;
function camAx() {
  const q = Core.camera.quaternion, r = V(1, 0, 0).applyQuaternion(q), u = V(0, 1, 0).applyQuaternion(q);
  const rf = V(r.x, 0, r.z); if (rf.lengthSq() < 1e-6) rf.set(1, 0, 0); rf.normalize();
  return { r, u, rf };
}
function ensurePost() {
  if (postTick) return;
  postTick = Core.onTick((dt) => {
    for (const B of ALL) B._apply(dt);
  });
}

// ───────────── BỘ NÃO 1 con ─────────────
/** tính cách mặc định: theo số Pokédex (cố định mỗi loài) + hệ */
export function moodOf(u, type) {
  const bold = ['fire', 'fighting', 'dragon', 'dark', 'rock', 'ground', 'steel'], lazy = ['normal', 'water', 'ice', 'psychic'], shy = ['fairy', 'ghost', 'bug', 'grass'];
  const h = ((u.id || 1) * 2654435761) >>> 0, r = (h % 1000) / 1000;
  const lean = bold.includes(type) ? 'bold' : lazy.includes(type) ? 'lazy' : shy.includes(type) ? 'shy' : 'hyper';
  return r < 0.55 ? lean : ['hyper', 'lazy', 'shy', 'bold'][h % 4];
}

export function idleBrain(u, { foe = null, type = 'normal', mood = null, auto = true, duel = null, voice = false } = {}) {
  ensurePost();
  const B = {
    u, foe, type, mood: mood || moodOf(u, type), kind: moveKind(u), auto, duel, voice,
    P: { sx: 1, sy: 1, rot: 0, roll: 0, x: 0, y: 0, z: 0, spin: null, face: null, noBase: false, base: 1 },
    t: R(0, 10), low: false, paused: false, acting: null, tok: 0, next: R(0.8, 2.2), _owned: false, _sp: null,
  };
  const P = B.P;
  // ── áp tư thế mỗi khung ──
  B._apply = (dt) => {
    const busy = u._busy || (u._moveLock && !B._lock) || B.paused || !u.group.parent;
    if (busy) { if (B.acting) B.cancel(); if (B._owned) release(); return; }
    B.t += dt;
    // nền: thở / đung đưa theo dáng + tính cách (+ máu thấp: thở dốc)
    const sp = B.mood === 'lazy' ? 0.7 : B.mood === 'hyper' ? 1.35 : 1, t = B.t * sp, lowK = B.low ? 1 : 0;
    let bx = 1, by = 1, br = 0, byo = 0;
    const amp = P.noBase ? 0 : P.base;
    if (amp > 0) {
      const br1 = Math.sin(t * (B.low ? 2.2 : 2.7));
      if (B.kind === 'round') { bx = 1 + br1 * 0.045; by = 1 - br1 * 0.05; byo = B.mood === 'hyper' ? Math.max(0, Math.sin(t * 4.2)) * 0.06 : 0; }
      else if (B.kind === 'serpent') { br = Math.sin(t * 1.5) * 0.07; bx = 1 + Math.sin(t * 3) * 0.03; by = 1 + br1 * 0.025; }
      else if (B.kind === 'fish') { byo = 0.04 + Math.abs(Math.sin(t * 2.2)) * 0.06; br = Math.sin(t * 2.2) * 0.08; }
      else if (B.kind === 'wing') { byo = Math.sin(t * 2.4) * 0.07; bx = 1 + Math.sin(t * 9) * 0.02; }
      else { by = 1 + br1 * 0.022; bx = 1 - br1 * 0.012; br = Math.sin(t * 1.2) * 0.025; if (B.mood === 'hyper') byo = Math.max(0, Math.sin(t * 5)) * 0.035; }
      if (lowK) { by -= 0.03 + Math.max(0, br1) * 0.045; bx += Math.max(0, br1) * 0.03; br += Math.sin(t * 13) * 0.012; }   // thở dốc + run
      bx = 1 + (bx - 1) * amp; by = 1 + (by - 1) * amp; br *= amp; byo *= amp;
    }
    B._owned = true;
    const { r, u: up } = camAx(), h = u.height * 0.5;
    // QUAY QUANH TRỤC ĐỨNG (xoay vòng): hẹp lại – lật mặt – nở ra
    let k = 1;
    if (P.spin !== null) {
      if (!B._sp) B._sp = { v: u.view, f: u.flip };
      const c = Math.cos(P.spin), back = c < 0;
      const vw = back ? (B._sp.v === 'front' ? 'back' : 'front') : B._sp.v, fl = back ? !B._sp.f : B._sp.f;
      if (u.view !== vw || u.flip !== fl) u.setView(vw, fl);
      k = Math.max(0.07, Math.abs(c)); B._lock = true; u._moveLock = true;
    } else if (B._sp) { u.setView(B._sp.v, B._sp.f); B._sp = null; }
    if (P.face) { if (u.view !== P.face.view || u.flip !== P.face.flip) u.setView(P.face.view, P.face.flip); B._lock = true; u._moveLock = true; }
    else if (P.spin === null && B._lock) { B._lock = false; u._moveLock = false; }
    u.sprite.scale.x *= P.sx * bx * k; u.sprite.scale.y *= P.sy * by;
    // nghiêng quanh CHÂN (rot) + lăn quanh TÂM (roll: bù vị trí vì ảnh neo ở chân)
    const th = P.roll;
    u.mat.rotation = P.rot + br + th;
    u.body.position.set(P.x, P.y + byo, P.z);
    if (u.shadow && u.shadow.parent !== u.body) { u.shadow.position.x = P.x; u.shadow.position.z = P.z; }   // bóng theo chân khi đi
    if (th) u.body.position.addScaledVector(r, Math.sin(th) * h).addScaledVector(up, h * (1 - Math.cos(th)));
  };
  function release() {
    B._owned = false; u.mat.rotation = 0; u.body.position.set(0, 0, 0); if (u.shadow && u.shadow.parent !== u.body) { u.shadow.position.x = 0; u.shadow.position.z = 0; }
    if (B._sp) { u.setView(B._sp.v, B._sp.f); B._sp = null; }
    if (B._lock) { B._lock = false; u._moveLock = false; }
  }
  B.reset = () => { Object.assign(P, { sx: 1, sy: 1, rot: 0, roll: 0, x: 0, y: 0, z: 0, spin: null, face: null, noBase: false, base: 1 }); };
  B.cancel = () => { B.tok++; B.acting = null; B.reset(); for (const s of B._props || []) s.userData.kill?.(); B._props = []; };
  /** chạy 1 hoạt động theo khoá (key) — trả về Promise (không ném lỗi) */
  B.play = async (key, extra = {}) => {
    const A = ACT_BY[key]; if (!A || (!okKind(A, B.kind) && !extra.force)) return false;   // trò không hợp dáng (vd cá không dậm chân) → bỏ qua
    if (B.acting) B.cancel();
    const tok = ++B.tok; B.acting = key; B._props = [];
    talkHook(B, key);
    const x = makeCtx(B, tok, extra);
    try { await A.run(x); } catch (e) { if (e !== CANCEL) console.error('[idle]', key, e); }
    if (B.tok === tok) { B.acting = null; B.reset(); B._props = []; }
    return true;
  };
  B.pause = (on) => { B.paused = !!on; if (on && B.acting) B.cancel(); };
  B.stop = () => { B.cancel(); release(); ALL.delete(B); };
  B.setLow = (on) => { B.low = !!on; };
  /** chọn 1 hoạt động ngẫu nhiên hợp dáng + tính cách (không lặp lại 3 trò gần nhất) */
  B.recent = [];
  B.choose = (pool = null) => {
    const list = ACTS.filter((a) => (pool ? pool.includes(a.g) : (a.g === 'solo' || a.g === 'taunt')) && okKind(a, B.kind) && !B.recent.includes(a.key) && (!a.need || a.need(B)));
    let sum = 0; const w = list.map((a) => { const v = (a.w?.[B.mood] ?? 1) * (B.low && a.g === 'taunt' ? 0.3 : 1); sum += v; return v; });
    let r = Math.random() * sum; for (let i = 0; i < list.length; i++) { r -= w[i]; if (r <= 0) return list[i]; }
    return list[0];
  };
  B.tick = (dt) => {   // gọi bởi duel (hoặc tự chạy)
    if (!B.auto || B.paused || B.acting || u._busy || (u._moveLock && !B._lock)) return;
    B.next -= dt; if (B.next > 0) return;
    const g = { hyper: [0.9, 2.2], lazy: [2.4, 4.5], shy: [1.6, 3.4], bold: [1.2, 2.8] }[B.mood];
    B.next = R(g[0], g[1]);
    if (Math.random() < (B.mood === 'lazy' ? 0.35 : 0.18)) return;   // thỉnh thoảng chỉ đứng thở
    if (B.low && Math.random() < 0.5) { B.play('pant'); return; }
    const a = B.choose(); if (!a) return;
    B.recent.push(a.key); if (B.recent.length > 3) B.recent.shift();
    B.play(a.key);
  };
  ALL.add(B);
  return B;
}
const okKind = (a, k) => (!a.only || a.only.includes(k)) && (!a.no || !a.no.includes(k));

// ───────────── ngữ cảnh cho mỗi hoạt động ─────────────
function makeCtx(B, tok, extra) {
  const u = B.u, P = B.P;
  const dead = () => B.tok !== tok;
  const foePos = () => (B.foe ? B.foe.group.position : u.group.position.clone().add(V(3, 0, 0)));
  const x = {
    B, u, P, kind: B.kind, mood: B.mood, type: B.type, foe: B.foe, extra, dead,
    cols: (() => { const c = typeColors(B.type || 'normal'); return [c[0], c[1] || c[0]]; })(),
    /** +1 nếu đối thủ ở bên PHẢI màn hình */
    get side() { const d = V().subVectors(foePos(), u.group.position); return d.dot(camAx().r) >= 0 ? 1 : -1; },
    /** hướng tới đối thủ trên mặt đất */
    get F() { return V().subVectors(foePos(), u.group.position).setY(0).normalize(); },
    get RF() { return camAx().rf; },
    tw(dur, fn) {
      return new Promise((res, rej) => {
        let t = 0; const off = Core.onTick((dt) => {
          if (dead()) { off(); rej(CANCEL); return; }
          t += dt; const k = Math.min(1, t / dur); fn(k, dt, t);
          if (k >= 1) { off(); res(); }
        });
      });
    },
    wait(s) { return x.tw(s, () => {}); },
    /** đầu (trên đỉnh), lệch ngang theo màn hình */
    head(up = 0.12, dx = 0) { const p = u.worldTop(V()); p.y += up; return p.addScaledVector(camAx().r, dx); },
    mid(f = 0.5, dx = 0) { const p = u.worldCenter(V()); p.y += (f - 0.5) * u.height; return p.addScaledVector(camAx().r, dx); },
    feet() { return V().copy(u.group.position).add(V(u.body.position.x, 0, u.body.position.z)); },
    /** biểu tượng cảm xúc trên đầu */
    emote(name, { size = 0.42, life = 1.1, dx = null, up = 0.18, rise = 0.25, arg, ...o } = {}) {
      const map = ICON[name](arg); const sx = dx === null ? -x.side * 0.28 : dx;
      const s = stick(map, x.head(up, sx * Math.max(0.6, u.width)), size * EMK, { life, rise, ...o }); B._props.push(s); return s;
    },
    say(key, { col, size = 0.36, life = 1.1, dx = null, up = 0.32, ...o } = {}) {
      const s = stick(wordTex(WORDS[key] || key, col), x.head(up, (dx === null ? -x.side * 0.15 : dx)), size * EMK, { life, rise: 0.22, ...o }); B._props.push(s); return s;
    },
    notes(n = 3, every = 0.2) { for (let i = 0; i < n; i++) setTimeout(() => { if (!dead()) x.emote('note', { arg: pick(['#ff5fa2', '#4fb6ff', '#ffd02a', '#7be06a']), size: 0.28, dx: R(-0.4, 0.4), life: 1.0, rise: 0.5, wob: 0.06 }); }, i * every * 1000); },
    sweat(n = 1) { for (let i = 0; i < n; i++) x.emote('sweat', { size: 0.2, dx: (i % 2 ? -1 : 1) * R(0.2, 0.4), up: -0.1, life: 0.8, vel: V(R(-0.2, 0.2), 0.6, 0), grav: 2.2, pop: false }); },
    stars(n = 3, dur = 1.2) {   // sao vàng quay quanh đầu (choáng)
      const t0 = Core.time || 0;
      for (let i = 0; i < n; i++) { const a0 = i / n * Math.PI * 2, s = stick(ICON.star(), x.head(0.05), 0.2, { life: dur, pop: true, follow: (q) => { const a = a0 + q * dur * 7, { r } = camAx(); return x.head(0.08 + Math.sin(a) * 0.04).addScaledVector(r, Math.cos(a) * 0.32 * Math.max(0.7, u.width)); } }); B._props.push(s); }
    },
    puff(at, n = 1, { s = 0.3, vel = V(0, 0.6, 0), life = 0.7 } = {}) { for (let i = 0; i < n; i++) B._props.push(stick(ICON.puff(), at.clone().add(V(R(-0.05, 0.05), 0, R(-0.05, 0.05))), s, { life, vel: vel.clone().add(V(R(-0.15, 0.15), R(-0.1, 0.1), 0)), op: 0.9, fade: 0.4, pop: true, order: 29 })); },
    dust(n = 4) { dust(x.feet(), n); },
    /** nhảy lên tại chỗ (cao h, trong dur giây) + nén khi đáp */
    async hop(h = 0.3, dur = 0.34, { land = true, toward = 0 } = {}) {
      const x0 = P.x, z0 = P.z, F = x.F;
      await x.tw(dur, (k) => { P.y = hump(k) * h; P.sy = 1 + 0.12 * hump(k) * (k < 0.5 ? 1 : 0.3); P.sx = 1 - 0.06 * hump(k); P.x = x0 + F.x * toward * k; P.z = z0 + F.z * toward * k; });
      P.y = 0; if (land) { u.squash.set(1.2, 0.82); }
    },
    /** dịch body tới (dx,dz) theo dáng; trả về khi tới */
    async go(to, dur, { gait = true, face = true } = {}) {
      const fx = P.x, fz = P.z; let st = 0;
      if (face) { const d = V(to.x - fx, 0, to.z - fz); if (d.lengthSq() > 1e-4) faceDir(u, d, P); }
      await x.tw(dur, (k, dt) => {
        const e = ease.inOut(k); P.x = fx + (to.x - fx) * e; P.z = fz + (to.z - fz) * e; st += dt;
        if (!gait) return;
        if (B.kind === 'serpent' || B.kind === 'fish') { P.rot = Math.sin(st * 14) * 0.12; P.sx = 1.08; P.sy = 0.92; }
        else if (B.kind === 'round') { P.roll = -(k * 6.283) * Math.sign((to.x - fx) * camAx().rf.x + (to.z - fz) * camAx().rf.z || 1); }
        else if (B.kind === 'wing') { P.y = 0.12 + Math.sin(st * 9) * 0.05; }
        else { P.y = Math.abs(Math.sin(st * 16)) * 0.12; P.rot = Math.sin(st * 16) * 0.05; }
      });
      P.rot = 0; P.roll = 0; P.sx = 1; P.sy = 1; if (B.kind !== 'wing') P.y = 0;
      if (B.kind !== 'wing') dust(x.feet(), 2);
    },
    async home(dur = 0.35) { if (Math.abs(P.x) + Math.abs(P.z) > 0.02) await x.go(V(0, 0, 0), dur); P.face = null; },
    faceAway() { P.face = { view: u.view, flip: !u.flip }; },
    faceFoe() { P.face = null; },
    /** cho 1 vật nhỏ bay (sỏi, ruồi…) */
    prop(map, pos, size, o) { const s = stick(map, pos, size, o); B._props.push(s); return s; },
  };
  return x;
}
function faceDir(u, d, P) {
  // trên màn hình: đi sang phải thì lật mặt sang phải (giữ mặt trước/lưng như hiện tại)
  const sx = d.dot(camAx().r); if (Math.abs(sx) < 1e-3) return;
  P.face = { view: u.view, flip: sx > 0 ? (u.view === 'back' ? false : true) : (u.view === 'back' ? true : false) };
}

// ───────────── DANH SÁCH HOẠT ĐỘNG ─────────────
// g: solo (nghịch ngợm) · taunt (khiêu khích) · pair (cả 2 con) · event (tình huống, game gọi)
// w: trọng số theo tính cách · only/no: giới hạn dáng
export const ACTS = [
  // ═══════ NGHỊCH NGỢM ═══════
  { key: 'yawn', g: 'solo', n: 'Ngáp dài', d: 'Vươn người lên ngáp thật to, chảy nước mắt, rồi rùng mình.', w: { lazy: 4, hyper: 0.6, shy: 1.2, bold: 0.6 },
    async run(x) { const { P } = x; x.say('yawn', { col: '#cfe8ff', life: 1.6 });
      await x.tw(0.7, (k) => { const e = ease.inOut(k); P.sy = 1 + 0.16 * e; P.sx = 1 - 0.08 * e; P.rot = x.side * 0.1 * e; });
      x.emote('tear', { size: 0.13, dx: x.side * 0.12, up: -0.18, life: 0.7, vel: V(0, -0.1, 0), grav: 1.2, pop: false });
      await x.wait(0.45);
      await x.tw(0.35, (k) => { const e = ease.out(k); P.sy = 1.16 - 0.24 * e; P.sx = 0.92 + 0.14 * e; P.rot = x.side * 0.1 * (1 - e); });
      await x.tw(0.4, (k) => { P.sy = 0.92 + 0.08 * k; P.sx = 1.06 - 0.06 * k; P.rot = Math.sin(k * 40) * 0.05 * (1 - k); }); } },
  { key: 'stretch', g: 'solo', n: 'Vươn vai', d: 'Duỗi người cao lên rồi bè ra 2 lần, kêu "Ahh~", lấp lánh sảng khoái.', no: ['fish'], w: { lazy: 2, hyper: 1.2 },
    async run(x) { const { P } = x;
      for (let i = 0; i < 2; i++) {
        await x.tw(0.35, (k) => { const e = ease.out(k); P.sy = 1 + 0.2 * e; P.sx = 1 - 0.1 * e; });
        await x.tw(0.3, (k) => { const e = ease.inOut(k); P.sy = 1.2 - 0.32 * e; P.sx = 0.9 + 0.3 * e; });
      }
      x.say('ahh', { col: '#b8ffb0' }); for (let i = 0; i < 3; i++) x.emote('spark', { size: 0.2, dx: R(-0.5, 0.5), up: R(-0.4, 0), life: 0.6, rise: 0.1 });
      await x.tw(0.3, (k) => { P.sy = 0.88 + 0.12 * k; P.sx = 1.2 - 0.2 * k; }); } },
  { key: 'scratch', g: 'solo', n: 'Gãi ngứa', d: 'Ngứa! Rung bần bật một bên người, nét gãi sột soạt, xong thở phào.', w: { lazy: 1.5, hyper: 1.5 },
    async run(x) { const { P } = x; x.emote('scribble', { size: 0.3, dx: x.side * 0.45, up: -0.45, life: 1.0, rise: 0 });
      await x.tw(1.0, (k, dt, t) => { P.x = Math.sin(t * 60) * 0.025 * x.RF.x; P.z = Math.sin(t * 60) * 0.025 * x.RF.z; P.rot = x.side * (0.12 + Math.sin(t * 30) * 0.04); P.sy = 0.96; });
      P.x = P.z = 0; x.emote('heart', { size: 0.22, life: 0.8 });
      await x.tw(0.35, (k) => { P.rot = x.side * 0.12 * (1 - k); P.sy = 0.96 + 0.04 * k; }); } },
  { key: 'look', g: 'solo', n: 'Ngó nghiêng', d: 'Quay ngoắt sang sau, rồi quay lại, rồi lại ngó — hiện dấu "?" ngơ ngác.', w: { shy: 3, hyper: 1.2 },
    async run(x) { const { P } = x;
      x.faceAway(); u_sq(x); await x.wait(0.45); x.faceFoe(); u_sq(x); await x.wait(0.3); x.faceAway(); u_sq(x);
      x.emote('quest', { size: 0.42, life: 1.0 }); await x.tw(0.6, (k) => { P.rot = Math.sin(k * Math.PI) * 0.1; }); x.faceFoe(); u_sq(x); await x.wait(0.2); } },
  { key: 'tail', g: 'solo', n: 'Đuổi đuôi', d: 'Chạy vòng tròn tại chỗ đuổi theo đuôi mình, nhanh dần, rồi chóng mặt sao quay.', no: ['fish', 'wing'], w: { hyper: 3, bold: 0.8 },
    async run(x) { const { P, u } = x; const rad = Math.max(0.28, u.width * 0.3); let a = 0, prev = null;
      await x.tw(1.5, (k, dt, t) => { a += dt * (6 + 10 * k); const rf = x.RF, fw = V(-rf.z, 0, rf.x);
        const px = Math.cos(a) * rad, pz = Math.sin(a) * rad * 0.6; const w = V().addScaledVector(rf, px).addScaledVector(fw, pz);
        P.x = w.x - rf.x * rad; P.z = w.z - rf.z * rad; if (prev) { const d = V(P.x - prev.x, 0, P.z - prev.z); faceDir(u, d, P); } prev = V(P.x, 0, P.z);
        P.y = Math.abs(Math.sin(t * 18)) * 0.06; if (Math.random() < dt * 8) x.dust(1); });
      P.y = 0; await x.go(V(0, 0, 0), 0.25, { gait: false }); x.faceFoe(); x.stars(3, 1.3);
      await x.tw(1.3, (k) => { P.rot = Math.sin(k * 14) * 0.18 * (1 - k * 0.6); P.sx = 1 + Math.sin(k * 14) * 0.05; }); } },
  { key: 'skip', g: 'solo', n: 'Nhảy chân sáo', d: 'Nhảy tưng tưng 3 cái, nốt nhạc bay lên vui vẻ.', w: { hyper: 3, lazy: 0.4, shy: 0.8 },
    async run(x) { x.notes(3, 0.3);
      for (let i = 0; i < 3; i++) { await x.hop(x.kind === 'fish' ? 0.35 : 0.26, 0.3); if (x.kind !== 'wing') x.dust(2); } } },
  { key: 'doze', g: 'solo', n: 'Ngủ gật', d: 'Gà gật, chữ Z bay lên, gục gục đầu… rồi giật mình tỉnh dậy với dấu "!".', w: { lazy: 4, shy: 0.8, hyper: 0.3, bold: 0.4 },
    async run(x) { const { P } = x; let zt = 0, nod = 0; const side = R(0, 1) < 0.5 ? -1 : 1;
      await x.tw(2.6, (k, dt, t) => { const e = ease.out(Math.min(1, k * 2.5));
        nod = Math.max(0, Math.sin(t * 2.4 - 1)) ** 6;
        P.sy = 1 - 0.07 * e - 0.04 * nod; P.sx = 1 + 0.03 * e; P.rot = side * (0.08 * e + 0.12 * nod); P.base = 0.35;
        zt -= dt; if (zt <= 0) { zt = 0.55; x.emote('z', { size: R(0.16, 0.26), dx: -x.side * 0.35, up: 0, life: 1.4, rise: 0.6, wob: 0.07, pop: true }); } });
      x.emote('excl', { size: 0.42, life: 0.8 }); x.sweat(2); P.base = 1;
      await x.hop(0.3, 0.28); await x.tw(0.3, (k) => { P.rot = side * 0.2 * (1 - k) * Math.sin(k * 20); }); } },
  { key: 'sneeze', g: 'solo', n: 'Hắt xì', d: '"Ah… ah…" ngửa ra 3 nhịp, rồi "ACHOO!" bật về phía trước, bị đẩy lùi, bụi nước bắn.', w: { hyper: 1.5, lazy: 1.5, shy: 1.5, bold: 1 },
    async run(x) { const { P, u } = x; const s = x.side; x.say('pre', { col: '#ffffff', life: 1.1, size: 0.3 });
      for (let i = 0; i < 3; i++) await x.tw(0.32, (k) => { const e = (i + ease.out(k)) / 3; P.rot = s * 0.2 * e; P.sy = 1 + 0.12 * e; P.sx = 1 - 0.05 * e; });
      await x.wait(0.15); x.say('achoo', { col: '#ffe14a', size: 0.46, life: 1.0, dx: s * 0.4 });
      const nose = x.head(-0.15, s * 0.4 * Math.max(0.6, u.width));
      emit({ pos: nose, count: 14, dir: V(x.F.x, 0.15, x.F.z), cone: 0.5, speed: [2, 4], colors: [C('#d8f2ff'), C('#ffffff')], life: [0.25, 0.5], size: [0.12, 0.03], gravity: 4 });
      x.puff(nose, 2, { s: 0.26, vel: V(x.F.x * 1.2, 0.2, x.F.z * 1.2) });
      const F = x.F;
      await x.tw(0.35, (k) => { const e = ease.out(k); P.rot = s * (0.2 - 0.45 * Math.min(1, k * 4)) * (1 - e * 0.6); P.x = -F.x * 0.4 * e; P.z = -F.z * 0.4 * e; P.sy = 0.88 + 0.12 * e; });
      x.dust(4); await x.tw(0.3, (k) => { P.rot = -s * 0.08 * (1 - k); }); await x.home(0.4); } },
  { key: 'plop', g: 'solo', n: 'Ngồi phịch', d: 'Ngồi phịch xuống đất (bụi tung), đung đưa một lúc rồi bật dậy.', only: ['biped', 'quad', 'round'], w: { lazy: 3, hyper: 0.8 },
    async run(x) { const { P } = x;
      await x.tw(0.18, (k) => { P.sy = 1 - 0.24 * ease.in(k); P.sx = 1 + 0.14 * ease.in(k); }); x.dust(6); u_sq(x, 1.15, 0.85);
      await x.tw(1.3, (k, dt, t) => { P.sy = 0.78 + Math.sin(t * 2.5) * 0.015; P.sx = 1.14; P.rot = Math.sin(t * 1.8) * 0.05; });
      await x.hop(0.2, 0.3); P.sx = P.sy = 1; } },
  { key: 'spin', g: 'solo', n: 'Xoay vòng múa', d: 'Xoay tít 2 vòng quanh mình như múa ba lê, nốt nhạc bay ra.', w: { hyper: 2.5, shy: 0.6 },
    async run(x) { const { P } = x; x.notes(4, 0.22);
      await x.tw(1.1, (k) => { P.spin = ease.inOut(k) * Math.PI * 4; P.y = hump(k) * 0.12; }); P.spin = null; P.y = 0; u_sq(x, 1.15, 0.88); await x.wait(0.15); } },
  { key: 'fly', g: 'solo', n: 'Đuổi ruồi', d: 'Một con ruồi vo ve quanh đầu, Pokémon ngó theo, đớp hụt, ruồi bay mất — tức "💢".', w: { hyper: 2, shy: 1.5, bold: 1 },
    async run(x) { const { P, u } = x; const W = Math.max(0.5, u.width); let fly = null;
      const flyAt = (t) => x.head(0.1 + Math.sin(t * 5.3) * 0.15, Math.sin(t * 3.1) * 0.55 * W).add(V(0, 0, Math.cos(t * 4) * 0.1));
      let ft = 0; fly = x.prop(ICON.fly(), flyAt(0), 0.22, { life: 3.4, pop: false, follow: (q) => { ft = q * 3.4; return q < 0.72 ? flyAt(ft) : flyAt(ft).add(V(0, (q - 0.72) * 6, 0)).addScaledVector(camAx().r, (q - 0.72) * 5); } });
      await x.tw(1.6, (k, dt, t) => { const fx = Math.sin(t * 3.1); P.face = { view: u.view, flip: u.view === 'back' ? fx < 0 : fx > 0 }; P.rot = -fx * 0.12; P.sy = 1 + Math.abs(fx) * 0.04; });
      await x.tw(0.25, (k) => { P.y = hump(k) * 0.35; P.sy = 1.15; }); P.y = 0; u_sq(x, 1.2, 0.82);
      await x.wait(0.25); x.faceFoe(); x.emote('anger', { size: 0.3, life: 0.9 });
      await x.tw(0.5, (k, dt, t) => { P.x = Math.sin(t * 50) * 0.02 * x.RF.x; P.z = Math.sin(t * 50) * 0.02 * x.RF.z; }); P.x = P.z = 0; } },
  { key: 'slip', g: 'solo', n: 'Trượt chân', d: 'Đang đứng thì trượt chân ngã lăn quay, "Oops!", giọt mồ hôi, lồm cồm đứng dậy.', no: ['wing', 'fish'], w: { shy: 2, hyper: 1.5, lazy: 1 },
    async run(x) { const { P } = x; const s = pick([-1, 1]);
      await x.tw(0.12, (k) => { P.x = -s * 0.1 * k * x.RF.x; P.z = -s * 0.1 * k * x.RF.z; });
      x.say('oops', { col: '#ffffff' });
      await x.tw(0.28, (k) => { const e = ease.in(k); P.rot = s * 1.45 * e; P.y = hump(k) * 0.12; }); u_sq(x, 1.15, 0.85); x.dust(5); x.sweat(2); x.stars(2, 0.8);
      await x.wait(0.6);
      await x.tw(0.45, (k) => { const e = ease.back(k); P.rot = s * 1.45 * (1 - e); P.y = hump(k) * 0.1; });
      P.rot = 0; await x.home(0.25); } },
  { key: 'proud', g: 'solo', n: 'Ưỡn ngực', d: 'Ưỡn ngực, ngửa mặt tự hào "Hmph!", lấp lánh quanh người.', w: { bold: 2.5, hyper: 1 },
    async run(x) { const { P } = x; x.say('hmph', { col: '#ffcf4a' });
      await x.tw(0.3, (k) => { const e = ease.back(k); P.sy = 1 + 0.1 * e; P.sx = 1 + 0.06 * e; P.rot = x.side * 0.12 * e; });
      for (let i = 0; i < 4; i++) setTimeout(() => !x.dead() && x.emote('spark', { size: R(0.16, 0.26), dx: R(-0.6, 0.6), up: R(-0.6, 0), life: 0.5, rise: 0.05 }), i * 160);
      await x.wait(0.9); await x.tw(0.3, (k) => { P.sy = 1.1 - 0.1 * k; P.sx = 1.06 - 0.06 * k; P.rot = x.side * 0.12 * (1 - k); }); } },
  { key: 'shake', g: 'solo', n: 'Rũ mình', d: 'Rũ người lia lịa như cún vừa tắm, bụi/nước văng tứ tung.', w: { hyper: 1.5, lazy: 1 },
    async run(x) { const { P } = x; const wet = ['water', 'ice'].includes(x.type);
      await x.tw(0.9, (k, dt, t) => { const a = Math.sin(t * 34) * (1 - k * 0.5); P.rot = a * 0.16; P.sx = 1 + Math.abs(a) * 0.06; P.x = a * 0.04 * x.RF.x; P.z = a * 0.04 * x.RF.z;
        if (Math.random() < dt * 22) emit({ pos: x.mid(R(0.3, 0.8)), count: 2, speed: [1.5, 3], colors: wet ? [C('#bfe8ff'), C('#ffffff')] : [C('#c9b48a'), C('#e6d7b0')], life: [0.25, 0.45], size: [0.1, 0.03], gravity: 5 }); });
      P.x = P.z = P.rot = 0; } },
  { key: 'hiccup', g: 'solo', n: 'Nấc cụt', d: 'Nấc cụt "Hic!" — giật nảy lên từng cái bất chợt, mặt ngơ ngác.', w: { shy: 2.5, lazy: 1.5, hyper: 1 },
    async run(x) { const { P } = x;
      for (let i = 0; i < 4; i++) { await x.wait(R(0.25, 0.55)); x.say('hic', { col: '#ffffff', size: 0.26, life: 0.6, dx: R(-0.3, 0.3) });
        await x.tw(0.16, (k) => { P.y = hump(k) * 0.12; P.sy = 1 + 0.12 * hump(k); }); P.y = 0; u_sq(x, 1.08, 0.94); }
      x.emote('quest', { size: 0.34, life: 0.8 }); await x.wait(0.4); } },
  { key: 'think', g: 'solo', n: 'Suy nghĩ', d: 'Nghiêng đầu suy nghĩ "…" (như cùng nghĩ câu trả lời với các con), rồi bóng đèn 💡 bật sáng, nhảy cẫng.', w: { shy: 1.5, lazy: 1.2, hyper: 1.2, bold: 0.8 },
    async run(x) { const { P } = x; x.emote('dots', { size: 0.42, life: 1.4, rise: 0.05 });
      await x.tw(1.4, (k, dt, t) => { P.rot = -x.side * 0.12 * ease.out(Math.min(1, k * 3)) + Math.sin(t * 3) * 0.02; });
      x.emote('bulb', { size: 0.4, life: 1.0, rise: 0.1 }); glow(x.head(0.4), C('#fff3a0'), 1.0, 0.4, { grow: 1.4 });
      await x.hop(0.25, 0.3); P.rot = 0; } },
  { key: 'tap', g: 'solo', n: 'Sốt ruột', d: 'Nhịp nhịp chân sốt ruột, bong bóng "…", rồi thở dài phì một hơi.', no: ['fish', 'serpent'], w: { bold: 2, hyper: 1.5, lazy: 0.5 },
    async run(x) { const { P } = x; x.emote('dots', { size: 0.38, life: 1.3, rise: 0.05 });
      await x.tw(1.4, (k, dt, t) => { const b = Math.max(0, Math.sin(t * 16)); P.y = b * 0.035; P.rot = x.side * 0.05 + b * 0.02; if (b > 0.98 && Math.random() < 0.3) x.dust(1); });
      P.y = 0; x.puff(x.head(-0.1, -x.side * 0.3), 1, { s: 0.25, vel: V(0, 0.3, 0) });
      await x.tw(0.5, (k) => { P.sy = 1 - 0.08 * hump(k); P.sx = 1 + 0.05 * hump(k); P.rot = x.side * 0.05 * (1 - k); }); } },
  { key: 'roll', g: 'solo', n: 'Lộn nhào', d: 'Nhún lấy đà rồi lộn nhào 1 vòng tại chỗ, đáp xuống "Yay!".', only: ['biped', 'quad', 'round'], w: { hyper: 2.5, bold: 0.8 },
    async run(x) { const { P } = x; const s = pick([-1, 1]);
      await x.tw(0.15, (k) => { P.sy = 1 - 0.15 * k; }); P.sy = 1;
      await x.tw(0.6, (k) => { P.roll = s * ease.inOut(k) * Math.PI * 2; P.y = hump(k) * 0.45; });
      P.roll = 0; P.y = 0; u_sq(x, 1.2, 0.82); x.dust(4); x.say('yay', { col: '#9dff7a' }); await x.wait(0.3); } },
  { key: 'hide', g: 'solo', n: 'Thu mình', d: 'Nhút nhát co rúm lại, run run, giọt mồ hôi, rồi ló lên nhìn 2 lần.', w: { shy: 4, lazy: 0.5, bold: 0.1, hyper: 0.3 },
    async run(x) { const { P } = x; x.sweat(1);
      await x.tw(0.25, (k) => { P.sy = 1 - 0.3 * ease.out(k); P.sx = 1 + 0.08 * ease.out(k); });
      await x.tw(0.8, (k, dt, t) => { P.x = Math.sin(t * 45) * 0.012 * x.RF.x; P.z = Math.sin(t * 45) * 0.012 * x.RF.z; });
      for (let i = 0; i < 2; i++) { await x.tw(0.25, (k) => { P.sy = 0.7 + 0.25 * hump(k); }); await x.wait(0.25); }
      x.emote('quest', { size: 0.3, life: 0.7 }); await x.tw(0.3, (k) => { P.sy = 0.7 + 0.3 * ease.back(k); P.sx = 1.08 - 0.08 * k; }); P.x = P.z = 0; } },
  { key: 'loop', g: 'solo', n: 'Nhào lộn trên không', d: 'Con có cánh bay vút lên lộn 1 vòng trên không rồi sà xuống.', only: ['wing'], w: { hyper: 3, bold: 1.5, lazy: 0.5 },
    async run(x) { const { P } = x; const s = x.side;
      await x.tw(1.2, (k) => { const a = ease.inOut(k) * Math.PI * 2, rf = x.RF, rr = 0.6;
        const ox = Math.sin(a) * rr * s, oy = (1 - Math.cos(a)) * rr * 0.9; P.x = rf.x * ox; P.z = rf.z * ox; P.y = oy; P.rot = -a * s; });
      P.rot = 0; P.x = P.z = P.y = 0; x.emote('spark', { size: 0.26, life: 0.6 }); } },
  { key: 'splash', g: 'solo', n: 'Quẫy đuôi', d: 'Con thân cá quẫy đành đạch tại chỗ, bọt nước tung toé (y như Magikarp).', only: ['fish'], w: { hyper: 3, lazy: 2, shy: 2, bold: 2 },
    async run(x) { const { P } = x;
      for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1;
        await x.tw(0.26, (k) => { P.y = hump(k) * 0.42; P.rot = s * 0.7 * Math.sin(k * Math.PI); });
        emit({ pos: x.feet().add(V(0, 0.1, 0)), count: 8, speed: [1.5, 3], dir: V(0, 1, 0), cone: 0.9, colors: [C('#9fd8ff'), C('#ffffff')], life: [0.3, 0.55], size: [0.12, 0.04], gravity: 7 }); }
      P.rot = 0; P.y = 0; } },
  { key: 'cobra', g: 'solo', n: 'Ngóc đầu rắn', d: 'Con thân rắn cuộn lại rồi ngóc cao đầu lắc lư "Sss…".', only: ['serpent'], w: { hyper: 2, lazy: 2, shy: 2, bold: 3 },
    async run(x) { const { P } = x;
      await x.tw(0.35, (k) => { P.sy = 1 - 0.2 * ease.out(k); P.sx = 1 - 0.12 * ease.out(k); });
      x.say('sss', { col: '#c8ff7a' });
      await x.tw(1.4, (k, dt, t) => { const e = ease.back(Math.min(1, k * 3)); P.sy = 0.8 + 0.45 * e; P.sx = 0.88 + 0.02 * e; P.rot = Math.sin(t * 3.5) * 0.14; });
      await x.tw(0.35, (k) => { P.sy = 1.25 - 0.25 * k; P.sx = 0.9 + 0.1 * k; P.rot *= 1 - k; }); } },
  { key: 'bounce', g: 'solo', n: 'Nảy dẻo', d: 'Con thân tròn nảy dẻo như thạch, bẹp ra rồi nảy lên cao dần.', only: ['round'], w: { hyper: 3, lazy: 1.5, shy: 1.5, bold: 1.5 },
    async run(x) { const { P } = x;
      for (let i = 0; i < 3; i++) { await x.tw(0.12, (k) => { P.sy = 1 - 0.3 * k; P.sx = 1 + 0.25 * k; }); await x.tw(0.32 + i * 0.05, (k) => { P.sy = 0.7 + 0.45 * hump(k) + 0.3 * k * (1 - k); P.sx = 1.25 - 0.3 * hump(k); P.y = hump(k) * (0.2 + 0.15 * i); }); P.y = 0; }
      await x.tw(0.4, (k) => { P.sy = 0.8 + 0.2 * ease.back(k); P.sx = 1.2 - 0.2 * k; }); } },

  // ═══════ KHIÊU KHÍCH (về phía đối thủ) ═══════
  { key: 'stomp', g: 'taunt', n: 'Dậm chân', d: 'Dậm chân thình thịch 3 cái, bụi tung, đất rung — cái cuối "💢".', only: ['biped', 'quad', 'round'], w: { bold: 4, hyper: 1, shy: 0.1, lazy: 0.4 },
    async run(x) { const { P } = x;
      for (let i = 0; i < 3; i++) { await x.tw(0.16, (k) => { P.y = ease.out(k) * 0.16; P.sy = 1.08; }); await x.tw(0.08, (k) => { P.y = 0.16 * (1 - k); });
        P.sy = 1; u_sq(x, 1.22, 0.8); x.dust(6); shake(0.04 + i * 0.02, 0.12); await x.wait(0.12); }
      x.emote('anger', { size: 0.34, life: 0.9 }); await x.wait(0.3); } },
  { key: 'flex', g: 'taunt', n: 'Gồng mình', d: 'Gồng người phồng to, rung bần bật, hào quang màu hệ bốc lên, xì hơi trên đầu "Grr!".', w: { bold: 3.5, hyper: 1, shy: 0.2, lazy: 0.4 },
    async run(x) { const { P } = x; x.say('grr', { col: '#ff8a4a' });
      await x.tw(1.3, (k, dt, t) => { const e = ease.out(Math.min(1, k * 2.5)); P.sx = 1 + 0.14 * e; P.sy = 1 - 0.06 * e + Math.sin(t * 40) * 0.01; P.x = Math.sin(t * 55) * 0.015 * x.RF.x; P.z = Math.sin(t * 55) * 0.015 * x.RF.z;
        if (Math.random() < dt * 7) emit({ pos: x.feet().add(V(0, 0.1, 0)), spread: Math.max(0.3, x.u.width * 0.4), flatY: true, count: 3, dir: V(0, 1, 0), cone: 0.2, speed: [1.2, 2.2], colors: x.cols, life: [0.4, 0.7], size: [0.2, 0.04], gravity: -0.5 }); });
      glow(x.mid(0.5), x.cols[0], x.u.height * 1.5, 0.5, { grow: 1.4 }); x.puff(x.head(0, -0.25), 1, { s: 0.22 }); x.puff(x.head(0, 0.25), 1, { s: 0.22 });
      await x.tw(0.3, (k) => { P.sx = 1.14 - 0.14 * k; P.sy = 0.94 + 0.06 * k; P.x = P.z = 0; }); } },
  { key: 'wiggle', g: 'taunt', n: 'Lắc mông trêu', d: 'Quay lưng lại đối thủ, lắc mông qua lại "Bleh!" kèm nốt nhạc, rồi quay lại cười.', no: ['fish', 'serpent'], w: { hyper: 3, bold: 2, shy: 0.3, lazy: 0.6 },
    async run(x) { const { P } = x; x.faceAway(); u_sq(x, 0.9, 1.1); await x.wait(0.15); x.say('bleh', { col: '#ff9ad0' }); x.notes(3, 0.25);
      await x.tw(1.2, (k, dt, t) => { const a = Math.sin(t * 15); P.rot = a * 0.14; P.x = a * 0.06 * x.RF.x; P.z = a * 0.06 * x.RF.z; P.y = Math.abs(a) * 0.03; });
      P.rot = P.x = P.z = P.y = 0; x.faceFoe(); u_sq(x, 0.9, 1.1); x.say('haha', { col: '#ffe14a', size: 0.3 }); await x.wait(0.3); } },
  { key: 'beckon', g: 'taunt', n: 'Vẫy gọi', d: 'Nhảy nhích lên 2 cái về phía đối thủ "Come on!" như rủ "lại đây!", rồi lùi về.', w: { bold: 3, hyper: 2, shy: 0.2 },
    async run(x) { x.say('come', { col: '#ffe14a', size: 0.34, life: 1.3 }); x.emote('excl', { size: 0.34, life: 0.8, dx: x.side * 0.3 });
      await x.hop(0.2, 0.26, { toward: 0.2 }); await x.hop(0.2, 0.26, { toward: 0.2 }); await x.wait(0.25); await x.home(0.4); } },
  { key: 'pace', g: 'taunt', n: 'Đi qua đi lại', d: 'Đi qua đi lại trước mặt đối thủ như hổ rình mồi (rắn trườn, cá nhảy, con tròn lăn).', w: { bold: 2.5, hyper: 2, shy: 0.6, lazy: 0.3 },
    async run(x) { const rf = x.RF, d = 0.5;   // đi ngang theo màn hình (nhìn rõ ở cả góc ngang lẫn góc trận)
      for (const s of [1, -1, 1]) await x.go(rf.clone().multiplyScalar(s * d), 0.55);
      await x.home(0.5); } },
  { key: 'huff', g: 'taunt', n: 'Phì hơi', d: 'Tức giận phì 2 luồng hơi trên đầu, rung người, dấu "💢" to dần.', w: { bold: 3, hyper: 0.8, shy: 0.2, lazy: 0.5 },
    async run(x) { const { P } = x;
      for (let i = 0; i < 2; i++) { x.puff(x.head(-0.05, -0.25), 1, { s: 0.24, vel: V(-0.3, 0.6, 0) }); x.puff(x.head(-0.05, 0.25), 1, { s: 0.24, vel: V(0.3, 0.6, 0) });
        await x.tw(0.35, (k, dt, t) => { P.sy = 1 + 0.06 * hump(k); P.x = Math.sin(t * 60) * 0.015 * x.RF.x; }); }
      x.emote('anger', { size: 0.42, life: 1.0 }); P.x = 0; await x.wait(0.3); } },
  { key: 'mock', g: 'taunt', n: 'Nhảy chế giễu', d: 'Nhảy lò cò sang trái sang phải "Ha ha!" chế giễu đối thủ.', no: ['serpent'], w: { hyper: 3, bold: 1.5, shy: 0.4 },
    async run(x) { x.say('haha', { col: '#ffe14a', life: 1.4 }); x.notes(2, 0.4); const rf = x.RF;
      for (const s of [1, -1, 1, -1]) { const x0 = x.P.x, z0 = x.P.z; await x.tw(0.22, (k) => { x.P.y = hump(k) * 0.2; x.P.x = x0 + rf.x * s * 0.18 * k; x.P.z = z0 + rf.z * s * 0.18 * k; x.P.rot = -s * 0.15 * hump(k); }); }
      x.P.y = 0; await x.home(0.25); } },
  { key: 'jab', g: 'taunt', n: 'Đấm gió', d: 'Đấm gió liên hoàn về phía đối thủ như võ sĩ khởi động, mỗi cú có vệt gió.', only: ['biped'], w: { bold: 3, hyper: 2, shy: 0.2 },
    async run(x) { const { P } = x; const F = x.F;
      for (let i = 0; i < 5; i++) { await x.tw(0.09, (k) => { P.x = F.x * 0.18 * k; P.z = F.z * 0.18 * k; P.rot = -x.side * 0.12 * k; P.sx = 1 + 0.08 * k; });
        emit({ pos: x.mid(R(0.45, 0.7), x.side * 0.45 * Math.max(0.6, x.u.width)), count: 3, dir: V(F.x, 0, F.z), cone: 0.2, speed: [2, 3], colors: [C('#ffffff')], life: [0.12, 0.2], size: [0.14, 0.02], gravity: 0 });
        await x.tw(0.1, (k) => { P.x = F.x * 0.18 * (1 - k); P.z = F.z * 0.18 * (1 - k); P.rot = -x.side * 0.12 * (1 - k); P.sx = 1.08 - 0.08 * k; }); }
      x.say('go', { col: '#ffb84a', size: 0.3 }); await x.wait(0.2); } },
  { key: 'paw', g: 'taunt', n: 'Cào đất lấy đà', d: 'Con 4 chân cào đất ra sau 2 lần như bò tót, cúi đầu nhìn đối thủ, dấu "!".', only: ['quad'], w: { bold: 4, hyper: 2, shy: 0.3, lazy: 0.5 },
    async run(x) { const { P } = x; const F = x.F;
      for (let i = 0; i < 2; i++) { await x.tw(0.3, (k) => { P.rot = x.side * 0.1 * hump(k); P.x = -F.x * 0.06 * hump(k); P.z = -F.z * 0.06 * hump(k); });
        emit({ pos: x.feet().add(V(-F.x * 0.3, 0.1, -F.z * 0.3)), count: 8, dir: V(-F.x, 0.8, -F.z), cone: 0.4, speed: [1.5, 3], colors: [C('#a8834f'), C('#7a5a38')], life: [0.3, 0.6], size: [0.12, 0.05], gravity: 6 }); }
      await x.tw(0.25, (k) => { P.rot = -x.side * 0.12 * k; P.sy = 1 - 0.06 * k; }); x.emote('excl', { size: 0.36, life: 0.8 }); x.puff(x.head(-0.2, x.side * 0.3), 1, { s: 0.2, vel: V(0, 0.2, 0) });
      await x.wait(0.5); await x.tw(0.25, (k) => { P.rot = -x.side * 0.12 * (1 - k); P.sy = 0.94 + 0.06 * k; }); } },
  { key: 'buzz', g: 'taunt', n: 'Bay vòng khiêu khích', d: 'Con có cánh bay sà tới vòng quanh trên đầu đối thủ rồi vụt về.', only: ['wing'], w: { bold: 3, hyper: 3, shy: 0.4 },
    async run(x) { const { P, u } = x; if (!x.foe) return; const to = V().subVectors(x.foe.group.position, u.group.position).setY(0); const rf = x.RF;
      await x.go(to.clone().multiplyScalar(0.75), 0.5); let prev = null;
      await x.tw(1.0, (k) => { const a = k * Math.PI * 2; const p = to.clone().addScaledVector(rf, Math.cos(a + Math.PI) * 0.6).add(V(0, 0, Math.sin(a) * 0.3)); P.x = p.x; P.z = p.z; P.y = 0.5 + Math.sin(a * 2) * 0.1;
        if (prev) faceDir(u, V(p.x - prev.x, 0, p.z - prev.z), P); prev = p; });
      x.say('haha', { col: '#ffe14a', size: 0.3 }); await x.go(V(0, 0, 0), 0.5); x.faceFoe(); P.y = 0; } },

  // ═══════ CẶP ĐÔI (cả 2 con) ═══════
  { key: 'stare', g: 'pair', n: 'Nhìn nhau toé lửa', d: 'Cả 2 con chồm tới nhìn chằm chằm, tia lửa điện nổ lách tách giữa 2 cặp mắt, rồi cùng "Hmph!" quay mặt.', w: { bold: 3, hyper: 1.5, shy: 0.5, lazy: 0.6 },
    async run(x) { const y = x.mate; if (!y) return; const { P } = x; const Q = y.P;
      const lean = (k) => { const e = ease.out(k); P.rot = -x.side * 0.14 * e; Q.rot = -y.side * 0.14 * e; P.x = x.F.x * 0.15 * e; P.z = x.F.z * 0.15 * e; Q.x = y.F.x * 0.15 * e; Q.z = y.F.z * 0.15 * e; P.sy = Q.sy = 1 - 0.05 * e; };
      await x.tw(0.35, lean);
      const a = x.head(-0.2), b = y.head(-0.2), mid = a.clone().add(b).multiplyScalar(0.5);
      const bolt = x.prop(ICON.bolt(), mid, 0.22, { life: 1.4, pop: false, fade: 0.2, follow: () => x.head(-0.2).add(y.head(-0.2)).multiplyScalar(0.5) });
      const L = a.distanceTo(b) * 0.82; const off = Core.onTick(() => { bolt.scale.set(L, 0.2 + Math.random() * 0.12, 1); bolt.material.rotation = Math.random() < 0.5 ? 0 : Math.PI; });
      try { await x.tw(1.3, (k, dt, t) => { if (Math.random() < dt * 10) emit({ pos: mid.clone().add(V(R(-0.3, 0.3), R(-0.1, 0.1), 0)), count: 3, speed: [1, 2.5], colors: [C('#ffe14a'), C('#ff8a00')], life: [0.15, 0.3], size: [0.1, 0.02], gravity: 3 });
        P.x = x.F.x * (0.15 + Math.sin(t * 50) * 0.01); Q.x = y.F.x * (0.15 + Math.sin(t * 47) * 0.01); }); } finally { off(); }
      x.say('hmph', { col: '#ffcf4a', size: 0.3 }); y.say('hmph', { col: '#ffcf4a', size: 0.3 }); x.faceAway(); y.faceAway();
      await x.tw(0.3, (k) => lean(1 - k)); await x.wait(0.5); x.faceFoe(); y.faceFoe(); } },
  { key: 'boo', g: 'pair', n: 'Doạ hù', d: 'Lao vụt tới giữa sân rồi khựng lại "Boo!" — con kia giật nảy mình "Eek!" mồ hôi tuôn; con doạ cười khoái chí rồi về chỗ.', w: { bold: 2.5, hyper: 3, shy: 0.2 },
    async run(x) { const y = x.mate; if (!y) return; const to = V().subVectors(y.u.group.position, x.u.group.position).setY(0);
      await x.go(to.clone().multiplyScalar(0.42), 0.28, { gait: false }); u_sq(x, 0.8, 1.25); x.say('boo', { col: '#ff6a6a', size: 0.42 }); x.dust(5);
      const yP = y.P; y.emote('excl', { size: 0.42, life: 0.9 }); y.say('eek', { col: '#ffffff', size: 0.3, dx: y.side * -0.3 }); y.sweat(3);
      const jump = y.tw(0.45, (k) => { yP.y = hump(k) * 0.5; yP.rot = y.side * 0.25 * hump(k); yP.sy = 1 + 0.2 * hump(k); yP.x = -y.F.x * 0.25 * k; yP.z = -y.F.z * 0.25 * k; });
      await x.wait(0.2); x.say('haha', { col: '#ffe14a', size: 0.32 }); x.notes(2, 0.2);
      await Promise.all([jump, x.tw(0.5, (k, dt, t) => { x.P.rot = Math.sin(t * 25) * 0.08; })]);
      x.P.rot = 0; await Promise.all([x.home(0.45), y.home(0.45)]); } },
  { key: 'pebble', g: 'pair', n: 'Ném sỏi trêu', d: 'Lén ném 1 viên sỏi trúng đầu con kia "Bonk!" (sao quay, "💢"), rồi quay đi huýt sáo giả vờ vô tội.', no: ['fish', 'serpent'], w: { hyper: 3, bold: 2, shy: 0.4, lazy: 0.8 },
    async run(x) { const y = x.mate; if (!y) return;
      await x.tw(0.2, (k) => { x.P.rot = x.side * 0.2 * k; x.P.sy = 1 - 0.06 * k; });
      const a = x.head(-0.2, x.side * 0.3), b = y.head(-0.05); const dur = 0.6;
      await x.tw(0.12, (k) => { x.P.rot = x.side * (0.2 - 0.35 * k); x.P.sy = 0.94 + 0.06 * k; });
      x.prop(ICON.pebble(), a, 0.14, { life: dur, pop: false, spin: 14, fade: 0.05, follow: (q) => a.clone().lerp(b, q).add(V(0, hump(q) * 0.8, 0)) });
      await x.wait(dur);
      y.say('bonk', { col: '#ffffff', size: 0.34 }); y.stars(3, 1.0); u_sq(y, 1.2, 0.8);
      x.P.rot = 0; x.faceAway(); x.notes(3, 0.25);   // giả vờ huýt sáo vô tội
      await y.tw(0.25, (k) => { y.P.sy = 0.85 + 0.15 * k; }); y.emote('anger', { size: 0.4, life: 1.0 });
      await y.tw(0.6, (k, dt, t) => { y.P.x = Math.sin(t * 55) * 0.02 * y.RF.x; y.P.z = Math.sin(t * 55) * 0.02 * y.RF.z; y.P.rot = -y.side * 0.1; });
      y.P.x = y.P.z = y.P.rot = 0; x.faceFoe(); await x.wait(0.2); } },
  { key: 'copy', g: 'pair', n: 'Bắt chước nhau', d: 'Con này nhảy 2 cái, con kia bắt chước y hệt; rồi cả 2 cùng "?" nhìn nhau ngơ ngác.', w: { hyper: 2.5, shy: 1.5, lazy: 1, bold: 1 },
    async run(x) { const y = x.mate; if (!y) return;
      await x.hop(0.25, 0.28); await x.hop(0.35, 0.3); await x.wait(0.2);
      await y.hop(0.25, 0.28); await y.hop(0.35, 0.3); await x.wait(0.15);
      x.emote('quest', { size: 0.36, life: 0.9 }); y.emote('quest', { size: 0.36, life: 0.9 });
      await x.tw(0.6, (k) => { x.P.rot = -x.side * 0.12 * hump(k); y.P.rot = -y.side * 0.12 * hump(k); }); } },

  // ═══════ TÌNH HUỐNG (game gọi) ═══════
  { key: 'hitGood', g: 'event', n: 'Ăn mừng (đánh trúng)', d: 'Nhảy cẫng lên xoay 1 vòng, giấy màu bay, "Yeah!".',
    async run(x) { x.say('yeah', { col: '#ffe14a', size: 0.44 }); x.notes(3, 0.15);
      emit({ pos: x.head(0.1), count: 24, speed: [1.5, 3.5], dir: V(0, 1, 0), cone: 0.8, colors: [C('#ff5fa2'), C('#4fb6ff'), C('#ffd02a'), C('#7be06a')], life: [0.6, 1.0], size: [0.12, 0.08], gravity: 4 });
      await x.tw(0.6, (k) => { x.P.spin = ease.inOut(k) * Math.PI * 2; x.P.y = hump(k) * 0.55; }); x.P.spin = null; x.P.y = 0; u_sq(x, 1.2, 0.82); x.dust(4); await x.hop(0.2, 0.25); } },
  { key: 'hurt', g: 'event', n: 'Đau quá (bị trúng)', d: 'Lắc đầu nguầy nguậy cho tỉnh, "Ouch!", nước mắt lăn, "💢".',
    async run(x) { x.say('ouch', { col: '#ffffff', size: 0.36 }); x.emote('tear', { size: 0.12, dx: 0.15, up: -0.2, life: 0.8, vel: V(0.2, 0.3, 0), grav: 2, pop: false }); x.emote('tear', { size: 0.12, dx: -0.15, up: -0.2, life: 0.8, vel: V(-0.2, 0.3, 0), grav: 2, pop: false });
      await x.tw(0.8, (k, dt, t) => { x.P.rot = Math.sin(t * 28) * 0.16 * (1 - k); x.P.sy = 0.95; }); x.emote('anger', { size: 0.34, life: 0.8 }); x.P.sy = 1; await x.wait(0.3); } },
  { key: 'pant', g: 'event', n: 'Thở dốc (máu thấp)', d: 'Máu thấp: khuỵu xuống thở hồng hộc "Huff…", mồ hôi, chân run, rồi cố gượng đứng thẳng.',
    async run(x) { const { P } = x; x.say('tired', { col: '#cfe8ff', size: 0.3 }); x.sweat(2);
      await x.tw(1.6, (k, dt, t) => { P.sy = 0.86 + Math.sin(t * 7) * 0.04; P.sx = 1.06; P.rot = x.side * 0.08 + Math.sin(t * 22) * 0.015; P.base = 0; });
      await x.tw(0.5, (k) => { P.sy = 0.86 + 0.14 * ease.back(k); P.sx = 1.06 - 0.06 * k; P.rot = x.side * 0.08 * (1 - k); }); P.base = 1; } },
  { key: 'correct', g: 'event', n: 'Cổ vũ (trả lời đúng)', d: 'Các con trả lời đúng: Pokémon nhảy cẫng 2 cái, tim bay lên, "Great!".',
    async run(x) { x.say('great', { col: '#9dff7a', size: 0.42 });
      for (let i = 0; i < 3; i++) setTimeout(() => !x.dead() && x.emote('heart', { size: R(0.18, 0.26), dx: R(-0.4, 0.4), life: 1.0, rise: 0.5, wob: 0.05 }), i * 180);
      await x.hop(0.4, 0.34); await x.hop(0.3, 0.3); } },
  { key: 'wrong', g: 'event', n: 'Ngã dập mặt (trả lời sai)', d: 'Các con trả lời sai: Pokémon ngã sấp mặt kiểu hoạt hình "Oops!", mồ hôi, rồi lồm cồm bò dậy.',
    async run(x) { const { P } = x; const s = x.side; x.say('oops', { col: '#ffffff', size: 0.38 });
      await x.tw(0.3, (k) => { P.rot = -s * 1.5 * ease.in(k); P.y = hump(k) * 0.1; }); u_sq(x, 1.2, 0.85); x.dust(6); x.sweat(2); shake(0.04, 0.12);
      await x.tw(0.7, (k, dt, t) => { P.rot = -s * 1.5 + Math.sin(t * 30) * 0.02; });
      await x.tw(0.5, (k) => { P.rot = -s * 1.5 * (1 - ease.out(k)); P.y = hump(k) * 0.08; }); P.rot = 0; await x.tw(0.3, (k, dt, t) => { P.rot = Math.sin(t * 20) * 0.08 * (1 - k); }); } },
  { key: 'foeLow', g: 'event', n: 'Khinh khỉnh (đối thủ sắp thua)', d: 'Đối thủ sắp thua: quay nửa người, ngửa mặt "Hmph!", lấp lánh tự tin.',
    async run(x) { const { P } = x; x.faceAway(); x.say('hmph', { col: '#ffcf4a' });
      await x.tw(0.3, (k) => { P.rot = x.side * 0.15 * ease.back(k); P.sy = 1 + 0.06 * k; }); x.emote('spark', { size: 0.26, life: 0.6 }); x.emote('spark', { size: 0.2, dx: 0.4, life: 0.6 });
      await x.wait(0.9); await x.tw(0.3, (k) => { P.rot = x.side * 0.15 * (1 - k); P.sy = 1.06 - 0.06 * k; }); x.faceFoe(); } },
  { key: 'start', g: 'event', n: 'Gầm khởi đầu (vào trận)', d: 'Đầu trận: dậm mạnh, gầm "ROAR!", vòng sóng âm toả ra, đất rung.',
    async run(x) { const { P } = x;
      await x.tw(0.25, (k) => { P.sy = 1 - 0.15 * k; P.sx = 1 + 0.08 * k; P.rot = x.side * 0.1 * k; });
      x.say('roar', { col: '#ff6a3a', size: 0.5, life: 1.2 }); shake(0.08, 0.3); x.dust(8);
      for (let i = 0; i < 3; i++) setTimeout(() => { if (x.dead()) return; const rg = glow(x.head(-0.3, x.side * 0.3), x.cols[0], 0.6 + i * 0.3, 0.45, { grow: 2.4 }); }, i * 140);
      await x.tw(0.8, (k, dt, t) => { P.sy = 0.85 + 0.27 * ease.back(Math.min(1, k * 3)); P.sx = 1.08 - 0.06 * k; P.rot = -x.side * 0.12 + Math.sin(t * 50) * 0.015; });
      await x.tw(0.3, (k) => { P.sy = 1.12 - 0.12 * k; P.sx = 1.02 - 0.02 * k; P.rot = -x.side * 0.12 * (1 - k); }); } },
];
export const ACT_BY = Object.fromEntries(ACTS.map((a) => [a.key, a]));
export const ACT_GROUPS = [['solo', 'Nghịch ngợm'], ['taunt', 'Khiêu khích'], ['pair', 'Cặp đôi (2 con)'], ['event', 'Tình huống (game gọi)']];
function u_sq(x, sx = 1.08, sy = 0.92) { x.u.squash.set(sx, sy); }

// ───────────── CẶP ĐẤU: 2 con tự chơi + trò cặp đôi ─────────────
/**
 * idleDuel(a, b, { typeA, typeB, moodA, moodB, pairChance }) → điều khiển 2 con trong lúc chờ.
 *  Mỗi khung tự chọn trò; thỉnh thoảng (pairChance) cả 2 cùng chơi 1 trò cặp đôi.
 */
export function idleDuel(a, b, { typeA = 'normal', typeB = 'normal', moodA = null, moodB = null, pairChance = 0.18, auto = true } = {}) {
  const A = idleBrain(a, { foe: b, type: typeA, mood: moodA, auto }), Bb = idleBrain(b, { foe: a, type: typeB, mood: moodB, auto });
  const D = { A, B: Bb, auto, paused: false };
  let pairT = R(3, 6);
  const brainOf = (u) => (u === a ? A : u === b ? Bb : null);
  D.pair = async (key, starter = A) => {
    const other = starter === A ? Bb : A; const act = ACT_BY[key]; if (!act) return;
    if (!okKind(act, starter.kind)) return;
    starter.cancel(); other.cancel();
    const tok1 = ++starter.tok, tok2 = ++other.tok; starter.acting = other.acting = key; starter._props = []; other._props = [];
    talkHook(starter, key);
    const x = makeCtx(starter, tok1, {}), y = makeCtx(other, tok2, {}); x.mate = y; y.mate = x;
    try { await act.run(x); } catch (e) { if (e !== CANCEL) console.error('[idle pair]', key, e); }
    for (const [br, tk] of [[starter, tok1], [other, tok2]]) if (br.tok === tk) { br.acting = null; br.reset(); br._props = []; }
  };
  D.event = (u, key) => { const br = brainOf(u); if (br && !br.paused) return br.play(key); };
  D.setLow = (u, on) => { const br = brainOf(u); if (br) br.setLow(on); };
  D.pause = (on) => { D.paused = !!on; A.pause(on); Bb.pause(on); };
  D.setAuto = (on) => { D.auto = A.auto = Bb.auto = !!on; };
  D.stop = () => { off(); A.stop(); Bb.stop(); };
  const off = Core.onTick((dt) => {
    if (!D.auto || D.paused) return;
    pairT -= dt;
    if (pairT <= 0) {                       // tới giờ trò cặp đôi: chờ cả 2 rảnh (không cho bắt trò mới)
      if (A.acting || Bb.acting) { if (pairT < -4) pairT = R(5, 9); return; }
      pairT = R(6, 11);
      if (Math.random() < pairChance * 3) {
        const st = Math.random() < 0.5 ? A : Bb, list = ACTS.filter((x) => x.g === 'pair' && okKind(x, st.kind) && okKind(x, (st === A ? Bb : A).kind));
        if (list.length) { let sum = 0; const w = list.map((x) => (sum += x.w?.[st.mood] ?? 1)); const r = Math.random() * sum; const p = list[w.findIndex((v) => v >= r)]; D.pair(p.key, st); return; }
      }
    }
    A.tick(dt); Bb.tick(dt);
  });
  return D;
}
