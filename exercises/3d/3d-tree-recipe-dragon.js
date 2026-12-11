/**
 * 3d-tree-recipe-dragon.js — 15 CHIÊU HỆ RỒNG (09/12/2026, đợt 4)
 *  Ngôn ngữ hình Rồng (3d-tree-dragon.js): UY NGHI — thân chàm viền vàng, long khí cuộn XOẮN ỐC đi lên, vảy lật lấp lánh,
 *  hơi thở rồng xoáy cuộn, vuốt ))) lõi vàng, sao băng rồng, CON RỒNG uốn lượn thật; Mega = rồng đuổi long châu (dải 'aurum').
 */
import { THREE } from './3d-core.js';
import { makeArt } from './3d-tree-art.js';
import { buildTree } from './3d-tree-recipe-std.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);

export function dragonArt(F) {
  const { E, K } = F;
  const A = makeArt(F, { core: ['breath'], coreHeat: [1.0, 1.15], coreSpin: 1.0, bit: ['breath'], bitHeat: 1.05, rise: 0.3, bitErode: 0.7, bitAlign: false,
    spark: 'glint', streak: 'spark', puff: 'breath', puffHeat: 0.2, mark: 'scorch', markLayer: 'deep', markHeat: 0.45, ring: 'ring', slash: 'claw', megaPal: 'aurum', glowHeat: 0.62 });
  const boom0 = A.boom;
  return { ...A,
    /** nổ Rồng: vảy bung lật lấp lánh + tia vàng */
    boom(at, o = {}) { boom0(at, o); const s = o.s || 1, small = o.kind === 'small'; K.scalesBurst(at, { n: small ? 4 : 12, s: 0.9 * s, speed: small ? 2 : 3 }); K.glints(at, { n: small ? 2 : 5, r: 0.6 * s });
      if (!small) K.scorchAt(V(at.x, 0, at.z), { s: 0.8 * s, len: 0.7, rot: R(0, 3), life: 2 }); },
    /** vuốt rồng ))) quét từ trên xuống + vết vuốt cháy in trên đất */
    claws(at, { s = 1, n = 3, tilt = -0.55 } = {}) { const all = [];
      for (let i = 0; i < n; i++) { const off = (i - (n - 1) / 2) * 0.42 * s; K.clawRake(at.clone().addScaledVector(E.camR, off), { s: 0.85 * s, rot: tilt * 0.8 + R(-0.1, 0.1), delay: i * 0.07 }); }
      K.clawScar(V(at.x, 0, at.z), { s: 0.8 * s, rot: R(-0.5, 0.5) }); all.push(E.wait(0.7)); return Promise.all(all); },
    /** "lưỡi" của Rồng = long khí cuộn xoắn đi lên từ đất */
    lick(g, { s = 1 } = {}) { K.qiCoil(V(g.x, 0.05, g.z), { n: 2, r: 0.35 * s, h: 1.1 * s, life: R(0.8, 1.1), s: 0.7 * s }); if (Math.random() < 0.3) K.glints(V(g.x, 0.6, g.z), { n: 1, r: 0.3 }); },
    /** hơi thở rồng a→b */
    jet(a, b, { dur = 1.2, s = 1 } = {}) { const d = b.clone().sub(a); E.every(0.15, dur, () => { K.glints(b, { n: 1, r: 0.4 }); if (Math.random() < 0.3) K.scaleBit(b.clone(), { vel: V(R(-1.5, 1.5), R(1, 2), R(-0.5, 0.5)), s: 0.7 }); });
      return K.breathStream(a, d, { dur, speed: d.length() * 2.1, s: s * 1.1, spread: 0.14 }); },
    ground(c, { r = 1.6, dur = 2.4, s = 1 } = {}) { K.scorchAt(c, { s: 0.9 * s, len: r / 1.6, rot: R(0, 3), life: dur }); K.qiCoil(V(c.x, 0.05, c.z), { n: 4, r: 0.6 * r / 1.6, h: 1.6 * s, life: 1.3 }); K.glints(V(c.x, 0.5, c.z), { n: 4, r: r * 0.5 }); return E.wait(dur); },
    crack(c, { s = 1, dur = 2.4 } = {}) { for (let i = 0; i < 3; i++) K.clawScar(V(c.x + (i - 1) * 0.55 * s, 0, c.z), { s: 1.0 * s, rot: -0.3, life: dur, delay: i * 0.06 });
      E.spawn({ layer: 'glow', cell: 'ring', pal: 'aurum', pos: V(c.x, 0.05, c.z), flat: true, s: 2.2 * s, life: dur * 0.8, heat: 0.6, dens: 0.6 });
      return E.every(0.3, dur * 0.7, () => K.qiCoil(V(c.x, 0.05, c.z), { n: 2, r: 1.0 * s, h: 2.0 * s, life: 1.2 })); },
    scorch(g, s = 1, life = 2) { K.scorchAt(g, { s: 0.5 * s, len: 0.6, rot: R(0, 3), life }); },
    blast(at, { s = 1 } = {}) { const g = V(at.x, 0, at.z); K.impact(V(g.x, 0.3, g.z), 1.5 * s); K.qiCoil(V(g.x, 0.05, g.z), { n: 6, r: 0.9 * s, h: 2.2 * s, life: 1.2 });
      K.scalesBurst(V(g.x, 1.0, g.z), { n: 16, speed: 3.5, s }); K.glints(V(g.x, 1, g.z), { n: 8, r: 1 }); return E.wait(1.2); },
    /** mưa sao băng rồng */
    drops(center, { n = 10, r = 1.8, H = 4.5, s = 1, span = 1.0 } = {}) { const all = [];
      for (let i = 0; i < E.count(Math.max(3, Math.round(n * 0.7))); i++) { const a = R(0, 6.28), rr = r * Math.sqrt(R(0.02, 1)), to = V(center.x + Math.cos(a) * rr, 0.1, center.z + Math.sin(a) * rr);
        all.push(K.meteor(to.clone().add(V(R(-1.5, -0.6), H, R(-0.4, 0.4))), to, { s: 0.75 * s, dur: R(0.4, 0.55), delay: R(0, span) })); }
      return Promise.all(all); },
    /** Mega: long châu khổng lồ + con rồng vàng uốn lượn đuổi quanh ngọc */
    sun(at, { s = 1, dur = 2.0 } = {}) { K.pearl(at, { s: 2.2 * s, life: dur }); A.glow(at, 4.4 * s, dur, { pal: 'aurum', fn: (p) => p.pos.copy(at), dens: 0.7 });
      K.serpent((t) => { const a = t * 3.2; return V(at.x + Math.cos(a) * 1.6 * s, at.y + Math.sin(a * 1.5) * 0.5 * s, at.z + Math.sin(a) * 0.8 * s); }, { dur, n: 14, s: 0.9 * s, lag: 0.045 });
      return E.wait(dur); },
  };
}

