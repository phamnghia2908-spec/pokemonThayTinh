/**
 * 3d-data-world.js — SỐ LIỆU của thế giới mở (sửa ở đây, không cần đụng code).
 *
 *  - Thế giới vuông 960 m, NỐI VÒNG (đi hết mép này sang mép đối diện).
 *  - Quảng trường ở giữa (0, 0); 5 khu xếp vòng quanh như cánh hoa; ngoài cùng là Vùng hoang dã.
 *  - Mỗi khu: màu đất / cỏ / đá, kiểu địa hình, loại cây, hoa, mật độ.
 *  - 5 mức đồ họa: Siêu chi tiết → Siêu nhẹ.
 */
export { WORLD } from './3d-world-noise.js';

export const CHUNK = 48;                    // mỗi mảnh đất 48 × 48 m (960 / 48 = 20 mảnh mỗi cạnh)
export const WATER_Y = -0.55;               // mặt nước chung (biển, hồ)

export const PLAZA = { x: 0, z: 0, r: 70 };  // 03/12: quảng trường → THÀNH PHỐ (46 → 70 m)
export const ZONE_RING = 270;               // tâm các khu cách quảng trường bao xa
export const ZONE_R = 135;                  // bán kính mỗi khu

/** 5 khu theo lớp — thứ tự quanh quảng trường (bắt đầu từ phía trên bản đồ, theo chiều kim đồng hồ) */
export const ZONES = [
  {
    cls: '2', key: 'grass', name: 'Đồng cỏ', en: 'Meadow', icon: '🌾', mini: '#7cc85a',
    profile: 'meadow',
    ground: { a: '#5f8f2e', b: '#9bb84a', c: '#3f6b22', dirt: '#a9915f', path: '#b49a66', rock: ['#7b7466', '#5a554b', '#9a9282'] },
    grass: { a: '#79a23a', b: '#c9c96a', c: '#4a7f2c', density: 1, height: 1 },
    trees: { pine: 0.55, broad: 0.45 }, treeDensity: 0.32,
    flowers: ['#ffd83a', '#ffffff', '#f2b5d4', '#ffe25a'], flowerDensity: 0.5,
    rocks: 0.25,
  },
  {
    cls: '3', key: 'beach', name: 'Bờ biển', en: 'Seaside', icon: '🏖️', mini: '#f0cf7a',
    profile: 'coast',
    ground: { a: '#6fae3e', b: '#9cc657', c: '#4f8f2f', dirt: '#e6d3a3', path: '#e2cf9c', sand: '#ead9ab', wetSand: '#c9b27e', rock: ['#9b9488', '#77705f', '#b3ab9b'] },
    grass: { a: '#7fb341', b: '#c7d46e', c: '#5a9630', density: 0.75, height: 0.85 },
    trees: { palm: 0.75, broad: 0.25 }, treeDensity: 0.2,
    flowers: ['#ff7a5a', '#ffd23a', '#ffffff'], flowerDensity: 0.25,
    rocks: 0.3,
  },
  {
    cls: '4', key: 'snow', name: 'Núi tuyết', en: 'Snow Peaks', icon: '🏔️', mini: '#cfefff',
    profile: 'mountain',
    ground: { a: '#e9eff5', b: '#f7fafc', c: '#d5dee8', dirt: '#b9c3cf', path: '#c9b89a', rock: ['#7f8a99', '#5e6878', '#a3adba'] },
    grass: { a: '#8aa37a', b: '#b9c9a8', c: '#6f8a62', density: 0.25, height: 0.6 },
    trees: { snowpine: 1 }, treeDensity: 0.28,
    flowers: ['#ffffff', '#cfe6ff'], flowerDensity: 0.08,
    rocks: 0.45, snow: true,
  },
  {
    cls: '5', key: 'canyon', name: 'Hẻm núi đá đỏ', en: 'Red Canyon', icon: '🏜️', mini: '#ff8a3c',
    profile: 'mesa',
    ground: { a: '#c9874f', b: '#d9a06a', c: '#b8713e', dirt: '#e0b27e', path: '#e8c08c', rock: ['#a0522d', '#c46a3c', '#7a3b22'] },
    grass: { a: '#a7a050', b: '#cfc178', c: '#8c8a42', density: 0.2, height: 0.7 },
    trees: { dead: 0.5, cactus: 0.5 }, treeDensity: 0.07,
    flowers: ['#ffcf4a', '#ff7a3a'], flowerDensity: 0.06,
    rocks: 0.6,
  },
  {
    cls: '6', key: 'flower', name: 'Vườn hoa thần tiên', en: 'Fairy Garden', icon: '🌸', mini: '#ff7ac0',
    profile: 'garden',
    ground: { a: '#6fb84a', b: '#a6d468', c: '#4f9a3a', dirt: '#c9a978', path: '#e6cfa6', rock: ['#a59cae', '#857c90', '#c2b8cc'] },
    grass: { a: '#7cc04a', b: '#d2e07a', c: '#5aa83c', density: 0.9, height: 0.9 },
    trees: { blossom: 0.6, round: 0.4 }, treeDensity: 0.26,
    flowers: ['#ff9ccf', '#c58cff', '#ffffff', '#ffd23a', '#ff6fa8', '#8fd0ff'], flowerDensity: 1.4,
    rocks: 0.15,
  },
];

