/**
 * 3d-areas.js — 6 VÙNG ĐẶC THÙ theo hệ (chốt 01/12/2026). Pokémon ĐI CÙNG có 1 trong 3 hệ của vùng mới vào được
 * (Pokémon 2 hệ chỉ cần trùng 1). Đang BAY CAO thì bay qua được mọi vùng.
 *
 *   🌊 Biển hồ sâu (hồ có sẵn ở mọi khu): Nước / Băng / Rồng — Nước & Rồng lướt nước, Băng đóng băng mặt nước đi bộ lên
 *   ⛰️ Núi đá cao   (Núi tuyết)       : Đá / Giác Đấu / Thường
 *   🏜️ Hẻm núi sâu  (Hẻm đá đỏ)       : Bay / Siêu Linh / Tiên
 *   ☠️ Đầm lầy độc  (Đồng cỏ)          : Độc / Bọ / Cỏ
 *   🌑 Hang tối     (Vườn hoa)          : Ma / Bóng Tối / Điện
 *   🌋 Núi lửa      (Vùng hoang dã)     : Lửa / Đất / Thép
 *
 *  Mỗi vùng: cột mốc quanh mép + biển báo ghi hệ vào được, cảnh riêng, Pokémon hoang dã riêng (2–4★ đúng hệ),
 *  1 rương báu mỗi ngày (DV, đôi khi Đá Tiến Hoá). Vị trí cố định (tính 1 lần từ bản đồ), tránh xa bài / cổng / quảng trường.
 */
import { THREE, Core } from './3d-core.js';
import { ZONES, zoneByClass } from './3d-data-world.js';
import { species, SPECIES_COUNT } from './3d-data-species.js';
import { nearX, wrap } from './3d-world-noise.js';
import { emit, glow, sparkBurst } from './3d-skill.js';
import { dayKey, seeded } from './3d-daily.js';
import { Shared, CHEST_PER_AREA } from './3d-shared.js';
import { buildScene, softTex as softTex2, SHARED_TEX } from './3d-areas-scene.js';
import { species as spOf } from './3d-data-species.js';

export const TYPE_VI = { normal: 'Thường', fire: 'Lửa', water: 'Nước', electric: 'Điện', grass: 'Cỏ', ice: 'Băng', fighting: 'Giác Đấu', poison: 'Độc', ground: 'Đất',
  flying: 'Bay', psychic: 'Siêu Linh', bug: 'Bọ', rock: 'Đá', ghost: 'Ma', dragon: 'Rồng', dark: 'Bóng Tối', steel: 'Thép', fairy: 'Tiên' };
export const WATER_AREA = { key: 'deep', name: 'Biển hồ sâu', icon: '🌊', types: ['water', 'ice', 'dragon'], color: '#2f86d6' };
export const AREAS = [
  { key: 'mountain', cls: '4', name: 'Núi đá cao', icon: '⛰️', types: ['rock', 'fighting', 'normal'], color: '#9b8e78', R: 50 },
  { key: 'canyon', cls: '5', name: 'Hẻm núi sâu', icon: '🏜️', types: ['flying', 'psychic', 'fairy'], color: '#d2693a', R: 50 },
  { key: 'swamp', cls: '2', name: 'Đầm lầy độc', icon: '☠️', types: ['poison', 'bug', 'grass'], color: '#8e4bc8', R: 48 },
  { key: 'cave', cls: '6', name: 'Hang tối', icon: '🌑', types: ['ghost', 'dark', 'electric'], color: '#4b3a8a', R: 40 },
  { key: 'volcano', cls: null, name: 'Núi lửa', icon: '🌋', types: ['fire', 'ground', 'steel'], color: '#e2461f', R: 52 },
];
/** màu nền từng vùng */
const TINT = { volcano: '#3a1c12', swamp: '#3e4420', cave: '#2a2040', mountain: '#8d8778', canyon: '#a0532c' };
let SOFT = null;
/** vân tròn trắng mờ dần ra mép (dùng làm alpha cho mảng nền / vũng) */
function softTex() {
  if (SOFT) return SOFT;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 10, 64, 64, 63);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.75, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  SOFT = new THREE.CanvasTexture(c);
  return SOFT;
}
export const CHEST_REWARD = { dvMin: 20, dvMax: 40, stoneRate: 0.25, eggRate: 0.35 };   // 03/12: 35% có trứng Pokémon
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const typesTxt = A => A.types.map(t => TYPE_VI[t]).join(' / ');

