/**
 * 3d-world-layout.js — BỐ CỤC thế giới: đường từ quảng trường ra 5 khu, đường bài uốn khúc trong
 * mỗi khu, vị trí từng bài / Trùm, cổng điện. Chỉ là số liệu (không vẽ gì).
 *
 * Mọi toạ độ ở đây là toạ độ CANON (trong khoảng −480…480). Khoảng cách tới đường được tra nhanh
 * qua lưới ô 48 m (mỗi ô biết những đoạn đường đi qua gần nó).
 */
import { THREE } from './3d-core.js';
import { wrap, pnoise } from './3d-world-noise.js';
import { ZONES, PLAZA, ZONE_R, NODE_SPACING, ROW_GAP, GATE_RING, CHUNK } from './3d-data-world.js';

const MASK_R = 18;                        // xa hơn thế này coi như không gần đường
const BUCKET = CHUNK;

function makeIndex() {
  const map = new Map();
  const key = (i, j) => `${i},${j}`;
  return {
    add(item, minX, minZ, maxX, maxZ) {
      for (let i = Math.floor((minX - MASK_R) / BUCKET); i <= Math.floor((maxX + MASK_R) / BUCKET); i++)
        for (let j = Math.floor((minZ - MASK_R) / BUCKET); j <= Math.floor((maxZ + MASK_R) / BUCKET); j++) {
          const k = key(i, j);
          if (!map.has(k)) map.set(k, []);
          map.get(k).push(item);
        }
    },
    at(x, z) { return map.get(key(Math.floor(x / BUCKET), Math.floor(z / BUCKET))) || EMPTY; },
  };
}
const EMPTY = [];

/** Đoạn thẳng → khoảng cách bình phương từ điểm */
function segDist2(px, pz, s) {
  const dx = s.bx - s.ax, dz = s.bz - s.az;
  let t = ((px - s.ax) * dx + (pz - s.az) * dz) / (dx * dx + dz * dz || 1);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = s.ax + dx * t - px, ez = s.az + dz * t - pz;
  return ex * ex + ez * ez;
}

/**
 * Dựng bố cục. classNodes = { '2': nodes[], '3': nodes[], … } (lấy từ loadLessons).
 * Trả về: zones (mỗi khu có spots = vị trí từng bài), roads, gates, và hàm tra khoảng cách.
 */
