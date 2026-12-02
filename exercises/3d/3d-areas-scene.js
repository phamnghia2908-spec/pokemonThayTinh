/**
 * 3d-areas-scene.js — DỰNG CẢNH 6 vùng đặc thù (làm lại 01/12 tối theo góp ý: rộng hơn, đúng sắc thái)
 *
 *  🌋 Núi lửa   : nền đá đen cháy sém, NÚI LỬA lớn ở giữa có miệng dung nham phát sáng + khói, DÒNG DUNG NHAM chảy ra 4 hướng,
 *                 hồ dung nham, đá vỏ chai, tàn lửa bay.
 *  ☠️ Đầm lầy độc: nền bùn ô liu, MẶT NƯỚC ĐẦM xanh rêu loang lổ, VŨNG ĐỘC tím sủi bọt, cây chết cong queo có rêu rủ,
 *                 lau sậy, gỗ mục, lá súng, SƯƠNG ĐỘC tím-xanh là là mặt đất.
 *  🌑 Hang tối   : bên ngoài là ngọn đồi đá lớn có CỬA HANG; bước vào → mái hang ẩn đi, vách hang bao quanh, TỐI om
 *                 (chỉ thấy vòng sáng quanh mình — có Pokémon hệ Điện thì sáng rộng hơn), pha lê + nấm phát sáng, măng đá.
 *  ⛰️ Núi đá cao : các đỉnh núi đá lởm chởm có tuyết trên chóp, vách đá, đường đá sỏi uốn lượn, tảng đá lăn, gió tuyết.
 *  🏜️ Hẻm núi sâu: các trụ đá đỏ đỉnh bằng (mesa) nhiều tầng màu, vết nứt vực sâu tối, đá bay lơ lửng (Siêu Linh), bụi đỏ.
 *
 *  Trả về { group, fx, occ, obstacles:[{x,z,r}], wall:{r0,r1,gapA,gapW}|null, roof, cx, cz }
 */
import { THREE } from './3d-core.js';
import { seeded } from './3d-daily.js';

let SOFT = null;
export function softTex() {
  if (SOFT) return SOFT;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 10, 64, 64, 63);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  SOFT = new THREE.CanvasTexture(c);
  return SOFT;
}
/** vân loang lổ (nước đầm, dung nham, đá) — vẽ 1 lần mỗi loại */
const BLOT = {};
function blotTex(key, c1, c2, n = 40) {
  if (BLOT[key]) return BLOT[key];
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), r = seeded('blot', key);
  g.fillStyle = c1; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < n; i++) {
    const x = r() * 256, y = r() * 256, rad = 8 + r() * 40;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, c2); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  BLOT[key] = t;
  return t;
}
export const SHARED_TEX = () => [SOFT, ...Object.values(BLOT)];

