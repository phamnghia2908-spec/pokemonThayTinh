/**
 * 3d-quickfight.js — ĐÁNH NHANH TẠI CHỖ (kiểu Legends Arceus) cho Pokémon hoang dã 1★–2★.
 *
 *  - Không vào vòng đấu: camera & bản đồ giữ nguyên, các con khác vẫn đi lại.
 *  - Pokémon của mình chạy tới đứng trước con hoang dã; thẻ câu hỏi gọn ở mép màn hình.
 *  - Đúng → tự ra CHIÊU NHẸ của hệ (không cần chọn). Sai → đánh hụt, bị phản đòn nhẹ (không mất máu).
 *  - Đủ 1–2 lượt đúng là hạ; trả lời sai quá nhiều (lượt cần + 3) thì nó chạy mất.
 *  - Thắng → +KN/DV bay lên, ném bóng thu phục ngay tại chỗ (3d-capture.js).
 */
import { THREE, Core, setFocusRect, isPortrait } from './3d-core.js';
import { playSkill, popText, SKILL_NAMES, SKILL_LIST, typeColors, tween, wait, sparkBurst, glow, dust, cpPower, calcCP, loadTypeSkills } from './3d-skill.js';
import { battleLife } from './3d-battle-life.js';   // 11/12: hoạt động lúc chờ
import { playerSkills, typeSkills, prepareTypes } from './3d-tree-battle.js';   // 10/12: cây chiêu mới
import { Sfx } from './3d-sound.js';
import { pokeInfo } from './3d-data.js';
import { catchCheck, spendDV, addCaught, throwBall, fleeChance, MAX_THROWS } from './3d-capture.js';
import { RARITY } from './3d-wildlife.js';
import { rewardMult, addReward } from './3d-battle.js';
import { natureTag } from './3d-nature.js';
import { markOf } from './3d-mark.js';

const $ = id => document.getElementById(id);
const V = () => new THREE.Vector3();
const BALL = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#fff" stroke="#1b1b22" stroke-width="2"/><path d="M2 12a10 10 0 0 1 20 0z" fill="#e8352b" stroke="#1b1b22" stroke-width="2"/><circle cx="12" cy="12" r="3.2" fill="#fff" stroke="#1b1b22" stroke-width="2"/></svg>`;

export class QuickFight {
  /** opts = { wild, lead, leadData, trainer:{obj,pos}, world, aggressive } */
  constructor(opts) {
    Object.assign(this, opts);
    this.correct = 0; this.wrong = 0; this.total = 0;
    this.ended = false; this.quick = true;
    this.cap = { throws: 0, state: 'idle' };
  }
  get done() { if (!this._done) this._done = new Promise(r => { this._resolve = r; }); return this._done; }

