/**
 * pkm_test_guard.js — NHẮC / ÉP LÀM BÀI KIỂM TRA (11/12/2026)
 *
 *  Đọc đề mới nhất của lớp (Firestore lop-hoc-thay-tinh: test/test-<lớp>) và kết quả (test_results/<lớp>_<ngày đề>),
 *  giống hệt cách pkm_map.js và test-student.html đang làm.
 *   - Chưa làm  → hiện cảnh báo "Chưa làm bài kiểm tra" (kèm số ngày còn lại).
 *   - Đã làm    → hiện điểm.
 *   - Quá 3 NGÀY kể từ ngày tạo đề mà chưa làm → KHOÁ Bản đồ 3D và 2D, phải làm bài mới chơi tiếp.
 *  Dùng:
 *   pkm.html      <script type="module" src="pkm_test_guard.js?v=...&mode=hall"></script>
 *   3d/3d-game.html <script type="module" src="../pkm_test_guard.js?v=...&mode=3d"></script>
 *  Mạng lỗi: dùng kết quả lần trước (trong 1 ngày); không có thì cho chơi bình thường.
 */
import { initializeApp, getApps } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js';
import { getFirestore, doc, getDoc } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

const MODE = new URL(import.meta.url).searchParams.get('mode') || 'hall';
const LIMIT_DAYS = 3, DAY = 86400000;
const ROOT = MODE === '3d' ? '../' : '';
const TEST_URL = ROOT + 'test-student.html?from=hall';
const CACHE_KEY = 'pkm_test_status';

const app = getApps().find((a) => a.name === 'testGuardApp') || initializeApp({
  apiKey: 'AIzaSyBQ1pPmSdBV8M8YdVbpKhw_DOetmzIMwXU',
  authDomain: 'lop-hoc-thay-tinh.firebaseapp.com',
  projectId: 'lop-hoc-thay-tinh',
  storageBucket: 'lop-hoc-thay-tinh.firebasestorage.app',
  messagingSenderId: '391812475288',
  appId: '1:391812475288:web:ca4c275ac776d69deb23ed',
}, 'testGuardApp');
const db = getFirestore(app);

/** "ddmmyyyy" → mốc giờ (0h ngày đó) */
function parseDate(s) {
  const m = /^(\d{2})(\d{2})(\d{4})$/.exec(String(s || ''));
  return m ? new Date(+m[3], +m[2] - 1, +m[1]).getTime() : 0;
}
const showDate = (s) => { const m = /^(\d{2})(\d{2})(\d{4})$/.exec(String(s || '')); return m ? `${m[1]}/${m[2]}` : (s || '?'); };

/** → { state: 'none' | 'done' | 'todo' | 'overdue', date, score, daysLeft } */
async function fetchStatus() {
  const name = localStorage.getItem('trainerName') || 'Trainer';
  const cls = localStorage.getItem('trainerClass') || '1';
  const snap = await getDoc(doc(db, 'test', `test-${cls}`));
  if (!snap.exists()) return { state: 'none' };
  const data = snap.data();
  const keys = ['mcq', 'listening', 'sentence', 'speaking', 'pronunciation', 'reading', 'chunk', 'matching', 'oddOneOut'];
  const ok = keys.some((k) => { const v = data[k]; return Array.isArray(v) ? v.length > 0 : (v && typeof v === 'object'); });
  if (!data.meta || !ok) return { state: 'none' };          // đề hỏng → coi như không có (giống pkm_map.js)
  const date = data.meta.date || '';
  let done = null;
  const rs = await getDoc(doc(db, 'test_results', `${cls}_${date || 'nodate'}`));
  if (rs.exists()) done = (rs.data().students || {})[name] || null;
  if (done) return { state: 'done', date, score: done.score };
  const created = (data.meta.createdAt && data.meta.createdAt.toMillis && data.meta.createdAt.toMillis()) || parseDate(date) || 0;
  if (!created) return { state: 'todo', date, daysLeft: LIMIT_DAYS };
  const left = created + LIMIT_DAYS * DAY - Date.now();
  return left <= 0 ? { state: 'overdue', date } : { state: 'todo', date, daysLeft: Math.max(1, Math.ceil(left / DAY)) };
}
async function getStatus() {
  try {
    const st = await fetchStatus();
    localStorage.setItem(CACHE_KEY, JSON.stringify({ ...st, at: Date.now() }));
    return st;
  } catch (e) {
    console.warn('[test-guard] không đọc được bài kiểm tra:', e);
    try { const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); if (c && Date.now() - c.at < DAY) return c; } catch (e2) { /* */ }
    return { state: 'none' };
  }
}

