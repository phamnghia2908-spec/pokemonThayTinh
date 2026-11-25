/**
 * 3d-room-colors.js — Phòng MÀU SẮC: đồ vật giống nhau nhưng khác màu.
 *  Ở phòng này nhiệm vụ luôn kèm màu: "Find the red ball." (colorTasks: true)
 */
export default {
  id: 'colors', name: 'Màu sắc', en: 'Colors', icon: '🎨', colorTasks: true,
  shell: { wall: '#eaf6ff', floor: '#c9b08a' },
  things: [
    { kind: 'window', word: 'window', vi: 'cửa sổ', pos: [-4.42, 0, 0], ry: Math.PI / 2 },
    { kind: 'shelf', word: 'shelf', vi: 'cái kệ', pos: [0, 0, -4.2] },
    { kind: 'table', word: 'table', vi: 'cái bàn tròn', pos: [2.2, 0, -1.4] },
    { kind: 'ball', word: 'ball', vi: 'quả bóng', color: '#e53935', colorName: 'red', pos: [-1.2, 0, 0.9] },
    { kind: 'ball', word: 'ball', vi: 'quả bóng', color: '#1e88e5', colorName: 'blue', pos: [-0.6, 0, 1.6] },
    { kind: 'ball', word: 'ball', vi: 'quả bóng', color: '#fdd835', colorName: 'yellow', pos: [0.2, 0, 1.1] },
    { kind: 'ball', word: 'ball', vi: 'quả bóng', color: '#43a047', colorName: 'green', pos: [0.9, 0, 1.8] },
    { kind: 'cup', word: 'cup', vi: 'cái cốc', color: '#f06292', colorName: 'pink', pos: [-0.45, 0.63, -4.2] },
    { kind: 'cup', word: 'cup', vi: 'cái cốc', color: '#fb8c00', colorName: 'orange', pos: [0, 0.63, -4.2] },
    { kind: 'cup', word: 'cup', vi: 'cái cốc', color: '#8e24aa', colorName: 'purple', pos: [0.45, 0.63, -4.2] },
    { kind: 'hat', word: 'hat', vi: 'cái mũ', color: '#f5f5f5', colorName: 'white', pos: [-0.4, 1.23, -4.2] },
    { kind: 'hat', word: 'hat', vi: 'cái mũ', color: '#333333', colorName: 'black', pos: [0.4, 1.23, -4.2] },
    { kind: 'crayon', word: 'crayon', vi: 'bút sáp', color: '#6d4c41', colorName: 'brown', pos: [2.0, 0.65, -1.3], ry: 0.5 },
    { kind: 'crayon', word: 'crayon', vi: 'bút sáp', color: '#e53935', colorName: 'red', pos: [2.3, 0.65, -1.55], ry: -0.4 },
    { kind: 'crayon', word: 'crayon', vi: 'bút sáp', color: '#1e88e5', colorName: 'blue', pos: [2.45, 0.65, -1.2], ry: 1.2 },
    { kind: 'sock', word: 'sock', vi: 'chiếc tất', color: '#43a047', colorName: 'green', pos: [-2.6, 0, -2.2], ry: 0.6 },
    { kind: 'sock', word: 'sock', vi: 'chiếc tất', color: '#fb8c00', colorName: 'orange', pos: [-2.2, 0, -2.6], ry: -0.3 },
  ],
};
