/**
 * 3d-tree-recipe-electric.js — 15 CHIÊU HỆ ĐIỆN (09/12/2026, đợt 1)
 *  Ngôn ngữ hình Điện (3d-tree-electric.js): GẤP KHÚC, nhấp nháy đổi hình liên tục, hạt điện nhảy cóc, tia lửa điện nảy trên đất,
 *  dấu trên đất = vết cháy hình cành cây (lichtenberg); Mega dùng dải 'storm'.
 */
import { THREE } from './3d-core.js';
import { makeArt } from './3d-tree-art.js';
import { buildTree } from './3d-tree-recipe-std.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);

export function elecArt(F) {
  const { E, K } = F;
  // 09/12 (hoàn thiện): trên nền sáng, điện chỉ có lớp cộng sáng → cháy trắng, nhạt. Thêm LỚP THÂN vàng hổ phách (trộn thường) dưới mỗi tia sét,
  // bật 2 lớp cho cầu/mảnh, hạ độ sáng quầng → tia sét có màu vàng rõ, lõi trắng mảnh ở giữa.
  const A = makeArt(F, { core: ['orb'], coreHeat: [0.82, 1.0], coreSpin: 2, bit: ['zap'], bitHeat: 1.1, rise: 0.2, bitErode: 0, dual: true,
    spark: 'spark', streak: 'streak', puff: 'puff', puffHeat: 0, mark: null, ring: 'ring', slash: 'zslash', megaPal: 'storm', glowHeat: 0.7 });
  const bolt = (a, b, o = {}) => { const d = b.clone().sub(a), L = d.length(), w = (o.w ?? 0.9) * 1.5;
    E.spawn({ layer: 'deep', cell: o.cell || 'bolt', pal: o.pal, pos: a.clone().add(b).multiplyScalar(0.5), vel: d.normalize().multiplyScalar(0.12), align: true, rot: Math.random() < 0.5 ? 0 : Math.PI,
      size: [w * (Math.random() < 0.5 ? 1 : -1), L * 1.04], life: o.life ?? R(0.06, 0.12), heat: 0.92, dens: 0.95, erode: 0, delay: o.delay || 0 });
    return K.bolt(a, b, { ...o, heat: o.heat ?? 1.12 }); };
  const crackle = (a, b, { dur = 0.6, w = 0.9, rate = 0.06, n = 1, pal, light = 6 } = {}) => E.every(rate, dur, () => {
    const P = typeof a === 'function' ? a() : a, Q = typeof b === 'function' ? b() : b; for (let i = 0; i < n; i++) bolt(P, Q, { w: w * R(0.8, 1.2), life: rate * R(0.9, 1.6), pal });
    E.light(P.clone().lerp(Q, 0.5), light * 0.5 * R(0.6, 1.2), 0.03); });
  const boom0 = A.boom, trail0 = A.trail, ball0 = A.ball;
  return { ...A,
    /** cầu điện: thêm cung điện nhỏ bò quanh mặt cầu */
    ball(path, o = {}) { const s = o.s || 1; const p = ball0(path, o); let last = path(0).clone(); E.every(0.03, o.dur || 0.45, (u) => { const c = path(u), d = V(R(-1, 1), R(-1, 1), R(-1, 1)).normalize(); bolt(c.clone().addScaledVector(d, 0.45 * s), c.clone().addScaledVector(d.negate(), 0.45 * s), { w: 0.55 * s });
      if (c.distanceTo(last) > 0.25) { bolt(last, c, { w: 0.7 * s, life: 0.09 }); last = c.clone(); } }); return p; },
    boom(at, o = {}) { boom0(at, o); const s = o.s || 1; for (let i = 0; i < (o.kind === 'small' ? 2 : 5); i++) { const d = V(R(-1, 1), R(-0.3, 1), R(-1, 1)).normalize(); bolt(at, at.clone().addScaledVector(d, R(0.8, 1.5) * s), { w: 0.7 * s, life: R(0.08, 0.14), delay: i * 0.03 }); } K.zaps(at, { n: o.kind === 'small' ? 2 : 5, r: 0.5 * s, s }); K.sparks(at, { n: o.kind === 'small' ? 4 : 10, s: Math.max(0.6, s) }); if (o.kind !== 'small') K.groundRing(V(at.x, 0, at.z), s); },
    /** "lưỡi" của Điện = tia điện ngắn phóng từ đất lên */
    lick(g, { s = 1 } = {}) { bolt(V(g.x, 0.02, g.z), V(g.x + R(-0.25, 0.25), R(0.7, 1.2) * s, g.z + R(-0.2, 0.2)), { w: 0.55 * s }); if (Math.random() < 0.3) K.zaps(V(g.x, 0.3, g.z), { n: 1, r: 0.2, s: 0.6 }); },
    trail(path, o = {}) { const p = trail0(path, o), dur = o.dur || 1; let u0 = 0; E.every(0.045, dur, () => { const t = E.time; void t; u0 = Math.min(1, u0 + 0.045 / dur); bolt(path(Math.max(0, u0 - 0.18)), path(u0), { w: 0.7 * (o.s || 1) }); }); return p; },
    jet(a, b, { dur = 1.2, s = 1 } = {}) { E.every(0.12, dur, () => K.sparks(b, { n: 3, s: 0.8 })); E.every(0.2, dur, () => K.zaps(b, { n: 2, r: 0.4 })); return crackle(a, b, { dur, w: 1.3 * s, rate: 0.05, n: 2, light: 10 }); },
    ground(c, { r = 1.6, n = 9, dur = 2.4, s = 1 } = {}) { K.lichMark(c, { s: 0.5 + r * 0.35, life: dur }); K.hoppers(V(c.x, 0.4, c.z), { n: Math.min(10, n + 2), r: r * 0.8, life: dur * 0.8 }); return E.wait(dur); },
    crack(c, { s = 1, dur = 2.4 } = {}) { K.lichMark(c, { s: 1.4 * s, life: dur }); K.groundRing(c, 1.3 * s, 0.6); K.hoppers(V(c.x, 0.4, c.z), { n: 10, r: 1.3 * s, life: dur }); return E.every(0.18, dur * 0.8, () => { const a = R(0, 6.28); bolt(V(c.x, 0.05, c.z), V(c.x + Math.cos(a) * 1.4 * s, 0.05, c.z + Math.sin(a) * 1.4 * s), { w: 0.5 }); }); },
    scorch(g, s = 1, life = 2.5) { K.lichMark(g, { s: 0.55 * s, life }); },
    /** "mưa" của Điện = sét đánh từ mây xuống */
    drops(c, { n = 10, r = 1.8, s = 1, span = 1.0 } = {}) { const all = []; K.cloud(V(c.x, 4.6, c.z), { n: 4, s: 1.2 });
      for (let i = 0; i < E.count(Math.ceil(n * 0.6)); i++) { const a = R(0, 6.28), rr = r * Math.sqrt(R(0.02, 1)), g = V(c.x + Math.cos(a) * rr, 0, c.z + Math.sin(a) * rr);
        all.push(E.wait(R(0, span) + 0.5).then(() => { crackle(V(g.x + R(-0.4, 0.4), 4.6, g.z), g, { dur: 0.12, w: 1.4 * s, rate: 0.04, light: 14 }); K.flash(V(g.x, 0.3, g.z), 0.6 * s, 0.15); K.groundRing(g, 0.7 * s); K.sparks(g, { n: 5, s: 0.7 }); K.lichMark(g, { s: 0.5 * s, life: 1.2 }); })); }
      return Promise.all(all); },
    blast(at, { s = 1 } = {}) { const g = V(at.x, 0, at.z); A.blast(at, { s: s * 0.8 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; bolt(V(g.x, 0.6 * s, g.z), V(g.x + Math.cos(a) * 1.8 * s, 0.05, g.z + Math.sin(a) * 1.4 * s), { w: 0.9 * s, life: 0.15, delay: i * 0.02 }); } K.lichMark(g, { s: 1.4 * s, life: 2.4 }); K.groundRing(g, 1.6 * s); return E.wait(1.2); },
  };
}

const N = {
  claw: ['Vuốt Sét', 'Thunder Claw', 'Lao vào chớp nhoáng, cào 3–4 vết điện gấp khúc, tia lửa điện văng nảy trên đất.', 'vết cào hình tia sét zic zắc'],
  combo: ['Liên Quyền Điện', 'Thunder Combo', 'Đấm liên hồi cực nhanh, mỗi cú nổ chớp điện + cung điện bò quanh nắm đấm.', 'chớp sáng chói mỗi cú'],
  dive: ['Giáng Lôi', 'Thunder Dive', 'Bật cao rồi bổ xuống như sét đánh, mặt đất hằn vết cháy hình cành cây.', 'vết cháy lichtenberg toả trên đất'],
  glide: ['Lướt Chớp', 'Flash Glide', 'Hoá thành tia chớp lướt xuyên qua mục tiêu, tia sét gấp khúc nối theo đường lướt.', 'tia sét nhấp nháy dọc đường lướt'],
  ball: ['Cầu Điện', 'Shock Orb', 'Quả cầu plasma có sợi điện cuộn bên trong bay tới, nổ chớp + tia điện nảy trên đất.', 'cung điện nhỏ bò quanh mặt cầu'],
  volley: ['Đạn Điện Liên Hoàn', 'Spark Volley', 'Bắn liên tiếp 3–6 viên điện, mỗi viên chích lách tách.', 'viên điện kèm tia nhảy'],
  rain: ['Mưa Sét', 'Lightning Rain', 'Phóng điện lên trời gọi mây, sét đánh xuống quanh mục tiêu từng đạo.', 'mây đen + sét đánh thẳng xuống'],
  swarm: ['Đom Đóm Điện', 'Static Swarm', 'Gọi 5–9 hạt điện nhảy cóc quanh người rồi lần lượt phóng vào mục tiêu.', 'hạt điện nhấp nháy nhảy cóc'],
  blast: ['Lôi Quyền', 'Thunder Punch', 'Áp sát đấm: nổ điện, 6 đạo sét toả ra mặt đất thành hình sao.', 'sét toả hình sao trên đất'],
  sweep: ['Đuôi Sét Quét', 'Volt Tail', 'Xoay người quét đuôi, vệt sét gấp khúc chạy theo vòng cung.', 'vòng cung tia sét'],
  beam: ['Tia Điện', 'Thunderbolt', 'Phóng một luồng sét liên tục đổi hình gấp khúc từ miệng tới mục tiêu.', 'luồng sét nhấp nháy 2 đạo'],
  wall: ['Sóng Điện Lan', 'Ground Current', 'Dậm đất → dòng điện chạy dọc mặt đất thành hàng tia phóng lên, tới chân địch thì bùng.', 'hàng tia điện phóng từ đất'],
  comet: ['Sấm Sét Giáng Thế', 'Bolt Comet', 'Bay vút lên rồi hoá thành khối sét lao xuống, đất bị cháy vết lichtenberg lớn.', 'người bọc cầu điện + đuôi tia sét'],
  vortex: ['Lốc Sét', 'Storm Vortex', 'Cột lốc điện xoáy cuốn mục tiêu, hạt điện bay vòng, kết thúc sét đánh.', 'dải hạt điện xoắn ốc nhấp nháy'],
  mega: ['Thiên Lôi Vạn Quân', 'Heaven\'s Thunder', 'Chạy liền 3 chiêu đã chọn rồi tụ quả cầu bão điện khổng lồ, rơi xuống nổ sét khắp sân.', 'dải màu bão tím–trắng (chỉ Mega)'],
};
export const ELECTRIC = buildTree({ type: 'electric', prefix: 'e', art: elecArt, names: N, tweak: {
  glide: { params: { dur: 0.9 } },
  volley: { params: { s: 0.5, gap: 0.1 } },
} });
