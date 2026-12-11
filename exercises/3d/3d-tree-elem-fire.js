/**
 * 3d-tree-elem-fire.js — VẬT HOẠ TIẾT hệ Lửa (thầy chốt 11/12/2026)
 *
 *  Mỗi chiêu Nhẹ mang 1 VẬT có hình riêng (nhìn nhỏ vẫn nhận ra). Vật đó là "VIÊN GẠCH" xây chiêu trên:
 *    Nhẹ → VẬT (chất liệu)   ·   Vừa → góp TẦM (cận / xa) cho Nặng   ·   Nặng → góp NHỊP (liên hoàn / 1 đòn) cho Mega
 *    Mega mang cả vật + tầm + nhịp, lúc nổ có 1 VẬT KHỔNG LỒ trùm sân.
 *
 *   Cào Lửa        → crescent  móng lửa lưỡi liềm        Hoả Cầu        → orb      cầu lửa xoắn
 *   Liên Quyền Lửa → star      sao chớp 4 cánh           Đạn Lửa L.Hoàn → bullet   đạn lửa nhọn
 *   Bổ Nhào Lửa    → meteor    sao băng lửa đuôi dài      Mưa Hoả Tiễn   → arrow    mũi tên lửa
 *   Lượn Lửa       → flower    HOA LỬA 5 cánh             Đom Đóm Lửa    → firefly  đom đóm lửa có cánh
 *
 *  Ô hình (el_flower, el_crescent, el_star, el_arrow, el_bullet, el_firefly) vẽ trong 3d-tree-fire.js (ELEM_CELLS).
 *  Mỗi vật = 1 hạt lớp THÂN (trộn thường → rõ hình trên nền sáng) + 1 hạt lớp SÁNG (lõi vàng) đi cùng nhau.
 *  Chỉ là HÌNH ẢNH: không đổi sát thương.
 */
import { THREE } from './3d-core.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);

export const ELEM_OF = { f_claw: 'crescent', f_combo: 'star', f_dive: 'meteor', f_glide: 'flower', f_ball: 'orb', f_volley: 'bullet', f_rain: 'arrow', f_swarm: 'firefly' };
export const ELEM_VN = { crescent: 'móng lửa lưỡi liềm', star: 'sao chớp 4 cánh', meteor: 'sao băng lửa', flower: 'hoa lửa', orb: 'cầu lửa xoắn', bullet: 'đạn lửa nhọn', arrow: 'mũi tên lửa', firefly: 'đom đóm lửa' };
const KINDS = Object.values(ELEM_OF);
const CELL = { crescent: 'el_crescent', star: 'el_star', flower: 'el_flower', arrow: 'el_arrow', bullet: 'el_bullet', firefly: 'el_firefly' };
/** vật nào bay "mũi đi trước" (xoay theo hướng bay) */
const ALIGN = { crescent: true, arrow: true, bullet: true };

/** vật của chiêu: lấy từ chiêu Nhẹ đã chọn (parts[1]); không có (quái / trang thử không kế thừa) → bốc theo hạt giống */
export function elemKindOf(parts, seed = 0) {
  const L = parts && parts[1] && parts[1].R;
  return (L && ELEM_OF[L.key]) || KINDS[(seed >>> 0) % KINDS.length];
}

