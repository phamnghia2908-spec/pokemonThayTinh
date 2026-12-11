/**
 * 3d-tree-grass.js — HOẠ TIẾT HỆ CỎ (bảng 16 hoạ tiết, bản thử 08/12).
 *
 * Học từ bản cũ: lá có gân giữa (atlas leaf 3d-fx-kit), lá xoay quanh + đốm xanh bay lên (STATUS grass 3d-fx-tier),
 *   Tia Mặt Trời (cầu nắng vàng trên đầu → tia xanh vàng, lá văng dọc tia), roi dây leo có đốm sáng.
 * Học từ mẫu ngoài (bộ Nature Magic của Mythforge): dây leo / gai / cỏ MỌC từ gốc tới ngọn sau một đầu sáng, rồi héo
 *   ngược lại; lá và cánh hoa cuối đời VỠ THÀNH ÁNH SÁNG; chỗ trúng đòn lan rêu xanh có hoa nhỏ; lá dao xoáy khi bay.
 * Ngôn ngữ hình hệ Cỏ: mềm, cong, hữu cơ; lá LẬT trong gió (không chỉ xoay phẳng); mọc lên – nở ra – héo đi.
 * Màu: xanh lá (thân) + xanh vàng sáng (gân, ánh sống); hoa hồng nhạt; Mega: vàng nắng.
 */
export const GRASS_RAMP = [[0, '#061a04'], [0.15, '#0e3a0a'], [0.3, '#1c6414'], [0.45, '#2f8c1e'], [0.6, '#52b42c'],
  [0.72, '#86d446'], [0.84, '#c4ee7a'], [0.93, '#eeffc0'], [1, '#ffffff']];
export const BLOOM_RAMP = [[0, '#2a0614'], [0.15, '#5a1230'], [0.3, '#9a2a58'], [0.45, '#d04a80'], [0.6, '#f07aa6'],
  [0.72, '#ffa6c6'], [0.84, '#ffd2e4'], [0.93, '#fff0f6'], [1, '#ffffff']];
export const LIFE_RAMP = [[0, '#141000'], [0.15, '#3a3204'], [0.3, '#6e6a10'], [0.45, '#a8a822'], [0.58, '#d2d23a'],
  [0.7, '#eeea62'], [0.82, '#fff69a'], [0.92, '#fffcd8'], [1, '#ffffff']];
export const GRASS_FX = { smokeA: [0.36, 0.44, 0.3], smokeB: [0.74, 0.82, 0.62], flow: 0.08, smokeFlow: 0.1, noiseAmt: 0.25, lightColor: '#a8ff6a', hiMask: 0.75 };

