/**
 * 3d-tree-recipe-ghost.js — 15 CHIÊU HỆ MA (09/12/2026, đợt 4)
 *  Ngôn ngữ hình Ma (3d-tree-ghost.js): TRÔI, LƯỢN, CHẬP CHỜN ẩn hiện — hồn ma nhỏ có mắt miệng, lửa ma xanh lục lạnh,
 *  khói tím sẫm bốc chậm, bàn tay ma trồi khỏi đất nắm lại, ấn chú xoay dưới đất; Mega dùng dải 'wisp' (lục ma trơi).
 */
import { THREE } from './3d-core.js';
import { makeArt } from './3d-tree-art.js';
import { buildTree } from './3d-tree-recipe-std.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);

export function ghostArt(F) {
  const { E, K } = F;
  const A = makeArt(F, { core: ['sorb'], coreHeat: [0.95, 1.1], coreSpin: 1.2, bit: ['wispf'], bitHeat: 1.0, rise: 0.5, bitErode: 0.6, bitAlign: true,
    spark: 'glint', streak: 'spark', puff: 'smoke', puffHeat: 0.5, mark: 'sigil', markLayer: 'glow', markHeat: 0.6, ring: null, slash: null, megaPal: 'wisp', glowHeat: 0.55 });
  const boom0 = A.boom, jet0 = A.jet;
  return { ...A,
    /** nổ Ma: hồn ma bung ra bay lượn + khói tím + lấp lánh (hồn lìa) */
    boom(at, o = {}) { boom0(at, o); const s = o.s || 1, small = o.kind === 'small';
      K.souls(at, { n: small ? 1 : 4, s: 0.7 * s, spread: 0.5 * s, vel: o.kind === 'cone' && o.dir ? o.dir.clone().multiplyScalar(1.2).add(V(0, 0.5, 0)) : null }); K.sparkles(at, { n: small ? 2 : 5, r: 0.6 * s });
      if (!small) { K.smoke(at, { n: 3, s }); K.ghostFire(V(at.x, 0.35, at.z), { s: 0.6 * s, life: 1.2, n: 1 }); } },
    /** "lưỡi" của Ma = bàn tay ma trồi khỏi đất rồi nắm lại */
    lick(g, { s = 1 } = {}) { K.handUp(V(g.x + R(-0.08, 0.08), 0, g.z), { s: 0.85 * s, life: R(0.9, 1.2), lean: R(-0.3, 0.3) }); },
    jet(a, b, o = {}) { E.every(0.2, o.dur || 1.2, () => K.souls(b, { n: 1, s: 0.6, spread: 0.3 })); return jet0(a, b, o); },
    ground(c, { r = 1.6, n = 9, dur = 2.4, s = 1 } = {}) { K.sigilAt(c, { s: 1.4 * s * r / 1.6, life: dur, spin: 0.5 });
      for (let i = 0; i < Math.min(3, n); i++) { const a = R(0, 6.28), rr = r * R(0.3, 0.9), g = V(c.x + Math.cos(a) * rr, 0, c.z + Math.sin(a) * rr * 0.7);
        if (i % 2) K.ghostFire(V(g.x, 0.3, g.z), { s: 0.6 * s, life: dur * 0.7, n: 1, delay: R(0, 0.3) }); else K.handUp(g, { s: 0.8 * s, delay: R(0, 0.4) }); }
      return E.wait(dur); },
    crack(c, { s = 1, dur = 2.4 } = {}) { K.sigilAt(c, { s: 2.6 * s, life: dur, spin: 0.5 });
      for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + i * 2 * Math.PI / 5; K.ghostFire(V(c.x + Math.cos(a) * 1.0 * s, 0.25, c.z + Math.sin(a) * 0.65 * s), { s: 0.55 * s, life: dur * 0.85, delay: 0.2 + i * 0.08, n: 1 }); }
      return E.every(0.35, dur * 0.7, () => K.handUp(V(c.x + R(-0.9, 0.9) * s, 0, c.z + R(-0.5, 0.5) * s), { s: 0.8 * s, lean: R(-0.3, 0.3) })); },
    scorch(g, s = 1, life = 2) { if (Math.random() < 0.5) K.ghostFire(V(g.x, 0.25, g.z), { s: 0.4 * s, life: Math.min(1.6, life), n: 1 }); else K.smoke(g, { n: 1, s: 0.6 * s, up: 0.3 }); },
    blast(at, { s = 1 } = {}) { const g = V(at.x, 0, at.z); A.flash(V(g.x, 0.9, g.z), 1.1 * s, 0.35);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; K.handUp(V(g.x + Math.cos(a) * 0.7 * s, 0, g.z + Math.sin(a) * 0.5 * s), { s: 1.0 * s, delay: i * 0.05, lean: -Math.cos(a) * 0.35, life: 1.3 }); }
      K.souls(V(g.x, 0.9, g.z), { n: 6, s: 0.9 * s, spread: 0.8, up: [0.8, 1.4] }); K.smoke(V(g.x, 0.5, g.z), { n: 5, s: 1.2 * s, spread: 0.7 }); K.sigilAt(g, { s: 2.2 * s, life: 2.6 }); K.sparkles(V(g.x, 1, g.z), { n: 8, r: 1.1 }); return E.wait(1.3); },
    /** Mega: cầu bóng ma khổng lồ hút khói xoáy vào + hồn ma bay vòng */
    sun(at, o = {}) { const s = o.s || 1, dur = o.dur || 2; E.every(0.25, dur, () => K.souls(at.clone(), { n: 1, s: 0.9 * s, spread: 1.2 * s })); return A.sun(at, o); },
  };
}

