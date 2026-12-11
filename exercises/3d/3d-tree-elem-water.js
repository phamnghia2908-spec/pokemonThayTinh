/**
 * 3d-tree-elem-water.js — VẬT HOẠ TIẾT hệ Nước (12/12/2026, cùng khung "chuyền tầng" thầy chốt 11/12 cho Lửa)
 *
 *    Nhẹ → VẬT (chất liệu)   ·   Vừa → góp TẦM (cận / xa) cho Nặng   ·   Nặng → góp NHỊP (liên hoàn / 1 đòn) cho Mega
 *
 *   Vuốt Nước          → blade    lưỡi nước trăng khuyết      Thuỷ Cầu            → orb       cầu nước gợn vòng
 *   Liên Quyền Nước    → crown    vương miện nước toé         Đạn Nước Liên Hoàn  → shuriken  phi tiêu nước 4 cánh
 *   Bổ Nhào Thác       → tear     giọt nước đuôi dài          Mưa Bão             → rain      giọt mưa hình giọt lệ
 *   Lướt Sóng          → curl     ngọn sóng cuộn              Bong Bóng Bay       → bubble    bong bóng có vệt sáng
 *
 *  Ô hình vẽ trong 3d-tree-water.js (ELEM_CELLS_WATER; vương miện dùng lại nhóm 'crown').
 *  Mỗi vật = 2 hạt cùng hình: lớp THÂN xanh (trộn thường) + lớp SÁNG (đốm bóng) → trông ướt, bóng như các hoạ tiết Nước đã duyệt.
 *  Khác Lửa: vật Nước CÓ TRỌNG LỰC (rơi, toé khi chạm đất, để gợn tròn) chứ không bốc lên.
 *  Chỉ là HÌNH ẢNH: không đổi sát thương. File Lửa không bị sửa.
 */
import { THREE } from './3d-core.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);

export const ELEM_OF = { w_claw: 'blade', w_combo: 'crown', w_dive: 'tear', w_glide: 'curl', w_ball: 'orb', w_volley: 'shuriken', w_rain: 'rain', w_swarm: 'bubble' };
export const ELEM_VN = { blade: 'lưỡi nước trăng khuyết', crown: 'vương miện nước', tear: 'giọt nước đuôi dài', curl: 'ngọn sóng cuộn', orb: 'cầu nước gợn vòng',
  shuriken: 'phi tiêu nước', rain: 'giọt mưa', bubble: 'bong bóng nước' };
const KINDS = Object.values(ELEM_OF);
const CELL = { blade: 'el_wblade', crown: 'crown', tear: 'el_tear', curl: 'el_curl', orb: 'el_orb', shuriken: 'el_shuriken', rain: 'el_rain', bubble: 'el_bubble' };
/** vật bay "mũi đi trước" (xoay theo hướng bay) */
const ALIGN = { blade: true, tear: true, rain: true };
/** cỡ gốc mỗi vật (to rõ: nhìn nhỏ vẫn nhận ra hình) */
const SIZE = { blade: [1.0, 0.8], crown: [1.0, 0.85], tear: [0.5, 1.25], curl: [0.95, 0.95], orb: [0.85, 0.85], shuriken: [0.95, 0.95], rain: [0.62, 0.95], bubble: [0.6, 0.6] };

/** vật của chiêu: lấy từ chiêu Nhẹ đã chọn (parts[1]); không có → bốc theo hạt giống */
export function elemKindOf(parts, seed = 0) {
  const L = parts && parts[1] && parts[1].R;
  return (L && ELEM_OF[L.key]) || KINDS[(seed >>> 0) % KINDS.length];
}

