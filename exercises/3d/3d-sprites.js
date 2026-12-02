/**
 * 3d-sprites.js — Pokémon dạng "billboard" (ảnh GIF Showdown đặt trong không gian 3D).
 *  - GIF được tải + tách trong Web Worker (3d-gif-worker.js), không làm khựng màn chơi.
 *  - Kết quả lưu vào IndexedDB (ảnh PNG của sprite sheet) → lần sau mở gần như tức thì.
 *  - Hàng đợi có ưu tiên: con ở gần được tách trước.
 *  - Ảnh mặt trước quay sang TRÁI, ảnh sau lưng quay sang PHẢI (quy ước Showdown).
 */
import { THREE, Core, camGroundAxes } from './3d-core.js';
import { species } from './3d-data-species.js';

const BASE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';
export const SPR = {
  front: id => `${BASE}/other/showdown/${id}.gif`,
  back:  id => `${BASE}/other/showdown/back/${id}.gif`,
  art:   id => `${BASE}/other/official-artwork/${id}.png`,
  backPng: id => `${BASE}/back/${id}.png`,          // ảnh sau lưng tĩnh (dự phòng)
  png:   id => `${BASE}/${id}.png`,               // ảnh pixel tĩnh 96px (dự phòng, cùng phong cách GIF)
};
export const PX = 0.022;           // 1 pixel GIF = 0.022 đơn vị thế giới
// Thu hẹp chênh lệch kích thước giữa các loài (chiều cao thân, đơn vị thế giới; trainer ≈ 1.9)
export const MIN_BODY_H = 1.15, MAX_BODY_H = 2.6;
/** Chiều cao hiển thị theo CHIỀU CAO THẬT (chốt 01/12): nén căn bậc hai, trần 3,2 m.
 *  0,3 m → 0,6 · 1 m → 1,1 · 2 m → 1,55 · 5 m → 2,45 · ≥ 8,5 m → 3,2 */
export const SIZE_MIN = 0.5, SIZE_MAX = 6;
export function displayHeight(id) {
  const sp = species(id);
  if (!sp || !sp.m) return null;
  // 01/12 tối: con ≤ 2 m to ×1,5 chiều cao thật (Charizard 1,7 m → 2,55 m ≈ gấp đôi người chơi 1,25 m);
  //            con > 2 m chỉ cao thêm từ từ, trần 6 m
  const m = sp.m;
  return m <= 2 ? Math.max(SIZE_MIN, 1.5 * m) : Math.min(SIZE_MAX, 3 + (m - 2) * 0.4);
}
const MAX_ATLAS = 2048;
const CACHE_VER = 'v1';

export const SpriteStats = { ok: 0, err: 0, decodeMs: 0, fromCache: 0 };

// ───────────────────────── IndexedDB (cache sprite sheet) ─────────────────────────
let _dbP = null;
function db() {
  if (_dbP) return _dbP;
  _dbP = new Promise((resolve) => {
    try {
      const req = indexedDB.open('t3d-sprites', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('atlas');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch (e) { resolve(null); }
  });
  return _dbP;
}
async function idbGet(key) {
  const d = await db(); if (!d) return null;
  return new Promise((resolve) => {
    try {
      const r = d.transaction('atlas', 'readonly').objectStore('atlas').get(key);
      r.onsuccess = () => resolve(r.result || null);
      r.onerror = () => resolve(null);
    } catch (e) { resolve(null); }
  });
}
async function idbPut(key, val) {
  const d = await db(); if (!d) return;
  try { d.transaction('atlas', 'readwrite').objectStore('atlas').put(val, key); } catch (e) { /* hết dung lượng: bỏ qua */ }
}

// ───────────────────────── Worker pool + hàng đợi ưu tiên ─────────────────────────
const workers = [];
let workerBroken = false;
function getWorkers() {
  if (workers.length || workerBroken) return workers;
  const n = Math.min(2, Math.max(1, (navigator.hardwareConcurrency || 2) - 1));
  try {
    for (let i = 0; i < n; i++) {
      const w = new Worker(new URL('./3d-gif-worker.js', import.meta.url), { type: 'module' });
      w.busy = false; w.jobs = new Map();
      w.onmessage = (e) => { const job = w.jobs.get(e.data.url); w.jobs.delete(e.data.url); w.busy = false; job && job(e.data); pump(); };
      w.onerror = () => { workerBroken = true; };
      workers.push(w);
    }
  } catch (e) { workerBroken = true; }
  return workers;
}
let _fallbackDecode = null;
async function decodeOnMain(url) {
  if (!_fallbackDecode) _fallbackDecode = (await import('./3d-gif-decode.js')).decodeGif;
  let last;
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url, { mode: 'cors' });
      if (res.status === 404) throw Object.assign(new Error('HTTP 404'), { fatal: true });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return _fallbackDecode(await res.arrayBuffer(), MAX_ATLAS);
    } catch (e) { last = e; if (e.fatal) break; await new Promise(r => setTimeout(r, 500 + i * 1200)); }
  }
  throw last;
}

