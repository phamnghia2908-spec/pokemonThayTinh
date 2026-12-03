/**
 * 3d-nature.js — TÍNH CÁCH POKÉMON (chốt 03/12/2026).
 *  Mỗi con khi vào túi (thu phục, nở trứng, quà) được ngẫu nhiên 1 tính cách → lưu trường `nature` trong pkm_inventory.
 *  Hiệu ứng NHẸ, chỉ có tác dụng ở đánh hoang dã / bài / Trùm / Hoả Tiễn (KHÔNG áp khi đấu với bạn).
 *  Con cũ chưa có tính cách → tự gán theo uid (cố định, không đổi mỗi lần mở).
 */
export const NATURES = {
  quick:  { icon: '⚡', vi: 'Nhanh nhẹn', en: 'Quick',   txt: 'Cưỡi / đi theo nhanh hơn 15%' },
  strong: { icon: '💪', vi: 'Mạnh mẽ',    en: 'Strong',  txt: 'Sức tấn công +8%' },
  loyal:  { icon: '🛡️', vi: 'Trung thành', en: 'Loyal',  txt: 'Máu +10%, mệt chậm hơn 20%' },
  lively: { icon: '🔥', vi: 'Hiếu động',  en: 'Lively',  txt: 'Chiêu nặng & MEGA hồi nhanh hơn 1 lượt' },
  smart:  { icon: '🧠', vi: 'Thông minh', en: 'Smart',   txt: 'Nhận thêm 10% KN sau trận' },
  lucky:  { icon: '🍀', vi: 'May mắn',    en: 'Lucky',   txt: 'Tỉ lệ thu phục +5%' },
  gentle: { icon: '🌿', vi: 'Hiền lành',  en: 'Gentle',  txt: 'Độ thân thiết tăng gấp đôi' },
  focus:  { icon: '🎯', vi: 'Tập trung',  en: 'Focused', txt: 'Chí mạng +5% (đòn ×1,5)' },
};
export const NATURE_KEYS = Object.keys(NATURES);
export const randomNature = () => NATURE_KEYS[(Math.random() * NATURE_KEYS.length) | 0];
const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
/** tính cách của 1 bản ghi Pokémon (con cũ: suy ra cố định từ uid) */
export function natureOf(pk) {
  if (!pk) return null;
  if (pk.nature && NATURES[pk.nature]) return pk.nature;
  return NATURE_KEYS[hash(pk.uid || pk.id || 'x') % NATURE_KEYS.length];
}
export const natureInfo = pk => { const k = natureOf(pk); return k ? { key: k, ...NATURES[k] } : null; };
/** tính cách của con đang đi cùng (3D) */
export const leadNature = () => natureOf(typeof window !== 'undefined' ? window.__t3d?.leadData : null);
/** các hệ số (k = khoá tính cách, mặc định con đang đi cùng) */
export const NAT = {
  atk: (k = leadNature()) => k === 'strong' ? 1.08 : 1,
  hp: (k = leadNature()) => k === 'loyal' ? 1.10 : 1,
  tire: (k = leadNature()) => k === 'loyal' ? 0.8 : 1,
  speed: (k = leadNature()) => k === 'quick' ? 1.15 : 1,
  cd: (k = leadNature()) => k === 'lively' ? 1 : 0,
  kn: (k = leadNature()) => k === 'smart' ? 1.10 : 1,
  luck: (k = leadNature()) => k === 'lucky' ? 0.05 : 0,
  friend: (k = leadNature()) => k === 'gentle' ? 2 : 1,
  crit: (k = leadNature()) => k === 'focus' ? 0.05 : 0,
};
/** nhãn ngắn để hiện cạnh tên */
export const natureTag = pk => { const n = natureInfo(pk); return n ? `${n.icon} ${n.vi}` : ''; };
