/**
 * 3d-tree-recipe-psychic.js — 15 CHIÊU HỆ SIÊU LINH (09/12/2026, đợt 3)
 *  Ngôn ngữ hình Siêu Linh (3d-tree-psychic.js): Ý NIỆM — sóng gợn hồng viền xanh lơ lan ra, vòng đôi xoay, chữ rune trên đất,
 *  sao lấp lánh, ĐÁ HỒNG bị NHẤC lơ lửng rồi ném; không có lửa/khói; Mega dùng dải 'mind' (chàm xanh tím).
 */
import { THREE } from './3d-core.js';
import { makeArt } from './3d-tree-art.js';
import { buildTree } from './3d-tree-recipe-std.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);

export function psychicArt(F) {
  const { E, K } = F;
  const A = makeArt(F, { core: ['orb'], coreHeat: [0.85, 1.0], coreSpin: 0.8, bit: ['strand'], bitHeat: 0.95, rise: 0.3, bitErode: 0.5, bitAlign: true,
    spark: 'star', streak: 'spark', puff: 'puff', puffHeat: 0.3, mark: 'rune', markLayer: 'glow', markHeat: 0.78, ring: 'rings', slash: 'blade', megaPal: 'mind', glowHeat: 0.55 });
  const boom0 = A.boom, mote0 = A.mote, jet0 = A.jet;
  /** đá hồng nhấc lên rồi ném tới (thay cho "mảnh văng") */
  const throwRock = (g, to, { k = 0.2, h = 1.0, hold = 0.35 } = {}) => { const r = K.liftRock(g, { k, h, life: hold + 1.2 }); if (r) E.wait(hold).then(() => { r.throwV = to.clone().sub(r.pos).multiplyScalar(1.6); }); return r; };
  return { ...A, throwRock,
    /** nổ Siêu Linh: sóng gợn hồng viền xanh + vòng đôi + sao lấp lánh (không có lửa khói) */
    boom(at, o = {}) { const s = o.s || 1, small = o.kind === 'small'; A.flash(at, (small ? 0.5 : 1.0) * s, 0.28);
      K.rippleAt(at, { s: (small ? 0.5 : 0.9) * s }); K.sparkles(at, { n: small ? 3 : 8, r: 0.6 * s });
      for (let i = 0; i < (small ? 4 : 10); i++) { const d = V(R(-1, 1), R(-0.3, 1), R(-1, 1)).normalize(); if (o.kind === 'cone' && o.dir) d.addScaledVector(o.dir, 1.3).normalize(); A.bit(at, { vel: d.multiplyScalar(R(2.5, 4.5) * s), drag: 2.5, s, life: R(0.35, 0.55), align: true }); }
      if (!small) { K.rippleAt(at, { s: 1.2 * s, delay: 0.08 }); K.ringsAt(at, { s: 0.9 * s, life: 0.6 }); K.rippleAt(V(at.x, 0, at.z), { s: 1.1 * s, flat: true }); } },
    /** "lưỡi" của Siêu Linh = đá hồng nhỏ bị nhấc khỏi đất, lơ lửng rồi rơi */
    lick(g, { s = 1 } = {}) { K.liftRock(V(g.x + R(-0.1, 0.1), 0, g.z), { k: R(0.12, 0.2) * s, h: R(0.5, 0.9) * s, life: R(0.8, 1.1) }); },
    mote(pos, s = 0.5, o = {}) { mote0(pos, s, o); if (Math.random() < 0.08) K.sparkles(pos, { n: 1, r: 0.2, s: 0.7 }); },
    jet(a, b, o = {}) { E.every(0.14, o.dur || 1.2, () => { K.rippleAt(b, { s: 0.6, life: 0.4 }); if (Math.random() < 0.4) K.sparkles(b, { n: 1, r: 0.4 }); }); return jet0(a, b, { ...o, spread: (o.spread || 2.2) * 0.5 }); },
    ground(c, { r = 1.6, n = 9, dur = 2.4, s = 1 } = {}) { A.scorch(c, 1.0 * s * r / 1.6, dur); K.rippleAt(c, { s: 0.9 * s, flat: true, life: 0.6 });
      for (let i = 0; i < Math.min(4, n); i++) { const a = R(0, 6.28), rr = r * R(0.3, 0.9); K.liftRock(V(c.x + Math.cos(a) * rr, 0, c.z + Math.sin(a) * rr * 0.7), { k: 0.16 * s, h: R(0.6, 1.1), life: dur * 0.6, delay: R(0, 0.3) }); }
      return E.wait(dur); },
    crack(c, { s = 1, dur = 2.4 } = {}) { A.scorch(c, 2.2 * s, dur); K.ringsAt(c, { s: 1.6 * s, flat: true, life: dur * 0.8, spin: 1 });
      for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.28; K.liftRock(V(c.x + Math.cos(a) * 1.1 * s, 0, c.z + Math.sin(a) * 0.85 * s), { k: 0.22 * s, h: 1.2 * s, life: dur * 0.7, delay: i * 0.06 }); }
      return E.every(0.35, dur * 0.7, () => K.rippleAt(V(c.x, 0, c.z), { s: 1.0 * s, flat: true, life: 0.6 })); },
    blast(at, { s = 1 } = {}) { const g = V(at.x, 0, at.z), c = V(g.x, 0.9, g.z); K.flash(c, 1.2 * s, 0.35, 'mind');
      for (let i = 0; i < 3; i++) K.rippleAt(c, { s: (0.8 + i * 0.4) * s, delay: i * 0.07 }); K.ringsAt(c, { s: 1.2 * s, life: 0.8 }); K.rippleAt(g, { s: 1.6 * s, flat: true, life: 0.7 });
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; const p = V(g.x + Math.cos(a) * 0.7 * s, 0, g.z + Math.sin(a) * 0.55 * s); throwRock(p, p.clone().add(V(Math.cos(a) * 3, 3, Math.sin(a) * 2)), { k: 0.18 * s, h: 0.8, hold: 0.25 }); }
      K.sparkles(c, { n: 14, r: 1.2 * s }); A.scorch(g, 2.2 * s, 2.8); return E.wait(1.2); },
  };
}