const queue = [];      // { url, pri, resolve }
let mainBusy = 0;
function pump() {
  queue.sort((a, b) => a.pri - b.pri);
  const ws = getWorkers();
  if (!workerBroken && ws.length) {
    for (const w of ws) {
      if (w.busy || !queue.length) continue;
      const job = queue.shift();
      w.busy = true;
      w.jobs.set(job.url, job.resolve);
      w.postMessage({ url: job.url, maxAtlas: MAX_ATLAS });
    }
  } else {
    while (mainBusy < 2 && queue.length) {
      const job = queue.shift(); mainBusy++;
      decodeOnMain(job.url)
        .then(d => { d.ok = true; d.url = job.url; job.resolve(d); })
        .catch(err => job.resolve({ ok: false, url: job.url, error: String(err.message || err) }))
        .finally(() => { mainBusy--; pump(); });
    }
  }
}
function decodeQueued(url, pri) {
  return new Promise((resolve) => { queue.push({ url, pri, resolve }); pump(); });
}

/** Cột nào cao tới đâu (khung đầu tiên): top[x] = hàng trên cùng có điểm ảnh đục, -1 = cột trống. Tính 1 lần / ảnh. */
function topProfile(a) {
  if (a._top !== undefined) return a._top;
  a._top = null;
  try {
    const img = a.tex && a.tex.image; if (!img || !img.width) return null;
    const fw = img.width / (a.cols || 1), fh = img.height / (a.rows || 1);
    const w = Math.max(1, Math.round(fw)), h = Math.max(1, Math.round(fh));
    let g = img.getContext && img.getContext('2d', { willReadFrequently: true });
    if (!g) { const c = document.createElement('canvas'); c.width = w; c.height = h; g = c.getContext('2d'); g.drawImage(img, 0, 0); }
    const d = g.getImageData(0, 0, w, h).data, top = new Int16Array(a.W).fill(-1);
    for (let x = 0; x < a.W; x++) {
      const ix = Math.min(w - 1, Math.floor((x + 0.5) * w / a.W));
      for (let y = 0; y < h; y++) if (d[(y * w + ix) * 4 + 3] > 127) { top[x] = Math.floor(y * a.H / h); break; }
    }
    a._top = top;
  } catch (e) { a._top = null; }
  return a._top;
}

