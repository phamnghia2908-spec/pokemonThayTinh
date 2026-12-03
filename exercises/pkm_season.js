/**
 * pkm_season.js — MÙA MỚI · GÓI QUÀ TÂN THỦ · QUÀ ĐĂNG NHẬP LIÊN TIẾP (chốt 03/12/2026). Dùng chung 2D (pkm.html) + 3D.
 *
 *  MÙA MỚI (thầy cô bật):
 *   - Firestore: collection "game_config", doc "season", field  season = 2  (số mùa; tăng lên là sang mùa mới)
 *     (dự phòng: đặt  window.GAME_SEASON = 2  trong global-config.js)
 *   - Học sinh vào game: số mùa của nick < số mùa hiện tại →
 *       1) SAO LƯU toàn bộ dữ liệu cũ lên Firebase (field backup_s<mùa cũ> trong doc pokemonsuper của nick) — lưu không được thì KHÔNG xoá;
 *       2) đưa về 0: túi Pokémon, KN, DV, đá, đồ, cấp chiêu, cốt truyện, Cây Thế Giới, nhiệm vụ…
 *          GIỮ LẠI lịch sử học: bài đã qua, kết quả, chuỗi ngày học, nhân vật, thời gian chơi hôm nay;
 *       3) thông báo "Mùa mới" + mở GÓI QUÀ TÂN THỦ.
 *  GÓI QUÀ TÂN THỦ (nick mới / sau khi sang mùa): hộp quà rung → bấm → nổ ra 300 DV, 200 KN, 2 Đá Tiến Hoá
 *   → chọn 1 Pokémon khởi đầu (Bulbasaur / Charmander / Squirtle) Lv.1.
 *  QUÀ ĐĂNG NHẬP: ngày thứ n liên tiếp nhận 2 → 20 DV và KN (tăng đều, tối đa từ ngày 20). Lỡ 1 ngày → lùi về một nửa.
 *  Lưu: pkm_season, pkm_newbie, pkm_login (đồng bộ Firebase qua pkm_sync_progress.js)
 */
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getFirestore, doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const CFG = {
  apiKey: "AIzaSyCCVdzWiiFvcWiHVJN-x33YKarsjyziS8E", authDomain: "pokemon-capture-10d03.firebaseapp.com", projectId: "pokemon-capture-10d03",
  storageBucket: "pokemon-capture-10d03.firebasestorage.app", messagingSenderId: "1068125543917", appId: "1:1068125543917:web:57de4365ee56729ea8dbe4",
};
const app = getApps().length ? getApp() : initializeApp(CFG);
const db = getFirestore(app);

const NEWBIE = { dv: 300, kn: 200, stones: 2, starters: [1, 4, 7] };
const LOGIN_MAX = 20;
/** quà ngày thứ n liên tiếp: 2 → 20 */
export const loginGift = n => Math.round(2 + (Math.min(n, LOGIN_MAX) - 1) * 18 / (LOGIN_MAX - 1));
// dữ liệu bị đưa về 0 khi sang mùa mới
const RESET_KEYS = ['pkm_inventory', 'pkm_global_exp', 'pkm_global_dv', 'pkm_equipped', 'pkm_owned_ids', 'pkm_garden_state', 'pkm_evo_stones',
  't3d_badges', 't3d_gym', 't3d_fruits', 't3d_friend', 't3d_vquest', 't3d_vstreak', 't3d_dex', 't3d_medals', 't3d_medal_sets',
  't3d_rocket_day', 't3d_buddy', 't3d_dig', 't3d_chest', 't3d_skill_lv', 't3d_stamina', 't3d_wtree', 't3d_story', 't3d_eggs', 't3d_dquest',
  't3d_lead_uid', 't3d_lead', 'pkm_login', 't3d_marks_rare', 't3d_home'];
const BACKUP_KEYS = [...new Set([...RESET_KEYS, 'pkm_passed_maps', 'pkm_streak_days', 'pkm_last_play_date', 'result_battle', 'pkm_skill_scores',
  't3d_look', 'pkm_lv_v2'])];
