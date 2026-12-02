/**
 * 3d-vocab-house.js — NGÔI NHÀ TỪ VỰNG (quảng trường).
 *
 *  - Bước vào cửa (hoặc chạm nút 📖 Từ vựng ở góc màn hình) → căn phòng 3D riêng (cảnh ngoài tạm ẩn).
 *  - 02/12: ĐI LẠI ĐƯỢC — nhân vật + Pokémon đi cùng vào phòng. Chạm sàn để đi, chạm đồ vật → chạy tới, cúi nhặt,
 *    nghe từ + nghĩa. Đồ ở gần sáng hơn. Kéo để xoay camera. Ra ngoài → về đúng chỗ đang đứng lúc trước.
 *  - Đồ vật chạm được đều sáng nhẹ. Phòng lắp vào là chạy: 3d-data-rooms.js → ROOM_FILES.
 *  - Tự vào PHÒNG GỢI Ý: phòng có nhiều từ trùng với bài đang học nhất; không có thì đổi theo ngày.
 *  - NHIỆM VỤ MỖI NGÀY: tìm 3 đồ vật ("Find the pen."). Lớp 4 thêm màu, lớp 5–6 thêm vị trí.
 *    Xong → +DV, giữ chuỗi ngày 🔥 (mốc 7 ngày thưởng thêm). Lưu t3d_vquest, t3d_vstreak.
 */
import { THREE, Core, setFocusRect } from './3d-core.js';
import { tween, sparkBurst, glow } from './3d-skill.js';
import { Sfx } from './3d-sound.js';
import { makeThing, roomShell } from './3d-room-kit.js';
import { ROOM_FILES, QUEST_COUNT, QUEST_DV, STREAK_EVERY, STREAK_DV, LEVEL_BY_CLASS } from './3d-data-rooms.js';
import { speakEn } from './3d-ui-actions.js';
import { addReward } from './3d-battle.js';
import { Chibi } from './3d-char.js';
import { PkmSprite } from './3d-sprites.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const J = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const dayStr = (off = 0) => { const d = new Date(Date.now() + off * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dayNum = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const ROOT_Y = 800;
/** Các file phòng ghi toạ độ cho phòng 9 m; dựng thu nhỏ khoảng cách còn 7 m cho đồ vật gần camera hơn */
const ROOM_K = 1, ROOM_SIZE = 9;                 // 02/12: phòng cỡ thật 9 m cho đủ chỗ đi lại
const WALK = 2.3, REACH = 0.85;                   // tốc độ đi (m/s) · đứng cách đồ vật bao xa thì nhặt được
/** Đồ nhỏ phóng to cho dễ nhìn, dễ chạm */
const SMALL = { pen: 1, pencil: 1, ruler: 1, eraser: 1, crayon: 1, notebook: 1, cup: 1, sock: 1, yoyo: 1, hat: 1, book: 1 };
const HIT_MAT = new THREE.MeshBasicMaterial({ visible: false });                               // phòng dựng cao trên trời, cảnh ngoài tạm ẩn
const VI_COLOR = { red: 'đỏ', blue: 'xanh dương', green: 'xanh lá', yellow: 'vàng', orange: 'cam', pink: 'hồng', purple: 'tím', white: 'trắng', black: 'đen', brown: 'nâu' };

let ROOMS = null;
async function loadRooms() {
  if (ROOMS) return ROOMS;
  const out = [];
  for (const f of ROOM_FILES) {
    try { const m = await import(f); if (m.default && m.default.things) out.push(m.default); } catch (e) { console.warn('[3D] phòng lỗi / thiếu:', f, e); }
  }
  ROOMS = out;
  return out;
}

/** Tên đầy đủ của 1 đồ vật (kèm màu khi cần) */
const label = (t, withColor) => (withColor && t.colorName ? `${t.colorName} ${t.word}` : t.word);
const labelVi = (t, withColor) => (withColor && t.colorName ? `${t.vi} màu ${VI_COLOR[t.colorName] || t.colorName}` : t.vi);