export function makeElem(c, kind) {
  const { E, art } = c;
  const camU = () => (E.camU || V(0, 1, 0));
  /** 1 VẬT tại pos. o: vel, s, life, drag, acc, spin, rot, fn(p,dt,q) (dời cả cặp hạt), grow (to dần lúc mới hiện) */
  function unit(pos, { vel = null, s = 1, life = 0.5, drag = 0, acc = null, spin = null, rot = null, fn = null, heat = 1.1, grow = true } = {}) {
    if (kind === 'meteor') return meteor(pos, { vel, s: s * 1.3, life, drag, acc, fn });
    if (kind === 'orb') return orb(pos, { vel, s: s * 1.3, life, drag, acc, fn });
    const cell = CELL[kind], al = !!ALIGN[kind] && !!vel && vel.lengthSq() > 0.01;
    const sz0 = (kind === 'firefly' ? 0.62 : kind === 'arrow' ? 0.7 : 0.6) * 1.5;   // to rõ: nhìn nhỏ vẫn nhận ra hình
    const sp = spin ?? (kind === 'flower' ? R(1.5, 3) * (Math.random() < 0.5 ? -1 : 1) : kind === 'star' ? R(4, 7) : 0);
    const rt = rot ?? (al ? 0 : kind === 'firefly' ? R(-0.3, 0.3) : R(0, 6.28));
    const size = kind === 'arrow' ? [0.5 * sz0 * s, 1.15 * sz0 * s] : kind === 'bullet' ? [0.55 * sz0 * s, 0.95 * sz0 * s] : [sz0 * s, sz0 * s];
    const szf = kind === 'star' ? (q) => (q < 0.25 ? 0.4 + q * 2.6 : 1.05 - (q - 0.25) * 0.6) : grow ? (q) => Math.min(1, 0.45 + q * 5) * (1 - q * 0.25) : null;
    const base = { cell, pos: pos.clone(), vel: vel ? vel.clone() : V(), drag, acc, align: al, rot: rt, spin: sp, size, sz: szf, life, fn };
    const body = E.spawn({ ...base, layer: 'deep', heat: 1.0, occ: 0.6, erode: 0.25 });
    const hot = E.spawn({ ...base, heat, occ: 0.25, erode: 0.2 });
    if (kind === 'firefly' && Math.random() < 0.3) E.spawn({ layer: 'glow', cell: 'glow', pos: pos.clone(), vel: vel ? vel.clone() : V(), drag, acc, s: 0.9 * s * sz0, life: life * 0.9, heat: 0.8, dens: 0.35, fn });
    return hot || body;
  }
  /** sao băng: đầu tròn nóng + đuôi vệt dài (xoay theo hướng bay) */
  function meteor(pos, { vel, s, life, drag, acc, fn }) {
    const v = vel && vel.lengthSq() > 0.01 ? vel.clone() : camU().clone().multiplyScalar(-3).add(V(1.2, 0, 0));
    const base = { pos: pos.clone(), vel: v, drag, acc, life, fn };
    E.spawn({ ...base, layer: 'deep', cell: 'wispT', align: true, rot: Math.PI, size: [0.45 * s, 1.5 * s], heat: 1.0, occ: 0.55, erode: 0.4 });
    E.spawn({ ...base, cell: 'streak', align: true, rot: Math.PI, size: [0.42 * s, 1.7 * s], heat: 1.15, occ: 0.2, erode: 0.3 });
    return E.spawn({ ...base, cell: 'blob1', s: 0.42 * s, spin: 6, heat: 1.32, occ: 0.4, erode: 0 });
  }
  /** cầu lửa xoắn: lõi + vành xoay */
  function orb(pos, { vel, s, life, drag, acc, fn }) {
    const base = { pos: pos.clone(), vel: vel ? vel.clone() : V(), drag, acc, life, fn };
    E.spawn({ ...base, layer: 'deep', cell: 'blob2', s: 0.6 * s, spin: 5, heat: 1.0, occ: 0.6, erode: 0.2 });
    E.spawn({ ...base, cell: 'ring', s: 0.8 * s, spin: 9, heat: 0.95, occ: 0.2, erode: 0.3 });
    return E.spawn({ ...base, cell: 'blob1', s: 0.38 * s, spin: -7, heat: 1.3, occ: 0.4, erode: 0 });
  }
  const EL = {
    kind, vn: ELEM_VN[kind], unit,
    /** BUNG ra quanh at: n vật bay toả (vật nhọn bay mũi ra ngoài) */
    burst(at, { n = 8, s = 0.9, speed = 3.2, up = 0.8, life = 0.55, plane = true } = {}) {
      const Rv = E.camR || V(1, 0, 0), U = camU();
      for (let i = 0; i < E.count(n); i++) { const a = (i / n) * Math.PI * 2 + R(-0.2, 0.2);
        const dir = plane ? V().addScaledVector(Rv, Math.cos(a)).addScaledVector(U, Math.sin(a)) : V(Math.cos(a), 0, Math.sin(a));
        unit(at.clone().addScaledVector(dir, 0.15), { vel: dir.multiplyScalar(speed * R(0.8, 1.15)).add(V(0, up, 0)), s: s * R(0.85, 1.15), life: life * R(0.85, 1.15), drag: 2.2 }); }
    },
    /** QUAY QUANH center() trong dur giây (lúc gồng): n vật xoay vòng, khép dần vào */
    orbit(center, dur, { n = 5, r = 0.65, s = 0.7, tight = 0.55 } = {}) {
      const Rv = E.camR || V(1, 0, 0), U = camU();
      for (let i = 0; i < n; i++) { const ph = (i / n) * Math.PI * 2;
        unit(center(), { s, life: dur, grow: true, fn: (p, dt, q) => { const a = ph + q * 9, rr = r * (1 - tight * q);
          p.pos.copy(center()).addScaledVector(Rv, Math.cos(a) * rr).addScaledVector(U, Math.sin(a) * rr * 0.8); p.vel.set(0, 0, 0); } }); }
    },
    /** DÒNG VẬT chảy từ a() tới b() trong dur giây (luồng phun làm bằng vật) */
    stream(a, b, dur, { rate = 22, s = 0.75, spread = 0.25, wob = 0.15 } = {}) {
      let acc = 0;
      return E.tween(dur, (u, dt) => { acc += dt; const st = 1 / (rate * Math.max(0.5, E.k));
        while (acc > st) { acc -= st; const A0 = a(), B0 = b(), off = V(R(-1, 1), R(-1, 1), R(-1, 1)).multiplyScalar(spread), ph = R(0, 6.28), L = 0.42;
          unit(A0, { s: s * R(0.85, 1.15), life: L, vel: V().subVectors(B0, A0).divideScalar(L), fn: (p, dt2, q) => { p.pos.lerpVectors(a(), b().add(off), q).add(V(0, Math.sin(q * 9 + ph) * wob, 0)); } }); } });
    },
    /** VÒNG VẬT quay quanh chân g trong dur giây (nhốt địch) */
    ring(g, { r = 1.0, n = 8, s = 0.85, dur = 1.2, h = 0.6, dirn = 1, shrink = 0.25 } = {}) {
      for (let i = 0; i < n; i++) { const ph = (i / n) * Math.PI * 2, hh = h + (i % 2) * 0.45;
        unit(V(g.x, hh, g.z), { s, life: dur, grow: true, rot: kind === 'arrow' || kind === 'bullet' ? null : undefined,
          fn: (p, dt, q) => { const a = ph + q * 7 * dirn, rr = r * (1 - shrink * q); const np = V(g.x + Math.cos(a) * rr, hh + Math.sin(q * 6 + ph) * 0.08, g.z + Math.sin(a) * rr * 0.8);
            p.vel.subVectors(np, p.pos).divideScalar(Math.max(dt, 1e-3)); p.pos.copy(np); } }); }
    },
    /** RƠI VÃI vật phía sau thứ đang di chuyển pos() trong dur giây */
    shed(pos, dur, { rate = 14, s = 0.6, back = null } = {}) {
      let acc = 0;
      return E.tween(dur, (u, dt) => { acc += dt; const st = 1 / (rate * Math.max(0.5, E.k));
        while (acc > st) { acc -= st; const v = (back ? back.clone().multiplyScalar(R(1, 2)) : V()).add(V(R(-0.5, 0.5), R(0.4, 1.2), R(-0.5, 0.5)));
          unit(pos().add(V(R(-0.15, 0.15), R(-0.15, 0.15), 0)), { s: s * R(0.8, 1.1), life: R(0.35, 0.55), vel: v, drag: 2 }); } });
    },
    /** VẬT KHỔNG LỒ (Nặng / Mega): hiện to dần rồi tan — chỗ nhìn rõ nhất "gốc" của chiêu */
    giant(at, { s = 4, dur = 0.9 } = {}) {
      const big = unit(at, { s, life: dur, grow: false, heat: 0.92, spin: kind === 'flower' ? 1.2 : kind === 'star' ? 2.5 : 0, rot: ALIGN[kind] ? (kind === 'crescent' ? 0 : 0) : null });
      art.light && art.light(at, 18, dur * 0.6);
      E.spawn({ layer: 'glow', cell: 'glow', pos: at.clone(), s: s * 1.4, life: dur, heat: 0.9, dens: 0.75 });
      return big;
    },
    /** MƯA VẬT từ trời xuống quanh g (Mưa Hoả Tiễn / sao băng) */
    rainDown(g, { n = 8, r = 1.4, H = 4.2, s = 0.9, span = 0.5, onLand = null } = {}) {
      const all = [];
      for (let i = 0; i < E.count(n); i++) all.push(E.wait(R(0, span)).then(() => new Promise((done) => {
        const a = R(0, 6.28), rr = r * Math.sqrt(R(0.02, 1)), tgt = V(g.x + Math.cos(a) * rr, 0.1, g.z + Math.sin(a) * rr * 0.8);
        const st = tgt.clone().add(V(R(-0.8, 0.8), H, R(-0.3, 0.3))), T = R(0.32, 0.42);
        let ok = false;
        unit(st, { s, life: T, vel: V().subVectors(tgt, st).divideScalar(T), grow: false, fn: (p, dt, q) => { if (q > 0.97 && !ok) { ok = true; art.flash(tgt, 0.35, 0.12); art.flame(tgt.clone(), { vel: V(0, 2, 0), s: 0.8, life: 0.35, core: true }); onLand && onLand(tgt); done(); } } });
        E.wait(T + 0.05).then(() => { if (!ok) { ok = true; done(); } });
      })));
      return Promise.all(all);
    },
  };
  return EL;
}

