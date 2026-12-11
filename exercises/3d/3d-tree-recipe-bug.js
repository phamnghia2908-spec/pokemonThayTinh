/**
 * 3d-tree-recipe-bug.js — 15 CHIÊU HỆ BỌ (09/12/2026, đợt 5)
 *  Ngôn ngữ hình Bọ (3d-tree-bug.js): SỐNG THÀNH BẦY — bọ vỗ cánh rất nhanh, bầy lượn như đám mây sống, sợi tơ căng,
 *  mạng nhện, vỏ giáp nâu văng, kim châm, kéo chữ X, phấn cánh vàng chanh; Mega dùng dải 'lime'.
 */
import { THREE } from './3d-core.js';
import { makeArt } from './3d-tree-art.js';
import { buildTree } from './3d-tree-recipe-std.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);

export function bugArt(F) {
  const { E, K } = F;
  const A = makeArt(F, { core: ['cocoon'], coreHeat: [0.85, 1.0], coreSpin: 0.6, bit: ['chitin'], bitHeat: 0.9, rise: -0.5, bitErode: 0.2, bitAlign: false,
    spark: 'glint', streak: 'spark', puff: 'smoke', puffHeat: 0.3, mark: null, ring: null, slash: 'scissor', megaPal: 'lime', glowHeat: 0.66 });
  const boom0 = A.boom;
  const burstBugs = (at, n, s, life = 1.0) => { for (let i = 0; i < E.count(n); i++) { const d = V(R(-1, 1), R(0, 1), R(-0.6, 0.6)).normalize().multiplyScalar(R(1.2, 2.2) * s), p0 = at.clone();
    K.bug((q) => p0.clone().addScaledVector(d, q * life * 1.2).add(V(Math.sin(q * 20 + i) * 0.15, q * 0.6, 0)), { s: 0.45 * s, life }); } };
  return { ...A,
    /** nổ Bọ: vỏ giáp văng + phấn cánh + vài con bọ bay tung ra */
    boom(at, o = {}) { boom0(at, o); const s = o.s || 1, small = o.kind === 'small'; K.chitinBurst(at, { n: small ? 3 : 7, s }); K.wingDust(at, { n: small ? 3 : 8, r: 0.5 * s });
      if (!small) { burstBugs(at, 4, s); K.webAt(V(at.x, 0, at.z), { s: 0.7 * s, life: 2 }); } },
    claws(at, { s = 1, n = 3, tilt = -0.55 } = {}) { const k = Math.max(1, n - 1); for (let i = 0; i < k; i++) K.scissorX(at.clone().addScaledVector(E.camR, (i - (k - 1) / 2) * 0.5 * s), { s: 0.8 * s, delay: i * 0.1, rot: tilt * 0.3 }); return E.wait(0.7); },
    /** "lưỡi" của Bọ = sừng/kim nhọn đâm lên từ đất + phấn */
    lick(g, { s = 1 } = {}) { const h = R(0.7, 1.0) * s; K.body(V(g.x, 0, g.z), { cell: 'horn', size: [0.4 * s, h], life: R(0.7, 0.9), erode: 0.3, heat: 0.85, heat2: 1.0, pal: 'chitin', pal2: 'lime',
      fn: (p, dt, q) => { const k = Math.min(1, q / 0.15), k2 = q > 0.75 ? (q - 0.75) / 0.25 : 0; p.pos.y = h * 0.45 * (1 - (1 - k) ** 3) * (1 - k2); } }); if (Math.random() < 0.4) K.wingDust(V(g.x, 0.3, g.z), { n: 2, r: 0.2 }); },
    /** đốm của Bọ = con bọ thật vỗ cánh (không phải đốm sáng) */
    mote(pos, s = 0.5) { const p = pos.clone(); K.body(p, { group: 'insect', size: [0.9 * s * (0.45 + 0.55 * Math.abs(Math.sin(E.time * 38))), 0.9 * s], life: 0.06, erode: 0, heat: 0.75, heat2: 0.95 }); A.glow(p, 1.4 * s, 0.06, { pal: 'lime', dens: 0.4 }); if (Math.random() < 0.1) K.wingDust(p, { n: 1, r: 0.1 }); },
    /** dòng tơ + kim châm a→b */
    jet(a, b, { dur = 1.2, s = 1 } = {}) { K.threadLine(a, b, { dur: 0.25, life: dur + 0.4, w: 0.14 * s }); return E.every(0.09, dur, () => K.needle(a.clone().add(V(R(-0.2, 0.2), R(-0.2, 0.2), 0)), b.clone().add(V(R(-0.3, 0.3), R(-0.3, 0.3), 0)), { dur: 0.3, s, arc: R(0.2, 0.6) })); },
    ground(c, { r = 1.6, dur = 2.4, s = 1 } = {}) { K.webAt(c, { s: 0.9 * s * r / 1.6, life: dur }); K.fireflies(V(c.x, 0.4, c.z), { n: 4, r: r * 0.5, life: Math.min(2, dur) }); return E.wait(dur); },
    crack(c, { s = 1, dur = 2.4 } = {}) { K.webAt(c, { s: 1.6 * s, life: dur }); K.swarm(() => V(c.x, 1.0, c.z), { n: 12, life: dur * 0.8, spread: 0.9 * s, s: 0.7 }); K.pollen(V(c.x, 0.5, c.z), { n: 3, s }); return E.wait(dur * 0.8); },
    scorch(g, s = 1, life = 2) { K.webAt(g, { s: 0.4 * s, life }); },
    blast(at, { s = 1 } = {}) { const g = V(at.x, 0, at.z), c = V(g.x, 0.9, g.z); K.scissorX(c, { s: 1.4 * s }); K.chitinBurst(c, { n: 12, s, speed: 4 }); burstBugs(c, 10, 1.2 * s, 1.2);
      K.wingDust(c, { n: 14, r: 0.9 }); K.webAt(g, { s: 1.5 * s, life: 2.6 }); return E.wait(1.2); },
    /** mưa kim châm từ trời */
    drops(center, { n = 10, r = 1.8, H = 4.5, s = 1, span = 1.0 } = {}) { for (let i = 0; i < E.count(n); i++) { const a = R(0, 6.28), rr = r * Math.sqrt(R(0.02, 1)), to = V(center.x + Math.cos(a) * rr, 0.1, center.z + Math.sin(a) * rr);
      K.needle(to.clone().add(V(R(-0.8, 0.8), H, 0)), to, { delay: R(0, span), dur: 0.4, s: 1.2 * s, arc: 0.2 }); E.wait(R(0, span) + 0.4).then(() => K.wingDust(to, { n: 2, r: 0.2 })); } return E.wait(span + 0.6); },
    /** Mega: kén khổng lồ + bầy bọ dày đặc bay vòng */
    sun(at, o = {}) { const dur = o.dur || 2, s = o.s || 1; K.swarm(() => at.clone(), { n: 22, life: dur, spread: 1.6 * s, s: 0.8, speed: 1.2 }); return A.sun(at, o); },
  };
}

