/**
 * 3d-gym.js — NHÀ THI ĐẤU ở quảng trường: huấn luyện viên đứng trước cửa + thi trắc nghiệm lấy huy hiệu.
 *
 *  - 5 nhà = 5 lớp. Thi TOÀN BỘ từ của lớp đó, Việt → Anh hoặc Anh → Việt (ngẫu nhiên), 4 lựa chọn.
 *  - Chia chặng 20 câu. Trả lời câu nào lưu câu đó → thoát giữa chừng, hôm sau thi tiếp được.
 *  - Đúng: Pokémon của mình ra 1 đòn nhẹ vào Pokémon của huấn luyện viên. Sai: bị đánh lại + hiện đáp án.
 *  - Hết các chặng mới tính %: ≥70 Đồng · ≥80 Bạc · ≥90 Vàng · 100 Kim cương (3d-data-gym.js).
 *    Thưởng mỗi mức 1 lần; Kim cương thêm 1 Pokémon hiếm của khu. Giữ huy hiệu cao nhất, thi lại thoải mái.
 *  - Lưu: t3d_gym (tiến độ đang thi), t3d_badges (huy hiệu) — đồng bộ Firebase cùng tiến độ khác.
 */
import { THREE, Core, setFocusRect } from './3d-core.js';
import { PkmSprite } from './3d-sprites.js';
import { playSkill, loadTypeSkills, glow, sparkBurst, popText, tween, wait } from './3d-skill.js';
import { battleLife } from './3d-battle-life.js';   // 11/12: hoạt động lúc chờ
import { playerSkills, typeSkills, prepareTypes } from './3d-tree-battle.js';   // 10/12: cây chiêu mới
import { Sfx } from './3d-sound.js';
import { ensureVocabRows } from './3d-data.js';
import { STAGE_SIZE, BADGES, BADGE_BY_ID, LEADERS, RARE_FALLBACK_DV } from './3d-data-gym.js';
import { ZONES } from './3d-data-world.js';
import { Chibi } from './3d-char.js';
import { dressChibi } from './3d-char-gear.js';
import { speakEn } from './3d-ui-actions.js';
import { poolOf } from './3d-wildlife.js';
import { catchCheck, addCaught } from './3d-capture.js';
import { addReward } from './3d-battle.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const J = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const zoneOf = cls => ZONES.find(z => z.cls === cls) || ZONES[0];
const cloud = () => { try { window.savePkmProgressToFirebase?.(); } catch (e) { /* lưu sau */ } };

export const getBadges = () => J('t3d_badges', {});
const getProg = () => J('t3d_gym', {});
const setProg = p => localStorage.setItem('t3d_gym', JSON.stringify(p));

/** Từ vựng cả lớp: [{ word, meaning }] (bỏ từ trùng / thiếu nghĩa) */
const VOCAB = new Map();
async function classVocab(cls) {
  if (VOCAB.has(cls)) return VOCAB.get(cls);
  const { rows, colID, colWord } = await ensureVocabRows();
  const colMean = window.QuizManager?.COLS?.MEANING ?? 24;
  const seen = new Set(), out = [];
  for (const r of rows) {
    const d = Array.isArray(r) ? r : Object.values(r);
    const id = (d[colID] ?? '').toString().trim();
    if (!id.startsWith(cls + '-')) continue;
    const word = (d[colWord] ?? '').toString().trim(), meaning = (d[colMean] ?? '').toString().trim();
    if (!word || !meaning || seen.has(word.toLowerCase())) continue;
    seen.add(word.toLowerCase()); out.push({ word, meaning });
  }
  VOCAB.set(cls, out);
  return out;
}

