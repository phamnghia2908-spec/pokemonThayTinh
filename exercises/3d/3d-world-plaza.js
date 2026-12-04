/**
 * 3d-world-plaza.js — QUẢNG TRƯỜNG giữa thế giới + CỔNG ĐIỆN + bục TRÙM.
 *
 *  - Quảng trường: cổng điện ở giữa, 5 nhà thi đấu (màu theo khu), Cửa hàng, Ngôi nhà Từ vựng,
 *    Bảng xếp hạng, đèn đường, ghế, bồn cây. Các nhà hiện "Sắp mở" (làm ở các bước sau).
 *  - Cổng điện: vòng đá + luồng điện xoáy; bước vào để chọn khu muốn tới.
 *  - Mọi thứ đặt theo toạ độ canon, được dời tới bản sao gần người chơi (thế giới nối vòng).
 */
import { THREE, Core } from './3d-core.js';
import { ZONES, PLAZA } from './3d-data-world.js';
import { heightAt } from './3d-world-terrain.js';

const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
function label(text, sub, { w = 512, h = 160, bg = '#2b2118', fg = '#ffe9b0', sub2 = '#ffffffcc' } = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  g.fillStyle = bg; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 22); g.fill();
  g.strokeStyle = '#00000055'; g.lineWidth = 6; g.stroke();
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `900 ${sub ? 54 : 62}px system-ui, sans-serif`;
  g.fillText(text, w / 2, sub ? h * 0.38 : h / 2, w - 40);
  if (sub) { g.fillStyle = sub2; g.font = '800 36px system-ui, sans-serif'; g.fillText(sub, w / 2, h * 0.74, w - 40); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function signMesh(text, sub, wM = 3.6, opts) {
  const tex = label(text, sub, opts);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(wM, wM * 160 / 512), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  return m;
}

/** Ngôi nhà có mái dốc */
export function house({ w = 9, d = 7, h = 4.4, wall = '#efe3cf', roof = '#c0533e', trim = '#7a5236', door = '#5a3a26', title, sub, icon }) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.5, d + 0.6), lam('#b9ad98')); base.position.y = 0.25; g.add(base);
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(wall)); body.position.y = 0.5 + h / 2; g.add(body);
  // khung gỗ ở góc
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.35, h, 0.35), lam(trim)); p.position.set(sx * w / 2, 0.5 + h / 2, sz * d / 2); g.add(p);
  }
  // mái
  const rs = new THREE.Shape(); rs.moveTo(-w / 2 - 0.7, 0); rs.lineTo(0, h * 0.62); rs.lineTo(w / 2 + 0.7, 0); rs.lineTo(-w / 2 - 0.7, 0);
  const roofG = new THREE.ExtrudeGeometry(rs, { depth: d + 1.2, bevelEnabled: false }); roofG.translate(0, 0, -(d + 1.2) / 2);
  const rf = new THREE.Mesh(roofG, lam(roof)); rf.position.y = 0.5 + h; g.add(rf);
  // cửa + cửa sổ (mặt trước = +z)
  const dr = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.6, 0.2), lam(door)); dr.position.set(0, 0.5 + 1.3, d / 2 + 0.05); g.add(dr);
  const winMat = lam('#ffe9a8', { emissive: '#ffcf6a', emissiveIntensity: 0.08 });
  for (const sx of [-1, 1]) {
    const wi = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.1, 0.15), winMat); wi.position.set(sx * w * 0.3, 0.5 + h * 0.62, d / 2 + 0.05); g.add(wi);
  }
  g.userData.windows = winMat;
  // biển tên
  if (title) {
    const s = signMesh(title, sub, Math.min(w * 0.9, 7.4));
    s.position.set(0, 0.5 + h + 0.15, d / 2 + 0.75); s.rotation.x = -0.12; g.add(s);
  }
  if (icon) {
    const ic = signMesh(icon, null, 1.6, { w: 160, h: 160, bg: '#ffffff', fg: '#000' });
    ic.scale.set(1, 160 / 160 * 3.2, 1);
    ic.position.set(0, 0.5 + h * 0.78, d / 2 + 0.12); g.add(ic);
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

export function lampPost() {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 3.6, 8), lam('#2f3540')); pole.position.y = 1.8; g.add(pole);
  const bulbMat = lam('#fff3c4', { emissive: '#ffd27a', emissiveIntensity: 0.1 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), bulbMat); bulb.position.y = 3.75; g.add(bulb);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.3, 8), lam('#2f3540')); cap.position.y = 4.05; g.add(cap);
  pole.castShadow = true;
  g.userData.bulb = bulbMat;
  return g;
}
function bench() {
  const g = new THREE.Group(), wood = lam('#9a6a42'), iron = lam('#3a3f48');
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2, 0.12, 0.6), wood); seat.position.y = 0.5; g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(2, 0.5, 0.1), wood); back.position.set(0, 0.85, -0.28); g.add(back);
  for (const sx of [-0.85, 0.85]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.55), iron); l.position.set(sx, 0.25, 0); g.add(l); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function planter(color = '#5f9a3a') {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.5, 0.7, 14), lam('#b9ad98')); box.position.y = 0.35; g.add(box);
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.1, 14), lam('#5a4030')); soil.position.y = 0.7; g.add(soil);
  const tree = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 1), lam(color)); tree.position.y = 2.7; tree.scale.y = 1.15; g.add(tree);
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 1.6, 6), lam('#5a4030')); tr.position.y = 1.5; g.add(tr);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

