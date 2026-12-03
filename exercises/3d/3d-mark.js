/**
 * 3d-mark.js — DẤU ẤN CHIÊU (chốt 03/12/2026): mỗi Pokémon một kiểu hiệu ứng riêng. CHỈ đổi hình ảnh, KHÔNG đổi sức mạnh.
 *
 *  pk.mark = { pal, pat, trail, sig }   (lưu trong pkm_inventory)
 *   pal   — bảng màu chiêu (mặc định 'type' = màu theo hệ)        mở đổi từ Lv.10
 *   pat   — hoạ tiết hạt bay ra khi trúng đòn                     mở đổi từ Lv.25
 *   trail — vệt khi lao tới (chiêu cận chiến)                     mở đổi từ Lv.40
 *   sig   — hoa văn vòng ấn trận / cột sáng                       mở đổi từ Lv.60
 *  Vào túi: ngẫu nhiên màu + hoạ tiết khởi đầu (trứng nở: 10% ra hoạ tiết hiếm).
 *  HIẾM (cầu vồng, kim cương): mở cho cả nick khi nhận quà hết vùng / ngày 20 quà đăng nhập (t3d_marks_rare).
 */
import { THREE } from './3d-core.js';

export const PALETTES = {
  type:    { vi: 'Theo hệ', c: null },
  ocean:   { vi: 'Đại dương', c: ['#2f8cff', '#7fe8ff'] },
  sakura:  { vi: 'Anh đào', c: ['#ff7ac0', '#ffffff'] },
  violet:  { vi: 'Tím mộng', c: ['#9a5cff', '#ff6ef0'] },
  gold:    { vi: 'Hoàng kim', c: ['#ffb300', '#fff2a8'] },
  emerald: { vi: 'Ngọc lục', c: ['#1fcf6a', '#c8ff5a'] },
  frost:   { vi: 'Băng giá', c: ['#bfefff', '#ffffff'] },
  ember:   { vi: 'Than hồng', c: ['#ff3d1f', '#ffb347'] },
  shadow:  { vi: 'Bóng đêm', c: ['#5a2d91', '#ff3b8d'] },
  rainbow: { vi: '🌈 Cầu vồng', c: ['#ff4d4d', '#ffd24d', '#4dff88', '#4db8ff', '#c44dff'], rare: true },
  diamond: { vi: '💎 Kim cương', c: ['#e6fbff', '#8fe9ff', '#ffffff'], rare: true },
};
export const PATTERNS = {
  none: { vi: 'Không' }, star: { vi: '⭐ Sao' }, heart: { vi: '💗 Trái tim' }, leaf: { vi: '🍃 Lá' }, petal: { vi: '🌸 Cánh hoa' },
  snow: { vi: '❄️ Bông tuyết' }, note: { vi: '🎵 Nốt nhạc' }, bubble: { vi: '🫧 Bong bóng' }, bolt: { vi: '⚡ Tia sét' },
  gem: { vi: '💎 Kim cương', rare: true }, rainbow: { vi: '🌈 Cầu vồng', rare: true },
};
export const TRAILS = { ghost: { vi: 'Bóng mờ' }, rainbow: { vi: '🌈 Cầu vồng' }, fire: { vi: '🔥 Vệt lửa' }, sparkle: { vi: '✨ Lấp lánh' } };
export const SIGILS = { classic: { vi: 'Cổ ngữ' }, flower: { vi: 'Hoa' }, star: { vi: 'Ngôi sao' }, hex: { vi: 'Lục giác' }, spiral: { vi: 'Xoắn ốc' } };
export const UNLOCK = { pal: 10, pat: 25, trail: 40, sig: 60 };
const COMMON_PAL = Object.keys(PALETTES).filter(k => k !== 'type' && !PALETTES[k].rare);
const COMMON_PAT = Object.keys(PATTERNS).filter(k => k !== 'none' && !PATTERNS[k].rare);
const RARE_KEY = 't3d_marks_rare';

