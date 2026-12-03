/**
 * 3d-home.js — 🏠 NHÀ CỦA TÔI (03/12/2026). Mỗi học sinh 1 khu vườn riêng, đi lại được (giống Ngôi nhà Từ vựng).
 *
 *  • Vườn rau 6 ô: trồng (carrot / tomato / corn / pumpkin) → lớn theo GIỜ THẬT (2–6 giờ), tưới nước nhanh hơn 30% → thu hoạch.
 *  • Ao cá: mỗi ngày câu 3 lần (cá, đôi khi quả mọng).  • Chuồng: mỗi ngày nhặt 2 trứng gà, vắt 1 xô sữa bò.
 *  • Pokémon trong túi (tối đa 6) thả ra chơi: vuốt ve / cho ăn / ném bóng → điểm THÂN THIẾT (Hiền lành ×2).
 *    Thân thiết ≥ 100 → mỗi ngày con đó tặng 5 KN.
 *  • Việc nhà bằng tiếng Anh mỗi ngày (3 việc) → xong cả 3: +10 DV.  • Kho: bán rau, cá, trứng, sữa lấy DV.
 *  • Cả nhà kiếm TỐI ĐA 40 DV/ngày.  • CỨ 2 HOẠT ĐỘNG → 1 CÂU HỎI (như đánh quái); sai thì làm lại, đúng thì được thêm ⭐.
 *  • Thăm nhà bạn (bạn bè 👥): xem vườn + Pokémon của bạn, bấm 👍 Thích (1 lần/bạn/ngày). Không đụng được đồ của bạn.
 *  Lưu: t3d_home (đồng bộ Firebase). Lượt thích: Firestore pkm_home_likes/<nick>.
 */
import { THREE, Core, setFocusRect } from './3d-core.js';
import { tween, sparkBurst, glow } from './3d-skill.js';
import { Sfx } from './3d-sound.js';
import { speakEn } from './3d-ui-actions.js';
import { addReward } from './3d-battle.js';
import { Chibi } from './3d-char.js';
import { PkmSprite } from './3d-sprites.js';
import { natureOf } from './3d-nature.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const J = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const today = () => { const d = new Date(Date.now() + 7 * 3600e3); return d.toISOString().slice(0, 10); };
const ROOT_Y = 1600, HALF = 12, WALK = 3.2;
const KEY = 't3d_home';
export const HOME_RULES = { dvCap: 40, choreDV: 10, friendGift: 5, friendNeed: 100, fishPerDay: 3, quizEvery: 2 };
export const CROPS = {
  carrot:  { en: 'carrot', vi: 'cà rốt', h: 2, sell: 3, col: '#ff8a2a', icon: '🥕' },
  tomato:  { en: 'tomato', vi: 'cà chua', h: 3, sell: 4, col: '#ff3b30', icon: '🍅' },
  corn:    { en: 'corn', vi: 'ngô', h: 4, sell: 6, col: '#ffd60a', icon: '🌽' },
  pumpkin: { en: 'pumpkin', vi: 'bí ngô', h: 6, sell: 8, col: '#ff9500', icon: '🎃' },
};
const GOODS = { ...Object.fromEntries(Object.entries(CROPS).map(([k, v]) => [k, { vi: v.vi, icon: v.icon, sell: v.sell }])),
  fish: { vi: 'cá', icon: '🐟', sell: 4 }, berry: { vi: 'quả mọng', icon: '🫐', sell: 2 }, egg: { vi: 'trứng gà', icon: '🥚', sell: 2 }, milk: { vi: 'sữa', icon: '🥛', sell: 5 } };
const CHORES = [
  { k: 'water', n: 2, en: 'Water 2 plants.', vi: 'Tưới 2 cây.' }, { k: 'plant', n: 2, en: 'Plant 2 seeds.', vi: 'Gieo 2 hạt.' },
  { k: 'harvest', n: 1, en: 'Pick 1 vegetable.', vi: 'Thu hoạch 1 cây rau.' }, { k: 'fish', n: 1, en: 'Catch 1 fish.', vi: 'Câu 1 con cá.' },
  { k: 'eggs', n: 1, en: 'Collect the eggs.', vi: 'Nhặt trứng gà.' }, { k: 'milk', n: 1, en: 'Milk the cow.', vi: 'Vắt sữa bò.' },
  { k: 'pet', n: 2, en: 'Pet 2 Pokémon.', vi: 'Vuốt ve 2 Pokémon.' }, { k: 'feed', n: 1, en: 'Feed 1 Pokémon.', vi: 'Cho 1 Pokémon ăn.' },
  { k: 'play', n: 1, en: 'Play ball with a Pokémon.', vi: 'Chơi bóng với 1 Pokémon.' },
];
const IMG = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

function blank() { return { plots: [null, null, null, null, null, null], items: {}, friend: {}, likes: 0 }; }
function load() {
  const h = Object.assign(blank(), J(KEY, {}));
  const d = today();
  if (h.day !== d) {          // ngày mới
    const R = hash(d + (localStorage.getItem('trainerName') || ''));
    const pick = []; const pool = CHORES.slice();
    for (let i = 0; i < 3; i++) pick.push(pool.splice((R >> (i * 5)) % pool.length, 1)[0]);
    Object.assign(h, { day: d, dv: 0, acts: 0, cnt: {}, chores: pick.map(c => c.k), paid: false, fishN: 0, eggs: false, milk: false, pet: {}, play: {}, kn: false, likedBy: {} });
  }
  return h;
}

