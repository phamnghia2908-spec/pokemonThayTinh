/**
 * 3d-coop.js — CÙNG NHÓM ĐÁNH QUÁI (nhóm 2 người). Luật chốt 28/11/2026:
 *
 *  - Một bạn bắt đầu trận (mọi loại: đánh bài, Trùm, quái hoang dã, cả đánh nhanh 1–2★). Bạn cùng nhóm đang ở gần
 *    (≤ 30 m) và đang rảnh nhận lời mời "Vào đánh cùng?" — 10 giây (đánh nhanh: 5 giây). Ở xa thì không được mời.
 *    Không ai vào → đánh một mình như cũ (đánh nhanh vẫn là đánh nhanh).
 *  - Số quái = số người: 2 Pokémon của 2 bạn đứng cạnh nhau, đối diện 2 con quái cùng loài, cùng cấp.
 *  - Mỗi lượt: 2 bạn TRẢ LỜI CÙNG LÚC (ai trên máy nấy). Ra chiêu thì LẦN LƯỢT từng bạn, rồi quái đánh trả
 *    cũng lần lượt từng con (không ra chiêu cùng lúc cho đỡ giật).
 *  - Mỗi bạn tự đánh "con của mình"; con của mình gục rồi thì đánh sang con còn lại.
 *  - Pokémon của 1 bạn kiệt sức → bạn đó đứng xem; cả 2 kiệt sức → thua. Hạ hết quái → thắng.
 *  - Thắng: mỗi bạn ném bóng bắt con quái của mình. Thưởng như đánh một mình (không thưởng thêm).
 *    Trận đánh bài: qua bài hay không tính theo tỉ lệ đúng của TỪNG bạn (cùng bài của người mở trận).
 *  - 1 bạn bỏ chạy / mất mạng: con quái của bạn đó bỏ chạy, bạn còn lại đánh tiếp.
 *
 *  Đồng bộ: máy người mở trận (CHỦ) giữ máu và tính sát thương; máy bạn vào sau (KHÁCH) gửi câu trả lời + chiêu,
 *  nhận lại "kịch bản" từng lượt rồi cả 2 máy diễn y hệt nhau. Server chỉ chuyển tiếp (w3:coop).
 */
import { THREE, Core } from './3d-core.js';
import { Battle, calcStats, viSub, once, SKILL_MULT } from './3d-battle.js';
import { playSkill, popText, SKILL_NAMES, SKILL_LIST, typeColors, tween, wait, glow, cpPower, calcCP, loadTypeSkills, skillTier } from './3d-skill.js';
import { PkmSprite } from './3d-sprites.js';
import { TIER_DMG } from './3d-data-skills.js';
import { ensureType, prepareTypes } from './3d-tree-battle.js';   // 10/12: cây chiêu mới
import { Sfx } from './3d-sound.js';
import { markOf } from './3d-mark.js';

const $ = id => document.getElementById(id);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rnd = (a, b) => a + Math.random() * (b - a);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const IMG = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;

export const COOP_RANGE = 30;        // m — bạn cùng nhóm trong tầm này mới được mời
const INV_SECS = 10, INV_SECS_QUICK = 5;
const ANS_WAIT = 75;                 // giây chờ bạn trả lời (có cả lúc bạn ấy xem bảng thưởng giữa trận)

const CSS = `
#coop-inv, #coop-wait { position: fixed; left: 50%; top: 84px; transform: translateX(-50%) translateY(-20px); z-index: 72; opacity: 0; pointer-events: none; transition: .25s;
  background: #13233d; color: #fff; border-radius: 18px; padding: 12px 14px; width: min(360px, 92vw); box-shadow: 0 10px 30px rgba(0,0,0,.45); border: 2px solid #ffcb05; font-family: system-ui, sans-serif; }
#coop-inv.show, #coop-wait.show { opacity: 1; transform: translateX(-50%); pointer-events: auto; }
#coop-inv .ci-top, #coop-wait .ci-top { display: flex; gap: 10px; align-items: center; }
#coop-inv img, #coop-wait img { width: 56px; height: 56px; image-rendering: pixelated; flex: none; background: rgba(255,255,255,.08); border-radius: 12px; }
#coop-inv b, #coop-wait b { font-size: 15px; display: block; } #coop-inv small, #coop-wait small { display: block; color: #b9c7dc; font-weight: 700; margin-top: 2px; font-size: 12px; }
#coop-inv .ci-row, #coop-wait .ci-row { display: flex; gap: 8px; margin-top: 10px; } #coop-inv .r-btn, #coop-wait .r-btn { flex: 1; height: 42px; padding: 0 8px; font-size: 14px; }
#coop-inv .ci-bar, #coop-wait .ci-bar { height: 4px; border-radius: 2px; background: #ffcb05; margin-top: 8px; transform-origin: left; }
#coop-bars { display: flex; flex-direction: column; gap: 3px; margin-top: 3px; padding-top: 4px; border-top: 1px dashed rgba(255,255,255,.18); }
#coop-bars .cb { display: flex; align-items: center; gap: 6px; font-size: 10.5px; font-weight: 800; color: #dfe8f5; }
#coop-bars .cb span { flex: 0 0 auto; max-width: 46%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#coop-bars .hp { flex: 1; height: 7px; } #coop-bars .cb.en .hp > div { background: linear-gradient(90deg, #e5483b, #ff8a5a); }
#coop-bars .cb.out { opacity: .45; }
`;

