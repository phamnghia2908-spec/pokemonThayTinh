/**
 * 3d-world-open.js — BỘ QUẢN LÝ THẾ GIỚI MỞ: ghép địa hình + cỏ + cây + trời + quảng trường,
 * dựng/dọn từng mảnh 48 m quanh người chơi, và cho phần chơi (trận đấu, đi lại…) một giao diện
 * giống bản đồ cũ: heightAt / isWalkable / clearAreas / randomSpot / waterY …
 *
 * Toạ độ người chơi là toạ độ "thật" (đi mãi về 1 hướng thì x cứ tăng). Mọi thứ trong thế giới được
 * tính theo toạ độ canon (quy về −480…480) nên thế giới lặp lại liền mạch — không có rìa.
 */
import { THREE, Core } from './3d-core.js';
import { WORLD, HALF, wrap, nearX, wdist, pfbm, smooth } from './3d-world-noise.js';
import { CHUNK, WATER_Y, PLAZA, ZONES, GFX, WILD, PLAZA_BIOME } from './3d-data-world.js';
import { setLayout, getField, stepField, fieldReady, buildChunkGeometry, groundMaterial, heightAt as terrainH, groundWalkable, makeWater, biomeIndexAt, roughHeight, BIOMES, NCHUNK, B_WILD, B_PLAZA } from './3d-world-terrain.js';
import { buildLayout } from './3d-world-layout.js';
import { Grass } from './3d-world-grass.js';
import { Flora, blockedAt, setFloraExclusions } from './3d-world-flora.js';
import { Sky } from './3d-world-sky.js';
import { buildPlaza, bossPlatform } from './3d-world-plaza.js';
import { buildLandmarks } from './3d-world-landmarks.js';
import { WorldWeather } from './3d-world-weather.js';

const modN = a => ((a % NCHUNK) + NCHUNK) % NCHUNK;

