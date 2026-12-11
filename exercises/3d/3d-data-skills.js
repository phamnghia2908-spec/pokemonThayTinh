/**
 * 3d-data-skills.js — LUẬT dùng chiêu theo hạng (sửa ở đây, không cần đụng code).
 *
 *  Gói chiêu: thêm file vào thư mục là game tự nhận (thiếu file nào thì bỏ qua):
 *    3d-skill-light.js · 3d-skill-medium.js · 3d-skill-heavy.js · 3d-skill-mega.js
 *  Trong mỗi file: registerSkill('<hệ>_<tên>', { name, short, type: '<hệ>', tier: 'light|medium|heavy|mega', icon }, async ctx => {...})
 *
 *  Trận đấu (vòng đấu / bài / Trùm / người với người):
 *    Chỉ còn HỒI CHIÊU (không cần đúng liên tiếp): dùng xong phải chờ N lượt
 *    mega 4 · nặng 3 · vừa 2 · nhẹ 1 · tự do (chiêu chung) 1 — số ở TIER_RULES bên dưới.
 *    Bảng chọn xếp Mega → Nặng → Vừa → Nhẹ → Tự do; hết giờ không chọn → tự lấy chiêu MẠNH nhất đang dùng được;
 *    trả lời sai → đánh hụt bằng chiêu YẾU nhất (đỡ phí chiêu mạnh).
 *  Đánh nhanh tại chỗ (quái 1–2★): mỗi câu đúng ra 1 chiêu BẤT KỲ trong cả chuỗi, không giới hạn.
 *  Đấu với bạn: cùng luật, máy chủ kiểm tra lại (server-skills.js). 10/12: chiêu của mình = chiêu CÂY đã chọn (3d-tree-battle.js).
 *  TIER_DMG: chiêu càng mạnh càng nhiều sát thương. Đổi số ở đây thì nhớ đổi cả TIER_DMG trong server-skills.js (máy chủ).
 *  Tên chiêu nên kết thúc bằng _light / _medium / _heavy / _mega (server dựa vào đó để nhận hạng).
 */
export const SKILL_FILES = ['./3d-skill-light.js', './3d-skill-medium.js', './3d-skill-heavy.js', './3d-skill-mega.js'];

// HỒI CHIÊU (số lượt phải chờ sau khi dùng) — không cần trả lời đúng liên tiếp.
// shared = chiêu chung ("tự do"). Đổi số ở đây thì đổi cả CD trong server-skills.js (máy chủ).
export const TIER_RULES = {
  light: { cooldown: 1 },
  medium: { cooldown: 2 },
  heavy: { cooldown: 3 },
  mega: { cooldown: 4 },
  shared: { cooldown: 1 },
};
/** số lượt hồi của 1 chiêu (tier = undefined → chiêu chung) */
export const skillCooldown = tier => (TIER_RULES[tier || 'shared'] || TIER_RULES.shared).cooldown ?? 1;
export const TIER_DMG = { light: 1, medium: 1.3, heavy: 1.6, mega: 2.2 };
export const TIER_ORDER = { light: 0, medium: 1, heavy: 2, mega: 3 };
export const TIER_LABEL = { light: 'nhẹ', medium: 'vừa', heavy: 'nặng', mega: 'MEGA' };

/**
 * TÊN CHIÊU TIẾNG ANH (tên thật trong game Pokémon) + tên Việt phụ.
 *  - Bảng tên ở trận, nút chọn chiêu: chữ tiếng Anh to, tiếng Việt nhỏ.
 *  - Mỗi lần ra chiêu (cả đánh nhanh) giọng đọc tên tiếng Anh (kênh "Giọng đọc tiếng Anh").
 *  - Sửa tên ở đây là đủ. Chiêu chưa có trong bảng thì dùng tên Việt cũ như trước.
 *  id: [tên tiếng Anh, tên Việt]
 */