// ───────────────────────── Quản lý lời mời + hộp thư ─────────────────────────
export const Coop = {
  ctx: null, inbox: [], waiters: [], partnerKey: null,

  /** ctx = { Online, Party, S, toast, calcMine() → payload của mình, startGuest(setup, hostKey) } */
  init(ctx) {
    this.ctx = ctx;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    ctx.Online.on('coop', d => this.onMsg(d));
    ctx.Online.on('party', st2 => {
      // bạn cùng nhóm mất kết nối / rời nhóm giữa trận → coi như rời trận
      if (!this.partnerKey) return;
      const m = st2 && st2.members.find(x => x.key === this.partnerKey);
      if (!m || !m.on) this.push({ k: 'leave', fromKey: this.partnerKey, why: 'off' });
    });
  },

  /** Bạn cùng nhóm đủ điều kiện được mời: online ở thế giới 3D, ≤ 30 m, đang rảnh */
  partnerNear() {
    const { Party, Online, S } = this.ctx;
    if (!Party.inParty) return null;
    const m = Party.state.members.find(x => x.key !== Online.key && x.on);
    if (!m) return null;
    const p = Party.pos.get(m.key);
    if (!p || !p.w) return null;
    if (p.st && p.st !== 'idle') return null;
    if (Math.hypot(p.x - S.T.pos.x, p.z - S.T.pos.z) > COOP_RANGE) return null;
    return { ...m, x: p.x, z: p.z };
  },

  send(o) { this.ctx.Online.coop({ ...o, toKey: this.partnerKey }); },
  push(d) {
    this.inbox.push(d);
    this.waiters.slice().forEach(w => { const i = this.inbox.findIndex(w.pred); if (i >= 0) { const [m] = this.inbox.splice(i, 1); w.done(m); } });
  },
  /** Chờ 1 tin thoả pred (tối đa sec giây; hết giờ → null) */
  wait(pred, sec) {
    const i = this.inbox.findIndex(pred);
    if (i >= 0) return Promise.resolve(this.inbox.splice(i, 1)[0]);
    return new Promise(res => {
      const w = { pred, done: m => { clearTimeout(w.t); this.waiters = this.waiters.filter(x => x !== w); res(m); } };
      w.t = setTimeout(() => w.done(null), sec * 1000);
      this.waiters.push(w);
    });
  },
  reset() { this.inbox = []; this.waiters.forEach(w => w.done(null)); this.waiters = []; this.partnerKey = null; },

  onMsg(d) {
    if (!d || typeof d !== 'object') return;
    if (d.k === 'inv') return this.showInvite(d);
    if (this.partnerKey && d.fromKey !== this.partnerKey) return;
    this.push(d);
  },

  // ── CHỦ: mời bạn rồi chờ (hộp đếm ngược + nút "Đánh một mình") ──
  async offer(m, w, quick) {
    this.reset();
    this.partnerKey = m.key;
    const id = Date.now() % 1e9, secs = quick ? INV_SECS_QUICK : INV_SECS;
    const kindTxt = w.isBoss ? 'Trùm' : w.kind === 'lesson' ? `Bài ${w.node?.code || ''}` : `${'★'.repeat(w.stars || 1)} hoang dã`;
    const les = w.kind === 'lesson' && !w.isBoss;        // trận bài học: bạn chưa xong bài hôm nay vẫn vào được
    this.send({ k: 'inv', id, wid: w.p.id, ename: w.ename || '', kind: kindTxt, quick: !!quick, secs, les });
    let c = $('coop-wait');
    if (!c) { c = document.createElement('div'); c.id = 'coop-wait'; document.body.appendChild(c); }
    c.innerHTML = `<div class="ci-top"><img src="${IMG(w.p.id)}" alt=""><div><b>⚔️ Đang mời ${esc(m.name)} vào đánh cùng…</b><small>Còn <span id="cw-n">${secs}</span> giây · ${esc(kindTxt)}</small></div></div>
      <div class="ci-row"><button class="r-btn gray" id="cw-solo">Đánh một mình ngay</button></div><div class="ci-bar" id="cw-bar"></div>`;
    c.classList.add('show');
    $('cw-bar').animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: secs * 1000, fill: 'forwards' });
    let left = secs; const iv = setInterval(() => { left--; const n = $('cw-n'); if (n) n.textContent = Math.max(0, left); }, 1000);
    const solo = new Promise(r => { $('cw-solo').onclick = () => r({ k: 'solo' }); });
    const ans = this.wait(x => (x.k === 'acc' || x.k === 'dec') && x.id === id, secs + 0.5);
    const r = await Promise.race([ans, solo]);
    clearInterval(iv); c.classList.remove('show');
    if (r && r.k === 'acc') { this.ctx.toast(`🤝 ${m.name} vào đánh cùng!`); return { role: 'host', id, partner: r, key: m.key, name: m.name }; }
    this.send({ k: 'cancel', id });
    if (r && r.k === 'dec') this.ctx.toast(r.why === 'busy' ? `${m.name} đang bận — bạn đánh một mình nhé.` : r.why === 'lesson' ? `${m.name} chưa xong bài hôm nay nên chưa đánh cùng được — bạn đánh một mình nhé.` : `${m.name} chưa vào lúc này — bạn đánh một mình nhé.`);
    else if (!r) this.ctx.toast(`${m.name} chưa trả lời — bạn đánh một mình nhé.`);
    this.partnerKey = null;
    return null;
  },

  // ── KHÁCH: hộp lời mời ──
  showInvite(d) {
    const { S, Online, Party } = this.ctx;
    // đang hiện thẻ hỏi (Đánh không? / nhắc bài…) KHÔNG tính là bận — vào trận thì thẻ tự đóng
    const busy = S.battle || S.swapping || document.body.classList.contains('in-battle') || document.body.classList.contains('house-open');
    if (!Party.isMember(d.fromKey) || busy) { Online.coop({ k: 'dec', id: d.id, why: 'busy', toKey: d.fromKey }); return; }
    if (!d.les && this.ctx.locked && this.ctx.locked()) { Online.coop({ k: 'dec', id: d.id, why: 'lesson', toKey: d.fromKey }); this.ctx.toast(`${d.fromName} mời đánh cùng — bạn làm xong bài hôm nay trước đã nhé!`); return; }
    let c = $('coop-inv');
    if (!c) { c = document.createElement('div'); c.id = 'coop-inv'; document.body.appendChild(c); }
    clearTimeout(this._invT);
    const secs = Math.max(3, Math.min(12, d.secs || 10));
    c.innerHTML = `<div class="ci-top"><img src="${IMG(d.wid)}" alt=""><div><b>⚔️ ${esc(d.fromName)} đang đánh — vào đánh cùng?</b><small>${esc(d.kind)} · mỗi bạn 1 con, thắng thì ai cũng được ném bóng</small></div></div>
      <div class="ci-row"><button class="r-btn gray" id="ci-no">Để sau</button><button class="r-btn" id="ci-yes">Vào đánh!</button></div><div class="ci-bar" id="ci-bar"></div>`;
    c.classList.add('show');
    Sfx.synth?.tone({ type: 'square', f0: 660, f1: 990, dur: 0.12, vol: 0.07 });
    Sfx.synth?.tone({ type: 'square', f0: 990, f1: 1320, dur: 0.12, vol: 0.07, delay: 0.13 });
    $('ci-bar').animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: secs * 1000, fill: 'forwards' });
    const close = () => { c.classList.remove('show'); clearTimeout(this._invT); };
    this._invT = setTimeout(close, secs * 1000);
    $('ci-no').onclick = () => { close(); Online.coop({ k: 'dec', id: d.id, toKey: d.fromKey }); };
    $('ci-yes').onclick = async () => {
      close();
      if (S.battle) return;
      this.ctx.hideAsk && this.ctx.hideAsk();
      this.reset();
      this.partnerKey = d.fromKey;
      S.battle = { pending: true };                          // giữ chỗ: không bị quái khác vồ trong lúc chờ
      this.send({ k: 'acc', id: d.id, ...this.ctx.calcMine() });
      const setup = await this.wait(x => (x.k === 'setup' || x.k === 'cancel') && x.id === d.id, 12);
      if (S.battle && S.battle.pending) S.battle = null;
      if (!setup || setup.k === 'cancel') { this.ctx.toast('Trận đã bắt đầu mất rồi — lần sau nhanh tay hơn nhé!'); this.partnerKey = null; return; }
      this.ctx.startGuest(setup, d.fromName);
    };
  },
};

