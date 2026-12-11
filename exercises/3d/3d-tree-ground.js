/**
 * 3d-tree-ground.js — HOẠ TIẾT HỆ ĐẤT (bảng 16 hoạ tiết, bản thử 08/12).
 *
 * Học từ bản cũ: Động Đất = dậm 2 lần → bụi + vòng xung kích → đất NỨT toác dưới địch → vòng đá KHỐI 3D trồi lên
 *   (rockGeo, nâu sáng/nâu tối xen kẽ) → đá vụn văng + bụi cuộn; trạng thái Đất = bụi cuộn dưới chân + sỏi rơi lả tả.
 *   → Đá ở bản cũ là KHỐI 3D thật nên nhìn chắc, có mặt sáng tối. Bản mới giữ điều đó: đá là khối đa diện 3D
 *   (1 lần vẽ cho tất cả đá — InstancedMesh), còn bụi, sạn, vết nứt là tấm ảnh mềm.
 * Học từ mẫu ngoài (Earth Magic của Mythforge, Earth Slam 80.lv): bụi bốc NGAY khung đầu; vết nứt có trước rồi đá mới trồi;
 *   vết nứt sáng hổ phách rồi tối dần; đá vụn lăn, vỡ vụn; tường bụi cuộn; gai đá trồi thành hàng / thành vòng rồi lún xuống.
 * Ngôn ngữ hình hệ Đất: NẶNG, chắc, góc cạnh; rơi nhanh có nảy; bụi dày đục màu cát; ánh hổ phách chỉ ở kẽ nứt.
 */
export const EARTH_RAMP = [[0, '#120a04'], [0.14, '#2a1a0c'], [0.28, '#4a3018'], [0.42, '#6c4a28'], [0.56, '#8e6a40'],
  [0.68, '#ae8a5a'], [0.8, '#ccae80'], [0.9, '#e8d6b4'], [1, '#fff8ea']];
export const AMBER_RAMP = [[0, '#1a0600'], [0.14, '#4a1400'], [0.28, '#8a3000'], [0.42, '#c45a08'], [0.56, '#e88a1a'],
  [0.68, '#ffb030'], [0.8, '#ffd070'], [0.9, '#fff0b8'], [1, '#ffffff']];
export const GROUND_FX = { smokeA: [0.4, 0.31, 0.21], smokeB: [0.8, 0.7, 0.54], flow: 0.05, smokeFlow: 0.07, noiseAmt: 0.5, lightColor: '#ffb050', hiMask: 0.85 };