/** Scale2x (EPX): mỗi điểm ảnh → 4 điểm, bo các góc bậc thang theo 4 điểm kề (giữ nguyên màu, không nhoè) */
function scale2x(src, w, h) {
  const out = new Uint32Array(w * h * 4), W2 = w * 2;
  for (let y = 0; y < h; y++) {
    const r = y * w, up = (y > 0 ? y - 1 : y) * w, dn = (y < h - 1 ? y + 1 : y) * w;
    for (let x = 0; x < w; x++) {
      const E = src[r + x], B = src[up + x], H = src[dn + x], D = src[r + (x > 0 ? x - 1 : x)], F = src[r + (x < w - 1 ? x + 1 : x)];
      let e0 = E, e1 = E, e2 = E, e3 = E;
      if (B !== H && D !== F) { if (D === B) e0 = D; if (B === F) e1 = F; if (D === H) e2 = D; if (H === F) e3 = F; }
      const o = y * 2 * W2 + x * 2;
      out[o] = e0; out[o + 1] = e1; out[o + W2] = e2; out[o + W2 + 1] = e3;
    }
  }
  return out;
}
/** Làm mịn 1 atlas: ×4 nếu ảnh nhỏ (≤ 1/4 giới hạn), ×2 nếu vừa, quá to thì thôi. Kết quả lưu ở a._sharp */
function makeSharp(a) {
  a._sharp = null;
  try {
    const img = a.tex && a.tex.image; if (!img || !img.width) return;
    const max = Math.min(4096, (Core.renderer && Core.renderer.capabilities.maxTextureSize) || 4096);
    let w = img.width, h = img.height;
    const times = w * 4 <= max && h * 4 <= max && w * h <= 512 * 512 ? 2 : w * 2 <= max && h * 2 <= max ? 1 : 0;
    if (!times) return;
    const c0 = document.createElement('canvas'); c0.width = w; c0.height = h;
    const g0 = c0.getContext('2d'); g0.drawImage(img, 0, 0);
    let px = new Uint32Array(g0.getImageData(0, 0, w, h).data.buffer);
    for (let i = 0; i < times; i++) { px = scale2x(px, w, h); w *= 2; h *= 2; }
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(px.buffer), w, h), 0, 0);
    const t = makeTexture(cv); t.magFilter = THREE.LinearFilter;          // phần phóng tiếp trên GPU: mịn, không vỡ ô
    a._sharp = t;
  } catch (e) { a._sharp = null; }
}

// ───────────────────────── Atlas ─────────────────────────
const atlasCache = new Map();

function makeTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

/** Tải atlas cho 1 URL GIF. pri nhỏ = ưu tiên cao. */
export function loadAtlas(url, pri = 100) {
  if (atlasCache.has(url)) return atlasCache.get(url);
  const p = (async () => {
    const key = CACHE_VER + '|' + url;
    // 1) Cache IndexedDB
    const hit = await idbGet(key);
    if (hit && hit.blob) {
      try {
        const bmp = await createImageBitmap(hit.blob);
        const cv = document.createElement('canvas');
        cv.width = bmp.width; cv.height = bmp.height;
        cv.getContext('2d').drawImage(bmp, 0, 0);
        bmp.close && bmp.close();
        SpriteStats.ok++; SpriteStats.fromCache++;
        return { ...hit.meta, tex: makeTexture(cv) };
      } catch (e) { /* cache hỏng → tách lại */ }
    }
    // 2) Tách trong worker
    const t0 = performance.now();
    const d = await decodeQueued(url, pri);
    if (!d.ok) throw new Error(d.error || 'decode fail');
    const cv = document.createElement('canvas');
    cv.width = d.aw; cv.height = d.ah;
    cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(d.rgba), d.aw, d.ah), 0, 0);
    const meta = { W: d.W, H: d.H, cols: d.cols, rows: d.rows, n: d.n, delays: d.delays, bbox: d.bbox, frames: d.frames, step: d.step };
    SpriteStats.ok++; SpriteStats.decodeMs += performance.now() - t0;
    // lưu cache lúc rảnh
    const save = () => cv.toBlob(blob => { if (blob) idbPut(key, { meta, blob }); }, 'image/png');
    try {
      if (window.requestIdleCallback) window.requestIdleCallback(save, { timeout: 3000 });
      else setTimeout(save, 600);
    } catch (e) { /* lưu cache không được thì thôi, không ảnh hưởng hiển thị */ }
    return { ...meta, tex: makeTexture(cv) };
  })();
  p.catch(() => { SpriteStats.err++; });
  atlasCache.set(url, p);
  return p;
}

