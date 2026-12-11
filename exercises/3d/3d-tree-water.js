/**
 * 3d-tree-water.js — HOẠ TIẾT HỆ NƯỚC (bảng 16 hoạ tiết, bản thử 08/12).
 *
 * Ngôn ngữ hình hệ Nước:
 *  • Khối TRƠN, mép tròn mượt (không rách như lửa, không sắc như băng), có ĐỐM BÓNG sáng và viền sáng → nhìn ướt, bóng.
 *  • Chuyển động theo TRỌNG LỰC: bắn lên theo đường cong rồi rơi, toé ra khi chạm đất, đọng thành vũng, gợn sóng tròn.
 *  • Bọt trắng ở mép sóng / chỗ va, bong bóng nổi lên rồi vỡ, bụi nước trắng.
 *  • Màu: xanh dương đậm (thân, trộn thường) + xanh nhạt/trắng (đốm bóng, bọt); Mega: xanh ngọc đại dương.
 */
export const WATER_RAMP = [[0, '#020818'], [0.14, '#06204a'], [0.28, '#0a3c80'], [0.42, '#1462b8'], [0.56, '#2a8ae0'],
  [0.68, '#5ab4f4'], [0.8, '#9ad8ff'], [0.9, '#d8f2ff'], [1, '#ffffff']];
export const SEA_RAMP = [[0, '#001414'], [0.14, '#003a3a'], [0.28, '#006060'], [0.42, '#00908a'], [0.56, '#10b8b0'],
  [0.68, '#40dcd0'], [0.8, '#90f4ea'], [0.9, '#d8fff8'], [1, '#ffffff']];
export const WATER_FX = { smokeA: [0.6, 0.7, 0.8], smokeB: [0.92, 0.96, 1.0], flow: 0.25, smokeFlow: 0.1, noiseAmt: 0.45, lightColor: '#6ac8ff', hiMask: 1 };

/**
 * 12/12 VẬT HOẠ TIẾT hệ Nước (khung "chuyền tầng" như Lửa) — 7 ô hình mới, đều trơn bóng có đốm sáng (hàm wet):
 *  el_wblade lưỡi nước trăng khuyết · el_tear giọt nước đuôi dài · el_curl ngọn sóng cuộn · el_orb cầu nước gợn vòng
 *  el_shuriken phi tiêu nước 4 cánh · el_rain giọt mưa hình giọt lệ · el_bubble bong bóng có vệt sáng
 *  (vương miện nước dùng lại ô 'crown' sẵn có). v+ = hướng bay (đi với align).
 */