const hash = s => { let h = 9; for (const c of String(s)) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h; };
/** dấu ấn khởi đầu ngẫu nhiên (lúc vào túi) */
export function randomMark(rareChance = 0) {
  const pick = a => a[(Math.random() * a.length) | 0];
  const rare = Math.random() < rareChance;
  return { pal: rare ? pick(['rainbow', 'diamond']) : pick(COMMON_PAL), pat: rare ? pick(['gem', 'rainbow']) : pick(COMMON_PAT), trail: 'ghost', sig: 'classic' };
}
/** dấu ấn của 1 bản ghi (con cũ chưa có → suy ra cố định từ uid) */
export function markOf(pk) {
  if (!pk) return null;
  if (pk.mark && pk.mark.pal) return pk.mark;
  const h = hash(pk.uid || pk.id);
  return { pal: COMMON_PAL[h % COMMON_PAL.length], pat: COMMON_PAT[(h >> 4) % COMMON_PAT.length], trail: 'ghost', sig: 'classic' };
}
export const rareUnlocked = () => { try { return JSON.parse(localStorage.getItem(RARE_KEY)) || []; } catch (e) { return []; } };
/** mở 1 lựa chọn hiếm cho cả nick (VD 'pal:rainbow', 'pat:gem') */
export function unlockRare(key) {
  const a = rareUnlocked(); if (a.includes(key)) return false;
  a.push(key); localStorage.setItem(RARE_KEY, JSON.stringify(a)); return true;
}
export const canUse = (slot, key, pk) => {
  const tbl = { pal: PALETTES, pat: PATTERNS, trail: TRAILS, sig: SIGILS }[slot];
  if (!tbl[key]) return false;
  const m = markOf(pk);
  if (tbl[key].rare) return rareUnlocked().includes(slot + ':' + key) || m[slot] === key;
  return true;
};

// ───────── đang chạy chiêu của con nào (3d-skill.js đọc) ─────────
let CUR = null;
export const setFxMark = m => { CUR = m || null; };
export const fxMark = () => CUR;
/** bảng màu thay cho màu hệ (null = dùng màu hệ) */
export function markColors() {
  const p = CUR && PALETTES[CUR.pal];
  return p && p.c ? p.c.map(c => new THREE.Color(c)) : null;
}