/** Các vùng Pokémon có id vào được (cho thẻ Pokédex) */
export function areasFor(id) {
  const s = species(id); if (!s) return [];
  return [WATER_AREA, ...AREAS].filter(A => A.types.some(t => s.types.includes(t)));
}

export const Areas = {
  list: [], placed: false, inside: null, hintT: 0,
  /** ctx = { S, H, world, toast, leadTypes() → [...], flying() → bool, lessonSpots() → [{x,z}], onChest(rew), spawnIn(area) } */
  init(ctx) { this.ctx = ctx; },

  /** Tìm chỗ đặt mỗi vùng (1 lần): xa bài, cổng, quảng trường, nước; mặt đất đi được */
  place() {
    if (this.placed || !this.ctx.world) return;
    const W = this.ctx.world, spots = this.ctx.lessonSpots(), gates = W.gates || [];
    const far = (x, z, R) => {
      let m = 1e9;
      for (const s of spots) m = Math.min(m, Math.hypot(wrap(s.x - x), wrap(s.z - z)));
      for (const g of gates) m = Math.min(m, Math.hypot(wrap(g.x - x), wrap(g.z - z)));
      m = Math.min(m, Math.hypot(wrap(x), wrap(z)) - 96);   // tránh thành phố (bán kính 70)
      for (const o of this.list) m = Math.min(m, Math.hypot(wrap(o.x - x), wrap(o.z - z)) - o.R - 15);
      for (const it of (W.landmarks?.items || [])) m = Math.min(m, Math.hypot(wrap(it.x - x), wrap(it.z - z)) - 14);   // tránh cối xay gió, hải đăng, tàn tích…
      for (const it of (this.ctx.avoid ? this.ctx.avoid() : [])) m = Math.min(m, Math.hypot(wrap(it.x - x), wrap(it.z - z)) - 16);   // tránh Cây Thế Giới
      return m - R;
    };
    for (const A of AREAS) {
      const Z = A.cls ? zoneByClass(A.cls) : null;
      let best = null;
      if (Z) {
        for (let r = 40; r <= 170; r += 6) for (let k = 0; k < 36; k++) {
          const a = k / 36 * Math.PI * 2, x = Z.x + Math.cos(a) * r, z = Z.z + Math.sin(a) * r;
          const sc = this.score(x, z, A, far, W, Z.key);
          if (sc > -1e8 && (!best || sc > best.sc)) best = { x, z, sc };
        }
      } else {
        // núi lửa: vùng hoang dã giữa 2 khu
        for (let r = 340; r <= 450; r += 8) for (let k = 0; k < 40; k++) {
          const a = k / 40 * Math.PI * 2 + Math.PI / ZONES.length, x = Math.cos(a) * r, z = Math.sin(a) * r;
          const sc = this.score(x, z, A, far, W, 'wild');
          if (sc > -1e8 && (!best || sc > best.sc)) best = { x, z, sc };
        }
      }
      if (best) this.list.push({ ...A, x: wrap(best.x), z: wrap(best.z), built: null, minis: [] });
    }
    this.placed = true;
  },
  score(x, z, A, far, W, zoneKey) {
    const zk = W.zoneAt(x, z).key;
    if (zk !== zoneKey) return -1e9;
    if (W.zoneAt(x + A.R * 0.8, z).key !== zoneKey || W.zoneAt(x - A.R * 0.8, z).key !== zoneKey || W.zoneAt(x, z + A.R * 0.8).key !== zoneKey || W.zoneAt(x, z - A.R * 0.8).key !== zoneKey) return -1e9;
    // phần lớn vùng phải là đất (không phải hồ)
    let land = 0;
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; if (this.ctx.H(x + Math.cos(a) * A.R * 0.85, z + Math.sin(a) * A.R * 0.85) > W.waterY + 0.2) land++; }
    if (land < 11 || this.ctx.H(x, z) < W.waterY + 0.3) return -1e9;
    return far(x, z, A.R);
  },

  /** Vùng chứa điểm (x,z) */
  at(x, z) {
    for (const A of this.list) if (Math.hypot(nearX(A.x, x) - x, nearX(A.z, z) - z) < A.R) return A;
    return null;
  },
  /** Vật cản trong vùng (núi, đá to, cây, dung nham, vách hang…) — áp dụng cho cả người được vào */
  blocked(x, z) {
    if (this.ctx.flying()) return false;
    for (const A of this.list) {
      const b = A.built; if (!b) continue;
      const ax = nearX(A.x, x), az = nearX(A.z, z), dx = x - ax, dz = z - az, d = Math.hypot(dx, dz);
      if (d > A.R + 3) continue;
      if (b.wall && d > b.wall.r0 && d < b.wall.r1) {
        const da = Math.atan2(Math.sin(Math.atan2(dz, dx) - b.wall.gapA), Math.cos(Math.atan2(dz, dx) - b.wall.gapA));
        if (Math.abs(da) > b.wall.gapW / 2) return true;
      }
      const lx = A.x + dx, lz = A.z + dz;
      for (const o of b.obstacles) if ((o.x - lx) ** 2 + (o.z - lz) ** 2 < o.r * o.r) return true;
    }
    return false;
  },
  allowed(A) {
    if (!A) return true;
    if (this.ctx.flying()) return true;
    const t = this.ctx.leadTypes();
    return A.types.some(x => t.includes(x));
  },
  /** Bị chặn ở mép vùng → nhắc (tối đa 1 lần / 4 giây) */
  hint(A) {
    if (this.hintT > 0 || !A) return;
    this.hintT = 4;
    this.ctx.toast(`${A.icon} ${A.name} — cần Pokémon hệ ${typesTxt(A)} đi cùng mới vào được.`);
  },
  /** Loài hoang dã của vùng (đổi mỗi ngày): 1–3★ có hệ của vùng (03/12: 4★ chỉ còn 1 con/khu/ngày, xem 3d-world.js) */
  pool(A) {
    if (A._pool && A._poolDay === dayKey()) return A._pool;
    const all = [];
    for (let id = 1; id <= SPECIES_COUNT; id++) { const s = species(id); if (s && !s.legend && s.stars >= 1 && s.stars <= 3 && s.types.some(t => A.types.includes(t))) all.push(s); }
    const rnd = seeded('area', A.key, dayKey());
    const pick = [];
    const by = st => all.filter(s => s.stars === st);
    [[1, 2], [2, 3], [3, 3]].forEach(([st, n]) => { const L = by(st); for (let i = 0; i < n && L.length; i++) pick.push(L.splice(Math.floor(rnd() * L.length), 1)[0].id); });
    A._pool = pick; A._poolDay = dayKey();
    return pick;
  },
  chestOpened(A) { try { const o = JSON.parse(localStorage.getItem('t3d_chest') || '{}'); return o.day === dayKey() && (o.keys || []).includes(A.key); } catch (e) { return false; } },
  markChest(A) {
    let o = {}; try { o = JSON.parse(localStorage.getItem('t3d_chest') || '{}'); } catch (e) { /* */ }
    if (o.day !== dayKey()) o = { day: dayKey(), keys: [] };
    o.keys.push(A.key); localStorage.setItem('t3d_chest', JSON.stringify(o));
  },
  markers() { return this.list.map(A => ({ x: A.x, z: A.z, R: A.R, color: A.color, icon: A.icon, name: A.name, types: typesTxt(A) })); },

  update(dt) {
    if (!this.ctx || !this.ctx.world) return;
    if (!this.placed) this.place();
    this.hintT = Math.max(0, this.hintT - dt);
    const P = this.ctx.S.T.pos;
    let inside = null;
    for (const A of this.list) {
      const ax = nearX(A.x, P.x), az = nearX(A.z, P.z), d = Math.hypot(ax - P.x, az - P.z);
      if (d < 150 && !A.built) this.build(A);
      else if (d > 190 && A.built) this.unbuild(A);
      if (A.built) {
        A.built.group.position.set(ax - A.x, 0, az - A.z);           // thế giới nối vòng
        this.animate(A, dt, ax, az);
        // rương
        if (A.built.chest && !A.built.chest.userData.open && !(A.built.denyT > Core.time) && Math.hypot(A.built.cx + ax - A.x - P.x, A.built.cz + az - A.z - P.z) < 1.8 && this.allowed(A)) this.openChest(A);
      }
      if (d < A.R) inside = A;
      // Pokémon hoang dã riêng của vùng
      if (d < A.R + 40 && this.allowed(A)) { A.minis = A.minis.filter(m => m && !m.hidden && this.ctx.S.minis.includes(m)); if (A.minis.length < 5 && Math.random() < dt * 0.5) { const m = this.ctx.spawnIn(A); if (m) A.minis.push(m); } }
    }
    if (inside !== this.inside) {
      if (inside) this.ctx.toast(`${inside.icon} Vào ${inside.name}! Pokémon hệ ${typesTxt(inside)} sống ở đây${this.chestOpened(inside) || Shared.myChestToday() ? '' : Shared.chestLeft(inside.key) ? ` · còn ${Shared.chestLeft(inside.key)}/${CHEST_PER_AREA} rương báu 🎁 (ai tới trước được trước)` : ' · rương hôm nay đã hết'}.`);
      this.inside = inside;
    }
    // ── biển cảnh báo khi tới gần vùng mà Pokémon đi cùng không đúng hệ ──
    let near = null, nd = 1e9;
    for (const A of this.list) { const d = Math.hypot(nearX(A.x, P.x) - P.x, nearX(A.z, P.z) - P.z); if (d < A.R + 12 && d < nd && !this.allowed(A)) { near = A; nd = d; } }
    this.banner(near);
    this.overlay(this.ctx.S.battle ? null : inside);
    // hang: đứng trong hang thì ẩn mái
    for (const A of this.list) if (A.built && A.built.roof && A.built.roof.shell) A.built.roof.shell.visible = A !== inside;
  },

  /** Các Pokémon trong Túi vào được vùng A */
  fitInBag(A) {
    let inv = []; try { inv = JSON.parse(localStorage.getItem('pkm_inventory')) || []; } catch (e) { /* */ }
    return inv.filter(p => { const sp = spOf(p.id); return sp && A.types.some(t => sp.types.includes(t)); }).map(p => p.nickname || p.name);
  },
  banner(A) {
    let el = document.getElementById('area-banner');
    if (!A) { if (el) el.classList.remove('show'); this._bn = null; return; }
    if (!el) {
      el = document.createElement('div'); el.id = 'area-banner'; el.className = 'map-only';
      document.body.appendChild(el);
      const st = document.createElement('style');
      st.textContent = `#area-banner { position: fixed; left: 50%; top: 74px; transform: translate(-50%, -20px); z-index: 40; width: min(520px, 92vw); background: #fff8e6; color: #3a2a16;
        border: 3px solid #e2461f; border-radius: 16px; padding: 10px 14px; box-shadow: 0 8px 22px rgba(0,0,0,.3); opacity: 0; pointer-events: none; transition: opacity .25s, transform .25s; }
        #area-banner.show { opacity: 1; transform: translate(-50%, 0); pointer-events: auto; }
        #area-banner b { display: block; font-size: 16px; } #area-banner p { margin: 4px 0 0; font-size: 13px; line-height: 1.4; }
        #area-banner .ab-t { display: inline-block; padding: 1px 8px; margin: 2px 2px 0 0; border-radius: 99px; background: #ffe0c2; font-weight: 800; font-size: 12px; }
        #area-banner button { margin-top: 6px; height: 34px; padding: 0 14px; border-radius: 10px; background: #ffcb05; color: #3a2400; font-weight: 900; }
        body.in-battle #area-banner { display: none; }`;
      document.head.appendChild(st);
    }
    if (this._bn === A.key) return;
    this._bn = A.key;
    const fit = this.fitInBag(A);
    el.style.borderColor = A.color;
    el.innerHTML = `<b>${A.icon} ${A.name} — chưa vào được!</b>
      <p>Chỉ vào được khi Pokémon <u>đi cùng</u> thuộc hệ: ${A.types.map(t => `<span class="ab-t">${TYPE_VI[t]}</span>`).join('')}</p>
      <p>${fit.length ? `Trong Túi bạn có: <b style="display:inline">${fit.slice(0, 4).join(', ')}</b> — mở Túi chọn con đó đi cùng nhé.` : 'Bạn chưa có Pokémon hệ này — thử bắt ở vùng hoang dã hoặc khu khác. Hoặc bay cao trên lưng Pokémon hệ Bay để vượt qua.'}</p>
      ${fit.length ? '<button id="ab-bag">🎒 Mở Túi</button>' : ''}`;
    const b = el.querySelector('#ab-bag'); if (b) b.onclick = () => document.dispatchEvent(new CustomEvent('t3d:openbag', { detail: {} }));
    el.classList.add('show');
  },
  /** Lớp màu phủ màn hình khi đang ở trong vùng (hang tối: tối om, chỉ sáng quanh mình) */
  overlay(A) {
    let el = document.getElementById('area-fx');
    if (!el) { el = document.createElement('div'); el.id = 'area-fx'; el.style.cssText = 'position:fixed;inset:0;z-index:4;pointer-events:none;opacity:0;transition:opacity .8s'; document.body.appendChild(el); }
    const key = A ? A.key : null;
    if (this._ov === key && key !== 'cave') return;
    this._ov = key;
    if (!A) { el.style.opacity = '0'; return; }
    const elec = (this.ctx.leadTypes() || []).includes('electric');
    const bg = {
      cave: `radial-gradient(circle at 50% 60%, rgba(0,0,0,0) 0, rgba(0,0,0,0) ${elec ? 30 : 20}vmin, rgba(5,3,15,.78) ${elec ? 52 : 38}vmin, rgba(3,2,10,.9) 75vmin)`,
      swamp: 'radial-gradient(circle at 50% 55%, rgba(120,170,70,.06), rgba(70,40,110,.38) 75%)',
      volcano: 'radial-gradient(circle at 50% 55%, rgba(255,120,30,.05), rgba(140,30,0,.35) 80%)',
      mountain: 'radial-gradient(circle at 50% 50%, rgba(220,235,255,0), rgba(200,220,255,.3) 85%)',
      canyon: 'radial-gradient(circle at 50% 50%, rgba(255,170,90,0), rgba(170,70,20,.28) 85%)',
    }[key];
    el.style.background = bg; el.style.opacity = '1';
  },

  // ───────────────────────── Dựng cảnh ─────────────────────────
  build(A) {
    const H = this.ctx.H, col = new THREE.Color(A.color);
    const Z = A.cls ? zoneByClass(A.cls) : { x: 0, z: 0 };
    const sa = Math.atan2(wrap(Z.z - A.z), wrap(Z.x - A.x));          // lối vào: về phía tâm khu
    const sc = buildScene(A, { H, world: this.ctx.world, entryAngle: sa });
    const g = sc.group, R = A.R;
    // cột mốc quanh mép (InstancedMesh) — chừa lối vào
    const N = Math.round(R * 2 * Math.PI / 5);
    const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.15, 1.5, 6), new THREE.MeshLambertMaterial({ color: '#5a4630' }), N);
    const caps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: col }), N);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2, x = A.x + Math.cos(a) * (R + 0.8), z = A.z + Math.sin(a) * (R + 0.8), h = H(x, z);
      const near = Math.abs(Math.atan2(Math.sin(a - sa), Math.cos(a - sa))) < 0.12;
      m4.makeTranslation(x, near ? -50 : h + 0.75, z); posts.setMatrixAt(i, m4);
      m4.makeTranslation(x, near ? -50 : h + 1.6, z); caps.setMatrixAt(i, m4);
    }
    g.add(posts, caps);
    const sx = A.x + Math.cos(sa + 0.1) * (R + 3), sz = A.z + Math.sin(sa + 0.1) * (R + 3);
    g.add(this.sign(A, sx, H(sx, sz), sz, sa));
    const chest = this.chest(this.chestOpened(A) || Shared.chestLeft(A.key) === 0);
    chest.position.set(sc.cx, H(sc.cx, sc.cz), sc.cz); g.add(chest);
    Core.scene.add(g);
    A.built = { ...sc, chest, t: 0, sa };
  },
  unbuild(A) {
    const b = A.built; if (!b) return;
    Core.scene.remove(b.group);
    const keep = new Set([SOFT, ...SHARED_TEX()]);
    b.group.traverse(o => { o.geometry?.dispose?.(); if (o.material) [].concat(o.material).forEach(m => { if (m.map && !keep.has(m.map)) m.map.dispose(); m.dispose?.(); }); });
    A.built = null;
  },
  sign(A, x, h, z, ang) {
    const g = new THREE.Group();
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
    const c = cv.getContext('2d');
    c.fillStyle = '#f4e3bf'; c.fillRect(0, 0, 512, 256); c.strokeStyle = A.color; c.lineWidth = 16; c.strokeRect(8, 8, 496, 240);
    c.fillStyle = '#3a2a16'; c.textAlign = 'center';
    c.font = '900 64px system-ui, "Apple Color Emoji", sans-serif'; c.fillText(`${A.icon} ${A.name}`, 256, 100);
    c.font = '700 34px system-ui, sans-serif'; c.fillText('Cần Pokémon hệ', 256, 160); c.fillText(typesTxt(A), 256, 205);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), new THREE.MeshBasicMaterial({ map: tex }));
    board.position.y = 2.2;
    const back = board.clone(); back.rotation.y = Math.PI; g.add(back);     // mặt sau: chữ vẫn đúng chiều
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.2, 6), new THREE.MeshLambertMaterial({ color: '#5a4630' }));
    pole.position.y = 1.1;
    g.add(board, pole);
    g.position.set(x, h, z); g.rotation.y = -ang + Math.PI / 2;
    return g;
  },
  chest(open) {
    const g = new THREE.Group();
    const wood = new THREE.MeshLambertMaterial({ color: '#8a5a2b' }), gold = new THREE.MeshLambertMaterial({ color: '#ffcb05' });
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.6, 0.75), wood); box.position.y = 0.3;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.22, 0.77), gold); lid.position.y = 0.71;
    if (open) { lid.position.set(0, 0.9, -0.35); lid.rotation.x = -1.1; }
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.62, 0.78), gold); band.position.y = 0.31;
    g.add(box, lid, band);
    g.userData = { open, lid };
    return g;
  },
  /** 03/12: mỗi vùng mỗi ngày chỉ CHEST_PER_AREA rương (ai tới trước được trước), mỗi người 1 rương/ngày (3d-shared.js) */
  async openChest(A) {
    const b = A.built; if (!b || b.busy) return;
    b.busy = true;
    const r = await Shared.openChest(A.key);
    b.busy = false;
    if (!r.ok) { b.denyT = Core.time + 10; this.ctx.toast('🔒 ' + r.reason); return; }
    if (!A.built) return;
    const ch = b.chest;
    ch.userData.open = true;
    const lid = ch.userData.lid; lid.position.set(0, 0.9, -0.35); lid.rotation.x = -1.1;
    const p = ch.getWorldPosition(V()); p.y += 0.9;
    glow(p, new THREE.Color('#ffe28a'), 2.5, 0.6, { grow: 1.6 });
    sparkBurst(p, [new THREE.Color('#ffe28a'), new THREE.Color('#ffffff')], 40, 1);
    this.markChest(A);
    const rew = { dv: CHEST_REWARD.dvMin + Math.floor(Math.random() * (CHEST_REWARD.dvMax - CHEST_REWARD.dvMin + 1)) };
    if (Math.random() < CHEST_REWARD.stoneRate) rew.stone = 1;
    if (Math.random() < CHEST_REWARD.eggRate) { const P = this.pool(A); if (P.length) rew.egg = P[Math.floor(Math.random() * P.length)]; }
    this.ctx.onChest(rew, A);
  },
  animate(A, dt, ax, az) {
    const b = A.built; b.t += dt;
    const ox = ax - A.x, oz = az - A.z, H = this.ctx.H;
    if (!Core.fxK || Core.fxK > 0.2) {
      b.emT = (b.emT || 0) - dt;
      if (b.emT <= 0) {
        b.emT = 0.35;
        const cols = [new THREE.Color(A.color), new THREE.Color('#ffffff')];
        const f = b.fx[Math.floor(Math.random() * b.fx.length)];
        if (f) {
          const px = f.x + ox + (Math.random() - 0.5) * f.r, pz = f.z + oz + (Math.random() - 0.5) * f.r, py = (f.top != null ? H(f.x, f.z) + f.top : H(f.x, f.z)) + 0.1;
          if (A.key === 'volcano') emit({ pos: V(px, py, pz), count: f.smoke ? 6 : 3, dir: V(0, 1, 0), cone: 0.3, speed: [1, 2.2], colors: f.smoke ? [new THREE.Color('#4a4040'), new THREE.Color('#ff7a2a')] : [new THREE.Color('#ff9a2a'), new THREE.Color('#ffd23a')], life: [0.8, 1.6], size: f.smoke ? [0.6, 1.4] : [0.25, 0.05], gravity: -0.5, drag: 0.8 });
          else if (A.key === 'swamp') emit({ pos: V(px, py, pz), count: 3, dir: V(0, 1, 0), cone: 0.4, speed: [0.3, 0.7], colors: [new THREE.Color('#b56be0'), new THREE.Color('#7a3aa8')], life: [0.8, 1.3], size: [0.18, 0.3], gravity: -0.4 });
          else if (A.key === 'cave') emit({ pos: V(px, py + 0.5, pz), count: 2, cone: 1, speed: [0.2, 0.5], colors: cols, life: [0.8, 1.4], size: [0.14, 0.02], gravity: -0.2 });
        }
        if (A.key === 'canyon' || A.key === 'mountain') emit({ pos: V(A.x + ox + (Math.random() - 0.5) * A.R, H(A.x, A.z) + 0.3, A.z + oz + (Math.random() - 0.5) * A.R), count: 3, dir: V(1, 0.2, 0), cone: 0.5, speed: [1, 2], colors: [new THREE.Color(A.key === 'canyon' ? '#d9a07a' : '#e8e4dc')], life: [1, 1.6], size: [0.4, 0.8], gravity: 0, drag: 0.5 });
      }
    }
    b.group.traverse(o => { if (o.userData && o.userData.float) o.position.y = o.userData.y0 + Math.sin(b.t * 1.2 + o.userData.ph) * 0.4; });
    const rf = b.roof || {};
    if (rf.mist) for (const m of rf.mist) { const u = m.userData; m.position.x = u.x0 + Math.sin(b.t * u.sp + u.ph) * 3; m.position.z = u.z0 + Math.cos(b.t * u.sp * 0.8 + u.ph) * 3; m.position.y = H(u.x0, u.z0) + 0.9 + Math.sin(b.t + u.ph) * 0.2; m.material.opacity = 0.18 + Math.sin(b.t * 0.7 + u.ph) * 0.08; }
    if (rf.lava) { rf.lava.map.offset.y = -b.t * 0.05; rf.lava.opacity = 0.88 + Math.sin(b.t * 3) * 0.08; }
    // vật cao che giữa camera và người chơi → mờ đi
    b.occT = (b.occT || 0) - dt;
    if (b.occT <= 0 && b.occ.length) {
      b.occT = 0.15;
      const cam = Core.camera.position, P = this.ctx.S.T.pos;
      const dx = P.x - cam.x, dz = P.z - cam.z, L2 = dx * dx + dz * dz || 1;
      for (const m of b.occ) {
        const mx = (m.userData.wx ?? m.position.x) + ox, mz = (m.userData.wz ?? m.position.z) + oz;
        const t = Math.max(0, Math.min(1, ((mx - cam.x) * dx + (mz - cam.z) * dz) / L2));
        const d = Math.hypot(cam.x + dx * t - mx, cam.z + dz * t - mz);
        const want = t > 0.05 && t < 0.98 && d < 2.6 + (m.geometry.boundingSphere?.radius || 1) * 0.6 ? 0.25 : 1;
        m.material.opacity += (want - m.material.opacity) * 0.5;
        m.material.depthWrite = m.material.opacity > 0.9;
      }
    }
  },
};