/** Tạo nhiệm vụ trong ngày cho 1 phòng (cố định theo ngày + phòng) */
function makeQuest(room, cls) {
  const level = room.colorTasks ? 2 : (LEVEL_BY_CLASS[cls] || 1);
  const R = rng(hash(dayStr() + room.id + cls));
  const T = room.things.map((t, i) => ({ ...t, i }));
  const count = (f) => T.filter(f).length;
  const opts = [];
  for (const t of T) {
    const sameWord = count(o => o.word === t.word);
    if (level >= 3 && t.where && count(o => o.word === t.word && o.where === t.where) === 1)
      opts.push({ text: `Find the ${t.word} ${t.where}.`, vi: `Tìm ${t.vi} (${t.where})`, m: { i: t.i }, lv: 3, w: t.word });
    else if (level >= 2 && t.colorName && count(o => o.word === t.word && o.colorName === t.colorName) === 1)
      opts.push({ text: `Find the ${t.colorName} ${t.word}.`, vi: `Tìm ${labelVi(t, true)}`, m: { word: t.word, colorName: t.colorName }, lv: 2, w: t.word });
    else if (!room.colorTasks && sameWord >= 1)
      opts.push({ text: `Find the ${t.word}.`, vi: `Tìm ${t.vi}`, m: { word: t.word }, lv: 1, w: t.word });
  }
  // ưu tiên câu khó đúng lớp, mỗi từ 1 lần
  const seen = new Set(), tasks = [];
  const sorted = opts.map(o => ({ o, k: R() + (o.lv >= Math.min(level, 3) ? 1 : 0) })).sort((a, b) => b.k - a.k).map(x => x.o);
  for (const o of sorted) { if (seen.has(o.w + (o.m.colorName || ''))) continue; seen.add(o.w + (o.m.colorName || '')); tasks.push(o); if (tasks.length >= QUEST_COUNT) break; }
  return { d: dayStr(), room: room.id, tasks, found: 0, done: false };
}
const matches = (task, t) => (task.m.i !== undefined ? task.m.i === t.i : t.word === task.m.word && (!task.m.colorName || t.colorName === task.m.colorName));

const CSS = `
#vh-ui { position: fixed; inset: 0; z-index: 66; pointer-events: none; display: none; }
#vh-ui.show { display: block; }
#vh-ui > * { pointer-events: auto; }
#vh-top { position: absolute; left: 0; right: 0; top: 0; padding: calc(10px + var(--sat, 0px)) 10px 6px; display: flex; gap: 8px; align-items: center; }
#vh-out { flex: none; height: 42px; padding: 0 14px; border-radius: 21px; background: #ffcb05; color: #3a2a00; font-weight: 900; font-size: 14px; box-shadow: 0 4px 12px rgba(0,0,0,.3); }
#vh-rooms { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; }
.vh-r { flex: none; height: 38px; padding: 0 12px; border-radius: 19px; background: rgba(16,32,58,.82); color: #fff; font-weight: 800; font-size: 13px; }
.vh-r.on { background: #fff; color: #10203a; }
.vh-r .q { margin-left: 4px; }
#vh-quest { position: absolute; left: 50%; top: calc(62px + var(--sat, 0px)); transform: translateX(-50%); width: min(460px, calc(100% - 20px)); background: rgba(255,255,255,.96); color: #10203a;
  border-radius: 18px; padding: 10px 12px; display: flex; align-items: center; gap: 10px; box-shadow: 0 8px 22px rgba(0,0,0,.3); }
#vh-quest .ic { font-size: 26px; }
#vh-quest .tx { flex: 1; min-width: 0; }
#vh-quest .en { font-size: 18px; font-weight: 900; color: #1d4ed8; line-height: 1.15; }
#vh-quest .vi { font-size: 12px; font-weight: 800; color: #6b7a90; }
#vh-quest .pg { font-size: 12px; font-weight: 900; color: #10203a; white-space: nowrap; }
#vh-quest button { flex: none; width: 40px; height: 40px; border-radius: 50%; background: #eaf2ff; color: #1d4ed8; font-size: 18px; }
#vh-quest.done { background: #e8fff1; }
#vh-quest .go { width: auto; padding: 0 12px; border-radius: 14px; font-size: 13px; font-weight: 900; height: 36px; }
#vh-card { position: absolute; left: 50%; bottom: calc(52px + var(--sab, 0px)); transform: translate(-50%, 20px); opacity: 0; transition: .2s; background: #13253f; color: #fff; border-radius: 18px;
  padding: 10px 14px; display: flex; gap: 12px; align-items: center; box-shadow: 0 8px 22px rgba(0,0,0,.35); pointer-events: none; max-width: calc(100% - 24px); }
#vh-card.show { opacity: 1; transform: translate(-50%, 0); }
#vh-card .en { font-size: 22px; font-weight: 900; }
#vh-card .vi { font-size: 13px; font-weight: 800; color: #ffe48a; }
#vh-card .ok { font-size: 26px; }
#vh-hint { pointer-events: none !important; position: absolute; left: 50%; bottom: calc(14px + var(--sab, 0px)); transform: translateX(-50%); font-size: 12px; font-weight: 800; color: #fff; background: rgba(16,32,58,.6); padding: 6px 12px; border-radius: 14px; white-space: nowrap; }
body.house-open .map-only { display: none !important; }
`;