export function groundShapes(E) {
  const { fbm, sm } = E.noise;
  let sd0 = 77;
  const rr = () => { sd0 = (sd0 * 16807) % 2147483647; return sd0 / 2147483647; };
  const R = (a, b) => a + rr() * (b - a);
  const segDist = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1))); return [Math.hypot(px - ax - dx * t, py - ay - dy * t), t]; };
  /** bụi đất: cục dày đục, lổn nhổn (học atlas dust bản cũ: fbm 4 tầng, mép lởm chởm) */
  const dust = (seed) => (u, v) => {
    let d = 0;
    for (const [x, y, r] of [[0, -0.1, 0.55], [-0.4, -0.22, 0.38], [0.42, -0.2, 0.4], [-0.16, 0.3, 0.42], [0.24, 0.28, 0.36]]) d = Math.max(d, 1 - Math.hypot(u - x, v - y) / r);
    const n = fbm(u * 3 + seed, v * 3, seed, 4);
    return [sm(0, 0.45, d + (n - 0.5) * 0.55) * (0.55 + 0.45 * n), 0];
  };
  /** cụm sạn: nhiều hạt nhỏ góc cạnh */
  const grit = (sd) => {
    const P = []; for (let i = 0; i < 16; i++) { const a = R(0, 6.283), r = Math.sqrt(rr()) * 0.8; P.push([Math.cos(a) * r, Math.sin(a) * r, R(0.04, 0.12), R(0, 3)]); }
    return (u, v) => {
      let a = 0, g = 0;
      for (const [x, y, r, rot] of P) { const dx = u - x, dy = v - y, c = Math.cos(rot), s = Math.sin(rot), q = Math.max(Math.abs(dx * c - dy * s), Math.abs(dx * s + dy * c) * 1.3) / r;
        if (q < 1) { const aa = sm(1, 0.8, q); if (aa > a) { a = aa; g = 0.35 + ((dx * c - dy * s) < 0 ? 0.3 : 0) + (dy > 0 ? 0.1 : 0); } } }
      return [a, g * a];
    };
  };
  /** viên sỏi dẹt góc cạnh, 2 mặt sáng tối (học atlas shard bản cũ) */
  const pebble = (sd) => {
    const n = 5 + ((rr() * 3) | 0), pts = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R(-0.3, 0.3), r = R(0.6, 0.9); pts.push([Math.cos(a) * r, Math.sin(a) * r * R(0.7, 1)]); }
    const cx = R(-0.15, 0.15), cy = R(-0.15, 0.15);
    return (u, v) => {
      let inside = true, md = 9, face = 0;
      for (let i = 0; i < n; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % n]; const cr = (bx - ax) * (v - ay) - (by - ay) * (u - ax); if (cr < 0) inside = false; md = Math.min(md, segDist(u, v, ax, ay, bx, by)[0]); }
      if (!inside) return [0, 0];
      const ang = Math.atan2(v - cy, u - cx); face = Math.floor(((ang + Math.PI) / 6.283) * n);
      const l = [0.62, 0.42, 0.3, 0.5, 0.36, 0.56, 0.46, 0.34][(face + sd) % 8];
      const tex = (fbm(u * 8 + sd, v * 8, sd, 3) - 0.5) * 0.15;
      return [sm(0, 0.05, md), Math.min(1, l + tex + (md < 0.05 ? 0.12 : 0))];
    };
  };
  /** vết nứt (nằm trên đất): nhánh rẽ từ tâm; kênh G cao ở giữa đường nứt (để ánh hổ phách chỉ hiện trong kẽ) */
  const crack = (sd) => {
    const S = [];
    const walk = (x, y, a, L, w, depth) => { for (let i = 0; i < 7; i++) { const nx = x + Math.cos(a) * L / 7, ny = y + Math.sin(a) * L / 7; S.push([x, y, nx, ny, w]); x = nx; y = ny; a += R(-0.5, 0.5); w *= 0.9;
        if (depth < 2 && rr() < 0.3) walk(x, y, a + R(-1, 1), L * 0.5, w * 0.7, depth + 1); } };
    const n = 5 + ((rr() * 3) | 0); for (let i = 0; i < n; i++) walk(0, 0, i / n * 6.283 + R(-0.3, 0.3), R(0.65, 0.95), 0.05, 0);
    return (u, v) => {
      let a = 0, g = 0;
      for (const [ax, ay, bx, by, w] of S) { const [d] = segDist(u, v, ax, ay, bx, by); if (d < w * 2.2) { const aa = sm(w * 2.2, w * 0.5, d); if (aa > a) a = aa; g = Math.max(g, sm(w, 0, d)); } }
      const r = Math.hypot(u, v);
      const center = sm(0.3, 0, r) * 0.7;
      return [Math.max(a, center * (0.6 + 0.4 * fbm(u * 6 + sd, v * 6, sd, 3))), Math.max(g, center * 0.4)];
    };
  };
  /** hố va chạm: vòng đất bị hất (tối), lòng sáng hơn, vụn rải quanh */
  const crater = (sd) => (u, v) => {
    const th = Math.atan2(v, u), r = Math.hypot(u, v);
    const rad = 0.62 + (fbm(Math.cos(th) * 2 + sd, Math.sin(th) * 2, sd, 3) - 0.5) * 0.3;
    const k = r / rad;
    const rim = Math.exp(-(((k - 1) / 0.18) ** 2));
    const n = fbm(u * 7 + sd, v * 7, sd + 2, 3);
    const out = k > 1 ? sm(0.62, 0.72, n) * sm(1.55, 1.05, k) : 0;
    const a = Math.max(k < 1 ? 0.55 + 0.3 * n : 0, rim * 0.9, out);
    return [Math.min(1, a) * sm(1.6, 1.3, k), (k < 1 ? 0.28 : 0.4) + rim * 0.2];
  };
  /** lưỡi chém đất: cung dày bụi + sạn ở mép ngoài */
  const eslash = (sd) => (u, v) => {
    const yc = 0.42 - 0.8 * u * u, w = 0.16 * Math.pow(Math.max(0, 1 - u * u), 0.8) + 0.01, dv = v - yc;
    const n = fbm(u * 6 + sd, v * 6, sd, 3);
    let d = Math.abs(dv) / w + (n - 0.5) * 0.6;
    let a = d < 1 ? sm(1, 0.6, d) * sm(1, 0.82, Math.abs(u)) : 0, g = a * (0.32 + sm(0, 1, dv / w) * 0.4);
    for (let i = 0; i < 12; i++) { const x = -0.85 + i * 0.155 + Math.sin(i * 7.3 + sd) * 0.04, y = 0.42 - 0.8 * x * x + 0.2 + Math.cos(i * 3.1) * 0.07, r = 0.035 + (i % 3) * 0.015; const q = Math.hypot(u - x, v - y) / r; if (q < 1) { a = Math.max(a, sm(1, 0.7, q)); g = Math.max(g, 0.55); } }
    return [a, g];
  };
  /** dòng cát: thớ hạt chạy dọc */
  const sand = (sd) => (u, v) => {
    const t = (v + 1) / 2, w = 0.36 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.6 + 0.08)), 0.7);
    const d = Math.abs(u) / Math.max(0.02, w);
    if (d > 1.05 || t > 0.98) return [0, 0];
    const grain = sm(0.5, 0.72, fbm(u * 16 + sd, v * 5, sd, 3));
    const a = sm(1.05, 0.5, d) * sm(0, 0.2, t) * sm(1, 0.8, t) * (0.55 + 0.45 * grain);
    return [a, (0.35 + grain * 0.35) * a];
  };
  const list = [];
  for (let i = 0; i < 4; i++) list.push({ name: 'dust' + i, group: 'dust', fn: dust(2 + i * 3.3) });
  for (let i = 0; i < 3; i++) list.push({ name: 'grit' + i, group: 'grit', fn: grit(i) });
  for (let i = 0; i < 5; i++) list.push({ name: 'pebble' + i, group: 'pebble', fn: pebble(i) });
  for (let i = 0; i < 3; i++) list.push({ name: 'crack' + i, group: 'crack', fn: crack(i) });
  for (let i = 0; i < 2; i++) list.push({ name: 'crater' + i, group: 'crater', fn: crater(i * 4) });
  for (let i = 0; i < 2; i++) list.push({ name: 'eslash' + i, group: 'eslash', fn: eslash(i * 3) });
  for (let i = 0; i < 2; i++) list.push({ name: 'sand' + i, group: 'sand', fn: sand(i * 3) });
  return list.concat([
    { name: 'ring', fn: (u, v) => { const r = Math.hypot(u, v), n = E.noise.fbm(u * 5, v * 5, 4, 3); return [Math.exp(-(((r - 0.8) / 0.09) ** 2)) * (0.5 + 0.5 * n) * 1.2, 0.4 + 0.3 * n]; } },
    { name: 'spark', fn: (u, v) => [Math.exp(-(u * u + v * v) * 14), 1] },
    { name: 'glow', fn: (u, v) => { const r = Math.hypot(u, v); return [Math.max(0, Math.exp(-r * r * 3.5) - 0.03) * (1 - sm(0.8, 1, r)), 1]; } },
  ]);
}

