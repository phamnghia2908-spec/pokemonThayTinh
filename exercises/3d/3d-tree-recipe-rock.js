/**
 * 3d-tree-recipe-rock.js — 15 CHIÊU HỆ ĐÁ (09/12/2026, đợt 5)
 *  Ngôn ngữ hình Đá (3d-tree-rock.js): RẮN, SẮC — tinh thể hổ phách 2 đầu nhọn (khối 3D, hơi bóng) mọc vụt từ đất, tảng đá xám bay vòng cung rồi vỡ,
 *  đá nhọn LƠ LỬNG quay quanh, vụn đá, hạt cát, bão cát dải phẳng; khác Đất (Đất = bụi, nứt, hố). Mega dùng dải 'amber'.
 */
import { THREE } from './3d-core.js';
import { makeArt } from './3d-tree-art.js';
import { buildTree } from './3d-tree-recipe-std.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);

export function rockArt(F) {
  const { E, K } = F;
  const A = makeArt(F, { core: ['gem'], coreHeat: [0.9, 1.05], coreSpin: 0.6, bit: ['chip'], bitHeat: 0.9, rise: -1, bitErode: 0, bitAlign: false,
    spark: 'glint', streak: 'spark', puff: 'smoke', puffHeat: 0.2, mark: null, ring: 'ring', slash: null, megaPal: 'amber', glowHeat: 0.6 });
  const boom0 = A.boom;
  const stone = (follow, life, k, spin = 5) => { const w = V(R(-1, 1), R(-1, 1), R(-1, 1)).normalize().multiplyScalar(spin);
    return K.rock({ pos: follow().clone(), s: V(k, k * 0.9, k), fixed: true, ground: false, life, sz: (u) => Math.min(1, u * life / 0.08), fn: (r, dt) => { r.pos.copy(follow()); r.rot.addScaledVector(w, dt); } }); };
  return { ...A,
    /** cầu Đá = tảng đá xám xoay + tinh thể nhỏ bay quanh, rắc hạt cát */
    ball(path, { s = 1, dur = 0.45 } = {}) { let pos = path(0).clone(); const r = stone(() => pos, dur + 0.05, 0.4 * s, 7); let ph = 0;
      return E.tween(dur, (u, dt) => { pos = path(u); ph += dt * 18; if (Math.random() < 0.7) K.grains(pos, { n: 1, r: 0.15 }); if (Math.random() < 0.3) K.glints(pos, { n: 1, r: 0.35 * s });
        for (const off of [0, Math.PI]) A.spark(pos.clone().add(V(Math.cos(ph + off) * 0.42 * s, Math.sin(ph + off) * 0.42 * s, 0)), { vel: V(0, 0.2, 0), life: 0.35 }); }).then(() => { if (r) r.life = 0; }); },
    head(follow, dur, { s = 1 } = {}) { stone(follow, dur, 0.55 * s, 4); return E.every(0.05, dur, () => K.grains(follow(), { n: 2, r: 0.3 * s })); },
    /** nổ Đá: đá vỡ văng (3D) + vụn + cát + lấp lánh hổ phách */
    boom(at, o = {}) { boom0(at, { ...o }); const s = o.s || 1, small = o.kind === 'small'; K.chips(at, { n: small ? 4 : 10, s }); K.grains(at, { n: small ? 4 : 10 });
      if (!small) { K.shatter(at, { s: 0.45 * s, n: 5 }); K.crystalUp(V(at.x + R(-0.3, 0.3), 0, at.z), { h: 0.8 * s, w: 0.2 * s, life: 1.4 }); } else K.glints(at, { n: 2, r: 0.3 }); },
    /** "lưỡi" của Đá = tinh thể hổ phách mọc vụt */
    lick(g, { s = 1 } = {}) { K.crystalUp(V(g.x + R(-0.08, 0.08), 0, g.z), { h: R(0.6, 0.9) * s, w: R(0.16, 0.22) * s, tilt: [R(-0.25, 0.25), R(-0.25, 0.25)], life: R(0.9, 1.2) }); },
    mote(pos, s = 0.5, { vel = null } = {}) { A.two({ cell: ['gem'], pos: pos.clone(), s: 0.6 * s, size: [0.6 * s, 0.6 * s], spin: 6, life: 0.06, erode: 0 }, [0.9, 1.05], [0.9, 0.8]); A.glow(pos, 1.5 * s, 0.06, { pal: 'amber', dens: 0.45 }); if (Math.random() < 0.2) K.grains(pos, { n: 1, r: 0.05 }); },
    /** luồng cát đá a→b */
    jet(a, b, { dur = 1.2, s = 1 } = {}) { const d = b.clone().sub(a);
      return E.every(0.025, dur, (u) => { const f = Math.min(1, u * 6) * (u > 0.85 ? (1 - u) / 0.15 : 1); if (Math.random() > f) return; const life = R(0.32, 0.42);
        E.spawn({ layer: 'deep', cell: 'grain', pal: 'stone', pos: a.clone(), vel: d.clone().multiplyScalar(1 / life).add(V(R(-1, 1), R(-0.5, 1), R(-1, 1)).multiplyScalar(0.5)), size: [0.08 * s, 0.24 * s], align: true, life, heat: 1.05, dens: 1, erode: 0 });
        if (Math.random() < 0.15) K.chips(b, { n: 1, s }); if (Math.random() < 0.08) K.dust(b, { n: 1 }); }); },
    ground(c, { r = 1.6, dur = 2.4, s = 1 } = {}) { K.cluster(c, { s: 0.6 * s, life: Math.min(1.8, dur) }); K.dust(c, { n: 3, s, spread: r * 0.3 }); K.glints(V(c.x, 0.5, c.z), { n: 3, r }); return E.wait(dur); },
    crack(c, { s = 1, dur = 2.4 } = {}) { K.sandstorm(V(c.x, 0, c.z), { life: dur * 0.8, r: 1.1 * s, layers: 3, s });
      for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.28; K.crystalUp(V(c.x + Math.cos(a) * 1.1 * s, 0, c.z + Math.sin(a) * 0.8 * s), { h: 1.0 * s, w: 0.24 * s, tilt: [Math.sin(a) * 0.4, -Math.cos(a) * 0.4], delay: i * 0.06, life: dur * 0.6 }); }
      return E.wait(dur * 0.8); },
    scorch(g, s = 1) { K.grains(V(g.x, 0.2, g.z), { n: 2, r: 0.3 * s }); },
    blast(at, { s = 1 } = {}) { const g = V(at.x, 0, at.z); A.flash(V(g.x, 0.7, g.z), 1.0 * s, 0.3); K.cluster(g, { s: 1.3 * s, life: 1.8, n: 8 }); K.shatter(V(g.x, 0.6, g.z), { s: 0.6 * s, n: 8 });
      K.glints(V(g.x, 1, g.z), { n: 8, r: 1 }); K.dust(g, { n: 5, s: 1.2 * s, spread: 0.7 }); return E.wait(1.2); },
    /** đá tảng rơi từ trời */
    drops(center, { n = 10, r = 1.8, H = 4.5, s = 1, span = 1.0 } = {}) { const all = [];
      for (let i = 0; i < E.count(Math.max(3, Math.round(n * 0.7))); i++) { const a = R(0, 6.28), rr = r * Math.sqrt(R(0.02, 1)), to = V(center.x + Math.cos(a) * rr, 0.2, center.z + Math.sin(a) * rr);
        all.push(K.boulder(to.clone().add(V(R(-1, 1), H, 0)), to, { s: R(0.35, 0.5) * s, dur: R(0.45, 0.6), delay: R(0, span), arc: 0.3 })); }
      return Promise.all(all); },
    /** Mega: tảng đá khổng lồ + tinh thể nhọn lơ lửng quay quanh */
    sun(at, { s = 1, dur = 2.0 } = {}) { stone(() => at, dur, 1.3 * s, 1.2); A.glow(at, 4.4 * s, dur, { pal: 'amber', fn: (p) => p.pos.copy(at), dens: 0.7 });
      K.orbiters(at, { n: 8, r: 1.9 * s, life: dur, s: 1.4 * s, speed: 2.2 }); // truyền chính vector at → đá bay theo khối khi rơi
      return E.every(0.06, dur, () => K.grains(at.clone(), { n: 2, r: 1.4 * s })); },
  };
}