/**
 * Ảnh tĩnh dự phòng. Đo khung bao phần thân (bỏ nền trong suốt) để neo chân + tính cỡ đúng.
 * Ảnh tranh to (official-artwork) được thu nhỏ để thân cao ~56px — ngang cỡ GIF.
 */
function loadStatic(url) {
  if (atlasCache.has(url)) return atlasCache.get(url);
  const p = new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        // đo khung bao ở cỡ gốc
        const c0 = document.createElement('canvas'); c0.width = img.width; c0.height = img.height;
        const g0 = c0.getContext('2d', { willReadFrequently: true }); g0.drawImage(img, 0, 0);
        const d = g0.getImageData(0, 0, img.width, img.height).data;
        let minX = img.width, minY = img.height, maxX = -1, maxY = -1;
        for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
          if (d[(y * img.width + x) * 4 + 3] > 40) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
        }
        if (maxY < 0) { minX = 0; minY = 0; maxX = img.width - 1; maxY = img.height - 1; }
        const bodyH = maxY - minY + 1;
        const k = img.width > 160 ? 56 / bodyH : 1;          // ảnh tranh to → quy về ~56px thân
        const W = Math.max(1, Math.round(img.width * k)), H = Math.max(1, Math.round(img.height * k));
        const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        const g = cv.getContext('2d'); g.imageSmoothingEnabled = k < 1; g.drawImage(img, 0, 0, W, H);
        resolve({ tex: makeTexture(cv), cols: 1, rows: 1, n: 1, delays: [1000], W, H, isStatic: true,
          bbox: { minX: minX * k, minY: minY * k, maxX: maxX * k, maxY: maxY * k } });
      } catch (e) { reject(e); }
    };
    img.onerror = () => reject(new Error('img ' + url));
    img.src = url;
  });
  atlasCache.set(url, p);
  return p;
}

// ───────────────────────── Bóng đổ dùng chung ─────────────────────────
const shadowTex = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  gr.addColorStop(0, 'rgba(0,0,0,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
})();
export const shadowGeo = new THREE.PlaneGeometry(1, 1);
export const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });

export const allSprites = [];

// ───────────────────────── Pokémon billboard ─────────────────────────
export class PkmSprite {
  constructor(id, { scale = 1 } = {}) {
    this.id = id;
    this.baseScale = scale;
    this.group = new THREE.Group();          // vị trí logic trên mặt đất
    this.body = new THREE.Group();           // dịch chuyển phụ (nhảy, lùi, rung)
    this.group.add(this.body);
    this.mat = new THREE.SpriteMaterial({ color: '#ffffff', alphaTest: 0.5, transparent: false });
    this.sprite = new THREE.Sprite(this.mat);
    this.sprite.visible = false;
    this.body.add(this.sprite);
    this.shadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.02;
    this.group.add(this.shadow);
    this.front = null; this.back = null;
    this.view = 'front'; this.flip = false;
    this.frame = 0; this.t = 0; this.animSpeed = 1;
    this.height = 1; this.width = 1;
    this.squash = new THREE.Vector2(1, 1);
    this._flash = null;
    this.bob = Math.random() * 6;
    this.ready = false;
    this.hover = 0; this.hoverT = 0; this.noHover = false;
    allSprites.push(this);
  }

