/**
 * 3d-world-tree.js — CÂY THẾ GIỚI (chốt 02/12/2026).
 *
 *  - Mỗi khu (5 khu lớp 2–6) có 1 cây khổng lồ ở GẦN TÂM khu, nhìn thấy từ xa, có dấu trên bản đồ nhỏ.
 *    Mỗi khu 1 kiểu cây: Đồng cỏ = cây táo · Bờ biển = cây dừa · Núi tuyết = cây băng · Hẻm đá = cây lá đỏ · Vườn hoa = cây hoa đào.
 *  - Trên cây treo 8 quả, mỗi quả ghi 1 TỪ TIẾNG ANH (chữ, không tải ảnh) của 1 bài thuộc khu đó
 *    (ngẫu nhiên 1 bài đã học ở khu này, đổi mỗi ngày; chưa học bài nào thì lấy bài đầu).
 *  - Cây ĐỌC TO từ tiếng Anh + hiện NGHĨA tiếng Việt → học sinh chạm quả có đúng chữ đó.
 *    Đúng: quả rơi, +KN_EACH KN, Pokémon đi cùng hồi 1 phút sức. Sai: quả lắc, đọc tên quả đó, tìm tiếp.
 *    Hái đủ 5 quả → thưởng thêm +KN_ALL KN +DV_ALL DV, Pokémon hồi đầy sức. Mỗi cây 1 lượt / ngày.
 *    Hái xong 3 cây khác nhau trong 1 ngày → +1 Đá Tiến Hoá.
 *  Lưu: localStorage t3d_wtree = { d, done: { cls: true }, stone: bool }
 */
import { THREE, Core } from './3d-core.js';
import { ZONES } from './3d-data-world.js';
import { nearX, wrap } from './3d-world-noise.js';
import { glow, sparkBurst, tween } from './3d-skill.js';
import { dayKey, seeded } from './3d-daily.js';
import { ensureVocabRows } from './3d-data.js';
import { groundWalkable } from './3d-world-terrain.js';

export const KN_EACH = 5, KN_ALL = 40, DV_ALL = 20, NEED = 5, FRUITS = 8;
const BUILD_R = 230, DROP_R = 280, ASK_R = 9, TRUNK_R = 2.3;
const LOOK = {
  grass:  { name: 'Cây Táo Thế Giới', leaf: ['#4f9a3a', '#6dbb45', '#3c7f2e'], bark: '#7a5233', fruit: '#e23b3b' },
  beach:  { name: 'Cây Dừa Thế Giới', leaf: ['#3fae5a', '#5cc96d', '#2f8f47'], bark: '#a27a4f', fruit: '#8a5a2b' },
  snow:   { name: 'Cây Băng Thế Giới', leaf: ['#d9f0ff', '#bfe3ff', '#eef8ff'], bark: '#6d6a78', fruit: '#4aa8ff' },
  canyon: { name: 'Cây Lá Đỏ Thế Giới', leaf: ['#d9572b', '#f08a3c', '#b8431f'], bark: '#5e3a24', fruit: '#e0407a' },
  flower: { name: 'Cây Hoa Đào Thế Giới', leaf: ['#f6a9c9', '#ffc4dc', '#e98bb4'], bark: '#7b5240', fruit: '#ffb07a' },
};
const KEY = 't3d_wtree';
const J = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** nghĩa tiếng Việt của từ theo bài: Map(lessonId → Map(word → meaning)) */
let MEAN = null;
async function meanings() {
  if (MEAN) return MEAN;
  const { rows, colID, colWord } = await ensureVocabRows();
  const colMean = window.QuizManager?.COLS?.MEANING ?? 24;
  MEAN = new Map();
  for (const r of rows) {
    const d = Array.isArray(r) ? r : Object.values(r);
    const id = (d[colID] ?? '').toString().trim(), w = (d[colWord] ?? '').toString().trim(), m = (d[colMean] ?? '').toString().trim();
    if (!id || !w) continue;
    if (!MEAN.has(id)) MEAN.set(id, new Map());
    if (m && !MEAN.get(id).has(w)) MEAN.get(id).set(w, m);
  }
  return MEAN;
}

