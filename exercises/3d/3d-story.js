/**
 * 3d-story.js — BỘ CHẠY CỐT TRUYỆN "HÀNH TRÌNH POKÉMON" (bản 1 — 02/12/2026).
 *
 *  • Dữ liệu: 3d-story-data.js + 9 file vùng (514 nhiệm vụ). File này chỉ ĐỌC và CHẠY.
 *  • Mỗi ngày 1 nhiệm vụ, không cộng dồn: xong nhiệm vụ hôm nay → nhiệm vụ sau mở vào ngày mai;
 *    chưa xong thì mai làm tiếp đúng chỗ đang dở (lưu từng bước).
 *  • Mở từ thẻ "📖 Cốt truyện" trên cùng bảng 📋 Nhiệm vụ.
 *  • Các bước: lời thoại Anh–Việt (bấm 🔊 nghe đọc) + 1 câu hỏi 3 đáp án; xếp chữ; xếp câu; chọn Pokémon;
 *    đấu (đánh nhanh ngay tại chỗ với Pokémon của bước); làm bài (đi tới đúng bài, đánh xong tự tính).
 *  • Đội phụ: Pokémon nhận trong truyện — không lên cấp, sang vùng mới làm lại từ đầu (giữ Pikachu).
 *  • Thưởng hết vùng: chọn 1 trong 3 Pokémon 4★/5★ của vùng; hết 4 vùng đầu và hết cả hành trình: thêm 1 Huyền thoại.
 *  • 04/12 (đợt B): Story.onPlay / Story.onStep do 3d-story-map.js gắn vào — nhiệm vụ diễn ra trên bản đồ, bên cạnh NPC.
 *  Lưu: localStorage t3d_story (đồng bộ Firebase qua pkm_sync_progress.js)
 */
import { STORY_RULES, STORY_REGIONS, STORY_REWARDS, STORY_NPCS, STORY_TOTAL, loadStoryRegion, regionOfQuest } from './3d-story-data.js';
import { species } from './3d-data-species.js';
import { speakEn } from './3d-ui-actions.js';
import { unlockRare } from './3d-mark.js';

const KEY = 't3d_story';
const IMG = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
const day = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pname = () => (localStorage.getItem('trainerName') || 'bạn').trim();
const fill = t => String(t).replace(/\{name\}/g, pname());
const nameOf = id => species(id)?.name || ('#' + id);
const add = (k, n) => localStorage.setItem(k, String((parseInt(localStorage.getItem(k), 10) || 0) + n));
const shuffle = (a, seed) => { const r = a.slice(); let s = seed || (Math.random() * 1e9) | 0; for (let i = r.length - 1; i > 0; i--) { s = (s * 1103515245 + 12345) & 0x7fffffff; const j = s % (i + 1); [r[i], r[j]] = [r[j], r[i]]; } return r; };

function load() {
  let o = null; try { o = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* */ }
  const st = Object.assign({ no: 1, step: 0, doneDay: '', side: [], region: 'kanto', rw: {}, lessonId: null, seen: 0 }, o && typeof o === 'object' ? o : {});
  // 04/12: dữ liệu cũ / hỏng → bù lại cho đúng kiểu, tránh bảng tối màn hình
  st.no = Math.max(1, parseInt(st.no, 10) || 1); st.step = Math.max(0, parseInt(st.step, 10) || 0);
  if (typeof st.doneDay !== 'string') st.doneDay = '';
  st.side = Array.isArray(st.side) ? st.side.filter(x => x && typeof x === 'object' && x.id) : [];
  if (!st.rw || typeof st.rw !== 'object' || Array.isArray(st.rw)) st.rw = {};
  return st;
}
/** bảng/khung bị lỗi → hiện thông báo thay vì màn hình tối trống */
const errBox = (el, e, onClose) => {
  console.error('[Cốt truyện]', e);
  el.innerHTML = `<div class="dc" style="background:#fffdf5;color:#1b2433;border-radius:22px;padding:16px;max-width:520px"><b>⚠️ Nhiệm vụ cốt truyện bị lỗi</b>
    <p style="font-size:13px;margin:8px 0">${esc(e && e.message || e)}</p><small>Chụp lại màn hình này gửi thầy/cô nhé.</small><br>
    <button data-x style="margin-top:10px;padding:8px 18px;border-radius:14px;background:#2b4f9e;color:#fff;font-weight:900">Đóng</button></div>`;
  el.querySelector('[data-x]').onclick = onClose;
};

// vai NPC → hình đại diện
const NPC_ROLE = Object.fromEntries(STORY_NPCS.map(n => [n.name, n.role]));
const ROLE_IC = { 'Mẹ': '👩', 'Cô y tá': '👩‍⚕️', 'Cô cảnh sát': '👮‍♀️', 'Giáo sư / Tiến sĩ': '🧑‍🔬', 'Bạn đồng hành': '🧒', 'Đối thủ': '😤',
  'Thủ lĩnh nhà thi đấu': '🏅', 'Phản diện': '🦹', 'Nhân vật cốt truyện': '🙂' };
const icon = n => ROLE_IC[NPC_ROLE[n]] || (n ? '🧒' : '📖');

// tên bước (hiện trong danh sách bước)
const STEP_VI = {
  talk: 'Trò chuyện', meet: 'Làm quen', directions: 'Hỏi đường', interview: 'Phỏng vấn', translate: 'Phiên dịch', call: 'Nghe điện thoại',
  trace: 'Theo dấu vết', find: 'Tìm đồ', treasure: 'Bản đồ kho báu', explore: 'Khám phá', puzzle: 'Giải đố chữ', ride: 'Cưỡi Pokémon',
  weather: 'Chờ đúng lúc', observe: 'Quan sát', research: 'Ghi Pokédex', who: 'Đoán Pokémon', photo: 'Chụp ảnh', care: 'Chăm sóc',
  rescue: 'Giải cứu', return: 'Đưa về nhà', catch: 'Thu phục', gift: 'Nhận Pokémon', choose: 'Chọn Pokémon', evolve: 'Tiến hoá',
  farewell: 'Chia tay', practice: 'Đấu tập', rival: 'Đấu đối thủ', gym: 'Nhà thi đấu', rocket: 'Đấu phản diện', duo: 'Đấu đôi',
  league: 'Giải đấu', deliver: 'Giao đồ', shop: 'Mua sắm', cook: 'Nấu ăn', fish: 'Câu cá', festival: 'Lễ hội', jenny: 'Tìm kẻ trộm',
  joy: 'Giúp cô Joy', read: 'Đọc', radio: 'Nghe radio', scene: 'Phân cảnh', order: 'Xếp câu chuyện', vocab: 'Nhà từ vựng',
  tree: 'Cây Thế Giới', guild: 'Nhiệm vụ Hội', speak: 'Đọc to', lesson: 'Làm bài',
};
const FIGHT = new Set(['practice', 'rival', 'gym', 'rocket', 'duo', 'league', 'catch']);
const AREA_VI = { deep: 'Biển hồ sâu', mountain: 'Núi đá cao', canyon: 'Hẻm núi sâu', swamp: 'Đầm lầy độc', cave: 'Hang tối', volcano: 'Núi lửa',
  center: 'Trung tâm Pokémon', gym: 'Nhà thi đấu', shop: 'Cửa hàng', vocab: 'Nhà từ vựng', tree: 'Cây Thế Giới', guild: 'Hội' };