  async load(pri = 100) {
    // GIF động → ảnh pixel tĩnh (cùng phong cách, cùng cỡ) → tranh official-artwork (đã quy cỡ)
    const tries = [() => loadAtlas(SPR.front(this.id), pri), () => loadStatic(SPR.png(this.id)), () => loadStatic(SPR.art(this.id))];
    for (const t of tries) {
      try { this.front = await t(); break; } catch (e) { /* thử nguồn kế tiếp */ }
    }
    if (!this.front) { console.warn('[3D] Không tải được ảnh #' + this.id); return false; }
    // hệ số cỡ tính 1 lần từ ảnh mặt trước → đổi trước/sau lưng không bị to nhỏ
    const nat = (this.front.bbox.maxY - this.front.bbox.minY + 1) * PX;
    const real = displayHeight(this.id);
    this.sizeK = (real || THREE.MathUtils.clamp(nat, MIN_BODY_H, MAX_BODY_H)) / nat;
    // 2,5D (01/12): con biết bay lơ lửng + vỗ cánh, hệ Ma bay là là — bóng vẫn ở dưới đất
    const sp = species(this.id);
    this.hover = sp ? (sp.types.includes('flying') ? 0.5 : sp.types.includes('ghost') ? 0.3 : 0) : 0;
    this.flaps = !!sp && sp.types.includes('flying');
    this.hoverT = Math.random() * 6;
    this.applyAtlas();
    this.sprite.visible = true;
    this.ready = true;
    if (this._sharpAfterLoad) { const f = this._sharpAfterLoad; this._sharpAfterLoad = null; setTimeout(f, 60); }
    return true;
  }

  /** Tải ảnh sau lưng (GIF → PNG tĩnh → bất đắc dĩ mới dùng ảnh trước). pri nhỏ = ưu tiên cao */
  ensureBack(pri = 50) {
    if (this._backP) return this._backP;
    this._backP = (async () => {
      try { this.back = await loadAtlas(SPR.back(this.id), pri); }
      catch (e) {
        try { this.back = await loadStatic(SPR.backPng(this.id)); }
        catch (e2) { this.back = this.front; }
      }
      if (this.view === 'back') this.applyAtlas();
      return this.back;
    })();
    return this._backP;
  }

  cur() { return (this.view === 'back' && this.back) ? this.back : this.front; }

  /** 02/12: LÀM NÉT (chỉ con đi cùng) — phóng ảnh pixel bằng thuật toán Scale2x (giữ nét, bo mịn bậc thang),
   *  làm 1 lần / ảnh lúc rảnh, rồi đổi sang ảnh mịn. Con hoang dã / trong trận của người khác giữ ảnh gốc (đỡ tốn bộ nhớ). */
  setSharp(on) {
    this.sharp = !!on; this._sharpReq = true;
    if (!on) { this.applyAtlas(); return; }
    const go = () => {
      for (const a of [this.front, this.back]) if (a && a._sharp === undefined) makeSharp(a);
      this.applyAtlas();
    };
    if (this.ready) setTimeout(go, 60); else this._sharpAfterLoad = go;
    if (this._backP) this._backP.then(() => setTimeout(go, 60));
  }

  applyAtlas() {
    const a = this.cur(); if (!a) return;
    if (!this._maps) this._maps = new Map();
    const src = (this.sharp && a._sharp) || a.tex;        // con đi cùng: dùng ảnh đã làm mịn nếu có
    let map = this._maps.get(src);
    if (!map) { map = src.clone(); map.needsUpdate = true; this._maps.set(src, map); }
    if (this.mat.map !== map) {
      this.mat.map = map; this.mat.needsUpdate = true;
      this.frame = 0; this.t = 0;
    }
    this.sprite.center.set(0.5, (a.H - 1 - a.bbox.maxY) / a.H);    // neo chân xuống đất
    const K = this.baseScale * (this.sizeK || 1);
    this.height = (a.bbox.maxY - a.bbox.minY + 1) * PX * K;
    this.width = Math.max(0.5, (a.bbox.maxX - a.bbox.minX + 1) * PX * K);
    this.shadow.scale.set(this.width * 1.1, this.width * 0.55, 1);
    this.applyScale();
    this.setFrameUV();
  }

  applyScale() {
    const a = this.cur(); if (!a) return;
    let breathe = 1;
    if (a.isStatic) breathe = 1 + Math.sin(this.bob) * 0.03;
    const K = this.baseScale * (this.sizeK || 1);
    const flap = this.flaps && !this.noHover ? 1 + Math.sin(this.hoverT * 5) * 0.045 : 1;
    this.sprite.scale.set(a.W * PX * K * this.squash.x * flap, a.H * PX * K * this.squash.y * breathe / Math.sqrt(flap), 1);
  }