export const House = {
  /** ctx = { S, toast, flash, lessonWords(): string[], cls(): '2'..'6', onExit() } */
  init(ctx) {
    this.ctx = ctx;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    this.ui = document.createElement('div'); this.ui.id = 'vh-ui';
    this.ui.innerHTML = `<div id="vh-top"><button id="vh-out">← Ra ngoài</button><div id="vh-rooms"></div></div><div id="vh-quest"></div>
      <div id="vh-hint">Chạm sàn để đi · chạm đồ vật để chạy tới nhặt · kéo để xoay</div><div id="vh-card"></div>`;
    document.body.appendChild(this.ui);
    this.ui.querySelector('#vh-out').onclick = () => this.exit();
    this.active = false;
    this.ray = new THREE.Raycaster();
    this._down = e => this.onDown(e); this._move = e => this.onMove(e); this._up = e => this.onUp(e);
  },

  async enter() {
    const { S } = this.ctx;
    if (this.active || S.battle) return;
    const rooms = await loadRooms();
    if (!rooms.length) { this.ctx.toast('Chưa tải được các phòng. Thử lại sau nhé!'); return; }
    this.rooms = rooms;
    S.battle = { house: true }; S.T.target = null;
    this.active = true;
    this.ctx.flash && this.ctx.flash();
    // ẩn cảnh ngoài trời
    this.hidden = [];
    for (const c of Core.scene.children) if (!c.isLight && c.visible) { this.hidden.push(c); c.visible = false; }
    this.savedFog = Core.scene.fog; Core.scene.fog = null;
    this.savedBg = Core.scene.background; Core.scene.background = new THREE.Color('#1b2a40');
    const C = Core.CAM;
    this.camSave = { t: C.target.clone(), f: C.focus.clone(), yaw: C.yaw, yg: C.yawGoal, p: C.pitch, pg: C.pitchGoal, d: C.dist, dg: C.distGoal, l: C.lookY, lg: C.lookYGoal, fov: Core.camera.fov };
    this.root = new THREE.Group(); this.root.position.set(0, ROOT_Y, 0); Core.scene.add(this.root);
    const amb = new THREE.AmbientLight('#ffffff', 0.5); const pl = new THREE.PointLight('#fff4dc', 14, 12, 1.4); pl.position.set(0, 2.9, 0);
    const pl2 = new THREE.PointLight('#dbeaff', 6, 9, 1.6); pl2.position.set(-2, 2.6, 2);
    this.root.add(amb, pl, pl2);
    // nhiệm vụ hôm nay + phòng gợi ý
    let q = J('t3d_vquest', null);
    const sug = this.suggest();
    if (!q || q.d !== dayStr() || !rooms.find(r => r.id === q.room)) { q = makeQuest(sug, this.ctx.cls()); localStorage.setItem('t3d_vquest', JSON.stringify(q)); }
    this.quest = q;
    // nhân vật + Pokémon đi cùng vào phòng
    this.me = new Chibi(S.char ? S.char.look : null, { shadow: false });
    this.me.group.userData.keep = true;
    this.pk = null;
    if (S.leadData) {
      const pk = new PkmSprite(S.leadData.id, {}); pk.group.userData.keep = true; this.pk = pk;
      pk.load(10).then(() => { if (this.pk !== pk) return; const k = Math.min(1, 1.1 / Math.max(0.3, pk.height || 1)); pk.group.scale.setScalar(k); pk.noHover = true; pk.setSharp(true); }).catch(() => {});
    }
    Core.canvas.addEventListener('pointerdown', this._down);
    Core.canvas.addEventListener('pointermove', this._move);
    Core.canvas.addEventListener('pointerup', this._up);
    document.body.classList.add('house-open');
    this.ui.classList.add('show');
    this.openRoom(rooms.find(r => r.id === q.room) || sug);
    Sfx.select && Sfx.select();
  },
  /** Phòng có nhiều từ trùng bài đang học nhất; không có thì đổi theo ngày */
  suggest() {
    const words = new Set((this.ctx.lessonWords() || []).map(w => String(w).toLowerCase().trim()));
    let best = null, bestN = 0;
    for (const r of this.rooms) { const n = r.things.filter(t => words.has(t.word.toLowerCase())).length; if (n > bestN) { best = r; bestN = n; } }
    return best || this.rooms[dayNum() % this.rooms.length];
  },
  openRoom(room) {
    this.room = room;
    [...this.root.children].filter(o => !o.isLight && !o.userData.keep).forEach(o => this.root.remove(o));
    // vào cửa: đứng gần tường trước, quay mặt vào giữa phòng; Pokémon đứng cạnh
    const half = ROOM_SIZE / 2;
    if (this.me) { if (!this.me.group.parent) this.root.add(this.me.group); this.me.group.position.set(0, 0, half - 2.4); this.me.group.rotation.y = Math.PI; }
    if (this.pk) { if (!this.pk.group.parent) this.root.add(this.pk.group); this.pk.group.position.set(0.9, 0, half - 2.2); }
    this.walk = null;
    this.root.add(roomShell({ size: ROOM_SIZE, ...(room.shell || {}) }));
    this.things = [];
    room.things.forEach((t, i) => {
      const g = makeThing(t.kind, t.color); if (!g) return;
      g.position.set(t.pos[0] * ROOM_K, t.pos[1], t.pos[2] * ROOM_K); g.rotation.y = t.ry || 0; g.scale.setScalar(t.s || (SMALL[t.kind] ? 1.6 : 1));
      // khối chạm vô hình to hơn đồ vật → đồ nhỏ (bút, tẩy…) vẫn dễ chạm trên điện thoại
      const bs = new THREE.Box3().setFromObject(g).getBoundingSphere(new THREE.Sphere());
      const hit = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.2, bs.radius * 1.05) / g.scale.x, 8, 6), HIT_MAT);
      g.updateMatrixWorld(true); hit.position.copy(g.worldToLocal(bs.center.clone()));
      g.add(hit);
      const mats = [];
      g.traverse(o => { if (o.isMesh && o.material.emissive && o.material.emissiveIntensity < 0.2) { o.material.emissive.set('#fff2b0'); mats.push(o.material); } });
      const thing = { ...t, i, g, mats, ph: Math.random() * 6, r: bs.radius };
      g.userData.thing = thing;
      this.root.add(g); this.things.push(thing);
    });
    const C = Core.CAM;
    C.focus.set(0, ROOT_Y + 0.8, half - 2.4); C.target.copy(C.focus);
    C.yaw = C.yawGoal = 0; C.pitch = C.pitchGoal = THREE.MathUtils.degToRad(42);
    C.dist = C.distGoal = 3.4; C.lookY = C.lookYGoal = 0;
    setFocusRect({ x: 0, y: 0, w: Core.W, h: Core.H });          // tắt "lùi xa khi màn dọc" — phòng nhỏ
    Core.camera.fov = Core.W < Core.H ? 78 : 62; Core.camera.updateProjectionMatrix();
    this.renderTop();
    if (this.questHere()) setTimeout(() => this.active && this.sayTask(), 700);
  },
  questHere() { const q = this.quest; return q && !q.done && q.room === this.room.id; },
  renderTop() {
    const q = this.quest;
    this.ui.querySelector('#vh-rooms').innerHTML = this.rooms.map(r => `<button class="vh-r ${r.id === this.room.id ? 'on' : ''}" data-r="${r.id}">${r.icon} ${esc(r.name)}${q && !q.done && q.room === r.id ? '<span class="q">🎯</span>' : ''}</button>`).join('');
    this.ui.querySelectorAll('.vh-r').forEach(b => b.onclick = () => { const r = this.rooms.find(x => x.id === b.dataset.r); if (r && r !== this.room) { this.ctx.flash && this.ctx.flash(); this.openRoom(r); } });
    const el = this.ui.querySelector('#vh-quest');
    const st = J('t3d_vstreak', { n: 0 });
    if (!q) { el.style.display = 'none'; return; }
    el.style.display = '';
    el.classList.toggle('done', !!q.done);
    if (q.done) {
      el.innerHTML = `<span class="ic">✅</span><div class="tx"><div class="en">Well done!</div><div class="vi">Xong nhiệm vụ hôm nay · chuỗi 🔥 ${st.n || 1} ngày. Mai quay lại nhé!</div></div>`;
    } else if (q.room !== this.room.id) {
      const r = this.rooms.find(x => x.id === q.room);
      el.innerHTML = `<span class="ic">🎯</span><div class="tx"><div class="en" style="font-size:15px">Nhiệm vụ hôm nay ở phòng ${r ? r.icon + ' ' + esc(r.name) : ''}</div><div class="vi">Còn ${q.tasks.length - q.found} đồ vật cần tìm</div></div><button class="go" id="vh-go">Sang phòng</button>`;
      el.querySelector('#vh-go').onclick = () => { this.ctx.flash && this.ctx.flash(); this.openRoom(r); };
    } else {
      const t = q.tasks[q.found];
      el.innerHTML = `<span class="ic">🎯</span><div class="tx"><div class="en">${esc(t.text)}</div><div class="vi">${esc(t.vi)}</div></div><span class="pg">${q.found}/${q.tasks.length}</span><button aria-label="Nghe lại">🔊</button>`;
      el.querySelector('button').onclick = () => this.sayTask();
    }
  },
  sayTask() { const q = this.quest; if (this.questHere()) speakEn(q.tasks[q.found].text); },

  // ───────────── chạm / kéo ─────────────
  onDown(e) { this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }; },
  onMove(e) {
    const d = this.drag; if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.abs(dx) + Math.abs(dy) > 10) d.moved = true;
    if (!d.moved) return;
    const C = Core.CAM;
    C.yawGoal -= dx * 0.008; C.yaw = C.yawGoal;
    C.pitchGoal = THREE.MathUtils.clamp(C.pitchGoal + dy * 0.004, THREE.MathUtils.degToRad(6), THREE.MathUtils.degToRad(55)); C.pitch = C.pitchGoal;
    d.x = e.clientX; d.y = e.clientY;
  },
  onUp(e) {
    const d = this.drag; this.drag = null;
    if (!d || d.moved) return;
    const r = Core.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(ndc, Core.camera);
    // trúng nhiều đồ (VD cây bút nằm trên bàn) → chọn đồ NHỎ nhất cho đúng ý học sinh
    let best = null;
    for (const h of this.ray.intersectObjects(this.things.map(t => t.g), true)) {
      let o = h.object; while (o && !o.userData.thing) o = o.parent;
      const th = o && o.userData.thing;
      if (th && (!best || th.r < best.r)) best = th;
    }
    if (best) { this.walkTo(best); return; }
    // chạm sàn → đi tới đó
    const fp = this.ray.ray.intersectPlane(new THREE.Plane(V(0, 1, 0), -ROOT_Y), V());
    if (fp) { const lim = ROOM_SIZE / 2 - 0.45; this.walk = { x: THREE.MathUtils.clamp(fp.x, -lim, lim), z: THREE.MathUtils.clamp(fp.z, -lim, lim), thing: null }; }
  },
  /** Chạy tới gần đồ vật rồi cúi nhặt (đồ ở xa chạm vẫn được — nhân vật tự chạy tới) */
  walkTo(t) {
    const me = this.me.group.position, wp = this.root.worldToLocal(t.g.getWorldPosition(V()));
    const dx = me.x - wp.x, dz = me.z - wp.z, d = Math.hypot(dx, dz) || 1;
    const lim = ROOM_SIZE / 2 - 0.45, stop = Math.max(REACH * 0.7, Math.min(1.2, (t.r || 0.3) + 0.35));
    this.walk = { x: THREE.MathUtils.clamp(wp.x + dx / d * stop, -lim, lim), z: THREE.MathUtils.clamp(wp.z + dz / d * stop, -lim, lim), thing: t, look: wp };
  },
  tap(t) {
    const q = this.quest, inQuest = this.questHere();
    const task = inQuest ? q.tasks[q.found] : null;
    const withColor = !!(this.room.colorTasks || (task && task.m.colorName));
    const ok = task && matches(task, t);
    // nảy lên
    const g = t.g, s0 = g.scale.x;
    tween(0.35, k => g.scale.setScalar(s0 * (1 + Math.sin(k * Math.PI) * 0.18)));
    const card = this.ui.querySelector('#vh-card');
    if (ok) {
      q.found++;
      const wp = g.getWorldPosition(V()).add(V(0, 0.25, 0));
      sparkBurst(wp, [new THREE.Color('#ffe066'), new THREE.Color('#ffffff'), new THREE.Color('#7fe3a0')], 30, 0.6);
      glow(wp, new THREE.Color('#ffe066'), 0.9, 0.4, { grow: 1.6 });
      Sfx.select && Sfx.select();
      speakEn(`Yes! ${label(t, withColor)}.`);
      card.innerHTML = `<span class="ok">✅</span><div><div class="en">${esc(label(t, withColor))}</div><div class="vi">${esc(labelVi(t, withColor))} — đúng rồi!</div></div>`;
      if (q.found >= q.tasks.length) this.finishQuest();
      else setTimeout(() => this.active && this.sayTask(), 1600);
      localStorage.setItem('t3d_vquest', JSON.stringify(q));
      this.renderTop();
    } else {
      speakEn(task ? `This is ${/^[aeiou]/i.test(label(t, withColor)) ? 'an' : 'a'} ${label(t, withColor)}. Try again!` : label(t, withColor));
      card.innerHTML = `<span class="ok">${task ? '🔎' : '🔊'}</span><div><div class="en">${esc(label(t, withColor))}</div><div class="vi">${esc(labelVi(t, withColor))}${task ? ' — chưa đúng, tìm tiếp nhé!' : ''}</div></div>`;
      if (task) Sfx.miss && Sfx.miss();
    }
    card.classList.add('show');
    clearTimeout(this._cardT); this._cardT = setTimeout(() => card.classList.remove('show'), 2600);
  },
  finishQuest() {
    const q = this.quest; q.done = true;
    const st = J('t3d_vstreak', { last: null, n: 0 });
    if (st.last !== dayStr()) { st.n = st.last === dayStr(-1) ? (st.n || 0) + 1 : 1; st.last = dayStr(); }
    localStorage.setItem('t3d_vstreak', JSON.stringify(st));
    let dv = QUEST_DV; const bonus = st.n > 0 && st.n % STREAK_EVERY === 0;
    if (bonus) dv += STREAK_DV;
    addReward(0, dv);
    try { window.savePkmProgressToFirebase?.(); } catch (e) { /* */ }
    Sfx.win && Sfx.win();
    setTimeout(() => speakEn('Well done! Great job!'), 900);
    const c = V(0, ROOT_Y + 1.6, 0);
    sparkBurst(c, [new THREE.Color('#ffe066'), new THREE.Color('#ff7ac0'), new THREE.Color('#7fdcff')], 70, 1.2);
    this.ctx.toast(`🎉 Xong nhiệm vụ hôm nay! +${dv} DV · chuỗi 🔥 ${st.n} ngày${bonus ? ` (thưởng mốc ${STREAK_EVERY} ngày +${STREAK_DV})` : ''}`);
  },

  update(dt) {
    if (!this.active) return;
    const t = Core.time, me = this.me && this.me.group.position;
    let speed = 0;
    if (me && this.walk) {
      const w = this.walk, dx = w.x - me.x, dz = w.z - me.z, d = Math.hypot(dx, dz);
      if (d > 0.05) {
        const st = Math.min(d, WALK * dt); me.x += dx / d * st; me.z += dz / d * st; speed = WALK;
        const want = Math.atan2(dx, dz), cur = this.me.group.rotation.y;
        this.me.group.rotation.y = cur + Math.atan2(Math.sin(want - cur), Math.cos(want - cur)) * Math.min(1, dt * 12);
      } else {
        this.walk = null;
        if (w.thing) {                                    // tới nơi: quay về phía đồ vật, cúi nhặt
          this.me.group.rotation.y = Math.atan2(w.look.x - me.x, w.look.z - me.z);
          this.me.play('pick');
          setTimeout(() => this.active && this.tap(w.thing), 450);
        }
      }
    }
    if (this.me) this.me.update(dt, speed, false);
    // Pokémon đi cùng chạy theo sau ~1 m
    if (this.pk && me) {
      const p = this.pk.group.position, dx = me.x - p.x, dz = me.z - p.z, d = Math.hypot(dx, dz);
      if (d > 1.1) { const st = Math.min(d - 1.1, WALK * 1.1 * dt); p.x += dx / d * st; p.z += dz / d * st; this.pk.faceByVelocity(dx, dz); }
      this.pk.update && this.pk.update(dt);
    }
    // camera đi theo người
    if (me) Core.CAM.focus.set(me.x, ROOT_Y + 0.8, me.z);
    // đồ ở gần sáng hơn (đi tới gần là thấy)
    for (const th of this.things) {
      let k = 0.06 + 0.07 * Math.sin(t * 2.6 + th.ph);
      if (me) { const gp = th.g.position, d = Math.hypot(gp.x - me.x, gp.z - me.z); if (d < 1.8) k += 0.22 * (1 - d / 1.8); }
      th.mats.forEach(m => { m.emissiveIntensity = k; });
    }
  },
  /** Nhiệm vụ từ vựng hôm nay đã xong chưa (nút 📖 nhấp nháy khi chưa xong) */
  doneToday() { const q = J('t3d_vquest', null); return !!(q && q.d === dayStr() && q.done); },

  exit() {
    if (!this.active) return;
    const { S } = this.ctx;
    this.active = false;
    Core.canvas.removeEventListener('pointerdown', this._down);
    Core.canvas.removeEventListener('pointermove', this._move);
    Core.canvas.removeEventListener('pointerup', this._up);
    Core.scene.remove(this.root);
    if (this.me) { this.root.remove(this.me.group); this.me = null; }          // nhân vật trong phòng dùng chung hình với người ngoài trời → không huỷ
    if (this.pk) { this.root.remove(this.pk.group); this.pk = null; }
    this.root.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    this.root = null; this.things = [];
    this.hidden.forEach(c => { c.visible = true; }); this.hidden = [];
    Core.scene.fog = this.savedFog; Core.scene.background = this.savedBg;
    const C = Core.CAM, s = this.camSave;
    C.target.copy(s.t); C.focus.copy(s.f); C.yaw = s.yaw; C.yawGoal = s.yg; C.pitch = s.p; C.pitchGoal = s.pg; C.dist = s.d; C.distGoal = s.dg; C.lookY = s.l; C.lookYGoal = s.lg;
    Core.camera.fov = s.fov; Core.camera.updateProjectionMatrix();
    setFocusRect(null);
    document.body.classList.remove('house-open');
    this.ui.classList.remove('show');
    S.battle = null;
    this.ctx.flash && this.ctx.flash();
    this.ctx.onExit && this.ctx.onExit();
  },
};
