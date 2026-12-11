/**
 * 3d-tree-recipe-grass.js — 15 CHIÊU HỆ CỎ (09/12/2026, đợt 2)
 *  Ngôn ngữ hình Cỏ (3d-tree-grass.js): SỐNG, MỌC LÊN từ đất (chồi, gai, dây leo), lá LẬT chao theo gió rồi rơi chậm,
 *  đốm sự sống vàng xanh bay lên, hoa nở rồi khép, thảm rêu loang; Mega dùng dải 'life' (vàng lục ánh mặt trời).
 */
import { THREE } from './3d-core.js';
import { makeArt } from './3d-tree-art.js';
import { buildTree } from './3d-tree-recipe-std.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);

export function grassArt(F) {
  const { E, K } = F;
  const A = makeArt(F, { core: ['blossom'], coreHeat: [0.95, 1.1], coreSpin: 0.7, bit: ['leaf'], bitHeat: 1.0, rise: -0.25, bitErode: 0.5, bitAlign: false,
    spark: 'mote', streak: 'spark', puff: 'puff', puffHeat: 0.3, mark: 'moss', markLayer: 'deep', markHeat: 0.9, ring: 'ring', slash: 'blade', megaPal: 'life', glowHeat: 0.7 });
  const boom0 = A.boom, mote0 = A.mote, jet0 = A.jet;
  return { ...A,
    /** nổ Cỏ: lá văng LẬT + cánh hoa + đốm sự sống bay lên */
    boom(at, o = {}) { boom0(at, o); const s = o.s || 1, small = o.kind === 'small';
      K.leaves(at, { n: small ? 4 : 10, s, speed: small ? 2 : 3.5, up: 1.4 }); K.motes(at, { n: small ? 2 : 6, spread: 0.5 * s });
      if (!small) { K.petals(at, { n: 4, s }); K.puffs(at, { n: 2, s: 0.8 * s }); } },
    /** "lưỡi" của Cỏ = gai/khóm cỏ MỌC VỌT từ đất */
    lick(g, { s = 1 } = {}) { if (Math.random() < 0.55) K.thornUp(g, { s: s * 0.9, life: R(0.8, 1.1), lean: R(-0.3, 0.3) }); else K.sprout(g, { s: s * 1.1, life: R(0.9, 1.3) }); },
    mote(pos, s = 0.5, o = {}) { mote0(pos, s, o); if (Math.random() < 0.12) K.motes(pos, { n: 1, spread: 0.1, pal: 'life', life: [0.4, 0.7] }); },
    /** luồng lá bão: lá cuốn dày + đốm sáng ở chỗ trúng */
    jet(a, b, o = {}) { E.every(0.12, (o.dur || 1.2), () => { K.motes(b, { n: 1, spread: 0.4, pal: 'life' }); if (Math.random() < 0.4) K.petals(b, { n: 1, speed: 2 }); }); return jet0(a, b, o); },
    ground(c, { r = 1.6, n = 9, dur = 2.4, s = 1 } = {}) { K.mossPatch(c, { s: 0.5 + r * 0.35, life: dur, flowers: 3, tufts: 4 });
      for (let i = 0; i < Math.min(4, n); i++) { const a = R(0, 6.28), rr = r * R(0.3, 0.9); K.thornUp(V(c.x + Math.cos(a) * rr, 0, c.z + Math.sin(a) * rr * 0.7), { s: 0.6 * s, life: dur * 0.5, delay: R(0, 0.3) }); } return E.wait(dur); },
    crack(c, { s = 1, dur = 2.4 } = {}) { K.mossPatch(c, { s: 1.3 * s, life: dur, flowers: 6, tufts: 7 }); K.ringAt(c, { s: 0.8 * s, life: dur * 0.6, pal: 'life' });
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; K.thornUp(V(c.x + Math.cos(a) * 1.0 * s, 0, c.z + Math.sin(a) * 0.8 * s), { s: 0.8 * s, life: dur * 0.5, delay: i * 0.04, lean: Math.cos(a) * 0.3 }); }
      return E.every(0.2, dur * 0.7, () => K.motes(V(c.x, 0.3, c.z), { n: 1, spread: 1.0 * s, pal: 'life' })); },
    scorch(g, s = 1, life = 2.5) { K.mossPatch(g, { s: 0.5 * s, life, flowers: Math.random() < 0.5 ? 1 : 0, tufts: 1 }); },
    blast(at, { s = 1 } = {}) { const g = V(at.x, 0, at.z); K.flash(V(g.x, 0.8, g.z), 1.2 * s, 0.35, 'life');
      for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28; K.thornUp(V(g.x + Math.cos(a) * 0.55 * s, 0, g.z + Math.sin(a) * 0.45 * s), { s: 1.3 * s, life: 1.2, delay: i * 0.03, lean: Math.cos(a) * 0.5 }); }
      K.leaves(V(g.x, 0.8, g.z), { n: 16, s, speed: 4.5, up: 2.2 }); K.petals(V(g.x, 0.8, g.z), { n: 6, s }); K.motes(V(g.x, 0.6, g.z), { n: 10, spread: 0.8 * s, pal: 'life' });
      K.mossPatch(g, { s: 1.4 * s, life: 2.8, flowers: 5, tufts: 6 }); return E.wait(1.2); },
    /** vết chém Cỏ = lưỡi lá sắc + lá vụn bay */
    claws(at, o = {}) { const p = A.claws(at, o); K.leaves(at, { n: 5, s: 0.8, speed: 3, up: 1 }); return p; },
  };
}