export function ELEM_CELLS_WATER(wet, fbm, sm) {
  const TAU = Math.PI * 2;
  // ngọn sóng cuộn: ống xoắn ốc dày ngoài → mỏng trong + khối thân sóng phía dưới
  const SP = [], C0 = [0.12, 0.08], TH = TAU * 1.22;
  for (let i = 0; i <= 90; i++) { const t = (i / 90) * TH, a = (200 / 180) * Math.PI - t, r = 0.62 * (1 - (t / TH) * 0.84);
    SP.push([C0[0] + Math.cos(a) * r, C0[1] + Math.sin(a) * r, 0.035 + 0.15 * Math.pow(1 - t / TH, 0.9), t / TH]); }
  return [
    { name: 'el_wblade', fn: (u, v) => {   // LƯỠI NƯỚC TRĂNG KHUYẾT (bụng cong đi trước) + giọt văng ở 2 mũi
      const sA = 0.82 - Math.hypot(u, v + 0.05), sB = Math.hypot(u, v + 0.42) - 0.78, s = Math.min(sA, sB);
      let a = 0, h = 0;
      if (s > -0.01) { const d = Math.max(0, 1 - s / 0.2); [a, h] = wet(d * 1.0, u, v, -0.22, 0.6, 0.2);
        h = Math.min(1, h + Math.exp(-(((sA - 0.035) / 0.028) ** 2)) * 0.55 + (fbm(u * 5, v * 5, 3, 2) - 0.5) * 0.2 * a); }
      for (const [x, y, rr] of [[0.84, -0.42, 0.07], [-0.84, -0.42, 0.07], [0.74, -0.62, 0.05], [-0.74, -0.62, 0.05], [0.88, -0.7, 0.035], [-0.88, -0.7, 0.035]]) {
        const dd = Math.hypot(u - x, v - y) / rr; if (dd < 1.02) { const [a2, h2] = wet(dd, (u - x) / rr, (v - y) / rr); a = Math.max(a, a2); h = Math.max(h, h2); } }
      return [a, h];
    } },
    { name: 'el_tear', fn: (u, v) => {     // GIỌT NƯỚC ĐUÔI DÀI (đầu tròn đi trước v+, đuôi thon kéo dài)
      const hy = 0.5, hr = 0.36, t = (hy - v) / (hy + 0.95);
      if (t > 0.99) return [0, 0];
      const wid = t <= 0 ? hr : hr * Math.pow(Math.max(0, 1 - t), 1.8);
      const d = t <= 0 ? Math.hypot(u, v - hy) / hr : Math.abs(u) / Math.max(0.008, wid) * (1 - 0.3 * t) + 0.3 * t * t;
      let [a, h] = wet(d, u / hr * 0.36, v, -0.1, 0.62, 0.13);
      if (t > 0) { a *= 1 - 0.35 * t; h = Math.min(1, h + Math.exp(-((u / 0.035) ** 2)) * 0.45 * (1 - t) * a); }
      return [a, h];
    } },
    { name: 'el_curl', fn: (u, v) => {     // NGỌN SÓNG CUỘN (đỉnh cuộn sang phải, bọt trắng trên đỉnh)
      let best = 9, bw = 0.1, bt = 0;
      for (const [x, y, w, t] of SP) { const dd = Math.hypot(u - x, v - y) / w; if (dd < best) { best = dd; bw = w; bt = t; } }
      let a = 0, h = 0;
      if (best < 1.02) { [a, h] = wet(best, u, v, -0.15, 0.45, 0.2); if (bt > 0.15 && bt < 0.45) h = Math.min(1, h + 0.5 * sm(0.4, 0.8, fbm(u * 9, v * 9, 7, 2)) * a); }
      const eb = Math.hypot((u + 0.2) / 0.72, (v + 0.5) / 0.34);
      if (eb < 1.02) { const [a2, h2] = wet(eb, u, v + 0.2, -0.4, 0.1, 0.25); a = Math.max(a, a2 * 0.95); h = Math.max(h, h2 * 0.85); }
      return [a, Math.min(1, h)];
    } },
    { name: 'el_orb', fn: (u, v) => {      // CẦU NƯỚC GỢN VÒNG (vòng gợn sáng bên trong)
      const r = Math.hypot(u, v), d = r / 0.8;
      if (d > 1.02) return [0, 0];
      const [a, h] = wet(d, u, v, -0.3, 0.38, 0.2);
      const rings = (Math.exp(-(((r - 0.3) / 0.035) ** 2)) * 0.45 + Math.exp(-(((r - 0.54) / 0.035) ** 2)) * 0.4) * (0.6 + 0.6 * fbm(Math.atan2(v, u) * 2, r * 3, 5, 2));
      return [Math.max(a, rings * 0.8 * a + a * 0.1), Math.min(1, h + rings)];
    } },
    { name: 'el_shuriken', fn: (u, v) => { // PHI TIÊU NƯỚC 4 CÁNH (cánh cong móc), lõi sáng
      const r = Math.hypot(u, v), th = Math.atan2(v, u);
      let k = ((th + r * 1.7) / (TAU / 4)) % 1; if (k < 0) k += 1;
      const edge = Math.max(0.3, 0.2 + 0.72 * Math.pow(1 - k, 2.2)), d = r / edge;
      if (d > 1.02) return [0, 0];
      let [a, h] = wet(d, u, v, -0.15, 0.18, 0.13);
      h = Math.min(1, h + Math.exp(-((r / 0.11) ** 2)) * 0.7 + Math.exp(-(((d - 0.85) / 0.08) ** 2)) * 0.25 * a);
      return [a, h];
    } },
    { name: 'el_rain', fn: (u, v) => {     // GIỌT MƯA HÌNH GIỌT LỆ (bầu tròn đi trước v+, chóp nhọn phía sau)
      const hy = 0.22, hr = 0.55, t = (hy - v) / (hy + 0.92);
      if (t > 0.99) return [0, 0];
      const wid = t <= 0 ? hr : hr * Math.pow(Math.max(0, 1 - t), 1.15) * (1 + 0.45 * t);
      const d = t <= 0 ? Math.hypot(u, v - hy) / hr : Math.abs(u) / Math.max(0.008, wid);
      let [a, h] = wet(Math.min(1.05, d), u, v, -0.2, 0.42, 0.16);
      h = Math.min(1, h + sm(1, 0.6, Math.hypot((u - 0.18) / 0.09, (v - 0.02) / 0.05)) * 0.5);
      return [a, h];
    } },
    { name: 'el_bubble', fn: (u, v) => {   // BONG BÓNG có VỆT SÁNG cong trên-trái + đốm nhỏ dưới-phải
      const r = Math.hypot(u, v), R0 = 0.8, k = r / R0;
      if (k > 1.02) return [0, 0];
      let a = k < 0.6 ? 0.22 : k < 0.86 ? 0.22 + (k - 0.6) / 0.26 * 0.5 : 0.72 * (1 - (k - 0.86) / 0.16);
      a = Math.max(0, a);
      const th = Math.atan2(v, u), inArc = sm(1.55, 1.8, th) * (1 - sm(2.75, 3.0, th));
      const arc = Math.exp(-(((r - 0.6) / 0.045) ** 2)) * inArc;
      const dot = sm(1, 0.5, Math.hypot((u - 0.32) / 0.08, (v + 0.34) / 0.06));
      const rim = sm(0.7, 0.92, k) * (1 - sm(0.92, 1.02, k));
      return [Math.max(a, arc, dot * 0.8), Math.min(1, 0.3 + rim * 0.5 + arc * 1.2 + dot)];
    } },
  ];
}

