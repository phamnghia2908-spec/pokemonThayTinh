/**
 * 3d-tree-recipe-fire.js — CÔNG THỨC 15 CHIÊU HỆ LỬA (09/12/2026)
 *
 *  Cây Lửa (thầy chốt 07–08/12): Nhẹ 8 (4 cận + 4 xa) · Vừa 4 (2 + 2) · Nặng 2 (1 + 1) · Mega 1.
 *  Mỗi chiêu chỉ là BẢNG DỮ LIỆU: khuôn nào (shape) + tham số cố định (params) + ô ngẫu nhiên (slots) + hiếm (rare) + lõi (core, ghi bằng lời).
 *  Phần vẽ: fireArt(F) = bộ "nét vẽ" Lửa (dùng hoạ tiết đã duyệt trong 3d-tree-fire.js) mà khuôn chiêu gọi tới.
 *  Hệ khác làm y hệt: 1 file 3d-tree-recipe-<hệ>.js (nét vẽ của hệ + 15 công thức).
 */
import { THREE } from './3d-core.js';
import { SHAPES } from './3d-tree-skill-shapes.js';
import * as SIG from './3d-tree-sig-fire.js';
import { decorateLight } from './3d-tree-elem-fire.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ═════════════ NÉT VẼ HỆ LỬA (khuôn chiêu gọi các hàm này) ═════════════
export function fireArt(F) {
  const { E, K } = F, R = (a, b) => a + Math.random() * (b - a), pick = (a) => a[(Math.random() * a.length) | 0];
  /** quả cầu lửa bay theo path(u); CHỮ KÝ Hoả Cầu: 2 dải tàn xoắn quanh cầu (tail = số tàn) */
  function ball(path, { s = 1, dur = 0.45, spin = 1, tail = 9, light = 1 } = {}) {
    const a = path(0), cores = [];
    for (let i = 0; i < 3; i++) cores.push(E.spawn({ cell: i ? 'blob2' : 'blob1', pos: a.clone(), s: (0.95 - i * 0.12) * s, spin: ((i - 1) * 4 + 2) * spin, life: dur + 0.06, heat: 1.35 - i * 0.05, occ: 0.4, erode: 0 }));
    const halo = E.spawn({ layer: 'glow', cell: 'glow', pos: a.clone(), s: 2.6 * s, life: dur + 0.06, heat: 0.85, dens: 0.8, fn: (p) => { p.t = Math.min(p.t, p.life * 0.3); } });
    const prev = a.clone(), vel = V(); let acc = 0, accT = 0, ph = 0;
    const kill = () => { if (halo) { halo.fn = null; halo.life = 0; } cores.forEach((c) => c && (c.life = 0)); };
    return E.tween(dur, (u, dt) => {
      const pos = path(u);
      vel.copy(pos).sub(prev).divideScalar(Math.max(dt, 1e-3)); prev.copy(pos);
      cores.forEach((c, i) => c && c.pos.copy(pos).add(V(Math.sin(E.time * 20 + i * 2) * 0.05, Math.cos(E.time * 17 + i) * 0.05, 0)));
      if (halo) halo.pos.copy(pos);
      acc += dt; accT += dt; ph += dt * 26 * spin;
      const step = 0.014 / Math.max(0.45, E.k) / light;
      while (acc > step) {
        acc -= step;
        E.spawn({ cell: pick(['wispT', 'wisp', 'blob']), pos: pos.clone().add(V(R(-0.15, 0.15), R(-0.15, 0.15), R(-0.15, 0.15)).multiplyScalar(s)),
          vel: vel.clone().multiplyScalar(-0.08).add(V(0, 0.8, 0)), size: [0.85 * s, 1.3 * s], align: true, rot: Math.PI, sz: (q) => 1 - q * 0.4,
          life: R(0.22, 0.4), heat: R(0.9, 1.1), occ: 0.5, erode: 0.95 });
        if (Math.random() < 0.1) K.smoke(pos, { n: 1, s: 0.55 * s, warm: 0.7, life: [0.8, 1.2] });
      }
      const tstep = dur / Math.max(4, tail * 2);
      while (accT > tstep) {
        accT -= tstep;
        const d = vel.clone().normalize(), n1 = V(0, 1, 0).cross(d).normalize(), n2 = d.clone().cross(n1);
        for (const off of [0, Math.PI]) {
          const r = 0.32 * s, q = pos.clone().addScaledVector(n1, Math.cos(ph + off) * r).addScaledVector(n2, Math.sin(ph + off) * r);
          E.spawn({ cell: 'spark', pos: q, vel: d.clone().multiplyScalar(-0.6).add(V(0, 0.5, 0)), drag: 1.2, buoy: 0.3, s: R(0.09, 0.14), stretch: 0.05, life: R(0.45, 0.8), heat: R(1.3, 1.45), occ: 0.1, erode: 0.2 });
        }
      }
    }).then(kill);
  }
  /** tụ lửa ở follow() trong dur giây: lõi lớn dần + lưỡi lửa hút vào */
  function charge(follow, dur, { s = 1, spin = 1 } = {}) {
    if (dur <= 0) return Promise.resolve();
    const at = follow();
    E.spawn({ cell: 'blob1', pos: at.clone(), s: 1.05 * s, sz: (u) => 0.15 + Math.min(1, u * 1.2) * 0.85, spin: 3 * spin, life: dur + 0.05, heat: 1.35, occ: 0.4, erode: 0, fn: (p) => { p.pos.copy(follow()); } });
    E.spawn({ layer: 'glow', cell: 'glow', pos: at.clone(), s: 2.4 * s, sz: (u) => 0.3 + u * 0.7, life: dur + 0.05, heat: 0.85, dens: 0.8, fn: (p) => { p.pos.copy(follow()); } });
    return E.every(0.03, dur, () => { const p = follow(), d = V(R(-1, 1), R(-0.6, 1), R(-1, 1)).normalize();
      E.spawn({ cell: 'wispT', pos: p.clone().addScaledVector(d, 1.0 * s), vel: d.clone().multiplyScalar(-3.2 * s), align: true, size: [0.3 * s, 0.6 * s], life: 0.28, heat: 1.1, occ: 0.25, erode: 1 }); });
  }
  /** đầu lửa bám theo follow() (sao chổi): khối lửa + quầng */
  function head(follow, dur, { s = 1 } = {}) {
    const at = follow();
    for (let i = 0; i < 2; i++) E.spawn({ cell: i ? 'blob2' : 'blob1', pos: at.clone(), s: (1.1 - i * 0.15) * s, spin: 3 - i * 6, life: dur, heat: 1.3, occ: 0.45, erode: 0, fn: (p) => p.pos.copy(follow()) });
    const halo = E.spawn({ layer: 'glow', cell: 'glow', pos: at.clone(), s: 2.8 * s, life: dur, heat: 0.88, dens: 0.9, fn: (p) => { p.pos.copy(follow()); p.t = Math.min(p.t, p.life * 0.3); } });
    const kill = () => { if (halo) { halo.fn = null; halo.life = 0; } };   // 11/12: quầng trước đây không bao giờ tắt (sáng mãi quanh con)
    return E.every(0.02, dur, () => { const p = follow(); E.spawn({ cell: pick(['wispT', 'wisp']), pos: p.clone().add(V(R(-0.3, 0.3), R(-0.3, 0.3), R(-0.3, 0.3)).multiplyScalar(s)), vel: V(R(-0.4, 0.4), 2.2, R(-0.4, 0.4)), size: [0.9 * s, 1.3 * s], life: R(0.25, 0.4), heat: 1.1, occ: 0.45, erode: 0.95 }); }).then(kill);
  }
  /** nổ: round tròn · cone toé nón ra sau · small nổ nhỏ */
  function boom(at, { s = 1, dir = null, kind = 'round' } = {}) {
    if (kind === 'small') { K.flash(at, 0.5 * s, 0.2); for (let i = 0; i < E.count(2); i++) E.spawn({ cell: 'blob', pos: at.clone(), s: 1.3 * s, sz: (u) => 0.4 + Math.sqrt(u) * 1.2, spin: R(-2, 2), life: R(0.3, 0.42), heat: 1.25, occ: 0.6, erode: 0.95 });
      K.sparks(at, { n: 6, s: 0.7 * Math.max(0.6, s), dir }); K.smoke(at, { n: 1, s: 0.7 * s, warm: 0.8, life: [0.9, 1.3] }); return; }
    if (kind === 'cone') { K.burst(at, { s, dir, smokeN: 3 }); K.sparks(at, { n: 14, s: 1.2, dir }); if (dir) K.embers(at.clone().addScaledVector(dir, 0.5), { n: 8, speed: 2.4 }); return; }
    K.burst(at, { s, dir, smokeN: 4 });
  }
  /** lưỡi lửa đứng tại chỗ (1 lần) */
  const lick = (g, { s = 1 } = {}) => K.lick(g, { s });
  /** 1 hạt lửa tự do (khuôn tự điều khiển: lốc xoáy, cột lửa…) */
  function flame(pos, { vel = V(), s = 1, deep = false, life = 0.5, drag = 0, fn = null, core = false } = {}) {
    E.spawn({ layer: deep ? 'deep' : 'fire', cell: core ? pick(['blob', 'wispT']) : 'wisp', pos, vel, drag, buoy: fn ? 0 : 0.8, size: deep ? [1.15 * s, 1.6 * s] : [0.85 * s, 1.2 * s], rot: R(-0.15, 0.15),
      sz: (q) => 0.75 + q * 0.6, life, heat: deep ? R(0.95, 1.1) : R(1.0, 1.15), occ: core ? 0.55 : 0.3, erode: 0.85, fn });
  }
  function spark(pos, { vel = V(0, 0.6, 0), life = R(0.4, 0.8), fn = null } = {}) {
    E.spawn({ cell: 'spark', pos: pos.clone(), vel, drag: 1, buoy: 0.3, s: R(0.07, 0.12), stretch: 0.05, life, heat: R(1.25, 1.45), occ: 0.1, erode: 0.2, fn });
  }
  /** đốm lửa (đom đóm): 1 khung = 1 chấm sáng ngắn → tự thành vệt */
  /** ĐOM ĐÓM LỬA (gọi mỗi khung): quả lửa nhỏ lõi cam (không trắng chói) + lưỡi lửa 2 lớp bốc ngược + quầng NHẤP NHÁY như đom đóm.
   *  ph = pha nhấp nháy riêng của từng con; fly = đang lao (đuôi lửa dày, kéo dài theo hướng bay) */
  function mote(pos, s = 0.5, { ph = 0, fly = false, vel = null } = {}) {
    const blink = 0.75 + 0.25 * Math.sin(E.time * 11 + ph * 7);
    E.spawn({ cell: 'blob2', pos: pos.clone(), s: 0.9 * s * blink, spin: 5, life: 0.06, heat: 1.18, occ: 0.55, erode: 0 });
    E.spawn({ cell: 'blob1', pos: pos.clone(), s: 0.5 * s, spin: -4, life: 0.06, heat: 1.32, occ: 0.4, erode: 0 });
    E.spawn({ layer: 'glow', cell: 'glow', pos: pos.clone(), s: 2.4 * s * blink, life: 0.06, heat: 0.84, dens: 0.55 + 0.35 * blink });
    const back = vel ? vel.clone().multiplyScalar(-0.25) : V(0, 0, 0);
    const k = fly ? 2 : 1;
    for (let i = 0; i < k; i++) if (Math.random() < (fly ? 0.9 : 0.6)) {
      const deep = Math.random() < 0.45;
      E.spawn({ layer: deep ? 'deep' : 'fire', cell: deep ? 'wisp' : 'wispT', pos: pos.clone().add(V(R(-0.06, 0.06), R(-0.04, 0.06), R(-0.06, 0.06))), vel: back.clone().add(V(R(-0.25, 0.25), R(0.9, 1.5), R(-0.25, 0.25))), buoy: 0.8, drag: 1.2,
        size: deep ? [0.75 * s, 1.0 * s] : [0.6 * s, 0.85 * s], sz: (q) => (0.7 + 0.5 * Math.sqrt(q)) * (1 - q * 0.5), life: fly ? R(0.28, 0.42) : R(0.22, 0.34), heat: deep ? 1.0 : R(1.05, 1.18), occ: 0.35, erode: 0.9 });
    }
    if (Math.random() < (fly ? 0.35 : 0.12)) K.embers(pos, { n: 1, s: 0.8, speed: 0.5 });
  }
  /** cú đấm: nổ nhỏ + tia văng theo hướng đấm */
  function punch(at, { s = 1, dir = null } = {}) {
    K.flash(at, 0.55 * s, 0.14);
    E.spawn({ cell: 'blob', pos: at.clone(), s: 1.1 * s, sz: (u) => 0.4 + Math.sqrt(u) * 1.1, spin: R(-3, 3), life: 0.3, heat: 1.3, occ: 0.55, erode: 0.95 });
    K.sparks(at, { n: 5, s: 0.8 * s, dir }); if (Math.random() < 0.5) K.embers(at, { n: 2, speed: 1.4 });
  }
  /** CỘT chiêu dựng thẳng lên từ đất (đòn cỡ Mega): hạt bắn thẳng lên trời trong dur giây */
  function pillar(g, { dur = 0.6, s = 1, H = 5 } = {}) {
    return E.every(0.02 / Math.max(0.5, E.k), dur, () => flame(V(g.x + R(-0.3, 0.3) * s, 0.2, g.z + R(-0.3, 0.3) * s), { vel: V(R(-0.3, 0.3), H * R(1.4, 1.9), R(-0.3, 0.3)), s: 1.1 * s, life: R(0.45, 0.6), drag: 0.4, core: Math.random() < 0.3 }));
  }
  /** SÓNG TOẢ sát đất (đòn cỡ Mega): vòng hạt chạy toả ra từ g */
  function shock(g, { s = 1, n = 18, speed = 6 } = {}) {
    for (let i = 0; i < E.count(n); i++) { const an = (i / n) * Math.PI * 2 + R(-0.1, 0.1); flame(V(g.x, 0.3, g.z), { vel: V(Math.cos(an) * speed * s, R(0.4, 1), Math.sin(an) * speed * s), s: 1.1 * s, life: R(0.5, 0.7), drag: 2.2 }); }
  }
  return {
    ball, charge, head, boom, lick, flame, spark, mote, punch, pillar, shock,
    ground: (g, o) => K.groundFires(g, o),
    scorch: (g, s = 1, life = 2.5) => E.spawn({ cell: 'scorch', layer: 'smoke', pos: V(g.x, 0.03, g.z), flat: true, s, life, heat: 0.4, dens: 0.55, erode: 0.6 }),
    trail: (path, o) => K.trail(path, o),
    claws: (at, o) => K.claws(at, o),
    blast: (g, o) => K.billowBlast(g, o),
    crack: (g, o) => K.crackGlow(g, o),
    jet: (a, b, o) => K.jet(a, b, o),
    drops: (cn, o) => K.drops(cn, o),
    sun: (at, o) => K.sunCore(at, o),
    smoke: (at, o) => K.smoke(at, o), embers: (at, o) => K.embers(at, o), sparks: (at, o) => K.sparks(at, o),
    flash: (at, s, life) => K.flash(at, s, life), glowGround: (g, o) => K.groundGlow(g, o), light: (p, e, h) => E.light(p, e, h),
  };
}