const N = {
  claw: ['Vuốt Đá', 'Rock Claw', 'Lao vào cào 3–4 vết, vụn đá xám và hạt cát văng, tinh thể loé hổ phách.', 'vụn đá + loé hổ phách'],
  combo: ['Liên Quyền Đá', 'Rock Combo', 'Đấm liên hồi, mỗi cú vỡ vụn đá, cú cuối tinh thể mọc vụt.', 'vụn đá văng mỗi cú'],
  dive: ['Giáng Đá', 'Rock Drop', 'Bật cao rồi bổ xuống, cụm tinh thể hổ phách mọc lên quanh chỗ đè.', 'cụm tinh thể mọc'],
  glide: ['Lướt Cát Đá', 'Rock Glide', 'Lướt xuyên qua mục tiêu, để lại vệt hạt cát và đá vụn.', 'vệt hạt cát'],
  ball: ['Ném Đá', 'Rock Throw', 'Ném tảng đá xám xoay bay tới, vỡ ra đá 3D văng, vụn và cát.', 'tảng đá xoay + 2 dải lấp lánh'],
  volley: ['Đá Liên Hoàn', 'Rock Volley', 'Ném liên tiếp 3–6 hòn đá nhỏ, mỗi hòn vỡ vụn.', 'đá nhỏ xoay rắc cát'],
  rain: ['Mưa Đá Lở', 'Rock Slide', 'Đá tảng lở từ trên trời rơi xuống quanh mục tiêu, vỡ văng.', 'đá tảng rơi vỡ'],
  swarm: ['Ngọc Đá Bay', 'Gem Swarm', 'Gọi 5–9 viên ngọc hổ phách lượn quanh người rồi lần lượt lao vào.', 'ngọc hổ phách lấp lánh'],
  blast: ['Quyền Pha Lê', 'Crystal Punch', 'Áp sát đấm: cụm 8 tinh thể hổ phách mọc vụt, đá vỡ văng 8 tảng.', 'cụm tinh thể lớn'],
  sweep: ['Đuôi Đá Quét', 'Rock Tail', 'Xoay người quét vòng cung, vụn đá và cát bay theo vết quét.', 'vòng cung vụn đá'],
  beam: ['Bão Cát Đá', 'Rock Blast Stream', 'Bắn luồng cát đá liên tục vào mục tiêu, vụn văng, bụi toé.', 'luồng hạt cát dày'],
  wall: ['Đá Nhọn Lan', 'Stone Edge', 'Dậm đất → hàng tinh thể nhọn mọc vụt nối nhau trên mặt đất tới mục tiêu.', 'hàng tinh thể nhọn'],
  comet: ['Thiên Thạch Pha Lê', 'Crystal Meteor', 'Bay vút lên, ôm tảng đá lao xuống; va chạm cụm tinh thể mọc, đá văng.', 'người ôm tảng đá + đuôi cát'],
  vortex: ['Bão Cát', 'Sandstorm', 'Bão cát dải phẳng cuộn nhiều tầng quanh mục tiêu, hạt cát bay vòng.', 'dải cát phẳng cuộn tầng'],
  mega: ['Thiên Thạch Hổ Phách', 'Amber Meteor', 'Chạy liền 3 chiêu đã chọn rồi gọi tảng đá khổng lồ có tinh thể nhọn quay quanh, rơi xuống vỡ khắp sân.', 'đá nhọn lơ lửng quay quanh (chỉ Mega)'],
};
export const ROCK = buildTree({ type: 'rock', prefix: 'r', art: rockArt, names: N, tweak: { volley: { params: { s: 0.6 } } } });