/** Vùng hoang dã (giữa các khu và vành ngoài) */
export const WILD = {
  key: 'wild', name: 'Vùng hoang dã', en: 'Wilds', icon: '🌲', mini: '#3f7a3a',
  profile: 'wild',
  ground: { a: '#4d7a30', b: '#6f9a3e', c: '#36602a', dirt: '#8c7a55', path: '#9c8a62', rock: ['#6f6a60', '#55514a', '#8a857a'] },
  grass: { a: '#6a9a34', b: '#a9b85a', c: '#3f7428', density: 1, height: 1.15 },
  trees: { pine: 0.6, broad: 0.4 }, treeDensity: 0.55,
  flowers: ['#ffffff', '#ffd83a'], flowerDensity: 0.2,
  rocks: 0.35,
};
export const PLAZA_BIOME = {
  key: 'plaza', name: 'Quảng trường', en: 'Plaza', icon: '🏛️', mini: '#e8dcc4',
  ground: { a: '#7fae45', b: '#a3c25c', c: '#5f9038', dirt: '#cfc6b4', path: '#d8cfbc', rock: ['#9a958a', '#7d786e', '#b6b1a6'] },
  grass: { a: '#7fae45', b: '#c3d266', c: '#5a9636', density: 0.7, height: 0.8 },
};

/** Pokémon chỉ ra BAN ĐÊM (mọi khu; ban đêm ~40% con mới xuất hiện lấy từ đây) — [id, độ hiếm] */
export const NIGHT_POOL = [
  [41, 'c'], [163, 'c'], [198, 'c'], [92, 'c'], [353, 'c'], [355, 'c'],
  [42, 'u'], [164, 'u'], [200, 'u'], [425, 'u'], [302, 'u'],
  [93, 'r'], [197, 'r'], [359, 'r'],
  [94, 'e'],
];
export const NIGHT_SHARE = 0.4;

/** Cổng điện: 5 cổng ở vùng hoang dã giữa các khu + 1 cổng giữa quảng trường */
export const GATE_RING = 352;

// ── Đường bài trong mỗi khu ──
export const NODE_SPACING = 10.5;           // khoảng cách 2 bài liên tiếp trên đường
export const ROW_GAP = 24;                  // khoảng cách các hàng đường uốn khúc

// ── 5 mức đồ họa ──
//  pr: độ nét tối đa · view: số mảnh nhìn quanh (bán kính) · near: bán kính (mảnh) vẽ cây chi tiết
//  grassR / grassD: bán kính (m) và mật độ (khóm/m²) cỏ · shadow: cỡ bóng đổ (0 = tắt)
//  trees: hệ số mật độ cây · fog: tầm xa của sương (m)
export const GFX = {
  ultra: { label: 'Siêu chi tiết', short: 'S.CT', pr: 2, view: 4, near: 1.6, grassR: 34, grassD: 4, shadow: 2048, trees: 1, flowers: 1, fog: 240, ground: 1 },
  high:  { label: 'Chi tiết', short: 'CT', pr: 1.75, view: 3, near: 1.2, grassR: 26, grassD: 3, shadow: 1024, trees: 0.9, flowers: 0.9, fog: 190, ground: 1 },
  mid:   { label: 'Vừa', short: 'Vừa', pr: 1.5, view: 3, near: 1, grassR: 18, grassD: 2.2, shadow: 0, trees: 0.7, flowers: 0.6, fog: 150, ground: 2 },
  low:   { label: 'Nhẹ', short: 'Nhẹ', pr: 1, view: 2, near: 0.8, grassR: 12, grassD: 1.5, shadow: 0, trees: 0.5, flowers: 0.35, fog: 110, ground: 2 },
  xlow:  { label: 'Siêu nhẹ', short: 'S.Nhẹ', pr: 0.75, view: 2, near: 0.6, grassR: 0, grassD: 0, shadow: 0, trees: 0.35, flowers: 0, fog: 85, ground: 4 },
};
export const GFX_ORDER = ['ultra', 'high', 'mid', 'low', 'xlow'];

/** Tâm 1 khu (toạ độ canon) */
export function zoneCenter(i) {
  const a = -Math.PI / 2 + i * (Math.PI * 2 / ZONES.length);
  return { x: Math.cos(a) * ZONE_RING, z: Math.sin(a) * ZONE_RING, a };
}
ZONES.forEach((z, i) => { const c = zoneCenter(i); z.x = c.x; z.z = c.z; z.angle = c.a; z.index = i; });
export const zoneByClass = cls => ZONES.find(z => z.cls === cls);
