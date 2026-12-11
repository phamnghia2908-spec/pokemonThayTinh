/**
 * 3d-tree-recipe-ice.js — 15 CHIÊU HỆ BĂNG (09/12/2026, đợt 1)
 *  Ngôn ngữ hình Băng (bộ hoạ tiết 3d-tree-ice.js): sắc cạnh, MỌC VỌT rồi VỠ thành mảnh rơi, hơi lạnh CHÌM bò sát đất, lấp lánh sao 4 cánh,
 *  dấu trên đất = sương giá lông chim; Mega thêm ánh cực quang (dải 'aurora').
 */
import { THREE } from './3d-core.js';
import { makeArt } from './3d-tree-art.js';
import { buildTree } from './3d-tree-recipe-std.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);

export function iceArt(F) {
  const { E, K } = F;
  const A = makeArt(F, { core: ['gem'], coreHeat: [1.0, 1.2], coreSpin: 0.4, bit: ['shardT'], bitHeat: 1.1, rise: -0.4, bitErode: 0, bitAlign: true,
    spark: 'spark', streak: 'streak', puff: 'puff', puffHeat: 0, sink: true, mark: 'frost', markLayer: 'glow', markHeat: 0.72, ring: 'ring', slash: 'slash', megaPal: 'aurora', glowHeat: 0.62 });
  const grow = (q) => Math.min(1, q / 0.1) ** 0.6;
  const boom0 = A.boom;
  return { ...A,
    /** nổ băng: mảnh vỡ văng + hơi lạnh chìm + lấp lánh */
    boom(at, o = {}) { boom0(at, o); const s = o.s || 1; K.shatter(at, { n: o.kind === 'small' ? 5 : 12, s }); if (o.kind !== 'small') K.mist(V(at.x, Math.max(0.5, at.y), at.z), { n: 2, s }); K.glints(at, { n: 3, r: 0.5 * s }); },
    /** "lưỡi" của Băng = gai băng MỌC VỌT từ đất */
    lick(g, { s = 1 } = {}) { K.crystal(V(g.x + R(-0.08, 0.08), 0.42 * s, g.z + R(-0.08, 0.08)), { s: s * 0.9, size: [0.45 * s, 0.85 * s], rot: R(-0.3, 0.3), life: R(0.6, 0.9), sz: grow }); },
    ground(c, { r = 1.6, n = 9, dur = 2.4, s = 1 } = {}) { K.frostPatch(c, { s: 0.6 + r * 0.4, life: dur }); for (let i = 0; i < Math.min(4, n); i++) { const a = R(0, 6.28), rr = r * R(0.3, 0.9); E.wait(R(0, 0.3)).then(() => K.spikes(V(c.x + Math.cos(a) * rr, 0, c.z + Math.sin(a) * rr), { s: 0.45 * s, n: 3, hold: dur * 0.5 })); } return E.wait(dur); },
    crack(c, { s = 1, dur = 2.4 } = {}) { K.frostPatch(c, { s: 1.3 * s, life: dur }); K.ring(c, 1.2 * s, 0.6); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; E.wait(i * 0.04).then(() => K.spikes(V(c.x + Math.cos(a) * 1.0 * s, 0, c.z + Math.sin(a) * 0.8 * s), { s: 0.55 * s, n: 3, hold: dur * 0.45 })); } return E.wait(dur); },
    blast(at, { s = 1 } = {}) { const g = V(at.x, 0, at.z); K.spikes(g, { s: 1.3 * s, n: 5, hold: 0.9 }); K.flash(V(g.x, 0.8, g.z), 1.2 * s, 0.35); K.ring(g, 1.4 * s, 0.6); K.mist(V(g.x, 0.8, g.z), { n: 4, s: 1.2 * s, out: 1.2 }); K.frostPatch(g, { s: 1.4 * s, life: 2.6 }); return E.wait(1.2); },
    scorch(g, s = 1, life = 2.5) { K.frostPatch(g, { s: 0.55 * s, life }); },
  };
}

