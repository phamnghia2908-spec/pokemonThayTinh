/**
 * 3d-npc.js — CƯ DÂN THÀNH PHỐ (03/12/2026, đợt A).
 *
 *  - Ai cũng thấy, ai cũng chạm được. Chạm → nhân vật đi tới → NPC quay lại, vẫy tay, nói 1 câu
 *    tiếng Anh (có đọc + dịch), mỗi lần một câu khác.
 *  - Đợt B (cốt truyện): ctx.onTalk(npc) trả về true nếu bạn đang mang nhiệm vụ của NPC đó → cốt truyện
 *    tự lo phần nói chuyện. ctx.questMark(npc) → true thì hiện dấu ❗ trên đầu (chỉ máy bạn đó thấy).
 *  - Ngoại hình (04/12, thầy duyệt): HÌNH 2D người huấn luyện của Showdown đứng trong cảnh 3D như Pokémon
 *    (luôn quay về máy quay, nhún khi bước, lật trái/phải theo hướng đi, bóng dưới chân).
 *    Kho không có hình hợp (Joy, Jenny) → tự vẽ hình pixel đơn giản cùng kiểu (drawCustom).
 *    Không tải được hình → tự quay về chibi cũ (makeNpcChar) để game không bao giờ thiếu NPC.
 *  - STORY_SPR: bảng NPC cốt truyện → tên hình (đã duyệt 04/12), dùng cho đợt B.
 *  - Nhẹ máy: chỉ dựng NPC trong vòng 70 m quanh người chơi.
 *  - Đợt B (04/12): Npc.add(def, x, z) thêm nhân vật cốt truyện (3d-story-map.js). spr 'pkm:25' = Pokémon đứng làm "điểm truyện".
 *    n.hold = true → đứng yên (đang nói chuyện) · n.off = true → tạm ẩn (đang đứng ở chỗ khác vì nhiệm vụ).
 */
import { THREE, Core } from './3d-core.js';
import { Chibi } from './3d-char.js';
import { PkmSprite, shadowGeo, shadowMat, allSprites } from './3d-sprites.js';
import { camGroundAxes } from './3d-core.js';
import { speakEn } from './3d-ui-actions.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const NEAR = 70, TALK_R = 2.7;