export function buildOpenWorld(scene, classNodes, tierKey, onProgress) {
  const layout = buildLayout(classNodes);
  setLayout(layout);
  let tier = GFX[tierKey] || GFX.mid;

  const meshes = new Map();          // khoá thật "ux,uz" → { mesh, res, ci, cj }
  const geoCache = new Map();        // "ci,cj,res" → geometry
  const grass = new Grass(scene), flora = new Flora(scene);
  let water = null;
  const bosses = new Map();          // spot → mesh (dựng khi tới gần)

  Sky.init(scene, tier);
  const plaza = buildPlaza(scene, layout);
  const marks = buildLandmarks(scene, layout);
  setFloraExclusions(marks.items.map(it => ({ x: it.x, z: it.z, r: it.key === 'wild' ? 13 : 17 })));
  WorldWeather.init(Sky);
  Sky.onNight = on => { plaza.setNight(on); api.onNight && api.onNight(on); };

  function setTier(key) {
    tier = GFX[key] || GFX.mid;
    // dọn sạch rồi dựng lại theo mức mới
    for (const [, o] of meshes) scene.remove(o.mesh);
    meshes.clear();
    grass.setTier(tier); flora.setTier(tier);
    if (water) { scene.remove(water); water.material.dispose(); }
    water = makeWater(tier === GFX.xlow || tier === GFX.low); scene.add(water);
    Sky.setTier(tier);
    api._last = null;
  }

  function geom(ci, cj, res) {
    const k = `${ci},${cj},${res}`;
    let g = geoCache.get(k);
    if (g) { geoCache.delete(k); geoCache.set(k, g); return g; }
    g = buildChunkGeometry(ci, cj, res);
    geoCache.set(k, g);
    if (geoCache.size > 140) { const [k0, g0] = geoCache.entries().next().value; if (![...meshes.values()].some(o => o.mesh.geometry === g0)) g0.dispose(); geoCache.delete(k0); }
    return g;
  }
  /** Danh sách mảnh cần có quanh (px, pz): [{ ux, uz, d, res, lod }] gần trước */
  function wanted(px, pz) {
    const ux0 = Math.floor((px + HALF) / CHUNK), uz0 = Math.floor((pz + HALF) / CHUNK);
    const fx = (px + HALF) / CHUNK, fz = (pz + HALF) / CHUNK;
    const V = tier.view, out = [];
    for (let dj = -V - 1; dj <= V + 1; dj++) for (let di = -V - 1; di <= V + 1; di++) {
      const ux = ux0 + di, uz = uz0 + dj;
      // khoảng cách từ người chơi tới HÌNH VUÔNG của mảnh (đơn vị mảnh)
      const dx = Math.max(ux - fx, 0, fx - (ux + 1)), dz = Math.max(uz - fz, 0, fz - (uz + 1));
      const d = Math.hypot(dx, dz);
      if (d > V) continue;
      const g = tier.ground;
      const res = d <= tier.near * 0.6 ? g : d <= 1.6 ? Math.min(8, g * 2) : Math.min(8, g * 4);
      const lod = d <= tier.near ? 'near' : 'far';
      out.push({ ux, uz, d, res, lod });
    }
    return out.sort((a, b) => a.d - b.d);
  }
  function placeChunk(w) {
    const k = `${w.ux},${w.uz}`, ci = modN(w.ux), cj = modN(w.uz);
    const ox = (w.ux - ci) * CHUNK, oz = (w.uz - cj) * CHUNK;          // canon → bản sao gần người chơi
    let o = meshes.get(k);
    if (!o || o.res !== w.res) {
      const g = geom(ci, cj, w.res);
      if (!o) {
        const m = new THREE.Mesh(g, groundMaterial(tier === GFX.xlow || tier === GFX.low));
        m.position.set(ci * CHUNK - HALF + ox, 0, cj * CHUNK - HALF + oz);
        m.receiveShadow = tier.shadow > 0;
        m.matrixAutoUpdate = false; m.updateMatrix();
        scene.add(m);
        o = { mesh: m, res: w.res, ci, cj };
        meshes.set(k, o);
      } else { o.mesh.geometry = g; o.res = w.res; }
    }
    flora.place(k, ci, cj, ox, oz, w.lod);
  }
  function removeChunk(k) {
    const o = meshes.get(k); if (!o) return;
    scene.remove(o.mesh); meshes.delete(k);
    flora.unplace(k);
  }

  const api = {
    layout, zones: layout.zones, gates: layout.gates, plaza: { ...PLAZA }, plazaSpots: plaza.spots, cityHomes: plaza.homes,
    waterY: WATER_Y, biome: { hemiGround: '#5a7a3a' },
    sky: Sky, weather: WorldWeather, landmarks: marks,
    onNight: null,
    heightAt: (x, z) => terrainH(x, z),
    /** Đi được: không nước, không quá dốc, không đụng cây/đá/nhà */
    isWalkable(x, z) {
      if (!groundWalkable(x, z)) return false;
      if (blockedAt(x, z)) return false;
      if (marks.blocked(x, z)) return false;
      const cx = wrap(x), cz = wrap(z);
      if (Math.abs(cx) < PLAZA.r + 6 && Math.abs(cz) < PLAZA.r + 6) for (const o of plaza.obstacles) if ((o.x - cx) ** 2 + (o.z - cz) ** 2 < o.r * o.r) return false;
      return true;
    },
    /** Khu đang đứng (bản ghi khu / hoang dã / quảng trường) */
    zoneAt(x, z) {
      const b = biomeIndexAt(x, z);
      return b < ZONES.length ? ZONES[b] : b === B_PLAZA ? PLAZA_BIOME : WILD;
    },
    /** Bản sao canon gần người chơi */
    near(x, z, px, pz) { return { x: nearX(x, px), z: nearX(z, pz) }; },
    setTier,
    setQuality(key) { setTier(key); },
    /** Dựng hết các mảnh quanh 1 điểm ngay lập tức (lúc vào game / dịch chuyển) */
    async warm(px, pz) {
      const list = wanted(px, pz);
      for (let i = 0; i < list.length; i++) {
        placeChunk(list[i]);
        onProgress && onProgress((i + 1) / list.length);
        if (i % 3 === 2) await new Promise(r => setTimeout(r, 0));
      }
      api._last = null;
      grass._dirty = true;
      for (let i = 0; i < 40; i++) grass.update(0, px, pz);
    },
    update(dt, px, pz) {
      Sky.update(dt);
      WorldWeather.update(dt, api.zoneAt(px, pz).key);
      plaza.update(Core.time, px, pz, nearX);
      marks.update(Core.time, px, pz, Sky.night);
      grass.update(dt, px, pz);
      flora.update(dt);
      if (water) {
        water.position.set(px, WATER_Y, pz);
        if (water.material.uniforms) {
          const u = water.material.uniforms; u.uTime.value += dt;
          u.uSun.value.copy(Sky.sunDir);
          if (Sky.params) u.uSky.value.copy(Sky.params.hor);
        }
      }
      // mảnh: tính lại danh sách khi đổi mảnh; mỗi khung dựng tối đa ~6 ms
      const ux = Math.floor((px + HALF) / CHUNK * 2), uz = Math.floor((pz + HALF) / CHUNK * 2);
      const key = `${ux},${uz}`;
      if (api._last !== key) {
        api._last = key;
        api._want = wanted(px, pz);
        const keep = new Set(api._want.map(w => `${w.ux},${w.uz}`));
        for (const k of [...meshes.keys()]) if (!keep.has(k)) removeChunk(k);
        api._queue = api._want.filter(w => { const o = meshes.get(`${w.ux},${w.uz}`); return !o || o.res !== w.res || flora.placed.get(`${w.ux},${w.uz}`) !== w.lod; });
      }
      // trước khi dựng 1 mảnh cần trường của nó + 8 mảnh quanh (để viền khớp) → dựng dần trường trước
      const t0 = performance.now(), dl = t0 + 5;
      while (api._queue && api._queue.length && performance.now() < dl) {
        const w = api._queue[0];
        let ready = true;
        for (let dj = -1; dj <= 1 && ready; dj++) for (let di = -1; di <= 1 && ready; di++) if (!stepField(w.ux + di, w.uz + dj, dl)) ready = false;
        if (!ready) break;
        placeChunk(api._queue.shift());
      }
      // bục Trùm ở gần
      for (const Z of layout.zones) for (const s of Z.spots) {
        if (!s.isBoss) continue;
        const nx = nearX(s.x, px), nz = nearX(s.z, pz), d = Math.hypot(nx - px, nz - pz);
        let b = bosses.get(s);
        if (d < 110 && !b) { b = bossPlatform(); scene.add(b); bosses.set(s, b); }
        if (b) {
          if (d > 140) { scene.remove(b); bosses.delete(s); continue; }
          b.position.set(nx, terrainH(nx, nz), nz);
          b.userData.anim(Core.time);
        }
      }
    },
    /** Ô ngẫu nhiên đi được quanh (px, pz), cách xa bài & quảng trường — cho Pokémon hoang dã */
    randomSpot(avoid = [], px = 0, pz = 0, rMin = 16, rMax = 70) {
      for (let t = 0; t < 120; t++) {
        const a = Math.random() * Math.PI * 2, r = rMin + Math.random() * (rMax - rMin);
        const x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r;
        if (!api.isWalkable(x, z)) continue;
        if (Math.hypot(wrap(x), wrap(z)) < PLAZA.r + 8) continue;
        if (layout.clearDist(x, z) < 4) continue;
        if (avoid.some(o => Math.hypot(o.x - x, o.z - z) < 5)) continue;
        return new THREE.Vector3(x, 0, z);
      }
      return null;
    },
    /** Tạm dọn cỏ/cây trong các vòng tròn (khi đánh nhau); [] để trả lại */
    clearAreas(circles) { grass.clearAreas(circles); flora.clearAreas(circles); },
    /** Cây/bụi nằm giữa camera và người chơi thì tạm ẩn cho khỏi che (gọi mỗi khung hình ngoài trận) */
    camCut(px, pz, cam, on = true) {
      if (!on) { flora.setCamCut([]); return; }
      const dx = cam.x - px, dz = cam.z - pz, L = Math.hypot(dx, dz);
      if (L < 2) { flora.setCamCut([]); return; }
      const ux = dx / L, uz = dz / L, out = [];
      for (const [d, r] of [[3.5, 2.6], [8, 3.2], [13.5, 3.8]]) if (d < L - 1) out.push({ x: px + ux * d, z: pz + uz * d, r });
      flora.setCamCut(out);
    },
    setNight(on) { plaza.setNight(on); },
    get night() { return Sky.night; },
    stats() { return { chunks: meshes.size, grass: grass.mesh ? grass.mesh.count : 0, queue: api._queue ? api._queue.length : 0 }; },
    dispose() {
      for (const k of [...meshes.keys()]) removeChunk(k);
      grass.dispose(); flora.dispose();
    },
  };
  setTier(tierKey);
  return api;
}

