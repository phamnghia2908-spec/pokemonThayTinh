/**
 * 3d-playtime.js — Giới hạn thời gian chơi 3D mỗi ngày (chốt 29/11).
 *
 *  - Số phút lấy từ Secret PLAY_MINUTES trên Replit (make-keys.js ghi ra ../play-config.js
 *    thành window.PKM_PLAY_MINUTES). Không có file / không đặt Secret → mặc định 20 phút.
 *    Đặt 0 → tắt giới hạn.
 *  - Chỉ đếm lúc thật sự chơi: trang đang hiện và có chạm/bấm trong 2 phút gần nhất.
 *  - Ngày mới bắt đầu lúc 0h giờ Việt Nam.
 *  - Lưu trong máy (localStorage 't3d_playtime' = {d:'YYYY-MM-DD', s: giây}); được gửi kèm
 *    lên Firebase trong lượt lưu sẵn có (pkm_sync_progress.js), không tốn thêm lượt ghi.
 *  - Còn 1 phút: nhắc + đọc "One minute left!". Hết giờ: tự lưu, dừng game, màn khoá kín màn hình.
 */
const KEY = 't3d_playtime';
const IDLE_SEC = 120;     // không chạm quá 2 phút thì thôi đếm
const SAVE_EVERY = 5;     // giây: ghi vào máy

import { testNoLimit } from './3d-tester.js';
const cfg = Number(window.PKM_PLAY_MINUTES);
export const LIMIT_SEC = (isNaN(cfg) ? 20 : Math.max(0, cfg)) * 60;

/** Ngày hôm nay theo giờ Việt Nam, dạng YYYY-MM-DD */
function today() {
  try { return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }); }
  catch (e) { const d = new Date(Date.now() + 7 * 3600e3); return d.toISOString().slice(0, 10); }
}
function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (v && v.d === today()) return { d: v.d, s: Math.max(0, Number(v.s) || 0) };
  } catch (e) { /* dữ liệu hỏng → coi như 0 */ }
  return { d: today(), s: 0 };
}
function save(st) { try { localStorage.setItem(KEY, JSON.stringify({ d: st.d, s: Math.round(st.s) })); } catch (e) { /* */ } }

export const usedSec = () => load().s;
export const leftSec = () => testNoLimit() ? 1e9 : Math.max(0, LIMIT_SEC - load().s);
export const isOver = () => LIMIT_SEC > 0 && !testNoLimit() && leftSec() <= 0;      // nick thử có thể tắt giới hạn (3d-tester.js)

const fmt = s => { s = Math.ceil(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

let css = false;
function addCss() {
  if (css) return; css = true;
  const st = document.createElement('style');
  st.textContent = `
#pt-lock { position: fixed; inset: 0; z-index: 2147483000; display: flex; align-items: center; justify-content: center;
  background: radial-gradient(ellipse at 50% 40%, #2a3a6e 0%, #121a36 70%); color: #fff; font-family: system-ui, sans-serif;
  touch-action: none; user-select: none; -webkit-user-select: none; padding: 24px; text-align: center; }
#pt-lock .pt-card { max-width: 420px; }
#pt-lock .ic { font-size: 64px; line-height: 1; margin-bottom: 14px; }
#pt-lock h1 { font-size: clamp(22px, 6vw, 30px); margin: 0 0 10px; line-height: 1.25; }
#pt-lock p { font-size: 16px; line-height: 1.5; opacity: .9; margin: 0 0 6px; }
#pt-lock .save { font-size: 14px; opacity: .75; margin-top: 10px; min-height: 20px; }
#pt-lock a { display: inline-block; margin-top: 22px; padding: 14px 26px; border-radius: 999px; background: #ffcb05; color: #1d2340;
  font-weight: 800; font-size: 17px; text-decoration: none; }
#pt-toast { position: fixed; left: 50%; top: 18%; transform: translateX(-50%); z-index: 2147482000; pointer-events: none;
  background: rgba(20,24,48,.92); color: #fff; padding: 14px 22px; border-radius: 16px; font: 700 17px/1.35 system-ui, sans-serif;
  text-align: center; box-shadow: 0 6px 24px rgba(0,0,0,.35); border: 2px solid #ffcb05; transition: opacity .4s; width: max-content; max-width: 88vw; }
#pt-toast small { display: block; font-weight: 500; font-size: 14px; opacity: .85; margin-top: 2px; }
#hud-play:empty { display: none; }
#hud-play.low { color: #ffcb05; font-weight: 800; }`;
  document.head.appendChild(st);
}

function sayEn(text) {
  try {
    if (localStorage.getItem('t3d_say_on') === '0' || !window.speechSynthesis) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US'; u.rate = 0.95;
    const v = parseFloat(localStorage.getItem('t3d_say_vol')); u.volume = isNaN(v) ? 1 : v;
    speechSynthesis.speak(u);
  } catch (e) { /* */ }
}

function toast(html, ms = 5000) {
  addCss();
  const t = document.createElement('div'); t.id = 'pt-toast'; t.innerHTML = html;
  document.body.appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 450); }, ms);
}