// ───────────────────────── Danh sách cư dân ─────────────────────────
// home: toà nhà (3d-world-plaza.js CITY) — đứng trước cửa. walk: đi dạo trên phố vòng.
// look: chibi · acc: phụ kiện · pkm: Pokémon đứng cạnh · k: tỉ lệ (người lớn 1.12, trẻ em 0.86)
const GREET_TOWN = [
  ['Hello! Nice day, isn\'t it?', 'Xin chào! Hôm nay đẹp trời nhỉ?'],
  ['Hi! Where are you going?', 'Chào bạn! Bạn đi đâu đấy?'],
  ['Good luck with your Pokémon!', 'Chúc bạn may mắn với Pokémon nhé!'],
  ['I love this city!', 'Tôi rất thích thành phố này!'],
  ['Have you had lunch?', 'Bạn ăn trưa chưa?'],
  ['Be careful in the tall grass!', 'Cẩn thận khi đi trong bụi cỏ cao nhé!'],
];
export const RESIDENTS = [
  { id: 'oak', spr: 'oak', name: 'Professor Oak', vi: 'Giáo sư Oak', home: 'lab', k: 1.12,
    look: { g: 'm', skin: 0, hair: 0, style: 0, hairC: '#c9c9c9', outfit: { shirt: '#b8a27a', shirt2: '#ffffff', pants: '#6b5a45', shoe: '#5a3a26' } }, acc: ['coat'],
    lines: [['Hello! I study Pokémon.', 'Xin chào! Ta nghiên cứu về Pokémon.'], ['Pokémon are wonderful, aren\'t they?', 'Pokémon thật tuyệt vời, phải không?'],
      ['Every Pokémon is different.', 'Mỗi Pokémon đều khác nhau.'], ['Take good care of your Pokémon!', 'Hãy chăm sóc Pokémon của cháu thật tốt nhé!'], ['Have you seen a new Pokémon today?', 'Hôm nay cháu đã thấy Pokémon mới nào chưa?']] },
  { id: 'joy', spr: 'custom:joy', name: 'Nurse Joy', vi: 'Cô y tá Joy', home: 'center', k: 1.08, pkm: 113,
    look: { g: 'f', skin: 0, hair: 0, style: 1, hairC: '#ff8fb8', outfit: { shirt: '#ffd6e4', shirt2: '#ffffff', pants: '#ffffff', shoe: '#ffffff' } }, acc: ['nurse', 'apron'],
    lines: [['Welcome to the Pokémon Center!', 'Chào mừng đến Trung tâm Pokémon!'], ['Is your Pokémon tired?', 'Pokémon của em có mệt không?'],
      ['Let your Pokémon rest.', 'Hãy cho Pokémon nghỉ ngơi nhé.'], ['We hope to see you again!', 'Mong sớm gặp lại em!']] },
  { id: 'jenny', spr: 'custom:jenny', name: 'Officer Jenny', vi: 'Cô cảnh sát Jenny', home: 'police', k: 1.1, pkm: 58,
    look: { g: 'f', skin: 1, hair: 0, style: 0, hairC: '#2fb39a', outfit: { shirt: '#2f5aa8', shirt2: '#ffcb05', pants: '#22407a', shoe: '#1b2a4a' } }, acc: ['police'],
    lines: [['Stop! Oh, it\'s you. Hello!', 'Dừng lại! À, là em à. Chào em!'], ['Be safe on the road.', 'Đi đường cẩn thận nhé.'],
      ['Have you seen Team Rocket?', 'Em có thấy Đội Hoả Tiễn không?'], ['Call me if you need help!', 'Cần giúp thì gọi cô nhé!']] },
  { id: 'mom', spr: 'mom-johto', name: 'Mom', vi: 'Mẹ', home: 'mom', k: 1.08, pkm: 122,
    look: { g: 'f', skin: 0, hair: 1, style: 2, outfit: { shirt: '#ffb86b', shirt2: '#ffffff', pants: '#7a5a8a', shoe: '#c0533e' } }, acc: ['apron'],
    lines: [['Welcome home, sweetie!', 'Con về rồi à!'], ['Did you eat breakfast?', 'Con ăn sáng chưa?'],
      ['Don\'t forget to change your clothes!', 'Nhớ thay quần áo nhé con!'], ['I\'m proud of you!', 'Mẹ rất tự hào về con!'], ['Be home before dark!', 'Về nhà trước khi trời tối nhé!']] },
  { id: 'principal', spr: 'samsonoak', name: 'Principal Oak', vi: 'Thầy hiệu trưởng Oak', home: 'school', k: 1.1,
    look: { g: 'm', skin: 2, hair: 0, style: 0, hairC: '#d9d9d9', outfit: { shirt: '#ffcf3a', shirt2: '#ff7a5a', pants: '#e9e2cf', shoe: '#8a5a2b' } }, acc: ['glasses'],
    lines: [['Alola! Welcome to the Pokémon School!', 'Alola! Chào mừng đến Trường Pokémon!'], ['Let\'s learn together!', 'Cùng học nào!'],
      ['What is your favorite subject?', 'Môn học yêu thích của em là gì?'], ['Reading is fun!', 'Đọc sách thật vui!']] },
  { id: 'daycare', spr: 'nurseryaide', name: 'Day Care Lady', vi: 'Bà trông trẻ', home: 'daycare', k: 1.02, pkm: 440,
    look: { g: 'f', skin: 1, hair: 0, style: 0, hairC: '#ececec', outfit: { shirt: '#c58cff', shirt2: '#ffffff', pants: '#6b4a8a', shoe: '#5a3a26' } }, acc: ['apron', 'glasses'],
    lines: [['I look after baby Pokémon.', 'Bà trông các Pokémon con.'], ['Baby Pokémon are so cute!', 'Pokémon con dễ thương quá!'], ['Shh! The babies are sleeping.', 'Suỵt! Các bé đang ngủ.']] },
  { id: 'post', spr: 'postman', name: 'Mail Carrier', vi: 'Chú đưa thư', home: 'post', k: 1.1, pkm: 225,
    look: { g: 'm', skin: 2, hair: 1, style: 2, outfit: { shirt: '#3f7fff', shirt2: '#ffcb05', pants: '#22407a', cap: '#3f7fff', shoe: '#22407a' } }, acc: [],
    lines: [['I have a letter for you!', 'Có thư cho cháu này!'], ['I deliver letters every day.', 'Ngày nào chú cũng đi đưa thư.'], ['Write a letter to your friend!', 'Viết thư cho bạn đi cháu!']] },
  { id: 'baker', spr: 'baker', name: 'Baker Tom', vi: 'Chú làm bánh Tom', home: 'bakery', k: 1.1,
    look: { g: 'm', skin: 1, hair: 2, style: 0, outfit: { shirt: '#ffffff', shirt2: '#ff9f43', pants: '#8a6a4a', shoe: '#5a3a26' } }, acc: ['chef', 'apron'],
    lines: [['Fresh bread! Do you want some?', 'Bánh mì mới ra lò! Cháu ăn không?'], ['I make cakes every morning.', 'Sáng nào chú cũng làm bánh ngọt.'], ['This bread is yummy!', 'Bánh mì này ngon lắm!']] },
  { id: 'florist', spr: 'aromalady', name: 'Florist Lily', vi: 'Cô bán hoa Lily', home: 'flower', k: 1.06, pkm: 182,
    look: { g: 'f', skin: 0, hair: 3, style: 0, outfit: { shirt: '#9ee07a', shirt2: '#ffffff', pants: '#ff9ccf', shoe: '#5fb86a' } }, acc: ['apron'],
    lines: [['Look at my flowers!', 'Nhìn hoa của cô này!'], ['Red, yellow, pink… which color do you like?', 'Đỏ, vàng, hồng… cháu thích màu nào?'], ['Flowers make people happy.', 'Hoa làm mọi người vui.']] },
  { id: 'grandpa', spr: 'gentleman-gen4', name: 'Grandpa Ben', vi: 'Ông Ben', home: 'home2', k: 1.0,
    look: { g: 'm', skin: 1, hair: 0, style: 0, hairC: '#f2f2f2', outfit: { shirt: '#8a9a6a', shirt2: '#ffffff', pants: '#5a4a3a', shoe: '#3a2a20' } }, acc: ['glasses'],
    lines: [['When I was young, I had a Pidgey.', 'Hồi trẻ ông có một con Pidgey.'], ['Walking is good for you!', 'Đi bộ tốt cho sức khoẻ đấy!'], ['How old are you?', 'Cháu bao nhiêu tuổi rồi?']] },
  // đi dạo trên phố
  { id: 'kid1', spr: 'youngster', name: 'Sam', vi: 'Bạn Sam', walk: true, k: 0.86, pkm: 133,
    look: { g: 'm', skin: 2, hair: 0, style: 1, outfit: { shirt: '#3ddc84', shirt2: '#ffffff', pants: '#2b3a67', shoe: '#e5483b' } }, acc: [],
    lines: [['Hi! Let\'s be friends!', 'Chào bạn! Mình làm bạn nhé!'], ['My Eevee is so cute!', 'Eevee của mình dễ thương lắm!'], ['Do you want to play?', 'Bạn muốn chơi không?'], ['I\'m eight years old.', 'Mình tám tuổi.']] },
  { id: 'kid2', spr: 'lass', name: 'Mia', vi: 'Bạn Mia', walk: true, k: 0.86, pkm: 39,
    look: { g: 'f', skin: 0, hair: 4, style: 0, outfit: { shirt: '#ffcb05', shirt2: '#ffffff', pants: '#ff7aa8', shoe: '#ffffff' } }, acc: [],
    lines: [['Hello! I like singing!', 'Xin chào! Mình thích hát!'], ['My Jigglypuff can sing too!', 'Jigglypuff của mình cũng biết hát!'], ['What\'s your name?', 'Bạn tên là gì?']] },
  { id: 'jogger', spr: 'triathleterunnerf-gen3', name: 'Runner Kate', vi: 'Chị chạy bộ Kate', walk: true, run: true, k: 1.05, pkm: 52,
    look: { g: 'f', skin: 1, hair: 2, style: 0, outfit: { shirt: '#ff5a5a', shirt2: '#ffffff', pants: '#2b2b3a', shoe: '#ffffff' } }, acc: [],
    lines: [['I run every morning!', 'Sáng nào chị cũng chạy bộ!'], ['Running is fun!', 'Chạy bộ vui lắm!'], ['Let\'s exercise together!', 'Cùng tập thể dục nào!']] },
  { id: 'fisher', spr: 'fisherman', name: 'Fisherman Joe', vi: 'Chú câu cá Joe', walk: true, k: 1.1, pkm: 129,
    look: { g: 'm', skin: 3, hair: 0, style: 2, outfit: { shirt: '#6aa0d6', shirt2: '#ffffff', pants: '#4a5a3a', cap: '#e6c27a', shoe: '#3a2a20' } }, acc: [],
    lines: [['I caught a big Magikarp!', 'Chú bắt được một con Magikarp to!'], ['Fishing needs patience.', 'Câu cá cần kiên nhẫn.'], ['The sea is beautiful today.', 'Hôm nay biển đẹp quá.']] },
];

