/**
 * 3d-tree-recipe-poison.js — 15 CHIÊU HỆ ĐỘC (09/12/2026, đợt 2)
 *  Ngôn ngữ hình Độc (3d-tree-poison.js): SỆT, NHỚT (cục độc 2 lớp tím + đốm bóng), giọt độc RƠI có trọng lực rồi toé vết,
 *  bọt nổi lên vỡ, khí độc CHÌM bò sát đất, vũng độc sủi bọt, ăn mòn đất; Mega dùng dải 'acid' (xanh axit).
 */
import { THREE } from './3d-core.js';
import { makeArt } from './3d-tree-art.js';
import { buildTree } from './3d-tree-recipe-std.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);

export function poisonArt(F) {
  const { E, K } = F;
  const A = makeArt(F, { core: ['sludge'], coreHeat: [1.0, 1.12], coreSpin: 0.5, bit: ['drop'], bitHeat: 1.05, rise: -1, bitErode: 0, bitAlign: true,
    spark: 'spark', streak: 'spark', puff: 'gas', puffHeat: 0.6, sink: true, mark: 'splat', markLayer: 'deep', markHeat: 0.95, ring: 'ring', slash: 'vslash', megaPal: 'acid', glowHeat: 0.6 });
  const boom0 = A.boom, mote0 = A.mote;
  return { ...A,
    /** nổ Độc: toé giọt sệt rơi xuống + bọt + khí độc chìm */
    boom(at, o = {}) { boom0(at, o); const s = o.s || 1, small = o.kind === 'small';
      K.drips(at, { n: small ? 4 : 12, s, speed: small ? 2 : 3.5, up: 2.5, dir: o.kind === 'cone' ? o.dir : null }); K.bubbles(at, { n: small ? 1 : 3, s: 0.7 * s, spread: 0.4 * s });
      if (!small) { K.gas(at, { n: 3, s }); K.splatAt(V(at.x, 0, at.z), { s: 0.9 * s, life: 2 }); } },
    /** "lưỡi" của Độc = cột bùn độc phụt lên rồi sụp, có bọt */
    lick(g, { s = 1 } = {}) { const h = R(0.7, 1.0) * s; K.goo(V(g.x + R(-0.08, 0.08), 0, g.z), { group: 'sludge', size: [0.6 * s, h], rot: R(-0.15, 0.15), life: R(0.6, 0.9), erode: 0.5,
        sz: (q) => Math.min(1, q * 6) * (1 - q * 0.4), fn: (p, dt, q) => { p.pos.y = h * 0.45 * Math.min(1, q * 6) * (1 - q * 0.5); } });
      if (Math.random() < 0.35) K.bubbles(V(g.x, 0.2, g.z), { n: 1, s: 0.5 * s, spread: 0.1 }); },
    mote(pos, s = 0.5, o = {}) { mote0(pos, s, o); if (Math.random() < 0.06) K.bubbles(pos, { n: 1, s: 0.45, spread: 0.05, rise: [0.1, 0.3] }); },
    jet(a, b, { dur = 1.2, s = 1, spread = 2.2 } = {}) { return K.spray(a, b, { dur, s, spread: 0.3 * spread }); },
    ground(c, { r = 1.6, dur = 2.4, s = 1 } = {}) { return Promise.race([K.pool(c, { s: 0.5 + r * 0.35, life: dur }), E.wait(dur)]); },
    crack(c, { s = 1, dur = 2.4 } = {}) { K.corrode(c, { s: 1.2 * s, life: dur }); K.pool(c, { s: 1.0 * s, life: dur, rate: 0.12 }); K.ringAt(c, 1.2 * s, 0.6);
      return E.every(0.3, dur * 0.7, () => K.gas(V(c.x + R(-1, 1) * s, 0.3, c.z + R(-0.8, 0.8) * s), { n: 1, s: 0.9 * s })); },
    scorch(g, s = 1, life = 2.5) { K.splatAt(g, { s: 0.5 * s, life }); },
    blast(at, { s = 1 } = {}) { const g = V(at.x, 0, at.z); K.flash(V(g.x, 0.8, g.z), 1.1 * s, 0.35, 'acid'); K.ringAt(g, 1.4 * s, 0.6);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.28; A.lick(V(g.x + Math.cos(a) * 0.5 * s, 0, g.z + Math.sin(a) * 0.4 * s), { s: 1.2 * s }); }
      K.drips(V(g.x, 1.0, g.z), { n: 20, s, speed: 4, up: 4 }); K.gas(V(g.x, 0.6, g.z), { n: 5, s: 1.2 * s, out: 1.3 }); K.corrode(g, { s: 1.4 * s, life: 2.8 }); return E.wait(1.2); },
  };
}

