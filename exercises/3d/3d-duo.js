/**
 * 3d-duo.js — KHUNG TRẬN 2v2 với NPC (chốt 29–30/11). Dùng cho Đội Hoả Tiễn và Hội quán.
 *
 *  - Bên mình: 2 Pokémon đầu đội (con đi cùng + con thứ 2 trong đội). Đội chỉ có 1 con → đánh 1v1.
 *  - Bên NPC: 2 Pokémon (số con = số con của mình).
 *  - Mỗi lượt 1 câu hỏi: ĐÚNG → con đi cùng ra chiêu mình chọn, con thứ 2 tự ra chiêu (cùng nhắm
 *    con đối diện, con đó gục thì đánh sang con kia). SAI → cả 2 đánh hụt.
 *    Sau đó từng con của NPC lần lượt đánh trả 1 con ngẫu nhiên của mình.
 *  - Hạ cả 2 con của NPC → thắng; 2 con của mình kiệt sức → thua. Có nút Bỏ chạy như trận thường.
 *  - Thưởng do nơi gọi quyết định (opts.reward = { exp, dv }); không thu phục được Pokémon của NPC.
 */
import { THREE, Core } from './3d-core.js';
import { Battle, calcStats, viSub, once, SKILL_MULT, addReward } from './3d-battle.js';
import { playSkill, popText, SKILL_NAMES, SKILL_LIST, typeColors, tween, wait, glow, cpPower, calcCP, loadTypeSkills, skillTier, sparkBurst } from './3d-skill.js';
import { PkmSprite } from './3d-sprites.js';
import { TIER_DMG } from './3d-data-skills.js';
import { playerSkills, typeSkills, prepareTypes } from './3d-tree-battle.js';   // 10/12: cây chiêu mới
import { skillDmg } from './3d-skill-up.js';
import { pokeInfo } from './3d-data.js';
import { Sfx } from './3d-sound.js';
import { markOf } from './3d-mark.js';

const $ = id => document.getElementById(id);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rnd = (a, b) => a + Math.random() * (b - a);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const IMG = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;

export class DuoBattle extends Battle {
  /**
   * opts (thêm vào opts của Battle):
   *   npc   : { name, title, color, say, lose }   — tên NPC, dòng phụ, màu, câu nói lúc vào / lúc thua
   *   e1    : PkmSprite con thứ 2 của NPC (null nếu 1v1) · ally: { data, sprite } con thứ 2 của mình (hoặc null)
   *   reward: { exp, dv } thưởng khi thắng
   */
  constructor(opts) {
    super({ ...opts, isMini: true });               // isMini: không chấm điểm bài học (PkmScore)
    this.duo = !!(opts.ally && opts.e1);
    this.present = { a: true, b: this.duo, e0: true, e1: this.duo };
  }

