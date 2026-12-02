/**
 * 3d-buddy.js — Pokémon đi cùng TRÒ CHUYỆN với người chơi (chốt 01/12/2026)
 *
 *  - Cứ 30–60 giây lúc rảnh (đã xong bài hôm nay, không trong trận / trong nhà / đang hỏi gì), Pokémon hỏi 1 câu
 *    lấy từ bảng tính: cột J (Câu hỏi), gợi ý cột K (đề xuất), câu mẫu cột L (Câu trả lời).
 *    Câu hỏi thuộc bài hôm nay + các bài đã qua. Bong bóng 💬 hiện trên đầu Pokémon, đọc to câu hỏi.
 *  - 01/12 (sửa): Pokémon NÓI câu hỏi, chữ nhấp nháy trên đầu; xong tự bật mic (nếu đã cho phép) — người chơi chỉ cần NÓI.
 *    Chạm gợi ý (K) / câu mẫu (L) để nghe mẫu rồi nói lại. Không gõ.
 *  - ĐÚNG khi câu trả lời có chứa 1 gợi ý ở cột K, hoặc có từ vựng của bài đó (cột C), hoặc chứa câu mẫu.
 *  - Thưởng BUDDY_REWARD (mặc định +2 DV +1 KN, thân thiết +1), tối đa BUDDY_DAY_MAX lượt / ngày.
 *  - Không trả lời: bong bóng tự tắt sau 20 giây, không bị trừ gì.
 */
import { startRecording, transcribeBoth } from '../all-shared.js';
import { speakEn } from './3d-ui-actions.js';
import { ensureVocabRows } from './3d-data.js';

export const BUDDY_EVERY = [30, 60];          // giây giữa 2 lần hỏi
export const BUDDY_REWARD = { dv: 2, exp: 1 };
export const BUDDY_DAY_MAX = 20;
const SHOW_SEC = 20;

