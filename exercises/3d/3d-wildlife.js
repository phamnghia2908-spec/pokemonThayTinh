/**
 * 3d-wildlife.js — Pokémon hoang dã tự do trên bản đồ 3D (kiểu Legends Arceus).
 *
 *  - Mỗi bản đồ ~30 con, thuộc ~15 loài hợp cảnh (biển nhiều hệ Nước, tuyết nhiều hệ Băng…).
 *    Dùng ít loài cho nhiều cá thể → ảnh động mỗi loài chỉ tải 1 lần, nhẹ cho điện thoại.
 *  - Độ hiếm khi xuất hiện: thường / ít gặp / hiếm / cực hiếm (trọng số bên dưới).
 *  - SAO (1–5★) tính theo CP chỉ số gốc — ĐÚNG công thức & mốc của pkm_egg.js.
 *  - Số câu cần để hạ tăng theo sao; con nào cũng thu phục được sau khi thắng (3d-capture.js).
 */
import { pokeInfo } from './3d-data.js';

// [id, độ hiếm]  c = thường · u = ít gặp · r = hiếm · e = cực hiếm
const POOLS = {
  '2': [ // Làng & đồng cỏ
    [16, 'c'], [19, 'c'], [10, 'c'], [13, 'c'], [161, 'c'], [396, 'c'], [399, 'c'], [263, 'c'],
    [25, 'u'], [133, 'u'], [43, 'u'], [52, 'u'],
    [1, 'r'], [4, 'r'], [7, 'r'],
    [143, 'e'],
  ],
  '3': [ // Bờ biển
    [72, 'c'], [98, 'c'], [118, 'c'], [129, 'c'], [278, 'c'], [120, 'c'], [116, 'c'], [90, 'c'],
    [54, 'u'], [79, 'u'], [86, 'u'], [222, 'u'],
    [131, 'r'], [147, 'r'], [258, 'r'],
    [130, 'e'],
  ],
  '4': [ // Núi tuyết
    [220, 'c'], [361, 'c'], [459, 'c'], [363, 'c'], [613, 'c'], [582, 'c'], [225, 'c'], [215, 'c'],
    [238, 'u'], [87, 'u'], [124, 'u'], [478, 'u'],
    [471, 'r'], [131, 'r'], [362, 'r'],
    [473, 'e'],
  ],
  '5': [ // Hẻm núi đá
    [74, 'c'], [27, 'c'], [50, 'c'], [66, 'c'], [104, 'c'], [328, 'c'], [322, 'c'], [551, 'c'],
    [95, 'u'], [58, 'u'], [77, 'u'], [111, 'u'],
    [246, 'r'], [443, 'r'], [142, 'r'],
    [248, 'e'],
  ],
  '6': [ // Vườn hoa
    [187, 'c'], [191, 'c'], [285, 'c'], [406, 'c'], [420, 'c'], [546, 'c'], [165, 'c'], [43, 'c'],
    [35, 'u'], [175, 'u'], [183, 'u'], [280, 'u'],
    [133, 'r'], [470, 'r'], [196, 'r'],
    [468, 'e'],
  ],
};
export const RARITY = {
  c: { w: 10, label: 'Thường', color: '#8fd0a0' },
  u: { w: 4, label: 'Ít gặp', color: '#5ab0ff' },
  r: { w: 1.2, label: 'Hiếm', color: '#c07aff' },
  e: { w: 0.4, label: 'Cực hiếm', color: '#ffcb05' },
};
export const WILD_COUNT = 30;
export const WILD_RESPAWN = 60;        // giây: con bị hạ / bị bắt xuất hiện lại chỗ khác
export const STAR_COLOR = ['#9aa7b8', '#8fd0a0', '#5ab0ff', '#c07aff', '#ff9a3a', '#ffcb05'];

/** Chọn 1 loài theo trọng số độ hiếm của bản đồ */
export function pickSpecies(classNum) {
  const pool = POOLS[classNum] || POOLS['2'];
  const total = pool.reduce((s, [, r]) => s + RARITY[r].w, 0);
  let x = Math.random() * total;
  for (const [id, r] of pool) { x -= RARITY[r].w; if (x <= 0) return { id, rarity: r }; }
  const [id, r] = pool[0];
  return { id, rarity: r };
}
export const poolOf = classNum => POOLS[classNum] || POOLS['2'];
export const speciesOf = classNum => (POOLS[classNum] || POOLS['2']).map(([id]) => id);

/** CP & sao theo chỉ số gốc — giống hệt pkm_egg.js */
export function cpFromStats(st) {
  const hp = st.hp ?? 50, atk = st.attack ?? st.atk ?? 50, def = st.defense ?? st.def ?? 50, sAtk = st['special-attack'] ?? st.sAtk ?? 50;
  return Math.round(hp * 15 + def * 17.6 + atk * 20 + sAtk * 28.8);
}
export function starsFromCP(cp) {
  if (cp >= 10000) return 5;
  if (cp >= 7500) return 4;
  if (cp >= 5000) return 3;
  if (cp >= 3000) return 2;
  return 1;
}
/** Số câu đúng cần để hạ theo sao: 1★–2★ đánh nhanh tại chỗ (1–2 lượt), 3★+ vào vòng đấu (3–5 lượt) */
export const HITS_BY_STARS = [1, 1, 2, 3, 4, 5];
export const QUICK_MAX_STARS = 2;
/** Tỉ lệ con hung dữ (chủ động lao vào tấn công) */
export const AGGRO_RATE = 0.3;

/** Thông tin hiển thị của 1 con (tên, hệ, sao) — dùng cache của pokeInfo */
export async function wildInfo(id) {
  const info = await pokeInfo(id);
  const cp = cpFromStats(info.stats || {});
  return { ...info, cp, stars: starsFromCP(cp) };
}
