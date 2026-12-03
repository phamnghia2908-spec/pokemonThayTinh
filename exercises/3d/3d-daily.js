/**
 * 3d-daily.js — Pokémon ĐỔI MỖI NGÀY cho cả bản đồ (chốt 29/11).
 *
 *  - Cùng 1 ngày (giờ Việt Nam) mọi người chơi thấy cùng loài: chọn bằng số ngẫu nhiên "gieo hạt"
 *    theo ngày, không cần server.
 *  - Pokémon của bài và Trùm: chỉ 1★–3★, không huyền thoại, theo hệ hợp với khu.
 *  - Hoang dã mỗi khu: thường 1–2★, ít gặp 2–3★, hiếm 3★, cực hiếm 4★ (tỉ lệ thấp).
 *  - Vùng hoang dã vành ngoài: thêm Pokémon huyền thoại 4★ (rất hiếm) và 5★ (cực kỳ hiếm).
 *  - Chỉnh hệ theo khu, số loài mỗi mức ở bảng dưới.
 */
import { species, SPECIES_COUNT } from './3d-data-species.js';

/** Hệ hợp với từng khu (lớp) */
export const ZONE_TYPES = {
  '2': ['normal', 'grass', 'bug', 'flying', 'electric'],      // Đồng cỏ
  '3': ['water', 'normal', 'flying', 'electric'],             // Bờ biển
  '4': ['ice', 'water', 'steel', 'normal'],                   // Núi tuyết
  '5': ['rock', 'ground', 'fire', 'fighting', 'poison'],      // Hẻm đá đỏ
  '6': ['fairy', 'grass', 'psychic', 'bug', 'poison'],        // Vườn hoa
};
/** Số loài hoang dã mỗi ngày ở 1 khu, theo mức hiếm: [độ hiếm, sao cho phép, số loài] */
// 03/12: bỏ 4★ khỏi hoang dã ngẫu nhiên — mỗi khu mỗi ngày chỉ 1 con 4★ duy nhất (3d-world.js)
const WILD_PLAN = [['c', [1, 2], 8], ['u', [2, 3], 4], ['r', [3], 3]];
const MAX_ID = 905;   // loài có ảnh động ổn định

