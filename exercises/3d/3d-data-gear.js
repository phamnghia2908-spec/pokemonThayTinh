/**
 * 3d-data-gear.js — TRANG PHỤC người huấn luyện: 8 ô × 6 hạng + MỘT cách tính chỉ số duy nhất.
 *
 *  - Dữ liệu đồ đã mua giữ nguyên như bản 2D: pkm_owned_ids (mảng id), pkm_equipped ({ ô: id }),
 *    pkm_global_dv (điểm Danh vọng). Id dạng "<ô>_<hạng>", VD "helmet_gold".
 *  - Cách tính chỉ số (giống trận đấu cũ pkm_battle.js — nay gom về 1 chỗ):
 *      Bóng, Găng tay  → Tấn công + Kỹ năng
 *      Giáp thân, Khuyên tai → Phòng thủ
 *      Giáp mũ, Giày  → Sinh lực
 *      Áo choàng, Thắt lưng → Kỹ năng
 *  - Đấu với bạn (1v1, 2v2) KHÔNG tính trang phục. Đánh quái + nhà thi đấu mới tính.
 */
export const RANKS = [
  { id: 'silver',  name: 'Bạc',      bonus: 0.02, price: 100,  color: '#c9d1d9', dark: '#8a949e', glow: 0 },
  { id: 'gold',    name: 'Vàng',     bonus: 0.03, price: 250,  color: '#f5c518', dark: '#b8860b', glow: 0.15 },
  { id: 'red',     name: 'Đỏ',       bonus: 0.04, price: 500,  color: '#e8423a', dark: '#9b1c16', glow: 0.25 },
  { id: 'orange',  name: 'Cam',      bonus: 0.05, price: 1000, color: '#ff9a1f', dark: '#b85c00', glow: 0.35 },
  { id: 'purple',  name: 'Tím',      bonus: 0.06, price: 2000, color: '#a35cff', dark: '#5b2a9e', glow: 0.5 },
  { id: 'rainbow', name: 'Cầu vồng', bonus: 0.07, price: 4000, color: '#ff5fa2', dark: '#5b8cff', glow: 0.7, rainbow: true },
];
import { UPGRADE_FULL_CREDIT } from './3d-data-economy.js';
export const RANK_BY_ID = Object.fromEntries(RANKS.map((r, i) => [r.id, { ...r, i }]));

export const SLOTS = [
  { id: 'helmet',  name: 'Mũ',         icon: '⛑️', stats: ['hp'],         label: 'Sinh lực' },
  { id: 'armor',   name: 'Áo giáp',    icon: '🦺', stats: ['def'],        label: 'Phòng thủ' },
  { id: 'cloak',   name: 'Áo choàng',  icon: '🧣', stats: ['sAtk'],       label: 'Kỹ năng' },
  { id: 'gloves',  name: 'Găng tay',   icon: '🧤', stats: ['atk', 'sAtk'], label: 'Tấn công + Kỹ năng' },
  { id: 'belt',    name: 'Thắt lưng',  icon: '🎗️', stats: ['sAtk'],       label: 'Kỹ năng' },
  { id: 'shoes',   name: 'Giày',       icon: '👟', stats: ['hp'],         label: 'Sinh lực' },
  { id: 'earring', name: 'Khuyên tai', icon: '💎', stats: ['def'],        label: 'Phòng thủ' },
  { id: 'weapon',  name: 'Bóng',       icon: '🔴', stats: ['atk', 'sAtk'], label: 'Tấn công + Kỹ năng' },
];
export const SLOT_BY_ID = Object.fromEntries(SLOTS.map(s => [s.id, s]));
export const STAT_NAMES = { atk: 'Tấn công', def: 'Phòng thủ', hp: 'Sinh lực', sAtk: 'Kỹ năng' };

/** Bán lại được nửa giá */
export const SELL_RATE = 0.5;

export function itemOf(id) {
  const m = /^([a-z]+)_([a-z]+)$/.exec(String(id || ''));
  if (!m || !SLOT_BY_ID[m[1]] || !RANK_BY_ID[m[2]]) return null;
  const s = SLOT_BY_ID[m[1]], r = RANK_BY_ID[m[2]];
  return { id, slot: s, rank: r, name: `${s.name} ${r.name}`, price: r.price, bonus: r.bonus };
}
export const ALL_ITEMS = SLOTS.flatMap(s => RANKS.map(r => itemOf(`${s.id}_${r.id}`)));