// ───────────── ô ngẫu nhiên hay dùng ─────────────
const ENTRY = { type: 'pick', vn: 'Vào chiêu', list: [['stand', 4], ['hop', 3], ['recoil', 3]],
  byKind: { wing: [['hover', 6], ['recoil', 2]], fish: [['hop', 5], ['stand', 3]], serpent: [['recoil', 5], ['stand', 3]], round: [['hop', 4], ['stand', 4]] },
  names: { stand: 'đứng tụ lửa', hop: 'nhảy lên', recoil: 'ngả ra lấy đà', hover: 'vỗ cánh bay lên', strafe: 'vừa lướt ngang vừa bắn' } };
const DIRN = { type: 'pick', vn: 'Chiều', list: [[1, 1], [-1, 1]], names: { 1: 'thuận', '-1': 'ngược' } };
/** động tác vào đòn cận chiến theo dáng (rắn/cá không nhảy bổ; có cánh hay bay) */
const APPROACH = (list, byKind = {}) => ({ type: 'pick', vn: 'Vào đòn', noRepeat: true, list, byKind,
  names: { dash: 'lao thẳng', zigzag: 'lướt zic zắc', leap: 'nhảy vòng cung', teleport: 'dịch chuyển ra sau lưng', skydive: 'bay cao rồi bổ xuống', afterimage: 'lướt 3 phía để ảnh tàn' } });

