/**
 * 3d-tree-ghost.js — HOẠ TIẾT HỆ MA (bảng 16 hoạ tiết, bản thử 08/12).
 *
 * Học từ bản cũ: Cầu Bóng Ma = cầu LÕI TỐI viền tím; Phantom Force = cột khói tím sẫm trồi từ đất, người niệm mờ đi rồi hiện ra;
 *   lấp lánh tím / xanh lơ; Mega "Never-Ending Nightmare" = trời tối lại + ấn chú lớn màu tím đen trên cao.
 * Học từ mẫu ngoài (Death / Unholy Magic – Mythforge): LỬA MA màu xanh lục lạnh; hồn bị rút khỏi mục tiêu rồi bay lên;
 *   tay xương / tay ma cào lên từ đất lần lượt; vật cuối đời vỡ thành tàn sáng xanh; ấn chú xoay trong lúc niệm.
 * Ngôn ngữ hình hệ Ma (KHÁC các hệ trước): không nổ, không bắn thẳng — mọi thứ TRÔI, LƯỢN, CHẬP CHỜN (nhấp nháy ẩn hiện),
 *   mờ trong suốt; có "sinh vật" nhỏ (hồn ma có mắt miệng), bàn tay trồi lên; khi mạnh thì trời TỐI LẠI.
 * Màu: tím sẫm (thân, khói) + xanh lục lạnh của lửa ma.
 */
export const SPECTER_RAMP = [[0, '#06020e'], [0.15, '#160828'], [0.3, '#2c1050'], [0.45, '#4a1c80'], [0.58, '#6a34b0'],
  [0.7, '#9060d8'], [0.82, '#c0a0f0'], [0.92, '#ece0ff'], [1, '#ffffff']];
export const WISP_RAMP = [[0, '#001410'], [0.15, '#003a30'], [0.3, '#006a56'], [0.45, '#10a080'], [0.58, '#30d0a8'],
  [0.7, '#70f0cc'], [0.82, '#b0ffe6'], [0.92, '#e8fff8'], [1, '#ffffff']];
export const GHOST_FX = { smokeA: [0.1, 0.05, 0.16], smokeB: [0.4, 0.28, 0.5], flow: 0.5, smokeFlow: 0.16, noiseAmt: 0.45, lightColor: '#9a6aff', hiMask: 0.7 };

/** làm TỐI cả cảnh trong chốc lát (bản cũ có FX.dim): giảm đèn trời + nhuộm nền về màu đêm; tự trả lại khi hết / khi reset */
export function makeDimmer(THREE, E) {
  const L = []; E.scene.traverse(o => { if (o.isHemisphereLight || o.isDirectionalLight || o.isAmbientLight) L.push([o, o.intensity]); });
  const bg = E.scene.background && E.scene.background.isColor ? E.scene.background.clone() : null;
  const fog = E.scene.fog ? E.scene.fog.color.clone() : null;
  const tint = new THREE.Color('#05030a');
  let cur = 0, goal = 0, hold = 0, on = false;
  const apply = (k) => { for (const [o, i] of L) o.intensity = i * (1 - k * 0.8); if (bg) E.scene.background.copy(bg).lerp(tint, k * 0.85); if (fog) E.scene.fog.color.copy(fog).lerp(tint, k * 0.85); };
  E.addHook({
    tick(dt) { if (hold > 0) hold -= dt; else goal = 0; cur += (goal - cur) * (1 - Math.exp(-dt / 0.18));
      if (cur > 0.002 || goal > 0) { apply(cur); on = true; } else if (on) { cur = 0; apply(0); on = false; } },
    reset() { cur = goal = hold = 0; apply(0); on = false; },
    visible(v) { if (!v) { cur = goal = hold = 0; apply(0); on = false; } },
  });
  return (k, dur, color = '#05030a') => { goal = Math.max(goal, k); hold = Math.max(hold, dur); tint.set(color); };
}

