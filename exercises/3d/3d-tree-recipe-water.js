/**
 * 3d-tree-recipe-water.js — 15 CHIÊU HỆ NƯỚC (09/12/2026 đợt 1 · 12/12 khung chuyền tầng: Nhẹ có vật hoạ tiết, Vừa/Nặng/Mega = 7 chiêu thật)
 *  Ngôn ngữ hình Nước (3d-tree-water.js): trơn bóng, CÓ TRỌNG LỰC (giọt rơi), toé vương miện, gợn tròn, vũng nước, bọt, bong bóng;
 *  Mega dùng dải 'sea' (xanh biển sâu).
 */
import { THREE } from './3d-core.js';
import { makeArt } from './3d-tree-art.js';
import { buildTree } from './3d-tree-recipe-std.js';
import { SHAPES } from './3d-tree-skill-shapes.js';
import * as SIG from './3d-tree-sig-water.js';
import { decorateLight } from './3d-tree-elem-water.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);

export function waterArt(F) {
  const { E, K } = F;
  const A = makeArt(F, { core: ['glob'], coreHeat: [1.12, 1.15], coreSpin: 0.6, bit: ['drop'], bitHeat: 1.15, rise: -1, bitErode: 0.2, bitAlign: true,
    spark: 'spark', streak: 'spark', puff: 'puff', puffHeat: 0, mark: 'puddle', markLayer: 'deep', markHeat: 0.95, ring: 'ring', slash: 'wslash', megaPal: 'sea', glowHeat: 0.62 });
  const boom0 = A.boom, mote0 = A.mote;
  return { ...A,
    boom(at, o = {}) { boom0(at, o); const s = o.s || 1; K.droplets(at, { n: o.kind === 'small' ? 5 : 14, s, dir: o.kind === 'cone' ? o.dir : null }); const g = V(at.x, 0, at.z);
      if (o.kind !== 'small') { K.crownAt(g, { s }); K.mist(at, { n: 2, s }); } K.rippleAt(g, 0.8 * s); K.foamAt(at, { n: 2, s: 0.8 * s }); },
    /** "lưỡi" của Nước = ngọn sóng nhỏ dựng lên rồi đổ */
    lick(g, { s = 1 } = {}) { K.wetBlob(V(g.x + R(-0.08, 0.08), 0.4 * s, g.z), { group: 'wave', s: s * 0.9, size: [0.9 * s, 0.8 * s], rot: R(-0.15, 0.15), life: R(0.45, 0.7), sz: (q) => Math.min(1, q * 5) * (1 - q * 0.4), erode: 0.6 }); if (Math.random() < 0.3) K.foamAt(V(g.x, 0.5 * s, g.z), { n: 1, s: 0.6 }); },
    mote(pos, s = 0.5, o = {}) { mote0(pos, s, o); if (Math.random() < 0.08) K.bubbles(pos, { n: 1, s: 0.5, spread: 0.1 }); },
    jet(a, b, { dur = 1.2, s = 1, spread = 2.2 } = {}) { E.every(0.15, dur, () => { K.foamAt(b, { n: 1 }); K.rippleAt(V(b.x, 0, b.z), 0.6); }); return K.jet(a, b, { dur, s, spread: 0.32 * spread }); },
    ground(c, { r = 1.6, n = 9, dur = 2.4, s = 1 } = {}) { K.puddleAt(c, { s: 0.5 + r * 0.4, life: dur }); for (let i = 0; i < Math.min(5, n); i++) E.wait(R(0, dur * 0.6)).then(() => K.rippleAt(V(c.x + R(-r, r) * 0.6, 0, c.z + R(-r, r) * 0.5), R(0.4, 0.8))); return E.wait(dur); },
    crack(c, { s = 1, dur = 2.4 } = {}) { K.puddleAt(c, { s: 1.4 * s, life: dur }); return E.every(0.25, dur * 0.7, () => { K.rippleAt(V(c.x + R(-1, 1) * s, 0, c.z + R(-0.8, 0.8) * s), R(0.6, 1.1) * s); if (Math.random() < 0.4) K.bubbles(V(c.x + R(-0.8, 0.8), 0.2, c.z), { n: 1, s: 0.6 }); }); },
    scorch(g, s = 1, life = 2.5) { K.puddleAt(g, { s: 0.55 * s, life }); },
    blast(at, { s = 1 } = {}) { const g = V(at.x, 0, at.z); K.crownAt(g, { s: 1.8 * s, life: 0.7 }); A.blast(at, { s: s * 0.85 }); K.droplets(V(g.x, 1.0, g.z), { n: 22, s, speed: 5, up: 4 }); K.puddleAt(g, { s: 1.5 * s, life: 2.8 }); return E.wait(1.2); },
  };
}

