/**
 * 3d-tree-recipe-steel.js — 15 CHIÊU HỆ THÉP (09/12/2026, đợt 5)
 *  Ngôn ngữ hình Thép (3d-tree-steel.js): CỨNG, BÓNG — KIẾM 3D thật (lưỡi bạc, chuôi vàng) bay rồi CẮM khựng rung, ánh kim chạy dọc lưỡi,
 *  tia lửa ma sát cam rơi có trọng lực, mạt sắt, bánh răng, đĩa cưa, lưỡi cung bạc; Mega dùng dải 'spark' (thép nung).
 */
import { THREE } from './3d-core.js';
import { makeArt } from './3d-tree-art.js';
import { buildTree } from './3d-tree-recipe-std.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);

export function steelArt(F) {
  const { E, K } = F;
  const A = makeArt(F, { core: ['gear'], coreHeat: [1.0, 1.1], coreSpin: 3, bit: ['filing'], bitHeat: 1.0, rise: -0.6, bitErode: 0, bitAlign: true,
    spark: 'spark', streak: 'streak', puff: 'smoke', puffHeat: 0.1, mark: null, ring: 'hexring', slash: 'arcblade', megaPal: 'spark', glowHeat: 0.6 });
  const boom0 = A.boom;
  /** kiếm cắm xuống đất tại g */
  const stab = (g, { s = 1, delay = 0, life = 1.2, H = 2.6, lean = 0 } = {}) => K.sword3(V(g.x + lean, H, g.z), V(g.x, 0.45 * s, g.z), { s: 0.75 * s, dur: 0.22, life, delay,
    onHit: (p) => { K.sparks(V(p.x, 0.1, p.z), { n: 8, speed: 3.5, s }); K.glint(V(p.x, 0.9 * s, p.z), { s: 0.8 }); } });
  return { ...A, stab,
    /** nổ Thép: tia lửa ma sát cam + mạt sắt + loé ánh kim */
    boom(at, o = {}) { boom0(at, o); const s = o.s || 1, small = o.kind === 'small'; K.sparks(at, { n: small ? 6 : 16, speed: small ? 3 : 5, s, dir: o.kind === 'cone' ? o.dir : null }); K.chips(at, { n: small ? 3 : 7, s }); K.glint(at, { s: small ? 0.6 : 1.1 });
      if (!small) K.smoke(at, { n: 2, s }); },
    claws(at, o = {}) { const p = A.claws(at, o); K.sparks(at, { n: 10, speed: 4, s: o.s || 1 }); return p; },
    punch(at, { s = 1, dir = null } = {}) { A.flash(at, 0.5 * s, 0.12); K.sparks(at, { n: 8, speed: 4, dir, s }); K.glint(at, { s: 0.7 }); },
    /** "lưỡi" của Thép = kiếm cắm xuống đất (giới hạn số kiếm để nhẹ) */
    lick(g, { s = 1 } = {}) { if (Math.random() < 0.5) stab(g, { s: 0.8 * s, life: 0.9, H: 2.0 }); else { K.sparks(V(g.x, 0.1, g.z), { n: 4, speed: 2.5 }); K.chips(V(g.x, 0.1, g.z), { n: 2 }); } },
    ground(c, { r = 1.6, dur = 2.4, s = 1 } = {}) { for (let i = 0; i < 3; i++) { const a = R(0, 6.28), rr = r * R(0.2, 0.7); stab(V(c.x + Math.cos(a) * rr, 0, c.z + Math.sin(a) * rr * 0.6), { s: 0.8 * s, delay: R(0, 0.3), life: dur * 0.6, lean: R(-0.4, 0.4) }); }
      return E.wait(dur); },
    crack(c, { s = 1, dur = 2.4 } = {}) { E.spawn({ layer: 'glow', cell: 'hexring', pos: V(c.x, 0.05, c.z), flat: true, s: 2.4 * s, life: dur * 0.8, heat: 0.75, dens: 0.8, spin: 0.4, sz: (q) => Math.min(1, q * 6) });
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; stab(V(c.x + Math.cos(a) * 1.1 * s, 0, c.z + Math.sin(a) * 0.8 * s), { s, delay: 0.1 + i * 0.07, life: dur * 0.6 }); }
      return E.wait(dur * 0.8); },
    scorch(g, s = 1) { if (Math.random() < 0.5) K.sparks(V(g.x, 0.1, g.z), { n: 2, speed: 1.5, s: 0.7 }); },
    blast(at, { s = 1 } = {}) { const g = V(at.x, 0, at.z), c = V(g.x, 0.9, g.z); A.flash(c, 1.1 * s, 0.3);
      for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.28 + 0.5; K.sword3(c.clone().add(V(Math.cos(a) * 2.2, 1.4, Math.sin(a) * 0.8)), c.clone().add(V(Math.cos(a) * 0.25, 0, Math.sin(a) * 0.15)), { s: 0.9 * s, dur: 0.2, life: 1.0, delay: i * 0.05 }); }
      E.wait(0.25).then(() => { K.sparks(c, { n: 28, speed: 6, s }); K.chips(c, { n: 10, s, speed: 4 }); K.glint(c, { s: 1.6 }); K.smoke(c, { n: 3, s: 1.2 }); }); return E.wait(1.2); },
    /** Mưa Kiếm Thép: kiếm 3D rơi cắm quanh mục tiêu */
    drops(center, { n = 10, r = 1.8, s = 1, span = 1.0 } = {}) { const k = Math.min(8, E.count(Math.max(4, Math.round(n * 0.6))));
      for (let i = 0; i < k; i++) { const a = R(0, 6.28), rr = r * Math.sqrt(R(0.02, 1)); stab(V(center.x + Math.cos(a) * rr, 0, center.z + Math.sin(a) * rr), { s, delay: R(0, span), life: 1.4, H: 4.2, lean: R(-0.6, 0.6) }); }
      return E.wait(span + 0.8); },
    /** đốm của Thép = đĩa cưa nhỏ quay */
    mote(pos, s = 0.5) { A.two({ cell: ['saw'], pos: pos.clone(), s: 0.75 * s, size: [0.75 * s, 0.75 * s], rot: E.time * 28, life: 0.06, erode: 0 }, [1.0, 1.1], [0.95, 0.8]); if (Math.random() < 0.2) K.sparks(pos, { n: 1, speed: 2, s: 0.6 }); },
  };
}

