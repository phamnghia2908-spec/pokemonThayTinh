/**
 * 3d-tree-recipe-fairy.js — 15 CHIÊU HỆ TIÊN (09/12/2026, đợt 5)
 *  Ngôn ngữ hình Tiên (3d-tree-fairy.js): DỊU DÀNG, LẤP LÁNH — bụi tiên 4 cánh nhấp nháy rơi chậm, trái tim bay nảy nhún,
 *  bướm vỗ cánh chậm, ruy băng, sương hồng, cầu vồng 7 dải quét, trăng; Mega dùng dải 'rainbow' (cầu vồng).
 */
import { THREE } from './3d-core.js';
import { makeArt } from './3d-tree-art.js';
import { buildTree } from './3d-tree-recipe-std.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);

export function fairyArt(F) {
  const { E, K } = F;
  const A = makeArt(F, { core: ['heart'], coreHeat: [0.9, 1.0], coreSpin: 0.15, bit: ['twinkle'], bitHeat: 1.0, rise: -0.2, bitErode: 0.3, bitAlign: false,
    spark: 'twinkle', streak: 'spark', puff: 'mist', puffHeat: 0.5, mark: null, ring: 'ring', slash: 'ribbon', megaPal: 'rainbow', glowHeat: 0.66 });
  const boom0 = A.boom, mote0 = A.mote;
  const flutter = (at, n, s, life = 1.4) => { for (let i = 0; i < E.count(n); i++) { const a = R(0, 6.28), p0 = at.clone(), d = V(Math.cos(a), R(0.4, 1), Math.sin(a) * 0.5);
    K.butterfly((q) => p0.clone().addScaledVector(d, q * 1.6 * s).add(V(0, Math.sin(q * 9 + i) * 0.15, 0)), { s: 0.55 * s, life, pal2: Math.random() < 0.5 ? 'moon' : 'pink' }); } };
  return { ...A,
    /** nổ Tiên: bụi tiên + tim bay + sao + sương hồng (mềm, không nổ gắt) */
    boom(at, o = {}) { boom0(at, { ...o, kind: o.kind === 'round' ? 'small' : o.kind }); const s = o.s || 1, small = o.kind === 'small';
      K.glitter(at, { n: small ? 5 : 14, r: 0.5 * s }); K.stars(at, { n: small ? 2 : 5, r: 0.6 * s });
      if (!small) { for (let i = 0; i < 3; i++) K.heart(at.clone().add(V(R(-0.4, 0.4), 0, 0)), { s: R(0.6, 0.9) * s, vel: V(R(-0.5, 0.5), R(0.8, 1.4), 0), delay: i * 0.08 }); K.mist(at, { n: 2, s }); flutter(at, 2, s); } },
    /** "lưỡi" của Tiên = trái tim / bướm bay lên từ đất + bụi tiên */
    lick(g, { s = 1 } = {}) { if (Math.random() < 0.6) K.heart(V(g.x, 0.3 * s, g.z), { s: 0.6 * s, life: R(0.9, 1.2), vel: V(R(-0.2, 0.2), R(0.8, 1.2), 0) }); else flutter(V(g.x, 0.3, g.z), 1, s, 1.1); K.glitter(V(g.x, 0.3, g.z), { n: 2, r: 0.2 }); },
    mote(pos, s = 0.5, o = {}) { mote0(pos, s, o); if (Math.random() < 0.25) K.glitter(pos, { n: 1, r: 0.05, s: 0.8 }); },
    /** dòng bụi tiên a→b: đầu đũa sáng vẽ đường lấp lánh, tim nảy ở chỗ trúng */
    jet(a, b, o = {}) { const dur = o.dur || 1.2; E.every(0.2, dur, () => { K.heart(b.clone(), { s: 0.5, vel: V(R(-0.6, 0.6), R(0.8, 1.2), 0), life: 0.9 }); K.stars(b, { n: 1, r: 0.4 }); }); return A.jet(a, b, { ...o, spread: (o.spread || 2.2) * 0.6 }); },
    ground(c, { r = 1.6, dur = 2.4, s = 1 } = {}) { K.mist(V(c.x, 0.2, c.z), { n: 3, s, spread: r * 0.4 }); A.glowGround(c, { s: 0.6 * s * r / 1.6, life: dur * 0.6 });
      return E.every(0.18, dur * 0.7, () => K.glitter(V(c.x + R(-r, r) * 0.5, 0.8, c.z), { n: 2, r: 0.3, fall: 0.3 })); },
    crack(c, { s = 1, dur = 2.4 } = {}) { K.rainbow(V(c.x, 0.1, c.z), { s: 1.2 * s, life: dur * 0.8 }); flutter(V(c.x, 0.5, c.z), 4, s, 1.8); K.mist(V(c.x, 0.3, c.z), { n: 4, s });
      return E.every(0.15, dur * 0.7, () => K.glitter(V(c.x + R(-1.2, 1.2) * s, R(0.5, 1.8), c.z), { n: 2, r: 0.2 })); },
    scorch(g, s = 1) { K.glitter(V(g.x, 0.3, g.z), { n: 1, r: 0.2, s: 0.8 }); },
    blast(at, { s = 1 } = {}) { const g = V(at.x, 0, at.z), c = V(g.x, 0.9, g.z); K.flash(c, { s: 1.4 * s }); K.rainbow(V(g.x, 0.2, g.z), { s: 1.3 * s, life: 1.6 });
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; K.heart(c.clone(), { s: 0.8 * s, vel: V(Math.cos(a) * 2, Math.sin(a) * 1.4 + 0.6, 0), life: 1.1 }); }
      flutter(c, 5, 1.2 * s); K.stars(c, { n: 8, r: 1.0 * s }); K.glitter(c, { n: 20, r: 1.0 }); return E.wait(1.2); },
    /** Mega: trăng tiên + bướm bay vòng + cầu vồng */
    sun(at, o = {}) { const s = o.s || 1, dur = o.dur || 2;
      for (let i = 0; i < E.count(6); i++) { const a0 = (i / 6) * 6.28; K.butterfly((q) => V(at.x + Math.cos(a0 + q * 6) * 1.8 * s, at.y + Math.sin(a0 + q * 9) * 0.4, at.z + Math.sin(a0 + q * 6) * 0.9 * s), { s: 0.8 * s, life: dur, pal2: 'moon' }); }
      return A.sun(at, o); },
  };
}

