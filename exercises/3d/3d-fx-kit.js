/**
 * 3d-fx-kit.js — BỘ ĐỒ NGHỀ HIỆU ỨNG (bản 2) cho các chiêu.
 *
 * Mục tiêu: hiệu ứng có góc cạnh, nhiều lớp, không phẳng, không cháy trắng, mỗi lần ra chiêu mỗi khác.
 *
 *  1) HẠT CÓ HOẠ TIẾT (FX.emit): mỗi loại hạt có 1 tấm "atlas" 16 hình khác nhau vẽ bằng code + nhiễu
 *     (lưỡi lửa, cụm khói, tàn lửa, tia lửa, mảnh vỡ, giọt nước, bọt, tia điện, lá, cánh hoa, bụi, vệt cong…).
 *     Mỗi hạt chọn ngẫu nhiên 1 hình, xoay/lật/to nhỏ ngẫu nhiên, có rối (gió xoáy), đổi màu theo
 *     "độ nóng" bằng dải màu (VD lửa: vàng → cam → đỏ sẫm → khói) nên không bao giờ cháy trắng.
 *     Atlas tạo lại mỗi lần tải trang (hạt giống ngẫu nhiên) → mỗi lần chơi hình dạng cũng khác.
 *  2) CHẤT LIỆU MÉP RÁCH (FX.ribbon / FX.ring / FX.decal / FX.column / FX.crescent):
 *     khối hình có mép răng cưa, tan dần từ mép, hoa văn chảy theo thời gian.
 *     - ribbon: dải cong theo đường bất kỳ (vệt quét, tia xoắn, roi)
 *     - ring: sóng xung kích rách
 *     - decal: dấu trên mặt đất mép loang lổ (cháy xém, nứt, băng, vũng)
 *     - column: cột (lửa, nước, sáng) mép trên lởm chởm
 *     - crescent: vệt lưỡi liềm xoáy quanh 1 điểm (như lửa xoáy trong Pokémon Masters)
 *  3) ÁNH SÁNG THẬT (FX.light): 2 đèn điểm dùng chung, hắt màu hệ lên mặt đất, nhấp nháy. Máy yếu tắt.
 *  4) LÀM TỐI CẢNH (FX.dim): giảm sáng trời/đất + nhuốm màu hệ (không phủ đen lên hiệu ứng).
 *  5) PHẢN ỨNG POKÉMON: FX.aura (hào quang tụ lực bên ra chiêu), FX.status (dấu vết bám người bị trúng:
 *     cháy, băng, độc, điện, ướt…), FX.groundSpots (đốm lửa/băng… rải quanh nền).
 *  6) BẢNG TÊN CHIÊU kiểu Pokémon Masters (FX.banner): thanh ngang có biểu tượng hệ, bay ra trên đầu Pokémon.
 *
 * Máy yếu (Core.fxK < 1): tự bớt hạt; Core.fxK < 0.6: tắt đèn điểm, bớt khối.
 */
import { THREE, Core, worldToScreen, shake } from './3d-core.js';
import { tween, FXU } from './3d-skill.js';
import { Sfx } from './3d-sound.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp01 = x => Math.max(0, Math.min(1, x));
const fxK = () => Math.min(1, Core.fxK ?? 1);
export const lowFx = () => fxK() < 0.6;

// ═════════════════════════ NHIỄU (vẽ hoạ tiết) ═════════════════════════
function makeNoise(seed = Math.random() * 1e4) {
  const P = new Uint8Array(512);
  const perm = Array.from({ length: 256 }, (_, i) => i);
  let s = seed | 0 || 1;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < 512; i++) P[i] = perm[i & 255];
  const G = Array.from({ length: 256 }, () => r());
  const fade = t => t * t * (3 - 2 * t);
  const v = (x, y) => G[P[(P[x & 255] + y) & 255]];
  const n2 = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const a = v(xi, yi), b = v(xi + 1, yi), c = v(xi, yi + 1), d = v(xi + 1, yi + 1);
    const u = fade(xf), w = fade(yf);
    return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
  };
  const fbm = (x, y, o = 4) => { let t = 0, amp = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { t += n2(x * f, y * f) * amp; n += amp; amp *= 0.5; f *= 2.03; } return t / n; };
  // fbm lặp liền (tileable) trên chu kỳ per
  const tfbm = (x, y, per, o = 4) => {
    const a = fbm(x, y, o), b = fbm(x - per, y, o), c = fbm(x, y - per, o), d = fbm(x - per, y - per, o);
    const u = x / per, w = y / per;
    return a * (1 - u) * (1 - w) + b * u * (1 - w) + c * (1 - u) * w + d * u * w;
  };
  return { n2, fbm, tfbm };
}
const N = makeNoise();
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ═════════════════════════ ATLAS 4×4 (16 hình / loại) ═════════════════════════
const GRID = 4;
/**
 * Vẽ atlas bằng hàm điểm ảnh: shade(cell, x, y, P) → [heat 0..1, alpha 0..1] với x,y ∈ [-1,1] (y hướng lên).
 * P = tham số ngẫu nhiên riêng từng ô (tạo bởi params(cell)).
 */
function pixelAtlas(size, params, shade) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const g = cv.getContext('2d');
  const img = g.createImageData(size, size), d = img.data;
  const cs = size / GRID;
  for (let cell = 0; cell < GRID * GRID; cell++) {
    const P = params(cell);
    const ox = (cell % GRID) * cs, oy = Math.floor(cell / GRID) * cs;
    for (let j = 0; j < cs; j++) for (let i = 0; i < cs; i++) {
      const x = (i + 0.5) / cs * 2 - 1, y = 1 - (j + 0.5) / cs * 2;
      const [h, a] = shade(x, y, P);
      const k = ((oy + j) * size + ox + i) * 4;
      d[k] = Math.round(clamp01(h) * 255); d[k + 1] = d[k]; d[k + 2] = d[k]; d[k + 3] = Math.round(clamp01(a) * 255);
    }
  }
  g.putImageData(img, 0, 0);
  return tex(cv);
}
/** Vẽ atlas bằng canvas path (hình học sắc nét), rồi "gặm" mép bằng nhiễu */
function pathAtlas(size, draw, erode = 0.35) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const g = cv.getContext('2d');
  const cs = size / GRID;
  for (let cell = 0; cell < GRID * GRID; cell++) {
    g.save();
    g.translate((cell % GRID) * cs + cs / 2, Math.floor(cell / GRID) * cs + cs / 2);
    g.beginPath(); g.rect(-cs / 2, -cs / 2, cs, cs); g.clip();
    draw(g, cs / 2, cell);
    g.restore();
  }
  if (erode > 0) {
    const img = g.getImageData(0, 0, size, size), d = img.data;
    const sd = rnd(0, 100);
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const k = (j * size + i) * 4; if (!d[k + 3]) continue;
      const n = N.fbm(i / 9 + sd, j / 9, 3);
      const a = d[k + 3] / 255;
      d[k + 3] = Math.round(255 * a * smooth(0.0, 0.25, a - (1 - n) * erode));
    }
    g.putImageData(img, 0, 0);
  }
  return tex(cv);
}
function tex(cv) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  return t;
}