const CSS = `
#gym-ui { position: fixed; z-index: 72; left: 0; right: 0; bottom: 0; transform: translateY(105%); transition: transform .28s; background: #13253f; color: #fff;
  border-radius: 22px 22px 0 0; box-shadow: 0 -10px 30px rgba(0,0,0,.35); padding: 14px 14px calc(14px + var(--sab, 0px)); max-height: 62vh; overflow-y: auto; }
#gym-ui.show { transform: translateY(0); }
#gym-ui .g-head { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
#gym-ui .g-head img { width: 52px; height: 52px; image-rendering: pixelated; background: rgba(255,255,255,.08); border-radius: 14px; }
#gym-ui .g-head h3 { margin: 0; font-size: 17px; font-weight: 900; line-height: 1.15; }
#gym-ui .g-head small { display: block; color: #b9c7dc; font-size: 12px; font-weight: 800; }
#gym-ui .g-x { margin-left: auto; height: 36px; padding: 0 12px; border-radius: 18px; background: rgba(255,255,255,.1); color: #fff; font-weight: 900; font-size: 13px; flex: none; }
#gym-ui .g-badges { display: flex; gap: 6px; margin: 8px 0; }
#gym-ui .g-b { flex: 1; border-radius: 14px; padding: 8px 4px; text-align: center; background: rgba(255,255,255,.06); font-size: 11px; font-weight: 800; color: #8ea2bd; }
#gym-ui .g-b .e { font-size: 22px; display: block; filter: grayscale(1) opacity(.45); }
#gym-ui .g-b.got { background: rgba(255,203,5,.14); color: #ffe48a; }
#gym-ui .g-b.got .e { filter: none; }
#gym-ui .g-info { font-size: 13px; font-weight: 800; color: #dfe8f7; line-height: 1.5; margin: 6px 0 10px; }
#gym-ui .g-bar { height: 10px; border-radius: 5px; background: rgba(255,255,255,.1); overflow: hidden; margin: 4px 0 2px; }
#gym-ui .g-bar i { display: block; height: 100%; background: linear-gradient(90deg,#2fd07a,#ffcb05); }
#gym-ui .g-btn { width: 100%; height: 50px; border-radius: 16px; background: #ffcb05; color: #3a2a00; font-weight: 900; font-size: 16px; margin-top: 8px; }
#gym-ui .g-btn.sec { background: rgba(255,255,255,.12); color: #fff; font-size: 14px; height: 42px; }
#gym-ui .g-q { text-align: center; margin: 6px 0 12px; }
#gym-ui .g-q .p { font-size: 13px; font-weight: 800; color: #b9c7dc; }
#gym-ui .g-q .w { font-size: 28px; font-weight: 900; color: #fff; line-height: 1.2; margin-top: 2px; word-break: break-word; }
#gym-ui .g-q .w.vi { font-size: 22px; color: #ffe48a; }
#gym-ui .g-q button { margin-left: 6px; width: 34px; height: 34px; border-radius: 50%; background: rgba(255,255,255,.12); color: #fff; font-size: 15px; vertical-align: 6px; }
#gym-ui .g-opts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
#gym-ui .g-o { min-height: 52px; padding: 6px 8px; border-radius: 14px; background: #fff; color: #10203a; font-weight: 900; font-size: 15px; line-height: 1.2; word-break: break-word; }
#gym-ui .g-o.ok { background: #2fd07a; color: #04321a; }
#gym-ui .g-o.bad { background: #ff6b5a; color: #fff; }
#gym-ui .g-o:disabled { opacity: 1; }
#gym-ui .g-top { display: flex; justify-content: space-between; font-size: 12px; font-weight: 900; color: #b9c7dc; }
#gym-ui .g-top b { color: #9fe6b8; }
#gym-ui .g-res { text-align: center; }
#gym-ui .g-res .big { font-size: 46px; }
#gym-ui .g-res h3 { font-size: 20px; margin: 4px 0; }
body.gym-open .map-only { visibility: hidden; }
@media (orientation: landscape) and (max-height: 520px) {
  #gym-ui { left: auto; top: 0; width: min(420px, 50vw); max-height: none; border-radius: 22px 0 0 22px; transform: translateX(105%); }
  #gym-ui.show { transform: translateX(0); }
}`;