  async run() {
    const w = this.wild, L = this.lead;
    this.dir = V().subVectors(w.pos, this.trainer.pos).setY(0);
    if (this.dir.lengthSq() < 0.01) this.dir.set(0, 0, -1);
    this.dir.normalize();
    document.body.classList.add('in-battle', 'quick-fight');
    this.layout();
    this._onResize = () => this.layout();
    window.addEventListener('t3d-resize', this._onResize);

    // thông tin 2 bên
    const info = await pokeInfo(w.p.id);
    this.enemyType = info.type; this.enemyName = info.name;
    const me = this.leadData;
    this.meType = me.type || 'normal'; this.meName = me.name || 'Pokémon';
    this.mePower = cpPower(calcCP(me.baseStats, me.lv || 1)) * 0.9;
    const st = info.stats || {};
    this.enPower = cpPower(calcCP({ hp: st.hp || 50, atk: st.attack || 50, def: st.defense || 50, sAtk: st['special-attack'] || 50 }, 3)) * 0.8;
    // 10/12: mình = chiêu cây đã chọn (chưa chọn → chiêu chung); quái = chiêu Nhẹ ngẫu nhiên trong cây hệ nó
    const mine = await playerSkills(me).catch(() => []), theirs = (await typeSkills(this.enemyType).catch(() => [])).filter(k => k.tier === 'light');
    prepareTypes([this.meType, this.enemyType]).catch(() => {});
    this.mySkill = (mine.find(k => k.tier === 'light') || {}).id || 'tackle';
    // đánh nhanh: mỗi câu đúng ra 1 chiêu BẤT KỲ trong cả chuỗi (nhẹ/vừa/nặng/mega + chiêu chung), không giới hạn
    this.chain = [...mine.map(k => k.id), ...SKILL_LIST.map(k => k.id)];
    this.enSkill = (theirs[Math.floor(Math.random() * theirs.length)] || {}).id || 'tackle';
    this.hits = Math.max(1, w.hits || 1);
    this.hp = this.hits;          // mỗi lượt đúng = 1 vạch máu

    // Pokémon mình chạy tới đứng trước con hoang dã
    // Pokémon mình đứng trước con hoang dã; trainer lùi ra sau lưng Pokémon mình
    const gap = THREE.MathUtils.clamp(1.3 + w.p.width * 0.5 + L.width * 0.25, 1.7, 2.8);
    const side = V().set(-this.dir.z, 0, this.dir.x);
    const walkable = (x, z) => !this.world || this.world.isWalkable(x, z);
    const spot = V().copy(w.pos).addScaledVector(this.dir, -gap).addScaledVector(side, 0.5);
    if (!walkable(spot.x, spot.z)) spot.copy(L.group.position);
    spot.y = this.world ? Math.max(this.world.heightAt(spot.x, spot.z), this.world.waterY ?? -1e9) : spot.y;
    this.leadHome = spot;
    const tp = this.trainer.pos, T0 = tp.clone();
    const tSpot = V().copy(spot).addScaledVector(this.dir, -(1.4 + L.width * 0.35)).addScaledVector(side, -0.9);
    const moveT = walkable(tSpot.x, tSpot.z);
    const L0 = L.group.position.clone();
    dust(L0, 5);
    await tween(0.4, k => {
      L.group.position.lerpVectors(L0, spot, k); L.body.position.y = Math.abs(Math.sin(k * Math.PI * 2)) * 0.25; L.faceToward(w.pos.x, w.pos.z);
      if (moveT) { tp.x = T0.x + (tSpot.x - T0.x) * k; tp.z = T0.z + (tSpot.z - T0.z) * k; }
    });
    L.body.position.y = 0;
    this._offTick = Core.onTick(() => {
      if (this.ended && this.life) { this.life.stop(); this.life = null; }   // 11/12: hết trận (bắt Pokémon…) → thôi nghịch
      if (this.ended && this.cap.state !== 'throwing') return;
      if (!L._moveLock) L.faceToward(w.p.group.position.x, w.p.group.position.z);   // 11/12: đang nghịch tự quay mặt → để yên
      if (!w.p._moveLock) w.p.faceToward(L.group.position.x, L.group.position.z);
    });
    try { this.life = battleLife(); this.life.add(L, w.p, this.meType, this.enemyType); } catch (e) { console.warn('[battle-life]', e); }   // 11/12: hoạt động lúc chờ
    this.wildHome = w.p.group.position.clone();
    w.tag && (w.tag.visible = false);
    w.ring && (w.ring.visible = false);
    // khung nhìn: dời nhẹ tâm camera vào giữa 2 con (không đổi góc / độ xa)
    Core.CAM.focus.lerpVectors(spot, w.pos, 0.5);

    this.setupUI();
    const Q = window.QuizManager;
    if (!Q) return this.bail('Chưa tải được bộ câu hỏi.');
    Q.currentLessonData = null;
    const ok = await Q.prepareData().catch(() => false);
    if (!ok) return this.bail('Chưa có từ vựng để hỏi.');
    Q.loadLevel(); Q.initSkillPools();
    if (this.aggressive) popText(w.p.worldTop(V()), 'Hung dữ!', 'crit');
    this.next();
    return this.done;
  }

  layout() {
    // vùng nhìn cảnh: phía trên thẻ câu hỏi (dọc) hoặc bên trái (ngang)
    const panel = $('battle-panel').getBoundingClientRect();
    const top = ($('bt-top')?.getBoundingClientRect().bottom || 50) + 4;
    if (isPortrait()) setFocusRect({ x: 0, y: top, w: Core.W, h: Math.max(140, panel.top - top) });
    else setFocusRect({ x: 0, y: top, w: Core.W, h: Math.max(140, panel.top - top) });
  }

  setupUI() {
    const rr = RARITY[this.wild.rarity] || RARITY.c;
    $('bt-en-name').textContent = `${this.enemyName} ${'★'.repeat(this.wild.stars || 1)}`;
    $('bt-en-lesson').innerHTML = `<span style="color:${rr.color}">${rr.label}</span> · Đánh nhanh · ${this.hits} câu${this.aggressive ? ' · <span style="color:#ff6b5a">Hung dữ +50% thưởng</span>' : ''}`;
    this.updateHP();
    $('bt-result').classList.remove('show');
    $('quiz-word').innerHTML = '<div class="bt-wait">Đang chuẩn bị câu hỏi…</div>';
    $('quiz-options').innerHTML = '';
    const qb = $('qf-box'); if (qb) qb.style.display = 'none';
  }
  updateHP() {
    $('bt-en-hp-fill').style.width = Math.max(0, this.hp / this.hits * 100) + '%';
    $('bt-en-hp-text').textContent = `${this.hp}/${this.hits}`;
  }

