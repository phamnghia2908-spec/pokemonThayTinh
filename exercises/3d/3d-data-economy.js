/**
 * 3d-data-economy.js — Các con số Danh vọng (DV) của bản 3D. Sửa ở đây, không cần đụng code.
 *
 *  - Học bài được nhân đôi DV so với trước (đánh quái giữ nguyên) để món trang phục đắt
 *    mua được sau vài tuần cố gắng: Tím ~3 tuần, Cầu vồng ~6 tuần mỗi món (chơi ~30 phút/ngày).
 *  - Nâng hạng trang phục: mua món hạng cao hơn cùng ô → món cũ được trừ đủ giá.
 */
/** DV từ trận bài học (cả bài mới lẫn ôn lại) nhân thêm hệ số này */
export const LESSON_DV_MULT = 2;
/** DV gốc khi qua 1 bài mới (≥80%) — sau đó cũng được nhân như các DV khác của trận bài học */
export const NEW_LESSON_DV = 5;
/** Mua món hạng cao hơn cùng ô: trừ đủ giá món cũ (true) — món cũ được đổi lấy món mới */
export const UPGRADE_FULL_CREDIT = true;
