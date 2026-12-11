/**
 * 3d-tree-recipe-ground.js — 15 CHIÊU HỆ ĐẤT (09/12/2026, đợt 2)
 *  Ngôn ngữ hình Đất (3d-tree-ground.js): NẶNG, ĐỤC — đá KHỐI 3D thật (không phải đốm sáng), bụi cuộn sát đất, sỏi sạn văng,
 *  gai đất trồi lên, đất NỨT ánh hổ phách rồi tối dần, hố lõm; Mega dùng dải 'amber' (hổ phách nóng chảy).
 */
import { THREE } from './3d-core.js';
import { makeArt } from './3d-tree-art.js';
import { buildTree } from './3d-tree-recipe-std.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);

export function groundArt(F) {
  const { E, K } = F;
  const A = makeArt(F, { core: ['sand'], coreHeat: [0.9, 1.0], coreSpin: 0.5, bit: ['grit', 'pebble'], bitHeat: 1.0, rise: -1, bitErode: 0, bitAlign: false,
    spark: 'spark', streak: 'spark', puff: 'dust', puffHeat: 0, mark: 'crack', markLayer: 'deep', markHeat: 0.35, ring: 'ring', slash: 'eslash', megaPal: 'amber', glowHeat: 0.55 });
  const boom0 = A.boom;
  /** đá khối bám theo follow() (quả cầu, đầu sao chổi, Mega) — tự lăn xoay */
  function boulder(follow, life, s, spin = 3) {
    const k = 0.42 * s, w = V(R(-1, 1), R(-1, 1), R(-1, 1)).normalize().multiplyScalar(spin);
    return K.rock({ pos: follow().clone(), s: V(k * R(0.9, 1.1), k * R(0.85, 1.0), k * R(0.9, 1.1)), fixed: true, life, sz: (u) => Math.min(1, u * life / 0.08),
      fn: (r, dt) => { r.pos.copy(follow()); r.rot.addScaledVector(w, dt); } });
  }
  return { ...A, boulder,
    /** cầu Đất = tảng đá 3D bay, rơi sạn + bụi phía sau, 2 dải sạn xoắn (chữ ký phóng cầu) */
    ball(path, { s = 1, dur = 0.45, spin = 1 } = {}) {
      let pos = path(0).clone(); const r = boulder(() => pos, dur + 0.05, s * 1.1, 6 * spin); let acc = 0, ph = 0; const prev = pos.clone();
      return E.tween(dur, (u, dt) => { pos = path(u); const d = pos.clone().sub(prev).normalize(); prev.copy(pos); acc += dt; ph += dt * 22 * spin;
        while (acc > 0.03 / Math.max(0.45, E.k)) { acc -= 0.03 / Math.max(0.45, E.k); A.bit(pos.clone().add(V(R(-0.2, 0.2), R(-0.2, 0.2), R(-0.2, 0.2)).multiplyScalar(s)), { vel: d.clone().multiplyScalar(-1).add(V(0, 0.5, 0)), s: 0.6 * s, life: 0.5 });
          if (Math.random() < 0.35) K.dustPuff(pos, 0.45 * s, { up: 0.2, out: 0.3, life: [0.5, 0.8] });
          const n1 = V(0, 1, 0).cross(d).normalize(), n2 = d.clone().cross(n1);
          for (const off of [0, Math.PI]) A.spark(pos.clone().addScaledVector(n1, Math.cos(ph + off) * 0.4 * s).addScaledVector(n2, Math.sin(ph + off) * 0.4 * s), { vel: d.clone().multiplyScalar(-0.5), life: 0.45 }); }
      }).then(() => { if (r) r.life = 0; });
    },
    head(follow, dur, { s = 1 } = {}) { boulder(follow, dur, s * 1.3, 4); return E.every(0.05, dur, () => { const p = follow(); K.dustPuff(p, 0.6 * s, { up: 0.3, out: 0.4, life: [0.5, 0.8] }); A.bit(p, { vel: V(R(-0.5, 0.5), 0.5, R(-0.5, 0.5)), s, life: 0.5 }); }); },
    /** nổ Đất: đá khối văng + sạn + bụi cuộn + vòng bụi xung kích */
    boom(at, o = {}) { boom0(at, o); const s = o.s || 1, small = o.kind === 'small', g = V(at.x, 0, at.z), dir = o.kind === 'cone' ? o.dir : null;
      K.debris(at, { n: small ? 2 : 7, s, speed: small ? 2.5 : 4, up: 3, dir }); K.grit(at, { n: small ? 4 : 10, s, dir }); K.dust(V(at.x, 0.3, at.z), { n: small ? 2 : 4, s: 0.9 * s });
      if (!small) { K.dustRing(g, { s: 0.9 * s }); K.crackAt(g, { s: 0.7 * s, life: 2 }); } },
    /** "lưỡi" của Đất = gai đất 3D trồi lên */
    lick(g, { s = 1 } = {}) { K.spike(V(g.x + R(-0.08, 0.08), 0, g.z), { h: 0.65 * s, w: 0.22 * s, life: R(0.8, 1.1), crackIt: Math.random() < 0.4 }); },
    mote(pos, s = 0.5, { vel = null } = {}) { A.two({ cell: ['pebble'], pos: pos.clone(), s: 0.7 * s, size: [0.7 * s, 0.7 * s], spin: 6, life: 0.06, erode: 0 }, [0.95, 1.05], [0.9, 0.7]);
      A.glow(pos, 1.4 * s, 0.06, { pal: 'amber', dens: 0.45 }); if (Math.random() < 0.25) A.bit(pos, { vel: vel ? vel.clone().multiplyScalar(-0.2) : V(), s: 0.5, life: 0.4 }); },
    ground(c, { r = 1.6, n = 9, dur = 2.4, s = 1 } = {}) { K.craterAt(c, { s: 0.5 + r * 0.3, life: dur }); K.crackAt(c, { s: 0.6 + r * 0.3, life: dur });
      for (let i = 0; i < Math.min(4, n); i++) { const a = R(0, 6.28), rr = r * R(0.3, 0.9); K.spike(V(c.x + Math.cos(a) * rr, 0, c.z + Math.sin(a) * rr * 0.7), { h: 0.55 * s, w: 0.2 * s, life: dur * 0.5, delay: R(0, 0.3), crackIt: false }); }
      K.dust(V(c.x, 0.2, c.z), { n: 3, s, spread: r * 0.4 }); return E.wait(dur); },
    crack(c, { s = 1, dur = 2.4 } = {}) { K.crackAt(c, { s: 1.5 * s, life: dur, grow: 0.4 }); K.craterAt(c, { s: 1.0 * s, life: dur }); K.dustRing(c, { s: 1.2 * s });
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; K.spike(V(c.x + Math.cos(a) * 1.1 * s, 0, c.z + Math.sin(a) * 0.85 * s), { h: 0.8 * s, w: 0.26 * s, life: dur * 0.5, delay: 0.1 + i * 0.05, crackIt: false }); }
      return E.wait(dur * 0.8); },
    scorch(g, s = 1, life = 2.5) { K.crackAt(g, { s: 0.45 * s, life, glow: 0.6 }); },
    blast(at, { s = 1 } = {}) { const g = V(at.x, 0, at.z); K.flash(V(g.x, 0.6, g.z), 1.0 * s, 0.3);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; K.spike(V(g.x + Math.cos(a) * 0.6 * s, 0, g.z + Math.sin(a) * 0.5 * s), { h: 1.3 * s, w: 0.35 * s, life: 1.4, delay: i * 0.03, lean: V(Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35), crackIt: false }); }
      K.debris(V(g.x, 0.5, g.z), { n: 10, s, speed: 5, up: 5 }); K.grit(V(g.x, 0.4, g.z), { n: 14, s, speed: 4, up: 4 }); K.dustRing(g, { s: 1.4 * s }); K.dust(V(g.x, 0.5, g.z), { n: 6, s: 1.2 * s, spread: 0.6 });
      K.crackAt(g, { s: 1.6 * s, life: 2.8 }); K.craterAt(g, { s: 1.2 * s, life: 2.8 }); return E.wait(1.2); },
    /** đá rơi từ trời: đá khối 3D, chạm đất nảy + bụi + nứt */
    drops(center, { n = 10, r = 1.8, H = 4.5, s = 1, span = 1.0 } = {}) {
      const all = [];
      for (let i = 0; i < E.count(n); i++) { const a = R(0, 6.28), rr = r * Math.sqrt(R(0.02, 1)), g = V(center.x + Math.cos(a) * rr, 0, center.z + Math.sin(a) * rr);
        all.push(E.wait(R(0, span)).then(() => new Promise((done) => { const k = R(0.18, 0.3) * s; let hit = false;
          const rk = K.rock({ pos: g.clone().add(V(R(-0.4, 0.4), H * R(0.85, 1.1), R(-0.4, 0.4))), vel: V(R(-0.5, 0.5), -3, R(-0.5, 0.5)), s: V(k, k * 0.85, k), spin: 8, life: 2.2, bounce: 0.25,
            fn: (q) => { if (!hit && q.pos.y < k * 0.6) { hit = true; K.dust(V(q.pos.x, 0.15, q.pos.z), { n: 2, s: 0.6 * s }); K.grit(q.pos, { n: 4, s: 0.7 }); K.crackAt(q.pos, { s: 0.35 * s, life: 1.6, glow: 0.6 }); done(); } } });
          if (!rk) done(); setTimeout(done, 4000); })));
      }
      return Promise.all(all);
    },
    /** khối Mega = thiên thạch đá nung đỏ hổ phách */
    sun(at, { s = 1, dur = 2.0 } = {}) { boulder(() => at, dur, s * 3.2, 1.2); A.glow(at, 4.6 * s, dur, { pal: 'amber', fn: (p) => p.pos.copy(at), dens: 0.75 });
      return E.every(0.03 / Math.max(0.5, E.k), dur, () => { const d = V(R(-1, 1), R(-1, 1), R(-1, 1)).normalize(); A.bit(at.clone().addScaledVector(d, 1.3 * s), { vel: d.multiplyScalar(R(1, 2)), s: 0.8 * s, life: 0.6 });
        if (Math.random() < 0.3) K.dustPuff(at.clone().addScaledVector(d, 1.2 * s), 0.9 * s, { up: 0.4, out: 0.6, life: [0.6, 1.0] }); }); },
  };
}

