/**
 * 3d-tree-recipe-normal.js — 15 CHIÊU HỆ THƯỜNG (09/12/2026, đợt 5)
 *  Ngôn ngữ hình Thường (3d-tree-normal.js): GỌN, MẠNH, KHÔNG MÀU NGUYÊN TỐ — vệt tốc độ dài, ảnh tàn, vòng chấn động sát đất,
 *  sao vàng bay đuổi, nốt nhạc, tụ sức hút vào tâm, mây nấm; màu kem/trắng; Mega dùng dải 'starG' (vàng sao).
 */
import { THREE } from './3d-core.js';
import { makeArt } from './3d-tree-art.js';
import { buildTree } from './3d-tree-recipe-std.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);

export function normalArt(F) {
  const { E, K } = F;
  const A = makeArt(F, { core: ['star'], coreHeat: [0.95, 1.08], coreSpin: 1.5, bit: ['streak'], bitHeat: 1.0, rise: 0, bitErode: 0.3, bitAlign: true,
    spark: 'glint', streak: 'streak', puff: 'smoke', puffHeat: 0.1, mark: null, ring: 'ring', slash: null, megaPal: 'starG', glowHeat: 0.7 });
  const boom0 = A.boom;
  return { ...A,
    /** nổ Thường: chớp + vòng chấn động sát đất + sỏi văng + bụi + sao */
    boom(at, o = {}) { boom0(at, o); const s = o.s || 1, small = o.kind === 'small'; K.flash(at, { s: (small ? 0.5 : 1.0) * s });
      if (!small) { K.shockRing(at, { s: 0.8 * s, n: 2 }); K.pebbles(at, { n: 6, s }); K.dust(V(at.x, 0.2, at.z), { n: 3, s }); } else K.pebbles(at, { n: 2, s: 0.7 }); },
    /** "lưỡi" của Thường = cú dậm: bụi + sỏi nảy + vòng chấn động nhỏ */
    lick(g, { s = 1 } = {}) { K.dust(V(g.x, 0.15, g.z), { n: 1, s: 0.7 * s, up: 0.6 }); K.pebbles(V(g.x, 0.15, g.z), { n: 2, s: 0.8, speed: 2.4 }); if (Math.random() < 0.4) K.shockRing(g, { s: 0.3 * s, n: 1, life: 0.45 }); },
    ground(c, { r = 1.6, dur = 2.4, s = 1 } = {}) { K.shockRing(c, { s: 0.5 * s * r / 1.6, n: 2 }); K.dust(V(c.x, 0.2, c.z), { n: 4, s, spread: r * 0.4 }); return E.wait(dur * 0.6); },
    crack(c, { s = 1, dur = 2.4 } = {}) { K.shockRing(c, { s: 1.0 * s, n: 3, life: 0.8 }); K.pebbles(V(c.x, 0.3, c.z), { n: 10, speed: 4 * s }); K.dust(V(c.x, 0.3, c.z), { n: 6, s: 1.2 * s, spread: 0.9 });
      return E.every(0.5, dur * 0.6, () => K.shockRing(c, { s: 0.6 * s, n: 1, life: 0.5 })); },
    scorch(g, s = 1) { if (Math.random() < 0.4) K.dust(V(g.x, 0.15, g.z), { n: 1, s: 0.5 * s, up: 0.3 }); },
    blast(at, { s = 1 } = {}) { K.mushroom(V(at.x, 0, at.z), { s }); return E.wait(1.3); },
    /** sao vàng rơi từ trời bay cong rồi trúng */
    drops(center, { n = 10, r = 1.8, H = 4.5, s = 1, span = 1.0 } = {}) { for (let i = 0; i < E.count(n); i++) { const a = R(0, 6.28), rr = r * Math.sqrt(R(0.02, 1)), to = V(center.x + Math.cos(a) * rr, 0.2, center.z + Math.sin(a) * rr);
      K.swiftStar(to.clone().add(V(R(-1.2, 1.2), H, 0)), to, { delay: R(0, span), dur: R(0.45, 0.6), s, curve: V(R(-0.6, 0.6), 0, 0), onHit: (b) => { K.dust(b, { n: 1, s: 0.6 }); K.pebbles(b, { n: 2, s: 0.6 }); } }); }
      return E.wait(span + 0.7); },
    /** luồng sáng a→b (Phá Huỷ Quang): vệt kem dày + chấn động ở chỗ trúng */
    jet(a, b, o = {}) { E.every(0.25, o.dur || 1.2, () => { K.shockRing(V(b.x, 0, b.z), { s: 0.4, n: 1, life: 0.4 }); K.flash(b, { s: 0.5 }); }); return A.jet(a, b, { ...o, spread: (o.spread || 2.2) * 0.4 }); },
    /** tụ sức kiểu Thường: vệt sáng bị hút vào tâm + vòng co lại */
    charge(follow, dur, o = {}) { if (dur > 0) K.charge(follow(), { dur, r: 1.3 * (o.s || 1), s: o.s || 1 }); return A.charge(follow, dur, o); },
    mote(pos, s = 0.5, o = {}) { A.mote(pos, s, o); if (Math.random() < 0.05) K.noteFly((q) => pos.clone().add(V(Math.sin(q * 8) * 0.2, q * 0.8, 0)), { life: 0.8, s: 0.7 }); },
  };
}

