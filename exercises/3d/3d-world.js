/**
 * 3d-world.js — Lõi dựng bản đồ của 1 lớp:
 *  - Đường mòn theo kiểu riêng của từng vùng (rắn bò, men bờ biển, đèo dốc, hẻm núi, xoắn ốc).
 *  - Địa hình cao thấp (heightmap) có làm phẳng quanh đường, khu bài, quảng trường.
 *  - Nước: biển có sóng, sông có cầu, hồ (hồ băng ở vùng tuyết).
 *  - Quảng trường cổng: cổng dịch chuyển sang tất cả các lớp khác.
 *  - Núi/đồi bao quanh làm phông nền.
 *  - Đồ trang trí riêng từng vùng nằm ở 3d-biomes.js (gọi qua biome.decorate(ctx)).
 * API trả về: heightAt(x,z), isWalkable(x,z), zones, portals, plaza, bounds, update(dt), setNight(), clearAreas()…
 */
import { THREE, Core } from './3d-core.js';
import { BIOMES, mergeColored } from './3d-biomes.js';

// ───────────────────────── Nhiễu (noise) có hạt giống ─────────────────────────
function makeNoise(seed) {
  const h = (x, z) => {
    let n = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(seed, 982451653);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };
  const sm = t => t * t * (3 - 2 * t);
  const vn = (x, z) => {
    const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
    const a = h(xi, zi), b = h(xi + 1, zi), c = h(xi, zi + 1), d = h(xi + 1, zi + 1);
    const u = sm(xf), v = sm(zf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  return (x, z, oct = 4) => {
    let s = 0, amp = 0.5, f = 1;
    for (let i = 0; i < oct; i++) { s += vn(x * f, z * f) * amp; amp *= 0.5; f *= 2.03; }
    return s / 0.9375;     // ~0..1
  };
}
let _seed = 1;
const rnd = () => { _seed = (_seed * 16807) % 2147483647; return (_seed - 1) / 2147483646; };
const rand = (a, b) => a + rnd() * (b - a);

// ───────────────────────── Kiểu đường mòn ─────────────────────────
const V3 = (x, z) => new THREE.Vector3(x, 0, z);
const LAYOUTS = {
  // Làng: rắn bò từng hàng
  serpentine(L) {
    const W = 48, DZ = 14, pts = [];
    let z = 0, dir = 1, len = 0;
    pts.push(V3(-W / 2 - 6, 8));
    while (len < L + 30) {
      const x0 = dir > 0 ? -W / 2 : W / 2, x1 = -x0;
      pts.push(V3(x0, z), V3(x0 * 0.5 + x1 * 0.5, z + (rnd() - 0.5) * 3), V3(x1, z));
      len += W + DZ;
      z -= DZ; dir = -dir;
    }
    return pts;
  },
  // Biển: men theo bờ, uốn nhẹ; biển ở phía +x
  coast(L) {
    const pts = [];
    for (let z = 10; z > -L - 30; z -= 8) pts.push(V3(-6 + Math.sin(z * 0.055) * 10 + Math.sin(z * 0.13) * 3, z));
    return pts;
  },
  // Tuyết: đèo dốc ngoằn ngoèo chéo
  switchback(L) {
    const pts = [], W = 40, DZ = 16;
    let z = 0, dir = 1, len = 0;
    pts.push(V3(-W / 2 - 8, 8));
    while (len < L + 30) {
      const x0 = dir > 0 ? -W / 2 : W / 2;
      pts.push(V3(x0, z), V3(-x0, z - DZ * 0.55));
      len += W + DZ; z -= DZ; dir = -dir;
    }
    return pts;
  },
  // Hẻm núi: uốn lượn giữa các vách đá
  canyon(L) {
    const pts = [];
    for (let z = 10; z > -L - 30; z -= 7) pts.push(V3(Math.sin(z * 0.045) * 16 + Math.sin(z * 0.11 + 1) * 5, z));
    return pts;
  },
  // Vườn hoa: xoắn ốc quanh hồ trung tâm
  spiral(L) {
    const pts = [];
    let th = 0, len = 0, prev = null;
    while (len < L + 30) {
      const r = 14 + th * 3.1;
      const p = V3(Math.cos(th) * r, Math.sin(th) * r);
      if (prev) len += p.distanceTo(prev);
      pts.push(p); prev = p;
      th += 0.22;
    }
    return pts.reverse();     // bắt đầu từ ngoài vào trong → quảng trường cổng ở rìa ngoài
  },
};

// ───────────────────────── Dựng bản đồ ─────────────────────────
export function buildWorld(scene, classNum, nodes, opts = {}) {
  const B = BIOMES[classNum] || BIOMES['2'];
  _seed = 1000 + parseInt(classNum, 10) * 7919;
  const noise = makeNoise(parseInt(classNum, 10) * 131 + 7);
  const root = new THREE.Group();
  const anims = [];            // hàm cập nhật mỗi khung hình
  const lamps = [];            // vật phát sáng ban đêm { mat, on, off } | sprite
  const treeMeshes = [];       // { mesh, list } để ẩn cây khi đánh nhau

  // 1) Đường mòn + khu bài
  const SPACING = 10.5, PLAZA = 16;
  const needLen = PLAZA + nodes.length * SPACING + 12;
  const ctrl = LAYOUTS[B.layout](needLen);
  const curve = new THREE.CatmullRomCurve3(ctrl, false, 'centripetal', 0.5);
  const total = curve.getLength();
  const samples = curve.getSpacedPoints(Math.ceil(total / 0.8));
  const at = d => curve.getPointAt(Math.min(1, Math.max(0, d / total)));
  const tan = d => curve.getTangentAt(Math.min(1, Math.max(0, d / total)));
  const zones = nodes.map((node, i) => {
    const d = PLAZA + 6 + i * SPACING;
    const p = at(d), t = tan(d);
    const nrm = V3(-t.z, t.x);
    const isBoss = node.type === 'boss';
    const side = isBoss ? 0 : (i % 2 ? 1 : -1) * 3.8;
    return { node, isBoss, road: p.clone(), x: p.x + nrm.x * side, z: p.z + nrm.z * side, radius: isBoss ? 3.4 : 2.6, dist: d };
  });
  // quảng trường cổng ở đầu đường
  const p0 = at(4), t0 = tan(4);
  const plaza = { x: p0.x - t0.x * 6, z: p0.z - t0.z * 6, r: 8.5, dirX: t0.x, dirZ: t0.z };

  // 2) Khung bản đồ
  const xs = samples.map(p => p.x).concat([plaza.x]), zs = samples.map(p => p.z).concat([plaza.z]);
  const M = 20;
  let minX = Math.min(...xs) - M, maxX = Math.max(...xs) + M, minZ = Math.min(...zs) - M, maxZ = Math.max(...zs) + M;
  if (B.sea) maxX += 22;                                  // chừa chỗ cho biển
  const W = maxX - minX, D = maxZ - minZ;

  // khoảng cách tới đường (dò lưới thô cho nhanh)
  const CELL = 4, gw = Math.ceil(W / CELL) + 1, gd = Math.ceil(D / CELL) + 1;
  const buckets = new Map();
  samples.forEach(p => {
    const k = Math.floor((p.x - minX) / CELL) + ',' + Math.floor((p.z - minZ) / CELL);
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push(p);
  });
  function roadDist(x, z) {
    const cx = Math.floor((x - minX) / CELL), cz = Math.floor((z - minZ) / CELL);
    let best = 1e9;
    for (let r = 0; r <= 3; r++) {
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        const b = buckets.get((cx + i) + ',' + (cz + j)); if (!b) continue;
        for (const p of b) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < best) best = d; }
      }
      if (best < (r * CELL) ** 2) break;
    }
    return Math.sqrt(best);
  }

  // 3) Sông / hồ / biển
  const rivers = [];
  if (B.river) {
    // sông cắt ngang bản đồ theo trục z, uốn lượn
    const rp = [];
    for (let z = maxZ + 5; z > minZ - 5; z -= 6) rp.push(V3(minX + W * 0.72 + Math.sin(z * 0.05) * 10, z));
    const rc = new THREE.CatmullRomCurve3(rp);
    rivers.push({ curve: rc, pts: rc.getSpacedPoints(160), w: 2.6 });
  }
  const lakes = [];
  if (B.lakeCenter) lakes.push({ x: 0, z: 0, r: 9 });
  for (let tries = 0; lakes.length < (B.lakes || 0) + (B.lakeCenter ? 1 : 0) && tries < 500; tries++) {
    const l = { x: rand(minX + 12, maxX - 12), z: rand(minZ + 12, maxZ - 12), r: rand(4, 6.5) };
    if (roadDist(l.x, l.z) < l.r + 4) continue;
    if (zones.some(zn => Math.hypot(zn.x - l.x, zn.z - l.z) < l.r + 6)) continue;
    if (Math.hypot(plaza.x - l.x, plaza.z - l.z) < l.r + plaza.r + 4) continue;
    if (lakes.some(o => Math.hypot(o.x - l.x, o.z - l.z) < o.r + l.r + 6)) continue;
    lakes.push(l);
  }
  const coastX = z => maxX - 30 + Math.sin(z * 0.04) * 4;
  const riverDist = (x, z) => {
    let best = 1e9;
    for (const r of rivers) for (const p of r.pts) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < best) best = d; }
    return Math.sqrt(best);
  };

  // 4) Heightmap
  const STEP = B.cell || 1.25;
  const nx = Math.ceil(W / STEP), nz = Math.ceil(D / STEP);
  const H = new Float32Array((nx + 1) * (nz + 1));
  const flatMask = new Float32Array((nx + 1) * (nz + 1));
  const ss = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = minX + i * STEP, z = minZ + j * STEP;
    const idx = j * (nx + 1) + i;
    let h = B.terrain(noise, x, z);
    // làm phẳng quanh đường / khu bài / quảng trường
    const dr = roadDist(x, z);
    let f = ss(2.2, 7.5, dr);
    for (const zn of zones) {
      const dz = Math.hypot(zn.x - x, zn.z - z);
      if (dz < 12) f = Math.min(f, ss(zn.radius + 2.5, zn.radius + 8, dz));
    }
    f = Math.min(f, ss(plaza.r + 2, plaza.r + 9, Math.hypot(plaza.x - x, plaza.z - z)));
    flatMask[idx] = f;
    h *= f;
    // hồ: khoét xuống
    for (const l of lakes) { const d = Math.hypot(l.x - x, l.z - z); if (d < l.r + 3) h = Math.min(h, -1.3 * (1 - ss(l.r - 1.5, l.r + 2, d)) + h * ss(l.r - 1.5, l.r + 2, d)); }
    // sông: khoét (trừ chỗ đường đi qua → thành "cầu đất")
    if (rivers.length) {
      const rd = riverDist(x, z);
      if (rd < 6) { const k = 1 - ss(1.2, 3.6, rd); if (dr > 2.4) h = h * (1 - k) - 1.3 * k; }
    }
    // biển: dốc xuống phía +x
    if (B.sea) { const cxs = coastX(z); if (x > cxs - 6) h = Math.min(h, (h + 0.15) * (1 - ss(cxs - 6, cxs, x)) - Math.max(0, x - cxs) * 0.32); }
    H[idx] = h;
  }
  function heightAt(x, z) {
    const fx = (x - minX) / STEP, fz = (z - minZ) / STEP;
    const i = Math.max(0, Math.min(nx - 1, Math.floor(fx))), j = Math.max(0, Math.min(nz - 1, Math.floor(fz)));
    const u = Math.min(1, Math.max(0, fx - i)), v = Math.min(1, Math.max(0, fz - j));
    const a = H[j * (nx + 1) + i], b = H[j * (nx + 1) + i + 1], c = H[(j + 1) * (nx + 1) + i], d = H[(j + 1) * (nx + 1) + i + 1];
    return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
  }
  const WATER_Y = -0.38;
  function isWalkable(x, z) {
    if (x < minX + 3 || x > maxX - 3 || z < minZ + 3 || z > maxZ - 3) return false;
    const h = heightAt(x, z);
    if (h < WATER_Y + 0.12) return false;
    if (B.steepLimit) {                                      // vách đá dựng: không leo được
      const g = Math.abs(heightAt(x + 0.6, z) - heightAt(x - 0.6, z)) + Math.abs(heightAt(x, z + 0.6) - heightAt(x, z - 0.6));
      if (g > B.steepLimit) return false;
    }
    return true;
  }

  // 5) Mặt đất: hình học có màu đỉnh + texture vẽ đường/quảng trường
  const geo = new THREE.PlaneGeometry(W, D, nx, nz);
  geo.rotateX(-Math.PI / 2);
  geo.translate(minX + W / 2, 0, minZ + D / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const tmpC = new THREE.Color();
  // PlaneGeometry sau khi xoay: đỉnh chạy theo x rồi z (từ minZ) — khớp chỉ số heightmap
  for (let k = 0; k < pos.count; k++) {
    const i = k % (nx + 1), j = Math.floor(k / (nx + 1));
    const x = minX + i * STEP, z = minZ + j * STEP;
    const h = H[j * (nx + 1) + i];
    pos.setY(k, h);
    pos.setX(k, x); pos.setZ(k, z);
    const slope = Math.abs(H[j * (nx + 1) + Math.min(nx, i + 1)] - h) + Math.abs(H[Math.min(nz, j + 1) * (nx + 1) + i] - h);
    B.groundColor(tmpC, { h, slope, n: noise(x * 0.09 + 40, z * 0.09), n2: noise(x * 0.5, z * 0.5, 2), x, z, flat: flatMask[j * (nx + 1) + i], coast: B.sea ? coastX(z) - x : 99 });
    colors.set([tmpC.r, tmpC.g, tmpC.b], k * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  // texture: nền trắng (để màu đỉnh hiện ra) + đường + quảng trường + lưới ô mờ
  const S = Math.min(2048, THREE.MathUtils.ceilPowerOfTwo(Math.max(W, D) * 12));
  const cv = document.createElement('canvas');
  cv.width = Math.round(S * W / Math.max(W, D)); cv.height = Math.round(S * D / Math.max(W, D));
  const g = cv.getContext('2d');
  const ppu = cv.width / W;
  const tx = x => (x - minX) * ppu, tz = z => (z - minZ) * ppu;
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, cv.width, cv.height);
  const tile = 2 * ppu;
  g.fillStyle = 'rgba(0,0,0,0.035)';
  for (let i = 0; i * tile < cv.width; i++) for (let j = 0; j * tile < cv.height; j++) if ((i + j) % 2) g.fillRect(i * tile, j * tile, tile, tile);
  const stroke = (pts, color, wU) => {
    g.strokeStyle = color; g.lineWidth = wU * ppu; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(tx(p.x), tz(p.z)) : g.moveTo(tx(p.x), tz(p.z))); g.stroke();
  };
  stroke(samples, B.road[0], 3.8);
  stroke(samples, B.road[1], 2.8);
  if (B.roadStyle === 'stones') {                // đá lát
    g.fillStyle = B.road[0];
    samples.forEach((p, i) => { if (i % 2) return; g.beginPath(); g.ellipse(tx(p.x + rand(-0.8, 0.8)), tz(p.z + rand(-0.8, 0.8)), 0.38 * ppu, 0.28 * ppu, rand(0, 3), 0, 7); g.fill(); });
  } else if (B.roadStyle === 'planks') {         // ván gỗ
    g.strokeStyle = 'rgba(90,60,30,0.35)'; g.lineWidth = 0.08 * ppu;
    samples.forEach((p, i) => { if (i % 2) return; const t = curve.getTangentAt(i / (samples.length - 1)); const nx2 = -t.z, nz2 = t.x;
      g.beginPath(); g.moveTo(tx(p.x - nx2 * 1.3), tz(p.z - nz2 * 1.3)); g.lineTo(tx(p.x + nx2 * 1.3), tz(p.z + nz2 * 1.3)); g.stroke(); });
  } else {                                        // đất: vệt bánh xe
    g.fillStyle = 'rgba(0,0,0,0.06)';
    samples.forEach((p, i) => { if (i % 3) return; g.beginPath(); g.arc(tx(p.x + rand(-1, 1)), tz(p.z + rand(-1, 1)), rand(0.1, 0.25) * ppu, 0, 7); g.fill(); });
  }
  zones.forEach(z => { g.strokeStyle = B.road[1]; g.lineWidth = 1.3 * ppu; g.beginPath(); g.moveTo(tx(z.road.x), tz(z.road.z)); g.lineTo(tx(z.x), tz(z.z)); g.stroke(); });
  // quảng trường: vòng đá lát
  g.fillStyle = B.plaza[0]; g.beginPath(); g.arc(tx(plaza.x), tz(plaza.z), plaza.r * ppu, 0, 7); g.fill();
  g.strokeStyle = B.plaza[1]; g.lineWidth = 0.5 * ppu;
  for (let r = 2; r < plaza.r; r += 2) { g.beginPath(); g.arc(tx(plaza.x), tz(plaza.z), r * ppu, 0, 7); g.stroke(); }
  for (let a = 0; a < 12; a++) { const an = a / 12 * Math.PI * 2; g.beginPath(); g.moveTo(tx(plaza.x), tz(plaza.z)); g.lineTo(tx(plaza.x + Math.cos(an) * plaza.r), tz(plaza.z + Math.sin(an) * plaza.r)); g.stroke(); }
  const groundTex = new THREE.CanvasTexture(cv);
  groundTex.colorSpace = THREE.SRGBColorSpace;
  groundTex.anisotropy = Math.min(4, Core.renderer.capabilities.getMaxAnisotropy());
  // UV theo toạ độ thế giới
  const uv = geo.attributes.uv;
  for (let k = 0; k < pos.count; k++) uv.setXY(k, (pos.getX(k) - minX) / W, 1 - (pos.getZ(k) - minZ) / D);
  const ground = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: groundTex, vertexColors: true, flatShading: !!B.flatGround }));
  root.add(ground);

  // nền ngoài biên
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(W + 400, D + 400), new THREE.MeshLambertMaterial({ color: B.outer }));
  outer.rotation.x = -Math.PI / 2; outer.position.set(minX + W / 2, B.sea ? -2.6 : -0.6, minZ + D / 2);
  root.add(outer);

  // 6) Nước
  const waterMat = new THREE.MeshLambertMaterial({ color: B.water || '#3fa6dd', emissive: B.waterEmissive || '#0f4a70', emissiveIntensity: 0.35, flatShading: true, transparent: true, opacity: 0.92 });
  if (B.sea) {
    const sg = new THREE.PlaneGeometry(220, D + 220, 56, 80); sg.rotateX(-Math.PI / 2);
    const sea = new THREE.Mesh(sg, waterMat);
    sea.position.set(coastX(0) + 100, WATER_Y, minZ + D / 2);
    root.add(sea);
    const base = Float32Array.from(sg.attributes.position.array);
    let t0 = 0;
    anims.push(dt => {
      t0 += dt;
      if (Math.abs(Core.CAM.target.x - coastX(Core.CAM.target.z)) > 70) return;
      const a = sg.attributes.position.array;
      for (let i = 0; i < a.length; i += 3) a[i + 1] = Math.sin(base[i] * 0.35 + t0 * 1.6) * 0.18 + Math.cos(base[i + 2] * 0.3 + t0 * 1.1) * 0.14;
      sg.attributes.position.needsUpdate = true; sg.computeVertexNormals();
    });
    // bọt sóng ven bờ
    const foamPts = [];
    for (let z = minZ; z < maxZ; z += 2) foamPts.push(V3(coastX(z) + 0.6, z));
    const foam = new THREE.Mesh(ribbon(foamPts, 1.2, WATER_Y + 0.08), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false }));
    root.add(foam);
    anims.push(() => { foam.material.opacity = 0.35 + Math.sin(Core.time * 1.6) * 0.2; });
  }
  rivers.forEach(r => root.add(new THREE.Mesh(ribbon(r.pts, r.w * 2.1, WATER_Y), waterMat)));
  lakes.forEach(l => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(l.r + 1.6, 40), B.iceLakes
      ? new THREE.MeshLambertMaterial({ color: '#cfeefa', emissive: '#7fb8d4', emissiveIntensity: 0.3, transparent: true, opacity: 0.95 })
      : waterMat);
    m.rotation.x = -Math.PI / 2; m.position.set(l.x, WATER_Y + (B.iceLakes ? 0.1 : 0), l.z);
    root.add(m);
    if (B.iceLakes) { const cr = new THREE.Mesh(new THREE.RingGeometry(l.r * 0.3, l.r * 0.32, 5), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6 })); cr.rotation.x = -Math.PI / 2; cr.position.set(l.x + 1, WATER_Y + 0.12, l.z); root.add(cr); }
  });

  // 7) Phông nền: núi/đồi bao quanh
  const bd = B.backdrop;
  if (bd) {
    const parts = [];
    const ring = [];
    const per = 2 * (W + D);
    for (let s = 0; s < per; s += 9) {
      let x, z;
      const O = 16;      // đặt hẳn ra ngoài biên để không chắn camera
      if (s < W) { x = minX + s; z = minZ - O; } else if (s < W + D) { x = maxX + O; z = minZ + (s - W); }
      else if (s < 2 * W + D) { x = maxX - (s - W - D); z = maxZ + O; } else { x = minX - O; z = maxZ - (s - 2 * W - D); }
      if (B.sea && x > coastX(z) - 4) continue;
      ring.push([x + rand(-2, 2), z + rand(-2, 2)]);
      ring.push([x + rand(-8, 8) + (x < minX + W / 2 ? -12 : 12), z + rand(-8, 8) + (z < minZ + D / 2 ? -12 : 12)]);
    }
    ring.forEach(([x, z]) => bd(parts, x, z, rand, heightAt));
    if (parts.length) {
      const m = new THREE.Mesh(mergeColored(parts), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
      root.add(m);
    }
  }

  // 8) Quảng trường + cổng
  const portals = [];
  const others = (opts.allClasses || ['2', '3', '4', '5', '6']).filter(c => c !== classNum);
  const baseAng = Math.atan2(-plaza.dirZ, -plaza.dirX);          // phía đối diện đầu đường
  const platGeo = new THREE.CylinderGeometry(plaza.r + 0.3, plaza.r + 0.8, 0.3, 24);
  const plat = new THREE.Mesh(platGeo, new THREE.MeshLambertMaterial({ color: B.plaza[1] }));
  plat.position.set(plaza.x, -0.1, plaza.z); root.add(plat);
  others.forEach((cls, i) => {
    const a = baseAng + (i - (others.length - 1) / 2) * 0.62;
    const px = plaza.x + Math.cos(a) * (plaza.r - 1.6), pz = plaza.z + Math.sin(a) * (plaza.r - 1.6);
    const portal = makePortal(BIOMES[cls], cls);
    portal.position.set(px, 0, pz);
    portal.lookAt(plaza.x, 0, plaza.z);
    root.add(portal);
    anims.push(portal.userData.update);
    portals.push({ cls, x: px, z: pz, r: 1.5, name: BIOMES[cls].name, obj: portal });
  });

  // 9) Đồ trang trí riêng của vùng
  const ctx = {
    THREE, root, rand, rnd, noise, heightAt, isWalkable, zones, plaza, samples, curve, lakes, rivers, roadDist,
    bounds: { minX, maxX, minZ, maxZ }, coastX: B.sea ? coastX : null, waterY: WATER_Y,
    anims, lamps, treeMeshes, area: W * D,
    /** chỗ trống: cách đường, khu bài, quảng trường, nước đủ xa */
    free(x, z, clear = 1.5, allowWater = false) {
      if (x < minX + 1 || x > maxX - 1 || z < minZ + 1 || z > maxZ - 1) return false;
      if (roadDist(x, z) < 2.8 + clear * 0.5) return false;
      for (const zn of zones) if (Math.hypot(zn.x - x, zn.z - z) < zn.radius + 1.5 + clear) return false;
      if (Math.hypot(plaza.x - x, plaza.z - z) < plaza.r + 1 + clear) return false;
      if (!allowWater && heightAt(x, z) < WATER_Y + 0.25) return false;
      return true;
    },
    scatter(n, clear, fn, maxTries = 20) {
      let c = 0;
      for (let t = 0; c < n && t < n * maxTries; t++) {
        const x = rand(minX + 1, maxX - 1), z = rand(minZ + 1, maxZ - 1);
        if (this.free(x, z, clear) && fn(x, z, c) !== false) c++;
      }
      return c;
    },
  };
  B.decorate(ctx);

  // bục đá Boss
  const bossMat = new THREE.MeshLambertMaterial({ color: B.plaza[1], flatShading: true });
  zones.filter(z => z.isBoss).forEach(z => {
    const plat2 = new THREE.Mesh(new THREE.CylinderGeometry(z.radius + 0.4, z.radius + 0.9, 0.4, 10), bossMat);
    plat2.position.set(z.x, 0.1, z.z); root.add(plat2);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.8, 6), bossMat);
      pil.position.set(z.x + Math.cos(a) * (z.radius + 0.5), 0.9, z.z + Math.sin(a) * (z.radius + 0.5));
      root.add(pil);
      const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#ff9a3c', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      flame.position.set(pil.position.x, 2.0, pil.position.z); flame.scale.setScalar(0.9);
      root.add(flame);
      anims.push(() => { flame.scale.setScalar(0.8 + Math.sin(Core.time * 9 + i) * 0.12); });
    }
  });

  scene.add(root);
  let night = false;
  return {
    biome: B, zones, curve, plaza, portals, lakes, rivers,
    bounds: { minX: minX + 3, maxX: (B.sea ? coastX(0) - 2 : maxX - 3), minZ: minZ + 3, maxZ: maxZ - 3 },
    size: { minX, maxX, minZ, maxZ, W, D },
    heightAt, isWalkable, waterY: WATER_Y,
    update(dt) { for (const f of anims) f(dt); },
    setQuality(q) { root.traverse(o => { if (o.userData.detail) o.visible = q === 'high'; }); },
    setNight(on) {
      night = on;
      lamps.forEach(l => {
        if (l.isSprite) l.visible = on;
        else if (l.material) l.material.emissiveIntensity = on ? (l.userData.on ?? 1.2) : (l.userData.off ?? 0.05);
        else if (l.mat) l.mat.emissiveIntensity = on ? (l.on ?? 1.2) : (l.off ?? 0.05);
      });
    },
    get night() { return night; },
    /** Ô ngẫu nhiên đi được, cách xa khu bài (cho quái nhỏ) */
    randomSpot(avoid = []) {
      for (let t = 0; t < 200; t++) {
        const x = rand(minX + 8, maxX - 8), z = rand(minZ + 8, maxZ - 8);
        if (!isWalkable(x, z)) continue;
        const h = heightAt(x, z); if (h > 1.6) continue;
        if (zones.some(zn => Math.hypot(zn.x - x, zn.z - z) < zn.radius + 4)) continue;
        if (Math.hypot(plaza.x - x, plaza.z - z) < plaza.r + 4) continue;
        if (avoid.some(a => Math.hypot(a.x - x, a.z - z) < 6)) continue;
        return new THREE.Vector3(x, 0, z);
      }
      return new THREE.Vector3(plaza.x + 10, 0, plaza.z + 10);
    },
    /** Tạm ẩn cây trong các vòng tròn (khi đánh nhau); [] để hiện lại */
    clearAreas(circles) {
      const m = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
      for (const { mesh, list } of treeMeshes) {
        if (!mesh.userData.orig) {
          mesh.userData.orig = [];
          for (let i = 0; i < list.length; i++) { mesh.getMatrixAt(i, m); mesh.userData.orig.push(m.clone()); }
        }
        list.forEach((t, i) => {
          const hide = circles.some(c => Math.hypot(t.x - c.x, t.z - c.z) < c.r);
          mesh.setMatrixAt(i, hide ? zero : mesh.userData.orig[i]);
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() {
      scene.remove(root);
      root.traverse(o => { o.geometry?.dispose?.(); if (o.material) [].concat(o.material).forEach(m => { m.map?.dispose?.(); m.dispose?.(); }); });
    },
  };
}

// ───────────────────────── Tiện ích ─────────────────────────
/** Dải phẳng chạy theo đường (sông, bọt sóng) */
function ribbon(pts, width, y) {
  const posA = [], idx = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b.x - a.x, dz = b.z - a.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const nx = -dz * width / 2, nz = dx * width / 2;
    posA.push(pts[i].x + nx, y, pts[i].z + nz, pts[i].x - nx, y, pts[i].z - nz);
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(posA, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

let _glow = null;
export function glowTex() {
  if (_glow) return _glow;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  _glow = new THREE.CanvasTexture(cv);
  return _glow;
}

/** Cổng dịch chuyển: vòng đá + mặt xoáy phát sáng màu của vùng đích + bảng tên */
function makePortal(B, cls) {
  const grp = new THREE.Group();
  const c1 = new THREE.Color(B.portal[0]), c2 = new THREE.Color(B.portal[1]);
  const stone = new THREE.MeshLambertMaterial({ color: '#9aa3ad', flatShading: true });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.28, 8, 20), stone);
  ring.position.y = 1.85; grp.add(ring);
  const base = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.35, 1.2), stone); base.position.y = 0.17; grp.add(base);
  const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.2, 0.6), stone); l1.position.set(-1.45, 0.6, 0); grp.add(l1);
  const l2 = l1.clone(); l2.position.x = 1.45; grp.add(l2);
  // gems
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.28), new THREE.MeshLambertMaterial({ color: c1, emissive: c1, emissiveIntensity: 0.9 }));
  gem.position.y = 3.55; grp.add(gem);
  // mặt xoáy
  const mat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, c1: { value: c1 }, c2: { value: c2 } },
    vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform float t; uniform vec3 c1; uniform vec3 c2; varying vec2 vU;
      void main(){ vec2 p = vU - 0.5; float r = length(p) * 2.0; if (r > 1.0) discard;
        float a = atan(p.y, p.x); float sw = sin(a * 4.0 + r * 9.0 - t * 3.0) * 0.5 + 0.5;
        vec3 c = mix(c1, c2, sw) + vec3(1.0) * pow(1.0 - r, 3.0) * 0.8;
        gl_FragColor = vec4(c, (1.0 - pow(r, 4.0)) * 0.92); }`,
    transparent: true, side: THREE.DoubleSide, depthWrite: false,
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.32, 32), mat);
  disc.position.y = 1.85; grp.add(disc);
  // bảng tên
  const cv = document.createElement('canvas'); cv.width = 320; cv.height = 96;
  const g = cv.getContext('2d');
  g.fillStyle = 'rgba(11,26,46,0.85)'; g.beginPath(); g.roundRect ? g.roundRect(4, 4, 312, 88, 20) : g.rect(4, 4, 312, 88); g.fill();
  g.strokeStyle = B.portal[0]; g.lineWidth = 5; g.stroke();
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.font = '900 34px system-ui, sans-serif'; g.fillText('Lớp ' + cls, 160, 42);
  g.fillStyle = B.portal[1]; g.font = '800 24px system-ui, sans-serif'; g.fillText(B.name, 160, 76);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  label.scale.set(2.8, 0.84, 1); label.position.y = 4.4; label.renderOrder = 30; grp.add(label);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: c1, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6 }));
  halo.position.y = 1.85; halo.scale.setScalar(4.2); grp.add(halo);
  grp.userData.update = dt => {
    mat.uniforms.t.value += dt;
    gem.rotation.y += dt * 1.5; gem.position.y = 3.55 + Math.sin(Core.time * 2) * 0.08;
    halo.material.opacity = 0.45 + Math.sin(Core.time * 2.4) * 0.15;
  };
  return grp;
}