// ───────────────────────── Phụ kiện ─────────────────────────
const AM = new Map();
const am = c => AM.get(c) || (AM.set(c, new THREE.MeshLambertMaterial({ color: c })), AM.get(c));
function mesh(geo, c, x, y, z, rx = 0, ry = 0, rz = 0) { const m = new THREE.Mesh(geo, am(c)); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m; }
const HY = 0.33;     // tâm đầu (toạ độ khớp đầu, xem 3d-char.js)
const ACC = {
  coat(P) {           // áo blouse trắng dài tới gối + tay áo
    const t = P.torso.pivot;
    t.add(mesh(new THREE.CylinderGeometry(0.215, 0.3, 0.72, 14, 1, true), '#fbfbfb', 0, 0.6, 0));
    t.add(mesh(new THREE.BoxGeometry(0.06, 0.5, 0.02), '#e8e8e8', 0.09, 0.72, 0.24, -0.1));
    t.add(mesh(new THREE.BoxGeometry(0.06, 0.5, 0.02), '#e8e8e8', -0.09, 0.72, 0.24, -0.1));
    for (const a of [P.aL, P.aR]) a.pivot.add(mesh(new THREE.CylinderGeometry(0.095, 0.1, 0.3, 10), '#fbfbfb', 0, -0.12, 0));
  },
  apron(P, look) {
    const t = P.torso.pivot, c = look.outfit && look.outfit.shirt2 || '#ffffff';
    t.add(mesh(new THREE.BoxGeometry(0.3, 0.44, 0.02), c, 0, 0.68, 0.235, -0.12));
    t.add(mesh(new THREE.BoxGeometry(0.5, 0.04, 0.42), c, 0, 0.88, 0, 0, 0, 0));
  },
  glasses(P) {
    const h = P.head.pivot, g = new THREE.TorusGeometry(0.068, 0.014, 6, 14);
    h.add(mesh(g, '#2a2a2a', 0.12, HY - 0.02, 0.33), mesh(g, '#2a2a2a', -0.12, HY - 0.02, 0.33), mesh(new THREE.BoxGeometry(0.1, 0.014, 0.014), '#2a2a2a', 0, HY - 0.01, 0.335));
  },
  nurse(P) {
    const h = P.head.pivot;
    h.add(mesh(new THREE.BoxGeometry(0.34, 0.14, 0.2), '#ffffff', 0, HY + 0.37, 0.08, -0.3));
    h.add(mesh(new THREE.BoxGeometry(0.1, 0.03, 0.02), '#e5483b', 0, HY + 0.4, 0.19, -0.3), mesh(new THREE.BoxGeometry(0.03, 0.1, 0.02), '#e5483b', 0, HY + 0.4, 0.19, -0.3));
  },
  police(P) {
    const h = P.head.pivot;
    h.add(mesh(new THREE.CylinderGeometry(0.36, 0.33, 0.16, 18), '#22407a', 0, HY + 0.3, 0));
    h.add(mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 16), '#111a2e', 0, HY + 0.23, 0.3, 0.25, 0, 0));
    h.add(mesh(new THREE.BoxGeometry(0.09, 0.09, 0.02), '#ffcb05', 0, HY + 0.31, 0.35));
  },
  chef(P) {
    const h = P.head.pivot;
    h.add(mesh(new THREE.CylinderGeometry(0.27, 0.25, 0.3, 16), '#ffffff', 0, HY + 0.42, 0));
    h.add(mesh(new THREE.SphereGeometry(0.3, 14, 10), '#ffffff', 0, HY + 0.6, 0));
  },
};

/** Tạo 1 nhân vật NPC (dùng lại được cho cốt truyện) */
export function makeNpcChar(def) {
  const c = new Chibi(def.look, { lite: true });
  if (c.backpack) c.backpack.visible = false;
  for (const a of def.acc || []) ACC[a] && ACC[a](c.parts, c.look);
  c.group.scale.setScalar(def.k || 1);
  c.group.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return c;
}

// ───────────────────────── HÌNH 2D NGƯỜI HUẤN LUYỆN (04/12/2026) ─────────────────────────
export const TRAINER_URL = name => `https://play.pokemonshowdown.com/sprites/trainers/${name}.png`;
const TR_CACHE = new Map();
const NPC_H = 1.95;                 // chiều cao người lớn (m) khi k = 1; trẻ em k ≈ 0.86

