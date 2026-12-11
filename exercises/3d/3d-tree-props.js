/**
 * 3d-tree-props.js — KHO "ĐẠO CỤ ẢO" bằng năng lượng (11/12/2026, thầy chốt)
 *
 *  Ảnh Pokémon là hình phẳng cố định → không cử động được tay chân. Chiêu nào cần tay / răng / sừng / khoan…
 *  thì gắn ĐẠO CỤ ẢO: một khối năng lượng mang màu + chất của hệ, HIỆN DẦN từ hạt (thời kỳ gồng),
 *  làm động tác (đấm, đớp, chém, khoan…), rồi TAN thành hạt.
 *
 *  12 đạo cụ:
 *    fist  nắm đấm khổng lồ        · blade lưỡi càng (kiểu bọ ngựa) · cross 2 lưỡi bắt chéo chữ X
 *    claw  móng vuốt 3 móc          · jaws  hàm răng trên + dưới đớp lại (dùng cho mọi chiêu Nanh / Cắn)
 *    drill mũi khoan xoắn 3D         · horn  sừng                       · hammer búa
 *    hand  bàn tay ma (vẽ hướng LÊN, aim ngang thì tay dựng đứng)     · star  ngôi sao 5 cánh            · wings đôi cánh năng lượng
 *    giant BÓNG KHỔNG LỒ: bản sao mờ của chính con đó, to 2–3 lần, đứng sau lưng (đòn Nặng / Mega)
 *
 *  Cách vẽ: mỗi đạo cụ (trừ khoan, bóng khổng lồ) là 1 tấm phẳng luôn quay về phía camera, hình vẽ sẵn 1 lần bằng canvas
 *  (mặt nạ mềm) + shader "năng lượng": lõi sáng – thân màu hệ – mép sẫm, nhiễu chảy, HIỆN / TAN theo nhiễu (mép tan sáng lên).
 *  Hạt của hệ (lửa, băng…) bốc ra từ mép đạo cụ qua hàm emit → nhìn như đạo cụ làm bằng chính chất đó.
 *  Rất nhẹ: 1 tấm = 1 lần vẽ; hạt dùng chung bể hạt 3d-tree-fx.js. Chạy theo đồng hồ chiêu (khựng thì cũng đứng hình).
 *
 *  Dùng:
 *    const P = makeProp('fist', { type: 'fire', size: 1.2 });
 *    P.at(pos).aim(dir);          // đặt chỗ + hướng (dir thế giới; đạo cụ vẽ hướng sang phải → tự lật / xoay)
 *    P.follow(() => vị trí);      // bám theo mỗi khung (vd trước mặt Pokémon)
 *    P.emitter((p, edge) => art.flame(p, …), 40);   // hạt bốc ra từ mép, 40 hạt/giây
 *    await P.form(0.5);  …  await P.fade(0.3);  (fade tự gỡ khỏi cảnh)
 *    jaws: P.open = 0..1 (há / ngậm) · drill: P.spin (vòng/giây) · giant: P.lean, P.lift
 */
import { THREE, Core } from './3d-core.js';
import { tween } from './3d-skill.js';
import { timeScale } from './3d-tree-timing.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ───────────── bảng màu đạo cụ theo hệ: lõi · thân · mép ─────────────
export const PROP_PAL = {
  fire: ['#fff4c8', '#ff8a2a', '#b82400'], water: ['#e8fbff', '#3fa4ff', '#0a3a9a'], electric: ['#ffffe8', '#ffd60a', '#c27a00'],
  grass: ['#f0ffd8', '#5fd35a', '#1a6a1a'], ice: ['#ffffff', '#8fe8ff', '#2a7ab8'], fighting: ['#fff0e0', '#e0503a', '#7a1a0a'],
  poison: ['#f6e0ff', '#b35ae6', '#4a1a6a'], ground: ['#fff4d8', '#d9a54a', '#7a4a14'], flying: ['#ffffff', '#9ab6ff', '#3a5ab8'],
  psychic: ['#ffe8f4', '#ff5aa8', '#8a1a5a'], bug: ['#f8ffd8', '#a8c83a', '#4a6a0a'], rock: ['#fff6e0', '#c9a85a', '#6a5020'],
  ghost: ['#efe8ff', '#7a5ae6', '#2a1460'], dragon: ['#eceaff', '#6a5aff', '#22148a'], dark: ['#ffd8d0', '#7a3a4a', '#1a0a14'],
  steel: ['#ffffff', '#a8b8c8', '#4a5a6a'], fairy: ['#fff0fa', '#ff9ad6', '#a03a7a'], normal: ['#ffffff', '#f2efe0', '#8a8470'],
};