const N = {
  claw: ['Vuốt Độc', 'Venom Claw', 'Lao vào cào 3–4 vết tím sệt, giọt độc nhỏ xuống đất toé vết.', 'vết cào nhỏ giọt độc'],
  combo: ['Liên Quyền Độc', 'Toxic Combo', 'Đấm liên hồi, mỗi cú toé bùn độc + bọt, cú cuối phụt khí độc.', 'bọt độc vỡ mỗi cú'],
  dive: ['Bổ Nhào Bùn Độc', 'Sludge Dive', 'Bật cao rồi bổ xuống, đất bị ăn mòn tím, vũng độc sủi bọt.', 'vết ăn mòn + vũng sủi bọt'],
  glide: ['Trượt Bùn', 'Sludge Slide', 'Trượt trên dòng bùn độc xuyên qua mục tiêu, để lại vệt nhỏ giọt.', 'vệt bùn rơi giọt'],
  ball: ['Bom Bùn', 'Sludge Bomb', 'Cục bùn độc sệt bay tới, vỡ toé giọt, bọt và khí độc chìm sát đất.', 'dải đốm độc xoắn quanh cục bùn'],
  volley: ['Đạn Độc Liên Hoàn', 'Poison Volley', 'Bắn liên tiếp 3–6 viên độc, mỗi viên toé vết tím.', 'viên độc để vệt giọt rơi'],
  rain: ['Mưa Axit', 'Acid Rain', 'Phun độc lên trời, mưa axit trút xuống quanh mục tiêu, đất loang vết.', 'giọt axit rơi + vết toé'],
  swarm: ['Bong Bóng Độc', 'Toxic Bubbles', 'Gọi 5–9 cục độc lượn quanh người rồi lần lượt bay vào vỡ toé.', 'cục độc nhấp nháy sủi bọt'],
  blast: ['Độc Quyền', 'Poison Jab', 'Áp sát đấm: 5 cột bùn phụt quanh mục tiêu, khí độc toả, đất bị ăn mòn.', 'vòng cột bùn + khí chìm'],
  sweep: ['Đuôi Độc Quét', 'Poison Tail', 'Xoay người quét vòng cung tím, giọt độc văng theo vết quét.', 'vòng cung độc nhỏ giọt'],
  beam: ['Vòi Phun Độc', 'Gunk Spray', 'Phun một dòng độc sệt liên tục, toé giọt, vết loang và khí ở chỗ trúng.', 'dòng độc sệt + giọt rơi'],
  wall: ['Sóng Bùn Độc', 'Sludge Wave', 'Dậm đất → hàng cột bùn độc phụt nối nhau trên mặt đất tới mục tiêu.', 'hàng cột bùn phụt nối tiếp'],
  comet: ['Thiên Thạch Độc', 'Toxic Comet', 'Bay vút lên, bọc trong bùn độc lao xuống; va chạm phụt bùn, khí độc tràn sân.', 'người bọc bùn độc + đuôi giọt'],
  vortex: ['Lốc Khí Độc', 'Toxic Vortex', 'Cột lốc khí độc xoáy cuốn mục tiêu, giọt độc văng vòng, kết thúc đổ ập.', 'dải giọt độc xoắn ốc'],
  mega: ['Đầm Lầy Tử Độc', 'Venom Mire', 'Chạy liền 3 chiêu đã chọn rồi tụ khối axit khổng lồ trên trời, rơi xuống biến cả sân thành đầm độc.', 'dải màu xanh axit (chỉ Mega)'],
};
export const POISON = buildTree({ type: 'poison', prefix: 'p', art: poisonArt, names: N, tweak: { volley: { params: { s: 0.6 } } } });
