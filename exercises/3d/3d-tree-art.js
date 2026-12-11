/**
 * 3d-tree-art.js — BỘ NÉT VẼ CHUNG cho công thức chiêu (09/12/2026)
 *
 *  Khuôn chiêu (3d-tree-skill-shapes.js) chỉ gọi "nét vẽ": ball, charge, head, boom, lick, flame, spark, mote, punch,
 *  ground, scorch, trail, claws, blast, crack, jet, drops, sun, smoke, embers, sparks, flash, glowGround, light.
 *  makeArt(F, cfg) dựng đủ bộ nét vẽ cho 1 hệ CHỈ TỪ BẢNG cfg (ô hình nào trong atlas của hệ, độ nóng, bay lên hay rơi xuống…),
 *  rồi mỗi hệ GHI ĐÈ vài nét bằng hoạ tiết riêng đã duyệt (vd Băng: nổ = vỡ mảnh + sương chìm; Điện: vệt = tia sét gấp khúc).
 *  → Hệ nào cũng dùng đúng hình, đúng dải màu, đúng chuyển động của bộ hoạ tiết hệ đó (không phải lửa đổi màu).
 *
 *  cfg: {
 *   core: ['gem'] ô hình khối chính (quả cầu, lõi)   coreHeat: [thân, sáng]   coreSpin
 *   bit: ['shard'] ô hình mảnh nhỏ (đuôi, lưỡi, vụn)   bitHeat   rise: >0 bốc lên, <0 rơi xuống   bitErode   bitAlign
 *   spark: 'spark'  streak: 'streak'  puff: 'puff' (khói/hơi)  puffHeat  sink: hơi chìm xuống đất (Băng)
 *   mark: 'frost' dấu trên đất  markHeat  markLayer   ring: 'ring'   slash: 'slash' (vết chém)
 *   pal: dải màu phụ cho Mega (vd 'aurora')   glowHeat   dual: 2 lớp (thân + sáng) hay 1
 *  }
 */
import { THREE } from './3d-core.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[(Math.random() * a.length) | 0];