/** Đo khung bao (pixel có màu) của 1 canvas */
function bboxOf(cv) {
  const g = cv.getContext('2d', { willReadFrequently: true }), d = g.getImageData(0, 0, cv.width, cv.height).data;
  let minX = cv.width, minY = cv.height, maxX = -1, maxY = -1;
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) {
    if (d[(y * cv.width + x) * 4 + 3] > 40) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  }
  if (maxY < 0) return { minX: 0, minY: 0, maxX: cv.width - 1, maxY: cv.height - 1 };
  return { minX, minY, maxX, maxY };
}
function texOf(cv) {
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/** Hình tự vẽ (pixel, cùng kiểu hình Showdown) cho người kho không có: Joy, Jenny. Thêm kiểu mới ở CUSTOM. */
const CUSTOM = {
  joy:   { hair: ['#ff9cc8', '#e86aa5', '#ffd0e6'], top: ['#ffc8de', '#f09cc0'], skirt: ['#ffc8de', '#f09cc0'], apron: ['#ffffff', '#e4e4ee'],
           leg: ['#fff1e6', '#f2d6c4'], shoe: ['#ffffff', '#d8d8e2'], hat: 'nurse', loops: true },
  jenny: { hair: ['#3fc9a8', '#23927a', '#9ff0dc'], top: ['#3366c4', '#234a94'], skirt: ['#22407a', '#172d58'], collar: '#cfe6ff', tie: '#ffcb05',
           leg: ['#30303f', '#20202c'], shoe: ['#1b1b28', '#0f0f18'], glove: '#1b1b28', hat: 'police' },
};
function drawCustom(kind) {
  const P = CUSTOM[kind]; if (!P) return null;
  const W = 52, H = 82, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'), SK = ['#ffdcc4', '#f0b896'];
  const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const E = (c, cx, cy, rx, ry) => { g.fillStyle = c; for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / (ry + 0.5)) ** 2))); g.fillRect(cx - w, cy + y, w * 2 + 1, 1); } };
  const T = (c, y0, y1, l0, r0, l1, r1) => { g.fillStyle = c; for (let y = y0; y <= y1; y++) { const k = (y - y0) / Math.max(1, y1 - y0); const l = Math.round(l0 + (l1 - l0) * k), r = Math.round(r0 + (r1 - r0) * k); g.fillRect(l, y, r - l + 1, 1); } };
  const cx = 26;
  // chân (đứng chéo nhẹ) + giày
  R(P.leg[0], 20, 60, 4, 14); R(P.leg[1], 23, 60, 1, 14); R(P.leg[0], 28, 60, 4, 14); R(P.leg[1], 31, 60, 1, 14);
  R(P.shoe[0], 19, 74, 6, 3); R(P.shoe[1], 19, 76, 6, 1); R(P.shoe[0], 27, 74, 6, 3); R(P.shoe[1], 27, 76, 6, 1);
  // váy xoè
  T(P.skirt[0], 47, 61, 18, 33, 13, 38); T(P.skirt[1], 47, 61, 29, 33, 31, 38);
  R(P.skirt[1], 14, 60, 24, 1);
  // thân (thắt eo)
  T(P.top[0], 33, 47, 18, 33, 20, 31); T(P.top[1], 33, 47, 30, 33, 29, 31);
  // tay: trái thả, phải chống hông
  T(P.top[0], 34, 44, 14, 17, 13, 16); T(P.top[1], 34, 44, 16, 17, 15, 16);
  R(P.glove || SK[0], 13, 45, 4, 3); R(P.glove || SK[1], 15, 47, 2, 1);
  T(P.top[0], 34, 40, 34, 37, 36, 39); T(P.top[1], 39, 41, 36, 39, 33, 36); R(P.glove || SK[0], 31, 41, 3, 3);
  if (P.apron) { T(P.apron[0], 37, 59, 21, 30, 18, 33); T(P.apron[1], 37, 59, 28, 30, 30, 33); R(P.apron[0], 22, 33, 2, 4); R(P.apron[0], 28, 33, 2, 4); R(P.apron[1], 20, 47, 12, 1); }
  if (P.tie) { T(P.collar, 33, 35, 22, 29, 23, 28); R(P.tie, 25, 34, 2, 7); R('#c79a00', 26, 40, 1, 1); R('#ffcb05', 19, 37, 3, 2); R('#111a2e', 18, 46, 15, 2); R('#ffcb05', 25, 46, 2, 2); }
  // cổ + đầu (đầu to kiểu hình Pokémon)
  R(SK[0], 24, 29, 4, 4); R(SK[1], 27, 29, 1, 4);
  E(SK[0], cx, 20, 9, 10); R(SK[1], 33, 16, 2, 10);
  // tóc: phần trên + mái + 2 bên
  E(P.hair[0], cx, 15, 11, 8); R(SK[0], 17, 18, 18, 0);
  T(P.hair[0], 9, 17, 15, 37, 16, 36);
  for (let x = 17; x <= 35; x += 4) T(P.hair[0], 17, 19, x, x + 3, x + 1, x + 2);       // mái tóc so le
  T(P.hair[1], 9, 17, 33, 37, 33, 36); R(P.hair[2], 19, 11, 6, 1); R(P.hair[2], 18, 12, 3, 1);
  R(P.hair[0], 15, 17, 3, 12); R(P.hair[1], 34, 17, 3, 12);
  if (P.loops) {                                    // 2 búi tóc vòng của chị Joy
    E(P.hair[0], 12, 30, 5, 6); E(P.hair[1], 40, 30, 5, 6); E(P.hair[0], 39, 29, 4, 5);
    E(SK[0], 12, 30, 2, 2); E(SK[1], 40, 30, 2, 2); R(P.hair[2], 9, 27, 2, 1);
  } else { R(P.hair[0], 15, 29, 4, 6); R(P.hair[1], 34, 29, 3, 7); R(P.hair[0], 16, 35, 2, 2); }
  // mặt
  R('#ffffff', 20, 20, 4, 4); R('#ffffff', 28, 20, 4, 4);
  R(kind === 'joy' ? '#3a6ad8' : '#1f5a7a', 21, 20, 3, 4); R(kind === 'joy' ? '#3a6ad8' : '#1f5a7a', 29, 20, 3, 4);
  R('#141428', 22, 21, 2, 2); R('#141428', 30, 21, 2, 2); R('#ffffff', 21, 20, 1, 1); R('#ffffff', 29, 20, 1, 1);
  R('#3a2a2a', 20, 19, 4, 1); R('#3a2a2a', 28, 19, 4, 1);
  R('#ffa0b4', 18, 25, 2, 1); R('#ffa0b4', 32, 25, 2, 1); R('#d0506a', 25, 26, 3, 1); R('#a83a52', 26, 27, 1, 1);
  // mũ
  if (P.hat === 'nurse') { T('#ffffff', 4, 10, 18, 34, 17, 35); R('#dcdce6', 17, 10, 19, 1); R('#e5483b', 25, 5, 2, 5); R('#e5483b', 23, 6, 6, 2); }
  if (P.hat === 'police') {
    T('#2a4c8c', 3, 9, 17, 35, 15, 37); R('#1c3566', 15, 9, 23, 2); R('#0f1a33', 16, 11, 20, 2); R('#3d64ad', 18, 4, 8, 1);
    R('#ffcb05', 24, 4, 4, 4); R('#c79a00', 25, 7, 2, 1);
  }
  // viền tối 1px + làm sắc cạnh (giống hình pixel của Showdown)
  const d = g.getImageData(0, 0, W, H), a = d.data, o = new Uint8ClampedArray(a);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4; if (a[i + 3] > 40) continue;
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const X = x + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < W && Y < H && a[(Y * W + X) * 4 + 3] > 40; });
    if (near) { o[i] = 44; o[i + 1] = 32; o[i + 2] = 52; o[i + 3] = 255; }
  }
  for (let i = 3; i < o.length; i += 4) o[i] = o[i] < 128 ? 0 : 255;
  g.putImageData(new ImageData(o, W, H), 0, 0);
  return cv;
}

/** Tải hình (có cache). Trả { tex, W, H, bbox } hoặc lỗi nếu không tải được. */
export function loadTrainer(name) {
  if (TR_CACHE.has(name)) return TR_CACHE.get(name);
  const p = new Promise((resolve, reject) => {
    if (name.startsWith('custom:')) {
      const cv = drawCustom(name.slice(7)); if (!cv) return reject(new Error('custom ' + name));
      return resolve({ tex: texOf(cv), W: cv.width, H: cv.height, bbox: bboxOf(cv) });
    }
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
        cv.getContext('2d').drawImage(img, 0, 0);
        resolve({ tex: texOf(cv), W: cv.width, H: cv.height, bbox: bboxOf(cv) });
      } catch (e) { reject(e); }
    };
    img.onerror = () => reject(new Error('img ' + name));
    img.src = TRAINER_URL(name);
  });
  TR_CACHE.set(name, p);
  p.catch(() => {});
  return p;
}

