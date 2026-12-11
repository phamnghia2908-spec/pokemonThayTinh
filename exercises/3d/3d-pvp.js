/**
 * 3d-pvp.js — ĐẤU 1 vs 1 TẠI CHỖ trên bản đồ 3D (online, server giữ máu thật).
 *
 *  Luồng (chế độ v3d của server.js — trang đấu cũ không bị ảnh hưởng):
 *   match:found → nộp đội 1 con (Pokémon dẫn đầu, kèm v3d:true) → battle:start →
 *   2 máy dựng xong sân → battle:ready → server mới bắt đầu tính giờ.
 *   Đánh THEO LƯỢT, mỗi người luôn có câu để làm, KHÔNG ai phải chờ ai:
 *    - Lượt CỦA BẠN: trả lời xong là ra đòn NGAY (đúng → chọn chiêu 3s → trúng; sai → hụt).
 *    - Lượt của BẠN KIA: trả lời đúng trước khi đòn tới → dựng khiên, chỉ nhận ½ sát thương.
 *    - Câu đang làm dở khi lượt đổi vẫn được tính cho lượt mới.
 *   Tối đa 12 vòng (24 lượt), hết vòng thì bên còn nhiều % máu hơn thắng.
 *  - Sân đấu: ngay chỗ 2 bạn đứng (nếu bạn kia cùng map), không thì ngay trước mặt mình.
 *  - Bỏ trận: −1 KN −1 DV (giống trang cũ). Thưởng cuối trận: PkmScore như trang cũ, rồi ×2 × độ khó (thưởng 3D).
 */
import { THREE, Core, setFocusRect, isPortrait, worldToScreen } from './3d-core.js';
import { PkmSprite } from './3d-sprites.js';
import { playSkill, popText, SKILL_NAMES, SKILL_VI, SKILL_LIST, typeColors, tween, wait, sparkBurst, glow, cpPower, calcCP, loadTypeSkills } from './3d-skill.js';
import { Sfx } from './3d-sound.js';
import { rewardMult, addReward } from './3d-battle.js';
import { markOf } from './3d-mark.js';
import { TIER_ORDER } from './3d-data-skills.js';
import { battleLife } from './3d-battle-life.js';   // 11/12: hoạt động lúc chờ
import { playerSkills, picksOf, ensureType, prepareTypes } from './3d-tree-battle.js';   // 10/12: cây chiêu mới   // luật hồi chiêu: xem TIER_RULES (server kiểm tra lại)

const $ = id => document.getElementById(id);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const PICK_SECONDS = 3;
const TURN_SECONDS = 35;           // dự phòng — giờ thật lấy từ server (state.deadlineIn)
// Chờ hiệu ứng tối đa bấy nhiêu giây (máy tắt màn hình / chuyển tab thì bỏ qua hiệu ứng, không bị kẹt)
const ANIM_CAP = 12;   // 10/12: chiêu Mega cây mới chạy cả chuỗi Nhẹ → Vừa → Nặng (~6–10 giây)
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SVG = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const SHARED_ICON = {
  tackle: SVG('<path d="M4 12h11M11 6l6 6-6 6"/><path d="M19 5v14"/>'),
  orb: SVG('<circle cx="15" cy="12" r="5"/><path d="M2 9h6M2 15h6M4 12h5"/>'),
  thunder: SVG('<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'),
  tornado: SVG('<path d="M21 4H3M18 8H6M19 12H9M16 16h-6M11 20H9"/>'),
  sigil: SVG('<circle cx="12" cy="12" r="9"/><path d="M12 3l2.6 13.5L5 8h14l-9.6 8.5z"/>'),
};