export function makeArt(F, cfg = {}) {
  const { E } = F;
  const C = {
    core: ['glow'], coreHeat: [1.0, 1.2], coreSpin: 1, bit: ['spark'], bitHeat: 1.1, rise: 1, bitErode: 0.6, bitAlign: false,
    spark: 'spark', streak: 'spark', puff: 'puff', puffHeat: 0.2, sink: false, mark: null, markHeat: 0.7, markLayer: 'glow', ring: 'ring', slash: null,
    pal: undefined, glowHeat: 0.8, dual: true, ...cfg,
  };
  const cell = (list) => (Array.isArray(list) ? pick(list) : list);
  /** 1 hạt 2 lớp (thân trộn thường + lớp sáng) cùng hình — giống crystal()/wetBlob() của các bộ hoạ tiết */
  function two(o, heat = [1, 1.15], dens = [0.68, 0.9]) {
    const c = E.pick(cell(o.cell)), base = { ...o, cell: c };
    const a = C.dual ? E.spawn({ ...base, layer: 'deep', heat: heat[0], dens: dens[0] }) : null;
    const b = E.spawn({ ...base, layer: o.layer || 'fire', heat: heat[1], occ: o.occ ?? 0.2, dens: dens[1] });
    return [a, b];
  }
  const glow = (pos, s, life, o = {}) => E.spawn({ layer: 'glow', cell: 'glow', pos: pos.clone(), s, life, heat: o.heat ?? C.glowHeat, dens: o.dens ?? 0.8, pal: o.pal ?? C.pal, sz: o.sz, fn: o.fn, flat: o.flat });
  /** mảnh nhỏ (đuôi / lưỡi / vụn) */
  function bit(pos, { vel = V(), s = 1, life = R(0.3, 0.5), drag = 1, fn = null, deep = null, align = C.bitAlign, sz = null } = {}) {
    const rise = C.rise, o = { cell: E.pick(cell(C.bit)), pos: pos.clone(), vel, drag, size: [0.55 * s, 0.75 * s], sz: sz || ((q) => (0.7 + 0.6 * Math.sqrt(q)) * (1 - q * 0.5)), rot: R(-0.4, 0.4), spin: R(-2, 2),
      life, erode: C.bitErode, fn, align, buoy: fn ? 0 : rise > 0 ? rise : 0, acc: !fn && rise < 0 ? V(0, rise * 6, 0) : null, pal: C.pal };
    if (deep === true || (deep === null && C.dual && Math.random() < 0.4)) return E.spawn({ ...o, layer: 'deep', heat: C.bitHeat * 0.92, dens: 0.7 });
    return E.spawn({ ...o, heat: C.bitHeat, occ: 0.3, dens: 0.9 });
  }
  function spark(pos, { vel = V(R(-0.4, 0.4), 0.6, R(-0.4, 0.4)), life = R(0.4, 0.8), fn = null } = {}) {
    E.spawn({ cell: C.spark, pos: pos.clone(), vel, drag: 1, buoy: C.rise > 0 ? 0.3 : 0, acc: C.rise < 0 ? V(0, -3, 0) : null, s: R(0.07, 0.13), stretch: 0.05, life, heat: 1.35, occ: 0.05, erode: 0.1, fn, pal: C.pal });
  }
  function sparks(at, { n = 10, s = 1, dir = null } = {}) {
    for (let i = 0; i < E.count(n); i++) {
      let d = V(R(-1, 1), R(-0.1, 1.1), R(-1, 1)).normalize(); if (dir) d.addScaledVector(dir, 1.2).normalize();
      E.spawn({ cell: C.streak, pos: at.clone(), vel: d.multiplyScalar(R(5, 9) * s), acc: V(0, -7, 0), drag: 2.4, size: [0.08 * s, 0.32 * s], align: true, stretch: 0.05, life: R(0.25, 0.45), heat: 1.35, occ: 0.05, erode: 0.2, pal: C.pal });
    }
  }
  function embers(at, { n = 8, s = 1, speed = 1.6, spread = 1 } = {}) {
    for (let i = 0; i < E.count(n); i++) { const a = R(0, 6.28); spark(at.clone().add(V(R(-0.2, 0.2), R(0, 0.2), R(-0.2, 0.2)).multiplyScalar(spread)), { vel: V(Math.cos(a) * R(0.3, 1.2) * speed * spread, R(0.6, 1.8) * speed * (C.rise < 0 ? 0.5 : 1), Math.sin(a) * R(0.3, 1.2) * speed * spread), life: R(0.7, 1.3) }); }
  }
  function smoke(at, { n = 3, s = 1, spread = 0.4 } = {}) {
    for (let i = 0; i < E.count(n); i++)
      E.spawn({ layer: 'smoke', cell: C.puff, pos: at.clone().add(V(R(-1, 1) * spread, R(0, 0.3), R(-1, 1) * spread)), vel: V(R(-0.4, 0.4), C.sink ? R(-0.5, -0.15) : R(0.4, 0.9) * s, R(-0.4, 0.4)), drag: 0.8,
        s: R(0.8, 1.2) * s, sz: (u) => 0.6 + u * 1.4, spin: R(-0.4, 0.4), life: R(1.2, 2.0), heat: C.puffHeat, dens: R(0.45, 0.7), erode: 0.7, delay: i * 0.05,
        fn: C.sink ? (p) => { if (p.pos.y < 0.35) { p.pos.y = 0.35; p.vel.y = 0; } } : null });
  }
  function flash(at, s = 1, life = 0.28) { glow(at, 3.2 * s, life, { heat: Math.min(0.95, C.glowHeat + 0.1), dens: 1, sz: (u) => 0.6 + u * 0.8 }); E.light(at, 9 * s, 0.08); }
  function glowGround(g, { s = 1, life = 0.6 } = {}) { return glow(V(g.x, 0.04, g.z), 3.2 * s, life, { flat: true, dens: 0.7, sz: (u) => 0.8 + u * 0.4 }); }
  function scorch(g, s = 1, life = 2.5) {
    if (!C.mark) return glowGround(g, { s: s * 0.5, life });
    return E.spawn({ layer: C.markLayer, cell: C.mark, pos: V(g.x, 0.04, g.z), flat: true, s: s * 1.6, rot: R(0, 6.28), sz: (u) => Math.min(1, 0.3 + u * 6), life, heat: C.markHeat, dens: 0.8, erode: 0.4, pal: C.pal,
      fn: (p, dt, q) => { p.dens = 0.8 * Math.min(1, (1 - q) * 3) / (C.markLayer === 'glow' ? Math.max(0.05, (1 - q) * Math.min(1, q * 12)) : 1); } });
  }
  function ring(g, s = 1, life = 0.5) { if (C.ring) E.spawn({ layer: 'glow', cell: C.ring, pos: V(g.x, 0.06, g.z), flat: true, s, sz: (u) => 0.4 + u * 3, life, heat: 0.85, dens: 1, pal: C.pal }); }

  /** khối chính (quả cầu) bám theo follow() */
  function coreAt(follow, life, s, spin = 1) {
    const at = follow();
    const parts = [...two({ cell: C.core, pos: at.clone(), s: 1.05 * s, size: [1.05 * s, 1.05 * s], spin: 2 * spin * C.coreSpin, life, sz: (q) => Math.min(1, 0.3 + q * 8), erode: 0, fn: (p) => p.pos.copy(follow()) }, C.coreHeat, [0.75, 0.95])];
    parts.push(glow(at, 2.6 * s, life, { fn: (p) => { p.pos.copy(follow()); p.t = Math.min(p.t, p.life * 0.3); } }));
    return () => parts.forEach((p) => p && (p.life = 0, p.fn = null));
  }
  function ball(path, { s = 1, dur = 0.45, spin = 1, tail = 9, light = 1 } = {}) {
    let pos = path(0).clone(); const prev = pos.clone(), vel = V(); let acc = 0, accT = 0, ph = 0;
    const kill = coreAt(() => pos, dur + 0.05, s, spin);
    return E.tween(dur, (u, dt) => {
      pos = path(u); vel.copy(pos).sub(prev).divideScalar(Math.max(dt, 1e-3)); prev.copy(pos);
      acc += dt; accT += dt; ph += dt * 26 * spin;
      const step = 0.016 / Math.max(0.45, E.k) / light;
      while (acc > step) { acc -= step; bit(pos.clone().add(V(R(-0.15, 0.15), R(-0.15, 0.15), R(-0.15, 0.15)).multiplyScalar(s)), { vel: vel.clone().multiplyScalar(-0.08).add(V(0, 0.4 * Math.sign(C.rise || 1), 0)), s: s * 0.9, life: R(0.2, 0.36) }); }
      // chữ ký phóng cầu (mọi hệ): 2 dải hạt sáng xoắn quanh đường bay
      const tstep = dur / Math.max(4, tail * 2);
      while (accT > tstep) {
        accT -= tstep;
        const d = vel.clone().normalize(), n1 = V(0, 1, 0).cross(d).normalize(), n2 = d.clone().cross(n1);
        for (const off of [0, Math.PI]) spark(pos.clone().addScaledVector(n1, Math.cos(ph + off) * 0.32 * s).addScaledVector(n2, Math.sin(ph + off) * 0.32 * s), { vel: d.clone().multiplyScalar(-0.6).add(V(0, 0.3, 0)), life: R(0.4, 0.7) });
      }
    }).then(kill);
  }
  function charge(follow, dur, { s = 1, spin = 1 } = {}) {
    if (dur <= 0) return Promise.resolve();
    const at = follow();
    two({ cell: C.core, pos: at.clone(), s: 1.0 * s, size: [s, s], spin: 3 * spin * C.coreSpin, life: dur + 0.05, sz: (u) => 0.15 + Math.min(1, u * 1.2) * 0.85, erode: 0, fn: (p) => p.pos.copy(follow()) }, C.coreHeat, [0.75, 0.95]);
    glow(at, 2.3 * s, dur + 0.05, { sz: (u) => 0.3 + u * 0.7, fn: (p) => p.pos.copy(follow()) });
    return E.every(0.03, dur, () => { const p = follow(), d = V(R(-1, 1), R(-0.6, 1), R(-1, 1)).normalize(); bit(p.clone().addScaledVector(d, 1.0 * s), { vel: d.clone().multiplyScalar(-3.2 * s), s: 0.5 * s, life: 0.28, align: true, deep: false }); });
  }
  function head(follow, dur, { s = 1 } = {}) {
    const kill = coreAt(follow, dur, s * 1.1, 1);
    return E.every(0.02, dur, () => { const p = follow(); bit(p.clone().add(V(R(-0.3, 0.3), R(-0.3, 0.3), R(-0.3, 0.3)).multiplyScalar(s)), { vel: V(R(-0.4, 0.4), 1.5 * Math.sign(C.rise || 1), R(-0.4, 0.4)), s: s * 1.1, life: R(0.25, 0.4) }); }).then(kill);
  }
  /** nổ: round tròn · cone toé nón · small nhỏ */
  function boom(at, { s = 1, dir = null, kind = 'round' } = {}) {
    const small = kind === 'small', n = small ? 2 : 4;
    flash(at, (small ? 0.5 : 1.1) * s, small ? 0.2 : 0.32);
    for (let i = 0; i < E.count(n); i++) two({ cell: C.core, pos: at.clone().add(V(R(-0.15, 0.15), R(-0.1, 0.2), R(-0.15, 0.15)).multiplyScalar(s)), s: 1.4 * s, size: [1.4 * s, 1.4 * s], sz: (u) => 0.4 + Math.sqrt(u) * 1.2, spin: R(-2, 2), life: R(0.35, 0.55), erode: 0.9 }, C.coreHeat, [0.6, 0.8]);
    for (let i = 0; i < E.count(small ? 5 : 12); i++) { let d = V(R(-1, 1), R(-0.2, 1), R(-1, 1)).normalize(); if (kind === 'cone' && dir) d.addScaledVector(dir, 1.4).normalize();
      bit(at.clone(), { vel: d.multiplyScalar(R(2.5, 5) * s), drag: 2.5, s: s * R(0.7, 1.1), life: R(0.35, 0.6), align: true }); }
    sparks(at, { n: small ? 5 : 12, s: Math.max(0.6, s), dir: kind === 'cone' ? dir : null });
    if (!small) { smoke(at, { n: 2, s }); ring(V(at.x, 0, at.z), s, 0.45); }
  }
  /** mảnh đứng tại chỗ trên đất (lưỡi / mầm / cột nhỏ) */
  function lick(g, { s = 1 } = {}) { bit(g.clone().add(V(R(-0.08, 0.08), 0.5 * s, R(-0.08, 0.08))), { vel: V(R(-0.15, 0.15), C.rise >= 0 ? R(0.6, 1.2) * s : 0.2, R(-0.15, 0.15)), s: s * 1.3, life: R(0.5, 0.8), sz: (q) => Math.min(1, q * 6) * (1 - q * 0.3) }); }
  function flame(pos, { vel = V(), s = 1, deep = false, life = 0.5, drag = 0, fn = null, core = false } = {}) {
    if (core) return two({ cell: C.core, pos, vel, drag, s: 0.8 * s, size: [0.8 * s, 0.8 * s], life, spin: R(-2, 2), erode: 0.6, fn }, C.coreHeat, [0.6, 0.85]);
    return bit(pos, { vel, s: s * 1.2, deep, life, drag, fn });
  }
  function mote(pos, s = 0.5, { ph = 0, fly = false, vel = null } = {}) {
    const blink = 0.75 + 0.25 * Math.sin(E.time * 11 + ph * 7);
    two({ cell: C.core, pos: pos.clone(), s: 0.85 * s * blink, size: [0.85 * s * blink, 0.85 * s * blink], spin: 4, life: 0.06, erode: 0 }, C.coreHeat, [0.7, 0.9]);
    glow(pos, 2.2 * s * blink, 0.06, { dens: 0.5 + 0.35 * blink });
    const back = vel ? vel.clone().multiplyScalar(-0.25) : V();
    for (let i = 0; i < (fly ? 2 : 1); i++) if (Math.random() < 0.7) bit(pos.clone(), { vel: back.clone().add(V(R(-0.3, 0.3), 0.8 * Math.sign(C.rise || 1), R(-0.3, 0.3))), s: s * 0.9, life: R(0.22, 0.38) });
  }
  function punch(at, { s = 1, dir = null } = {}) {
    flash(at, 0.55 * s, 0.14);
    two({ cell: C.core, pos: at.clone(), s: 1.1 * s, size: [1.1 * s, 1.1 * s], sz: (u) => 0.4 + Math.sqrt(u) * 1.1, spin: R(-3, 3), life: 0.3, erode: 0.9 }, C.coreHeat, [0.6, 0.8]);
    sparks(at, { n: 5, s: 0.8 * s, dir });
  }
  /** đốm còn lại trên đất (ướt / băng giá / điện nhảy…): dấu + mảnh trồi lên âm ỉ */
  function ground(center, { r = 1.6, n = 9, dur = 2.4, s = 1 } = {}) {
    const all = [];
    for (let i = 0; i < E.count(n); i++) {
      const a = R(0, 6.28), rr = r * Math.sqrt(R(0.06, 1)), g = V(center.x + Math.cos(a) * rr, 0, center.z + Math.sin(a) * rr), d = R(0, dur * 0.3), life = dur - d;
      all.push(E.wait(d).then(() => { scorch(g, 0.7 * s, life); return E.every(0.12 / Math.max(0.5, E.k), life * 0.7, () => lick(g, { s: 0.55 * s })); }));
    }
    return Promise.all(all);
  }
  function trail(path, { dur = 1.0, s = 1, head: hd = true } = {}) {
    const prev = path(0).clone(); let acc = 0;
    return E.tween(dur, (u, dt) => {
      const p = path(u), v = p.clone().sub(prev); acc += dt; let k = 0;
      while (acc > 0.012 / Math.max(0.5, E.k)) {
        acc -= 0.012 / Math.max(0.5, E.k); k++;
        const q = prev.clone().lerp(p, Math.random());
        E.spawn({ cell: C.streak, pos: q, vel: v.clone().normalize().multiplyScalar(0.3), drag: 2, align: true, size: [0.5 * s, Math.max(0.8, v.length() / Math.max(dt, 1e-3) * 0.1) * s], life: R(0.25, 0.4), heat: 1.2, occ: 0.2, erode: 0.6, pal: C.pal });
        if (k % 2 === 0) bit(q, { vel: V(R(-0.2, 0.2), 0.6 * Math.sign(C.rise || 1), R(-0.2, 0.2)), s: s * 0.9, life: R(0.4, 0.6) });
      }
      if (hd) two({ cell: C.core, pos: p.clone(), s: 0.7 * s, size: [0.7 * s, 0.7 * s], life: 0.06, erode: 0 }, C.coreHeat, [0.7, 0.9]);
      prev.copy(p);
    });
  }
  /** vết chém cong 2 lớp (dùng ô slash của hệ nếu có, không thì vệt sáng) */
  function claws(at, { s = 1, n = 3, tilt = -0.55, gap = 0.42 } = {}) {
    const all = [];
    for (let i = 0; i < n; i++) all.push(E.wait(i * 0.07).then(() => {
      const off = (i - (n - 1) / 2) * gap * s, c = at.clone().addScaledVector(E.camR, off * Math.cos(tilt)).addScaledVector(E.camU, -off * Math.sin(tilt) * 0.3);
      const rot = tilt + R(-0.06, 0.06), grow = (q) => Math.min(1, 0.35 + q * 6);
      if (C.slash) two({ cell: C.slash, pos: c, size: [1.5 * s, 2.1 * s], rot, sz: grow, life: 0.6, erode: 0.6 }, [1.0, 1.3], [0.8, 1]);
      else E.spawn({ cell: C.streak, pos: c, size: [0.25 * s, 2.0 * s], rot: rot + Math.PI / 2, sz: grow, life: 0.35, heat: 1.35, occ: 0.1, erode: 0.3, pal: C.pal });
      glow(c, 1.5 * s, 0.2, { dens: 0.6 });
      sparks(c, { n: 4, s: 0.8, dir: E.camR.clone().multiplyScalar(Math.cos(rot) > 0 ? 1 : -1) });
    }));
    return Promise.all(all).then(() => E.wait(0.4));
  }
  /** nổ lớn bốc lên (hình nấm) + vòng sát đất toả ra */
  function blast(at, { s = 1 } = {}) {
    const g = V(at.x, 0, at.z);
    flash(V(g.x, 0.6 * s, g.z), 1.2 * s, 0.4);
    for (let i = 0; i < E.count(8); i++) { const off = V(R(-0.45, 0.45), R(0, 0.3), R(-0.45, 0.45)).multiplyScalar(s);
      two({ cell: C.core, pos: g.clone().add(off).add(V(0, 0.5 * s, 0)), vel: V(off.x * 1.4, R(2.8, 3.8) * s, off.z * 1.4), drag: 2, s: 1.4 * s, size: [1.4 * s, 1.4 * s], sz: (q) => 0.5 + Math.sqrt(q) * 1.1, spin: R(-0.8, 0.8), life: R(0.65, 0.9), erode: 0.9 }, C.coreHeat, [0.7, 0.85]); }
    for (let i = 0; i < E.count(14); i++) { const a = (i / 14) * 6.28, d = V(Math.cos(a), 0, Math.sin(a)); bit(g.clone().add(V(0, 0.3 * s, 0)), { vel: d.multiplyScalar(R(4, 5.5) * s).add(V(0, 0.4, 0)), drag: 3.2, s: s * 1.2, life: R(0.55, 0.8) }); }
    smoke(V(g.x, 1.0 * s, g.z), { n: 4, s: 1.2 * s, spread: 0.6 });
    sparks(V(g.x, 0.8 * s, g.z), { n: 14, s }); embers(V(g.x, 1.3 * s, g.z), { n: 10, spread: 1.5, speed: 2 });
    ring(g, 1.3 * s, 0.6); scorch(g, 2.2 * s, 3.2);
    return E.wait(1.3);
  }
  /** dấu lớn trên đất phập phồng + mảnh trồi lên từ khe */
  function crack(center, { s = 1, dur = 2.4 } = {}) {
    const g = V(center.x, 0, center.z);
    scorch(g, 2.6 * s, dur + 0.5); glowGround(g, { s: 1.2 * s, life: dur });
    return E.every(0.06 / Math.max(0.5, E.k), dur, (u) => { const f = Math.min(1, u * 8, (1 - u) * 3); if (Math.random() > 0.6 * f) return;
      const a = R(0, 6.28), rr = R(0.2, 1.4) * s; lick(V(g.x + Math.cos(a) * rr, 0, g.z + Math.sin(a) * rr), { s: 0.45 * s }); });
  }
  /** luồng phun a→b: mảnh bay dày đặc, loe dần */
  function jet(a, b, { dur = 1.2, s = 1, spread = 2.2 } = {}) {
    let acc = 0;
    return E.tween(dur, (u, dt) => {
      const d = b.clone().sub(a), len = d.length(); d.normalize();
      const f = Math.min(1, u * 6) * (u > 0.85 ? (1 - u) / 0.15 : 1); acc += dt;
      while (acc > 0.013 / Math.max(0.45, E.k)) {
        acc -= 0.013 / Math.max(0.45, E.k); if (Math.random() > f) continue;
        const life = R(0.36, 0.48), jit = V(R(-1, 1), R(-0.5, 1), R(-1, 1)).multiplyScalar(spread * 0.4);
        bit(a.clone(), { vel: d.clone().multiplyScalar(len / life * R(0.95, 1.15)).add(jit), drag: 0.8, s: s * R(0.8, 1.2), life, align: true, sz: (q) => 0.4 + q * 2.2 });
      }
      if (Math.random() < 0.3 * f) spark(b, {});
      if (Math.random() < 0.2 * f) lick(V(b.x + R(-0.4, 0.4), 0, b.z + R(-0.3, 0.3)), { s: 0.7 * s });
    });
  }
  /** vật rơi từ trời (giọt / mảnh / sao): chạm đất → nổ nhỏ + dấu */
  function drops(center, { n = 10, r = 1.8, H = 4.5, s = 1, span = 1.0, burn = 0.9 } = {}) {
    const all = [];
    for (let i = 0; i < E.count(n); i++) {
      const a = R(0, 6.28), rr = r * Math.sqrt(R(0.02, 1)), g = V(center.x + Math.cos(a) * rr, 0, center.z + Math.sin(a) * rr);
      all.push(E.wait(R(0, span)).then(() => new Promise((done) => {
        const start = g.clone().add(V(R(-0.4, 0.4), H * R(0.85, 1.1), R(-0.4, 0.4)));
        let landed = false;
        two({ cell: C.core, pos: start, vel: V(R(-0.5, 0.5), -R(2, 3), R(-0.5, 0.5)), acc: V(0, -9, 0), s: 0.55 * s, size: [0.55 * s, 0.55 * s], spin: R(-3, 3), life: 3, erode: 0,
          fn: (p) => { if (!p._h) { p._h = 1; } if (Math.random() < 0.5) bit(p.pos, { vel: V(0, 0.5, 0), s: 0.5 * s, life: 0.3, deep: false });
            if (p.pos.y <= 0.15 && !landed) { landed = true; p.t = p.life; boom(V(p.pos.x, 0.2, p.pos.z), { s: 0.45 * s, kind: 'small' }); if (burn > 0) scorch(p.pos, 0.8 * s, burn + 0.8); done(); } } }, C.coreHeat, [0.75, 0.95]);
      })));
    }
    return Promise.all(all);
  }
  /** khối khổng lồ cho Mega (at là vector — khuôn đổi at thì khối đi theo) */
  /** CỘT chiêu dựng thẳng lên từ đất (đòn cỡ Mega): hạt bắn thẳng lên trời trong dur giây */
  function pillar(g, { dur = 0.6, s = 1, H = 5 } = {}) {
    return E.every(0.02 / Math.max(0.5, E.k), dur, () => flame(V(g.x + R(-0.3, 0.3) * s, 0.2, g.z + R(-0.3, 0.3) * s), { vel: V(R(-0.3, 0.3), H * R(1.4, 1.9), R(-0.3, 0.3)), s: 1.1 * s, life: R(0.45, 0.6), drag: 0.4, core: Math.random() < 0.3 }));
  }
  /** SÓNG TOẢ sát đất (đòn cỡ Mega): vòng hạt chạy toả ra từ g */
  function shock(g, { s = 1, n = 18, speed = 6 } = {}) {
    for (let i = 0; i < E.count(n); i++) { const an = (i / n) * Math.PI * 2 + R(-0.1, 0.1); flame(V(g.x, 0.3, g.z), { vel: V(Math.cos(an) * speed * s, R(0.4, 1), Math.sin(an) * speed * s), s: 1.1 * s, life: R(0.5, 0.7), drag: 2.2 }); }
  }
  function sun(at, { s = 1, dur = 2.0 } = {}) {
    const keep = (p) => p.pos.copy(at);
    for (let i = 0; i < 3; i++) two({ cell: C.core, pos: at.clone(), s: (1.3 + i * 0.3) * s, size: [(1.3 + i * 0.3) * s, (1.3 + i * 0.3) * s], spin: (i - 1) * 1.5 + 0.5, life: dur, erode: 0, fn: keep, pal: C.megaPal ?? C.pal }, [C.coreHeat[0], C.coreHeat[1] + 0.1], [0.75, 0.95]);
    glow(at, 4.2 * s, dur, { fn: keep, pal: C.megaPal ?? C.pal, dens: 0.9 });
    return E.every(0.014 / Math.max(0.5, E.k), dur, (u) => { const f = Math.min(1, u * 6, (1 - u) * 5); if (Math.random() > f) return;
      const d = V(R(-1, 1), R(-1, 1), R(-1, 1)).normalize(); bit(at.clone().addScaledVector(d, 0.8 * s), { vel: d.clone().multiplyScalar(R(1.6, 2.6) * s), drag: 2.2, s: s * 0.9, life: R(0.4, 0.6), align: true });
      if (Math.random() < 0.1) spark(at.clone().addScaledVector(d, 0.9 * s), { vel: d.clone().multiplyScalar(R(2, 3.5)) }); });
  }
  return { ball, charge, head, boom, lick, flame, spark, mote, punch, ground, scorch, trail, claws, blast, crack, jet, drops, sun, pillar, shock,
    smoke, embers, sparks, flash, glowGround, light: (p, e, h) => E.light(p, e, h), ring, bit, two, glow, cfg: C };
}