let locked = false;
/** Màn khoá kín màn hình: dừng game, tắt tiếng, lưu lên Firebase */
export function lockNow(opts = {}) {
  if (locked) return; locked = true;
  addCss();
  try { speechSynthesis.cancel(); } catch (e) { /* */ }
  window.__t3dFrozen = true;                      // 3d-core.js: dừng vòng cập nhật + vẽ
  try { window.dispatchEvent(new CustomEvent('t3d-timeup')); } catch (e) { /* */ }
  // tắt mọi âm thanh đang phát (WebAudio + thẻ audio)
  document.querySelectorAll('audio,video').forEach(m => { try { m.pause(); } catch (e) { /* */ } });
  try { window.__t3dAudioCtx && window.__t3dAudioCtx.suspend(); } catch (e) { /* */ }
  const el = document.createElement('div');
  el.id = 'pt-lock'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="pt-card">
    <div class="ic">⏰</div>
    <h1>Hết ${Math.round(LIMIT_SEC / 60)} phút chơi hôm nay rồi!</h1>
    <p>Hẹn gặp lại ngày mai nhé 👋</p>
    <p>Thế giới 3D mở lại lúc <b>0 giờ</b>.</p>
    <div class="save">${opts.onLoad ? '' : 'Đang lưu kết quả…'}</div>
    <a href="../pkm.html">Về thị trấn</a>
  </div>`;
  // chặn mọi thao tác xuống game bên dưới (trừ nút Về thị trấn)
  ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'click', 'keydown', 'wheel'].forEach(ev =>
    el.addEventListener(ev, e => { if (!e.target.closest('a')) { e.stopPropagation(); if (ev !== 'touchstart') e.preventDefault(); } }, { passive: false }));
  window.addEventListener('keydown', e => { e.stopPropagation(); e.preventDefault(); }, true);
  (document.body || document.documentElement).appendChild(el);
  if (!opts.onLoad) {
    const msg = el.querySelector('.save');
    const tryS = async (n) => {
      const f = window.savePkmProgressToFirebase;
      if (!f) { if (n < 10) setTimeout(() => tryS(n + 1), 500); else msg.textContent = 'Kết quả đã lưu trong máy ✔'; return; }
      const ok = await f().catch(() => false);
      msg.textContent = ok ? 'Đã lưu kết quả ✔' : 'Kết quả đã lưu trong máy ✔ (sẽ gửi lên khi có mạng)';
    };
    tryS(0);
  }
}

/** Bắt đầu đếm. Gọi càng sớm càng tốt khi mở trang 3D. */
export function startPlaytime() {
  if (!LIMIT_SEC) return;                          // đã tắt giới hạn
  if (isOver()) { const go = () => lockNow({ onLoad: true }); document.body ? go() : addEventListener('DOMContentLoaded', go); return; }
  let lastInput = performance.now(), warned = leftSec() <= 60, acc = 0, last = performance.now();
  ['pointerdown', 'touchstart', 'keydown', 'wheel'].forEach(ev =>
    window.addEventListener(ev, () => { lastInput = performance.now(); }, { passive: true, capture: true }));
  const st = load();
  const tick = () => {
    if (locked) return;
    const now = performance.now(), dt = Math.min(5, (now - last) / 1000); last = now;
    if (st.d !== today()) { st.d = today(); st.s = 0; warned = false; }   // qua 0h khi đang mở
    // đang đánh bài / Trùm (học) thì không trừ giờ chơi — chốt 29/11
    const active = document.visibilityState === 'visible' && (now - lastInput) / 1000 < IDLE_SEC && !window.__t3dLearning;
    if (active) { st.s += dt; acc += dt; }
    const left = Math.max(0, LIMIT_SEC - st.s);
    const chip = document.getElementById('hud-play');
    if (chip) { chip.textContent = `⏱ ${fmt(left)}`; chip.classList.toggle('low', left <= 60); }
    if (acc >= SAVE_EVERY) { acc = 0; save(st); }
    if (!warned && left <= 60) {
      warned = true; save(st);
      toast('⏰ Còn 1 phút nữa là hết giờ chơi!<small>One minute left!</small>', 6000);
      sayEn('One minute left!');
    }
    if (left <= 0) { save(st); lockNow(); }
  };
  setInterval(tick, 1000);
  document.addEventListener('visibilitychange', () => { last = performance.now(); save(st); });
  window.addEventListener('pagehide', () => save(st));
}