const NATURES = ['quick', 'strong', 'loyal', 'lively', 'smart', 'lucky', 'gentle', 'focus'];
const NAT_VI = { quick: '⚡ Nhanh nhẹn', strong: '💪 Mạnh mẽ', loyal: '🛡️ Trung thành', lively: '🔥 Hiếu động', smart: '🧠 Thông minh', lucky: '🍀 May mắn', gentle: '🌿 Hiền lành', focus: '🎯 Tập trung' };
const IMG = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
const NAMES = { 1: 'Bulbasaur', 4: 'Charmander', 7: 'Squirtle' };
const TYPES = { 1: 'grass', 4: 'fire', 7: 'water' };
const BASE = { 1: { hp: 45, atk: 49, def: 49, sAtk: 65 }, 4: { hp: 39, atk: 52, def: 43, sAtk: 60 }, 7: { hp: 44, atk: 48, def: 65, sAtk: 50 } };
const HEIGHT = { 1: 7, 4: 6, 7: 5 };

const num = k => parseInt(localStorage.getItem(k), 10) || 0;
const add = (k, n) => localStorage.setItem(k, String(num(k) + n));
const vnDay = (off = 0) => { const d = new Date(Date.now() + 7 * 3600e3 + off * 86400e3); return d.toISOString().slice(0, 10); };
const docId = () => `${(localStorage.getItem('trainerName') || 'trainer').toLowerCase().trim()}-${localStorage.getItem('trainerClass') || '0'}`;
const save = () => { try { return window.savePkmProgressToFirebase?.(); } catch (e) { return null; } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ───────── giao diện chung ─────────
const CSS = `
#ssn { position: fixed; inset: 0; z-index: 2147483000; display: none; align-items: center; justify-content: center; flex-direction: column; text-align: center; color: #fff;
  background: radial-gradient(circle at 50% 40%, rgba(58,96,200,.97), rgba(6,10,26,.99) 70%); font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; overflow: hidden; }
#ssn.show { display: flex; }
#ssn h2 { font-size: 28px; font-weight: 900; margin: 6px 16px; } #ssn p { font-size: 16px; font-weight: 700; margin: 6px 20px; color: #dfe8ff; max-width: 520px; line-height: 1.45; }
#ssn .go { margin-top: 18px; height: 56px; min-width: 220px; border: 0; border-radius: 18px; background: #ffcb05; color: #3a2a00; font-weight: 900; font-size: 18px; cursor: pointer; }
#ssn .box { position: relative; width: 170px; height: 150px; cursor: pointer; border: 0; background: none; animation: ssnShake 1.2s ease-in-out infinite; }
#ssn .box .b { position: absolute; left: 10px; right: 10px; bottom: 0; height: 100px; border-radius: 10px; background: linear-gradient(135deg, #ff5a7a, #d8264a); box-shadow: 0 12px 40px rgba(255,90,122,.5); }
#ssn .box .l { position: absolute; left: 0; right: 0; top: 18px; height: 36px; border-radius: 10px; background: linear-gradient(135deg, #ff7a94, #e23a5c); transition: transform .5s cubic-bezier(.3,1.6,.5,1), opacity .5s; }
#ssn .box .r1 { position: absolute; left: 50%; top: 18px; bottom: 0; width: 22px; margin-left: -11px; background: #ffd84a; }
#ssn .box .r2 { position: absolute; left: 50%; top: -6px; width: 70px; height: 34px; margin-left: -35px; }
#ssn .box .r2::before, #ssn .box .r2::after { content: ''; position: absolute; top: 4px; width: 32px; height: 26px; border: 7px solid #ffd84a; border-radius: 50% 50% 0 50%; }
#ssn .box .r2::before { left: 0; transform: rotate(-20deg); } #ssn .box .r2::after { right: 0; transform: rotate(110deg); }
#ssn .box.open { animation: none; } #ssn .box.open .l, #ssn .box.open .r2 { transform: translateY(-140px) rotate(-25deg); opacity: 0; }
@keyframes ssnShake { 0%,100% { transform: rotate(0) scale(1); } 20% { transform: rotate(-7deg) scale(1.03); } 40% { transform: rotate(7deg); } 60% { transform: rotate(-4deg) scale(1.05); } 80% { transform: rotate(3deg); } }
#ssn .conf { position: absolute; width: 10px; height: 14px; border-radius: 2px; top: 45%; left: 50%; animation: ssnConf 1.4s ease-out forwards; }
@keyframes ssnConf { to { transform: translate(var(--x), var(--y)) rotate(var(--r)); opacity: 0; } }
#ssn .items { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-top: 16px; min-height: 90px; }
#ssn .it { width: 110px; padding: 10px 6px; border-radius: 18px; background: rgba(255,255,255,.12); border: 2px solid rgba(255,255,255,.25); font-weight: 900; animation: ssnPop .5s cubic-bezier(.2,1.6,.4,1); }
#ssn .it .ic { font-size: 40px; display: block; } #ssn .it small { display: block; font-size: 12px; color: #c7d3ff; }
@keyframes ssnPop { from { transform: scale(.2); opacity: 0; } to { transform: scale(1); opacity: 1; } }
#ssn .pick { display: flex; gap: 10px; margin-top: 14px; }
#ssn .pick button { width: 120px; border: 2px solid rgba(255,255,255,.3); border-radius: 18px; background: rgba(255,255,255,.1); color: #fff; font-weight: 900; padding: 8px 4px; cursor: pointer; animation: ssnPop .5s; }
#ssn .pick img { width: 96px; height: 96px; image-rendering: pixelated; display: block; margin: 0 auto; }
#ssn .mon { width: 160px; height: 160px; image-rendering: pixelated; animation: ssnPop .6s; }
#ssn .dots { display: flex; gap: 4px; justify-content: center; flex-wrap: wrap; max-width: 330px; margin: 10px auto 0; }
#ssn .dots i { width: 13px; height: 13px; border-radius: 7px; background: rgba(255,255,255,.18); } #ssn .dots i.on { background: #ffcb05; } #ssn .dots i.now { background: #3ddc84; box-shadow: 0 0 10px #3ddc84; }
`;
let ov = null;
function overlay() {
  if (ov) return ov;
  const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
  ov = document.createElement('div'); ov.id = 'ssn'; ov.setAttribute('role', 'dialog');
  document.body.appendChild(ov);
  return ov;
}
function show(html) { const o = overlay(); o.innerHTML = html; o.classList.add('show'); return o; }
function hide() { ov && ov.classList.remove('show'); }
function confetti(o) {
  const cols = ['#ffcb05', '#ff5a7a', '#5ab0ff', '#3ddc84', '#c07aff', '#fff'];
  for (let i = 0; i < 46; i++) {
    const c = document.createElement('i'); c.className = 'conf';
    const a = Math.random() * Math.PI * 2, r = 140 + Math.random() * 260;
    c.style.cssText = `background:${cols[i % cols.length]};--x:${Math.cos(a) * r}px;--y:${Math.sin(a) * r - 80}px;--r:${Math.random() * 720}deg`;
    o.appendChild(c); setTimeout(() => c.remove(), 1500);
  }
}
const waitClick = el => new Promise(r => el.addEventListener('click', r, { once: true }));

// ───────── mùa mới ─────────
async function currentSeason() {
  try {
    const s = await getDoc(doc(db, 'game_config', 'season'));
    if (s.exists() && +s.data().season > 0) return { season: +s.data().season, msg: s.data().message || '' };
  } catch (e) { /* không đọc được → dùng global-config.js */ }
  return { season: +(window.GAME_SEASON || 1) || 1, msg: window.GAME_SEASON_MSG || '' };
}
async function checkSeason() {
  const { season, msg } = await currentSeason();
  const mine = num('pkm_season') || 1;
  if (!localStorage.getItem('pkm_season')) localStorage.setItem('pkm_season', String(Math.min(mine, season)));
  if (season <= mine) return false;
  // 1) sao lưu
  const snap = {};
  BACKUP_KEYS.forEach(k => { const v = localStorage.getItem(k); if (v != null) snap[k] = v; });
  try {
    await setDoc(doc(db, 'pokemonsuper', docId()), { ['backup_s' + mine]: { at: new Date().toISOString(), data: JSON.stringify(snap) } }, { merge: true });
  } catch (e) { console.warn('[season] chưa sao lưu được — để lần sau', e); return false; }
  // 2) đưa về 0 (ghi giá trị rỗng chứ không xoá, để Firebase cũng được ghi đè)
  RESET_KEYS.forEach(k => {
    const v = localStorage.getItem(k); if (v == null) return;
    let empty = '0';
    try { const j = JSON.parse(v); empty = Array.isArray(j) ? '[]' : (j && typeof j === 'object') ? '{}' : typeof j === 'number' ? '0' : ''; } catch (e) { empty = /^\d+$/.test(v) ? '0' : ''; }
    if (empty === '') localStorage.removeItem(k); else localStorage.setItem(k, empty);
  });
  localStorage.setItem('pkm_season', String(season));
  localStorage.setItem('pkm_newbie', 'pending');
  await save();
  // 3) thông báo
  const o = show(`<div style="font-size:70px">🎉</div><h2>MÙA ${season} BẮT ĐẦU!</h2>
    <p>${msg || 'Hành trình mới bắt đầu — mọi người cùng xuất phát lại từ đầu, công bằng cho tất cả!'}</p>
    <p>Bài đã học và kết quả học tập của bạn vẫn được giữ nguyên. Dữ liệu mùa trước đã được cất an toàn.</p>
    <button class="go">Nhận gói quà tân thủ 🎁</button>`);
  await waitClick(o.querySelector('.go'));
  return true;
}

// ───────── gói quà tân thủ ─────────
async function starterRecord(id) {
  let bs = BASE[id], type = TYPES[id], height = HEIGHT[id];
  try {
    const d = await (await fetch(`https://pokeapi.co/api/v2/pokemon/${id}`)).json();
    const g = n => (d.stats.find(s => s.stat.name === n) || {}).base_stat;
    bs = { hp: g('hp') || bs.hp, atk: g('attack') || bs.atk, def: g('defense') || bs.def, sAtk: g('special-attack') || bs.sAtk };
    type = d.types?.[0]?.type?.name || type; height = d.height || height;
  } catch (e) { /* mạng lỗi → dùng số có sẵn */ }
  return {
    uid: NAMES[id].toLowerCase() + '_' + Date.now(), id, name: NAMES[id], lv: 1, exp: 0, inTeam: true, position: 1,
    type, baseStats: bs, height, gen: 1, stars: window.pkmStars ? window.pkmStars(id) : 2,
    caughtIn3D: true, v3: true, caughtAs: NAMES[id], nature: NATURES[(Math.random() * NATURES.length) | 0], starter: true,
  };
}
async function newbieGift() {
  const stage = localStorage.getItem('pkm_newbie');
  if (stage !== 'pending' && stage !== 'pending-pick') return;
  let o;
  if (stage === 'pending-pick') o = show(`<h2>🎁 GÓI QUÀ TÂN THỦ</h2><div class="items"></div>`);
  else {
  o = show(`<h2>🎁 GÓI QUÀ TÂN THỦ</h2><p>Bấm vào hộp quà để mở!</p>
    <button class="box" aria-label="Mở hộp quà"><span class="b"></span><span class="r1"></span><span class="l"></span><span class="r2"></span></button><div class="items"></div>`);
  const box = o.querySelector('.box');
  await waitClick(box);
  box.classList.add('open'); confetti(o);
  const itemsEl = o.querySelector('.items');
  const list = [['💰', `+${NEWBIE.dv}`, 'Danh vọng (DV)'], ['✨', `+${NEWBIE.kn}`, 'Kinh nghiệm (KN)'], ['💎', `×${NEWBIE.stones}`, 'Đá Tiến Hoá']];
  for (const [ic, n, t] of list) { await sleep(450); itemsEl.insertAdjacentHTML('beforeend', `<div class="it"><span class="ic">${ic}</span>${n}<small>${t}</small></div>`); }
  add('pkm_global_dv', NEWBIE.dv); add('pkm_global_exp', NEWBIE.kn); add('pkm_evo_stones', NEWBIE.stones);
  localStorage.setItem('pkm_newbie', 'pending-pick');
  save();
  await sleep(700);
  }
  const items = o.querySelector('.items');
  items.insertAdjacentHTML('afterend', `<p style="margin-top:14px;font-size:18px;color:#ffe28a">Và… chọn 1 Pokémon khởi đầu!</p>
    <div class="pick">${NEWBIE.starters.map(id => `<button data-id="${id}"><img src="${IMG(id)}" alt="">${NAMES[id]}</button>`).join('')}</div>`);
  const id = await new Promise(r => o.querySelectorAll('.pick button').forEach(b => b.onclick = () => r(+b.dataset.id)));
  o = show(`<h2>Đang gọi ${NAMES[id]}…</h2>`);
  const rec = await starterRecord(id);
  let inv = []; try { inv = JSON.parse(localStorage.getItem('pkm_inventory')) || []; } catch (e) { /* */ }
  inv.forEach(p => { if (p.inTeam && p.position === 1) p.position = 4; });
  inv.unshift(rec);
  localStorage.setItem('pkm_inventory', JSON.stringify(inv));
  localStorage.setItem('t3d_lead_uid', rec.uid);
  localStorage.setItem('pkm_newbie', 'done');
  save();
  o = show(`<img class="mon" src="${IMG(id)}" alt=""><h2>${NAMES[id]} là bạn của bạn!</h2><p>Lv.1 · ${NAT_VI[rec.nature]}</p>
    <p>Hãy cùng ${NAMES[id]} làm nhiệm vụ 📖 Cốt truyện mỗi ngày để mạnh lên nhé!</p><button class="go">Bắt đầu hành trình!</button>`);
  confetti(o);
  await waitClick(o.querySelector('.go'));
  hide();
  if (window.__t3d && typeof window.__t3dReloadLead === 'function') window.__t3dReloadLead();
}

// ───────── quà đăng nhập liên tiếp ─────────
async function loginGiftCheck() {
  let st = {}; try { st = JSON.parse(localStorage.getItem('pkm_login')) || {}; } catch (e) { /* */ }
  const today = vnDay(), yest = vnDay(-1);
  if (st.last === today) return;
  const missed = st.last && st.last !== yest;
  const n = !st.last ? 1 : missed ? Math.max(1, Math.floor((st.n || 1) / 2)) : (st.n || 0) + 1;
  const g = loginGift(n);
  add('pkm_global_dv', g); add('pkm_global_exp', g);
  localStorage.setItem('pkm_login', JSON.stringify({ last: today, n }));
  if (n >= LOGIN_MAX) {   // 03/12: ngày 20 mở dấu ấn hiếm Kim cương cho Tủ chiêu
    let r = []; try { r = JSON.parse(localStorage.getItem('t3d_marks_rare')) || []; } catch (e) { /* */ }
    ['pal:diamond', 'pat:gem'].forEach(k => { if (!r.includes(k)) r.push(k); }); localStorage.setItem('t3d_marks_rare', JSON.stringify(r));
  }
  save();
  const dots = Array.from({ length: LOGIN_MAX }, (_, i) => `<i class="${i + 1 < n ? 'on' : i + 1 === Math.min(n, LOGIN_MAX) ? 'now' : ''}"></i>`).join('');
  const o = show(`<div style="font-size:64px">🔥</div><h2>Đăng nhập ngày thứ ${n} liên tiếp!</h2>
    <p style="font-size:22px;color:#ffe28a">+${g} DV · +${g} KN</p><div class="dots">${dots}</div>
    <p>${n >= LOGIN_MAX ? 'Bạn đang nhận mức quà cao nhất mỗi ngày!' : `Ngày mai: +${loginGift(n + 1)} DV · +${loginGift(n + 1)} KN. Tối đa ${loginGift(LOGIN_MAX)} từ ngày ${LOGIN_MAX}.`}
    ${missed ? '<br><small>Hôm trước bạn lỡ 1 ngày nên chuỗi lùi về một nửa — cố gắng vào đều nhé!</small>' : ''}</p>
    <button class="go">Nhận quà</button>`);
  await waitClick(o.querySelector('.go'));
  hide();
}

// ───────── chạy ─────────
async function run() {
  if (!localStorage.getItem('trainerName')) return;
  // chờ dữ liệu đã tải từ Firebase (pkm.html đặt cờ pkm_data_synced)
  for (let i = 0; i < 40 && localStorage.getItem('pkm_data_synced') !== 'true'; i++) await sleep(500);
  if (localStorage.getItem('pkm_data_synced') !== 'true') return;
  await sleep(1500);
  try { await checkSeason(); } catch (e) { console.warn('[season]', e); }
  // nick hoàn toàn mới (chưa có Pokémon nào, chưa nhận quà) cũng được gói tân thủ
  if (!localStorage.getItem('pkm_newbie')) {
    let inv = []; try { inv = JSON.parse(localStorage.getItem('pkm_inventory')) || []; } catch (e) { /* */ }
    localStorage.setItem('pkm_newbie', inv.length ? 'old' : 'pending');
  }
  try { await newbieGift(); } catch (e) { console.warn('[newbie]', e); }
  try { await loginGiftCheck(); } catch (e) { console.warn('[login]', e); }
}
window.PkmSeason = { run, loginGift };
if (document.readyState === 'complete') run(); else window.addEventListener('load', run);