export function ghostShapes(E) {
  const { fbm, sm } = E.noise;
  const segD = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(px - ax - dx * t, py - ay - dy * t); };
  /** hồn ma: đầu tròn, thân thon dần thành đuôi lượn; 2 mắt + miệng TỐI (G thấp → lớp thân tối, lớp sáng không hiện) */
  const soul = (sd, mood) => (u, v) => {
    const head = Math.hypot(u, (v - 0.32) * 1.05) / 0.44;
    let d = head;
    if (v < 0.35) { const t = (0.35 - v) / 1.25, cx = Math.sin(t * 5 + sd) * 0.12 * t, w = 0.44 * Math.pow(1 - t, 1.3); if (t <= 1) d = Math.min(d, Math.abs(u - cx) / Math.max(0.01, w)); }
    if (d > 1.04) return [0, 0];
    const n = fbm(u * 3 + sd, v * 3, sd, 3);
    const a = sm(1.04, 0.6, d) * (0.75 + 0.25 * n);
    let g = 0.45 + (1 - d) * 0.25 + sm(0.75, 1, d) * 0.3;
    const eye = (x) => Math.hypot((u - x) / 0.075, (v - 0.36) / (mood ? 0.06 : 0.11));
    const mouth = Math.hypot(u / (mood ? 0.12 : 0.07), (v - 0.15) / (mood ? 0.05 : 0.09));
    if (eye(-0.15) < 1 || eye(0.15) < 1 || mouth < 1) g = 0.02;
    return [a, g * a];
  };
  /** lửa ma: lưỡi lửa mượt (không rách như lửa thật), lõi sáng, ngọn cong */
  const wispFire = (sd) => (u, v) => {
    const t = (v + 0.9) / 1.8;
    if (t < 0 || t > 1) return [0, 0];
    const x = u - Math.sin(t * 3 + sd) * 0.12 * t * t;
    const w = 0.42 * Math.pow(Math.sin(Math.PI * Math.pow(Math.max(0, t), 0.55)), 0.9) * (1 - 0.15 * t);
    const d = Math.abs(x) / Math.max(0.01, w);
    if (d > 1.04) return [0, 0];
    const core = sm(0.75, 0, d) * sm(0.85, 0.2, t);
    return [sm(1.04, 0.55, d) * sm(0, 0.08, t), Math.min(1, 0.3 + core * 0.75)];
  };
  /** bàn tay ma: lòng bàn tay + 4 ngón + ngón cái, cổ tay mờ dần xuống dưới */
  const hand = (sd) => {
    const F = [[-0.25, 0.62, -0.18], [-0.08, 0.78, -0.05], [0.09, 0.74, 0.06], [0.25, 0.56, 0.2]];
    return (u, v) => {
      let d = Math.hypot(u / 0.33, (v + 0.12) / 0.3);
      for (const [x, L, ang] of F) { const bx = x + Math.sin(ang) * L * 0.6, by = 0.05 + L * 0.85; d = Math.min(d, segD(u, v, x, 0.02, bx, by) / 0.072); }
      d = Math.min(d, segD(u, v, -0.24, -0.15, -0.55, 0.18) / 0.08);
      if (v < -0.2) d = Math.min(d, Math.abs(u) / (0.24 - (-0.2 - v) * 0.05));
      if (d > 1.04) return [0, 0];
      const fade = sm(-0.95, -0.45, v);
      return [sm(1.04, 0.7, d) * fade, Math.min(1, 0.45 + sm(0.8, 1, d) * 0.45) * fade];
    };
  };
  /** cầu bóng ma: lõi TỐI, viền tím sáng có vân xoáy (Cầu Bóng Ma bản cũ) */
  const shadowOrb = (sd) => (u, v) => {
    const r = Math.hypot(u, v), th = Math.atan2(v, u);
    const sw = fbm(th * 1.2 + r * 5 + sd, r * 2, sd, 3);
    const edge = 0.68 + (sw - 0.5) * 0.18;
    if (r > edge + 0.2) return [0, 0];
    const rim = Math.exp(-(((r - edge) / 0.08) ** 2));
    const a = Math.max(sm(edge + 0.04, edge - 0.08, r), rim * 0.9);
    return [a, Math.min(1, 0.06 + rim * 0.9 + sw * 0.08)];
  };
  /** ấn chú: vòng đôi + ngôi sao 5 cánh + chữ cổ (vạch) — nằm trên đất hoặc treo trên trời */
  const sigil = () => (u, v) => {
    const r = Math.hypot(u, v), th = Math.atan2(v, u);
    let a = Math.exp(-(((r - 0.9) / 0.022) ** 2)) + Math.exp(-(((r - 0.76) / 0.016) ** 2)) * 0.9;
    const k = ((th / 6.283 * 18) % 1 + 1) % 1; if (r > 0.78 && r < 0.88 && (k < 0.12 || Math.abs(k - 0.5) < 0.05)) a = Math.max(a, 0.8);
    for (let i = 0; i < 5; i++) { const a0 = Math.PI / 2 + i * 4 * Math.PI / 5, a1 = Math.PI / 2 + (i + 1) * 4 * Math.PI / 5;
      a = Math.max(a, Math.exp(-((segD(u, v, Math.cos(a0) * 0.74, Math.sin(a0) * 0.74, Math.cos(a1) * 0.74, Math.sin(a1) * 0.74) / 0.018) ** 2)) * 0.95); }
    return [Math.min(1, a), 1];
  };
  const smoke = (seed) => (u, v) => {
    let d = 0;
    for (const [x, y, r] of [[0, -0.1, 0.55], [-0.38, -0.2, 0.38], [0.4, -0.18, 0.4], [-0.15, 0.28, 0.4], [0.22, 0.3, 0.36]]) d = Math.max(d, 1 - Math.hypot(u - x, v - y) / r);
    const n = fbm(u * 2.5 + seed, v * 2.5, seed, 4);
    return [sm(0, 0.55, d + (n - 0.5) * 0.4) * (0.5 + 0.5 * n), 0];
  };
  /** cột bóng (Phantom Force): dải dọc mềm, mép rách nhẹ */
  const column = (sd) => (u, v) => {
    const n = fbm(u * 3 + sd, v * 2, sd, 3), w = 0.5 + (n - 0.5) * 0.3;
    const d = Math.abs(u) / w;
    if (d > 1) return [0, 0];
    return [sm(1, 0.4, d) * sm(1, 0.6, Math.abs(v)) * (0.6 + 0.4 * n), 0.2 + (1 - d) * 0.3];
  };
  const list = [];
  for (let i = 0; i < 4; i++) list.push({ name: 'soul' + i, group: 'soul', fn: soul(i * 1.9, i % 2) });
  for (let i = 0; i < 5; i++) list.push({ name: 'wispf' + i, group: 'wispf', fn: wispFire(i * 2.1) });
  for (let i = 0; i < 2; i++) list.push({ name: 'hand' + i, group: 'hand', fn: hand(i) });
  for (let i = 0; i < 2; i++) list.push({ name: 'sorb' + i, group: 'sorb', fn: shadowOrb(i * 3) });
  list.push({ name: 'sigil', fn: sigil() });
  for (let i = 0; i < 3; i++) list.push({ name: 'smoke' + i, group: 'smoke', fn: smoke(2 + i * 3) });
  for (let i = 0; i < 2; i++) list.push({ name: 'column' + i, group: 'column', fn: column(i * 4) });
  return list.concat([
    { name: 'spark', fn: (u, v) => [Math.exp(-(u * u + v * v) * 14), 1] },
    { name: 'glint', fn: (u, v) => { const ax = Math.abs(u), ay = Math.abs(v); return [Math.min(1, Math.max(Math.exp(-((ax / 0.06) ** 2)) * sm(0.9, 0.1, ay), Math.exp(-((ay / 0.06) ** 2)) * sm(0.9, 0.1, ax)) + Math.exp(-(u * u + v * v) * 30)), 1]; } },
    { name: 'glow', fn: (u, v) => { const r = Math.hypot(u, v); return [Math.max(0, Math.exp(-r * r * 3.5) - 0.03) * (1 - sm(0.8, 1, r)), 1]; } },
  ]);
}

