/**
 * 3d-battle.js — Trận 1 đấu 1 NGAY TRÊN BẢN ĐỒ.
 *  - Camera xoay để quái ở TRÊN, Pokémon mình ở DƯỚI (giống pkm_battle.js), trainer đứng sau.
 *  - Mỗi lượt: báo trước chiêu (vòng sáng dưới chân) → hỏi quiz (pkm_quiz.js) →
 *    ĐỊCH đánh trước (luôn trúng) → TA đánh sau (đúng = trúng, sai = hụt).
 *  - Chiêu xoay vòng: Lao Húc → Cầu Năng Lượng → Ấn Trận (mạnh) → …
 *  - Tính điểm / mở khoá bài dùng NGUYÊN pkm_score.js (chung tiến độ với bản cũ):
 *    tối thiểu 10 câu, checkpoint mỗi 5 câu, đúng ≥80% thì mở khoá.
 */
import { CamPad } from './3d-campad.js';
import { idleShow, clash, circleAround } from './3d-battle-idle.js';   // (hệ chờ cũ — 11/12 chỉ dùng khi hệ chờ mới không chạy được)
import { battleLife } from './3d-battle-life.js';   // 11/12: hoạt động lúc chờ mới (3d-tree-idle.js)
import { dayKey } from './3d-daily.js';
import { THREE, Core, setFocusRect, isPortrait, worldToScreen } from './3d-core.js';
import { playSkill, marker, popText, SKILL_NAMES, SKILL_VI, SKILL_LIST, typeColors, tween, wait, sparkBurst, glow, dust, cpPower, calcCP, loadTypeSkills, skillTier } from './3d-skill.js';
import { Sfx } from './3d-sound.js';
import { pokeInfo, getPassed } from './3d-data.js';

import { catchCheck, spendDV, addCaught, throwBall, fleeChance, MAX_THROWS } from './3d-capture.js';
import { RARITY } from './3d-wildlife.js';
import { gearBonus } from './3d-data-gear.js';
import { LESSON_DV_MULT, NEW_LESSON_DV } from './3d-data-economy.js';

const MIN_QUESTIONS = 8;     // số câu tối thiểu để xét hoàn thành bài (quái hạ sau 8–10 lượt)
const $ = id => document.getElementById(id);
const V = () => new THREE.Vector3();

// Công thức chỉ số GIỮ NGUYÊN pkm_battle.js (calculateStats), trận 1 con → hệ số máu x45
export function calcStats(pkm, isEnemy) {
  const s = pkm.baseStats || {};
  let hp = parseInt(s.hp) || 20, atk = parseInt(s.atk) || 20, def = parseInt(s.def) || 15, sAtk = parseInt(s.sAtk) || 20;
  if (!isEnemy) {
    // trang phục: 1 cách tính chung (3d-data-gear.js)
    const g = gearBonus();
    atk = Math.floor(atk * (1 + g.atk)); sAtk = Math.floor(sAtk * (1 + g.sAtk)); def = Math.floor(def * (1 + g.def)); hp = Math.floor(hp * (1 + g.hp));
    if (localStorage.getItem('pkm_team_buff') === 'active') {
      atk = Math.floor(atk * 1.05); sAtk = Math.floor(sAtk * 1.05); def = Math.floor(def * 1.05); hp = Math.floor(hp * 1.05);
    }
  }
  const baseHP = hp * 45 + 200;
  const maxHp = isEnemy ? Math.floor(baseHP * 0.7) : baseHP;
  return { maxHp, hp: maxHp, atk, sAtk, def };
}

const PICK_SECONDS = 3;       // thời gian chọn chiêu (giống pkm_skill_aoe)
import { TIER_ORDER, TIER_DMG, skillCooldown } from './3d-data-skills.js';
import { skillDmg, skillVis } from './3d-skill-up.js';
import { NAT, natureTag } from './3d-nature.js';
import { markOf } from './3d-mark.js';
import { playerSkills, typeSkills, prepareTypes, gateBeforeBattle, TIERS } from './3d-tree-battle.js';   // 10/12: cây chiêu mới
// Luật chiêu: chỉ còn HỒI CHIÊU theo hạng (nhẹ 1 · vừa 2 · nặng 3 · mega 4 · tự do 1 lượt)
/** độ mạnh để xếp/tự chọn: mega > nặng > vừa > nhẹ > tự do */
export const rankOf = k => (k.tier ? (TIER_ORDER[k.tier] ?? 0) + 1 : 0) * 10 + (SKILL_MULT[k.id] || 1);

// Hệ số theo chiêu (chiêu mạnh hơn một chút để vẫn hạ quái đúng khoảng lượt)
// 5 chiêu mạnh NGANG NHAU (chọn theo sở thích, không thiệt) → hạ quái đúng khoảng lượt
export const SKILL_MULT = {};
const rnd = (a, b) => a + Math.random() * (b - a);

/** Thưởng phần 3D: ×2 so với game cũ, rồi × độ khó (Dễ 1 · TB 1,25 · Khó 1,5) */
export function rewardMult() {
  const lv = localStorage.getItem('selected_level') || 'de';
  const diff = { de: 1, trung_binh: 1.25, kho: 1.5 }[lv] || 1;
  return { diff, total: 2 * diff, label: { de: 'Dễ', trung_binh: 'TB', kho: 'Khó' }[lv] || 'Dễ' };
}
export function addReward(exp, dv) {
  if (exp <= 0 && dv <= 0) return;
  if (exp > 0) exp = Math.round(exp * NAT.kn());   // 03/12: tính cách Thông minh +10% KN
  const e = parseInt(localStorage.getItem('pkm_global_exp') || '0', 10) || 0;
  const d = parseInt(localStorage.getItem('pkm_global_dv') || '0', 10) || 0;
  localStorage.setItem('pkm_global_exp', e + exp);
  localStorage.setItem('pkm_global_dv', d + dv);
}
/** Cộng phần thưởng thêm của 3D lên kết quả PkmScore (PkmScore đã cộng phần gốc) */
function boostResult(result) {
  if (!result) return { exp: 0, dv: 0 };
  const m = rewardMult().total;
  // học bài: DV nhân thêm LESSON_DV_MULT (3d-data-economy.js); KN giữ như cũ
  const exp = Math.round((result.bonusEXP || 0) * (m - 1)), dv = Math.round((result.bonusDV || 0) * (m * LESSON_DV_MULT - 1));
  addReward(exp, dv);
  return { exp, dv };
}

/** Dòng phụ dưới tên chiêu: tên Việt · tên Pokémon */
export const viSub = (id, who) => SKILL_VI[id] ? `${SKILL_VI[id]} · ${who}` : who;

export class Battle {
  /**
   * opts = { wild:{p:PkmSprite,pos,node,zone}, lead:PkmSprite, leadData, trainer:{obj,pos}, isBoss }
   */
  constructor(opts) {
    Object.assign(this, opts);
    this.round = 0;
    this.correct = 0; this.wrong = 0; this.total = 0;
    this.markers = [];
    this.ended = false;
  }

