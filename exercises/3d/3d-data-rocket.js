/**
 * 3d-data-rocket.js — Đội Hoả Tiễn: mỗi khu một nhóm riêng (chốt 29/11). Sửa tên, câu nói, Pokémon ở đây.
 *  pool: Pokémon nhóm hay dùng (1★–3★). Mỗi ngày chọn 2 con khác nhau trong pool (cùng ngày mọi bạn giống nhau).
 *  look: ngoại hình chibi (g: m/f, skin 0–3, hair 0–5, style 0–2) + bộ đồ đen chữ đỏ.
 *  Câu nói tiếng Anh ngắn (đọc to) + nghĩa Việt.
 */
export const ROCKET_REWARD = { exp: 10, dv: 30 };        // thắng: +10 KN +30 DV; thua: không mất gì
export const ROCKET_SEE = 12;                            // thấy người chơi trong 12 m thì lao tới
// ĐI SĂN (chốt 30/11): sau khi xong bài hôm nay, trong vòng 1–5 phút nhóm của khu đang đứng tự tìm tới bạn.
//  Không từ chối được, trong trận không có nút bỏ chạy. Mỗi ngày 1 lần.
export const ROCKET_HUNT = { minSec: 60, maxSec: 300, dist: 20, speed: 6 };

// MỖI NHÓM 2 NGƯỜI + 1 Meowth đi theo (chốt 01/12). Người là thiết kế riêng của game (đồng phục đen viền đỏ).
export const ROCKET_MASCOT = 52;                           // Meowth — "linh vật" của đội
/** Lời mở màn RIÊNG của game (tự viết; không dùng lời thoại gốc trong phim). who: a = người 1, b = người 2, both = cả hai */
export const ROCKET_MOTTO = {
  long: [
    { who: 'a', en: 'Ready or not, here we come!', vi: 'Dù sẵn sàng hay chưa, bọn ta tới đây!' },
    { who: 'b', en: 'Faster than wind, louder than drums!', vi: 'Nhanh hơn gió, vang hơn trống!' },
    { who: 'a', en: 'Bright as a star in the dark night sky!', vi: 'Sáng như ngôi sao trên trời đêm!' },
    { who: 'b', en: 'We want your Pokémon — don\'t ask why!', vi: 'Bọn ta muốn Pokémon của bạn — đừng hỏi tại sao!' },
    { who: 'mascot', en: 'Meow! That\'s right!', vi: 'Meo! Đúng vậy đó!' },
    { who: 'both', en: 'Rocket Squad — battle time!', vi: 'Đội Hoả Tiễn — đến giờ đấu rồi!' },
  ],
  short: [
    { who: 'a', en: 'Ready or not, here we come!', vi: 'Dù sẵn sàng hay chưa, bọn ta tới đây!' },
    { who: 'b', en: 'Rocket Squad — battle time!', vi: 'Đội Hoả Tiễn — đến giờ đấu rồi!' },
  ],
  longRate: 0.4,                                           // 40% đọc bản dài, 60% bản ngắn
};

const UNIFORM = { shirt: '#20232b', shirt2: '#e5483b', pants: '#2b2f3a', shoe: '#1a1c22', sole: '#e5483b', cap: '#20232b' };

export const ROCKET_TEAMS = {
  '2': { team: 'Nhóm Rắn Cỏ', name: 'Bin', partner: { name: 'Lụa', look: { g: 'f', skin: 0, hair: 2, style: 0 } }, look: { g: 'm', skin: 1, hair: 4, style: 1 }, pool: [23, 19, 41, 69, 43], color: '#6fbf3a',
    hello: ['Hey! Give me your Pokémon!', 'Này! Đưa Pokémon của bạn đây!'], lose: ['Oh no! I lost!', 'Ôi không! Mình thua rồi!'], win: ['Ha ha! See you next time!', 'Ha ha! Hẹn gặp lại lần sau!'] },
  '3': { team: 'Nhóm Sóng Đen', name: 'Mai', partner: { name: 'Tùng', look: { g: 'm', skin: 1, hair: 1, style: 2 } }, look: { g: 'f', skin: 2, hair: 5, style: 0 }, pool: [72, 41, 52, 318, 90], color: '#3b8ee0',
    hello: ['Stop right there!', 'Đứng lại đó!'], lose: ['My Pokémon are tired!', 'Pokémon của mình mệt rồi!'], win: ['Too easy! Bye-bye!', 'Dễ quá! Tạm biệt!'] },
  '4': { team: 'Nhóm Băng Đêm', name: 'Kha', partner: { name: 'Sương', look: { g: 'f', skin: 0, hair: 4, style: 2 } }, look: { g: 'm', skin: 0, hair: 0, style: 0 }, pool: [215, 220, 198, 109, 361], color: '#7fd3ff',
    hello: ['Brrr! Let\'s battle!', 'Lạnh quá! Đấu nào!'], lose: ['I am so cold… I give up!', 'Lạnh quá… mình chịu thua!'], win: ['Ice cold win!', 'Thắng lạnh lùng!'] },
  '5': { team: 'Nhóm Khói Độc', name: 'Rin', partner: { name: 'Đạt', look: { g: 'm', skin: 2, hair: 0, style: 1 } }, look: { g: 'f', skin: 3, hair: 4, style: 1 }, pool: [109, 88, 228, 551, 74], color: '#ff7a3a',
    hello: ['This rock is ours!', 'Hòn đá này là của bọn ta!'], lose: ['Run away!', 'Chạy thôi!'], win: ['We are the best!', 'Bọn ta giỏi nhất!'] },
  '6': { team: 'Nhóm Hoa Độc', name: 'Lan', partner: { name: 'Khôi', look: { g: 'm', skin: 3, hair: 3, style: 0 } }, look: { g: 'f', skin: 1, hair: 3, style: 2 }, pool: [43, 48, 96, 453, 434], color: '#ff7ad9',
    hello: ['These flowers are mine!', 'Mấy bông hoa này là của ta!'], lose: ['My flowers! Oh no!', 'Hoa của ta! Ôi không!'], win: ['Flower power!', 'Sức mạnh của hoa!'] },
};
for (const k in ROCKET_TEAMS) { ROCKET_TEAMS[k].look.outfit = UNIFORM; ROCKET_TEAMS[k].partner.look.outfit = UNIFORM; }