/** Các loại atlas. Mỗi hàm trả CanvasTexture (đen trắng: R = độ nóng, A = độ đục) */
const ATLAS_MAKERS = {
  // Lưỡi lửa: hình giọt nước dựng đứng, thân uốn theo nhiễu, có 1–3 ngọn liếm
  flame: () => pixelAtlas(512, c => ({ sd: rnd(0, 99), lean: rnd(-0.35, 0.35), w: rnd(0.32, 0.55), tips: (Math.random() * 3) | 0, wob: rnd(0.25, 0.5), fat: rnd(0.8, 1.3) }), (x, y, P) => {
    const t = (y + 0.85) / 1.75;                         // 0 đáy → 1 đỉnh
    if (t < 0 || t > 1.05) return [0, 0];
    const n = N.fbm(x * 2.2 + P.sd, y * 1.6 - P.sd, 4);
    const bend = P.lean * t * t + (n - 0.5) * P.wob * t;
    let width = P.w * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.05)), 0.8) * (1 - t * 0.55) * P.fat;
    if (P.tips) width *= 1 + 0.35 * Math.sin(t * Math.PI * (2 + P.tips) + P.sd) * t;
    const dx = Math.abs(x - bend) / Math.max(0.02, width);
    const edge = 1 - dx - (1 - n) * 0.55 * (0.3 + t);
    const a = smooth(0, 0.18, edge) * smooth(1.02, 0.78, t);
    const heat = clamp01((1 - dx) * 1.1 * (1 - t * 0.75) + (n - 0.5) * 0.4);
    return [heat, a];
  }),
  // Cụm khói: khối tròn mép mây, bên trong cuộn
  smoke: () => pixelAtlas(512, () => ({ sd: rnd(0, 99), sx: rnd(0.8, 1.15), sy: rnd(0.75, 1.1) }), (x, y, P) => {
    const n = N.fbm(x * 1.8 + P.sd, y * 1.8 + P.sd * 0.7, 5);
    const r = Math.hypot(x / P.sx, y / P.sy) + (n - 0.5) * 0.75;
    const a = smooth(0.92, 0.35, r) * (0.55 + 0.45 * n);
    return [clamp01(n * 1.2 - 0.1), a];
  }),
  // Tàn lửa / đốm: viên nhỏ góc cạnh, lõi sáng
  ember: () => pixelAtlas(256, () => ({ sd: rnd(0, 99), k: rnd(3, 6) }), (x, y, P) => {
    const ang = Math.atan2(y, x);
    const r = Math.hypot(x, y) / (0.55 + 0.18 * Math.sin(ang * P.k + P.sd) + 0.12 * (N.n2(ang * 2 + P.sd, P.sd) - 0.5));
    return [clamp01(1.2 - r), smooth(1, 0.7, r)];
  }),
  // Tia lửa / tia sáng: sao 4–6 cánh mảnh hoặc vệt dài (cho hạt bay theo hướng)
  spark: () => pathAtlas(256, (g, R, cell) => {
    const streak = cell < 8;
    if (streak) {
      const gr = g.createLinearGradient(0, R * 0.95, 0, -R * 0.95);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.65, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
      g.fillStyle = gr;
      const w = R * rnd(0.06, 0.13);
      g.beginPath(); g.moveTo(0, -R * 0.95); g.lineTo(w, R * 0.2); g.lineTo(0, R * 0.95); g.lineTo(-w, R * 0.2); g.closePath(); g.fill();
    } else {
      const k = 4 + (cell % 3);
      g.fillStyle = '#fff';
      g.beginPath();
      for (let i = 0; i < k * 2; i++) { const a = i / (k * 2) * Math.PI * 2 + rnd(-0.1, 0.1), r = i % 2 ? R * rnd(0.08, 0.14) : R * rnd(0.6, 0.95); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      g.closePath(); g.fill();
    }
  }, 0),
  // Mảnh vỡ góc cạnh có mặt sáng/tối (đá, băng, kim loại, pha lê)
  shard: () => pathAtlas(512, (g, R) => {
    const n = 3 + ((Math.random() * 4) | 0), pts = [];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + rnd(-0.4, 0.4), r = R * rnd(0.45, 0.92); pts.push([Math.cos(a) * r, Math.sin(a) * r * rnd(0.6, 1.3)]); }
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      const l = rnd(120, 255) | 0;
      g.fillStyle = `rgb(${l},${l},${l})`;
      g.beginPath(); g.moveTo(rnd(-R * 0.1, R * 0.1), rnd(-R * 0.1, R * 0.1)); g.lineTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.closePath(); g.fill();
    }
    g.strokeStyle = '#fff'; g.lineWidth = R * 0.04;
    g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.stroke();
  }, 0.15),
  // Giọt / tóe nước: giọt dài, vương miện tóe, chuỗi giọt
  splash: () => pathAtlas(512, (g, R, cell) => {
    g.fillStyle = '#fff';
    const kind = cell % 4;
    if (kind === 0) { g.beginPath(); g.moveTo(0, -R * 0.9); g.quadraticCurveTo(R * 0.35, R * 0.2, 0, R * 0.55); g.quadraticCurveTo(-R * 0.35, R * 0.2, 0, -R * 0.9); g.fill(); }
    else if (kind === 1) { for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.1 + 0.8 * i / 6), r = R * rnd(0.5, 0.85); g.beginPath(); g.ellipse(Math.cos(a) * r, Math.sin(a) * r, R * 0.07, R * 0.16, a + Math.PI / 2, 0, Math.PI * 2); g.fill(); } g.beginPath(); g.ellipse(0, R * 0.3, R * 0.7, R * 0.16, 0, 0, Math.PI * 2); g.fill(); }
    else if (kind === 2) { for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(rnd(-0.6, 0.6) * R, rnd(-0.6, 0.6) * R, R * rnd(0.06, 0.18), 0, Math.PI * 2); g.fill(); } }
    else { g.beginPath(); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, r = R * (i % 2 ? rnd(0.3, 0.45) : rnd(0.6, 0.9)); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); }
  }, 0.3),
  // Bong bóng: viền + đốm sáng
  bubble: () => pathAtlas(256, (g, R) => {
    const r = R * rnd(0.6, 0.85);
    const gr = g.createRadialGradient(0, 0, r * 0.6, 0, 0, r);
    gr.addColorStop(0, 'rgba(160,160,160,.25)'); gr.addColorStop(0.85, 'rgba(220,220,220,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-r * 0.35, -r * 0.4, r * 0.18, r * 0.1, -0.6, 0, Math.PI * 2); g.fill();
  }, 0),
  // Tia điện gãy khúc, có nhánh
  bolt: () => pathAtlas(512, (g, R) => {
    g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round'; g.shadowColor = '#fff'; g.shadowBlur = R * 0.12;
    const seg = (x, y, a, L, w, depth) => {
      g.lineWidth = w; g.beginPath(); g.moveTo(x, y);
      for (let i = 0; i < 6; i++) { a += rnd(-0.7, 0.7); x += Math.cos(a) * L / 6; y += Math.sin(a) * L / 6; g.lineTo(x, y); if (depth < 2 && Math.random() < 0.25) { g.stroke(); seg(x, y, a + rnd(-1, 1), L * 0.45, w * 0.6, depth + 1); g.beginPath(); g.moveTo(x, y); g.lineWidth = w; } }
      g.stroke();
    };
    seg(-R * 0.85, rnd(-0.3, 0.3) * R, rnd(-0.3, 0.3), R * 1.8, R * 0.07, 0);
  }, 0),
  // Lá cây
  leaf: () => pathAtlas(256, (g, R) => {
    const w = rnd(0.28, 0.45) * R;
    g.fillStyle = `rgb(${rnd(170, 255) | 0},${rnd(170, 255) | 0},${rnd(170, 255) | 0})`;
    g.beginPath(); g.moveTo(0, -R * 0.9); g.quadraticCurveTo(w * 2, 0, 0, R * 0.9); g.quadraticCurveTo(-w * 2, 0, 0, -R * 0.9); g.fill();
    g.strokeStyle = 'rgba(80,80,80,.7)'; g.lineWidth = R * 0.04; g.beginPath(); g.moveTo(0, -R * 0.85); g.lineTo(0, R * 0.85); g.stroke();
  }, 0.1),
  // Cánh hoa
  petal: () => pathAtlas(256, (g, R) => {
    const gr = g.createRadialGradient(0, R * 0.5, 0, 0, 0, R);
    gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#bbb');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(0, R * 0.85); g.bezierCurveTo(R * 0.8, R * 0.2, R * 0.5, -R * 0.8, 0, -R * 0.55); g.bezierCurveTo(-R * 0.5, -R * 0.8, -R * 0.8, R * 0.2, 0, R * 0.85); g.fill();
  }, 0.1),
  // Bụi đất: cục mờ lổn nhổn
  dust: () => pixelAtlas(256, () => ({ sd: rnd(0, 99) }), (x, y, P) => {
    const n = N.fbm(x * 2.6 + P.sd, y * 2.6, 4);
    const r = Math.hypot(x, y * 1.2) + (n - 0.5) * 0.9;
    return [n, smooth(0.95, 0.2, r) * 0.8];
  }),
  // Sợi khói/gió xoăn
  wisp: () => pathAtlas(512, (g, R) => {
    g.strokeStyle = '#fff'; g.lineCap = 'round';
    const turns = rnd(0.6, 1.4), sgn = Math.random() < 0.5 ? -1 : 1;
    for (let i = 0; i < 40; i++) {
      const t = i / 40, a = sgn * t * Math.PI * 2 * turns, r = R * (0.85 - t * 0.6);
      g.lineWidth = R * 0.12 * Math.sin(t * Math.PI) + 1;
      g.globalAlpha = Math.sin(t * Math.PI);
      g.beginPath(); g.arc(0, 0, r, a, a + sgn * 0.2, sgn < 0); g.stroke();
    }
  }, 0.3),
};
const ATLAS = {};
const atlas = name => ATLAS[name] || (ATLAS[name] = ATLAS_MAKERS[name]());

