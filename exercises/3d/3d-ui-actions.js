/**
 * 3d-ui-actions.js — Giao diện HOẠT ĐỘNG + CHỌN NHÂN VẬT.
 *
 *  - Bánh xe hoạt động: bấm nút 🎭 → bung tối đa 8 ô theo 2 vòng cung quanh nút.
 *    6 ô luôn có + tối đa 2 ô đổi theo chỗ đứng (bơi / hái quả / ăn / ngủ).
 *  - Thẻ chữ tiếng Anh: "Jump! — I'm jumping. (Nhảy lên)". Đọc to 3 lần đầu mỗi ngày
 *    cho mỗi hoạt động (3d-data-actions.js: SAY_PER_DAY), sau đó chỉ hiện chữ; chạm 🔊 để nghe lại.
 *  - Bảng chọn nhân vật (lần đầu vào game + ☰ → Nhân vật): nam/nữ, màu da, màu tóc, kiểu tóc —
 *    xem trực tiếp trên nhân vật thật (camera kéo lại gần).
 */
import { ACTIONS, GAITS, SAY_PER_DAY } from './3d-data-actions.js';
import { SKINS, HAIRS, STYLES, cleanLook } from './3d-char.js';
import { Sfx } from './3d-sound.js';
import { Speech } from './3d-ui-sound.js';

const $ = id => document.getElementById(id);
const today = () => new Date().toISOString().slice(0, 10);
const fill = (s, f) => String(s).replace('{a}', f ? f.a : 'a fruit').replace('{vi}', f ? f.vi : 'quả');

