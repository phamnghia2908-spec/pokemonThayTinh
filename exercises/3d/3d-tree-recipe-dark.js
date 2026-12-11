/**
 * 3d-tree-recipe-dark.js — 15 CHIÊU HỆ BÓNG TỐI (09/12/2026, đợt 4)
 *  Ngôn ngữ hình Bóng Tối (3d-tree-dark.js): MỰC ĐEN PHẲNG mép sắc + ĐỎ THẪM, không phát sáng — mực loang trên đất,
 *  xúc tu/gai bóc lên từ vũng mực, đôi mắt đỏ chớp, lông quạ rơi lắc, mảnh đêm viền đỏ, nanh trắng sập; Mega = mặt trời đen.
 */
import { THREE } from './3d-core.js';
import { makeArt } from './3d-tree-art.js';
import { buildTree } from './3d-tree-recipe-std.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);

export function darkArt(F) {
  const { E, K } = F;
  const A = makeArt(F, { core: ['void'], coreHeat: [0.45, 0.8], coreSpin: 0.5, bit: ['shard'], bitHeat: 0.7, rise: -0.2, bitErode: 0.2, bitAlign: false,
    spark: 'spark', streak: 'spark', puff: 'smoke', puffHeat: 0.2, mark: 'ink', markLayer: 'deep', markHeat: 0.45, ring: 'ring', slash: 'crescent', pal: undefined, megaPal: 'crimson', glowHeat: 0.62 });
  const boom0 = A.boom;
  return { ...A,
    /** nổ Bóng Tối: mảnh đêm viền đỏ + lông quạ + tia đỏ + mực loang */
    boom(at, o = {}) { boom0(at, o); const s = o.s || 1, small = o.kind === 'small';
      K.shards(at, { n: small ? 3 : 8, s, speed: small ? 2.5 : 3.5 }); K.sparks(at, { n: small ? 2 : 6, r: 0.4 * s });
      if (!small) { K.feathers(at, { n: 5, s }); K.inkAt(V(at.x, 0, at.z), { s: 0.8 * s, life: 2.2 }); } },
    /** chém đêm: lưỡi liềm đen mép đỏ */
    claws(at, { s = 1, n = 3, tilt = -0.55 } = {}) { for (let i = 0; i < n; i++) K.slashAt(at.clone().addScaledVector(E.camR, (i - (n - 1) / 2) * 0.35 * s), { s: 0.75 * s, rot: tilt + (i - 1) * 0.25, delay: i * 0.07 }); return E.wait(0.7); },
    /** "lưỡi" của Bóng Tối = gai bóng mọc vụt từ vũng mực (hoặc xúc tu) */
    lick(g, { s = 1 } = {}) { if (Math.random() < 0.6) K.spikeUp(V(g.x + R(-0.08, 0.08), 0, g.z), { h: R(0.8, 1.1), s: 0.8 * s, life: R(0.8, 1.0) });
      else K.tendril(V(g.x, 0, g.z), { h: R(1.0, 1.4), s: 0.7 * s, life: R(1.0, 1.3), lean: R(-0.3, 0.3) }); },
    ground(c, { r = 1.6, n = 9, dur = 2.4, s = 1 } = {}) { K.inkAt(c, { s: 0.8 * s * r / 1.6, life: dur });
      for (let i = 0; i < Math.min(3, n); i++) { const a = R(0, 6.28), rr = r * R(0.2, 0.7); K.tendril(V(c.x + Math.cos(a) * rr, 0, c.z + Math.sin(a) * rr * 0.6), { h: R(1, 1.5), s: 0.7 * s, delay: R(0.1, 0.4), life: dur * 0.6, lean: R(-0.3, 0.3) }); }
      return E.wait(dur); },
    crack(c, { s = 1, dur = 2.4 } = {}) { K.inkAt(c, { s: 1.5 * s, life: dur }); K.eyesAt(V(c.x, 1.6 * s, c.z - 0.3), { s: 0.9 * s, life: Math.min(1.8, dur), delay: 0.2 });
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; K.spikeUp(V(c.x + Math.cos(a) * 1.0 * s, 0, c.z + Math.sin(a) * 0.7 * s), { h: 1.3, s: 0.9 * s, delay: 0.1 + i * 0.05, lean: Math.cos(a) * 0.3, life: dur * 0.45, ink: false }); }
      return E.wait(dur * 0.8); },
    scorch(g, s = 1, life = 2) { K.inkAt(g, { s: 0.35 * s, life, thick: false }); },
    blast(at, { s = 1 } = {}) { const g = V(at.x, 0, at.z), c = V(g.x, 1.0, g.z); K.fangsSnap(c, { s: 1.2 * s, life: 0.8 }); K.inkAt(g, { s: 1.4 * s, life: 2.6 });
      for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.28; K.spikeUp(V(g.x + Math.cos(a) * 0.7 * s, 0, g.z + Math.sin(a) * 0.5 * s), { h: 1.4, s, delay: 0.25 + i * 0.03, lean: Math.cos(a) * 0.4, ink: false }); }
      E.wait(0.26).then(() => { K.feathers(c, { n: 10, s }); K.smoke(V(g.x, 0.5, g.z), { n: 4, s: 1.1 * s }); }); return E.wait(1.2); },
    /** Mega: mặt trời đen hút mảnh vụn, lông, tia đỏ xoáy vào */
    sun(at, { s = 1, dur = 2.0 } = {}) { const keep = (p) => p.pos.copy(at); K.voidOrb(at.clone(), { s: 1.4 * s, life: dur, suck: true });
      A.glow(at, 4.0 * s, dur, { pal: 'crimson', fn: keep, dens: 0.55 }); return E.every(0.1, dur, () => K.sparks(at, { n: 1, r: 1.2 * s })); },
  };
}