// ───────────────────────── Cổng điện ─────────────────────────
function energyTex() {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(S / 2, S / 2, 10, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.35, 'rgba(120,220,255,0.75)'); gr.addColorStop(0.75, 'rgba(60,120,255,0.35)'); gr.addColorStop(1, 'rgba(60,120,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 4;
  for (let i = 0; i < 9; i++) {
    g.beginPath(); let a = i / 9 * Math.PI * 2, r = 20; g.moveTo(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r);
    for (let k = 0; k < 7; k++) { r += 14; a += (Math.random() - 0.3) * 0.5; g.lineTo(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r); }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let _eTex = null;
function gateMesh(name) {
  const g = new THREE.Group();
  const stone = lam('#8d8a84'), dark = lam('#5d5a55');
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.9, 0.4, 24), stone); pad.position.y = 0.2; g.add(pad);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.38, 10, 32), dark); ring.position.y = 3.2; g.add(ring);
  for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.8, 3.4, 0.9), stone); p.position.set(sx * 2.7, 1.9, 0); g.add(p); }
  _eTex = _eTex || energyTex();
  const eMat = new THREE.MeshBasicMaterial({ map: _eTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const e = new THREE.Mesh(new THREE.CircleGeometry(2.35, 32), eMat); e.position.y = 3.2; g.add(e);
  const e2 = e.clone(); e2.material = eMat.clone(); e2.rotation.y = Math.PI / 2; e2.scale.setScalar(0.8); g.add(e2);
  const glowM = new THREE.MeshBasicMaterial({ color: '#7fdcff', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending });
  const gl = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.05, 24), glowM); gl.position.y = 0.43; g.add(gl);
  const s = signMesh(name, 'Bước vào để chọn khu', 4.2, { bg: '#16305a', fg: '#bfe9ff' }); s.position.set(0, 6.3, 0); g.add(s);
  const s2 = s.clone(); s2.rotation.y = Math.PI; g.add(s2);
  g.traverse(o => { if (o.isMesh && o.material === stone) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData.anim = t => { e.rotation.z = t * 1.6; e2.rotation.z = -t * 2.1; eMat.opacity = 0.75 + Math.sin(t * 9) * 0.2; glowM.opacity = 0.28 + Math.sin(t * 4) * 0.1; };
  return g;
}

/** Bục Trùm: đá tròn + 6 cột đuốc */
export function bossPlatform() {
  const g = new THREE.Group(), st = lam('#7d7466'), fl = new THREE.MeshBasicMaterial({ color: '#ff9a3c', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const p = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4, 0.5, 20), st); p.position.y = 0.1; p.receiveShadow = true; g.add(p);
  const flames = [];
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.8, 6), st); pil.position.set(Math.cos(a) * 3.9, 0.9, Math.sin(a) * 3.9); pil.castShadow = true; g.add(pil);
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 6), fl); f.position.set(pil.position.x, 2.1, pil.position.z); g.add(f); flames.push(f);
  }
  g.userData.anim = t => flames.forEach((f, i) => { f.scale.set(1, 0.8 + Math.sin(t * 9 + i) * 0.25, 1); });
  return g;
}