/** NPC dạng hình 2D. Cùng cách dùng với Chibi: .group, .h, update(dt, speed), play(act), dispose(). */
export class TrainerBill {
  constructor(atlas, k = 1) {
    this.group = new THREE.Group(); this.body = new THREE.Group(); this.group.add(this.body);
    this.mat = new THREE.SpriteMaterial({ map: atlas.tex, alphaTest: 0.5, transparent: false });
    this.sprite = new THREE.Sprite(this.mat); this.body.add(this.sprite);
    const b = atlas.bbox, bh = b.maxY - b.minY + 1, bw = b.maxX - b.minX + 1;
    this.h = NPC_H * k; const s = this.h / bh;
    this.sx = atlas.W * s; this.sy = atlas.H * s;
    this.sprite.center.set((b.minX + b.maxX + 1) / 2 / atlas.W, (atlas.H - 1 - b.maxY) / atlas.H);   // neo giữa chân
    this.sprite.scale.set(this.sx, this.sy, 1);
    this.shadow = new THREE.Mesh(shadowGeo, shadowMat); this.shadow.rotation.x = -Math.PI / 2; this.shadow.position.y = 0.03;
    const sw = Math.max(0.7, bw * s * 0.9); this.shadow.scale.set(sw, sw * 0.45, 1); this.group.add(this.shadow);
    this.flip = false; this.t = Math.random() * 6; this.ph = 0; this.hop = 0;
  }
  /** Hình gốc nhìn sang TRÁI màn hình. dir = hướng đi/nhìn trên mặt đất (x, z) → lật nếu hướng sang phải màn hình */
  face(dx, dz) {
    if (Math.abs(dx) + Math.abs(dz) < 1e-4) return;
    const { right } = camGroundAxes(), side = (dx * right.x + dz * right.z) / Math.hypot(dx, dz);
    if (side > 0.2) this.flip = true; else if (side < -0.2) this.flip = false;      // vùng giữa: giữ nguyên (khỏi giật)
  }
  play(act) { if (act === 'wave') this.hop = Math.max(this.hop, 0.5); }
  update(dt, speed = 0) {
    this.t += dt;
    let y = 0, sy = 1, sx = 1, rot = 0;
    if (speed > 0.05) {                     // bước đi: nhún + nghiêng nhẹ
      this.ph += dt * (5 + speed * 1.6);
      y = Math.abs(Math.sin(this.ph)) * 0.09; rot = Math.sin(this.ph) * 0.05;
      sy = 1 - Math.abs(Math.cos(this.ph)) * 0.03;
    } else { this.ph = 0; sy = 1 + Math.sin(this.t * 2.2) * 0.012; }      // đứng: thở
    if (this.hop > 0) { this.hop = Math.max(0, this.hop - dt); const q = this.hop / 0.5; y += Math.sin(q * Math.PI) * 0.22; }   // chào: nhảy nhẹ
    this.body.position.y = y; this.mat.rotation = rot;
    this.sprite.scale.set(this.sx * sx * (this.flip ? -1 : 1), this.sy * sy, 1);
  }
  dispose() { if (this.group.parent) this.group.parent.remove(this.group); this.mat.dispose(); }
}

/** Pokémon đứng làm NPC (spr 'pkm:ID'): bọc PkmSprite cho cùng cách dùng với TrainerBill */
class PkmBill {
  constructor(p) { this.p = p; this.group = p.group; this.h = Math.max(0.6, p.height || 1); this.hop = 0; }
  face(dx, dz) { this.p.faceByVelocity(dx, dz); }
  play(act) { if (act === 'wave') this.hop = 0.5; }
  update(dt) {
    if (this.hop > 0) { this.hop = Math.max(0, this.hop - dt); this.p.body.position.y = Math.sin(this.hop / 0.5 * Math.PI) * 0.3; }
    this.p.update(dt);
  }
  dispose() { if (this.group.parent) this.group.parent.remove(this.group); const i = allSprites.indexOf(this.p); if (i >= 0) allSprites.splice(i, 1); }
}

