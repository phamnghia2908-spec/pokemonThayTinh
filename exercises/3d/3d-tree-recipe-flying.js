/**
 * 3d-tree-recipe-flying.js — 15 CHIÊU HỆ BAY (09/12/2026, đợt 3)
 *  Ngôn ngữ hình Bay (3d-tree-flying.js): KHÔNG CÓ KHỐI — chỉ có GIÓ: nét gió dài theo hướng bay, lưỡi gió lưỡi liềm,
 *  vòng khí nở, lông vũ lật rơi chậm lắc lư, bụi sát đất bị thổi bạt ra, lốc gió; Mega dùng dải 'sky' (vàng nắng trời cao).
 */
import { THREE } from './3d-core.js';
import { makeArt } from './3d-tree-art.js';
import { buildTree } from './3d-tree-recipe-std.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);

export function flyingArt(F) {
  const { E, K } = F;
  const A = makeArt(F, { core: ['swirl'], coreHeat: [0.95, 1.15], coreSpin: 2.2, bit: ['stroke'], bitHeat: 1.05, rise: 0.25, bitErode: 0.6, bitAlign: true,
    spark: 'spark', streak: 'streak', puff: 'puff', puffHeat: 0, mark: null, ring: 'airring', slash: 'crescent', megaPal: 'sky', glowHeat: 0.62 });
  const boom0 = A.boom, mote0 = A.mote;
  const radial = (at, n, s, speed = 6) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + R(-0.2, 0.2); K.gust(at, V(Math.cos(a), R(-0.1, 0.4), Math.sin(a)), { s: 0.8 * s, speed, spread: 0.1 }); } };
  return { ...A,
    /** nổ Bay: vòng khí nở + nét gió toả + lông vũ rơi + bụi bị thổi bạt */
    boom(at, o = {}) { boom0(at, { ...o, kind: o.kind === 'small' ? 'small' : o.kind }); const s = o.s || 1, small = o.kind === 'small';
      K.airRingAt(at, { s: (small ? 0.6 : 1.0) * s, life: 0.45 }); radial(at, small ? 4 : 9, s); K.feathers(at, { n: small ? 2 : 6, s });
      if (!small) { K.dustKick(V(at.x, 0, at.z), { n: 4, s }); K.airRingAt(V(at.x, 0, at.z), { s: 1.2 * s, flat: true, life: 0.55 }); } },
    /** "lưỡi" của Bay = cột gió nhỏ xoáy vút lên + bụi */
    lick(g, { s = 1 } = {}) { for (let i = 0; i < 2; i++) K.gust(V(g.x + R(-0.15, 0.15), 0.2, g.z), V(R(-0.2, 0.2), 1, R(-0.2, 0.2)), { s: 0.8 * s, speed: 5, spread: 0.1, delay: i * 0.05 });
      if (Math.random() < 0.4) K.dustKick(g, { n: 1, s: 0.6 * s, out: 0.8 }); if (Math.random() < 0.15) K.feathers(V(g.x, 0.5, g.z), { n: 1, s: 0.8 }); },
    mote(pos, s = 0.5, o = {}) { mote0(pos, s, o); if (Math.random() < 0.05) K.feathers(pos, { n: 1, s: 0.6, speed: 0.6, up: 0.4 }); },
    /** luồng gió bão a→b: nét gió dày + lông vũ + vòng khí ở chỗ trúng */
    jet(a, b, { dur = 1.2, s = 1 } = {}) { const d = b.clone().sub(a);
      return E.every(0.02 / Math.max(0.5, E.k), dur, (u) => { const f = Math.min(1, u * 6) * (u > 0.85 ? (1 - u) / 0.15 : 1); if (Math.random() > f) return;
        K.gust(a.clone().addScaledVector(d, R(0, 0.3)), d, { s: R(0.8, 1.2) * s, speed: d.length() * 2.6, spread: 0.25 * s, life: [0.3, 0.42] });
        if (Math.random() < 0.08) K.airRingAt(b, { s: 0.7 * s, life: 0.35 }); if (Math.random() < 0.05) K.feathers(b, { n: 1, s: 0.8 }); }); },
    ground(c, { r = 1.6, dur = 2.4, s = 1 } = {}) { K.dustKick(c, { n: 5, s, out: 1.6 }); K.airRingAt(c, { s: 0.8 * s * r / 1.6, flat: true, life: 0.6 });
      return K.vortex(V(c.x, 0, c.z), { dur: Math.min(1.4, dur * 0.5), r: 0.45 * r, h: 1.4 * s, rate: 0.05, s: 0.7 * s, debris: true }).then(() => E.wait(Math.max(0, dur * 0.5 - 1.4))); },
    crack(c, { s = 1, dur = 2.4 } = {}) { K.airRingAt(c, { s: 1.5 * s, flat: true, life: 0.7 }); K.dustKick(c, { n: 7, s: 1.1 * s, out: 2.2 });
      return K.vortex(V(c.x, 0, c.z), { dur: dur * 0.6, r: 0.8 * s, h: 2.0 * s, rate: 0.03, s }); },
    scorch(g, s = 1) { K.dustKick(g, { n: 1, s: 0.5 * s, out: 0.8 }); },
    blast(at, { s = 1 } = {}) { const g = V(at.x, 0, at.z); K.flash(V(g.x, 0.8, g.z), 1.0 * s, 0.3, 'sky');
      for (let i = 0; i < 3; i++) K.airRingAt(V(g.x, 0.8, g.z), { s: (0.8 + i * 0.4) * s, life: 0.5, delay: i * 0.06 }); K.airRingAt(g, { s: 1.6 * s, flat: true, life: 0.7 });
      radial(V(g.x, 0.6, g.z), 14, 1.2 * s, 8); K.feathers(V(g.x, 1.0, g.z), { n: 10, s, speed: 3, up: 2 }); K.dustKick(g, { n: 8, s: 1.2 * s, out: 2.6 }); return E.wait(1.1); },
  };
}