const base = { type: 'fire', art: fireArt, decorate: decorateLight };   // decorate: chiêu Nhẹ hiện VẬT HOẠ TIẾT (Vừa trở lên tự dùng trong sig-fire)
const mk = (o) => ({ ...base, ...o, shape: o.shape || SHAPES[o.shapeKey], params: o.params || {} });

// ═════════════ NHẸ — CẬN CHIẾN ═════════════
export const CAO_LUA = mk({ key: 'f_claw', vn: 'Cào Lửa', en: 'Flame Claw', tier: 1, side: 'melee', shapeKey: 'melee', params: { contact: 'claw' },
  core: 'Lao vào, chém 3–4 vết cào cong trắng nóng rồi nguội đỏ, mép bốc lửa nhỏ. CHỮ KÝ: vết cào để lại lưỡi lửa liếm dọc vết.',
  slots: { approach: APPROACH([['dash', 4], ['zigzag', 3], ['teleport', 2]], { wing: [['dash', 3], ['teleport', 2]], serpent: [['dash', 4], ['zigzag', 2]] }),
    tilt: { type: 'pick', vn: 'Hướng cào', noRepeat: true, list: [['down', 4], ['up', 3], ['cross', 2]], names: { down: 'chéo xuống', up: 'hất chéo lên', cross: 'chữ X (2 lượt)' } },
    claws: { type: 'int', vn: 'Số vết', min: 3, max: 4, fmt: (v) => v + ' vết' } },
  rare: [['burn5', 1]], rareChance: 0.07, rareNames: { burn5: 'vết cào thứ 2 khổng lồ 5 móng' } });