const N = {
  claw: ['Vuốt Ý Niệm', 'Psy Claw', 'Lao vào cào 3–4 lưỡi sáng hồng, sao lấp lánh nở ra theo vết.', 'vết cào lưỡi hồng + sao'],
  combo: ['Liên Quyền Ý Niệm', 'Psy Combo', 'Đánh liên hồi, mỗi cú nổ sóng gợn hồng viền xanh lơ.', 'sóng gợn viền xanh lơ mỗi cú'],
  dive: ['Giáng Ý Niệm', 'Mind Drop', 'Bật cao rồi bổ xuống, chữ rune sáng trên đất, đá hồng bị nhấc lên quanh chỗ đè.', 'rune trên đất + đá lơ lửng'],
  glide: ['Lướt Thần Giao', 'Psy Glide', 'Lướt xuyên qua mục tiêu, để lại sợi sáng hồng và sao.', 'sợi sáng hồng + sao lấp lánh'],
  ball: ['Cầu Ý Niệm', 'Psy Orb', 'Một quả cầu hồng tím bay tới, nổ ra sóng gợn đôi, vòng xoay, sao lấp lánh.', 'dải sao xoắn quanh cầu'],
  volley: ['Đạn Ý Niệm Liên Hoàn', 'Psy Volley', 'Phóng liên tiếp 3–6 viên ý niệm, mỗi viên nở sóng gợn nhỏ.', 'viên hồng để vệt sao'],
  rain: ['Mưa Sao Ý Niệm', 'Star Fall', 'Phóng ý niệm lên trời, cầu sáng rơi xuống quanh mục tiêu, đất hiện rune.', 'cầu rơi + rune trên đất'],
  swarm: ['Đom Đóm Ý Niệm', 'Mind Motes', 'Gọi 5–9 đốm hồng lượn quanh người rồi lần lượt bay vào.', 'đốm hồng nhấp nháy + sao'],
  blast: ['Quyền Ý Niệm', 'Psy Punch', 'Áp sát đấm: 3 sóng gợn nối nhau, 6 hòn đá hồng bị nhấc rồi hất văng ra.', '6 đá hồng nhấc rồi văng'],
  sweep: ['Đuôi Ý Niệm Quét', 'Psy Tail', 'Xoay người quét vòng cung hồng, sóng gợn theo vết quét.', 'vòng cung hồng'],
  beam: ['Tia Ý Niệm', 'Psybeam', 'Phóng một luồng ý niệm liên tục, sóng gợn nở dồn dập ở chỗ trúng.', 'luồng sợi hồng + sóng gợn'],
  wall: ['Đá Bay Lan', 'Psy Rock Line', 'Vẫy tay → hàng đá hồng bị nhấc khỏi đất nối nhau tới mục tiêu.', 'hàng đá hồng lơ lửng'],
  comet: ['Thiên Thạch Ý Niệm', 'Psy Comet', 'Bay vút lên, bọc trong cầu ý niệm lao xuống; va chạm nở rune lớn, đá bị nhấc khắp nơi.', 'người bọc cầu hồng + đuôi sao'],
  vortex: ['Lốc Ý Niệm', 'Psy Vortex', 'Nhấc mục tiêu lên trong cột xoáy hồng, sao bay vòng, kết thúc nổ sóng gợn.', 'dải sao xoắn ốc'],
  mega: ['Thiên Nhãn Ý Niệm', 'Mind Cosmos', 'Chạy liền 3 chiêu đã chọn rồi tụ một quả cầu chàm tím khổng lồ trên trời, rơi xuống nổ sóng ý niệm khắp sân.', 'dải màu chàm tím (chỉ Mega)'],
};
export const PSYCHIC = buildTree({ type: 'psychic', prefix: 'ps', art: psychicArt, names: N, tweak: { volley: { params: { s: 0.6 } } } });