const N = {
  claw: ['Cào Nhanh', 'Quick Scratch', 'Lao vào cào 3–4 vết trắng kem gọn sắc, sỏi bụi văng.', 'vết cào trắng kem'],
  combo: ['Liên Hoàn Đấm', 'Double Hit Combo', 'Đấm liên hồi, mỗi cú chớp trắng + sỏi văng, cú cuối vòng chấn động.', 'chớp trắng mỗi cú'],
  dive: ['Đè Thân', 'Body Slam', 'Bật cao rồi đè xuống, vòng chấn động toả sát đất, bụi tung.', 'vòng chấn động sát đất'],
  glide: ['Tốc Hành', 'Quick Attack', 'Lao xuyên qua mục tiêu cực nhanh, để lại vệt tốc độ dài.', 'vệt tốc độ dài'],
  ball: ['Cầu Sao', 'Star Orb', 'Ngôi sao vàng kem xoay bay tới, nổ chớp + vòng chấn động + sỏi văng.', 'dải lấp lánh xoắn quanh sao'],
  volley: ['Sao Bay Liên Hoàn', 'Swift', 'Phóng liên tiếp 3–6 ngôi sao, mỗi sao trúng loé sáng.', 'sao xoay có vệt'],
  rain: ['Mưa Sao Vàng', 'Star Rain', 'Tung sao lên trời, sao vàng bay cong đuổi xuống quanh mục tiêu.', 'sao vàng bay cong'],
  swarm: ['Nốt Nhạc Bay', 'Echo Notes', 'Gọi 5–9 đốm sáng lượn quanh người, có nốt nhạc bay, rồi lần lượt lao vào.', 'đốm sáng + nốt nhạc'],
  blast: ['Đại Bộc Phá', 'Mega Punch', 'Áp sát đấm: nổ mây hình nấm, 3 vòng chấn động, sỏi văng tung.', 'mây nấm + 3 vòng chấn động'],
  sweep: ['Quét Đuôi', 'Tail Sweep', 'Xoay người quét vòng cung trắng kem, bụi hất theo.', 'vòng cung trắng kem'],
  beam: ['Phá Huỷ Quang', 'Hyper Beam', 'Tụ sức rồi bắn luồng sáng kem liên tục, chấn động dồn dập ở chỗ trúng.', 'luồng sáng + chấn động'],
  wall: ['Sóng Chấn Động', 'Shock Wave Line', 'Dậm đất → hàng cú dậm bụi sỏi nối nhau trên mặt đất tới mục tiêu.', 'hàng bụi sỏi nảy'],
  comet: ['Liều Mạng Lao', 'Giga Impact', 'Bay vút lên, bọc trong ngôi sao lao xuống; va chạm chấn động lớn, bụi mù cả sân.', 'người bọc sao + vệt tốc độ'],
  vortex: ['Lốc Tốc Độ', 'Rapid Spin', 'Cột lốc vệt tốc độ xoáy quanh mục tiêu, sao bay vòng, kết thúc nổ chấn động.', 'dải vệt tốc độ xoắn ốc'],
  mega: ['Thiên Tinh Bộc Phá', 'Star Burst', 'Chạy liền 3 chiêu đã chọn rồi tụ một ngôi sao vàng khổng lồ, rơi xuống nổ chấn động khắp sân.', 'dải vàng sao (chỉ Mega)'],
};
export const NORMAL = buildTree({ type: 'normal', prefix: 'n', art: normalArt, names: N, tweak: { volley: { params: { s: 0.6 } } } });