export const LIEN_QUYEN = mk({ key: 'f_combo', vn: 'Liên Quyền Lửa', en: 'Flame Combo', tier: 1, side: 'melee', shapeKey: 'melee', params: { contact: 'combo' },
  core: 'Áp sát đấm liên hồi trái–phải, mỗi cú nổ 1 bông lửa nhỏ + tia văng, cú cuối mạnh nhất. CHỮ KÝ: nhịp đấm dồn dập + cú kết.',
  slots: { approach: APPROACH([['dash', 4], ['zigzag', 3], ['afterimage', 2]], { round: [['dash', 5], ['zigzag', 2]] }),
    hits: { type: 'int', vn: 'Số cú', min: 3, max: 5, fmt: (v) => v + ' cú' },
    tempo: { type: 'range', vn: 'Nhịp', min: 0.9, max: 1.2, fmt: (v) => '×' + v.toFixed(2) },
    finisher: { type: 'pick', vn: 'Cú kết', noRepeat: true, list: [['upper', 1], ['cone', 1]], names: { upper: 'đấm móc + cột lửa vọt lên', cone: 'đấm thẳng nổ toé nón' } } },
  rare: [], rareChance: 0 });

export const BO_NHAO = mk({ key: 'f_dive', vn: 'Bổ Nhào Lửa', en: 'Blaze Dive', tier: 1, side: 'melee', shapeKey: 'melee', params: { contact: 'dive' },
  core: 'Bật lên cao rồi bổ nhào đè xuống, đất nứt than hồng đỏ rực, mục tiêu bẹp xuống. CHỮ KÝ: đường nứt than hồng phập phồng.',
  slots: { approach: APPROACH([['leap', 5], ['skydive', 4]], { serpent: [['leap', 1]], fish: [['leap', 1]] }),
    impact: { type: 'pick', vn: 'Lúc đè', noRepeat: true, list: [['crack', 4], ['ring', 3], ['pillar', 3]], names: { crack: 'chỉ nứt đất', ring: 'vòng lửa toả quanh', pillar: 'cột lửa phụt lên' } } },
  rare: [], rareChance: 0 });