export function waterShapes(E) {
  const { fbm, sm } = E.noise;
  let sd0 = 23;
  const rr = () => { sd0 = (sd0 * 16807) % 2147483647; return sd0 / 2147483647; };
  const R = (a, b) => a + rr() * (b - a);
  /** "ướt": từ khoảng cách chuẩn hoá d (0 tâm → 1 mép) + toạ độ → [mật độ, sáng]: đốm bóng trên-trái + viền sáng mảnh */
  const wet = (d, u, v, hx = -0.3, hy = 0.35, hr = 0.22) => {
    if (d > 1.02) return [0, 0];
    const a = sm(1.02, 0.62, d);
    const spec = Math.exp(-(((u - hx) ** 2 + (v - hy) ** 2) / (hr * hr)) * 2.2);
    const rim = Math.exp(-(((d - 0.86) / 0.1) ** 2)) * 0.32;
    const body = 0.38 + 0.22 * (1 - d);
    return [a * (0.6 + 0.15 * d), Math.min(1, body + rim + spec * 1.2) * a];
  };
  const glob = (sd) => (u, v) => {
    const th = Math.atan2(v, u), r = Math.hypot(u, v);
    const rad = 0.72 + (fbm(Math.cos(th) * 1.2 + sd, Math.sin(th) * 1.2, sd, 2) - 0.5) * 0.35;
    return wet(r / rad, u, v);
  };
  const drop = () => (u, v) => {          // giọt: đầu tròn dưới, đuôi nhọn trên (v+ = hướng ngược chiều bay khi align với rot π)
    const hy = -0.35, hr = 0.42;
    const t = (v - hy) / (0.95 - hy);
    const wid = t <= 0 ? hr : hr * Math.pow(Math.max(0, 1 - t), 1.3) * Math.sqrt(Math.max(0, 1 - t * 0.3));
    const d = t <= 0 ? Math.hypot(u, v - hy) / hr : Math.abs(u) / Math.max(0.01, wid) * (1 - 0.3 * t) + 0.3 * t * t;
    return wet(d, u, v, -0.12, -0.25, 0.14);
  };
  const crown = (sd) => {
    const n = 7 + ((rr() * 3) | 0), sp = []; for (let i = 0; i < n; i++) sp.push([R(-0.8, 0.8), R(0.3, 0.85), R(0.05, 0.09)]);
    return (u, v) => {
      // thân vương miện: nửa elip dưới + các tia nhọn vươn lên, đầu tia có giọt tròn
      let a = 0, hi = 0;
      const base = Math.hypot(u / 0.85, (v + 0.55) / 0.28);
      if (base < 1) { a = sm(1, 0.85, base); hi = 0.35 + sm(0.7, 1, base) * 0.5; }
      for (const [x, h, w] of sp) {
        if (v > -0.6 && v < -0.6 + h) { const t = (v + 0.6) / h, ww = w * (1 - t * 0.75), d = Math.abs(u - x * (0.6 + 0.4 * t)) / ww; if (d < 1) { a = Math.max(a, sm(1, 0.7, d)); hi = Math.max(hi, 0.4 + (d < 0.4 ? 0.4 : 0)); } }
        const dd = Math.hypot(u - x, v - (-0.6 + h + 0.06)) / (w * 1.5);
        if (dd < 1) { a = Math.max(a, sm(1, 0.8, dd)); hi = Math.max(hi, dd < 0.5 ? 1 : 0.5); }
      }
      return [a, hi * a];
    };
  };
  const foam = (sd) => {
    const C = []; for (let i = 0; i < 22; i++) { const a = R(0, 6.283), r = Math.sqrt(rr()) * 0.62; C.push([Math.cos(a) * r, Math.sin(a) * r * 0.8, R(0.1, 0.24)]); }
    return (u, v) => {
      let a = 0, h = 0;
      for (const [x, y, r] of C) { const d = Math.hypot(u - x, v - y) / r; if (d < 1) { a = Math.max(a, sm(1, 0.75, d)); h = Math.max(h, 0.75 + 0.25 * sm(0.6, 0.9, d) - (d < 0.3 ? 0.15 : 0)); } }
      return [a * 0.95, h * a];
    };
  };
  /** bong bóng (học theo bong bóng bản cũ 3d-fx-kit.js): lòng trong mờ nhạt → đậm dần ra mép, mép ngoài tan mềm,
   *  đốm sáng hình bầu dục trên-trái + đốm phản chiếu nhỏ dưới-phải */
  const bubble = () => (u, v) => {
    const r = Math.hypot(u, v), R0 = 0.8;
    if (r > R0 * 1.02) return [0, 0];
    const k = r / R0;
    let a = k < 0.6 ? 0.25 : k < 0.85 ? 0.25 + (k - 0.6) / 0.25 * 0.45 : 0.7 * (1 - (k - 0.85) / 0.17);
    a = Math.max(0, a);
    const ex = (u + 0.28) * Math.cos(0.6) - (v - 0.32) * Math.sin(0.6), ey = (u + 0.28) * Math.sin(0.6) + (v - 0.32) * Math.cos(0.6);
    const spec = sm(1, 0.7, Math.hypot(ex / 0.15, ey / 0.085));
    const spec2 = sm(1, 0.6, Math.hypot((u - 0.3) / 0.07, (v + 0.36) / 0.045)) * 0.7;
    const rim = sm(0.7, 0.92, k) * (1 - sm(0.92, 1.02, k));
    return [Math.max(a, spec, spec2), Math.min(1, 0.3 + rim * 0.45 + spec + spec2)];
  };
  const ripple = () => (u, v) => {
    const r = Math.hypot(u, v);
    if (r > 0.98) return [0, 0];
    let a = 0; for (const [rc, w, k] of [[0.88, 0.035, 1], [0.66, 0.03, 0.7], [0.44, 0.03, 0.45]]) a = Math.max(a, Math.exp(-(((r - rc) / w) ** 2)) * k);
    return [a, a];
  };
  const puddle = (sd) => (u, v) => {
    const th = Math.atan2(v, u), r = Math.hypot(u, v);
    const rad = 0.82 + (fbm(Math.cos(th) * 1.5 + sd, Math.sin(th) * 1.5, sd, 3) - 0.5) * 0.4;
    const d = r / rad;
    if (d > 1.02) return [0, 0];
    const gloss = Math.exp(-(((u + 0.25) ** 2) / 0.04 + ((v - 0.2) ** 2) / 0.008)) * 0.8;   // vệt phản chiếu dài
    return [sm(1.02, 0.85, d) * 0.8, Math.min(1, 0.35 + sm(0.8, 1, d) * 0.4 + gloss)];
  };
  /** lưỡi nước: thân dài trơn, đầu tròn (v+), thớ sáng dọc */
  const stream = (sd) => (u, v) => {
    const t = (v + 1) / 2;
    const w = 0.4 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.6 + 0.08)), 0.7) * (0.6 + 0.4 * t);
    const d = Math.abs(u + (fbm(v * 1.2 + sd, sd, sd, 2) - 0.5) * 0.15 * (1 - t)) / Math.max(0.02, w);
    if (d > 1.02 || t > 0.98) return [0, 0];
    const a = sm(1.02, 0.8, d) * sm(0, 0.2, t) * sm(1, 0.85, t);
    const streak = Math.pow(fbm(u * 6 + sd, v * 0.8, sd + 3, 3), 3) * 2;
    const spec = Math.exp(-(((u + w * 0.35) / (w * 0.18 + 0.01)) ** 2)) * 0.7;
    return [a, Math.min(1, 0.3 + streak * 0.5 + spec + sm(0.75, 1, d) * 0.4) * a];
  };
  const wave = (sd) => (u, v) => {
    // mặt cắt sóng: thân dưới đầy, đỉnh cuộn sang phải (ngọn sóng), viền bọt trắng trên đỉnh
    const x = u, crest = 0.25 + 0.45 * Math.exp(-((x - 0.15) ** 2) / 0.18) - 0.2 * Math.max(0, -x);
    const curl = Math.hypot(u - 0.42, v - 0.5) / 0.22;
    let a = 0, h = 0;
    if (v < crest && v > -0.95) { const d = (crest - v); a = sm(0, 0.06, d) * sm(-0.95, -0.7, v); h = 0.3 + Math.exp(-((d / 0.07) ** 2)) * 0.9 + (fbm(u * 4 + sd, v * 2, sd, 3) - 0.5) * 0.25; }
    if (curl < 1 && v > crest - 0.1) { const c = sm(1, 0.7, curl) * (curl > 0.45 ? 1 : 0.3); a = Math.max(a, c); h = Math.max(h, 0.85 * c); }
    const fn = fbm(u * 8 + sd, v * 8, sd + 2, 2);
    const side = sm(0.95, 0.35, Math.abs(u)) * sm(-0.95, -0.2, v);
    return [Math.min(1, a * (0.85 + 0.2 * fn)) * side, Math.min(1, h) * side];
  };
  const wslash = (sd) => (u, v) => {
    const yc = 0.45 - 0.8 * u * u;
    const w = 0.15 * Math.pow(Math.max(0, 1 - u * u), 0.8) + 0.01;
    const d = Math.abs(v - yc) / w;
    let a = d < 1 ? sm(1.02, 0.8, d) * sm(1, 0.85, Math.abs(u)) : 0, h = a * (0.35 + Math.exp(-(((v - yc - w * 0.4) / (w * 0.25)) ** 2)) * 0.9);
    for (let i = 0; i < 9; i++) { const x = -0.8 + i * 0.2 + Math.sin(i * 7.3 + sd) * 0.05, y = 0.45 - 0.8 * x * x + 0.18 + Math.cos(i * 3.1) * 0.06, r = 0.04 + (i % 3) * 0.015; const dd = Math.hypot(u - x, v - y) / r; if (dd < 1) { a = Math.max(a, sm(1, 0.7, dd)); h = Math.max(h, 0.9); } }
    return [a, h];
  };
  const puff = (seed) => (u, v) => {
    let d = 0;
    for (const [x, y, r] of [[0, -0.1, 0.55], [-0.38, -0.2, 0.38], [0.4, -0.18, 0.4], [-0.15, 0.28, 0.4], [0.22, 0.3, 0.36]]) d = Math.max(d, 1 - Math.hypot(u - x, v - y) / r);
    const n = fbm(u * 2.5 + seed, v * 2.5, seed, 4);
    return [sm(0, 0.55, d + (n - 0.5) * 0.4) * (0.5 + 0.5 * n), 0];
  };
  const list = [];
  for (let i = 0; i < 8; i++) list.push({ name: 'glob' + i, group: 'glob', fn: glob(i * 2.7) });
  for (let i = 0; i < 2; i++) list.push({ name: 'drop' + i, group: 'drop', fn: drop() });
  for (let i = 0; i < 4; i++) list.push({ name: 'crown' + i, group: 'crown', fn: crown(i) });
  for (let i = 0; i < 3; i++) list.push({ name: 'foam' + i, group: 'foam', fn: foam(i) });
  list.push({ name: 'bubble', fn: bubble() }, { name: 'ripple', fn: ripple() });
  for (let i = 0; i < 2; i++) list.push({ name: 'puddle' + i, group: 'puddle', fn: puddle(i * 5) });
  for (let i = 0; i < 4; i++) list.push({ name: 'stream' + i, group: 'stream', fn: stream(i * 3.1) });
  for (let i = 0; i < 2; i++) list.push({ name: 'wave' + i, group: 'wave', fn: wave(i * 4) });
  for (let i = 0; i < 2; i++) list.push({ name: 'wslash' + i, group: 'wslash', fn: wslash(i) });
  for (let i = 0; i < 3; i++) list.push({ name: 'puff' + i, group: 'puff', fn: puff(2 + i * 3) });
  list.push(...ELEM_CELLS_WATER(wet, fbm, sm));
  return list.concat([
    { name: 'spark', fn: (u, v) => [Math.exp(-(u * u + v * v) * 14), 1] },
    { name: 'glow', fn: (u, v) => { const r = Math.hypot(u, v); return [Math.max(0, Math.exp(-r * r * 3.5) - 0.03) * (1 - sm(0.8, 1, r)), 1]; } },
  ]);
}

