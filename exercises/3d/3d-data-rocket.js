/**
 * 3d-data-rocket.js — Đội Hoả Tiễn: mỗi khu một nhóm riêng (chốt 29/11). Sửa tên, câu nói, Pokémon ở đây.
 *  pool: Pokémon nhóm hay dùng (1★–3★). Mỗi ngày chọn 2 con khác nhau trong pool (cùng ngày mọi bạn giống nhau).
 *  look: ngoại hình chibi (g: m/f, skin 0–3, hair 0–5, style 0–2) + bộ đồ đen chữ đỏ.
 *  Câu nói tiếng Anh ngắn (đọc to) + nghĩa Việt.
 */
export const ROCKET_REWARD = { exp: 10, dv: 30 };        // thắng: +10 KN +30 DV; thua: không mất gì
export const ROCKET_SEE = 12;                            // thấy người chơi trong 12 m thì lao tới

const UNIFORM = { shirt: '#20232b', shirt2: '#e5483b', pants: '#2b2f3a', shoe: '#1a1c22', sole: '#e5483b', cap: '#20232b' };

export const ROCKET_TEAMS = {
  '2': { team: 'Nhóm Rắn Cỏ', name: 'Bin', look: { g: 'm', skin: 1, hair: 4, style: 1 }, pool: [23, 19, 41, 69, 43], color: '#6fbf3a',
    hello: ['Hey! Give me your Pokémon!', 'Này! Đưa Pokémon của bạn đây!'], lose: ['Oh no! I lost!', 'Ôi không! Mình thua rồi!'], win: ['Ha ha! See you next time!', 'Ha ha! Hẹn gặp lại lần sau!'] },
  '3': { team: 'Nhóm Sóng Đen', name: 'Mai', look: { g: 'f', skin: 2, hair: 5, style: 0 }, pool: [72, 41, 52, 318, 90], color: '#3b8ee0',
    hello: ['Stop right there!', 'Đứng lại đó!'], lose: ['My Pokémon are tired!', 'Pokémon của mình mệt rồi!'], win: ['Too easy! Bye-bye!', 'Dễ quá! Tạm biệt!'] },
  '4': { team: 'Nhóm Băng Đêm', name: 'Kha', look: { g: 'm', skin: 0, hair: 0, style: 0 }, pool: [215, 220, 198, 109, 361], color: '#7fd3ff',
    hello: ['Brrr! Let\'s battle!', 'Lạnh quá! Đấu nào!'], lose: ['I am so cold… I give up!', 'Lạnh quá… mình chịu thua!'], win: ['Ice cold win!', 'Thắng lạnh lùng!'] },
  '5': { team: 'Nhóm Khói Độc', name: 'Rin', look: { g: 'f', skin: 3, hair: 4, style: 1 }, pool: [109, 88, 228, 551, 74], color: '#ff7a3a',
    hello: ['This rock is ours!', 'Hòn đá này là của bọn ta!'], lose: ['Run away!', 'Chạy thôi!'], win: ['We are the best!', 'Bọn ta giỏi nhất!'] },
  '6': { team: 'Nhóm Hoa Độc', name: 'Lan', look: { g: 'f', skin: 1, hair: 3, style: 2 }, pool: [43, 48, 96, 453, 434], color: '#ff7ad9',
    hello: ['These flowers are mine!', 'Mấy bông hoa này là của ta!'], lose: ['My flowers! Oh no!', 'Hoa của ta! Ôi không!'], win: ['Flower power!', 'Sức mạnh của hoa!'] },
};
for (const k in ROCKET_TEAMS) ROCKET_TEAMS[k].look.outfit = UNIFORM;
