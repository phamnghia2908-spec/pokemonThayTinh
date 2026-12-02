/**
 * 3d-room-kit.js — Bộ "đồ dựng" cho các phòng của Ngôi nhà Từ vựng (vẽ bằng code, khối đơn giản dễ thương).
 *
 *  Mỗi hàm trả về THREE.Group, đáy đặt ở y = 0, mặt trước hướng +z. Phòng mới chỉ cần gọi tên đồ
 *  (VD kind: 'ball', color: '#e53935') trong file 3d-room-<tên>.js — không cần sửa file này,
 *  trừ khi muốn thêm loại đồ vật mới (thêm 1 hàm vào KIT là xong).
 */
import { THREE } from './3d-core.js';

const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.65, metalness: 0, ...o });
function box(g, w, h, d, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c)); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; }
function cyl(g, rt, rb, h, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 16) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), M(c)); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; }
function sph(g, r, c, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), M(c)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); g.add(m); return m; }
function cone(g, r, h, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 12) { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), M(c)); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; }
const darker = (c, k = 0.7) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();

export const KIT = {
  // ── đồ đạc ──
  desk(g, c = '#c08a55') { box(g, 1.2, 0.06, 0.62, c, 0, 0.72, 0); for (const sx of [-0.55, 0.55]) for (const sz of [-0.26, 0.26]) box(g, 0.05, 0.7, 0.05, darker(c), sx, 0.35, sz); },
  table(g, c = '#d9a066') { cyl(g, 0.55, 0.55, 0.06, c, 0, 0.62, 0, 0, 0, 0, 24); cyl(g, 0.06, 0.08, 0.6, darker(c), 0, 0.31, 0); cyl(g, 0.3, 0.3, 0.03, darker(c), 0, 0.015, 0); },
  chair(g, c = '#4f8fd6') { box(g, 0.44, 0.05, 0.44, c, 0, 0.45, 0); box(g, 0.44, 0.42, 0.05, c, 0, 0.68, -0.2); for (const sx of [-0.19, 0.19]) for (const sz of [-0.19, 0.19]) box(g, 0.04, 0.45, 0.04, darker(c), sx, 0.225, sz); },
  board(g) { box(g, 2.7, 1.25, 0.06, '#8d6e63'); box(g, 2.55, 1.1, 0.07, '#2e5d46', 0, 0, 0.01); box(g, 2.7, 0.06, 0.16, '#8d6e63', 0, -0.62, 0.06); g.children.forEach(m => { m.position.y += 1.55; }); },
  shelf(g, c = '#b9825a') { for (const y of [0.02, 0.6, 1.2]) box(g, 1.4, 0.05, 0.35, c, 0, y, 0); for (const sx of [-0.68, 0.68]) box(g, 0.05, 1.25, 0.35, darker(c), sx, 0.62, 0); },
  bed(g, c = '#7ec8e3') { box(g, 1.0, 0.35, 1.9, '#b9825a', 0, 0.18, 0); box(g, 0.95, 0.14, 1.85, c, 0, 0.42, 0); box(g, 0.6, 0.12, 0.3, '#ffffff', 0, 0.55, -0.7); box(g, 1.0, 0.7, 0.08, '#b9825a', 0, 0.35, -0.95); },
  toybox(g, c = '#ef6c57') { box(g, 0.8, 0.45, 0.5, c, 0, 0.225, 0); box(g, 0.84, 0.06, 0.54, darker(c), 0, 0.47, 0); },
  window(g) { box(g, 1.3, 1.0, 0.06, '#ffffff'); const gl = box(g, 1.15, 0.85, 0.07, '#9fd8ff'); gl.material.emissive = new THREE.Color('#bfe8ff'); gl.material.emissiveIntensity = 0.6; box(g, 0.04, 0.85, 0.08, '#ffffff'); box(g, 1.15, 0.04, 0.08, '#ffffff'); g.children.forEach(m => { m.position.y += 1.6; }); },
  door(g, c = '#a1683a') { box(g, 0.95, 2.05, 0.06, c, 0, 1.03, 0); sph(g, 0.04, '#f2c14e', 0.36, 1.0, 0.05); },
  clock(g) { cyl(g, 0.22, 0.22, 0.05, '#ffffff', 0, 0, 0, Math.PI / 2); const r = cyl(g, 0.24, 0.24, 0.04, '#e53935', 0, 0, -0.01, Math.PI / 2); r.scale.set(1, 1, 1); box(g, 0.02, 0.15, 0.01, '#222', 0, 0.06, 0.03); box(g, 0.11, 0.02, 0.01, '#222', 0.05, 0, 0.03); g.children.forEach(m => { m.position.y += 2.2; }); },
  globe(g) { cyl(g, 0.1, 0.12, 0.03, '#795548', 0, 0.015, 0); cyl(g, 0.012, 0.012, 0.18, '#795548', 0, 0.1, 0); const s = sph(g, 0.14, '#3f8fdc', 0, 0.32, 0); sph(g, 0.06, '#4caf50', 0.08, 0.36, 0.08); sph(g, 0.05, '#4caf50', -0.07, 0.28, 0.09); void s; },
  lamp(g, c = '#ffd54f') { cyl(g, 0.1, 0.12, 0.03, '#555', 0, 0.015, 0); cyl(g, 0.012, 0.012, 0.35, '#555', 0, 0.19, 0); const sh = cone(g, 0.14, 0.18, c, 0, 0.4, 0, 0, 0, 0, 16); sh.material.emissive = new THREE.Color(c); sh.material.emissiveIntensity = 0.3; },
  // ── đồ dùng học tập ──
  book(g, c = '#43a047') { box(g, 0.24, 0.05, 0.32, c, 0, 0.025, 0); box(g, 0.22, 0.042, 0.3, '#fffbea', 0.008, 0.025, 0); },
  notebook(g, c = '#ffb300') { box(g, 0.2, 0.02, 0.27, c, 0, 0.01, 0); box(g, 0.012, 0.022, 0.27, '#555', -0.09, 0.011, 0); },
  pen(g, c = '#1e88e5') { cyl(g, 0.014, 0.014, 0.16, c, 0, 0.014, 0, 0, 0, Math.PI / 2, 10); cone(g, 0.014, 0.03, '#333', 0.095, 0.014, 0, 0, 0, -Math.PI / 2, 10); cyl(g, 0.016, 0.016, 0.04, darker(c), -0.06, 0.014, 0, 0, 0, Math.PI / 2, 10); },
  pencil(g, c = '#fbc02d') { cyl(g, 0.014, 0.014, 0.16, c, 0, 0.014, 0, 0, 0, Math.PI / 2, 6); cone(g, 0.014, 0.035, '#f5d6a8', 0.097, 0.014, 0, 0, 0, -Math.PI / 2, 6); cyl(g, 0.015, 0.015, 0.02, '#ef9a9a', -0.09, 0.014, 0, 0, 0, Math.PI / 2, 6); },
  ruler(g, c = '#ffd54f') { box(g, 0.32, 0.008, 0.045, c, 0, 0.004, 0); for (let i = 0; i < 8; i++) box(g, 0.003, 0.009, 0.015, '#333', -0.14 + i * 0.04, 0.005, -0.012); },
  eraser(g, c = '#f48fb1') { box(g, 0.07, 0.025, 0.035, c, 0, 0.0125, 0); box(g, 0.03, 0.026, 0.036, '#4fc3f7', 0.02, 0.0125, 0); },
  bag(g, c = '#e53935') { box(g, 0.34, 0.4, 0.16, c, 0, 0.2, 0); box(g, 0.34, 0.18, 0.02, darker(c), 0, 0.3, 0.085); box(g, 0.2, 0.1, 0.03, '#ffd54f', 0, 0.12, 0.09); cyl(g, 0.012, 0.012, 0.16, '#333', 0, 0.42, 0, Math.PI / 2, 0, 0, 8); },
  crayon(g, c = '#e53935') { cyl(g, 0.016, 0.016, 0.1, c, 0, 0.016, 0, 0, 0, Math.PI / 2, 8); cone(g, 0.016, 0.03, c, 0.065, 0.016, 0, 0, 0, -Math.PI / 2, 8); box(g, 0.05, 0.034, 0.034, '#fff', -0.01, 0.016, 0); },
  cup(g, c = '#1e88e5') { cyl(g, 0.07, 0.055, 0.12, c, 0, 0.06, 0); const h = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.01, 6, 12), M(c)); h.position.set(0.075, 0.065, 0); g.add(h); },
  hat(g, c = '#8e24aa') { cyl(g, 0.16, 0.16, 0.015, c, 0, 0.008, 0, 0, 0, 0, 20); cyl(g, 0.09, 0.1, 0.12, c, 0, 0.07, 0); cyl(g, 0.101, 0.101, 0.025, '#fff', 0, 0.03, 0); },
  sock(g, c = '#43a047') { box(g, 0.07, 0.18, 0.05, c, 0, 0.12, 0); box(g, 0.07, 0.05, 0.12, c, 0, 0.025, 0.035); box(g, 0.072, 0.03, 0.052, '#fff', 0, 0.2, 0); },
  // ── đồ chơi ──
  ball(g, c = '#e53935') { sph(g, 0.13, c, 0, 0.13, 0); const s = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.012, 6, 24), M('#ffffff')); s.position.y = 0.13; s.rotation.x = Math.PI / 2; g.add(s); },
  doll(g, c = '#f06292') { cone(g, 0.11, 0.22, c, 0, 0.11, 0); sph(g, 0.075, '#ffe0c4', 0, 0.28, 0); sph(g, 0.08, '#6d4c41', 0, 0.3, -0.015, 1, 0.9, 1); sph(g, 0.012, '#222', 0.025, 0.285, 0.068); sph(g, 0.012, '#222', -0.025, 0.285, 0.068); },
  kite(g, c = '#29b6f6') { const s = new THREE.Shape(); s.moveTo(0, 0.35); s.lineTo(0.2, 0.08); s.lineTo(0, -0.3); s.lineTo(-0.2, 0.08); s.lineTo(0, 0.35); const m = new THREE.Mesh(new THREE.ShapeGeometry(s), M(c, { side: THREE.DoubleSide })); g.add(m); box(g, 0.01, 0.6, 0.01, '#fff', 0, 0.03, 0.005); box(g, 0.38, 0.01, 0.01, '#fff', 0, 0.08, 0.005); for (let i = 0; i < 3; i++) box(g, 0.06, 0.03, 0.01, ['#ff7043', '#ffee58', '#66bb6a'][i], 0.02 * (i % 2 ? 1 : -1), -0.38 - i * 0.09, 0); g.children.forEach(o => { o.position.y += 0.4; }); },
  robot(g, c = '#90a4ae') { box(g, 0.22, 0.24, 0.15, c, 0, 0.22, 0); box(g, 0.16, 0.14, 0.13, c, 0, 0.42, 0); sph(g, 0.022, '#4fc3f7', 0.04, 0.43, 0.066); sph(g, 0.022, '#4fc3f7', -0.04, 0.43, 0.066); cyl(g, 0.008, 0.008, 0.08, '#555', 0, 0.53, 0); sph(g, 0.02, '#e53935', 0, 0.58, 0); for (const sx of [-0.06, 0.06]) box(g, 0.06, 0.1, 0.08, darker(c), sx, 0.05, 0); for (const sx of [-0.15, 0.15]) box(g, 0.05, 0.18, 0.06, darker(c), sx, 0.24, 0); },
  car(g, c = '#e53935') { box(g, 0.36, 0.1, 0.18, c, 0, 0.09, 0); box(g, 0.2, 0.08, 0.16, darker(c, 0.85), -0.02, 0.18, 0); for (const sx of [-0.12, 0.12]) for (const sz of [-0.09, 0.09]) cyl(g, 0.045, 0.045, 0.03, '#222', sx, 0.045, sz, Math.PI / 2); },
  teddy(g, c = '#a1887f') { sph(g, 0.13, c, 0, 0.14, 0, 1, 1.05, 0.9); sph(g, 0.1, c, 0, 0.33, 0); sph(g, 0.04, c, 0.07, 0.42, 0); sph(g, 0.04, c, -0.07, 0.42, 0); sph(g, 0.04, '#d7ccc8', 0, 0.31, 0.085); sph(g, 0.013, '#222', 0.035, 0.35, 0.085); sph(g, 0.013, '#222', -0.035, 0.35, 0.085); sph(g, 0.045, c, 0.13, 0.17, 0.03); sph(g, 0.045, c, -0.13, 0.17, 0.03); sph(g, 0.05, c, 0.07, 0.03, 0.06); sph(g, 0.05, c, -0.07, 0.03, 0.06); },
  train(g, c = '#43a047') { box(g, 0.2, 0.14, 0.14, c, -0.06, 0.12, 0); box(g, 0.14, 0.2, 0.15, '#e53935', 0.1, 0.15, 0); cyl(g, 0.02, 0.025, 0.07, '#333', -0.1, 0.22, 0); for (const sx of [-0.1, 0.0, 0.12]) for (const sz of [-0.075, 0.075]) cyl(g, 0.035, 0.035, 0.02, '#222', sx, 0.04, sz, Math.PI / 2); },
  blocks(g) { box(g, 0.1, 0.1, 0.1, '#e53935', 0, 0.05, 0); box(g, 0.1, 0.1, 0.1, '#1e88e5', 0.11, 0.05, 0); box(g, 0.1, 0.1, 0.1, '#fdd835', 0.055, 0.15, 0); },
  drum(g, c = '#e53935') { cyl(g, 0.14, 0.14, 0.14, c, 0, 0.07, 0, 0, 0, 0, 20); cyl(g, 0.142, 0.142, 0.01, '#fff', 0, 0.145, 0, 0, 0, 0, 20); for (const sx of [-0.05, 0.05]) cyl(g, 0.006, 0.006, 0.18, '#a1683a', sx, 0.19, 0.04, 0.6, 0, sx * 4); },
  plane(g, c = '#fb8c00') { cyl(g, 0.04, 0.03, 0.34, c, 0, 0.12, 0, 0, 0, Math.PI / 2, 10); box(g, 0.08, 0.01, 0.42, '#fff', 0.02, 0.12, 0); box(g, 0.05, 0.08, 0.01, '#fff', -0.15, 0.17, 0); box(g, 0.04, 0.01, 0.14, '#fff', -0.15, 0.13, 0); },
  boat(g, c = '#1e88e5') { box(g, 0.32, 0.08, 0.12, c, 0, 0.05, 0); box(g, 0.01, 0.26, 0.01, '#795548', 0, 0.22, 0); const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0, 0.22); s.lineTo(0.14, 0); s.lineTo(0, 0); const m = new THREE.Mesh(new THREE.ShapeGeometry(s), M('#fff', { side: THREE.DoubleSide })); m.position.set(0.01, 0.11, 0); g.add(m); },
  yoyo(g, c = '#8e24aa') { cyl(g, 0.06, 0.06, 0.025, c, 0, 0.06, -0.018, Math.PI / 2); cyl(g, 0.06, 0.06, 0.025, c, 0, 0.06, 0.018, Math.PI / 2); cyl(g, 0.015, 0.015, 0.02, '#fff', 0, 0.06, 0, Math.PI / 2); },
};

