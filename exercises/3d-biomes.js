/**
 * 3d-biomes.js — 5 vùng đất, mỗi lớp một phong cách riêng hoàn toàn:
 *   Lớp 2 · Làng Đồng Cỏ      — đồi cỏ thoai thoải, sông có cầu gỗ, nhà mái đỏ, cối xay gió, giếng, ruộng hoa
 *   Lớp 3 · Bờ Biển Nhiệt Đới — bãi cát, biển có sóng, dừa, ô che nắng, bến gỗ, thuyền, hải đăng
 *   Lớp 4 · Núi Tuyết         — đồi tuyết, thông phủ tuyết, hồ băng, tinh thể băng, lều trại + lửa, người tuyết, lều tuyết
 *   Lớp 5 · Hẻm Núi Đá Đỏ     — vách đá bậc thang, cột đá, xương rồng, cỏ khô lăn, cửa hầm mỏ có đèn
 *   Lớp 6 · Vườn Hoa Thần Tiên — hồ trung tâm có đảo + tháp chùa, cổng torii trên đường, anh đào, đèn đá, trúc, cá koi
 * Mỗi đồ vật được ghép thành 1 hình (mergeColored) rồi vẽ bằng InstancedMesh → rất ít lệnh vẽ.
 */
import { THREE, Core } from './3d-core.js';

// ───────────────────────── Ghép hình có màu ─────────────────────────
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
/** Mảnh hình: geo + màu + vị trí/xoay/tỉ lệ */
export function P(geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) {
  return { geo, color: new THREE.Color(color), pos, rot, scl };
}
/** Ghép nhiều mảnh thành 1 BufferGeometry có màu đỉnh */
export function mergeColored(parts) {
  let total = 0;
  const gs = parts.map(pt => {
    const g = (pt.geo.index ? pt.geo.toNonIndexed() : pt.geo.clone());
    _e.set(pt.rot[0], pt.rot[1], pt.rot[2]); _q.setFromEuler(_e);
    _m.compose(_p.set(pt.pos[0], pt.pos[1], pt.pos[2]), _q, _s.set(pt.scl[0], pt.scl[1], pt.scl[2]));
    g.applyMatrix4(_m);
    total += g.attributes.position.count;
    return { g, c: pt.color };
  });
  const pos = new Float32Array(total * 3), col = new Float32Array(total * 3);
  let o = 0;
  for (const { g, c } of gs) {
    const a = g.attributes.position.array;
    pos.set(a, o * 3);
    for (let i = 0; i < g.attributes.position.count; i++) col.set([c.r, c.g, c.b], (o + i) * 3);
    o += g.attributes.position.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeVertexNormals();
  return out;
}
const LAM = () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const G = {
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl: (rt, rb, h, s = 7) => new THREE.CylinderGeometry(rt, rb, h, s),
  cone: (r, h, s = 7) => new THREE.ConeGeometry(r, h, s),
  ico: (r, d = 0) => new THREE.IcosahedronGeometry(r, d),
  sph: (r, w = 6, h = 4) => new THREE.SphereGeometry(r, w, h),
  oct: r => new THREE.OctahedronGeometry(r),
  dode: r => new THREE.DodecahedronGeometry(r),
  tor: (r, t, rs = 6, ts = 12, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, rs, ts, arc),
};

/**
 * Đặt nhiều bản sao 1 đồ vật: items = [{x,z,s,ry,y?}] → InstancedMesh (cao độ theo địa hình).
 * opts.tree = true → cho phép ẩn khi đánh nhau; opts.detail = true → tắt ở chất lượng thấp.
 */
function place(ctx, geo, items, opts = {}) {
  if (!items.length) return null;
  const mesh = new THREE.InstancedMesh(geo, opts.material || LAM(), items.length);
  items.forEach((it, i) => {
    _e.set(it.rx || 0, it.ry || 0, it.rz || 0); _q.setFromEuler(_e);
    const s = it.s || 1;
    _m.compose(_p.set(it.x, (it.y ?? ctx.heightAt(it.x, it.z)) + (it.dy || 0), it.z), _q, _s.set(s * (it.sx || 1), s * (it.sy || 1), s * (it.sz || 1)));
    mesh.setMatrixAt(i, _m);
    if (it.color) mesh.setColorAt(i, new THREE.Color(it.color));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (opts.tree) ctx.treeMeshes.push({ mesh, list: items });
  if (opts.detail) mesh.userData.detail = true;
  ctx.root.add(mesh);
  return mesh;
}
function collect(ctx, n, clear, make) {
  const out = [];
  ctx.scatter(n, clear, (x, z) => { const it = make(x, z); if (!it) return false; out.push(it); });
  return out;
}
function glowSprite(ctx, color, size, pos, nightOnly = true) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexLocal(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(size); s.position.copy(pos);
  ctx.root.add(s);
  if (nightOnly) { s.visible = false; ctx.lamps.push(s); }
  return s;
}
let _gt = null;
function glowTexLocal() {
  if (_gt) return _gt;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return (_gt = new THREE.CanvasTexture(cv));
}
/** Vật liệu phát sáng ban đêm (cửa sổ, đèn) */
function lampMat(ctx, color, on = 1.4) {
  const m = new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.05, flatShading: true });
  ctx.lamps.push({ mat: m, on, off: 0.05 });
  return m;
}
/** Dọc đường mòn: gọi fn(p, tangent, i) mỗi `every` đơn vị */
function alongRoad(ctx, every, fn) {
  const L = ctx.curve.getLength();
  for (let d = 20, i = 0; d < L - 6; d += every, i++) {
    const t = d / L;
    fn(ctx.curve.getPointAt(t), ctx.curve.getTangentAt(t), i);
  }
}
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t)));