const WHEN_VI = { rain: '🌧️ trời mưa', night: '🌙 ban đêm', day: '☀️ trời nắng', snow: '❄️ có tuyết' };

const CSS = `
#st-strip { position: fixed; left: 50%; transform: translateX(-50%); top: calc(env(safe-area-inset-top, 0px) + 62px); z-index: 30; display: none; max-width: min(78vw, 460px);
  align-items: center; gap: 6px; padding: 7px 14px; border-radius: 20px; background: rgba(43,79,158,.94); border: 2px solid #ffcb05; color: #fff; font-weight: 900; font-size: 13px;
  box-shadow: 0 4px 16px rgba(0,0,0,.35); animation: stPulse 2.2s ease-in-out infinite; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#st-strip.show { display: flex; } #st-strip span { overflow: hidden; text-overflow: ellipsis; }
@keyframes stPulse { 0%,100% { box-shadow: 0 4px 16px rgba(0,0,0,.35); } 50% { box-shadow: 0 0 0 5px rgba(255,203,5,.35); } }
.qstory { display: flex; gap: 10px; align-items: center; padding: 10px; margin: 2px 0 8px; border-radius: 16px; background: linear-gradient(135deg, #2b4f9e, #1b2f63); border: 2px solid #ffcb05; }
.qstory .i { font-size: 30px; flex: none; } .qstory .t { flex: 1; min-width: 0; }
.qstory .t b { display: block; font-size: 15px; font-weight: 900; } .qstory .t small { display: block; color: #cfe0ff; font-size: 12px; font-weight: 800; }
.qstory button { flex: none; height: 44px; padding: 0 14px; border-radius: 14px; background: #ffcb05; color: #3a2a00; font-weight: 900; }
.qstory button.wait { background: rgba(255,255,255,.14); color: #dbe6ff; }
#stp { position: fixed; inset: 0; z-index: 80; background: rgba(6,12,26,.55); display: none; align-items: flex-end; justify-content: center; }
#stp.show { display: flex; }
#stp .sc { width: min(560px, 100%); max-height: 90vh; overflow-y: auto; background: #13253f; color: #fff; border-radius: 22px 22px 0 0; padding: 14px 14px calc(16px + var(--sab, 0px)); }
@media (orientation: landscape) { #stp { align-items: center; } #stp .sc { border-radius: 22px; max-height: 94vh; } }
.sp-h { display: flex; align-items: center; gap: 8px; } .sp-h b { flex: 1; font-size: 13px; font-weight: 900; color: #ffcb05; }
.sp-h button { height: 36px; padding: 0 14px; border-radius: 18px; background: rgba(255,255,255,.12); color: #fff; font-weight: 900; }
.sp-prog { height: 6px; border-radius: 3px; background: rgba(255,255,255,.12); margin: 6px 0 10px; overflow: hidden; } .sp-prog i { display: block; height: 100%; background: #ffcb05; }
.sp-t { font-size: 20px; font-weight: 900; line-height: 1.2; } .sp-t small { display: block; font-size: 14px; color: #b9c7dc; font-weight: 800; margin-top: 2px; }
.sp-story { margin: 8px 0; font-size: 15px; line-height: 1.45; color: #eaf1ff; }
.sp-chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0; } .sp-chips span { font-size: 12px; font-weight: 800; padding: 4px 9px; border-radius: 10px; background: rgba(255,255,255,.1); }
.sp-mons { display: flex; gap: 4px; overflow-x: auto; margin: 4px 0; } .sp-mons img { width: 56px; height: 56px; image-rendering: pixelated; background: rgba(255,255,255,.06); border-radius: 12px; flex: none; }
.sp-steps { margin: 8px 0; display: grid; gap: 5px; }
.sp-steps div { display: flex; align-items: center; gap: 8px; padding: 7px 10px; border-radius: 12px; background: rgba(255,255,255,.06); font-weight: 800; font-size: 14px; }
.sp-steps div.ok { background: rgba(61,220,132,.16); color: #9ff0c4; } .sp-steps div.cur { outline: 2px solid #ffcb05; }
.sp-go { width: 100%; height: 54px; border-radius: 16px; background: #ffcb05; color: #3a2a00; font-weight: 900; font-size: 17px; margin-top: 6px; }
.sp-go:disabled { background: rgba(255,255,255,.12); color: #c7d3e6; }
.sp-sec { margin-top: 14px; font-size: 13px; font-weight: 900; color: #b9c7dc; }
.sp-side { display: flex; gap: 6px; overflow-x: auto; padding: 4px 0; }
.sp-side div { flex: none; width: 70px; text-align: center; font-size: 11px; font-weight: 800; background: rgba(255,255,255,.06); border-radius: 12px; padding: 4px 2px; }
.sp-side img { width: 56px; height: 56px; image-rendering: pixelated; display: block; margin: 0 auto; }
.sp-rw { margin-top: 10px; padding: 12px; border-radius: 16px; background: linear-gradient(135deg, #3a2a00, #6b4a00); }
.sp-rw b { display: block; font-weight: 900; } .sp-rw .pick { display: flex; gap: 8px; margin-top: 8px; }
.sp-rw .pick button { flex: 1; background: rgba(255,255,255,.12); border-radius: 14px; padding: 6px 2px; color: #fff; font-weight: 900; font-size: 12px; }
.sp-rw .pick img { width: 64px; height: 64px; image-rendering: pixelated; display: block; margin: 0 auto; }
#sdl { position: fixed; inset: 0; z-index: 82; display: none; align-items: flex-end; justify-content: center; background: rgba(6,12,26,.35); }
#sdl.show { display: flex; }
#sdl .dc { width: min(620px, 100%); max-height: 92vh; overflow-y: auto; background: #fffdf5; color: #1b2433; border-radius: 22px 22px 0 0; padding: 12px 14px calc(14px + var(--sab, 0px));
  box-shadow: 0 -8px 30px rgba(0,0,0,.35); }
@media (orientation: landscape) { #sdl { align-items: center; } #sdl .dc { border-radius: 22px; max-height: 96vh; } }
.dl-top { display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 900; color: #5a6a85; }
.dl-top .dots { flex: 1; display: flex; gap: 4px; } .dl-top .dots i { width: 10px; height: 10px; border-radius: 5px; background: #d9dfeb; } .dl-top .dots i.ok { background: #3ddc84; } .dl-top .dots i.cur { background: #ffcb05; }
.dl-top button { height: 32px; padding: 0 10px; border-radius: 12px; background: #eef1f7; color: #3b4a63; font-weight: 900; }
.dl-who { display: flex; align-items: center; gap: 8px; margin: 8px 0 4px; } .dl-who .av { font-size: 30px; width: 44px; height: 44px; border-radius: 22px; background: #eef3ff; display: flex; align-items: center; justify-content: center; }
.dl-who b { font-size: 16px; font-weight: 900; } .dl-who small { display: block; font-size: 11px; color: #7a879c; font-weight: 800; }
.dl-who .say { margin-left: auto; height: 40px; min-width: 40px; border-radius: 20px; background: #4f7fd6; color: #fff; font-size: 18px; }
.dl-media { display: flex; justify-content: center; gap: 6px; margin: 4px 0; } .dl-media img { width: 104px; height: 104px; image-rendering: pixelated; }
.dl-media img.sil { filter: brightness(0); } .dl-media img.big { width: 140px; height: 140px; }
.dl-lines { display: grid; gap: 6px; margin: 6px 0; }
.dl-lines p { margin: 0; padding: 9px 12px; border-radius: 14px; background: #eef3ff; } .dl-lines p b { display: block; font-size: 17px; font-weight: 800; color: #14233d; }
.dl-lines p small { display: block; font-size: 13px; color: #6b7891; font-weight: 700; margin-top: 2px; } body.st-novi .dl-lines p small, body.st-novi .dl-q small { display: none; }
.dl-q { margin: 10px 0 6px; font-weight: 900; font-size: 16px; } .dl-q small { display: block; font-size: 13px; color: #6b7891; font-weight: 700; }
.dl-opts { display: grid; gap: 8px; } .dl-opts button { min-height: 50px; border-radius: 14px; background: #fff; border: 2px solid #d4dbea; color: #14233d; font-weight: 900; font-size: 16px; padding: 6px 12px; text-align: left; }
.dl-opts button.ok { background: #d8f7e6; border-color: #3ddc84; } .dl-opts button.no { background: #ffe1df; border-color: #e5483b; animation: dlShake .35s; }
@keyframes dlShake { 25% { transform: translateX(-6px); } 75% { transform: translateX(6px); } }
.dl-next { width: 100%; height: 54px; border-radius: 16px; background: #ffcb05; color: #3a2a00; font-weight: 900; font-size: 17px; margin-top: 10px; }
.dl-next.blue { background: #4f7fd6; color: #fff; } .dl-next:disabled { opacity: .45; }
.dl-tiles { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; margin: 8px 0; }
.dl-tiles button { min-width: 46px; height: 50px; border-radius: 12px; background: #fff; border: 2px solid #d4dbea; font-weight: 900; font-size: 20px; color: #14233d; padding: 0 8px; }
.dl-tiles button:disabled { opacity: .25; } .dl-ans { min-height: 54px; border-radius: 14px; background: #eef3ff; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; justify-content: center; padding: 6px; font-weight: 900; font-size: 20px; letter-spacing: 3px; }
.dl-ans.col { flex-direction: column; align-items: stretch; letter-spacing: 0; font-size: 15px; } .dl-ans.col span { background: #fff; border-radius: 10px; padding: 6px 10px; text-align: left; }
.dl-tiles.col { flex-direction: column; } .dl-tiles.col button { font-size: 15px; height: auto; min-height: 46px; text-align: left; padding: 6px 12px; }
.dl-pick { display: flex; gap: 8px; } .dl-pick button { flex: 1; border-radius: 16px; background: #fff; border: 2px solid #d4dbea; padding: 6px; font-weight: 900; color: #14233d; }
.dl-pick img { width: 84px; height: 84px; image-rendering: pixelated; display: block; margin: 0 auto; }
.dl-note { font-size: 13px; font-weight: 800; color: #6b7891; margin-top: 6px; text-align: center; }
.dl-win { text-align: center; padding: 10px 0; } .dl-win .big { font-size: 54px; } .dl-win b { display: block; font-size: 22px; font-weight: 900; }
`;