// ───────── giao diện ─────────
const css = document.createElement('style');
css.textContent = `
#tg-banner{position:fixed;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 62px);z-index:60;max-width:92vw;
  padding:8px 14px;border-radius:14px;font:800 14px/1.25 Nunito,system-ui,sans-serif;color:#fff;box-shadow:0 4px 14px #0004;cursor:pointer;text-align:center}
#tg-banner.todo{background:#e3350d}#tg-banner.overdue{background:#9b0d0d}#tg-banner.done{background:#1e9e55}
#tg-banner small{display:block;font-weight:700;font-size:12px;opacity:.92}
#tg-modal{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;background:#0009;padding:16px}
#tg-modal .box{max-width:420px;width:100%;background:#fff;border-radius:18px;padding:20px 18px;text-align:center;font:700 15px/1.4 Nunito,system-ui,sans-serif;color:#222}
#tg-modal h3{margin:0 0 8px;font-size:20px;color:#b3120a}
#tg-modal .btns{display:flex;gap:10px;justify-content:center;margin-top:16px;flex-wrap:wrap}
#tg-modal button{border:0;border-radius:12px;padding:10px 16px;font:800 15px Nunito,system-ui,sans-serif;cursor:pointer}
#tg-modal .go{background:#e3350d;color:#fff}#tg-modal .no{background:#e6e6e6;color:#333}`;
document.head.appendChild(css);

function banner(st) {
  if (MODE !== 'hall' || st.state === 'none') return;
  const el = document.createElement('div'); el.id = 'tg-banner'; el.className = st.state;
  if (st.state === 'done') el.innerHTML = `✅ Bài kiểm tra ngày ${showDate(st.date)}: <b>${st.score}/10</b><small>Bấm để xem lại bài</small>`;
  else if (st.state === 'todo') el.innerHTML = `⚠️ Bạn CHƯA LÀM bài kiểm tra ngày ${showDate(st.date)}<small>Còn ${st.daysLeft} ngày — quá hạn sẽ bị khoá Bản đồ 3D/2D. Bấm để làm ngay!</small>`;
  else el.innerHTML = `⛔ Bài kiểm tra ngày ${showDate(st.date)} đã QUÁ HẠN<small>Bản đồ 3D và 2D đang bị khoá — bấm để làm bài</small>`;
  el.onclick = () => { location.href = TEST_URL; };
  document.body.appendChild(el);
}
function modal(st, { canClose }) {
  if (document.getElementById('tg-modal')) return;
  const el = document.createElement('div'); el.id = 'tg-modal';
  el.innerHTML = `<div class="box"><h3>⛔ Chưa làm bài kiểm tra</h3>
    Bài kiểm tra ngày <b>${showDate(st.date)}</b> đã giao hơn ${LIMIT_DAYS} ngày mà bạn chưa làm.<br>
    Hãy làm bài kiểm tra để được chơi tiếp <b>Bản đồ 3D</b> và <b>2D</b> nhé!
    <div class="btns"><button class="go">✏️ Làm bài ngay</button>${canClose ? '<button class="no">Để sau</button>' : `<button class="no">🏠 Về sảnh</button>`}</div></div>`;
  el.querySelector('.go').onclick = () => { location.href = TEST_URL; };
  el.querySelector('.no').onclick = () => { if (canClose) el.remove(); else location.href = ROOT + 'pkm.html'; };
  document.body.appendChild(el);
}
function toast3d(st) {
  const el = document.createElement('div'); el.id = 'tg-banner'; el.className = 'todo';
  el.style.top = 'calc(env(safe-area-inset-top,0px) + 12px)';
  el.innerHTML = `⚠️ Bạn chưa làm bài kiểm tra ngày ${showDate(st.date)}<small>Còn ${st.daysLeft} ngày — quá hạn sẽ bị khoá 3D/2D. Bấm để làm.</small>`;
  el.onclick = () => { location.href = TEST_URL; };
  document.body.appendChild(el); setTimeout(() => el.remove(), 8000);
}

let ST = { state: 'none' };
const locked = () => ST.state === 'overdue';
const isMapLink = (a) => /3d-game\.html|pkm_map\.html/.test(a.getAttribute('href') || '');

if (MODE === 'hall') {
  // chặn vào Bản đồ (toà nhà "Bản đồ thế giới" và 2 lựa chọn 3D / 2D) khi đang bị khoá
  document.addEventListener('pointerdown', (e) => {
    if (!locked()) return;
    if (e.target.closest && e.target.closest('[data-act="map"]')) { e.stopPropagation(); e.preventDefault(); modal(ST, { canClose: true }); }
  }, true);
  document.addEventListener('click', (e) => {
    if (!locked()) return;
    const a = e.target.closest && e.target.closest('a[href]');
    if (a && isMapLink(a)) { e.preventDefault(); e.stopPropagation(); modal(ST, { canClose: true }); }
  }, true);
}
if (MODE === '3d') {
  // bị khoá: nuốt mọi phím để không đi lại được dưới khung thông báo
  const eat = (e) => { if (locked()) { e.stopImmediatePropagation(); if (!/^(F5|F12)$/.test(e.key)) e.preventDefault(); } };
  window.addEventListener('keydown', eat, true); window.addEventListener('keyup', eat, true);
}

ST = await getStatus();
if (MODE === 'hall') { banner(ST); if (locked()) modal(ST, { canClose: true }); }
else { if (locked()) modal(ST, { canClose: false }); else if (ST.state === 'todo') toast3d(ST); }
window.PkmTestGuard = { get status() { return ST; }, refresh: async () => (ST = await getStatus()) };