const N = {
  claw: ['Vuốt Nước', 'Aqua Claw', 'Lao vào cào 3–4 vết nước cong, nước bắn toé thành giọt rơi xuống đất.', 'vết cào là lưỡi nước trong bóng'],
  combo: ['Liên Quyền Nước', 'Aqua Combo', 'Đấm liên hồi, mỗi cú bắn toé nước + bọt trắng, cú cuối toé vương miện.', 'bọt trắng toé mỗi cú'],
  dive: ['Bổ Nhào Thác', 'Waterfall Dive', 'Bật cao rồi bổ xuống như thác đổ, nước toé vương miện, vũng nước loang gợn sóng.', 'vương miện nước + vũng gợn'],
  glide: ['Lướt Sóng', 'Surf Glide', 'Cưỡi dòng nước lướt xuyên qua mục tiêu, để lại vệt nước nhỏ giọt.', 'vệt nước có giọt rơi theo trọng lực'],
  ball: ['Thuỷ Cầu', 'Water Orb', 'Khối nước trong bóng bay tới, vỡ toé giọt + vương miện + gợn trên đất.', 'dải giọt sáng xoắn quanh khối nước'],
  volley: ['Đạn Nước Liên Hoàn', 'Water Volley', 'Bắn liên tiếp 3–6 viên nước, mỗi viên vỡ toé lách tách.', 'viên nước để vệt giọt rơi'],
  rain: ['Mưa Bão', 'Storm Rain', 'Bắn cột nước lên trời, mưa nặng hạt trút xuống quanh mục tiêu, nước đọng thành vũng.', 'giọt nước to rơi + vũng gợn'],
  swarm: ['Bong Bóng Bay', 'Bubble Swarm', 'Gọi 5–9 bong bóng nước lượn quanh người rồi lần lượt bay vào nổ tung.', 'bong bóng nhấp nháy, vỡ thành bụi giọt'],
  blast: ['Thuỷ Quyền', 'Aqua Punch', 'Áp sát đấm: cột nước nổ tung vọt lên, giọt mưa rơi khắp, vũng nước lớn.', 'cột nước vọt + vương miện lớn'],
  sweep: ['Đuôi Nước Quét', 'Aqua Tail', 'Xoay người quét vòng cung nước, sóng nhỏ dựng lên theo vết quét.', 'vòng cung nước + sóng nhỏ'],
  beam: ['Vòi Rồng Nước', 'Hydro Pump', 'Phun một dòng nước mạnh liên tục, toé bọt và gợn ở chỗ trúng.', 'dòng nước liền + bọt trắng'],
  wall: ['Sóng Cuộn', 'Rolling Wave', 'Dậm đất → một hàng sóng dựng lên cuộn trên mặt đất tới mục tiêu rồi đổ ập.', 'hàng ngọn sóng cuộn'],
  comet: ['Thuỷ Long Lao', 'Aqua Comet', 'Bay vút lên, bọc trong khối nước lao xuống; va chạm làm cột nước vọt cao, nước tràn khắp nơi.', 'người bọc khối nước + đuôi giọt'],
  vortex: ['Xoáy Nước', 'Whirlpool', 'Cột nước xoáy cuốn mục tiêu, giọt nước văng vòng, kết thúc đổ ập.', 'dải giọt nước xoắn ốc'],
  mega: ['Đại Hồng Thuỷ', 'Great Flood', 'Chạy liền 3 chiêu đã chọn rồi tụ 1 khối biển sâu khổng lồ trên trời, rơi xuống nhấn chìm cả sân.', 'dải màu biển sâu (chỉ Mega)'],
};
const STD = buildTree({ type: 'water', prefix: 'w', art: waterArt, names: N, tweak: {} });