export const LUON_LUA = mk({ key: 'f_glide', vn: 'Lượn Lửa', en: 'Flame Glide', tier: 1, side: 'melee', shapeKey: 'glide', params: { dur: 1.2 },
  core: 'Cả người bọc lửa lướt XUYÊN qua mục tiêu, để lại 1 dải lửa liền mạch theo đường lượn rồi vòng về. CHỮ KÝ: dải đuôi lửa liền mạch.',
  slots: { pattern: { type: 'pick', vn: 'Đường lượn', noRepeat: true, list: [['pass', 4], ['loop', 3], ['swoop', 3]], names: { pass: 'lướt thẳng xuyên qua', loop: 'vòng quanh mục tiêu', swoop: 'vút cao rồi sà xuống' } },
    height: { type: 'range', vn: 'Độ cao', min: 0.6, max: 1.2, fmt: (v) => v.toFixed(1) },
    dirn: DIRN },
  rare: [['double', 1]], rareChance: 0.06, rareNames: { double: '2 dải lửa song song' } });

// ═════════════ NHẸ — ĐÁNH XA ═════════════
export const HOA_CAU = mk({ key: 'f_ball', vn: 'Hoả Cầu', en: 'Fire Orb', tier: 1, side: 'ranged', shapeKey: 'orb', params: { s: 1.1, fly: 0.42 },
  core: 'Quả cầu lửa lõi vàng – vỏ cam đỏ bay tới, trúng ~0,8–0,9 giây, NỔ, để lại đốm cháy trên sàn. CHỮ KÝ: 2 dải tàn lửa xoắn quanh đường bay.',
  slots: { entry: ENTRY,
    path: { type: 'pick', vn: 'Đường bay', noRepeat: true, list: [['straight', 40], ['arc', 25], ['wave', 20], ['spiral', 15]], names: { straight: 'thẳng', arc: 'vòng cung cao', wave: 'lượn sóng', spiral: 'xoắn ốc' } },
    boom: { type: 'pick', vn: 'Kiểu nổ', noRepeat: true, list: [['round', 45], ['cone', 35], ['double', 20]], names: { round: 'nổ tròn', cone: 'toé hình nón ra sau', double: 'nổ 2 nhịp' } },
    speed: { type: 'range', vn: 'Tốc độ', min: 0.87, max: 1.13, fmt: (v) => '×' + v.toFixed(2) },
    size: { type: 'range', vn: 'Cỡ cầu', min: 0.9, max: 1.1, fmt: (v) => '×' + v.toFixed(2) },
    spin: { type: 'pick', vn: 'Chiều xoáy', list: [[1, 1], [-1, 1]], names: { 1: 'thuận', '-1': 'ngược' } },
    tail: { type: 'int', vn: 'Tàn xoắn', min: 6, max: 12, fmt: (v) => v + ' tàn' },
    fires: { type: 'int', vn: 'Đốm cháy', min: 3, max: 6, fmt: (v) => v + ' đốm' } },
  rare: [['triple', 1], ['bounce', 1]], rareChance: 0.07, rareNames: { triple: '3 cầu nhỏ lượn nhập thành 1', bounce: 'cầu nảy 1 lần trên đất rồi trúng' },
  onCrit: (r) => { r.boom = 'double'; } });