/** ĐÁ KHỐI 3D dùng chung (1 lần vẽ cho tất cả đá — InstancedMesh đa diện, đổ bóng sáng tối thật).
 *  Trả về hàm rock(o): o = { pos, vel, grav(=12), bounce(0.35), spin, s (Vector3|số), life, sz(u), fn(r, dt, u), delay, col, fixed, ground } */
/** kiếm 3D (hệ Thép): lưỡi 4 cạnh vuốt nhọn + chuôi vàng + cán nâu; dùng màu theo đỉnh, chung bộ chạy với makeRocks */
function makeSwordMesh(THREE, E, o) {
  const parts = [];
  const blade = new THREE.CylinderGeometry(0, 0.075, 1.15, 4, 1); blade.scale(1, 1, 0.32); blade.translate(0, 0.5, 0); parts.push([blade, '#e4ebf2']);
  const guard = new THREE.BoxGeometry(0.42, 0.06, 0.09); guard.translate(0, -0.08, 0); parts.push([guard, '#d8a838']);
  const grip = new THREE.CylinderGeometry(0.032, 0.032, 0.3, 6); grip.translate(0, -0.26, 0); parts.push([grip, '#5a3a20']);
  const pom = new THREE.OctahedronGeometry(0.06); pom.translate(0, -0.44, 0); parts.push([pom, '#d8a838']);
  const pos = [], nor = [], col = [], c = new THREE.Color();
  for (const [g0, hex] of parts) { const g = g0.toNonIndexed(); g.computeVertexNormals(); c.set(hex); const P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); col.push(c.r, c.g, c.b); } }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return makeRocks(THREE, E, { ...o, _geo: geo, _vc: true, cols: o.cols && o.cols.length ? o.cols : ['#ffffff'] });
}

/** shape: 'rock' (đá cục) | 'crystal' (tinh thể 2 đầu nhọn, kéo dài theo s.y) — hệ Đá dùng 'crystal' */
export function makeRocks(THREE, E, { max = 110, cols = ['#a88b5e', '#6f5a3c', '#8f7752', '#7d6644', '#b39a74'], emissive = null, emissiveIntensity = 0.35, onBounce = null, shape = 'rock', roughness = 0.95, metalness = 0, _geo = null, _vc = false } = {}) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const R = (a, b) => a + Math.random() * (b - a);
  if (shape === 'sword' && !_geo) return makeSwordMesh(THREE, E, { max, cols: null, roughness, metalness, emissive, emissiveIntensity, onBounce });
  const geo = _geo || (shape === 'crystal' ? new THREE.OctahedronGeometry(1, 0) : new THREE.IcosahedronGeometry(1, 0));
  if (!_geo) { const P = geo.attributes.position, key = {}; for (let i = 0; i < P.count; i++) { const k = `${P.getX(i).toFixed(3)},${P.getY(i).toFixed(3)},${P.getZ(i).toFixed(3)}`;
      const j = key[k] || (key[k] = shape === 'crystal' ? [0.85 + Math.random() * 0.3, 1] : [0.78 + Math.random() * 0.36, 0.78 + Math.random() * 0.36]); P.setXYZ(i, P.getX(i) * j[0], P.getY(i) * j[1], P.getZ(i) * j[0]); } geo.computeVertexNormals(); }
  const rmat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness, metalness, flatShading: true, vertexColors: _vc });
  if (emissive) { rmat.emissive = new THREE.Color(emissive); rmat.emissiveIntensity = emissiveIntensity; }
  const rmesh = new THREE.InstancedMesh(geo, rmat, max);
  rmesh.count = 0; rmesh.frustumCulled = false; rmesh.renderOrder = 17;
  rmesh.setColorAt(0, new THREE.Color(cols[0]));
  E.scene.add(rmesh);
  const rocks = [], _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();
  function rock(o) {
    if (rocks.length >= max) return null;
    const s = typeof o.s === 'number' ? V(o.s, o.s, o.s) : (o.s || V(0.3, 0.3, 0.3));
    const r = { pos: o.pos.clone(), vel: o.vel ? o.vel.clone() : V(), grav: o.grav ?? 12, bounce: o.bounce ?? 0.35, rot: V(R(0, 6), R(0, 6), R(0, 6)), w: o.spin ? V(R(-1, 1), R(-1, 1), R(-1, 1)).multiplyScalar(o.spin) : V(),
      s, life: o.life || 1.5, t: 0, sz: o.sz || (u => u > 0.85 ? 1 - (u - 0.85) / 0.15 : 1), fn: o.fn, delay: o.delay || 0, col: new THREE.Color(o.col || cols[(Math.random() * cols.length) | 0]), ground: o.ground ?? true, fixed: o.fixed };
    if (o.rot) r.rot.copy(o.rot);
    rocks.push(r); return r;
  }
  E.addHook({
    tick(dt) {
      let j = 0;
      for (let i = 0; i < rocks.length; i++) {
        const r = rocks[i];
        if (r.delay > 0) { r.delay -= dt; rocks[j++] = r; continue; }
        r.t += dt; if (r.t >= r.life) continue;
        const u = r.t / r.life;
        if (r.fn) r.fn(r, dt, u);
        if (!r.fixed) {
          r.vel.y -= r.grav * dt; r.pos.addScaledVector(r.vel, dt);
          const half = r.s.y * 0.5;
          if (r.ground && r.pos.y < half) { r.pos.y = half; if (r.vel.y < -1) { r.vel.y *= -r.bounce; r.vel.x *= 0.6; r.vel.z *= 0.6; r.w.multiplyScalar(0.6); if (r.vel.y > 1.2 && onBounce) onBounce(r); } else { r.vel.y = 0; r.vel.x *= 0.9; r.vel.z *= 0.9; r.w.multiplyScalar(0.9); } }
          r.rot.addScaledVector(r.w, dt);
        }
        rocks[j++] = r;
      }
      rocks.length = j;
      for (let i = 0; i < j; i++) {
        const r = rocks[i], g = r.delay > 0 ? 0 : Math.max(0.001, r.sz(r.t / r.life));
        _q.setFromEuler(_e.set(r.rot.x, r.rot.y, r.rot.z)); _s.copy(r.s).multiplyScalar(g);
        _m.compose(r.pos, _q, _s); rmesh.setMatrixAt(i, _m); rmesh.setColorAt(i, r.col);
      }
      rmesh.count = j; rmesh.instanceMatrix.needsUpdate = true; if (rmesh.instanceColor) rmesh.instanceColor.needsUpdate = true;
    },
    reset() { rocks.length = 0; rmesh.count = 0; },
    visible(v) { rmesh.visible = v; },
  });
  return rock;
}