// ───────────── HÌNH (vẽ 1 lần trên canvas 256×256, hướng sang PHẢI) ─────────────
const S = 256;
const SHAPES = {
  /** nắm đấm nhìn nghiêng: cẳng tay thon phía sau, nắm tay tròn, 4 đốt ngón ở mép trước, ngón cái ôm dưới */
  fist(g) {
    g.beginPath(); g.moveTo(14, 118); g.lineTo(118, 96); g.lineTo(118, 176); g.lineTo(14, 152); g.closePath(); g.fill();
    rr(g, 96, 66, 124, 124, 40); g.fill();
    for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(206, 84 + i * 29, 19, 0, Math.PI * 2); g.fill(); }
    g.beginPath(); g.ellipse(150, 176, 46, 19, -0.15, 0, Math.PI * 2); g.fill();
    cut(g, () => { g.lineWidth = 5; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(158, 98 + i * 29); g.lineTo(222, 98 + i * 29); g.stroke(); } g.beginPath(); g.moveTo(112, 168); g.quadraticCurveTo(150, 158, 190, 168); g.stroke(); }, 0.55);
  },
  /** lưỡi càng bọ ngựa: lưỡi cong như lưỡi liềm, răng cưa mép trong */
  blade(g) {
    g.beginPath(); g.moveTo(26, 214); g.quadraticCurveTo(46, 52, 236, 30); g.quadraticCurveTo(122, 86, 84, 220); g.closePath(); g.fill();
    for (let i = 0; i < 6; i++) { const t = 0.25 + i * 0.1, x = 84 + (236 - 84) * t * 0.9, y = 220 - (220 - 30) * t * 0.95; g.beginPath(); g.moveTo(x - 6, y + 10); g.lineTo(x + 8, y + 22); g.lineTo(x + 8, y + 4); g.fill(); }
  },
  /** 3 móng vuốt cong móc xuống, chung 1 bàn */
  claw(g) {
    g.beginPath(); g.ellipse(52, 128, 42, 62, 0, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 3; i++) { const y0 = 78 + i * 50; g.beginPath(); g.moveTo(60, y0 - 16); g.quadraticCurveTo(190, y0 - 52, 240, y0 + 10); g.quadraticCurveTo(178, y0 - 12, 64, y0 + 18); g.closePath(); g.fill(); }
  },
  /** hàm trên: dải cong + 7 răng nhọn chĩa xuống (hàm dưới = lật dọc) */
  jaw(g) {
    g.beginPath(); g.moveTo(8, 150); g.quadraticCurveTo(40, 40, 160, 46); g.quadraticCurveTo(232, 50, 250, 112); g.lineTo(246, 150); g.quadraticCurveTo(130, 120, 8, 150); g.fill();
    for (let i = 0; i < 7; i++) { const x = 40 + i * 30, y = 132 - Math.sin((i / 6) * Math.PI) * 10, h = i === 1 || i === 5 ? 62 : 40; g.beginPath(); g.moveTo(x - 12, y); g.lineTo(x, y + h); g.lineTo(x + 12, y); g.fill(); }
  },
  /** sừng cong vút lên */
  horn(g) { g.beginPath(); g.moveTo(10, 96); g.quadraticCurveTo(150, 96, 244, 26); g.quadraticCurveTo(170, 150, 10, 176); g.closePath(); g.fill();
    cut(g, () => { g.lineWidth = 4; for (let i = 1; i < 5; i++) { const x = 30 + i * 40; g.beginPath(); g.moveTo(x, 100 - i * 8); g.lineTo(x + 10, 170 - i * 16); g.stroke(); } }, 0.4); },
  /** búa: cán dài + đầu búa khối */
  hammer(g) { rr(g, 14, 116, 150, 26, 12); g.fill(); rr(g, 150, 40, 92, 178, 22); g.fill(); cut(g, () => { g.lineWidth = 5; g.beginPath(); g.moveTo(160, 70); g.lineTo(232, 70); g.moveTo(160, 188); g.lineTo(232, 188); g.stroke(); }, 0.45); },
  /** bàn tay ma vươn lên: lòng bàn tay + 4 ngón dài có móng + ngón cái */
  hand(g) {
    g.beginPath(); g.ellipse(128, 188, 52, 46, 0, 0, Math.PI * 2); g.fill();
    const F = [[-42, -0.32, 92], [-14, -0.1, 116], [16, 0.08, 110], [44, 0.3, 88]];
    for (const [dx, a, L] of F) { g.save(); g.translate(128 + dx, 168); g.rotate(a); rr(g, -12, -L, 24, L, 12); g.fill(); g.beginPath(); g.moveTo(-9, -L + 4); g.lineTo(0, -L - 22); g.lineTo(9, -L + 4); g.fill(); g.restore(); }
    g.save(); g.translate(78, 204); g.rotate(-1.0); rr(g, -11, -62, 22, 62, 11); g.fill(); g.restore();
  },
  /** ngôi sao 5 cánh */
  star(g) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 46 : 120; g.lineTo(128 + Math.cos(a) * r, 132 + Math.sin(a) * r); } g.closePath(); g.fill(); },
  /** cánh: 7 lông vũ xoè từ vai (góc dưới trái) */
  wing(g) { for (let i = 0; i < 7; i++) { const a = -1.45 + i * 0.2, L = 200 - Math.abs(i - 2) * 16; g.save(); g.translate(36, 216); g.rotate(a); g.beginPath(); g.ellipse(L * 0.5, 0, L * 0.52, 20 - i, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
    g.beginPath(); g.ellipse(70, 180, 60, 40, -0.6, 0, Math.PI * 2); g.fill(); },
};
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function cut(g, draw, a = 0.5) { g.save(); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = a; g.strokeStyle = '#000'; g.fillStyle = '#000'; draw(); g.restore(); }

/** mặt nạ: A = hình (mép mềm), R = "độ sâu" (mờ mạnh → giữa hình ~1, mép ~0) + danh sách điểm mép / điểm trong (để hạt bốc ra) */
const MASKS = new Map();
function maskOf(name) {
  if (MASKS.has(name)) return MASKS.get(name);
  const mk = (blur) => { const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.fillStyle = '#fff'; if (blur) g.filter = `blur(${blur}px)`;
    const tmp = document.createElement('canvas'); tmp.width = tmp.height = S; const t = tmp.getContext('2d'); t.fillStyle = '#fff'; SHAPES[name](t); g.drawImage(tmp, 0, 0); return g.getImageData(0, 0, S, S).data; };
  const sharp = mk(2), deep = mk(14);
  const out = new Uint8Array(S * S * 4), edge = [], inner = [];
  for (let i = 0; i < S * S; i++) { const a = sharp[i * 4 + 3], d = deep[i * 4 + 3]; out[i * 4] = Math.min(255, d * 1.25); out[i * 4 + 1] = 0; out[i * 4 + 2] = 0; out[i * 4 + 3] = a; }
  for (let y = 4; y < S; y += 8) for (let x = 4; x < S; x += 8) { const a = sharp[(y * S + x) * 4 + 3] / 255, d = deep[(y * S + x) * 4 + 3] / 255;
    const u = x / S, v = 1 - y / S; if (a > 0.4 && d < 0.72) edge.push([u, v]); else if (a > 0.6) inner.push([u, v]); }
  const tex = new THREE.DataTexture(out, S, S, THREE.RGBAFormat); tex.flipY = true; tex.needsUpdate = true; tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
  const M = { tex, edge, inner }; MASKS.set(name, M); return M;
}

// ───────────── SHADER năng lượng ─────────────
const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const FRAG = `
uniform sampler2D uMask; uniform float uTime, uReveal, uAlpha, uStripe, uSeed, uSpr; uniform vec3 uC0, uC1, uC2; uniform vec2 uRep, uOff; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.55; for (int i = 0; i < 4; i++){ s += a * n2(p); p *= 2.03; a *= 0.5; } return s; }
float sprA(vec2 uv){ vec2 q = clamp(uv, 0.0, 1.0); return smoothstep(0.35, 0.65, texture2D(uMask, q * uRep + uOff).a) * step(abs(uv.x - 0.5), 0.5) * step(abs(uv.y - 0.5), 0.5); }
void main(){
  float m, deep, halo = 0.0; vec3 sprC = vec3(0.0);
  if (uSpr > 0.0) {                     // bóng khổng lồ: hình = bóng của chính ảnh Pokémon, "độ sâu" = trung bình alpha quanh điểm
    vec2 su = (vUv - 0.5) * 1.3 + 0.5;   // tấm to hơn ảnh 30% → hào quang không bị cắt mép
    float a0 = sprA(su); sprC = texture2D(uMask, clamp(su, 0.0, 1.0) * uRep + uOff).rgb * a0; float acc = 0.0;
    for (int i = 0; i < 6; i++){ float a = float(i) * 1.0472 + 0.3; vec2 o = vec2(cos(a), sin(a)); acc += sprA(su + o * 0.05); }
    deep = acc / 6.0; m = max(a0 * 0.9, smoothstep(0.05, 0.6, deep) * 0.8);   // mép mềm + phình ra chút = hào quang
  } else { vec4 m4 = texture2D(uMask, vUv); m = m4.a; deep = m4.r; halo = m4.r * (1.0 - m) * 0.55; }   // quầng sáng mờ quanh hình
  if (uStripe > 0.0) { deep = 0.55 + 0.45 * sin((vUv.x * 6.0 + vUv.y * 5.0) * 6.2832); m = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.9, vUv.y); }
  if (m < 0.01 && halo < 0.01) discard;
  float n = fbm(vUv * 4.2 + vec2(uSeed, -uTime * 1.3)), n2v = fbm(vUv * 9.0 + vec2(-uTime * 0.7, uSeed));
  float thr = uReveal * 1.18 - 0.09;                       // hiện / tan theo nhiễu
  float body = smoothstep(0.0, 0.06, thr - n);
  float rim = smoothstep(0.09, 0.0, abs(thr - n)) * (1.0 - step(0.999, uReveal));   // mép đang tan sáng rực
  float heat = clamp(deep * (0.5 + 0.62 * n2v) + rim * 0.55, 0.0, 1.0);
  vec3 col = mix(uC2, uC1, smoothstep(0.04, 0.34, heat)); col = mix(col, uC0, smoothstep(0.64, 0.98, heat));
  if (uSpr > 0.0) col = mix(col, col * (0.6 + 0.9 * dot(sprC, vec3(0.33))), 0.45);     // giữ chút nét mặt / hoạ tiết của con
  float a = m * (body * (0.7 + 0.3 * n2v) + rim * 0.9) * uAlpha, ha = halo * body * uAlpha;
  gl_FragColor = vec4(col * a + uC1 * ha, a * 0.9);   // quầng: cộng sáng (alpha 0)
}`;
function energyMat(name, type, stripe = false) {
  const pal = (PROP_PAL[type] || PROP_PAL.normal).map((c) => new THREE.Color(c));
  return new THREE.ShaderMaterial({
    uniforms: { uMask: { value: stripe || name === 'sprite' ? null : maskOf(name).tex }, uTime: { value: 0 }, uReveal: { value: 0 }, uAlpha: { value: 1 }, uStripe: { value: stripe ? 1 : 0 }, uSeed: { value: Math.random() * 10 }, uSpr: { value: 0 }, uRep: { value: new THREE.Vector2(1, 1) }, uOff: { value: new THREE.Vector2(0, 0) },
      uC0: { value: pal[0] }, uC1: { value: pal[1] }, uC2: { value: pal[2] } },
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
}

// ───────────── vòng cập nhật chung (theo đồng hồ chiêu) ─────────────
const LIVE = new Set();
let ticking = false;
function ensureTick() {
  if (ticking) return; ticking = true;
  Core.onTick((dt0) => {
    const dt = dt0 * timeScale(), cam = Core.camera; if (!cam) return;
    const camR = V().setFromMatrixColumn(cam.matrixWorld, 0).normalize(), camU = V().setFromMatrixColumn(cam.matrixWorld, 1).normalize();
    for (const P of LIVE) P._tick(dt, cam, camR, camU);
  });
}
const qZ = new THREE.Quaternion(), Zax = new THREE.Vector3(0, 0, 1), Yax = new THREE.Vector3(0, 1, 0);

/**
 * Tạo 1 đạo cụ. kind: fist | blade | cross | claw | jaws | drill | horn | hammer | hand | star | wings | giant
 * o.type hệ · o.size cỡ (đơn vị thế giới, ~chiều cao Pokémon thường là 1,1) · o.unit (bắt buộc với giant / wings: Pokémon gắn vào)
 */
export function makeProp(kind, o = {}) {
  ensureTick();
  const type = o.type || 'normal', size = o.size ?? 1.2;
  const root = new THREE.Group(); root.renderOrder = 16;
  const parts = [];   // { mesh, mat, mask, off:[x,y] (tấm con lệch trong mặt phẳng), rot, flipY }
  const P = {
    kind, type, root, size, pos: V(), dir: V(1, 0, 0), rot: 0, depth: o.depth ?? (kind === 'wings' ? 0.35 : 0), open: 0, spin: 2.5, lean: 0, lift: 0, reveal: 0, alpha: 1, alive: true,
    _follow: null, _emit: null, _rate: 0, _acc: 0, _sx: 1, _ang: 0, _sp: 0,
    at(p) { P.pos.copy(p); return P; },
    aim(d) { P.dir.copy(d); return P; },
    follow(fn) { P._follow = fn; return P; },
    /** hạt bốc từ mép: fn(vị trí thế giới, laMep) gọi `rate` lần/giây */
    emitter(fn, rate = 30) { P._emit = fn; P._rate = rate; return P; },
    /** HIỆN DẦN từ hạt (dur giây) */
    form(dur = 0.5) { return tween(dur, (k) => { P.reveal = k; }); },
    /** TAN thành hạt rồi gỡ khỏi cảnh */
    async fade(dur = 0.35) { const r0 = P.reveal; const old = P._rate; P._rate = old * 2.2; await tween(dur, (k) => { P.reveal = r0 * (1 - k); }); P.dispose(); },
    dispose() { if (!P.alive) return; P.alive = false; LIVE.delete(P); Core.scene.remove(root); parts.forEach((p) => { p.mesh.geometry.dispose(); p.mat.dispose && p.mat.dispose(); }); },
    /** 1 điểm trên đạo cụ (u,v 0..1 của hình) → toạ độ thế giới */
    worldOf: null,
    _tick: null,
  };
  const plane = (name, w = 1, h = 1) => { const mat = energyMat(name, type), mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); mesh.renderOrder = 16; root.add(mesh); const p = { mesh, mat, mask: maskOf(name), off: [0, 0], rot: 0, flipY: 1 }; parts.push(p); return p; };

  if (kind === 'cross') { plane('blade').rot = -0.75; plane('blade'); parts[1].rot = 0.75; parts[1].mirror = true; }
  else if (kind === 'jaws') { plane('jaw'); plane('jaw'); parts[1].flipY = -1; }
  else if (kind === 'wings') { plane('wing'); plane('wing'); parts[1].mirror = true; }
  else if (kind === 'drill') {
    const mat = energyMat('drill', type, true), mesh = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.25, 28, 6, true), mat);
    mesh.renderOrder = 16; root.add(mesh); parts.push({ mesh, mat, mask: { edge: [], inner: [] }, cone: true });
  } else if (kind === 'giant') {
    const u = o.unit, mat = energyMat('sprite', type), mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    mat.uniforms.uSpr.value = 1; mesh.renderOrder = 12; root.add(mesh);
    parts.push({ mesh, mat, mask: { edge: GIANT_PTS, inner: [] }, giant: true, off: [0, 0], flipY: 1 });
    P._unit = u;
  } else plane(kind === 'claw' ? 'claw' : kind);
  Core.scene.add(root);
  LIVE.add(P);

  P._tick = (dt, cam, camR, camU) => {
    if (P._follow) P.pos.copy(P._follow());
    // hướng trên màn hình: đạo cụ vẽ hướng sang phải → lật ngang khi hướng sang trái, xoay theo độ dốc
    const sx = P.dir.dot(camR), sy = P.dir.dot(camU);
    P._sx = sx < 0 ? -1 : 1;
    P._ang = (P._sx > 0 ? Math.atan2(sy, sx) : Math.atan2(-sy, -sx)) + P.rot * P._sx;
    root.position.copy(P.pos); if (P.depth) root.position.addScaledVector(V().subVectors(P.pos, cam.position).normalize(), P.depth);   // depth > 0: lùi ra sau con
    if (kind === 'giant' && P._unit) {     // đứng sau lưng con (xa camera hơn), chân chạm đất, to gấp `size`
      const u = P._unit, sp = u.sprite; sp.getWorldPosition(P.pos);
      const back = V().subVectors(P.pos, cam.position).setY(0).normalize();
      P.pos.addScaledVector(back, 0.9).addScaledVector(P.dir, -0.2 * size).add(V(0, P.lift, 0)); if (P.shift) P.pos.add(P.shift); root.position.copy(P.pos);   // shift: bóng tự lao đi (11/12)
      const pr = parts[0], m = pr.mesh, w = sp.scale.x * size, hh = sp.scale.y * size;
      if (u.mat.map) { pr.mat.uniforms.uMask.value = u.mat.map; pr.mat.uniforms.uRep.value.copy(u.mat.map.repeat); pr.mat.uniforms.uOff.value.copy(u.mat.map.offset); }
      pr.mat.uniforms.uTime.value += dt; pr.mat.uniforms.uReveal.value = P.reveal; pr.mat.uniforms.uAlpha.value = P.alpha * 0.85;
      m.quaternion.copy(cam.quaternion).multiply(qZ.setFromAxisAngle(Zax, -P.lean * P._sx));
      m.scale.set(w * 1.3, hh * 1.3, 1);
      const cy = (0.5 - sp.center.y) * hh, cx = (0.5 - sp.center.x) * w;     // tâm ảnh → chân chạm đất như ảnh gốc
      m.position.copy(camR).multiplyScalar(cx).addScaledVector(camU, cy);
      pr._ang = -P.lean * P._sx; pr._sxp = w / size; pr._ox = cx; pr._oy = cy; pr._h = hh / size;
      if (P._emit && P._rate > 0 && P.reveal > 0.05) emitTick(dt, null);
      return;
    }
    for (const p of parts) {
      p.mat.uniforms.uTime.value += dt; p.mat.uniforms.uReveal.value = P.reveal; p.mat.uniforms.uAlpha.value = P.alpha;
      const m = p.mesh;
      if (p.cone) {   // mũi khoan: trục Y của nón → hướng dir, xoay quanh trục
        P._sp += dt * P.spin * Math.PI * 2;
        m.quaternion.setFromUnitVectors(Yax, P.dir.clone().normalize()); m.quaternion.multiply(qZ.setFromAxisAngle(Yax, P._sp));
        m.scale.setScalar(size); m.position.set(0, 0, 0); continue;
      }
      m.quaternion.copy(cam.quaternion);
      let ang = P._ang + (p.rot || 0) * P._sx, ox = 0, oy = 0, sxp = P._sx, syp = p.flipY;
      if (kind === 'jaws') {   // xoay quanh BẢN LỀ (mép sau) như hàm thật
        const a = (0.05 + P.open * 0.62) * (p.flipY > 0 ? 1 : -1) * P._sx; ang += a;
        const hx = -0.46 * size * sxp, hy = (p.flipY > 0 ? 0.16 : -0.16) * size, c0 = Math.cos(P._ang), s0 = Math.sin(P._ang);
        const bx = hx * c0 - hy * s0, by = hx * s0 + hy * c0, c1 = Math.cos(ang), s1 = Math.sin(ang), rx = -0.46 * size * sxp, ry = 0;
        ox = bx - (rx * c1 - ry * s1); oy = by - (rx * s1 + ry * c1); }
      if (kind === 'wings') { if (p.mirror) sxp = -sxp; const sg = p.mirror ? -1 : 1, a = sg * (0.2 - P.open * 0.55); ang = a; ox = sg * 0.4 * size; oy = 0.2 * size - P.open * 0.08 * size; }
      if (kind === 'cross' && p.mirror) { sxp = -sxp; ang = P._ang - (p.rot || 0) * P._sx; }
      m.quaternion.multiply(qZ.setFromAxisAngle(Zax, ang));
      m.scale.set(size * sxp, size * syp, 1);
      m.position.copy(camR).multiplyScalar(ox).addScaledVector(camU, oy);
      p._ang = ang; p._sxp = sxp; p._ox = ox; p._oy = oy;
    }
    if (P._emit && P._rate > 0 && P.reveal > 0.05) emitTick(dt, null);
    function emitTick(dt2, mapFn, pts) {
      P._acc += dt2 * P._rate; let guard = 0;
      while (P._acc >= 1 && guard++ < 12) { P._acc -= 1;
        if (mapFn) { const L = pts; const uv = L[(Math.random() * L.length) | 0]; P._emit && P._emit(mapFn(uv), true); continue; }
        const p = parts[(Math.random() * parts.length) | 0]; if (!p) return;
        if (p.cone) { const t = Math.random(), r = 0.42 * size * (1 - t), a = Math.random() * 6.283, d = P.dir.clone().normalize(), n1 = V(0, 1, 0).cross(d); if (n1.lengthSq() < 1e-4) n1.set(1, 0, 0); n1.normalize(); const n2 = d.clone().cross(n1);
          P._emit(P.pos.clone().addScaledVector(d, (t - 0.5) * 1.25 * size).addScaledVector(n1, Math.cos(a) * r).addScaledVector(n2, Math.sin(a) * r), true); continue; }
        const edge = Math.random() < 0.75 && p.mask.edge.length, L = edge ? p.mask.edge : p.mask.inner; if (!L.length) continue;
        const uv = L[(Math.random() * L.length) | 0];
        P._emit(worldOfPart(p, uv, camR, camU), edge);
      }
    }
  };
  function worldOfPart(p, uv, camR, camU) {
    let x = (uv[0] - 0.5) * size * p._sxp, y = (uv[1] - 0.5) * size * p.flipY * (p._h || 1);
    const c = Math.cos(p._ang), s = Math.sin(p._ang), X = x * c - y * s, Y = x * s + y * c;
    return P.pos.clone().addScaledVector(camR, X + p._ox).addScaledVector(camU, Y + p._oy);
  }
  P.worldOf = (uv) => { const cam = Core.camera, camR = V().setFromMatrixColumn(cam.matrixWorld, 0).normalize(), camU = V().setFromMatrixColumn(cam.matrixWorld, 1).normalize(); return parts[0] && !parts[0].cone ? worldOfPart(parts[0], uv, camR, camU) : P.pos.clone(); };
  /** đầu mũi đạo cụ (mép trước theo hướng) — chỗ va chạm */
  P.tip = () => (kind === 'drill' ? P.pos.clone().addScaledVector(P.dir.clone().normalize(), 0.62 * size) : P.worldOf([0.92, 0.5]));
  P._tick(0, Core.camera, V(1, 0, 0), V(0, 1, 0));
  return P;
}
const GIANT_PTS = []; for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; GIANT_PTS.push([0.5 + Math.cos(a) * 0.45, 0.5 + Math.sin(a) * 0.48]); }