const CSS = `
#wt-ui { position: fixed; left: 50%; top: calc(10px + var(--sat, 0px)); transform: translate(-50%, -140%); transition: transform .25s; z-index: 64;
  width: min(480px, calc(100% - 20px)); background: rgba(255,255,255,.97); color: #10203a; border-radius: 18px; padding: 10px 12px;
  display: flex; align-items: center; gap: 10px; box-shadow: 0 8px 22px rgba(0,0,0,.3); }
#wt-ui.show { transform: translate(-50%, 0); }
#wt-ui .ic { font-size: 28px; flex: none; }
#wt-ui .tx { flex: 1; min-width: 0; }
#wt-ui .t1 { font-size: 12px; font-weight: 900; color: #2f8f47; }
#wt-ui .vi { font-size: 20px; font-weight: 900; line-height: 1.15; color: #1d4ed8; }
#wt-ui .pg { font-size: 13px; font-weight: 900; white-space: nowrap; }
#wt-ui button { flex: none; height: 40px; min-width: 40px; border-radius: 20px; background: #eaf2ff; color: #1d4ed8; font-size: 16px; font-weight: 900; padding: 0 10px; }
#wt-ui .x { background: #ffe1dc; color: #b42318; font-size: 13px; }
`;

export const WTree = {
  list: [], active: null,
  /** ctx = { S, H, waterY, layout(), landmarks(), nodesOf(cls), passed(), toast, speakEn, ask(cfg), reward(kn, dv, stone), stamina: { feed, fill }, sfx } */
  init(ctx) {
    this.ctx = ctx;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    this.ui = document.createElement('div'); this.ui.id = 'wt-ui'; document.body.appendChild(this.ui);
    this.ray = new THREE.Raycaster();
  },
  state() { const s = J(KEY, null); return s && s.d === dayKey() ? s : { d: dayKey(), done: {}, stone: false }; },
  doneToday(cls) { return !!this.state().done[cls]; },

  /** Tìm chỗ đặt cây ở gần tâm mỗi khu (1 lần): xa đường bài, xa điểm nhấn, đất bằng, không ngập nước */
  place() {
    if (this.placed) return;
    const L = this.ctx.layout(); if (!L) return;
    const marks = this.ctx.landmarks() || [];
    for (const Z of L.zones) {
      const look = LOOK[Z.key]; if (!look) continue;
      const cand = [];
      for (let r = 0; r <= 80; r += 4) for (let k = 0; k < (r ? 24 : 1); k++) {
        const a = k / 24 * Math.PI * 2, x = wrap(Z.x + Math.cos(a) * r), z = wrap(Z.z + Math.sin(a) * r);
        const pd = L.pathDist(x, z); if (pd < 10) continue;
        if (L.clearDist(x, z) < 12) continue;
        if (L.lakeAt && L.lakeAt(x, z) < 1.5) continue;
        if (marks.some(m => Math.hypot(wrap(m.x - x), wrap(m.z - z)) < 30)) continue;
        if ((L.gates || []).some(G => Math.hypot(wrap(G.x - x), wrap(G.z - z)) < 24)) continue;
        let low = false, hmin = 1e9, hmax = -1e9;
        for (let i = 0; i < 8; i++) { const b = i / 8 * Math.PI * 2, h = this.ctx.H(x + Math.cos(b) * 7, z + Math.sin(b) * 7); hmin = Math.min(hmin, h); hmax = Math.max(hmax, h); if (h < this.ctx.waterY + 0.6) low = true; }
        if (low) continue;
        const sc = r + Math.abs(pd - 13) * 0.6 + (hmax - hmin) * 3;      // gần tâm khu, sát đường bài vừa phải, đất bằng
        cand.push({ x, z, sc });
      }
      // 04/12: chỗ tốt nhất mà ĐI BỘ TỚI ĐƯỢC từ đường (trước đây có cây nằm trên đồi bị vách bao quanh → không lên được)
      cand.sort((a, b) => a.sc - b.sc);
      // đi bộ từ đường tới gốc cây không được vòng quá xa (đường đi ≤ 1,35 × đường chim bay + 20 m)
      const walk = this.walkMap(Z, L);
      const good = c => { const w = walk(c.x, c.z); return !!w && w.walk <= w.line * 1.35 + 20; };
      const best = cand.find(good) || cand[0];
      if (best) this.list.push({ cls: Z.cls, key: Z.key, zone: Z.name, icon: Z.icon, ...look, x: best.x, z: best.z, built: null });
    }
    this.placed = true;
  },
  /**
   * 04/12: bản đồ "đi bộ từ đường bài tới đây mất bao xa" cho 1 khu (lưới 2 m, ô vuông ±150 m quanh tâm khu).
   *  Loang từ mọi ô nằm trên đường (đường đất được san phẳng, luôn nối với quảng trường).
   *  Trước đây có cây nằm trên đồi bị vách bao → nhìn thì gần mà phải đi vòng vài trăm mét / không lên được.
   */
  walkMap(Z, L) {
    const st = 2, R = 75, N = R * 2 + 1, cx = Z.x, cz = Z.z;
    const dist = new Int16Array(N * N).fill(-1), okA = new Int8Array(N * N), org = new Int32Array(N * N);
    const q = new Int32Array(N * N); let qh = 0, qt = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = cx + (i - R) * st, z = cz + (j - R) * st, n = j * N + i;
      const ok = groundWalkable(x, z) && !(L.lakeAt && L.lakeAt(x, z) < 1.05);
      okA[n] = ok ? 1 : 0;
      if (ok && L.pathDist(x, z) < 2.5) { dist[n] = 0; org[n] = n; q[qt++] = n; }
    }
    while (qh < qt) {
      const n = q[qh++], i = n % N, j = (n / N) | 0, d = dist[n] + 1;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const a = i + di, b = j + dj; if ((!di && !dj) || a < 0 || b < 0 || a >= N || b >= N) continue;
        const m = b * N + a; if (!okA[m] || dist[m] >= 0) continue;
        dist[m] = d; org[m] = org[n]; q[qt++] = m;
      }
    }
    /** đi bộ từ đường tới quanh gốc (x,z): { walk: m đi bộ, line: m đường chim bay từ chỗ xuất phát trên đường } | null */
    return (x, z) => {
      const i0 = Math.round((x - cx) / st) + R, j0 = Math.round((z - cz) / st) + R; let best = -1;
      for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) {
        const a = i0 + di, b = j0 + dj; if (a < 0 || b < 0 || a >= N || b >= N) continue;
        const m = b * N + a; if (dist[m] >= 0 && (best < 0 || dist[m] < dist[best])) best = m;
      }
      if (best < 0) return null;
      const o = org[best];
      return { walk: dist[best] * st, line: Math.hypot((o % N) - (best % N), ((o / N) | 0) - ((best / N) | 0)) * st };
    };
  },
  near(x, z, r) { for (const T of this.list) if (Math.hypot(wrap(T.x - x), wrap(T.z - z)) < r) return T; return null; },
  /** thân cây chắn đường */
  blocked(x, z) { return !!this.near(x, z, TRUNK_R); },

  // ───────────── dựng cây ─────────────
  build(T) {
    const g = new THREE.Group(), R = seeded('wtree', T.key);
    const mat = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o });
    const bark = mat(T.bark), dark = mat(new THREE.Color(T.bark).multiplyScalar(0.75));
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.9, 9.5, 9), bark); trunk.position.y = 4.75; g.add(trunk);
    for (let i = 0; i < 6; i++) {                                   // rễ to toả ra
      const a = i / 6 * Math.PI * 2 + R() * 0.4, root = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.75, 3.2, 6), dark);
      root.position.set(Math.cos(a) * 1.7, 0.5, Math.sin(a) * 1.7); root.rotation.set(Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15); g.add(root);
    }
    for (let i = 0; i < 4; i++) {                                   // cành chính
      const a = i / 4 * Math.PI * 2 + 0.6, br = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.6, 5, 7), bark);
      br.position.set(Math.cos(a) * 2, 9.5, Math.sin(a) * 2); br.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); g.add(br);
    }
    const leaf = T.leaf.map(c => mat(c));
    const blobs = [[0, 13.2, 0, 5.2], [3.8, 11.6, 1.2, 4.2], [-3.6, 11.8, -1.4, 4.3], [1.2, 11.4, -3.8, 4], [-1.6, 11.2, 3.7, 4.1], [2.6, 14.6, -2, 3.4], [-2.4, 14.4, 2, 3.3]];
    blobs.forEach(([x, y, z, r], i) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leaf[i % leaf.length]); m.position.set(x, y, z); m.rotation.set(R() * 3, R() * 3, 0); g.add(m); });
    // vòng sáng dưới gốc cho dễ nhận ra
    const ring = new THREE.Mesh(new THREE.RingGeometry(6.2, 6.7, 48), new THREE.MeshBasicMaterial({ color: '#ffe066', transparent: true, opacity: 0.55, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08; g.add(ring);
    // biển tên trên ngọn (nhìn từ xa)
    const sign = this.label(`${T.icon} ${T.name}`, '#2f8f47', 512, 1.0); sign.position.y = 19.5; sign.scale.set(9, 1.15, 1); g.add(sign);
    g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    T.ring = ring;
    T.fruits = [];
    T.built = g;
    Core.scene.add(g);
  },
  unbuild(T) {
    if (!T.built) return;
    Core.scene.remove(T.built);
    T.built.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } });
    T.built = null; T.fruits = [];
  },
  /** chữ trên nền tròn (CanvasTexture) — dùng cho tên cây và chữ trên quả */
  label(text, color = '#10203a', w = 320, k = 1) {
    const c = document.createElement('canvas'); c.width = w; c.height = 96;
    const x = c.getContext('2d');
    x.fillStyle = 'rgba(255,255,255,.95)'; x.strokeStyle = color; x.lineWidth = 6;
    const r = 40; x.beginPath(); x.roundRect ? x.roundRect(4, 8, w - 8, 80, r) : x.rect(4, 8, w - 8, 80); x.fill(); x.stroke();
    let fs = 54; x.font = `900 ${fs}px Nunito, system-ui, sans-serif`;
    while (x.measureText(text).width > w - 36 && fs > 22) { fs -= 2; x.font = `900 ${fs}px Nunito, system-ui, sans-serif`; }
    x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, 50);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));   // chữ luôn đọc được, không bị lá che
    s.scale.set(2.6 * k * (w / 320), 0.78 * k, 1); s.renderOrder = 20;
    return s;
  },

  // ───────────── mỗi khung hình ─────────────
  update(dt) {
    if (!this.placed) return;
    const S = this.ctx.S, px = S.T.pos.x, pz = S.T.pos.z, t = Core.time;
    for (const T of this.list) {
      const x = nearX(T.x, px), z = nearX(T.z, pz), d = Math.hypot(x - px, z - pz);
      if (!T.built && d < BUILD_R) this.build(T);
      else if (T.built && d > DROP_R) this.unbuild(T);
      if (!T.built) continue;
      T.built.position.set(x, this.ctx.H(x, z) - 0.3, z);
      // đang hái: camera nhìn vào tán dưới (chỗ treo quả), đứng phía người chơi
      if (this.active && this.active.T === T && this.view) {
        const v = this.view; Core.CAM.focus.set(x + Math.sin(v.yaw) * 3.5, T.built.position.y + 6.1, z + Math.cos(v.yaw) * 3.5);
      }
      T.ring.material.opacity = this.doneToday(T.cls) ? 0.15 : 0.35 + 0.25 * Math.sin(t * 2.4);
      for (const f of T.fruits) if (!f.gone) { f.m.position.y = f.y + Math.sin(t * 1.8 + f.ph) * 0.08; f.s.position.y = f.m.position.y + 0.95; if (f.shake > 0) { f.shake -= dt; f.m.position.x = f.x + Math.sin(f.shake * 40) * 0.12; } }
      // tới gần gốc → hỏi có hái quả không
      if (!this.active && d < ASK_R && !S.battle && !S.swapping && !S.ask && !(T.cd > t)) {
        T.cd = t + 25;
        if (this.doneToday(T.cls)) this.ctx.toast(`🌳 ${T.name}: hôm nay bạn đã hái đủ quả rồi — mai quay lại nhé!`);
        else this.ctx.ask({
          badge: '🌳 CÂY THẾ GIỚI', badgeBg: '#2f8f47', badgeFg: '#fff', title: `${T.name} · ${T.zone}`,
          sub: `Nghe từ tiếng Anh, hái đúng quả có chữ đó. Mỗi quả +${KN_EACH} KN · đủ ${NEED} quả thêm +${KN_ALL} KN +${DV_ALL} DV · Pokémon đi cùng hồi sức.`,
          yes: 'Hái quả', no: 'Để sau', onYes: () => this.start(T), onNo: () => {},
        });
      }
    }
  },

  // ───────────── lượt hái quả ─────────────
  async start(T) {
    if (this.active || !T.built) return;
    const S = this.ctx.S;
    const pick = await this.pickWords(T.cls).catch(() => null);
    if (!pick || pick.words.length < 3) { this.ctx.toast('🌳 Chưa tải được từ vựng — thử lại sau nhé!'); return; }
    S.T.target = null; S.calm = Math.max(S.calm || 0, 9999);
    this.active = { T, ...pick, found: 0, idx: 0 };
    // treo quả: 8 quả quanh tán dưới (cao 5,5–7,5 m), mỗi quả 1 chữ
    const R = seeded('wfruit', dayKey(), T.cls);
    T.fruits.forEach(f => { T.built.remove(f.m); T.built.remove(f.s); f.s.material.map.dispose(); f.s.material.dispose(); });
    T.fruits = [];
    const fm = new THREE.MeshLambertMaterial({ color: T.fruit, emissive: T.fruit, emissiveIntensity: 0.25, flatShading: true });
    const n = pick.fruits.length;
    const faceYaw = Math.atan2(S.T.pos.x - T.built.position.x, S.T.pos.z - T.built.position.z);
    pick.fruits.forEach((w, i) => {
      // treo hết ở NỬA TÁN phía người chơi (không bị thân cây che), cao thấp xen kẽ để chữ không chồng nhau
      const a = faceYaw + (i / Math.max(1, n - 1) - 0.5) * 2.5 + (R() - 0.5) * 0.12, r = 4.6 + (i % 2) * 0.9, y = 5.3 + (i % 2) * 1.7 + R() * 0.3;
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), fm.clone()); m.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
      const s = this.label(w, '#10203a', 320, 0.85); s.position.set(m.position.x, y + 0.95, m.position.z);
      m.userData.word = w; s.userData.word = w;
      T.built.add(m, s);
      T.fruits.push({ w, m, s, x: m.position.x, y, ph: R() * 6, shake: 0, gone: false });
    });
    // camera: lùi xa, nhìn lên tán để thấy hết quả
    const C = Core.CAM;
    this.cam = { yg: C.yawGoal, pg: C.pitchGoal, dg: C.distGoal, lg: C.lookYGoal };
    const tx = T.built.position.x, tz = T.built.position.z;
    let yaw = Math.atan2(S.T.pos.x - tx, S.T.pos.z - tz);
    // người đứng cách gốc ~8 m, quay mặt vào cây
    const sx = tx + Math.sin(yaw) * 8, sz = tz + Math.cos(yaw) * 8;
    if (this.ctx.canStand ? this.ctx.canStand(sx, sz) : true) { S.T.pos.x = sx; S.T.pos.z = sz; }
    S.trainer.rotation.y = yaw + Math.PI;
    this.view = { yaw, tx, tz };
    C.yawGoal = yaw; C.pitchGoal = THREE.MathUtils.degToRad(10); C.distGoal = 15; if ('lookYGoal' in C) C.lookYGoal = 0;
    this.ui.classList.add('show');
    this.renderUI();
    setTimeout(() => this.say(), 500);
  },
  /** 1 bài của khu (đổi mỗi ngày): ưu tiên bài đã học; 5 từ cần tìm + 3 quả gây nhiễu */
  async pickWords(cls) {
    const nodes = (this.ctx.nodesOf(cls) || []).filter(n => n.type === 'island' && n.words && n.words.length);
    if (!nodes.length) return null;
    const passed = new Set(this.ctx.passed());
    const learned = nodes.filter(n => passed.has(n.id));
    const R = seeded('wtree-lesson', dayKey(), cls);
    const node = (learned.length ? learned : nodes.slice(0, 1))[Math.floor(R() * (learned.length || 1))];
    const M = await meanings(), mean = M.get(node.id) || new Map();
    const uniq = a => [...new Set(a.map(w => String(w).trim()).filter(Boolean))];
    let pool = uniq(node.words).filter(w => mean.has(w));
    if (pool.length < NEED) pool = uniq(node.words);
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const targets = shuffle([...pool]).slice(0, NEED);
    // quả gây nhiễu: từ còn lại của bài, thiếu thì lấy bài khác cùng khu
    let extra = pool.filter(w => !targets.includes(w));
    if (extra.length < FRUITS - targets.length) extra = extra.concat(shuffle(uniq(nodes.flatMap(n => n.words))).filter(w => !targets.includes(w) && !extra.includes(w)));
    const fruits = shuffle([...targets, ...extra.slice(0, FRUITS - targets.length)]);
    const meanOf = w => mean.get(w) || [...M.values()].find(m => m.has(w))?.get(w) || '';
    return { node, words: targets, fruits, meanOf };
  },
  cur() { const A = this.active; return A ? A.words[A.found] : null; },
  say() { const w = this.cur(); if (w) this.ctx.speakEn(w); },
  renderUI() {
    const A = this.active; if (!A) return;
    const w = this.cur(), m = A.meanOf(w);
    this.ui.innerHTML = `<span class="ic">🌳</span><div class="tx"><div class="t1">Hái quả có chữ là từ này · bài ${esc(A.node.name || A.node.id)}</div>
      <div class="vi">${esc(m || '🔊 Nghe và tìm')}</div></div><span class="pg">🍎 ${A.found}/${A.words.length}</span>
      <button aria-label="Nghe lại" data-k="say">🔊</button><button class="x" data-k="x">Thôi</button>`;
    this.ui.querySelector('[data-k="say"]').onclick = () => this.say();
    this.ui.querySelector('[data-k="x"]').onclick = () => this.stop();
  },
  /** Chạm trong lúc hái: trả về true nếu đã xử lý */
  tap(ndc) {
    const A = this.active; if (!A) return false;
    this.ray.setFromCamera(ndc, Core.camera);
    const live = A.T.fruits.filter(f => !f.gone);
    const hit = this.ray.intersectObjects(live.flatMap(f => [f.m, f.s]), false)[0];
    if (!hit) return true;
    const f = live.find(o => o.m === hit.object || o.s === hit.object); if (!f) return true;
    const S = this.ctx.S, wp = f.m.getWorldPosition(new THREE.Vector3());
    if (f.w === this.cur()) {
      f.gone = true;
      const y0 = f.m.position.y;
      tween(0.7, k => { f.m.position.y = y0 - k * k * (y0 - 0.4); f.s.material.opacity = 1 - k; });
      sparkBurst(wp, [new THREE.Color('#ffe066'), new THREE.Color('#ffffff'), new THREE.Color(A.T.fruit)], 26, 0.7);
      this.ctx.sfx?.ok?.();
      this.ctx.speakEn(`Yes! ${f.w}.`);
      this.ctx.reward(KN_EACH, 0, 0);
      this.ctx.stamina.feed(S.leadData);
      A.found++;
      this.ctx.toast(`🍎 ${f.w} — ${A.meanOf(f.w)} · +${KN_EACH} KN · Pokémon hồi sức`);
      if (A.found >= A.words.length) { setTimeout(() => this.finish(), 900); return true; }
      this.renderUI();
      setTimeout(() => this.say(), 1300);
    } else {
      f.shake = 0.45;
      this.ctx.sfx?.miss?.();
      this.ctx.speakEn(`This is ${f.w}. Try again!`);
      this.ctx.toast(`🔎 Quả này là "${f.w}"${A.meanOf(f.w) ? ' — ' + A.meanOf(f.w) : ''}. Tìm tiếp nhé!`);
    }
    return true;
  },
  finish() {
    const A = this.active; if (!A) return;
    const st = this.state(); st.done[A.T.cls] = true;
    let stone = 0;
    if (!st.stone && Object.keys(st.done).length >= 3) { st.stone = true; stone = 1; }
    localStorage.setItem(KEY, JSON.stringify(st));
    this.ctx.reward(KN_ALL, DV_ALL, stone);
    this.ctx.stamina.fill(this.ctx.S.leadData);
    const top = A.T.built.position.clone().setY(A.T.built.position.y + 9);
    sparkBurst(top, [new THREE.Color('#ffe066'), new THREE.Color('#7fe3a0'), new THREE.Color('#ff7ac0')], 80, 1.6);
    glow(top, new THREE.Color('#fff4b0'), 6, 0.9, { grow: 1.6 });
    this.ctx.sfx?.win?.();
    setTimeout(() => this.ctx.speakEn('Well done! Great job!'), 600);
    this.ctx.toast(`🎉 Hái đủ ${A.words.length} quả! +${KN_ALL} KN +${DV_ALL} DV · Pokémon hồi đầy sức${stone ? ' · 💎 +1 Đá (đủ 3 cây hôm nay)' : ''}`);
    try { window.savePkmProgressToFirebase?.(); } catch (e) { /* lưu sau */ }
    this.stop();
  },
  stop() {
    const A = this.active; if (!A) return;
    const C = Core.CAM, c = this.cam;
    if (c) { C.yawGoal = c.yg; C.pitchGoal = c.pg; C.distGoal = c.dg; if ('lookYGoal' in C) C.lookYGoal = c.lg; }
    this.ui.classList.remove('show');
    A.T.cd = Core.time + 30;
    this.active = null;
    this.ctx.S.calm = 6;
  },
};