export function groundKit(THREE, E) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const R = (a, b) => a + Math.random() * (b - a);
  const LT = (p, e, h) => E.light(p, e * 0.5, h);

  // đá khối 3D: dùng chung bộ makeRocks (hệ Siêu Linh cũng dùng)
  const rock = makeRocks(THREE, E, { onBounce: (r) => { if (Math.random() < 0.3) dustPuff(r.pos, 0.35); } });
  // ─────────── tấm ảnh mềm ───────────
  /** bụi đất cuộn (bốc ngay khung đầu, dày, lan sát đất) */
  function dustPuff(at, s = 1, { up = 0.5, out = 0.8, life = [0.9, 1.4], delay = 0 } = {}) {
    const a = R(0, 6.283);
    E.spawn({ layer: 'smoke', cell: 'dust', pos: at.clone().add(V(R(-0.15, 0.15), R(0, 0.15), R(-0.15, 0.15))), vel: V(Math.cos(a) * out, up * R(0.5, 1), Math.sin(a) * out * 0.7), drag: 1.6,
      s: R(0.9, 1.3) * s, sz: u => 0.5 + u * 1.3, spin: R(-0.4, 0.4), life: R(life[0], life[1]), heat: 0, dens: R(0.55, 0.8), erode: 0.6, delay });
  }
  function dust(at, { n = 4, s = 1, spread = 0.4, up = 0.6, out = 0.9, delay = 0, life } = {}) {
    for (let i = 0; i < E.count(n); i++) dustPuff(at.clone().add(V(R(-1, 1) * spread, 0, R(-1, 1) * spread)), s, { up, out, delay: delay + i * 0.02, life });
  }
  /** sạn + sỏi nhỏ văng (tấm ảnh, rẻ) */
  function grit(at, { n = 10, s = 1, speed = 3, up = 2.5, dir = null } = {}) {
    for (let i = 0; i < E.count(n); i++) {
      let d = V(R(-1, 1), R(0, 1), R(-1, 1)).normalize(); if (dir) d.addScaledVector(dir, 1.2).normalize();
      const cell = Math.random() < 0.5 ? 'grit' : 'pebble';
      const base = { cell: E.pick(cell), pos: at.clone(), vel: d.multiplyScalar(R(0.4, 1) * speed).add(V(0, up * R(0.5, 1), 0)), acc: V(0, -12, 0), s: (cell === 'grit' ? R(0.3, 0.5) : R(0.1, 0.18)) * s,
        spin: R(-8, 8), life: R(0.7, 1.1), erode: 0, fn: (p) => { if (p.pos.y < 0.04) { p.pos.y = 0.04; p.vel.multiplyScalar(0.3); p.vel.y = Math.abs(p.vel.y) * 0.3; p.spin *= 0.5; } } };
      E.spawn({ ...base, layer: 'deep', heat: 1.0, dens: 0.95 });
    }
  }
  /** đá khối văng (3D) */
  function debris(at, { n = 8, s = 1, speed = 4, up = 4, dir = null, life = [1.2, 1.8] } = {}) {
    for (let i = 0; i < E.count(n); i++) {
      let d = V(R(-1, 1), R(0.2, 1), R(-1, 1)).normalize(); if (dir) d.addScaledVector(dir, 1.2).normalize();
      const k = R(0.1, 0.22) * s;
      rock({ pos: at.clone(), vel: d.multiplyScalar(R(0.4, 1) * speed).add(V(0, up * R(0.5, 1), 0)), s: V(k * R(0.8, 1.3), k * R(0.7, 1.1), k * R(0.8, 1.3)), spin: R(6, 12), life: R(life[0], life[1]) });
    }
  }
  /** vết nứt: tối (đất) ở lại lâu + ánh hổ phách trong kẽ lúc đầu (mẫu ngoài: nứt sáng hổ phách rồi tối dần) */
  function crackAt(g, { s = 1, life = 2.2, glow = 1, delay = 0, grow = 0.25 } = {}) {
    const cell = E.pick('crack'), rot = R(0, 6.28), gr = u => Math.min(1, 0.2 + u * life / grow);
    E.spawn({ layer: 'deep', cell, pos: V(g.x, 0.03 + Math.random() * 0.005, g.z), flat: true, s: 2.6 * s, rot, sz: gr, life, heat: 0.35, dens: 1, erode: 0.2, delay,
      fn: (p, dt, q) => { p.dens = Math.min(1, (1 - q) * 4); } });
    if (glow) E.spawn({ cell, pal: 'amber', pos: V(g.x, 0.04, g.z), flat: true, s: 2.6 * s, rot, sz: gr, life: life * 0.55, heat: 0.8 * glow, occ: 0, dens: 0.9, erode: 0.4, delay });
  }
  function craterAt(g, { s = 1, life = 2.4, delay = 0 } = {}) {
    E.spawn({ layer: 'deep', cell: E.pick('crater'), pos: V(g.x, 0.025, g.z), flat: true, s: 2.4 * s, rot: R(0, 6.28), sz: u => Math.min(1, 0.5 + u * life * 6), life, heat: 0.7, dens: 0.85, erode: 0.2, delay,
      fn: (p, dt, q) => { p.dens = 0.85 * Math.min(1, (1 - q) * 4); } });
  }
  /** vòng bụi xung kích sát đất */
  function dustRing(g, { s = 1, life = 0.7, delay = 0 } = {}) {
    E.spawn({ layer: 'deep', cell: 'ring', pos: V(g.x, 0.08, g.z), flat: true, s: 1 * s, sz: u => 0.4 + Math.sqrt(u) * 3.4, life, heat: 0.95, dens: 0.8, erode: 0.9, delay, rot: R(0, 6) });
    for (let i = 0; i < E.count(10); i++) { const a = i / 10 * 6.283; E.spawn({ layer: 'smoke', cell: 'dust', pos: V(g.x + Math.cos(a) * 0.4 * s, 0.25, g.z + Math.sin(a) * 0.4 * s), vel: V(Math.cos(a) * 4 * s, 0.3, Math.sin(a) * 4 * s * 0.8), drag: 3,
      s: 0.9 * s, sz: u => 0.5 + u * 1.2, life: R(0.7, 1.0), heat: 0, dens: 0.55, erode: 0.6, delay }); }
  }
  function flash(at, s = 1, life = 0.3, pal = 'amber') {
    E.spawn({ layer: 'glow', cell: 'glow', pal, pos: at.clone(), s: 2.6 * s, sz: u => 0.6 + u * 0.8, life, heat: 0.66, dens: 0.8 });
    LT(at, 8 * s, 0.08);
  }
  /** gai đá trồi khỏi đất: nứt + bụi trước, đá nhô lên (hơi vượt rồi lùi), đứng, rồi lún xuống */
  function spike(g, { h = 1, w = 0.35, life = 1.6, delay = 0, lean = null, crackIt = true } = {}) {
    if (crackIt) crackAt(g, { s: 0.45 * h, life: life, delay, glow: 0.8 });
    E.wait(delay).then(() => { dust(V(g.x, 0.1, g.z), { n: 2, s: 0.6 * h, up: 0.8, out: 0.6 }); grit(V(g.x, 0.15, g.z), { n: 4, s: 0.7, speed: 2, up: 3 }); });
    const ln = lean || V(R(-0.25, 0.25), 0, R(-0.25, 0.25));
    return rock({ pos: V(g.x, -h, g.z), s: V(w, h, w * R(0.8, 1.1)), rot: V(ln.x, R(0, 6), ln.z), fixed: true, life, delay: delay + 0.06,
      sz: () => 1, fn: (r, dt, q) => { const t = q * life; const up = t < 0.16 ? Math.sin(t / 0.16 * Math.PI / 2) * 1.12 : t < 0.26 ? 1.12 - (t - 0.16) / 0.1 * 0.12 : q > 0.8 ? 1 - (q - 0.8) / 0.2 : 1; r.pos.y = -h * 0.9 + up * h * 1.15; } });
  }

  // ── 16 hoạ tiết để xem ──
  const O = V(0, 0, 0);
  const MOTIFS = [
    { g: 0, n: 'Bụi đất cuộn', d: 'Bụi cát dày đục cuộn lên rồi lan sát đất (học bụi bản cũ: lổn nhổn, mép lởm chởm), sạn rơi lả tả.',
      run: () => E.every(0.12, 1.6, () => { dust(V(R(-0.8, 0.8), 0.1, R(-0.3, 0.3)), { n: 1, s: 1.1 }); if (Math.random() < 0.4) grit(V(R(-0.5, 0.5), 0.8, 0), { n: 2, speed: 0.5, up: 0.5 }); }).then(() => E.wait(1.4)) },
    { g: 0, n: 'Đá vụn văng', d: 'Đá KHỐI 3D góc cạnh (như đá bản cũ) văng lên, xoay, rơi nảy trên đất, chạm đất bật bụi.',
      run: async () => { for (let i = 0; i < 2; i++) { debris(V(R(-0.3, 0.3), 0.3, 0), { n: 12, speed: 3.5, up: 5 }); dust(V(0, 0.1, 0), { n: 3 }); await E.wait(1.1); } await E.wait(0.8); } },
    { g: 0, n: 'Sạn + sỏi rơi', d: 'Mưa sạn và sỏi nhỏ góc cạnh rơi xuống, nảy nhẹ (trạng thái Đất bản cũ: sỏi lả tả).',
      run: () => E.every(0.05, 1.8, () => grit(V(R(-1.5, 1.5), 2.6, R(-0.5, 0.5)), { n: 1, speed: 0.3, up: 0 })).then(() => E.wait(1)) },
    { g: 0, n: 'Nứt đất', d: 'Đất nứt toả nhánh từ tâm, kẽ nứt sáng hổ phách rồi tối dần (mẫu ngoài), bụi bốc từ kẽ.',
      run: async () => { crackAt(O, { s: 1.3, life: 2.4, grow: 0.4 }); dust(V(0, 0.1, 0), { n: 4, s: 1, spread: 0.8, up: 0.4 }); E.every(0.3, 1.5, () => LT(V(0, 0.3, 0), 6, 0.1)); await E.wait(2.6); } },
    { g: 0, n: 'Gai đá trồi', d: 'Nứt trước – bụi bốc – gai đá khối trồi vọt lên (hơi quá rồi lùi), đứng, rồi lún xuống (mẫu ngoài: cracks before stone).',
      run: async () => { spike(O, { h: 1.4, w: 0.45, life: 2 }); spike(V(-0.7, 0, 0.3), { h: 0.9, w: 0.3, life: 1.8, delay: 0.12 }); spike(V(0.7, 0, 0.2), { h: 1.0, w: 0.32, life: 1.8, delay: 0.2 }); await E.wait(2.4); } },
    { g: 0, n: 'Vòng bụi xung kích', d: 'Dậm đất: vòng bụi lan sát đất + hố va chạm, sạn bắn (Động Đất bản cũ: dậm → bụi + vòng xung kích).',
      run: async () => { for (let i = 0; i < 2; i++) { dustRing(O, { s: 1.1 }); craterAt(O, { s: 0.9, life: 1.2 }); grit(V(0, 0.1, 0), { n: 10, speed: 3, up: 2 }); flash(V(0, 0.3, 0), 0.6, 0.2); await E.wait(1.0); } await E.wait(0.5); } },
    { g: 0, n: 'Đá bay quanh', d: 'Vài tảng đá khối lơ lửng bay vòng quanh, rơi sạn + bụi nhẹ (mẫu ngoài: đá bay quanh vòng tròn đất).',
      run: async () => { for (let i = 0; i < 6; i++) { const a0 = i / 6 * 6.283, k = R(0.16, 0.26);
          rock({ pos: V(0, 1, 0), s: V(k, k * 0.85, k), fixed: true, life: 2.4, spin: 0, sz: u => Math.min(1, u * 8) * (u > 0.85 ? 1 - (u - 0.85) / 0.15 : 1),
            fn: (r, dt, q) => { const a = a0 + q * 5; r.pos.set(Math.cos(a) * 1.3, 0.9 + Math.sin(q * 8 + a0) * 0.15, Math.sin(a) * 0.75); r.rot.x += dt * 1.5; r.rot.y += dt; if (Math.random() < 0.05) grit(r.pos, { n: 1, speed: 0.2, up: 0 }); } }); }
        dustRing(O, { s: 0.8, life: 1 }); await E.wait(2.6); } },
    { g: 0, n: 'Ánh hổ phách hắt', d: 'Ánh hổ phách từ kẽ đất hắt lên cột đá, rung nhẹ.',
      run: async () => { crackAt(V(-1.2, 0, -0.2), { s: 0.7, life: 2.2, grow: 0.3 }); await E.every(0.05, 2, u => LT(V(-1.2, 0.3, -0.3), 18 * Math.sin(Math.PI * u) * (0.85 + 0.15 * Math.sin(E.time * 7)), 0.05)); await E.wait(0.6); } },
    // ── cho chiêu ──
    { g: 1, n: 'Đất nứt sau đòn', d: 'Sau khi trúng: hố va chạm + nhiều vết nứt sáng rồi tối, sỏi đá nằm rải, bụi bò sát đất lâu, đá nhỏ lăn ra.',
      run: async () => { craterAt(O, { s: 1.3, life: 2.8 }); crackAt(O, { s: 1.6, life: 2.8 }); for (let i = 0; i < E.count(4); i++) crackAt(V(R(-2, 2), 0, R(-1.2, 1.2)), { s: R(0.5, 0.8), life: 2.2, delay: R(0.1, 0.5) });
        debris(V(0, 0.2, 0), { n: 10, speed: 3, up: 3, life: [2.2, 2.6] }); dust(V(0, 0.1, 0), { n: 6, s: 1.2, spread: 0.8, up: 0.3, out: 1.2 }); E.every(0.25, 2, () => dust(V(R(-1.5, 1.5), 0.05, R(-1, 1)), { n: 1, s: 0.8, up: 0.2, out: 0.3 })); await E.wait(2.9); } },
    { g: 1, n: 'Phun cát', d: 'Luồng cát + sạn bắn thẳng, bụi toả hai bên, đầu trúng nổ bụi + sỏi. Dùng cho Bắn Bùn Cát, Bão Cát.',
      run: async () => { const a = V(-2.8, 1.2, 0.6), b = V(2.2, 1.0, -0.6), d = b.clone().sub(a), L = d.length(); d.normalize(); let acc = 0;
        await E.tween(1.4, (u, dt) => { const f = Math.min(1, u * 6) * (u > 0.85 ? (1 - u) / 0.15 : 1); acc += dt;
          while (acc > 0.018) { acc -= 0.018; if (Math.random() > f) continue; const life = R(0.3, 0.38);
            E.spawn({ layer: 'deep', cell: E.pick('sand'), pos: a.clone(), vel: d.clone().multiplyScalar(L / life).add(V(R(-1, 1), R(-0.4, 0.6), R(-1, 1)).multiplyScalar(0.6)), align: true, size: [1.1, 1.3], sz: q => 0.6 + q * 1.6, life, heat: 1.55, dens: 0.8, erode: 0.6 });
            if (Math.random() < 0.4) E.spawn({ layer: 'smoke', cell: 'dust', pos: a.clone().addScaledVector(d, R(0.2, 0.9) * L), vel: V(R(-0.5, 0.5), R(0.2, 0.6), R(-0.5, 0.5)), s: R(0.5, 0.8), sz: q => 0.5 + q, life: 0.6, heat: 0, dens: 0.3, erode: 0.6 }); }
          if (Math.random() < 0.5 * f) grit(b, { n: 2, speed: 2.5, up: 2, dir: d.clone().multiplyScalar(-0.4) }); if (Math.random() < 0.3 * f) dust(b, { n: 1, s: 0.9 }); });
        craterAt(V(b.x, 0, b.z), { s: 0.8, life: 1.4 }); debris(b, { n: 6, speed: 3, up: 3 }); await E.wait(1.2); } },
    { g: 1, n: 'Nổ đá', d: 'Tảng đá rơi đập xuống vỡ tung: đá khối văng, sạn, bụi dày bốc ngay, hố + vết nứt, vòng bụi. Dùng cho Ném Đá, Đá Lở.',
      run: async () => { const c = V(0, 0.5, 0); const big = rock({ pos: V(-0.8, 4, 0), vel: V(1.6, -6, 0), s: V(0.7, 0.6, 0.7), spin: 3, life: 0.6, ground: false, grav: 14, sz: () => 1 });
        await E.wait(0.42); if (big) big.life = 0; flash(c, 1, 0.3); dust(V(0, 0.2, 0), { n: 8, s: 1.4, spread: 0.6, up: 1, out: 1.6 }); debris(c, { n: 16, speed: 5, up: 5 }); grit(c, { n: 16, speed: 4, up: 4 });
        craterAt(O, { s: 1.2, life: 2.4 }); crackAt(O, { s: 1.4, life: 2.4 }); dustRing(O, { s: 1.2 }); await E.wait(2.4); } },
    { g: 1, n: 'Vệt bụi đuôi', d: 'Đường bay để lại dải bụi cát + sạn rơi, đá nhỏ lăn trên đất. Dùng cho Lao Đất, Đào Hầm (trồi lên).',
      run: async () => { const path = u => V(Math.cos(u * Math.PI * 1.6 + 2.6) * 2.0, 0.6 + Math.sin(u * Math.PI) * 0.7, Math.sin(u * Math.PI * 1.6 + 2.6) * 1.1);
        let prev = path(0); await E.tween(1.1, (u) => { const p = path(u), v = p.clone().sub(prev);
          for (let i = 0; i < 2; i++) E.spawn({ layer: 'smoke', cell: 'dust', pos: prev.clone().lerp(p, Math.random()), vel: V(R(-0.3, 0.3), R(0, 0.4), R(-0.3, 0.3)), drag: 1, s: R(0.6, 0.9), sz: q => 0.5 + q * 1.4, life: R(0.8, 1.2), heat: 0, dens: 0.6, erode: 0.6 });
          E.spawn({ layer: 'deep', cell: E.pick('sand'), pos: p.clone(), vel: v.clone().normalize().multiplyScalar(0.3), align: true, size: [0.5, 0.9], life: 0.3, heat: 1, dens: 0.8, erode: 0.7 });
          if (Math.random() < 0.4) grit(p, { n: 1, speed: 0.5, up: 0 }); if (Math.random() < 0.12) debris(p, { n: 1, speed: 1, up: 1, s: 0.7 }); prev = p; });
        await E.wait(1.4); } },
    { g: 1, n: 'Chém đất', d: 'Lưỡi chém cung bằng bụi đất dày, mép ngoài văng sạn + đá nhỏ, rồi tan thành bụi (mẫu ngoài: earthen slash). Dùng cho Cào Đất, Chém Đá.',
      run: async () => { for (const tilt of [-0.5, 0.5]) { const c = V(0, 1.3, 0);
          for (let i = 0; i < 2; i++) E.spawn({ layer: 'deep', cell: E.pick('eslash'), pos: c.clone().addScaledVector(E.camU, (i - 0.5) * 0.4), size: [2.3, 2.0], rot: tilt, sz: q => Math.min(1, 0.35 + q * 7), life: 0.55, heat: 1.3, dens: 0.95, erode: 0.9, delay: i * 0.05 });
          grit(c, { n: 10, speed: 3, up: 1.5 }); debris(c, { n: 4, speed: 3, up: 1.5 }); E.wait(0.2).then(() => dust(c, { n: 3, s: 0.9, up: 0.2 })); await E.wait(0.85); } await E.wait(0.6); } },
    { g: 1, n: 'Mưa đá lở', d: 'Đá khối rơi từ trên cao đập xuống đất, mỗi tảng bật bụi + nứt nhỏ + sạn. Dùng cho Đá Lở, Mưa Thiên Thạch Đá.',
      run: async () => { await E.every(0.12, 1.8, () => { const g = V(R(-2, 2), 0, R(-1.2, 1)), k = R(0.22, 0.4);
          rock({ pos: V(g.x - 0.5, 4.5, g.z), vel: V(1, -9, 0), s: V(k, k * 0.9, k), spin: 6, life: 1.6, bounce: 0.25, fn: (r) => { if (!r._h && r.pos.y < r.s.y * 0.6) { r._h = 1; dust(V(r.pos.x, 0.1, r.pos.z), { n: 2, s: 0.7, up: 0.6 }); grit(r.pos, { n: 3, speed: 2, up: 2 }); if (Math.random() < 0.4) crackAt(r.pos, { s: 0.4, life: 1.4, glow: 0.6 }); } } }); });
        await E.wait(1.4); } },
    { g: 1, n: 'Hàng gai đá', d: 'Đất nứt chạy về phía mục tiêu, gai đá khối trồi lên nối tiếp thành hàng, bụi + sạn, rồi lún xuống (Động Đất bản cũ + spike line mẫu ngoài).',
      run: async () => { for (let i = 0; i < E.count(9); i++) { const t = i / 8, x = -2.4 + t * 4.6, z = 0.4 - t * 0.9;
          spike(V(x + R(-0.15, 0.15), 0, z + R(-0.15, 0.15)), { h: 0.6 + t * 0.9, w: 0.26 + t * 0.14, life: 1.5, delay: t * 0.45 }); }
        E.wait(0.5).then(() => { flash(V(2.2, 0.6, -0.5), 0.8, 0.25); debris(V(2.2, 0.4, -0.5), { n: 8, speed: 3 }); }); await E.wait(2.2); } },
    { g: 1, n: 'Lõi địa chấn', d: 'Chỉ cho Mega: lõi hổ phách rực trên cao, vòng cột đá trồi quanh, đá tảng bay lên xoay quanh lõi, đất nứt sáng, tường bụi cuộn ra.',
      run: async () => { const c = V(0, 1.9, 0), dur = 2.4;
        E.spawn({ layer: 'glow', cell: 'glow', pal: 'amber', pos: c, s: 3.0, life: dur, heat: 0.64, dens: 0.9, sz: q => Math.min(1, q * 4) * (1 + 0.05 * Math.sin(E.time * 7)) });
        E.spawn({ cell: 'glow', pal: 'amber', pos: c, s: 1.2, life: dur, heat: 0.98, occ: 0, dens: 1, erode: 0, sz: q => Math.min(1, q * 4) });
        crackAt(O, { s: 2.0, life: dur, grow: 0.5 }); craterAt(O, { s: 1.4, life: dur });
        for (let i = 0; i < E.count(10); i++) { const a = i / 10 * 6.283, r = 1.7 + (i % 2) * 0.3; spike(V(Math.cos(a) * r, 0, Math.sin(a) * r * 0.7), { h: R(1.0, 1.5), w: 0.34, life: dur - 0.2, delay: 0.1 + i * 0.03, crackIt: false }); }
        for (let i = 0; i < 7; i++) { const a0 = i / 7 * 6.283, k = R(0.22, 0.36), rr = R(0.9, 1.3);
          rock({ pos: V(0, 0.2, 0), s: V(k, k * 0.85, k), fixed: true, life: dur, delay: 0.2, sz: u => Math.min(1, u * 6) * (u > 0.9 ? 1 - (u - 0.9) / 0.1 : 1),
            fn: (r, dt, q) => { const a = a0 + q * 4, h = Math.min(1, q * 3); r.pos.set(Math.cos(a) * rr, 0.3 + h * (c.y - 0.3) + Math.sin(q * 9 + a0) * 0.15, Math.sin(a) * rr * 0.6); r.rot.x += dt * 2; r.rot.z += dt; } }); }
        dustRing(O, { s: 1.4, life: 1 }); await E.every(0.06, dur, () => { const a = R(0, 6.28); dustPuff(V(Math.cos(a) * 2.2, 0.1, Math.sin(a) * 1.4), 1.2, { up: 0.3, out: 1.2 }); if (Math.random() < 0.3) grit(V(R(-1, 1), c.y, 0), { n: 1, speed: 0.5, up: 0 }); LT(c, 10, 0.05); });
        await E.wait(0.4); } },
  ];
  return { rock, dust, dustPuff, grit, debris, crackAt, craterAt, dustRing, flash, spike, MOTIFS };
}

export const GROUND_TYPE = { key: 'ground', vn: 'Đất', color: '#8e6a40', fx: GROUND_FX, ramps: { earth: EARTH_RAMP, amber: AMBER_RAMP }, shapes: groundShapes,
  motifs: (THREE, E) => groundKit(THREE, E).MOTIFS };
