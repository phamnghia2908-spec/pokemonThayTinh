/**
 * 3d-data-skills.js — LUẬT dùng chiêu theo hạng (sửa ở đây, không cần đụng code).
 *
 *  Gói chiêu: thêm file vào thư mục là game tự nhận (thiếu file nào thì bỏ qua):
 *    3d-skill-light.js · 3d-skill-medium.js · 3d-skill-heavy.js · 3d-skill-mega.js
 *  Trong mỗi file: registerSkill('<hệ>_<tên>', { name, short, type: '<hệ>', tier: 'light|medium|heavy|mega', icon }, async ctx => {...})
 *
 *  Trận đấu (vòng đấu / bài / Trùm / người với người):
 *    nhẹ   — dùng thoải mái
 *    vừa   — dùng xong nghỉ `cooldown` lượt
 *    nặng  — mở khi đúng `streak` câu liên tiếp (dùng xong đếm lại)
 *    mega  — mở khi đúng `streak` câu liên tiếp, mỗi trận dùng tối đa `perBattle` lần
 *  Đánh nhanh tại chỗ (quái 1–2★): mỗi câu đúng ra 1 chiêu BẤT KỲ trong cả chuỗi, không giới hạn.
 *  Đấu với bạn: dùng cả 4 hạng, cùng luật; "câu đúng liên tiếp" = các lượt MÌNH ra đòn trúng liên tiếp.
 *  TIER_DMG: chiêu càng mạnh càng nhiều sát thương. Đổi số ở đây thì nhớ đổi cả V3D_TIER_DMG trong server.js.
 *  Tên chiêu nên kết thúc bằng _light / _medium / _heavy / _mega (server dựa vào đó để nhận hạng).
 */
export const SKILL_FILES = ['./3d-skill-light.js', './3d-skill-medium.js', './3d-skill-heavy.js', './3d-skill-mega.js'];

export const TIER_RULES = {
  light: {},
  medium: { cooldown: 2 },
  heavy: { streak: 3 },
  mega: { streak: 5, perBattle: 1 },
};
export const TIER_DMG = { light: 1, medium: 1.3, heavy: 1.6, mega: 2.2 };
export const TIER_ORDER = { light: 0, medium: 1, heavy: 2, mega: 3 };
export const TIER_LABEL = { light: 'nhẹ', medium: 'vừa', heavy: 'nặng', mega: 'MEGA' };