// ───────────────────────── Trận đánh cùng ─────────────────────────
/**
 * opts như Battle + coop = { role: 'host' | 'guest', id, partner (máy kia gửi: pkmId, name, pname, type, maxHp, cp, lv), key, name }
 *  CHỦ: wild = con quái của mình (con thật trên bản đồ). KHÁCH: opts.setup (từ chủ) → tự dựng sân y hệt.
 */
export class CoopBattle extends Battle {
  constructor(opts) {
    super(opts);
    this.co = opts.coop;
    this.host = this.co.role === 'host';
    this.me = this.host ? 'h' : 'g'; this.pr = this.host ? 'g' : 'h';
    this.myE = this.host ? 'e0' : 'e1'; this.prE = this.host ? 'e1' : 'e0';
    this.present = { h: true, g: true, e0: true, e1: true };
    this.r = 0;
  }

  // ── dựng sân ──
  stage() {
    const sideOf = d => V(-d.z, 0, d.x);
    const hAt = (x, z) => (this.world ? Math.max(this.world.heightAt(x, z), this.world.waterY ?? -1e9) : 0);
    if (this.host) {
      super.stage();
      // chỗ đứng của cặp thứ 2: lệch sang bên cạnh, chọn phía đứng được
      const w = this.wild;
      const SP = Math.max(2.6, 1.6 + w.p.width * 0.9);
      let s = sideOf(this.dir);
      const ok = v => !this.world || this.world.isWalkable(v.x, v.z);
      const tryS = sgn => ({ g: V().copy(this.leadHome).addScaledVector(s, SP * sgn), e: V().copy(w.pos).addScaledVector(s, SP * sgn), t: V().copy(this.trainerHome).addScaledVector(s, SP * sgn) });
      let pos = tryS(1);
      if (!ok(pos.g) || !ok(pos.e)) { const b = tryS(-1); if (ok(b.g) && ok(b.e)) { pos = b; s = s.multiplyScalar(-1); } }
      ['g', 'e', 't'].forEach(k => { pos[k].y = hAt(pos[k].x, pos[k].z); });
      this.G = { dir: this.dir.clone(), s: s.clone(), SP, h: this.leadHome.clone(), g: pos.g, e0: w.pos.clone(), e1: pos.e, th: this.trainerHome.clone(), tg: pos.t };
    } else {
      // KHÁCH: lấy nguyên toạ độ chủ gửi (đổi về toạ độ máy mình)
      const st = this.co.setup, L = this.co.toLocal;
      const P = a => { const [x, z] = L(a[0], a[1]); return V(x, hAt(x, z), z); };
      this.G = { dir: V(st.G.dir[0], 0, st.G.dir[1]), s: V(st.G.s[0], 0, st.G.s[1]), SP: st.G.SP, h: P(st.G.h), g: P(st.G.g), e0: P(st.G.e0), e1: P(st.G.e1), th: P(st.G.th), tg: P(st.G.tg) };
      const G = this.G, Lp = this.lead, tp = this.trainer.pos;
      this.dir = G.dir.clone();
      this.leadHome = G.g.clone(); this.trainerHome = G.tg.clone();
      this.wild.pos.copy(G.e1); this.wild.p.group.position.copy(G.e1);
      this.wildHome = G.e1.clone();
      this.baseYaw = Math.atan2(-this.dir.x, -this.dir.z);
      const L0 = Lp.group.position.clone(), T0 = tp.clone();
      tween(0.5, k => { Lp.group.position.lerpVectors(L0, this.leadHome, k); tp.lerpVectors(T0, this.trainerHome, k); });
      this._offTick = Core.onTick(dt => this.battleTick(dt));
      this.camMode = this.getCamMode ? this.getCamMode() : 'iso';
      this._onResize = () => this.layout();
      window.addEventListener('t3d-resize', this._onResize);
      Lp.setView('back', false); this.wild.p.setView('front', false);
    }
    const G = this.G;
    // tâm sân = giữa 4 con
    this.center = V().addVectors(G.h, G.e0).multiplyScalar(0.5).addScaledVector(G.s, G.SP * 0.5);
    this._areas = [{ x: this.center.x, z: this.center.z, r: G.SP + 6 }];
    [4, 9, 15].forEach((k, i) => { const b = V().copy(this.center).addScaledVector(G.dir, -k - 3); this._areas.push({ x: b.x, z: b.z, r: 4.5 + i }); });
    this.world?.clearAreas(this._areas);
  }

