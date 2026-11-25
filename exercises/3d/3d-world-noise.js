/**
 * 3d-world-noise.js — Nhiễu "nối vòng" cho thế giới không có rìa.
 *
 * Mọi hàm nhận toạ độ thật (x, z) bất kỳ — kể cả đã đi vòng qua chỗ nối nhiều lần — và cho kết quả
 * LẶP LẠI đúng sau mỗi WORLD mét, nên mép phải khớp liền với mép trái, không thấy đường nối.
 * Cách làm: lưới nhiễu có chu kỳ = WORLD / cỡ ô (luôn là số nguyên).
 */
export const WORLD = 960;                    // cạnh thế giới (mét). Phải khớp 3d-data-world.js
export const HALF = WORLD / 2;

/** Đưa toạ độ về khoảng [-480, 480) */
export const wrap = v => { const m = (v + HALF) % WORLD; return (m < 0 ? m + WORLD : m) - HALF; };
/** Khoảng cách ngắn nhất theo 1 trục (đi tắt qua chỗ nối nếu gần hơn) */
export const wdelta = (a, b) => wrap(b - a);
/** Khoảng cách ngắn nhất trên thế giới nối vòng */
export const wdist = (ax, az, bx, bz) => Math.hypot(wrap(bx - ax), wrap(bz - az));
/** Bản sao của toạ độ canon gần điểm (px, pz) nhất — dùng để đặt vật thể quanh người chơi */
export const nearX = (x, px) => px + wrap(x - px);

// ── băm số nguyên (nhanh, ổn định) ──
function ihash(i, j, seed) {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
const fade = t => t * t * (3 - 2 * t);
const mod = (a, n) => ((a % n) + n) % n;

/** Nhiễu giá trị 0..1, ô `cell` mét, lặp lại sau WORLD mét */
export function pnoise(x, z, cell, seed = 0) {
  const P = Math.round(WORLD / cell);
  const fx = (x + HALF) / cell, fz = (z + HALF) / cell;
  const ix = Math.floor(fx), iz = Math.floor(fz);
  const tx = fade(fx - ix), tz = fade(fz - iz);
  const x0 = mod(ix, P), x1 = mod(ix + 1, P), z0 = mod(iz, P), z1 = mod(iz + 1, P);
  const a = ihash(x0, z0, seed), b = ihash(x1, z0, seed), c = ihash(x0, z1, seed), d = ihash(x1, z1, seed);
  return a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz;
}
/** Tổng nhiều tầng nhiễu (fbm) — cell là cỡ ô tầng to nhất, mỗi tầng nhỏ đi một nửa */
export function pfbm(x, z, cell, oct = 4, seed = 0) {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i++) { s += a * pnoise(x, z, cell, seed + i * 31); n += a; cell /= 2; a *= 0.5; }
  return s / n;
}
/** Nhiễu "sống núi" (gờ nhọn) cho núi tuyết, vách đá */
export function pridge(x, z, cell, oct = 4, seed = 0) {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i++) { const v = 1 - Math.abs(pnoise(x, z, cell, seed + i * 17) * 2 - 1); s += a * v * v; n += a; cell /= 2; a *= 0.5; }
  return s / n;
}
/** Số ngẫu nhiên cố định theo (i, j) — để cây, đá mọc giống nhau trên mọi máy */
export const rand2 = (i, j, seed = 0) => ihash(i | 0, j | 0, seed);

export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