// ───────── hình hoạ tiết (vẽ trắng để nhuộm màu; cầu vồng vẽ sẵn màu) ─────────
const TEXC = {};
function tex(key, draw, size = 64) {
  if (TEXC[key]) return TEXC[key];
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const g = cv.getContext('2d'); g.translate(size / 2, size / 2); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
  g.shadowColor = '#fff'; g.shadowBlur = 6;
  draw(g, size / 2);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return (TEXC[key] = t);
}
export const PAT_DRAW = {
  star: (g, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.42 : r * 0.9; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill(); },
  heart: (g, r) => { g.beginPath(); g.moveTo(0, r * 0.75); g.bezierCurveTo(-r * 1.2, -r * 0.1, -r * 0.5, -r * 0.95, 0, -r * 0.35); g.bezierCurveTo(r * 0.5, -r * 0.95, r * 1.2, -r * 0.1, 0, r * 0.75); g.fill(); },
  leaf: (g, r) => { g.rotate(-0.6); g.beginPath(); g.ellipse(0, 0, r * 0.38, r * 0.85, 0, 0, Math.PI * 2); g.fill(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -r * 0.7); g.lineTo(0, r * 0.7); g.stroke(); },
  petal: (g, r) => { for (let i = 0; i < 5; i++) { g.save(); g.rotate(i * Math.PI * 2 / 5); g.beginPath(); g.ellipse(0, -r * 0.45, r * 0.24, r * 0.45, 0, 0, Math.PI * 2); g.fill(); g.restore(); } },
  snow: (g, r) => { g.lineWidth = 5; for (let i = 0; i < 3; i++) { g.save(); g.rotate(i * Math.PI / 3); g.beginPath(); g.moveTo(0, -r * 0.85); g.lineTo(0, r * 0.85); g.moveTo(-r * 0.25, -r * 0.6); g.lineTo(0, -r * 0.4); g.lineTo(r * 0.25, -r * 0.6); g.stroke(); g.restore(); } },
  note: (g, r) => { g.beginPath(); g.ellipse(-r * 0.25, r * 0.45, r * 0.3, r * 0.22, -0.4, 0, Math.PI * 2); g.fill(); g.fillRect(r * 0.0, -r * 0.8, r * 0.13, r * 1.25); g.beginPath(); g.moveTo(r * 0.1, -r * 0.8); g.quadraticCurveTo(r * 0.7, -r * 0.6, r * 0.55, -r * 0.2); g.lineWidth = 6; g.stroke(); },
  bubble: (g, r) => { g.lineWidth = 5; g.beginPath(); g.arc(0, 0, r * 0.7, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(-r * 0.25, -r * 0.25, r * 0.15, 0, Math.PI * 2); g.fill(); },
  bolt: (g, r) => { g.beginPath(); g.moveTo(r * 0.2, -r * 0.9); g.lineTo(-r * 0.45, r * 0.1); g.lineTo(-r * 0.02, r * 0.1); g.lineTo(-r * 0.25, r * 0.9); g.lineTo(r * 0.5, -r * 0.15); g.lineTo(r * 0.05, -r * 0.15); g.closePath(); g.fill(); },
  gem: (g, r) => { g.beginPath(); g.moveTo(0, -r * 0.85); g.lineTo(r * 0.65, -r * 0.2); g.lineTo(0, r * 0.9); g.lineTo(-r * 0.65, -r * 0.2); g.closePath(); g.fill(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-r * 0.65, -r * 0.2); g.lineTo(r * 0.65, -r * 0.2); g.moveTo(0, -r * 0.85); g.lineTo(0, r * 0.9); g.stroke(); },
  rainbow: (g, r) => { const cs = ['#ff4d4d', '#ffb84d', '#ffe94d', '#4dff88', '#4db8ff', '#b04dff']; g.lineWidth = r * 0.13; cs.forEach((c, i) => { g.strokeStyle = c; g.shadowColor = c; g.beginPath(); g.arc(0, r * 0.35, r * (0.85 - i * 0.13), Math.PI, 0); g.stroke(); }); },
};
export const patTex = k => (PAT_DRAW[k] ? tex('p_' + k, PAT_DRAW[k]) : null);

/** hoa văn vòng ấn trận (thay TEX.sigil) */
export function sigilTex(k) {
  if (!k || k === 'classic' || !SIGILS[k]) return null;
  return tex('s_' + k, (g, r) => {
    g.lineWidth = 10; g.beginPath(); g.arc(0, 0, r * 0.95, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 5; g.beginPath(); g.arc(0, 0, r * 0.8, 0, Math.PI * 2); g.stroke();
    if (k === 'flower') for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * Math.PI / 4); g.beginPath(); g.ellipse(0, -r * 0.42, r * 0.13, r * 0.34, 0, 0, Math.PI * 2); g.stroke(); g.restore(); }
    if (k === 'star') { g.beginPath(); for (let i = 0; i < 11; i++) { const a = -Math.PI / 2 + i * Math.PI * 4 / 5; g.lineTo(Math.cos(a) * r * 0.75, Math.sin(a) * r * 0.75); } g.stroke(); }
    if (k === 'hex') for (const q of [0.75, 0.45]) { g.beginPath(); for (let i = 0; i < 7; i++) { const a = i * Math.PI / 3; g.lineTo(Math.cos(a) * r * q, Math.sin(a) * r * q); } g.stroke(); }
    if (k === 'spiral') { g.beginPath(); for (let a = 0; a < Math.PI * 8; a += 0.1) { const q = r * 0.06 + a / (Math.PI * 8) * r * 0.7; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.stroke(); }
    g.beginPath(); g.arc(0, 0, r * 0.12, 0, Math.PI * 2); g.fill();
  }, 512);
}
