/**
 * 3d-world-landmarks.js — ĐIỂM NHẤN của từng khu (để học sinh nhớ đường, thấy mỗi khu một vẻ):
 *   Đồng cỏ: cối xay gió + nhà trại · Bờ biển: ngọn hải đăng (đêm quét đèn) + ô dù, thuyền
 *   Núi tuyết: nhà gỗ phủ tuyết + người tuyết · Hẻm đá đỏ: vòm đá tự nhiên + bụi xương rồng
 *   Vườn hoa: cây thần tiên phát sáng + chòi nghỉ · Hoang dã: tàn tích cột đá cổ
 *
 * Vị trí tự chọn khi dựng thế giới: chỗ phẳng, xa đường bài và xa cổng (cố định, máy nào cũng giống).
 * Dựng bằng code, ít khối, đặt theo toạ độ canon rồi dời tới bản sao gần người chơi như quảng trường.
 */
import { THREE } from './3d-core.js';
import { wrap, nearX, rand2 } from './3d-world-noise.js';
import { ZONES, ZONE_R, WATER_Y, GATE_RING } from './3d-data-world.js';
import { roughHeight, heightAt } from './3d-world-terrain.js';
import { house } from './3d-world-plaza.js';

const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
const shadowAll = g => { g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; };

// ───────────────────────── Từng điểm nhấn ─────────────────────────
function windmill() {
  const g = new THREE.Group();
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.6, 9, 12), lam('#e9dcc4')); tower.position.y = 4.5; g.add(tower);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3, 1.2, 12), lam('#9a8f7c')); base.position.y = -0.2; g.add(base);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.2, 2.6, 12), lam('#a8452f')); roof.position.y = 10.3; g.add(roof);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2, 0.3), lam('#5a3a26')); door.position.set(0, 1, 2.45); g.add(door);
  const hub = new THREE.Group(); hub.position.set(0, 8.4, 1.9); g.add(hub);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.8, 10), lam('#5a3a26')); cap.rotation.x = Math.PI / 2; hub.add(cap);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group(); arm.rotation.z = i * Math.PI / 2; hub.add(arm);
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.22, 6.2, 0.18), lam('#6b4a30')); pole.position.y = 3.1; arm.add(pole);
    const sail = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4.4, 0.06), lam('#f4efe4', { side: THREE.DoubleSide })); sail.position.set(0.75, 3.6, 0.05); arm.add(sail);
  }
  // hàng rào nhỏ
  for (let i = 0; i < 9; i++) {
    const a = -0.6 + i * 0.32, r = 7.5;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.1, 0.18), lam('#7a5236')); post.position.set(Math.cos(a) * r, 0.5, Math.sin(a) * r); g.add(post);
    if (i < 8) {
      const a2 = a + 0.16, rail = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.12, 0.1), lam('#8a6040'));
      rail.position.set(Math.cos(a2) * r, 0.8, Math.sin(a2) * r); rail.rotation.y = -a2 - Math.PI / 2; g.add(rail);
    }
  }
  const farm = house({ w: 7, d: 6, h: 3.6, wall: '#f2e6cf', roof: '#b84a35' }); farm.position.set(-9, 0, -4); farm.rotation.y = 0.6; g.add(farm);
  shadowAll(g);
  return { g, obstacles: [{ x: 0, z: 0, r: 3.2 }, { x: -9, z: -4, r: 4.6 }], anim: t => { hub.rotation.z = t * 0.6; } };
}
function lighthouse() {
  const g = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5, 1.6, 14), lam('#8d877c')); rock.position.y = -0.3; g.add(rock);
  for (let i = 0; i < 6; i++) {
    const r0 = 2.3 - i * 0.22, r1 = 2.3 - (i + 1) * 0.22;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, 2.2, 14), lam(i % 2 ? '#d8342c' : '#f6f3ec')); seg.position.y = 0.5 + i * 2.2 + 1.1; g.add(seg);
  }
  const top = 0.5 + 6 * 2.2;
  const gal = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.25, 14), lam('#2f3540')); gal.position.y = top; g.add(gal);
  const lampMat = lam('#fff4c2', { emissive: '#ffd96a', emissiveIntensity: 0.3 });
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1.6, 12), lampMat); lamp.position.y = top + 0.95; g.add(lamp);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.4, 1.4, 12), lam('#2f3540')); roof.position.y = top + 2.4; g.add(roof);
  // tia đèn quét ban đêm
  const beamMat = new THREE.MeshBasicMaterial({ color: '#fff2b0', transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(4, 34, 16, 1, true), beamMat);
  beam.geometry.translate(0, -17, 0); beam.rotation.z = Math.PI / 2;
  const rot = new THREE.Group(); rot.position.y = top + 0.95; rot.add(beam); g.add(rot);
  // ô dù + thuyền trên cát
  const props = new THREE.Group(); props.position.set(9, 0, 4); g.add(props);
  [['#ff6b5a', -2], ['#3fa6ff', 3]].forEach(([c, x]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), lam('#ddd')); pole.position.set(x, 1.3, 0); props.add(pole);
    const top2 = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.7, 10), lam(c)); top2.position.set(x, 2.5, 0); props.add(top2);
  });
  const boat = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lam('#a8743e', { side: THREE.DoubleSide }));
  boat.scale.set(2.6, 0.7, 1.1); boat.rotation.x = Math.PI; boat.position.set(0.5, 0.55, 4); props.add(boat);
  shadowAll(g);
  return { g, obstacles: [{ x: 0, z: 0, r: 3.6 }], anim: (t, night) => { rot.rotation.y = t * 0.8; beamMat.opacity = night ? 0.18 : 0; lampMat.emissiveIntensity = night ? 2.2 : 0.3; } };
}
function snowCabin() {
  const g = new THREE.Group();
  const cab = house({ w: 7, d: 6, h: 3.4, wall: '#8a5a38', roof: '#f4f8fc', trim: '#5e3c24', door: '#4a2e1c' }); g.add(cab);
  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.2, 0.8), lam('#7d746a')); chim.position.set(2, 5.5, -1); g.add(chim);
  const man = new THREE.Group(); man.position.set(6, 0, 3); g.add(man);
  [[0.9, 0.8], [0.65, 2.1], [0.45, 3.0]].forEach(([r, y]) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), lam('#f7fbff')); b.position.y = y; man.add(b); });
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.5, 8), lam('#ff8a2a')); nose.rotation.x = Math.PI / 2; nose.position.set(0, 3.0, 0.62); man.add(nose);
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.5, 12), lam('#2b2b33')); hat.position.y = 3.6; man.add(hat);
  // khói ống khói
  const puffs = [];
  for (let i = 0; i < 5; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), new THREE.MeshLambertMaterial({ color: '#dfe6ee', transparent: true, opacity: 0.6, depthWrite: false })); g.add(p); puffs.push(p); }
  shadowAll(g);
  return {
    g, obstacles: [{ x: 0, z: 0, r: 4.6 }, { x: 6, z: 3, r: 1 }],
    anim: t => puffs.forEach((p, i) => { const k = ((t * 0.25 + i / 5) % 1); p.position.set(2 + k * 1.5, 6.8 + k * 4, -1 + k * 0.6); p.scale.setScalar(0.6 + k * 1.6); p.material.opacity = 0.55 * (1 - k); }),
  };
}
function rockArch() {
  const g = new THREE.Group();
  const geo = new THREE.TorusGeometry(7, 1.8, 10, 28, Math.PI);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 1 + (rand2(i, 3, 7) - 0.5) * 0.25; p.setXYZ(i, p.getX(i) * (1 + (k - 1) * 0.3), p.getY(i) * k, p.getZ(i) * k * 1.3); }
  geo.computeVertexNormals();
  const arch = new THREE.Mesh(geo, lam('#b8653a')); arch.position.y = -0.6; g.add(arch);
  const band = new THREE.Mesh(new THREE.TorusGeometry(7, 1.86, 6, 28, Math.PI), lam('#8a4426')); band.scale.set(1, 1, 0.3); band.position.y = -0.6; g.add(band);
  for (const [x, z, h] of [[-11, 3, 3.2], [-12.5, 0.5, 2.2], [12, -2, 2.8]]) {
    const c = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, h, 3, 8), lam('#4f8a3c')); c.position.set(x, h / 2 + 0.3, z); g.add(c);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.8, 2, 8), lam('#4f8a3c')); arm.position.set(x + 0.5, h * 0.6, z); arm.rotation.z = -0.9; g.add(arm);
  }
  shadowAll(g);
  return { g, obstacles: [{ x: -7, z: 0, r: 2.2 }, { x: 7, z: 0, r: 2.2 }, { x: -11.5, z: 2, r: 1.4 }, { x: 12, z: -2, r: 0.8 }] };
}
function fairyTree() {
  const g = new THREE.Group();
  const trunkGeo = new THREE.CylinderGeometry(0.9, 2, 9, 12, 6);
  const p = trunkGeo.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = y * 0.25; const x = p.getX(i), z = p.getZ(i); p.setX(i, x * Math.cos(a) - z * Math.sin(a) + Math.sin(y * 0.4) * 0.6); p.setZ(i, x * Math.sin(a) + z * Math.cos(a)); }
  trunkGeo.computeVertexNormals();
  const trunk = new THREE.Mesh(trunkGeo, lam('#6a4a5e')); trunk.position.y = 4.5; g.add(trunk);
  const leaf = lam('#f2a2d0');
  [[0, 11, 0, 4.6], [3.5, 9.6, 1, 3.4], [-3.4, 9.8, -0.6, 3.6], [0.6, 9.4, -3.4, 3.2], [-0.8, 9.2, 3.4, 3.2], [0, 13.6, 0, 2.8]].forEach(([x, y, z, r]) => {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leaf); b.position.set(x, y, z); g.add(b);
  });
  const orbMat = new THREE.MeshBasicMaterial({ color: '#fff2a8' });
  const orbs = [];
  for (let i = 0; i < 14; i++) { const o = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), orbMat); g.add(o); orbs.push(o); }
  // chòi nghỉ 6 cạnh
  const gz = new THREE.Group(); gz.position.set(10, 0, 3); g.add(gz);
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.2, 0.4, 6), lam('#e9dcc4')); floor.position.y = 0.2; gz.add(floor);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const c = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.8, 8), lam('#ffffff')); c.position.set(Math.cos(a) * 2.6, 1.8, Math.sin(a) * 2.6); gz.add(c); }
  const dome = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.8, 6), lam('#c58cff')); dome.position.y = 4.1; gz.add(dome);
  shadowAll(g);
  return {
    g, obstacles: [{ x: 0, z: 0, r: 2.4 }, { x: 10, z: 3, r: 0.6 }],
    anim: (t, night) => orbs.forEach((o, i) => { const a = t * 0.4 + i * 0.9, r = 4.5 + Math.sin(i) * 1.5; o.position.set(Math.cos(a) * r, 7 + Math.sin(t + i) * 2.5, Math.sin(a) * r); o.visible = night || i % 3 === 0; }),
  };
}
function ruins() {
  const g = new THREE.Group(), st = lam('#9a958a'), moss = lam('#6f8a52');
  const N = 8, R = 6.5;
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2, h = rand2(i, 5, 9) < 0.3 ? 1.6 + rand2(i, 2, 3) * 1.4 : 4.2;
    const c = new THREE.Mesh(new THREE.BoxGeometry(1.1, h, 1.1), st); c.position.set(Math.cos(a) * R, h / 2, Math.sin(a) * R); c.rotation.y = -a; c.rotation.z = (rand2(i, 9, 1) - 0.5) * 0.12; g.add(c);
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.3, 1.16), moss); m.position.set(c.position.x, h * 0.3, c.position.z); m.rotation.y = -a; g.add(m);
    if (h > 4 && i % 2 === 0 && i + 1 < N) {
      const a2 = (i + 0.5) / N * Math.PI * 2, top = new THREE.Mesh(new THREE.BoxGeometry(R * 0.85, 0.7, 1.2), st);
      top.position.set(Math.cos(a2) * R * 0.98, 4.55, Math.sin(a2) * R * 0.98); top.rotation.y = -a2 + Math.PI / 2; g.add(top);
    }
  }
  const alt = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.7, 1, 8), st); alt.position.y = 0.5; g.add(alt);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), new THREE.MeshBasicMaterial({ color: '#7fdcff' })); gem.position.y = 1.7; g.add(gem);
  shadowAll(g);
  const obstacles = [{ x: 0, z: 0, r: 1.8 }];
  for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; obstacles.push({ x: Math.cos(a) * R, z: Math.sin(a) * R, r: 0.9 }); }
  return { g, obstacles, anim: t => { gem.rotation.y = t; gem.position.y = 1.7 + Math.sin(t * 2) * 0.15; } };
}
const MAKERS = { grass: windmill, beach: lighthouse, snow: snowCabin, canyon: rockArch, flower: fairyTree };

