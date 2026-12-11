/**
 * 3d-tree-recipe-std.js — CÂY CHIÊU CHUẨN 15 Ô cho 1 hệ (09/12/2026)
 *
 *  buildTree({ type, art, names, tweak }) → 15 công thức (8 Nhẹ · 4 Vừa · 2 Nặng · 1 Mega) dùng 11 khuôn chung.
 *   - names[ô] = [tên Việt, tên Anh, lõi (mô tả bằng lời), chữ ký]
 *   - tweak[ô] = ghi đè từng phần (params, slots, rare…) để hệ đó có kiểu riêng.
 *  Ô: claw combo dive glide (Nhẹ cận) · ball volley rain swarm (Nhẹ xa) · blast sweep (Vừa cận) · beam wall (Vừa xa) ·
 *     comet (Nặng cận) · vortex (Nặng xa) · mega.
 *  Mỗi hệ một file 3d-tree-recipe-<hệ>.js: bộ nét vẽ của hệ + tên 15 chiêu + vài chỗ ghi đè.
 */
import { SHAPES } from './3d-tree-skill-shapes.js';

const DIRN = { type: 'pick', vn: 'Chiều', list: [[1, 1], [-1, 1]], names: { 1: 'thuận', '-1': 'ngược' } };
const ENTRY = { type: 'pick', vn: 'Vào chiêu', list: [['stand', 4], ['hop', 3], ['recoil', 3]],
  byKind: { wing: [['hover', 6], ['recoil', 2]], fish: [['hop', 5], ['stand', 3]], serpent: [['recoil', 5], ['stand', 3]], round: [['hop', 4], ['stand', 4]] },
  names: { stand: 'đứng tụ lực', hop: 'nhảy lên', recoil: 'ngả ra lấy đà', hover: 'vỗ cánh bay lên', strafe: 'vừa lướt ngang vừa bắn' } };
const APPROACH = (list, byKind = {}) => ({ type: 'pick', vn: 'Vào đòn', noRepeat: true, list, byKind,
  names: { dash: 'lao thẳng', zigzag: 'lướt zic zắc', leap: 'nhảy vòng cung', teleport: 'dịch chuyển ra sau lưng', skydive: 'bay cao rồi bổ xuống', afterimage: 'lướt 3 phía để ảnh tàn' } });
const X = (v) => '×' + v.toFixed(2);