  next() {
    if (this.ended) return;
    document.body.classList.remove('bt-busy');
    window.QuizManager.ask(ok => this.resolve(ok));
  }

  async resolve(correct) {
    if (this.ended || this._busy) return;
    this._busy = true;
    document.body.classList.add('bt-busy');
    this.total++; if (correct) this.correct++; else this.wrong++;
    const w = this.wild;
    await wait(0.25);
    if (correct) {
      // ĐÚNG → ra 1 chiêu ngẫu nhiên trong chuỗi (không lặp lại chiêu vừa dùng), trúng
      const pool = this.chain.filter(id => id !== this._lastSk);
      this.mySkill = pool[Math.floor(Math.random() * pool.length)] || this.mySkill;
      this._lastSk = this.mySkill;
      this.fx?.({ k: 'skill', skill: this.mySkill, by: 'me', hit: true });
      await playSkill(this.mySkill, { fast: true,
        attacker: this.lead, target: w.p, type: this.meType, missed: false, power: this.mePower, mark: markOf(window.__t3d?.leadData),
        onImpact: () => { this.hp = Math.max(0, this.hp - 1); this.updateHP(); },
      });
    } else {
      // SAI → hụt, rồi bị phản đòn nhẹ (không mất máu — đánh nhanh không thua)
      this.fx?.({ k: 'skill', skill: this.mySkill, by: 'me', hit: false });
      await playSkill(this.mySkill, { fast: true, attacker: this.lead, target: w.p, type: this.meType, missed: true, power: this.mePower * 0.8, mark: markOf(window.__t3d?.leadData) });
      await wait(0.2);
      await playSkill(this.enSkill, { fast: true,
        attacker: w.p, target: this.lead, type: this.enemyType, missed: false, power: this.enPower,
        onImpact: () => { this.lead.flash('hurt', 0.2); },
      });
    }
    this._busy = false;
    if (this.hp <= 0) return this.win();
    if (this.total >= this.hits + 3) return this.flee();
    await wait(0.3);
    this.next();
  }

  async win() {
    this.ended = true;
    document.body.classList.add('bt-busy');
    const p = this.wild.p;
    sparkBurst(p.worldCenter(V()), typeColors(this.enemyType), 40, 1);
    await tween(0.5, k => { p.body.position.y = -k * 0.1; p.squash.set(1 + 0.1 * k, 1 - 0.12 * k); });
    Sfx.win();
    // thưởng (hung dữ +50%)
    const m = rewardMult().total * (this.aggressive ? 1.5 : 1);
    const e = Math.round(2 * this.hits * m), d = Math.round(1 * this.hits * m);
    addReward(e, d);
    popText(this.lead.worldTop(V()), `+${e} KN +${d} DV`, 'tag');
    this.reward = { e, d };
    this.showCatch();
  }

  async flee() {
    this.ended = true;
    const p = this.wild.p, p0 = p.group.position.clone();
    const away = V().copy(this.dir);
    dust(p0, 8); Sfx.whoosh(0.8, 0.4);
    await tween(0.6, k => { p.group.position.copy(p0).addScaledVector(away, k * 3); p.body.position.y = Math.abs(Math.sin(k * Math.PI * 3)) * 0.4; p.setOpacity(1 - k); });
    p.group.position.copy(p0); p.body.position.set(0, 0, 0);
    popText(V().copy(p0).add(V().set(0, 1.8, 0)), 'Chạy mất rồi!', 'miss');
    this.cap.state = 'fled';
    await wait(0.6);
    this.close('miniflee');
  }

  bail(msg) {
    popText(this.lead.worldTop(V()), msg, 'miss');
    this.ended = true;
    setTimeout(() => this.close('error'), 900);
    return this.done;
  }

