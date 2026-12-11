/**
 * 3d-tree-recipe-fighting.js — 15 CHIÊU HỆ GIÁC ĐẤU (09/12/2026, đợt 3)
 *  Ngôn ngữ hình Giác Đấu (3d-tree-fighting.js): CÚ ĐÁNH — khựng chớp → sao nổ + vòng xung kích dày→mỏng + tia toả kiểu truyện tranh,
 *  vệt quyền cung mờ, khí công cam bốc lên, đất nứt, bụi; Mega dùng dải 'gold' (khí vàng).
 *  (Thầy dặn 08/12: Giác Đấu đã lạm dụng vòng tròn → chỉ dùng vòng xung kích ở cú trúng, chỗ khác dùng tia toả / khí bốc / nứt.)
 */
import { THREE } from './3d-core.js';
import { makeArt } from './3d-tree-art.js';
import { buildTree } from './3d-tree-recipe-std.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);

export function fightingArt(F) {
  const { E, K } = F;
  const A = makeArt(F, { core: ['ki'], coreHeat: [0.95, 1.15], coreSpin: 0.3, bit: ['ki'], bitHeat: 1.05, rise: 1, bitErode: 0.8, bitAlign: true,
    spark: 'spark', streak: 'speedline', puff: 'dust', puffHeat: 0, mark: 'crack', markLayer: 'deep', markHeat: 0.3, ring: 'shock', slash: 'smear', megaPal: 'gold', glowHeat: 0.66 });
  const mote0 = A.mote;
  return { ...A,
    /** nổ Giác Đấu = cú trúng truyện tranh (sao nổ + xung kích + tia toả) */
    boom(at, o = {}) { const s = o.s || 1, small = o.kind === 'small'; K.impact(at, { s: (small ? 0.55 : 1.0) * s, lines: small ? 5 : 12, ring: !small });
      if (o.kind === 'cone' && o.dir) for (let i = 0; i < 6; i++) A.bit(at, { vel: o.dir.clone().multiplyScalar(R(4, 7)).add(V(R(-1, 1), R(-0.5, 1), R(-1, 1))), drag: 3, s, life: 0.35, align: true });
      if (!small) { K.dust(V(at.x, 0, at.z), { n: 3, s }); K.crackAt(V(at.x, 0, at.z), { s: 0.6 * s }); } },
    punch(at, { s = 1 } = {}) { K.impact(at, { s: 0.6 * s, lines: 6, ring: false }); },
    /** "lưỡi" của Giác Đấu = cột khí công cam bốc lên từ đất */
    lick(g, { s = 1 } = {}) { K.body(V(g.x + R(-0.1, 0.1), 0.45 * s, g.z), { group: 'ki', size: [0.5 * s, R(1.0, 1.4) * s], rot: R(-0.1, 0.1), vel: V(0, R(1.2, 2), 0), life: R(0.4, 0.6), sz: (q) => Math.min(1, q * 5) * (1 - q * 0.3), erode: 0.9 });
      if (Math.random() < 0.3) K.dust(g, { n: 1, s: 0.6 * s, out: 0.8 }); },
    mote(pos, s = 0.5, o = {}) { mote0(pos, s, o); },
    claws(at, { s = 1, n = 3, tilt = -0.55 } = {}) { const all = [];
      for (let i = 0; i < n; i++) all.push(E.wait(i * 0.08).then(() => { const c = at.clone().addScaledVector(E.camU, (i - (n - 1) / 2) * 0.3 * s); K.smearAt(c, { rot: tilt + (i % 2 ? 0.5 : -0.3), s: 0.7 * s }); K.impact(c, { s: 0.45 * s, lines: 4, ring: false }); }));
      return Promise.all(all).then(() => E.wait(0.3)); },
    ground(c, { r = 1.6, dur = 2.4, s = 1 } = {}) { K.crackAt(c, { s: 0.5 + r * 0.3, life: dur }); K.dust(c, { n: 4, s, out: 1.6 }); return K.aura(V(c.x, 0, c.z), { dur: Math.min(1.6, dur * 0.6), r: 0.4 * r, s: 0.8 * s, rate: 0.06 }).then(() => E.wait(dur * 0.3)); },
    crack(c, { s = 1, dur = 2.4 } = {}) { K.crackAt(c, { s: 1.5 * s, life: dur }); K.groundRing(c, { s: 1.2 * s }); K.dust(c, { n: 7, s: 1.2 * s, out: 2.4 }); K.speedLines(V(c.x, 0.5, c.z), { n: 10, s });
      return K.aura(V(c.x, 0, c.z), { dur: dur * 0.6, r: 1.0 * s, s, rate: 0.04 }); },
    scorch(g, s = 1, life = 2) { K.crackAt(g, { s: 0.4 * s, life }); },
    blast(at, { s = 1 } = {}) { const g = V(at.x, 0, at.z), c = V(g.x, 0.9, g.z); K.impact(c, { s: 1.5 * s, lines: 18 });
      K.body(c.clone(), { cell: E.cellIdx.dome, pal: 'gold', s: 1.6 * s, sz: (u) => 0.4 + Math.sqrt(u) * 1.6, life: 0.45, dens: 0.5, hiDens: 0.7, erode: 0.9, rot: 0 });
      K.groundRing(g, { s: 1.5 * s }); K.crackAt(g, { s: 1.6 * s, life: 2.6 }); K.dust(g, { n: 8, s: 1.3 * s, out: 3 });
      for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.28; A.bit(V(g.x, 0.4, g.z), { vel: V(Math.cos(a) * 5, R(0.5, 2), Math.sin(a) * 5).multiplyScalar(s), drag: 3, s: 1.1 * s, life: 0.5, align: true }); }
      return E.wait(1.1); },
  };
}