// ───────────────────────── Đọc to tiếng Anh ─────────────────────────
let voice = null;
function pickVoice() {
  try {
    const vs = speechSynthesis.getVoices();
    voice = vs.find(v => /en[-_]US/i.test(v.lang) && /female|samantha|google us/i.test(v.name)) || vs.find(v => /en[-_]US/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null;
  } catch (e) { voice = null; }
}
try { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; } catch (e) { /* máy không có giọng đọc */ }
/** Đọc to tiếng Anh — theo nút "Giọng đọc" riêng, KHÔNG phụ thuộc âm thanh game */
export function speakEn(text, o = {}) {
  if (!Speech.on()) { o.onend && setTimeout(o.onend, 300); return; }
  try {
    if (!o.queue) speechSynthesis.cancel();
    else if (speechSynthesis.pending) return;        // đã có 1 câu đang chờ → bỏ bớt, tránh dồn hàng dài
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US'; u.rate = o.rate || 0.9; u.pitch = o.pitch || 1.1; u.volume = Speech.vol(); if (voice) u.voice = voice;
    if (o.onend) { let done = false; const f = () => { if (!done) { done = true; o.onend(); } }; u.onend = f; u.onerror = f; setTimeout(f, 800 + text.length * 90); }
    speechSynthesis.speak(u);
  } catch (e) { o.onend && setTimeout(o.onend, 300); }
}
/** Còn được đọc tự động không (N lần đầu mỗi ngày cho mỗi hoạt động) — có thì trừ 1 lượt */
function takeSay(key) {
  let st; try { st = JSON.parse(localStorage.getItem('t3d_say')) || {}; } catch (e) { st = {}; }
  if (st.d !== today()) st = { d: today(), c: {} };
  const n = st.c[key] || 0;
  if (n >= SAY_PER_DAY) return false;
  st.c[key] = n + 1;
  localStorage.setItem('t3d_say', JSON.stringify(st));
  return true;
}

// ───────────────────────── CSS (gói luôn trong file) ─────────────────────────
const CSS = `
#act-wheel { position: fixed; inset: 0; z-index: 45; pointer-events: none; }
#act-wheel.show { pointer-events: auto; }
#act-wheel .aw-dim { position: absolute; inset: 0; background: radial-gradient(circle at var(--cx) var(--cy), rgba(8,18,34,.55) 0, rgba(8,18,34,.25) 220px, rgba(8,18,34,0) 330px); opacity: 0; transition: opacity .18s; }
#act-wheel.show .aw-dim { opacity: 1; }
.aw-b { position: absolute; width: 56px; height: 56px; margin: -28px 0 0 -28px; border-radius: 50%; background: #fff; color: #10203a; border: 3px solid #ffcb05;
  display: flex; flex-direction: column; align-items: center; justify-content: center; font-family: inherit; box-shadow: 0 6px 16px rgba(0,0,0,.35);
  transform: translate(var(--fx), var(--fy)) scale(.2); opacity: 0; transition: transform .22s cubic-bezier(.3,1.5,.6,1), opacity .15s; transition-delay: var(--d); }
#act-wheel.show .aw-b { transform: translate(0, 0) scale(1); opacity: 1; }
.aw-b .e { font-size: 24px; line-height: 1; }
.aw-b .w { font-size: 9.5px; font-weight: 900; margin-top: 2px; white-space: nowrap; letter-spacing: .01em; }
.aw-b.ctx { border-color: #4fc3ff; background: #e9f7ff; }
.aw-b.on { background: #ffcb05; }
#act-cap { position: fixed; z-index: 44; left: 50%; top: calc(64px + var(--sat, 0px)); transform: translate(-50%, -12px); opacity: 0; pointer-events: none;
  background: rgba(255,255,255,.96); color: #10203a; border-radius: 18px; padding: 8px 10px 8px 16px; display: flex; align-items: center; gap: 12px;
  box-shadow: 0 10px 26px rgba(0,0,0,.3); transition: opacity .2s, transform .2s; max-width: calc(100% - 24px); }
#act-cap.show { opacity: 1; transform: translate(-50%, 0); pointer-events: auto; }
#act-cap .ic { font-size: 28px; }
#act-cap .en { font-size: 20px; font-weight: 900; line-height: 1.1; color: #1d4ed8; }
#act-cap .sn { font-size: 13px; font-weight: 800; }
#act-cap .vi { font-size: 12px; font-weight: 800; color: #6b7a90; }
#act-cap button { width: 40px; height: 40px; border-radius: 50%; background: #eaf2ff; color: #1d4ed8; font-size: 18px; flex: none; }
#btn-act.on { background: #ffcb05; color: #3a2a00; opacity: 1; }
#look-ui { position: fixed; z-index: 70; left: 0; right: 0; bottom: 0; transform: translateY(105%); transition: transform .28s;
  background: #13253f; color: #fff; border-radius: 22px 22px 0 0; padding: 14px 14px calc(14px + var(--sab, 0px)); box-shadow: 0 -10px 30px rgba(0,0,0,.35); max-height: 58vh; overflow-y: auto; }
#look-ui.show { transform: translateY(0); }
#look-ui h3 { margin: 0 0 2px; font-size: 18px; font-weight: 900; }
#look-ui .lk-sub { font-size: 12px; color: #b9c7dc; font-weight: 700; margin-bottom: 10px; }
#look-ui .lk-h { font-size: 12px; font-weight: 900; color: #ffcb05; margin: 10px 0 6px; }
#look-ui .lk-row { display: flex; gap: 8px; flex-wrap: wrap; }
#look-ui .lk-g { flex: 1; height: 46px; border-radius: 14px; background: rgba(255,255,255,.1); color: #fff; font-weight: 900; font-size: 15px; }
#look-ui .lk-g.on, #look-ui .lk-s.on { background: #fff; color: #10203a; }
#look-ui .lk-c { width: 40px; height: 40px; border-radius: 50%; border: 3px solid transparent; box-shadow: inset 0 0 0 2px rgba(0,0,0,.25); }
#look-ui .lk-c.on { border-color: #ffcb05; transform: scale(1.08); }
#look-ui .lk-s { height: 38px; padding: 0 14px; border-radius: 19px; background: rgba(255,255,255,.1); color: #fff; font-weight: 800; font-size: 13px; }
#look-ui .lk-ok { width: 100%; height: 50px; margin-top: 14px; border-radius: 16px; background: #ffcb05; color: #3a2a00; font-weight: 900; font-size: 16px; }
body.look-open .map-only:not(#look-ui) { visibility: hidden; }
@media (orientation: landscape) and (max-height: 500px) {
  #look-ui { left: auto; width: min(380px, 46vw); top: 0; border-radius: 22px 0 0 22px; max-height: none; transform: translateX(105%); }
  #look-ui.show { transform: translateX(0); }
}`;

export const Actions = {
  /**
   * ctx = {
   *   context(): { water, fruit:{k,fruit}|null, food:fruit|null, night }  — chỗ đang đứng
   *   run(key, info)  — làm hoạt động (game xử lý nhân vật + Pokémon)
   *   current(): key hoạt động đang lặp (để tô sáng ô)
   *   look: { get(), preview(look), save(look), camera(on) }
   * }
   */
  init(ctx) {
    this.ctx = ctx;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    this.wheel = document.createElement('div'); this.wheel.id = 'act-wheel'; this.wheel.className = 'map-only';
    this.wheel.innerHTML = '<div class="aw-dim"></div>';
    document.body.appendChild(this.wheel);
    this.wheel.querySelector('.aw-dim').onclick = () => this.close();
    this.cap = document.createElement('div'); this.cap.id = 'act-cap'; this.cap.className = 'map-only';
    document.body.appendChild(this.cap);
    const b = $('btn-act');
    if (b) { b.setAttribute('aria-label', 'Hoạt động'); b.onclick = () => (this.isOpen ? this.close() : this.open()); }
    this.gaitAt = {};
  },

  get isOpen() { return this.wheel.classList.contains('show'); },
  close() { this.wheel.classList.remove('show'); $('btn-act')?.classList.remove('on'); },
  open() {
    const c = this.ctx.context();
    const fixed = ACTIONS.filter(a => !a.when);
    const extra = ACTIONS.filter(a => a.when && ((a.when === 'water' && c.water) || (a.when === 'fruit' && c.fruit) || (a.when === 'food' && c.food) || (a.when === 'night' && c.night))).slice(0, 2);
    const list = [...extra, ...fixed];
    const btn = $('btn-act').getBoundingClientRect();
    const cx = btn.left + btn.width / 2, cy = btn.top + btn.height / 2;
    this.wheel.style.setProperty('--cx', cx + 'px'); this.wheel.style.setProperty('--cy', cy + 'px');
    this.wheel.querySelectorAll('.aw-b').forEach(e => e.remove());
    // 2 vòng cung lên trên + sang trái của nút (nút nằm góc phải màn hình)
    const inner = list.slice(0, 3), outer = list.slice(3);
    const place = (arr, R, a0, a1, ring) => arr.forEach((a, i) => {
      const t = arr.length === 1 ? 0.5 : i / (arr.length - 1);
      const ang = (a0 + (a1 - a0) * t) * Math.PI / 180;
      const x = cx + Math.cos(ang) * R, y = cy - Math.sin(ang) * R;
      const el = document.createElement('button');
      el.className = 'aw-b' + (a.when ? ' ctx' : '') + (this.ctx.current() === a.key ? ' on' : '');
      el.style.left = x + 'px'; el.style.top = y + 'px';
      el.style.setProperty('--fx', (cx - x) + 'px'); el.style.setProperty('--fy', (cy - y) + 'px');
      el.style.setProperty('--d', (ring * 60 + i * 30) + 'ms');
      el.innerHTML = `<span class="e">${a.icon}</span><span class="w">${a.word.replace('!', '')}</span>`;
      el.setAttribute('aria-label', `${a.word} — ${fill(a.vi, c.fruit?.fruit || c.food)}`);
      el.onclick = ev => { ev.stopPropagation(); this.close(); this.do(a, c); };
      this.wheel.appendChild(el);
    });
    if (innerHeight < 520) {          // màn ngang thấp: xoè sang trái cho khỏi đè bản đồ nhỏ
      place(inner, 92, 128, 212, 0);
      place(outer, 168, outer.length > 3 ? 124 : 134, outer.length > 3 ? 216 : 206, 1);
    } else {
      place(inner, 92, 98, 172, 0);
      place(outer, 168, outer.length > 3 ? 92 : 104, outer.length > 3 ? 178 : 166, 1);
    }
    requestAnimationFrame(() => { this.wheel.classList.add('show'); $('btn-act').classList.add('on'); });
    Sfx.select && Sfx.select();
  },

  do(a, c) {
    const f = a.key === 'pick' ? c.fruit?.fruit : a.key === 'eat' ? c.food : null;
    const ok = this.ctx.run(a.key, { fruit: c.fruit, food: c.food });
    if (ok === false) return;
    this.caption(a, f);
  },

  /** Thẻ chữ + đọc to (N lần đầu mỗi ngày) */
  caption(a, f, key = a.key) {
    const say = fill(a.say, f);
    this.cap.innerHTML = `<span class="ic">${a.icon}</span><div><div class="en">${fill(a.word, f)}</div><div class="sn">${say}</div><div class="vi">${fill(a.vi, f)}</div></div><button aria-label="Nghe lại">🔊</button>`;
    this.cap.querySelector('button').onclick = () => speakEn(say);
    this.cap.classList.add('show');
    clearTimeout(this._capT);
    this._capT = setTimeout(() => this.cap.classList.remove('show'), 3600);
    if (takeSay(key)) speakEn(say);
  },

  /** Đi bộ / chạy: hiện chữ khi đổi dáng (tối đa mỗi 25 giây 1 lần) */
  gait(kind) {
    const now = performance.now();
    if (now - (this.gaitAt[kind] || -1e9) < 25000 || now - (this.gaitAny || -1e9) < 6000) return;
    this.gaitAt[kind] = now; this.gaitAny = now;
    this.caption(GAITS[kind], null, kind);
  },

  // ───────────── Bảng chọn nhân vật ─────────────
  openLook(first = false) {
    const L = this.ctx.look;
    this.lk = cleanLook(L.get());
    this.lkFirst = first;
    if (!this.lkEl) { this.lkEl = document.createElement('div'); this.lkEl.id = 'look-ui'; this.lkEl.className = 'map-only'; document.body.appendChild(this.lkEl); }
    document.body.classList.add('look-open');
    this.close();
    L.camera(true);
    this.renderLook();
    requestAnimationFrame(() => this.lkEl.classList.add('show'));
  },
  renderLook() {
    const lk = this.lk, L = this.ctx.look;
    const colors = (arr, cur, g) => arr.map((c, i) => `<button class="lk-c ${i === cur ? 'on' : ''}" style="background:${c}" data-g="${g}" data-v="${i}" aria-label="Màu ${i + 1}"></button>`).join('');
    this.lkEl.innerHTML = `
      <h3>${this.lkFirst ? '👋 Chào bạn! Tạo nhân vật của mình nhé' : '🧑 Nhân vật của bạn'}</h3>
      <div class="lk-sub">Chọn xong bấm "Xong". Đổi lại lúc nào cũng được ở ☰ → Nhân vật.</div>
      <div class="lk-row"><button class="lk-g ${lk.g === 'm' ? 'on' : ''}" data-g="g" data-v="m">👦 Bạn nam</button><button class="lk-g ${lk.g === 'f' ? 'on' : ''}" data-g="g" data-v="f">👧 Bạn nữ</button></div>
      <div class="lk-h">Kiểu tóc</div>
      <div class="lk-row">${STYLES[lk.g].map((s, i) => `<button class="lk-s ${i === lk.style ? 'on' : ''}" data-g="style" data-v="${i}">${s.name}</button>`).join('')}</div>
      <div class="lk-h">Màu tóc</div><div class="lk-row">${colors(HAIRS, lk.hair, 'hair')}</div>
      <div class="lk-h">Màu da</div><div class="lk-row">${colors(SKINS, lk.skin, 'skin')}</div>
      <button class="lk-ok">✔ Xong</button>`;
    this.lkEl.querySelectorAll('[data-g]').forEach(b => b.onclick = () => {
      const g = b.dataset.g, v = b.dataset.v;
      if (g === 'g') { if (lk.g !== v) { lk.g = v; lk.style = v === 'm' ? 2 : 0; } }
      else lk[g] = +v;
      L.preview(cleanLook(lk)); Sfx.select && Sfx.select();
      this.renderLook();
    });
    this.lkEl.querySelector('.lk-ok').onclick = () => {
      L.save(cleanLook(lk));
      this.lkEl.classList.remove('show');
      document.body.classList.remove('look-open');
      L.camera(false);
    };
  },
};