export const DAN_LUA = mk({ key: 'f_volley', vn: 'Đạn Lửa Liên Hoàn', en: 'Ember Volley', tier: 1, side: 'ranged', shapeKey: 'volley', params: { s: 0.55, gap: 0.13 },
  core: 'Bắn liền 3–6 viên lửa nhỏ, mỗi viên nổ lụp bụp trên người mục tiêu. CHỮ KÝ: nhịp bắn đều tay, người giật nhẹ mỗi phát.',
  slots: { entry: { ...ENTRY, list: [['stand', 4], ['strafe', 3], ['hop', 2]], byKind: { wing: [['hover', 4], ['strafe', 3]], fish: [['hop', 4], ['stand', 3]] } },
    n: { type: 'int', vn: 'Số viên', min: 3, max: 6, fmt: (v) => v + ' viên' },
    pattern: { type: 'pick', vn: 'Đội hình đạn', noRepeat: true, list: [['line', 3], ['fan', 3], ['zig', 2], ['spread', 2]], names: { line: 'thẳng hàng', fan: 'xoè quạt 2 bên', zig: 'nhấp nhô lên xuống', spread: 'tản ngẫu nhiên' } },
    tempo: { type: 'range', vn: 'Nhịp bắn', min: 0.85, max: 1.2, fmt: (v) => '×' + v.toFixed(2) } },
  rare: [['finale', 1]], rareChance: 0.07, rareNames: { finale: 'viên cuối to gấp đôi' } });

export const MUA_HOA_TIEN = mk({ key: 'f_rain', vn: 'Mưa Hoả Tiễn', en: 'Fire Rain', tier: 1, side: 'ranged', shapeKey: 'rain', params: { s: 1 },
  core: 'Giơ cao bắn 1 cột lửa lên trời, rồi giọt lửa có đuôi rơi xuống quanh mục tiêu, chạm đất toé lửa, bén đốm cháy. CHỮ KÝ: cột lửa phóng lên trời + giọt lửa rơi.',
  slots: { pattern: { type: 'pick', vn: 'Kiểu mưa', noRepeat: true, list: [['scatter', 4], ['march', 2], ['ring', 2], ['cross', 2]], names: { scatter: 'rải khắp', march: 'bước dần tới mục tiêu', ring: 'rơi thành vòng rồi giữa', cross: 'rơi chữ thập' } },
    n: { type: 'int', vn: 'Số giọt', min: 8, max: 12, fmt: (v) => v + ' giọt' },
    span: { type: 'range', vn: 'Thời gian mưa', min: 0.8, max: 1.1, fmt: (v) => v.toFixed(1) + 's' } },
  rare: [['meteor', 1]], rareChance: 0.06, rareNames: { meteor: 'cuối cùng 1 giọt khổng lồ rơi đúng đầu' } });

export const DOM_DOM = mk({ key: 'f_swarm', vn: 'Đom Đóm Lửa', en: 'Firefly Swarm', tier: 1, side: 'ranged', shapeKey: 'swarm', params: { s: 0.62, fly: 0.55 },
  core: 'Gọi 5–9 quả lửa nhỏ nhấp nháy như đom đóm bay lượn quanh người, rồi lần lượt lao theo đường cong vào mục tiêu (đuôi lửa dài), mỗi con nổ 1 bông lửa; con cuối nổ to + đất bén lửa. CHỮ KÝ: quầng sáng nhấp nháy + lưỡi lửa bốc ngược.',
  slots: { n: { type: 'int', vn: 'Số đốm', min: 5, max: 9, fmt: (v) => v + ' đốm' },
    formation: { type: 'pick', vn: 'Đội hình', noRepeat: true, list: [['orbit', 4], ['line', 3], ['burst', 3]], names: { orbit: 'bay vòng quanh người', line: 'xếp hàng ngang trên đầu', burst: 'bung toả ra' } },
    curl: { type: 'range', vn: 'Độ cong', min: 0.5, max: 1.3, fmt: (v) => v.toFixed(1) },
    pace: { type: 'range', vn: 'Cách nhau', min: 0.06, max: 0.12, fmt: (v) => v.toFixed(2) + 's' },
    dirn: DIRN },
  rare: [], rareChance: 0 });