// ───────────────────────── Lưu trữ (giữ khoá cũ của bản 2D) ─────────────────────────
const J = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch (e) { return d; } };
export const getDV = () => parseInt(localStorage.getItem('pkm_global_dv'), 10) || 0;
export const getOwned = () => { const o = J('pkm_owned_ids', []); return Array.isArray(o) ? o : []; };
export const getEquipped = () => { const e = J('pkm_equipped', {}); return e && typeof e === 'object' ? e : {}; };
const save = () => { try { window.savePkmProgressToFirebase?.(); } catch (e) { /* lưu sau cũng được */ } };

/**
 * Nâng hạng: đã có món cùng ô nhưng hạng THẤP hơn → món cao nhất trong số đó được đổi (trừ đủ giá).
 * → { from: item cũ, credit: số DV được trừ, cost: số DV phải trả } hoặc null
 */
export function upgradeOf(id) {
  const it = itemOf(id); if (!it || !UPGRADE_FULL_CREDIT) return null;
  const lower = getOwned().map(itemOf).filter(o => o && o.slot.id === it.slot.id && o.rank.i < it.rank.i).sort((a, b) => b.rank.i - a.rank.i)[0];
  return lower ? { from: lower, credit: lower.price, cost: it.price - lower.price } : null;
}
export const costOf = id => { const it = itemOf(id), up = upgradeOf(id); return it ? (up ? up.cost : it.price) : 0; };

export function buy(id) {
  const it = itemOf(id); if (!it) return { ok: false, reason: 'Không có món này.' };
  let owned = getOwned();
  if (owned.includes(id)) return { ok: false, reason: 'Bạn đã có món này rồi.' };
  const up = upgradeOf(id), cost = up ? up.cost : it.price;
  const dv = getDV();
  if (dv < cost) return { ok: false, reason: `Cần ${cost} DV (bạn có ${dv} DV).` };
  localStorage.setItem('pkm_global_dv', dv - cost);
  if (up) {                                     // món cũ được đổi lấy món mới
    owned = owned.filter(x => x !== up.from.id);
    const eq = getEquipped();
    if (eq[it.slot.id] === up.from.id) { delete eq[it.slot.id]; localStorage.setItem('pkm_equipped', JSON.stringify(eq)); }
  }
  owned.push(id); localStorage.setItem('pkm_owned_ids', JSON.stringify(owned));
  save();
  return { ok: true, dv: dv - cost, up };
}
export function sell(id) {
  const it = itemOf(id); if (!it) return { ok: false };
  const owned = getOwned(); if (!owned.includes(id)) return { ok: false };
  const eq = getEquipped();
  if (eq[it.slot.id] === id) { delete eq[it.slot.id]; localStorage.setItem('pkm_equipped', JSON.stringify(eq)); }
  localStorage.setItem('pkm_owned_ids', JSON.stringify(owned.filter(x => x !== id)));
  const back = Math.floor(it.price * SELL_RATE);
  localStorage.setItem('pkm_global_dv', getDV() + back);
  save();
  return { ok: true, back };
}
export function equip(id) {
  const it = itemOf(id); if (!it || !getOwned().includes(id)) return false;
  const eq = getEquipped(); eq[it.slot.id] = id;
  localStorage.setItem('pkm_equipped', JSON.stringify(eq)); save();
  return true;
}
export function unequip(slotId) {
  const eq = getEquipped(); if (!eq[slotId]) return false;
  delete eq[slotId]; localStorage.setItem('pkm_equipped', JSON.stringify(eq)); save();
  return true;
}

/** Cộng chỉ số từ trang phục: { atk, def, hp, sAtk } (tỉ lệ, VD 0.05 = +5%) */
export function gearBonus(eq = getEquipped()) {
  const b = { atk: 0, def: 0, hp: 0, sAtk: 0 };
  Object.values(eq || {}).forEach(id => { const it = itemOf(id); if (it) it.slot.stats.forEach(s => { b[s] += it.bonus; }); });
  return b;
}
/** Ngoại hình trang phục gửi cho bạn online: { ô: số hạng 1..6 } (0/thiếu = không mặc) */
export function gearLook(eq = getEquipped()) {
  const o = {};
  for (const [slot, id] of Object.entries(eq || {})) { const it = itemOf(id); if (it && it.slot.id === slot) o[slot] = it.rank.i + 1; }
  return o;
}
export function gearFromLook(o) {
  const eq = {};
  for (const s of SLOTS) { const n = o && o[s.id] | 0; if (n >= 1 && n <= RANKS.length) eq[s.id] = `${s.id}_${RANKS[n - 1].id}`; }
  return eq;
}