/** NPC cốt truyện → hình (bảng thầy duyệt 04/12/2026). 'a+b' = đứng cạnh nhau · 'custom:x' = tự vẽ · 'pkm:52' = hình Pokémon */
export const STORY_SPR = {
  'Mom': 'mom-johto', 'Nurse Joy': 'custom:joy', 'Officer Jenny': 'custom:jenny', 'Professor Oak': 'oak',
  'Professor Ivy': 'scientistf', 'Professor Elm': 'elm', 'Professor Birch': 'birch', 'Professor Rowan': 'rowan',
  'Professor Juniper': 'juniper', 'Professor Sycamore': 'sycamore', 'Professor Kukui': 'kukui',
  'Principal Oak': 'samsonoak', 'Professor Cerise': 'scientist', 'Professor Sada': 'sada', 'Misty': 'misty',
  'Brock': 'brock', 'Tracey': 'artist', 'May': 'may', 'Max': 'schoolkid-gen3', 'Dawn': 'dawn', 'Iris': 'iris',
  'Cilan': 'cilan', 'Bonnie': 'preschoolerf', 'Clemont': 'clemont', 'Serena': 'serena-anime', 'Lillie': 'lillie',
  'Mallow': 'mallow', 'Sophocles': 'sophocles', 'Kiawe': 'kiawe', 'Lana': 'lana', 'Goh': 'schoolkid-gen8',
  'Nemona': 'nemona-s', 'Arven': 'arven-s', 'Penny': 'penny', 'Gary': 'blue', 'Morrison': 'camper-gen3',
  'Paul': 'acetrainer-gen4', 'Trip': 'acetrainer', 'Alain': 'alain', 'Gladion': 'gladion', 'Leon': 'leon',
  'Daisy': 'beauty', 'Lt. Surge': 'ltsurge', 'Sabrina': 'sabrina', 'Erika': 'erika', 'Koga': 'koga',
  'Blaine': 'blaine', 'Jessie & James': 'teamrocket', 'Cissy': 'swimmerf', 'Rudy': 'acetrainer-gen3',
  'Falkner': 'falkner', 'Bugsy': 'bugsy', 'Whitney': 'whitney', 'Morty': 'morty', 'Jasmine': 'jasmine',
  'Chuck': 'chuck', 'Pryce': 'pryce', 'Clair': 'clair', 'Roxanne': 'roxanne', 'Brawly': 'brawly', 'Wattson': 'wattson',
  'Flannery': 'flannery', 'Norman': 'norman', 'Winona': 'winona', 'Tate & Liza': 'tateandliza-gen3', 'Juan': 'juan',
  'Roark': 'roark', 'Gardenia': 'gardenia', 'Maylene': 'maylene', 'Crasher Wake': 'crasherwake', 'Fantina': 'fantina',
  'Byron': 'byron', 'Candice': 'candice', 'Volkner': 'volkner', 'Chili, Cress & Cilan': 'chili+cress+cilan',
  'Lenora': 'lenora', 'Burgh': 'burgh', 'Elesa': 'elesa', 'Clay': 'clay', 'Skyla': 'skyla', 'Brycen': 'brycen',
  'Drayden': 'drayden', 'Viola': 'viola', 'Grant': 'grant', 'Korrina': 'korrina', 'Ramos': 'ramos',
  'Valerie': 'valerie', 'Olympia': 'olympia', 'Wulfric': 'wulfric', 'Kahuna Hala': 'hala', 'Kahuna Olivia': 'olivia',
  'Kahuna Nanu': 'nanu', 'Kahuna Hapu': 'hapu', 'Milo': 'milo', 'Nessa': 'nessa', 'Kabu': 'kabu', 'Bea': 'bea',
  'Opal': 'opal', 'Gordie': 'gordie', 'Piers': 'piers', 'Raihan': 'raihan', 'Katy': 'katy', 'Brassius': 'brassius',
  'Iono': 'iono', 'Kofu': 'kofu', 'Larry': 'larry', 'Ryme': 'ryme', 'Tulip': 'tulip', 'Grusha': 'grusha',
  'Jessie': 'teamrocket', 'James': 'teamrocket', 'Meowth': 'pkm:52', 'Team Aqua Grunt': 'aquagrunt',
  'Team Magma Grunt': 'magmagrunt', 'Team Galactic Grunt': 'galacticgrunt', 'Cyrus': 'cyrus',
  'Team Plasma Grunt': 'plasmagrunt', 'Lysandre': 'lysandre', 'Team Flare Grunt': 'flaregrunt',
  'Team Skull Grunt': 'skullgrunt', 'Guzma': 'guzma', 'Team Star Grunt': 'stargrunt-s', 'Samurai': 'bugcatcher',
  'Flint': 'hiker', 'Seymour': 'scientist-gen1', 'Melanie': 'pokemonbreederf', 'Damian': 'punkguy',
  'Tommy': 'preschooler', 'Anthony': 'gentleman', 'Ritchie': 'youngster', 'Drake': 'veteran', 'Kurt': 'kurt',
  'Liza': 'pokemonrangerf', 'Day Care Lady': 'nurseryaide', 'Dragon Elder': 'sage', 'Harrison': 'acetrainer-gen2',
  'Tyson': 'acetrainer-gen3', 'Riley': 'riley', 'Tobias': 'acetrainer-gen4dp', 'Cameron': 'acetrainer', 'Hau': 'hau',
  'Chloe': 'schoolkidf-gen8', 'Cynthia': 'cynthia', 'Director Clavell': 'clavell-s', 'Poppy': 'poppy',
  'Hassel': 'hassel', 'Rika': 'rika', 'Geeta': 'geeta',
};


/** Biển tên trên đầu */
function nameTag(name, sub) {
  const W = 512, H = 150, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = 'rgba(16,32,58,.82)'; g.beginPath(); g.roundRect(8, 8, W - 16, H - 16, 40); g.fill();
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 52px system-ui, sans-serif'; g.fillText('💬 ' + name, W / 2, 56, W - 40);
  g.fillStyle = '#ffd86a'; g.font = '800 36px system-ui, sans-serif'; g.fillText(sub, W / 2, 108, W - 40);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  s.scale.set(1.9, 1.9 * H / W, 1); s.renderOrder = 5;
  return s;
}
let MARK_TEX = null;
function questMark() {
  if (!MARK_TEX) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
    g.fillStyle = '#ffcb05'; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); g.lineWidth = 8; g.strokeStyle = '#3a2a00'; g.stroke();
    g.fillStyle = '#3a2a00'; g.font = '900 92px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 64, 70);
    MARK_TEX = new THREE.CanvasTexture(cv); MARK_TEX.colorSpace = THREE.SRGBColorSpace;
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: MARK_TEX, transparent: true, depthWrite: false })); s.scale.set(0.7, 0.7, 1); s.renderOrder = 6; s.visible = false;
  return s;
}

const CSS = `
#npc-bub { position: fixed; z-index: 31; left: 0; top: 0; transform: translate(-50%, -100%); max-width: min(78vw, 340px); background: #fffdf5; color: #14233d;
  border-radius: 18px; padding: 10px 12px 10px 14px; box-shadow: 0 8px 24px rgba(0,0,0,.35); display: none; pointer-events: auto; }
#npc-bub.show { display: block; } #npc-bub::after { content: ''; position: absolute; left: 50%; bottom: -10px; margin-left: -10px; border: 10px solid transparent; border-bottom: 0; border-top-color: #fffdf5; }
#npc-bub .n { font-size: 12px; font-weight: 900; color: #c45f00; } #npc-bub .e { font-size: 17px; font-weight: 900; color: #1d4ed8; line-height: 1.25; }
#npc-bub .v { font-size: 13px; font-weight: 800; color: #5b6880; margin-top: 2px; }
#npc-bub button { position: absolute; right: -10px; top: -12px; width: 40px; height: 40px; border-radius: 50%; background: #ffcb05; font-size: 18px; box-shadow: 0 2px 6px rgba(0,0,0,.3); }
`;