/**
 * CHIÊU NHẸ mang vật của mình (thầy chốt 11/12: "sửa ngay tại chiêu Nhẹ"): bọc c.gather / c.hit / nét vẽ để vật hiện rõ
 *  gồng: vật xoay quanh · mỗi cú chạm: vật bung ra · cú cuối: 1 vật to · đường bay của chiêu cũng làm bằng vật
 */
export function decorateLight(c) {
  const kind = ELEM_OF[c.R.key]; if (!kind || c.mini) return;
  const EL = makeElem(c, kind), art0 = c.art, art = Object.create(art0), E = c.E;
  c.el = EL;
  const g0 = c.gather.bind(c);
  c.gather = (pos, o = {}) => { const dur = c.TM.charge / c.sp * (o.k || 1); EL.orbit(pos, dur, { n: 4, r: 0.6, s: 0.65 }); return g0(pos, o); };
  const h0 = c.hit.bind(c);
  c.hit = async (o = {}) => { const at = o.at || c.at(), fin = o.final !== false;
    if (!c.r.miss) { EL.burst(at, { n: fin ? 7 : 3, s: fin ? 0.85 : 0.6, speed: fin ? 3.4 : 2.4 }); if (fin) EL.unit(at, { s: 1.6, life: 0.45, grow: false }); }
    return h0(o); };
  // đường bay / nét chính làm bằng vật
  if (kind === 'orb' || kind === 'bullet' || kind === 'meteor') art.ball = (path, o = {}) => {
    const d = o.dur ?? 0.45, s = o.s ?? 1;
    E.tween(d, (u, dt) => { if (Math.random() < 0.6) { const p = path(u), p2 = path(Math.min(1, u + 0.03)); EL.unit(p, { s: s * (kind === 'orb' ? 0.9 : 1.4), life: 0.06, vel: V().subVectors(p2, p).divideScalar(Math.max(0.03 * d, 1e-3)), grow: false }); } });
    return art0.ball(path, kind === 'bullet' ? { ...o, s: s * 0.7 } : o); };
  if (kind === 'firefly') art.mote = (pos, s = 0.5, o = {}) => { if (Math.random() < 0.35) EL.unit(pos, { s: s * 2.2, life: 0.07, grow: false, vel: o.vel || null }); return art0.mote(pos, s * 0.55, o); };
  if (kind === 'flower') art.trail = (path, o = {}) => {
    let acc = 0; const d = o.dur ?? 1; E.tween(d, (u, dt) => { acc += dt; if (acc > 0.05) { acc = 0; EL.unit(path(u), { s: 1.1 * (o.s || 1), life: R(0.5, 0.7), vel: V(R(-0.3, 0.3), R(0.2, 0.6), 0), drag: 1.5 }); } });
    return art0.trail(path, o); };
  if (kind === 'crescent') art.claws = (at, o = {}) => { const s = o.s || 1, n = o.n || 3, tilt = o.tilt ?? -0.55, gap = o.gap || 0.42;
    for (let i = 0; i < n; i++) E.wait(i * 0.07).then(() => { const off = (i - (n - 1) / 2) * gap * s;
      EL.unit(at.clone().addScaledVector(E.camR, off * Math.cos(tilt)).addScaledVector(E.camU, -off * Math.sin(tilt) * 0.3), { s: 1.5 * s, life: 0.45, rot: tilt + Math.PI / 2, grow: true }); });
    return art0.claws(at, o); };
  if (kind === 'star') art.punch = (at, o = {}) => { EL.unit(at, { s: 1.3 * (o.s || 1), life: 0.3, grow: true }); return art0.punch(at, o); };
  if (kind === 'arrow') art.drops = (cn, o = {}) => EL.rainDown(cn, { n: o.n ?? 10, r: o.r ?? 1.8, H: o.H ?? 4.5, s: 1.15 * (o.s || 1), span: o.span ?? 1.0,
    onLand: (p) => { if ((o.burn ?? 0.9) > 0 && Math.random() < 0.5) art0.ground(V(p.x, 0, p.z), { r: 0.05, n: 1, dur: 0.6, s: 0.5 }); } });
  if (kind === 'meteor') art.crack = (g, o = {}) => { EL.rainDown(g, { n: 3, r: 0.6, H: 3.6, s: 1.1, span: 0.15 }); return art0.crack(g, o); };
  c.art = art;
}