  /** 10/12: chiêu của quái — mỗi lần đọc bốc ngẫu nhiên 1 chiêu mỗi hạng trong cây hệ nó (đa dạng) */
  get enTypeSkills() {
    const t = this.enTree || [];
    return TIERS.map(r => { const l = t.filter(k => k.tier === r); return l[Math.floor(Math.random() * l.length)]; }).filter(Boolean);
  }
  set enTypeSkills(v) { this.enTree = v; }

  // ───────── bố trí sân + camera ─────────
  stage() {
    const w = this.wild, L = this.lead;
    const tp = this.trainer.pos;
    // trên nước: đứng trên mặt nước (trận với Pokémon hệ Nước ngoài xa bờ / đang lướt nước)
    const hAt = (x, z) => (this.world ? Math.max(this.world.heightAt(x, z), this.world.waterY ?? -1e9) : 0);
    const ok = (x, z) => (this.world ? this.world.isWalkable(x, z) : true);
    const gap = Math.max(4.2, 3.2 + (w.p.width + L.width) * 0.5);
    // hướng tiếp cận: từ phía người chơi; nếu chỗ đứng là nước/vách đá thì xoay dần tìm chỗ đứng được
    const d0 = V().subVectors(w.pos, tp); d0.y = 0;
    if (d0.lengthSq() < 0.01) d0.set(0, 0, -1);
    d0.normalize();
    let d = d0.clone();
    for (const a of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI]) {
      const c = Math.cos(a), s2 = Math.sin(a);
      const dd = V().set(d0.x * c - d0.z * s2, 0, d0.x * s2 + d0.z * c);
      const hx = w.pos.x - dd.x * gap, hz = w.pos.z - dd.z * gap;
      if (ok(hx, hz) && ok(w.pos.x - dd.x * (gap + 1.7), w.pos.z - dd.z * (gap + 1.7))) { d = dd; break; }
    }
    this.dir = d;
    this.leadHome = V().copy(w.pos).addScaledVector(d, -gap);
    this.trainerHome = V().copy(w.pos).addScaledVector(d, -gap - 1.7).add(V().set(-d.z, 0, d.x).multiplyScalar(1.0));
    this.leadHome.y = hAt(this.leadHome.x, this.leadHome.z);
    this.trainerHome.y = hAt(this.trainerHome.x, this.trainerHome.z);
    this.center = V().addVectors(w.pos, this.leadHome).multiplyScalar(0.5);
    // ẩn cây che tầm nhìn: quanh sân đấu + dải phía camera (sau lưng Pokémon mình)
    const back = (k) => V().copy(this.leadHome).addScaledVector(d, -k);
    this._areas = [
      { x: this.center.x, z: this.center.z, r: gap * 0.5 + 4 },
      { x: back(4).x, z: back(4).z, r: 4.5 }, { x: back(9).x, z: back(9).z, r: 5.5 }, { x: back(15).x, z: back(15).z, r: 6.5 },
    ];
    this.world?.clearAreas(this._areas);
    w.tag && (w.tag.visible = false);
    w.ring && (w.ring.visible = false);
    // trượt vào vị trí
    const L0 = L.group.position.clone(), T0 = tp.clone();
    tween(0.5, k => {
      L.group.position.lerpVectors(L0, this.leadHome, k);
      tp.lerpVectors(T0, this.trainerHome, k);
    });
    this.wildHome = w.p.group.position.clone();
    this.baseYaw = Math.atan2(-d.x, -d.z);
    this._offTick = Core.onTick(dt => this.battleTick(dt));
    this.camMode = this.getCamMode ? this.getCamMode() : 'iso';
    this._onResize = () => this.layout();
    window.addEventListener('t3d-resize', this._onResize);
    // Pokémon mình quay lưng về camera (nhìn về địch), quái quay mặt về phía mình
    L.setView('back', false); w.p.setView('front', false);
  }

  layout() {
    const W = Core.W, H = Core.H;
    const top = ($('bt-top')?.getBoundingClientRect().bottom || 60) + 6;
    const panel = $('battle-panel').getBoundingClientRect();
    let rect;
    if (isPortrait()) rect = { x: 0, y: top, w: W, h: Math.max(120, panel.top - top) };
    else rect = { x: 0, y: top, w: Math.max(200, panel.left), h: H - top };
    setFocusRect(rect);
    const C = Core.CAM;
    const t = 2 * Math.tan(THREE.MathUtils.degToRad(Core.camera.fov / 2));
    if (this.camMode === 'low') {
      // GÓC THẤP (như game 3D): camera sát sau lưng-chéo Pokémon mình, ngang tầm mắt;
      // Pokémon mình to ở phía trước, quái đứng phía xa bên phải.
      C.yawGoal = this.baseYaw - 0.5;
      C.pitchGoal = THREE.MathUtils.degToRad(13);
      C.lookYGoal = 1.0;
      C.focus.lerpVectors(this.leadHome, this.wild.pos, 0.55);
      const needH = isPortrait() ? 3.4 : 4.6, needW = 6.5;
      C.distGoal = THREE.MathUtils.clamp(Math.max(needH / t * (H / rect.h), needW / t * (H / rect.w)), 8, 26);
      this.trainer.obj.visible = false;        // trainer khuất sau camera → ẩn cho thoáng
    } else {
      // GÓC CHÉO: nhìn từ trên xuống, quái ở trên, Pokémon mình ở dưới
      C.yawGoal = this.baseYaw;
      C.pitchGoal = THREE.MathUtils.degToRad(44);
      C.lookYGoal = 0;
      C.focus.copy(this.center);
      const needH = isPortrait() ? 7.6 : 7.2, needW = 6.5;
      C.distGoal = THREE.MathUtils.clamp(Math.max(needH / t * (H / rect.h), needW / t * (H / rect.w)), 12, 48);
      this.trainer.obj.visible = true;
    }
  }

  /** Đổi góc nhìn trong trận (nút trên thanh trên cùng) */
  toggleCam() {
    CamPad.reset();   // bấm đổi góc chuẩn → bỏ phần tự chỉnh
    this.camMode = this.camMode === 'low' ? 'iso' : 'low';
    this.setCamMode && this.setCamMode(this.camMode);
    this.layout();
    this.updateCamBtn();
  }
  updateCamBtn() {
    const b = $('bt-cam'); if (!b) return;
    b.classList.toggle('on', this.camMode === 'low');
    b.querySelector('.lbl').textContent = this.camMode === 'low' ? 'Góc thấp' : 'Góc chéo';
  }

  // ───────── giao diện ─────────
  async setupUI() {
    const w = this.wild;
    const info = await pokeInfo(w.p.id);
    this.enemyType = info.type;
    this.enemyName = info.name;
    const me = this.leadData;
    this.meType = me.type || 'normal';
    this.meName = me.name || 'Pokémon';
    // ── Máu theo QUÁI: chỉ số loài (PokeAPI) × cấp của bài ──
    const cls = parseInt(this.classNum || '2', 10) || 2;
    const t = Math.max(0, Math.min(1, this.progress || 0));
    this.level = this.isMini ? 3 + (cls - 2) * 12 + Math.floor(Math.random() * 4)
      : 5 + (cls - 2) * 12 + Math.round(t * 12) + (this.isBoss ? 3 : 0);
    // số lượt trả lời ĐÚNG cần để hạ: quái thường 8–10 (bài càng về sau càng nhiều), Trùm 12, quái nhỏ 1–2
    this.hits = this.isMini ? (this.miniHits || 1) : this.isBoss ? 12 : 8 + Math.round(t * 2);
    const bh = (info.stats && info.stats.hp) || 60;
    const maxE = Math.round(((2 * bh + 31) * this.level / 100 + this.level + 10) * 8 * (this.isBoss ? 1.3 : 1));
    this.es = { maxHp: maxE, hp: maxE };
    this.ms = calcStats(me, false);
    if (NAT.hp() > 1) { this.ms.maxHp = Math.round(this.ms.maxHp * NAT.hp()); this.ms.hp = this.ms.maxHp; }   // 03/12: Trung thành
    // địch hạ mình sau khoảng (số lượt cần + 7) lượt → sai nhiều quá mới thua
    this.turnsToKO = this.hits + (this.isMini ? 10 : 7);
    // độ to của chiêu theo CHIẾN LỰC (CP) — công thức calculateCP của pkm_team.js
    this.meCP = calcCP(me.baseStats, me.lv || 1);
    this.mePower = cpPower(this.meCP);
    const st = info.stats || {};
    this.enCP = calcCP({ hp: st.hp || 50, atk: st.attack || 50, def: st.defense || 50, sAtk: st['special-attack'] || 50 }, Math.max(1, Math.round(this.level / 2)));
    this.enPower = Math.min(2.2, cpPower(this.enCP) * (this.isBoss ? 1.15 : this.isMini ? 0.85 : 1));
    // 10/12: chiêu của mình = chiêu CÂY đã chọn (chưa chọn → chỉ chiêu tự do); quái = cây của hệ nó, mỗi lượt bốc ngẫu nhiên
    this.typeSkills = await playerSkills(this.leadData).catch(() => []);
    this.enTree = await typeSkills(this.enemyType).catch(() => []);
    await prepareTypes([this.meType, this.enemyType]).catch(() => {});
    this.streak = 0; this.cd = {}; this.roundShared = null; this._lastShared = null;
    $('bt-en-name').textContent = `${this.enemyName} · Lv ${this.level}`;
    const rm = rewardMult();
    $('bt-en-lesson').textContent = (this.isMini ? `Hoang dã · ${this.hits} câu` : this.isBoss ? `TRÙM · Bài ${w.node.range}` : `Bài ${w.node.code} · ${w.node.name}`) + ` · thưởng ×${rm.total}`;
    $('bt-me-name').textContent = `${this.meName} · CP ${this.meCP.toLocaleString('vi-VN')}`;
    $('bt-me-img').src = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${this.lead.id}.png`;
    const [c1] = typeColors(this.meType);
    $('bt-me').style.setProperty('--type', '#' + c1.getHexString());
    this.updateHP(true);
    this.updateStats();
    $('bt-result').classList.remove('show');
    document.body.classList.add('in-battle');
    $('quiz-word').innerHTML = '<div class="bt-wait">Đang chuẩn bị câu hỏi…</div>';
    $('quiz-options').innerHTML = '';
    $('bt-flee').onclick = () => this.askFlee();
    // bài hôm nay / Đội Hoả Tiễn: không có nút bỏ chạy, không dừng giữa chừng
    document.body.classList.toggle('bt-noflee', !!this.noFlee);
    $('bt-cam').onclick = () => this.toggleCam();
    this.updateCamBtn();
  }

  /** 11/12: báo máu cho hoạt động lúc chờ (dưới 30% → thở dốc, đối thủ khinh khỉnh) */
  lifeHP() { if (!this.life || !this.ms || !this.es) return; this.life.hp(this.lead, this.ms.hp / this.ms.maxHp); this.life.hp(this.wild.p, this.es.hp / this.es.maxHp); }
  updateHP(instant) {
    const set = (fill, text, cur, max) => {
      const pct = Math.max(0, cur / max * 100);
      $(fill).style.width = pct + '%';
      $(fill).classList.toggle('low', pct < 30);
      $(text).textContent = `${Math.max(0, Math.ceil(cur)).toLocaleString('vi-VN')} / ${max.toLocaleString('vi-VN')}`;
    };
    set('bt-en-hp-fill', 'bt-en-hp-text', this.es.hp, this.es.maxHp);
    this.lifeHP();
    set('bt-me-hp-fill', 'bt-me-hp-text', this.ms.hp, this.ms.maxHp);
  }
  updateStats() {
    $('bt-stats').innerHTML = `<span class="ok">Đúng ${this.correct}</span><span class="bad">Sai ${this.wrong}</span><span>${this.total} câu</span>`;
  }
  banner(text, sub, color) {
    const b = $('bt-banner');
    b.innerHTML = `<div class="t">${text}</div>${sub ? `<div class="s">${sub}</div>` : ''}`;
    b.style.setProperty('--c', color || '#ffcb05');
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  }
  setNext(text) { $('bt-next').innerHTML = text; }

  // ───────── luồng trận ─────────
  async run() {
    document.body.classList.add('in-battle');
    // chờ ảnh sau lưng của Pokémon mình (tối đa 2 giây) để quay mặt về phía địch ngay từ đầu
    await Promise.race([this.lead.ensureBack(-1), wait(2)]);
    await gateBeforeBattle(this.leadData).catch(e => console.warn('[tree gate]', e));   // 10/12: có điểm mà chưa chọn chiêu → chọn trước
    this.stage();
    this.layout();
    await this.setupUI();
    this.layout();
    window.PkmTypeChart?.ensureLoaded?.().catch?.(() => {});
    if (window.PkmScore && !this.isMini) { window.PkmScore.reset(); window.PkmScore.resetMatchTotals(); }
    this.extra = { exp: 0, dv: 0 };
    const Q = window.QuizManager;
    if (!Q) { this.fail('Chưa tải được bộ câu hỏi (pkm_quiz.js).'); return this.done; }
    Q.currentLessonData = null;
    const ok = await Q.prepareData().catch(e => { console.error(e); return false; });
    if (!ok) { this.fail('Bài này chưa có từ vựng để hỏi.'); return this.done; }
    Q.loadLevel(); Q.initSkillPools();
    this.banner(this.isBoss ? 'TRÙM XUẤT HIỆN!' : this.isMini ? 'POKÉMON HOANG DÃ!' : 'GẶP POKÉMON HOANG!',
      `${this.enemyName} · Lv ${this.level} · cần ${this.hits} lượt đúng`, this.isMini ? '#b58cff' : '#ff6b5a');
    await wait(1.1);
    this.nextRound();
    return this.done;
  }
  get done() {
    if (!this._done) this._done = new Promise(r => { this._resolve = r; });
    return this._done;
  }

  /** Địch chọn ngẫu nhiên (không lặp chiêu vừa dùng); chiêu của mình chọn SAU khi trả lời đúng */
  plan() {
    const ids = [...SKILL_LIST, ...(this.enTypeSkills || [])].map(k => k.id);
    let en;
    do { en = ids[Math.floor(Math.random() * ids.length)]; } while (en === this._lastEn && ids.length > 1);
    this._lastEn = en;
    return { en, me: null };
  }

  showTelegraph(plan) {
    this.clearMarkers();
    const [ec] = typeColors(this.enemyType);
    const m1 = marker(this.wild.p.group.position, new THREE.Color('#ff4a3a'), Math.max(1.4, this.wild.p.width * 0.9)); m1.unit = this.wild.p;
    const m2 = marker(this.lead.group.position, new THREE.Color('#ffcb05'), Math.max(1.1, this.lead.width * 0.9)); m2.unit = this.lead;
    this.markers.push(m1, m2);
    this.setNext(`Đúng → <b style="color:#ffcb05">chọn 1 trong ${this.pool().length} chiêu</b> · Địch: <b style="color:#${ec.getHexString()}">${SKILL_NAMES[plan.en]}</b>`);
  }

  // ───────── bảng chọn chiêu ─────────
  // Mỗi lượt: các chiêu RIÊNG của hệ (mega / nặng / vừa / nhẹ) + 1 chiêu TỰ DO ngẫu nhiên (đổi mỗi lượt).
  //   Chỉ còn luật HỒI CHIÊU: mega 4 · nặng 3 · vừa 2 · nhẹ 1 · tự do 1 lượt (xem TIER_RULES)
  rollShared() {
    let ids = SKILL_LIST.map(k => k.id).filter(id => id !== this._lastShared && !(this.cd[id] > 0));
    if (!ids.length) ids = SKILL_LIST.map(k => k.id);
    this.roundShared = ids[Math.floor(Math.random() * ids.length)];
    this._lastShared = this.roundShared;
  }
  pool() {
    const shared = SKILL_LIST.find(k => k.id === this.roundShared) || SKILL_LIST[0];
    const own = [...(this.typeSkills || [])].sort((a, b) => (TIER_ORDER[b.tier] ?? 0) - (TIER_ORDER[a.tier] ?? 0));
    return [...own, { ...shared, short: 'Tự do · ' + shared.short }];
  }
  lockReason(k) {
    const n = this.cd[k.id] || 0;
    return n > 0 ? `Hồi chiêu ${n} lượt` : '';
  }
  available() { return this.pool().filter(k => !this.lockReason(k)).map(k => k.id); }
  /** chiêu MẠNH nhất đang dùng được (hết giờ chọn → tự chọn cái này) */
  strongest() { const f = this.pool().filter(k => !this.lockReason(k)); f.sort((a, b) => rankOf(b) - rankOf(a)); return f[0]?.id || 'tackle'; }
  /** chiêu YẾU nhất đang dùng được (trả lời sai → đánh hụt bằng chiêu này, đỡ phí chiêu mạnh) */
  weakest() { const f = this.pool().filter(k => !this.lockReason(k)); f.sort((a, b) => rankOf(a) - rankOf(b)); return f[0]?.id || 'tackle'; }
  /** ghi nhận chiêu vừa dùng → hồi N lượt theo hạng */
  useSkill(id) {
    const k = this.pool().find(x => x.id === id);
    if (k) this.cd[id] = Math.max(1, skillCooldown(k.tier) - ((k.tier === 'heavy' || k.tier === 'mega') ? NAT.cd() : 0)) + 1;   // +1 vì cuối lượt này đã trừ 1 · 03/12: Hiếu động −1 lượt
  }
  endRoundCooldown() { Object.keys(this.cd).forEach(id => { this.cd[id] = Math.max(0, this.cd[id] - 1); }); }
  pickSkill() {
    const box = $('skill-picker');
    const [c1] = typeColors(this.meType);
    const col = '#' + c1.getHexString();
    $('sp-list').innerHTML = this.pool().map(k => {
      const why = this.lockReason(k), lock = !!why;
      return `<button class="sp-btn${lock ? ' lock' : ''}${k.tier ? ' tier-' + k.tier : ' shared'}" data-id="${k.id}" ${lock ? 'disabled' : ''} style="--c:${col}">
        ${SKILL_ICON[k.id] || (k.icon ? SVG(k.icon) : SKILL_ICON.tackle)}<b>${k.name}</b><small>${lock ? why : k.short}</small></button>`;
    }).join('');
    box.classList.add('show');
    Sfx.click();
    return new Promise(resolve => {
      let done = false, left = PICK_SECONDS;
      const finish = id => {
        if (done) return; done = true;
        clearInterval(iv); box.classList.remove('show');
        Sfx.select(); resolve(id);
      };
      box.querySelectorAll('.sp-btn:not(.lock)').forEach(b => b.onclick = () => finish(b.dataset.id));
      const bar = $('sp-bar'); bar.style.transition = 'none'; bar.style.width = '100%';
      void bar.offsetWidth; bar.style.transition = `width ${PICK_SECONDS}s linear`; bar.style.width = '0%';
      $('sp-time').textContent = left + 's';
      const iv = setInterval(() => {
        left--; $('sp-time').textContent = Math.max(0, left) + 's'; Sfx.tick();
        if (left <= 0) finish(this.strongest());
      }, 1000);
    });
  }

  // ───────── mỗi khung hình trong trận: quay mặt đúng + đi qua đi lại ─────────
  battleTick(dt) {
    if (this.ended && this.life) { this.life.stop(); this.life = false; }   // 11/12: hết trận (bắt Pokémon, bảng kết quả) → thôi nghịch
    if (this.ended || !this.lead || !this.wild) return;
    // Quay mặt vào nhau theo vị trí TRÊN MÀN HÌNH:
    // ảnh sau lưng (mình) mặc định nhìn sang PHẢI, ảnh trước (địch) mặc định nhìn sang TRÁI.
    if (this.lead._moveLock || this.wild.p._moveLock) return;   // 10/12: đang xoay lốc / dịch chuyển (chiêu cây) → để chiêu tự quay mặt
    const sl = worldToScreen(this.lead.group.position), se = worldToScreen(this.wild.p.group.position);
    const dx = se.x - sl.x;
    if (dx < -14) { this.lead.setView('back', true); this.wild.p.setView('front', true); }
    else if (dx > 14) { this.lead.setView('back', false); this.wild.p.setView('front', false); }
    // vòng báo trước đi theo Pokémon
    this.markers.forEach(m => { if (m.unit) m.mesh.position.set(m.unit.group.position.x, m.unit.group.position.y + 0.05, m.unit.group.position.z); });
    // 11/12: HOẠT ĐỘNG LÚC CHỜ mới (ngáp, gãi, khiêu khích, cặp đôi…) thay hệ chờ cũ — đánh đôi / đánh chung thêm cặp qua lifePairs()
    if (this.life == null && this.meType && this.enemyType) {
      try { this.life = battleLife(); this.life.add(this.lead, this.wild.p, this.meType, this.enemyType); this.updateHP && this.lifeHP(); }
      catch (e) { console.warn('[battle-life]', e); this.life = false; }
    }
    if (this.life) { for (const pr of (this.lifePairs ? this.lifePairs() : [])) if (pr && pr[0] && pr[1] && pr[2] && pr[3]) this.life.add(...pr); return; }
    // (hệ chờ cũ) thỉnh thoảng di chuyển lòng vòng quanh chỗ đứng (khi đang chờ trả lời)
    if (document.body.classList.contains('bt-busy') || this._moving) return;
    this._idleT = (this._idleT ?? 2) - dt;
    if (this._idleT > 0) return;
    this._idleT = 2 + Math.random() * 2;
    const isMe = Math.random() < 0.5;
    const unit = isMe ? this.lead : this.wild.p;
    const home = isMe ? this.leadHome : this.wildHome;
    // 01/12 (sửa): ~50% thời gian đứng thủ thế tại chỗ; còn lại: húc nhau giữa sân (không mất máu) + thở dốc,
    //   chạy vòng quanh đối thủ, động tác theo hệ (phì lửa / khiêu khích / hào quang / lao lên doạ), đi lòng vòng
    const r = Math.random();
    if (r < 0.5) { this._idleT = 1.5 + Math.random() * 1.5; return; }
    const done = () => { this.lead.body.position.y = 0; this.wild.p.body.position.y = 0; this._moving = false; };
    this._moving = true;
    if (r < 0.62) { clash(this.lead, this.wild.p, this.meType, this.enemyType).catch(() => {}).finally(() => { if (this.leadHome) this.lead.group.position.copy(this.leadHome); if (this.wildHome) this.wild.p.group.position.copy(this.wildHome); done(); }); this._idleT += 1.5; return; }
    if (r < 0.74) { circleAround(unit, isMe ? this.wild.p : this.lead).catch(() => {}).finally(() => { if (home) unit.group.position.copy(home); unit.setView(isMe ? 'back' : 'front', false); done(); }); return; }
    if (r < 0.9) { idleShow(unit, isMe ? this.meType : this.enemyType, isMe ? this.wild.p : this.lead).catch(() => {}).finally(done); return; }
    this._moving = false;
    const side = V().set(-this.dir.z, 0, this.dir.x);
    const to = V().copy(home).addScaledVector(side, (Math.random() - 0.5) * 1.8).addScaledVector(this.dir, (Math.random() - 0.5) * 0.8);
    if (this.world && !this.world.isWalkable(to.x, to.z)) return;
    to.y = this.world ? Math.max(this.world.heightAt(to.x, to.z), this.world.waterY ?? -1e9) : home.y;
    const from = unit.group.position.clone();
    this._moving = true;
    dust(from, 4);
    tween(0.55, k => {
      unit.group.position.lerpVectors(from, to, k);
      unit.body.position.y = Math.abs(Math.sin(k * Math.PI * 2)) * 0.22;
    }).then(() => { unit.body.position.y = 0; this._moving = false; });
  }

  clearMarkers() { this.markers.forEach(m => m.remove()); this.markers = []; }

  nextRound() {
    if (this.ended) return;
    this.rollShared();
    const plan = this.plan();
    this.showTelegraph(plan);
    document.body.classList.remove('bt-busy');
    window.QuizManager.ask(ok => this.resolve(plan, ok));
  }

  /** Đang quần nhau / chạy vòng → chờ xong rồi đưa 2 bên về đúng chỗ trước khi ra chiêu */
  async settle() {
    for (let i = 0; i < 60 && this._moving; i++) await wait(0.05);
    this._moving = false;
    if (this.leadHome) { this.lead.group.position.copy(this.leadHome); this.lead.body.position.y = 0; this.lead.setView('back', false); }
    if (this.wildHome) { this.wild.p.group.position.copy(this.wildHome); this.wild.p.body.position.y = 0; this.wild.p.setView('front', false); }
  }
  async resolve(plan, correct) {
    if (this.ended || this._resolving) return;
    this._resolving = true;
    document.body.classList.add('bt-busy');
    await this.settle();
    if (!this.isMini) window.PkmScore?.recordAnswer(correct);
    this.total++; if (correct) { this.correct++; this.streak = (this.streak || 0) + 1; } else { this.wrong++; this.streak = 0; }
    this.updateStats();
    await wait(0.35);

    // ĐỊCH đánh trước — luôn trúng
    const tbE = window.PkmTypeChart?.isSuperEffective?.(this.enemyType, this.meType) ? 1.1 : 1;
    const dmgE = Math.max(1, Math.ceil(this.ms.maxHp / this.turnsToKO * (SKILL_MULT[plan.en] || 1) * (TIER_DMG[skillTier(plan.en)] || 1) * tbE * rnd(0.95, 1.05)));
    this.banner(SKILL_NAMES[plan.en], viSub(plan.en, this.enemyName), '#' + typeColors(this.enemyType)[0].getHexString());
    this.fx?.({ k: 'skill', skill: plan.en, by: 'wild', hit: true });
    await playSkill(plan.en, {
      attacker: this.wild.p, target: this.lead, type: this.enemyType, missed: false, power: this.enPower, who: 'en',
      onImpact: once(() => { this.hit('me', dmgE, tbE > 1); }),
    });
    if (this.checkEnd()) return;
    await wait(0.35);

    // TA đánh sau — trả lời đúng thì CHỌN CHIÊU (3 giây), sai thì đánh hụt bằng chiêu kế tiếp
    if (correct) plan.me = await this.pickSkill();
    else plan.me = this.weakest();
    this.useSkill(plan.me);
    this.endRoundCooldown();
    if (this.ended) return;
    const tbM = window.PkmTypeChart?.isSuperEffective?.(this.meType, this.enemyType) ? 1.1 : 1;
    const critM = correct && Math.random() < NAT.crit() ? 1.5 : 1;   // 03/12: tính cách Tập trung
    const dmgM = Math.max(1, Math.ceil(this.es.maxHp / this.hits * (SKILL_MULT[plan.me] || 1) * (TIER_DMG[skillTier(plan.me)] || 1) * skillDmg(plan.me, this.leadData?.lv || 1) * NAT.atk() * critM * tbM * rnd(0.98, 1.04)));   // 02/12: + cấp chiêu (3d-skill-up.js) · 03/12: trần cấp chiêu theo cấp Pokémon + tính cách
    this.fx?.({ k: 'skill', skill: plan.me, by: 'me', hit: !!correct });
    this.banner(SKILL_NAMES[plan.me], correct ? viSub(plan.me, this.meName) : 'Trả lời sai — đánh hụt!', correct ? '#' + typeColors(this.meType)[0].getHexString() : '#8a96a8');
    await playSkill(plan.me, {
      attacker: this.lead, target: this.wild.p, type: this.meType, missed: !correct, power: this.mePower * skillVis(plan.me, this.leadData?.lv || 1), mark: markOf(this.leadData),
      tree: this.leadData?.tree, crit: critM > 1, who: 'me',   // 10/12: chiêu cây — chuỗi kế thừa theo chiêu đã chọn
      onImpact: once(() => { this.hit('en', dmgM, tbM > 1); if (critM > 1) popText(this.wild.p.worldTop(V()).add(V().set(0, 1.1, 0)), 'CHÍ MẠNG!', 'tag'); }),
    });
    this.clearMarkers();
    this._resolving = false;
    if (this.checkEnd()) return;

    this.round++;
    if (this.isMini && this.total >= this.hits + 3) { this.finish('miniflee'); return; }
    if (!this.isMini && window.PkmScore?.shouldCheckpoint(this.total)) { this.checkpoint(); return; }
    await wait(0.5);
    this.nextRound();
  }

  hit(side, dmg, superEff) {
    const S = side === 'me' ? this.ms : this.es;
    const unit = side === 'me' ? this.lead : this.wild.p;
    S.hp = Math.max(0, S.hp - dmg);
    popText(unit.worldTop(V()), '-' + dmg.toLocaleString('vi-VN'), superEff ? 'crit' : (side === 'me' ? 'hurt' : 'dmg'));
    if (superEff) setTimeout(() => popText(unit.worldTop(V()).add(V().set(0, 0.6, 0)), 'Khắc hệ!', 'tag'), 120);
    this.updateHP();
  }

  checkEnd() {
    if (this.es.hp <= 0) { this.finish('win'); return true; }
    if (this.ms.hp <= 0) { this.finish('lose'); return true; }
    return false;
  }

  checkpoint() {
    const PS = window.PkmScore;
    const result = PS.finishMatch({ won: true, minQuestions: 0, allowLessonUnlock: false });
    const bx = boostResult(result); this.extra.exp += bx.exp; this.extra.dv += bx.dv;
    PS.resetForNewRound();
    const canStop = this.total >= PS.CHECKPOINT_INTERVAL * 2;
    const lines = (result.breakdown || []).map(b => {
      if (b.type === 'correct_answers') return `📝 ${b.correctCount} câu đúng ÷ ${b.divisor} = <b>+${b.exp} KN +${b.dv} DV</b>`;
      if (b.type === 'streak') return b.exp > 0 ? `🔥 Chuỗi ${b.streak} ngày: <b>+${b.exp} KN +${b.dv} DV</b>` : '';
      return '';
    }).filter(Boolean);
    PS.showCheckpointPopup({
      title: `🎁 Đã trả lời ${this.total} câu!`,
      breakdownHTML: (lines.map(m => `<div>${m}</div>`).join('') || '<div>Chưa có thưởng mới ở mốc này.</div>') + (bx.exp || bx.dv ? `<div>🚀 Thưởng 3D ×${rewardMult().total}: <b>+${bx.exp} KN +${bx.dv} DV</b></div>` : ''),
      stopHint: this.noFlee ? '📚 Bài hôm nay phải làm đến hết trận nhé!' : canStop ? '' : `Dừng trước câu ${MIN_QUESTIONS} sẽ KHÔNG được xét mở khoá bài mới.`,
      onContinue: () => setTimeout(() => this.nextRound(), 300),
      __after: null,
      onStop: () => {
        if (canStop) this.finish(this.ms.hp / this.ms.maxHp >= this.es.hp / this.es.maxHp ? 'win' : 'lose');
        else this.finish('early');
      },
    });
    this.patchCheckpointTotals();
    if (this.noFlee) { const st = document.getElementById('pkmCkStop'); if (st) st.style.display = 'none'; }
  }

  /** Mở khoá bài (đúng ≥ 80% cả trận, đủ số lượt) — cùng khoá pkm_passed_maps với bản cũ */
  unlockLesson(result) {
    let mission = {};
    try { mission = JSON.parse(localStorage.getItem('current_mission')) || {}; } catch (e) { /* */ }
    if (!mission.id) return;
    const passed = getPassed();
    if (passed.includes(mission.id)) return;
    const acc = this.total ? Math.round(this.correct / this.total * 100) : 0;
    result.breakdown = result.breakdown || [];
    if (acc >= 80 && this.total >= Math.min(MIN_QUESTIONS, this.hits)) {
      passed.push(mission.id);
      localStorage.setItem('pkm_passed_maps', JSON.stringify(passed));
      addReward(5, NEW_LESSON_DV);
      result.bonusEXP = (result.bonusEXP || 0) + 5; result.bonusDV = (result.bonusDV || 0) + NEW_LESSON_DV;
      result.breakdown.unshift({ type: 'new_lesson', exp: 5, dv: NEW_LESSON_DV, accuracy: acc });
    } else {
      result.breakdown.unshift({ type: 'new_lesson_failed', accuracy: acc, requiredAccuracy: 80 });
    }
  }

  /** Popup checkpoint của pkm_score hiển thị tổng chưa gồm thưởng 3D → sửa lại con số */
  patchCheckpointTotals() {
    setTimeout(() => {
      const PS = window.PkmScore; if (!PS) return;
      document.querySelectorAll('div').forEach(d => {
        if (d.children.length === 0 && /tính đến giờ/.test(d.textContent)) {
          d.innerHTML = `+${PS.matchTotals.bonusEXP + this.extra.exp} KN &nbsp; +${PS.matchTotals.bonusDV + this.extra.dv} DV (tính đến giờ, đã gồm thưởng 3D)`;
        }
      });
    }, 30);
  }

  askFlee() {
    if (this.ended || this.noFlee) return;
    const box = $('bt-confirm');
    box.classList.add('show');
    $('bt-confirm-yes').onclick = () => { box.classList.remove('show'); this.finish('flee'); };
    $('bt-confirm-no').onclick = () => box.classList.remove('show');
  }

  async finish(kind) {
    if (this.ended) return;
    this.ended = true;
    this.clearMarkers();
    document.body.classList.add('bt-busy');
    const PS = window.PkmScore;
    let result = null;
    if (this.isMini) {
      // hoang dã: thưởng theo số lượt cần hạ; con HUNG DỮ thưởng thêm 50%
      if (kind === 'win') { const m = rewardMult().total * (this.aggressive ? 1.5 : 1); const h = Math.max(1, this.hits || 1); const e = Math.round(2 * h * m), d = Math.round(1 * h * m); addReward(e, d); this.extra = { exp: e, dv: d }; }
    } else if (kind === 'win' || kind === 'lose') {
      // pkm_score chốt điểm mỗi 5 câu rồi đếm lại → xét mở khoá bài theo CẢ TRẬN ở đây
      // ĐÃ CHƠI HẾT 1 bài (thắng hay thua đều tính; bỏ chạy / dừng giữa chừng thì không) → game.js so với bài hôm nay
      if (this.node && !this.isBoss && !this.isMini) { localStorage.setItem('t3d_lesson_done', dayKey() + '|' + this.node.id); try { window.savePkmProgressToFirebase?.(); } catch (e) { /* */ } }
      if (this.node && !this.isBoss && !this.isMini) { try { window.dispatchEvent(new CustomEvent('t3d-lesson-done', { detail: this.node.id })); } catch (e) { /* */ } }   // cốt truyện (3d-story.js)
      result = PS.finishMatch({ won: kind === 'win', minQuestions: 0, allowLessonUnlock: false });
      if (kind === 'win') this.unlockLesson(result);
      const bx = boostResult(result); this.extra.exp += bx.exp; this.extra.dv += bx.dv;
    }

    // hiệu ứng kết thúc
    if (kind === 'win') {
      const p = this.wild.p;
      sparkBurst(p.worldCenter(V()), typeColors(this.enemyType), 60, 1.2);
      glow(p.worldCenter(V()), new THREE.Color('#ffffff'), 3, 0.5, { grow: 1.6 });
      // kiệt sức: khuỵu xuống, nhấp nháy — vẫn ở lại sân để có thể ném bóng thu phục
      await tween(0.7, k => { p.body.position.y = -k * 0.12; p.squash.set(1 + 0.12 * k, 1 - 0.15 * k); p.setOpacity(k < 0.9 ? (Math.sin(k * 30) > 0 ? 0.55 : 1) : 1); });
      tween(0.6, k => { this.lead.body.position.y = Math.abs(Math.sin(k * Math.PI * 3)) * 0.5; });
      this.banner('CHIẾN THẮNG!', this.isBoss ? 'Đã hạ Trùm!' : '', '#2fd07a');
      Sfx.win();
    } else if (kind === 'miniflee') {
      const p = this.wild.p;
      await tween(0.6, k => { p.body.position.y = Math.sin(k * Math.PI) * 0.6; p.setOpacity(1 - k); });
      this.banner('CHẠY MẤT RỒI!', `${this.enemyName} đã trốn thoát`, '#b58cff');
    } else if (kind === 'lose') {
      await tween(0.7, k => { this.lead.setOpacity(1 - k * 0.7); });
      this.banner('THẤT BẠI', 'Pokémon của bạn đã kiệt sức', '#ff6b5a');
      Sfx.lose();
    }
    await wait(0.8);
    this.showResult(kind, result);
  }

  showResult(kind, result) {
    const PS = window.PkmScore;
    const card = $('bt-result-body');
    const stat = `<div class="r-stat">✅ ${this.correct} đúng · ❌ ${this.wrong} sai · ${this.total} câu</div>`;
    let html = '';
    const rm = rewardMult();
    const x3d = (this.extra && (this.extra.exp || this.extra.dv)) ? `<div>🚀 Thưởng 3D ×2 · ${rm.label} ×${rm.diff} = <b>+${this.extra.exp} KN +${this.extra.dv} DV</b></div>` : '';
    if (this.isMini) {
      html = kind === 'win'
        ? `<div class="r-title win">CHIẾN THẮNG!</div><div class="r-lines">${x3d}${this.aggressive ? '<div>😠 Pokémon hung dữ: thưởng <b>+50%</b></div>' : ''}<div>Pokémon hoang dã sẽ xuất hiện lại ở chỗ khác sau ít phút.</div></div><div class="r-gain">+${this.extra.exp} KN · +${this.extra.dv} DV</div>${stat}`
        : `<div class="r-title">${kind === 'miniflee' ? 'NÓ CHẠY MẤT RỒI' : 'KẾT THÚC'}</div><div class="r-lines"><div>Lần sau trả lời đúng nhanh hơn nhé!</div></div>${stat}`;
    } else if (kind === 'win' || kind === 'lose') {
      const lines = (result?.breakdown || []).map(b => {
        if (b.type === 'new_lesson') return `🌟 Bài mới hoàn thành (${b.accuracy}% đúng): <b>+${b.exp} KN +${b.dv} DV</b>`;
        if (b.type === 'new_lesson_failed') return `⚠️ Bài mới nhưng chỉ ${b.accuracy}% đúng — cần ≥${b.requiredAccuracy}% để tính là đã làm`;
        if (b.type === 'correct_answers') return `📝 ${b.correctCount} câu đúng ÷ ${b.divisor} = <b>+${b.exp} KN +${b.dv} DV</b>`;
        if (b.type === 'streak') return b.exp > 0 ? `🔥 Chuỗi ${b.streak} ngày: <b>+${b.exp} KN +${b.dv} DV</b>` : `📅 Chuỗi hiện tại: <b>${b.streak} ngày</b>`;
        return '';
      }).filter(Boolean);
      html = `<div class="r-title ${kind}">${kind === 'win' ? 'CHIẾN THẮNG!' : 'THẤT BẠI'}</div>
        <div class="r-lines">${lines.map(l => `<div>${l}</div>`).join('')}${x3d}</div>
        <div class="r-gain">+${(result?.bonusEXP ?? 0) + (this.extra?.exp || 0)} KN · +${(result?.bonusDV ?? 0) + (this.extra?.dv || 0)} DV</div>${stat}`;
    } else if (kind === 'early') {
      html = `<div class="r-title">DỪNG SỚM</div>
        <div class="r-gain">+${(PS?.matchTotals?.bonusEXP ?? 0) + (this.extra?.exp || 0)} KN · +${(PS?.matchTotals?.bonusDV ?? 0) + (this.extra?.dv || 0)} DV</div>
        <div class="r-lines"><div>Dừng ở câu ${this.total} — chưa đủ ${MIN_QUESTIONS} câu để xét hoàn thành bài.</div></div>${stat}`;
    } else {
      html = `<div class="r-title">ĐÃ BỎ CHẠY</div>
        <div class="r-lines"><div>Thưởng ở các mốc đã qua vẫn được giữ.</div></div>${stat}`;
    }
    const catchBox = kind === 'win' ? `<div class="r-catch" id="r-catch"><div class="rc-wait">Đang kiểm tra thu phục…</div></div>` : '';
    card.innerHTML = html + catchBox + `<button class="r-btn" id="bt-back">Về bản đồ</button>`;
    $('bt-result').classList.add('show');
    $('bt-back').onclick = () => this.close(kind);
    if (kind === 'win') this.renderCatch();
  }

  // ───────── thu phục (3d-capture.js) ─────────
  async renderCatch() {
    const box = $('r-catch'); if (!box) return;
    this.cap = this.cap || { throws: 0, state: 'idle' };
    const C = this.cap;
    const id = this.wild.p.id;
    const IMG = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
    if (C.state === 'caught') {
      box.innerHTML = `<div class="rc-row"><img src="${IMG}" alt=""><div><b>Đã thu phục ${C.rec.name}!</b><small>${C.rec.caughtAs && C.rec.caughtAs !== C.rec.name ? `${C.rec.caughtAs} trở về dạng đầu · ` : ''}${'★'.repeat(C.rec.stars)} · Lv.1 · ${natureTag(C.rec)} · đã vào Túi</small></div></div>`;
      box.className = 'r-catch ok'; return;
    }
    if (C.state === 'fled') {
      box.innerHTML = `<div class="rc-row"><img src="${IMG}" alt="" class="gray"><div><b>${this.enemyName} đã bỏ chạy</b><small>Lần sau gặp lại thử tiếp nhé!</small></div></div>`;
      box.className = 'r-catch off'; return;
    }
    const perfect = this.total > 0 && this.wrong === 0;
    const diff = localStorage.getItem('selected_level') || 'de';
    const chk = await catchCheck(id, { perfect, diff }).catch(e => ({ ok: false, reason: 'Không kiểm tra được — kiểm tra mạng.', stars: 1, info: {} }));
    if (!$('r-catch') || this.cap !== C) return;
    this.catchChk = chk;
    const left = MAX_THROWS - C.throws;
    const rr = this.wild.rarity ? RARITY[this.wild.rarity] : null;
    const head = `<div class="rc-row"><img src="${IMG}" alt=""><div><b>${chk.info.name || this.enemyName} <span class="st">${'★'.repeat(chk.stars || 1)}</span></b>
      <small>${rr ? `<i style="color:${rr.color}">${rr.label}</i> · ` : ''}Tỉ lệ <b>${Math.round(chk.chance * 100)}%</b>${perfect ? ' (+10% đúng hết)' : ''} · ${chk.cost} DV/lần</small></div></div>`;
    let foot;
    if (left <= 0) foot = `<div class="rc-why">Đã hết ${MAX_THROWS} lần ném của trận này.</div>`;
    else if (!chk.ok) foot = `<div class="rc-why">${chk.reason}</div>`;
    else foot = `<button class="rc-btn" id="rc-throw">${BALL_SVG}Ném bóng · −${chk.cost} DV <small>còn ${left} lần</small></button>`;
    box.className = 'r-catch' + (chk.ok && left > 0 ? '' : ' off');
    box.innerHTML = head + foot;
    const btn = $('rc-throw');
    if (btn) btn.onclick = () => this.doThrow();
  }
  async doThrow() {
    const C = this.cap, chk = this.catchChk;
    if (!chk || !chk.ok || C.busy || C.throws >= MAX_THROWS) return;
    C.busy = true; C.throws++;
    spendDV(chk.cost);
    Sfx.unlock?.();
    const success = Math.random() < chk.chance;
    const fled = !success && Math.random() < fleeChance(chk.stars);
    this.fx?.({ k: 'throw', ok: success, fled });
    $('bt-result').classList.remove('show');
    // ném từ tay trainer (góc chéo) hoặc từ phía sau lưng Pokémon mình, sát camera (góc thấp)
    const from = this.camMode === 'low'
      ? V().copy(this.leadHome).addScaledVector(this.dir, -2.2).add(V().set(-this.dir.z * 0.8, 1.5, this.dir.x * 0.8))
      : V().copy(this.trainerHome).add(V().set(0, 1.5, 0));
    const p = this.wild.p;
    p.setOpacity(1); p.squash.set(1, 1);
    $('quiz-word').innerHTML = '<div class="bt-wait">Đang ném bóng…</div>'; $('quiz-options').innerHTML = '';
    // camera nghiêng sang bên, sát con hoang dã → thấy rõ đường bóng (Pokémon mình không che)
    const CAM = Core.CAM;
    const saved = { yaw: CAM.yawGoal, pitch: CAM.pitchGoal, dist: CAM.distGoal, lookY: CAM.lookYGoal, focus: CAM.focus.clone() };
    CAM.yawGoal = this.baseYaw + 0.95;
    CAM.pitchGoal = THREE.MathUtils.degToRad(17);
    CAM.lookYGoal = 0.7;
    CAM.focus.lerpVectors(this.wild.pos, this.leadHome, 0.28);
    CAM.distGoal = THREE.MathUtils.clamp((5.5 + p.width * 1.4) * (isPortrait() ? 1.8 : 1), 6, 22);
    // dọn cây/bụi trên đường nhìn của camera nghiêng
    const cdx = Math.sin(CAM.yawGoal), cdz = Math.cos(CAM.yawGoal);
    this.world?.clearAreas([...this._areas, ...[3, 7, 12, 17].map(k => ({ x: CAM.focus.x + cdx * k, z: CAM.focus.z + cdz * k, r: 3 + k * 0.25 }))]);
    await wait(0.55);
    const res = await throwBall({ from, target: p, success, fled, toward: Core.camera.position.clone() });
    CAM.yawGoal = saved.yaw; CAM.pitchGoal = saved.pitch; CAM.distGoal = saved.dist; CAM.lookYGoal = saved.lookY; CAM.focus.copy(saved.focus);
    this.world?.clearAreas(this._areas);
    if (res.success) {
      C.rec = await addCaught(p.id, chk);
      C.state = 'caught';
      this.banner('THU PHỤC THÀNH CÔNG!', `${C.rec.name} ${'★'.repeat(C.rec.stars)} đã vào túi`, '#ffcb05');
      Sfx.win();
    } else if (res.fled) {
      C.state = 'fled';
      this.banner('BỎ CHẠY MẤT RỒI!', `${this.enemyName} đã trốn thoát`, '#8a96a8');
    } else {
      this.banner('THOÁT RA RỒI!', 'Thử ném lại xem!', '#ff6b5a');
    }
    await wait(1.1);
    C.busy = false;
    $('bt-result').classList.add('show');
    this.renderCatch();
  }

  fail(msg) {
    this.ended = true;
    $('bt-result-body').innerHTML = `<div class="r-title">Không vào trận được</div><div class="r-lines"><div>${msg}</div></div><button class="r-btn" id="bt-back">Về bản đồ</button>`;
    $('bt-result').classList.add('show');
    $('bt-back').onclick = () => this.close('error');
  }

  close(kind) {
    $('bt-result').classList.remove('show');
    document.body.classList.remove('in-battle', 'bt-busy', 'bt-noflee');
    window.removeEventListener('t3d-resize', this._onResize);
    setFocusRect(null);
    this.clearMarkers();
    this._offTick && this._offTick();
    if (this.life) this.life.stop(); this.life = null;   // 11/12: trả các con về nguyên dáng
    $('skill-picker')?.classList.remove('show');
    this.wild.p.setOpacity(1); this.wild.p.body.position.set(0, 0, 0);
    if (this.wildHome) this.wild.p.group.position.copy(this.wildHome);
    this.trainer.obj.visible = true;
    this.world?.clearAreas([]);
    if (this.wild.tag) this.wild.tag.visible = true;
    if (this.wild.ring) this.wild.ring.visible = true;
    this.lead.setOpacity(1); this.lead.body.position.set(0, 0, 0);
    const ro = $('ready-overlay'); if (ro) ro.remove();
    this.wild.p.group.visible = true;
    this.done; this._resolve({ kind, won: kind === 'win', caught: this.cap?.state === 'caught', fled: this.cap?.state === 'fled' });
  }
}

const SVG = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const SKILL_ICON = {
  tackle: SVG('<path d="M4 12h11M11 6l6 6-6 6"/><path d="M19 5v14"/>'),
  orb: SVG('<circle cx="15" cy="12" r="5"/><path d="M2 9h6M2 15h6M4 12h5"/>'),
  thunder: SVG('<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'),
  tornado: SVG('<path d="M21 4H3M18 8H6M19 12H9M16 16h-6M11 20H9"/>'),
  sigil: SVG('<circle cx="12" cy="12" r="9"/><path d="M12 3l2.6 13.5L5 8h14l-9.6 8.5z"/>'),
};

const BALL_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#fff" stroke="#1b1b22" stroke-width="2"/><path d="M2 12a10 10 0 0 1 20 0z" fill="#e8352b" stroke="#1b1b22" stroke-width="2"/><circle cx="12" cy="12" r="3.2" fill="#fff" stroke="#1b1b22" stroke-width="2"/></svg>`;

export function once(fn) { let did = false; return (...a) => { if (did) return; did = true; fn(...a); }; }