  // ── sân: cặp chính như trận thường, cặp thứ 2 đứng lệch sang bên ──
  stage() {
    super.stage();
    this.placeCrew();
    if (!this.duo) return;
    const hAt = (x, z) => (this.world ? Math.max(this.world.heightAt(x, z), this.world.waterY ?? -1e9) : 0);
    const ok = v => !this.world || this.world.isWalkable(v.x, v.z) || hAt(v.x, v.z) <= (this.world.waterY ?? -1e9) + 0.01;
    const w = this.wild, SP = Math.max(2.6, 1.6 + Math.max(w.p.width, this.e1.width) * 0.9);
    let s = V(-this.dir.z, 0, this.dir.x);
    const at = sgn => ({ b: V().copy(this.leadHome).addScaledVector(s, SP * sgn), e: V().copy(w.pos).addScaledVector(s, SP * sgn) });
    let pos = at(1);
    if (!ok(pos.b) || !ok(pos.e)) { const q = at(-1); if (ok(q.b) && ok(q.e)) { pos = q; s = s.multiplyScalar(-1); } }
    pos.b.y = hAt(pos.b.x, pos.b.z); pos.e.y = hAt(pos.e.x, pos.e.z);
    this.G = { s, SP };
    this.allyHome = pos.b; this.e1Home = pos.e;
    const B = this.ally.sprite, E = this.e1;
    const b0 = B.group.position.clone(), e0 = E.group.position.clone();
    tween(0.5, k => { B.group.position.lerpVectors(b0, pos.b, k); E.group.position.lerpVectors(e0, pos.e, k); });
    B.setView('back', false); E.setView('front', false);
    this.center.addScaledVector(s, SP * 0.5);
    this.world?.clearAreas([...this._areas, { x: this.center.x, z: this.center.z, r: SP + 6 }]);
  }
  layout() {
    super.layout();
    if (!this.G) return;
    const C = Core.CAM;
    C.focus.addScaledVector(this.G.s, 0.5 * this.G.SP);
    C.distGoal *= 1.22;
  }
  /** Người của đội NPC (Hoả Tiễn: 2 người + Meowth · Hội quán: chủ hội quán) đứng SAU Pokémon của họ, nhìn về phía mình */
  placeCrew() {
    const crew = this.crew || [];
    if (!crew.length) return;
    const d = this.dir, side = V(-d.z, 0, d.x);
    const back = V().copy(this.wild.pos).addScaledVector(d, 1.8 + (this.wild.p.width || 1) * 0.5);   // phía SAU Pokémon của họ (xa mình)
    const hAt = (x, z) => (this.world ? Math.max(this.world.heightAt(x, z), this.world.waterY ?? -1e9) : 0);
    const offs = crew.length === 1 ? [0.9] : [-1.0, 1.0, 2.6];
    crew.forEach((c, i) => {
      const g = c.group, p = V().copy(back).addScaledVector(side, offs[i] ?? 0);
      if (!g.parent) Core.scene.add(g);           // bản đồ đã dọn NPC đi lúc vào trận → thêm lại
      if (this.duo && this.G) p.addScaledVector(this.G.s, this.G.SP * 0.5);
      p.y = hAt(p.x, p.z);
      g.position.copy(p); g.visible = true;
      g.rotation.y = Math.atan2(-d.x, -d.z);
      if (c.faceToward) c.faceToward(this.leadHome.x, this.leadHome.z);
    });
    this._crewT = 1.5;
  }
  /** Làm trò bên ngoài sân: vẫy tay, nhảy, nhảy múa, Meowth nhún nhảy · mình đánh trúng → nhảy dựng lên tức tối */
  crewTick(dt) {
    const crew = this.crew || [];
    if (!crew.length) return;
    crew.forEach(c => { if (c.update && c.play) c.update(dt, 0, false); });
    this._crewT -= dt;
    if (this._crewT > 0) return;
    this._crewT = 1.8 + Math.random() * 2.2;
    const c = crew[Math.floor(Math.random() * crew.length)];
    if (c.play) c.play(['wave', 'jump', 'dance', 'jump', 'sing'][Math.floor(Math.random() * 5)]);
    else if (c.squash) {
      const p = c; tween(0.6, k => { p.body.position.y = Math.abs(Math.sin(k * Math.PI * 2)) * 0.35; }).then(() => { p.body.position.y = 0; });
    }
  }
  battleTick(dt) {
    super.battleTick(dt);
    this.crewTick(dt);
    if (this.ended || !this.duo) return;
    if (!this.ally.sprite._moveLock) this.ally.sprite.setView('back', this.lead.flip);   // 11/12: đang nghịch tự quay mặt → để yên
    if (!this.e1._moveLock) this.e1.setView('front', this.wild.p.flip);
  }
  /** 11/12: cặp thứ 2 cũng có hoạt động lúc chờ (3d-battle-life.js) */
  lifePairs() { return this.duo && this.ally && this.types ? [[this.ally.sprite, this.e1, this.types.b, this.types.e1]] : []; }