  /** Pokémon + quái của bạn kia (vẽ riêng trong trận) */
  async makePartnerSprites() {
    const G = this.G, P = this.co.partner;
    const prHome = this.host ? G.g : G.h, prEnemy = this.host ? G.e1 : G.e0;
    this.pl = new PkmSprite(P.pkmId || 25, {});
    this.pw = new PkmSprite(this.wild.p.id, { scale: this.wild.p.baseScale || 1 });
    this.pl.group.position.copy(prHome); this.pw.group.position.copy(prEnemy);
    Core.scene.add(this.pl.group); Core.scene.add(this.pw.group);
    this.plHome = prHome.clone(); this.pwHome = prEnemy.clone();
    await Promise.race([Promise.all([this.pl.load(95), this.pw.load(95)]), wait(4)]);
    await Promise.race([this.pl.ensureBack ? this.pl.ensureBack(-1) : 0, wait(1.5)]);
    this.pl.setView('back', false); this.pw.setView('front', false);
    glow(this.pl.worldCenter(V()), new THREE.Color('#ffffff'), 1.6, 0.35, { grow: 1.4 });
  }

  layout() {
    super.layout();
    const C = Core.CAM, G = this.G; if (!G) return;
    // 4 con trên sân → lùi camera, nhìn vào giữa 2 cặp
    C.focus.addScaledVector(G.s, (this.host ? 0.5 : -0.5) * G.SP);
    C.distGoal *= 1.22;
  }