export const SKILL_EN = {
  // 5 chiêu chung
  tackle: ['Combo Strike', 'Liên Hoàn Kích'],
  orb: ['Cross Slash', 'Xé Gió Chéo'],
  thunder: ['Sky Drop', 'Bổ Nhào Trời'],
  tornado: ['Spin Rush', 'Xoáy Lốc Công'],
  sigil: ['Pillar Uppercut', 'Cột Sáng Thăng Thiên'],
  // chiêu nhẹ
  normal_light: ['Quick Attack', 'Tốc Kích'],
  fire_light: ['Ember', 'Tàn Lửa'],
  water_light: ['Water Gun', 'Súng Nước'],
  electric_light: ['Thunder Shock', 'Điện Giật'],
  grass_light: ['Razor Leaf', 'Lá Dao'],
  ice_light: ['Ice Shard', 'Băng Tiễn'],
  fighting_light: ['Comet Punch', 'Liên Hoàn Quyền'],
  poison_light: ['Poison Sting', 'Độc Châm'],
  ground_light: ['Bulldoze', 'Địa Chấn'],
  flying_light: ['Air Cutter', 'Phong Nhận'],
  psychic_light: ['Confusion', 'Niệm Lực'],
  bug_light: ['Bug Bite', 'Bầy Bọ'],
  rock_light: ['Rock Throw', 'Ném Đá'],
  ghost_light: ['Shadow Sneak', 'Bóng Ma'],
  dragon_light: ['Dragon Breath', 'Long Tức'],
  dark_light: ['Bite', 'Cắn Xé'],
  steel_light: ['Metal Claw', 'Trảo Thép'],
  fairy_light: ['Fairy Wind', 'Gió Tiên'],
  // chiêu vừa
  normal_medium: ['Body Slam', 'Húc Mạnh'],
  fire_medium: ['Flamethrower', 'Phun Lửa'],
  water_medium: ['Bubble Beam', 'Tia Bong Bóng'],
  electric_medium: ['Thunderbolt', 'Sấm Sét'],
  grass_medium: ['Power Whip', 'Roi Dây Leo'],
  ice_medium: ['Ice Beam', 'Tia Băng'],
  fighting_medium: ['Rolling Kick', 'Cước Xoáy'],
  poison_medium: ['Sludge Bomb', 'Bom Bùn Độc'],
  ground_medium: ['Dig', 'Độn Thổ'],
  flying_medium: ['Whirlwind', 'Lốc Xoáy'],
  psychic_medium: ['Psybeam', 'Tia Tâm Linh'],
  bug_medium: ['X-Scissor', 'Kéo Chữ X'],
  rock_medium: ['Rock Slide', 'Đá Lở'],
  ghost_medium: ['Shadow Ball', 'Cầu Bóng Ma'],
  dragon_medium: ['Dragon Claw', 'Vuốt Rồng'],
  dark_medium: ['Dark Pulse', 'Xung Bóng Tối'],
  steel_medium: ['Flash Cannon', 'Pháo Ánh Kim'],
  fairy_medium: ['Moonblast', 'Ánh Trăng'],
  // chiêu nặng
  normal_heavy: ['Hyper Beam', 'Siêu Phá Hoại'],
  fire_heavy: ['Fire Blast', 'Đại Hỏa Tinh'],
  water_heavy: ['Hydro Pump', 'Vòi Rồng Nước'],
  electric_heavy: ['Bolt Strike', 'Lôi Đình'],
  grass_heavy: ['Solar Beam', 'Tia Mặt Trời'],
  ice_heavy: ['Blizzard', 'Bão Tuyết'],
  fighting_heavy: ['Focus Punch', 'Đấm Hội Tâm'],
  poison_heavy: ['Sludge Wave', 'Sóng Bùn'],
  ground_heavy: ['Earthquake', 'Động Đất'],
  flying_heavy: ['Sky Attack', 'Chim Thần'],
  psychic_heavy: ['Psystrike', 'Niệm Lực Thiên Thạch'],
  bug_heavy: ['Megahorn', 'Sừng Khoan'],
  rock_heavy: ['Stone Edge', 'Rừng Đá Nhọn'],
  ghost_heavy: ['Phantom Force', 'Bóng Ma Trỗi Dậy'],
  dragon_heavy: ['Draco Meteor', 'Thiên Long Giáng'],
  dark_heavy: ['Night Daze', 'Hố Đen'],
  steel_heavy: ['Steel Beam', 'Mưa Kiếm Thép'],
  fairy_heavy: ['Dazzling Gleam', 'Cầu Vồng Tiên'],
  // chiêu mega (tên chiêu Z trong game Pokémon thật)
  normal_mega: ['Breakneck Blitz', 'Đại Bộc Phá'],
  fire_mega: ['Inferno Overdrive', 'Mặt Trời Rực Cháy'],
  water_mega: ['Hydro Vortex', 'Đại Hồng Thuỷ'],
  electric_mega: ['Gigavolt Havoc', 'Thiên Lôi Vạn Tia'],
  grass_mega: ['Bloom Doom', 'Rừng Thần Trỗi Dậy'],
  ice_mega: ['Subzero Slammer', 'Kỷ Băng Hà'],
  fighting_mega: ['All-Out Pummeling', 'Bách Liên Quyền'],
  poison_mega: ['Acid Downpour', 'Mưa Axit'],
  ground_mega: ['Tectonic Rage', 'Đại Địa Chấn'],
  flying_mega: ['Supersonic Skystrike', 'Bão Thần Phong'],
  psychic_mega: ['Shattered Psyche', 'Vũ Trụ Tâm Linh'],
  bug_mega: ['Savage Spin-Out', 'Đàn Trùng Vương'],
  rock_mega: ['Continental Crush', 'Thiên Thạch Khổng Lồ'],
  ghost_mega: ['Never-Ending Nightmare', 'Cổng U Linh'],
  dragon_mega: ['Devastating Drake', 'Long Vương Hống'],
  dark_mega: ['Black Hole Eclipse', 'Đêm Vĩnh Hằng'],
  steel_mega: ['Corkscrew Crash', 'Pháo Đài Thép'],
  fairy_mega: ['Twinkle Tackle', 'Phép Màu Thiên Thần'],
};