  // ── giao diện: thanh máu chính (con đi cùng + con NPC thứ nhất) + 2 thanh nhỏ ──
  async setupUI() {
    await super.setupUI();
    const N = this.npc, cls = parseInt(this.classNum || '2', 10) || 2;
    // cấp đối thủ ~ giữa các bài của lớp; mỗi con cần `hits` đòn đủ lực (mặc định 5)
    this.level = 8 + (cls - 2) * 12 + Math.floor(Math.random() * 4);
    this.hits = this.needHits || 5; this.turnsToKO = this.hits + 6;      // needHits: Hội quán 9 → ~7–8 lượt đúng mới thắng
    const mk = async (sp) => {
      const info = await pokeInfo(sp.id);
      const bh = (info.stats && info.stats.hp) || 60;
      const hp = Math.round(((2 * bh + 31) * this.level / 100 + this.level + 10) * 8);
      const st = info.stats || {};
      const cp = calcCP({ hp: st.hp || 50, atk: st.attack || 50, def: st.defense || 50, sAtk: st['special-attack'] || 50 }, Math.max(1, Math.round(this.level / 2)));
      return { info, hp, power: cpPower(cp) };
    };
    const E0 = await mk(this.wild.p);
    this.es = { maxHp: E0.hp, hp: E0.hp };
    this.H = { a: this.ms, e0: this.es };
    this.types = { a: this.meType, e0: E0.info.type };
    this.powers = { a: this.mePower, e0: E0.power };
    this.names = { a: this.meName, e0: E0.info.name };
    this.skills = { a: this.typeSkills, e0: await typeSkills(E0.info.type).catch(() => []) };   // 10/12: quái/NPC = cây hệ nó
    if (this.duo) {
      const E1 = await mk(this.e1), ad = this.ally.data;
      const ms = calcStats(ad, false);
      this.H.b = { hp: ms.maxHp, maxHp: ms.maxHp }; this.H.e1 = { maxHp: E1.hp, hp: E1.hp };
      this.types.b = ad.type || 'normal'; this.types.e1 = E1.info.type;
      this.powers.b = cpPower(calcCP(ad.baseStats, ad.lv || 1)); this.powers.e1 = E1.power;
      this.names.b = ad.name || 'Pokémon'; this.names.e1 = E1.info.name;
      this.skills.b = await playerSkills(ad).catch(() => []); this.skills.e1 = await typeSkills(E1.info.type).catch(() => []);   // 10/12: con của mình = chiêu cây đã chọn
      prepareTypes([this.types.b, this.types.e1, this.types.e0]).catch(() => {});
      let bars = $('coop-bars');
      if (!bars) { bars = document.createElement('div'); bars.id = 'coop-bars'; $('bt-enemy').appendChild(bars); }
      bars.innerHTML = `<div class="cb" id="cb-p"><span>🐾 ${esc(this.names.b)} (của bạn)</span><div class="hp"><div id="cb-p-fill"></div></div></div>
        <div class="cb en" id="cb-e"><span>${esc(this.names.e1)} (của ${esc(N.name)})</span><div class="hp"><div id="cb-e-fill"></div></div></div>`;
    }
    this.enemyName = this.names.e0;
    $('bt-en-name').textContent = `${this.names.e0} · Lv ${this.level}`;
    $('bt-en-lesson').textContent = `${N.title || 'Đối thủ'} · ${N.name} · ${this.duo ? '2 đấu 2' : '1 đấu 1'} · thắng +${this.reward.dv} DV`;
    this.updateHP(true);
  }
  updateHP(instant) {
    super.updateHP(instant);
    if (!this.duo || !this.H?.b) return;
    const f = (id, s) => { const el = $(id); if (el) { const pct = Math.max(0, s.hp / s.maxHp * 100); el.style.width = pct + '%'; el.classList.toggle('low', pct < 30); } };
    f('cb-p-fill', this.H.b); f('cb-e-fill', this.H.e1);
    $('cb-p')?.classList.toggle('out', this.H.b.hp <= 0);
    $('cb-e')?.classList.toggle('out', this.H.e1.hp <= 0);
  }

  // ── luồng trận ──
  async run() {
    document.body.classList.add('in-battle');
    await Promise.race([this.lead.ensureBack(-1), this.duo ? this.ally.sprite.ensureBack?.(-1) : 0, wait(2)]);
    this.stage();
    this.layout();
    await this.setupUI();
    this.layout();
    window.PkmTypeChart?.ensureLoaded?.().catch?.(() => {});
    this.extra = { exp: 0, dv: 0 };
    const Q = window.QuizManager;
    if (!Q) { this.fail('Chưa tải được bộ câu hỏi (pkm_quiz.js).'); return this.done; }
    Q.currentLessonData = null;
    const ok = await Q.prepareData().catch(e => { console.error(e); return false; });
    if (!ok) { this.fail('Bài này chưa có từ vựng để hỏi.'); return this.done; }
    Q.loadLevel(); Q.initSkillPools();
    this.banner(this.npc.bannerTitle || 'THÁCH ĐẤU!', `${this.npc.name} · ${this.duo ? '2 đấu 2' : '1 đấu 1'} · cần ${this.hits} lượt đúng mỗi con`, this.npc.color || '#e5483b');
    await wait(1.2);
    this.nextRound();
    return this.done;
  }