// ───────────────────────── Chọn chỗ đặt ─────────────────────────
function slopeR(x, z) { const e = 3; return Math.hypot(roughHeight(x + e, z) - roughHeight(x - e, z), roughHeight(x, z + e) - roughHeight(x, z - e)) / (2 * e); }
function findSpot(layout, cx, cz, rMin, rMax, seed, extra) {
  let best = null;
  for (let i = 0; i < 48; i++) {
    const a = rand2(i, seed, 11) * Math.PI * 2, r = rMin + rand2(seed, i, 12) * (rMax - rMin);
    const x = wrap(cx + Math.cos(a) * r), z = wrap(cz + Math.sin(a) * r);
    if (layout.pathDist(x, z) < 16 || layout.clearDist(x, z) < 14) continue;
    const h = roughHeight(x, z);
    if (h < WATER_Y + 0.9) continue;
    if (layout.gates.some(G => Math.hypot(wrap(G.x - x), wrap(G.z - z)) < 26)) continue;
    const sc = slopeR(x, z) + (extra ? extra(x, z, h) : 0);
    if (!best || sc < best.sc) best = { x, z, sc };
  }
  return best;
}

export function buildLandmarks(scene, layout) {
  const items = [];
  layout.zones.forEach((Z, zi) => {
    const mk = MAKERS[Z.key]; if (!mk) return;
    // hải đăng: thích chỗ gần biển; còn lại: chỗ phẳng
    const extra = Z.key === 'beach' ? (x, z, h) => Math.abs(h - (WATER_Y + 1.6)) * 0.25 : null;
    const sp = findSpot(layout, Z.x, Z.z, 30, ZONE_R - 12, zi + 1, extra);
    if (!sp) return;
    const L = mk();
    L.g.rotation.y = Math.atan2(-wrap(sp.x), -wrap(sp.z));      // quay mặt về phía quảng trường
    items.push({ ...L, x: sp.x, z: sp.z, key: Z.key, name: Z.name });
  });
  // tàn tích ở vùng hoang dã (3 chỗ)
  for (let k = 0; k < 3; k++) {
    const a = ZONES[k * 2 % ZONES.length].angle + Math.PI / ZONES.length + 0.32;
    const sp = findSpot(layout, Math.cos(a) * (GATE_RING + 20), Math.sin(a) * (GATE_RING + 20), 0, 40, 50 + k);
    if (!sp) continue;
    const L = ruins();
    items.push({ ...L, x: sp.x, z: sp.z, key: 'wild', name: 'Tàn tích cổ' });
  }
  // xoay vật cản theo góc đặt + toạ độ canon
  items.forEach(it => {
    const c = Math.cos(it.g.rotation.y), s = Math.sin(it.g.rotation.y);
    it.obs = it.obstacles.map(o => ({ x: wrap(it.x + o.x * c + o.z * s), z: wrap(it.z - o.x * s + o.z * c), r: o.r }));
    scene.add(it.g);
  });
  return {
    items,
    update(t, px, pz, night) {
      for (const it of items) {
        const x = nearX(it.x, px), z = nearX(it.z, pz);
        const d = Math.hypot(x - px, z - pz);
        it.g.visible = d < 260;
        if (!it.g.visible) continue;
        if (it._x !== x || it._z !== z) { it.g.position.set(x, heightAt(x, z) - 0.15, z); it._x = x; it._z = z; }
        it.anim && it.anim(t, night);
      }
    },
    blocked(x, z) {
      const cx = wrap(x), cz = wrap(z);
      for (const it of items) {
        if (Math.abs(wrap(it.x - cx)) > 30 || Math.abs(wrap(it.z - cz)) > 30) continue;
        for (const o of it.obs) if (wrap(o.x - cx) ** 2 + wrap(o.z - cz) ** 2 < o.r * o.r) return true;
      }
      return false;
    },
  };
}