  /** Đường lưng thật của ảnh đang hiện (02/12): [[dx, y], …] theo từng cột phần thân, trái → phải TRÊN MÀN HÌNH.
   *  dx = lệch ngang (m) so với tâm Pokémon theo trục phải của camera; y = độ cao (m, tính từ chân) của điểm cao nhất ở cột đó.
   *  Dùng để đặt người cưỡi ngồi đúng lên lưng + 2 tay chạm lưng, với mọi hình dáng Pokémon. */
  profile() {
    const a = this.cur(); if (!a) return null;
    const top = topProfile(a); if (!top) return null;
    const K = this.baseScale * (this.sizeK || 1), sx = this.sprite.scale.x / a.W, sy = PX * K * this.squash.y;
    const out = [];
    for (let x = Math.floor(a.bbox.minX); x <= Math.ceil(a.bbox.maxX) && x < a.W; x++) {
      const t = top[x];                                    // cột trong ảnh gốc
      const scr = this.flip ? a.W - 1 - x : x;            // cột trên màn hình
      out.push([((scr + 0.5) - a.W / 2) * Math.abs(sx), t < 0 ? 0 : (a.bbox.maxY - t + 1) * sy]);
    }
    out.sort((p, q) => p[0] - q[0]);
    return out;
  }

  /** 'front' | 'back', flip = lật ngang */
  setView(view, flip) {
    if (view === 'back') this.ensureBack();
    if (view === this.view && flip === this.flip) return;
    this.view = view; this.flip = flip;
    this.applyAtlas();
  }

  /** Chọn ảnh trước/sau + lật theo hướng di chuyển so với camera */
  faceByVelocity(vx, vz) {
    if (Math.abs(vx) + Math.abs(vz) < 1e-5) return;
    const { fwd, right } = camGroundAxes();
    const away = vx * fwd.x + vz * fwd.z;
    const side = vx * right.x + vz * right.z;
    if (away > 0.35 * Math.hypot(vx, vz)) this.setView('back', side < 0);
    else this.setView('front', side > 0);
  }
  /** Quay mặt về 1 điểm (dùng trong trận) */
  faceToward(x, z) { this.faceByVelocity(x - this.group.position.x, z - this.group.position.z); }

  setFrameUV() {
    const a = this.cur(); const m = this.mat.map; if (!a || !m) return;
    const c = this.frame % a.cols, r = Math.floor(this.frame / a.cols);
    const fw = 1 / a.cols, fh = 1 / a.rows;
    m.repeat.set(this.flip ? -fw : fw, fh);
    m.offset.set(this.flip ? (c + 1) * fw : c * fw, 1 - (r + 1) * fh);
  }

  /** Nháy màu: 'white' (trúng đòn), 'hurt' (đỏ), 'glow' (sáng nhẹ) */
  flash(kind = 'white', dur = 0.14) {
    const col = Array.isArray(kind) ? kind : kind === 'white' ? [4, 4, 4] : kind === 'hurt' ? [2.2, 0.55, 0.55] : [1.6, 1.6, 1.3];
    this._flash = { col, t: 0, dur };
  }
  setOpacity(o) {
    this.mat.transparent = o < 1 || !!this.keepTransparent;
    this.mat.opacity = o;
    this.mat.alphaTest = o < 1 ? 0.05 : 0.5;
    this.mat.needsUpdate = true;
    this.shadow.visible = o > 0.2;
  }