  sprite(r) { return r === 'a' ? this.lead : r === 'b' ? this.ally?.sprite : r === 'e0' ? this.wild.p : this.e1; }
  alive(r) { return this.present[r] && this.H[r] && this.H[r].hp > 0; }

  nextRound() {
    if (this.ended) return;
    this.rollShared();
    document.body.classList.remove('bt-busy');
    const tgt = this.alive('e0') ? this.names.e0 : this.names.e1;
    this.setNext(`Đúng → <b style="color:#ffcb05">chọn chiêu</b>${this.duo && this.alive('b') ? ` · ${esc(this.names.b)} đánh cùng` : ''} · Mục tiêu: <b>${esc(tgt)}</b>`);
    window.QuizManager.ask(ok => this.round2(ok));
  }

  async round2(correct) {
    if (this.ended || this._resolving) return;
    this._resolving = true;
    document.body.classList.add('bt-busy');
    await this.settle();
    this.total++; if (correct) { this.correct++; this.streak = (this.streak || 0) + 1; } else { this.wrong++; this.streak = 0; }
    this.updateStats();
    await wait(0.3);
    const sup = (a, b) => (window.PkmTypeChart?.isSuperEffective?.(a, b) ? 1.1 : 1);
    // 1) bên mình: con đi cùng (chiêu tự chọn) rồi con thứ 2 (tự chọn chiêu)
    let mine;
    if (this.alive('a')) {
      if (correct) mine = await this.pickSkill(); else mine = this.weakest();
      this.useSkill(mine); this.endRoundCooldown();
    }
    for (const who of ['a', 'b']) {
      if (this.ended || !this.alive(who)) continue;
      const own = who === 'a' ? 'e0' : 'e1', other = own === 'e0' ? 'e1' : 'e0';
      const tgt = this.alive(own) ? own : this.alive(other) ? other : null;
      if (!tgt) break;
      const skill = who === 'a' ? mine : this.autoSkill(who);
      const tb = sup(this.types[who], this.types[tgt]);
      const lvK = who === 'a' ? skillDmg(skill, window.__t3d?.leadData?.lv || 1) : 1;          // 02/12: cấp chiêu của mình (con đi cùng)
      const d = correct ? Math.max(1, Math.ceil(this.H[tgt].maxHp / this.hits * (SKILL_MULT[skill] || 1) * (TIER_DMG[skillTier(skill)] || 1) * lvK * tb * rnd(0.98, 1.04))) : 0;
      await this.act(who, tgt, skill, correct, d, tb > 1);
    }
    if (this.end2()) return;
    // 2) bên NPC đánh trả lần lượt
    for (const e of ['e0', 'e1']) {
      if (this.ended || !this.alive(e)) continue;
      const tg = ['a', 'b'].filter(p => this.alive(p));
      if (!tg.length) break;
      const t = tg[Math.floor(Math.random() * tg.length)];
      const s = this.autoSkill(e);
      const tb = sup(this.types[e], this.types[t]);
      const d = Math.max(1, Math.ceil(this.H[t].maxHp / this.turnsToKO * (SKILL_MULT[s] || 1) * (TIER_DMG[skillTier(s)] || 1) * tb * rnd(0.95, 1.05)));
      await this.act(e, t, s, true, d, tb > 1);
    }
    this._resolving = false;
    if (this.end2()) return;
    this.round++;
    await wait(0.4);
    this.nextRound();
  }
  /** Chiêu tự chọn: chiêu chung + chiêu nhẹ / vừa của hệ (không dùng nặng / mega) */
  autoSkill(who) {
    // 10/12: mỗi hạng Nhẹ / Vừa bốc 1 chiêu ngẫu nhiên trong cây (giữ tỉ lệ cũ: 5 chiêu chung + 2 chiêu hệ)
    const own = ['light', 'medium'].map(r => { const l = (this.skills[who] || []).filter(k => k.tier === r); return l[Math.floor(Math.random() * l.length)]; }).filter(Boolean);
    const ids = [...SKILL_LIST, ...own].map(k => k.id);
    let s; do { s = ids[Math.floor(Math.random() * ids.length)]; } while (s === this['_last' + who] && ids.length > 1);
    this['_last' + who] = s;
    return s;
  }
  async act(a, t, s, hit, d, superEff) {
    const A = this.sprite(a), T = this.sprite(t);
    if (!A || !T) return;
    const enemy = a[0] === 'e';
    const color = '#' + typeColors(this.types[a])[0].getHexString();
    const who = enemy ? `${this.names[a]} (của ${this.npc.name})` : this.names[a];
    this.banner(SKILL_NAMES[s], hit ? viSub(s, who) : `${who} — trả lời sai, đánh hụt!`, hit ? color : '#8a96a8');
    const apply = once(() => {
      if (!d) return;
      const S = this.H[t]; S.hp = Math.max(0, S.hp - d);
      popText(T.worldTop(V()), '-' + d.toLocaleString('vi-VN'), superEff ? 'crit' : (t[0] === 'e' ? 'dmg' : 'hurt'));
      if (superEff) setTimeout(() => popText(T.worldTop(V()).add(V(0, 0.6, 0)), 'Khắc hệ!', 'tag'), 120);
      this.updateHP();
      if (S.hp <= 0) this.knockOut(t);
    });
    await playSkill(s, { attacker: A, target: T, type: this.types[a], missed: !hit, power: this.powers[a], onImpact: apply, mark: a === 'a' ? markOf(window.__t3d?.leadData) : null,
      tree: a === 'a' ? this.leadData?.tree : a === 'b' ? this.ally?.data?.tree : null, who: 'duo' + a });   // 10/12: chuỗi kế thừa chiêu cây
    if (hit) apply();
    await wait(0.25);
  }
  knockOut(r) {
    const p = this.sprite(r);
    if (r[0] === 'e') { tween(0.5, k => { p.squash.set(1 + 0.1 * k, 1 - 0.14 * k); p.setOpacity(1 - k * 0.5); }); popText(p.worldTop(V()), 'Gục rồi!', 'tag'); }
    else { tween(0.6, k => p.setOpacity(1 - k * 0.65)); popText(p.worldTop(V()), 'Kiệt sức!', 'miss'); }
  }
  end2() {
    if (!this.alive('e0') && !this.alive('e1')) { this._resolving = false; this.finish('win'); return true; }
    if (!this.alive('a') && !this.alive('b')) { this._resolving = false; this.finish('lose'); return true; }
    return false;
  }
  checkEnd() { return false; }