  battleTick(dt) {
    super.battleTick(dt);
    if (this.ended || !this.pl || !this.pw) return;
    // cặp của bạn kia quay mặt giống cặp mình
    if (!this.pl._moveLock) this.pl.setView('back', this.lead.flip);   // 11/12: đang nghịch tự quay mặt → để yên
    if (!this.pw._moveLock) this.pw.setView('front', this.wild.p.flip);
  }
  /** 11/12: cặp của bạn kia cũng có hoạt động lúc chờ (3d-battle-life.js) */
  lifePairs() { return this.pl && this.pw && this.types ? [[this.pl, this.pw, this.types[this.pr], this.enemyType]] : []; }

  // ── giao diện: thêm 2 thanh máu nhỏ (bạn + quái của bạn) ──
  async setupUI() {
    await super.setupUI();
    const P = this.co.partner;
    if (!this.host) {
      // khách dùng đúng chỉ số chủ tính (cùng cấp, cùng máu quái)
      const st = this.co.setup;
      this.level = st.level; this.hits = st.hits; this.turnsToKO = st.turnsToKO;
      this.es = { maxHp: st.maxE, hp: st.maxE };
      $('bt-en-name').textContent = `${this.enemyName} · Lv ${this.level}`;
    }
    const myP = { hp: this.ms.maxHp, maxHp: this.ms.maxHp }, prP = { hp: P.maxHp, maxHp: P.maxHp };
    const myEn = this.es, prEn = { hp: this.es.maxHp, maxHp: this.es.maxHp };
    this.H = { [this.me]: myP, [this.pr]: prP, [this.myE]: myEn, [this.prE]: prEn };
    this.ms = myP;                                   // thanh máu "của mình" của Battle dùng chung đối tượng
    this.types = { [this.me]: this.meType, [this.pr]: P.type || 'normal', e0: this.enemyType, e1: this.enemyType };
    await ensureType(this.types[this.pr]).catch(() => {}); prepareTypes([this.types[this.pr]]).catch(() => {});   // 10/12: tên + hiệu ứng chiêu cây của bạn cùng nhóm
    this.powers = { [this.me]: this.mePower, [this.pr]: cpPower(P.cp || 1000), e0: this.enPower, e1: this.enPower };
    this.names = { [this.me]: this.meName, [this.pr]: P.pname || 'Pokémon', e0: this.enemyName, e1: this.enemyName };
    let bars = $('coop-bars');
    if (!bars) { bars = document.createElement('div'); bars.id = 'coop-bars'; $('bt-enemy').appendChild(bars); }
    bars.innerHTML = `<div class="cb" id="cb-p"><span>🤝 ${esc(this.co.name)} · ${esc(this.names[this.pr])}</span><div class="hp"><div id="cb-p-fill"></div></div></div>
      <div class="cb en" id="cb-e"><span>Quái của ${esc(this.co.name)}</span><div class="hp"><div id="cb-e-fill"></div></div></div>`;
    $('bt-en-lesson').textContent += ' · 🤝 đánh cùng';
    this.updateHP(true);
  }
  updateHP(instant) {
    super.updateHP(instant);
    if (!this.H) return;
    const f = (id, s) => { const el = $(id); if (el) { const pct = Math.max(0, s.hp / s.maxHp * 100); el.style.width = pct + '%'; el.classList.toggle('low', pct < 30); } };
    f('cb-p-fill', this.H[this.pr]); f('cb-e-fill', this.H[this.prE]);
    $('cb-p')?.classList.toggle('out', !this.present[this.pr]);
    $('cb-e')?.classList.toggle('out', !this.present[this.prE]);
  }

