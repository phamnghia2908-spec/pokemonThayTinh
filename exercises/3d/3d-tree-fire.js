/**
 * 3d-tree-fire.js — HOẠ TIẾT LỬA CHÂN THỰC + 3 CHIÊU MẪU (bản thử b, 08/12).
 *
 * Ngôn ngữ hình hệ Lửa (học cách làm lửa thật, tự viết lại cho nhẹ):
 *  • Lưỡi lửa mềm, bên trong có thớ nhiễu dựng đứng; bốc lên CHẬM ở gốc rồi NHANH dần, dài ra và mảnh lại khi lên cao.
 *  • Nhiệt độ quyết định màu: lõi trắng vàng nằm hơi trên gốc → vàng → cam → đỏ ở ngọn; phần nguội tự trong suốt.
 *  • Lửa vỡ ra từ mép (ăn mòn theo tuổi), không "tắt phụt".
 *  • Khói nâu xám bốc lên phía trên ngọn, dưới được lửa hắt ấm. Tàn lửa nhỏ bay lượn, nguội dần.
 *  • Ánh lửa hắt cam lên mặt đất/cây, chập chờn.
 *  • Nhịp: lấy đà → phóng → trúng → tàn (theo cách chia nhịp của bộ fire-smoke MengTo, MIT, chỉ học ý).
 */