const N = {
  claw: ['Vuốt Thép', 'Metal Claw', 'Lao vào chém 3–4 lưỡi cung bạc, tia lửa ma sát cam bắn ra.', 'lưỡi cung bạc + tia lửa'],
  combo: ['Liên Quyền Thép', 'Bullet Punch', 'Đấm liên hồi cực nhanh, mỗi cú toé tia lửa + loé ánh kim.', 'loé ánh kim mỗi cú'],
  dive: ['Giáng Thép', 'Iron Drop', 'Bật cao rồi bổ xuống, kiếm thép cắm quanh chỗ đè, tia lửa văng.', 'kiếm cắm quanh chỗ đè'],
  glide: ['Lướt Thép', 'Steel Glide', 'Lướt xuyên qua mục tiêu như lưỡi dao, để lại mạt sắt và tia lửa.', 'vệt mạt sắt'],
  ball: ['Cầu Bánh Răng', 'Gear Orb', 'Bánh răng quay tít bay tới, nổ tia lửa ma sát và mạt sắt.', 'dải tia lửa xoắn quanh bánh răng'],
  volley: ['Đĩa Cưa Liên Hoàn', 'Saw Volley', 'Phóng liên tiếp 3–6 đĩa cưa quay, mỗi đĩa trúng toé lửa.', 'đĩa cưa quay tít'],
  rain: ['Mưa Kiếm Thép', 'Sword Rain', 'Kiếm 3D từ trời cắm xuống quanh mục tiêu, khựng rung, tia lửa bắn.', 'kiếm thật cắm khựng'],
  swarm: ['Đĩa Cưa Bay', 'Saw Swarm', 'Gọi 5–9 đĩa cưa nhỏ quay quanh người rồi lần lượt lao vào.', 'đĩa cưa quay nhấp nháy'],
  blast: ['Tam Kiếm Hội', 'Triple Blade', 'Áp sát: 3 thanh kiếm bay từ 3 phía chém vào cùng lúc, tia lửa nổ 28 vạch.', '3 kiếm hội tụ'],
  sweep: ['Đuôi Thép Quét', 'Iron Tail', 'Xoay người quét vòng cung bạc, tia lửa quét theo.', 'vòng cung bạc + tia lửa'],
  beam: ['Tia Thép', 'Flash Cannon', 'Bắn luồng mạt sắt sáng liên tục, tia lửa toé ở chỗ trúng.', 'luồng mạt sắt'],
  wall: ['Kiếm Mọc Lan', 'Sword Line', 'Dậm đất → hàng kiếm cắm xuống nối nhau trên mặt đất tới mục tiêu.', 'hàng kiếm cắm nối tiếp'],
  comet: ['Thiên Thạch Thép', 'Meteor Mash', 'Bay vút lên, bọc trong bánh răng lao xuống; va chạm vòng lục giác, 6 kiếm cắm quanh.', 'người bọc bánh răng + đuôi lửa'],
  vortex: ['Lốc Thép', 'Steel Vortex', 'Cột lốc mạt sắt xoáy cuốn mục tiêu, tia lửa bay vòng, kết thúc nổ sáng.', 'dải mạt sắt xoắn ốc'],
  mega: ['Vạn Kiếm Quy Tông', 'Thousand Blades', 'Chạy liền 3 chiêu đã chọn rồi tụ bánh răng thép nung khổng lồ, rơi xuống nổ tia lửa khắp sân.', 'bánh răng thép nung (chỉ Mega)'],
};
export const STEEL = buildTree({ type: 'steel', prefix: 's', art: steelArt, names: N, tweak: { volley: { params: { s: 0.6 } } } });