// ═════════════ VỪA · NẶNG · MEGA = CHIÊU THẬT POKÉMON (11/12, thầy chốt bảng 7 chiêu) — vũ đạo ở 3d-tree-sig-fire.js ═════════════
// (vị trí trong hàng giữ nguyên ô cũ của trận: Vừa [cận1, cận2, xa1, xa2] · Nặng [cận, xa] → con đã chọn ô nào vẫn giữ ô đó)
export const HOA_QUYEN = mk({ shapeTag: 'cone', ownSpice: true, key: 'f_firepunch', vn: 'Hoả Quyền', en: 'Fire Punch', tier: 2, side: 'melee', shapeKey: 'melee', params: { contact: 'blast' }, shape: SIG.firePunch,
  core: 'Gồng: lửa tụ sáng trước ngực. Lao vào ĐẤM THOI 2–3 cú, mỗi cú loé lửa; cú cuối khựng → lửa toé hình nón ra sau lưng địch. CHỮ KÝ: tay rực lửa + loé đấm liên tiếp.',
  slots: { approach: { type: 'pick', vn: 'Vào đòn', noRepeat: true, list: [['dash', 5], ['leap', 3]], byKind: { serpent: [['dash', 1]], fish: [['dash', 1]] }, names: { dash: 'lao thẳng', leap: 'nhảy vồ' } },
    hits: { type: 'int', vn: 'Số cú', min: 2, max: 3, fmt: (v) => v + ' cú' },
    finish: { type: 'pick', vn: 'Cú cuối', noRepeat: true, list: [['cone', 5], ['upper', 3]], names: { cone: 'thẳng: lửa toé ra sau', upper: 'móc lên: cột lửa' } } },
  rare: [['flurry', 1]], rareChance: 0.07, rareNames: { flurry: 'thêm loạt đấm lửa chớp nhoáng' } });

export const NANH_LUA = mk({ shapeTag: 'pincer', ownSpice: true, key: 'f_firefang', vn: 'Nanh Lửa', en: 'Fire Fang', tier: 2, side: 'melee', shapeKey: 'melee', params: { contact: 'claw' }, shape: SIG.fireFang,
  core: 'Lửa tụ ở miệng, chồm tới: 2 RỒNG LỬA NHỎ cắt chéo qua địch nhiều nhát → cuộn vào khép lại → khựng → lửa phụt toả. CHỮ KÝ: 2 rồng lửa cắt chéo.',
  slots: { approach: { type: 'pick', vn: 'Vào đòn', noRepeat: true, list: [['dash', 5], ['pounce', 4]], names: { dash: 'chồm thẳng', pounce: 'vồ từ trên xuống' } },
    cuts: { type: 'int', vn: 'Số nhát cắt', min: 3, max: 5, fmt: (v) => v + ' nhát' },
    style: { type: 'pick', vn: 'Kiểu cắn', noRepeat: true, list: [['snap', 5], ['shake', 4]], names: { snap: 'đớp rồi nhả', shake: 'ngoạm giữ + lắc' } } },
  rare: [['marks', 1]], rareChance: 0.07, rareNames: { marks: 'vòng dấu răng cháy trên đất' } });

export const PHUN_LUA = mk({ shapeTag: 'line', ownSpice: true, key: 'f_flamethrower', vn: 'Phóng Hoả', en: 'Flamethrower', tier: 2, side: 'ranged', shapeKey: 'beam', shape: SIG.flamethrower,
  core: 'Ngửa ra hít lửa rồi phun 1 luồng lửa dài, 2 dải lửa xoắn quanh luồng, cuối cùng lửa TRÙM KÍN địch thành cột. CHỮ KÝ: luồng lửa có dải xoắn.',
  slots: { aim: { type: 'pick', vn: 'Kiểu phun', noRepeat: true, list: [['steady', 4], ['sweep', 3], ['rise', 2]], names: { steady: 'phun thẳng', sweep: 'quét ngang', rise: 'phun từ chân lên đầu' } },
    spiral: { type: 'int', vn: 'Dải xoắn', min: 1, max: 2, fmt: (v) => v + ' dải' },
    dur: { type: 'range', vn: 'Thời gian', min: 1.0, max: 1.3, fmt: (v) => v.toFixed(2) + 's' },
    spread: { type: 'range', vn: 'Độ loe', min: 1.7, max: 2.4, fmt: (v) => v.toFixed(1) } },
  rare: [['ring', 1]], rareChance: 0.07, rareNames: { ring: 'lửa bén thành vòng quanh mục tiêu' } });

