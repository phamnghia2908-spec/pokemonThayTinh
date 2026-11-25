/**
 * 3d-data-actions.js — Danh sách HOẠT ĐỘNG của nhân vật + câu tiếng Anh.
 * Sửa chữ / thêm câu ở đây, không cần đụng code.
 *
 *  key   : tên hoạt động (khớp với tư thế trong 3d-char.js)
 *  icon  : biểu tượng trên bánh xe
 *  word  : từ tiếng Anh (chữ to)
 *  say   : câu đọc to
 *  vi    : nghĩa tiếng Việt
 *  loop  : true = làm mãi đến khi bấm đi chỗ khác; false = làm 1 lần
 *  when  : (chỉ ô đổi theo chỗ đứng) water | fruit | food | night
 */
export const ACTIONS = [
  { key: 'jump',  icon: '🦘', word: 'Jump!',      say: "Jump! I'm jumping.",          vi: 'Nhảy lên',      loop: false },
  { key: 'sit',   icon: '🪑', word: 'Sit down',   say: "I'm sitting down.",           vi: 'Ngồi xuống',    loop: true },
  { key: 'lie',   icon: '🛌', word: 'Lie down',   say: "I'm lying down.",             vi: 'Nằm xuống',     loop: true },
  { key: 'wave',  icon: '👋', word: 'Wave',       say: "Hello! I'm waving.",          vi: 'Vẫy tay',       loop: false },
  { key: 'sing',  icon: '🎤', word: 'Sing',       say: "La la la! I'm singing.",      vi: 'Hát',           loop: true },
  { key: 'dance', icon: '💃', word: 'Dance',      say: "I'm dancing.",                vi: 'Nhảy múa',      loop: true },
  // ── ô đổi theo chỗ đứng (bánh xe lấy tối đa 2 ô) ──
  { key: 'swim',  icon: '🏊', word: 'Swim',       say: "Splash! I'm swimming.",       vi: 'Bơi',           loop: true,  when: 'water' },
  { key: 'pick',  icon: '🧺', word: 'Pick',       say: "I'm picking {a}.",            vi: 'Hái {vi}',      loop: false, when: 'fruit' },
  { key: 'eat',   icon: '😋', word: 'Eat',        say: "Yummy! I'm eating {a}.",      vi: 'Ăn {vi}',       loop: false, when: 'food' },
  { key: 'sleep', icon: '😴', word: 'Sleep',      say: "Good night! I'm sleeping.",   vi: 'Ngủ',           loop: true,  when: 'night' },
];

/** Đi bộ / chạy: không có nút — chạm gần là đi bộ, chạm xa là chạy */
export const GAITS = {
  walk: { icon: '🚶', word: 'Walk', say: "I'm walking.", vi: 'Đi bộ' },
  run:  { icon: '🏃', word: 'Run',  say: "I'm running.", vi: 'Chạy' },
};

/** Quả trên từng loại cây (theo tên cây trong 3d-world-flora.js) */
export const FRUITS = {
  broad:   { en: 'apple',   a: 'an apple',   vi: 'táo',    color: '#e23b2e', leaf: '#4caf50' },
  round:   { en: 'orange',  a: 'an orange',  vi: 'cam',    color: '#ff9a1f', leaf: '#3f9c42' },
  blossom: { en: 'peach',   a: 'a peach',    vi: 'đào',    color: '#ffab91', leaf: '#5cb85c' },
  palm:    { en: 'coconut', a: 'a coconut',  vi: 'dừa',    color: '#8a5a33', leaf: '#6b8e23' },
};

/** Mỗi hoạt động chỉ đọc to N lần đầu mỗi ngày (sau đó chỉ hiện chữ) */
export const SAY_PER_DAY = 3;
/** Túi quả tối đa */
export const FRUIT_MAX = 20;