// ═════════════ 12/12 KHUNG CHUYỀN TẦNG (giống Lửa) ═════════════
// Nhẹ giữ công thức chung, thêm decorate → hiện VẬT HOẠ TIẾT (3d-tree-elem-water.js).
// Vừa · Nặng · Mega = 7 CHIÊU THẬT Pokémon (bảng thầy chốt 11/12), vũ đạo ở 3d-tree-sig-water.js.
// Vị trí trong hàng giữ nguyên ô cũ: Vừa [cận1, cận2, xa1, xa2] · Nặng [cận, xa] → con đã chọn ô nào vẫn giữ ô đó.
const DIRN = { type: 'pick', vn: 'Chiều', list: [[1, 1], [-1, 1]], names: { 1: 'thuận', '-1': 'ngược' } };
const mk = (o) => ({ type: 'water', art: waterArt, rareChance: 0, rare: [], slots: {}, ...o, shape: o.shape || SHAPES[o.shapeKey], params: o.params || {} });

export const THAC_DO = mk({ shapeTag: 'cone', ownSpice: true, key: 'w_waterfall', slot: 'blast', vn: 'Thác Đổ', en: 'Waterfall', tier: 2, side: 'melee', shapeKey: 'melee', params: { contact: 'blast' }, shape: SIG.waterfall,
  core: 'Gồng: thác nước đổ ngay sau lưng. CƯỠI THÁC vút lên rồi lao vồng tới, cả khối thác TRÚT THẲNG xuống đầu địch → khựng → vương miện nước lớn, vũng loang. CHỮ KÝ: dòng thác đổ.',
  slots: { finish: { type: 'pick', vn: 'Kết', noRepeat: true, list: [['crash', 5], ['geyser', 3]], names: { crash: 'thác đổ ập', geyser: 'đổ ập rồi cột nước vọt lên' } } },
  rare: [['rainbow', 1]], rareChance: 0.07, rareNames: { rainbow: 'màn sương nước lớn sau khi đổ' } });

export const DUOI_NUOC = mk({ shapeTag: 'pincer', ownSpice: true, key: 'w_aquatail', slot: 'sweep', vn: 'Đuôi Nước', en: 'Aqua Tail', tier: 2, side: 'melee', shapeKey: 'melee', params: { contact: 'claw' }, shape: SIG.aquaTail,
  core: 'Gồng: nước xoáy vòng quanh thân. Lao vào XOAY NGƯỜI QUẤT 2–3 vòng cung nước qua địch (giọt văng theo vòng) → vòng cuối khựng → VÒNG NƯỚC TOÉ ra, địch văng ngang. CHỮ KÝ: vòng cung nước quất.',
  slots: { approach: { type: 'pick', vn: 'Vào đòn', noRepeat: true, list: [['dash', 5], ['leap', 3]], byKind: { serpent: [['dash', 1]], fish: [['dash', 1]] }, names: { dash: 'lao thẳng', leap: 'nhảy vồ' } },
    whips: { type: 'int', vn: 'Số vòng quất', min: 2, max: 3, fmt: (v) => v + ' vòng' }, dirn: DIRN } });

export const TIA_BONG_BONG = mk({ shapeTag: 'line', ownSpice: true, key: 'w_bubblebeam', slot: 'beam', vn: 'Tia Bong Bóng', en: 'Bubble Beam', tier: 2, side: 'ranged', shapeKey: 'beam', shape: SIG.bubbleBeam,
  core: 'Bong bóng nhỏ tụ về miệng, rồi bắn CHUỖI BONG BÓNG nối nhau bay lượn tới, vỡ lách tách; cuối cùng 5 bong bóng to quanh địch VỠ LIÊN TIẾP → nổ nước. CHỮ KÝ: chuỗi bong bóng.',
  slots: { n: { type: 'int', vn: 'Số bong bóng', min: 8, max: 12, fmt: (v) => v + ' quả' },
    pattern: { type: 'pick', vn: 'Đường bay', noRepeat: true, list: [['wave', 4], ['spiral', 3]], names: { wave: 'lượn sóng', spiral: 'xoắn ốc' } } },
  rare: [['cage', 1]], rareChance: 0.07, rareNames: { cage: 'vòng bong bóng khép quanh địch' } });