/** nạp sẵn mặt nạ (gọi lúc vào trận cho khỏi khựng lần đầu) */
export function preloadProps(list = Object.keys(SHAPES)) {
  for (const n of list) if (SHAPES[n]) maskOf(n);
  // biên dịch sẵn shader năng lượng (1 chương trình dùng chung cho mọi đạo cụ) → lần đầu hiện đạo cụ không khựng
  if (!preloadProps._done && Core.renderer && Core.scene && Core.camera) { preloadProps._done = true;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.01, 0.01), energyMat('fist', 'fire')); m.position.set(0, -50, 0); Core.scene.add(m);
    try { Core.renderer.compile(Core.scene, Core.camera); } catch (e) { /* bỏ qua */ }
    Core.scene.remove(m); m.geometry.dispose(); m.material.dispose(); }
}
export const PROP_KINDS = ['fist', 'blade', 'cross', 'claw', 'jaws', 'drill', 'horn', 'hammer', 'hand', 'star', 'wings', 'giant'];
export const PROP_VN = { fist: 'Nắm đấm', blade: 'Lưỡi càng', cross: 'Chữ X', claw: 'Móng vuốt', jaws: 'Hàm răng', drill: 'Mũi khoan', horn: 'Sừng', hammer: 'Búa',
  hand: 'Bàn tay ma', star: 'Ngôi sao', wings: 'Đôi cánh', giant: 'Bóng khổng lồ' };