export function makeElem(c, kind) {
  const { E, art } = c, K = c.K || {};
  const camU = () => (E.camU || V(0, 1, 0));
  const ripple = (p, s = 0.5) => { if (K.rippleAt) K.rippleAt(V(p.x, 0, p.z), s); };
  /** 1 VẬT tại pos. o: vel, s, life, drag, acc (mặc định KHÔNG trọng lực; muốn rơi thì truyền acc), spin, rot, fn(p,dt,q), grow, flip (lật ngang) */
  function unit(pos, { vel = null, s = 1, life = 0.5, drag = 0, acc = null, spin = null, rot = null, fn = null, heat = 1.0, grow = true, flip = 1 } = {}) {
    const al = !!ALIGN[kind] && !!vel && vel.lengthSq() > 0.01;
    const [w, h] = SIZE[kind], k = 1.45 * s;
    const sp = spin ?? (kind === 'shuriken' ? R(9, 13) * (Math.random() < 0.5 ? -1 : 1) : kind === 'orb' ? R(-1.5, 1.5) : 0);
    const rt = rot ?? (al ? 0 : kind === 'shuriken' ? R(0, 6.28) : kind === 'bubble' || kind === 'curl' || kind === 'crown' ? 0 : R(-0.3, 0.3));
    const szf = kind === 'crown' ? (q) => Math.min(1, 0.35 + q * 4) * (1 + q * 0.15) : kind === 'bubble' ? (q) => { const t = Math.min(1, q * 5); return Math.max(0.2, 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2)); }
      : grow ? (q) => Math.min(1, 0.45 + q * 5) * (1 - q * 0.2) : null;
    const base = { cell: E.pick(CELL[kind]), pos: pos.clone(), vel: vel ? vel.clone() : V(), drag, acc, align: al, rot: rt, spin: sp, size: [w * k * flip, h * k], sz: szf, life, fn, erode: 0.25 };
    const bub = kind === 'bubble';
    const body = E.spawn({ ...base, layer: 'deep', heat: heat * (bub ? 1.85 : 1.12), dens: bub ? 1.0 : 0.62 });
    const hot = E.spawn({ ...base, heat: heat * (bub ? 1.35 : 1.15), occ: bub ? 0.05 : 0.1, dens: bub ? 1.0 : 0.8 });
    return hot || body;
  }
  /** vật rơi theo trọng lực, chạm đất → toé nhỏ + gợn (giọt mưa / giọt đuôi dài) */
  function fall(st, tgt, T, s, onLand) {
    let ok = false;
    unit(st, { s, life: T + 0.02, vel: V().subVectors(tgt, st).divideScalar(T), grow: false, fn: (p, dt, q) => {
      if (q > 0.96 && !ok) { ok = true; p.life = 0; if (K.crownAt) K.crownAt(V(tgt.x, 0, tgt.z), { s: 0.55 * s, life: 0.4 }); ripple(tgt, 0.55 * s);
        if (K.droplets && Math.random() < E.k) K.droplets(V(tgt.x, 0.1, tgt.z), { n: 3, s: 0.6, speed: 2, up: 2, land: false }); onLand && onLand(tgt); } } });
    return E.wait(T + 0.03);
  }
  const EL = {
    kind, vn: ELEM_VN[kind], unit,
    /** BUNG ra quanh at: n vật bay toả rồi rơi xuống (có trọng lực nhẹ) */
    burst(at, { n = 8, s = 0.9, speed = 3.2, up = 1.2, life = 0.6, plane = true } = {}) {
      const Rv = E.camR || V(1, 0, 0), U = camU();
      for (let i = 0; i < E.count(n); i++) { const a = (i / n) * Math.PI * 2 + R(-0.2, 0.2);
        const dir = plane ? V().addScaledVector(Rv, Math.cos(a)).addScaledVector(U, Math.sin(a)) : V(Math.cos(a), 0, Math.sin(a));
        unit(at.clone().addScaledVector(dir, 0.15), { vel: dir.multiplyScalar(speed * R(0.8, 1.15)).add(V(0, up, 0)), acc: V(0, -5, 0), s: s * R(0.85, 1.15), life: life * R(0.85, 1.15), drag: 1.6 }); }
      if (K.droplets) K.droplets(at, { n: Math.ceil(n / 2), s: 0.8, speed: speed * 0.9, up: 2.2 });
    },
    /** QUAY QUANH center() trong dur giây (lúc gồng): n vật xoay vòng, khép dần vào */
    orbit(center, dur, { n = 5, r = 0.65, s = 0.7, tight = 0.55 } = {}) {
      const Rv = E.camR || V(1, 0, 0), U = camU();
      for (let i = 0; i < n; i++) { const ph = (i / n) * Math.PI * 2;
        unit(center(), { s, life: dur, grow: true, fn: (p, dt, q) => { const a = ph + q * 9, rr = r * (1 - tight * q);
          p.pos.copy(center()).addScaledVector(Rv, Math.cos(a) * rr).addScaledVector(U, Math.sin(a) * rr * 0.8); p.vel.set(0, 0, 0); } }); }
    },
    /** DÒNG VẬT chảy từ a() tới b() trong dur giây */
    stream(a, b, dur, { rate = 22, s = 0.75, spread = 0.25, wob = 0.15 } = {}) {
      let acc = 0;
      return E.tween(dur, (u, dt) => { acc += dt; const st = 1 / (rate * Math.max(0.5, E.k));
        while (acc > st) { acc -= st; const A0 = a(), B0 = b(), off = V(R(-1, 1), R(-1, 1), R(-1, 1)).multiplyScalar(spread), ph = R(0, 6.28), L = 0.42;
          unit(A0, { s: s * R(0.85, 1.15), life: L, vel: V().subVectors(B0, A0).divideScalar(L), fn: (p, dt2, q) => { p.pos.lerpVectors(a(), b().add(off), q).add(V(0, Math.sin(q * 9 + ph) * wob, 0)); } }); } });
    },
    /** VÒNG VẬT quay quanh chân g trong dur giây (nhốt địch / hậu chấn) */
    ring(g, { r = 1.0, n = 8, s = 0.85, dur = 1.2, h = 0.6, dirn = 1, shrink = 0.25 } = {}) {
      for (let i = 0; i < n; i++) { const ph = (i / n) * Math.PI * 2, hh = h + (i % 2) * 0.45;
        unit(V(g.x, hh, g.z), { s, life: dur, grow: true,
          fn: (p, dt, q) => { const a = ph + q * 7 * dirn, rr = r * (1 - shrink * q); const np = V(g.x + Math.cos(a) * rr, hh + Math.sin(q * 6 + ph) * 0.08, g.z + Math.sin(a) * rr * 0.8);
            p.vel.subVectors(np, p.pos).divideScalar(Math.max(dt, 1e-3)); p.pos.copy(np); } }); }
    },
    /** RƠI VÃI vật phía sau thứ đang di chuyển pos() (rơi xuống theo trọng lực) */
    shed(pos, dur, { rate = 14, s = 0.6, back = null } = {}) {
      let acc = 0;
      return E.tween(dur, (u, dt) => { acc += dt; const st = 1 / (rate * Math.max(0.5, E.k));
        while (acc > st) { acc -= st; const v = (back ? back.clone().multiplyScalar(R(1, 2)) : V()).add(V(R(-0.5, 0.5), R(0.3, 1.0), R(-0.5, 0.5)));
          unit(pos().add(V(R(-0.15, 0.15), R(-0.15, 0.15), 0)), { s: s * R(0.8, 1.1), life: R(0.4, 0.6), vel: v, acc: V(0, -6, 0), drag: 1.5 }); } });
    },
    /** VẬT KHỔNG LỒ (Nặng / Mega): hiện to dần rồi vỡ thành giọt — chỗ nhìn rõ nhất "gốc" của chiêu */
    giant(at, { s = 4, dur = 0.9 } = {}) {
      const big = unit(at, { s, life: dur, grow: false, heat: 0.95, spin: kind === 'shuriken' ? 3 : kind === 'orb' ? 0.6 : 0, rot: ALIGN[kind] ? Math.PI : null,
        fn: (p, dt, q) => { if (q > 0.85 && !p._pop) { p._pop = 1; if (K.droplets) K.droplets(p.pos, { n: 10, s: 1.1, speed: 4.5, up: 2.5 }); } } });
      art.light && art.light(at, 16, dur * 0.6);
      E.spawn({ layer: 'glow', cell: 'glow', pos: at.clone(), s: s * 1.3, life: dur, heat: 0.62, dens: 0.6 });
      return big;
    },
    /** MƯA VẬT từ trời xuống quanh g */
    rainDown(g, { n = 8, r = 1.4, H = 4.2, s = 0.9, span = 0.5, onLand = null } = {}) {
      const all = [];
      for (let i = 0; i < E.count(n); i++) all.push(E.wait(R(0, span)).then(() => {
        const a = R(0, 6.28), rr = r * Math.sqrt(R(0.02, 1)), tgt = V(g.x + Math.cos(a) * rr, 0.1, g.z + Math.sin(a) * rr * 0.8);
        return fall(tgt.clone().add(V(R(-0.5, 0.5), H, R(-0.3, 0.3))), tgt, R(0.32, 0.42), s, onLand);
      }));
      return Promise.all(all);
    },
  };
  return EL;
}