// ───────────────────────── Đồ vật dùng chung ─────────────────────────
const PROTO = {
  roundTree(c1, c2, trunk = '#7a4d2b') {
    return mergeColored([
      P(G.cyl(0.17, 0.25, 1.5), trunk, [0, 0.75, 0]),
      P(G.ico(1.25), c1, [0, 2.2, 0], [0.3, 0, 0.2], [1.05, 0.95, 1.05]),
      P(G.ico(0.85), c2, [0.55, 2.75, 0.25], [0.5, 0.3, 0]),
      P(G.ico(0.7), c2, [-0.6, 2.0, -0.3], [0.1, 0.7, 0]),
    ]);
  },
  pine(c1, c2, snow = false) {
    const p = [
      P(G.cyl(0.14, 0.22, 1.2, 6), '#6b4426', [0, 0.6, 0]),
      P(G.cone(1.3, 1.9, 8), c1, [0, 1.75, 0]),
      P(G.cone(1.0, 1.6, 8), c2, [0, 2.6, 0]),
      P(G.cone(0.65, 1.2, 8), c1, [0, 3.35, 0]),
    ];
    if (snow) p.push(P(G.cone(0.75, 0.55, 8), '#ffffff', [0, 2.95, 0]), P(G.cone(0.42, 0.5, 8), '#ffffff', [0, 3.75, 0]), P(G.cone(1.05, 0.35, 8), '#f4f8fc', [0, 2.1, 0]));
    return mergeColored(p);
  },
  birch() {
    return mergeColored([
      P(G.cyl(0.13, 0.17, 2.2, 6), '#f1efe6', [0, 1.1, 0]),
      P(G.cyl(0.18, 0.18, 0.08, 6), '#3a3a3a', [0, 0.7, 0]), P(G.cyl(0.16, 0.16, 0.08, 6), '#3a3a3a', [0, 1.4, 0]),
      P(G.ico(0.9), '#c8d85a', [0, 2.6, 0]), P(G.ico(0.6), '#a9c44a', [0.35, 3.1, 0.1]),
    ]);
  },
  palm() {
    const p = [];
    let x = 0, y = 0;
    for (let i = 0; i < 6; i++) {
      const r = 0.2 - i * 0.012;
      p.push(P(G.cyl(r * 0.9, r, 0.75, 5), i % 2 ? '#9c7448' : '#b08654', [x, y + 0.37, 0], [0, 0, -0.12 - i * 0.04]));
      x += 0.09 + i * 0.035; y += 0.72;
    }
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * Math.PI * 2;
      p.push(P(G.cone(0.32, 2.4, 4), k % 2 ? '#2f9e4f' : '#3cb85c', [x + Math.cos(a) * 0.9, y - 0.15, Math.sin(a) * 0.9], [Math.sin(a) * 1.25, 0, -Math.cos(a) * 1.25], [1, 1, 0.25]));
    }
    p.push(P(G.sph(0.17), '#5a3a1e', [x + 0.15, y - 0.25, 0.1]), P(G.sph(0.17), '#5a3a1e', [x - 0.12, y - 0.3, -0.12]));
    return mergeColored(p);
  },
  cherry(c1 = '#f7a8c9', c2 = '#ffc9de') {
    return mergeColored([
      P(G.cyl(0.16, 0.26, 1.6, 6), '#5b3a2e', [0, 0.8, 0], [0, 0, 0.12]),
      P(G.cyl(0.08, 0.12, 1.0, 5), '#5b3a2e', [0.45, 1.7, 0], [0, 0, -0.7]),
      P(G.ico(1.1), c1, [0.1, 2.35, 0]), P(G.ico(0.85), c2, [0.9, 2.2, 0.3]), P(G.ico(0.8), c2, [-0.7, 2.5, -0.3]), P(G.ico(0.6), c1, [0.2, 3.0, 0.4]),
    ]);
  },
  cactus() {
    return mergeColored([
      P(G.cyl(0.3, 0.32, 2.4, 6), '#4f9a4a', [0, 1.2, 0]), P(G.sph(0.3), '#5aa854', [0, 2.4, 0]),
      P(G.cyl(0.14, 0.14, 0.6, 6), '#4f9a4a', [0.42, 1.2, 0], [0, 0, Math.PI / 2]), P(G.cyl(0.15, 0.15, 0.8, 6), '#4f9a4a', [0.7, 1.55, 0]), P(G.sph(0.15), '#5aa854', [0.7, 1.95, 0]),
      P(G.cyl(0.13, 0.13, 0.5, 6), '#4f9a4a', [-0.38, 0.9, 0], [0, 0, Math.PI / 2]), P(G.cyl(0.14, 0.14, 0.6, 6), '#4f9a4a', [-0.6, 1.15, 0]), P(G.sph(0.14), '#5aa854', [-0.6, 1.45, 0]),
      P(G.sph(0.08), '#ff6fa5', [0, 2.7, 0]),
    ]);
  },
  rock(c = '#a7b0b8', c2 = '#8c96a0') { return mergeColored([P(G.dode(0.6), c, [0, 0.2, 0], [0.3, 0.5, 0], [1, 0.62, 1]), P(G.dode(0.35), c2, [0.45, 0.12, 0.2], [0.8, 0, 0.3], [1, 0.7, 1])]); },
  bush(c1, c2) { return mergeColored([P(G.ico(0.55), c1, [0, 0.35, 0], [0, 0, 0], [1.2, 0.8, 1]), P(G.ico(0.42), c2, [0.5, 0.3, 0.1]), P(G.ico(0.38), c2, [-0.45, 0.28, -0.1])]); },
  flowerPatch(cols) {
    const p = [];
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, r = 0.25 + (i % 3) * 0.35;
      p.push(P(G.box(0.03, 0.35, 0.03), '#3f8f3a', [Math.cos(a) * r, 0.17, Math.sin(a) * r]));
      p.push(P(G.oct(0.13), cols[i % cols.length], [Math.cos(a) * r, 0.38, Math.sin(a) * r]));
    }
    return mergeColored(p);
  },
  lampPost(pole = '#3b3f46') { return mergeColored([P(G.cyl(0.07, 0.1, 2.6, 6), pole, [0, 1.3, 0]), P(G.box(0.5, 0.1, 0.5), pole, [0, 2.65, 0]), P(G.cone(0.38, 0.3, 4), pole, [0, 3.05, 0], [0, Math.PI / 4, 0])]); },
  lampHead() { return mergeColored([P(G.box(0.34, 0.36, 0.34), '#ffd27a', [0, 2.88, 0])]); },
};

// ───────────────────────── Phông nền (vòng núi/đồi) ─────────────────────────
const BACKDROPS = {
  hills(parts, x, z, rand) {
    const r = rand(6, 12);
    parts.push(P(G.ico(r, 1), rand(0, 1) > 0.5 ? '#5fae4b' : '#4f9a44', [x, -r * 0.35, z], [rand(0, 3), rand(0, 3), 0], [1, rand(0.45, 0.7), 1]));
    if (rand(0, 1) > 0.5) parts.push(P(G.cone(1.6, 3.6, 7), '#2f7d3b', [x + rand(-3, 3), r * 0.2 + 1.6, z + rand(-3, 3)]));
  },
  islands(parts, x, z, rand) {
    const r = rand(5, 9);
    parts.push(P(G.ico(r, 1), '#e8d29a', [x, -r * 0.55, z], [0, rand(0, 3), 0], [1, 0.5, 1]));
    parts.push(P(G.ico(r * 0.75, 1), '#5fbf6a', [x, -r * 0.25, z], [0, rand(0, 3), 0], [1, 0.55, 1]));
  },
  peaks(parts, x, z, rand) {
    const h = rand(14, 30), r = h * rand(0.45, 0.6);
    parts.push(P(G.cone(r, h, 7), rand(0, 1) > 0.5 ? '#8e98a3' : '#7c8794', [x, h / 2 - 1, z], [0, rand(0, 3), 0]));
    parts.push(P(G.cone(r * 0.42, h * 0.42, 7), '#ffffff', [x, h - h * 0.21 - 1, z], [0, rand(0, 3), 0]));
  },
  mesas(parts, x, z, rand) {
    const r = rand(6, 12), h = rand(5, 11);
    const cols = ['#b85d32', '#e0a06a', '#a34a2a', '#d4814a'];
    let y = 0, k = 0;
    while (y < h) { const hh = rand(1.2, 2.6); parts.push(P(G.cyl(r * (1 - y / h * 0.12), r * (1.02 - y / h * 0.12), hh, 7), cols[k++ % 4], [x, y + hh / 2, z])); y += hh; }
  },
  blossom(parts, x, z, rand) {
    const r = rand(6, 11);
    parts.push(P(G.ico(r, 1), '#6fbf5e', [x, -r * 0.4, z], [rand(0, 3), 0, 0], [1, 0.55, 1]));
    for (let i = 0; i < 3; i++) parts.push(P(G.ico(rand(1.2, 2), 0), i % 2 ? '#f7a8c9' : '#ffc9de', [x + rand(-r * 0.6, r * 0.6), r * 0.2 + 1, z + rand(-r * 0.6, r * 0.6)]));
  },
};