const N = {
  claw: ['Long Trảo', 'Dragon Claw', 'Lao vào vuốt 3 vệt ))) lõi vàng viền chàm, vảy văng, đất in vết vuốt cháy.', 'vuốt ))) + vết vuốt in trên đất'],
  combo: ['Long Quyền Liên Hoàn', 'Dragon Rush Combo', 'Đánh liên hồi, mỗi cú bung vảy lật lấp lánh, cú cuối long khí cuộn.', 'vảy lật loé vàng mỗi cú'],
  dive: ['Long Giáng', 'Dragon Dive', 'Bay cao rồi bổ xuống, vết cháy rồng trên đất, long khí cuộn xoắn đi lên.', 'long khí xoắn ốc đi lên'],
  glide: ['Long Lướt', 'Dragon Glide', 'Lướt uốn lượn xuyên qua mục tiêu như thân rồng, khí chàm rắc tia vàng.', 'vệt khí chàm + tia vàng'],
  ball: ['Long Khí Cầu', 'Dragon Pulse', 'Quả cầu long khí chàm xoáy bay tới, nổ bung vảy và tia vàng.', 'dải tia vàng xoắn quanh cầu'],
  volley: ['Long Đạn Liên Hoàn', 'Dragon Darts', 'Phóng liên tiếp 3–6 viên long khí, mỗi viên trúng bung vảy.', 'viên chàm có đuôi khí'],
  rain: ['Mưa Sao Băng Rồng', 'Draco Meteor', 'Phóng long khí lên trời, sao băng chàm lao xuống quanh mục tiêu, mỗi viên cháy đất.', 'sao băng đầu sáng đuôi chàm'],
  swarm: ['Long Châu Nhỏ', 'Pearl Swarm', 'Gọi 5–9 ngọc long khí lượn quanh người rồi lần lượt lao vào.', 'ngọc sáng nhấp nháy'],
  blast: ['Long Quyền', 'Dragon Punch', 'Áp sát đấm: chớp chàm, vòng sáng vàng, long khí cuộn lên, vảy bung 16 phía.', 'long khí cuộn + vảy bung'],
  sweep: ['Long Vĩ', 'Dragon Tail', 'Xoay người quét đuôi rồng thành vòng cung chàm viền vàng.', 'vòng cung chàm viền vàng'],
  beam: ['Long Tức', 'Dragon Breath', 'Thở ra dòng khí rồng xoáy cuộn liên tục, tia vàng cuộn quanh trục.', 'dòng khí xoáy + tia vàng xoắn'],
  wall: ['Long Mạch', 'Dragon Vein', 'Dậm đất → hàng long khí cuộn lên nối nhau trên mặt đất tới mục tiêu.', 'hàng long khí xoắn'],
  comet: ['Long Tinh Giáng', 'Dragon Comet', 'Bay vút lên, bọc trong khí rồng lao xuống như sao băng; va chạm vòng vàng, vảy bung.', 'người bọc khí rồng + đuôi chàm'],
  vortex: ['Long Quyển', 'Dragon Twister', 'Cột lốc khí rồng xoáy cuốn mục tiêu, vảy bay vòng, kết thúc nổ vàng.', 'dải khí chàm xoắn ốc'],
  mega: ['Kim Long Hí Châu', 'Golden Dragon', 'Chạy liền 3 chiêu đã chọn rồi gọi long châu khổng lồ có rồng uốn lượn đuổi quanh, rơi xuống nổ vàng khắp sân.', 'rồng uốn lượn đuổi ngọc (chỉ Mega)'],
};
export const DRAGON = buildTree({ type: 'dragon', prefix: 'dr', art: dragonArt, names: N, tweak: { volley: { params: { s: 0.6 } } } });