  async finish(kind) {
    if (this.ended) return;
    this.ended = true;
    this.clearMarkers();
    document.body.classList.add('bt-busy');
    if (kind === 'win') {
      addReward(this.reward.exp, this.reward.dv);
      this.extra = { exp: this.reward.exp, dv: this.reward.dv };
      [this.wild.p, this.e1].forEach(p => p && sparkBurst(p.worldCenter(V()), typeColors(this.types.e0), 40, 1));
      tween(0.6, k => { this.lead.body.position.y = Math.abs(Math.sin(k * Math.PI * 3)) * 0.5; });
      this.banner('CHIẾN THẮNG!', this.npc.lose || '', '#2fd07a');
      Sfx.win();
    } else if (kind === 'lose') {
      this.banner('THUA RỒI', 'Không sao — lần sau cố lên nhé!', '#ff6b5a');
      Sfx.lose();
    }
    await wait(0.9);
    const stat = `<div class="r-stat">✅ ${this.correct} đúng · ❌ ${this.wrong} sai · ${this.total} câu</div>`;
    const N = this.npc;
    const html = kind === 'win'
      ? `<div class="r-title win">CHIẾN THẮNG!</div><div class="r-lines"><div>Đã đánh bại <b>${esc(N.name)}</b>.</div>${N.winLine ? `<div>${N.winLine}</div>` : ''}</div><div class="r-gain">+${this.reward.exp} KN · +${this.reward.dv} DV</div>${stat}`
      : kind === 'lose'
        ? `<div class="r-title lose">THUA RỒI</div><div class="r-lines"><div>Không mất gì cả. Ôn lại từ rồi lần sau thắng nhé!</div></div>${stat}`
        : `<div class="r-title">ĐÃ BỎ CHẠY</div><div class="r-lines"><div>Không mất gì cả.</div></div>${stat}`;
    $('bt-result-body').innerHTML = html + `<button class="r-btn" id="bt-back">Về bản đồ</button>`;
    $('bt-result').classList.add('show');
    $('bt-back').onclick = () => this.close(kind);
  }

  close(kind) {
    const b = this.ally?.sprite, e1 = this.e1, e0 = this.wild.p;
    super.close(kind);
    [e1, e0].forEach(x => x && Core.scene.remove(x.group));
    if (b) Core.scene.remove(b.group);
    $('coop-bars')?.remove();
  }
}