export function buildScene(A, ctx) {
  const H = ctx.H, W = ctx.world, R = A.R, g = new THREE.Group(), rnd = seeded('areaprops2', A.key);
  const y = (x, z) => H(x, z);
  const fx = [], occ = [], obstacles = [];
  let wall = null, roof = null, cx = A.x, cz = A.z;
  const dry = (x, z) => H(x, z) > W.waterY + 0.1;
  const spots = (n, rMin = 0, rMax = R - 3) => { const out = []; for (let i = 0; i < n * 4 && out.length < n; i++) { const a = rnd() * Math.PI * 2, r = rMin + Math.sqrt(rnd()) * (rMax - rMin); const x = A.x + Math.cos(a) * r, z = A.z + Math.sin(a) * r; if (dry(x, z)) out.push({ x, z, a, r }); } return out; };
  const ring = (n, r0, r1) => { const out = []; for (let i = 0; i < n; i++) { const a = (i + rnd() * 0.7) / n * Math.PI * 2, r = r0 + rnd() * (r1 - r0); const x = A.x + Math.cos(a) * r, z = A.z + Math.sin(a) * r; if (dry(x, z)) out.push({ x, z, a, r }); } return out; };
  // mảng phẳng áp theo mặt đất
  const conform = (geo, ox, oz, off) => { geo.rotateX(-Math.PI / 2); const P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i) + ox, z = P.getZ(i) + oz; P.setXYZ(i, x, H(x, z) + off, z); } geo.computeVertexNormals(); geo.computeBoundingSphere(); return geo; };
  const patch = (p, r, mat, off = 0.26, seg = 20, ro = 2) => { const m = new THREE.Mesh(conform(new THREE.CircleGeometry(r, seg), p.x, p.z, off), mat); m.renderOrder = ro; g.add(m); return m; };
  const soft = (c, op, map) => new THREE.MeshBasicMaterial({ color: c, map: map || softTex(), transparent: true, opacity: op, depthWrite: false });
  const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o });
  // nền cả vùng
  const base = (c, op = 0.9, map) => { const geo = new THREE.PlaneGeometry(R * 2.15, R * 2.15, 64, 64); const m = new THREE.Mesh(conform(geo, A.x, A.z, 0.22), new THREE.MeshBasicMaterial({ color: c, map: map || softTex(), alphaMap: map ? softTex() : null, transparent: true, opacity: op, depthWrite: false })); m.renderOrder = 1; g.add(m); return m; };
  const rock = (p, s, mat, sy = 1, block = true) => {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), mat);
    m.position.set(p.x, y(p.x, p.z) + s * 0.35 * sy, p.z); m.scale.set(1, sy, 1); m.rotation.set(rnd() * 0.4, rnd() * 6, rnd() * 0.4);
    m.castShadow = true; g.add(m);
    if (block && s > 0.7) obstacles.push({ x: p.x, z: p.z, r: s * 0.85 });
    if (s * sy > 1.8) { m.material = m.material.clone(); m.material.transparent = true; occ.push(m); }
    return m;
  };
  const cone = (p, r, h, mat, snow) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7, 3), mat);
    // làm lởm chởm
    const P = m.geometry.attributes.position;
    for (let i = 0; i < P.count; i++) { const yy = P.getY(i); if (yy > -h / 2 + 0.01 && yy < h / 2 - 0.01) { const k = 1 + (rnd() - 0.5) * 0.35; P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); } }
    m.geometry.computeVertexNormals();
    m.position.set(p.x, y(p.x, p.z) + h / 2 - 0.4, p.z); m.rotation.y = rnd() * 6; m.castShadow = true;
    m.material = m.material.clone(); m.material.transparent = true; occ.push(m); g.add(m);
    if (snow) { const s = new THREE.Mesh(new THREE.ConeGeometry(r * 0.36, h * 0.3, 7), lam('#f4f8ff', { transparent: true })); s.position.y = h * 0.36; m.add(s); }
    obstacles.push({ x: p.x, z: p.z, r: r * 0.85 });
    return m;
  };
  // hướng lối vào: về phía tâm khu
  const sa = ctx.entryAngle;

  if (A.key === 'volcano') {
    base('#1d1411', 0.92, blotTex('ash', '#2a1f1b', 'rgba(70,40,30,.8)', 60));
    // núi lửa giữa
    const vr = 13, vh = 11;
    const geo = new THREE.CylinderGeometry(3.6, vr, vh, 18, 5, true);
    const P = geo.attributes.position;
    for (let i = 0; i < P.count; i++) { const yy = P.getY(i); if (yy > -vh / 2 + 0.01) { const k = 1 + (rnd() - 0.5) * 0.22; P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); } }
    geo.computeVertexNormals();
    const vol = new THREE.Mesh(geo, lam('#3a2a24', { transparent: true }));
    vol.position.set(A.x, y(A.x, A.z) + vh / 2 - 0.6, A.z); vol.castShadow = true; g.add(vol); occ.push(vol);
    const crater = new THREE.Mesh(new THREE.CircleGeometry(3.4, 18), new THREE.MeshBasicMaterial({ color: '#ff5a10' }));
    crater.rotation.x = -Math.PI / 2; crater.position.set(A.x, y(A.x, A.z) + vh - 0.9, A.z); g.add(crater);
    const glowS = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex(), color: '#ff7a2a', transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
    glowS.scale.set(12, 8, 1); glowS.position.set(A.x, y(A.x, A.z) + vh + 1, A.z); g.add(glowS);
    obstacles.push({ x: A.x, z: A.z, r: vr - 1 });
    fx.push({ x: A.x, z: A.z, r: 2.5, top: vh - 0.6, smoke: true });
    // dòng dung nham chảy ra 4 hướng
    const lava = new THREE.MeshBasicMaterial({ color: '#ff6a14', map: blotTex('lava', '#ff5a10', 'rgba(255,210,60,.9)', 50), transparent: true, opacity: 0.95, depthWrite: false });
    lava.map.repeat.set(1, 4);
    const flows = [];
    for (let k = 0; k < 4; k++) {
      const a = k / 4 * Math.PI * 2 + rnd() * 0.6 + sa + Math.PI / 4;
      const len = R - vr - 4, mx = A.x + Math.cos(a) * (vr + len / 2), mz = A.z + Math.sin(a) * (vr + len / 2);
      const pg = new THREE.PlaneGeometry(2.2, len, 2, 24);
      // uốn lượn + áp mặt đất
      pg.rotateX(-Math.PI / 2); pg.rotateY(-a + Math.PI / 2);
      const Q = pg.attributes.position;
      for (let i = 0; i < Q.count; i++) {
        let x = Q.getX(i) + mx, z = Q.getZ(i) + mz;
        const along = (x - A.x) * Math.cos(a) + (z - A.z) * Math.sin(a), wig = Math.sin(along * 0.25 + k) * 1.6;
        x += -Math.sin(a) * wig; z += Math.cos(a) * wig;
        Q.setXYZ(i, x, H(x, z) + 0.3, z);
      }
      pg.computeBoundingSphere();
      const fl = new THREE.Mesh(pg, lava); fl.renderOrder = 3; g.add(fl); flows.push(fl);
      // dung nham nóng: chặn đi (trừ khi đi bộ ngang chỗ hẹp → coi như cầu đá ở giữa dòng)
      for (let d = vr + 2; d < vr + len - 2; d += 2.4) if (Math.abs(d - (vr + len * 0.55)) > 2.5) obstacles.push({ x: A.x + Math.cos(a) * d + -Math.sin(a) * Math.sin(d * 0.25 + k) * 1.6, z: A.z + Math.sin(a) * d + Math.cos(a) * Math.sin(d * 0.25 + k) * 1.6, r: 1.15 });
      fx.push({ x: A.x + Math.cos(a) * (vr + len * 0.6), z: A.z + Math.sin(a) * (vr + len * 0.6), r: 1.5 });
    }
    roof = { flows, lava };
    spots(6, vr + 4).forEach(p => { patch(p, 1.6 + rnd() * 1.8, soft('#ff7a1a', 0.95, blotTex('lava', '#ff5a10', 'rgba(255,210,60,.9)')), 0.3); obstacles.push({ x: p.x, z: p.z, r: 1.6 }); fx.push({ ...p, r: 1.4 }); });
    const obs = lam('#1b1418'), dark = lam('#2d2522');
    spots(22, vr + 2).forEach(p => rock(p, 0.3 + rnd() * 0.5, rnd() < 0.4 ? obs : dark, 1, false));
    ring(18, R - 6, R - 2).forEach(p => rock(p, 1.1 + rnd(), dark, 1.6 + rnd()));
    cx = A.x + Math.cos(sa) * (vr + 5); cz = A.z + Math.sin(sa) * (vr + 5);
  } else if (A.key === 'swamp') {
    base('#3a3f1c', 0.92, blotTex('mud', '#3f4320', 'rgba(25,30,10,.9)', 70));
    // mặt nước đầm xanh rêu (đi được — nước nông) + vũng độc tím
    const bog = soft('#3d5a2a', 0.88, blotTex('bog', '#2f4a24', 'rgba(110,140,60,.8)', 50));
    spots(10, 0, R - 8).forEach(p => patch(p, 4 + rnd() * 5, bog, 0.29, 24));
    const tox = soft('#8a3ad0', 0.9, blotTex('tox', '#6a2aa8', 'rgba(200,120,255,.9)', 40));
    spots(10, 0, R - 6).forEach(p => { patch(p, 1.6 + rnd() * 2, tox, 0.32); fx.push({ ...p, r: 1.6 }); obstacles.push({ x: p.x, z: p.z, r: 1.2 }); });
    // cây chết + rêu rủ
    const bark = lam('#3a3026'), moss = new THREE.MeshLambertMaterial({ color: '#6e7f3a', transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    spots(16, 4).forEach(p => {
      const t = new THREE.Group(), h = 4 + rnd() * 4;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.42, h, 6), bark); trunk.position.y = h / 2; trunk.rotation.z = (rnd() - 0.5) * 0.25; t.add(trunk);
      for (let b = 0; b < 3; b++) {
        const L = 1.4 + rnd() * 1.6, br = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, L, 5), bark);
        const ang = rnd() * 6.28; br.position.set(Math.cos(ang) * L * 0.4, h * (0.55 + b * 0.13), Math.sin(ang) * L * 0.4);
        br.rotation.z = Math.cos(ang) * 1.1; br.rotation.x = -Math.sin(ang) * 1.1; t.add(br);
        const ms = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 1.1 + rnd()), moss); ms.position.set(Math.cos(ang) * L * 0.75, h * (0.5 + b * 0.13) - 0.4, Math.sin(ang) * L * 0.75); ms.rotation.y = rnd() * 3; t.add(ms);
      }
      t.position.set(p.x, y(p.x, p.z) - 0.2, p.z); t.traverse(o => { o.castShadow = true; }); g.add(t);
      obstacles.push({ x: p.x, z: p.z, r: 0.6 });
    });
    // lau sậy, gỗ mục, lá súng
    const reed = lam('#7c8a3e'), log = lam('#4a3a2a'), pad = new THREE.MeshLambertMaterial({ color: '#4f7a2a', side: THREE.DoubleSide });
    spots(40, 0).forEach(p => { for (let k = 0; k < 4; k++) { const r = new THREE.Mesh(new THREE.ConeGeometry(0.04, 1 + rnd() * 0.9, 3), reed); r.position.set(p.x + (rnd() - 0.5) * 0.7, y(p.x, p.z) + 0.5, p.z + (rnd() - 0.5) * 0.7); r.rotation.z = (rnd() - 0.5) * 0.3; g.add(r); } });
    spots(6, 6).forEach(p => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 3 + rnd() * 2, 7), log); l.rotation.z = Math.PI / 2; l.rotation.y = rnd() * 6; l.position.set(p.x, y(p.x, p.z) + 0.25, p.z); g.add(l); obstacles.push({ x: p.x, z: p.z, r: 1 }); });
    spots(30, 0).forEach(p => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.35 + rnd() * 0.25, 10, 0.3, 5.8), pad); m.rotation.x = -Math.PI / 2; m.position.set(p.x, y(p.x, p.z) + 0.16, p.z); g.add(m); });
    // sương độc là là
    const mist = [];
    for (let i = 0; i < 18; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex(), color: rnd() < 0.5 ? '#9a6ad0' : '#8ab05a', transparent: true, opacity: 0.22, depthWrite: false })); const a = rnd() * 6.28, r = rnd() * (R - 6); s.position.set(A.x + Math.cos(a) * r, 0, A.z + Math.sin(a) * r); s.userData = { ph: rnd() * 6, sp: 0.2 + rnd() * 0.3, x0: s.position.x, z0: s.position.z }; s.scale.set(9, 3, 1); g.add(s); mist.push(s); }
    roof = { mist };
  } else if (A.key === 'cave') {
    base('#15121f', 0.95, blotTex('cavefl', '#1d1a2a', 'rgba(60,50,90,.6)', 50));
    // ngọn đồi đá = vỏ hang (nhìn từ ngoài) — mái + vách, có cửa hang
    const RR = R - 1, HH = 9;
    const gap = 0.42;                                       // độ rộng cửa hang (radian)
    const hill = new THREE.SphereGeometry(RR, 28, 10, gap / 2, Math.PI * 2 - gap, 0, Math.PI / 2);   // khuyết ở phi≈0 (hướng −x)
    const P = hill.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), yy = P.getY(i), z = P.getZ(i); const k = 1 + (rnd() - 0.5) * 0.08; P.setXYZ(i, x * k, yy * HH / RR * (1 + (rnd() - 0.5) * 0.15), z * k); }
    hill.computeVertexNormals();
    // SphereGeometry: phi chạy theo -x… quay cho cửa hang đúng hướng sa
    const shell = new THREE.Mesh(hill, lam('#4a4258', { side: THREE.DoubleSide, transparent: true }));
    shell.rotation.y = Math.PI - sa;      // xoay cho chỗ khuyết (cửa hang) quay về hướng sa
    shell.position.set(A.x, y(A.x, A.z) - 0.4, A.z); shell.castShadow = true; g.add(shell);
    roof = { shell, gap };
    // vòm cửa hang
    const ex = A.x + Math.cos(sa) * RR, ez = A.z + Math.sin(sa) * RR;
    const arch = new THREE.Mesh(new THREE.TorusGeometry(4.2, 1.4, 6, 14, Math.PI), lam('#3a3446'));
    arch.position.set(ex, y(ex, ez) - 0.3, ez); arch.rotation.y = -sa + Math.PI / 2; g.add(arch);
    // vách hang (từ trong): chặn đi trừ cửa hang
    wall = { r0: RR - 2.2, r1: RR + 1.5, gapA: sa, gapW: gap * 0.9 };
    // pha lê, nấm phát sáng, măng đá
    const cry = [new THREE.MeshBasicMaterial({ color: '#b49bff' }), new THREE.MeshBasicMaterial({ color: '#6fe8ff' }), new THREE.MeshBasicMaterial({ color: '#ff8af0' })];
    spots(26, 3, RR - 4).forEach(p => { const cl = new THREE.Group(); for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.25 + rnd() * 0.35, 0), cry[Math.floor(rnd() * 3)]); c.scale.y = 2.2; c.position.set((rnd() - 0.5) * 0.6, 0.4, (rnd() - 0.5) * 0.6); c.rotation.z = (rnd() - 0.5) * 0.8; cl.add(c); } cl.position.set(p.x, y(p.x, p.z), p.z); g.add(cl); fx.push({ ...p, r: 0.5, glow: true }); const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex(), color: '#8f7bff', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })); gl.scale.set(3, 3, 1); gl.position.set(p.x, y(p.x, p.z) + 0.6, p.z); g.add(gl); });
    const stem = lam('#e8e0ff'), capM = new THREE.MeshBasicMaterial({ color: '#7dffb0' });
    spots(24, 2, RR - 4).forEach(p => { for (let k = 0; k < 3; k++) { const dx = (rnd() - 0.5) * 0.8, dz = (rnd() - 0.5) * 0.8, s = 0.6 + rnd() * 0.7; const st = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s, 0.07 * s, 0.4 * s, 5), stem); const cp = new THREE.Mesh(new THREE.SphereGeometry(0.25 * s, 8, 5, 0, 6.3, 0, 1.6), capM); const h0 = y(p.x + dx, p.z + dz); st.position.set(p.x + dx, h0 + 0.2 * s, p.z + dz); cp.position.set(p.x + dx, h0 + 0.38 * s, p.z + dz); g.add(st, cp); } });
    const stal = lam('#3e3850');
    spots(18, 5, RR - 5).forEach(p => { const h = 1.5 + rnd() * 2.5, m = new THREE.Mesh(new THREE.ConeGeometry(0.4 + rnd() * 0.5, h, 6), stal); m.position.set(p.x, y(p.x, p.z) + h / 2 - 0.2, p.z); g.add(m); obstacles.push({ x: p.x, z: p.z, r: 0.6 }); });
    // vũng nước ngầm
    spots(6, 4, RR - 6).forEach(p => patch(p, 2 + rnd() * 2, soft('#24345e', 0.85), 0.29));
    cx = A.x; cz = A.z;
  } else if (A.key === 'mountain') {
    base('#7d776b', 0.9, blotTex('scree', '#8a8476', 'rgba(60,56,50,.7)', 80));
    // tuyết loang
    spots(14, 0).forEach(p => patch(p, 2.5 + rnd() * 4, soft('#f2f6ff', 0.85), 0.27));
    const stone = lam('#857b6c'), stone2 = lam('#a39a88');
    // các đỉnh núi lởm chởm (vòng ngoài to, vòng trong nhỏ hơn) — chừa đường đi
    ring(16, R - 9, R - 3).forEach(p => cone(p, 3 + rnd() * 2.5, 9 + rnd() * 8, rnd() < 0.5 ? stone : stone2, true));
    ring(9, R * 0.35, R * 0.6).forEach(p => cone(p, 1.8 + rnd() * 1.5, 5 + rnd() * 5, stone2, rnd() < 0.6));
    // đỉnh chính
    cone({ x: A.x + Math.cos(sa + Math.PI) * R * 0.25, z: A.z + Math.sin(sa + Math.PI) * R * 0.25 }, 6, 18, stone, true);
    spots(30, 0).forEach(p => rock(p, 0.3 + rnd() * 0.9, rnd() < 0.5 ? stone : stone2, 0.8 + rnd() * 0.6));
    // đường đá lát uốn lượn từ cửa vào tới rương
    const path = soft('#b9b2a2', 0.9);
    for (let k = 0; k < 14; k++) { const t = k / 13, a = sa + Math.sin(t * 5) * 0.25, r = R * (1 - t * 0.85); patch({ x: A.x + Math.cos(a) * r, z: A.z + Math.sin(a) * r }, 1.6, path, 0.28, 12); }
    roof = { wind: true };
  } else if (A.key === 'canyon') {
    base('#a4522a', 0.92, blotTex('redsand', '#b05a30', 'rgba(120,50,20,.7)', 70));
    // trụ đá mesa nhiều tầng màu
    const layers = ['#b85a2e', '#d07a44', '#a24826', '#c9683a'];
    const mesa = p => {
      const grp = new THREE.Group(), rad = 2.5 + rnd() * 3.5, n = 3 + Math.floor(rnd() * 3); let hh = 0;
      for (let k = 0; k < n; k++) { const h = 1.6 + rnd() * 1.4, r = rad * (1 - k * 0.08); const c = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.94, r, h, 9), lam(layers[k % 4], { transparent: true })); c.position.y = hh + h / 2; hh += h; grp.add(c); occ.push(c); }
      grp.position.set(p.x, y(p.x, p.z) - 0.3, p.z); grp.rotation.y = rnd() * 6; grp.traverse(o => { o.castShadow = true; }); g.add(grp);
      obstacles.push({ x: p.x, z: p.z, r: rad * 0.95 });
      // occ dùng vị trí thế giới của từng tầng
      grp.children.forEach(c => { c.userData.wx = p.x; c.userData.wz = p.z; });
    };
    ring(14, R - 9, R - 3).forEach(mesa);
    ring(6, R * 0.3, R * 0.55).forEach(mesa);
    // vết nứt vực sâu (tối, có mép sáng)
    const crack = new THREE.MeshBasicMaterial({ color: '#1a0804', transparent: true, opacity: 0.92, depthWrite: false });
    spots(6, 6, R - 12).forEach(p => {
      const L = 10 + rnd() * 10, w = 1.4 + rnd() * 1.2, a = rnd() * 3;
      const pg = new THREE.PlaneGeometry(w, L, 2, 12); pg.rotateX(-Math.PI / 2); pg.rotateY(a);
      const Q = pg.attributes.position; for (let i = 0; i < Q.count; i++) { const x = Q.getX(i) + p.x, z = Q.getZ(i) + p.z; Q.setXYZ(i, x, H(x, z) + 0.28, z); }
      const m = new THREE.Mesh(pg, crack); m.renderOrder = 3; g.add(m);
      for (let d = -L / 2 + 1; d < L / 2; d += 1.6) obstacles.push({ x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d, r: w * 0.55 });
      fx.push({ ...p, r: 1 });
    });
    // đá bay lơ lửng
    spots(12, 4).forEach(p => { const m = rock(p, 0.6 + rnd() * 0.9, lam('#c0663a'), 1, false); m.userData.float = 2 + rnd() * 3; m.userData.ph = rnd() * 6; m.userData.y0 = m.position.y + m.userData.float; });
    roof = { dust: true };
  }
  return { group: g, fx, occ, obstacles, wall, roof, cx, cz };
}