/** Ngày hôm nay theo giờ Việt Nam (YYYY-MM-DD) */
export function dayKey() {
  try { return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }); }
  catch (e) { return new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); }
}
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
/** Bộ số ngẫu nhiên gieo hạt: cùng hạt → cùng dãy số trên mọi máy */
export function seeded(...parts) {
  let a = hash(parts.join('|'));
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const shuffle = (arr, rnd) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** Danh sách loài hợp khu (không huyền thoại) theo số sao */
const _cand = new Map();
function candidates(cls, starsList, onlyTypes = null) {
  const key = cls + ':' + starsList.join(',') + ':' + (onlyTypes || []).join(',');
  if (_cand.has(key)) return _cand.get(key);
  const types = onlyTypes || ZONE_TYPES[cls] || ZONE_TYPES['2'], out = [];
  for (let id = 1; id <= Math.min(MAX_ID, SPECIES_COUNT); id++) {
    const s = species(id);
    if (!s || s.legend || !starsList.includes(s.stars)) continue;
    // hệ chính hợp khu → 2 phiếu; chỉ hệ phụ hợp → 1 phiếu (ưu tiên đúng chất khu)
    if (types.includes(s.types[0])) out.push(id, id); else if (s.types.some(t => types.includes(t))) out.push(id);
  }
  _cand.set(key, out);
  return out;
}
function pickN(list, n, rnd, used) {
  const out = [];
  for (const id of shuffle(list, rnd)) { if (out.length >= n) break; if (used.has(id)) continue; used.add(id); out.push(id); }
  return out;
}

/** Hoang dã hôm nay của 1 khu: [[id, độ hiếm], ...] */
const _wild = new Map();
export function dailyWildPool(cls) {
  const key = dayKey() + cls;
  if (_wild.has(key)) return _wild.get(key);
  const rnd = seeded('wild', dayKey(), cls), used = new Set(), pool = [];
  for (const [r, st, n] of WILD_PLAN) pickN(candidates(cls, st), n, rnd, used).forEach(id => pool.push([id, r]));
  _wild.set(key, pool);
  return pool;
}

/** 03/12: mỗi khu mỗi ngày đúng 1 con 4★ (không huyền thoại) — chỗ đứng & ai bắt được: 3d-shared.js + 3d-game.js */
export function daily4Star(cls) {
  const L = candidates(cls, [4]);
  if (!L.length) return 0;
  const rnd = seeded('u4', dayKey(), cls);
  return L[Math.floor(rnd() * L.length)];
}
/** 03/12: Huyền thoại 5★ — cứ 2 ngày 1 con duy nhất trên cả bản đồ, ở 1 khu ngẫu nhiên. → { pk, id, cls } */
export function legend5(pk) {
  const rnd = seeded('l5', String(pk)), L = [];
  for (let id = 1; id <= MAX_ID; id++) { const s = species(id); if (s && s.legend && s.stars === 5) L.push(id); }
  const id = L[Math.floor(rnd() * L.length)] || 0;
  const cls = ['2', '3', '4', '5', '6'][Math.floor(rnd() * 5)];
  return { pk, id, cls };
}
/** (cũ) Huyền thoại ngẫu nhiên ở Vùng hoang dã — 03/12: TẮT, thay bằng legend5() (1 con / 2 ngày) */
let _legend = null;
export function dailyLegendPool() {
  if (true) return [];
  if (_legend && _legend.day === dayKey()) return _legend.pool;
  const rnd = seeded('legend', dayKey()), l4 = [], l5 = [];
  for (let id = 1; id <= MAX_ID; id++) { const s = species(id); if (s && s.legend && s.stars === 4) l4.push(id); if (s && s.stars === 5) l5.push(id); }
  const pool = [...shuffle(l4, rnd).slice(0, 3).map(id => [id, 'L']), ...shuffle(l5, rnd).slice(0, 1).map(id => [id, 'X'])];
  _legend = { day: dayKey(), pool };
  return pool;
}

/**
 * Pokémon của bài + Trùm hôm nay cho 1 lớp (gán thẳng vào node.pokeId).
 * Bài: 1★–3★ (ít 3★ hơn); Trùm: 3★. Không trùng nhau trong cùng lớp.
 */
export function assignLessonPokemon(cls, nodes) {
  const rnd = seeded('lesson', dayKey(), cls), used = new Set();
  const low = shuffle(candidates(cls, [1, 2]), rnd), mid = shuffle(candidates(cls, [3]), rnd);
  // Trùm trước để lấy những con 3★ đầu danh sách
  for (const n of nodes) if (n.type === 'boss') { const id = mid.find(i => !used.has(i)); if (id) { used.add(id); n.pokeId = id; } }
  for (const n of nodes) {
    if (n.type === 'boss') continue;
    const src = rnd() < 0.3 ? mid : low;    // ~30% bài ra con 3★
    const id = src.find(i => !used.has(i)) || low.find(i => !used.has(i)) || mid.find(i => !used.has(i));
    if (id) { used.add(id); n.pokeId = id; }
  }
  return nodes;
}

/** Pokémon hệ Nước hôm nay (bơi ngoài xa bờ, 30/11): mỗi khu một bộ riêng */
const WATER_PLAN = [['c', [1, 2], 5], ['u', [2, 3], 3], ['r', [3], 2]];   // 03/12: bỏ 4★ (chỉ còn 1 con 4★/khu/ngày)
const _water = new Map();
export function dailyWaterPool(cls) {
  const key = dayKey() + 'w' + cls;
  if (_water.has(key)) return _water.get(key);
  const rnd = seeded('water', dayKey(), cls), used = new Set(), pool = [];
  for (const [r, st, n] of WATER_PLAN) pickN(candidates(cls, st, ['water']), n, rnd, used).forEach(id => pool.push([id, r]));
  _water.set(key, pool);
  return pool;
}

/** Danh sách loài hợp khu theo số sao (không huyền thoại) — dùng cho NPC Hội quán (3d-data-guild.js) */
export function zonePool(cls, starsList) { return [...new Set(candidates(cls, starsList))]; }