const N = {
  claw: ['Vuốt Lá', 'Leaf Claw', 'Lao vào cào 3–4 vết lá sắc màu xanh, lá vụn lật bay rồi rơi chậm.', 'vết cào là lưỡi lá + lá lật bay'],
  combo: ['Liên Quyền Lá', 'Leaf Combo', 'Đấm liên hồi, mỗi cú bung lá và đốm sáng, cú cuối gai mọc vọt.', 'lá bung + đốm sự sống mỗi cú'],
  dive: ['Bổ Nhào Rừng', 'Forest Dive', 'Bật cao rồi bổ xuống, thảm rêu loang ra, gai và chồi cỏ mọc quanh chỗ đè.', 'thảm rêu + vòng gai mọc'],
  glide: ['Lướt Lá', 'Leaf Glide', 'Cưỡi gió lá lướt xuyên qua mục tiêu, để lại vệt lá lật chao.', 'vệt lá lật chao theo gió'],
  ball: ['Hạt Giống Năng Lượng', 'Energy Seed', 'Một bông hạt giống xanh xoay tròn bay tới, vỡ bung lá, cánh hoa, đốm sự sống.', 'dải đốm sáng xoắn quanh hạt giống'],
  volley: ['Lá Phi Tiêu', 'Razor Leaf', 'Phóng liên tiếp 3–6 lá sắc, mỗi lá trúng bung lá vụn.', 'lá sắc xoay tròn'],
  rain: ['Mưa Hạt Giống', 'Seed Rain', 'Tung hạt giống lên trời, rơi xuống quanh mục tiêu, chỗ rơi mọc cỏ và gai.', 'hạt rơi → chồi mọc lên'],
  swarm: ['Đom Đóm Sự Sống', 'Life Motes', 'Gọi 5–9 đốm sáng vàng xanh lượn quanh người rồi lần lượt bay vào.', 'đốm vàng xanh nhấp nháy'],
  blast: ['Quyền Gai Rừng', 'Thorn Punch', 'Áp sát đấm: 7 gai to mọc vọt quanh mục tiêu, lá và hoa bung tung toé.', 'vòng 7 gai mọc vọt'],
  sweep: ['Đuôi Lá Quét', 'Leaf Tail', 'Xoay người quét vòng cung lá sắc, cỏ mọc theo vết quét.', 'vòng cung lưỡi lá'],
  beam: ['Bão Lá', 'Leaf Storm', 'Thổi một luồng lá cuồn cuộn liên tục vào mục tiêu, cánh hoa và đốm sáng toé ra.', 'luồng lá dày + cánh hoa'],
  wall: ['Gai Mọc Lan', 'Thorn Wave', 'Dậm đất → hàng gai và chồi cỏ mọc nối nhau trên mặt đất tới mục tiêu.', 'hàng gai mọc nối tiếp'],
  comet: ['Sao Chổi Lá', 'Leaf Comet', 'Bay vút lên, bọc trong lá và hoa lao xuống; va chạm làm vòng gai mọc, rêu phủ khắp.', 'người bọc hoa xanh + đuôi lá'],
  vortex: ['Lốc Lá', 'Leaf Tornado', 'Cột lốc lá xoáy cuốn mục tiêu, lá lật bay vòng, kết thúc bung tung.', 'dải lá xoắn ốc lật chao'],
  mega: ['Mặt Trời Sự Sống', 'Solar Bloom', 'Chạy liền 3 chiêu đã chọn rồi tụ một mặt trời xanh vàng khổng lồ, rơi xuống nở rừng gai hoa khắp sân.', 'dải màu nắng vàng lục (chỉ Mega)'],
};
export const GRASS = buildTree({ type: 'grass', prefix: 'g', art: grassArt, names: N, tweak: { volley: { params: { s: 0.6 } } } });