export class PvpBattle {
  /** opts = { online, match:{roomId,opponentId,opponentName}, lead, leadData, trainer:{obj,pos}, world } */
  constructor(opts) {
    Object.assign(this, opts);
    this.me = this.online.playerId;
    this.roomId = this.match.roomId;
    this.oppId = this.match.opponentId;
    this.oppName = this.match.opponentName || 'Đối thủ';
    this.correct = 0; this.wrong = 0; this.total = 0;
    this.sk = { cd: {} };      // hồi chiêu — server gửi về sau mỗi lượt (round:result.sk)
    this.ended = false; this.answered = -1; this.anim = Promise.resolve();
    this.offs = [];
  }
  get done() { if (!this._done) this._done = new Promise(r => { this._resolve = r; }); return this._done; }
  on(ev, fn) { this.online.on(ev, fn); this.offs.push([ev, fn]); }
  off() { this.offs.forEach(([ev, fn]) => { const l = this.online._l[ev]; if (l) { const i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); } }); this.offs = []; }
  sock() { return this.online.socket; }

  async run() {
    document.body.classList.add('in-battle', 'pvp', 'bt-busy');
    $('bt-result').classList.remove('show');
    $('bt-en-name').textContent = this.oppName;
    $('bt-en-lesson').textContent = 'Đấu 1 vs 1 · đang chuẩn bị…';
    $('quiz-word').innerHTML = '<div class="bt-wait">Đang vào trận với ' + this.oppName + '…</div>';
    $('quiz-options').innerHTML = '';
    // nộp đội: 1 con (Pokémon dẫn đầu) — server tự quy đổi chỉ số công bằng
    const d = this.leadData, b = d.baseStats || {};
    this.sock()?.emit('team:submit', { roomId: this.roomId, team: [{ id: d.id, name: d.name || 'Pokémon', type: d.type || 'normal', hp: b.hp || 50, atk: b.atk || 50, def: b.def || 50, sAtk: b.sAtk || 50, mark: markOf(d), tree: picksOf(d) }], v3d: true });   // 10/12: + chiêu cây đã chọn (server-skills.js kiểm tra)   // 03/12: + dấu ấn (máy chủ chuyển tiếp thì đối thủ thấy)

    this.on('battle:start', x => this.onStart(x));
    this.on('state:update', st => this.onState(st));
    this.on('round:result', rr => this.onRound(rr));
    this.on('pvp:guard', g => this.onGuard(g));
    this.on('battle:end', e => this.onEnd(e));
    this.on('match:cancelled', e => this.cancelled(e));
    this.on('opponent:disconnected', () => this.banner('ĐỐI THỦ MẤT KẾT NỐI', 'Chờ tối đa 60 giây…', '#8a96a8'));
    this.on('opponent:reconnected', () => this.banner('ĐỐI THỦ ĐÃ QUAY LẠI', '', '#2fd07a'));
    this.on('room:rejoin_ok', st => { if (st.phase === 'battle') { if (this.ready) this.sock()?.emit('battle:ready', { roomId: this.roomId }); this.onState(st); } });
    this.on('room:rejoin_failed', () => { if (!this.ended) this.finishLocal('error'); });
    $('bt-flee').onclick = () => this.askLeave();
    return this.done;
  }

  // ───────── vào trận ─────────
  async onStart({ myTeam, oppTeam }) {
    if (this.started) return;
    this.started = true;
    this.myUnit = myTeam[0]; this.oppUnit = oppTeam[0];
    this.meType = this.leadData.type || this.myUnit.type || 'normal';
    this.oppType = this.oppUnit.type || 'normal';
    this.oppName = this.match.opponentName || this.oppUnit.name;
    // 10/12: chiêu cây đã chọn (chưa chọn → chỉ chiêu tự do) · nạp tên chiêu 2 hệ, dựng sẵn hiệu ứng chạy nền (không bắt server chờ)
    await Promise.all([ensureType(this.meType), ensureType(this.oppType)]).catch(() => {});
    this.mySkills = await playerSkills(this.leadData).catch(() => []);
    prepareTypes([this.meType, this.oppType]).catch(() => {});
    this.mePower = cpPower(calcCP(this.leadData.baseStats, this.leadData.lv || 1));
    // Pokémon của đối thủ
    this.opp = new PkmSprite(this.oppUnit.id);
    Core.scene.add(this.opp.group);
    await Promise.race([this.opp.load(-2), wait(4)]);
    this.opp.ensureBack(5);
    await Promise.race([this.lead.ensureBack(-1), wait(2)]);
    this.stage();
    this.layout();
    $('bt-en-name').textContent = `${this.oppName} · ${this.oppUnit.name}`;
    $('bt-me-name').textContent = `${this.leadData.name || 'Pokémon'} · CP ${calcCP(this.leadData.baseStats, this.leadData.lv || 1).toLocaleString('vi-VN')}`;
    $('bt-me-img').src = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${this.lead.id}.png`;
    $('bt-me').style.setProperty('--type', '#' + typeColors(this.meType)[0].getHexString());
    window.PkmScore?.reset?.(); window.PkmScore?.resetMatchTotals?.();
    const Q = window.QuizManager;
    Q.currentLessonData = null;
    const ok = await Q.prepareData().catch(() => false);
    if (ok) { Q.loadLevel(); Q.initSkillPools(); }
    this.quizOk = ok;
    this.banner('ĐẤU 1 VS 1!', `${this.oppName} · ai đúng nhiều hơn sẽ thắng`, '#ffcb05');
    Sfx.charge('normal', 1, 0.4);
    this.ready = true;
    this.sock()?.emit('battle:ready', { roomId: this.roomId });   // máy mình xong → server chờ đủ 2 máy mới tính giờ
    this.updateStats();
    if (this.state) this.onState(this.state);
  }

  stage() {
    const tp = this.trainer.pos;
    const H = (x, z) => (this.world ? this.world.heightAt(x, z) : 0);
    const ok = (x, z) => (this.world ? this.world.isWalkable(x, z) : true);
    // hướng: về phía bạn kia nếu đang cùng map, không thì theo hướng camera
    const r = this.online.remoteOf(this.oppId);
    let d0;
    if (r && Math.hypot(r.pos.x - tp.x, r.pos.z - tp.z) < 30) { d0 = V(r.pos.x - tp.x, 0, r.pos.z - tp.z); r.inPvp = true; this.online.pvpOpp = r; }
    else { d0 = V(); Core.camera.getWorldDirection(d0); d0.y = 0; }
    if (d0.lengthSq() < 0.01) d0.set(0, 0, -1);
    d0.normalize();
    const gap = Math.max(4.4, 3.2 + (this.opp.width + this.lead.width) * 0.5);
    let dir = d0, center = V().copy(tp).addScaledVector(d0, 1.6 + gap / 2);
    for (const a of [0, 0.6, -0.6, 1.2, -1.2, 2, -2, Math.PI]) {
      const c = Math.cos(a), s = Math.sin(a);
      const dd = V(d0.x * c - d0.z * s, 0, d0.x * s + d0.z * c);
      const cc = V().copy(tp).addScaledVector(dd, 1.6 + gap / 2);
      if (ok(cc.x - dd.x * gap / 2, cc.z - dd.z * gap / 2) && ok(cc.x + dd.x * gap / 2, cc.z + dd.z * gap / 2)) { dir = dd; center = cc; break; }
    }
    this.dir = dir;
    this.leadHome = V().copy(center).addScaledVector(dir, -gap / 2); this.leadHome.y = H(this.leadHome.x, this.leadHome.z);
    this.oppHome = V().copy(center).addScaledVector(dir, gap / 2); this.oppHome.y = H(this.oppHome.x, this.oppHome.z);
    this.center = center;
    this.opp.group.position.copy(this.oppHome);
    glow(this.opp.worldCenter(V()), new THREE.Color('#ffffff'), 2.4, 0.5, { grow: 1.6 });
    const L0 = this.lead.group.position.clone();
    tween(0.5, k => this.lead.group.position.lerpVectors(L0, this.leadHome, k));
    this.world?.clearAreas([{ x: center.x, z: center.z, r: gap * 0.5 + 4 }, ...[4, 9, 15].map(k => ({ x: this.leadHome.x - dir.x * k, z: this.leadHome.z - dir.z * k, r: 4 + k * 0.15 }))]);
    this.baseYaw = Math.atan2(-dir.x, -dir.z);
    this._offTick = Core.onTick(() => this.tick());
    try { this.life = battleLife(); this.life.add(this.lead, this.opp, this.meType, this.oppType); } catch (e) { console.warn('[battle-life]', e); }   // 11/12
    this._onResize = () => this.layout();
    window.addEventListener('t3d-resize', this._onResize);
  }
  layout() {
    if (!this.leadHome) return;
    const W = Core.W, H = Core.H;
    const top = ($('bt-top')?.getBoundingClientRect().bottom || 60) + 6;
    const panel = $('battle-panel').getBoundingClientRect();
    const rect = isPortrait() ? { x: 0, y: top, w: W, h: Math.max(120, panel.top - top) } : { x: 0, y: top, w: Math.max(200, panel.left), h: H - top };
    setFocusRect(rect);
    const C = Core.CAM, t = 2 * Math.tan(THREE.MathUtils.degToRad(Core.camera.fov / 2));
    C.yawGoal = this.baseYaw - 0.5; C.pitchGoal = THREE.MathUtils.degToRad(13); C.lookYGoal = 1.0;
    C.focus.lerpVectors(this.leadHome, this.oppHome, 0.55);
    C.distGoal = THREE.MathUtils.clamp(Math.max((isPortrait() ? 3.4 : 4.6) / t * (H / rect.h), 6.5 / t * (H / rect.w)), 8, 26);
    this.trainer.obj.visible = false;
  }
  tick() {
    if (!this.opp || !this.lead) return;
    const sl = worldToScreen(this.lead.group.position), so = worldToScreen(this.opp.group.position);
    const dx = so.x - sl.x;
    if (this.lead._moveLock || this.opp._moveLock) { /* 10/12: chiêu cây đang tự quay mặt */ }
    else if (dx < -14) { this.lead.setView('back', true); this.opp.setView('front', true); }
    else if (dx > 14) { this.lead.setView('back', false); this.opp.setView('front', false); }
    // đồng hồ lượt
    if (this.turnEnd && !this.ended) {
      const left = Math.max(0, Math.ceil((this.turnEnd - performance.now()) / 1000));
      if (left !== this._lastLeft) { this._lastLeft = left; const el = $('pvp-cd'); if (el) el.textContent = left + 's'; }
    }
  }

  // ───────── lượt ─────────
  isPrimary(st = this.state) { return !!st && st.primaryId === this.me; }
  onState(st) {
    const prev = this.state;
    this.state = st;
    if (!this.ready) return;
    if (!prev || !this.shownHp) this.applyHP(st, true);
    if (st.live) this.turnEnd = performance.now() + (st.deadlineIn ?? TURN_SECONDS * 1000) - 400;
    if (!st.live) { this.setNext(`⏳ Đang chờ <b>${this.oppName}</b> vào sân…`); return; }
    if (prev?.turnCounter !== st.turnCounter) this.clearShield();
    this.idle();
  }
  // có câu đang mở thì thôi; không thì: đã trả lời lượt này rồi → chờ, chưa → hỏi câu mới
  idle() {
    const st = this.state;
    if (this.ended || !st || !st.live || this._asking || this._busy) return;
    this.updateNext();
    if (this.answered >= st.turnCounter) return this.waitText();
    this.ask();
  }
  setNext(html) { $('bt-next').innerHTML = html; }
  updateNext() {
    const st = this.state; if (!st) return;
    const [oc] = typeColors(this.oppType);
    const round = Math.floor(st.turnCounter / 2) + 1, maxR = st.maxRounds || 12;
    this.setNext((this.isPrimary(st)
      ? '⚔️ <b style="color:#ffcb05">Lượt CỦA BẠN</b> — trả lời xong là ra đòn'
      : `🛡️ Lượt <b style="color:#${oc.getHexString()}">${this.oppName}</b> — trả lời đúng để đỡ ½ đòn`) + ` · <b id="pvp-cd">${this._lastLeft ?? ''}s</b>`);
    $('bt-en-lesson').textContent = `Đấu 1 vs 1 · vòng ${Math.min(round, maxR)}/${maxR}${st.isAOE ? ' · vòng chiêu mạnh' : ''}`;
  }
  waitText() {
    if (this._asking) return;
    $('quiz-overlay').style.display = 'flex';
    const g = this._guardMine;
    $('quiz-word').innerHTML = `<div class="bt-wait">${g === true ? '🛡️ Đã dựng khiên! ' : g === false ? '❌ Sai rồi — chưa đỡ được. ' : ''}Chờ ${this.oppName} ra đòn…</div>`;
    $('quiz-options').innerHTML = '';
  }
  ask() {
    this._asking = true; this._guardMine = undefined;
    document.body.classList.remove('bt-busy');
    if (!this.quizOk) { this._asking = false; this.submit(false, null); return; }
    window.QuizManager.ask(async correct => {
      if (this.ended) { this._asking = false; return; }
      document.body.classList.add('bt-busy');
      this.total++; if (correct) this.correct++; else this.wrong++;
      window.PkmScore?.recordAnswer?.(correct);
      this.updateStats();
      // câu trả lời tính cho lượt ĐANG diễn ra lúc này (kể cả khi lượt đã đổi trong lúc làm)
      let skill = null;
      if (this.isPrimary() && correct) skill = await this.pickSkill();
      this._asking = false;
      this.submit(correct, skill);
    });
  }
  submit(correct, skill) {
    const st = this.state;
    if (this.ended || !st) return;
    const turn = st.turnCounter, primary = this.isPrimary(st);
    this.answered = turn;
    this.sock()?.emit('answer:submit', { roomId: this.roomId, turnCounter: turn, correct, skill: primary ? skill : null });
    if (primary) {
      $('quiz-overlay').style.display = 'flex';
      $('quiz-word').innerHTML = `<div class="bt-wait">${correct ? '✅ Đúng! Ra đòn…' : '❌ Sai rồi — đòn này sẽ hụt.'}</div>`;
      $('quiz-options').innerHTML = '';
    } else {
      this._guardMine = correct;
      this.waitText();
    }
    // lỡ server bỏ qua (lượt vừa đổi đúng lúc gửi) → state mới tới sẽ gọi idle() hỏi tiếp
  }
  // bên thủ trả lời (của mình hay bạn kia) → khiên hiện trên Pokémon bên thủ
  onGuard(g) {
    if (!this.ready || this.ended || !this.state || g.turnCounter !== this.state.turnCounter) return;
    const mine = g.playerId === this.me;
    if (!g.correct) { if (!mine) popText(this.opp.worldTop(V()), 'Hụt khiên', 'miss'); return; }
    this.showShield(mine ? this.lead : this.opp);
    if (!mine) this.banner('🛡️ ĐỠ ĐÒN', `${this.oppName} đã dựng khiên — đòn của bạn chỉ còn ½`, '#7fd3ff');
    Sfx.charge?.('water', 0.6, 0.25);
  }
  showShield(spr) {
    this.clearShield();
    const r = Math.max(0.9, (spr.width || 1.4) * 0.7);
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), new THREE.MeshBasicMaterial({ color: '#7fd3ff', transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending }));
    spr.worldCenter(m.position);
    Core.scene.add(m);
    const t0 = performance.now();
    const off = Core.onTick(() => { const k = (performance.now() - t0) / 1000; m.scale.setScalar(Math.min(1, k * 4) * (1 + Math.sin(k * 5) * 0.04)); spr.worldCenter(m.position); });
    this._shield = { m, off, spr };
  }
  clearShield() {
    const sh = this._shield; if (!sh) return;
    this._shield = null; sh.off(); Core.scene.remove(sh.m); sh.m.geometry.dispose(); sh.m.material.dispose();
  }
  // Chiêu riêng đủ 4 hạng (nhẹ/vừa/nặng/mega) — cùng luật với đánh quái; SERVER kiểm tra lại luật + nhân sát thương
  pool() {
    const own = [...(this.mySkills || [])].sort((a, b) => (TIER_ORDER[b.tier] ?? 0) - (TIER_ORDER[a.tier] ?? 0));
    const ids = SKILL_LIST.map(k => k.id).filter(id => id !== this._lastShared);
    const sh = SKILL_LIST.find(k => k.id === ids[Math.floor(Math.random() * ids.length)]) || SKILL_LIST[0];
    this._lastShared = sh.id;
    return [...own, { ...sh, short: 'Tự do · ' + sh.short }];
  }
  /** Lý do khoá chiêu ở lượt NÀY (hồi chiêu đã trừ 1 cho lượt này) — mega 4 · nặng 3 · vừa 2 · nhẹ/tự do 1 lượt */
  lockReason(k) {
    const cd = Math.max(0, (((this.sk || {}).cd || {})[k.id] || 0) - 1);
    return cd > 0 ? `Hồi chiêu ${cd} lượt` : '';
  }
  pickSkill() {
    const pool = this.pool();
    const free = pool.filter(k => !this.lockReason(k));
    const col = '#' + typeColors(this.meType)[0].getHexString();
    const icon = k => SHARED_ICON[k.id] || (k.icon ? SVG(k.icon) : SHARED_ICON.tackle);
    $('sp-list').innerHTML = pool.map(k => {
      const why = this.lockReason(k);
      return `<button class="sp-btn${why ? ' lock' : ''}${k.tier ? ' tier-' + k.tier : ' shared'}" data-id="${k.id}" ${why ? 'disabled' : ''} style="--c:${col}">${icon(k)}<b>${k.name}</b><small>${why || k.short}</small></button>`;
    }).join('');
    const box = $('skill-picker'); box.classList.add('show'); Sfx.click();
    return new Promise(resolve => {
      let done = false, left = PICK_SECONDS;
      const finish = id => { if (done) return; done = true; clearInterval(iv); box.classList.remove('show'); Sfx.select(); resolve(id); };
      box.querySelectorAll('.sp-btn').forEach(b => b.onclick = () => finish(b.dataset.id));
      const bar = $('sp-bar'); bar.style.transition = 'none'; bar.style.width = '100%'; void bar.offsetWidth;
      bar.style.transition = `width ${PICK_SECONDS}s linear`; bar.style.width = '0%';
      $('sp-time').textContent = left + 's';
      const iv = setInterval(() => { left--; $('sp-time').textContent = Math.max(0, left) + 's'; Sfx.tick(); if (left <= 0) finish((free[0] || pool[0]).id); }, 1000);
    });
  }

  // ───────── server chốt lượt → phát hiệu ứng ─────────
  onRound(rr) {
    if (!this.ready || this.ended) return;
    if (rr.sk) this.sk = rr.sk;
    $('skill-picker').classList.remove('show');
    const meAtk = (rr.primaryId ?? (rr.wasPrimary ? this.me : this.oppId)) === this.me;
    const hit = rr.primaryCorrect ?? rr.attackLanded;
    const atk = meAtk ? this.lead : this.opp, tgt = meAtk ? this.opp : this.lead;
    const type = meAtk ? this.meType : this.oppType;
    const skill = rr.skill && SKILL_NAMES[rr.skill] ? rr.skill : 'tackle';
    const msg = meAtk
      ? (!rr.submitted ? '⌛ Hết giờ — mất lượt!' : hit ? (rr.guarded ? 'Bạn ra đòn! (bị đỡ ½)' : 'Bạn ra đòn!') : 'Bạn trả lời sai — đánh hụt!')
      : (hit ? (rr.guarded ? `${this.oppName} ra đòn — khiên đỡ ½!` : `${this.oppName} ra đòn!`) : `${this.oppName} đánh hụt!`);
    const run = async () => {
      this.banner(hit ? SKILL_NAMES[skill] : 'ĐÁNH HỤT', hit && SKILL_VI[skill] ? `${SKILL_VI[skill]} · ${msg}` : msg, '#' + typeColors(type)[0].getHexString());
      await wait(0.25);
      await playSkill(skill, {
        attacker: atk, target: tgt, type, missed: !hit, power: meAtk ? this.mePower : 1, mark: meAtk ? markOf(this.leadData) : (this.oppUnit?.mark || null),
        tree: meAtk ? this.leadData?.tree : this.oppUnit?.tree, seed: rr.seed, who: 'pvp' + this.roomId + (meAtk ? this.me : this.oppId),   // 10/12: 2 máy cùng hạt giống → cùng biến thể
        onImpact: () => { this.applyHP(this.state); if (rr.guarded) popText(tgt.worldTop(V()), 'ĐỠ ½', 'miss'); this.clearShield(); },
      }).catch(() => {});
      this.clearShield();
      this.applyHP(this.state);
      await wait(0.3);
    };
    // hiệu ứng chạy nối tiếp; máy đang ẩn tab/tắt màn hình thì bỏ qua cho khỏi kẹt
    this._busy = true;
    this.anim = this.anim.then(() => document.hidden ? null : Promise.race([run(), sleep(ANIM_CAP * 1000)]))
      .catch(() => {}).then(() => { this.applyHP(this.state); this._busy = false; this.idle(); });
  }
  applyHP(st, instant) {
    if (!st) return;
    const mine = st.teams?.[this.me]?.[0], theirs = st.teams?.[this.oppId]?.[0];
    if (!mine || !theirs) return;
    const set = (fill, text, cur, max) => {
      const pct = Math.max(0, cur / max * 100);
      $(fill).style.width = pct + '%'; $(fill).classList.toggle('low', pct < 30);
      $(text).textContent = `${Math.max(0, Math.ceil(cur)).toLocaleString('vi-VN')} / ${max.toLocaleString('vi-VN')}`;
    };
    if (this.shownHp && !instant) {
      const dm = this.shownHp.me - mine.hp, de = this.shownHp.en - theirs.hp;
      if (dm > 0) popText(this.lead.worldTop(V()), '-' + dm.toLocaleString('vi-VN'), 'hurt');
      if (de > 0) popText(this.opp.worldTop(V()), '-' + de.toLocaleString('vi-VN'), 'dmg');
    }
    this.shownHp = { me: mine.hp, en: theirs.hp };
    set('bt-me-hp-fill', 'bt-me-hp-text', mine.hp, mine.maxHp);
    set('bt-en-hp-fill', 'bt-en-hp-text', theirs.hp, theirs.maxHp);
    if (this.life) { this.life.hp(this.lead, mine.hp / mine.maxHp); this.life.hp(this.opp, theirs.hp / theirs.maxHp); }   // 11/12
  }
  updateStats() { $('bt-stats').innerHTML = `<span class="ok">Đúng ${this.correct}</span><span class="bad">Sai ${this.wrong}</span><span>${this.total} câu</span>`; }
  banner(text, sub, color) {
    const b = $('bt-banner');
    b.innerHTML = `<div class="t">${text}</div>${sub ? `<div class="s">${sub}</div>` : ''}`;
    b.style.setProperty('--c', color || '#ffcb05');
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  }

  // ───────── bỏ trận / kết thúc ─────────
  askLeave() {
    if (this.ended) return;
    const box = $('bt-confirm');
    box.querySelector('.r-lines').textContent = 'Bỏ trận đấu 1 vs 1? Bạn sẽ bị trừ 1 KN và 1 DV (như trang đấu online cũ).';
    box.classList.add('show');
    $('bt-confirm-yes').onclick = () => {
      box.classList.remove('show');
      const e = Math.max(0, (parseInt(localStorage.getItem('pkm_global_exp'), 10) || 0) - 1);
      const d = Math.max(0, (parseInt(localStorage.getItem('pkm_global_dv'), 10) || 0) - 1);
      localStorage.setItem('pkm_global_exp', e); localStorage.setItem('pkm_global_dv', d);
      this.left = true;
      this.sock()?.emit('battle:leave');
      setTimeout(() => { if (!this.ended) this.finishLocal('left'); }, 2500);
    };
    $('bt-confirm-no').onclick = () => box.classList.remove('show');
  }
  cancelled(e) {
    if (this.ended) return;
    this.finishLocal('cancel', e && e.reason);
  }
  async onEnd({ winnerId, reason }) {
    if (this.ended) return;
    await Promise.race([this.anim, sleep(ANIM_CAP * 1000)]);
    const kind = this.left ? 'left' : reason === 'draw' ? 'draw' : winnerId === this.me ? 'win' : 'lose';
    this.finishLocal(kind, reason);
  }
  async finishLocal(kind, reason) {
    if (this.ended) return;
    this.ended = true; if (this.life) { this.life.stop(); this.life = null; }   // 11/12: hết trận → thôi nghịch
    sessionStorage.removeItem('t3d_room');
    $('skill-picker').classList.remove('show');
    this.clearShield();
    document.body.classList.add('bt-busy');
    let result = null, extra = { exp: 0, dv: 0 };
    if ((kind === 'win' || kind === 'lose' || kind === 'draw') && window.PkmScore && this.total) {
      result = window.PkmScore.finishMatch({ won: kind === 'win', minQuestions: 0, allowLessonUnlock: false });
      const m = rewardMult().total;   // thưởng 3D: ×2 × độ khó (như các trận 3D khác)
      extra = { exp: Math.round((result.bonusEXP || 0) * (m - 1)), dv: Math.round((result.bonusDV || 0) * (m - 1)) };
      addReward(extra.exp, extra.dv);
    }
    if (this.opp && kind === 'win') {
      sparkBurst(this.opp.worldCenter(V()), typeColors(this.oppType), 50, 1.1);
      await tween(0.6, k => this.opp.setOpacity(1 - k * 0.7));
      Sfx.win();
    } else if (kind === 'lose') { await tween(0.6, k => this.lead.setOpacity(1 - k * 0.6)); Sfx.lose(); }
    const why = {
      opponent_left_voluntarily: 'Đối thủ đã bỏ trận.', opponent_disconnected: 'Đối thủ mất kết nối quá lâu.',
      hp_zero: '', rounds: 'Hết 12 vòng — so phần trăm máu còn lại.', draw: 'Hai bên cùng hết máu.', team_select_timeout: 'Đối thủ vào trận quá lâu.', opponent_left: 'Đối thủ đã rời đi.',
    }[reason] || '';
    const title = { win: 'CHIẾN THẮNG!', lose: 'THẤT BẠI', draw: 'HOÀ!', left: 'ĐÃ BỎ TRẬN', cancel: 'TRẬN BỊ HUỶ', error: 'MẤT KẾT NỐI TRẬN' }[kind];
    const gainE = (result?.bonusEXP || 0) + extra.exp, gainD = (result?.bonusDV || 0) + extra.dv;
    $('bt-result-body').innerHTML = `<div class="r-title ${kind === 'win' ? 'win' : kind === 'lose' ? 'lose' : ''}">${title}</div>
      <div class="r-lines">${why ? `<div>${why}</div>` : ''}<div>⚔️ Đấu 1 vs 1 với <b>${this.oppName}</b></div>
      ${kind === 'left' ? '<div>Bỏ trận: <b>−1 KN −1 DV</b></div>' : ''}
      ${extra.exp || extra.dv ? `<div>🚀 Thưởng 3D ×${rewardMult().total}: <b>+${extra.exp} KN +${extra.dv} DV</b></div>` : ''}</div>
      ${result ? `<div class="r-gain">+${gainE} KN · +${gainD} DV</div>` : ''}
      <div class="r-stat">✅ ${this.correct} đúng · ❌ ${this.wrong} sai · ${this.total} câu</div>
      <button class="r-btn" id="bt-back">Về bản đồ</button>`;
    $('bt-result').classList.add('show');
    $('bt-back').onclick = () => this.close(kind);
  }
  close(kind) {
    this.off();
    $('bt-result').classList.remove('show');
    document.body.classList.remove('in-battle', 'pvp', 'bt-busy');
    window.removeEventListener('t3d-resize', this._onResize);
    setFocusRect(null);
    this._offTick && this._offTick();
    if (this.life) this.life.stop(); this.life = null;   // 11/12
    if (this.opp) Core.scene.remove(this.opp.group);
    const r = this.online.pvpOpp; if (r) r.inPvp = false;
    this.online.pvpOpp = null;
    this.trainer.obj.visible = true;
    this.world?.clearAreas([]);
    this.lead.setOpacity(1); this.lead.body.position.set(0, 0, 0);
    this.done; this._resolve({ kind, won: kind === 'win' });
  }
}
