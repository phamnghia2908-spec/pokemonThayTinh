/**
 * 3d-bagrules.js — Luật Túi mới (chốt 01/12/2026, chỉ bản 3D; bản 2D sửa sau)
 *
 *  - Bắt được con nào cũng về DẠNG ĐẦU TIÊN, Lv.1 (bắt Charizard → nhận Charmander Lv.1).
 *  - Túi có SLOT_BASE ô, cứ qua SLOT_PER bài thì mở thêm 1 ô.
 *  - Pokémon cũ (chưa có cờ v3) được đưa về dạng đầu Lv.1 một lần, ĐỀN BÙ: toàn bộ EXP đã dùng để lên cấp
 *    + 1 Đá Tiến Hoá cho mỗi bước đã tiến hoá bằng đá. Con đi cùng / đội hình giữ nguyên.
 *  - Nhiều con hơn số ô → người chơi chọn con giữ lại (3d-game.js mở bảng chọn), con còn lại thả
 *    và nhận DV bằng ĐÚNG giá bóng đã ném (gấp đôi khi tự thả).
 *  Cờ v3 nằm ngay trong từng con (lưu cùng pkm_inventory lên Firebase) nên đổi máy không bị chuyển 2 lần.
 */
import '../pkm_evolution_data.js';
import '../pkm_level_rules.js';
import { species } from './3d-data-species.js';
import { wildInfo } from './3d-wildlife.js';
import { testSlots } from './3d-tester.js';

export const SLOT_BASE = 4;
export const SLOT_PER = 15;
const CATCH_COST = [0, 10, 15, 25, 35, 50];

const readInv = () => { try { return JSON.parse(localStorage.getItem('pkm_inventory')) || []; } catch (e) { return []; } };
const saveInv = inv => { localStorage.setItem('pkm_inventory', JSON.stringify(inv)); try { window.savePkmProgressToFirebase?.(); } catch (e) { /* lưu sau */ } };
const num = k => parseInt(localStorage.getItem(k), 10) || 0;
const add = (k, n) => localStorage.setItem(k, String(Math.max(0, num(k) + n)));
const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;

/** Số bài đã qua (không tính Trùm) */
export function passedCount() {
  let p = [];
  try { p = JSON.parse(localStorage.getItem('pkm_passed_maps')) || []; } catch (e) { /* */ }
  return new Set(p.filter(id => id && !String(id).startsWith('BOSS'))).size;
}
export const slotCount = () => SLOT_BASE + Math.floor(passedCount() / SLOT_PER) + testSlots();   // + ô thêm của nick thử (3d-tester.js)
/** Còn bao nhiêu bài nữa thì mở ô tiếp */
export const toNextSlot = () => SLOT_PER - (passedCount() % SLOT_PER);

let PRE = null;
function prevOf(id) {
  if (!PRE) { PRE = {}; Object.entries(window.PKM_EVO || {}).forEach(([from, list]) => (list || []).forEach(([to, , lv]) => { PRE[to] = { from: Number(from), stone: !lv }; })); }
  return PRE[id];
}
/** Dạng đầu tiên của dòng tiến hoá */
export function baseOf(id) {
  let cur = Number(id), g = 0;
  while (prevOf(cur) && g++ < 6) cur = prevOf(cur).from;
  return cur;
}
/** Số bước tiến hoá bằng đá từ dạng đầu tới loài id */
function stoneSteps(id) {
  let cur = Number(id), n = 0, g = 0;
  while (prevOf(cur) && g++ < 6) { if (prevOf(cur).stone) n++; cur = prevOf(cur).from; }
  return n;
}
/** Tổng EXP đã dùng để đi từ Lv.1 lên lv (theo bảng giá hiện tại) */
const expSpent = lv => (window.PKM_RULES ? window.PKM_RULES.costFor(1, Math.max(0, (lv || 1) - 1)) : 0);

/** Dữ liệu dạng đầu cho 1 con (chỉ số, hệ, sao, tên) */
export async function baseRecord(id) {
  const b = baseOf(id), sp = species(b);
  const info = await wildInfo(b);
  const st = info.stats || {};
  return {
    id: b,
    name: cap(sp?.name || info.name || 'pokemon'),
    type: info.type || 'normal',
    baseStats: { hp: st.hp ?? 50, atk: st.attack ?? 50, def: st.defense ?? 50, sAtk: st['special-attack'] ?? 50 },
    height: info.height || 10,
    stars: sp?.stars || info.stars || 1,
  };
}

/** Có con nào cần chuyển (thiếu cờ v3)? */
export const needsMigrate = () => readInv().some(p => !p.v3);

/**
 * Chuyển các con chưa có cờ v3 về dạng đầu Lv.1 + đền bù. Chỉ chạy khi dữ liệu đã đồng bộ hệ cấp (PKM_RULES.ready()).
 * → { n, exp, stones, list:[{from,to}] } hoặc null
 */
export async function migrateBag() {
  const R = window.PKM_RULES;
  if (!R || !R.ready()) return null;
  const todo = readInv().filter(p => !p.v3);
  if (!todo.length) return null;
  const recs = {};
  for (const p of todo) {
    try { recs[p.uid] = await baseRecord(p.id); } catch (e) { return null; }     // mạng lỗi → để lần sau
  }
  const inv = readInv();
  let exp = 0, stones = 0, n = 0; const list = [];
  for (const p of inv) {
    if (p.v3 || !recs[p.uid]) continue;
    const r = recs[p.uid], lv = parseInt(p.lv, 10) || 1;
    exp += expSpent(lv);
    stones += stoneSteps(p.id);
    if (Number(p.id) !== r.id || lv > 1) { n++; list.push({ from: `${p.name} Lv.${lv}`, to: r.name }); }
    Object.assign(p, { id: r.id, name: r.name, type: r.type, baseStats: r.baseStats, height: r.height, stars: r.stars, lv: 1, exp: 0, v3: true, evolution_url: undefined, nextEvo: null });
  }
  if (exp) add('pkm_global_exp', exp);
  if (stones) add('pkm_evo_stones', stones);
  saveInv(inv);
  return { n, exp, stones, list };
}

/** DV nhận khi buộc thả do thiếu ô = đúng giá bóng theo sao */
export const overflowRefund = pk => CATCH_COST[Math.max(1, Math.min(6, pk.stars || 1))] || 10;
/** Giữ lại các con có uid trong keep, thả phần còn lại (đền bù DV) → { released, dv } */
export function keepOnly(keep) {
  const inv = readInv(), set = new Set(keep);
  const out = inv.filter(p => !set.has(p.uid)), stay = inv.filter(p => set.has(p.uid));
  const dv = out.reduce((s, p) => s + overflowRefund(p), 0);
  if (dv) add('pkm_global_dv', dv);
  // đội hình: xếp lại vị trí 1..n theo thứ tự cũ
  stay.filter(p => p.inTeam).sort((a, b) => (a.position || 9) - (b.position || 9)).forEach((p, i) => { p.position = i + 1; });
  saveInv(stay);
  return { released: out, dv };
}