const N = {
  claw: ['Vuốt Đêm', 'Night Claw', 'Lao vào chém 3–4 lưỡi liềm đen mép đỏ, mảnh đêm văng ra.', 'lưỡi liềm đen viền đỏ'],
  combo: ['Liên Quyền Bóng Tối', 'Dark Combo', 'Đánh liên hồi, mỗi cú bắn mảnh đêm viền đỏ, cú cuối lông quạ tung.', 'mảnh đêm viền đỏ mỗi cú'],
  dive: ['Giáng Đêm', 'Night Drop', 'Bay cao rồi bổ xuống, mực đen loang ra, xúc tu bóc lên từ vũng mực.', 'vũng mực + xúc tu bóc lên'],
  glide: ['Lướt Bóng', 'Shadow Sneak', 'Lướt xuyên qua mục tiêu như cái bóng, để lại vệt mực và mảnh đêm.', 'vệt mực đen sát đất'],
  ball: ['Cầu Hư Không', 'Void Orb', 'Quả cầu đen viền đỏ bay tới, nổ ra mảnh đêm, lông quạ, mực loang.', 'dải tia đỏ xoắn quanh cầu đen'],
  volley: ['Mảnh Đêm Liên Hoàn', 'Night Shards', 'Phóng liên tiếp 3–6 mảnh đêm, mỗi mảnh trúng toé tia đỏ.', 'mảnh đêm xoay viền đỏ'],
  rain: ['Mưa Đêm', 'Night Rain', 'Ném bóng tối lên trời, mảnh đêm rơi xuống quanh mục tiêu, đất loang mực.', 'mảnh rơi + vết mực'],
  swarm: ['Quạ Đêm', 'Crow Swarm', 'Gọi 5–9 bóng đen lượn quanh người rồi lần lượt lao vào.', 'bóng đen nhấp nháy + lông'],
  blast: ['Nanh Bóng Tối', 'Crunch', 'Áp sát: hàm nanh trắng sập lại trên mục tiêu, gai bóng mọc vụt, lông quạ tung.', 'nanh trắng sập'],
  sweep: ['Đuôi Bóng Quét', 'Night Tail', 'Xoay người quét vòng cung đen mép đỏ, mực văng theo vết quét.', 'vòng cung đen viền đỏ'],
  beam: ['Tia Hắc Ám', 'Dark Pulse', 'Phóng một luồng hắc ám liên tục, mảnh đêm toé ở chỗ trúng.', 'luồng mảnh đêm dày'],
  wall: ['Gai Bóng Lan', 'Shadow Spikes', 'Chạm đất → hàng gai bóng mọc vụt từ vũng mực nối nhau tới mục tiêu.', 'hàng gai mọc từ mực'],
  comet: ['Hắc Tinh Giáng', 'Dark Comet', 'Bay vút lên, bọc trong cầu hư không lao xuống; mực loang lớn, gai bóng, mắt đỏ mở ra.', 'người bọc cầu đen + đuôi mảnh'],
  vortex: ['Lốc Bóng Đêm', 'Night Vortex', 'Cột lốc bóng đêm xoáy cuốn mục tiêu, lông quạ bay vòng, kết thúc nổ mảnh.', 'dải mảnh đêm xoắn ốc'],
  mega: ['Hắc Nhật', 'Black Sun', 'Chạy liền 3 chiêu đã chọn rồi gọi mặt trời đen hút mọi thứ xoáy vào, rơi xuống phủ mực cả sân.', 'mặt trời đen viền đỏ (chỉ Mega)'],
};
export const DARK = buildTree({ type: 'dark', prefix: 'dk', art: darkArt, names: N, tweak: { volley: { params: { s: 0.6 } } } });