  /** Bóng mờ hiện ra khi Pokémon bị cây/đá che (chỉ vẽ phần bị che) */
  enableXray(color = '#ffe08a') {
    if (this.xray) return;
    this.xray = new THREE.Sprite(new THREE.SpriteMaterial({ color, transparent: true, opacity: 0.5, alphaTest: 0.5,
      depthWrite: false, depthFunc: THREE.GreaterDepth }));
    this.xray.renderOrder = 14;
    // vẽ Pokémon SAU bóng mờ để phần không bị che hiện bình thường
    this.keepTransparent = true;
    this.mat.transparent = true; this.mat.needsUpdate = true;
    this.sprite.renderOrder = 15;
    this.xray.visible = false;
    this.body.add(this.xray);
  }

  /** Bóng mờ (tàn ảnh khi lao tới) — trả về Sprite đứng yên tại chỗ */
  makeGhost(color) {
    if (!this.mat.map) return null;                 // ảnh chưa tải xong (mạng chậm) → bỏ qua bóng mờ
    const m = this.mat.map.clone();
    m.repeat.copy(this.mat.map.repeat); m.offset.copy(this.mat.map.offset);
    const mat = new THREE.SpriteMaterial({ map: m, color, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending });
    const s = new THREE.Sprite(mat);
    s.center.copy(this.sprite.center);
    s.scale.copy(this.sprite.scale);
    this.sprite.getWorldPosition(s.position);
    return s;
  }

  update(dt, visible = true) {
    const a = this.cur(); if (!a || !this.sprite.visible) return;
    // nháy màu
    if (this._flash) {
      const f = this._flash; f.t += dt;
      const k = Math.max(0, 1 - f.t / f.dur);
      this.mat.color.setRGB(1 + (f.col[0] - 1) * k, 1 + (f.col[1] - 1) * k, 1 + (f.col[2] - 1) * k);
      if (f.t >= f.dur) { this._flash = null; this.mat.color.setRGB(1, 1, 1); }
    }
    // nén/giãn hồi về 1
    this.squash.x += (1 - this.squash.x) * Math.min(1, dt * 10);
    this.squash.y += (1 - this.squash.y) * Math.min(1, dt * 10);
    if (a.isStatic) this.bob += dt * 3;
    // lơ lửng (con bay / hệ Ma); khi được cưỡi / ôm thì thôi (noHover)
    this.hoverT += dt * 2.4;
    const hv = this.hover && !this.noHover ? this.hover + Math.sin(this.hoverT) * 0.1 : 0;
    this.sprite.position.y += (hv - this.sprite.position.y) * Math.min(1, dt * 6);
    if (this.hover) { const k = 1 - this.sprite.position.y * 0.35; this.shadow.scale.set(this.width * 1.1 * k, this.width * 0.55 * k, 1); }
    this.applyScale();
    if (this.xray) {
      const x = this.xray;
      if (x.material.map !== this.mat.map) { x.material.map = this.mat.map; x.material.needsUpdate = true; }
      x.center.copy(this.sprite.center); x.scale.copy(this.sprite.scale); x.material.rotation = this.mat.rotation;
      x.visible = this.sprite.visible && this.mat.opacity > 0.5;
    }
    if (a.isStatic || !visible) return;
    this.t += dt * 1000 * this.animSpeed;
    let changed = false, guard = 0;
    while (this.t >= a.delays[this.frame] && guard++ < 20) {
      this.t -= a.delays[this.frame];
      this.frame = (this.frame + 1) % a.n;
      changed = true;
    }
    if (changed) this.setFrameUV();
  }

  worldTop(out = new THREE.Vector3()) {
    this.group.getWorldPosition(out);
    out.y += this.height + this.body.position.y + this.sprite.position.y;
    return out;
  }
  worldCenter(out = new THREE.Vector3()) {
    this.body.getWorldPosition(out);
    out.y += this.height * 0.5 + this.sprite.position.y;
    return out;
  }
}

/** Cập nhật animation tất cả sprite (gọi mỗi khung hình) */
export function updateSprites(dt, center, radius) {
  for (const p of allSprites) {
    if (!p.group.parent) continue;
    const vis = p.group.visible && p.group.position.distanceTo(center) < radius;
    p.update(dt, vis);
  }
}