const N = {
  claw: ['Chưởng Chém', 'Karate Chop', 'Lao vào chém 3–4 vệt chưởng mờ, mỗi vệt chớp sao nổ nhỏ.', 'vệt chưởng cung mờ'],
  combo: ['Liên Hoàn Quyền', 'Rapid Punches', 'Đấm liên hồi, mỗi cú khựng chớp + tia toả kiểu truyện tranh, cú cuối nổ xung kích.', 'tia toả truyện tranh mỗi cú'],
  dive: ['Phi Cước Giáng', 'Drop Kick', 'Bật cao rồi đạp xuống, đất nứt, bụi bạt ra, khí công bốc lên quanh chỗ đè.', 'đất nứt + khí công bốc'],
  glide: ['Phi Thân Lướt', 'Rush Glide', 'Lướt xuyên qua mục tiêu như một cú đấm bay, để lại tia tốc độ.', 'tia tốc độ dọc đường lướt'],
  ball: ['Cầu Khí', 'Aura Sphere', 'Một quả cầu khí công cam bay tới, nổ sao + xung kích + tia toả.', 'dải tia vàng xoắn quanh cầu khí'],
  volley: ['Chưởng Khí Liên Hoàn', 'Ki Volley', 'Phóng liên tiếp 3–6 chưởng khí, mỗi chưởng trúng nổ sao nhỏ.', 'chưởng khí có đuôi khí'],
  rain: ['Mưa Chưởng', 'Ki Rain', 'Bắn khí lên trời, chưởng khí rơi xuống quanh mục tiêu, mỗi phát nổ sao.', 'chưởng rơi + sao nổ'],
  swarm: ['Đốm Khí Công', 'Ki Motes', 'Gọi 5–9 đốm khí lượn quanh người rồi lần lượt lao vào.', 'đốm khí cam nhấp nháy'],
  blast: ['Hội Tâm Quyền', 'Focus Punch', 'Áp sát đấm cực mạnh: khựng chớp, vòm xung kích vàng, 18 tia toả, đất nứt lớn.', 'vòm xung kích vàng'],
  sweep: ['Toàn Phong Cước', 'Spin Kick', 'Xoay người đá quét vòng cung, vệt cước mờ + bụi hất lên.', 'vòng cung vệt cước'],
  beam: ['Chưởng Phong', 'Ki Blast Beam', 'Đẩy một luồng khí công liên tục, tia lửa khí toé ở chỗ trúng.', 'luồng khí cam dày'],
  wall: ['Địa Chấn Quyền', 'Ground Punch Line', 'Đấm xuống đất → hàng cột khí công bốc lên nối nhau tới mục tiêu.', 'hàng cột khí bốc'],
  comet: ['Thiên Cước', 'Sky Uppercut', 'Bay vút lên, bọc trong khí công lao xuống; va chạm nứt đất lớn, xung kích cả sân.', 'người bọc khí cam + đuôi khí'],
  vortex: ['Lốc Quyền', 'Fist Tornado', 'Xoáy khí công quanh mục tiêu, tia khí bay vòng, kết thúc nổ xung kích.', 'dải khí xoắn ốc'],
  mega: ['Bách Liệt Thần Quyền', 'Hundred Fists', 'Chạy liền 3 chiêu đã chọn rồi tụ một quả cầu khí vàng khổng lồ trên trời, rơi xuống nổ xung kích khắp sân.', 'dải khí vàng (chỉ Mega)'],
};
export const FIGHTING = buildTree({ type: 'fighting', prefix: 'fi', art: fightingArt, names: N, tweak: { volley: { params: { s: 0.6 } } } });