// ───────────────────────── 5 VÙNG ─────────────────────────
export const BIOMES = {
  // ═══ LỚP 2 · LÀNG ĐỒNG CỎ ═══
  '2': {
    minimap: '#7cc35e', minimapHigh: '#4f9a44',
    name: 'Làng Đồng Cỏ', layout: 'serpentine', river: true, lakes: 1,
    road: ['#b99a62', '#d6bb86'], roadStyle: 'dirt', plaza: ['#d9d0bd', '#b9ae98'], outer: '#5fa548',
    portal: ['#7cd35e', '#fff0a8'], hemiGround: '#5a7a3a', backdrop: BACKDROPS.hills,
    terrain: (n, x, z) => Math.max(-0.05, (n(x * 0.035, z * 0.035) - 0.42) * 3.4),
    groundColor(c, { h, slope, n, n2 }) {
      c.copy(mix('#86cc63', '#5fae4b', n));
      if (n2 > 0.72) c.lerp(new THREE.Color('#a7d96f'), 0.5);
      if (h > 1.1) c.lerp(new THREE.Color('#4f9a44'), 0.4);
      if (slope > 0.55) c.lerp(new THREE.Color('#8a7a52'), 0.5);
      if (h < -0.15) c.set('#b9a77a');
    },
    decorate(ctx) {
      const { rand } = ctx;
      // cây: tròn 2 màu + bạch dương + thông
      const rounds = collect(ctx, Math.round(ctx.area / 70), 1.8, (x, z) => ({ x, z, s: rand(0.8, 1.3), ry: rand(0, 6) }));
      place(ctx, PROTO.roundTree('#4fae4f', '#6cc35a'), rounds.filter((_, i) => i % 3 !== 2), { tree: true });
      place(ctx, PROTO.roundTree('#3d9a46', '#86c94f'), rounds.filter((_, i) => i % 3 === 2), { tree: true });
      place(ctx, PROTO.birch(), collect(ctx, Math.round(ctx.area / 260), 1.5, (x, z) => ({ x, z, s: rand(0.9, 1.2), ry: rand(0, 6) })), { tree: true });
      place(ctx, PROTO.pine('#2f7d3b', '#3a9147'), collect(ctx, Math.round(ctx.area / 300), 1.5, (x, z) => ({ x, z, s: rand(0.8, 1.2) })), { tree: true });
      place(ctx, PROTO.bush('#4aa654', '#57b45f'), collect(ctx, Math.round(ctx.area / 180), 0.8, (x, z) => ({ x, z, s: rand(0.7, 1.2), ry: rand(0, 6) })), { tree: true });
      place(ctx, PROTO.rock(), collect(ctx, Math.round(ctx.area / 280), 0.8, (x, z) => ({ x, z, s: rand(0.6, 1.4), ry: rand(0, 6) })));
      // ruộng hoa nhiều màu
      ['#ffd34d', '#ff7aa8', '#ffffff', '#b58cff', '#ff9a3c'].forEach(c =>
        place(ctx, PROTO.flowerPatch([c, c, '#ffffff']), collect(ctx, Math.round(ctx.area / 420), 0.6, (x, z) => ({ x, z, s: rand(1.1, 1.6), ry: rand(0, 6) })), { detail: true }));
      // nhà mái đỏ/xanh quanh quảng trường + dọc đường
      const houses = [];
      alongRoad(ctx, 26, (p, t, i) => {
        const side = i % 2 ? 1 : -1, nx = -t.z * side, nz = t.x * side;
        const x = p.x + nx * 7.5, z = p.z + nz * 7.5;
        if (ctx.free(x, z, 2.2)) houses.push({ x, z, ry: Math.atan2(-nx, -nz), s: rand(0.9, 1.15), roof: i % 3 });
      });
      const houseGeo = r => mergeColored([
        P(G.box(2.6, 1.8, 2.2), '#f3e6c8', [0, 0.9, 0]), P(G.box(2.7, 0.2, 2.3), '#9b7b55', [0, 0.1, 0]),
        P(G.cyl(0, 2.05, 1.4, 4), r === 0 ? '#d9483b' : r === 1 ? '#3f7fd1' : '#e08a2c', [0, 2.5, 0], [0, Math.PI / 4, 0], [1, 1, 0.85]),
        P(G.box(0.6, 1.0, 0.08), '#7a4d2b', [0, 0.5, 1.11]), P(G.box(0.35, 0.9, 0.35), '#8a6a52', [0.75, 2.9, -0.4]),
      ]);
      [0, 1, 2].forEach(r => place(ctx, houseGeo(r), houses.filter(h => h.roof === r)));
      const winGeo = mergeColored([P(G.box(0.45, 0.45, 0.06), '#ffd27a', [-0.75, 1.15, 1.11]), P(G.box(0.45, 0.45, 0.06), '#ffd27a', [0.75, 1.15, 1.11])]);
      place(ctx, winGeo, houses, { material: lampMatV(ctx) });
      // cối xay gió
      const mills = [];
      ctx.scatter(2, 3.5, (x, z) => { mills.push({ x, z }); });
      mills.forEach(m => {
        const y = ctx.heightAt(m.x, m.z);
        const body = new THREE.Mesh(mergeColored([P(G.cyl(0.9, 1.4, 4.5, 8), '#efe3cc', [0, 2.25, 0]), P(G.cone(1.2, 1.3, 8), '#b8432f', [0, 5.1, 0]), P(G.box(0.6, 1, 0.1), '#7a4d2b', [0, 0.5, 1.28])]), LAM());
        body.position.set(m.x, y, m.z); ctx.root.add(body);
        const blades = new THREE.Mesh(mergeColored([0, 1, 2, 3].map(k => P(G.box(0.35, 3.2, 0.06), '#f6efe0', [0, 1.6, 0], [0, 0, 0]))).rotateZ(0), LAM());
        const hub = new THREE.Group();
        for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(G.box(0.4, 3.0, 0.06), new THREE.MeshLambertMaterial({ color: '#f6efe0', flatShading: true })); b.position.y = 1.5; const arm = new THREE.Group(); arm.add(b); arm.rotation.z = k * Math.PI / 2; hub.add(arm); }
        hub.position.set(m.x, y + 4.4, m.z + 1.2); ctx.root.add(hub);
        blades.geometry.dispose();
        ctx.anims.push(dt => { hub.rotation.z += dt * 0.9; });
      });
      // giếng nước gần quảng trường
      const wx = ctx.plaza.x + ctx.plaza.dirX * -2 + 4, wz = ctx.plaza.z + 4;
      place(ctx, mergeColored([P(G.cyl(0.9, 0.95, 0.8, 10), '#9aa3ad', [0, 0.4, 0]), P(G.cyl(0.75, 0.75, 0.05, 10), '#3a7fbf', [0, 0.75, 0]),
        P(G.box(0.12, 1.6, 0.12), '#7a4d2b', [-0.8, 1.2, 0]), P(G.box(0.12, 1.6, 0.12), '#7a4d2b', [0.8, 1.2, 0]), P(G.cyl(0, 1.3, 0.7, 4), '#b8432f', [0, 2.2, 0], [0, Math.PI / 4, 0])]),
        [{ x: wx, z: wz }]);
      // hàng rào gỗ dọc đường
      const fence = [];
      alongRoad(ctx, 3.2, (p, t, i) => { if (Math.floor(i / 6) % 3) return; [-1, 1].forEach(sd => { const x = p.x - t.z * 3.1 * sd, z = p.z + t.x * 3.1 * sd; if (ctx.free(x, z, -2.4)) fence.push({ x, z, ry: Math.atan2(t.x, t.z) }); }); });
      place(ctx, mergeColored([P(G.box(0.14, 0.9, 0.14), '#8c5f37', [0, 0.45, 0]), P(G.box(0.06, 0.1, 3.2), '#9b6b3f', [0, 0.72, 0]), P(G.box(0.06, 0.1, 3.2), '#9b6b3f', [0, 0.4, 0])]), fence, { tree: true });
      // đống rơm
      place(ctx, mergeColored([P(G.cyl(0.6, 0.8, 0.9, 8), '#e8c45a', [0, 0.45, 0]), P(G.cone(0.6, 0.6, 8), '#f0d06a', [0, 1.2, 0])]), collect(ctx, 10, 1, (x, z) => ({ x, z, s: rand(0.8, 1.2) })));
      // đèn đường (sáng ban đêm)
      const lamps = [];
      alongRoad(ctx, 18, (p, t, i) => { const sd = i % 2 ? 1 : -1; const x = p.x - t.z * 2.7 * sd, z = p.z + t.x * 2.7 * sd; if (ctx.free(x, z, -2.2)) lamps.push({ x, z }); });
      place(ctx, PROTO.lampPost(), lamps, { tree: true });
      place(ctx, PROTO.lampHead(), lamps, { material: lampMat(ctx, '#ffd27a', 1.6), tree: true });
      lamps.forEach(l => glowSprite(ctx, '#ffcf6a', 2.6, new THREE.Vector3(l.x, ctx.heightAt(l.x, l.z) + 2.9, l.z)));
      // cầu gỗ nơi đường cắt sông
      bridges(ctx);
      butterflies(ctx, 18);
    },
  },

  // ═══ LỚP 3 · BỜ BIỂN NHIỆT ĐỚI ═══
  '3': {
    minimap: '#efdcae', minimapHigh: '#9bd46e',
    name: 'Bờ Biển Nhiệt Đới', layout: 'coast', sea: true, lakes: 0,
    road: ['#c9a878', '#e7d3a6'], roadStyle: 'planks', plaza: ['#f2e2b8', '#d6c08f'], outer: '#3fa6dd',
    portal: ['#3fc4ff', '#fff6c8'], hemiGround: '#c9b27a', backdrop: BACKDROPS.islands, water: '#2fb3e0', waterEmissive: '#0a5a7a',
    terrain: (n, x, z) => Math.max(0, (n(x * 0.05, z * 0.05) - 0.5) * 1.6),
    groundColor(c, { h, slope, n, n2, coast }) {
      c.copy(mix('#9bd46e', '#7cc35e', n));
      const sand = mix('#f4e2b0', '#e9d29a', n2);
      if (coast < 14) c.lerp(sand, Math.min(1, (14 - coast) / 6));
      if (coast < 2) c.copy(mix('#d9bf86', '#c9ab72', n2));
      if (slope > 0.5) c.lerp(new THREE.Color('#c9b07a'), 0.4);
    },
    decorate(ctx) {
      const { rand } = ctx;
      // dừa: dày ven biển, thưa trong đất liền
      const palms = collect(ctx, Math.round(ctx.area / 150), 2.2, (x, z) => {
        const cd = ctx.coastX(z) - x;
        if (cd > 22 && rand(0, 1) > 0.35) return null;
        return { x, z, s: rand(0.75, 1.05), ry: rand(0, 6) };
      });
      place(ctx, PROTO.palm(), palms, { tree: true });
      place(ctx, PROTO.roundTree('#2fae6f', '#45c27f'), collect(ctx, Math.round(ctx.area / 260), 1.6, (x, z) => ctx.coastX(z) - x > 18 ? { x, z, s: rand(0.8, 1.1) } : null), { tree: true });
      place(ctx, PROTO.bush('#3cb85c', '#58c96e'), collect(ctx, Math.round(ctx.area / 120), 0.8, (x, z) => ({ x, z, s: rand(0.7, 1.1) })), { tree: true });
      place(ctx, PROTO.rock('#c9bfae', '#a99f8e'), collect(ctx, Math.round(ctx.area / 220), 0.6, (x, z) => ({ x, z, s: rand(0.6, 1.6), ry: rand(0, 6) })));
      // ô che nắng + ghế
      const umb = [];
      for (let z = ctx.bounds.minZ + 12; z < ctx.bounds.maxZ - 12; z += rand(9, 16)) { const x = ctx.coastX(z) - rand(3, 7); if (ctx.free(x, z, 0.5)) umb.push({ x, z, ry: rand(0, 6), c: umb.length % 3 }); }
      ['#ff5a5a', '#3fa6ff', '#ffcb05'].forEach((col, k) => place(ctx, mergeColored([P(G.cyl(0.05, 0.05, 2.4, 5), '#f4f4f4', [0, 1.2, 0]), P(G.cone(1.5, 0.55, 8), col, [0, 2.45, 0]), P(G.cone(0.6, 0.25, 8), '#ffffff', [0, 2.75, 0]),
        P(G.box(0.7, 0.12, 1.8), '#ffffff', [1.2, 0.3, 0.2], [0, 0.3, 0]), P(G.box(0.7, 0.12, 0.6), col, [1.15, 0.55, 1.0], [0.7, 0.3, 0])]), umb.filter(u => u.c === k)));
      // vỏ sò, sao biển
      place(ctx, mergeColored([P(G.cone(0.18, 0.06, 5), '#ff9a7a', [0, 0.03, 0]), P(G.cone(0.12, 0.05, 6), '#fff0e0', [0.5, 0.03, 0.3])]),
        collect(ctx, 50, 0.1, (x, z) => ctx.coastX(z) - x < 8 ? { x, z, ry: rand(0, 6), s: rand(0.8, 1.5) } : null), { detail: true });
      // bến gỗ + thuyền + hải đăng
      const docks = [];
      for (let k = 0; k < 3; k++) {
        const z = ctx.bounds.minZ + (ctx.bounds.maxZ - ctx.bounds.minZ) * (0.2 + k * 0.3), x0 = ctx.coastX(z) - 1;
        const dock = new THREE.Mesh(mergeColored([
          P(G.box(9, 0.18, 2.2), '#a9784a', [4.5, 0, 0]),
          ...[0, 2, 4, 6, 8].flatMap(dx => [P(G.cyl(0.12, 0.12, 1.6, 5), '#7a5230', [dx + 0.3, -0.6, 0.95]), P(G.cyl(0.12, 0.12, 1.6, 5), '#7a5230', [dx + 0.3, -0.6, -0.95])]),
        ]), LAM());
        dock.position.set(x0, ctx.waterY + 0.55, z); ctx.root.add(dock);
        docks.push({ x: x0 + 9, z });
        const boat = new THREE.Mesh(mergeColored([
          P(G.box(1.2, 0.5, 3), k % 2 ? '#e5483b' : '#3f7fd1', [0, 0.25, 0]), P(G.cone(0.6, 1, 4), k % 2 ? '#e5483b' : '#3f7fd1', [0, 0.25, 1.9], [Math.PI / 2, 0, 0], [1, 1, 0.42]),
          P(G.box(1.0, 0.1, 2.6), '#d9b27a', [0, 0.5, 0]), P(G.cyl(0.05, 0.05, 2.8, 5), '#7a5230', [0, 1.9, 0]), P(G.cone(0.9, 2.2, 3), '#ffffff', [0.35, 2.1, 0], [0, Math.PI / 2, 0], [1, 1, 0.12]),
        ]), LAM());
        boat.position.set(x0 + 10.5, ctx.waterY, z + 2); ctx.root.add(boat);
        const ph = k * 1.7;
        ctx.anims.push(() => { boat.position.y = ctx.waterY + Math.sin(Core.time * 1.4 + ph) * 0.1; boat.rotation.z = Math.sin(Core.time * 1.1 + ph) * 0.06; });
      }
      // hải đăng trên mỏm cát ở cuối đường
      const end = ctx.curve.getPointAt(0.97);
      const lhz = end.z, lhx = Math.min(ctx.coastX(lhz) - 3, end.x + 9);
      const lh = new THREE.Mesh(mergeColored([
        P(G.cyl(1.3, 1.6, 1.2, 10), '#9aa3ad', [0, 0.6, 0]),
        ...[0, 1, 2, 3].map(i => P(G.cyl(1.0 - i * 0.1, 1.1 - i * 0.1, 1.6, 10), i % 2 ? '#e5483b' : '#ffffff', [0, 2.0 + i * 1.6, 0])),
        P(G.cyl(0.95, 0.95, 0.15, 10), '#3b3f46', [0, 8.05, 0]), P(G.cone(0.9, 1.1, 10), '#e5483b', [0, 9.5, 0]),
      ]), LAM());
      lh.position.set(lhx, ctx.heightAt(lhx, lhz), lhz); ctx.root.add(lh);
      const lamp = new THREE.Mesh(G.cyl(0.6, 0.6, 0.8, 10), lampMat(ctx, '#fff2a8', 2.2)); lamp.position.set(lhx, lh.position.y + 8.55, lhz); ctx.root.add(lamp);
      const beam = glowSprite(ctx, '#fff2a8', 6, lamp.position.clone());
      // hải âu bay vòng
      seagulls(ctx, 7);
    },
  },

  // ═══ LỚP 4 · NÚI TUYẾT ═══
  '4': {
    minimap: '#e8f0f6', minimapHigh: '#9aa6b2',
    name: 'Núi Tuyết', layout: 'switchback', lakes: 2, iceLakes: true,
    road: ['#a8b7c6', '#c9d6e2'], roadStyle: 'stones', plaza: ['#e6eef5', '#b9c6d2'], outer: '#e8f0f6',
    portal: ['#8fe8ff', '#ffffff'], hemiGround: '#b9cad8', backdrop: BACKDROPS.peaks,
    terrain: (n, x, z) => Math.max(0, (n(x * 0.03, z * 0.03) - 0.38) * 6.2),
    groundColor(c, { h, slope, n, n2 }) {
      c.copy(mix('#f6f9fc', '#dfeaf4', n));
      if (n2 > 0.75) c.lerp(new THREE.Color('#cfdeec'), 0.6);
      if (slope > 0.75) c.lerp(new THREE.Color('#8e98a3'), Math.min(1, (slope - 0.75) * 1.6));
    },
    decorate(ctx) {
      const { rand } = ctx;
      const pines = collect(ctx, Math.round(ctx.area / 60), 1.8, (x, z) => ({ x, z, s: rand(0.8, 1.45), ry: rand(0, 6) }));
      place(ctx, PROTO.pine('#2f5e4a', '#3a6e56', true), pines.filter((_, i) => i % 2), { tree: true });
      place(ctx, PROTO.pine('#24503f', '#467a62', true), pines.filter((_, i) => !(i % 2)), { tree: true });
      place(ctx, mergeColored([P(G.dode(0.6), '#8e98a3', [0, 0.2, 0], [0.3, 0.5, 0], [1, 0.65, 1]), P(G.dode(0.45), '#ffffff', [0, 0.45, 0], [0.3, 0.5, 0], [1.05, 0.35, 1.05])]),
        collect(ctx, Math.round(ctx.area / 260), 0.8, (x, z) => ({ x, z, s: rand(0.6, 1.6), ry: rand(0, 6) })));
      // người tuyết
      place(ctx, mergeColored([P(G.sph(0.6, 10, 8), '#ffffff', [0, 0.55, 0]), P(G.sph(0.42, 10, 8), '#ffffff', [0, 1.35, 0]), P(G.sph(0.3, 10, 8), '#ffffff', [0, 1.95, 0]),
        P(G.cone(0.07, 0.4, 6), '#ff8a2a', [0, 1.95, 0.4], [Math.PI / 2, 0, 0]), P(G.cyl(0.28, 0.3, 0.35, 8), '#2b3a67', [0, 2.3, 0]), P(G.cyl(0.4, 0.4, 0.05, 8), '#2b3a67', [0, 2.13, 0]),
        P(G.tor(0.38, 0.08, 5, 10), '#e5483b', [0, 1.7, 0], [Math.PI / 2, 0, 0])]),
        collect(ctx, 8, 1.5, (x, z) => ({ x, z, ry: rand(-1, 1) + Math.PI })));
      // lều trại + lửa trại
      const camps = collect(ctx, 5, 3, (x, z) => ({ x, z, ry: rand(0, 6) }));
      place(ctx, mergeColored([P(G.cone(1.4, 2.0, 4), '#e5483b', [0, 1.0, 0], [0, Math.PI / 4, 0]), P(G.box(0.5, 0.8, 0.05), '#3a1f1a', [0, 0.4, 0.98])]), camps);
      camps.forEach(cp => {
        const fx = cp.x + 2.2, fz = cp.z + 0.5, y = ctx.heightAt(fx, fz);
        const logs = new THREE.Mesh(mergeColored([P(G.cyl(0.1, 0.1, 1, 5), '#6b4426', [0, 0.1, 0], [0, 0, Math.PI / 2]), P(G.cyl(0.1, 0.1, 1, 5), '#6b4426', [0, 0.1, 0], [Math.PI / 2, 0, 0])]), LAM());
        logs.position.set(fx, y, fz); ctx.root.add(logs);
        const fl = glowSprite(ctx, '#ff8a2a', 1.4, new THREE.Vector3(fx, y + 0.5, fz), false);
        const fl2 = glowSprite(ctx, '#ffd25a', 0.7, new THREE.Vector3(fx, y + 0.45, fz), false);
        ctx.anims.push(() => { const k = 1 + Math.sin(Core.time * 13 + fx) * 0.12 + Math.sin(Core.time * 7.3) * 0.08; fl.scale.setScalar(1.4 * k); fl2.scale.setScalar(0.7 * k); });
        smoke(ctx, new THREE.Vector3(fx, y + 0.8, fz));
      });
      // tinh thể băng phát sáng
      const crystals = collect(ctx, 22, 1, (x, z) => ({ x, z, s: rand(0.6, 1.4), ry: rand(0, 6), rz: rand(-0.3, 0.3) }));
      const crMat = new THREE.MeshLambertMaterial({ color: '#9fe8ff', emissive: '#5fd0ff', emissiveIntensity: 0.5, flatShading: true, transparent: true, opacity: 0.9 });
      place(ctx, mergeColored([P(G.oct(0.35), '#ffffff', [0, 0.7, 0], [0, 0, 0], [0.7, 2, 0.7]), P(G.oct(0.22), '#ffffff', [0.35, 0.4, 0.1], [0, 0, 0.5], [0.7, 1.8, 0.7]), P(G.oct(0.2), '#ffffff', [-0.3, 0.35, -0.1], [0, 0, -0.5], [0.7, 1.6, 0.7])]), crystals, { material: crMat });
      ctx.lamps.push({ mat: crMat, on: 1.3, off: 0.5 });
      // lều tuyết (igloo)
      place(ctx, mergeColored([P(new THREE.SphereGeometry(1.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#f2f7fb', [0, 0, 0]), P(G.cyl(0.6, 0.6, 1.0, 8, 1), '#e8f0f6', [0, 0.45, 1.3], [Math.PI / 2, 0, 0]), P(G.box(0.7, 0.75, 0.05), '#33465e', [0, 0.38, 1.82])]),
        collect(ctx, 4, 3, (x, z) => ({ x, z, ry: rand(0, 6) })));
      // đèn lồng đá
      const lamps = [];
      alongRoad(ctx, 22, (p, t, i) => { const sd = i % 2 ? 1 : -1; const x = p.x - t.z * 2.7 * sd, z = p.z + t.x * 2.7 * sd; if (ctx.free(x, z, -2.2)) lamps.push({ x, z }); });
      place(ctx, PROTO.lampPost('#4a5562'), lamps, { tree: true });
      place(ctx, PROTO.lampHead(), lamps, { material: lampMat(ctx, '#ffe0a0', 1.6), tree: true });
      lamps.forEach(l => glowSprite(ctx, '#ffd88a', 2.6, new THREE.Vector3(l.x, ctx.heightAt(l.x, l.z) + 2.9, l.z)));
    },
  },

  // ═══ LỚP 5 · HẺM NÚI ĐÁ ĐỎ ═══
  '5': {
    minimap: '#d98a52', minimapHigh: '#a34a2a',
    name: 'Hẻm Núi Đá Đỏ', layout: 'canyon', lakes: 1, steepLimit: 2.2, flatGround: true, cell: 1.5,
    road: ['#8c6a4a', '#a8855f'], roadStyle: 'dirt', plaza: ['#d9b48a', '#b48a5e'], outer: '#c4703e',
    portal: ['#ff8a3c', '#ffe0a8'], hemiGround: '#a85f35', backdrop: BACKDROPS.mesas, water: '#3f9fc4',
    terrain: (n, x, z) => {
      const v = n(x * 0.028, z * 0.028);
      if (v < 0.48) return (n(x * 0.2, z * 0.2) - 0.5) * 0.3;
      const t = (v - 0.48) * 22;                          // bậc thang
      return Math.floor(t / 1.7) * 1.7 + Math.pow((t % 1.7) / 1.7, 6) * 1.7;
    },
    groundColor(c, { h, slope, n, n2 }) {
      c.copy(mix('#e09a5e', '#c97a44', n));
      if (n2 > 0.7) c.lerp(new THREE.Color('#f0b77a'), 0.4);
      if (h > 0.8) { const band = Math.floor(h / 1.7) % 3; c.lerp(new THREE.Color(['#b85d32', '#e8a870', '#a34a2a'][band]), 0.75); }
      if (slope > 1.0) c.lerp(new THREE.Color('#8f4527'), 0.5);
    },
    decorate(ctx) {
      const { rand } = ctx;
      place(ctx, PROTO.cactus(), collect(ctx, Math.round(ctx.area / 200), 1.6, (x, z) => ctx.heightAt(x, z) < 0.5 ? { x, z, s: rand(0.7, 1.3), ry: rand(0, 6) } : null), { tree: true });
      place(ctx, PROTO.bush('#a08a4a', '#8a7a3a'), collect(ctx, Math.round(ctx.area / 160), 0.6, (x, z) => ({ x, z, s: rand(0.5, 0.9) })), { tree: true });
      // cột đá (hoodoo)
      place(ctx, mergeColored([P(G.cyl(0.9, 1.2, 1.4, 7), '#b85d32', [0, 0.7, 0]), P(G.cyl(0.7, 0.9, 1.4, 7), '#e0a06a', [0, 2.1, 0]), P(G.cyl(0.55, 0.7, 1.2, 7), '#a34a2a', [0, 3.4, 0]), P(G.dode(0.9), '#c46a3a', [0, 4.5, 0], [0.4, 0, 0.2], [1.2, 0.6, 1.2])]),
        collect(ctx, Math.round(ctx.area / 260), 2.2, (x, z) => ctx.heightAt(x, z) < 0.5 ? { x, z, s: rand(0.8, 1.5), ry: rand(0, 6) } : null), { tree: true });
      place(ctx, PROTO.rock('#c46a3a', '#9c4a28'), collect(ctx, Math.round(ctx.area / 220), 0.6, (x, z) => ({ x, z, s: rand(0.6, 2.2), ry: rand(0, 6) })));
      // hầm mỏ có đèn
      const mines = collect(ctx, 3, 3, (x, z) => ctx.heightAt(x, z) < 0.5 ? { x, z, ry: rand(0, 6) } : null);
      place(ctx, mergeColored([P(G.box(3.2, 3.0, 2.0), '#a34a2a', [0, 1.5, 0]), P(G.box(1.8, 2.0, 0.1), '#1a0f0a', [0, 1.0, 1.01]),
        P(G.box(0.25, 2.3, 0.25), '#6b4426', [-1.0, 1.15, 1.1]), P(G.box(0.25, 2.3, 0.25), '#6b4426', [1.0, 1.15, 1.1]), P(G.box(2.4, 0.3, 0.3), '#6b4426', [0, 2.35, 1.1]),
        P(G.box(0.1, 0.1, 3), '#7a7a7a', [-0.4, 0.05, 2.4]), P(G.box(0.1, 0.1, 3), '#7a7a7a', [0.4, 0.05, 2.4])]), mines);
      mines.forEach(m => { const y = ctx.heightAt(m.x, m.z); const c = Math.cos(m.ry), s = Math.sin(m.ry);
        [-1.4, 1.4].forEach(dx => glowSprite(ctx, '#ffb84a', 1.6, new THREE.Vector3(m.x + c * dx + s * 1.2, y + 2.0, m.z - s * dx + c * 1.2), false)); });
      // biển gỗ chỉ đường
      const signs = [];
      alongRoad(ctx, 30, (p, t, i) => { const x = p.x - t.z * 3, z = p.z + t.x * 3; if (ctx.free(x, z, -2.4)) signs.push({ x, z, ry: Math.atan2(t.x, t.z) + Math.PI / 2 }); });
      place(ctx, mergeColored([P(G.box(0.12, 1.5, 0.12), '#6b4426', [0, 0.75, 0]), P(G.box(1.1, 0.4, 0.08), '#a8784a', [0.2, 1.3, 0], [0, 0, -0.08])]), signs, { tree: true });
      // cỏ khô lăn theo gió
      const tw = [];
      for (let i = 0; i < 8; i++) {
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 1), new THREE.MeshLambertMaterial({ color: '#b08a4a', wireframe: true }));
        const p = ctx.zones[Math.floor(rand(0, ctx.zones.length))];
        m.position.set(p.x + rand(-10, 10), 0.4, p.z + rand(-10, 10)); ctx.root.add(m);
        tw.push({ m, v: rand(0.8, 1.8), ph: rand(0, 6) });
      }
      ctx.anims.push(dt => tw.forEach(t => {
        t.m.position.x += t.v * dt; t.m.rotation.z -= t.v * dt * 2.5;
        t.m.position.y = ctx.heightAt(t.m.position.x, t.m.position.z) + 0.4 + Math.abs(Math.sin(Core.time * 3 + t.ph)) * 0.3;
        if (t.m.position.x > ctx.bounds.maxX) t.m.position.x = ctx.bounds.minX;
      }));
      // diều hâu bay vòng
      seagulls(ctx, 3, '#5a3a22');
    },
  },

  // ═══ LỚP 6 · VƯỜN HOA THẦN TIÊN ═══
  '6': {
    minimap: '#8ed676', minimapHigh: '#f7a8c9',
    name: 'Vườn Hoa Thần Tiên', layout: 'spiral', lakeCenter: true, lakes: 1,
    road: ['#d9b9b4', '#f1dcd6'], roadStyle: 'stones', plaza: ['#f3e3e0', '#cdb3ae'], outer: '#79c96a',
    portal: ['#ff7ac0', '#fff0fa'], hemiGround: '#6aa84f', backdrop: BACKDROPS.blossom, water: '#4fc0d8', waterEmissive: '#11607a',
    terrain: (n, x, z) => Math.max(0, (n(x * 0.045, z * 0.045) - 0.45) * 2.2),
    groundColor(c, { h, slope, n, n2 }) {
      c.copy(mix('#8ed676', '#6cbf5e', n));
      if (n2 > 0.68) c.lerp(new THREE.Color('#f7c3d8'), 0.35);
      if (n2 < 0.25) c.lerp(new THREE.Color('#c9ec8a'), 0.4);
      if (h < -0.15) c.set('#cbbfa0');
    },
    decorate(ctx) {
      const { rand } = ctx;
      const trees = collect(ctx, Math.round(ctx.area / 70), 1.8, (x, z) => ({ x, z, s: rand(0.85, 1.3), ry: rand(0, 6) }));
      place(ctx, PROTO.cherry(), trees.filter((_, i) => i % 3 === 0), { tree: true });
      place(ctx, PROTO.cherry('#ffffff', '#ffe0ec'), trees.filter((_, i) => i % 3 === 1), { tree: true });
      place(ctx, PROTO.roundTree('#e0562e', '#f08a3a', '#5b3a2e'), trees.filter((_, i) => i % 3 === 2), { tree: true });   // phong đỏ
      // trúc
      place(ctx, mergeColored([0, 1, 2, 3, 4].flatMap(i => [P(G.cyl(0.08, 0.09, 3.6 + i * 0.3, 5), '#6fbf4a', [Math.cos(i * 1.3) * 0.4, 1.8 + i * 0.15, Math.sin(i * 1.3) * 0.4]), P(G.cone(0.35, 0.8, 4), '#4fa63a', [Math.cos(i * 1.3) * 0.4, 3.7 + i * 0.3, Math.sin(i * 1.3) * 0.4])])),
        collect(ctx, Math.round(ctx.area / 280), 1, (x, z) => ({ x, z, ry: rand(0, 6) })), { tree: true });
      ['#ff6fa5', '#ffd34d', '#b58cff', '#ffffff', '#ff9a3c', '#6fc8ff'].forEach(c =>
        place(ctx, PROTO.flowerPatch([c, c, '#ffffff']), collect(ctx, Math.round(ctx.area / 360), 0.5, (x, z) => ({ x, z, s: rand(1.2, 1.8), ry: rand(0, 6) })), { detail: true }));
      place(ctx, PROTO.bush('#5aa852', '#ff9ac4'), collect(ctx, Math.round(ctx.area / 220), 0.8, (x, z) => ({ x, z, s: rand(0.7, 1.1) })), { tree: true });
      // cổng torii bắc ngang đường
      const toriis = [];
      alongRoad(ctx, 34, (p, t) => toriis.push({ x: p.x, z: p.z, y: ctx.heightAt(p.x, p.z), ry: Math.atan2(t.x, t.z) }));
      place(ctx, mergeColored([P(G.cyl(0.16, 0.2, 3.4, 8), '#d63a2c', [-1.9, 1.7, 0]), P(G.cyl(0.16, 0.2, 3.4, 8), '#d63a2c', [1.9, 1.7, 0]),
        P(G.box(5.0, 0.3, 0.4), '#2a2a2a', [0, 3.55, 0]), P(G.box(4.4, 0.22, 0.3), '#d63a2c', [0, 3.05, 0]), P(G.box(0.3, 0.5, 0.22), '#d63a2c', [0, 3.3, 0])]),
        toriis.map(t => ({ ...t, ry: t.ry + Math.PI / 2 })), { tree: true });
      // đèn đá (toro)
      const lamps = [];
      alongRoad(ctx, 16, (p, t, i) => { const sd = i % 2 ? 1 : -1; const x = p.x - t.z * 2.8 * sd, z = p.z + t.x * 2.8 * sd; if (ctx.free(x, z, -2.2)) lamps.push({ x, z, ry: rand(0, 6) }); });
      place(ctx, mergeColored([P(G.cyl(0.35, 0.45, 0.3, 6), '#a9a49a', [0, 0.15, 0]), P(G.cyl(0.14, 0.18, 0.9, 6), '#a9a49a', [0, 0.75, 0]), P(G.box(0.7, 0.12, 0.7), '#a9a49a', [0, 1.25, 0]),
        P(G.cyl(0, 0.62, 0.45, 4), '#8f8a80', [0, 1.95, 0], [0, Math.PI / 4, 0]), P(G.sph(0.1), '#8f8a80', [0, 2.2, 0])]), lamps, { tree: true });
      place(ctx, mergeColored([P(G.box(0.5, 0.5, 0.5), '#ffcf8a', [0, 1.55, 0])]), lamps, { material: lampMat(ctx, '#ffcf8a', 1.7), tree: true });
      lamps.forEach(l => glowSprite(ctx, '#ffc070', 2.2, new THREE.Vector3(l.x, ctx.heightAt(l.x, l.z) + 1.55, l.z)));
      // đảo giữa hồ + tháp chùa
      const L0 = ctx.lakes[0];
      if (L0) {
        const isl = new THREE.Mesh(mergeColored([P(G.cyl(3.2, 3.8, 1.2, 10), '#8ed676', [0, 0, 0]), P(G.cyl(3.4, 3.4, 0.2, 10), '#cbbfa0', [0, -0.45, 0])]), LAM());
        isl.position.set(L0.x, ctx.waterY + 0.3, L0.z); ctx.root.add(isl);
        const pag = []; const cols = ['#d63a2c', '#2a2a2a'];
        for (let i = 0; i < 4; i++) {
          const w = 2.2 - i * 0.4, y = 0.6 + i * 1.25;
          pag.push(P(G.box(w * 0.7, 0.9, w * 0.7), '#f3e6c8', [0, y + 0.45, 0]), P(G.cyl(0, w, 0.5, 4), cols[i % 2], [0, y + 1.1, 0], [0, Math.PI / 4, 0]));
        }
        pag.push(P(G.cyl(0.05, 0.05, 1.2, 4), '#ffcb05', [0, 6.2, 0]));
        const pg = new THREE.Mesh(mergeColored(pag), LAM()); pg.position.copy(isl.position); ctx.root.add(pg);
        glowSprite(ctx, '#ffd27a', 4, isl.position.clone().add(new THREE.Vector3(0, 3, 0)));
        // cá koi bơi vòng
        const koi = [];
        for (let i = 0; i < 8; i++) {
          const f = new THREE.Mesh(mergeColored([P(G.sph(0.22, 6, 4), i % 3 ? '#ff8a3c' : '#ffffff', [0, 0, 0], [0, 0, 0], [1, 0.5, 2]), P(G.cone(0.15, 0.3, 4), '#ff6a2a', [0, 0, -0.5], [-Math.PI / 2, 0, 0])]), LAM());
          ctx.root.add(f); koi.push({ f, r: rand(4.6, L0.r + 0.6), ph: rand(0, 6), v: rand(0.25, 0.5) * (i % 2 ? 1 : -1) });
        }
        ctx.anims.push(() => koi.forEach(k => {
          const a = Core.time * k.v + k.ph;
          k.f.position.set(L0.x + Math.cos(a) * k.r, ctx.waterY + 0.05, L0.z + Math.sin(a) * k.r);
          k.f.rotation.y = -a + (k.v > 0 ? 0 : Math.PI);
        }));
      }
      butterflies(ctx, 26);
    },
  },
};

// ───────────────────────── Hiệu ứng sống động ─────────────────────────
function lampMatV(ctx) {     // vật liệu cửa sổ dùng màu đỉnh
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffcf6a', emissiveIntensity: 0.05, flatShading: true });
  ctx.lamps.push({ mat: m, on: 1.2, off: 0.05 });
  return m;
}
function bridges(ctx) {
  if (!ctx.rivers.length) return;
  const river = ctx.rivers[0].pts;
  const near = (p) => river.some(r => Math.hypot(r.x - p.x, r.z - p.z) < 2.8);
  const runs = []; let cur = null;
  ctx.samples.forEach((p, i) => { if (near(p)) { if (!cur) { cur = [i, i]; runs.push(cur); } else cur[1] = i; } else cur = null; });
  runs.forEach(([a, b]) => {
    const mid = ctx.samples[Math.floor((a + b) / 2)];
    const t = ctx.curve.getTangentAt(Math.floor((a + b) / 2) / (ctx.samples.length - 1));
    const len = Math.max(7, (b - a) * 0.8 + 4);
    const parts = [P(G.box(3.6, 0.2, len), '#a8784a', [0, 0.1, 0])];
    for (let k = -len / 2 + 0.5; k < len / 2; k += 1.2) parts.push(P(G.box(3.7, 0.06, 0.12), '#7a5230', [0, 0.22, k]));
    [-1.75, 1.75].forEach(x => { parts.push(P(G.box(0.12, 0.12, len), '#8c5f37', [x, 0.85, 0])); for (let k = -len / 2; k <= len / 2; k += 1.6) parts.push(P(G.box(0.14, 0.8, 0.14), '#7a5230', [x, 0.45, k])); });
    const m = new THREE.Mesh(mergeColored(parts), LAM());
    m.position.set(mid.x, ctx.heightAt(mid.x, mid.z), mid.z);
    m.rotation.y = Math.atan2(t.x, t.z);
    ctx.root.add(m);
  });
}
function butterflies(ctx, n) {
  const wingGeo = new THREE.PlaneGeometry(0.22, 0.16);
  const cols = ['#ffd34d', '#ff7aa8', '#7fd3ff', '#ffffff', '#ff9a3c'];
  const bs = [];
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group();
    const m = new THREE.MeshBasicMaterial({ color: cols[i % cols.length], side: THREE.DoubleSide });
    const l = new THREE.Mesh(wingGeo, m); l.position.x = -0.11; const r = new THREE.Mesh(wingGeo, m); r.position.x = 0.11;
    const lp = new THREE.Group(); lp.add(l); const rp = new THREE.Group(); rp.add(r);
    g.add(lp, rp); g.userData = { lp, rp };
    const z = ctx.zones[Math.floor(ctx.rand(0, ctx.zones.length))];
    const home = new THREE.Vector3(z.x + ctx.rand(-6, 6), 0, z.z + ctx.rand(-6, 6));
    ctx.root.add(g);
    g.userData.detail = true;
    bs.push({ g, home, ph: ctx.rand(0, 6), sp: ctx.rand(0.5, 1) });
  }
  ctx.anims.push(() => {
    const t = Core.time;
    bs.forEach(b => {
      const a = t * b.sp + b.ph;
      const x = b.home.x + Math.cos(a) * 2.2 + Math.sin(a * 2.3) * 0.6, z = b.home.z + Math.sin(a * 0.8) * 2.2;
      b.g.position.set(x, ctx.heightAt(x, z) + 1.0 + Math.sin(a * 3) * 0.3, z);
      b.g.rotation.y = -a;
      const f = Math.sin(t * 22 + b.ph) * 1.1;
      b.g.userData.lp.rotation.y = f; b.g.userData.rp.rotation.y = -f;
    });
  });
}
function seagulls(ctx, n, color = '#ffffff') {
  const birds = [];
  const geo = mergeColored([P(G.box(0.7, 0.04, 0.16), color, [-0.35, 0, 0], [0, 0, 0.35]), P(G.box(0.7, 0.04, 0.16), color, [0.35, 0, 0], [0, 0, -0.35]), P(G.box(0.12, 0.1, 0.4), color, [0, -0.05, 0])]);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    ctx.root.add(m);
    const z = ctx.zones[Math.floor(ctx.rand(0, ctx.zones.length))];
    birds.push({ m, c: new THREE.Vector3(z.x + ctx.rand(-10, 10), ctx.rand(9, 14), z.z), r: ctx.rand(6, 14), sp: ctx.rand(0.2, 0.4), ph: ctx.rand(0, 6) });
  }
  ctx.anims.push(() => birds.forEach(b => {
    const a = Core.time * b.sp + b.ph;
    b.m.position.set(b.c.x + Math.cos(a) * b.r, b.c.y + Math.sin(a * 3) * 0.6, b.c.z + Math.sin(a) * b.r);
    b.m.rotation.y = -a; b.m.rotation.z = Math.sin(Core.time * 6 + b.ph) * 0.25;
  }));
}
function smoke(ctx, pos) {
  const puffs = [];
  const mat = new THREE.SpriteMaterial({ map: glowTexLocal(), color: '#d8dde2', transparent: true, opacity: 0.4, depthWrite: false });
  for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(mat.clone()); ctx.root.add(s); puffs.push({ s, t: i / 6 }); }
  ctx.anims.push(dt => puffs.forEach(p => {
    p.t = (p.t + dt * 0.25) % 1;
    p.s.position.set(pos.x + Math.sin(p.t * 6) * 0.3 + p.t * 0.8, pos.y + p.t * 4, pos.z);
    p.s.scale.setScalar(0.5 + p.t * 1.8);
    p.s.material.opacity = 0.45 * (1 - p.t);
  }));
}