const N = {
  claw: ['Vuốt Bóng Ma', 'Shadow Claw', 'Lao vào cào 3–4 vết tím mờ, hồn ma nhỏ bung ra lượn lên.', 'vết cào tím + hồn ma bay'],
  combo: ['Liên Quyền Bóng Ma', 'Phantom Combo', 'Đánh liên hồi chập chờn ẩn hiện, mỗi cú bật khói tím, cú cuối hồn ma bung.', 'khói tím chập chờn mỗi cú'],
  dive: ['Giáng Hồn', 'Phantom Drop', 'Bay cao, biến mất rồi hiện ra bổ xuống; ấn chú xoay dưới đất, tay ma trồi lên.', 'ấn chú + tay ma trồi'],
  glide: ['Lượn Ma', 'Phantom Glide', 'Trôi xuyên qua mục tiêu như bóng ma, để lại vệt lửa ma.', 'vệt lửa ma tím xanh'],
  ball: ['Cầu Bóng Ma', 'Shadow Ball', 'Quả cầu lõi tối viền tím bay tới, vỡ ra hồn ma và khói u linh.', 'dải đốm sáng xoắn quanh cầu tối'],
  volley: ['Đạn Hồn Liên Hoàn', 'Soul Volley', 'Phóng liên tiếp 3–6 hồn ma nhỏ, mỗi hồn trúng tan thành khói.', 'hồn ma bay có đuôi'],
  rain: ['Mưa Hồn Ma', 'Soul Rain', 'Gọi hồn ma lên trời, rơi xuống quanh mục tiêu, chỗ rơi cháy lửa ma.', 'hồn rơi + lửa ma xanh'],
  swarm: ['Ma Trơi', 'Will-o-Wisp', 'Gọi 5–9 đốm ma trơi lượn quanh người rồi lần lượt bay vào.', 'đốm ma trơi chập chờn'],
  blast: ['Quyền Âm Hồn', 'Phantom Punch', 'Áp sát đánh: 6 bàn tay ma trồi lên vòng quanh nắm lấy mục tiêu, hồn bay tung.', 'vòng 6 tay ma nắm lại'],
  sweep: ['Đuôi Ma Quét', 'Phantom Tail', 'Xoay người quét vòng cung tím mờ, lửa ma rơi theo vết quét.', 'vòng cung tím mờ'],
  beam: ['Tia U Linh', 'Night Shade', 'Phóng một luồng u linh liên tục, hồn ma bay ra ở chỗ trúng.', 'luồng tím + hồn ma'],
  wall: ['Tay Ma Lan', 'Grasping Hands', 'Chạm đất → hàng bàn tay ma trồi nối nhau trên mặt đất tới mục tiêu.', 'hàng tay ma trồi lên'],
  comet: ['Bóng Ma Giáng Thế', 'Phantom Force', 'Biến mất lên trời, hiện ra trong cầu bóng ma lao xuống; ấn chú lớn, tay ma khắp nơi.', 'người bọc cầu tối + đuôi hồn'],
  vortex: ['Lốc Hồn Ma', 'Soul Vortex', 'Cột lốc hồn ma xoáy cuốn mục tiêu, khói tím bay vòng, kết thúc hồn bung.', 'dải hồn ma xoắn ốc'],
  mega: ['Dạ Hành Bách Quỷ', 'Night Parade', 'Chạy liền 3 chiêu đã chọn rồi tụ quả cầu ma trơi khổng lồ, hồn ma bay vòng, rơi xuống phủ ấn chú cả sân.', 'dải lục ma trơi (chỉ Mega)'],
};
export const GHOST = buildTree({ type: 'ghost', prefix: 'gh', art: ghostArt, names: N, tweak: { volley: { params: { s: 0.6 } } } });