export const XOAY_LUA = mk({ shapeTag: 'ring', ownSpice: true, key: 'f_firespin', vn: 'Xoáy Lửa', en: 'Fire Spin', tier: 2, side: 'ranged', shapeKey: 'wallroll', shape: SIG.fireSpin,
  core: 'Xoay người phóng luồng lửa xoắn tới chân địch → cuộn thành VÒNG LỬA nhốt địch, xoay siết dần rồi bùng toả. CHỮ KÝ: vòng lửa nhốt.',
  slots: { rings: { type: 'int', vn: 'Số tầng vòng', min: 2, max: 3, fmt: (v) => v + ' tầng' },
    hold: { type: 'range', vn: 'Nhốt', min: 1.1, max: 1.4, fmt: (v) => v.toFixed(1) + 's' },
    finish: { type: 'pick', vn: 'Kết', noRepeat: true, list: [['burst', 1], ['rise', 1]], names: { burst: 'siết lại rồi bùng', rise: 'vòng nhấc địch lên rồi nổ' } },
    dirn: DIRN },
  rare: [], rareChance: 0 });

export const HOA_TOC = mk({ formTag: 'self', rhythm: 'combo', ownSpice: true, key: 'f_flareblitz', vn: 'Hoả Tốc Xung Kích', en: 'Flare Blitz', tier: 3, side: 'melee', shapeKey: 'comet', shape: SIG.flareBlitz,
  core: 'BÓNG KHỔNG LỒ lửa hiện sau lưng, cả người bốc cháy, lao thẳng như tên lửa (đường chạy bén lửa) → khựng → nổ lớn, nứt đất; bật ngược về vì phản lực (chỉ là hình). CHỮ KÝ: bóng khổng lồ + người hoá khối lửa.',
  slots: { path: { type: 'pick', vn: 'Đường lao', noRepeat: true, list: [['straight', 5], ['zigzag', 3], ['leap', 3]], names: { straight: 'thẳng', zigzag: 'zic zắc', leap: 'phóng vồng lên' } } },
  rare: [], rareChance: 0 });

export const DAI_HOA = mk({ formTag: 'launch', rhythm: 'one', ownSpice: true, key: 'f_fireblast', vn: 'Đại Hoả', en: 'Fire Blast', tier: 3, side: 'ranged', shapeKey: 'vortex', shape: SIG.fireBlast,
  core: 'Theo Đại Hỏa Tinh bản 1: cảnh tối, nửa sân đốm cháy; NGỌN LỬA HÌNH SAO (lõi + 5 dòng lửa phụt, quay) lớn dần rồi bay vồng → khựng → khối lửa lớn + 5 mạch lửa chạy trên đất thành hình sao, cột lửa ở đỉnh sao + cột giữa, cháy âm ỉ. CHỮ KÝ: ngọn lửa hình sao.',
  slots: { arc: { type: 'pick', vn: 'Đường bay', noRepeat: true, list: [['straight', 1], ['lob', 1]], names: { straight: 'bay thẳng', lob: 'vồng lên' } },
    spin: { type: 'pick', vn: 'Chiều xoay', list: [[1, 1], [-1, 1]], names: { 1: 'thuận', '-1': 'ngược' } } },
  rare: [], rareChance: 0 });

export const HOA_NGUC = mk({ ownSpice: true, key: 'f_inferno', vn: 'Hoả Ngục Bùng Nổ', en: 'Inferno Overdrive', tier: 4, side: 'mega', shapeKey: 'mega', ownMega: true, shape: SIG.infernoOverdrive,
  core: 'Trời đỏ rực, BÓNG KHỔNG LỒ lửa sau lưng, con bay lên tụ lửa → SÓNG BÃO LỬA cao rộng cả sân tràn qua nuốt địch → khựng → nổ hoả ngục, cột lửa vòng quanh → SÓNG LỬA LAN RA CẢ MÀN HÌNH. GIA VỊ từ chiêu đã chọn: Nhẹ cận = tự cưỡi đầu sóng / Nhẹ xa = bắn cầu lửa theo sóng; Vừa = loé đấm / 2 cung lửa khép / luồng phun / vòng lửa; Nặng = kết bằng lao xuyên (Flare Blitz) hoặc ngôi sao lửa khổng lồ (Fire Blast).',
  slots: {}, rare: [], rareChance: 0 });

/** cây Lửa theo hàng (để trang thử / giao diện cây) */
export const FIRE_TREE = {
  light: [CAO_LUA, LIEN_QUYEN, BO_NHAO, LUON_LUA, HOA_CAU, DAN_LUA, MUA_HOA_TIEN, DOM_DOM],
  medium: [HOA_QUYEN, NANH_LUA, PHUN_LUA, XOAY_LUA],
  heavy: [HOA_TOC, DAI_HOA],
  mega: [HOA_NGUC],
};
export const FIRE_RECIPES = Object.fromEntries(Object.values(FIRE_TREE).flat().map((r) => [r.key, r]));
