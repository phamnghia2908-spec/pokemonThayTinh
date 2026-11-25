/**
 * 3d-char-gear.js — Vẽ TRANG PHỤC 3D lên nhân vật chibi (3d-char.js).
 *
 *  Mỗi ô gắn vào đúng khớp: Mũ → đầu · Áo giáp (+ đệm vai) → thân · Áo choàng → sau lưng (bay khi chạy)
 *  · Găng tay → 2 tay · Thắt lưng → eo · Giày → 2 chân · Khuyên tai → 2 tai · Bóng → đeo ở hông
 *  (và đổi màu quả bóng khi ném).
 *  Màu theo hạng: Bạc → Vàng → Đỏ → Cam → Tím → Cầu vồng; hạng càng cao càng phát sáng.
 *  Cầu vồng đổi màu lấp lánh liên tục.
 */
import { THREE } from './3d-core.js';
import { itemOf } from './3d-data-gear.js';

const MATS = new Map();
const rainbowMats = [];
let hueT = 0;
/** Vật liệu theo hạng (dùng chung) — lite = máy bạn khác (Lambert cho nhẹ) */
export function rankMat(rank, lite = false, part = 'main') {
  const trans = lite === 'T';                    // nhân vật của mình: vẽ sau bóng mờ xuyên cây
  if (trans) lite = false;
  const k = rank.id + (lite ? 'L' : trans ? 'T' : 'S') + part;
  if (MATS.has(k)) return MATS.get(k);
  const col = part === 'dark' ? rank.dark : rank.color;
  const metal = rank.id === 'silver' || rank.id === 'gold' ? 0.75 : 0.35;
  const m = lite
    ? new THREE.MeshLambertMaterial({ color: col, emissive: col, emissiveIntensity: rank.glow * 0.5 })
    : new THREE.MeshStandardMaterial({ color: col, metalness: metal, roughness: 0.32, emissive: col, emissiveIntensity: rank.glow * 0.45 });
  if (trans) m.transparent = true;
  if (part === 'cloth') { m.side = THREE.DoubleSide; if (!lite) { m.metalness = 0.05; m.roughness = 0.7; } }
  if (rank.rainbow) { m.userData.rainbowOff = part === 'dark' ? 0.5 : part === 'cloth' ? 0.25 : 0; rainbowMats.push(m); }
  MATS.set(k, m);
  return m;
}
/** Gọi mỗi khung hình (1 lần) để cầu vồng đổi màu */
export function tickGear(dt) {
  if (!rainbowMats.length) return;
  hueT = (hueT + dt * 0.18) % 1;
  for (const m of rainbowMats) {
    m.color.setHSL((hueT + m.userData.rainbowOff) % 1, 0.85, 0.58);
    m.emissive.copy(m.color);
  }
}

const S = (r, w = 14, h = 10, ...a) => new THREE.SphereGeometry(r, w, h, ...a);
const mesh = (geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz); m.castShadow = true; return m;
};