  // ── luồng trận ──
  async run() {
    document.body.classList.add('in-battle');
    await Promise.race([this.lead.ensureBack(-1), wait(2)]);
    this.stage();
    await this.makePartnerSprites();
    this.layout();
    await this.setupUI();
    this.layout();
    if (this.host) {
      const W = this.co.toWire, G = this.G;
      const w2 = v => W(v.x, v.z);
      Coop.send({
        k: 'setup', id: this.co.id,
        G: { dir: [G.dir.x, G.dir.z], s: [G.s.x, G.s.z], SP: G.SP, h: w2(G.h), g: w2(G.g), e0: w2(G.e0), e1: w2(G.e1), th: w2(G.th), tg: w2(G.tg) },
        wid: this.wild.p.id, escale: this.wild.p.baseScale || 1, stars: this.wild.stars || 1, rarity: this.wild.rarity || null,
        level: this.level, maxE: this.es.maxHp, hits: this.hits, turnsToKO: this.turnsToKO,
        isBoss: !!this.isBoss, isMini: !!this.isMini, miniHits: this.miniHits || 1, aggressive: !!this.aggressive,
        cls: this.classNum, nodeId: this.isMini ? null : this.node?.id,
        host: { pkmId: this.lead.id, pname: this.meName, type: this.meType, maxHp: this.ms.maxHp, cp: this.meCP },
      });
    }
    window.PkmTypeChart?.ensureLoaded?.().catch?.(() => {});
    if (window.PkmScore && !this.isMini) { window.PkmScore.reset(); window.PkmScore.resetMatchTotals(); }
    this.extra = { exp: 0, dv: 0 };
    const Q = window.QuizManager;
    if (!Q) { this.leave(); this.fail('Chưa tải được bộ câu hỏi (pkm_quiz.js).'); return this.done; }
    Q.currentLessonData = null;
    const ok = await Q.prepareData().catch(e => { console.error(e); return false; });
    if (!ok) { this.leave(); this.fail('Bài này chưa có từ vựng để hỏi.'); return this.done; }
    Q.loadLevel(); Q.initSkillPools();
    this.banner('CÙNG NHÓM ĐÁNH QUÁI!', `${this.enemyName} × 2 · mỗi bạn 1 con · cần ${this.hits} lượt đúng`, '#ffcb05');
    this.listenLeave();
    await wait(1.2);
    this.nextRound();
    return this.done;
  }

  /** Bạn kia rời trận (bỏ chạy / mất mạng / dừng ở mốc thưởng) */
  listenLeave() {
    const loop = async () => {
      while (!this.ended) {
        const m = await Coop.wait(x => x.k === 'leave', 3600);
        if (!m || this.ended) return;
        this.partnerLeft(m.why);
      }
    };
    loop();
  }
  partnerLeft(why) {
    if (!this.present[this.pr]) return;
    this.present[this.pr] = false; this.present[this.prE] = false;
    this._wakeAns && this._wakeAns();
    const pw = this.pw, pl = this.pl;
    popText(pw.worldTop(V()), 'Bỏ chạy!', 'miss');
    tween(0.6, k => { pw.setOpacity(1 - k); pl.setOpacity(1 - k * 0.8); });
    Coop.ctx.toast(!this.host ? `${this.co.name} đã rời trận — trận kết thúc.` : why === 'off' ? `${this.co.name} mất kết nối — con quái của bạn ấy bỏ chạy, bạn đánh tiếp nhé!` : `${this.co.name} đã rời trận — bạn đánh tiếp nhé!`);
    this.updateHP();
    if (!this.host) { this._teamEnd = true; this.finish('flee'); }   // chủ rời đi → khách không còn ai giữ máu
  }
  leave() { if (!this._left) { this._left = true; Coop.send({ k: 'leave', why: 'left' }); } }

  sprite(role) {
    if (role === this.me) return this.lead;
    if (role === this.pr) return this.pl;
    if (role === this.myE) return this.wild.p;
    return this.pw;
  }
  alive(role, sim) { return this.present[role] && (sim ? sim[role] : this.H[role].hp) > 0; }