// ═════════════════════════ DẢI MÀU (ramp) ═════════════════════════
/** Mỗi dải: các mốc [vị trí 0..1, màu]. 0 = nguội (mép, cuối đời), 1 = nóng nhất (lõi) */
const RAMPS = {
  fire: [[0, '#2a0a04'], [0.25, '#8f1a06'], [0.5, '#e2470b'], [0.72, '#ff9a1f'], [0.9, '#ffd456'], [1, '#fff3c4']],
  fireDeep: [[0, '#1a0402'], [0.3, '#6e0e04'], [0.6, '#c92e08'], [0.85, '#ff7a14'], [1, '#ffc85a']],
  blueFire: [[0, '#06102a'], [0.35, '#1240a8'], [0.65, '#2f8cff'], [0.88, '#9fd8ff'], [1, '#effaff']],
  smoke: [[0, '#1c1816'], [0.5, '#3d3530'], [1, '#6e645c']],
  smokeLight: [[0, '#5d5752'], [0.6, '#9d958c'], [1, '#d9d2c8']],
  ash: [[0, '#1d1714'], [0.6, '#5b2a14'], [1, '#ff8a2a']],
  water: [[0, '#062a5c'], [0.4, '#0f62c4'], [0.7, '#3aa6ff'], [0.9, '#a8e2ff'], [1, '#f2fbff']],
  ice: [[0, '#0c2f52'], [0.45, '#3f9bd6'], [0.75, '#9fe4ff'], [1, '#f4fdff']],
  electric: [[0, '#3a2a00'], [0.4, '#c98a00'], [0.7, '#ffd21f'], [0.9, '#fff38a'], [1, '#ffffff']],
  grass: [[0, '#0c2a08'], [0.4, '#2f7d1f'], [0.75, '#7cd04a'], [1, '#e6ffb0']],
  poison: [[0, '#1c0626'], [0.4, '#5d1a7c'], [0.7, '#a040c8'], [1, '#e8a8ff']],
  psychic: [[0, '#2a0626'], [0.4, '#a01e7a'], [0.75, '#ff5ab8'], [1, '#ffd6f0']],
  ghost: [[0, '#08031a'], [0.4, '#3a1f70'], [0.75, '#7a4dd8'], [1, '#d9c4ff']],
  dragon: [[0, '#0a0628'], [0.4, '#3020a8'], [0.75, '#6f5cff'], [1, '#d6e6ff']],
  dark: [[0, '#050308'], [0.5, '#24162e'], [0.8, '#5a3a6e'], [1, '#a88ac0']],
  steel: [[0, '#1a1e26'], [0.5, '#6d7a8c'], [0.8, '#c9d3df'], [1, '#ffffff']],
  fairy: [[0, '#3a0a26'], [0.45, '#d04a92'], [0.8, '#ffa8d6'], [1, '#fff0fa']],
  rock: [[0, '#1e160e'], [0.5, '#6a5338'], [0.85, '#b39a74'], [1, '#e6d8bc']],
  earth: [[0, '#1a1006'], [0.5, '#5c3d1c'], [0.85, '#a77b45'], [1, '#d9b98a']],
  holy: [[0, '#3a2a06'], [0.5, '#e0a82a'], [0.85, '#ffe78a'], [1, '#fffbe8']],
  lava: [[0, '#140402'], [0.35, '#6a0f02'], [0.65, '#ff4a0a'], [0.9, '#ffb03a'], [1, '#fff0a0']],
  white: [[0, '#202020'], [0.5, '#9a9a9a'], [1, '#ffffff']],
};
const RAMP_NAMES = Object.keys(RAMPS);
let rampTex = null;
function ramps() {
  if (rampTex) return rampTex;
  const W = 256, H = RAMP_NAMES.length;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  RAMP_NAMES.forEach((n, row) => {
    const gr = g.createLinearGradient(0, 0, W, 0);
    RAMPS[n].forEach(([p, c]) => gr.addColorStop(p, c));
    g.fillStyle = gr; g.fillRect(0, row, W, 1);
  });
  rampTex = new THREE.CanvasTexture(cv);
  rampTex.colorSpace = THREE.NoColorSpace;
  rampTex.minFilter = rampTex.magFilter = THREE.LinearFilter; rampTex.generateMipmaps = false;
  rampTex.flipY = false;
  return rampTex;
}
const rampRow = name => (RAMP_NAMES.indexOf(name) + 0.5) / RAMP_NAMES.length;