export function waterKit(THREE, E) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const R = (a, b) => a + Math.random() * (b - a);
  const LT = (p, e, h) => E.light(p, e * 0.6, h);

  /** 1 khối nước 2 lớp (thân xanh trộn thường + đốm bóng sáng) cùng hình */
  function wetBlob(pos, o = {}) {
    const cell = E.pick(o.group || 'glob'), s = o.s || 1;
    const base = { cell, pos, vel: o.vel, acc: o.acc, drag: o.drag, size: o.size || [s, s], rot: o.rot ?? R(-0.2, 0.2), spin: o.spin || 0, sz: o.sz,
      life: o.life || 1, pal: o.pal, flat: o.flat, align: o.align, fn: o.fn, delay: o.delay, erode: o.erode ?? 0.3, stretch: o.stretch };
    return [E.spawn({ ...base, layer: 'deep', heat: (o.heat ?? 1.0) * 1.12, dens: o.dens ?? 0.62 }), E.spawn({ ...base, heat: (o.heat ?? 1.0) * 1.15, occ: 0.1, dens: 0.8 })];
  }
  /** giọt nước bay theo đường cong trọng lực; chạm đất: toé nhỏ + gợn */
  function droplets(at, { n = 10, s = 1, speed = 4, up = 3, dir = null, land = true } = {}) {
    for (let i = 0; i < E.count(n); i++) {
      let d = V(R(-1, 1), R(0, 1), R(-1, 1)).normalize(); if (dir) d.addScaledVector(dir, 1.2).normalize();
      let landed = false;
      wetBlob(at.clone(), { group: 'drop', s: R(0.16, 0.3) * s, vel: d.multiplyScalar(R(0.5, 1) * speed).add(V(0, up * R(0.6, 1), 0)), acc: V(0, -11, 0), align: true, rot: Math.PI,
        stretch: 0.04, life: 2, erode: 0, fn: (p) => { if (p.pos.y < 0.06) { p.life = 0; if (!landed) { landed = true; if (land && Math.random() < 0.5) rippleAt(p.pos, 0.35 * s); } } } });
    }
  }
  /** bong bóng kiểu bản cũ: to, nảy ra (phình quá rồi co lại), lắc lư nổi lên, cuối đời VỠ thành bụi giọt nhỏ */
  function bubbles(at, { n = 6, s = 1, spread = 0.6, rise = [0.6, 1.2], life = [0.9, 1.5], pal, white = 0.33 } = {}) {
    for (let i = 0; i < E.count(n); i++) {
      const sd = R(0, 9), sz = R(0.35, 0.7) * s, L = R(life[0], life[1]);
      const pos = at.clone().add(V(R(-1, 1) * spread, R(-0.5, 0.5) * spread, R(-1, 1) * spread * 0.6));
      const pop = q => { const t = Math.min(1, q * L / 0.25); const back = 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2); return Math.max(0, back) * (1 + 0.05 * Math.sin(E.time * 9 + sd)); };
      const fn = (p, dt, q) => { p.vel.x = Math.sin(E.time * 3 + sd) * 0.35; p.scl = 1; if (q > 0.97 && !p._b) { p._b = 1; if (p.layer0) droplets(p.pos, { n: 4, s: 0.45, speed: 1.4, up: 0.8, land: false }); } };
      const isW = Math.random() < white;
      const base = { cell: 'bubble', pos, vel: V(0, R(rise[0], rise[1]), 0), s: sz, sz: pop, life: L, pal, erode: 0, fn };
      const a = E.spawn({ ...base, layer: 'deep', heat: isW ? 2.4 : 1.85, dens: 1.0 }); if (a) a.layer0 = true;
      E.spawn({ ...base, heat: 1.35, occ: 0.05, dens: 1.0 });
    }
  }
  function rippleAt(g, s = 1, life = 0.8) {
    E.spawn({ cell: 'ripple', pos: V(g.x, 0.05, g.z), flat: true, s: s, sz: u => 0.3 + u * 1.2, life, heat: 1.1, occ: 0, dens: 0.8, erode: 0, fn: (p, dt, q) => { p.dens = 0.8 * (1 - q); } });
  }
  function crownAt(g, { s = 1, life = 0.5 } = {}) {
    wetBlob(V(g.x, 0.3 * s, g.z), { group: 'crown', s: 1.1 * s, size: [1.2 * s, 1.0 * s], rot: 0, sz: u => Math.min(1, 0.3 + u * 4) * (1 + u * 0.2), life, erode: 0.9 });
  }
  function mist(at, { n = 3, s = 1, spread = 0.5, up = 0.6, delay = 0, life = [0.9, 1.4] } = {}) {
    for (let i = 0; i < E.count(n); i++)
      E.spawn({ layer: 'smoke', cell: 'puff', pos: at.clone().add(V(R(-1, 1) * spread, R(0, 0.2), R(-1, 1) * spread)), vel: V(R(-0.5, 0.5), up * R(0.5, 1), R(-0.5, 0.5)), drag: 1,
        s: R(0.8, 1.2) * s, sz: u => 0.6 + u * 1.3, spin: R(-0.4, 0.4), life: R(life[0], life[1]), heat: 0, dens: R(0.35, 0.55), erode: 0.6, delay: delay + i * 0.04 });
  }
  function foamAt(at, { n = 3, s = 1, life = [0.5, 0.8], spread = 0.4 } = {}) {
    for (let i = 0; i < E.count(n); i++)
      E.spawn({ cell: 'foam', pos: at.clone().add(V(R(-1, 1) * spread, R(-0.2, 0.3) * spread, R(-1, 1) * spread)), vel: V(R(-0.6, 0.6), R(0.2, 1), R(-0.6, 0.6)), drag: 2,
        s: R(0.45, 0.7) * s, sz: u => 0.7 + u * 0.5, spin: R(-1, 1), life: R(life[0], life[1]), heat: 1.2, occ: 0.4, dens: 0.9, erode: 0.8 });
  }
  function puddleAt(g, { s = 1, life = 2.2, delay = 0 } = {}) {
    const cell = E.pick('puddle'), rot = R(0, 6.28);
    E.spawn({ layer: 'deep', cell, pos: V(g.x, 0.035, g.z), flat: true, s: 2.2 * s, rot, sz: u => Math.min(1, 0.4 + u * 6), life, heat: 0.95, dens: 0.6, erode: 0, delay,
      fn: (p, dt, q) => { p.dens = 0.6 * Math.min(1, (1 - q) * 3); } });
    E.spawn({ cell, pos: V(g.x, 0.04, g.z), flat: true, s: 2.2 * s, rot, sz: u => Math.min(1, 0.4 + u * 6), life, heat: 1.0, occ: 0.05, dens: 0.6, erode: 0, delay,
      fn: (p, dt, q) => { p.dens = 0.6 * Math.min(1, (1 - q) * 3); } });
  }
  function flash(at, s = 1, life = 0.3) {
    E.spawn({ layer: 'glow', cell: 'glow', pos: at.clone(), s: 2.8 * s, sz: u => 0.6 + u * 0.8, life, heat: 0.62, dens: 0.9 });
    LT(at, 8 * s, 0.08);
  }
  /** dòng nước a→b liên tục (lưỡi nước + giọt rơi ra + toé ở đầu trúng) */
  function jet(a, b, { dur = 1.2, s = 1, spread = 0.7, core = 1 } = {}) {
    let acc = 0;
    return E.tween(dur, (u, dt) => {
      const d = b.clone().sub(a), L = d.length(); d.normalize();
      const f = Math.min(1, u * 6) * (u > 0.85 ? (1 - u) / 0.15 : 1);
      acc += dt;
      while (acc > 0.014 / Math.max(0.5, E.k)) {
        acc -= 0.014 / Math.max(0.5, E.k);
        if (Math.random() > f) continue;
        const life = R(0.28, 0.36);
        wetBlob(a.clone(), { group: 'stream', size: [0.75 * s, 1.1 * s], sz: q => 0.6 + q * 1.5, vel: d.clone().multiplyScalar(L / life).add(V(R(-1, 1), R(-0.5, 0.8), R(-1, 1)).multiplyScalar(spread)),
          align: true, life, erode: 0.6 });
        // lõi sáng mềm chạy giữa dòng (học vòi nước bản cũ: xanh lơ phát sáng, lõi trắng, không viền)
        E.spawn({ layer: 'glow', cell: E.pick('stream'), pos: a.clone(), vel: d.clone().multiplyScalar(L / life * 0.98), align: true, size: [0.45 * s, 1.2 * s], sz: q => 0.6 + q * 0.9, life: life * 0.9, heat: 0.78, dens: 0.55 * core });
      }
      if (Math.random() < 0.5 * f) droplets(b, { n: 2, speed: 3.5, up: 2.5, dir: d.clone().multiplyScalar(-0.3) });
      if (Math.random() < 0.15 * f) crownAt(V(b.x, 0, b.z), { s: 0.8 });
      if (Math.random() < 0.2 * f) mist(b, { n: 1, s: 0.9 });
      if (Math.random() < 0.25 * f) foamAt(b, { n: 1, s: 0.8 });
      LT(a.clone().lerp(b, 0.5), 5 * f, 0.05);
    });
  }

  // ── 16 hoạ tiết để xem ──
  const O = V(0, 0, 0);
  const MOTIFS = [
    { g: 0, n: 'Khối nước', d: 'Thân chính: khối nước trơn mép tròn, đốm bóng sáng + viền sáng mảnh (nhìn ướt, bóng), phập phồng.',
      run: async () => { for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, p = V(Math.cos(a) * 0.45, 1.35 + Math.sin(a) * 0.35, 0);
          wetBlob(p, { s: 1.0, life: 2, sz: u => Math.min(1, u * 6) * (1 + 0.08 * Math.sin(E.time * 8 + i)), spin: R(-0.4, 0.4), erode: 0, fn: (q) => { q.pos.y = p.y + Math.sin(E.time * 3 + i) * 0.08; } }); }
        await E.wait(2.0); droplets(V(0, 1.35, 0), { n: 10, speed: 3 }); await E.wait(0.8); } },
    { g: 0, n: 'Cầu nước', d: 'Quả cầu nước lớn, dòng chảy cuộn bên trong, bong bóng trong lòng, đốm bóng.',
      run: async () => { const c = V(0, 1.4, 0);
        wetBlob(c, { group: 'glob', s: 1.5, life: 2, spin: 1.2, erode: 0, sz: u => Math.min(1, u * 6) });
        await E.every(0.06, 2, () => { const a = R(0, 6.28); E.spawn({ cell: 'stream0', pos: c.clone().add(V(Math.cos(a) * 0.35, Math.sin(a) * 0.35, 0.05)), size: [0.25, 0.6], rot: a, life: 0.35, heat: 1.15, occ: 0.1, dens: 0.6, erode: 0.8 });
          if (Math.random() < 0.3) E.spawn({ cell: 'bubble', pos: c.clone().add(V(R(-0.4, 0.4), R(-0.5, 0), 0.08)), vel: V(0, 0.6, 0), s: R(0.08, 0.15), life: 0.6, heat: 1.1, occ: 0, erode: 0 }); LT(c, 3, 0.1); });
        await E.wait(0.4); } },
    { g: 0, n: 'Bụi nước', d: 'Hơi/bụi nước trắng xanh, bốc nhẹ rồi tan (sáng và mỏng hơn khói lửa).',
      run: () => E.every(0.2, 1.6, () => mist(V(R(-0.4, 0.4), 0.6, 0), { n: 2, s: 1.2 })).then(() => E.wait(1.4)) },
    { g: 0, n: 'Giọt nước bắn', d: 'Giọt nước có đầu tròn đuôi nhọn, bay theo đường cong trọng lực, chạm đất gợn tròn.',
      run: async () => { for (let i = 0; i < 3; i++) { droplets(V(R(-0.4, 0.4), 1.2, 0), { n: 12, speed: 3.5 }); await E.wait(0.55); } await E.wait(0.6); } },
    { g: 0, n: 'Bong bóng', d: 'Học theo bong bóng bản cũ: bong bóng to, lòng trong mờ, mép đậm, đốm sáng bầu dục; nảy phình ra rồi lắc lư nổi lên, cuối cùng vỡ thành bụi giọt.',
      run: () => E.every(0.16, 1.8, () => bubbles(V(R(-1.2, 1.2), 0.9, R(-0.4, 0.4)), { n: 1, spread: 0.2 })).then(() => E.wait(1.4)) },
    { g: 0, n: 'Quầng nước', d: 'Ánh xanh loé + gợn sóng tròn lan trên mặt đất.',
      run: async () => { for (let i = 0; i < 2; i++) { flash(V(0, 1.1, 0), 1, 0.4); rippleAt(O, 2.4, 1.0); E.wait(0.2).then(() => rippleAt(O, 1.6, 0.9)); await E.wait(1.1); } } },
    { g: 0, n: 'Vũng nước', d: 'Vũng nước loang trên đất, có vệt phản chiếu bóng, gợn nhẹ rồi thấm dần.',
      run: async () => { puddleAt(O, { s: 1.3, life: 2.6 }); E.every(0.5, 2, () => rippleAt(V(R(-0.5, 0.5), 0, R(-0.3, 0.3)), 0.6)); await E.wait(2.8); } },
    { g: 0, n: 'Ánh nước hắt', d: 'Ánh xanh hắt lên cột đá, gợn sáng tối nhẹ như ánh mặt nước.',
      run: async () => { E.spawn({ layer: 'glow', cell: 'glow', pos: V(-1.2, 0.8, -0.4), s: 1.2, life: 2, heat: 0.6, dens: 1 }); await E.every(0.05, 2, u => LT(V(-1.2, 0.5, -0.4), 16 * Math.sin(Math.PI * u) * (0.8 + 0.2 * Math.sin(E.time * 9)), 0.05)); await E.wait(0.6); } },
    // ── cho chiêu ──
    { g: 1, n: 'Toé nước trên sàn', d: 'Nhiều vương miện nước toé lên khắp sàn, giọt bắn, vũng nước và gợn tròn còn lại. Dùng sau khi trúng đòn.',
      run: async () => { puddleAt(O, { s: 1.8, life: 2.6 }); for (let i = 0; i < E.count(9); i++) { const g = V(R(-2, 2), 0, R(-1.2, 1.2)); E.wait(R(0, 0.9)).then(() => { crownAt(g, { s: R(0.6, 0.9) }); droplets(V(g.x, 0.3, g.z), { n: 4, speed: 2, up: 2 }); rippleAt(g, 0.9); }); }
        await E.wait(2.8); } },
    { g: 1, n: 'Vòi nước phun', d: 'Dòng nước trơn liền mạch phun thẳng, có thớ sáng; đầu trúng toé vương miện, bọt trắng, bụi nước. Dùng cho Súng Nước, Vòi Rồng.',
      run: async () => { await jet(V(-2.8, 1.2, 0.6), V(2.2, 1.0, -0.6), { dur: 1.5 }); puddleAt(V(2.2, 0, -0.6), { s: 0.9, life: 1.4 }); await E.wait(0.8); } },
    { g: 1, n: 'Nổ nước', d: 'Khối nước nổ tung: vương miện lớn, giọt văng tứ phía, bọt trắng, bụi nước, gợn sóng lan. Dùng cho Đấm Nước, Bom Nước.',
      run: async () => { const c = V(0, 1.0, 0); flash(c, 1.2, 0.3);
        for (let i = 0; i < E.count(12); i++) { const d = V(R(-1, 1), R(-0.1, 1), R(-1, 1)).normalize(); wetBlob(c.clone(), { s: R(0.5, 0.8), vel: d.multiplyScalar(R(3, 5)), drag: 2.5, acc: V(0, -5, 0), sz: u => 0.5 + u * 0.8, life: R(0.5, 0.75), erode: 0.9 }); }
        crownAt(O, { s: 2.2, life: 0.8 }); droplets(c, { n: 24, speed: 5, up: 3.5 }); foamAt(c, { n: 6, s: 1.2, spread: 0.6 }); mist(V(0, 0.8, 0), { n: 4, s: 1.3, delay: 0.15 });
        rippleAt(O, 3.2, 1.2); E.wait(0.25).then(() => rippleAt(O, 2.2, 1.0)); puddleAt(O, { s: 1.6, life: 2.2, delay: 0.3 }); await E.wait(2.4); } },
    { g: 1, n: 'Vệt đuôi nước', d: 'Dải nước trơn kéo theo đường bay, giọt rơi lả tả xuống đất, bụi nước mỏng. Dùng cho Lướt Sóng, Quét Đuôi Nước.',
      run: async () => { const path = u => V(Math.cos(u * Math.PI * 1.6 + 2.6) * 2.0, 0.9 + Math.sin(u * Math.PI) * 0.9, Math.sin(u * Math.PI * 1.6 + 2.6) * 1.1);
        let prev = path(0), acc = 0; await E.tween(1.1, (u, dt) => { const p = path(u), v = p.clone().sub(prev); acc += dt;
          while (acc > 0.012) { acc -= 0.012; const q = prev.clone().lerp(p, Math.random());
            wetBlob(q, { group: 'stream', size: [0.55, Math.max(0.9, v.length() / Math.max(dt, 1e-3) * 0.12)], vel: v.clone().normalize().multiplyScalar(0.3), align: true, sz: k => 1 - k * 0.4, life: R(0.3, 0.42), erode: 0.8 });
            if (Math.random() < 0.15) droplets(q, { n: 1, speed: 0.6, up: 0.3 }); }
          wetBlob(p.clone(), { s: 0.55, life: 0.05, erode: 0 }); if (Math.random() < 0.08) mist(p, { n: 1, s: 0.6 }); LT(p, 4, 0.05); prev = p; });
        await E.wait(1.0); } },
    { g: 1, n: 'Vết chém nước', d: 'Lưỡi nước cong sắc như dao, mép ngoài bắn giọt, tan thành bụi nước. Dùng cho Cào Nước, Lưỡi Nước.',
      run: async () => { for (const tilt of [-0.55, 0.55]) { const c = V(0, 1.4, 0);
          for (let i = 0; i < 2; i++) { const p = c.clone().addScaledVector(E.camU, (i - 0.5) * 0.45); wetBlob(p, { group: 'wslash', size: [2.2, 2.0], rot: tilt, sz: q => Math.min(1, 0.35 + q * 7), life: 0.5, erode: 0.9, delay: i * 0.06 }); }
          flash(c, 0.5, 0.2); droplets(c, { n: 10, speed: 3, up: 1.5 }); E.wait(0.3).then(() => mist(c, { n: 2, s: 0.9 })); await E.wait(0.85); } } },
    { g: 1, n: 'Mưa nước', d: 'Mưa nặng hạt: giọt dài rơi nghiêng, chạm đất toé nhỏ + gợn tròn, nền đất loang ướt. Dùng cho Mưa Rào, Thác Nước.',
      run: async () => { puddleAt(O, { s: 2.2, life: 2.6 }); await E.every(0.02, 2.0, () => { const g = V(R(-2.4, 2.4), 0, R(-1.4, 1.2));
          wetBlob(g.clone().add(V(-0.6, 4.2, 0)), { group: 'drop', size: [0.12, 0.55], vel: V(1.2, -11, 0), align: true, rot: Math.PI, life: 0.5, erode: 0, fn: (p) => { if (p.pos.y < 0.06) { p.life = 0; if (!p._h) { p._h = 1; if (Math.random() < 0.4) rippleAt(p.pos, 0.35, 0.5); if (Math.random() < 0.25) crownAt(p.pos, { s: 0.35, life: 0.3 }); } } } }); });
        await E.wait(0.8); } },
    { g: 1, n: 'Sóng cuộn', d: 'Bức sóng có ngọn cuộn và viền bọt trắng chạy ngang sân, tung bọt + bụi nước, để lại nền ướt. Dùng cho Lướt Sóng, Đại Hồng Thuỷ.',
      run: async () => { const N = 7, segs = []; const z0 = 0.2;
        for (let i = 0; i < N; i++) segs.push(i);
        await E.tween(1.6, (u) => { const x = -3 + u * 6;
          if (Math.random() < 0.9) for (const i of segs) { const z = z0 + (i - (N - 1) / 2) * 0.42; const p = V(x + R(-0.1, 0.1), 0.65, z);
            if (Math.random() < 0.22) wetBlob(p, { group: 'wave', dens: 0.45, size: [1.9, 1.5], rot: 0, vel: V(3.6, 0, 0), drag: 2, life: R(0.35, 0.5), erode: 0.8 }); }
          if (Math.random() < 0.6) foamAt(V(x + 0.3, 1.1, z0 + R(-1.3, 1.3)), { n: 1, s: 0.9 });
          if (Math.random() < 0.3) droplets(V(x + 0.4, 1.2, z0 + R(-1.3, 1.3)), { n: 2, speed: 2, up: 2.5, dir: V(1, 0, 0) });
          if (Math.random() < 0.2) mist(V(x, 1.0, z0 + R(-1.2, 1.2)), { n: 1, s: 1 });
          if (Math.random() < 0.15) puddleAt(V(x - 0.5, 0, z0 + R(-1, 1)), { s: 0.9, life: 1.6 }); LT(V(x, 1, z0), 6, 0.05); });
        await E.wait(1.0); } },
    { g: 1, n: 'Lõi xoáy đại dương', d: 'Chỉ cho Mega: cầu nước xanh ngọc xoay, dòng nước xoắn ốc chạy quanh, vòng bọt trắng, bong bóng nổi.',
      run: async () => { const c = V(0, 1.7, 0), dur = 2.4;
        wetBlob(c, { group: 'glob', pal: 'sea', s: 1.8, spin: 1.5, life: dur, erode: 0, sz: u => Math.min(1, u * 5) });
        E.spawn({ layer: 'glow', cell: 'glow', pal: 'sea', pos: c, s: 3.6, life: dur, heat: 0.55, dens: 0.6 });
        await E.every(0.03, dur, () => { const a0 = R(0, 6.28), arm = Math.random() < 0.5 ? 1 : -1;
          wetBlob(c.clone(), { group: 'glob', pal: 'sea', s: 0.42, sz: q => 0.6 + q * 0.6, life: 0.6, erode: 0.7,
            fn: (p, dt, q) => { const a = a0 + q * 5 * arm, r = 1.0 + q * 0.6, y = (q - 0.5) * 1.6 * arm; const nx = c.x + Math.cos(a) * r, nz = c.z + Math.sin(a) * r * 0.45;
              p.vel.set((nx - p.pos.x) / Math.max(dt, 1e-3), (c.y + y - p.pos.y) / Math.max(dt, 1e-3), (nz - p.pos.z) / Math.max(dt, 1e-3)); } });
          if (Math.random() < 0.06) bubbles(c.clone().add(V(R(-1.5, 1.5), -0.9, R(-0.5, 0.5))), { n: 1, s: 0.6, spread: 0.1, rise: [1, 1.5], pal: 'sea' });
          if (Math.random() < 0.08) foamAt(c.clone().add(V(R(-1.4, 1.4), R(-0.4, 0.4), 0.3)), { n: 1, s: 0.7 }); LT(c, 8, 0.05); });
        await E.wait(0.4); } },
  ];
  return { wetBlob, droplets, bubbles, rippleAt, crownAt, mist, foamAt, puddleAt, flash, jet, MOTIFS };
}

export const WATER_TYPE = { key: 'water', vn: 'Nước', color: '#1462b8', fx: WATER_FX, ramps: { water: WATER_RAMP, sea: SEA_RAMP }, shapes: waterShapes,
  motifs: (THREE, E) => waterKit(THREE, E).MOTIFS };