  // ───────── ném bóng ngay tại chỗ ─────────
  // Khung RIÊNG (không nằm trong #quiz-overlay — pkm_quiz.js tự ẩn khung câu hỏi sau mỗi lần trả lời)
  box(html) {
    let b = $('qf-box');
    if (!b) { b = document.createElement('div'); b.id = 'qf-box'; $('battle-panel').appendChild(b); }
    $('quiz-overlay').style.display = 'none';
    b.style.display = 'block';
    b.innerHTML = html;
    return b;
  }
  async showCatch() {
    const C = this.cap;
    clearTimeout(this._idle);
    // lưới an toàn: không bấm gì 45 giây → tự đóng (không bao giờ kẹt trên bản đồ)
    this._idle = setTimeout(() => { if (!this.closed && C.state !== 'throwing') this.close(C.state === 'fled' ? 'miniflee' : 'win'); }, 45000);
    if (C.state === 'caught') return this.box(`<div class="qf-done">🎉 Đã thu phục <b>${C.rec.name}</b> ${'★'.repeat(C.rec.stars)} · Lv.1 · ${natureTag(C.rec)}${C.rec.caughtAs && C.rec.caughtAs !== C.rec.name ? ` <small>(${C.rec.caughtAs} trở về dạng đầu)</small>` : ''}</div>${this.footer(['Đi tiếp'])}`), this.bind();
    if (C.state === 'fled') return this.box(`<div class="qf-done gray">💨 ${this.enemyName} đã bỏ chạy</div>${this.footer(['Đi tiếp'])}`), this.bind();
    const head = `<div class="qf-win">Hạ ${this.enemyName}! <small>+${this.reward.e} KN · +${this.reward.d} DV</small></div>`;
    this.box(head + `<div class="bt-wait" style="padding:8px 0">Đang kiểm tra thu phục…</div>${this.footer(['Đi tiếp'])}`); this.bind();
    const perfect = this.wrong === 0;
    const diff = localStorage.getItem('selected_level') || 'de';
    const chk = await catchCheck(this.wild.p.id, { perfect, diff }).catch(() => ({ ok: false, reason: 'Không kiểm tra được — kiểm tra mạng.', stars: 1, info: {} }));
    if (this.closed) return;
    this.chk = chk;
    const left = MAX_THROWS - C.throws;
    if (left <= 0 || !chk.ok) {
      this.box(head + `<div class="qf-why">${left <= 0 ? `Đã hết ${MAX_THROWS} lần ném.` : chk.reason}</div>${this.footer(['Đi tiếp'])}`);
    } else {
      this.box(head + `<div class="qf-rate">Tỉ lệ <b>${Math.round(chk.chance * 100)}%</b>${perfect ? ' (+10% đúng hết)' : ''} · ${chk.cost} DV/lần · còn ${left} lần</div>${this.footer(['Ném bóng', 'Đi tiếp'])}`);
    }
    this.bind();
  }
  footer(btns) {
    return `<div class="qf-row">${btns.map(b => b === 'Ném bóng'
      ? `<button class="rc-btn" id="qf-throw">${BALL}Ném bóng · −${this.chk.cost} DV</button>`
      : `<button class="r-btn gray" id="qf-go">${b}</button>`).join('')}</div>`;
  }
  bind() {
    document.body.classList.remove('bt-busy');
    const t = $('qf-throw'); if (t) t.onclick = () => this.doThrow();
    const g = $('qf-go'); if (g) g.onclick = () => this.close(this.cap.state === 'fled' ? 'miniflee' : 'win');
  }
  async doThrow() {
    const C = this.cap, chk = this.chk;
    if (!chk || !chk.ok || C.state === 'throwing' || C.throws >= MAX_THROWS) return;
    C.state = 'throwing'; C.throws++;
    clearTimeout(this._idle);
    spendDV(chk.cost);
    this.box('<div class="bt-wait" style="padding:10px 0">Đang ném bóng…</div>');
    const success = Math.random() < chk.chance;
    const fled = !success && Math.random() < fleeChance(chk.stars);
    this.fx?.({ k: 'throw', ok: success, fled });
    const p = this.wild.p;
    p.setOpacity(1); p.squash.set(1, 1);
    const from = V().copy(this.trainer.pos).add(V().set(0, 1.5, 0));
    try {
      const res = await throwBall({ from, target: p, success, fled, toward: Core.camera.position.clone() });
      if (res.success) { C.rec = await addCaught(p.id, chk); C.state = 'caught'; Sfx.win(); }
      else if (res.fled) C.state = 'fled';
      else C.state = 'idle';
    } catch (e) { console.error(e); C.state = 'idle'; }
    this.showCatch();
  }

  close(kind) {
    if (this.closed) return;
    this.closed = true; this.ended = true;
    document.body.classList.remove('in-battle', 'quick-fight', 'bt-busy');
    window.removeEventListener('t3d-resize', this._onResize);
    setFocusRect(null);
    this._offTick && this._offTick();
    if (this.life) this.life.stop(); this.life = null;   // 11/12
    const w = this.wild;
    w.p.setOpacity(1); w.p.body.position.set(0, 0, 0); w.p.body.scale.setScalar(1);
    if (this.wildHome) w.p.group.position.copy(this.wildHome);
    w.p.group.visible = true;
    if (w.tag) w.tag.visible = true;
    if (w.ring) w.ring.visible = true;
    this.lead.setOpacity(1); this.lead.body.position.set(0, 0, 0);
    clearTimeout(this._idle);
    const qb = $('qf-box'); if (qb) { qb.style.display = 'none'; qb.innerHTML = ''; }
    $('quiz-word').innerHTML = ''; $('quiz-options').innerHTML = '';
    this.done; this._resolve({ kind, won: kind === 'win', caught: this.cap.state === 'caught', fled: this.cap.state === 'fled', quick: true });
  }
}