// ═════════════════════════ HỆ HẠT (Points + shader) ═════════════════════════
const POOLS = new Map();
class Pool {
  constructor(atlasName, blend, cap) {
    this.cap = cap; this.next = 0; this.alive = 0;
    const f = n => new Float32Array(cap * n);
    Object.assign(this, {
      pos: f(3), vel: f(3), size: f(1), rot: f(1), frame: f(1), life: f(1), ramp: f(1), heat: f(1), alpha: f(1),
      age: f(1), max: f(1), s0: f(1), s1: f(1), spin: f(1), grav: f(1), drag: f(1), turb: f(1), orient: f(1), peak: f(1), seed: f(1), floor: f(1),
    });
    const geo = new THREE.BufferGeometry();
    const attr = (name, arr, n) => geo.setAttribute(name, new THREE.BufferAttribute(arr, n).setUsage(THREE.DynamicDrawUsage));
    attr('position', this.pos, 3); attr('aSize', this.size, 1); attr('aRot', this.rot, 1); attr('aFrame', this.frame, 1);
    attr('aLife', this.life, 1); attr('aRamp', this.ramp, 1); attr('aHeat', this.heat, 1); attr('aAlpha', this.alpha, 1);
    geo.boundingSphere = new THREE.Sphere(V(), 1e5);
    const additive = blend === 'add';
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uAtlas: { value: atlas(atlasName) }, uRamp: { value: ramps() }, uScale: { value: 300 }, uGrid: { value: GRID } },
      vertexShader: `
        attribute float aSize, aRot, aFrame, aLife, aRamp, aHeat, aAlpha;
        varying float vRot, vFrame, vLife, vRamp, vHeat, vAlpha;
        uniform float uScale;
        void main() {
          vRot = aRot; vFrame = aFrame; vLife = aLife; vRamp = aRamp; vHeat = aHeat; vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aAlpha <= 0.0 ? 0.0 : min(aSize * uScale / -mv.z, 900.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D uAtlas, uRamp; uniform float uGrid;
        varying float vRot, vFrame, vLife, vRamp, vHeat, vAlpha;
        void main() {
          vec2 p = gl_PointCoord - 0.5;
          float c = cos(vRot), s = sin(vRot);
          p = vec2(c * p.x - s * p.y, s * p.x + c * p.y) + 0.5;
          if (p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0) discard;
          float fx = mod(vFrame, uGrid), fy = floor(vFrame / uGrid);
          vec2 uv = (vec2(fx, uGrid - 1.0 - fy) + vec2(p.x, 1.0 - p.y)) / uGrid;
          vec4 t = texture2D(uAtlas, uv);
          float a = t.a * vAlpha;
          if (a < 0.004) discard;
          float heat = clamp(t.r * vHeat - vLife * 0.55, 0.0, 1.0);
          vec3 col = texture2D(uRamp, vec2(heat, vRamp)).rgb;
          gl_FragColor = vec4(col, a);
        }`,
      transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 26 : 25;
    this.geo = geo;
    Core.scene.add(this.points);
  }
  spawn() {
    const i = this.next; this.next = (this.next + 1) % this.cap;
    return i;
  }
}
const _v = V(), _w = V();
function updatePools(dt) {
  if (!POOLS.size) return;
  const h = Core.renderer.domElement.height;
  const sc = h / (2 * Math.tan(THREE.MathUtils.degToRad(Core.camera.fov / 2)));
  const T = Core.time || 0;
  for (const P of POOLS.values()) {
    P.mat.uniforms.uScale.value = sc;
    let alive = 0;
    for (let i = 0; i < P.cap; i++) {
      if (P.max[i] <= 0) continue;
      P.age[i] += dt;
      const k = P.age[i] / P.max[i];
      if (k >= 1) { P.max[i] = 0; P.alpha[i] = 0; P.size[i] = 0; continue; }
      alive++;
      const i3 = i * 3;
      const dr = Math.max(0, 1 - P.drag[i] * dt);
      let vx = P.vel[i3] * dr, vy = P.vel[i3 + 1] * dr - P.grav[i] * dt, vz = P.vel[i3 + 2] * dr;
      // rối: trường xoáy giả (sin lồng nhau) → hạt uốn lượn, không bay thẳng tắp
      const tb = P.turb[i];
      if (tb) {
        const x = P.pos[i3], y = P.pos[i3 + 1], z = P.pos[i3 + 2], sd = P.seed[i];
        vx += Math.sin(y * 1.7 + T * 2.3 + sd) * tb * dt;
        vy += Math.sin(z * 1.9 + T * 1.7 + sd * 1.3) * tb * 0.6 * dt;
        vz += Math.sin(x * 1.5 + T * 2.1 + sd * 0.7) * tb * dt;
      }
      P.vel[i3] = vx; P.vel[i3 + 1] = vy; P.vel[i3 + 2] = vz;
      P.pos[i3] += vx * dt; P.pos[i3 + 1] += vy * dt; P.pos[i3 + 2] += vz * dt;
      if (P.pos[i3 + 1] < P.floor[i] && P.grav[i] > 0) { P.pos[i3 + 1] = P.floor[i]; P.vel[i3 + 1] *= -0.25; P.vel[i3] *= 0.6; P.vel[i3 + 2] *= 0.6; }
      // to nhỏ: nở nhanh rồi theo s0→s1
      const g = 1 - Math.pow(1 - Math.min(1, k * 1.6), 2);
      P.size[i] = P.s0[i] + (P.s1[i] - P.s0[i]) * g;
      P.life[i] = k;
      P.alpha[i] = P.peak[i] * Math.min(1, k * 8) * (1 - Math.pow(k, 1.6));
      if (P.orient[i]) {
        // xoay theo hướng bay trên màn hình (+ lệch: VD lưỡi lửa vẽ hướng lên → +π/2)
        _v.set(P.pos[i3], P.pos[i3 + 1], P.pos[i3 + 2]).project(Core.camera);
        _w.set(P.pos[i3] + vx * 0.05, P.pos[i3 + 1] + vy * 0.05, P.pos[i3 + 2] + vz * 0.05).project(Core.camera);
        const ax = (_w.x - _v.x) * Core.W, ay = (_w.y - _v.y) * Core.H;
        if (ax * ax + ay * ay > 1e-6) P.rot[i] = -Math.atan2(ay, ax) + P.orient[i];
      } else P.rot[i] += P.spin[i] * dt;
    }
    P.alive = alive;
    const a = P.geo.attributes;
    a.position.needsUpdate = a.aSize.needsUpdate = a.aRot.needsUpdate = a.aAlpha.needsUpdate = a.aLife.needsUpdate = true;
    if (P.dirty) { a.aFrame.needsUpdate = a.aRamp.needsUpdate = a.aHeat.needsUpdate = true; P.dirty = false; }
  }
}

/** Kiểu hạt dựng sẵn. Mọi giá trị đều ghi đè được khi gọi FX.emit(kind, opts). */
const KINDS = {
  flame:    { atlas: 'flame', blend: 'add', ramp: 'fire', cap: 2400, life: [0.35, 0.7], size: [0.5, 1.1], heat: [1, 1.25], speed: [0.5, 1.5], up: 2.2, drag: 1.5, turb: 6, spin: [-1, 1], peak: 0.95 },
  flameTongue: { atlas: 'flame', blend: 'add', ramp: 'fire', cap: 2400, life: [0.3, 0.55], size: [0.6, 1.3], heat: [1, 1.3], speed: [4, 8], drag: 3, turb: 3, orient: -Math.PI / 2, peak: 1 },
  smoke:    { atlas: 'smoke', blend: 'normal', ramp: 'smoke', cap: 900, life: [0.9, 1.6], size: [0.6, 1.8], heat: [0.6, 1], speed: [0.3, 0.8], up: 1, drag: 1, turb: 2, spin: [-0.6, 0.6], peak: 0.38 },
  smokeLight: { atlas: 'smoke', blend: 'normal', ramp: 'smokeLight', cap: 900, life: [0.7, 1.3], size: [0.5, 1.5], heat: [0.6, 1], speed: [0.5, 1.2], up: 0.6, drag: 1.2, turb: 2, spin: [-0.6, 0.6], peak: 0.6 },
  ember:    { atlas: 'ember', blend: 'add', ramp: 'fire', cap: 1500, life: [0.7, 1.6], size: [0.09, 0.03], heat: [1.2, 1.5], speed: [1, 3], up: 1.2, drag: 0.8, turb: 9, spin: [-4, 4], peak: 1 },
  spark:    { atlas: 'spark', blend: 'add', ramp: 'fire', cap: 1500, life: [0.18, 0.4], size: [0.35, 0.15], heat: [1.3, 1.6], speed: [5, 11], drag: 4, grav: 6, orient: Math.PI / 2, peak: 1, frames: [0, 8] },
  star:     { atlas: 'spark', blend: 'add', ramp: 'white', cap: 1500, life: [0.25, 0.5], size: [0.5, 0.1], heat: [1.2, 1.4], speed: [0.5, 2], drag: 2, spin: [-6, 6], peak: 1, frames: [8, 16] },
  shard:    { atlas: 'shard', blend: 'normal', ramp: 'rock', cap: 800, life: [0.6, 1.1], size: [0.3, 0.25], heat: [1, 1.2], speed: [3, 7], grav: 12, drag: 0.4, spin: [-10, 10], peak: 1 },
  splash:   { atlas: 'splash', blend: 'normal', ramp: 'water', cap: 1500, life: [0.4, 0.8], size: [0.4, 0.6], heat: [1, 1.3], speed: [2, 5], grav: 10, drag: 0.6, spin: [-2, 2], peak: 0.9 },
  bubble:   { atlas: 'bubble', blend: 'normal', ramp: 'water', cap: 600, life: [0.6, 1.2], size: [0.2, 0.35], heat: [1, 1.2], speed: [0.3, 1], up: 0.6, drag: 1, turb: 2, peak: 0.95 },
  bolt:     { atlas: 'bolt', blend: 'add', ramp: 'electric', cap: 600, life: [0.08, 0.2], size: [1, 1.2], heat: [1.1, 1.4], speed: [0, 0.2], spin: [0, 0], peak: 1 },
  leaf:     { atlas: 'leaf', blend: 'normal', ramp: 'grass', cap: 600, life: [0.8, 1.5], size: [0.3, 0.3], heat: [0.8, 1.1], speed: [2, 4], grav: 2, drag: 1.2, turb: 5, spin: [-8, 8], peak: 1 },
  petal:    { atlas: 'petal', blend: 'normal', ramp: 'fairy', cap: 600, life: [0.8, 1.5], size: [0.25, 0.25], heat: [0.9, 1.1], speed: [2, 4], grav: 1.5, drag: 1.2, turb: 5, spin: [-6, 6], peak: 1 },
  dust:     { atlas: 'dust', blend: 'normal', ramp: 'earth', cap: 900, life: [0.6, 1.2], size: [0.4, 1.2], heat: [0.8, 1.1], speed: [0.5, 2], up: 0.4, drag: 2, turb: 1, spin: [-1, 1], peak: 0.7 },
  wisp:     { atlas: 'wisp', blend: 'add', ramp: 'fire', cap: 600, life: [0.4, 0.8], size: [0.8, 1.6], heat: [0.9, 1.2], speed: [0.5, 1.5], drag: 1, spin: [-4, 4], peak: 0.7 },
};
function pool(kind) {
  const K = KINDS[kind];
  const key = K.atlas + '|' + K.blend;
  let P = POOLS.get(key);
  if (!P) { P = new Pool(K.atlas, K.blend, K.cap); POOLS.set(key, P); }
  return P;
}
const pick = r => Array.isArray(r) ? rnd(r[0], r[1]) : r;