// ───────── dựng đồ vật đơn giản bằng khối ─────────
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
function box(w, h, d, c, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c)); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; }
function ball(r, c, x, y, z) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), M(c)); m.position.set(x, y, z); m.castShadow = true; return m; }
function house() {
  const g = new THREE.Group();
  g.add(box(5, 3, 4, '#f7e1c0', 0, 1.5, 0));
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.1, 2.2, 4), M('#d9534f')); roof.position.y = 4.1; roof.rotation.y = Math.PI / 4; roof.castShadow = true; g.add(roof);
  g.add(box(1.1, 1.9, 0.12, '#8b5a2b', 0, 0.95, 2.02), box(0.9, 0.8, 0.1, '#9fd8ff', -1.6, 1.8, 2.02), box(0.9, 0.8, 0.1, '#9fd8ff', 1.6, 1.8, 2.02));
  g.add(box(0.5, 1.4, 0.5, '#b0412e', 1.4, 4.2, -0.6));
  return g;
}
function chicken() {
  const g = new THREE.Group();
  g.add(ball(0.28, '#ffffff', 0, 0.38, 0), ball(0.16, '#ffffff', 0, 0.68, 0.18), box(0.08, 0.1, 0.14, '#ff3b30', 0, 0.86, 0.18), box(0.08, 0.06, 0.12, '#ffb300', 0, 0.66, 0.36));
  g.add(box(0.04, 0.24, 0.04, '#ffb300', -0.1, 0.12, 0), box(0.04, 0.24, 0.04, '#ffb300', 0.1, 0.12, 0));
  return g;
}
function cow() {
  const g = new THREE.Group();
  g.add(box(1.6, 0.9, 0.8, '#ffffff', 0, 1.0, 0), box(0.5, 0.5, 0.55, '#ffffff', 0.95, 1.25, 0), box(0.18, 0.18, 0.4, '#ffb6c1', 1.25, 1.12, 0));
  g.add(box(0.5, 0.5, 0.82, '#222', -0.3, 1.15, 0), box(0.35, 0.3, 0.82, '#222', 0.4, 0.85, 0));
  for (const [x, z] of [[-0.6, -0.28], [-0.6, 0.28], [0.6, -0.28], [0.6, 0.28]]) g.add(box(0.18, 0.6, 0.18, '#f0f0f0', x, 0.3, z));
  g.add(box(0.08, 0.2, 0.08, '#d9c27a', 0.95, 1.6, -0.2), box(0.08, 0.2, 0.08, '#d9c27a', 0.95, 1.6, 0.2));
  return g;
}
function plant(crop, k) {
  const g = new THREE.Group(), c = CROPS[crop];
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.5, 6), M('#3aa34a')); stem.position.y = 0.25; g.add(stem);
  for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), M('#4cc25a')); l.scale.set(1, 0.35, 0.6); l.position.set(Math.cos(i * 2.1) * 0.16, 0.42, Math.sin(i * 2.1) * 0.16); g.add(l); }
  if (k >= 1) {
    let f;
    if (crop === 'carrot') { f = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.4, 8), M(c.col)); f.rotation.x = Math.PI; f.position.y = 0.12; }
    else if (crop === 'corn') { f = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.42, 8), M(c.col)); f.position.y = 0.6; }
    else { f = ball(crop === 'pumpkin' ? 0.3 : 0.17, c.col, 0, crop === 'pumpkin' ? 0.28 : 0.55, 0.12); }
    g.add(f);
  }
  g.scale.setScalar((0.35 + 0.65 * Math.min(1, k)) * 1.6);
  return g;
}

const CSS = `
#hm-ui { position: fixed; inset: 0; z-index: 66; pointer-events: none; display: none; }
#hm-ui.show { display: block; } #hm-ui > * { pointer-events: auto; }
#hm-top { position: absolute; left: 0; right: 0; top: 0; padding: calc(10px + var(--sat, 0px)) 10px 6px; display: flex; gap: 6px; align-items: center; overflow-x: auto; scrollbar-width: none; }
#hm-top button { flex: none; height: 40px; padding: 0 12px; border-radius: 20px; background: rgba(16,32,58,.86); color: #fff; font-weight: 900; font-size: 13px; }
#hm-top .out { background: #ffcb05; color: #3a2a00; } #hm-top .cap { background: rgba(255,255,255,.9); color: #10203a; }
#hm-card { position: absolute; left: 50%; bottom: calc(14px + var(--sab, 0px)); transform: translateX(-50%); width: min(520px, calc(100% - 16px)); background: #fffdf5; color: #14233d;
  border-radius: 20px; padding: 12px; box-shadow: 0 10px 30px rgba(0,0,0,.35); display: none; max-height: calc(100% - 80px); overflow-y: auto; }
#hm-card.show { display: block; } #hm-card .t { display: flex; align-items: center; gap: 10px; } #hm-card .t b { flex: 1; font-size: 17px; font-weight: 900; }
#hm-card .t img { width: 56px; height: 56px; image-rendering: pixelated; } #hm-card .t .x { height: 34px; padding: 0 12px; border-radius: 17px; background: #eef1f7; font-weight: 900; }
#hm-card .en { font-size: 16px; font-weight: 900; color: #1d4ed8; } #hm-card .vi { font-size: 12px; font-weight: 800; color: #6b7891; }
#hm-card .acts { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
#hm-card .acts button { flex: 1 1 120px; min-height: 48px; border-radius: 14px; background: #4f7fd6; color: #fff; font-weight: 900; font-size: 14px; padding: 4px 8px; }
#hm-card .acts button.y { background: #ffcb05; color: #3a2a00; } #hm-card .acts button:disabled { opacity: .4; }
#hm-card .bar { height: 8px; border-radius: 4px; background: #e3e8f2; margin-top: 6px; overflow: hidden; } #hm-card .bar i { display: block; height: 100%; background: #ff5a8a; }
#hm-card table { width: 100%; border-collapse: collapse; margin-top: 6px; font-weight: 800; } #hm-card td { padding: 5px 4px; border-bottom: 1px solid #edf0f6; }
#hm-card td button { height: 34px; padding: 0 10px; border-radius: 12px; background: #3ddc84; color: #08321b; font-weight: 900; }
#hm-hint { position: absolute; left: 50%; bottom: calc(14px + var(--sab, 0px)); transform: translateX(-50%); pointer-events: none !important; font-size: 12px; font-weight: 800; color: #fff; background: rgba(16,32,58,.6); padding: 6px 12px; border-radius: 14px; white-space: nowrap; }
#hm-card.show ~ #hm-hint { display: none; }
body.home-quiz #hm-ui { display: none !important; }
body.home-quiz #bt-top .bt-en-hp, body.home-quiz #bt-flee, body.home-quiz #skill-picker { display: none !important; }
`;