const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const IMG = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
/** chữ thường, bỏ dấu câu, gộp khoảng trắng, I'm = I am */
const norm = t => ' ' + String(t || '').toLowerCase().replace(/[’`]/g, "'")
  .replace(/\b(i|you|we|they|he|she|it|that|what|there)'(m|re|s|ll|ve|d)\b/g, (m, a, b) => `${a} ${({ m: 'am', re: 'are', s: 'is', ll: 'will', ve: 'have', d: 'would' })[b]}`)
  .replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
const has = (hay, needle) => { const n = norm(needle).trim(); return n.length > 0 && hay.includes(' ' + n + ' '); };
/** cột K: "I am","I'm" → ['I am', "I'm"] */
function parseSuggest(k) {
  const s = String(k || '').trim();
  if (!s) return [];
  const q = [...s.matchAll(/"([^"]+)"/g)].map(m => m[1].trim()).filter(Boolean);
  return (q.length ? q : s.split(/[,;\n]/).map(x => x.trim())).filter(Boolean).slice(0, 6);
}
const dayKey = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

export const Buddy = {
  items: null, recent: [], timer: 20 + Math.random() * 20, bubble: null, panel: null, cur: null, showT: 0,
  /** ctx = { S, toast, canTalk(), lessonIds() → [id], leadTop() → Vector3, toScreen(v) → {x,y,on}, onCorrect(rewarded), onAsk() } */
  init(ctx) { this.ctx = ctx; injectCss(); },

  /** Câu hỏi của các bài (đọc từ bảng tính 1 lần, lọc theo bài mỗi lần hỏi) */
  async load() {
    if (this.items) return this.items;
    const { rows, colID, colWord } = await ensureVocabRows();
    const C = window.COLS_VOCAB || {}, cQ = C.QUESTION ?? 9, cK = C.SUGGEST_ANS ?? 10, cL = C.FINAL_ANS ?? 11;
    const out = [], words = new Map();
    for (const r of rows) {
      const d = Array.isArray(r) ? r : Object.values(r);
      const id = String(d[colID] ?? '').trim();
      if (!id) continue;
      const w = String(d[colWord] ?? '').trim();
      if (w) { if (!words.has(id)) words.set(id, new Set()); words.get(id).add(w); }
      const q = String(d[cQ] ?? '').trim(), a = String(d[cL] ?? '').trim();
      if (!q || !a || q.length > 80) continue;
      out.push({ id, q, a, sug: parseSuggest(d[cK]) });
    }
    out.forEach(it => { it.words = [...(words.get(it.id) || [])]; });
    this.items = out;
    return out;
  },
  todayCount() { try { const o = JSON.parse(localStorage.getItem('t3d_buddy') || 'null'); return o && o.day === dayKey() ? o.n : 0; } catch (e) { return 0; } },
  addCount() { localStorage.setItem('t3d_buddy', JSON.stringify({ day: dayKey(), n: this.todayCount() + 1 })); },

  /** Mỗi khung hình */
  update(dt) {
    if (!this.ctx) return;
    if (this.bubble && this.ctx.S.battle) this.close();
    const can = this.ctx.canTalk();
    if (this.bubble) {
      if (!this.rec) this.showT -= dt;
      if (this.showT <= 0 || (!can && !this.rec)) { this.close(); return; }
      this.placeBubble();
      return;
    }
    if (!can) return;
    this.timer -= dt;
    if (this.timer <= 0) { this.timer = BUDDY_EVERY[0] + Math.random() * (BUDDY_EVERY[1] - BUDDY_EVERY[0]); this.ask(); }
  },

  async ask() {
    let all;
    try { all = await this.load(); } catch (e) { return; }
    const ids = new Set(this.ctx.lessonIds());
    let pool = all.filter(it => ids.has(it.id) && !this.recent.includes(it.q));
    if (!pool.length) pool = all.filter(it => ids.has(it.id));
    if (!pool.length || !this.ctx.canTalk()) return;
    const it = pool[Math.floor(Math.random() * pool.length)];
    this.recent = [it.q, ...this.recent].slice(0, 6);
    this.cur = { ...it, tries: 0 };
    this.ctx.onAsk && this.ctx.onAsk();
    this.showBubble();
    // Pokémon NÓI câu hỏi (chữ nhấp nháy trên đầu) → xong thì tự bật mic nếu đã cho phép, chưa thì chờ chạm 🎤
    this.say(it.q, () => this.autoListen());
  },
  say(text, then) {
    if (!this.bubble) return;
    this.bubble.classList.add('talk');
    speakEn(text, { pitch: 1.35, onend: () => { this.bubble?.classList.remove('talk'); then && then(); } });
  },
  async autoListen() {
    if (!this.bubble || this.rec) return;
    let granted = false;
    try { granted = (await navigator.permissions.query({ name: 'microphone' })).state === 'granted'; } catch (e) { /* trình duyệt không hỗ trợ hỏi quyền */ }
    if (granted) this.listen(); else this.status('Chạm 🎤 rồi nói câu trả lời bằng tiếng Anh nhé!');
  },

  // ───── bong bóng thoại trên đầu Pokémon: câu hỏi nhấp nháy + gợi ý + nút 🎤 ─────
  showBubble() {
    this.hideBubble();
    const it = this.cur, left = Math.max(0, BUDDY_DAY_MAX - this.todayCount());
    const b = document.createElement('div');
    b.id = 'buddy-bubble';
    b.innerHTML = `<button class="bb-x" aria-label="Để sau">✕</button>
      <b class="bb-q">${esc(it.q)}</b>
      <div class="bb-sug">${[...it.sug, it.a].slice(0, 4).map((t, k) => `<button class="bb-chip${t === it.a ? ' model' : ''}" data-t="${esc(t)}">${t === it.a ? '💡 ' : ''}${esc(t)}</button>`).join('')}</div>
      <div class="bb-row"><button class="bb-mic" aria-label="Nói">🎤</button><span class="bb-st">${left ? `Nói đúng: +${BUDDY_REWARD.dv} DV +${BUDDY_REWARD.exp} KN` : 'Hôm nay hết lượt thưởng — vẫn luyện nói nhé!'}</span></div>`;
    b.querySelector('.bb-x').onclick = () => this.close();
    b.querySelector('.bb-mic').onclick = () => this.listen();
    b.querySelectorAll('.bb-chip').forEach(c => c.onclick = () => { this.stopRec(); speakEn(c.dataset.t); this.status('Nghe mẫu rồi chạm 🎤 nói lại nhé!'); });
    document.body.appendChild(b);
    this.bubble = b; this.showT = SHOW_SEC + 15;
    this.placeBubble();
  },
  status(t) { const e = this.bubble?.querySelector('.bb-st'); if (e) e.innerHTML = t; },
  placeBubble() {
    const p = this.ctx.toScreen(this.ctx.leadTop());
    const b = this.bubble;
    if (!p.on) { b.style.opacity = '0.0'; b.style.pointerEvents = 'none'; return; }
    b.style.opacity = '1'; b.style.pointerEvents = '';
    const w = b.offsetWidth || 220, x = Math.max(w / 2 + 6, Math.min(innerWidth - w / 2 - 6, p.x));
    b.style.left = x + 'px'; b.style.top = Math.max((b.offsetHeight || 120) + 8, p.y) + 'px';
  },
  hideBubble() { this.bubble?.remove(); this.bubble = null; },
  close() { this.stopRec(); this.hideBubble(); this.cur = null; },
  stopRec() { try { this.rec?.stop(); } catch (e) { /* */ } },
  openPanel() { this.listen(); },
  get panel() { return this.bubble && this.rec ? this.bubble : null; },
  closePanel() { this.close(); },

  async listen() {
    if (!this.bubble || !this.cur) return;
    if (this.rec) { this.rec.stop(); return; }
    const btn = this.bubble.querySelector('.bb-mic');
    try { this.rec = await startRecording(6000); }
    catch (e) { this.status('Chưa mở được micro — cho phép micro trong trình duyệt rồi chạm 🎤 lại nhé.'); return; }
    this.showT = SHOW_SEC + 10;
    btn.classList.add('on'); btn.textContent = '⏹';
    this.status('🎤 Đang nghe… nói đi! (chạm ⏹ khi nói xong)');
    const blob = await this.rec.blob;
    this.rec = null;
    if (!this.bubble) return;
    btn.classList.remove('on'); btn.textContent = '🎤';
    this.status('Đang nghe lại…');
    let heard = '';
    try { const r = await transcribeBoth(blob); heard = (r.server || r.browser || '').trim(); } catch (e) { /* */ }
    if (!this.bubble) return;
    if (!heard) { this.status('Chưa nghe rõ — chạm 🎤 nói to hơn một chút nhé.'); return; }
    this.check(heard);
  },

  check(text) {
    const it = this.cur;
    if (!it) return;
    const h = norm(text);
    const ok = it.sug.some(s => has(h, s)) || it.words.some(w => has(h, w)) || has(h, it.a) || norm(it.a).trim() === h.trim();
    it.tries++;
    if (!ok) {
      this.status(`Mình nghe: “${esc(text)}” 🤔 ${it.tries < 3 ? 'Thử lại nhé — chạm 💡 nghe câu mẫu!' : 'Câu mẫu đây, lần sau nhé!'}`);
      if (it.tries >= 3) { this.say(it.a); setTimeout(() => this.close(), 3500); }
      else this.say(['Hmm, try again!', 'Say it again, please!'][it.tries % 2]);
      return;
    }
    const canReward = this.todayCount() < BUDDY_DAY_MAX;
    if (canReward) this.addCount();
    this.status(`✅ “${esc(text)}” ${canReward ? `<b>+${BUDDY_REWARD.dv} DV +${BUDDY_REWARD.exp} KN</b>` : ''}`);
    this.bubble.querySelector('.bb-q').textContent = ['Great!', 'Nice!', 'Awesome!', 'Well done!'][Math.floor(Math.random() * 4)] + ' 💖';
    this.say(this.bubble.querySelector('.bb-q').textContent.replace(' 💖', ''));
    this.ctx.onCorrect && this.ctx.onCorrect(canReward);
    setTimeout(() => this.close(), 2600);
  },
};

function injectCss() {
  if ($('buddy-css')) return;
  const st = document.createElement('style'); st.id = 'buddy-css';
  st.textContent = `
#buddy-bubble { position: fixed; z-index: 45; transform: translate(-50%, -100%); width: min(300px, 84vw); display: flex; flex-direction: column; align-items: center; gap: 6px;
  background: #fff; color: #18233d; border-radius: 18px; padding: 10px 12px 9px; box-shadow: 0 6px 18px rgba(0,0,0,.28); border: 3px solid #ffcb05; text-align: center;
  animation: bbIn .35s ease-out; transition: opacity .2s; }
#buddy-bubble::after { content: ''; position: absolute; bottom: -12px; left: 50%; margin-left: -9px; border: 9px solid transparent; border-top-color: #ffcb05; border-bottom: 0; }
#buddy-bubble .bb-x { position: absolute; top: -12px; right: -12px; width: 30px; height: 30px; border-radius: 50%; background: #18233d; color: #fff; font-size: 14px; }
#buddy-bubble .bb-q { font-size: 18px; line-height: 1.25; }
#buddy-bubble.talk .bb-q { animation: bbBlink .5s ease-in-out infinite alternate; }
#buddy-bubble.talk { border-color: #ff9f1a; }
.bb-sug { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px; }
.bb-chip { padding: 4px 10px; border-radius: 99px; background: #eef1fb; color: #24324f; font-weight: 800; font-size: 13px; }
.bb-chip.model { background: #e7f7ec; color: #1d6b3b; }
.bb-row { display: flex; align-items: center; gap: 8px; width: 100%; }
.bb-mic { width: 52px; height: 52px; flex: none; border-radius: 50%; background: #e5483b; color: #fff; font-size: 24px; box-shadow: 0 3px 0 #a92d22; }
.bb-mic.on { background: #2fd07a; box-shadow: 0 3px 0 #1d8a50; animation: bbPulse 1s infinite; }
.bb-st { flex: 1; font-size: 12px; font-weight: 700; color: #4a5672; text-align: left; line-height: 1.3; }
@keyframes bbIn { from { transform: translate(-50%, -80%) scale(.6); opacity: 0; } }
@keyframes bbBlink { from { color: #18233d; } to { color: #e5483b; transform: scale(1.04); } }
@keyframes bbPulse { 50% { transform: scale(1.12); } }
@media (prefers-reduced-motion: reduce) { #buddy-bubble, #buddy-bubble .bb-q, .bb-mic.on { animation: none !important; } }`;
  document.head.appendChild(st);
}