export const Story = {
  st: load(),
  quest: null,       // nhiệm vụ đang mở (đã tải)
  /** ctx = { toast, sfx, save, busy(), lessonByNo(no) → {id,title}|null, goLesson(id), lessonDoneToday(id), fight(id, kind) → Promise<{won,caught}|null>,
   *          goVocab(), goTree(), addMain(id) → Promise<{ok, reason}> } */
  init(ctx) {
    this.ctx = ctx;
    const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
    const p = document.createElement('div'); p.id = 'stp'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Cốt truyện');
    p.addEventListener('click', e => { if (e.target === p) this.close(); });
    document.body.appendChild(p); this.panel = p;
    const d = document.createElement('div'); d.id = 'sdl'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Nhiệm vụ cốt truyện');
    document.body.appendChild(d); this.dlg = d;
    if (localStorage.getItem('t3d_story_vi') === '0') document.body.classList.add('st-novi');
    window.addEventListener('t3d-lesson-done', e => this.onLesson(e.detail));
    // 03/12: nhiệm vụ chính tuyến được ưu tiên — dải nhắc cố định, tự mở mỗi ngày, nhắc lại mỗi 10 phút
    const strip = document.createElement('button'); strip.id = 'st-strip'; strip.type = 'button';
    strip.onclick = () => (this.due() && this.onPlay) ? this.play() : this.open(); document.body.appendChild(strip); this.strip = strip;   // 04/12 đợt B: bấm dải nhắc → đi tới NPC
    this.prepare().then(() => this.updateStrip());
    setInterval(() => this.updateStrip(), 2000);
    setTimeout(() => {
      const k = 't3d_story_auto', t = day();
      if (this.due() && localStorage.getItem(k) !== t && !this.ctx.busy() && !document.querySelector('#ssn.show')) { localStorage.setItem(k, t); this.open(); }
    }, 9000);
    setInterval(() => { if (this.due() && !this.ctx.busy() && !this.dlg.classList.contains('show')) this.ctx.toast(`📖 Nhắc bạn: nhiệm vụ cốt truyện hôm nay "${this.quest ? this.quest.title[1] : ''}" chưa xong — làm ngay để mở thêm cấp cho Pokémon!`); }, 600000);
  },
  updateStrip() {
    const b = this.strip; if (!b) return;
    const busy = this.ctx.busy() || this.panel.classList.contains('show') || this.dlg.classList.contains('show') || document.querySelector('#ssn.show, #egg-ov.show');
    const on = (this.due() || this.hasReward()) && !busy;
    b.classList.toggle('show', !!on);
    if (on) b.innerHTML = this.hasReward() && !this.due() ? '🎁 <span>Có quà hoàn thành vùng — bấm để nhận!</span>' : `📖 <span>Nhiệm vụ hôm nay: ${esc(this.quest ? this.quest.title[1] : '')}</span> ▶`;
  },
  save() { this.st.chDone = this.chaptersDone(); this.st.cap = this.levelCap(); try { localStorage.setItem(KEY, JSON.stringify(this.st)); } catch (e) { /* */ } this.ctx?.save?.(); },
  /** số chặng đã hoàn thành (nhiệm vụ cuối chặng < nhiệm vụ đang làm) */
  chaptersDone(no = this.st.no) { let n = 0; for (const r of STORY_REGIONS) for (const c of r.chapters) if (c.quests[1] < no) n++; return n; },
  /** 03/12: cấp tối đa Pokémon = 30 + số chặng đã xong (tối đa 100) — pkm_level_rules.js đọc st.cap */
  levelCap(no = this.st.no) { return Math.min(100, (STORY_RULES.levelFree || 30) + this.chaptersDone(no)); },
  totalChapters() { return STORY_REGIONS.reduce((a, r) => a + r.chapters.length, 0); },
  finished() { return this.st.no > STORY_TOTAL; },
  /** hôm nay còn làm được nhiệm vụ không */
  due() { return !this.finished() && this.st.doneDay !== day(); },
  hasReward() { return Object.values(this.st.rw).some(v => v === 'pending'); },
  async prepare() {
    if (this.finished()) { this.quest = null; return null; }
    const r = regionOfQuest(this.st.no);
    const list = await loadStoryRegion(r.key);
    this.quest = list.find(q => q.no === this.st.no) || null;
    this.enterRegion(r.key);
    if (this.st.side.length === 0 && this.st.no > 1) this.st.side = STORY_RULES.sideKeep.map(id => ({ id, lv: 5 }));
    this.st.chDone = this.chaptersDone(); this.st.cap = this.levelCap();
    try { localStorage.setItem(KEY, JSON.stringify(this.st)); } catch (e) { /* */ }
    return this.quest;
  },
  /** sang vùng mới: đội phụ làm lại (giữ Pikachu) */
  enterRegion(key) {
    if (this.st.region === key) return;
    if (STORY_RULES.sideReset) this.st.side = this.st.side.filter(x => STORY_RULES.sideKeep.includes(x.id));
    this.st.region = key; this.save();
  },

  // ───────── thẻ trong bảng 📋 Nhiệm vụ ─────────
  card(host) {
    if (!host) return;
    const q = this.quest, st = this.st, el = document.createElement('div');
    el.className = 'qstory';
    let title, sub, btn;
    if (this.finished()) { title = '🏆 Đã hoàn thành cả hành trình!'; sub = '514/514 nhiệm vụ'; btn = '<button data-st>Xem</button>'; }
    else if (!q) { title = 'Đang tải cốt truyện…'; sub = ''; btn = ''; }
    else {
      const r = regionOfQuest(q.no);
      title = `${esc(q.title[1])}`;
      sub = `${r.name} · Chặng ${q.chapter} · Nhiệm vụ ${q.no}/${STORY_TOTAL}${this.hasReward() ? ' · 🎁 có quà!' : ''}`;
      btn = this.due() ? `<button data-st>${st.step ? 'Tiếp tục' : 'Bắt đầu'}</button>` : '<button class="wait" data-st>Hẹn mai ✓</button>';
    }
    el.innerHTML = `<span class="i">📖</span><div class="t"><small>CỐT TRUYỆN HÔM NAY</small><b>${title}</b><small>${sub}</small></div>${btn}`;
    host.insertBefore(el, host.children[1] || null);
    el.querySelector('[data-st]')?.addEventListener('click', () => { document.getElementById('t3d-qp')?.classList.remove('show'); this.open(); });
  },

  // ───────── bảng cốt truyện ─────────
  async open() {
    if (!this.quest && !this.finished()) await this.prepare();
    this.panel.classList.add('show');
    try { this.render(); } catch (e) { errBox(this.panel, e, () => this.close()); }
  },
  close() { this.panel.classList.remove('show'); },
  render() {
    const q = this.quest, st = this.st, reg = q ? regionOfQuest(q.no) : STORY_REGIONS[STORY_REGIONS.length - 1];
    const ch = q ? reg.chapters[q.chapter - 1] : null;
    let h = `<div class="sc"><div class="sp-h"><b>📖 HÀNH TRÌNH POKÉMON · ${esc(reg.name)}${ch ? ' · Chặng ' + ch.no + ': ' + esc(ch.title[1]) : ''}</b><button data-x>Đóng</button></div>
      <div class="sp-prog" title="Tiến độ cả hành trình"><i style="width:${Math.min(100, (st.no - 1) / STORY_TOTAL * 100).toFixed(1)}%"></i></div>
      <div class="sp-chips"><span>🗺️ Vùng ${STORY_REGIONS.indexOf(reg) + 1}/${STORY_REGIONS.length}</span>${ch ? `<span>🚩 Chặng ${ch.no}/${reg.chapters.length} · nhiệm vụ ${q.no - ch.quests[0] + 1}/${ch.quests[1] - ch.quests[0] + 1}</span>` : ''}
        <span>🔓 Cấp tối đa Pokémon: Lv.${this.levelCap()}${this.levelCap() < 100 ? ` (xong chặng này → Lv.${this.levelCap() + 1})` : ''}</span><span>🏁 ${this.chaptersDone()}/${this.totalChapters()} chặng</span></div>`;
    if (q) {
      const chips = [`📍 ${esc(q.place)}`];
      if (q.area && AREA_VI[q.area]) chips.push(`🗺️ ${AREA_VI[q.area]}`);
      if (q.when) chips.push(`⏰ ${WHEN_VI[q.when] || q.when}`);
      if (q.with.length) chips.push(`👥 ${q.with.map(esc).join(', ')}`);
      h += `<div class="sp-t">${esc(q.title[0])}<small>Nhiệm vụ ${q.no} · ${esc(q.title[1])}${q.main ? ' · ⭐ sự kiện chính' : ''}</small></div>
        <div class="sp-story">${esc(fill(q.story))}</div><div class="sp-chips">${chips.map(c => `<span>${c}</span>`).join('')}</div>
        <div class="sp-mons">${q.pokemon.slice(0, 8).map(id => `<img src="${IMG(id)}" alt="${esc(nameOf(id))}" title="${esc(nameOf(id))}" loading="lazy">`).join('')}</div>
        <div class="sp-steps">${q.steps.map((s, i) => `<div class="${i < st.step ? 'ok' : i === st.step && this.due() ? 'cur' : ''}">${i < st.step ? '✅' : s.do === 'lesson' ? '📚' : FIGHT.has(s.do) ? '⚔️' : '▫️'} ${STEP_VI[s.do] || s.do}${s.optional ? ' (tuỳ chọn)' : ''}</div>`).join('')}</div>`;
      const rwTxt = `+${q.reward.kn} KN · +${q.reward.dv} DV${q.reward.stone ? ` · +${q.reward.stone} Đá Tiến Hoá` : ''}${q.gift ? ' · 🎒 Pokémon mới cho đội phụ' : ''}`;
      h += this.due() ? `<button class="sp-go" data-go>${st.step ? '▶ Tiếp tục' : '▶ Bắt đầu'} <small style="display:block;font-size:12px">${rwTxt}</small></button>`
        : `<button class="sp-go" disabled>✓ Hôm nay xong rồi — nhiệm vụ này mở vào ngày mai</button>`;
    } else h += `<div class="sp-t">🏆 Bạn đã đi hết hành trình!</div>`;
    h += this.rewardHtml();
    h += `<div class="sp-sec">🎒 ĐỘI PHỤ (nhận trong truyện · không lên cấp · sang vùng mới làm lại)</div>
      <div class="sp-side">${st.side.map(x => `<div><img src="${IMG(x.id)}" alt="" loading="lazy">${esc(nameOf(x.id))}<br>Lv ${x.lv}</div>`).join('') || '<small>Chưa có</small>'}</div></div>`;
    this.panel.innerHTML = h;
    this.panel.querySelector('[data-x]').onclick = () => this.close();
    this.panel.querySelector('[data-go]')?.addEventListener('click', () => { this.close(); this.play(); });
    this.panel.querySelectorAll('[data-rw]').forEach(b => b.onclick = () => this.claim(b.dataset.rw, +b.dataset.id));
  },

  // ───────── thưởng hết vùng ─────────
  rewardOptions(key) {
    const seed = [...key].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) + (localStorage.getItem('trainerName') || '').length;
    if (key === 'final6') return STORY_REWARDS.paldea.final.slice();
    if (key.startsWith('legend')) {
      const upto = STORY_REGIONS.findIndex(r => r.key === key.slice(7)) + 1 || 9;
      const ids = [];
      STORY_REGIONS.slice(0, upto).forEach(r => { for (let i = r.dex[0]; i <= r.dex[1]; i++) if (species(i)?.legend && species(i)?.stars === 5) ids.push(i); });
      return shuffle(ids, seed).slice(0, 3);
    }
    const r = STORY_REGIONS.find(x => x.key === key), want = STORY_REWARDS[key].stars;
    for (let s = want; s >= 1; s--) {
      const ids = [];
      for (let i = r.dex[0]; i <= r.dex[1]; i++) { const p = species(i); if (p && !p.legend && p.stars === s) ids.push(i); }
      if (ids.length >= 3) return shuffle(ids, seed).slice(0, 3);
    }
    return [];
  },
  rewardHtml() {
    const pend = Object.entries(this.st.rw).filter(([, v]) => v === 'pending');
    return pend.map(([k]) => {
      const r = STORY_REGIONS.find(x => x.key === (k.startsWith('legend_') ? k.slice(7) : k));
      const t = k === 'final6' ? '👑 Hoàn thành CẢ HÀNH TRÌNH: chọn 1 Pokémon 6★'
        : k.startsWith('legend') ? `🌟 Hết 2 vùng (tới ${r ? r.name : ''}): chọn 1 Pokémon HUYỀN THOẠI 5★`
        : `🎁 Thưởng hết vùng ${r.name}: chọn 1 Pokémon ${STORY_REWARDS[k].stars}★`;
      return `<div class="sp-rw"><b>${t}</b><small>Vào túi chính (theo luật túi: về dạng đầu, Lv.1)</small>
        <div class="pick">${this.rewardOptions(k).map(id => `<button data-rw="${k}" data-id="${id}"><img src="${IMG(id)}" alt="">${esc(nameOf(id))}</button>`).join('')}</div></div>`;
    }).join('');
  },
  async claim(key, id) {
    if (this.st.rw[key] !== 'pending') return;
    const r = await this.ctx.addMain(id);
    if (!r || !r.ok) { this.ctx.toast('⚠️ ' + ((r && r.reason) || 'Chưa nhận được — thử lại sau.')); return; }
    this.st.rw[key] = 'got'; this.save();
    // 03/12: quà vùng còn mở dấu ấn hiếm cho cả nick (cầu vồng → kim cương)
    const rare = key === 'final6' ? ['pal:diamond', 'pat:gem', 'pal:rainbow', 'pat:rainbow'] : key.startsWith('legend') ? ['pat:gem', 'pal:diamond'] : ['pal:rainbow', 'pat:rainbow'];
    const got = rare.filter(k => unlockRare(k));
    if (got.length) setTimeout(() => this.ctx.toast('🌈 Mở khoá dấu ấn hiếm trong 🎨 Tủ chiêu!'), 1800);
    this.ctx.toast(`🎉 ${nameOf(id)} đã vào túi của bạn!`); this.ctx.sfx?.();
    this.render();
  },

  // ───────── chạy nhiệm vụ ─────────
  async play() {
    if (!this.due()) { this.open(); return; }
    if (!this.quest) await this.prepare();
    if (!this.quest) return;
    try { if (this.onPlay && this.onPlay()) return; }  // 04/12 đợt B: nhiệm vụ diễn ra trên bản đồ (3d-story-map.js)
    catch (e) { console.error('[Cốt truyện] map', e); }  // lỗi bên bản đồ → chạy kiểu bảng như cũ
    this.dlg.classList.add('show');
    this.runStep();
  },
  hideDlg() { this.dlg.classList.remove('show'); },
  runStep() {
    const q = this.quest, i = this.st.step;
    if (!q) return;
    if (i >= q.steps.length) { this.complete(); return; }
    try { if (this.onStep && this.onStep(q.steps[i], i)) return; } catch (e) { console.error('[Cốt truyện] map', e); }   // 04/12 đợt B: bước nói chuyện diễn ngay bên NPC trên bản đồ
    try { this.drawStep(q.steps[i], i); } catch (e) { this.dlg.classList.add('show'); errBox(this.dlg, e, () => this.hideDlg()); }
  },
  next() {
    this.st.step++; this.save();
    this.runStep();
  },
  /** khung chung của 1 bước */
  frame(s, i, body) {
    const q = this.quest;
    const who = s.npc || (s.do === 'scene' || s.do === 'read' || s.do === 'radio' ? '' : s.vs && s.vs !== 'wild' ? s.vs : '');
    const lines = (s.say || []).concat(s.notes || [], s.clues || []);
    const dots = q.steps.map((x, j) => `<i class="${j < i ? 'ok' : j === i ? 'cur' : ''}"></i>`).join('');
    return `<div class="dc"><div class="dl-top"><span>${esc(q.title[0])}</span><span class="dots">${dots}</span>
        <button data-vi>${document.body.classList.contains('st-novi') ? 'Hiện tiếng Việt' : 'Ẩn tiếng Việt'}</button><button data-close>✕</button></div>
      <div class="dl-who"><span class="av">${icon(who)}</span><div><b>${esc(who || STEP_VI[s.do] || '')}</b><small>${esc(STEP_VI[s.do] || '')}</small></div>
        ${lines.length ? '<button class="say" data-say aria-label="Nghe đọc">🔊</button>' : ''}</div>
      ${body.media || ''}
      ${lines.length ? `<div class="dl-lines">${lines.map(l => `<p><b>${esc(fill(l[0]))}</b>${l[1] && l[1] !== '…' ? `<small>${esc(fill(l[1]))}</small>` : ''}</p>`).join('')}</div>` : ''}
      ${body.html || ''}</div>`;
  },
  bindFrame(s) {
    const d = this.dlg;
    d.querySelector('[data-close]').onclick = () => { this.hideDlg(); this.open(); };
    d.querySelector('[data-vi]').onclick = () => {
      const off = document.body.classList.toggle('st-novi');
      localStorage.setItem('t3d_story_vi', off ? '0' : '1');
      d.querySelector('[data-vi]').textContent = off ? 'Hiện tiếng Việt' : 'Ẩn tiếng Việt';
    };
    const lines = (s.say || []).concat(s.notes || [], s.clues || []).map(l => fill(l[0]));
    const sayB = d.querySelector('[data-say]');
    if (sayB) { sayB.onclick = () => speakEn(lines.join(' ')); setTimeout(() => { if (this.dlg.classList.contains('show')) speakEn(lines.join(' ')); }, 250); }
  },
  /** câu hỏi 3 đáp án (đáp án đúng = a[0], xáo trộn khi hiện) */
  askHtml(ask) {
    if (!ask) return '';
    const opts = shuffle(ask.a.map((t, k) => ({ t, k })));
    return `<div class="dl-q">${esc(fill(ask.q[0]))}<small>${esc(ask.q[1])}</small></div>
      <div class="dl-opts">${opts.map(o => `<button data-k="${o.k}">${esc(fill(o.t))}</button>`).join('')}</div>`;
  },
  bindAsk(onOk) {
    this.dlg.querySelectorAll('.dl-opts button').forEach(b => b.onclick = () => {
      if (b.dataset.k === '0') {
        b.classList.add('ok'); this.ctx.sfx?.();
        this.dlg.querySelectorAll('.dl-opts button').forEach(x => x.disabled = true);
        setTimeout(onOk, 550);
      } else { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); speakEn(b.textContent); }
    });
  },
  media(ids, cls = '') { return ids && ids.length ? `<div class="dl-media">${ids.map(id => `<img class="${cls}" src="${IMG(id)}" alt="">`).join('')}</div>` : ''; },
  drawStep(s, i) {
    const d = this.dlg, done = () => this.next();
    const mon = Array.isArray(s.pokemon) ? s.pokemon : s.pokemon ? [s.pokemon] : [];
    let body = { media: '', html: '' }, after = null;
    switch (s.do) {
      case 'lesson': {
        const L = this.ctx.lessonByNo(this.quest.no);
        if (L && !this.st.lessonId) { this.st.lessonId = L.id; this.save(); }
        const id = this.st.lessonId;
        if (id && this.ctx.lessonDoneToday(id)) { body.html = '<div class="dl-note">✅ Bạn đã làm bài này hôm nay!</div><button class="dl-next" data-n>Hoàn thành nhiệm vụ</button>'; after = () => d.querySelector('[data-n]').onclick = done; break; }
        body.media = '<div class="dl-win"><div class="big">📚</div></div>';
        body.html = id ? `<div class="dl-note">Bài của nhiệm vụ này: <b>${esc(L ? L.title : id)}</b><br>Đánh xong bài là nhiệm vụ hoàn thành.</div><button class="dl-next blue" data-n>📍 Đi tới bài</button>`
          : '<div class="dl-note">Đang tải danh sách bài… thử lại sau ít giây.</div>';
        after = () => d.querySelector('[data-n]') && (d.querySelector('[data-n]').onclick = () => { this.hideDlg(); this.ctx.goLesson(id); this.ctx.toast('📚 Làm xong bài này để hoàn thành nhiệm vụ cốt truyện!'); });
        break;
      }
      case 'puzzle': {
        const w = s.word.toUpperCase(), tiles = shuffle([...w].map((ch, k) => ({ ch, k })));
        body.media = '<div class="dl-win"><div class="big">🔐</div></div>';
        body.html = `<div class="dl-ans" data-a></div><div class="dl-tiles">${tiles.map(t => `<button data-c="${t.ch}">${t.ch}</button>`).join('')}</div>
          <button class="dl-next blue" data-r style="height:40px">↺ Làm lại</button>`;
        after = () => {
          let cur = '';
          const A = d.querySelector('[data-a]');
          d.querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
            cur += b.dataset.c; b.disabled = true; A.textContent = cur;
            if (cur.length === w.length) {
              if (cur === w) { A.style.background = '#d8f7e6'; this.ctx.sfx?.(); speakEn(w.toLowerCase()); setTimeout(done, 700); }
              else { A.style.background = '#ffe1df'; setTimeout(() => { cur = ''; A.textContent = ''; A.style.background = ''; d.querySelectorAll('[data-c]').forEach(x => x.disabled = false); }, 600); }
            }
          });
          d.querySelector('[data-r]').onclick = () => { cur = ''; A.textContent = ''; d.querySelectorAll('[data-c]').forEach(x => x.disabled = false); };
        };
        break;
      }
      case 'order': {
        const ev = s.events.map((e, k) => ({ e, k })), mix = shuffle(ev);
        body.html = `<div class="dl-ans col" data-a></div><div class="dl-tiles col">${mix.map(x => `<button data-k="${x.k}">${esc(fill(x.e[0]))}</button>`).join('')}</div>`;
        after = () => {
          let n = 0; const A = d.querySelector('[data-a]');
          d.querySelectorAll('.dl-tiles [data-k]').forEach(b => b.onclick = () => {
            if (+b.dataset.k !== n) { b.classList.remove('no'); void b.offsetWidth; b.style.borderColor = '#e5483b'; setTimeout(() => b.style.borderColor = '', 500); return; }
            n++; b.disabled = true; const sp = document.createElement('span'); sp.textContent = `${n}. ${b.textContent}`; A.appendChild(sp); speakEn(b.textContent);
            if (n === ev.length) { this.ctx.sfx?.(); setTimeout(done, 700); }
          });
        };
        break;
      }
      case 'choose': {
        body.html = `<div class="dl-pick">${s.pokemon.map(id => `<button data-id="${id}"><img src="${IMG(id)}" alt="">${esc(nameOf(id))}</button>`).join('')}</div>`;
        after = () => d.querySelectorAll('[data-id]').forEach(b => b.onclick = () => { this.giveSide(+b.dataset.id); done(); });
        break;
      }
      case 'gift': case 'evolve': case 'farewell': {
        if (s.do === 'gift') body.media = this.media(mon, 'big');
        if (s.do === 'evolve') body.media = this.media([s.from, s.to]);
        if (s.do === 'farewell') body.media = this.media(mon, 'big');
        body.html = this.askHtml(s.ask) + (s.ask ? '' : '<button class="dl-next" data-n>Tiếp</button>');
        const apply = () => {
          if (s.do === 'gift') this.giveSide(s.pokemon);
          if (s.do === 'evolve') { const x = this.st.side.find(p => p.id === s.from); if (x) { x.id = s.to; this.save(); } }
          if (s.do === 'farewell' && !STORY_RULES.farewellKeeps) { this.st.side = this.st.side.filter(p => p.id !== s.pokemon); this.save(); }
          done();
        };
        after = () => s.ask ? this.bindAsk(apply) : (d.querySelector('[data-n]').onclick = apply);
        break;
      }
      case 'vocab': case 'tree': {
        body.media = `<div class="dl-win"><div class="big">${s.do === 'vocab' ? '📖' : '🌳'}</div></div>`;
        body.html = `<button class="dl-next blue" data-g>${s.do === 'vocab' ? '🏠 Vào Nhà từ vựng' : '🌳 Tới Cây Thế Giới'}</button><button class="dl-next" data-n>Mình làm xong rồi ✓</button>`;
        after = () => {
          d.querySelector('[data-g]').onclick = () => { this.hideDlg(); (s.do === 'vocab' ? this.ctx.goVocab : this.ctx.goTree)(); this.ctx.toast('Làm xong thì mở lại 📖 Cốt truyện để đi tiếp nhé!'); };
          d.querySelector('[data-n]').onclick = done;
        };
        break;
      }
      case 'speak': {
        body.html = '<div class="dl-note">Bấm 🔊 nghe mẫu rồi đọc to theo nhé!</div><button class="dl-next" data-n>Mình đã đọc ✓</button>';
        after = () => d.querySelector('[data-n]').onclick = done;
        break;
      }
      case 'shop': case 'find': {
        const list = s.list ? s.list.map(x => `${x[0]} — ${x[1]} Poké Dollars`) : s.items;
        body.media = `<div class="dl-ans col">${list.map(x => `<span>${s.do === 'shop' ? '🛒' : '🔎'} ${esc(x)}</span>`).join('')}</div>`;
        body.html = this.askHtml(s.ask); after = () => this.bindAsk(done);
        break;
      }
      case 'who': {
        body.media = this.media(mon, 'sil big');
        body.html = this.askHtml(s.ask);
        after = () => this.bindAsk(() => { const im = d.querySelector('.dl-media img'); if (im) im.classList.remove('sil'); speakEn(nameOf(mon[0])); setTimeout(done, 900); });
        break;
      }
      default: {
        if (FIGHT.has(s.do)) {
          body.media = this.media(mon.slice(0, 3));
          const vs = s.vs && s.vs !== 'wild' ? s.vs : mon[0] ? nameOf(mon[0]) : '';
          const fightBtn = `<button class="dl-next blue" data-f>⚔️ Đấu${vs ? ' với ' + esc(vs) : ''}${s.badge ? ' · giành ' + esc(s.badge) : ''}</button>`;
          body.html = s.ask ? this.askHtml(s.ask) + `<div data-fw style="display:none">${fightBtn}</div>` : fightBtn;
          after = () => {
            const go = async () => {
              if (this.ctx.busy()) { this.ctx.toast('Đang bận đấu — xong trận rồi thử lại nhé!'); return; }
              this.hideDlg();
              const res = await this.ctx.fight(mon[0] || 25, s.do);
              if (res === null) { this.ctx.toast('Chưa đấu được ở đây — đi ra chỗ trống rồi thử lại nhé.'); this.dlg.classList.add('show'); return; }
              this.dlg.classList.add('show');
              if (res.won || res.caught) { this.ctx.toast(s.badge ? `🏅 Bạn giành được ${s.badge}!` : '🎉 Thắng rồi!'); done(); }
              else this.drawResult(s, i, '💪 Chưa thắng — Pokémon nghỉ một chút rồi đấu lại nhé!', go);
            };
            if (s.ask) this.bindAsk(() => { d.querySelector('[data-fw]').style.display = ''; d.querySelector('.dl-opts').style.display = 'none'; d.querySelector('[data-f]').onclick = go; });
            else d.querySelector('[data-f]').onclick = go;
          };
          break;
        }
        // các bước trò chuyện / quan sát / đọc…: lời thoại + 1 câu hỏi
        const showMon = ['observe', 'research', 'photo', 'care', 'rescue', 'return', 'weather', 'trace', 'fish', 'radio', 'ride', 'joy', 'guild', 'meet', 'interview'].includes(s.do);
        body.media = showMon ? this.media(mon.slice(0, 2)) : '';
        if (s.when) body.html += `<div class="dl-note">⏰ Pokémon này xuất hiện ${WHEN_VI[s.when] || s.when}</div>`;
        if (s.ask) { body.html += this.askHtml(s.ask); after = () => this.bindAsk(done); }
        else { body.html += '<button class="dl-next" data-n>Tiếp ▶</button>'; after = () => d.querySelector('[data-n]').onclick = done; }
      }
    }
    d.innerHTML = this.frame(s, i, body);
    this.bindFrame(s);
    after && after();
  },
  drawResult(s, i, msg, retry) {
    this.dlg.innerHTML = `<div class="dc"><div class="dl-win"><div class="big">😅</div><b>${esc(msg)}</b></div>
      <button class="dl-next blue" data-f>⚔️ Đấu lại</button><button class="dl-next" data-c style="background:#eef1f7;color:#3b4a63">Để sau</button></div>`;
    this.dlg.querySelector('[data-f]').onclick = retry;
    this.dlg.querySelector('[data-c]').onclick = () => { this.hideDlg(); this.open(); };
  },
  giveSide(id) {
    if (!this.st.side.some(p => p.id === id)) {
      const lv = this.quest?.gift?.lv || 5;
      this.st.side.push({ id, lv }); this.save();
      this.ctx.toast(`🎒 ${nameOf(id)} vào đội phụ (Lv ${lv})!`);
    }
  },
  onLesson(id) {
    const q = this.quest;
    if (!q || !this.due() || !this.st.lessonId || id !== this.st.lessonId) return;
    if (q.steps[this.st.step]?.do !== 'lesson') return;
    this.st.step++; this.save();
    setTimeout(() => this.complete(), 1800);
  },
  /** xong nhiệm vụ: thưởng, khoá tới mai, sang nhiệm vụ kế (đổi vùng → thưởng vùng + làm lại đội phụ) */
  async complete() {
    const q = this.quest; if (!q) return;
    const rw = q.reward;
    add('pkm_global_exp', rw.kn); add('pkm_global_dv', rw.dv); if (rw.stone) add('pkm_evo_stones', rw.stone);
    const st = this.st, oldReg = regionOfQuest(q.no), oldR = oldReg.key, ch = oldReg.chapters[q.chapter - 1];
    st.doneDay = day(); st.no++; st.step = 0; st.lessonId = null;
    const newR = st.no <= STORY_TOTAL ? regionOfQuest(st.no).key : null;
    let extra = '';
    if (ch && q.no === ch.quests[1]) {
      extra += `<br>🏁 <b>Hoàn thành Chặng ${ch.no}: ${esc(ch.title[1])}!</b> Cấp tối đa Pokémon mở tới <b>Lv.${this.levelCap()}</b>`;
      this.ctx.toast(`🏁 Hoàn thành Chặng ${ch.no} — Pokémon được lên tới Lv.${this.levelCap()}!`);
    }
    if (newR !== oldR) {
      st.rw[oldR] = 'pending'; extra += `<br>🎉 <b>Hoàn thành VÙNG ${oldReg.name}!</b> Mở 📖 Cốt truyện để chọn quà 4★`;
      if (STORY_REWARDS[oldR]?.legend) { st.rw['legend_' + oldR] = 'pending'; extra += ' + 1 Huyền thoại 🌟'; }
      if (STORY_REWARDS[oldR]?.final) { st.rw.final6 = 'pending'; extra += ' + 1 Pokémon 6★ 👑'; }
    }
    this.save();
    this.dlg.classList.add('show');
    this.dlg.innerHTML = `<div class="dc"><div class="dl-win"><div class="big">🎉</div><b>Hoàn thành nhiệm vụ!</b>
      <div class="dl-note">${esc(q.title[0])} · +${rw.kn} KN · +${rw.dv} DV${rw.stone ? ` · +${rw.stone} Đá Tiến Hoá` : ''}${extra}<br>Nhiệm vụ tiếp theo mở vào ngày mai.</div></div>
      <button class="dl-next" data-n>Tuyệt!</button></div>`;
    this.ctx.sfx?.();
    this.dlg.querySelector('[data-n]').onclick = () => { this.hideDlg(); this.open(); };
    await this.prepare();
  },
};
export { FIGHT, STEP_VI };