  /** Hỏi câu của mình → chọn chiêu (nếu đúng) → { ok, skill } */
  askMine() {
    return new Promise(res => {
      document.body.classList.remove('bt-busy');
      this.setNext(`Trả lời đúng → <b style="color:#ffcb05">chọn chiêu</b> · 🤝 ${esc(this.co.name)} cũng đang trả lời`);
      window.QuizManager.ask(async ok => {
        document.body.classList.add('bt-busy');
        await this.settle();
        if (!this.isMini) window.PkmScore?.recordAnswer(ok);
        this.total++; if (ok) { this.correct++; this.streak = (this.streak || 0) + 1; } else { this.wrong++; this.streak = 0; }
        this.updateStats();
        let skill;
        if (ok) skill = await this.pickSkill();
        else skill = this.weakest();
        this.useSkill(skill); this.endRoundCooldown();
        res({ ok: !!ok, skill, tree: this.leadData?.tree || null });   // 10/12: + chiêu cây đã chọn (vẽ chuỗi kế thừa)
      });
    });
  }

  async nextRound() {
    if (this.ended) return;
    this.rollShared();
    this.r++;
    const r = this.r;
    let mine = null;
    if (this.alive(this.me)) mine = await this.askMine();
    else { document.body.classList.add('bt-busy'); this.setNext(`💤 Pokémon của bạn đã kiệt sức — cổ vũ ${esc(this.co.name)} nhé!`); $('quiz-word').innerHTML = `<div class="bt-wait">Đang xem ${esc(this.co.name)} đánh…</div>`; $('quiz-options').innerHTML = ''; }
    if (this.ended) return;
    let script;
    if (this.host) {
      let theirs = null;
      if (this.alive(this.pr)) {
        this.setNext(`⏳ Đang chờ ${esc(this.co.name)} trả lời…`);
        theirs = await Promise.race([Coop.wait(x => x.k === 'ans' && x.r === r, ANS_WAIT), new Promise(res => { this._wakeAns = () => res(null); })]);
        this._wakeAns = null;
        if (!theirs && this.present[this.pr]) this.partnerLeft('off');
      }
      if (this.ended) return;
      script = this.compute(mine, theirs);
      Coop.send({ k: 'round', r, steps: script.steps, end: script.end });
    } else {
      if (mine) Coop.send({ k: 'ans', r, ok: mine.ok, skill: mine.skill, tree: mine.tree });
      this.setNext(`⏳ Đang chờ ${esc(this.co.name)}…`);
      const m = await Coop.wait(x => x.k === 'round' && x.r === r, ANS_WAIT + 15);
      if (this.ended) return;
      if (!m) { this.partnerLeft('off'); return; }
      script = { steps: m.steps, end: m.end };
    }
    await this.playSteps(script.steps);
    this.clearMarkers();
    if (this.ended) return;
    if (script.end) { this._teamEnd = true; this.finish(script.end); return; }
    if (!this.isMini && window.PkmScore?.shouldCheckpoint(this.total) && this.alive(this.me)) { this.checkpoint(); return; }
    await wait(0.4);
    this.nextRound();
  }

  /** CHỦ tính "kịch bản" 1 lượt: 2 bạn lần lượt ra chiêu, rồi từng con quái đánh trả */
  compute(mine, theirs) {
    const sim = { h: this.H.h.hp, g: this.H.g.hp, e0: this.H.e0.hp, e1: this.H.e1.hp };
    const steps = [];
    const sup = (a, b) => (window.PkmTypeChart?.isSuperEffective?.(a, b) ? 1.1 : 1);
    for (const who of ['h', 'g']) {
      const ans = who === this.me ? mine : theirs;
      if (!ans || !this.alive(who, sim)) continue;
      const own = who === 'h' ? 'e0' : 'e1', other = own === 'e0' ? 'e1' : 'e0';
      const tgt = this.alive(own, sim) ? own : this.alive(other, sim) ? other : null;
      if (!tgt) break;
      const skill = SKILL_NAMES[ans.skill] ? ans.skill : 'tackle';
      const tb = sup(this.types[who], this.types[tgt]);
      const d = ans.ok ? Math.max(1, Math.ceil(this.H[tgt].maxHp / this.hits * (SKILL_MULT[skill] || 1) * (TIER_DMG[skillTier(skill)] || 1) * tb * rnd(0.98, 1.04))) : 0;
      sim[tgt] = Math.max(0, sim[tgt] - d);
      steps.push({ a: who, t: tgt, s: skill, hit: !!ans.ok, d, after: sim[tgt], sup: tb > 1, tree: ans.tree || null, seed: (Math.random() * 2147483647) >>> 0 });
    }
    const enIds = [...SKILL_LIST, ...(this.enTypeSkills || [])].map(k => k.id);
    for (const e of ['e0', 'e1']) {
      if (!this.alive(e, sim)) continue;
      const tg = ['h', 'g'].filter(p => this.alive(p, sim));
      if (!tg.length) break;
      const t = tg[Math.floor(Math.random() * tg.length)];
      let s; do { s = enIds[Math.floor(Math.random() * enIds.length)]; } while (s === this._lastEn && enIds.length > 1);
      this._lastEn = s;
      const tb = sup(this.enemyType, this.types[t]);
      const d = Math.max(1, Math.ceil(this.H[t].maxHp / this.turnsToKO * (SKILL_MULT[s] || 1) * (TIER_DMG[skillTier(s)] || 1) * tb * rnd(0.95, 1.05)));
      sim[t] = Math.max(0, sim[t] - d);
      steps.push({ a: e, t, s, hit: true, d, after: sim[t], sup: tb > 1, seed: (Math.random() * 2147483647) >>> 0 });
    }
    let end = null;
    const eLeft = ['e0', 'e1'].filter(e => this.alive(e, sim)), pLeft = ['h', 'g'].filter(p => this.alive(p, sim));
    if (!eLeft.length) end = 'win';
    else if (!pLeft.length) end = 'lose';
    else if (this.isMini && this.r >= this.hits + 3) end = 'miniflee';
    return { steps, end };
  }