export const Gym = {
  /** ctx = { S, H, nearX, toast, resetActs, onBadge() } */
  init(ctx) {
    this.ctx = ctx;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    this.el = document.createElement('div'); this.el.id = 'gym-ui'; this.el.setAttribute('role', 'dialog');
    document.body.appendChild(this.el);
    this.npcs = [];
  },

  // ───────────── Huấn luyện viên đứng trước cửa (dựng khi tới gần quảng trường) ─────────────
  setupNPCs(spots) {
    for (const sp of spots.filter(s => s.kind === 'gym')) {
      const L = LEADERS[sp.cls]; if (!L) continue;
      const len = Math.hypot(sp.x, sp.z) || 1, d = V(-sp.x / len, 0, -sp.z / len), side = V(-d.z, 0, d.x);
      this.npcs.push({ sp, L, d, side, char: null, pkm: null });
    }
  },
  update(dt) {
    const { S, H, nearX } = this.ctx, px = S.T.pos.x, pz = S.T.pos.z;
    for (const n of this.npcs) {
      // đứng cách cửa 2,4 m cho khỏi bị mái nhà che
      const x = nearX(n.sp.x, px) + n.d.x * 2.4, z = nearX(n.sp.z, pz) + n.d.z * 2.4;
      const near = Math.hypot(x - px, z - pz) < 70;
      if (near && !n.char) {
        n.char = new Chibi(n.L.look, { lite: true }); dressChibi(n.char, n.L.gear, true);
        n.char.group.scale.setScalar(1.08);
        Core.scene.add(n.char.group);
        n.pkm = new PkmSprite(n.L.pkm, { scale: 1.1 }); Core.scene.add(n.pkm.group); n.pkm.load(40);
        n.idleT = 0;
      } else if (!near && n.char && this.active !== n) {
        n.char.dispose(); Core.scene.remove(n.pkm.group); n.char = null; n.pkm = null;
      }
      if (!n.char) continue;
      n.base = V(x, 0, z);
      const g = n.char.group;
      g.position.set(x, H(x, z), z);
      g.rotation.y = Math.atan2(n.d.x, n.d.z);
      if (this.active !== n) {
        const p = V(x + n.side.x * 1.4 + n.d.x * 0.4, 0, z + n.side.z * 1.4 + n.d.z * 0.4);
        n.pkm.group.position.set(p.x, H(p.x, p.z), p.z);
        n.pkm.faceToward(p.x + n.d.x, p.z + n.d.z);
        n.idleT -= dt;
        if (n.idleT <= 0) { n.idleT = 6 + Math.random() * 8; n.char.play(Math.random() < 0.5 ? 'wave' : 'jump'); }
      }
      n.char.update(dt, 0, false);
    }
  },
  get isOpen() { return this.el.classList.contains('show'); },
  npcOf(cls) { return this.npcs.find(n => n.sp.cls === cls); },

  // ───────────── Bảng giới thiệu ─────────────
  async open(cls) {
    const L = LEADERS[cls]; if (!L || this.ctx.S.battle) return;
    this.cls = cls;
    document.body.classList.add('gym-open');
    this.el.innerHTML = `<div class="g-info">Đang tải từ vựng lớp ${cls}…</div>`;
    requestAnimationFrame(() => this.el.classList.add('show'));
    let vocab;
    try { vocab = await classVocab(cls); } catch (e) { vocab = []; }
    if (vocab.length < 8) { this.el.innerHTML = `<div class="g-info">Chưa tải được từ vựng lớp ${cls}. Kiểm tra mạng rồi thử lại.</div><button class="g-btn sec" id="g-close">Đóng</button>`; $('g-close').onclick = () => this.close(); return; }
    this.vocab = vocab;
    this.renderIntro();
  },
  renderIntro() {
    const cls = this.cls, L = LEADERS[cls], Z = zoneOf(cls), vocab = this.vocab;
    const b = getBadges()[cls] || {}, pr = getProg()[cls];
    const total = vocab.length, stages = Math.ceil(total / STAGE_SIZE);
    const going = pr && !pr.done && pr.pos > 0;
    const got = BADGE_BY_ID[b.best];
    this.el.innerHTML = `
      <div class="g-head"><img src="${sprite(L.pkm)}" alt=""><div><h3>🏟️ Nhà thi đấu ${Z.icon} ${esc(Z.name)}</h3><small>${esc(L.name)} · Lớp ${cls} · ${total} từ · ${stages} chặng × ${STAGE_SIZE} câu</small></div><button class="g-x" id="g-close">Đóng</button></div>
      <div class="g-badges">${BADGES.map(B => `<div class="g-b ${got && got.i >= BADGE_BY_ID[B.id].i ? 'got' : ''}"><span class="e">${B.icon}</span>${B.name}<br>${B.min === 100 ? '100%' : '≥' + B.min + '%'}</div>`).join('')}</div>
      <div class="g-info">${got ? `Huy hiệu cao nhất: <b>${got.icon} ${got.name}</b> (${b.pct}%).` : 'Chưa có huy hiệu.'}
        ${going ? `<br>Đang thi: chặng <b>${Math.floor(pr.pos / STAGE_SIZE) + 1}/${stages}</b> · đúng <b>${pr.right}/${pr.pos}</b> câu (${Math.round(pr.right / pr.pos * 100)}%)<div class="g-bar"><i style="width:${pr.pos / total * 100}%"></i></div>` : '<br>Hết tất cả các chặng mới tính % để trao huy hiệu. Thoát giữa chừng vẫn được lưu.'}</div>
      <button class="g-btn" id="g-go">${going ? `▶ Thi tiếp chặng ${Math.floor(pr.pos / STAGE_SIZE) + 1}` : '⚔️ Bắt đầu thi'}</button>
      ${going ? '<button class="g-btn sec" id="g-reset">↺ Làm lại từ đầu</button>' : ''}`;
    $('g-close').onclick = () => this.close();
    $('g-go').onclick = () => { if (!going) this.fresh(); this.startStage(); };
    if ($('g-reset')) $('g-reset').onclick = () => { this.fresh(); this.renderIntro(); };
    Sfx.select && Sfx.select();
  },
  fresh() {
    const p = getProg();
    p[this.cls] = { words: shuffle(this.vocab.map(v => v.word)), pos: 0, right: 0, done: false, at: Date.now() };
    setProg(p);
  },
  close() {
    this.el.classList.remove('show');
    document.body.classList.remove('gym-open');
    if (this.active) this.endScene();
  },

  // ───────────── Sân đấu ─────────────
  async startStage() {
    const { S, H } = this.ctx;
    const n = this.npcOf(this.cls);
    if (!n || !n.char || !S.lead) { this.ctx.toast('Lại gần nhà thi đấu hơn nhé!'); return; }
    this.ctx.resetActs();
    S.battle = { gym: true };
    S.T.target = null;
    this.active = n;
    const b = n.base, d = n.d, s = n.side;
    const at = k => { const p = V(b.x + d.x * k, 0, b.z + d.z * k); p.y = H(p.x, p.z); return p; };
    this.enemyHome = at(2.0); this.meHome = at(5.4);
    const me = at(7.0).addScaledVector(s, 0.9); me.y = H(me.x, me.z);
    S.T.pos.copy(me); S.trainer.position.copy(me); S.trainer.rotation.y = Math.atan2(-d.x, -d.z);
    S.lead.group.position.copy(this.meHome); S.L.pos.copy(this.meHome);
    n.pkm.group.position.copy(this.enemyHome);
    S.lead.faceToward(this.enemyHome.x, this.enemyHome.z); n.pkm.faceToward(this.meHome.x, this.meHome.z);
    glow(V(this.enemyHome.x, this.enemyHome.y + 0.8, this.enemyHome.z), new THREE.Color('#ffffff'), 1.6, 0.4, { grow: 1.5 });
    n.char.play('wave');
    // camera nhìn ngang sân, lệch về phía mình
    const C = Core.CAM;
    this.camSave = { d: C.distGoal, p: C.pitchGoal, l: C.lookYGoal };
    // camera đứng phía quảng trường (chỗ trống), lệch sang 1 bên để thấy cả 2 Pokémon
    const mid = at(3.6), cd = V().copy(d).addScaledVector(s, 0.45).normalize();
    C.focus.copy(mid); C.yawGoal = Math.atan2(cd.x, cd.z); C.distGoal = Core.W < Core.H ? 22 : 14; C.pitchGoal = THREE.MathUtils.degToRad(44);   // màn dọc: lùi xa hơn C.lookYGoal = 0.8;
    const land = Core.W > Core.H;
    setFocusRect(land ? { x: 0, y: 0, w: Core.W - Math.min(420, Core.W * 0.5), h: Core.H } : { x: 0, y: 0, w: Core.W, h: Core.H * 0.42 });
    this.meType = S.leadData.type || 'normal';
    // 10/12: mình = chiêu Nhẹ cây đã chọn; thủ lĩnh = chiêu Nhẹ ngẫu nhiên trong cây hệ họ (chưa có → đòn thường)
    try { this.meSkills = (await playerSkills(S.leadData)).filter(k => k.tier === 'light'); this.enSkills = (await typeSkills(n.L.type)).filter(k => k.tier === 'light'); prepareTypes([this.meType, n.L.type]).catch(() => {}); } catch (e) { this.meSkills = []; this.enSkills = []; }
    const pr = getProg()[this.cls];
    this.stageEnd = Math.min(pr.words.length, (Math.floor(pr.pos / STAGE_SIZE) + 1) * STAGE_SIZE);
    this.stageStart = Math.floor(pr.pos / STAGE_SIZE) * STAGE_SIZE;
    this.stageRight = 0;
    // 11/12: HOẠT ĐỘNG LÚC CHỜ — 2 con nghịch / khiêu khích trong lúc chờ trả lời (Gym bận = đang ra đòn)
    if (this.life) this.life.stop();
    try { this.life = battleLife({ busy: () => !!this.busy || !this.active }); this.life.add(S.lead, n.pkm, this.meType, n.L.type || 'normal'); } catch (e) { console.warn('[battle-life]', e); this.life = null; }
    this.ask();
  },
  endScene() {
    const { S } = this.ctx;
    if (this.life) { this.life.stop(); this.life = null; }   // 11/12: trả 2 con về nguyên dáng
    const C = Core.CAM;
    if (this.camSave) { C.distGoal = this.camSave.d; C.pitchGoal = this.camSave.p; C.lookYGoal = this.camSave.l; this.camSave = null; }
    setFocusRect(null);
    this.active = null;
    S.battle = null;
    S.L.vel = null;
  },

  // ───────────── Câu hỏi ─────────────
  ask() {
    const pr = getProg()[this.cls];
    if (pr.pos >= this.stageEnd) return this.stageDone();
    const word = pr.words[pr.pos];
    const item = this.vocab.find(v => v.word === word) || this.vocab[pr.pos % this.vocab.length];
    const enToVi = Math.random() < 0.5;
    const pool = shuffle(this.vocab.filter(v => v.word !== item.word && (enToVi ? v.meaning !== item.meaning : v.word.toLowerCase() !== item.word.toLowerCase()))).slice(0, 3);
    const opts = shuffle([item, ...pool]).map(v => (enToVi ? v.meaning : v.word));
    const ans = enToVi ? item.meaning : item.word;
    const total = pr.words.length, stages = Math.ceil(total / STAGE_SIZE), stage = Math.floor(this.stageStart / STAGE_SIZE) + 1;
    this.el.innerHTML = `
      <div class="g-top"><span>Chặng ${stage}/${stages} · Câu ${pr.pos - this.stageStart + 1}/${this.stageEnd - this.stageStart}</span><span>Đúng <b>${this.stageRight}</b> · Tổng ${pr.right}/${pr.pos}</span></div>
      <div class="g-bar"><i style="width:${(pr.pos - this.stageStart) / (this.stageEnd - this.stageStart) * 100}%"></i></div>
      <div class="g-q">${enToVi
        ? `<div class="p">Từ này nghĩa là gì?</div><div class="w">${esc(item.word)}<button id="g-say" aria-label="Nghe">🔊</button></div>`
        : `<div class="p">Tiếng Anh là gì?</div><div class="w vi">${esc(item.meaning)}</div>`}</div>
      <div class="g-opts">${opts.map((o, i) => `<button class="g-o" data-i="${i}">${esc(o)}</button>`).join('')}</div>
      <button class="g-btn sec" id="g-pause">⏸ Tạm dừng (đã lưu)</button>`;
    if (enToVi) { speakEn(item.word); $('g-say').onclick = () => speakEn(item.word); }
    $('g-pause').onclick = () => { this.endScene(); this.renderIntro(); };
    this.el.querySelectorAll('.g-o').forEach(btn => btn.onclick = () => this.answer(btn, opts[+btn.dataset.i] === ans, ans, item));
  },
  async answer(btn, ok, ans, item) {
    if (this.busy) return; this.busy = true;
    const all = [...this.el.querySelectorAll('.g-o')];
    all.forEach(b => { b.disabled = true; if (b.textContent === ans) b.classList.add('ok'); });
    if (!ok) btn.classList.add('bad');
    const p = getProg(), pr = p[this.cls];
    pr.pos++; if (ok) { pr.right++; this.stageRight++; }
    setProg(p);
    if (ok) Sfx.select(); else Sfx.miss();
    if (!ok) speakEn(item.word);
    await this.hit(ok);
    if (!ok && this.life && this.ctx.S.lead) this.life.event(this.ctx.S.lead, 'wrong');   // 11/12: trả lời sai → con mình ngã dập mặt
    await wait(ok ? 0.15 : 0.9);
    this.busy = false;
    if (this.active) this.ask();
  },
  async hit(mine) {
    const { S } = this.ctx, n = this.active; if (!n || !S.lead || !n.pkm) return;
    const list = mine ? this.meSkills : this.enSkills;
    const sk = list.length ? list[(Math.random() * list.length) | 0].id : 'tackle';
    const atk = mine ? S.lead : n.pkm, tgt = mine ? n.pkm : S.lead;
    await Promise.race([
      playSkill(sk, { attacker: atk, target: tgt, type: mine ? this.meType : n.L.type, missed: false, power: 0.6, onImpact: () => { tgt.flash('hurt', 0.18); popText(tgt.worldTop(V()), mine ? 'Đúng!' : 'Sai rồi', mine ? 'tag' : 'dmg'); } }),
      wait(sk.startsWith('tr_') ? 4.2 : 2.2),   // 10/12: chiêu cây Nhẹ có đủ 4 thời kỳ (gồng → bay → khựng → hậu chấn) ~2,5–3,5 giây
    ]).catch(() => {});
    // về chỗ (chiêu có thể đẩy Pokémon đi)
    S.lead.group.position.copy(this.meHome); n.pkm.group.position.copy(this.enemyHome);
    S.lead.body.position.set(0, 0, 0); n.pkm.body.position.set(0, 0, 0);
  },

  // ───────────── Hết chặng / hết bài thi ─────────────
  stageDone() {
    const p = getProg(), pr = p[this.cls], total = pr.words.length;
    const n = this.stageEnd - this.stageStart;
    if (pr.pos < total) {
      this.endScene();
      this.el.innerHTML = `<div class="g-res"><div class="big">⭐</div><h3>Xong chặng ${Math.ceil(this.stageEnd / STAGE_SIZE)}!</h3>
        <div class="g-info">Chặng này đúng <b>${this.stageRight}/${n}</b>. Tổng đến giờ: <b>${pr.right}/${pr.pos}</b> (${Math.round(pr.right / pr.pos * 100)}%). Còn ${Math.ceil((total - pr.pos) / STAGE_SIZE)} chặng.</div></div>
        <button class="g-btn" id="g-next">▶ Thi chặng tiếp</button><button class="g-btn sec" id="g-close">Để mai thi tiếp</button>`;
      $('g-next').onclick = () => this.startStage();
      $('g-close').onclick = () => this.close();
      cloud();
      return;
    }
    this.finishAll();
  },
  async finishAll() {
    const p = getProg(), pr = p[this.cls];
    const pct = pr.right === pr.words.length ? 100 : Math.min(99, Math.floor(pr.right / pr.words.length * 100));
    pr.done = true; setProg(p);
    const all = getBadges(), rec = all[this.cls] || { rw: [] };
    const earned = [...BADGES].reverse().find(B => pct >= B.min);
    const prevBest = BADGE_BY_ID[rec.best];
    let dv = 0, rare = null;
    const newly = earned ? BADGES.filter(B => BADGE_BY_ID[B.id].i <= BADGE_BY_ID[earned.id].i && !(rec.rw || []).includes(B.id)) : [];
    for (const B of newly) { dv += B.dv; (rec.rw = rec.rw || []).push(B.id); if (B.rarePokemon) rare = true; }
    if (earned && (!prevBest || BADGE_BY_ID[earned.id].i > prevBest.i)) { rec.best = earned.id; rec.pct = pct; }
    else if (earned && prevBest && earned.id === prevBest.id) rec.pct = Math.max(rec.pct || 0, pct);
    rec.last = pct; rec.at = Date.now();
    all[this.cls] = rec; localStorage.setItem('t3d_badges', JSON.stringify(all));
    let rareTxt = '';
    if (rare) {
      const got = await this.giveRare();
      if (got) rareTxt = `<br>🎁 Pokémon hiếm: <b>${esc(got)}</b> đã vào túi!`;
      else { dv += RARE_FALLBACK_DV; rareTxt = `<br>🎁 Túi đầy hoặc đã có các loài hiếm của khu → đổi thành +${RARE_FALLBACK_DV} DV.`; }
    }
    if (dv) addReward(0, dv);
    cloud();
    this.ctx.onBadge && this.ctx.onBadge();
    const { S } = this.ctx, n = this.active;
    if (earned && n) {
      sparkBurst(V(S.T.pos.x, S.T.pos.y + 1.5, S.T.pos.z), [new THREE.Color(earned.color), new THREE.Color('#ffffff')], 60, 1.2);
      S.char.play('jump'); n.char.play('wave'); Sfx.win && Sfx.win();
    }
    this.endScene();
    this.el.innerHTML = `<div class="g-res"><div class="big">${earned ? earned.icon : '💪'}</div>
      <h3>${earned ? `Huy hiệu ${earned.name}!` : 'Chưa đạt huy hiệu'}</h3>
      <div class="g-info">Đúng <b>${pr.right}/${pr.words.length}</b> từ — <b>${pct}%</b>.
        ${earned ? '' : `<br>Cần ít nhất ${BADGES[0].min}% để nhận huy hiệu Đồng. Ôn lại rồi thi tiếp nhé!`}
        ${dv ? `<br>Thưởng: <b>+${dv} DV</b>` : earned ? '<br>(Mức này đã nhận thưởng lần trước.)' : ''}${rareTxt}</div></div>
      <button class="g-btn" id="g-again">↺ Thi lại để lấy huy hiệu cao hơn</button><button class="g-btn sec" id="g-close">Đóng</button>`;
    $('g-again').onclick = () => { this.fresh(); this.renderIntro(); };
    $('g-close').onclick = () => this.close();
  },
  /** Kim cương: tặng 1 Pokémon hiếm/cực hiếm của khu (không trùng dòng tiến hoá, túi còn chỗ) */
  async giveRare() {
    const cands = shuffle(poolOf(this.cls).filter(([, r]) => r === 'e' || r === 'r').map(([id]) => id));
    for (const id of cands) {
      try {
        const chk = await catchCheck(id, {});
        const okish = chk.ok || (chk.spec && !chk.dup && /DV/.test(chk.reason || ''));
        if (!okish) continue;
        const rec = await addCaught(id, chk);
        return rec?.name || ('#' + id);
      } catch (e) { /* thử con khác */ }
    }
    return null;
  },
};
const sprite = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