// ───────────────────────── Hình từng món ─────────────────────────
const BUILD = {
  helmet(r, L, add) {
    const g = new THREE.Group();
    g.add(mesh(S(0.385, 20, 10, 0, Math.PI * 2, 0, 1.22), rankMat(r, L), 0, 0.37, -0.01));
    g.add(mesh(new THREE.BoxGeometry(0.06, 0.08, 0.5), rankMat(r, L, 'dark'), 0, 0.74, -0.02, 1, 1, 1, 0.15));        // mào giữa
    g.add(mesh(new THREE.TorusGeometry(0.355, 0.028, 6, 28), rankMat(r, L, 'dark'), 0, 0.5, -0.01, 1, 1, 1, Math.PI / 2)); // vành
    g.add(mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 16), rankMat(r, L, 'dark'), 0, 0.62, 0.3, 1, 1, 1, 1.15)); // huy hiệu trán
    if (r.glow >= 0.35) g.add(mesh(new THREE.ConeGeometry(0.05, 0.22, 8), rankMat(r, L), 0, 0.86, 0.12, 1, 1, 1, 0.3));
    add('head', g);
  },
  armor(r, L, add) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.215, 0.255, 0.38, 16, 1, true), rankMat(r, L), 0, 0.82, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 16), rankMat(r, L, 'dark'), 0, 0.86, 0.225, 1, 1, 1, Math.PI / 2 - 0.12));
    for (const sx of [1, -1]) g.add(mesh(S(0.12, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), rankMat(r, L), sx * 0.25, 0.97, 0, 1.1, 0.75, 1.1, 0, 0, sx * -0.35));
    add('torso', g);
  },
  cloak(r, L, add) {
    const pivot = new THREE.Group(); pivot.position.set(0, 1.0, -0.08);
    const geo = new THREE.CylinderGeometry(0.34, 0.42, 0.6, 14, 3, true, Math.PI * 0.68, Math.PI * 0.64);
    const c = mesh(geo, rankMat(r, L, 'cloth'), 0, -0.3, 0);
    pivot.add(c);
    pivot.add(mesh(new THREE.TorusGeometry(0.2, 0.03, 6, 18, Math.PI), rankMat(r, L, 'dark'), 0, 0.0, 0.08, 1, 1, 1, Math.PI / 2 + 0.2, 0, 0));
    pivot.userData.cloak = true;
    add('torso', pivot);
  },
  gloves(r, L, add) {
    for (const side of ['aL', 'aR']) {
      const g = new THREE.Group();
      g.add(mesh(S(0.098, 12, 10), rankMat(r, L), 0, -0.365, 0.01));
      g.add(mesh(new THREE.CylinderGeometry(0.085, 0.078, 0.09, 12), rankMat(r, L, 'dark'), 0, -0.285, 0));
      add(side, g);
    }
  },
  belt(r, L, add) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.TorusGeometry(0.245, 0.032, 8, 28), rankMat(r, L, 'dark'), 0, 0.63, 0, 1, 1, 1, Math.PI / 2));
    g.add(mesh(new THREE.BoxGeometry(0.11, 0.08, 0.04), rankMat(r, L), 0, 0.63, 0.25));
    add('torso', g);
  },
  shoes(r, L, add) {
    for (const side of ['lL', 'lR']) {
      const g = new THREE.Group();
      g.add(mesh(S(0.112, 12, 8), rankMat(r, L), 0, -0.425, 0.045, 0.95, 0.68, 1.42));
      g.add(mesh(new THREE.CylinderGeometry(0.098, 0.105, 0.14, 12), rankMat(r, L, 'dark'), 0, -0.33, 0));
      add(side, g);
    }
  },
  earring(r, L, add) {
    const g = new THREE.Group();
    for (const sx of [1, -1]) g.add(mesh(new THREE.OctahedronGeometry(0.045), rankMat(r, L), sx * 0.355, 0.2, 0.02));
    add('head', g);
  },
  weapon(r, L, add) {
    const g = new THREE.Group();
    g.add(mesh(S(0.07, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), rankMat(r, L), 0, 0, 0));
    g.add(mesh(S(0.07, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#f5f5f2', transparent: L === 'T' }), 0, 0, 0));
    g.add(mesh(new THREE.TorusGeometry(0.07, 0.008, 4, 16), new THREE.MeshLambertMaterial({ color: '#1b1b22', transparent: L === 'T' }), 0, 0, 0, 1, 1, 1, Math.PI / 2));
    g.position.set(0.23, 0.6, 0.1); g.rotation.set(0.3, 0.6, 0);
    add('torso', g);
  },
};

/**
 * Mặc trang phục cho nhân vật. eq = { ô: id } (pkm_equipped). Gọi lại là thay toàn bộ.
 * Trả về nhóm hàm update(dt, speed) để áo choàng bay theo tốc độ.
 */
export function dressChibi(chibi, eq, lite = false) {
  (chibi._gear || []).forEach(o => o.parent && o.parent.remove(o));
  chibi._gear = [];
  chibi._cloak = null;
  const P = chibi.parts;
  const add = (part, obj) => {
    const host = P[part].pivot;
    obj.traverse(o => { if (o.isMesh && chibi.opts.xray) { o.renderOrder = 15; } });
    host.add(obj); chibi._gear.push(obj);
    if (obj.userData.cloak) chibi._cloak = obj;
  };
  const mode = lite ? true : chibi.opts.xray ? 'T' : false;
  for (const [slot, id] of Object.entries(eq || {})) {
    const it = itemOf(id);
    if (!it || it.slot.id !== slot || !BUILD[slot]) continue;
    BUILD[slot](it.rank, mode, add);
  }
  chibi.gearUpdate = (dt, speed) => {
    const c = chibi._cloak; if (!c) return;
    const want = Math.min(0.75, 0.08 + speed * 0.12) + Math.sin(chibi.t * 7) * 0.03 * Math.min(1, speed);
    c.rotation.x += (want - c.rotation.x) * Math.min(1, dt * 6);
  };
  const w = eq && itemOf(eq.weapon);
  chibi.ballColor = w ? w.rank : null;
}