export const Npc = {
  /** ctx = { S, H, nearX, homes: () => world.cityHomes, onTalk(npc) → bool, questMark(npc) → bool, busy() → bool } */
  init(ctx) {
    this.ctx = ctx; this.list = []; this.pending = null; this.talking = null;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    this.bub = document.createElement('div'); this.bub.id = 'npc-bub';
    this.bub.innerHTML = '<div class="n"></div><div class="e"></div><div class="v"></div><button aria-label="Nghe lại">🔊</button>';
    this.bub.querySelector('button').onclick = e => { e.stopPropagation(); if (this.talking) speakEn(this.talking.line[0]); };
    document.body.appendChild(this.bub);
  },
  /** gọi sau khi dựng thế giới */
  setup() {
    const homes = this.ctx.homes() || {};
    const nWalkAll = RESIDENTS.filter(d => d.walk).length || 1; let nWalk = 0;
    for (const def of RESIDENTS) {
      let base;
      if (def.home) { const h = homes[def.home]; if (!h) continue; const sx = -Math.sin(h.a) * 1.4, sz = Math.cos(h.a) * 1.4; base = { x: h.door.x + sx, z: h.door.z + sz, face: Math.atan2(-h.door.x, -h.door.z) }; }
      else {                                        // người đi dạo: chia đều các hướng, mỗi người 1 góc thị trấn (04/12)
        const a = (nWalk++ / nWalkAll) * Math.PI * 2 + 0.6;
        let r = 22 + Math.random() * 24; for (let t = 0; t < 8 && !this.free(Math.cos(a) * r, Math.sin(a) * r); t++) r = 12 + Math.random() * 38;
        base = { x: Math.cos(a) * r, z: Math.sin(a) * r, face: 0, sec: a };
      }
      this.list.push({ def, base, sec: base.sec, pos: V(base.x, 0, base.z), yaw: base.face, goal: null, wait: def.walk ? 2 + Math.random() * 4 : 5 + Math.random() * 15, char: null, pkm: null, tag: null, mark: null, said: -1, idleT: 4 + Math.random() * 6 });
    }
  },
  /** Dựng NPC: hình 2D (tải xong mới hiện); không tải được → chibi cũ */
  build(n) {
    if (n.loading) return;
    if (!n.def.spr || n.noSpr) { this.finish(n, makeNpcChar(n.def)); return; }
    n.loading = true;
    if (n.def.spr.startsWith('pkm:')) {                 // Pokémon làm điểm truyện
      const p = new PkmSprite(+n.def.spr.slice(4), { scale: n.def.k || 1 });
      p.load(40).then(ok => { n.loading = false; const b = new PkmBill(p); if (ok && n.want2) this.finish(n, b); else b.dispose(); }, () => { n.loading = false; });
      return;
    }
    loadTrainer(n.def.spr).then(a => { n.loading = false; if (n.want2) this.finish(n, new TrainerBill(a, n.def.k || 1)); },
      () => { n.loading = false; n.noSpr = true; if (n.want2) this.finish(n, makeNpcChar(n.def)); });
  },
  finish(n, c) {
    n.char = c; const h = c.h || 2.0 * (n.def.k || 1);
    n.tag = nameTag(n.def.name, n.def.vi); c.group.add(n.tag);
    n.mark = questMark(); c.group.add(n.mark);
    if (c.h) { n.tag.position.y = h + 0.4; n.mark.baseY = h + 1.05; }       // hình 2D: không bị co theo k
    else { n.tag.position.y = 2.25; n.mark.baseY = 2.95; }
    n.mark.position.y = n.mark.baseY;
    c.group.traverse(o => { o.userData.npc = n; });
    Core.scene.add(c.group);
    if (n.def.pkm) { n.pkm = new PkmSprite(n.def.pkm, { scale: 0.7 }); Core.scene.add(n.pkm.group); n.pkm.load(40).catch(() => {}); }
  },
  drop(n) {
    n.want2 = false;
    if (n.char) { n.char.dispose(); n.char = null; }
    if (n.pkm) { Core.scene.remove(n.pkm.group); n.pkm.dispose && n.pkm.dispose(); n.pkm = null; }
  },
  /** chạm: trả về NPC bị chạm (hoặc null) */
  pick(ray) {
    const objs = []; for (const n of this.list) if (n.char && n.char.group.visible) objs.push(n.char.group);
    if (!objs.length) return null;
    const hit = ray.intersectObjects(objs, true)[0];
    return hit ? hit.object.userData.npc || null : null;
  },
  /** điểm đứng để nói chuyện (giữa người chơi và NPC) */
  approach(n, from) {
    const { nearX } = this.ctx, x = nearX(n.pos.x, from.x), z = nearX(n.pos.z, from.z);
    const dx = from.x - x, dz = from.z - z, d = Math.hypot(dx, dz) || 1;
    return V(x + dx / d * 1.7, 0, z + dz / d * 1.7);
  },
  want(n) { this.pending = n; this.hide(); },
  talk(n) {
    this.pending = null;
    if (this.ctx.onTalk && this.ctx.onTalk(n)) return;           // đang mang nhiệm vụ → cốt truyện lo
    const L = n.def.lines.length ? n.def.lines : GREET_TOWN;
    let i = Math.floor(Math.random() * L.length); if (i === n.said && L.length > 1) i = (i + 1) % L.length; n.said = i;
    this.say(n, L[i]);
    n.char && n.char.play('wave');
  },
  /** cho NPC nói 1 câu (dùng chung cho cốt truyện) */
  say(n, line, { speak = true } = {}) {
    this.talking = { n, line, t: 0 }; n.goal = null; n.wait = Math.max(n.wait, 6);
    this.bub.querySelector('.n').textContent = `${n.def.name} · ${n.def.vi}`;
    this.bub.querySelector('.e').textContent = line[0];
    this.bub.querySelector('.v').textContent = line[1] || '';
    this.bub.classList.add('show');
    if (speak) speakEn(line[0]);
  },
  hide() { this.talking = null; this.bub.classList.remove('show'); },
  /** Đợt B: thêm 1 nhân vật (cốt truyện) đứng ở (x, z). def giống RESIDENTS (id, spr, name, vi, k, lines, pkm) */
  add(def, x, z, face = 0) {
    const n = { def, base: { x, z, face }, pos: V(x, 0, z), yaw: face, goal: null, wait: 3 + Math.random() * 6, char: null, pkm: null, tag: null, mark: null, said: -1, idleT: 4 + Math.random() * 6 };
    this.list.push(n); return n;
  },
  remove(n) { if (!n) return; this.drop(n); const i = this.list.indexOf(n); if (i >= 0) this.list.splice(i, 1); if (this.pending === n) this.pending = null; if (this.talking && this.talking.n === n) this.hide(); },
  /** dời chỗ đứng (vd. chỗ ghi trong bảng bị cây che → dời ra chỗ trống) */
  moveTo(n, x, z) { n.base.x = x; n.base.z = z; n.pos.set(x, 0, z); n.goal = null; n.away = false; },
  byId(id) { return this.list.find(n => n.def.id === id || n.def.name === id); },

  /** chỗ này đi được không (không nhà, cây, nước) — có biên an toàn 0,7 m */
  free(x, z) {
    const W = this.ctx.S.world; if (!W || !W.isWalkable) return true;
    return W.isWalkable(x, z) && W.isWalkable(x + 0.7, z) && W.isWalkable(x - 0.7, z) && W.isWalkable(x, z + 0.7) && W.isWalkable(x, z - 0.7);
  },
  /** đoạn thẳng a → b không vướng gì (bỏ qua 1,2 m đầu: chỗ đứng trước cửa có thể sát tường) */
  clear(ax, az, bx, bz) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.8);
    for (let i = 1; i <= n; i++) { const k = i / n; if (k * d < 1.2) continue; if (!this.free(ax + (bx - ax) * k, az + (bz - az) * k)) return false; }
    return true;
  },
  /** người đi dạo: điểm mới cách 6–22 m, trong góc thị trấn của mình (bán kính 16–50), cách người khác ≥ 9 m, đường đi không vướng */
  roamGoal(n) {
    const sec = n.sec ?? Math.atan2(n.pos.z, n.pos.x);          // mỗi người đi dạo giữ 1 góc riêng của thị trấn
    for (let t = 0; t < 16; t++) {
      const a = sec + (Math.random() - 0.5) * 1.3, r = 16 + Math.random() * 34, x = Math.cos(a) * r, z = Math.sin(a) * r;
      const d = Math.hypot(x - n.pos.x, z - n.pos.z);
      if (d < 6 || d > 22) continue;
      if (this.list.some(o => o !== n && Math.hypot(o.pos.x - x, o.pos.z - z) < 9)) continue;     // không đứng sát người khác
      if (this.clear(n.pos.x, n.pos.z, x, z)) return V(x, 0, z);
    }
    return null;
  },
  /** người ở nhà: đi loanh quanh 2–4 m trước cửa */
  nearGoal(n) {
    for (let t = 0; t < 8; t++) {
      const a = Math.random() * Math.PI * 2, r = 2.5 + Math.random() * 2.5, x = n.base.x + Math.cos(a) * r, z = n.base.z + Math.sin(a) * r;
      if (this.clear(n.base.x, n.base.z, x, z)) return V(x, 0, z);
    }
    return null;
  },
  update(dt) {
    const { S, H, nearX } = this.ctx; if (!S.T) return;
    const px = S.T.pos.x, pz = S.T.pos.z, busy = this.ctx.busy && this.ctx.busy();
    for (const n of this.list) {
      if (n.off) { if (n.char || n.want2) this.drop(n); continue; }
      const x = nearX(n.pos.x, px), z = nearX(n.pos.z, pz), d = Math.hypot(x - px, z - pz);
      if (d < NEAR && !n.char && !busy) { n.want2 = true; this.build(n); }
      else if ((d > NEAR + 8 || busy) && (n.char || n.want2)) this.drop(n);
      // đi dạo (cả khi chưa dựng, để vị trí luôn tự nhiên)
      const talkingMe = this.talking && this.talking.n === n;
      let speed = 0;
      if (n.hold) n.goal = null;
      if (!talkingMe && !n.hold) {
        if (!n.goal) {
          n.wait -= dt;
          if (n.wait <= 0) {
            if (n.def.walk) n.goal = this.roamGoal(n);                       // đi dạo khắp thị trấn
            else if (n.away) { n.goal = V(n.base.x, 0, n.base.z); n.away = false; }   // về lại trước cửa
            else { n.goal = this.nearGoal(n); n.away = !!n.goal; }           // đi loanh quanh trước cửa nhà
            if (!n.goal) n.wait = 2 + Math.random() * 3;
          }
        } else {
          const gx = n.goal.x - n.pos.x, gz = n.goal.z - n.pos.z, gd = Math.hypot(gx, gz), sp = n.def.run ? 3.4 : n.def.walk ? 1.3 : 0.9;
          if (gd < 0.15) { n.goal = null; n.wait = n.def.walk ? (n.def.run ? 0.3 : 3) + Math.random() * 4 : n.away ? 4 + Math.random() * 5 : 14 + Math.random() * 16; }
          else { const st = Math.min(gd, sp * dt); n.pos.x += gx / gd * st; n.pos.z += gz / gd * st; speed = sp; n.yaw = Math.atan2(gx, gz); }
        }
      }
      if (!n.char) continue;
      const g = n.char.group, gx = nearX(n.pos.x, px), gz = nearX(n.pos.z, pz);
      g.position.set(gx, H(gx, gz), gz);
      let want = n.yaw;
      if (talkingMe || n.hold || (d < 6 && !speed)) want = Math.atan2(px - gx, pz - gz);       // quay nhìn người chơi khi lại gần
      else if (!n.def.walk && !speed && !n.away) want = n.base.face;
      g.rotation.y += Math.atan2(Math.sin(want - g.rotation.y), Math.cos(want - g.rotation.y)) * Math.min(1, dt * 6);
      if (n.char.face) n.char.face(Math.sin(want), Math.cos(want));            // hình 2D: lật theo hướng nhìn
      n.char.update(dt, speed, false);
      if (!speed && !talkingMe) { n.idleT -= dt; if (n.idleT <= 0) { n.idleT = 7 + Math.random() * 9; if (d < 12) n.char.play('wave'); } }
      if (n.pkm) {
        const side = n.def.walk ? -1.0 : 1.3, fx = Math.sin(g.rotation.y), fz = Math.cos(g.rotation.y);
        const tx = gx + fz * side - fx * (n.def.walk ? 0.9 : -0.2), tz = gz - fx * side - fz * (n.def.walk ? 0.9 : -0.2);
        const pp = n.pkm.group.position, mx = tx - pp.x, mz = tz - pp.z, md = Math.hypot(mx, mz);
        if (md > 6) pp.set(tx, H(tx, tz), tz);
        else if (md > 0.05) { const st = Math.min(md, Math.max(1.5, md * 3) * dt); pp.x += mx / md * st; pp.z += mz / md * st; pp.y = H(pp.x, pp.z); n.pkm.faceByVelocity(mx, mz); }
        else n.pkm.faceToward(gx, gz);
        n.pkm.update && n.pkm.update(dt);
      }
      if (n.mark) { const on = !!(this.ctx.questMark && this.ctx.questMark(n)); n.mark.visible = on; if (on) n.mark.position.y = n.mark.baseY + Math.sin(Core.time * 4) * 0.12; }
      // đến nơi thì nói
      if (this.pending === n && d < TALK_R + 0.4) this.talk(n);
    }
    // bong bóng thoại bám theo đầu NPC
    if (this.talking) {
      const T = this.talking, n = T.n; T.t += dt;
      const far = !n.char || Math.hypot(n.char.group.position.x - px, n.char.group.position.z - pz) > 8;
      if (far || T.t > 9 || busy) this.hide();
      else {
        const p = n.char.group.position.clone(); p.y += n.char.h ? n.char.h + 0.15 : 2.0 * (n.def.k || 1); p.project(Core.camera);
        if (p.z > 1) this.hide();
        else {
          const r = Core.canvas.getBoundingClientRect();
          const x = Math.max(120, Math.min(r.width - 120, (p.x + 1) / 2 * r.width)), y = Math.max(130, (1 - p.y) / 2 * r.height);
          this.bub.style.left = `${r.left + x}px`; this.bub.style.top = `${r.top + y}px`;
        }
      }
    }
  },
};