/**
 * CHIÊU NHẸ mang vật của mình: bọc c.gather / c.hit / nét vẽ để vật hiện rõ
 *  gồng: vật xoay quanh · mỗi cú chạm: vật bung ra · cú cuối: 1 vật to · đường bay / nét chính của chiêu làm bằng vật
 */
export function decorateLight(c) {
  const kind = ELEM_OF[c.R.key]; if (!kind || c.mini) return;
  const EL = makeElem(c, kind), art0 = c.art, art = Object.create(art0), E = c.E, K = c.K || {};
  c.el = EL;
  const g0 = c.gather.bind(c);
  c.gather = (pos, o = {}) => { const dur = c.TM.charge / c.sp * (o.k || 1); EL.orbit(pos, dur, { n: 4, r: 0.6, s: 0.62 }); return g0(pos, o); };
  const h0 = c.hit.bind(c);
  c.hit = async (o = {}) => { const at = o.at || c.at(), fin = o.final !== false;
    if (!c.r.miss) { EL.burst(at, { n: fin ? 7 : 3, s: fin ? 0.8 : 0.58, speed: fin ? 3.2 : 2.3 }); if (fin) EL.unit(at, { s: 1.55, life: 0.45, grow: false }); }
    return h0(o); };
  if (kind === 'orb' || kind === 'shuriken') art.ball = (path, o = {}) => {   // khối bay = chính VẬT (cầu gợn / phi tiêu xoay)
    const d = o.dur ?? 0.45, s = o.s ?? 1;
    E.tween(d, (u) => { if (Math.random() < 0.55) { const p = path(u), p2 = path(Math.min(1, u + 0.03)); EL.unit(p, { s: s * (kind === 'orb' ? 0.95 : 1.1), life: 0.06, vel: V().subVectors(p2, p).divideScalar(Math.max(0.03 * d, 1e-3)), grow: false }); } });
    return art0.ball(path, kind === 'shuriken' ? { ...o, s: s * 0.6 } : o); };
  if (kind === 'bubble') art.mote = (pos, s = 0.5, o = {}) => { if (Math.random() < 0.35) EL.unit(pos, { s: s * 2.0, life: 0.07, grow: false, vel: o.vel || null }); return art0.mote(pos, s * 0.55, o); };
  if (kind === 'curl') art.trail = (path, o = {}) => {   // dải đuôi rắc NGỌN SÓNG CUỘN
    let acc = 0; const d = o.dur ?? 1, sd = c.dir && E.camR ? Math.sign(c.dir.dot(E.camR)) || 1 : 1;
    E.tween(d, (u, dt) => { acc += dt; if (acc > 0.055) { acc = 0; EL.unit(path(u), { s: 1.05 * (o.s || 1), life: R(0.45, 0.65), vel: V(R(-0.3, 0.3), R(-0.2, 0.3), 0), acc: V(0, -2.5, 0), drag: 1.5, flip: sd }); } });
    return art0.trail(path, o); };
  if (kind === 'blade') art.claws = (at, o = {}) => { const s = o.s || 1, n = o.n || 3, tilt = o.tilt ?? -0.55, gap = o.gap || 0.42;
    for (let i = 0; i < n; i++) E.wait(i * 0.07).then(() => { const off = (i - (n - 1) / 2) * gap * s;
      EL.unit(at.clone().addScaledVector(E.camR, off * Math.cos(tilt)).addScaledVector(E.camU, -off * Math.sin(tilt) * 0.3), { s: 1.45 * s, life: 0.45, rot: tilt + Math.PI / 2, grow: true }); });
    return art0.claws(at, o); };
  if (kind === 'crown') art.punch = (at, o = {}) => { EL.unit(at.clone().add(V(0, -0.15, 0)), { s: 1.25 * (o.s || 1), life: 0.35 }); return art0.punch(at, o); };
  if (kind === 'rain') art.drops = (cn, o = {}) => EL.rainDown(cn, { n: o.n ?? 10, r: o.r ?? 1.8, H: o.H ?? 4.5, s: 1.0 * (o.s || 1), span: o.span ?? 1.0,
    onLand: (p) => { if (Math.random() < 0.35 && K.puddleAt) K.puddleAt(V(p.x, 0, p.z), { s: 0.3, life: 1.2 }); } });
  if (kind === 'tear') art.crack = (g, o = {}) => { EL.rainDown(g, { n: 3, r: 0.6, H: 3.6, s: 1.1, span: 0.15 }); return art0.crack(g, o); };
  c.art = art;
}
