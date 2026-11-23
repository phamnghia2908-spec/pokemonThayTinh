/**
 * 3d-pvp.js — ĐẤU 1 vs 1 TẠI CHỖ trên bản đồ 3D (online, server giữ máu thật).
 *
 *  Luồng (giống trận online cũ của server.js, chỉ đổi phần hiển thị sang 3D):
 *   match:found → tự nộp đội 1 con (Pokémon dẫn đầu) → battle:start →
 *   mỗi lượt CẢ 2 bên trả lời 1 câu; bên CHÍNH trả lời đúng thì chọn chiêu (3 giây) và gửi kèm tên chiêu →
 *   server chốt lượt (round:result: ai ra đòn, trúng không, chiêu gì) + máu mới (state:update) →
 *   2 máy phát cùng 1 hiệu ứng → lượt sau đổi bên → battle:end.
 *  - Sân đấu: ngay chỗ 2 bạn đứng (nếu bạn kia cùng map), không thì ngay trước mặt mình.
 *  - Bỏ trận: −1 KN −1 DV (giống trang cũ). Thưởng cuối trận: PkmScore như trang cũ, rồi ×2 × độ khó (thưởng 3D).
 */
import { THREE, Core, setFocusRect, isPortrait, worldToScreen } from './3d-core.js';
import { PkmSprite } from './3d-sprites.js';
import { playSkill, popText, SKILL_NAMES, SKILL_LIST, typeColors, tween, wait, sparkBurst, glow, cpPower, calcCP, loadTypeSkills } from './3d-skill.js';
import { Sfx } from './3d-sound.js';
import { rewardMult, addReward } from './3d-battle.js';