export function buildLayout(classNodes) {
  const segIdx = makeIndex(), spotIdx = makeIndex();
  const lines = [];                        // để vẽ bản đồ nhỏ: [{ pts, kind }]
  const addLine = (pts, kind, width) => {
    lines.push({ pts, kind, width });
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const s = { ax: a.x, az: a.z, bx: b.x, bz: b.z, w: width, kind };
      segIdx.add(s, Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z));
    }
  };

  const zones = ZONES.map((Z, zi) => {
    const dir = new THREE.Vector2(Z.x, Z.z).normalize();       // hướng từ quảng trường ra khu
    const side = new THREE.Vector2(-dir.y, dir.x);
    const P = (f, s) => new THREE.Vector3(Z.x + dir.x * f + side.x * s, 0, Z.z + dir.y * f + side.y * s);

    // 1) đường lớn từ quảng trường tới cửa khu (hơi uốn)
    const entryF = -ZONE_R + 10;
    const a = new THREE.Vector3(dir.x * (PLAZA.r - 2), 0, dir.y * (PLAZA.r - 2));
    const b = P(entryF, 0);
    const road = [];
    const n = Math.ceil(a.distanceTo(b) / 4);
    for (let i = 0; i <= n; i++) {
      const t = i / n, w = Math.sin(t * Math.PI) * (pnoise(zi * 50, 0, 60, 9) - 0.5) * 22 + Math.sin(t * Math.PI * 2) * 4;
      road.push(new THREE.Vector3(a.x + (b.x - a.x) * t + side.x * w, 0, a.z + (b.z - a.z) * t + side.y * w));
    }
    addLine(road, 'road', 3.2);

    // 2) đường bài uốn khúc trong khu (từng hàng ngang, nối đầu hàng bằng khúc cua)
    const nodes = classNodes[Z.cls] || [];
    const maxF = Z.profile === 'coast' ? 4 : Z.profile === 'garden' ? 70 : ZONE_R - 22;
    const Rin = ZONE_R - 16;
    const ctrl = [P(entryF, 0), P(entryF + 10, 0)];
    let dirS = 1;
    for (let f = entryF + 16; f <= maxF; f += ROW_GAP) {
      const hw = Math.max(18, Math.sqrt(Math.max(0, Rin * Rin - f * f)) - 10);
      const wob = k => (pnoise(f * 3 + zi * 100, k * 40, 30, 4) - 0.5) * 7;
      ctrl.push(P(f + wob(1), -dirS * hw * 0.92), P(f + wob(2), -dirS * hw * 0.3), P(f + wob(3), dirS * hw * 0.3), P(f + wob(4), dirS * hw * 0.92));
      dirS = -dirS;
    }
    const curve = new THREE.CatmullRomCurve3(ctrl, false, 'centripetal', 0.5);
    const total = curve.getLength();
    const usable = total - 18;
    const spacing = nodes.length ? Math.min(NODE_SPACING, usable / nodes.length) : NODE_SPACING;
    const needLen = Math.min(total, 14 + spacing * (nodes.length + 1));
    const pathPts = curve.getSpacedPoints(Math.max(8, Math.ceil(needLen / 2))).filter((p, i, arr) => i / (arr.length - 1) * total <= needLen + 0.01);
    addLine(pathPts, 'lesson', 2.8);

    const spots = nodes.map((node, i) => {
      const d = 14 + i * spacing;
      const u = Math.min(1, d / total);
      const p = curve.getPointAt(u), t = curve.getTangentAt(u);
      const nrm = { x: -t.z, z: t.x };
      const isBoss = node.type === 'boss';
      const off = isBoss ? 0 : (i % 2 ? 1 : -1) * 4.2;
      const s = { node, isBoss, cls: Z.cls, zoneIndex: zi, x: p.x + nrm.x * off, z: p.z + nrm.z * off, road: { x: p.x, z: p.z }, radius: isBoss ? 3.4 : 2.6, dist: d };
      spotIdx.add(s, s.x - s.radius, s.z - s.radius, s.x + s.radius, s.z + s.radius);
      return s;
    });
    // 5) HỒ sát hàng bài cuối (chốt 30/11): khu nào cũng có nước, bài cuối đứng ngay bờ cho dễ tìm.
    //    Hồ là hình bầu dục: dọc theo hướng khu bán trục a, ngang bán trục b (rộng bằng hàng bài).
    let lastF = entryF + 16;
    for (const sp of spots) lastF = Math.max(lastF, (sp.x - Z.x) * dir.x + (sp.z - Z.z) * dir.y);
    const la = 24, lb = Math.min(86, Math.sqrt(Math.max(0, Rin * Rin - (lastF + 30) ** 2)) - 4);
    const lf = Math.min(lastF + 9 + la, ZONE_R - la - 6);
    const lc = P(lf, 0);
    const lake = { x: lc.x, z: lc.z, ux: dir.x, uz: dir.y, a: la, b: Math.max(34, lb) };
    return { ...Z, dir, side, entry: b, road, path: pathPts, spots, spacing, lake };
  });

  // 3) quảng trường: 1 vòng đường đá quanh + 5 nhánh (đã có ở trên)
  const ring = [];
  for (let i = 0; i <= 64; i++) { const a = i / 64 * Math.PI * 2; ring.push(new THREE.Vector3(Math.cos(a) * (PLAZA.r - 4), 0, Math.sin(a) * (PLAZA.r - 4))); }
  addLine(ring, 'plaza', 3);
  // 03/12: phố vòng trong thành phố (trước cửa các toà nhà)
  const street = [];
  for (let i = 0; i <= 72; i++) { const a = i / 72 * Math.PI * 2; street.push(new THREE.Vector3(Math.cos(a) * 47, 0, Math.sin(a) * 47)); }
  addLine(street, 'plaza', 4);

  // 4) cổng điện: 5 cổng ở vùng hoang dã giữa các khu + 1 cổng giữa quảng trường
  const gates = ZONES.map((Z, i) => {
    const a = Z.angle + Math.PI / ZONES.length;
    return { id: 'g' + i, x: Math.cos(a) * GATE_RING, z: Math.sin(a) * GATE_RING, name: 'Cổng điện hoang dã' };
  });
  gates.push({ id: 'plaza', x: 0, z: 0, name: 'Cổng điện quảng trường', plaza: true });
  gates.forEach(g => spotIdx.add({ gate: g, x: g.x, z: g.z, radius: 4 }, g.x - 4, g.z - 4, g.x + 4, g.z + 4));

  const lakes = zones.map(z => z.lake);
  return {
    zones, gates, lines, lakes,
    /** Độ "trong hồ" 0…1 tại điểm canon (1 = giữa hồ). e: khoảng cách chuẩn hoá tới tâm (<1 là trong hồ) */
    lakeAt(x, z) {
      x = wrap(x); z = wrap(z);
      let best = 9;
      for (const L of lakes) {
        const dx = wrap(x - L.x), dz = wrap(z - L.z);
        if (Math.abs(dx) > 120 || Math.abs(dz) > 120) continue;
        const u = (dx * L.ux + dz * L.uz) / L.a, v = (-dx * L.uz + dz * L.ux) / L.b;
        const e = Math.hypot(u, v) + (pnoise(x, z, 18, 77) - 0.5) * 0.28;
        if (e < best) best = e;
      }
      return best;
    },
    /** Khoảng cách (m) tới đường gần nhất, tính cả bề rộng. Toạ độ thật bất kỳ */
    pathDist(x, z) {
      x = wrap(x); z = wrap(z);
      let best = MASK_R * MASK_R;
      for (const s of segIdx.at(x, z)) { const d = segDist2(x, z, s); if (d < best) best = d; }
      return Math.sqrt(best);
    },
    /** Loại đường gần nhất (road / lesson / plaza) và khoảng cách */
    pathInfo(x, z) {
      x = wrap(x); z = wrap(z);
      let best = MASK_R * MASK_R, kind = null;
      for (const s of segIdx.at(x, z)) { const d = segDist2(x, z, s); if (d < best) { best = d; kind = s.kind; } }
      return { d: Math.sqrt(best), kind };
    },
    /** Khoảng cách tới khoảng trống của bài / cổng gần nhất (âm = ở trong) */
    clearDist(x, z) {
      x = wrap(x); z = wrap(z);
      let best = MASK_R;
      for (const s of spotIdx.at(x, z)) { const d = Math.hypot(s.x - x, s.z - z) - s.radius - 1.5; if (d < best) best = d; }
      return best;
    },
  };
}