export function ghostKit(THREE, E) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const R = (a, b) => a + Math.random() * (b - a);
  const LT = (p, e, h) => E.light(p, e * 0.5, h);
  const dim = makeDimmer(THREE, E);
  /** chập chờn: độ đặc dao động không đều (ẩn – hiện) */
  const flick = (base, sp = 9, deep = 0.55) => { const ph = R(0, 99); return (p) => { const n = 0.5 + 0.5 * Math.sin(E.time * sp + ph) * Math.sin(E.time * sp * 0.37 + ph * 2); p.dens = base * (1 - deep + deep * n); }; };

  function body(pos, o = {}) {
    const cell = typeof o.cell === 'number' ? o.cell : E.pick(o.group || 'soul'), s = o.s || 1;
    const base = { cell, pos, vel: o.vel, acc: o.acc, drag: o.drag, size: o.size || [s * 0.8, s], rot: o.rot ?? 0, spin: o.spin || 0, sz: o.sz, life: o.life || 1, pal: o.pal, flat: o.flat, align: o.align, delay: o.delay, erode: o.erode ?? 0.6 };
    const fa = o.flick ? flick(o.dens ?? 0.6) : null, fb = o.flick ? flick(o.hiDens ?? 0.8) : null;
    const a = E.spawn({ ...base, layer: 'deep', heat: (o.heat ?? 1) * 0.92, dens: o.dens ?? 0.6, fn: (p, dt, q) => { if (fa) fa(p); if (o.fn) o.fn(p, dt, q); } });
    const b = E.spawn({ ...base, heat: (o.heat ?? 1) * 1.1, occ: 0.1, dens: o.hiDens ?? 0.8, fn: (p, dt, q) => { if (fb) fb(p); if (o.fn) o.fn(p, dt, q); } });
    return [a, b];
  }
  /** hồn ma bay lượn: trôi lên, lắc lư hình sin, chập chờn */
  function souls(at, { n = 3, s = 1, up = [0.4, 0.9], spread = 0.6, life = [1.4, 2.0], vel = null } = {}) {
    for (let i = 0; i < E.count(n); i++) { const ph = R(0, 6), sw = R(1.5, 3);
      body(at.clone().add(V(R(-1, 1) * spread, R(-0.3, 0.3) * spread, R(-1, 1) * spread * 0.6)), { group: 'soul', s: R(0.95, 1.25) * s, life: R(life[0], life[1]), flick: true, erode: 0.7,
        vel: vel ? vel.clone() : V(0, R(up[0], up[1]), 0), sz: q => Math.min(1, q * 5), rot: R(-0.2, 0.2),
        fn: (p) => { p.vel.x = (vel ? vel.x : 0) + Math.sin(E.time * sw + ph) * 0.6; p.rot = Math.sin(E.time * sw + ph) * 0.35; } }); }
  }
  /** lửa ma: lưỡi lửa xanh lục lạnh lơ lửng tại chỗ, chập chờn, tàn xanh bay lên */
  function ghostFire(at, { s = 1, life = 1.6, delay = 0, n = 2 } = {}) {
    for (let i = 0; i < n; i++)
      body(at.clone().add(V(R(-0.06, 0.06) * s, i * 0.12 * s, 0)), { group: 'wispf', pal: 'wisp', size: [0.8 * s, 1.05 * s], life: life * R(0.8, 1), delay: delay + i * 0.05, flick: true, erode: 0.5, heat: 1.0,
        rot: R(-0.1, 0.1), sz: q => Math.min(1, q * 6) * (1 + 0.1 * Math.sin(E.time * 13 + i)), dens: 0.55, hiDens: 0.9 });
    E.wait(delay).then(() => E.every(0.15, life * 0.8, () => E.spawn({ layer: 'glow', cell: 'spark', pal: 'wisp', pos: at.clone().add(V(R(-0.15, 0.15) * s, 0.3 * s, 0)), vel: V(R(-0.2, 0.2), R(0.6, 1.2), 0), s: 0.14 * s, life: 0.6, heat: 0.85, dens: 1 })));
    LT(at, 3 * s, life * 0.5);
  }
  /** khói u linh: tím sẫm, mờ, bốc lên chậm */
  function smoke(at, { n = 3, s = 1, spread = 0.4, up = 0.5, delay = 0, life = [1.3, 1.9] } = {}) {
    for (let i = 0; i < E.count(n); i++)
      E.spawn({ layer: 'smoke', cell: 'smoke', pos: at.clone().add(V(R(-1, 1) * spread, R(0, 0.2), R(-1, 1) * spread)), vel: V(R(-0.25, 0.25), up * R(0.6, 1), R(-0.25, 0.25)), drag: 0.6,
        s: R(0.9, 1.3) * s, sz: u => 0.6 + u * 1.2, spin: R(-0.3, 0.3), life: R(life[0], life[1]), heat: 0.5, pal: 'specter', dens: R(0.4, 0.6), erode: 0.6, delay: delay + i * 0.05 });
  }
  /** bàn tay ma trồi khỏi đất, vươn lên, nắm lại (co ngang) rồi tan */
  function handUp(g, { s = 1, life = 1.3, delay = 0, lean = 0, grab = true } = {}) {
    const h = 1.1 * s;
    body(V(g.x, 0, g.z), { group: 'hand', size: [0.85 * s, h], rot: lean, life, delay, erode: 0.7, dens: 0.6, hiDens: 0.7,
      fn: (p, dt, q) => { const up = Math.min(1, q / 0.25); const e = 1 - (1 - up) ** 3; p.pos.y = -h * 0.35 + e * h * 0.8; if (grab && q > 0.55) p.w = 0.85 * s * (1 - Math.min(1, (q - 0.55) / 0.15) * 0.45); } });
    E.wait(delay).then(() => { smoke(V(g.x, 0.1, g.z), { n: 1, s: 0.7 * s, up: 0.3 }); E.spawn({ layer: 'glow', cell: 'glow', pal: 'wisp', pos: V(g.x, 0.05, g.z), flat: true, s: 1.2 * s, life: 0.6, heat: 0.65, dens: 0.6 }); });
  }
  function sparkles(at, { n = 4, r = 0.7, s = 1 } = {}) {
    for (let i = 0; i < E.count(n); i++) E.spawn({ layer: 'glow', cell: 'glint', pal: Math.random() < 0.5 ? 'wisp' : undefined, pos: at.clone().add(V(R(-r, r), R(-r, r) * 0.8, R(-r, r))), s: R(0.25, 0.45) * s, rot: R(0, 0.8), sz: q => Math.sin(Math.PI * q), life: R(0.35, 0.6), heat: 0.8, dens: 1, delay: R(0, 0.4) });
  }
  function sigilAt(at, { s = 1, life = 2, flat = true, spin = 0.5, pal, delay = 0 } = {}) {
    const fn = (p, dt, q) => { p.dens = 0.85 * Math.min(1, (1 - q) * 4); };
    E.spawn({ layer: 'deep', cell: 'sigil', pal, pos: flat ? V(at.x, 0.05, at.z) : at.clone(), flat, s, spin, life, heat: 0.55, dens: 0.85, erode: 0, delay, sz: q => Math.min(1, q * 5), fn });
    E.spawn({ layer: 'glow', cell: 'sigil', pal, pos: flat ? V(at.x, 0.06, at.z) : at.clone(), flat, s, spin, life, heat: 0.6, dens: 0.8, delay, sz: q => Math.min(1, q * 5) });
  }
  /** cầu bóng ma: lõi tối + viền tím, khói tím xoáy hút vào */
  function shadowBall(c, { s = 1, life = 1.6, suck = true } = {}) {
    const [a] = body(c.clone(), { cell: E.cellIdx.sorb0, s: 1.1 * s, size: [1.1 * s, 1.1 * s], spin: 2.5, life, dens: 0.92, hiDens: 0.9, erode: 0, heat: 1.0, sz: q => Math.min(1, q * 5) * (1 + 0.04 * Math.sin(E.time * 11)) });
    if (suck) E.every(0.05, life * 0.9, () => { const a0 = R(0, 6.28), r0 = R(0.9, 1.3) * s;
      E.spawn({ layer: 'deep', cell: E.pick('wispf'), pos: c.clone(), size: [0.3 * s, 0.6 * s], life: 0.45, heat: 0.9, dens: 0.55, erode: 0.6, align: true,
        fn: (p, dt, q) => { const r = r0 * (1 - q), a = a0 + q * 3; const nx = c.x + Math.cos(a) * r, ny = c.y + Math.sin(a) * r; p.vel.set((nx - p.pos.x) / Math.max(dt, 1e-3), (ny - p.pos.y) / Math.max(dt, 1e-3), 0); } }); });
    return a;
  }

  // ── 16 hoạ tiết để xem ──
  const O = V(0, 0, 0);
  const MOTIFS = [
    { g: 0, n: 'Hồn ma bay', d: 'Hồn ma nhỏ có mắt + miệng (tối), thân thon thành đuôi lượn; trôi lên, lắc lư, CHẬP CHỜN ẩn hiện (khác hẳn hạt sáng của các hệ khác).',
      run: () => E.every(0.3, 1.8, () => souls(V(R(-1.2, 1.2), 0.5, 0), { n: 1, spread: 0.2 })).then(() => E.wait(1.6)) },
    { g: 0, n: 'Lửa ma', d: 'Lửa ma xanh lục lạnh (mẫu ngoài: ghost fire) lơ lửng tại chỗ, mép mượt không rách, chập chờn, tàn xanh bay lên.',
      run: async () => { for (let i = 0; i < 5; i++) ghostFire(V(-1.4 + i * 0.7, 0.9 + Math.sin(i * 2) * 0.3, R(-0.2, 0.2)), { s: R(0.8, 1.1), life: 2.2, delay: i * 0.1 }); await E.wait(2.6); } },
    { g: 0, n: 'Khói u linh', d: 'Khói tím sẫm, mờ, bốc lên chậm và tan (Phantom Force bản cũ).',
      run: () => E.every(0.15, 1.8, () => smoke(V(R(-0.6, 0.6), 0.2, 0), { n: 1, s: 1.1 })).then(() => E.wait(1.6)) },
    { g: 0, n: 'Tay ma trồi', d: 'Bàn tay ma trồi khỏi đất lần lượt, vươn lên rồi nắm lại và tan (mẫu ngoài: hands clawing up one after another).',
      run: async () => { for (let i = 0; i < E.count(5); i++) handUp(V(-1.6 + i * 0.8, 0, R(-0.4, 0.3)), { s: R(0.8, 1.1), delay: i * 0.18, lean: R(-0.25, 0.25), life: 1.4 }); await E.wait(2.4); } },
    { g: 0, n: 'Cầu Bóng Ma', d: 'Cầu bóng ma bản cũ: LÕI TỐI, viền tím có vân xoáy; khói tím bị hút xoắn vào lõi.',
      run: async () => { shadowBall(V(0, 1.4, 0), { s: 1.2, life: 2.2 }); E.every(0.4, 2, () => sparkles(V(0, 1.4, 0), { n: 2, r: 0.9 })); await E.wait(2.5); } },
    { g: 0, n: 'Ẩn hiện', d: 'Bóng ma lớn hiện ra – mờ đi – hiện chỗ khác (người niệm mờ đi rồi hiện ra của Phantom Force cũ), để lại khói.',
      run: async () => { for (const x of [-1.2, 0.6, -0.2, 1.3]) { body(V(x, 1.2, 0), { group: 'soul', s: 1.5, life: 0.55, flick: true, erode: 0.9, sz: q => Math.min(1, q * 6) }); smoke(V(x, 0.6, 0), { n: 1, s: 1, up: 0.3 }); sparkles(V(x, 1.2, 0), { n: 2, r: 0.4 }); await E.wait(0.5); } await E.wait(0.8); } },
    { g: 0, n: 'Ấn chú dưới đất', d: 'Ấn chú tím đen (vòng đôi + sao 5 cánh + chữ cổ) xoay chậm dưới đất, lửa ma nhỏ ở 5 đỉnh (Mega bản cũ + grave sigil mẫu ngoài).',
      run: async () => { sigilAt(O, { s: 2.8, life: 2.4, spin: 0.5 }); for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + i * 2 * Math.PI / 5; ghostFire(V(Math.cos(a) * 1.05, 0.25, Math.sin(a) * 0.65), { s: 0.55, life: 2, delay: 0.3 + i * 0.08, n: 1 }); } await E.wait(2.6); } },
    { g: 0, n: 'Trời tối lại', d: 'Cả cảnh TỐI LẠI trong chốc lát (bản cũ có làm tối trời), chỉ còn ánh tím lạnh + lửa ma.',
      run: async () => { dim(0.8, 1.4); E.spawn({ layer: 'glow', cell: 'glow', pos: V(-1.2, 0.8, -0.4), s: 1.2, life: 2, heat: 0.6, dens: 1 }); ghostFire(V(0, 1.0, 0), { s: 1, life: 1.8 }); await E.every(0.05, 2, u => LT(V(-1.2, 0.5, -0.4), 14 * Math.sin(Math.PI * u), 0.05)); await E.wait(0.6); } },
    // ── cho chiêu ──
    { g: 1, n: 'Ám sau đòn', d: 'Sau khi trúng: hồn bị RÚT ra khỏi mục tiêu bay lên, lửa ma nhỏ cháy lơ lửng quanh sàn, khói tím bò sát đất, lấp lánh xanh.',
      run: async () => { souls(V(0, 1.1, 0), { n: 4, s: 0.9, up: [0.8, 1.2], spread: 0.3 }); for (let i = 0; i < E.count(6); i++) ghostFire(V(R(-2, 2), 0.3, R(-1.2, 1)), { s: R(0.4, 0.6), life: 2.2, delay: R(0, 0.6), n: 1 });
        smoke(V(0, 0.2, 0), { n: 5, s: 1.2, spread: 1, up: 0.15 }); E.every(0.3, 2, () => sparkles(V(0, 1, 0), { n: 2, r: 1.2 })); await E.wait(2.6); } },
    { g: 1, n: 'Cầu Bóng Ma bắn', d: 'Cầu bóng ma bay chậm lượn sóng, kéo khói tím + hồn nhỏ bay vòng quanh; trúng thì tối sầm 1 nhịp, hồn bắn ra tứ phía.',
      run: async () => { const a = V(-2.6, 1.2, 0.5), b = V(2.0, 1.1, -0.5); let orb = null;
        await E.tween(1.0, (u, dt) => { const p = a.clone().lerp(b, u); p.y += Math.sin(u * 9) * 0.15;
          body(p, { cell: E.cellIdx.sorb1, size: [0.9, 0.9], life: 0.05, dens: 0.95, hiDens: 0.9, erode: 0, rot: E.time * 3 });
          if (Math.random() < 0.6) E.spawn({ layer: 'smoke', cell: 'smoke', pos: p, vel: V(R(-0.2, 0.2), R(0, 0.3), 0), s: 0.6, sz: q => 0.6 + q, life: 0.7, heat: 0.5, pal: 'specter', dens: 0.45, erode: 0.6 });
          if (Math.random() < 0.15) souls(p, { n: 1, s: 0.45, up: [0.2, 0.4], spread: 0.3, life: [0.6, 0.9] }); LT(p, 4, 0.05); });
        dim(0.5, 0.25); E.spawn({ layer: 'glow', cell: 'glow', pos: b, s: 2.4, life: 0.35, heat: 0.6, dens: 0.9 });
        for (let i = 0; i < E.count(6); i++) { const d = V(R(-1, 1), R(-0.2, 1), R(-0.5, 0.5)).normalize(); souls(b, { n: 1, s: 0.6, vel: d.multiplyScalar(2.2), spread: 0.1, life: [0.8, 1.1] }); }
        smoke(b, { n: 3, s: 1 }); sparkles(b, { n: 6 }); await E.wait(1.4); } },
    { g: 1, n: 'Nổ u linh', d: 'Trời tối sầm, lõi tối phình rồi vỡ: hồn ma la hét bay toả ra tứ phía, khói tím cuộn, lửa ma rơi rải trên sàn.',
      run: async () => { const c = V(0, 1.1, 0); dim(0.7, 0.6); shadowBall(c, { s: 0.8, life: 0.45, suck: false }); await E.wait(0.4);
        for (let i = 0; i < E.count(10); i++) { const a = i / 10 * 6.283; souls(c, { n: 1, s: 0.7, vel: V(Math.cos(a) * 2.6, Math.sin(a) * 1.6 + 0.6, R(-0.4, 0.4)), spread: 0.05, life: [0.9, 1.2] }); }
        smoke(c, { n: 6, s: 1.3, spread: 0.6, up: 0.4 }); for (let i = 0; i < E.count(5); i++) ghostFire(V(R(-1.6, 1.6), 0.25, R(-1, 1)), { s: 0.5, life: 1.6, delay: 0.3 + R(0, 0.3), n: 1 }); sparkles(c, { n: 8, r: 1 }); await E.wait(2.0); } },
    { g: 1, n: 'Vệt bóng ma', d: 'Đường lượn để lại chuỗi hồn mờ kéo đuôi + giọt lửa ma rơi chậm. Dùng cho Lướt Bóng, Ma Ảnh.',
      run: async () => { const path = u => V(Math.cos(u * Math.PI * 1.6 + 2.6) * 2.0, 0.9 + Math.sin(u * Math.PI) * 0.9 + Math.sin(u * 20) * 0.12, Math.sin(u * Math.PI * 1.6 + 2.6) * 1.1);
        let k = 0, prev = path(0); await E.tween(1.2, (u) => { const p = path(u), v = p.clone().sub(prev);
          if (u * 12 >= k) { k++; body(p, { group: 'soul', s: 0.8, life: 0.7, flick: true, erode: 0.9, vel: v.clone().multiplyScalar(-3), align: true, rot: Math.PI }); }
          if (Math.random() < 0.2) ghostFire(p.clone().add(V(0, -0.2, 0)), { s: 0.35, life: 0.8, n: 1 }); if (Math.random() < 0.3) smoke(p, { n: 1, s: 0.5, up: 0.1 }); LT(p, 3, 0.05); prev = p; });
        await E.wait(1.4); } },
    { g: 1, n: 'Tay bóng chộp', d: 'Bàn tay ma KHỔNG LỒ trồi lên ngay dưới mục tiêu, vươn cao rồi NẮM CHẶT; các tay nhỏ quanh đó cùng cào lên. Dùng cho Bóng Chộp, Trói Hồn.',
      run: async () => { sigilAt(O, { s: 2.2, life: 2.0, spin: 1 }); handUp(V(0, 0, 0.2), { s: 2.0, life: 1.8, grab: true });
        for (let i = 0; i < E.count(6); i++) { const a = i / 6 * 6.283; handUp(V(Math.cos(a) * 1.4, 0, Math.sin(a) * 0.9), { s: 0.7, delay: 0.2 + i * 0.07, lean: Math.cos(a) * -0.35, life: 1.3 }); }
        smoke(V(0, 0.2, 0), { n: 4, s: 1.2, spread: 0.8, up: 0.2 }); await E.wait(2.2); } },
    { g: 1, n: 'Cột bóng trồi', d: 'Phantom Force bản cũ: người niệm tan vào bóng, cột bóng tím sẫm trồi vụt lên dưới mục tiêu, hồn + lửa ma bắn ra quanh chân cột.',
      run: async () => { const g = V(0.4, 0, 0); smoke(V(-1.8, 0.4, 0), { n: 4, s: 1 }); souls(V(-1.8, 1, 0), { n: 2, s: 0.7 }); await E.wait(0.6);
        for (let i = 0; i < 3; i++) body(V(g.x + R(-0.15, 0.15), 1.3, g.z), { group: 'column', size: [1.3 - i * 0.25, 2.8], life: 1.0, dens: 0.6, hiDens: 0.5, erode: 0.8, heat: 0.9, delay: i * 0.05, sz: q => Math.min(1, q * 8), fn: (p, dt, q) => { p.pos.y = 1.3 + q * 0.4; } });
        dim(0.45, 0.4); for (let i = 0; i < E.count(6); i++) { const a = R(0, 6.28); souls(V(g.x, 0.4, g.z), { n: 1, s: 0.5, vel: V(Math.cos(a) * 1.8, R(0.8, 1.6), Math.sin(a) * 0.8), spread: 0.1, life: [0.8, 1.1] }); }
        for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; ghostFire(V(g.x + Math.cos(a) * 0.9, 0.2, g.z + Math.sin(a) * 0.55), { s: 0.5, life: 1.3, delay: 0.1, n: 1 }); } await E.wait(1.8); } },
    { g: 1, n: 'Đoàn hồn xoáy', d: 'Đàn hồn ma bay vòng quanh mục tiêu thành vòng xoáy, rồi lần lượt LAO vào giữa. Dùng cho Đêm Ma Ám, Lời Nguyền.',
      run: async () => { const c = V(0, 1.1, 0), N = E.count(9);
        for (let i = 0; i < N; i++) { const a0 = i / N * 6.283, tDive = 1.2 + i * 0.08;
          body(c.clone(), { group: 'soul', s: 1.1, life: tDive + 0.3, flick: true, erode: 0.9, sz: q => Math.min(1, q * 8),
            fn: (p, dt, q) => { const t = q * (tDive + 0.3); const a = a0 + t * 3.2; const r = t < tDive ? 1.4 : 1.4 * Math.max(0, 1 - (t - tDive) / 0.3); p.pos.set(c.x + Math.cos(a) * r, c.y + Math.sin(t * 2 + a0) * 0.25, c.z + Math.sin(a) * r * 0.6); p.rot = Math.sin(E.time * 3 + a0) * 0.3; } }); }
        smoke(V(0, 0.3, 0), { n: 3, s: 1, spread: 1 }); await E.wait(1.5); E.spawn({ layer: 'glow', cell: 'glow', pal: 'wisp', pos: c, s: 2.4, life: 0.4, heat: 0.7, dens: 0.9 }); dim(0.4, 0.3); sparkles(c, { n: 8 }); await E.wait(0.9); } },
    { g: 1, n: 'Cổng U Linh', d: 'Chỉ cho Mega (Never-Ending Nightmare bản cũ): trời TỐI hẳn, ấn chú khổng lồ hiện trên trời, hồn ma tuôn ra từ ấn chú, vòng lửa ma dưới đất, tay ma trồi lên.',
      run: async () => { const c = V(0, 2.6, -0.8), dur = 2.6; dim(0.85, dur);
        sigilAt(c, { s: 3.2, life: dur, flat: false, spin: 0.4 }); E.spawn({ layer: 'glow', cell: 'glow', pos: c, s: 3.6, life: dur, heat: 0.55, dens: 0.8 });
        for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; ghostFire(V(Math.cos(a) * 1.7, 0.3, Math.sin(a) * 1.0), { s: 0.7, life: dur - 0.2, delay: i * 0.05, n: 1 }); }
        E.wait(0.6).then(() => { for (let i = 0; i < E.count(5); i++) handUp(V(R(-1.2, 1.2), 0, R(-0.6, 0.6)), { s: R(0.8, 1.2), delay: i * 0.15, lean: R(-0.3, 0.3), life: 1.4 }); });
        await E.every(0.08, dur, () => { souls(c.clone().add(V(R(-0.8, 0.8), R(-0.8, 0.8), 0.2)), { n: 1, s: 0.7, vel: V(R(-1.2, 1.2), R(-1.2, -0.3), R(0.4, 1)), spread: 0.05, life: [1.0, 1.4] }); LT(c, 9, 0.1); });
        await E.wait(0.4); } },
  ];
  return { body, souls, ghostFire, smoke, handUp, sparkles, sigilAt, shadowBall, dim, MOTIFS };
}

export const GHOST_TYPE = { key: 'ghost', vn: 'Ma', color: '#6a34b0', fx: GHOST_FX, ramps: { specter: SPECTER_RAMP, wisp: WISP_RAMP }, shapes: ghostShapes,
  motifs: (THREE, E) => ghostKit(THREE, E).MOTIFS };