// ───────────────────────── Toà nhà thành phố (03/12) ─────────────────────────
function redCross(hs, B) {          // dấu thập đỏ trên mái Trung tâm Pokémon
  const m = lam('#ffffff'), r = lam('#e5483b');
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.3, 20), m); disc.rotation.x = Math.PI / 2; disc.position.set(0, 0.5 + B.h + 1.6, B.d / 2 * 0.2 + 1.4);
  const c1 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.36, 0.34), r), c2 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.2, 0.34), r);
  c1.position.copy(disc.position); c2.position.copy(disc.position); c1.position.z += 0.02; c2.position.z += 0.02;
  hs.add(disc, c1, c2);
}
function dome(hs, B) {              // mái vòm + ăng-ten phòng thí nghiệm
  const d = new THREE.Mesh(new THREE.SphereGeometry(2.2, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), lam('#dfe7ef'));
  d.position.set(B.w * 0.28, 0.5 + B.h + 0.2, -B.d * 0.15); hs.add(d);
  const an = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6), lam('#8a96a6')); an.position.set(-B.w * 0.3, 0.5 + B.h + 2.4, -B.d * 0.2); hs.add(an);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), lam('#e5483b')); ball.position.set(-B.w * 0.3, 0.5 + B.h + 3.6, -B.d * 0.2); hs.add(ball);
}
function flag(hs, B) {              // cột cờ trường học
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 5, 6), lam('#9aa3ad')); p.position.set(B.w / 2 + 1.2, 2.5, B.d / 2); hs.add(p);
  const f = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 0.05), lam('#ffcb05')); f.position.set(B.w / 2 + 1.9, 4.4, B.d / 2); hs.add(f);
}
function siren(hs, B) {             // đèn đỏ – xanh trên đồn cảnh sát
  for (const [sx, c] of [[-0.5, '#e5483b'], [0.5, '#3f7fff']]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), lam(c, { emissive: c, emissiveIntensity: 0.6 })); l.position.set(sx, 0.5 + B.h + 0.4, B.d / 2 - 0.4); hs.add(l); }
}
function awning(hs, B, col = '#ff7aa8') {   // mái hiên sọc cửa tiệm
  for (let i = 0; i < 6; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(B.w / 6, 0.08, 1.4), lam(i % 2 ? '#ffffff' : col)); st.position.set(-B.w / 2 + B.w / 12 + i * B.w / 6, 0.5 + B.h * 0.72, B.d / 2 + 0.7); st.rotation.x = 0.25; hs.add(st); }
}
/** 10 toà: 2 toà mỗi khoảng giữa 2 đường ra khu. key dùng để đặt NPC (3d-npc.js) */
export const CITY = [
  { key: 'lab', title: 'Phòng thí nghiệm', sub: 'Giáo sư Pokémon', icon: '🔬', w: 12, d: 9, h: 5, wall: '#f4f6f8', roof: '#6f8fb0', trim: '#8a96a6', extra: dome },
  { key: 'center', title: 'Trung tâm Pokémon', sub: 'Chữa bệnh cho Pokémon', icon: '🏥', w: 11, d: 8.5, h: 4.8, wall: '#fff4f4', roof: '#e5483b', trim: '#c63a2f', door: '#7fd0ff', extra: redCross },
  { key: 'police', title: 'Đồn cảnh sát', sub: 'Giữ bình yên thành phố', icon: '🚓', w: 9, d: 7.5, h: 4.4, wall: '#e8eef8', roof: '#2f5aa8', trim: '#22407a', extra: siren },
  { key: 'school', title: 'Trường Pokémon', sub: 'Học cùng Pokémon', icon: '🏫', w: 12, d: 8.5, h: 5, wall: '#fff3d6', roof: '#e5a12e', trim: '#9a6a32', extra: flag },
  { key: 'mom', title: 'Nhà của Mẹ', sub: 'Về nhà ăn cơm nhé!', icon: '🏠', w: 8.5, d: 7, h: 4.2, wall: '#fbe8d8', roof: '#c0533e' },
  { key: 'daycare', title: 'Nhà trẻ Pokémon', sub: 'Trông giữ Pokémon', icon: '🧸', w: 9, d: 7.5, h: 4.2, wall: '#fff0f7', roof: '#ff8fb8', trim: '#c45f88' },
  { key: 'post', title: 'Bưu điện', sub: 'Thư từ · Bưu phẩm', icon: '📮', w: 8.5, d: 7, h: 4.2, wall: '#fff8e8', roof: '#d94b3b' },
  { key: 'bakery', title: 'Tiệm bánh', sub: 'Bánh mì · Bánh ngọt', icon: '🥐', w: 8.5, d: 7, h: 4.2, wall: '#fff3e0', roof: '#b8743a', extra: (h, B) => awning(h, B, '#ff9f43') },
  { key: 'flower', title: 'Tiệm hoa', sub: 'Hoa tươi mỗi ngày', icon: '🌷', w: 8, d: 7, h: 4, wall: '#f4fff0', roof: '#5fb86a', extra: (h, B) => awning(h, B, '#ff7aa8') },
  { key: 'home2', title: 'Nhà dân', sub: 'Cư dân thành phố', icon: '🏡', w: 8, d: 7, h: 4, wall: '#eef3e2', roof: '#7a8f4a' },
];