/** khung chuẩn từng ô: khuôn, hạng, phía, tham số, ô ngẫu nhiên, hiếm */
const STD = {
  claw: { tier: 1, side: 'melee', shapeKey: 'melee', params: { contact: 'claw' },
    slots: { approach: APPROACH([['dash', 4], ['zigzag', 3], ['teleport', 2]], { wing: [['dash', 3], ['teleport', 2]], serpent: [['dash', 4], ['zigzag', 2]] }),
      tilt: { type: 'pick', vn: 'Hướng chém', noRepeat: true, list: [['down', 4], ['up', 3], ['cross', 2]], names: { down: 'chéo xuống', up: 'hất chéo lên', cross: 'chữ X (2 lượt)' } },
      claws: { type: 'int', vn: 'Số vết', min: 3, max: 4, fmt: (v) => v + ' vết' } },
    rare: [['burn5', 1]], rareChance: 0.07, rareNames: { burn5: 'vết thứ 2 khổng lồ 5 móng' } },
  combo: { tier: 1, side: 'melee', shapeKey: 'melee', params: { contact: 'combo' },
    slots: { approach: APPROACH([['dash', 4], ['zigzag', 3], ['afterimage', 2]], { round: [['dash', 5], ['zigzag', 2]] }),
      hits: { type: 'int', vn: 'Số cú', min: 3, max: 5, fmt: (v) => v + ' cú' }, tempo: { type: 'range', vn: 'Nhịp', min: 0.9, max: 1.2, fmt: X },
      finisher: { type: 'pick', vn: 'Cú kết', noRepeat: true, list: [['upper', 1], ['cone', 1]], names: { upper: 'đấm móc + cột vọt lên', cone: 'đấm thẳng nổ toé nón' } } } },
  dive: { tier: 1, side: 'melee', shapeKey: 'melee', params: { contact: 'dive' },
    slots: { approach: APPROACH([['leap', 5], ['skydive', 4]], { serpent: [['leap', 1]], fish: [['leap', 1]] }),
      impact: { type: 'pick', vn: 'Lúc đè', noRepeat: true, list: [['crack', 4], ['ring', 3], ['pillar', 3]], names: { crack: 'dấu lan trên đất', ring: 'vòng toả quanh', pillar: 'cột phụt lên' } } } },
  glide: { tier: 1, side: 'melee', shapeKey: 'glide', params: { dur: 1.2 },
    slots: { pattern: { type: 'pick', vn: 'Đường lượn', noRepeat: true, list: [['pass', 4], ['loop', 3], ['swoop', 3]], names: { pass: 'lướt thẳng xuyên qua', loop: 'vòng quanh mục tiêu', swoop: 'vút cao rồi sà xuống' } },
      height: { type: 'range', vn: 'Độ cao', min: 0.6, max: 1.2, fmt: (v) => v.toFixed(1) }, dirn: DIRN },
    rare: [['double', 1]], rareChance: 0.06, rareNames: { double: '2 dải song song' } },
  ball: { tier: 1, side: 'ranged', shapeKey: 'orb', params: { s: 1.1, fly: 0.42 },
    slots: { entry: ENTRY,
      path: { type: 'pick', vn: 'Đường bay', noRepeat: true, list: [['straight', 40], ['arc', 25], ['wave', 20], ['spiral', 15]], names: { straight: 'thẳng', arc: 'vòng cung cao', wave: 'lượn sóng', spiral: 'xoắn ốc' } },
      boom: { type: 'pick', vn: 'Kiểu nổ', noRepeat: true, list: [['round', 45], ['cone', 35], ['double', 20]], names: { round: 'nổ tròn', cone: 'toé hình nón ra sau', double: 'nổ 2 nhịp' } },
      speed: { type: 'range', vn: 'Tốc độ', min: 0.87, max: 1.13, fmt: X }, size: { type: 'range', vn: 'Cỡ cầu', min: 0.9, max: 1.1, fmt: X },
      spin: { type: 'pick', vn: 'Chiều xoáy', list: [[1, 1], [-1, 1]], names: { 1: 'thuận', '-1': 'ngược' } },
      tail: { type: 'int', vn: 'Hạt xoắn', min: 6, max: 12, fmt: (v) => v + ' hạt' }, fires: { type: 'int', vn: 'Dấu trên đất', min: 3, max: 6, fmt: (v) => v + ' đốm' } },
    rare: [['triple', 1], ['bounce', 1]], rareChance: 0.07, rareNames: { triple: '3 cầu nhỏ lượn nhập thành 1', bounce: 'cầu nảy 1 lần trên đất rồi trúng' },
    onCrit: (r) => { r.boom = 'double'; } },
  volley: { tier: 1, side: 'ranged', shapeKey: 'volley', params: { s: 0.55, gap: 0.13 },
    slots: { entry: { ...ENTRY, list: [['stand', 4], ['strafe', 3], ['hop', 2]], byKind: { wing: [['hover', 4], ['strafe', 3]], fish: [['hop', 4], ['stand', 3]] } },
      n: { type: 'int', vn: 'Số viên', min: 3, max: 6, fmt: (v) => v + ' viên' },
      pattern: { type: 'pick', vn: 'Đội hình đạn', noRepeat: true, list: [['line', 3], ['fan', 3], ['zig', 2], ['spread', 2]], names: { line: 'thẳng hàng', fan: 'xoè quạt 2 bên', zig: 'nhấp nhô lên xuống', spread: 'tản ngẫu nhiên' } },
      tempo: { type: 'range', vn: 'Nhịp bắn', min: 0.85, max: 1.2, fmt: X } },
    rare: [['finale', 1]], rareChance: 0.07, rareNames: { finale: 'viên cuối to gấp đôi' } },
  rain: { tier: 1, side: 'ranged', shapeKey: 'rain', params: { s: 1 },
    slots: { pattern: { type: 'pick', vn: 'Kiểu rơi', noRepeat: true, list: [['scatter', 4], ['march', 2], ['ring', 2], ['cross', 2]], names: { scatter: 'rải khắp', march: 'bước dần tới mục tiêu', ring: 'rơi thành vòng rồi giữa', cross: 'rơi chữ thập' } },
      n: { type: 'int', vn: 'Số hạt', min: 8, max: 12, fmt: (v) => v + ' hạt' }, span: { type: 'range', vn: 'Thời gian', min: 0.8, max: 1.1, fmt: (v) => v.toFixed(1) + 's' } },
    rare: [['meteor', 1]], rareChance: 0.06, rareNames: { meteor: 'cuối cùng 1 khối khổng lồ rơi đúng đầu' } },
  swarm: { tier: 1, side: 'ranged', shapeKey: 'swarm', params: { s: 0.62, fly: 0.55 },
    slots: { n: { type: 'int', vn: 'Số đốm', min: 5, max: 9, fmt: (v) => v + ' đốm' },
      formation: { type: 'pick', vn: 'Đội hình', noRepeat: true, list: [['orbit', 4], ['line', 3], ['burst', 3]], names: { orbit: 'bay vòng quanh người', line: 'xếp hàng ngang trên đầu', burst: 'bung toả ra' } },
      curl: { type: 'range', vn: 'Độ cong', min: 0.5, max: 1.3, fmt: (v) => v.toFixed(1) }, pace: { type: 'range', vn: 'Cách nhau', min: 0.06, max: 0.12, fmt: (v) => v.toFixed(2) + 's' }, dirn: DIRN } },
  blast: { tier: 2, side: 'melee', shapeKey: 'melee', params: { contact: 'blast' },
    slots: { approach: APPROACH([['dash', 5], ['zigzag', 3], ['teleport', 2]]),
      windup: { type: 'pick', vn: 'Lấy đà', noRepeat: true, list: [['charge', 1], ['spin', 1]], names: { charge: 'gồng tụ lực ở nắm đấm', spin: 'xoay 1 vòng' } },
      size: { type: 'range', vn: 'Cỡ nổ', min: 0.9, max: 1.15, fmt: X } },
    rare: [['chain', 1]], rareChance: 0.07, rareNames: { chain: 'nổ dây chuyền thêm 1 lần phía sau' } },
  sweep: { tier: 2, side: 'melee', shapeKey: 'melee', params: { contact: 'sweep' },
    slots: { approach: APPROACH([['dash', 5], ['zigzag', 3]]), sweeps: { type: 'int', vn: 'Số lượt quét', min: 1, max: 2, fmt: (v) => v + ' lượt' },
      arc: { type: 'pick', vn: 'Tầm quét', noRepeat: true, list: [['low', 3], ['high', 3], ['rising', 3]], names: { low: 'quét sát đất', high: 'quét ngang ngực', rising: 'quét hất lên' } }, dirn: DIRN } },
  beam: { tier: 2, side: 'ranged', shapeKey: 'beam',
    slots: { entry: { ...ENTRY, list: [['recoil', 5], ['stand', 3]], byKind: { wing: [['hover', 4], ['recoil', 3]] } },
      aim: { type: 'pick', vn: 'Kiểu phóng', noRepeat: true, list: [['steady', 4], ['sweep', 3], ['pulse', 2], ['rise', 2]], names: { steady: 'phóng thẳng', sweep: 'quét ngang', pulse: 'phụt 3 nhịp', rise: 'từ chân lên đầu' } },
      dur: { type: 'range', vn: 'Thời gian', min: 0.95, max: 1.25, fmt: (v) => v.toFixed(2) + 's' }, spread: { type: 'range', vn: 'Độ loe', min: 1.7, max: 2.6, fmt: (v) => v.toFixed(1) } },
    rare: [['ring', 1]], rareChance: 0.07, rareNames: { ring: 'bao thành vòng quanh mục tiêu' } },
  wall: { tier: 2, side: 'ranged', shapeKey: 'wallroll', params: { dur: 1.0 },
    slots: { pattern: { type: 'pick', vn: 'Đường chạy', noRepeat: true, list: [['straight', 4], ['arc', 3], ['twin', 3]], names: { straight: 'thẳng', arc: 'vòng cung', twin: '2 hàng khép từ 2 bên' } },
      width: { type: 'range', vn: 'Bề ngang', min: 1.6, max: 2.4, fmt: (v) => v.toFixed(1) }, height: { type: 'range', vn: 'Độ cao', min: 0.8, max: 1.15, fmt: X },
      speed: { type: 'range', vn: 'Tốc độ', min: 0.9, max: 1.15, fmt: X }, dirn: DIRN },
    rare: [['tall', 1]], rareChance: 0.07, rareNames: { tall: 'tới nơi bùng thành cột cao' } },
  comet: { tier: 3, side: 'melee', shapeKey: 'comet', params: { dur: 0.5 },
    slots: { angle: { type: 'pick', vn: 'Góc lao', noRepeat: true, list: [['steep', 4], ['shallow', 3], ['spiral', 3]], names: { steep: 'dốc đứng', shallow: 'xiên dài', spiral: 'xoáy ốc' } },
      tail: { type: 'range', vn: 'Đuôi', min: 1.0, max: 1.4, fmt: X },
      impact: { type: 'pick', vn: 'Va chạm', noRepeat: true, list: [['mushroom', 1], ['ring', 1]], names: { mushroom: 'nổ cuộn bốc lên', ring: 'vòng toả ra' } } },
    rare: [['split', 1]], rareChance: 0.07, rareNames: { split: '2 khối nhỏ rơi trước mở đường' } },
  vortex: { tier: 3, side: 'ranged', shapeKey: 'vortex',
    slots: { arms: { type: 'int', vn: 'Số dải xoắn', min: 2, max: 4, fmt: (v) => v + ' dải' }, H: { type: 'range', vn: 'Chiều cao', min: 3.2, max: 4.2, fmt: (v) => v.toFixed(1) },
      origin: { type: 'pick', vn: 'Xuất hiện', noRepeat: true, list: [['erupt', 1], ['travel', 1]], names: { erupt: 'bùng lên dưới chân địch', travel: 'chạy từ trước mặt tới địch' } },
      finish: { type: 'pick', vn: 'Kết', noRepeat: true, list: [['top', 1], ['collapse', 1]], names: { top: 'nổ trên đỉnh + mưa rơi', collapse: 'sụp xuống toả vòng' } }, dirn: DIRN } },
  mega: { tier: 4, side: 'mega', shapeKey: 'mega',
    slots: { descent: { type: 'pick', vn: 'Cách rơi', noRepeat: true, list: [['drop', 1], ['spiral', 1]], names: { drop: 'rơi thẳng', spiral: 'rơi xoáy' } },
      pillars: { type: 'int', vn: 'Số cột', min: 5, max: 8, fmt: (v) => v + ' cột' } },
    rare: [['twin', 1]], rareChance: 0.06, rareNames: { twin: '2 khối nhập làm 1' } },
};
export const ROWS = { light: ['claw', 'combo', 'dive', 'glide', 'ball', 'volley', 'rain', 'swarm'], medium: ['blast', 'sweep', 'beam', 'wall'], heavy: ['comet', 'vortex'], mega: ['mega'] };
const KEY = { claw: 'claw', combo: 'combo', dive: 'dive', glide: 'glide', ball: 'ball', volley: 'volley', rain: 'rain', swarm: 'swarm', blast: 'blastpunch', sweep: 'tail', beam: 'beam', wall: 'wall', comet: 'comet', vortex: 'vortex', mega: 'mega' };

/** dựng cây 15 chiêu cho 1 hệ */
export function buildTree({ type, prefix, art, names, tweak = {} }) {
  const tree = {};
  for (const [row, slots] of Object.entries(ROWS)) tree[row] = slots.map((k) => {
    const base = STD[k], tw = tweak[k] || {}, [vn, en, core, sig] = names[k];
    const R = { type, art, key: `${prefix}_${KEY[k]}`, slot: k, vn, en, core: core + (sig ? ' CHỮ KÝ: ' + sig : ''), rareChance: 0, rare: [], ...base, ...tw,
      params: { ...(base.params || {}), ...(tw.params || {}) }, slots: { ...base.slots, ...(tw.slots || {}) } };
    R.shape = SHAPES[R.shapeKey];
    return R;
  });
  return { tree, recipes: Object.fromEntries(Object.values(tree).flat().map((r) => [r.key, r])) };
}