export const Home = {
  /** ctx = { S, toast, flash, onExit(), friends(): [{key,name,cls}], myKey(): string } */
  init(ctx) {
    this.ctx = ctx; this.active = false; this.ray = new THREE.Raycaster();
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    this.ui = document.createElement('div'); this.ui.id = 'hm-ui';
    this.ui.innerHTML = `<div id="hm-top"></div><div id="hm-card"></div><div id="hm-hint">Chạm đất để đi · chạm đồ vật / Pokémon để chăm sóc · kéo để xoay</div>`;
    document.body.appendChild(this.ui);
    this._down = e => this.onDown(e); this._move = e => this.onMove(e); this._up = e => this.onUp(e);
  },
  get h() { return this._h || (this._h = load()); },
  save() { if (this.visit) return; localStorage.setItem(KEY, JSON.stringify(this.h)); try { window.savePkmProgressToFirebase?.(); } catch (e) { /* */ } },

  // ───────── vào / ra ─────────
  /** visit = { key, name, cls } để thăm nhà bạn (chỉ xem) */
  async enter(visit = null) {
    const { S } = this.ctx;
    if (this.active || S.battle) return;
    let data = null;
    if (visit) {
      data = await this.loadFriend(visit.key);
      if (!data) { this.ctx.toast('Chưa xem được nhà của bạn ấy (bạn ấy chưa mở nhà hoặc mất mạng).'); return; }
    }
    this._h = load(); this.busy = false;
    this.visit = visit; this.vdata = data;
    S.battle = { home: true }; S.T.target = null; this.active = true;
    this.ctx.flash && this.ctx.flash();
    this.hidden = []; for (const c of Core.scene.children) if (!c.isLight && c.visible) { this.hidden.push(c); c.visible = false; }
    this.savedFog = Core.scene.fog; Core.scene.fog = null; this.savedBg = Core.scene.background; Core.scene.background = new THREE.Color('#a8dcff');
    const C = Core.CAM;
    this.camSave = { t: C.target.clone(), f: C.focus.clone(), yaw: C.yaw, yg: C.yawGoal, p: C.pitch, pg: C.pitchGoal, d: C.dist, dg: C.distGoal, l: C.lookY, lg: C.lookYGoal, fov: Core.camera.fov };
    this.build();
    Core.canvas.addEventListener('pointerdown', this._down); Core.canvas.addEventListener('pointermove', this._move); Core.canvas.addEventListener('pointerup', this._up);
    document.body.classList.add('house-open');
    this.ui.classList.add('show');
    C.focus.set(0, ROOT_Y + 0.8, visit ? 0 : 3.5); C.target.copy(C.focus); C.yaw = C.yawGoal = 0; C.pitch = C.pitchGoal = THREE.MathUtils.degToRad(48);
    C.dist = C.distGoal = 15; C.lookY = C.lookYGoal = 0; setFocusRect({ x: 0, y: 0, w: Core.W, h: Core.H });
    this.renderTop();
    if (!visit) {
      this.friendGift();
      setTimeout(() => this.active && this.showChores(), 900);
      this.loadLikes();
    } else this.card(`<div class="t"><b>🏡 Nhà của ${esc(visit.name)}</b><button class="x" data-x>✕</button></div><div class="acts"><button class="y" data-like>👍 Thích nhà bạn ấy</button></div>`, c => {
      c.querySelector('[data-like]').onclick = () => this.like(visit);
    });
    Sfx.select && Sfx.select();
  },
  exit() {
    if (!this.active) return;
    const { S } = this.ctx;
    this.active = false;
    if (this._qres) {           // đang hỏi dở → huỷ câu hỏi
      const Q = window.QuizManager; try { Q.stopTimer && Q.stopTimer(); Q.callback = null; } catch (e) { /* */ }
      const ov = document.getElementById('quiz-overlay'); if (ov) ov.style.display = 'none';
      const r = this._qres; this._qres = null; this.quizClear(); r(false);
    }
    Core.canvas.removeEventListener('pointerdown', this._down); Core.canvas.removeEventListener('pointermove', this._move); Core.canvas.removeEventListener('pointerup', this._up);
    if (this.me) { this.root.remove(this.me.group); this.me = null; }
    this.mons.forEach(m => { this.root.remove(m.p.group); m.p.dispose && m.p.dispose(); }); this.mons = [];
    Core.scene.remove(this.root);
    this.root.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    this.root = null;
    this.hidden.forEach(c => { c.visible = true; }); this.hidden = [];
    Core.scene.fog = this.savedFog; Core.scene.background = this.savedBg;
    const C = Core.CAM, s = this.camSave;
    C.target.copy(s.t); C.focus.copy(s.f); C.yaw = s.yaw; C.yawGoal = s.yg; C.pitch = s.p; C.pitchGoal = s.pg; C.dist = s.d; C.distGoal = s.dg; C.lookY = s.l; C.lookYGoal = s.lg;
    Core.camera.fov = s.fov; Core.camera.updateProjectionMatrix(); setFocusRect(null);
    document.body.classList.remove('house-open'); this.ui.classList.remove('show'); this.closeCard();
    S.battle = null; this.visit = null;
    this.ctx.flash && this.ctx.flash(); this.ctx.onExit && this.ctx.onExit();
  },

  // ───────── dựng khu vườn ─────────
  build() {
    const { S } = this.ctx;
    const R = this.root = new THREE.Group(); R.position.set(0, ROOT_Y, 0); Core.scene.add(R);
    R.add(new THREE.HemisphereLight('#ffffff', '#6fae5a', 1.1));
    const sun = new THREE.DirectionalLight('#fff6e0', 1.6); sun.position.set(8, 14, 6); R.add(sun);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(HALF + 4, 48), M('#7bc96f')); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; R.add(ground);
    const path = new THREE.Mesh(new THREE.PlaneGeometry(2, 9), M('#e6cf9a')); path.rotation.x = -Math.PI / 2; path.position.set(0, 0.01, 6.5); R.add(path);
    for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; R.add(box(0.18, 0.9, 0.18, '#a0703c', Math.cos(a) * HALF, 0.45, Math.sin(a) * HALF)); }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(HALF, 0.06, 4, 80), M('#a0703c')); ring.rotation.x = Math.PI / 2; ring.position.y = 0.7; R.add(ring);
    for (let i = 0; i < 10; i++) { const a = i * 0.63 + 0.3, r = HALF - 1.6; const t = new THREE.Group(); t.add(box(0.3, 1.4, 0.3, '#8b5a2b', 0, 0.7, 0)); t.add(ball(0.9, '#3fae4a', 0, 1.9, 0)); t.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); if (Math.sin(a) < -0.55 && Math.abs(Math.cos(a) * r) > 3.5) R.add(t); }
    this.things = [];
    const add = (obj, kind, extra = {}) => { const th = { obj, kind, ...extra }; obj.traverse(o => { if (o.isMesh) o.userData.th = th; }); obj.userData.th = th; R.add(obj); this.things.push(th); return th; };
    const hs = house(); hs.position.set(0, 0, -7.5); add(hs, 'house');
    const chest = box(1, 0.7, 0.7, '#c98a3a', 3.2, 0.35, -5.2); chest.add(box(1.04, 0.12, 0.74, '#f2c14e', 0, 0.3, 0)); add(chest, 'store');
    const board = new THREE.Group(); board.add(box(0.12, 1.4, 0.12, '#8b5a2b', 0, 0.7, 0), box(1.3, 0.9, 0.08, '#f5e6c8', 0, 1.45, 0)); board.position.set(2.2, 0, 8.2); add(board, 'board');
    // vườn rau
    const D = this.visit ? (this.vdata.home || blank()) : this.h;
    this.plots = [];
    for (let i = 0; i < 6; i++) {
      const x = -6.4 + (i % 3) * 1.8, z = -2.2 + Math.floor(i / 3) * 1.9;
      const soil = box(1.5, 0.22, 1.5, '#7a4b2a', x, 0.11, z);
      const th = add(soil, 'plot', { i, x, z });
      this.plots.push(th); this.drawPlot(th, D.plots[i]);
    }
    // ao cá
    const pond = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.08, 36), M('#3fa4ff', { roughness: 0.2, metalness: 0.1 })); pond.position.set(6, 0.04, -0.6);
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; pond.add(ball(0.32, '#9aa3ad', Math.cos(a) * 2.7, 0, Math.sin(a) * 2.7)); }
    add(pond, 'pond');
    // chuồng: gà + bò
    const coop = new THREE.Group(); coop.add(box(1.8, 1.3, 1.4, '#e0a96d', 0, 0.65, 0)); const cr = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.9, 4), M('#b5523b')); cr.position.y = 1.75; cr.rotation.y = Math.PI / 4; coop.add(cr);
    coop.position.set(-6.4, 0, -6.6); add(coop, 'coop');
    this.chickens = [0, 1].map(k => { const c = chicken(); c.position.set(-5 + k * 0.8, 0, -4.8); add(c, 'coop'); return c; });
    const cw = cow(); cw.position.set(-6.8, 0, 4.2); cw.rotation.y = -0.5; add(cw, 'cow'); this.cowObj = cw;
    // nhân vật + Pokémon
    if (!this.visit) { this.me = new Chibi(S.char ? S.char.look : null, { shadow: false }); this.me.group.position.set(0, 0, 7); this.me.group.rotation.y = Math.PI; R.add(this.me.group); }
    this.mons = [];
    let list = [];
    if (this.visit) list = (this.vdata.inv || []).slice(0, 6);
    else { const inv = J('pkm_inventory', []); list = [...inv.filter(p => p.inTeam), ...inv.filter(p => !p.inTeam)].slice(0, 6); }
    list.forEach((pk, k) => {
      const p = new PkmSprite(pk.id, {}); const a = k / Math.max(1, list.length) * Math.PI * 2;
      p.group.position.set(Math.cos(a) * 2.5, 0, 2 + Math.sin(a) * 2); R.add(p.group);
      p.load(30).then(() => { const s = Math.min(1.4, 1.2 / Math.max(0.3, p.height || 1)); p.group.scale.setScalar(s); p.setSharp && p.setSharp(true); }).catch(() => {});
      const m = { pk, p, home: p.group.position.clone(), goal: null, wait: Math.random() * 3 };
      p.group.traverse(o => { o.userData.th = { kind: 'mon', m }; });
      this.mons.push(m);
    });
  },
  drawPlot(th, pl) {
    if (th.plantObj) { th.obj.remove(th.plantObj); th.plantObj = null; }
    th.obj.material.color.set(pl && pl.w ? '#5a341c' : '#7a4b2a');
    if (!pl) return;
    const k = this.growth(pl);
    const g = plant(pl.c, k); g.position.y = 0.11; th.obj.add(g); th.plantObj = g; th.k = k;
  },
  growth(pl) { if (!pl) return 0; const dur = CROPS[pl.c].h * 3600e3 * (pl.w ? 0.7 : 1); return Math.min(1, (Date.now() - pl.t) / dur); },
  leftTxt(pl) { const dur = CROPS[pl.c].h * 3600e3 * (pl.w ? 0.7 : 1), ms = Math.max(0, pl.t + dur - Date.now()); const h = Math.floor(ms / 3600e3), m = Math.ceil(ms % 3600e3 / 60e3); return h ? `${h} giờ ${m} phút` : `${m} phút`; },

  // ───────── giao diện ─────────
  renderTop() {
    const t = this.ui.querySelector('#hm-top'), h = this.h;
    if (this.visit) { t.innerHTML = `<button class="out" data-o>← Về</button><button class="cap">🏡 Nhà của ${esc(this.visit.name)}</button>`; t.querySelector('[data-o]').onclick = () => this.exit(); return; }
    const done = h.chores.filter(k => this.choreDone(k)).length;
    t.innerHTML = `<button class="out" data-o>← Ra ngoài</button><button data-c>📋 Việc nhà ${done}/3${h.paid ? ' ✅' : ''}</button><button data-s>🧺 Kho</button>
      <button data-v>👥 Thăm nhà bạn</button><button class="cap">💰 ${h.dv}/${HOME_RULES.dvCap} DV hôm nay</button><button class="cap">👍 ${h.likes || 0}</button>`;
    t.querySelector('[data-o]').onclick = () => this.exit();
    t.querySelector('[data-c]').onclick = () => this.showChores();
    t.querySelector('[data-s]').onclick = () => this.showStore();
    t.querySelector('[data-v]').onclick = () => this.showVisit();
  },
  card(html, bind) {
    const c = this.ui.querySelector('#hm-card'); c.innerHTML = html; c.classList.add('show');
    const x = c.querySelector('[data-x]'); if (x) x.onclick = () => this.closeCard();
    bind && bind(c);
  },
  closeCard() { this.ui.querySelector('#hm-card').classList.remove('show'); },
  choreDone(k) { const c = CHORES.find(o => o.k === k); return (this.h.cnt[k] || 0) >= (c ? c.n : 1); },
  showChores() {
    const h = this.h;
    this.card(`<div class="t"><b>📋 Việc nhà hôm nay</b><button class="x" data-x>✕</button></div>
      ${h.chores.map(k => { const c = CHORES.find(o => o.k === k), ok = this.choreDone(k); return `<div style="margin-top:6px">${ok ? '✅' : '▫️'} <span class="en">${c.en}</span> <span class="vi">${c.vi} (${Math.min(h.cnt[k] || 0, c.n)}/${c.n})</span></div>`; }).join('')}
      <div class="vi" style="margin-top:6px">Xong cả 3 việc: +${HOME_RULES.choreDV} DV · Cả nhà tối đa ${HOME_RULES.dvCap} DV/ngày · Cứ ${HOME_RULES.quizEvery} việc có 1 câu hỏi</div>
      <div class="acts"><button data-say>🔊 Nghe</button></div>`, c => { c.querySelector('[data-say]').onclick = () => speakEn(h.chores.map(k => CHORES.find(o => o.k === k).en).join(' ')); });
  },
  showStore() {
    const h = this.h, rows = Object.entries(GOODS).filter(([k]) => (h.items[k] || 0) > 0);
    this.card(`<div class="t"><b>🧺 Kho của bạn</b><button class="x" data-x>✕</button></div>
      ${rows.length ? `<table>${rows.map(([k, g]) => `<tr><td>${g.icon} ${g.vi} ×${h.items[k]}</td><td>${g.sell} DV/cái</td><td><button data-sell="${k}">Bán 1</button></td></tr>`).join('')}</table>` : '<div class="vi" style="margin-top:8px">Kho trống — trồng rau, câu cá, nhặt trứng nhé!</div>'}
      <div class="vi" style="margin-top:6px">Hôm nay đã kiếm ${h.dv}/${HOME_RULES.dvCap} DV</div>`, c => {
      c.querySelectorAll('[data-sell]').forEach(b => b.onclick = () => this.sell(b.dataset.sell));
    });
  },
  earn(dv) {   // trả về số DV thật sự nhận (theo trần 40/ngày)
    const h = this.h, got = Math.max(0, Math.min(dv, HOME_RULES.dvCap - h.dv));
    if (got) { h.dv += got; addReward(0, got); }
    return got;
  },
  sell(k) {
    const h = this.h; if (!(h.items[k] > 0)) return;
    if (h.dv >= HOME_RULES.dvCap) { this.ctx.toast(`Hôm nay nhà bạn đã kiếm đủ ${HOME_RULES.dvCap} DV rồi — mai bán tiếp nhé!`); return; }
    h.items[k]--; const got = this.earn(GOODS[k].sell);
    this.ctx.toast(`💰 Bán 1 ${GOODS[k].vi}: +${got} DV`); Sfx.coin ? Sfx.coin() : Sfx.select && Sfx.select();
    this.save(); this.renderTop(); this.showStore();
  },
  showVisit() {
    const L = (this.ctx.friends && this.ctx.friends()) || [];
    this.card(`<div class="t"><b>👥 Thăm nhà bạn</b><button class="x" data-x>✕</button></div>
      ${L.length ? `<div class="acts">${L.slice(0, 30).map(f => `<button data-f="${esc(f.key)}">🏡 ${esc(f.name)}<br><small>Lớp ${esc(f.cls)}</small></button>`).join('')}</div>` : '<div class="vi" style="margin-top:8px">Bạn chưa có bạn bè. Kết bạn trong 👥 Bạn bè rồi quay lại nhé!</div>'}`, c => {
      c.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { const f = L.find(x => x.key === b.dataset.f); this.exit(); setTimeout(() => this.enter(f), 400); });
    });
  },

  // ───────── hành động (cứ 2 việc → 1 câu hỏi) ─────────
  async act(kind, fn) {
    if (this.visit) { this.ctx.toast('Đây là nhà của bạn — chỉ xem và bấm 👍 thôi nhé!'); return; }
    const h = this.h;
    if (this.busy) return;
    let star = false;
    if ((h.acts + 1) % HOME_RULES.quizEvery === 0) {
      this.busy = true;
      const ok = await this.quiz().finally(() => { this.busy = false; });
      if (!this.active) return;
      if (ok === null) { /* chưa có câu hỏi → bỏ qua */ }
      else if (!ok) { this.ctx.toast('❌ Chưa đúng — trả lời đúng mới làm được việc này. Thử lại nhé!'); return; }
      else star = true;
    }
    h.acts++;
    const r = fn(star);
    if (r === false) { h.acts--; return; }
    h.cnt[kind] = (h.cnt[kind] || 0) + 1;
    if (!h.paid && h.chores.every(k => this.choreDone(k))) { h.paid = true; const g = this.earn(HOME_RULES.choreDV); setTimeout(() => this.ctx.toast(`🎉 Xong việc nhà hôm nay! +${g} DV`), 900); speakEn('Well done! All chores are done!'); }
    this.save(); this.renderTop();
  },
  /** câu hỏi như khi đánh quái (pkm_quiz.js) → true / false / null (không hỏi được) */
  async quiz() {
    const Q = window.QuizManager; if (!Q) return this.quizLocal();
    if (!this.qReady) {
      try { this.ctx.prepQuiz && this.ctx.prepQuiz(); } catch (e) { /* */ }
      Q.currentLessonData = null; const ok = await Q.prepareData().catch(() => false);
      if (!ok) return this.quizLocal();
      Q.loadLevel(); Q.initSkillPools(); this.qReady = true;
    }
    const $ = id => document.getElementById(id);
    this.closeCard();
    document.body.classList.add('in-battle', 'quick-fight', 'home-quiz');
    if ($('bt-en-name')) $('bt-en-name').textContent = '🏡 Câu hỏi nhà vườn';
    if ($('bt-en-lesson')) $('bt-en-lesson').textContent = 'Trả lời đúng để làm tiếp (+⭐ thưởng thêm)';
    if ($('bt-result')) $('bt-result').classList.remove('show');
    const qb = $('qf-box'); if (qb) qb.style.display = 'none';
    $('quiz-overlay') && ($('quiz-overlay').style.display = '');
    const ok = await new Promise(r => { this._qres = r; Q.ask(r); });
    this._qres = null;
    await new Promise(r => setTimeout(r, 700));
    this.quizClear();
    return !!ok;
  },
  quizClear() {
    const $ = id => document.getElementById(id);
    document.body.classList.remove('in-battle', 'quick-fight', 'home-quiz', 'bt-busy');
    if ($('quiz-word')) $('quiz-word').innerHTML = ''; if ($('quiz-options')) $('quiz-options').innerHTML = '';
  },
  /** dự phòng khi chưa tải được bộ câu hỏi bài học: hỏi từ vựng trong vườn */
  quizLocal() {
    const W = [['carrot', 'cà rốt'], ['tomato', 'cà chua'], ['corn', 'ngô'], ['pumpkin', 'bí ngô'], ['fish', 'con cá'], ['egg', 'quả trứng'], ['milk', 'sữa'],
      ['chicken', 'con gà'], ['cow', 'con bò'], ['water', 'nước'], ['house', 'ngôi nhà'], ['tree', 'cái cây'], ['flower', 'bông hoa'], ['ball', 'quả bóng']];
    const sh = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
    const [ans, ...rest] = sh(W), opts = sh([ans, ...rest.slice(0, 3)]), en2vi = Math.random() < 0.5;
    return new Promise(res0 => {
      const res = v => { this._qres = null; res0(v); }; this._qres = res;
      this.card(`<div class="t"><b>❓ Câu hỏi nhà vườn</b></div><div class="en">${en2vi ? `"${ans[0]}" nghĩa là gì?` : `"${ans[1]}" tiếng Anh là gì?`}</div>
        <div class="acts">${opts.map((o, i) => `<button data-i="${i}">${en2vi ? o[1] : o[0]}</button>`).join('')}</div>`, c => {
        if (en2vi) speakEn(ans[0]);
        c.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
          const ok = opts[+b.dataset.i] === ans; b.style.background = ok ? '#3ddc84' : '#ff5a5a';
          if (!ok) c.querySelectorAll('[data-i]').forEach(x => { if (opts[+x.dataset.i] === ans) x.style.background = '#3ddc84'; });
          speakEn(ans[0]); setTimeout(() => { this.closeCard(); res(ok); }, 900);
        });
      });
    });
  },
  fx(pos, col = '#ffe066') { const p = this.root.localToWorld(pos.clone()); sparkBurst(p, [new THREE.Color(col), new THREE.Color('#ffffff')], 24, 0.6); glow(p, new THREE.Color(col), 0.8, 0.35, { grow: 1.5 }); },
  get_(k, n = 1) { this.h.items[k] = (this.h.items[k] || 0) + n; },

  openPlot(th) {
    const pl = this.visit ? (this.vdata.home?.plots || [])[th.i] : this.h.plots[th.i];
    if (!pl) {
      this.card(`<div class="t"><b>🌱 Ô đất trống</b><button class="x" data-x>✕</button></div><div class="en">What do you want to plant?</div><div class="vi">Bạn muốn trồng gì?</div>
        <div class="acts">${Object.entries(CROPS).map(([k, c]) => `<button data-c="${k}">${c.icon} ${c.en}<br><small>${c.h} giờ · ${c.sell} DV</small></button>`).join('')}</div>`, c => {
        c.querySelectorAll('[data-c]').forEach(b => b.onclick = () => this.act('plant', star => {
          this.h.plots[th.i] = { c: b.dataset.c, t: Date.now(), w: false, s: star };
          this.drawPlot(th, this.h.plots[th.i]); this.fx(V(th.x, 0.4, th.z), '#8fd06a'); speakEn(`I plant a ${CROPS[b.dataset.c].en}.`);
          this.ctx.toast(`🌱 Đã gieo ${CROPS[b.dataset.c].vi}${star ? ' ⭐ (thu hoạch được thêm 1)' : ''}`); this.closeCard();
        }));
      });
      return;
    }
    const c = CROPS[pl.c], k = this.growth(pl);
    this.card(`<div class="t"><b>${c.icon} ${c.en} · ${c.vi}</b><button class="x" data-x>✕</button></div>
      <div class="vi">${k >= 1 ? 'Đã chín — thu hoạch được rồi!' : `Còn ${this.leftTxt(pl)} nữa${pl.w ? ' (đã tưới 💧)' : ''}`}</div><div class="bar"><i style="width:${Math.round(k * 100)}%;background:#3ddc84"></i></div>
      ${this.visit ? '' : `<div class="acts"><button data-w ${pl.w || k >= 1 ? 'disabled' : ''}>💧 Water · Tưới nước</button><button class="y" data-h ${k >= 1 ? '' : 'disabled'}>🧺 Pick · Thu hoạch</button></div>`}`, cc => {
      cc.querySelector('[data-w]')?.addEventListener('click', () => this.act('water', () => { pl.w = true; this.drawPlot(th, pl); this.fx(V(th.x, 0.4, th.z), '#7fdcff'); speakEn(`I water the ${c.en}.`); this.ctx.toast('💧 Tưới xong — cây lớn nhanh hơn!'); this.openPlot(th); }));
      cc.querySelector('[data-h]')?.addEventListener('click', () => this.act('harvest', star => {
        const n = 1 + (pl.s ? 1 : 0) + (star ? 1 : 0); this.get_(pl.c, n); this.h.plots[th.i] = null; this.drawPlot(th, null);
        this.fx(V(th.x, 0.5, th.z), c.col); speakEn(`${n} ${c.en}${n > 1 ? 's' : ''}!`); this.ctx.toast(`🧺 Thu hoạch ${n} ${c.vi} — vào Kho`); this.closeCard();
      }));
    });
  },
  openPond() {
    const h = this.h, left = HOME_RULES.fishPerDay - h.fishN;
    this.card(`<div class="t"><b>🎣 Ao cá</b><button class="x" data-x>✕</button></div><div class="en">Let's go fishing!</div><div class="vi">Hôm nay còn ${left}/${HOME_RULES.fishPerDay} lần câu</div>
      ${this.visit ? '' : `<div class="acts"><button class="y" data-f ${left > 0 ? '' : 'disabled'}>🎣 Câu cá</button></div>`}`, c => {
      c.querySelector('[data-f]')?.addEventListener('click', () => this.act('fish', star => {
        if (h.fishN >= HOME_RULES.fishPerDay) return false;
        h.fishN++; const berry = Math.random() < 0.25, k = berry ? 'berry' : 'fish', n = 1 + (star ? 1 : 0);
        this.get_(k, n); this.fx(V(6, 0.3, -0.6), '#7fdcff'); speakEn(berry ? 'A berry!' : 'I caught a fish!');
        this.ctx.toast(berry ? `🫐 Vớt được ${n} quả mọng!` : `🐟 Câu được ${n} con cá!`); this.openPond();
      }));
    });
  },
  openCoop() {
    const h = this.h;
    this.card(`<div class="t"><b>🐔 Chuồng gà</b><button class="x" data-x>✕</button></div><div class="en">The chickens lay eggs every day.</div><div class="vi">Gà đẻ trứng mỗi ngày.</div>
      ${this.visit ? '' : `<div class="acts"><button class="y" data-e ${h.eggs ? 'disabled' : ''}>🥚 Collect the eggs · Nhặt trứng</button></div>`}`, c => {
      c.querySelector('[data-e]')?.addEventListener('click', () => this.act('eggs', star => { h.eggs = true; this.get_('egg', 2 + (star ? 1 : 0)); this.fx(V(-4.6, 0.5, -4.8)); speakEn('Two eggs!'); this.ctx.toast('🥚 Nhặt được trứng gà — vào Kho'); this.closeCard(); }));
    });
  },
  openCow() {
    const h = this.h;
    this.card(`<div class="t"><b>🐄 Cô bò sữa</b><button class="x" data-x>✕</button></div><div class="en">The cow gives us milk.</div><div class="vi">Bò cho chúng ta sữa.</div>
      ${this.visit ? '' : `<div class="acts"><button class="y" data-m ${h.milk ? 'disabled' : ''}>🥛 Milk the cow · Vắt sữa</button></div>`}`, c => {
      c.querySelector('[data-m]')?.addEventListener('click', () => this.act('milk', star => { h.milk = true; this.get_('milk', 1 + (star ? 1 : 0)); this.fx(V(-6.8, 1, 4.2), '#ffffff'); speakEn('Fresh milk!'); this.ctx.toast('🥛 Vắt được sữa — vào Kho'); this.closeCard(); }));
    });
  },
  openMon(m) {
    const h = this.h, pk = m.pk, uid = pk.uid || String(pk.id);
    const f = this.visit ? 0 : (h.friend[uid] || 0), mult = natureOf(pk) === 'gentle' ? 2 : 1;
    const foods = Object.keys(GOODS).filter(k => (h.items[k] || 0) > 0);
    this.card(`<div class="t"><img src="${IMG(pk.id)}" alt=""><b>${esc(pk.name)}${mult > 1 ? ' 🌿' : ''}</b><button class="x" data-x>✕</button></div>
      ${this.visit ? '' : `<div class="vi">Thân thiết ${Math.min(f, HOME_RULES.friendNeed)}/${HOME_RULES.friendNeed}${f >= HOME_RULES.friendNeed ? ' 💖 — mỗi ngày tặng bạn 5 KN' : ''}</div><div class="bar"><i style="width:${Math.min(100, f)}%"></i></div>
      <div class="acts"><button data-p ${(h.pet[uid] || 0) >= 3 ? 'disabled' : ''}>🤚 Pet · Vuốt ve</button><button data-b ${h.play[uid] ? 'disabled' : ''}>⚽ Play ball · Chơi bóng</button>
      ${foods.slice(0, 4).map(k => `<button class="y" data-food="${k}">${GOODS[k].icon} Feed · Cho ăn ${GOODS[k].vi}</button>`).join('')}</div>`}`, c => {
      const gain = (n, star) => { h.friend[uid] = Math.min(999, (h.friend[uid] || 0) + n * mult + (star ? 3 : 0)); };
      c.querySelector('[data-p]')?.addEventListener('click', () => this.act('pet', star => { h.pet[uid] = (h.pet[uid] || 0) + 1; gain(3, star); this.hop(m); speakEn(`Good ${pk.name}!`); this.openMon(m); }));
      c.querySelector('[data-b]')?.addEventListener('click', () => this.act('play', star => { h.play[uid] = 1; gain(5, star); this.hop(m, 3); speakEn('Catch the ball!'); this.openMon(m); }));
      c.querySelectorAll('[data-food]').forEach(b => b.onclick = () => this.act('feed', star => { const k = b.dataset.food; if (!(h.items[k] > 0)) return false; h.items[k]--; gain(10, star); this.hop(m, 2); speakEn(`Yummy ${GOODS[k].vi === 'cá' ? 'fish' : k}!`); this.openMon(m); }));
    });
  },
  hop(m, n = 1) { const p = m.p; for (let i = 0; i < n; i++) setTimeout(() => tween(0.35, k => { p.body.position.y = Math.sin(k * Math.PI) * 0.5; }), i * 380); this.fx(p.group.position.clone().add(V(0, 1.1, 0)), '#ff7ac0'); },
  /** Pokémon thân thiết ≥ 100 → mỗi ngày tặng 5 KN (1 lần/ngày khi về nhà) */
  friendGift() {
    const h = this.h; if (h.kn) return;
    const n = this.mons.filter(m => (h.friend[m.pk.uid || String(m.pk.id)] || 0) >= HOME_RULES.friendNeed).length;
    if (!n) return;
    h.kn = true; addReward(n * HOME_RULES.friendGift, 0); this.save();
    setTimeout(() => this.ctx.toast(`💖 ${n} Pokémon thân thiết tặng bạn ${n * HOME_RULES.friendGift} KN!`), 1500);
  },

  // ───────── thăm nhà bạn + lượt thích (Firestore) ─────────
  async fs() {
    if (this._db) return this._db;
    const FB = '10.12.0';
    const appM = await import(`https://www.gstatic.com/firebasejs/${FB}/firebase-app.js`);
    const fs = await import(`https://www.gstatic.com/firebasejs/${FB}/firebase-firestore.js`);
    const cfg = { apiKey: 'AIzaSyCCVdzWiiFvcWiHVJN-x33YKarsjyziS8E', authDomain: 'pokemon-capture-10d03.firebaseapp.com', projectId: 'pokemon-capture-10d03',
      storageBucket: 'pokemon-capture-10d03.firebasestorage.app', messagingSenderId: '1068125543917', appId: '1:1068125543917:web:57de4365ee56729ea8dbe4' };
    const app = appM.getApps().length ? appM.getApp() : appM.initializeApp(cfg);
    return (this._db = { fs, db: fs.getFirestore(app) });
  },
  async loadFriend(key) {
    try {
      const { fs, db } = await this.fs();
      const s = await fs.getDoc(fs.doc(db, 'pokemonsuper', key));
      if (!s.exists()) return null;
      const d = s.data(), P = v => { try { return typeof v === 'string' ? JSON.parse(v) : v; } catch (e) { return null; } };
      return { home: P(d.t3d_home) || blank(), inv: (P(d.pkm_inventory) || []).filter(p => p && p.id) };
    } catch (e) { return null; }
  },
  async loadLikes() {
    try { const { fs, db } = await this.fs(); const s = await fs.getDoc(fs.doc(db, 'pkm_home_likes', this.ctx.myKey())); this.h.likes = s.exists() ? (s.data().n || 0) : 0; this.renderTop(); } catch (e) { /* */ }
  },
  async like(f) {
    const k = 't3d_home_liked', d = today(), L = J(k, {});
    if (L.day !== d) { L.day = d; L.keys = []; }
    if (L.keys.includes(f.key)) { this.ctx.toast('Hôm nay bạn đã thích nhà bạn ấy rồi!'); return; }
    try {
      const { fs, db } = await this.fs();
      await fs.runTransaction(db, async t => {
        const ref = fs.doc(db, 'pkm_home_likes', f.key), s = await t.get(ref), n = (s.exists() ? s.data().n || 0 : 0) + 1;
        t.set(ref, { n, last: { by: this.ctx.myKey(), at: Date.now() } }, { merge: true });
      });
      L.keys.push(f.key); localStorage.setItem(k, JSON.stringify(L));
      this.fx(V(0, 2, 6), '#ff7ac0'); Sfx.select && Sfx.select();
      this.ctx.toast(`👍 Bạn đã thích nhà của ${f.name}!`);
    } catch (e) { this.ctx.toast('Mất mạng — thử lại sau nhé.'); }
  },

  // ───────── chạm / kéo / cập nhật ─────────
  onDown(e) { this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }; },
  onMove(e) {
    const d = this.drag; if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.abs(dx) + Math.abs(dy) > 10) d.moved = true;
    if (!d.moved) return;
    const C = Core.CAM; C.yawGoal -= dx * 0.008; C.yaw = C.yawGoal;
    C.pitchGoal = THREE.MathUtils.clamp(C.pitchGoal + dy * 0.004, THREE.MathUtils.degToRad(10), THREE.MathUtils.degToRad(60)); C.pitch = C.pitchGoal;
    d.x = e.clientX; d.y = e.clientY;
  },
  onUp(e) {
    const d = this.drag; this.drag = null; if (!d || d.moved) return;
    const r = Core.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), Core.camera);
    const objs = [...this.things.map(t => t.obj), ...this.mons.map(m => m.p.group)];
    for (const h of this.ray.intersectObjects(objs, true)) {
      let o = h.object; while (o && !o.userData.th) o = o.parent;
      const th = o && o.userData.th; if (!th) continue;
      const wp = this.root.worldToLocal(h.point.clone());
      this.goTo(wp, th); return;
    }
    const fp = this.ray.ray.intersectPlane(new THREE.Plane(V(0, 1, 0), -ROOT_Y), V());
    if (fp && this.me) { const p = this.root.worldToLocal(fp); const L = Math.hypot(p.x, p.z), lim = HALF - 0.8; if (L > lim) { p.x *= lim / L; p.z *= lim / L; } this.walk = { x: p.x, z: p.z }; }
  },
  goTo(p, th) {
    if (!this.me) { this.use(th); return; }     // đang thăm nhà bạn → mở luôn
    const me = this.me.group.position, dx = me.x - p.x, dz = me.z - p.z, d = Math.hypot(dx, dz) || 1, stop = th.kind === 'pond' ? 2.9 : th.kind === 'house' ? 3 : 1.3;
    this.walk = { x: p.x + dx / d * Math.min(stop, d), z: p.z + dz / d * Math.min(stop, d), th, look: p };
  },
  use(th) {
    if (th.kind === 'plot') this.openPlot(th);
    else if (th.kind === 'pond') this.openPond();
    else if (th.kind === 'coop') this.openCoop();
    else if (th.kind === 'cow') this.openCow();
    else if (th.kind === 'mon') this.openMon(th.m);
    else if (th.kind === 'store') this.visit ? null : this.showStore();
    else if (th.kind === 'board') this.visit ? null : this.showChores();
    else if (th.kind === 'house') this.card(`<div class="t"><b>🏠 ${this.visit ? 'Nhà của ' + esc(this.visit.name) : 'Nhà của tôi'}</b><button class="x" data-x>✕</button></div><div class="en">Welcome home!</div><div class="vi">Chào mừng về nhà! (Trang trí nhà sẽ có ở bản sau)</div>`);
  },
  update(dt) {
    if (!this.active) return;
    const t = Core.time;
    let speed = 0;
    const me = this.me && this.me.group.position;
    if (me && this.walk) {
      const w = this.walk, dx = w.x - me.x, dz = w.z - me.z, d = Math.hypot(dx, dz);
      if (d > 0.06) { const st = Math.min(d, WALK * dt); me.x += dx / d * st; me.z += dz / d * st; speed = WALK; const want = Math.atan2(dx, dz), cur = this.me.group.rotation.y; this.me.group.rotation.y = cur + Math.atan2(Math.sin(want - cur), Math.cos(want - cur)) * Math.min(1, dt * 12); }
      else { this.walk = null; if (w.th) { this.me.group.rotation.y = Math.atan2(w.look.x - me.x, w.look.z - me.z); this.use(w.th); } }
    }
    if (this.me) { this.me.update(dt, speed, false); Core.CAM.focus.set(me.x * 0.6, ROOT_Y + 0.8, me.z - 3.5); }
    // Pokémon đi dạo quanh sân
    for (const m of this.mons) {
      const p = m.p.group.position;
      if (!m.goal) { m.wait -= dt; if (m.wait <= 0) { const a = Math.random() * Math.PI * 2, r = 1 + Math.random() * 5; m.goal = V(Math.cos(a) * r * 0.8, 0, 2 + Math.sin(a) * r * 0.5); } }
      else { const dx = m.goal.x - p.x, dz = m.goal.z - p.z, d = Math.hypot(dx, dz); if (d < 0.1) { m.goal = null; m.wait = 2 + Math.random() * 4; } else { const st = Math.min(d, 1.2 * dt); p.x += dx / d * st; p.z += dz / d * st; m.p.faceByVelocity(dx, dz); } }
      m.p.update && m.p.update(dt);
    }
    // gà mổ thóc, cây lớn dần
    (this.chickens || []).forEach((c, i) => { c.rotation.x = Math.max(0, Math.sin(t * 3 + i * 2)) * 0.5; c.position.x = -5 + i * 0.8 + Math.sin(t * 0.5 + i) * 0.5; });
    if (this.cowObj) this.cowObj.rotation.z = Math.sin(t * 0.8) * 0.02;
    this._pt = (this._pt || 0) + dt;
    if (this._pt > 5 && !this.visit) { this._pt = 0; this.plots.forEach(th => { const pl = this.h.plots[th.i]; if (pl && Math.abs(this.growth(pl) - (th.k || 0)) > 0.05) this.drawPlot(th, pl); }); }
  },
};