/**
 * Ảnh toàn cảnh thế giới (cho bản đồ nhỏ / bản đồ lớn): mỗi điểm ảnh = màu khu + bóng đồi + nước + đường.
 * Tính dần từng hàng để không làm đơ máy. Trả về canvas (cập nhật dần).
 */
export function buildOverview(layout, size = 240, onDone) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const g = cv.getContext('2d');
  const img = g.createImageData(size, size);
  const k = WORLD / size;
  const cols = [...ZONES.map(z => new THREE.Color(z.mini)), new THREE.Color(WILD.mini), new THREE.Color(PLAZA_BIOME.mini)];
  const c = new THREE.Color(), water = new THREE.Color('#3f9fd6');
  let row = 0;
  const step = () => {
    const t0 = performance.now();
    while (row < size && performance.now() - t0 < 12) {
      for (let x = 0; x < size; x++) {
        const wx = x * k - HALF + k / 2, wz = row * k - HALF + k / 2;
        const b = biomeIndexAt(wx, wz);
        const h = roughHeight(wx, wz);
        c.copy(cols[b]).multiplyScalar(0.72 + Math.min(0.4, Math.max(-0.25, h * 0.035)));
        if (h < WATER_Y) c.copy(water);
        const o = (row * size + x) * 4;
        img.data[o] = c.r * 255; img.data[o + 1] = c.g * 255; img.data[o + 2] = c.b * 255; img.data[o + 3] = 255;
      }
      row++;
    }
    g.putImageData(img, 0, 0);
    if (row < size) setTimeout(step, 16);
    else {
      // đường
      const M = v => (v + HALF) / k;
      for (const L of layout.lines) {
        g.strokeStyle = L.kind === 'lesson' ? 'rgba(255,240,200,.85)' : 'rgba(255,255,255,.9)';
        g.lineWidth = L.kind === 'road' ? 2 : 1.4; g.lineJoin = 'round';
        g.beginPath(); L.pts.forEach((p, i) => (i ? g.lineTo(M(p.x), M(p.z)) : g.moveTo(M(p.x), M(p.z)))); g.stroke();
      }
      onDone && onDone(cv);
    }
  };
  step();
  return cv;
}