const N = {
  claw: ['Kéo Chữ X', 'X-Scissor', 'Lao vào cắt 2–3 nhát kéo chữ X sáng bạc xanh, phấn cánh văng ra.', 'kéo chữ X bạc xanh'],
  combo: ['Liên Hoàn Giáp', 'Fury Cutter', 'Đánh liên hồi, mỗi cú văng mảnh vỏ giáp nâu, cú cuối bọ bay tung.', 'vỏ giáp văng mỗi cú'],
  dive: ['Bổ Nhào Bọ Hung', 'Beetle Dive', 'Bay cao rồi bổ xuống, mạng nhện giăng trên đất, đom đóm bay lên.', 'mạng nhện + đom đóm'],
  glide: ['Lướt Cánh Bọ', 'Bug Glide', 'Vỗ cánh lướt xuyên qua mục tiêu, để lại phấn cánh vàng chanh.', 'vệt phấn cánh'],
  ball: ['Cầu Kén', 'Cocoon Orb', 'Một cái kén xoay bay tới, vỡ ra bọ bay tung, vỏ giáp văng, mạng nhện.', 'dải phấn xoắn quanh kén'],
  volley: ['Kim Châm Liên Hoàn', 'Pin Missile', 'Phóng liên tiếp 3–6 kim châm, mỗi kim cắm vào loé sáng.', 'kim châm bay cong'],
  rain: ['Mưa Kim Châm', 'Needle Rain', 'Phóng lên trời, kim châm cắm xuống quanh mục tiêu, phấn cánh toé.', 'kim cắm từ trời'],
  swarm: ['Bầy Bọ', 'Bug Swarm', 'Gọi 5–9 con bọ vỗ cánh bay quanh người rồi lần lượt lao vào.', 'bọ thật vỗ cánh rất nhanh'],
  blast: ['Sừng Bọ Hung', 'Megahorn Punch', 'Áp sát: kéo chữ X lớn, vỏ giáp văng 12 mảnh, bầy bọ bung ra, mạng nhện giăng.', 'kéo X lớn + bầy bọ bung'],
  sweep: ['Đuôi Bọ Quét', 'Bug Tail', 'Xoay người quét vòng cung xanh chanh, phấn cánh rơi theo vết quét.', 'vòng cung phấn cánh'],
  beam: ['Tơ Kim', 'Silk Needles', 'Bắn sợi tơ căng tới mục tiêu rồi kim châm bay dọc theo liên tục.', 'sợi tơ căng + kim bay'],
  wall: ['Sừng Mọc Lan', 'Horn Line', 'Chạm đất → hàng sừng nhọn đâm lên nối nhau tới mục tiêu.', 'hàng sừng đâm lên'],
  comet: ['Thiên Bọ Giáng', 'Bug Comet', 'Bay vút lên, bọc trong kén lao xuống; va chạm mạng nhện lớn, bầy bọ vây quanh.', 'người bọc kén + đuôi phấn'],
  vortex: ['Lốc Bọ', 'Bug Tornado', 'Cột lốc bầy bọ xoáy cuốn mục tiêu, phấn cánh bay vòng, kết thúc bung tung.', 'dải vỏ giáp xoắn ốc'],
  mega: ['Vạn Trùng Vây Hãm', 'Swarm King', 'Chạy liền 3 chiêu đã chọn rồi gọi một cái kén khổng lồ có bầy bọ dày đặc bay vòng, rơi xuống phủ cả sân.', 'kén khổng lồ + bầy bọ (chỉ Mega)'],
};
export const BUG = buildTree({ type: 'bug', prefix: 'b', art: bugArt, names: N, tweak: { volley: { params: { s: 0.6 } } } });