export const SONG_NUOC = mk({ shapeTag: 'ring', ownSpice: true, key: 'w_waterpulse', slot: 'wall', vn: 'Sóng Nước', en: 'Water Pulse', tier: 2, side: 'ranged', shapeKey: 'wallroll', shape: SIG.waterPulse,
  core: 'CẦU NƯỚC GỢN VÒNG lớn dần trước mặt (mỗi nhịp 1 vòng gợn nở ra) → bay tới → vỡ thành VÒNG SÓNG TOẢ RỘNG + 3 vòng gợn trên đất, địch CHOÁNG lắc lư. CHỮ KÝ: vòng gợn nở ra.',
  slots: { arc: { type: 'pick', vn: 'Đường bay', noRepeat: true, list: [['straight', 1], ['lob', 1]], names: { straight: 'bay thẳng', lob: 'vồng lên' } },
    finish: { type: 'pick', vn: 'Vòng sóng', noRepeat: true, list: [['ring', 3], ['double', 2]], names: { ring: '1 vòng', double: '2 vòng nối nhau' } },
    size: { type: 'range', vn: 'Cỡ cầu', min: 0.9, max: 1.15, fmt: (v) => '×' + v.toFixed(2) } } });

export const SONG_DAP = mk({ formTag: 'self', rhythm: 'combo', ownSpice: true, key: 'w_wavecrash', slot: 'comet', vn: 'Sóng Đập', en: 'Wave Crash', tier: 3, side: 'melee', shapeKey: 'comet', shape: SIG.waveCrash,
  core: 'Sóng dâng NHẤC con lên, bóng khổng lồ sau lưng → CƯỠI SÓNG xô tới: đập – rút – đập → đợt cuối sóng dựng cao ĐỔ ẬP lên địch, bọt trắng khắp nơi; nước rút, con trượt về. CHỮ KÝ: cưỡi đầu sóng. (Vừa xa → bóng khổng lồ cưỡi sóng thay.)' });

export const VOI_RONG = mk({ formTag: 'launch', rhythm: 'one', ownSpice: true, key: 'w_hydropump', slot: 'vortex', vn: 'Vòi Rồng Nước', en: 'Hydro Pump', tier: 3, side: 'ranged', shapeKey: 'vortex', shape: SIG.hydroPump,
  core: '2 VÒI NƯỚC NÉN xoáy hai bên, cả người rung lên → bắn 2 dòng nước cực mạnh → địch bị ĐẨY TRƯỢT xa trên đất → khựng → nổ nước sau lưng địch. CHỮ KÝ: 2 dòng nước song song. (Vừa cận → lao sát mặt địch mới bắn.)',
  slots: { push: { type: 'range', vn: 'Đẩy trượt', min: 0.9, max: 1.3, fmt: (v) => v.toFixed(1) } } });

export const XOAY_THUY_TRIEU = mk({ ownSpice: true, ownMega: true, key: 'w_hydrovortex', slot: 'mega', vn: 'Xoáy Thuỷ Triều', en: 'Hydro Vortex', tier: 4, side: 'mega', shapeKey: 'mega', shape: SIG.hydroVortex,
  core: 'Trời xanh thẫm, SÂN HOÁ NƯỚC, bóng khổng lồ sau lưng → XOÁY NƯỚC KHỔNG LỒ 3 nhánh cuốn địch xoay tròn, nhấn chìm → CỘT NƯỚC phụt hất tung địch lên → SÓNG TRÒN LAN RA CẢ MÀN HÌNH. Mang cả 3: VẬT (Nhẹ) theo xoáy + vật khổng lồ lúc nổ · TẦM (Vừa: cận = con tự lướt vòng trong xoáy / xa = phóng dòng vật vào xoáy) · NHỊP (Nặng: liên hoàn = 3 cột nước nảy / 1 đòn = mọi thứ dồn về 1 cột).' });

const LIGHT = STD.tree.light.map((R) => ({ ...R, decorate: decorateLight }));
export const WATER_TREE = {
  light: LIGHT,
  medium: [THAC_DO, DUOI_NUOC, TIA_BONG_BONG, SONG_NUOC],
  heavy: [SONG_DAP, VOI_RONG],
  mega: [XOAY_THUY_TRIEU],
};
export const WATER_RECIPES = Object.fromEntries(Object.values(WATER_TREE).flat().map((r) => [r.key, r]));
export const WATER = { tree: WATER_TREE, recipes: WATER_RECIPES };
