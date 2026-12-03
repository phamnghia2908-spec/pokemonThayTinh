/**
 * 3d-skill-timing.js — TỐC ĐỘ HIỆU ỨNG CHIÊU (bạn tự sửa file này được).
 *
 *  Mỗi hạng chiêu có 5 con số:
 *    start   : giai đoạn LẤY ĐÀ (0,3 giây đầu)         — số × : 1 = như cũ, 1.5 = chậm 1,5 lần
 *    travel  : giai đoạn CHIÊU BAY / LAO TỚI đối thủ    — số ×
 *    hitstop : KHỰNG HÌNH đúng lúc trúng đòn (số GIÂY, 0 = không khựng)
 *    impact  : quãng CHẬM LẠI ngay sau khi trúng (Pokémon bị đánh rung, nảy, chớp sáng)  — số ×
 *    impactTime : quãng chậm đó kéo dài bao lâu (giây, tính theo nhịp chiêu)
 *    end     : giai đoạn TAN HIỆU ỨNG / quay về chỗ     — số ×
 *  speed (dòng trên cùng): chỉnh CHUNG cho mọi chiêu (1 = theo bảng; 1.2 = mọi chiêu chậm thêm 1,2 lần).
 *  Riêng 1 chiêu: thêm vào "rieng", ví dụ  fire_mega: { impact: 3, hitstop: 0.4 }  (chỉ ghi số muốn đổi).
 *  Đánh nhanh (Pokémon 1–2★) giữ tốc độ gốc, không theo bảng này.
 *
 *  Thử nhanh không cần sửa file: nick Tình → 🧪 → "🎬 Thử chiêu": kéo thanh, bấm Xem, ưng thì "Sao chép" dán vào đây.
 */
export const SKILL_TIMING = {
  speed: 1.0,
  shared: { start: 1.1, travel: 1.2, hitstop: 0.08, impact: 1.5, impactTime: 0.45, end: 1.1 },   // 5 chiêu chung
  light:  { start: 1.2, travel: 1.3, hitstop: 0.10, impact: 1.6, impactTime: 0.5, end: 1.2 },
  medium: { start: 1.3, travel: 1.4, hitstop: 0.14, impact: 1.8, impactTime: 0.6, end: 1.3 },
  heavy:  { start: 1.4, travel: 1.5, hitstop: 0.20, impact: 2.0, impactTime: 0.7, end: 1.4 },
  mega:   { start: 1.5, travel: 1.6, hitstop: 0.28, impact: 2.4, impactTime: 0.8, end: 1.5 },
  rieng: {
    // fire_mega: { impact: 3, hitstop: 0.4 },
  },
};