/**
 * Phát hạt. kind: tên trong KINDS. o = {
 *   pos (Vector3), count, spread (số hoặc Vector3 bán kính 3 trục), dir (Vector3), cone (0..1), speed [a,b], up,
 *   toward (Vector3: bay về điểm trong thời gian sống), out (true: bay toả ra từ pos),
 *   life [a,b], size [đầu,cuối] (nhân thêm scale), scale, heat [a,b], ramp, grav, drag, turb, spin, orient, peak, frames [từ,đến), floor (y đất)
 * }
 */
export function emit(kind, o = {}) {
  const K = { ...KINDS[kind], ...o };
  const P = pool(kind);
  const n = Math.floor((o.count ?? 8) * fxK() + Math.random());
  const row = rampRow(K.ramp);
  const sc = K.scale ?? 1;
  const fr = K.frames || [0, 16];
  const sp = K.spread ?? 0;
  for (let c = 0; c < n; c++) {
    const i = P.spawn(), i3 = i * 3;
    const sx = typeof sp === 'number' ? sp : sp.x, sy = typeof sp === 'number' ? sp : sp.y, sz = typeof sp === 'number' ? sp : sp.z;
    P.pos[i3] = K.pos.x + rnd(-1, 1) * sx; P.pos[i3 + 1] = K.pos.y + rnd(-1, 1) * sy; P.pos[i3 + 2] = K.pos.z + rnd(-1, 1) * sz;
    let vx = rnd(-1, 1), vy = rnd(-1, 1), vz = rnd(-1, 1);
    let l = Math.hypot(vx, vy, vz) || 1; vx /= l; vy /= l; vz /= l;
    if (K.out) { vx = P.pos[i3] - K.pos.x + vx * 0.05; vy = P.pos[i3 + 1] - K.pos.y + vy * 0.05; vz = P.pos[i3 + 2] - K.pos.z + vz * 0.05; l = Math.hypot(vx, vy, vz) || 1; vx /= l; vy /= l; vz /= l; }
    else if (K.dir) { const cn = K.cone ?? 0.3; vx = K.dir.x + vx * cn; vy = K.dir.y + vy * cn; vz = K.dir.z + vz * cn; l = Math.hypot(vx, vy, vz) || 1; vx /= l; vy /= l; vz /= l; }
    const spd = pick(K.speed);
    const life = pick(K.life);
    P.vel[i3] = vx * spd; P.vel[i3 + 1] = vy * spd + (K.up || 0); P.vel[i3 + 2] = vz * spd;
    if (K.toward) { P.vel[i3] = (K.toward.x - P.pos[i3]) / life; P.vel[i3 + 1] = (K.toward.y - P.pos[i3 + 1]) / life; P.vel[i3 + 2] = (K.toward.z - P.pos[i3 + 2]) / life; P.drag[i] = 0; P.grav[i] = 0; P.turb[i] = 0; }
    else { P.drag[i] = K.drag || 0; P.grav[i] = K.grav || 0; P.turb[i] = K.turb || 0; }
    const v = rnd(0.85, 1.15);
    P.s0[i] = K.size[0] * sc * v; P.s1[i] = K.size[1] * sc * v; P.size[i] = P.s0[i];
    P.age[i] = 0; P.max[i] = life; P.life[i] = 0;
    P.rot[i] = rnd(0, Math.PI * 2);
    P.spin[i] = pick(K.spin || 0);
    P.orient[i] = K.orient || 0;
    P.frame[i] = Math.floor(rnd(fr[0], fr[1]));
    P.ramp[i] = row; P.heat[i] = pick(K.heat || 1);
    P.peak[i] = K.peak ?? 1; P.alpha[i] = 0;
    P.seed[i] = rnd(0, 100);
    P.floor[i] = K.floor ?? 0.02;
  }
  P.dirty = true;
}