const N = {
  claw: ['Vuốt Gió', 'Wind Claw', 'Lao vào cào 3–4 lưỡi gió lưỡi liềm, lông vũ bay ra lắc lư rơi chậm.', 'vết cào là lưỡi gió + lông vũ'],
  combo: ['Liên Cước Gió', 'Gale Combo', 'Đá/mổ liên hồi cực nhanh, mỗi cú bật vòng khí nở, cú cuối gió toả.', 'vòng khí nở mỗi cú'],
  dive: ['Bổ Nhào Chim Ưng', 'Sky Dive', 'Bay cao rồi bổ xuống, bụi bị thổi bạt ra vòng tròn, lốc gió nhỏ cuốn lên.', 'bụi thổi bạt + lốc nhỏ'],
  glide: ['Lướt Gió', 'Air Glide', 'Lướt xuyên qua mục tiêu như cánh chim, để lại nét gió dài.', 'nét gió dài theo đường lướt'],
  ball: ['Cầu Gió Xoáy', 'Air Sphere', 'Một quả cầu gió xoáy bay tới, nổ ra vòng khí và lông vũ.', 'dải hạt sáng xoắn quanh cầu gió'],
  volley: ['Lưỡi Gió Liên Hoàn', 'Air Cutter', 'Phóng liên tiếp 3–6 lưỡi gió, mỗi lưỡi trúng bật vòng khí.', 'lưỡi gió xoáy'],
  rain: ['Mưa Lông Vũ', 'Feather Rain', 'Vỗ cánh tung gió lên trời, gió và lông vũ trút xuống quanh mục tiêu.', 'lông vũ lật rơi + gió nổ'],
  swarm: ['Đàn Gió Nhỏ', 'Breeze Swarm', 'Gọi 5–9 cuộn gió nhỏ lượn quanh người rồi lần lượt lao vào.', 'cuộn gió xoay + lông vũ'],
  blast: ['Quyền Cuồng Phong', 'Gale Punch', 'Áp sát đánh: 3 vòng khí nở liên tiếp, gió toả 14 hướng, bụi bạt xa.', '3 vòng khí nở nối nhau'],
  sweep: ['Cánh Gió Quét', 'Wing Sweep', 'Xoay người quét cánh thành vòng cung gió lớn, bụi bị hất lên.', 'vòng cung lưỡi gió'],
  beam: ['Cuồng Phong', 'Hurricane Blast', 'Thổi một luồng gió bão liên tục vào mục tiêu, lông vũ bay, vòng khí bật.', 'luồng nét gió dày'],
  wall: ['Gió Lốc Lan', 'Twister Line', 'Vỗ đất → hàng cột gió nhỏ vút lên nối nhau trên mặt đất tới mục tiêu.', 'hàng cột gió vút lên'],
  comet: ['Thiên Điểu Giáng', 'Sky Attack', 'Bay vút lên trời, bọc trong gió xoáy lao xuống; va chạm thổi bạt cả sân.', 'người bọc gió xoáy + đuôi nét gió'],
  vortex: ['Lốc Xoáy', 'Tornado', 'Cột lốc gió cuốn mục tiêu lên, lông vũ và lá bay vòng, kết thúc nổ gió.', 'nét gió chạy vòng ngẩng dần'],
  mega: ['Thiên Phong Bão Táp', 'Sky Tempest', 'Chạy liền 3 chiêu đã chọn rồi tụ một mắt bão nắng vàng trên trời, rơi xuống thổi bạt cả sân.', 'dải màu nắng trời cao (chỉ Mega)'],
};
export const FLYING = buildTree({ type: 'flying', prefix: 'fl', art: flyingArt, names: N, tweak: { volley: { params: { s: 0.6 } }, glide: { params: { dur: 1.0 } } } });