// ───────────────────────── Dựng quảng trường ─────────────────────────
export function buildPlaza(scene, layout) {
  const root = new THREE.Group();
  const anims = [], lamps = [], windows = [];
  const spots = [];                              // chỗ bấm / bước vào: { x, z, r, kind, label, sub }
  const obstacles = [];                          // nhà cửa: không đi xuyên được { x, z, r }
  const H = (x, z) => heightAt(x, z);
  const put = (obj, x, z, faceCenter = true) => {
    obj.position.set(x, H(x, z), z);
    if (faceCenter) obj.rotation.y = Math.atan2(-x, -z);
    root.add(obj);
    return obj;
  };
  // cổng điện giữa quảng trường
  const pg = gateMesh('Cổng điện'); put(pg, 0, 0, false); anims.push(pg.userData.anim);
  // nhà thi đấu: giữa 2 đường ra khu
  ZONES.forEach((Z, i) => {
    const a = Z.angle + Math.PI / ZONES.length;
    const x = Math.cos(a) * 36, z = Math.sin(a) * 36;
    const hs = house({ w: 10, d: 8, h: 5, wall: '#f3ead8', roof: Z.mini, title: `Nhà thi đấu ${Z.name}`, sub: `Lớp ${Z.cls}`, icon: Z.icon });
    put(hs, x, z); windows.push(hs.userData.windows); obstacles.push({ x, z, r: 5.6 });
    spots.push({ x: x - Math.cos(a) * 5, z: z - Math.sin(a) * 5, r: 2.6, kind: 'gym', cls: Z.cls, label: `Nhà thi đấu ${Z.name}`, sub: `Thi trắc nghiệm toàn bộ từ vựng lớp ${Z.cls} để nhận huy hiệu Đồng · Bạc · Vàng · Kim cương.` });
  });
  // cửa hàng + nhà từ vựng + bảng xếp hạng: giữa đường vào và nhà thi đấu
  const extra = [
    { k: 'shop', gap: 1, off: 0.32, r: 27, mk: () => house({ w: 7, d: 6, h: 3.8, wall: '#fff4e0', roof: '#e5a12e', title: 'Cửa hàng', sub: 'Trang phục', icon: '🛍️' }), label: 'Cửa hàng trang phục', sub: 'Mặc thử trước khi mua. 8 món × 6 hạng, cộng chỉ số khi đánh quái.' },
    { k: 'vocab', gap: 3, off: 0.32, r: 27, mk: () => house({ w: 8, d: 7, h: 4.2, wall: '#eef4ff', roof: '#4f7fd6', title: 'Ngôi nhà Từ vựng', sub: 'Mở cửa', icon: '📚' }), label: 'Ngôi nhà Từ vựng', sub: 'Phòng Lớp học, Màu sắc, Đồ chơi. Chạm đồ vật để nghe từ + nhiệm vụ "Find…" mỗi ngày.' },
  ];
  extra.forEach(E => {
    const a = ZONES[E.gap].angle + (Math.PI * 2 / ZONES.length) * E.off, x = Math.cos(a) * E.r, z = Math.sin(a) * E.r;
    const hs = E.mk(); put(hs, x, z); windows.push(hs.userData.windows); obstacles.push({ x, z, r: 4.4 });
    spots.push({ x: x - Math.cos(a) * 4.2, z: z - Math.sin(a) * 4.2, r: 2.4, kind: E.k, label: E.label, sub: E.sub });
  });
  // bảng xếp hạng
  {
    const a = ZONES[4].angle + (Math.PI * 2 / ZONES.length) * 0.68, x = Math.cos(a) * 25, z = Math.sin(a) * 25;
    const g = new THREE.Group();
    const board = new THREE.Mesh(new THREE.BoxGeometry(6, 3.4, 0.3), lam('#6b4a30')); board.position.y = 2.6; g.add(board);
    const face = signMesh('Bảng xếp hạng', 'Huy hiệu · Pokémon · Bài học', 5.4, { h: 300, bg: '#183a2a', fg: '#ffe680' }); face.scale.set(1, 1, 1); face.geometry = new THREE.PlaneGeometry(5.4, 3); face.position.set(0, 2.6, 0.17); g.add(face);
    for (const sx of [-2.6, 2.6]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.2, 0.3), lam('#5a3d28')); l.position.set(sx, 2.1, 0); g.add(l); }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    put(g, x, z); obstacles.push({ x, z, r: 1.2 });
    spots.push({ x: x - Math.cos(a) * 2.8, z: z - Math.sin(a) * 2.8, r: 2.2, kind: 'rank', label: 'Bảng xếp hạng', sub: 'Xếp hạng cả trường theo huy hiệu, số Pokémon, số bài đã qua.' });
  }
  // 03/12: THÀNH PHỐ — vòng toà nhà quanh phố (mỗi khoảng giữa 2 đường ra khu có 2 toà), mặt tiền nhìn vào trung tâm
  const homes = {};                              // key → { x, z, a, door:{x,z}, title }
  const SECT = Math.PI * 2 / ZONES.length, CITY_R = 58;
  CITY.forEach((B, k) => {
    const Z = ZONES[Math.floor(k / 2)];
    const a = Z.angle + (k % 2 ? SECT - 0.42 : 0.42);
    const x = Math.cos(a) * CITY_R, z = Math.sin(a) * CITY_R;
    const hs = house({ w: B.w || 9, d: B.d || 7.5, h: B.h || 4.4, wall: B.wall, roof: B.roof, trim: B.trim || '#7a5236', door: B.door || '#5a3a26', title: B.title, sub: B.sub, icon: B.icon });
    if (B.extra) B.extra(hs, B);
    put(hs, x, z); windows.push(hs.userData.windows); obstacles.push({ x, z, r: Math.max(B.w || 9, B.d || 7.5) * 0.62 });
    const dr = CITY_R - (B.d || 7.5) / 2 - 2.2;
    homes[B.key] = { x, z, a, door: { x: Math.cos(a) * dr, z: Math.sin(a) * dr }, title: B.title };
  });
  // đèn đường dọc phố vòng (bán kính 50,5) + đèn ngoài rìa
  for (let i = 0; i < 30; i++) {
    const a = i / 30 * Math.PI * 2 + 0.05;
    const nearRoad = ZONES.some(Z => Math.abs(Math.atan2(Math.sin(a - Z.angle), Math.cos(a - Z.angle))) < 0.12);
    if (nearRoad) continue;
    const lp = lampPost(); put(lp, Math.cos(a) * 50.8, Math.sin(a) * 50.8, false); lamps.push(lp.userData.bulb);
  }
  // hàng cây bồn dọc đường ra khu (2 bên mỗi đường, trong thành phố)
  ZONES.forEach(Z => {
    for (const side of [-1, 1]) for (const r of [54, 62]) {
      const a = Z.angle + side * 5.2 / r;
      const p = planter(['#5f9a3a', '#7fbf4a'][(r / 8) & 1]); put(p, Math.cos(a) * r, Math.sin(a) * r, false); obstacles.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, r: 1.5 });
    }
  });
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2 + Math.PI / 10;
    const b = bench(); put(b, Math.cos(a) * 13.5, Math.sin(a) * 13.5);
    if (i % 2 === 0) { const p = planter(['#5f9a3a', '#f4a6c8', '#7fbf4a'][i % 3]); put(p, Math.cos(a + 0.3) * 17, Math.sin(a + 0.3) * 17, false); }
  }
  scene.add(root);

  // cổng điện ngoài hoang dã
  const gateObjs = layout.gates.filter(g => !g.plaza).map(G => {
    const m = gateMesh('Cổng điện');
    m.position.set(G.x, H(G.x, G.z), G.z);
    m.rotation.y = Math.atan2(-G.x, -G.z);
    scene.add(m); anims.push(m.userData.anim);
    return { G, m };
  });

  return {
    root, spots, obstacles, gates: layout.gates, homes,
    update(t, px, pz, nearX) {
      root.position.x = nearX(0, px); root.position.z = nearX(0, pz);
      root.position.y = 0;
      for (const { G, m } of gateObjs) { m.position.x = nearX(G.x, px); m.position.z = nearX(G.z, pz); }
      for (const f of anims) f(t);
    },
    setNight(on) {
      lamps.forEach(m => { m.emissiveIntensity = on ? 2.2 : 0.1; });
      windows.forEach(m => { m.emissiveIntensity = on ? 1.4 : 0.08; });
    },
  };
}