const N = {
  claw: ['Vuốt Băng', 'Ice Claw', 'Lao vào, cào 3–4 vết băng sắc cạnh, vết đông cứng rồi vỡ vụn rơi.', 'vết cào là lưỡi băng có mặt sáng/tối'],
  combo: ['Liên Quyền Băng', 'Frost Combo', 'Áp sát đấm liên hồi, mỗi cú bắn mảnh băng + lấp lánh, cú cuối mạnh nhất.', 'mảnh băng vỡ toé mỗi cú đấm'],
  dive: ['Giáng Băng', 'Frost Dive', 'Bật cao rồi bổ xuống, gai băng mọc vọt thành vòng quanh mục tiêu, sương giá lan trên đất.', 'vòng gai băng mọc vọt'],
  glide: ['Trượt Băng', 'Ice Glide', 'Trượt xuyên qua mục tiêu như trượt băng, để lại vệt tinh thể lấp lánh rơi xuống.', 'vệt mảnh băng rơi lả tả'],
  ball: ['Băng Cầu', 'Ice Orb', 'Viên ngọc băng nhiều mặt cắt bay tới, vỡ tan thành mảnh + hơi lạnh chìm.', 'dải sao lạnh xoắn quanh viên ngọc'],
  volley: ['Mũi Băng Liên Hoàn', 'Ice Shards', 'Bắn liên tiếp 3–6 mũi băng nhọn, mỗi mũi vỡ lách tách.', 'mũi băng nhọn bay thẳng hàng'],
  rain: ['Mưa Đá', 'Hailstorm', 'Phóng hơi lạnh lên trời, cục đá rơi xuống quanh mục tiêu, vỡ và đóng sương giá.', 'cục đá rơi + sương giá trên đất'],
  swarm: ['Bông Tuyết Bay', 'Snowflake Swarm', 'Gọi 5–9 viên băng nhỏ lấp lánh bay lượn quanh người rồi lần lượt lao vào.', 'viên băng nhấp nháy để rơi mảnh tuyết'],
  blast: ['Búa Băng', 'Ice Hammer', 'Áp sát nện xuống: cụm băng khổng lồ mọc vọt từ dưới chân địch rồi vỡ.', 'cụm băng mọc hình quạt'],
  sweep: ['Đuôi Băng Quét', 'Frost Tail', 'Xoay người quét vòng cung, vệt băng giá đọng trên đất theo vết quét.', 'gai băng mọc theo vết quét'],
  beam: ['Tia Băng', 'Ice Beam', 'Phóng luồng mảnh băng liên tục, mục tiêu bị phủ sương giá, gai mọc quanh chân.', 'luồng mảnh băng bay như mưa kim'],
  wall: ['Băng Mọc Lan', 'Creeping Ice', 'Dậm đất → một hàng gai băng mọc vọt lan dần trên đất tới mục tiêu.', 'gai băng mọc nối tiếp nhau'],
  comet: ['Thiên Thạch Băng', 'Ice Comet', 'Bay vút lên, bọc trong khối băng lao xuống như sao chổi; va chạm làm cụm băng khổng lồ mọc vọt.', 'khối băng bọc người + đuôi mảnh băng'],
  vortex: ['Bão Tuyết', 'Blizzard', 'Cột bão tuyết xoáy cuốn mục tiêu, mảnh băng bay vòng, kết thúc vỡ tung.', 'các dải mảnh băng xoắn ốc'],
  mega: ['Kỷ Băng Hà', 'Ice Age', 'Chạy liền 3 chiêu đã chọn rồi tụ 1 khối băng cực quang khổng lồ trên trời, rơi xuống đóng băng cả sân.', 'ánh cực quang tím–xanh ngọc (chỉ Mega)'],
};
export const ICE = buildTree({ type: 'ice', prefix: 'i', art: iceArt, names: N, tweak: {
  volley: { params: { s: 0.5, gap: 0.12 } },
  swarm: { params: { s: 0.55, fly: 0.5 } },
} });
