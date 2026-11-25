/**
 * 3d-room-classroom.js — Phòng LỚP HỌC (Ngôi nhà Từ vựng).
 *  things: { kind (tên đồ trong 3d-room-kit.js), word, vi, color?, colorName?, where?, pos:[x,y,z], ry?, s? }
 *  where = vị trí dùng cho câu "Find the … <where>." (lớp 5–6). Phòng rộng 9 m, tâm ở giữa.
 */
export default {
  id: 'classroom', name: 'Lớp học', en: 'Classroom', icon: '🏫',
  shell: { wall: '#fff3e0', floor: '#d7a86e' },
  things: [
    { kind: 'board', word: 'board', vi: 'cái bảng', pos: [0, 0, -4.42] },
    { kind: 'desk', word: 'desk', vi: 'cái bàn', where: 'next to the board', pos: [0, 0, -3.3], ry: 0, color: '#a1683a' },
    { kind: 'globe', word: 'globe', vi: 'quả địa cầu', where: 'on the desk', pos: [0.4, 0.75, -3.3] },
    { kind: 'clock', word: 'clock', vi: 'đồng hồ', pos: [2.4, 0, -4.4] },
    { kind: 'window', word: 'window', vi: 'cửa sổ', pos: [-4.42, 0, -1], ry: Math.PI / 2 },
    { kind: 'door', word: 'door', vi: 'cửa ra vào', pos: [4.42, 0, 1.6], ry: -Math.PI / 2 },
    { kind: 'shelf', word: 'shelf', vi: 'cái kệ', pos: [-3.9, 0, -3.1], ry: Math.PI / 2 },
    { kind: 'book', word: 'book', vi: 'quyển sách', color: '#e53935', colorName: 'red', where: 'on the shelf', pos: [-3.9, 0.63, -3.3], ry: 0.3 },
    { kind: 'desk', word: 'desk', vi: 'cái bàn', pos: [-1.7, 0, 0.5] },
    { kind: 'desk', word: 'desk', vi: 'cái bàn', pos: [1.7, 0, 0.5] },
    { kind: 'chair', word: 'chair', vi: 'cái ghế', color: '#4f8fd6', colorName: 'blue', pos: [-1.7, 0, 1.2], ry: Math.PI },
    { kind: 'chair', word: 'chair', vi: 'cái ghế', color: '#66bb6a', colorName: 'green', pos: [1.7, 0, 1.2], ry: Math.PI },
    { kind: 'pen', word: 'pen', vi: 'cái bút', color: '#1e88e5', colorName: 'blue', pos: [-2.0, 0.75, 0.55], ry: 0.4 },
    { kind: 'pen', word: 'pen', vi: 'cái bút', color: '#e53935', colorName: 'red', pos: [1.45, 0.75, 0.6], ry: -0.3 },
    { kind: 'pencil', word: 'pencil', vi: 'bút chì', pos: [-1.6, 0.75, 0.7], ry: -0.2 },
    { kind: 'book', word: 'book', vi: 'quyển sách', color: '#43a047', colorName: 'green', where: 'on the desk', pos: [-1.3, 0.75, 0.4], ry: 0.2 },
    { kind: 'ruler', word: 'ruler', vi: 'cái thước', pos: [-1.75, 0.75, 0.3], ry: 0.1 },
    { kind: 'eraser', word: 'eraser', vi: 'cục tẩy', pos: [1.85, 0.75, 0.45], ry: 0.5 },
    { kind: 'notebook', word: 'notebook', vi: 'quyển vở', color: '#ffb300', colorName: 'yellow', pos: [2.05, 0.75, 0.65], ry: -0.2 },
    { kind: 'bag', word: 'bag', vi: 'cái cặp', color: '#e53935', colorName: 'red', where: 'next to the chair', pos: [-2.45, 0, 1.3], ry: 0.4 },
    { kind: 'bag', word: 'bag', vi: 'cái cặp', color: '#1e88e5', colorName: 'blue', where: 'under the desk', pos: [1.7, 0, 0.45] },
    { kind: 'lamp', word: 'lamp', vi: 'cái đèn', where: 'on the desk', pos: [-0.4, 0.75, -3.25] },
  ],
};