const N = {
  claw: ['Vuốt Tiên', 'Fairy Claw', 'Lao vào cào 3–4 dải ruy băng hồng, bụi tiên lấp lánh rơi chậm.', 'ruy băng hồng + bụi tiên'],
  combo: ['Liên Quyền Tiên', 'Fairy Combo', 'Đánh liên hồi, mỗi cú bung sao và bụi tiên, cú cuối tim bay lên.', 'sao lấp lánh mỗi cú'],
  dive: ['Giáng Tiên', 'Fairy Drop', 'Bay cao rồi đáp xuống nhẹ nhàng, sương hồng lan, bụi tiên rơi như tuyết.', 'sương hồng + bụi rơi'],
  glide: ['Lướt Ruy Băng', 'Ribbon Glide', 'Lướt xuyên qua mục tiêu, để lại vệt bụi tiên lấp lánh.', 'vệt bụi tiên'],
  ball: ['Cầu Trái Tim', 'Heart Orb', 'Quả tim hồng sáng bay tới, nổ ra tim nhỏ, bướm, sao và sương.', 'dải sao xoắn quanh trái tim'],
  volley: ['Tim Liên Hoàn', 'Heart Volley', 'Phóng liên tiếp 3–6 trái tim nhỏ, mỗi tim trúng bụp thành lấp lánh.', 'tim nhỏ nảy nhún'],
  rain: ['Mưa Sao Tiên', 'Fairy Star Rain', 'Tung bụi tiên lên trời, sao hồng rơi xuống quanh mục tiêu.', 'sao rơi + lấp lánh'],
  swarm: ['Bụi Tiên Bay', 'Fairy Dust Swarm', 'Gọi 5–9 đốm tiên lượn quanh người rồi lần lượt bay vào.', 'đốm hồng rắc bụi tiên'],
  blast: ['Quyền Cầu Vồng', 'Rainbow Punch', 'Áp sát: cầu vồng 7 dải quét qua, 6 trái tim bung, bướm bay tung.', 'cầu vồng 7 dải'],
  sweep: ['Đuôi Tiên Quét', 'Fairy Tail', 'Xoay người quét vòng cung ruy băng, bụi tiên rơi theo vết quét.', 'vòng cung ruy băng'],
  beam: ['Tia Ánh Trăng', 'Dazzling Gleam', 'Phóng luồng bụi tiên lấp lánh liên tục, tim nảy ra ở chỗ trúng.', 'luồng lấp lánh + tim'],
  wall: ['Tim Bay Lan', 'Heart Line', 'Chạm đất → hàng trái tim và bướm bay lên nối nhau tới mục tiêu.', 'hàng tim bay lên'],
  comet: ['Sao Băng Tiên', 'Fairy Comet', 'Bay vút lên, bọc trong tim sáng lao xuống; va chạm cầu vồng, bướm bay khắp nơi.', 'người bọc tim + đuôi bụi tiên'],
  vortex: ['Lốc Hoa Tiên', 'Fairy Whirl', 'Cột lốc bụi tiên xoáy quanh mục tiêu, bướm bay vòng, kết thúc bung tim.', 'dải lấp lánh xoắn ốc'],
  mega: ['Nguyệt Quang Cầu Vồng', 'Moonbow', 'Chạy liền 3 chiêu đã chọn rồi tụ một trái tim cầu vồng khổng lồ có bướm bay vòng, rơi xuống phủ sân cầu vồng.', 'dải cầu vồng + bướm (chỉ Mega)'],
};
export const FAIRY = buildTree({ type: 'fairy', prefix: 'fa', art: fairyArt, names: N, tweak: { volley: { params: { s: 0.6 } } } });