export function grassShapes(E) {
  const { fbm, sm } = E.noise;
  let sd0 = 41;
  const rr = () => { sd0 = (sd0 * 16807) % 2147483647; return sd0 / 2147483647; };
  const R = (a, b) => a + rr() * (b - a);
  /** lá: phiến dài theo v, gân giữa + gân phụ chéo, nửa trái/phải sáng khác nhau (lá gập), mép có thể răng cưa */
  const leaf = (W, bend, serr, tipK) => (u, v) => {
    const t = (v + 0.92) / 1.84;
    if (t < 0 || t > 1) return [0, 0];
    const c = bend * (t - 0.5) ** 2 * 2 - bend * 0.12;                 // gân giữa cong nhẹ
    const x = u - c;
    let w = W * Math.pow(Math.sin(Math.PI * Math.pow(t, tipK)), 0.85);
    if (serr) w *= 1 - 0.1 * Math.abs(Math.sin(t * 38));
    if (w < 0.005) return [0, 0];
    const d = Math.abs(x) / w;
    if (d > 1.04) return [0, 0];
    const a = sm(1.04, 0.84, d) * sm(0, 0.04, t);
    const mid = Math.exp(-((x / 0.022) ** 2)) * sm(0.97, 0.75, t);
    const vein = (() => { const k = (t * 9 - Math.abs(x) / Math.max(0.05, w) * 1.4) % 1; return Math.exp(-(((k - 0.5) / 0.07) ** 2)) * sm(0.15, 0.6, d) * sm(1, 0.7, d) * 0.5; })();
    const side = x < 0 ? 0.62 : 0.42;                                 // nửa đón sáng / nửa khuất
    const tex = (fbm(u * 6 + W * 9, v * 6, 3, 3) - 0.5) * 0.18;
    const g = Math.min(1, side + (1 - d) * 0.12 + mid * 0.45 + vein + tex - sm(0.85, 1, d) * 0.15);
    return [a, g * a];
  };
  /** lá dao (Lá Bén): mảnh, nhọn 2 đầu, sống lá sáng như lưỡi dao */
  const blade = (sd) => (u, v) => {
    const t = (v + 0.95) / 1.9;
    if (t < 0 || t > 1) return [0, 0];
    const x = u - 0.12 * Math.sin(t * Math.PI) * (sd ? 1 : -1);
    const w = 0.2 * Math.pow(Math.sin(Math.PI * t), 1.2);
    const d = Math.abs(x) / Math.max(0.004, w);
    if (d > 1.04) return [0, 0];
    const edge = Math.exp(-(((x - w * 0.75) / (w * 0.18 + 0.004)) ** 2));
    return [sm(1.04, 0.8, d), Math.min(1, 0.45 + edge * 0.6 + Math.exp(-((x / 0.015) ** 2)) * 0.3) * sm(1.04, 0.8, d)];
  };
  const petal = (sd) => (u, v) => {
    const t = (v + 0.85) / 1.7;
    if (t < 0 || t > 1) return [0, 0];
    const w = 0.55 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.75)), 0.7) * (1 - 0.18 * Math.exp(-(((t - 0.98) / 0.06) ** 2)));
    const d = Math.abs(u) / Math.max(0.01, w);
    if (d > 1.03) return [0, 0];
    const a = sm(1.03, 0.75, d) * sm(0, 0.06, t);
    const g = 0.42 + 0.4 * t + Math.exp(-((u / 0.05) ** 2)) * 0.1 * (1 - t) + (fbm(u * 5 + sd, v * 9, sd, 3) - 0.5) * 0.2;
    return [a * 0.95, Math.min(1, g) * a];
  };
  /** hoa 5 cánh, nhuỵ sáng */
  const blossom = (sd) => (u, v) => {
    const r = Math.hypot(u, v), th = Math.atan2(v, u) + sd;
    const pr = 0.78 * (0.55 + 0.45 * Math.pow(Math.abs(Math.cos(th * 2.5)), 0.7));
    if (r > pr * 1.03) return [0, 0];
    const a = sm(pr * 1.03, pr * 0.85, r);
    const center = sm(0.2, 0.08, r);
    const g = 0.45 + 0.3 * (r / pr) * 0 + center * 0.55 + Math.pow(Math.abs(Math.sin(th * 2.5)), 8) * -0.15 + (1 - r / pr) * 0.15;
    return [a, Math.min(1, g) * a];
  };
  /** đoạn thân dây leo: ống tròn có bóng sáng một bên, thớ dọc */
  const vine = (sd) => (u, v) => {
    const x = u + Math.sin(v * 3 + sd) * 0.06;
    const w = 0.34;
    const d = Math.abs(x) / w;
    if (d > 1.03) return [0, 0];
    const shade = 0.35 + 0.35 * Math.cos(Math.asin(Math.max(-1, Math.min(1, x / w))) * 1) * 0 + Math.exp(-(((x + w * 0.35) / (w * 0.22)) ** 2)) * 0.45 + (1 - d) * 0.15;
    const fib = (fbm(u * 10 + sd, v * 2, sd, 3) - 0.5) * 0.25;
    return [sm(1.03, 0.85, d) * sm(1, 0.92, Math.abs(v)), Math.min(1, shade + fib) * sm(1.03, 0.85, d) * sm(1, 0.92, Math.abs(v))];
  };
  /** gai: nón cong, gốc to, ngọn nhọn */
  const thorn = (sd) => (u, v) => {
    const t = (v + 0.95) / 1.9;
    if (t < 0 || t > 1) return [0, 0];
    const x = u - 0.25 * t * t * (sd ? 1 : -1);
    const w = 0.34 * Math.pow(1 - t, 1.1);
    const d = Math.abs(x) / Math.max(0.004, w);
    if (d > 1.03) return [0, 0];
    const a = sm(1.03, 0.85, d);
    const g = 0.3 + Math.exp(-(((x + w * 0.4) / (w * 0.25 + 0.01)) ** 2)) * 0.45 + t * 0.2;
    return [a, Math.min(1, g) * a];
  };
  /** khóm cỏ: 5–8 lá cỏ mọc từ đáy toả lên */
  const tuft = (sd) => {
    const B = []; const n = 6 + ((rr() * 3) | 0); for (let i = 0; i < n; i++) B.push([R(-0.5, 0.5), R(0.55, 1.0), R(0.05, 0.09), R(-0.5, 0.5)]);
    return (u, v) => {
      let a = 0, g = 0; const t = (v + 0.95) / 1.9;
      if (t < 0 || t > 1) return [0, 0];
      for (const [x0, h, w0, lean] of B) {
        if (t > h) continue; const k = t / h;
        const x = x0 * (1 - k * 0.3) + lean * k * k * 0.5, w = w0 * (1 - k) + 0.004, d = Math.abs(u - x) / w;
        if (d < 1) { const aa = sm(1, 0.7, d); if (aa > a) { a = aa; g = 0.3 + k * 0.45 + (u - x < 0 ? 0.12 : 0); } }
      }
      return [a, g * a];
    };
  };
  /** thảm rêu (nằm trên đất): đốm lổn nhổn, mép loang */
  const moss = (sd) => (u, v) => {
    const r = Math.hypot(u, v), n = fbm(u * 2.2 + sd, v * 2.2, sd, 4), n2 = fbm(u * 9 + sd, v * 9, sd + 5, 3);
    const d = r + (n - 0.5) * 0.7;
    const a = sm(0.92, 0.5, d) * (0.65 + 0.35 * n2);
    return [a * 0.9, Math.min(1, 0.32 + n2 * 0.5 + sm(0.6, 0.85, d) * 0.25) * a];
  };
  /** vòng tròn pháp (vòng sáng có lá nhỏ quanh viền) */
  const ring = () => (u, v) => {
    const r = Math.hypot(u, v), th = Math.atan2(v, u);
    let a = Math.exp(-(((r - 0.8) / 0.03) ** 2)) + Math.exp(-(((r - 0.66) / 0.018) ** 2)) * 0.6;
    const k = ((th / 6.283 * 12) % 1 + 1) % 1, lr = Math.hypot((k - 0.5) * 0.42 / 0.09, (r - 0.73) / 0.05);
    a = Math.max(a, sm(1, 0.6, lr) * 0.9);
    return [Math.min(1, a), 1];
  };
  /** tia nắng: dải dài mềm */
  const beam = () => (u, v) => { const k = Math.exp(-((u / 0.32) ** 2)) * sm(1, 0.6, Math.abs(v)); return [k, 1]; };
  const puff = (seed) => (u, v) => {
    let d = 0;
    for (const [x, y, r] of [[0, -0.1, 0.55], [-0.38, -0.2, 0.38], [0.4, -0.18, 0.4], [-0.15, 0.28, 0.4], [0.22, 0.3, 0.36]]) d = Math.max(d, 1 - Math.hypot(u - x, v - y) / r);
    const n = fbm(u * 2.5 + seed, v * 2.5, seed, 4);
    return [sm(0, 0.55, d + (n - 0.5) * 0.4) * (0.5 + 0.5 * n), 0];
  };
  const list = [];
  const LV = [[0.36, 0.25, 0, 0.9], [0.3, -0.2, 1, 1], [0.44, 0.1, 0, 0.8], [0.26, 0.35, 1, 1.1], [0.4, -0.3, 0, 0.95], [0.33, 0.0, 1, 0.85]];
  LV.forEach((p, i) => list.push({ name: 'leaf' + i, group: 'leaf', fn: leaf(...p) }));
  for (let i = 0; i < 2; i++) list.push({ name: 'blade' + i, group: 'blade', fn: blade(i) });
  for (let i = 0; i < 3; i++) list.push({ name: 'petal' + i, group: 'petal', fn: petal(i * 3) });
  for (let i = 0; i < 2; i++) list.push({ name: 'blossom' + i, group: 'blossom', fn: blossom(i * 0.6) });
  for (let i = 0; i < 2; i++) list.push({ name: 'vine' + i, group: 'vine', fn: vine(i * 2) });
  for (let i = 0; i < 2; i++) list.push({ name: 'thorn' + i, group: 'thorn', fn: thorn(i) });
  for (let i = 0; i < 3; i++) list.push({ name: 'tuft' + i, group: 'tuft', fn: tuft(i) });
  for (let i = 0; i < 2; i++) list.push({ name: 'moss' + i, group: 'moss', fn: moss(i * 4) });
  for (let i = 0; i < 3; i++) list.push({ name: 'puff' + i, group: 'puff', fn: puff(2 + i * 3) });
  return list.concat([
    { name: 'ring', fn: ring() }, { name: 'beam', fn: beam() },
    { name: 'spark', fn: (u, v) => [Math.exp(-(u * u + v * v) * 14), 1] },
    { name: 'mote', fn: (u, v) => { const r = Math.hypot(u, v); return [Math.exp(-r * r * 30) + Math.exp(-r * r * 4) * 0.35, 1]; } },
    { name: 'glow', fn: (u, v) => { const r = Math.hypot(u, v); return [Math.max(0, Math.exp(-r * r * 3.5) - 0.03) * (1 - sm(0.8, 1, r)), 1]; } },
  ]);
}