// ═════════════ 1. HOẠ TIẾT MỀM (vẽ bằng nhiễu) ═════════════
/** 6 ô hình VẬT HOẠ TIẾT (11/12): hình rõ nét để nhìn nhỏ vẫn nhận ra. R = mật độ, G = độ nóng (lõi trắng vàng) */
export function ELEM_CELLS(fbm, sm) {
  const rough = (u, v, sd) => (fbm(u * 3 + sd, v * 3, sd, 3) - 0.5);
  return [
    { name: 'el_flower', fn: (u, v) => {   // HOA LỬA 5 cánh
      const r = Math.hypot(u, v), th = Math.atan2(v, u), pet = 0.42 + 0.5 * Math.pow(Math.abs(Math.cos(th * 2.5)), 0.7) + rough(u, v, 2) * 0.12;
      const d = sm(pet, pet - 0.16, r), core = sm(0.32, 0.05, r), vein = sm(0.05, 0, Math.abs(Math.sin(th * 2.5)) * r) * 0.35;
      return [Math.max(d, core), 0.35 + 0.65 * core + vein + 0.25 * sm(pet, 0.2, r)]; } },
    { name: 'el_crescent', fn: (u, v) => {   // MÓNG LỬA lưỡi liềm (mũi nhọn 2 bên, lưng cong lên)
      const d1 = Math.hypot(u, v + 0.35), d2 = Math.hypot(u, v + 0.62);
      const a = sm(0.98, 0.88, d1) * sm(0.86, 0.98, d2) * sm(1, 0.85, Math.abs(u));
      return [a, 0.45 + 0.55 * sm(0.86, 0.97, d1) * sm(1.0, 0.9, d1)]; } },
    { name: 'el_star', fn: (u, v) => {   // SAO CHỚP 4 cánh
      const a = Math.pow(Math.pow(Math.abs(u), 0.5) + Math.pow(Math.abs(v), 0.5), 2);
      return [sm(1.0, 0.55, a), 0.4 + 0.6 * sm(0.6, 0.0, a)]; } },
    { name: 'el_arrow', fn: (u, v) => {   // MŨI TÊN LỬA: đầu tam giác + thân + lông đuôi
      const head = v > 0.25 && v < 0.98 && Math.abs(u) < (0.98 - v) * 0.62;
      const shaft = v > -0.85 && v <= 0.3 && Math.abs(u) < 0.075;
      const fl = v > -0.98 && v < -0.5 && Math.abs(Math.abs(u) - (-0.5 - v) * 0.55) < 0.08;
      const a = head ? 1 : shaft ? 0.95 : fl ? 0.7 : 0;
      return [a * (0.85 + rough(u, v, 5) * 0.3), head ? 0.95 : shaft ? 0.6 : 0.4]; } },
    { name: 'el_bullet', fn: (u, v) => {   // ĐẠN LỬA NHỌN (giọt ngược, mũi nhọn phía trước)
      const w = v > 0 ? 0.36 * Math.pow(Math.max(0, 1 - v), 0.85) : 0.36 * Math.sqrt(Math.max(0, 1 - (v / 0.95) ** 2));
      const d = Math.abs(u) / Math.max(0.01, w);
      return [sm(1.05, 0.75, d) * (v > -0.95 ? 1 : 0), 0.5 + 0.5 * sm(0.8, 0, d) * sm(-0.6, 0.6, v)]; } },
    { name: 'el_firefly', fn: (u, v) => {   // ĐOM ĐÓM LỬA: thân + 2 cánh mờ + bụng phát sáng
      const body = sm(1, 0.7, Math.hypot(u / 0.14, (v - 0.1) / 0.42));
      const tail = sm(1, 0.4, Math.hypot(u / 0.2, (v + 0.38) / 0.24));
      const w = (sx) => { const x = u - sx * 0.42, y = v - 0.22, c = Math.cos(sx * 0.5), s2 = Math.sin(sx * 0.5); const xr = x * c - y * s2, yr = x * s2 + y * c; return sm(1, 0.75, Math.hypot(xr / 0.36, yr / 0.2)); };
      const wing = Math.max(w(1), w(-1)) * 0.6;
      return [Math.max(body, tail, wing), Math.max(0.5 * body, tail, 0.3 * wing)]; } },
  ];
}
export function fireShapes(E) {
  const { fbm, sm } = E.noise;
  const flame = (seed, { lean = 0, width = 0.62, wob = 0.12, stretch = 1.5, fork = 0 } = {}) => (u, v) => {
    const t = (v + 1) / 2;                                    // 0 gốc → 1 ngọn
    const x0 = lean * t * t + wob * Math.sin(t * 5.5 + seed) * t;
    let w = width * Math.pow(1 - t, 0.62) * sm(-0.05, 0.22, t);
    let dx = Math.abs(u - x0);
    if (fork) { const d2 = Math.abs(u - x0 - fork * t * t); dx = Math.min(dx, d2 + 0.05 * (1 - t)); w *= 1 + 0.25 * t; }
    const edge = (fbm(u * 3 + seed, v * 1.2 - seed, seed, 3) - 0.5) * 0.28;
    const m = sm(w + 0.04, w * 0.5, dx + edge * w * 2);
    const streak = fbm(u * 5 + seed * 3, v * stretch * 1.4, seed + 5, 4);
    const dens = m * (0.45 + 0.75 * streak) * sm(1.0, 0.72, t);
    const heat = m * Math.pow(1 - Math.abs(t - 0.22) * 1.25, 1.4) * (1 - dx / (w + 0.01) * 0.6);
    return [dens, heat];
  };
  const blob = (seed, k = 1) => (u, v) => {
    const r = Math.hypot(u, v);
    const n = fbm(u * 2.5 + seed, v * 2.5, seed, 4);
    const m = sm(0.92, 0.25, r + (n - 0.5) * 0.55 * k);
    return [m * (0.5 + 0.7 * n), m * Math.pow(Math.max(0, 1 - r), 1.2)];
  };
  const puff = (seed) => (u, v) => {
    let d = 0;
    const c = [[0, -0.1, 0.55], [-0.38, -0.2, 0.38], [0.4, -0.18, 0.4], [-0.15, 0.28, 0.4], [0.22, 0.3, 0.36]];
    for (const [x, y, r] of c) d = Math.max(d, 1 - Math.hypot(u - x, v - y) / r);
    const n = 1 - Math.abs(fbm(u * 3 + seed, v * 3, seed, 4) * 2 - 1);     // gợn như bông cải
    const m = sm(0, 0.45, d + (n - 0.5) * 0.35);
    return [m * (0.55 + 0.5 * n), 0];
  };
  // ĐỐM LỬA MỀM nhiều hình (cách vẽ lấy từ 3d-fx-soft.js của game — hoạ tiết thầy khen ở Đại Hoả Tinh cũ):
  // thân giọt dựng đứng, mép uốn lượn theo nhiễu, trong mờ, có vệt sáng dọc giữa-dưới, đôi khi tách 2 ngọn / thủng lỗ.
  let seedN = 1;
  const rr = () => { seedN = (seedN * 16807) % 2147483647; return seedN / 2147483647; };
  const rnd = (a, b) => a + rr() * (b - a);
  const N2 = (x, y, sd) => fbm(x, y, sd, 3);
  const wisp = (narrow) => {
    const P = { sd: rnd(0, 99), w: narrow ? rnd(0.18, 0.28) : rnd(0.28, 0.5), lean: rnd(-0.25, 0.25), fork: rr() < 0.35 ? rnd(0.15, 0.3) : 0, hole: rr() < 0.3,
      wav: rnd(0.25, 0.55), top: rnd(0.75, 0.98), soft: rnd(0.35, 0.55), streak: rnd(0.6, 1) };
    return (x, y) => {
      const t = (y + 0.9) / (P.top + 0.9);
      if (t < 0 || t > 1.15) return [0, 0];
      const n = N2(x * 2.4 + P.sd, y * 2 - P.sd * 0.3, 1), n2 = N2(x * 5 + P.sd * 2, y * 4 + P.sd, 2);
      const cx = P.lean * t * t + (n - 0.5) * P.wav * t;
      let width = P.w * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08)), 0.7) * (1.05 - t * 0.6);
      let dx = Math.abs(x - cx);
      if (P.fork && t > 0.45) { const off = P.fork * (t - 0.45) * 1.6; dx = Math.min(Math.abs(x - cx - off), Math.abs(x - cx + off)); width *= 0.75; }
      const d = dx / Math.max(0.02, width) + (n2 - 0.5) * 0.45;
      let a = sm(1.05, 1.05 - P.soft * 1.6, d) * sm(1.12, 0.7, t) * sm(-0.02, 0.12, t);
      if (P.hole) { const hd = Math.hypot((x - cx) / (width * 0.45), (t - 0.5) / 0.14); a *= sm(0.6, 1.2, hd + (n2 - 0.5) * 0.6); }
      a *= 0.55 + 0.45 * n;
      const core = sm(0.85, 0.0, d) * (1 - t * 0.7);
      return [a, Math.min(1, core * P.streak + (n2 - 0.4) * 0.35)];
    };
  };
  // LƯỠI LỬA PHUN: đầu (v+, hướng bay) dày tròn, thân kéo dài thon về đuôi, mép rách, thớ dọc theo hướng bay
  const jet = (sd) => (u, v) => {
    const t = (v + 1) / 2;                                    // 0 đuôi → 1 đầu
    const n = fbm(u * 2.2 + sd, v * 1.1 - sd, sd, 4), n2 = fbm(u * 6 + sd, v * 2.2, sd + 3, 3);
    const cx = (n - 0.5) * 0.35 * (1 - t);
    const w = 0.42 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.62 + 0.05)), 0.8) * (0.55 + 0.45 * t);
    const d = Math.abs(u - cx) / Math.max(0.03, w) + (n2 - 0.5) * 0.6;
    const a = sm(1.05, 0.35, d) * sm(0.0, 0.25, t) * sm(1.0, 0.86, t) * (0.5 + 0.6 * fbm(u * 3 + sd, v * 0.8, sd + 7, 3));
    return [a, sm(0.9, 0.0, d) * (0.35 + 0.65 * t)];
  };
  // VẾT CÀO: lưỡi liềm cong, giữa dày, 2 đầu nhọn; mép cháy gợn; lõi rất nóng chạy dọc vết
  const claw = (sd) => (u, v) => {
    const yc = 0.5 - 0.85 * u * u + (fbm(u * 2 + sd, 0, sd, 2) - 0.5) * 0.12;
    const w = 0.27 * Math.pow(Math.max(0, 1 - u * u), 0.8) + 0.01;
    const n = fbm(u * 5 + sd, v * 5, sd + 2, 3);
    const d = Math.abs(v - yc) / w + (n - 0.5) * 0.7 + Math.max(0, (v - yc)) / w * 0.25;   // mép trên sắc hơn, mép dưới loe khói lửa
    const a = sm(1.1, 0.25, d) * sm(1.0, 0.85, Math.abs(u));
    return [a * (0.7 + 0.4 * n), sm(0.8, 0.0, d) * Math.pow(Math.max(0, 1 - u * u), 0.5)];
  };
  // GIỌT LỬA: đầu tròn nóng (v+ = hướng rơi), đuôi dài mảnh gợn sóng phía sau
  const drop = (sd) => (u, v) => {
    const hy = 0.45, hr = 0.3;
    const dh = Math.hypot(u, (v - hy) * 1.05) / hr;
    const t = (hy - v) / (hy + 1);                            // 0 ở đầu → 1 cuối đuôi
    const n = fbm(u * 4 + sd, v * 2.5 - sd, sd, 3);
    const cx = (n - 0.5) * 0.25 * t;
    const tw = hr * (1 - t) * 0.85;
    const dt = t > 0 ? Math.abs(u - cx) / Math.max(0.02, tw) : 9;
    const d = Math.min(dh, dt) + (n - 0.5) * 0.35;
    const a = sm(1.05, 0.4, d) * sm(1.0, 0.75, Math.max(0, t)) * (v < hy + hr * 1.3 ? 1 : 0);
    return [a, sm(0.9, 0.0, dh) * 1.0 + sm(0.8, 0, dt) * (1 - t) * 0.5];
  };
  // NỨT ĐẤT: các đường nứt toả từ tâm, có nhánh, mảnh dần ra ngoài; viền đỏ loang quanh đường nứt
  const crack = (sd, rays) => (u, v) => {
    const r = Math.hypot(u, v), th = Math.atan2(v, u);
    let dm = 9;
    for (let k = 0; k < rays; k++) {
      const a0 = k / rays * Math.PI * 2 + (fbm(k * 3.1, sd, sd, 2) - 0.5) * 0.9;
      const a = a0 + (fbm(r * 3 + k * 7, sd, sd + k, 3) - 0.5) * 0.9 * r;
      let da = Math.abs(((th - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      dm = Math.min(dm, da * r);
      if (k % 2 === 0) {                                     // nhánh phụ ở giữa
        const ab = a + 0.55 * (k % 4 ? 1 : -1);
        const db = Math.abs(((th - ab + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * r;
        if (r > 0.42) dm = Math.min(dm, db + (r < 0.5 ? 0.05 : 0));
      }
    }
    const lenK = sm(0.95, 0.55, r + (fbm(th * 2, sd, sd + 4, 2) - 0.5) * 0.4);
    const w = 0.035 * (1.2 - r) + 0.008;
    const line = Math.exp(-((dm / w) ** 2)) * lenK;
    const halo = Math.exp(-((dm / (w * 4.5)) ** 2)) * lenK * 0.45;
    const core = sm(0.35, 0, r) * 0.6;
    const n = fbm(u * 6, v * 6, sd + 9, 3);
    return [Math.max(line, halo * (0.6 + 0.6 * n), core * n), Math.max(line, core)];
  };
  // KHỐI NỔ CUỘN: nhiều cuộn tròn chồng nhau như nấm/bông cải, lõi nóng, mép cuộn nguội
  const billow = (sd) => (u, v) => {
    let d = 0, hot = 0;
    let s2 = sd;
    const rr2 = () => { s2 = (s2 * 9301 + 49297) % 233280; return s2 / 233280; };
    for (let i = 0; i < 9; i++) {
      const a = rr2() * 6.283, rad = 0.15 + rr2() * 0.42, x = Math.cos(a) * rad, y = Math.sin(a) * rad * 0.85, cr = 0.26 + rr2() * 0.2;
      const q = 1 - Math.hypot(u - x, v - y) / cr;
      d = Math.max(d, q);
      hot = Math.max(hot, q * (1 - rad));
    }
    d = Math.max(d, 1 - Math.hypot(u, v) / 0.45);
    const n = 1 - Math.abs(fbm(u * 3.5 + sd, v * 3.5, sd, 4) * 2 - 1);
    const m = sm(0, 0.35, d + (n - 0.5) * 0.3);
    return [m * (0.6 + 0.5 * n), m * Math.max(0, 1 - Math.hypot(u, v) * 1.1) * (0.6 + 0.5 * n)];
  };
  // DẢI ĐUÔI LỬA: băng dài mềm theo hướng bay (v), giữa nóng, 2 mép rách, thớ kéo dọc
  const trail = (sd) => (u, v) => {
    const n = fbm(u * 2.5 + sd, v * 0.9, sd, 4), n2 = fbm(u * 7, v * 1.5 + sd, sd + 1, 3);
    const w = 0.34 + (n - 0.5) * 0.25;
    const d = Math.abs(u + (n - 0.5) * 0.2) / w + (n2 - 0.5) * 0.5;
    const a = sm(1.05, 0.3, d) * sm(1.0, 0.7, Math.abs(v)) * (0.55 + 0.55 * n2);
    return [a, sm(0.8, 0.0, d)];
  };
  const list = [];
  for (let i = 0; i < 28; i++) list.push({ name: 'wisp' + i, group: 'wisp', fn: wisp(false) });   // 11/12: 34 → 28 để nhường 6 ô cho VẬT HOẠ TIẾT
  for (let i = 0; i < 8; i++) list.push({ name: 'wispT' + i, group: 'wispT', fn: wisp(true) });
  return list.concat([
    { name: 'blob1', group: 'blob', fn: blob(3.3) },
    { name: 'blob2', group: 'blob', fn: blob(8.8, 1.4) },
    { name: 'blob3', group: 'blob', fn: blob(5.1, 1.1) },
    { name: 'puff1', group: 'puff', fn: puff(2.2) },
    { name: 'puff2', group: 'puff', fn: puff(6.6) },
    { name: 'spark', fn: (u, v) => { const r2 = u * u + v * v; return [Math.exp(-r2 * 14), 1]; } },
    { name: 'streak', fn: (u, v) => [Math.exp(-u * u * 70) * sm(1, 0.3, Math.abs(v)) * (v > 0 ? 1 : sm(-1, 0, v) * 0.6 + 0.4), 1] },
    { name: 'glow', fn: (u, v) => { const r = Math.hypot(u, v); return [Math.max(0, Math.exp(-r * r * 3.5) - 0.03) * (1 - sm(0.8, 1, r)), 1]; } },
    { name: 'ring', fn: (u, v) => { const r = Math.hypot(u, v); const n = fbm(u * 4, v * 4, 4, 3); return [Math.exp(-((r - 0.72) ** 2) * 70) * (0.5 + 0.8 * n), 1]; } },
    { name: 'scorch', fn: (u, v) => { const r = Math.hypot(u, v); const n = fbm(u * 3, v * 3, 12, 4); return [sm(0.95, 0.35, r + (n - 0.5) * 0.6), n]; } },
    // ── 8 hoạ tiết mới (08/12) ──
    { name: 'jet1', group: 'jet', fn: jet(4.1) }, { name: 'jet2', group: 'jet', fn: jet(9.7) },
    { name: 'claw1', group: 'claw', fn: claw(2.3) }, { name: 'claw2', group: 'claw', fn: claw(7.9) },
    { name: 'drop', fn: drop(5.5) },
    { name: 'crack1', group: 'crack', fn: crack(1.7, 7) }, { name: 'crack2', group: 'crack', fn: crack(6.2, 9) },
    { name: 'billow1', group: 'billow', fn: billow(3.1) }, { name: 'billow2', group: 'billow', fn: billow(8.4) },
    { name: 'trail', fn: trail(4.4) },
    // ── 11/12: 6 VẬT HOẠ TIẾT (mỗi chiêu Nhẹ 1 vật, làm "viên gạch" cho chiêu Vừa / Nặng / Mega) — v = +1 là hướng bay ──
    ...ELEM_CELLS(fbm, sm),
  ]);
}
/** dải màu "lõi trắng xanh" (chỉ Mega): đỏ → cam → vàng → trắng → xanh nhạt ở chỗ nóng nhất */
export const SUN_RAMP = [[0, '#200400'], [0.14, '#6a1204'], [0.28, '#c23a08'], [0.42, '#f26a14'], [0.56, '#ffa232'], [0.68, '#ffd468'],
  [0.79, '#fff4c8'], [0.86, '#f2fbff'], [0.93, '#bfe6ff'], [1, '#7cc4ff']];
export const FIRE_RAMP = [[0, '#1a0300'], [0.12, '#4e0a02'], [0.24, '#921a04'], [0.36, '#cc3408'], [0.48, '#ee5a14'], [0.6, '#ff8424'],
  [0.72, '#ffaa3c'], [0.83, '#ffcf6a'], [0.92, '#ffeeb4'], [1, '#ffffff']];

// ═════════════ 2. MẢNH GHÉP ═════════════
export function fireKit(THREE, E) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const R = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[(Math.random() * a.length) | 0];
  const FL = ['wisp'];
  /** hướng ra xa camera (để khói nằm sau mục tiêu, không phủ lên mặt) */
  const away = (p) => { const d = p.clone().sub(E.camPos()); d.y = 0; return d.normalize(); };

  /** 1 lưỡi lửa bốc lên tại chỗ: gốc rộng, lên cao dài + mảnh ra */
  function lick(at, { s = 1, life = R(0.6, 0.95), heat = R(0.85, 1.0), vel = null, cells = FL, dens = 1 } = {}) {
    // 2 LỚP như hoạ tiết cũ: thân đỏ cam (trộn thường, to hơn chút) + lớp sáng vàng (cộng sáng) chồng lên
    E.spawn({ layer: 'deep', cell: 'wisp', pos: at.clone().add(V(R(-0.08, 0.08), 0.6 * s, R(-0.08, 0.08))), vel: (vel || V(R(-0.15, 0.15), R(0.25, 0.5) * s, R(-0.15, 0.15))).clone(),
      buoy: 1.5 * s, drag: 0.4, size: [R(1.1, 1.45) * s, R(1.5, 2.0) * s], sz: u => (0.6 + 0.85 * Math.sqrt(u)) * (1 - u * 0.35),
      rot: R(-0.12, 0.12), life: life * 1.1, heat: heat * 1.05, dens: 0.9, erode: 0.75 });
    return E.spawn({ cell: pick(cells), pos: at.clone().add(V(0, 0.6 * s, 0)), vel: vel || V(R(-0.15, 0.15), R(0.25, 0.5) * s, R(-0.15, 0.15)),
      buoy: 1.6 * s, drag: 0.4, size: [R(0.8, 1.05) * s, R(1.1, 1.5) * s], sz: u => (0.55 + 0.9 * Math.sqrt(u)) * (1 - u * 0.35),
      rot: R(-0.12, 0.12), life, heat: heat * 1.1, dens, occ: 0.3, erode: 0.85 });
  }
  /** đám lửa cháy tại chỗ trong dur giây (bám theo follow() nếu có) */
  function blaze(at, { dur = 0.8, s = 1, rate = 0.04, r = 0.3, heat = 1.1, smokeK = 0.35, follow = null } = {}) {
    return E.every(rate / Math.max(0.4, E.k), dur, () => {
      const c = follow ? follow() : at;
      lick(c.clone().add(V(R(-r, r), 0, R(-r, r))), { s: s * R(0.75, 1.15), heat });
      if (Math.random() < smokeK * 0.35) smoke(c.clone().add(V(0, 2.4, 0)).addScaledVector(away(c), 0.7), { n: 1, s: 0.8 * s, warm: 0.9 });
      if (Math.random() < 0.25) embers(c.clone().add(V(0, 0.6 * s, 0)), { n: 1, s, speed: 0.7 });
      E.light(c, 3.5 * s, 0.1);
    });
  }
  /** tàn lửa nhỏ bay lượn, nguội dần */
  function embers(at, { n = 8, s = 1, speed = 1.6, spread = 1 } = {}) {
    for (let i = 0; i < E.count(n); i++) {
      const a = R(0, Math.PI * 2), sd = R(0, 9);
      E.spawn({ cell: 'spark', pos: at.clone().add(V(R(-0.2, 0.2), R(0, 0.2), R(-0.2, 0.2)).multiplyScalar(spread)),
        vel: V(Math.cos(a) * R(0.3, 1.2) * speed * spread, R(0.8, 2.2) * speed, Math.sin(a) * R(0.3, 1.2) * speed * spread), drag: 1.1, buoy: 0.35,
        s: R(0.07, 0.12) * s, stretch: 0.06, life: R(0.8, 1.6), heat: R(1.25, 1.45), occ: 0.1, erode: 0.2,
        fn: (p, dt) => { p.vel.x += Math.sin(E.time * 6 + sd) * dt * 2.2; p.vel.z += Math.cos(E.time * 5 + sd) * dt * 2.2; } });
    }
  }
  /** tia văng thẳng (lúc trúng) */
  function sparks(at, { n = 10, s = 1, dir = null } = {}) {
    for (let i = 0; i < E.count(n); i++) {
      let d = V(R(-1, 1), R(-0.1, 1.1), R(-1, 1)).normalize();
      if (dir) d.addScaledVector(dir, 1.2).normalize();
      E.spawn({ cell: 'streak', pos: at.clone(), vel: d.multiplyScalar(R(5, 10) * s), acc: V(0, -7, 0), drag: 2.4,
        size: [0.09 * s, 0.35 * s], align: true, stretch: 0.05, life: R(0.25, 0.5), heat: 1.4, occ: 0.1, erode: 0.3 });
    }
  }
  /** khói nâu xám bốc lên, nở to */
  function smoke(at, { n = 3, s = 1, spread = 0.4, warm = 1, delay = 0, life = [1.6, 2.6] } = {}) {
    for (let i = 0; i < E.count(n); i++) {
      E.spawn({ layer: 'smoke', cell: 'puff', pos: at.clone().add(V(R(-1, 1) * spread, R(0, 0.3), R(-1, 1) * spread)),
        vel: V(R(-0.25, 0.25), R(0.6, 1.1) * s, R(-0.25, 0.25)), drag: 0.6, s: R(0.8, 1.2) * s, sz: u => 0.6 + u * 1.5, spin: R(-0.4, 0.4),
        life: R(life[0], life[1]), heat: warm, dens: R(0.55, 0.8), erode: 0.75, delay: delay + i * 0.06 });
    }
  }
  /** vệt sáng cam loang trên đất (lửa hắt xuống) */
  function groundGlow(at, { s = 1, life = 0.6, heat = 0.75 } = {}) {
    return E.spawn({ layer: 'glow', cell: 'glow', pos: V(at.x, 0.04, at.z), flat: true, s: 3.2 * s, sz: u => 0.8 + u * 0.4, life, heat, dens: 0.75 });
  }
  /** chớp sáng (quầng tròn cộng sáng) */
  function flash(at, s = 1, life = 0.28) {
    E.spawn({ layer: 'glow', cell: 'glow', pos: at.clone(), s: 3.4 * s, sz: u => 0.6 + u * 0.8, life, heat: 0.92, dens: 1 });
    E.light(at, 10 * s, 0.08);
  }
  /** nổ lửa: lõi trắng nóng nở bung → các cuộn lửa toả ra rồi bốc lên → khói, tàn, sáng đất */
  function burst(at, { s = 1, dir = null, smokeN = 5 } = {}) {
    flash(at, s * 1.1, 0.35);
    for (let i = 0; i < E.count(4); i++)
      E.spawn({ cell: 'blob', pos: at.clone(), s: 1.7 * s, sz: u => 0.45 + Math.sqrt(u) * 1.3, spin: R(-2, 2), life: R(0.45, 0.6), heat: 1.3, occ: 0.6, erode: 0.95 });
    const n = E.count(22);
    for (let i = 0; i < n; i++) {
      let d = V(R(-1, 1), R(-0.15, 1), R(-1, 1)).normalize();
      if (dir) d.addScaledVector(dir, 0.8).normalize();
      E.spawn({ layer: i % 2 ? 'deep' : 'fire', cell: pick(['blob', 'wisp']), pos: at.clone().addScaledVector(d, 0.2 * s), vel: d.multiplyScalar(R(3.5, 6.5) * s), drag: 3.0, buoy: 2.2,
        s: R(1.0, 1.4) * s, sz: u => 0.6 + u * 1.1, spin: R(-1.5, 1.5), life: R(0.65, 1.05), heat: R(0.9, 1.15), occ: 0.6, erode: 0.85 });
    }
    sparks(at, { n: 12, s, dir });
    embers(at, { n: 10, s, spread: 1.3, speed: 2 });
    smoke(at.clone().add(V(0, 1.3 * s, 0)).addScaledVector(away(at), 0.6), { n: smokeN, s: 1.3 * s, spread: 0.6, delay: 0.3 });
    groundGlow(at, { s: 1.4 * s, life: 0.9 });
    E.spawn({ cell: 'scorch', layer: 'smoke', pos: V(at.x, 0.03, at.z), flat: true, s: 2.2 * s, life: 3.5, heat: 0.4, dens: 0.55, erode: 0.6 });
    E.light(at, 14 * s, 0.25);
  }
  /** quả cầu lửa bay a → b: lõi cuộn trắng nóng, lửa kéo đuôi ngược chiều bay, khói mỏng phía sau */
  function fireball(a, b, { s = 1, dur = 0.5, h = 0.4, side = 0 } = {}) {
    const cores = [];
    for (let i = 0; i < 3; i++) cores.push(E.spawn({ cell: i ? 'blob2' : 'blob1', pos: a.clone(), s: (0.95 - i * 0.12) * s, spin: (i - 1) * 4 + 2, life: dur + 0.06, heat: 1.35 - i * 0.05, occ: 0.4, erode: 0 }));
    const halo = E.spawn({ layer: 'glow', cell: 'glow', pos: a.clone(), s: 2.6 * s, life: dur + 0.06, heat: 0.85, dens: 0.8, fn: (p) => { p.t = Math.min(p.t, p.life * 0.3); } });
    const sideV = new THREE.Vector3().subVectors(b, a).cross(V(0, 1, 0)).normalize().multiplyScalar(side);
    const pos = V(), prev = a.clone(), vel = V();
    let acc = 0;
    const kill = () => { if (halo) { halo.fn = null; halo.life = 0; } cores.forEach(c => c && (c.life = 0)); };
    return E.tween(dur, (u, dt) => {
      const e = u * u * (3 - 2 * u) * 0.3 + u * 0.7;
      pos.lerpVectors(a, b, e); pos.y += Math.sin(Math.PI * e) * h; pos.addScaledVector(sideV, Math.sin(Math.PI * e));
      vel.copy(pos).sub(prev).divideScalar(Math.max(dt, 1e-3)); prev.copy(pos);
      cores.forEach((c, i) => c && c.pos.copy(pos).add(V(Math.sin(E.time * 20 + i * 2) * 0.05, Math.cos(E.time * 17 + i) * 0.05, 0)));
      if (halo) halo.pos.copy(pos);
      E.light(pos, 6 * s, 0.05);
      acc += dt;
      const step = 0.014 / Math.max(0.45, E.k);
      while (acc > step) {
        acc -= step;
        E.spawn({ cell: pick(['wispT', 'wisp', 'blob']), pos: pos.clone().add(V(R(-0.15, 0.15), R(-0.15, 0.15), R(-0.15, 0.15)).multiplyScalar(s)),
          vel: vel.clone().multiplyScalar(-0.08).add(V(0, 0.8, 0)), size: [0.85 * s, 1.3 * s], align: true, rot: Math.PI, sz: q => 1 - q * 0.4,
          life: R(0.22, 0.4), heat: R(0.9, 1.1), occ: 0.5, erode: 0.95 });
        if (Math.random() < 0.12) smoke(pos, { n: 1, s: 0.55 * s, warm: 0.7, life: [0.8, 1.2] });
        if (Math.random() < 0.15) embers(pos, { n: 1, s: 0.8, speed: 0.6 });
      }
    }).then(kill);
  }

  // ═════════ 8 HOẠ TIẾT MỚI ═════════
  /** 1) ĐỐM CHÁY TRÊN SÀN (học groundFires + realColumn của Đại Hoả Tinh cũ): mỗi đốm là 1 cột lửa nhỏ bốc liên tục
   *     (đốm mềm 2 lớp bay lên nhanh, rối nhẹ) + quầng đỏ loang trên đất; cháy âm ỉ dur giây rồi lụi dần. */
  function groundFires(center, { r = 1.6, n = 9, dur = 2.4, s = 1 } = {}) {
    const all = [];
    for (let i = 0; i < E.count(n); i++) {
      const a = R(0, Math.PI * 2), rr = r * Math.sqrt(R(0.06, 1));
      const g = V(center.x + Math.cos(a) * rr, 0, center.z + Math.sin(a) * rr);
      const d = R(0, dur * 0.3), sz = R(0.55, 0.9) * s, life = dur - d, hgt = R(0.6, 1.0);
      all.push(E.wait(d).then(() => {
        E.spawn({ layer: 'glow', cell: 'glow', pos: V(g.x, 0.05, g.z), flat: true, s: sz * 3, life, heat: 0.62, dens: 0.75 });
        return E.every(0.06 / Math.max(0.5, E.k), life, (u) => {
          const f = u < 0.15 ? u / 0.15 : u > 0.65 ? 1 - (u - 0.65) / 0.35 : 1;
          if (Math.random() > f) return;
          const deepL = Math.random() < 0.45, up = hgt * sz * 2 / 0.5;
          E.spawn({ layer: deepL ? 'deep' : 'fire', cell: 'wisp', pos: g.clone().add(V(R(-0.12, 0.12) * sz, 0.15 * sz, R(-0.12, 0.12) * sz)),
            vel: V(R(-0.2, 0.2), up * R(0.7, 1), R(-0.2, 0.2)), drag: 1.2, size: deepL ? [0.75 * sz, 1.05 * sz] : [0.6 * sz, 0.85 * sz],
            sz: q => (0.6 + 0.7 * Math.sqrt(q)) * (1 - q * 0.4), rot: R(-0.15, 0.15), life: R(0.42, 0.58), heat: deepL ? 1.0 : R(1.05, 1.2), occ: 0.3, erode: 0.8,
            fn: (p, dt) => { p.vel.x += Math.sin(p.pos.y * 4 + E.time * 3 + p.seed * 9) * dt * 1.6; } });
          if (Math.random() < 0.12) embers(g.clone().add(V(0, 0.4 * sz, 0)), { n: 1, s: 0.8, speed: 0.6 });
          E.light(g, 2.2 * s * f, 0.08);
        });
      }));
    }
    return Promise.all(all);
  }

  /** 2) LUỒNG LỬA PHUN: lưỡi lửa dài thon bay theo hướng phun (đầu dày, đuôi rách), loe dần, cuối luồng cuộn bốc lên */
  function jet(a, b, { dur = 1.2, s = 1, spread = 2.2 } = {}) {
    let acc = 0;
    return E.tween(dur, (u, dt) => {
      const d = b.clone().sub(a), len = d.length(); d.normalize();
      const f = Math.min(1, u * 6) * (u > 0.85 ? (1 - u) / 0.15 : 1);
      acc += dt;
      const step = 0.012 / Math.max(0.45, E.k);
      while (acc > step) {
        acc -= step;
        if (Math.random() > f) continue;
        const life = R(0.38, 0.5), spd = len / life * R(0.95, 1.2);
        const jit = V(R(-1, 1), R(-0.5, 1), R(-1, 1)).multiplyScalar(spread);
        const deepL = Math.random() < 0.5;
        E.spawn({ layer: deepL ? 'deep' : 'fire', cell: deepL ? 'wisp' : pick(['jet', 'jet', 'wisp', 'blob']), pos: a.clone(), vel: d.clone().multiplyScalar(spd).add(jit), drag: 1.0, buoy: 1.2,
          align: true, size: deepL ? [0.75 * s, 0.85 * s] : [0.8 * s, 1.1 * s], sz: q => 0.35 + q * 2.6, stretch: 0,
          life, heat: deepL ? 1.0 : R(1.1, 1.3), occ: 0.45, erode: 0.95, rot: deepL ? Math.PI : 0 });
      }
      if (Math.random() < 0.35 * f) lick(b.clone().setY(0).add(V(R(-0.4, 0.4), 0, R(-0.3, 0.3))), { s: R(0.7, 1.0) * s });
      if (Math.random() < 0.25 * f) embers(b, { n: 1, speed: 1.3 });
      E.light(a.clone().lerp(b, 0.5), 7 * f, 0.05);
    });
  }

  /** 3) LỬA NỔ CUỘN (hình nấm): chớp → khối cuộn nóng bốc vọt lên và nở → nguội dần thành khói cuộn; thân nấm là lửa bốc; vòng cuộn sát đất toả ra */
  function billowBlast(at, { s = 1 } = {}) {
    const g = V(at.x, 0, at.z);
    flash(V(g.x, 0.6 * s, g.z), 1.2 * s, 0.4);
    E.light(V(g.x, 1, g.z), 16 * s, 0.35);
    // mũ nấm: lớp đỏ (thường) + lớp sáng (cộng) cùng bốc, rồi khói cuộn cùng chỗ nối tiếp
    for (let i = 0; i < E.count(9); i++) {
      const off = V(R(-0.45, 0.45), R(0, 0.3), R(-0.45, 0.45)).multiplyScalar(s), up = R(3.2, 4.2) * s;
      const vel = V(off.x * 1.4, up, off.z * 1.4);
      E.spawn({ layer: 'deep', cell: 'billow', pos: g.clone().add(off).add(V(0, 0.5 * s, 0)), vel: vel.clone(), drag: 2.0, s: R(1.3, 1.7) * s, sz: q => 0.5 + Math.sqrt(q) * 1.1,
        spin: R(-0.8, 0.8), life: R(0.7, 0.9), heat: 1.0, dens: 0.75, erode: 1.0 });
      E.spawn({ cell: 'billow', pos: g.clone().add(off).add(V(0, 0.5 * s, 0)), vel: vel.clone(), drag: 2.0, s: R(1.1, 1.4) * s, sz: q => 0.5 + Math.sqrt(q) * 1.0,
        spin: R(-0.8, 0.8), life: R(0.7, 0.9), heat: 1.3, occ: 0.6, erode: 0.9 });
      E.spawn({ layer: 'smoke', cell: 'billow', pos: g.clone().add(off).add(V(0, 0.9 * s, 0)), vel: vel.clone().multiplyScalar(0.85), drag: 1.6, s: R(1.4, 1.8) * s,
        sz: q => 0.6 + q * 0.9, spin: R(-0.5, 0.5), life: R(1.8, 2.4), heat: 1.0, dens: R(0.6, 0.85), erode: 0.7, delay: 0.32 });
    }
    // thân nấm
    E.every(0.035 / Math.max(0.5, E.k), 0.7, (u) => {
      E.spawn({ layer: Math.random() < 0.5 ? 'deep' : 'fire', cell: 'wisp', pos: g.clone().add(V(R(-0.25, 0.25), 0.2, R(-0.25, 0.25)).multiplyScalar(s)),
        vel: V(R(-0.3, 0.3), R(3, 4) * s * (1 - u * 0.5), R(-0.3, 0.3)), drag: 1.5, size: [0.8 * s, 1.2 * s], sz: q => 0.7 + q * 0.5, life: R(0.45, 0.6), heat: 1.1, occ: 0.4, erode: 0.9 });
    });
    // vòng cuộn sát đất
    for (let i = 0; i < E.count(14); i++) {
      const a = i / 14 * Math.PI * 2 + R(-0.15, 0.15), d = V(Math.cos(a), 0, Math.sin(a));
      E.spawn({ layer: i % 2 ? 'deep' : 'fire', cell: 'billow', pos: g.clone().add(V(0, 0.3 * s, 0)), vel: d.clone().multiplyScalar(R(4, 5.5) * s).add(V(0, 0.5, 0)), drag: 3.2,
        s: R(0.7, 0.9) * s, sz: q => 0.6 + q * 0.8, spin: R(-1, 1), life: R(0.6, 0.85), heat: 1.0, occ: 0.5, erode: 0.9 });
      if (i % 3 === 0) E.spawn({ layer: 'smoke', cell: 'puff', pos: g.clone().add(d.clone().multiplyScalar(1.4 * s)).add(V(0, 0.4, 0)), vel: d.clone().multiplyScalar(0.8).add(V(0, 0.5, 0)),
        drag: 0.8, s: 1.0 * s, sz: q => 0.6 + q, life: 1.6, heat: 0.8, dens: 0.6, erode: 0.7, delay: 0.25 });
    }
    sparks(V(g.x, 0.8 * s, g.z), { n: 14, s });
    embers(V(g.x, 1.4 * s, g.z), { n: 12, spread: 1.6, speed: 2.2 });
    groundGlow(g, { s: 1.6 * s, life: 1.2 });
    E.spawn({ cell: 'scorch', layer: 'smoke', pos: V(g.x, 0.03, g.z), flat: true, s: 2.6 * s, life: 3.5, heat: 0.4, dens: 0.55, erode: 0.6 });
    return E.wait(1.4);
  }

  /** 4) VỆT ĐUÔI LỬA: đầu lửa chạy theo path(u) → để lại dải lửa liền mạch, dải bốc lên và rách dần thành lưỡi lửa */
  function trail(path, { dur = 1.0, s = 1, head = true } = {}) {
    const prev = path(0).clone(); let acc = 0;
    return E.tween(dur, (u, dt) => {
      const p = path(u), v = p.clone().sub(prev);
      const sp = v.length() / Math.max(dt, 1e-3);
      acc += dt;
      const step = 0.01 / Math.max(0.5, E.k);
      let k = 0;
      while (acc > step) {
        acc -= step; k++;
        const q = prev.clone().lerp(p, Math.random());
        const dv = v.clone().normalize();
        E.spawn({ cell: 'trail', pos: q, vel: dv.clone().multiplyScalar(0.3), drag: 2, align: true,
          size: [0.85 * s, Math.max(1.0, sp * 0.12) * s], sz: q2 => 1 + q2 * 0.3, life: R(0.28, 0.4), heat: R(1.05, 1.2), occ: 0.45, erode: 1.0 });
        if (k % 2 === 0) E.spawn({ layer: 'deep', cell: 'wisp', pos: q.clone(), vel: V(R(-0.2, 0.2), R(0.6, 1.1), R(-0.2, 0.2)), buoy: 1.4, drag: 0.6,
          size: [0.85 * s, 1.15 * s], sz: q2 => 0.6 + q2 * 0.7, life: R(0.5, 0.7), heat: 1.05, erode: 0.85 });
        if (Math.random() < 0.08) embers(q, { n: 1, speed: 0.6 });
      }
      if (head) E.spawn({ cell: 'blob', pos: p.clone(), s: 0.7 * s, spin: 3, life: 0.06, heat: 1.35, occ: 0.4, erode: 0 });
      E.light(p, 5 * s, 0.05);
      prev.copy(p);
    });
  }

  /** 5) VẾT CÀO LỬA: 3 vết cong sắc, trắng nóng lúc chém rồi nguội đỏ, mép bốc lưỡi lửa nhỏ, tia văng */
  function claws(at, { s = 1, n = 3, tilt = -0.55, gap = 0.42 } = {}) {
    const all = [];
    for (let i = 0; i < n; i++) {
      all.push(E.wait(i * 0.07).then(() => {
        const off = (i - (n - 1) / 2) * gap * s;
        const c = at.clone().addScaledVector(E.camR, off * Math.cos(tilt) + 0.0).addScaledVector(E.camU, -off * Math.sin(tilt) * 0.3);
        const W = 1.5 * s, Hh = 2.1 * s, rot = tilt + R(-0.06, 0.06);
        const grow = q => Math.min(1, 0.35 + q * 6);
        E.spawn({ layer: 'deep', cell: 'claw', pos: c, size: [W * 1.08, Hh * 1.1], rot, sz: grow, life: 0.8, heat: 1.05, erode: 0.7 });
        E.spawn({ cell: 'claw', pos: c, size: [W, Hh], rot, sz: grow, life: 0.6, heat: 1.4, occ: 0.5, erode: 0.6 });
        E.spawn({ layer: 'glow', cell: 'glow', pos: c, s: 1.6 * s, life: 0.2, heat: 0.9, dens: 0.6 });
        // lưỡi lửa nhỏ bốc từ dọc vết
        const cr = Math.cos(rot), sr = Math.sin(rot);
        for (let j = 0; j < E.count(7); j++) {
          const uu = R(-0.85, 0.85), vv = 0.5 - 0.85 * uu * uu;
          const lx = uu * W / 2, ly = vv * Hh / 2, wx = cr * lx - sr * ly, wy = sr * lx + cr * ly;
          const p = c.clone().addScaledVector(E.camR, wx).addScaledVector(E.camU, wy);
          E.spawn({ layer: j % 2 ? 'deep' : 'fire', cell: 'wispT', pos: p, vel: V(R(-0.2, 0.2), R(0.8, 1.4), R(-0.2, 0.2)), buoy: 1.2, size: [0.35 * s, 0.55 * s],
            sz: q => 0.5 + q * 0.8, life: R(0.4, 0.6), heat: 1.1, occ: 0.3, erode: 0.9, delay: R(0.03, 0.12) });
        }
        sparks(c, { n: 5, s: 0.8, dir: E.camR.clone().multiplyScalar(Math.cos(rot) > 0 ? 1 : -1) });
        E.light(c, 6 * s, 0.1);
      }));
    }
    return Promise.all(all).then(() => E.wait(0.5));
  }

  /** 6) GIỌT LỬA RƠI: giọt có đầu tròn nóng + đuôi rách, rơi có trọng lực; chạm đất bắn toé, tia văng, bén thành đốm cháy nhỏ */
  function drops(center, { n = 10, r = 1.8, H = 4.5, s = 1, span = 1.0, burn = 0.9 } = {}) {
    const all = [];
    for (let i = 0; i < E.count(n); i++) {
      const a = R(0, Math.PI * 2), rr = r * Math.sqrt(R(0.02, 1));
      const g = V(center.x + Math.cos(a) * rr, 0, center.z + Math.sin(a) * rr);
      all.push(E.wait(R(0, span)).then(() => new Promise(done => {
        const start = g.clone().add(V(R(-0.5, 0.5), H * R(0.85, 1.1), R(-0.5, 0.5)));
        let landed = false;
        E.spawn({ cell: 'drop', pos: start, vel: V(R(-0.6, 0.6), -R(2, 3), R(-0.6, 0.6)), acc: V(0, -9, 0), align: true, size: [0.9 * s, 1.5 * s], stretch: 0.02,
          life: 3, heat: 1.02, occ: 0.5, erode: 0,
          fn: (p, dt) => {
            if (Math.random() < 0.5) E.spawn({ layer: 'deep', cell: 'wispT', pos: p.pos.clone(), vel: V(0, 0.6, 0), buoy: 1, size: [0.45 * s, 0.65 * s], sz: q => 0.6 + q * 0.6, life: 0.3, heat: 0.95, erode: 1 });
            if (p.pos.y <= 0.12 && !landed) {
              landed = true; p.t = p.life;
              const hit = V(p.pos.x, 0.05, p.pos.z);
              for (let j = 0; j < E.count(6); j++) {
                const b = R(0, Math.PI * 2);
                E.spawn({ cell: 'wispT', pos: hit.clone().add(V(0, 0.1, 0)), vel: V(Math.cos(b) * R(1, 2), R(1.5, 2.6), Math.sin(b) * R(1, 2)), acc: V(0, -6, 0), drag: 1.5,
                  size: [0.22 * s, 0.32 * s], align: true, life: R(0.3, 0.45), heat: 1.15, occ: 0.4, erode: 0.9 });
              }
              sparks(hit, { n: 4, s: 0.6 });
              E.spawn({ layer: 'glow', cell: 'glow', pos: hit, flat: true, s: 1.3 * s, life: 0.5, heat: 0.75, dens: 0.8 });
              E.light(hit, 3, 0.05);
              if (burn > 0) groundFires(hit, { r: 0.05, n: 1, dur: burn, s: 0.8 * s }).then(done); else done();
            }
          } });
      })));
    }
    return Promise.all(all);
  }

  /** 7) THAN HỒNG NỨT ĐẤT: đường nứt đỏ rực toả trên mặt đất, phập phồng như than thở; vết sém đen bên dưới; lửa nhỏ + tàn bốc từ khe */
  function crackGlow(center, { s = 1, dur = 2.4 } = {}) {
    const g = V(center.x, 0.04, center.z), rot = R(0, 6.28);
    E.spawn({ cell: 'scorch', layer: 'smoke', pos: V(g.x, 0.03, g.z), flat: true, s: 4.2 * s, life: dur + 0.8, heat: 0.15, dens: 1, erode: 0.3 });
    const fade = q => (q < 0.12 ? q / 0.12 : q > 0.7 ? 1 - (q - 0.7) / 0.3 : 1);
    const pulse = (p, dt, q) => { p.dens = (0.75 + 0.25 * Math.sin(E.time * 7 + p.seed * 6)) * fade(q) / Math.max(0.05, (1 - q) * Math.min(1, q * 12)); };
    E.spawn({ layer: 'glow', cell: 'crack', pos: g.clone().setY(0.05), flat: true, s: 4 * s, rot, life: dur, heat: 0.72, fn: (p, dt, q) => { pulse(p, dt, q); p.dens *= 1.1; } });
    E.spawn({ layer: 'glow', cell: 'glow', pos: g.clone().setY(0.05), flat: true, s: 2.2 * s, life: dur, heat: 0.5, fn: (p, dt, q) => { pulse(p, dt, q); p.dens *= 0.3; } });
    return E.every(0.05 / Math.max(0.5, E.k), dur, (u) => {
      const f = fade(u);
      const a = rot + ((Math.random() * 7) | 0) / 7 * Math.PI * 2 + R(-0.1, 0.1), rr = R(0.2, 1.5) * s;
      const p = V(g.x + Math.cos(a) * rr, 0.05, g.z - Math.sin(a) * rr);
      if (Math.random() < 0.55 * f) E.spawn({ layer: Math.random() < 0.5 ? 'deep' : 'fire', cell: 'wispT', pos: p, vel: V(0, R(0.9, 1.6), 0), buoy: 1, drag: 0.8,
        size: [0.3 * s, 0.45 * s], sz: q => 0.6 + q * 0.6, life: R(0.35, 0.55), heat: 1.05, occ: 0.3, erode: 0.9 });
      if (Math.random() < 0.15 * f) embers(p, { n: 1, speed: 0.7, s: 0.8 });
      E.light(g, 4 * s * f * (0.8 + 0.2 * Math.sin(E.time * 7)), 0.06);
    });
  }

  /** 8) LỬA LÕI TRẮNG XANH (riêng Mega): lõi trắng ngả xanh, quầng 3 lớp, vành lưỡi lửa phụt ra mọi hướng rồi cong lên, dải màu 'sun' */
  function sunCore(at, { s = 1, dur = 2.0 } = {}) {
    const keep = (p) => { p.pos.copy(at); };
    const cores = [];
    for (let i = 0; i < 3; i++) cores.push(E.spawn({ layer: i === 2 ? 'deep' : 'fire', cell: i ? 'blob2' : 'blob1', pal: 'sun', pos: at.clone(), s: (1.3 + i * 0.25) * s, spin: (i - 1) * 2 + 1, life: dur, heat: [1.6, 1.25, 1.1][i], occ: 0.7, erode: 0, fn: keep }));
    E.spawn({ layer: 'glow', cell: 'glow', pal: 'sun', pos: at.clone(), s: 3.6 * s, life: dur, heat: 0.5, dens: 0.9, fn: (p, dt, q) => { p.dens = 0.45 / Math.max(0.05, (1 - q) * Math.min(1, q * 12)) * Math.min(1, q * 8, (1 - q) * 5); } });
    E.spawn({ layer: 'glow', cell: 'glow', pal: 'sun', pos: at.clone(), s: 1.8 * s, life: dur, heat: 0.97, dens: 0.9, fn: (p, dt, q) => { p.dens = 0.5 / Math.max(0.05, (1 - q) * Math.min(1, q * 12)) * Math.min(1, q * 8, (1 - q) * 5); } });
    return E.every(0.012 / Math.max(0.5, E.k), dur, (u) => {
      const f = Math.min(1, u * 6, (1 - u) * 5);
      if (Math.random() > f) return;
      const d = V(R(-1, 1), R(-1, 1), R(-1, 1)).normalize();
      const deepL = Math.random() < 0.5;
      E.spawn({ layer: deepL ? 'deep' : 'fire', cell: deepL ? 'wisp' : pick(['wispT', 'jet']), pal: deepL ? 'fire' : 'sun', pos: at.clone().addScaledVector(d, 0.75 * s),
        vel: d.clone().multiplyScalar(R(1.6, 2.6) * s), drag: 2.2, buoy: 1.6, align: true, size: deepL ? [0.6 * s, 0.85 * s] : [0.4 * s, 0.75 * s],
        sz: q => 0.6 + q * 0.9, life: R(0.45, 0.65), heat: deepL ? 1.0 : R(1.05, 1.25), occ: 0.4, erode: 0.9 });
      if (Math.random() < 0.08) E.spawn({ cell: 'spark', pal: 'sun', pos: at.clone().addScaledVector(d, 0.8 * s), vel: d.clone().multiplyScalar(R(2, 3.5)), drag: 1, buoy: 0.4,
        s: R(0.08, 0.13), stretch: 0.06, life: R(0.7, 1.2), heat: 1.45, occ: 0.1, erode: 0.2 });
      E.light(at, 12 * s * f, 0.05);
    }).then(() => cores.forEach(c => c && (c.life = 0)));
  }

  return { V, R, pick, lick, blaze, embers, sparks, smoke, groundGlow, flash, burst, fireball,
    groundFires, jet, billowBlast, trail, claws, drops, crackGlow, sunCore };
}

// ═════════════ 3. CHIÊU MẪU ═════════════
export function fireSamples(THREE, E) {
  const K = fireKit(THREE, E);
  const { V, R, pick, lick, blaze, embers, sparks, smoke, groundGlow, flash, burst, fireball } = K;
  const S = (c) => c.sfx || {};
  const q0 = () => R(0.95, 1.15);
  const away = (p) => { const d = p.clone().sub(E.camPos()); d.y = 0; return d.normalize(); };

  const hoaCau = { id: 'f_ball', row: 'light', side: 'ranged', vn: 'Hoả Cầu', en: 'Fire Orb', desc: 'Tụ lửa thành quả cầu, ném thẳng, nổ tung và cháy âm ỉ.',
    async run(C) {
      const a = C.from().add(C.dir.clone().multiplyScalar(0.8)).add(V(0, 0.25, 0));
      S(C).charge?.('fire', 1, 0.55);
      // lấy đà: lửa xoáy hút vào, quả cầu lớn dần
      const core = E.spawn({ cell: 'blob1', pos: a, s: 1.1, sz: u => 0.15 + Math.min(1, u * 1.2) * 0.85, spin: 3, life: 0.6, heat: 1.35, occ: 0.4, erode: 0 });
      E.spawn({ layer: 'glow', cell: 'glow', pos: a, s: 2.4, sz: u => 0.3 + u * 0.7, life: 0.6, heat: 0.85, dens: 0.8, fn: (p) => {} });
      E.every(0.02, 0.55, (u) => {
        const d = V(R(-1, 1), R(-0.6, 1), R(-1, 1)).normalize();
        E.spawn({ cell: 'wispT', pos: a.clone().addScaledVector(d, 1.1), vel: d.clone().multiplyScalar(-3.2), align: true, size: [0.3, 0.6], life: 0.3, heat: 1.1, occ: 0.25, erode: 1 });
        E.light(a, 2 + u * 4, 0.05);
      });
      await E.wait(0.55);
      await fireball(a, C.to(), { s: 1.15, dur: 0.42, h: 0.15 });
      burst(C.to(), { s: 1.2, dir: C.dir });
      C.hit(1.0, { crit: true, kb: 0.4 }); C.shake(0.3, 0.25);
      S(C).impact?.('fire', 1.2);
      blaze(C.ground(C.to()), { dur: 0.9, s: 0.75, rate: 0.07, r: 0.5, smokeK: 0.6 });
      await E.wait(0.9);
    } };

  const phunLua = { id: 'f_breath', row: 'medium', side: 'ranged', vn: 'Phun Lửa', en: 'Flame Breath', desc: 'Phun một luồng lửa liên tục, loe rộng dần, địch bị lửa trùm.',
    async run(C) {
      const a = C.from().add(C.dir.clone().multiplyScalar(0.55)).add(V(0, 0.2, 0));
      S(C).charge?.('fire', 1, 0.3);
      flash(a, 0.35, 0.2);
      await E.wait(0.18);
      let tick = 0, acc = 0;
      await E.tween(1.15, (u, dt) => {
        const t = C.to(), d = t.clone().sub(a), len = d.length(); d.normalize();
        const spd = len / 0.36;
        acc += dt;
        const step = 0.011 / Math.max(0.45, E.k);
        while (acc > step) {
          acc -= step;
          const jit = V(R(-1, 1), R(-0.6, 1), R(-1, 1)).multiplyScalar(0.9);
          // luồng: hạt nóng sát miệng, loe và nguội dần khi bay; cuối luồng cuộn lên
          E.spawn({ cell: pick(['wispT', 'wisp', 'blob']), pos: a.clone().add(V(R(-0.05, 0.05), R(-0.05, 0.05), R(-0.05, 0.05))),
            vel: d.clone().multiplyScalar(spd * R(0.9, 1.15)).add(jit), drag: 0.9, buoy: 1.4, align: true, rot: Math.PI,
            size: [0.4, 0.6], sz: q => 0.5 + q * 3.4, life: R(0.42, 0.55), heat: q0(), occ: 0.5, erode: 1.0 });
        }
        if (Math.random() < 0.5) lick(C.ground(t).add(V(R(-0.5, 0.5), 0, R(-0.4, 0.4))), { s: R(0.8, 1.2) });
        if (Math.random() < 0.12) smoke(t.clone().add(V(0, 1.6, 0)).addScaledVector(away(t), 0.7), { n: 1, s: 1, warm: 1 });
        if (Math.random() < 0.3) embers(t, { n: 1, speed: 1.4 });
        E.light(a.clone().lerp(t, 0.6), 8, 0.05);
        tick += dt;
        if (tick > 0.24) { tick = 0; C.hit(0.24, { kb: 0.05 }); C.shake(0.05, 0.1); }
      });
      blaze(C.ground(C.to()), { dur: 0.7, s: 1.0, rate: 0.05, r: 0.45, smokeK: 0.8 });
      groundGlow(C.to(), { s: 1.2, life: 1.0 });
      smoke(C.to().add(V(0, 1.6, 0)).addScaledVector(away(C.to()), 0.7), { n: 4, s: 1.1, spread: 0.5 });
      await E.wait(0.8);
    } };

  const locLua = { id: 'f_vortex', row: 'heavy', side: 'ranged', vn: 'Lốc Lửa', en: 'Fire Vortex', desc: 'Đất quanh địch bén lửa, rồi một cột lửa xoáy dựng lên cuốn địch, tàn lửa bay vòng, nổ trên đỉnh.',
    async run(C) {
      const g = C.ground(C.to());
      const H = 3.7;
      S(C).charge?.('fire', 1.4, 0.5);
      // 1) đất bén lửa: nhiều đốm cháy nhỏ rải quanh chân (kiểu Đại Hoả Tinh cũ, thầy thích)
      for (let i = 0; i < E.count(12); i++) {
        const a = R(0, Math.PI * 2), r = R(0.9, 2.3);
        E.wait(R(0, 0.35)).then(() => blaze(V(g.x + Math.cos(a) * r, 0, g.z + Math.sin(a) * r), { dur: R(1.8, 2.6), s: R(0.4, 0.6), rate: 0.16, r: 0.06, smokeK: 0.15 }));
      }
      groundGlow(g, { s: 1.6, life: 2.8 });
      await E.wait(0.3);
      // 2) cột lửa xoáy: 3 dải xoắn ốc + lõi sáng dọc trục + tàn lửa cuốn quanh
      let tick = 0, acc = 0;
      const radius = (h, grow) => (1.0 + 0.9 * h / H - 0.3 * Math.exp(-((h / H - 0.25) ** 2) / 0.012)) * (0.75 + 0.25 * grow);
      await E.tween(1.7, (u, dt) => {
        const grow = Math.min(1, u * 2.2), Hn = H * (0.35 + 0.65 * grow);
        acc += dt;
        const step = 0.009 / Math.max(0.45, E.k);
        while (acc > step) {
          acc -= step;
          // dải xoắn: đốm lửa nhỏ dựng đứng, đi lên theo xoắn ốc
          const arm = (Math.random() * 3) | 0;
          const a0 = arm * Math.PI * 2 / 3 + E.time * 4.2 + R(-0.35, 0.35);
          const life = R(0.55, 0.8);
          const deepL = Math.random() < 0.5;
          E.spawn({ layer: deepL ? 'deep' : 'fire', cell: 'wisp', pos: V(g.x, 0.2, g.z), s: 1, size: deepL ? [R(1.0, 1.3), R(1.4, 1.8)] : [R(0.75, 1.0), R(1.0, 1.35)], rot: R(-0.15, 0.15),
            sz: q => 0.75 + q * 0.6, life, heat: deepL ? R(0.95, 1.1) : R(1.0, 1.15), occ: 0.3, erode: 0.8,
            fn: (p, dt2, q) => {
              const h = q * Hn, a = a0 + q * 5.5, r = radius(h, grow);
              p.pos.set(g.x + Math.cos(a) * r, h + 0.2, g.z + Math.sin(a) * r); p.vel.set(0, 0, 0);
            } });
          // lõi: khối lửa nóng dọc trục, giúp nhìn ra THÂN CỘT
          if (Math.random() < 0.35) {
            const h0 = R(0, 0.3) * Hn;
            E.spawn({ cell: pick(['blob', 'wispT']), pos: V(g.x + R(-0.15, 0.15), h0 + 0.3, g.z + R(-0.15, 0.15)), vel: V(0, R(2.5, 4), 0), drag: 0.3,
              size: [R(1.0, 1.3), R(1.3, 1.7)], rot: R(-0.1, 0.1), spin: R(-1, 1), sz: q => 0.8 + q * 0.6, life: R(0.5, 0.75), heat: R(0.95, 1.1), occ: 0.55, erode: 0.9 });
          }
        }
        // tàn lửa cuốn vòng quanh cột rồi văng ra
        for (let i = 0; i < E.count(3); i++) {
          const a0 = R(0, Math.PI * 2), h0 = R(0.2, 0.9) * Hn, r0 = radius(h0, grow) + R(0.2, 0.6), sd = R(0, 9);
          E.spawn({ cell: 'spark', pos: V(g.x + Math.cos(a0) * r0, h0, g.z + Math.sin(a0) * r0), s: R(0.07, 0.12), stretch: 0.05, life: R(0.8, 1.4), heat: R(1.25, 1.45), occ: 0.1, erode: 0.2,
            fn: (p, dt2, q) => { const a = a0 + q * 7 + sd, r = r0 + q * 1.6; const nx = g.x + Math.cos(a) * r, nz = g.z + Math.sin(a) * r;
              p.vel.set((nx - p.pos.x) / Math.max(dt2, 1e-3), 1.2, (nz - p.pos.z) / Math.max(dt2, 1e-3)); } });
        }
        if (Math.random() < 0.2 && grow > 0.6) smoke(V(g.x, Hn + 0.4, g.z).addScaledVector(away(g), 0.6), { n: 1, s: 1.4, spread: 0.6, warm: 1 });
        E.light(V(g.x, 1.6, g.z), 10 + Math.sin(E.time * 13) * 2.5, 0.05);
        tick += dt;
        if (tick > 0.3) { tick = 0; C.hit(0.25, { kb: 0 }); C.shake(0.06, 0.1); }
      });
      // 3) nổ trên đỉnh, giọt lửa rơi, đất cháy âm ỉ
      const top = V(g.x, H * 0.85, g.z);
      burst(top, { s: 1.3, smokeN: 6 });
      C.hit(0.8, { crit: true, kb: 0.4 }); C.shake(0.4, 0.35);
      S(C).impact?.('fire', 1.6);
      for (let i = 0; i < E.count(12); i++) E.spawn({ cell: 'blob2', pos: top.clone().add(V(R(-1, 1), 0, R(-1, 1))), vel: V(R(-2, 2), R(1, 3), R(-2, 2)), acc: V(0, -9, 0), s: R(0.25, 0.4), life: R(0.8, 1.1), heat: 1.1, occ: 0.5, erode: 0.7 });
      embers(top, { n: 14, spread: 1.6, speed: 2.4 });
      await E.wait(1.0);
    } };

  return { type: 'fire', vn: 'Lửa', SAMPLES: [hoaCau, phunLua, locLua], kit: K };
}

// ═════════════ 4. BẢNG 16 HOẠ TIẾT (trang 3d-tree-motifs.html) ═════════════
export function fireMotifs(THREE, E, K = fireKit(THREE, E)) {
  const { V, R } = K;
  const O = V(0, 0, 0);
  const MOTIFS = [
    // ── đang có ──
    { g: 0, n: 'Lưỡi lửa mềm', d: 'Thân lửa chính: 48 hình có chẻ nhánh, lỗ thủng, mép gợn. 2 lớp: đỏ cam bên dưới + vàng sáng bên trên.',
      run: () => E.every(0.05, 1.8, () => K.lick(V(R(-0.35, 0.35), 0, R(-0.3, 0.3)), { s: R(0.9, 1.2) })).then(() => E.wait(0.8)) },
    { g: 0, n: 'Khối lửa đặc', d: 'Lõi tròn dày cuộn xoáy, dùng cho quả cầu lửa.',
      run: async () => { const a = V(0, 1.4, 0); for (let i = 0; i < 3; i++) E.spawn({ cell: i ? 'blob2' : 'blob1', pos: a, s: 1.3 - i * 0.15, spin: (i - 1) * 4 + 2, sz: q => Math.min(1, q * 8), life: 1.8, heat: 1.35 - i * 0.05, occ: 0.4, erode: 0 });
        E.spawn({ layer: 'glow', cell: 'glow', pos: a, s: 3, life: 1.8, heat: 0.85, dens: 1 }); E.every(0.1, 1.8, () => E.light(a, 6, 0.1)); await E.wait(2.2); } },
    { g: 0, n: 'Khói', d: 'Cụm khói nâu xám, gợn như bông cải, nở to dần, phần dưới được lửa hắt ấm.',
      run: () => E.every(0.25, 1.6, () => K.smoke(V(0, 0.6, 0), { n: 2, s: 1.2, spread: 0.4 })).then(() => E.wait(1.8)) },
    { g: 0, n: 'Tia lửa', d: 'Vệt sáng dài văng nhanh lúc trúng đòn, rơi theo trọng lực.',
      run: async () => { for (let i = 0; i < 4; i++) { K.sparks(V(0, 1.2, 0), { n: 14 }); E.light(V(0, 1.2, 0), 5, 0.05); await E.wait(0.4); } await E.wait(0.5); } },
    { g: 0, n: 'Tàn lửa', d: 'Hạt đỏ cam bay lượn chậm, nguội và tắt dần.',
      run: () => E.every(0.15, 1.8, () => K.embers(V(R(-0.5, 0.5), 0.3, R(-0.4, 0.4)), { n: 3, speed: 1.2 })).then(() => E.wait(1.2)) },
    { g: 0, n: 'Quầng sáng', d: 'Chớp sáng tròn lúc nổ + vệt sáng cam loang trên sàn.',
      run: async () => { for (let i = 0; i < 2; i++) { K.flash(V(0, 1.2, 0), 1.2, 0.45); K.groundGlow(O, { s: 1.4, life: 1.0 }); await E.wait(1.1); } } },
    { g: 0, n: 'Vết cháy sém', d: 'Mảng đen loang trên đất sau khi nổ, mờ dần.',
      run: async () => { E.spawn({ cell: 'scorch', layer: 'smoke', pos: V(0, 0.03, 0), flat: true, s: 3, life: 2.6, heat: 0.4, dens: 0.65, erode: 0.6 }); await E.wait(2.8); } },
    { g: 0, n: 'Ánh lửa hắt', d: 'Đèn cam chập chờn hắt lên sàn và cột đá bên cạnh (nhìn cột đá đổi màu).',
      run: async () => { E.spawn({ layer: 'glow', cell: 'glow', pos: V(-1.2, 0.8, -0.4), s: 1.2, life: 2, heat: 0.9, dens: 1 }); await E.every(0.05, 2, u => E.light(V(-1.2, 0.5, -0.4), 14 * Math.sin(Math.PI * u), 0.05)); await E.wait(0.6); } },
    // ── mới ──
    { g: 1, n: 'Đốm cháy trên sàn', d: 'Học theo Đại Hoả Tinh cũ: nhiều cột lửa nhỏ dựng đứng rải khắp sàn, cháy âm ỉ rồi lụi. Dùng sau khi trúng đòn.',
      run: () => K.groundFires(O, { r: 2.2, n: 12, dur: 2.6 }).then(() => E.wait(0.4)) },
    { g: 1, n: 'Luồng lửa phun', d: 'Lưỡi lửa dài thon bay theo hướng phun, đầu dày đuôi rách, loe rộng dần, cuối luồng bốc lên. Dùng cho Phun Lửa, Đạn Lửa.',
      run: () => K.jet(V(-2.8, 1.2, 0.6), V(2.2, 1.0, -0.6), { dur: 1.6 }).then(() => E.wait(0.7)) },
    { g: 1, n: 'Lửa nổ cuộn', d: 'Khối lửa cuộn bốc vọt lên như nấm, nguội dần thành khói cuộn; vòng cuộn sát đất toả ra. Dùng cho Hoả Quyền, Sao Chổi.',
      run: () => K.billowBlast(O, { s: 1 }).then(() => E.wait(1.2)) },
    { g: 1, n: 'Vệt đuôi lửa', d: 'Dải lửa liền mạch kéo theo đường bay/quét, bốc lên và rách thành lưỡi lửa. Dùng cho Sao Chổi, Đuôi Lửa Quét, Lượn Lửa.',
      run: () => K.trail(u => V(Math.cos(u * Math.PI * 1.6 + 2.6) * 2.0, 0.9 + Math.sin(u * Math.PI) * 0.9, Math.sin(u * Math.PI * 1.6 + 2.6) * 1.1), { dur: 1.1 }).then(() => E.wait(1.0)) },
    { g: 1, n: 'Vết cào lửa', d: '3 vết cong sắc, trắng nóng lúc chém rồi nguội đỏ, mép bốc lửa nhỏ, tia văng. Dùng cho Cào Lửa, Liên Quyền.',
      run: async () => { await K.claws(V(0, 1.4, 0), { s: 1.1 }); await K.claws(V(0, 1.4, 0), { s: 1.1, tilt: 0.55 }); await E.wait(0.5); } },
    { g: 1, n: 'Giọt lửa rơi', d: 'Giọt có đầu tròn nóng + đuôi rách, rơi xuống, chạm đất bắn toé rồi bén thành đốm cháy nhỏ. Dùng cho Mưa Hoả Tiễn.',
      run: () => K.drops(O, { n: 12, r: 2.0, span: 1.2 }).then(() => E.wait(0.4)) },
    { g: 1, n: 'Than hồng nứt đất', d: 'Đường nứt đỏ rực toả trên mặt đất, phập phồng như than thở, lửa nhỏ + tàn bốc từ khe. Dùng cho Tường Lửa Lăn, Bổ Nhào.',
      run: () => K.crackGlow(O, { s: 1, dur: 2.6 }).then(() => E.wait(0.8)) },
    { g: 1, n: 'Lửa lõi trắng xanh', d: 'Chỉ cho Mega Mặt Trời: lõi trắng ngả xanh rất nóng, quầng nhiều lớp, vành lưỡi lửa phụt ra mọi hướng.',
      run: () => K.sunCore(V(0, 1.7, 0), { s: 1, dur: 2.2 }).then(() => E.wait(0.6)) },
  ];
  return MOTIFS;
}
export const FIRE_TYPE = { key: 'fire', vn: 'Lửa', color: '#c8340c', fx: {}, ramps: { fire: FIRE_RAMP, sun: SUN_RAMP }, shapes: fireShapes, motifs: fireMotifs };
