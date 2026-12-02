/**
 * 3d-data-guild.js — Hội quán lưu động (chốt 29–30/11). Sửa số, tên, câu nói ở đây.
 *  - Mỗi khu 20 chủ hội quán CỐ ĐỊNH (tên, ngoại hình, 2 Pokémon, huân chương riêng).
 *  - Mỗi ngày mỗi khu chọn 7 người, đứng ở chỗ ngẫu nhiên (cùng ngày mọi bạn giống nhau).
 *  - Lại gần → hỏi "Thách đấu không?" → trận 2v2 (3d-duo.js).
 *  - Thắng lần đầu: nhận Huân chương của người đó (mỗi cái 1 lần). Đủ bộ 1 khu: thưởng lớn.
 */
import { seeded, zonePool } from './3d-daily.js';

export const GUILD_PER_ZONE = 20;       // số chủ hội quán cố định mỗi khu
export const GUILD_HITS = 9;            // độ "trâu" của Pokémon chủ hội quán (5 = như Hoả Tiễn). 9 → cần ~7–8 lượt đúng mới thắng
export const GUILD_PER_DAY = 7;         // số người xuất hiện mỗi ngày mỗi khu (30/11: 3 → 7 cho dễ tìm)
export const GUILD_REWARD = { exp: 10, dv: 40 };        // thắng lần đầu (kèm huân chương)
export const GUILD_REMATCH = { exp: 0, dv: 10 };        // đấu lại người đã có huân chương
export const GUILD_SET_BONUS = { exp: 100, dv: 500 };   // đủ 20 huân chương của 1 khu
export const GUILD_ASK_R = 3.5;                          // đứng gần bao nhiêu mét thì hỏi

/** Chủ đề từng khu: danh hiệu, biểu tượng huân chương, màu */
export const GUILD_ZONES = {
  '2': { title: ['Nông dân', 'Bắt bọ', 'Chăn cừu', 'Thả diều', 'Nuôi ong'], icons: ['🌾', '🐞', '🍀', '🌻', '🦋'], color: '#6fbf3a', place: 'Đồng cỏ' },
  '3': { title: ['Ngư dân', 'Lướt sóng', 'Thợ lặn', 'Thuyền trưởng', 'Nhặt vỏ sò'], icons: ['🐚', '⚓', '🌊', '🐟', '⛵'], color: '#3b8ee0', place: 'Bờ biển' },
  '4': { title: ['Leo núi', 'Trượt tuyết', 'Thợ băng', 'Kiểm lâm', 'Ngắm sao'], icons: ['❄️', '🏔️', '⛷️', '🌲', '⭐'], color: '#7fd3ff', place: 'Núi tuyết' },
  '5': { title: ['Thợ mỏ', 'Khảo cổ', 'Cao bồi', 'Thám hiểm', 'Đầu bếp'], icons: ['⛏️', '🦴', '🌵', '🔥', '💎'], color: '#ff7a3a', place: 'Hẻm núi đá đỏ' },
  '6': { title: ['Làm vườn', 'Hoạ sĩ', 'Múa', 'Pháp sư', 'Thổi sáo'], icons: ['🌸', '🎨', '🎀', '✨', '🎵'], color: '#ff7ad9', place: 'Vườn hoa' },
};
const NAMES_M = ['An', 'Bảo', 'Minh', 'Khang', 'Phúc', 'Huy', 'Nam', 'Tú', 'Long', 'Đức', 'Quân', 'Hải', 'Sơn', 'Tín', 'Vũ', 'Khôi', 'Duy', 'Lâm', 'Tài', 'Hưng'];
const NAMES_F = ['Linh', 'Hoa', 'Mai', 'Ngọc', 'Thảo', 'Vy', 'Hân', 'Nhi', 'Trang', 'Yến', 'Châu', 'My', 'Lan', 'Hà', 'Quỳnh', 'Thư', 'Tâm', 'Anh', 'Diệp', 'Hương'];
/** Câu chào / câu thua (tiếng Anh ngắn + nghĩa) — chọn theo số thứ tự */
const HELLO = [['Do you want to battle?', 'Bạn muốn đấu không?'], ['Let\'s have a battle!', 'Mình đấu một trận nhé!'], ['Show me your Pokémon!', 'Cho mình xem Pokémon của bạn nào!'], ['Are you strong?', 'Bạn có mạnh không?']];
const LOSE = [['You are so strong!', 'Bạn mạnh quá!'], ['Great battle!', 'Trận đấu hay quá!'], ['Here is my medal!', 'Huân chương của mình đây!']];

/** Danh sách 20 chủ hội quán cố định của 1 khu */
const _list = new Map();
export function guildList(cls) {
  if (_list.has(cls)) return _list.get(cls);
  const Z = GUILD_ZONES[cls]; if (!Z) return [];
  const rnd = seeded('guild-fixed', cls);           // cố định mãi (không theo ngày)
  const low = zonePool(cls, [2, 3]);
  const out = [];
  for (let i = 0; i < GUILD_PER_ZONE; i++) {
    const g = i % 2 ? 'f' : 'm';
    const name = (g === 'f' ? NAMES_F : NAMES_M)[(i * 7 + cls.charCodeAt(0)) % 20];
    const ti = i % Z.title.length;
    const a = low[Math.floor(rnd() * low.length)];
    let b = low[Math.floor(rnd() * low.length)]; if (b === a) b = low[(low.indexOf(a) + 3) % low.length];
    out.push({
      id: `${cls}-${String(i + 1).padStart(2, '0')}`, cls, no: i + 1, name, g,
      title: Z.title[ti], icon: Z.icons[(i + ti) % Z.icons.length], color: Z.color,
      medal: `Huân chương ${Z.title[ti]} ${name}`,
      look: { g, skin: Math.floor(rnd() * 4), hair: Math.floor(rnd() * 6), style: Math.floor(rnd() * 3),
        outfit: { shirt: Z.color, shirt2: '#ffffff', pants: ['#2b3a67', '#4a3a2a', '#2f5d3a', '#5a3d6b'][i % 4], shoe: '#3a2a20', sole: '#f4f4f4', cap: Z.color } },
      ids: [a, b],
      hello: HELLO[i % HELLO.length], lose: LOSE[i % LOSE.length],
    });
  }
  _list.set(cls, out);
  return out;
}
export const guildById = id => guildList(id.split('-')[0]).find(n => n.id === id) || null;

/** Huân chương đã có (localStorage t3d_medals, gửi kèm Firebase) */
export function myMedals() { try { return new Set(JSON.parse(localStorage.getItem('t3d_medals') || '[]')); } catch (e) { return new Set(); } }
export function addMedal(id) { const s = myMedals(); if (s.has(id)) return false; s.add(id); localStorage.setItem('t3d_medals', JSON.stringify([...s])); return true; }
export function setBonusTaken() { try { return new Set(JSON.parse(localStorage.getItem('t3d_medal_sets') || '[]')); } catch (e) { return new Set(); } }
export function takeSetBonus(cls) { const s = setBonusTaken(); if (s.has(cls)) return false; s.add(cls); localStorage.setItem('t3d_medal_sets', JSON.stringify([...s])); return true; }