const N = {
  claw: ['Vuốt Đất', 'Earth Claw', 'Lao vào cào 3–4 vết đất nâu, sạn sỏi văng và rơi lộp độp xuống đất.', 'vết cào đất + sạn văng'],
  combo: ['Liên Quyền Đất', 'Earth Combo', 'Đấm liên hồi, mỗi cú văng đá vụn + bụi cuộn, cú cuối gai đất trồi.', 'đá khối vụn văng mỗi cú'],
  dive: ['Động Đất Giáng', 'Quake Dive', 'Bật cao rồi bổ xuống, đất nứt ánh hổ phách, vòng bụi xung kích, gai đất trồi quanh.', 'vết nứt hổ phách + vòng bụi'],
  glide: ['Lướt Cát', 'Sand Glide', 'Lướt trên làn cát xuyên qua mục tiêu, để lại vệt bụi cát cuộn sát đất.', 'vệt bụi cuộn sát đất'],
  ball: ['Đá Tảng Bay', 'Boulder Throw', 'Ném một tảng đá 3D lăn xoay bay tới, vỡ văng đá vụn, bụi cuộn, đất nứt.', 'tảng đá thật lăn xoay + 2 dải sạn'],
  volley: ['Đạn Đá Liên Hoàn', 'Rock Volley', 'Ném liên tiếp 3–6 hòn đá, mỗi hòn vỡ toé sạn.', 'đá xoay + bụi đuôi'],
  rain: ['Mưa Đá Tảng', 'Rockfall', 'Hất đất lên trời, đá khối rơi xuống quanh mục tiêu, nảy và làm nứt đất.', 'đá rơi nảy + vết nứt'],
  swarm: ['Sỏi Bay Lượn', 'Pebble Swarm', 'Gọi 5–9 hòn sỏi sáng hổ phách lượn quanh người rồi lần lượt lao vào.', 'sỏi xoay có viền hổ phách'],
  blast: ['Quyền Địa Chấn', 'Quake Punch', 'Áp sát đấm: 6 gai đất to trồi vọt nghiêng ra ngoài, đá văng, hố lõm.', 'vòng 6 gai đất nghiêng'],
  sweep: ['Đuôi Đất Quét', 'Earth Tail', 'Xoay người quét vòng cung đất, bụi cuộn theo vết quét.', 'vòng cung đất + bụi'],
  beam: ['Bão Cát', 'Sand Blast', 'Thổi một luồng cát sỏi cuồn cuộn liên tục vào mục tiêu, bụi và sạn toé ra.', 'luồng cát dày + sạn'],
  wall: ['Gai Đất Lan', 'Stone Edge Line', 'Dậm đất → hàng gai đất trồi nối nhau trên mặt đất tới mục tiêu.', 'hàng gai đất trồi nối tiếp'],
  comet: ['Thiên Thạch Đá', 'Meteor Rock', 'Bay vút lên, ôm tảng đá lớn lao xuống; va chạm nứt toác đất, gai trồi, bụi mù.', 'người ôm tảng đá + đuôi bụi'],
  vortex: ['Lốc Cát', 'Sand Tomb', 'Cột lốc cát xoáy cuốn mục tiêu, sỏi bay vòng, kết thúc đổ sụp.', 'dải sỏi xoắn ốc'],
  mega: ['Đại Địa Chấn', 'Great Quake', 'Chạy liền 3 chiêu đã chọn rồi gọi thiên thạch đá nung hổ phách khổng lồ, rơi xuống làm nứt toác cả sân.', 'thiên thạch hổ phách (chỉ Mega)'],
};
export const GROUND = buildTree({ type: 'ground', prefix: 'gr', art: groundArt, names: N, tweak: { volley: { params: { s: 0.7 } } } });