// ═════════════════════════ CHẤT LIỆU MÉP RÁCH ═════════════════════════
let noiseTex = null;
function noiseT() {
  if (noiseTex) return noiseTex;
  const S = 256, per = 8;
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'), img = g.createImageData(S, S), d = img.data;
  const NN = makeNoise();
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = i / S * per, y = j / S * per;
    const a = NN.tfbm(x, y, per, 5), b = NN.tfbm(x * 2 % per, y * 2 % per, per, 3);
    const k = (j * S + i) * 4;
    d[k] = a * 255; d[k + 1] = b * 255; d[k + 2] = NN.tfbm(y, x, per, 4) * 255; d[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  noiseTex = new THREE.CanvasTexture(cv);
  noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
  noiseTex.colorSpace = THREE.NoColorSpace;
  return noiseTex;
}
/**
 * mode: 0 = dải (mép 2 bên theo v, 2 đầu theo u) · 1 = vòng/đĩa (r tính từ tâm uv) · 2 = cột (mờ dần lên trên theo v)
 */
const TORN_VS = `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const TORN_FS = `
  uniform sampler2D uNoise, uRamp;
  uniform float uRow, uTime, uErode, uSoft, uHeat, uAlpha, uMode, uHead, uTail, uRingIn, uNAmp;
  uniform vec2 uScale, uScroll;
  varying vec2 vUv;
  void main() {
    vec2 q = vUv * uScale + uScroll * uTime;
    float n1 = texture2D(uNoise, q).r;
    float n2 = texture2D(uNoise, q * 2.1 + vec2(0.37, 0.71) - uScroll * uTime * 0.6).g;
    float n = n1 * 0.62 + n2 * 0.38;
    float m;
    if (uMode < 0.5) {
      m = 1.0 - abs(vUv.y * 2.0 - 1.0);
      m *= smoothstep(0.0, uHead, vUv.x) * smoothstep(1.0, 1.0 - uTail, vUv.x);
    } else if (uMode < 1.5) {
      float r = length(vUv - 0.5) * 2.0;
      m = uRingIn > 0.0 ? 1.0 - abs((r - uRingIn) / (1.0 - uRingIn) * 2.0 - 1.0) : 1.0 - r;
      m *= step(r, 1.0);
    } else {
      m = (1.0 - vUv.y) * smoothstep(0.0, 0.08, vUv.y);
    }
    float v = m * 1.25 - (1.0 - n) * uNAmp + 0.15 - uErode;
    float a = smoothstep(0.0, uSoft, v);
    if (a * uAlpha < 0.004) discard;
    float heat = clamp(v * uHeat + n * 0.25, 0.0, 1.0);
    vec3 col = texture2D(uRamp, vec2(heat, uRow)).rgb;
    gl_FragColor = vec4(col, a * uAlpha);
  }`;
function tornMat(o = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uNoise: { value: noiseT() }, uRamp: { value: ramps() }, uRow: { value: rampRow(o.ramp || 'fire') },
      uTime: { value: rnd(0, 50) }, uErode: { value: o.erode ?? 0 }, uSoft: { value: o.soft ?? 0.18 }, uHeat: { value: o.heat ?? 1.3 },
      uAlpha: { value: o.alpha ?? 1 }, uMode: { value: o.mode ?? 0 }, uHead: { value: o.head ?? 0.15 }, uTail: { value: o.tail ?? 0.35 },
      uRingIn: { value: o.ringIn ?? 0 }, uNAmp: { value: o.namp ?? 0.85 }, uScale: { value: new THREE.Vector2(...(o.scale || [2, 1])) }, uScroll: { value: new THREE.Vector2(...(o.scroll || [-1.2, 0])) },
    },
    vertexShader: TORN_VS, fragmentShader: TORN_FS,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: o.add === false ? THREE.NormalBlending : THREE.AdditiveBlending,
  });
}
/** Theo dõi các khối hình mép rách để cập nhật uTime + gỡ khi xong */
const LIVE = new Set();
function liveAdd(obj, mat) { obj.userData.mat = mat; LIVE.add(obj); Core.scene.add(obj); return obj; }
export function killFx(obj) {
  if (!obj) return;
  LIVE.delete(obj);
  obj.parent && obj.parent.remove(obj);
  if (obj.geometry && !obj.geometry.userData.shared) obj.geometry.dispose();
  obj.material && obj.material.dispose();
}
function updateLive(dt) { for (const o of LIVE) o.userData.mat.uniforms.uTime.value += dt; }

/** Dải cong (ribbon) dọc theo các điểm; width(t) → bề rộng; face: 'camera' | Vector3 pháp tuyến cố định */
function ribbonGeo(pts, width, face = 'camera', segs = 40) {
  const curve = new THREE.CatmullRomCurve3(pts);
  const P = curve.getSpacedPoints(segs);
  const pos = new Float32Array((segs + 1) * 2 * 3), uv = new Float32Array((segs + 1) * 2 * 2), idx = [];
  const cam = Core.camera.position;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, p = P[i];
    const tan = V().subVectors(P[Math.min(segs, i + 1)], P[Math.max(0, i - 1)]).normalize();
    const nrm = face === 'camera' ? V().subVectors(cam, p).normalize() : face;
    const side = V().crossVectors(tan, nrm).normalize().multiplyScalar(width(t) / 2);
    pos.set([p.x + side.x, p.y + side.y, p.z + side.z, p.x - side.x, p.y - side.y, p.z - side.z], i * 6);
    uv.set([t, 1, t, 0], i * 4);
    if (i < segs) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
/**
 * Dải mép rách. Trả về đối tượng { mesh, set(pts?, opts?) , kill() }.
 * o = { pts, width (số hoặc hàm t→w), face, ramp, add, scale:[u,v], scroll:[u,v], erode, soft, heat, alpha, head, tail, order }
 */
export function ribbon(o) {
  const wfn = typeof o.width === 'function' ? o.width : (t => (o.width ?? 0.5) * Math.sin(Math.PI * Math.min(1, t * 1.2 + 0.05)));
  const mat = tornMat({ mode: 0, ...o });
  const mesh = new THREE.Mesh(ribbonGeo(o.pts, wfn, o.face), mat);
  mesh.renderOrder = o.order ?? 24; mesh.frustumCulled = false;
  liveAdd(mesh, mat);
  return {
    mesh, mat, u: mat.uniforms,
    set(pts, w = wfn) { mesh.geometry.dispose(); mesh.geometry = ribbonGeo(pts, w, o.face); },
    kill() { killFx(mesh); },
  };
}
/** Hình đĩa/vòng phẳng mép rách (decal mặt đất hoặc vòng xung kích). o.ground=true nằm trên đất. */
export function disc(o) {
  const mat = tornMat({ mode: 1, scale: [3, 3], scroll: [0.15, 0.1], ...o });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  mesh.renderOrder = o.order ?? (o.add === false ? 18 : 19);
  if (o.ground !== false) { mesh.rotation.x = -Math.PI / 2; mesh.rotation.z = rnd(0, 6.28); }
  mesh.position.copy(o.pos).add(V(0, o.ground !== false ? 0.03 + rnd(0, 0.01) : 0, 0));
  mesh.scale.setScalar(o.r ?? 1);
  liveAdd(mesh, mat);
  return { mesh, mat, u: mat.uniforms, kill() { killFx(mesh); } };
}
/** Cột ống hở mép trên lởm chởm (lửa, nước, sáng). o = { pos, r, h, ramp, add, scroll, ... } */
export function column(o) {
  const mat = tornMat({ mode: 2, scale: [4, 1.2], scroll: [0.4, -2.2], heat: 0.95, namp: 1.2, erode: 0.15, alpha: 0.85, ...o });
  const geo = new THREE.CylinderGeometry(o.rTop ?? 0.6, 1, 1, 24, 1, true);
  geo.translate(0, 0.5, 0);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = o.order ?? 23;
  mesh.position.copy(o.pos);
  mesh.scale.set(o.r ?? 0.6, o.h ?? 2, o.r ?? 0.6);
  liveAdd(mesh, mat);
  return { mesh, mat, u: mat.uniforms, kill() { killFx(mesh); } };
}

// ═════════════════════════ KHỐI GHÉP SẴN ═════════════════════════
/**
 * Vòng sóng xung kích rách, nở ra rồi tan. o = { pos, r0, r1, dur, ramp, add, ring (độ dày 0..1), tilt (rad), ground }
 */
export function shock(o) {
  const ringIn = o.ring ?? 0.72;
  const d = disc({ pos: o.pos, r: o.r0 ?? 0.3, ramp: o.ramp || 'fire', add: o.add, ringIn, erode: 0, scale: [4, 4], heat: o.heat ?? 1.5, ground: o.ground, order: o.order });
  if (o.tilt) d.mesh.rotation.x += o.tilt;
  if (o.ground === false && o.face) d.mesh.quaternion.setFromUnitVectors(V(0, 0, 1), o.face);
  return tween(o.dur ?? 0.5, k => {
    d.mesh.scale.setScalar((o.r0 ?? 0.3) + ((o.r1 ?? 3) - (o.r0 ?? 0.3)) * (1 - Math.pow(1 - k, 3)));
    d.u.uErode.value = Math.pow(k, 1.3) * 1.1;
  }).then(() => d.kill());
}
/**
 * Dấu trên mặt đất mép loang (cháy xém, băng, vũng…), hiện nhanh, giữ, tan dần.
 * o = { pos, r, ramp, add (mặc định false), hold, fade, heat, glow (thêm vành nóng cộng sáng: tên ramp) }
 */
export function decal(o) {
  const d = disc({ pos: o.pos, r: 0.01, ramp: o.ramp || 'smoke', add: o.add ?? false, scale: [1.6, 1.6], heat: o.heat ?? 1, alpha: o.alpha ?? 0.8, erode: 0.2, namp: 1.35 });
  const gl = o.glow ? disc({ pos: o.pos, r: 0.01, ramp: o.glow, add: true, ringIn: 0.5, scale: [2.4, 2.4], heat: 1.2, alpha: 0.85, erode: 0.15, namp: 1.3 }) : null;
  const R = o.r ?? 1.2;
  tween(o.grow ?? 0.25, k => { const e = 1 - Math.pow(1 - k, 3); d.mesh.scale.setScalar(R * e); gl && gl.mesh.scale.setScalar(R * 0.95 * e); d.u.uErode.value = 0.2 * (1 - k); });
  return tween((o.grow ?? 0.25) + (o.hold ?? 0.8) + (o.fade ?? 0.8), (k, dt) => {
    const t = k * ((o.grow ?? 0.25) + (o.hold ?? 0.8) + (o.fade ?? 0.8)), f0 = (o.grow ?? 0.25) + (o.hold ?? 0.8);
    if (gl) gl.u.uErode.value = 0.1 + clamp01((t - 0.15) / (f0)) * 0.9;
    if (t > f0) d.u.uErode.value = clamp01((t - f0) / (o.fade ?? 0.8)) * 1.2;
  }).then(() => { d.kill(); gl && gl.kill(); });
}
/**
 * Lưỡi liềm xoáy quanh 1 tâm (giống vệt lửa xoáy Pokémon Masters).
 * o = { center, r, y, arc (rad), turns, dur, width, tilt, ramp, dir(±1) }
 */
export function crescent(o) {
  const c = o.center, r = o.r ?? 1.6, arc = o.arc ?? 2.4, dir = o.dir ?? (Math.random() < 0.5 ? -1 : 1);
  const tilt = o.tilt ?? rnd(-0.35, 0.35), y0 = o.y ?? 0.4, a0 = rnd(0, 6.28);
  const ptsAt = (a) => { const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12, aa = a + dir * arc * t, rr = r * (0.85 + 0.15 * t); pts.push(V(c.x + Math.cos(aa) * rr, c.y + y0 + Math.sin(aa) * rr * tilt + t * (o.rise ?? 0.4), c.z + Math.sin(aa) * rr)); } return pts; };
  const W = o.width ?? 0.55;
  const rb = ribbon({ pts: ptsAt(a0), width: t => W * Math.pow(Math.sin(Math.PI * t), 0.7) * (0.4 + 0.6 * t), ramp: o.ramp || 'fire', head: 0.25, tail: 0.15, scroll: [-2.2, 0], heat: 1.5, scale: [3, 1] });
  return tween(o.dur ?? 0.6, k => {
    rb.set(ptsAt(a0 + dir * (o.turns ?? 1.4) * Math.PI * k));
    rb.u.uErode.value = Math.pow(k, 2) * 1.1;
  }).then(() => rb.kill());
}

// ═════════════════════════ ÁNH SÁNG + LÀM TỐI CẢNH ═════════════════════════
const LIGHTS = [];
let lightI = 0;
function lights() {
  if (LIGHTS.length || lowFx()) return LIGHTS;
  for (let i = 0; i < 2; i++) { const l = new THREE.PointLight('#ff8a2a', 0, 9, 1.6); l.position.set(0, -50, 0); Core.scene.add(l); LIGHTS.push(l); }
  return LIGHTS;
}
/** Đèn điểm: { pos (Vector3 hoặc hàm → Vector3), color, power, dur, flicker (0..1), dist } */
export function light(o) {
  const L = lights(); if (!L.length) return Promise.resolve();
  const l = L[lightI++ % L.length];
  l.color.set(o.color || '#ff8a2a'); l.distance = o.dist ?? 9;
  const id = (l.userData.id = (l.userData.id || 0) + 1);
  return tween(o.dur ?? 0.6, k => {
    if (l.userData.id !== id) return;
    l.position.copy(typeof o.pos === 'function' ? o.pos() : o.pos);
    const env = o.env ? o.env(k) : (k < 0.12 ? k / 0.12 : 1 - Math.pow((k - 0.12) / 0.88, 1.5));
    l.intensity = (o.power ?? 30) * env * (1 - (o.flicker ?? 0.35) * Math.random());
  }).then(() => { if (l.userData.id === id) { l.intensity = 0; l.position.set(0, -50, 0); } });
}
let dimRef = 0, dimSaved = null, dimNow = 0;
/** Làm tối cảnh (k 0..1) nhuốm màu tint trong dur giây, rồi tự trả lại. Gọi chồng nhau an toàn. */
export async function dim({ k = 0.55, tint = '#2a1206', inT = 0.3, hold = 1, outT = 0.5 } = {}) {
  const sc = Core.scene;
  if (!dimRef++) {
    dimSaved = { hemi: Core.hemi?.intensity, sun: Core.sun?.intensity, bg: sc.background?.isColor ? sc.background.clone() : null, fog: sc.fog?.color.clone() };
  }
  const tc = new THREE.Color(tint);
  const apply = x => {
    dimNow = x;
    if (Core.hemi && dimSaved.hemi != null) Core.hemi.intensity = dimSaved.hemi * (1 - x * 0.75);
    if (Core.sun && dimSaved.sun != null) Core.sun.intensity = dimSaved.sun * (1 - x * 0.85);
    if (dimSaved.bg && sc.background?.isColor) sc.background.copy(dimSaved.bg).lerp(tc, x);
    if (dimSaved.fog && sc.fog) sc.fog.color.copy(dimSaved.fog).lerp(tc, x);
  };
  const from = dimNow;
  await tween(inT, t => apply(from + (k - from) * t));
  await tween(hold, () => {});
  if (--dimRef > 0) return;
  const top = dimNow;
  await tween(outT, t => { if (dimRef > 0) return; apply(top * (1 - t)); });
  if (!dimRef) { apply(0); dimSaved = null; }
}

// ═════════════════════════ PHẢN ỨNG POKÉMON ═════════════════════════
/** Hào quang tụ lực quanh Pokémon trong dur giây. kind: 'fire' | ... (chọn hạt + dải màu) */
export function aura(S, { dur = 0.6, kind = 'fire', ramp, scale = 1 } = {}) {
  const A = S.A;
  return tween(dur, () => {
    const b = A.group.position, w = Math.max(0.5, A.width * 0.5) * scale;
    if (kind === 'fire') {
      emit('flame', { pos: V(b.x, b.y + 0.1, b.z), spread: V(w, 0.05, w), count: 2, size: [0.25 * scale, 0.5 * scale], up: 2.2, life: [0.3, 0.5], peak: 0.7, ramp: ramp || 'fire' });
      if (Math.random() < 0.5) emit('ember', { pos: V(b.x, b.y + A.height * 0.4, b.z), spread: V(w, A.height * 0.4, w), count: 1 });
    } else {
      emit('star', { pos: A.worldCenter(V()), spread: V(w, A.height * 0.4, w), count: 2, ramp: ramp || 'white' });
    }
  });
}
/**
 * Dấu vết bám người sau khi trúng: 'burn' (lửa + tàn), 'freeze' (sương + mảnh băng), 'poison' (bọt tím),
 * 'shock' (tia điện chạy quanh), 'wet' (giọt nước). Kèm nhuốm màu nhấp nháy.
 */
export function status(T, kind = 'burn', dur = 1.4) {
  const tint = { burn: [1.8, 1.15, 0.8], freeze: [1.5, 2.1, 2.8], poison: [1.8, 0.9, 2.2], shock: [2.4, 2.4, 1.2], wet: [1.4, 1.8, 2.6] }[kind] || [2, 2, 2];
  let t = 0;
  return tween(dur, (k, dt) => {
    t += dt;
    const c = T.worldCenter(V()), w = Math.max(0.35, T.width * 0.4), h = T.height * 0.45;
    const f = 1 - k;
    if (kind === 'burn') {
      if (Math.random() < 0.8 * f) emit('flame', { pos: c, spread: V(w, h, w), count: 1, size: [0.3, 0.6], up: 2, life: [0.3, 0.5] });
      if (Math.random() < 0.35) emit('ember', { pos: c, spread: V(w, h, w), count: 1, speed: [0.5, 1.5] });
      if (Math.random() < 0.15) emit('smoke', { pos: V(c.x, c.y + h, c.z), count: 1, size: [0.3, 0.9], peak: 0.35 });
    } else if (kind === 'freeze') {
      if (Math.random() < 0.4 * f) emit('star', { pos: c, spread: V(w, h, w), count: 1, ramp: 'ice', size: [0.25, 0.05] });
      if (Math.random() < 0.2) emit('smokeLight', { pos: c, spread: V(w, h * 0.5, w), count: 1, size: [0.3, 0.8], peak: 0.3, up: -0.2 });
    } else if (kind === 'poison') {
      if (Math.random() < 0.5 * f) emit('bubble', { pos: c, spread: V(w, h, w), count: 1, ramp: 'poison' });
    } else if (kind === 'shock') {
      if (Math.random() < 0.35 * f) emit('bolt', { pos: c, spread: V(w * 0.6, h * 0.6, w * 0.6), count: 1, size: [0.6, 0.7] });
    } else if (kind === 'wet') {
      if (Math.random() < 0.4 * f) emit('splash', { pos: c, spread: V(w, h, w), count: 1, size: [0.15, 0.2], speed: [0, 0.5], grav: 6, frames: [0, 4] });
    }
    if (((t * 8) | 0) % 2 === 0 && Math.random() < 0.3 * f) T.flash(tint, 0.08);
  });
}
/** Đốm lửa/băng… rải quanh nền trong dur giây (như nền cháy lốm đốm của Pokémon Masters) */
export function groundSpots(center, { r = 3.5, n = 8, dur = 1.6, kind = 'fire', y = 0 } = {}) {
  const spots = [];
  for (let i = 0; i < Math.max(3, Math.round(n * fxK())); i++) {
    const a = rnd(0, 6.28), rr = Math.sqrt(Math.random()) * r;
    const p = V(center.x + Math.cos(a) * rr, y, center.z + Math.sin(a) * rr);
    spots.push({ p, s: rnd(0.5, 1), d: rnd(0, dur * 0.4) });
    decal({ pos: p, r: rnd(0.25, 0.5), ramp: kind === 'fire' ? 'smoke' : 'ice', alpha: 0.7, hold: dur * 0.6, fade: dur * 0.4, glow: kind === 'fire' ? 'fireDeep' : null });
  }
  return tween(dur, (k) => {
    for (const s of spots) {
      if (k * dur < s.d) continue;
      if (kind === 'fire') {
        if (Math.random() < 0.55 * (1 - k)) emit('flame', { pos: s.p, spread: V(0.15, 0, 0.15), count: 1, size: [0.25 * s.s, 0.55 * s.s], up: 1.8, life: [0.3, 0.6] });
        if (Math.random() < 0.1) emit('ember', { pos: s.p, count: 1, speed: [0.3, 1] });
      }
    }
  });
}

/**
 * Va chạm: final=true là đòn chính (gọi onImpact 1 lần, đẩy lùi, rung), false là đòn phụ (giật nhẹ).
 * Nhuốm màu theo hệ (tint) thay cho chớp trắng; S theo quy ước setup() của các gói chiêu.
 */
export function impact(S, { final = false, tint = [2.2, 1.3, 0.7], kb = 0.45, k = 1 } = {}) {
  const p = S.p * k;
  if (final) {
    S.ctx.onImpact && S.ctx.onImpact();
    Sfx.impact(S.type, p);
    S.T.flash(tint, 0.28);
    shake(0.22 * p, 0.28);
    if (kb) FXU.knockback(S.T, S.dir, kb * S.p);
  } else {
    S.T.flash(tint.map(x => 1 + (x - 1) * 0.6), 0.08);
    S.T.squash.set(1.1, 0.92);
    Sfx.impact(S.type, p * 0.5);
    shake(0.06 * p, 0.08);
  }
}

// ═════════════════════════ BẢNG TÊN CHIÊU (kiểu Pokémon Masters) ═════════════════════════
let bannerCss = false;
/**
 * Thanh tên chiêu bay ra trên đầu Pokémon: [vòng biểu tượng hệ] + [dải tên]. Theo Pokémon trong dur giây.
 * o = { A (PkmSprite), name, sub (tên Việt nhỏ), color (Color), icon (svg path string), tier ('light'|'medium'|'heavy'|'mega'), dur }
 */
export function banner(o) {
  if (!bannerCss) {
    bannerCss = true;
    const st = document.createElement('style');
    st.textContent = `
.fxb { position: fixed; left: 0; top: 0; z-index: 46; pointer-events: none; display: flex; align-items: center; will-change: transform, opacity;
  filter: drop-shadow(0 3px 6px rgba(0,0,0,.45)); opacity: 0; transition: opacity .18s; }
.fxb.on { opacity: 1; }
.fxb .ic { width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; position: relative; z-index: 1;
  background: radial-gradient(circle at 35% 30%, #fff 0 18%, var(--c) 60%); border: 3px solid #fff; box-shadow: 0 0 0 2px var(--c2); }
.fxb .ic svg { width: 22px; height: 22px; fill: none; stroke: #fff; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; filter: drop-shadow(0 1px 1px rgba(0,0,0,.5)); }
.fxb .nm { margin-left: -14px; padding: 6px 16px 6px 22px; font: 900 15px/1 system-ui, sans-serif; color: #fff; letter-spacing: .01em; white-space: nowrap;
  background: linear-gradient(90deg, var(--c2), var(--c) 55%, color-mix(in srgb, var(--c) 40%, transparent));
  clip-path: polygon(0 0, 100% 0, calc(100% - 10px) 100%, 0 100%); border-top: 2px solid rgba(255,255,255,.7);
  text-shadow: 0 1px 2px rgba(0,0,0,.6); transform-origin: left center; animation: fxbIn .28s cubic-bezier(.2,1.4,.4,1); }
.fxb .tr { display: block; font-size: 9px; letter-spacing: .14em; color: #ffe27a; margin-bottom: 2px; }
.fxb .sb { display: block; font-size: 10.5px; font-weight: 700; opacity: .9; margin-top: 2px; letter-spacing: 0; }
@keyframes fxbIn { from { transform: scaleX(0); } to { transform: scaleX(1); } }`;
    document.head.appendChild(st);
  }
  const el = document.createElement('div'); el.className = 'fxb';
  const c = o.color || new THREE.Color('#ff7a1a');
  el.style.setProperty('--c', '#' + c.getHexString());
  el.style.setProperty('--c2', '#' + c.clone().multiplyScalar(0.55).getHexString());
  const tierTxt = { medium: 'CHIÊU VỪA', heavy: 'CHIÊU NẶNG', mega: 'MEGA' }[o.tier] || '';
  el.innerHTML = `<div class="ic"><svg viewBox="0 0 24 24">${o.icon || ''}</svg></div><div class="nm">${tierTxt ? `<span class="tr">${tierTxt}</span>` : ''}${o.name}${o.sub ? `<span class="sb">${o.sub}</span>` : ''}</div>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('on'));
  const dur = o.dur ?? 1.4;
  return tween(dur, k => {
    const s = worldToScreen(o.A.worldTop(V()));
    const bw = el.offsetWidth || 180;
    const x = Math.max(8, Math.min(Core.W - bw - 8, s.x - 30)), y = Math.max(64, Math.min(Core.H * 0.6, s.y - 62)) - 10 * (1 - Math.min(1, k * 6));
    el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    if (k > 0.82 && el.classList.contains('on')) el.classList.remove('on');
  }).then(() => el.remove());
}

// ═════════════════════════ KHỞI ĐỘNG ═════════════════════════
let started = false;
export function initKit() {
  if (started) return;
  if (!Core.scene || !Core.renderer) { setTimeout(initKit, 50); return; }   // chờ initCore()
  started = true;
  ramps(); noiseT();
  Core.onTick(dt => { updatePools(dt); updateLive(dt); });
  // vẽ sẵn atlas lúc rảnh để lần ra chiêu đầu không khựng
  const order = ['flame', 'smoke', 'ember', 'spark', 'dust', 'shard', 'splash', 'bubble', 'bolt', 'leaf', 'petal', 'wisp'];
  const idle = window.requestIdleCallback || (f => setTimeout(f, 60));
  const step = () => { const n = order.shift(); if (!n) return; atlas(n); idle(step); };
  idle(step);
  // tạo sẵn hệ hạt hay dùng (tránh khựng biên dịch shader giữa chiêu)
  ['flame', 'smoke', 'spark'].forEach(k => pool(k));
  lights();
}

export const FX = { initKit, impact, emit, ribbon, disc, column, shock, decal, crescent, light, dim, aura, status, groundSpots, banner, killFx, lowFx, rampRow, RAMPS, KINDS };
