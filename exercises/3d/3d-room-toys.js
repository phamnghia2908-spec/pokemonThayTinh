/**
 * 3d-room-toys.js — Phòng ĐỒ CHƠI.
 */
export default {
  id: 'toys', name: 'Đồ chơi', en: 'Toys', icon: '🧸',
  shell: { wall: '#fff0f5', floor: '#d9b48a' },
  things: [
    { kind: 'bed', word: 'bed', vi: 'cái giường', pos: [-3.3, 0, -2.6] },
    { kind: 'teddy', word: 'teddy bear', vi: 'gấu bông', where: 'on the bed', pos: [-3.3, 0.48, -2.9] },
    { kind: 'doll', word: 'doll', vi: 'búp bê', where: 'on the bed', pos: [-3.0, 0.48, -2.2] },
    { kind: 'drum', word: 'drum', vi: 'cái trống', where: 'next to the bed', pos: [-2.4, 0, -1.4] },
    { kind: 'shelf', word: 'shelf', vi: 'cái kệ', pos: [0.6, 0, -4.2] },
    { kind: 'car', word: 'car', vi: 'ô tô đồ chơi', color: '#e53935', colorName: 'red', where: 'on the shelf', pos: [0.2, 0.63, -4.2] },
    { kind: 'plane', word: 'plane', vi: 'máy bay', where: 'on the shelf', pos: [1.0, 1.23, -4.2] },
    { kind: 'robot', word: 'robot', vi: 'người máy', where: 'next to the box', pos: [3.0, 0, -0.2], ry: -0.6 },
    { kind: 'toybox', word: 'box', vi: 'cái hộp', pos: [3.4, 0, 0.8], ry: -Math.PI / 2 },
    { kind: 'yoyo', word: 'yo-yo', vi: 'con yo-yo', where: 'on the box', pos: [3.4, 0.5, 0.8] },
    { kind: 'table', word: 'table', vi: 'cái bàn', pos: [0.8, 0, 1.2] },
    { kind: 'ball', word: 'ball', vi: 'quả bóng', color: '#fdd835', colorName: 'yellow', where: 'under the table', pos: [0.8, 0, 1.2] },
    { kind: 'ball', word: 'ball', vi: 'quả bóng', color: '#1e88e5', colorName: 'blue', where: 'next to the door', pos: [3.6, 0, 2.6] },
    { kind: 'blocks', word: 'blocks', vi: 'khối gỗ', where: 'on the table', pos: [0.6, 0.65, 1.05] },
    { kind: 'boat', word: 'boat', vi: 'con thuyền', where: 'on the table', pos: [1.05, 0.65, 1.35], ry: 0.6 },
    { kind: 'train', word: 'train', vi: 'tàu hỏa', pos: [-1.2, 0, 1.9], ry: 0.4 },
    { kind: 'kite', word: 'kite', vi: 'con diều', where: 'on the wall', pos: [-1.4, 1.0, -4.42] },
    { kind: 'door', word: 'door', vi: 'cửa ra vào', pos: [4.42, 0, 2.6], ry: -Math.PI / 2 },
    { kind: 'window', word: 'window', vi: 'cửa sổ', pos: [-4.42, 0, 0.8], ry: Math.PI / 2 },
  ],
};