  /** Cả 2 máy diễn y hệt kịch bản */
  async playSteps(steps) {
    for (const st of steps) {
      if (this.ended) return;
      const A = this.sprite(st.a), T = this.sprite(st.t);
      if (!A || !T) continue;
      const enemy = st.a[0] === 'e';
      const color = '#' + typeColors(this.types[st.a])[0].getHexString();
      const who = enemy ? (st.a === this.myE ? this.enemyName : `${this.enemyName} (của ${this.co.name})`) : st.a === this.me ? this.meName : `${this.names[this.pr]} · ${this.co.name}`;
      this.banner(SKILL_NAMES[st.s], st.hit ? viSub(st.s, who) : `${who} — trả lời sai, đánh hụt!`, st.hit ? color : '#8a96a8');
      const apply = once(() => {
        const S = this.H[st.t]; S.hp = st.after;
        if (st.d) {
          popText(T.worldTop(V()), '-' + st.d.toLocaleString('vi-VN'), st.sup ? 'crit' : (st.t === this.me ? 'hurt' : 'dmg'));
          if (st.sup) setTimeout(() => popText(T.worldTop(V()).add(V(0, 0.6, 0)), 'Khắc hệ!', 'tag'), 120);
        }
        this.updateHP();
        if (st.after <= 0) this.knockOut(st.t);
      });
      await playSkill(st.s, { attacker: A, target: T, type: this.types[st.a], missed: !st.hit, power: this.powers[st.a], onImpact: apply, mark: st.a === this.me ? markOf(window.__t3d?.leadData) : null,
        tree: st.tree, seed: st.seed, who: 'co' + (this.co?.id || '') + st.a });   // 10/12: 2 máy cùng hạt giống → cùng biến thể
      if (st.hit) apply();
      await wait(0.25);
    }
  }
  knockOut(role) {
    const p = this.sprite(role);
    if (role[0] === 'e') {
      // quái gục: khuỵu xuống, mờ nhẹ — vẫn ở lại để ném bóng
      tween(0.5, k => { p.squash.set(1 + 0.1 * k, 1 - 0.14 * k); p.setOpacity(1 - k * 0.35); });
      popText(p.worldTop(V()), 'Gục rồi!', 'tag');
    } else {
      tween(0.6, k => p.setOpacity(1 - k * 0.65));
      popText(p.worldTop(V()), 'Kiệt sức!', 'miss');
      if (role === this.me) Coop.ctx.toast(`Pokémon của bạn kiệt sức — ${this.co.name} đánh tiếp, cố lên!`);
    }
  }

  checkEnd() { return false; }                      // kết thúc do kịch bản quyết định

  async finish(kind) {
    if (this.ended) return;
    if (!this._teamEnd) this.leave();               // tự bỏ chạy / dừng ở mốc thưởng → báo bạn kia
    // mình đã kiệt sức nhưng cả nhóm thắng → vẫn thắng
    return super.finish(kind);
  }

  close(kind) {
    const pl = this.pl, pw = this.pw;
    super.close(kind);
    [pl, pw].forEach(x => x && Core.scene.remove(x.group));
    $('coop-bars')?.remove();
    Coop.reset();
  }
}