export function grassKit(THREE, E) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const R = (a, b) => a + Math.random() * (b - a);
  const LT = (p, e, h) => E.light(p, e * 0.55, h);
  const UP = V(0, 1, 0);

  /** 1 vật 2 lớp (thân trộn thường + ánh sáng gân lá) cùng hình. flip = lá LẬT (bề ngang co giãn theo cos) */
  function body(pos, o = {}) {
    const cell = typeof o.cell === 'number' ? o.cell : E.pick(o.group || 'leaf'), s = o.s || 1;
    const size = o.size || [s * 0.62, s];
    const ph = R(0, 6.28), fr = o.flip ?? 0;
    const fn = (p, dt, q) => { if (fr) { p.w = p._w0 * (0.3 + 0.7 * Math.abs(Math.cos(E.time * fr + ph))); } if (o.fn) o.fn(p, dt, q); };
    const base = { cell, pos, vel: o.vel, acc: o.acc, drag: o.drag, size, rot: o.rot ?? R(-0.5, 0.5), spin: o.spin || 0, sz: o.sz,
      life: o.life || 1, pal: o.pal, flat: o.flat, align: o.align, fn, delay: o.delay, erode: o.erode ?? 0.55 };
    const a = E.spawn({ ...base, layer: 'deep', heat: (o.heat ?? 1) * 1.0, dens: o.dens ?? 0.95 });
    const b = E.spawn({ ...base, heat: (o.heat ?? 1) * 1.05, occ: 0.05, dens: 0.75 * (o.glowK ?? 1) });
    if (a) a._w0 = size[0]; if (b) b._w0 = size[0];
    return [a, b];
  }
  /** lá bay: lật, chao theo gió, rơi chậm, cuối đời tan ra ánh sáng */
  function leaves(at, { n = 8, s = 1, speed = 2.5, up = 1.2, spread = 0.3, life = [1.0, 1.6], pal, group = 'leaf', grav = -1.6, swirl = 0 } = {}) {
    for (let i = 0; i < E.count(n); i++) {
      const d = V(R(-1, 1), R(0, 1), R(-1, 1)).normalize(), sd = R(0, 6);
      body(at.clone().add(V(R(-1, 1), R(-0.5, 0.5), R(-1, 1)).multiplyScalar(spread)), { group, pal, s: R(0.45, 0.66) * s,
        vel: d.multiplyScalar(R(0.5, 1) * speed).add(V(0, up, 0)), drag: 1.4, acc: V(0, grav, 0), spin: R(-3, 3), flip: R(4, 8), life: R(life[0], life[1]),
        fn: (p) => { p.vel.x += Math.sin(E.time * 2.3 + sd) * 0.05; if (swirl) { p.vel.x += -p.pos.z * swirl * 0.03; p.vel.z += p.pos.x * swirl * 0.03; } if (p.pos.y < 0.05) { p.pos.y = 0.05; p.vel.set(0, 0, 0); p.spin = 0; } } });
    }
  }
  /** đốm sự sống: hạt sáng xanh vàng bay lên lượn nhẹ (như STATUS grass bản cũ) */
  function motes(at, { n = 6, spread = 0.8, up = [0.5, 1.1], life = [0.9, 1.5], pal, s = 1 } = {}) {
    for (let i = 0; i < E.count(n); i++) {
      const sd = R(0, 6);
      E.spawn({ layer: 'glow', cell: 'mote', pal, pos: at.clone().add(V(R(-1, 1) * spread, R(-0.2, 0.4) * spread, R(-1, 1) * spread)), vel: V(0, R(up[0], up[1]), 0),
        s: R(0.22, 0.38) * s, life: R(life[0], life[1]), heat: R(0.78, 0.9), dens: 1, fn: (p) => { p.vel.x = Math.sin(E.time * 3 + sd) * 0.3; p.vel.z = Math.cos(E.time * 2.6 + sd) * 0.2; } });
    }
  }
  function petals(at, { n = 6, s = 1, speed = 2, up = 1, life = [1.2, 1.8], spread = 0.3 } = {}) { leaves(at, { n, s: s * 0.8, speed, up, life, spread, pal: 'bloom', group: 'petal', grav: -1.1 }); }
  /** khóm cỏ mọc từ đất (lớn dần từ gốc), đứng 1 lúc rồi héo xuống */
  function sprout(g, { s = 1, life = 1.6, delay = 0, pal } = {}) {
    const h = R(0.5, 0.8) * s;
    body(V(g.x, 0, g.z), { group: 'tuft', pal, size: [h * 1.1, h], rot: R(-0.15, 0.15), life, delay, erode: 0.4, glowK: 0.5,
      sz: q => q < 0.2 ? Math.sin(q / 0.2 * Math.PI / 2) : q > 0.8 ? 1 - (q - 0.8) / 0.2 * 0.6 : 1,
      fn: (p, dt, q) => { const k = q < 0.2 ? Math.sin(q / 0.2 * Math.PI / 2) : q > 0.8 ? 1 - (q - 0.8) / 0.2 * 0.6 : 1; p.pos.y = h * k * 0.48; } });
  }
  /** hoa nở trên đất: nở bung ra rồi khép, cánh hoa rơi */
  function bloomAt(g, { s = 1, life = 1.6, delay = 0, y = 0.25 } = {}) {
    body(V(g.x, y * s, g.z), { group: 'blossom', pal: 'bloom', size: [0.5 * s, 0.5 * s], rot: R(0, 6), spin: 0.4, life, delay, erode: 0.5, glowK: 0.8,
      sz: q => q < 0.25 ? 1 + 2.7 * Math.pow(q / 0.25 - 1, 3) + 1.7 * Math.pow(q / 0.25 - 1, 2) : 1 });
  }
  /** thảm rêu lan trên đất (gốc sáng xanh), có hoa nhỏ + chồi cỏ */
  function mossPatch(g, { s = 1, life = 2.4, delay = 0, flowers = 4, tufts = 5 } = {}) {
    const cell = E.pick('moss'), rot = R(0, 6.28);
    E.spawn({ layer: 'deep', cell, pos: V(g.x, 0.03, g.z), flat: true, s: 2.6 * s, rot, sz: q => Math.min(1, 0.2 + q * 4), life, heat: 0.9, dens: 0.9, erode: 0.5, delay });
    E.spawn({ layer: 'glow', cell: 'glow', pos: V(g.x, 0.05, g.z), flat: true, s: 2.4 * s, life: life * 0.6, heat: 0.7, dens: 0.6, delay });
    for (let i = 0; i < E.count(tufts); i++) { const a = R(0, 6.28), r = Math.sqrt(Math.random()) * 0.9 * s; sprout(V(g.x + Math.cos(a) * r, 0, g.z + Math.sin(a) * r * 0.7), { s: 0.7 * s, life: life * 0.8, delay: delay + R(0.1, 0.4) }); }
    for (let i = 0; i < E.count(flowers); i++) { const a = R(0, 6.28), r = Math.sqrt(Math.random()) * 0.9 * s; bloomAt(V(g.x + Math.cos(a) * r, 0, g.z + Math.sin(a) * r * 0.7), { s: R(0.5, 0.8) * s, life: life * 0.7, delay: delay + R(0.2, 0.6), y: 0.12 }); }
  }
  /** dây leo MỌC theo đường cong pts(u): thân nối từng đoạn sau một đầu sáng, mọc lá + gai, đứng rồi héo ngược lại */
  function vineGrow(path, { dur = 0.6, hold = 0.8, s = 1, leavesOn = true, thorns = false, pal } = {}) {
    const N = Math.max(10, Math.round(26 * Math.min(1, E.k + 0.2)));
    const total = dur + hold + 0.5;
    let k = 0;
    return E.tween(dur, (u) => {
      while (k < N && k / N <= u) {
        const a = path(k / N), b = path((k + 1) / N), d = b.clone().sub(a), L = d.length(), m = a.clone().lerp(b, 0.5);
        const tleft = total - (k / N) * dur, wither = 0.5 * (1 - k / N);
        const wk = 0.3 * s * (1 - 0.5 * k / N);
        body(m, { group: 'vine', pal, size: [wk, L * 1.5], vel: d.clone().normalize().multiplyScalar(0.12), align: true, rot: 0, life: tleft - wither * 0.8, erode: 0.7, glowK: 0.45, fn: (p) => p.pos.copy(m) });
        if (leavesOn && k % 3 === 1) { const side = (k % 6 === 1 ? 1 : -1); body(m.clone().addScaledVector(E.camR, side * 0.16 * s), { group: 'leaf', pal, s: 0.42 * s, rot: side * -0.9, life: tleft - wither, sz: q => Math.min(1, q * 8), flip: 0, erode: 0.7 }); }
        if (thorns && k % 2 === 0) body(m.clone(), { group: 'thorn', pal, s: 0.18 * s, rot: R(-2, 2), life: tleft - wither, sz: q => Math.min(1, q * 10), erode: 0.6, heat: 0.85 });
        k++;
      }
      const tip = path(Math.min(1, u));
      E.spawn({ layer: 'glow', cell: 'glow', pos: tip, s: 0.7 * s, life: 0.12, heat: 0.85, dens: 1 });
      if (Math.random() < 0.4) motes(tip, { n: 1, spread: 0.05, up: [0.2, 0.5], life: [0.5, 0.8], s: 0.8 });
      LT(tip, 3 * s, 0.05);
    });
  }
  function flash(at, s = 1, life = 0.3, pal) {
    E.spawn({ layer: 'glow', cell: 'glow', pal, pos: at.clone(), s: 2.8 * s, sz: u => 0.6 + u * 0.8, life, heat: 0.75, dens: 0.9 });
    LT(at, 8 * s, 0.08);
  }
  function ringAt(g, { s = 1, life = 1.2, spin = 0.6, pal } = {}) {
    E.spawn({ layer: 'glow', cell: 'ring', pal, pos: V(g.x, 0.05, g.z), flat: true, s: 2.4 * s, spin, sz: u => Math.min(1, 0.3 + u * 6), life, heat: 0.8, dens: 1,
      fn: (p, dt, q) => { p.dens = Math.min(1, (1 - q) * 3) / Math.max(0.05, (1 - q) * Math.min(1, q * 12)); } });
  }
  function puffs(at, { n = 3, s = 1, spread = 0.4, up = 0.5, life = [0.9, 1.3], delay = 0 } = {}) {
    for (let i = 0; i < E.count(n); i++)
      E.spawn({ layer: 'smoke', cell: 'puff', pos: at.clone().add(V(R(-1, 1) * spread, R(0, 0.2), R(-1, 1) * spread)), vel: V(R(-0.5, 0.5), up * R(0.5, 1), R(-0.5, 0.5)), drag: 1,
        s: R(0.8, 1.2) * s, sz: u => 0.6 + u * 1.2, spin: R(-0.4, 0.4), life: R(life[0], life[1]), heat: 0, dens: R(0.3, 0.45), erode: 0.6, delay: delay + i * 0.04 });
  }
  /** gai trồi lên khỏi đất (mọc nhanh, đứng, thụt xuống) */
  function thornUp(g, { s = 1, life = 1.2, delay = 0, lean = 0 } = {}) {
    const h = R(0.7, 1.1) * s;
    body(V(g.x, 0, g.z), { group: 'thorn', size: [h * 0.55, h], rot: lean + R(-0.2, 0.2), life, delay, erode: 0.5, heat: 0.82, glowK: 0.4,
      fn: (p, dt, q) => { const k = q < 0.12 ? Math.sin(q / 0.12 * Math.PI / 2) * 1.1 : q < 0.2 ? 1.1 - (q - 0.12) / 0.08 * 0.1 : q > 0.8 ? 1 - (q - 0.8) / 0.2 : 1; p.scl = Math.max(0.01, k); p.pos.y = h * k * 0.45; } });
    if (Math.random() < 0.6) E.wait(delay).then(() => { puffs(V(g.x, 0.1, g.z), { n: 1, s: 0.5 * s, up: 0.4 }); leaves(V(g.x, 0.3, g.z), { n: 1, s: 0.7 * s, speed: 1.4, up: 1.2 }); });
  }

  // ── 16 hoạ tiết để xem ──
  const O = V(0, 0, 0);
  const MOTIFS = [
    { g: 0, n: 'Lá bay', d: 'Lá có gân giữa + gân phụ (học atlas lá bản cũ), LẬT trong gió, chao lượn rồi rơi, cuối đời tan thành ánh sáng.',
      run: () => E.every(0.25, 1.8, () => leaves(V(R(-0.8, 0.8), 1.4, 0), { n: 3, speed: 1.8, up: 0.8 })).then(() => E.wait(1.4)) },
    { g: 0, n: 'Lá dao xoáy', d: 'Lá bén mảnh, sống lá sáng như lưỡi dao, xoay tít khi bay (Lá Bén bản cũ + leaf blades mẫu ngoài).',
      run: async () => { for (let i = 0; i < E.count(10); i++) { const a = i / 10 * 6.283;
          body(V(0, 1.3, 0), { group: 'blade', s: 0.55, size: [0.34, 0.6], spin: 14, life: 1.6, erode: 0.6, flip: 0,
            fn: (p, dt, q) => { const aa = a + q * 7, r = 0.4 + q * 1.4; p.pos.set(Math.cos(aa) * r, 1.3 + Math.sin(q * 9 + a) * 0.15, Math.sin(aa) * r * 0.5); } }); }
        E.every(0.05, 1.4, () => motes(V(0, 1.3, 0), { n: 1, spread: 1.2, life: [0.4, 0.6] })); await E.wait(2.0); } },
    { g: 0, n: 'Đốm sự sống', d: 'Hạt sáng xanh vàng bay lên lượn nhẹ (như trạng thái Cỏ bản cũ), kèm vài lá nhỏ lật.',
      run: () => E.every(0.06, 2, () => { motes(V(0, 0.4, 0), { n: 1, spread: 1 }); if (Math.random() < 0.15) leaves(V(R(-0.8, 0.8), 0.4, 0), { n: 1, s: 0.7, speed: 0.8, up: 1.5, grav: -0.3 }); }).then(() => E.wait(1.2)) },
    { g: 0, n: 'Chồi cỏ mọc', d: 'Khóm cỏ mọc vọt từ đất thành vòng, đứng lay nhẹ rồi héo xuống (mọc từ gốc như mẫu ngoài).',
      run: async () => { for (let i = 0; i < E.count(14); i++) { const a = i / 14 * 6.283, r = 1 + (i % 2) * 0.5; sprout(V(Math.cos(a) * r, 0, Math.sin(a) * r * 0.6), { delay: i * 0.04, life: 1.8 }); }
        motes(V(0, 0.3, 0), { n: 8, spread: 1.4 }); await E.wait(2.4); } },
    { g: 0, n: 'Dây leo mọc', d: 'Dây leo mọc theo đường cong sau một đầu sáng, có lá mọc dọc thân, đứng một lúc rồi héo ngược từ ngọn.',
      run: async () => { const mk = (x0, sg) => u => V(x0 + Math.sin(u * 5) * 0.35 * sg, 0.05 + u * 2.3, Math.cos(u * 5) * 0.25);
        vineGrow(mk(-0.6, 1), { dur: 0.8, hold: 0.9 }); await E.wait(0.2); vineGrow(mk(0.6, -1), { dur: 0.8, hold: 0.9 }); await E.wait(2.4); } },
    { g: 0, n: 'Hoa nở', d: 'Hoa 5 cánh nở bung trên đất, cánh hoa hồng rơi lả tả, đốm sáng (mẫu ngoài: seed pod nở hoa).',
      run: async () => { for (let i = 0; i < E.count(7); i++) { const a = R(0, 6.28), r = R(0.2, 1.4); bloomAt(V(Math.cos(a) * r, 0, Math.sin(a) * r * 0.6), { s: R(0.7, 1.1), delay: i * 0.12, life: 1.8, y: R(0.2, 0.9) }); }
        E.every(0.2, 1.6, () => petals(V(R(-1, 1), 1.6, 0), { n: 2, speed: 1, up: 0.5 })); await E.wait(2.4); } },
    { g: 0, n: 'Vòng lá', d: 'Vòng tròn sáng có lá nhỏ quanh viền xoay dưới chân, lá bay vòng quanh (trạng thái Cỏ bản cũ: lá quay quanh).',
      run: async () => { ringAt(O, { s: 1.1, life: 2.2 }); for (let i = 0; i < E.count(6); i++) { const a0 = i / 6 * 6.283;
          body(V(0, 1, 0), { s: 0.36, life: 2.2, flip: 6, sz: q => Math.min(1, q * 8), fn: (p, dt, q) => { const a = a0 + q * 8; p.pos.set(Math.cos(a) * 1.2, 0.8 + Math.sin(q * 6 + a0) * 0.3, Math.sin(a) * 0.7); } }); }
        await E.every(0.1, 2, () => motes(V(0, 0.2, 0), { n: 1, spread: 1 })); await E.wait(0.4); } },
    { g: 0, n: 'Ánh nắng hắt', d: 'Ánh xanh vàng hắt lên cột đá như nắng xuyên tán lá, lay nhẹ.',
      run: async () => { E.spawn({ layer: 'glow', cell: 'glow', pal: 'life', pos: V(-1.2, 0.8, -0.4), s: 1.2, life: 2, heat: 0.7, dens: 1 });
        await E.every(0.05, 2, u => LT(V(-1.2, 0.5, -0.4), 16 * Math.sin(Math.PI * u) * (0.85 + 0.15 * Math.sin(E.time * 5)), 0.05)); await E.wait(0.6); } },
    // ── cho chiêu ──
    { g: 1, n: 'Rêu hoa trên sàn', d: 'Sau khi trúng: thảm rêu xanh lan ra, chồi cỏ mọc, hoa nhỏ nở, lá rơi lả tả, đốm sáng bay lên (mẫu ngoài: chỗ trúng lan rêu + hoa).',
      run: async () => { mossPatch(O, { s: 1.2, life: 2.6 }); for (let i = 0; i < E.count(4); i++) { const g = V(R(-2, 2), 0, R(-1.2, 1.2)); mossPatch(g, { s: R(0.4, 0.6), life: 2.2, delay: R(0.2, 0.7), flowers: 2, tufts: 2 }); }
        leaves(V(0, 1.6, 0), { n: 10, speed: 1.5, up: 1 }); E.every(0.12, 2, () => motes(V(R(-1.5, 1.5), 0.2, R(-1, 1)), { n: 1, spread: 0.2 })); await E.wait(2.8); } },
    { g: 1, n: 'Tia Mặt Trời', d: 'Học Tia Mặt Trời bản cũ: cầu nắng vàng gom sáng → tia xanh vàng phát sáng, lá xoắn quanh tia, đầu trúng nổ sáng + lá văng.',
      run: async () => { const a = V(-2.6, 1.3, 0.5), b = V(2.2, 1.0, -0.6), d = b.clone().sub(a), L = d.length(); d.normalize();
        E.spawn({ layer: 'glow', cell: 'glow', pal: 'life', pos: a, s: 1.6, sz: q => Math.min(1, q * 3), life: 0.7, heat: 0.85, dens: 1 });
        await E.every(0.03, 0.6, () => motes(a.clone().add(V(R(-1, 1), R(-1, 1), R(-1, 1)).multiplyScalar(1.2)), { n: 1, spread: 0.05, pal: 'life', life: [0.25, 0.35], up: [0, 0], s: 1.2 }));
        await E.tween(1.0, (u) => { const f = Math.min(1, u * 8) * (u > 0.85 ? (1 - u) / 0.15 : 1);
          for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9, p = a.clone().addScaledVector(d, t * L), wob = 1 + 0.12 * Math.sin(E.time * 30 + i * 2);
            E.spawn({ layer: 'glow', cell: 'beam', pos: p, vel: d.clone().multiplyScalar(0.12), align: true, size: [1.25 * f * wob, L / 9 * 2.4], life: 0.06, heat: 0.7, dens: 0.75 });
            E.spawn({ layer: 'glow', cell: 'beam', pal: 'life', pos: p, vel: d.clone().multiplyScalar(0.12), align: true, size: [0.5 * f, L / 9 * 2.4], life: 0.06, heat: 0.86, dens: 0.8 });
            if (i % 2 === 0) E.spawn({ cell: 'beam', pal: 'life', pos: p, vel: d.clone().multiplyScalar(0.12), align: true, size: [0.2 * f, L / 9 * 2.4], life: 0.06, heat: 1.1, occ: 0, dens: 0.8, erode: 0 }); }
          if (Math.random() < 0.5 * f) { const t = Math.random(), a0 = R(0, 6.28); body(a.clone().addScaledVector(d, t * L), { s: 0.5, flip: 7, life: 0.7, fn: (p, dt, q) => { const aa = a0 + q * 9, c = a.clone().addScaledVector(d, Math.min(1, t + q * 0.4) * L); p.pos.set(c.x, c.y + Math.cos(aa) * 0.5, c.z + Math.sin(aa) * 0.5); } }); }
          if (Math.random() < 0.4 * f) motes(b, { n: 2, spread: 0.3, pal: 'life' }); LT(b, 12 * f, 0.05); });
        flash(b, 1.3, 0.4, 'life'); leaves(b, { n: 14, speed: 4, up: 1.5 }); motes(b, { n: 10, spread: 0.6, pal: 'life' }); await E.wait(1.4); } },
    { g: 1, n: 'Nổ lá', d: 'Nổ tung thành lá + cánh hoa văng tứ phía, bụi phấn xanh, vòng lá dưới đất, đốm sáng. Dùng cho Bom Hạt, Nổ Hạt Giống.',
      run: async () => { const c = V(0, 1.0, 0); flash(c, 1.2, 0.35); leaves(c, { n: 22, speed: 5, up: 2, life: [1.2, 1.8] }); petals(c, { n: 8, speed: 3.5, up: 2 });
        puffs(c, { n: 4, s: 1.2, spread: 0.5 }); motes(c, { n: 12, spread: 0.8 }); ringAt(O, { s: 1.3, life: 1 });
        for (let i = 0; i < E.count(8); i++) { const a = i / 8 * 6.283; sprout(V(Math.cos(a) * 1.3, 0, Math.sin(a) * 0.8), { delay: 0.1, life: 1.5 }); } await E.wait(2.4); } },
    { g: 1, n: 'Vệt đuôi lá', d: 'Đường bay để lại dải lá lật + đốm sáng, lá rơi xuống đất. Dùng cho Lướt Lá, Vũ Điệu Cánh Hoa.',
      run: async () => { const path = u => V(Math.cos(u * Math.PI * 1.6 + 2.6) * 2.0, 0.9 + Math.sin(u * Math.PI) * 0.9, Math.sin(u * Math.PI * 1.6 + 2.6) * 1.1);
        let prev = path(0); await E.tween(1.1, (u) => { const p = path(u);
          for (let i = 0; i < 2; i++) body(prev.clone().lerp(p, Math.random()), { s: R(0.26, 0.4), flip: R(5, 9), vel: V(R(-0.3, 0.3), R(-0.2, 0.3), R(-0.3, 0.3)), acc: V(0, -1.2, 0), drag: 1, life: R(0.9, 1.4), spin: R(-2, 2),
            fn: (q) => { if (q.pos.y < 0.05) { q.pos.y = 0.05; q.vel.set(0, 0, 0); q.spin = 0; } } });
          if (Math.random() < 0.5) motes(p, { n: 1, spread: 0.1, up: [0.1, 0.3] }); E.spawn({ layer: 'glow', cell: 'glow', pos: p, s: 0.8, life: 0.1, heat: 0.75, dens: 0.8 }); LT(p, 4, 0.05); prev = p; });
        await E.wait(1.3); } },
    { g: 1, n: 'Roi dây leo', d: 'Dây leo có gai quất thành đường cong sắc, đầu roi sáng, chỗ quất văng lá + gai. Học Roi Dây Leo bản cũ (đốm sáng dọc roi) + vine whip mẫu ngoài.',
      run: async () => { for (const sg of [1, -1]) { const c = V(0, 1.3, 0);
          const path = u => c.clone().add(V(Math.cos(Math.PI * (0.95 - u * 0.9)) * 1.8 * sg, Math.sin(Math.PI * (0.95 - u * 0.9)) * 0.9 - 0.3 + u * 0.1 * sg, 0.2));
          vineGrow(path, { dur: 0.22, hold: 0.2, thorns: true, leavesOn: false, s: 1.2 }); await E.wait(0.22);
          flash(path(1), 0.6, 0.2); leaves(path(1), { n: 6, speed: 3, up: 1 }); for (let i = 0; i < 8; i++) motes(path(i / 8), { n: 1, spread: 0.05, up: [0.1, 0.3], life: [0.4, 0.6] }); await E.wait(0.7); } await E.wait(0.4); } },
    { g: 1, n: 'Bão lá xoáy', d: 'Cột lá xoáy cuộn quanh mục tiêu, lá lật và đốm sáng bị hút lên, vòng lá dưới chân. Dùng cho Bão Lá, Lốc Hoa.',
      run: async () => { ringAt(O, { s: 1.0, life: 2.4, spin: 1.5 }); await E.every(0.03, 2.2, (u) => { const a0 = R(0, 6.28), h0 = R(0, 0.5), arm = 1;
          body(V(0, 0.3, 0), { s: R(0.28, 0.42), flip: R(6, 10), life: R(0.9, 1.2), ...(Math.random() < 0.15 ? { group: 'petal', pal: 'bloom' } : {}),
            fn: (p, dt, q) => { const a = a0 + q * 9 * arm, r = 0.5 + q * 0.9 + Math.sin(q * 7 + a0) * 0.1; p.pos.set(Math.cos(a) * r, h0 + q * 2.6, Math.sin(a) * r * 0.6); } });
          if (Math.random() < 0.3) motes(V(R(-0.8, 0.8), 0.3, 0), { n: 1, spread: 0.3, up: [1.5, 2.5] }); if (Math.random() < 0.08) puffs(V(0, 0.2, 0), { n: 1, s: 0.8, spread: 0.6, up: 0.8 }); LT(V(0, 1, 0), 5, 0.05); });
        leaves(V(0, 2.6, 0), { n: 10, speed: 2.5, up: 0.5 }); await E.wait(1.2); } },
    { g: 1, n: 'Hàng gai trồi', d: 'Gai cong trồi lên thành hàng chạy về phía mục tiêu, đất bật bụi + lá, rồi thụt xuống. Dùng cho Rễ Trồi, Tường Gai.',
      run: async () => { for (let i = 0; i < E.count(12); i++) { const t = i / 11, x = -2.6 + t * 4.8, z = 0.4 - t * 0.9;
          for (const s2 of [-1, 1]) thornUp(V(x + R(-0.1, 0.1), 0, z + s2 * R(0.15, 0.35)), { s: 0.7 + t * 0.6, delay: t * 0.5, lean: s2 * -0.25, life: 1.3 }); }
        E.wait(0.5).then(() => { flash(V(2.2, 0.8, -0.5), 0.8, 0.25); leaves(V(2.2, 0.8, -0.5), { n: 10, speed: 3 }); }); await E.wait(2.2); } },
    { g: 1, n: 'Lõi sự sống', d: 'Chỉ cho Mega: cầu nắng vàng xanh rực, dây leo xoắn ốc mọc quanh, hoa nở dưới chân, lá + cánh hoa + đốm sáng xoáy lên.',
      run: async () => { const c = V(0, 1.7, 0), dur = 2.4;
        E.spawn({ layer: 'glow', cell: 'glow', pal: 'life', pos: c, s: 3.2, life: dur, heat: 0.76, dens: 0.85, sz: q => Math.min(1, q * 4) * (1 + 0.05 * Math.sin(E.time * 6)) });
        E.spawn({ cell: 'glow', pal: 'life', pos: c, s: 1.4, life: dur, heat: 0.95, occ: 0, dens: 1, erode: 0, sz: q => Math.min(1, q * 4) });
        ringAt(O, { s: 1.4, life: dur, spin: 0.8, pal: 'life' }); mossPatch(O, { s: 1.4, life: dur, flowers: 7, tufts: 8 });
        for (let k = 0; k < 3; k++) { const a0 = k / 3 * 6.283; vineGrow(u => V(Math.cos(a0 + u * 6) * (1.3 - u * 0.4), 0.05 + u * 2.6, Math.sin(a0 + u * 6) * (0.8 - u * 0.3)), { dur: 1.0, hold: 1.0, s: 1.1, thorns: k === 1 }); }
        await E.every(0.04, dur, () => { const a0 = R(0, 6.28);
          body(c.clone(), { s: R(0.26, 0.38), flip: 7, life: 0.9, ...(Math.random() < 0.3 ? { group: 'petal', pal: 'bloom' } : {}), fn: (p, dt, q) => { const a = a0 + q * 6, r = 0.6 + q * 1.4; p.pos.set(c.x + Math.cos(a) * r, c.y - 0.8 + q * 1.8, c.z + Math.sin(a) * r * 0.5); } });
          if (Math.random() < 0.5) motes(c, { n: 1, spread: 1.2, pal: 'life' }); LT(c, 10, 0.05); });
        await E.wait(0.4); } },
  ];
  return { body, leaves, motes, petals, sprout, bloomAt, mossPatch, vineGrow, flash, ringAt, puffs, thornUp, MOTIFS };
}

export const GRASS_TYPE = { key: 'grass', vn: 'Cỏ', color: '#2f8c1e', fx: GRASS_FX, ramps: { grass: GRASS_RAMP, bloom: BLOOM_RAMP, life: LIFE_RAMP }, shapes: grassShapes,
  motifs: (THREE, E) => grassKit(THREE, E).MOTIFS };