const $ = id => document.getElementById(id);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const PICK_SECONDS = 3;
const TURN_SECONDS = 30;           // phải khớp ANSWER_TIMEOUT_MS của server.js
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
    this.ended = false; this.asked = -1; this.anim = Promise.resolve();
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
    this.sock()?.emit('team:submit', { roomId: this.roomId, team: [{ id: d.id, name: d.name || 'Pokémon', type: d.type || 'normal', hp: b.hp || 50, atk: b.atk || 50, def: b.def || 50, sAtk: b.sAtk || 50 }] });

    this.on('battle:start', x => this.onStart(x));
    this.on('state:update', st => this.onState(st));
    this.on('round:result', rr => this.onRound(rr));
    this.on('battle:end', e => this.onEnd(e));
    this.on('match:cancelled', e => this.cancelled(e));
    this.on('opponent:disconnected', () => this.banner('ĐỐI THỦ MẤT KẾT NỐI', 'Chờ tối đa 60 giây…', '#8a96a8'));
    this.on('opponent:reconnected', () => this.banner('ĐỐI THỦ ĐÃ QUAY LẠI', '', '#2fd07a'));
    this.on('room:rejoin_ok', st => { if (st.phase === 'battle') this.onState(st); });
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
    this.mySkills = await loadTypeSkills(this.meType);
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
    if (dx < -14) { this.lead.setView('back', true); this.opp.setView('front', true); }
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
    this.anim.then(() => this.maybeAsk());
  }
  maybeAsk() {
    const st = this.state;
    if (this.ended || !st || this.asked >= st.turnCounter || this._asking) return;
    this.ask(st);
  }
  ask(st) {
    const turn = st.turnCounter, primary = this.isPrimary(st);
    this.asked = turn; this._asking = true;
    this.turnEnd = performance.now() + (TURN_SECONDS - 1) * 1000;
    const [oc] = typeColors(this.oppType);
    $('bt-next').innerHTML = (primary ? '⚔️ <b style="color:#ffcb05">Lượt CỦA BẠN</b> — đúng thì chọn chiêu ra đòn' : `🛡️ Lượt <b style="color:#${oc.getHexString()}">${this.oppName}</b> ra đòn — vẫn trả lời để tính KN/DV`) + ` · <b id="pvp-cd">${TURN_SECONDS - 1}s</b>`;
    $('bt-en-lesson').textContent = `Đấu 1 vs 1 · lượt ${turn + 1}${st.isAOE ? ' · vòng chiêu mạnh' : ''}`;
    document.body.classList.remove('bt-busy');
    if (!this.quizOk) { this.submit(turn, false, null); return; }
    window.QuizManager.ask(async correct => {
      if (this.ended || !this.state || this.state.turnCounter !== turn) { this._asking = false; return; }   // lượt đã qua (quá 30s)
      document.body.classList.add('bt-busy');
      this.total++; if (correct) this.correct++; else this.wrong++;
      window.PkmScore?.recordAnswer?.(correct);
      this.updateStats();
      let skill = null;
      if (primary && correct) skill = await this.pickSkill();
      this.submit(turn, correct, skill);
    });
  }
  submit(turn, correct, skill) {
    this._asking = false;
    if (this.ended || !this.state || this.state.turnCounter !== turn) return;
    this.sock()?.emit('answer:submit', { roomId: this.roomId, turnCounter: turn, correct, skill });
    $('quiz-overlay').style.display = 'flex';
    $('quiz-word').innerHTML = `<div class="bt-wait">${correct ? '✅ Đúng!' : '❌ Sai rồi.'} Đang chờ ${this.oppName} trả lời…</div>`;
    $('quiz-options').innerHTML = '';
  }
  pool() {
    const own = (this.mySkills || []).filter(k => k.tier === 'light');
    const ids = SKILL_LIST.map(k => k.id).filter(id => id !== this._lastShared);
    const sh = SKILL_LIST.find(k => k.id === ids[Math.floor(Math.random() * ids.length)]) || SKILL_LIST[0];
    this._lastShared = sh.id;
    return [...own, { ...sh, short: 'Chiêu chung · ' + sh.short }];
  }
  pickSkill() {
    const pool = this.pool();
    const col = '#' + typeColors(this.meType)[0].getHexString();
    const icon = k => SHARED_ICON[k.id] || (k.icon ? SVG(k.icon) : SHARED_ICON.tackle);
    $('sp-list').innerHTML = pool.map(k => `<button class="sp-btn${k.tier ? ' tier-' + k.tier : ' shared'}" data-id="${k.id}" style="--c:${col}">${icon(k)}<b>${k.name}</b><small>${k.short}</small></button>`).join('');
    const box = $('skill-picker'); box.classList.add('show'); Sfx.click();
    return new Promise(resolve => {
      let done = false, left = PICK_SECONDS;
      const finish = id => { if (done) return; done = true; clearInterval(iv); box.classList.remove('show'); Sfx.select(); resolve(id); };
      box.querySelectorAll('.sp-btn').forEach(b => b.onclick = () => finish(b.dataset.id));
      const bar = $('sp-bar'); bar.style.transition = 'none'; bar.style.width = '100%'; void bar.offsetWidth;
      bar.style.transition = `width ${PICK_SECONDS}s linear`; bar.style.width = '0%';
      $('sp-time').textContent = left + 's';
      const iv = setInterval(() => { left--; $('sp-time').textContent = Math.max(0, left) + 's'; Sfx.tick(); if (left <= 0) finish(pool[0].id); }, 1000);
    });
  }

  // ───────── server chốt lượt → phát hiệu ứng ─────────
  onRound(rr) {
    if (!this.ready || this.ended) return;
    // còn đang mở câu hỏi của lượt này (quá 30s) → đóng lại
    if (this._asking && this.asked === rr.turnCounter) { this._asking = false; $('skill-picker').classList.remove('show'); }
    document.body.classList.add('bt-busy');
    this.turnEnd = 0;
    const meAtk = (rr.primaryId ?? (rr.wasPrimary ? this.me : this.oppId)) === this.me;
    const hit = rr.primaryCorrect ?? rr.attackLanded;
    const atk = meAtk ? this.lead : this.opp, tgt = meAtk ? this.opp : this.lead;
    const type = meAtk ? this.meType : this.oppType;
    const skill = rr.skill && SKILL_NAMES[rr.skill] ? rr.skill : 'tackle';
    const msg = rr.wasPrimary
      ? (!rr.submitted ? '⌛ Quá 30 giây — mất lượt!' : rr.correct ? 'Bạn ra đòn!' : 'Bạn trả lời sai — đánh hụt!')
      : (hit ? `${this.oppName} ra đòn!` : `${this.oppName} đánh hụt!`);
    this.anim = this.anim.then(async () => {
      this.banner(hit ? SKILL_NAMES[skill] : 'ĐÁNH HỤT', msg, '#' + typeColors(type)[0].getHexString());
      await wait(0.3);
      await playSkill(skill, {
        attacker: atk, target: tgt, type, missed: !hit, power: meAtk ? this.mePower : 1,
        onImpact: () => this.applyHP(this.state),
      }).catch(() => {});
      this.applyHP(this.state);
      await wait(0.4);
    });
    this.anim.then(() => this.maybeAsk());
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
    await this.anim;
    const kind = this.left ? 'left' : reason === 'draw' ? 'draw' : winnerId === this.me ? 'win' : 'lose';
    this.finishLocal(kind, reason);
  }
  async finishLocal(kind, reason) {
    if (this.ended) return;
    this.ended = true;
    sessionStorage.removeItem('t3d_room');
    $('skill-picker').classList.remove('show');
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
      hp_zero: '', draw: 'Hai bên cùng hết máu.', team_select_timeout: 'Đối thủ vào trận quá lâu.', opponent_left: 'Đối thủ đã rời đi.',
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
    if (this.opp) Core.scene.remove(this.opp.group);
    const r = this.online.pvpOpp; if (r) r.inPvp = false;
    this.online.pvpOpp = null;
    this.trainer.obj.visible = true;
    this.world?.clearAreas([]);
    this.lead.setOpacity(1); this.lead.body.position.set(0, 0, 0);
    this.done; this._resolve({ kind, won: kind === 'win' });
  }
}