/** Dựng 1 đồ vật theo tên. Trả về Group (null nếu không có loại này) */
export function makeThing(kind, color) {
  const f = KIT[kind]; if (!f) return null;
  const g = new THREE.Group();
  f(g, color);
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return g;
}

/** Vỏ phòng: sàn, 4 tường, trần, đường viền */
export function roomShell({ size = 9, h = 3.2, wall = '#fff3e0', floor = '#d7a86e', trim = '#b9825a' } = {}) {
  const g = new THREE.Group(), s = size / 2;
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(size, size), M(floor)); fl.rotation.x = -Math.PI / 2; g.add(fl);
  // sàn gỗ: các vệt ván
  for (let i = -s + 0.6; i < s; i += 0.6) box(g, 0.01, 0.003, size, darker(floor, 0.85), i, 0.002, 0);
  const ce = new THREE.Mesh(new THREE.PlaneGeometry(size, size), M('#ffffff')); ce.rotation.x = Math.PI / 2; ce.position.y = h; g.add(ce);
  const wm = M(wall, { side: THREE.FrontSide });   // 02/12: tường chỉ hiện mặt trong → camera đi theo người ra sau tường vẫn nhìn xuyên vào phòng
  [[0, -s, 0], [0, s, Math.PI], [-s, 0, Math.PI / 2], [s, 0, -Math.PI / 2]].forEach(([x, z, ry]) => {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(size, h), wm); w.position.set(x, h / 2, z); w.rotation.y = ry; g.add(w);
    const t = box(g, size, 0.12, 0.03, trim, x, 0.06, z, 0, ry, 0); t.position.x += Math.sin(ry) * 0.015; t.position.z += Math.cos(ry) * 0.015;
  });
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return g;
}
