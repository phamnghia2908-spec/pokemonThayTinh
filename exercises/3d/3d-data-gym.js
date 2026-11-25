/**
 * 3d-data-gym.js — NHÀ THI ĐẤU: huấn luyện viên, huy hiệu, thưởng. Sửa ở đây, không cần đụng code.
 *
 *  - Mỗi nhà thi trắc nghiệm TOÀN BỘ từ của lớp đó (Việt ↔ Anh, 4 lựa chọn), chia chặng 20 câu,
 *    tự lưu, làm tiếp hôm sau được. Hết các chặng mới tính % và trao huy hiệu.
 *  - Thưởng mỗi mức huy hiệu chỉ nhận 1 lần (lên thẳng Vàng thì nhận cả Đồng + Bạc + Vàng).
 */
export const STAGE_SIZE = 20;

export const BADGES = [
  { id: 'bronze',  name: 'Đồng',      min: 70,  dv: 50,  color: '#cd7f32', icon: '🥉' },
  { id: 'silver',  name: 'Bạc',       min: 80,  dv: 100, color: '#c9d1d9', icon: '🥈' },
  { id: 'gold',    name: 'Vàng',      min: 90,  dv: 200, color: '#f5c518', icon: '🥇' },
  { id: 'diamond', name: 'Kim cương', min: 100, dv: 400, color: '#7fe3ff', icon: '💎', rarePokemon: true },
];
export const BADGE_BY_ID = Object.fromEntries(BADGES.map((b, i) => [b.id, { ...b, i }]));
/** Không giành được Pokémon hiếm (túi đầy / trùng dòng) → đổi thành DV */
export const RARE_FALLBACK_DV = 300;

/** Huấn luyện viên từng nhà (theo lớp) — look: ngoại hình chibi, gear: trang phục, pkm: Pokémon đặc trưng */
export const LEADERS = {
  '2': { name: 'Thầy Lúa',  title: 'Đồng cỏ',          pkm: 3,   type: 'grass',    look: { g: 'm', skin: 1, hair: 1, style: 0 }, gear: { armor: 'armor_gold', cloak: 'cloak_gold', shoes: 'shoes_silver' } },
  '3': { name: 'Cô Sóng',   title: 'Bờ biển',          pkm: 131, type: 'water',    look: { g: 'f', skin: 2, hair: 5, style: 2 }, gear: { cloak: 'cloak_red', gloves: 'gloves_gold', earring: 'earring_gold' } },
  '4': { name: 'Thầy Tuyết', title: 'Núi tuyết',       pkm: 473, type: 'ice',      look: { g: 'm', skin: 0, hair: 3, style: 1 }, gear: { helmet: 'helmet_silver', armor: 'armor_silver', cloak: 'cloak_purple' } },
  '5': { name: 'Cô Đá',     title: 'Hẻm núi đá đỏ',    pkm: 248, type: 'rock',     look: { g: 'f', skin: 3, hair: 4, style: 0 }, gear: { armor: 'armor_red', gloves: 'gloves_orange', belt: 'belt_red' } },
  '6': { name: 'Cô Hoa',    title: 'Vườn hoa thần tiên', pkm: 282, type: 'fairy',  look: { g: 'f', skin: 0, hair: 3, style: 1 }, gear: { cloak: 'cloak_rainbow', earring: 'earring_purple', shoes: 'shoes_purple' } },
};

/** Bảng xếp hạng: điểm huy hiệu = tổng theo mức (Kim cương nặng nhất) */
export const BADGE_POINTS = { bronze: 1, silver: 2, gold: 3, diamond: 5 };
