/**
 * 3d-char.js — Nhân vật người huấn luyện 3D kiểu CHIBI (đầu to, người nhỏ) + mọi dáng động.
 *
 *  - Vẽ hoàn toàn bằng code. Mỗi bộ phận (thân, đầu, mặt, miệng, 2 tay, 2 chân) là 1 khối
 *    hình gộp có màu đỉnh → chỉ ~8 lần vẽ / nhân vật, nhẹ cho máy yếu.
 *  - Ngoại hình: look = { g:'m'|'f', skin, hair, style } (dùng chung cho mình và bạn online).
 *  - Dáng: đứng thở, chớp mắt, đi bộ, chạy, bơi + hoạt động (nhảy, ngồi, nằm, vẫy tay, hát,
 *    nhảy múa, hái quả, ăn, ngủ, ném bóng). Các tư thế hoà trộn mượt vào nhau.
 *  - Bước sau (cửa hàng) sẽ gắn trang phục vào các "khớp": head, torso, hands, feet.
 */
import { THREE } from './3d-core.js';
import { P } from './3d-biomes.js';

/** Ghép mảnh giữ pháp tuyến mượt (khác mergeColored của cây/đá vốn cố ý làm góc cạnh) */
const _m4 = new THREE.Matrix4(), _q4 = new THREE.Quaternion(), _e4 = new THREE.Euler(), _v4 = new THREE.Vector3(), _s4 = new THREE.Vector3();
function mergeColored(parts) {
  let nv = 0, ni = 0;
  const gs = parts.map(pt => {
    const g = pt.geo.index ? pt.geo : pt.geo.toNonIndexed();
    _e4.set(pt.rot[0], pt.rot[1], pt.rot[2]); _q4.setFromEuler(_e4);
    _m4.compose(_v4.set(pt.pos[0], pt.pos[1], pt.pos[2]), _q4, _s4.set(pt.scl[0], pt.scl[1], pt.scl[2]));
    const c = g.clone(); c.applyMatrix4(_m4);
    nv += c.attributes.position.count; ni += c.index ? c.index.count : c.attributes.position.count;
    return { g: c, c: pt.color };
  });
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), idx = new Uint32Array(ni);
  let o = 0, oi = 0;
  for (const { g, c } of gs) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    for (let i = 0; i < n; i++) { col[(o + i) * 3] = c.r; col[(o + i) * 3 + 1] = c.g; col[(o + i) * 3 + 2] = c.b; }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[oi++] = g.index.array[i] + o;
    else for (let i = 0; i < n; i++) idx[oi++] = o + i;
    o += n; g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

export const SKINS = ['#ffe3c9', '#f5cba3', '#d9a273', '#9a6743'];
export const HAIRS = ['#2b1d16', '#6b3f22', '#c48a3d', '#f0d176', '#d2492e', '#4a6bd6'];
export const STYLES = {
  m: [{ key: 'short', name: 'Tóc ngắn' }, { key: 'spiky', name: 'Tóc dựng' }, { key: 'cap', name: 'Mũ lưỡi trai' }],
  f: [{ key: 'pony', name: 'Đuôi ngựa' }, { key: 'twin', name: 'Tóc hai bên' }, { key: 'long', name: 'Tóc dài' }],
};
export const DEFAULT_LOOK = { g: 'm', skin: 1, hair: 0, style: 2 };
const OUTFIT = {
  m: { shirt: '#e5483b', shirt2: '#ffffff', pants: '#2b3a67', shoe: '#e5483b', sole: '#f4f4f4', cap: '#e5483b' },
  f: { shirt: '#ff7aa8', shirt2: '#ffffff', pants: '#34478f', shoe: '#e5483b', sole: '#f4f4f4', cap: '#ffffff' },
};

export function cleanLook(l) {
  const o = Object.assign({}, DEFAULT_LOOK, l || {});
  o.g = o.g === 'f' ? 'f' : 'm';
  o.skin = Math.max(0, Math.min(SKINS.length - 1, o.skin | 0));
  o.hair = Math.max(0, Math.min(HAIRS.length - 1, o.hair | 0));
  o.style = Math.max(0, Math.min(2, o.style | 0));
  if (!l || !l.outfit) delete o.outfit;              // bộ đồ riêng (NPC: Đội Hoả Tiễn, Hội quán…)
  if (!l || !l.hairC) delete o.hairC;                // NPC: màu tóc / da riêng (bạc, hồng, xanh lá…)
  if (!l || !l.skinC) delete o.skinC;
  return o;
}
export const lookKey = l => `${l.g}${l.skin}${l.hair}${l.style}${l.outfit ? JSON.stringify(l.outfit) : ''}${l.hairC || ''}${l.skinC || ''}`;
export function loadLook() { try { const l = JSON.parse(localStorage.getItem('t3d_look')); return l ? cleanLook(l) : null; } catch (e) { return null; } }
export function saveLook(l) { localStorage.setItem('t3d_look', JSON.stringify(cleanLook(l))); }

// ───────────────────────── Hình khối ─────────────────────────
const S = (r, w = 14, h = 10, ...a) => new THREE.SphereGeometry(r, w, h, ...a);
const C = (rt, rb, h, n = 12) => new THREE.CylinderGeometry(rt, rb, h, n);
const GEO = new Map();

function buildParts(look) {
  const key = lookKey(look);
  if (GEO.has(key)) return GEO.get(key);
  const skin = look.skinC || SKINS[look.skin], hair = look.hairC || HAIRS[look.hair], O = look.outfit ? { ...OUTFIT[look.g], ...look.outfit } : OUTFIT[look.g], girl = look.g === 'f';
  const style = STYLES[look.g][look.style].key;
  const darker = c => '#' + new THREE.Color(c).multiplyScalar(0.72).getHexString();

  // THÂN (gốc = chân, y 0 là mặt đất)
  const torso = [
    P(C(0.19, 0.235, 0.44, 14), O.shirt, [0, 0.79, 0]),
    P(S(0.19, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), O.shirt, [0, 1.0, 0], [0, 0, 0], [1, 0.35, 1]),
    P(C(0.07, 0.08, 0.08, 10), skin, [0, 1.04, 0]),
    P(new THREE.BoxGeometry(0.05, 0.36, 0.02), O.shirt2, [0, 0.8, 0.215], [-0.08, 0, 0]),
    P(new THREE.BoxGeometry(0.3, 0.34, 0.14), '#f2c14e', [0, 0.82, -0.25]),
    P(new THREE.BoxGeometry(0.22, 0.1, 0.03), '#d9a636', [0, 0.72, -0.33]),
  ];
  if (girl) torso.push(P(C(0.2, 0.33, 0.28, 16), O.pants, [0, 0.54, 0]));
  else torso.push(P(C(0.235, 0.24, 0.14, 14), O.pants, [0, 0.55, 0]), P(C(0.24, 0.24, 0.04, 14), '#3a2a20', [0, 0.62, 0]));

  // ĐẦU (gốc = cổ)
  const hy = 0.33;
  const head = [
    P(S(0.34, 20, 14), skin, [0, hy, 0], [0, 0, 0], [1, 0.96, 0.98]),
    P(S(0.07, 8, 6), skin, [0.33, hy - 0.02, 0]), P(S(0.07, 8, 6), skin, [-0.33, hy - 0.02, 0]),
    P(S(0.06, 8, 6), '#ff8f8f', [0.19, hy - 0.1, 0.27], [0, 0.6, 0], [1, 0.55, 0.3]),
    P(S(0.06, 8, 6), '#ff8f8f', [-0.19, hy - 0.1, 0.27], [0, -0.6, 0], [1, 0.55, 0.3]),
  ];
  const hr = 0.36;
  // tóc: nửa sau phủ xuống gáy, nửa trước chỉ phủ trán
  head.push(P(S(hr, 18, 12, Math.PI, Math.PI, 0, 2.15), hair, [0, hy + 0.02, -0.01]));
  head.push(P(S(hr, 18, 8, 0, Math.PI, 0, 1.05), hair, [0, hy + 0.02, -0.01]));
  for (let i = -2; i <= 2; i++) head.push(P(S(0.085, 8, 6), hair, [i * 0.085, hy + 0.17 - Math.abs(i) * 0.02, 0.28 - Math.abs(i) * 0.03], [0, 0, 0], [1, 1.15, 0.7]));
  head.push(P(S(0.09, 8, 6), hair, [0.3, hy + 0.05, 0.08], [0, 0, 0], [0.6, 1.3, 0.9]), P(S(0.09, 8, 6), hair, [-0.3, hy + 0.05, 0.08], [0, 0, 0], [0.6, 1.3, 0.9]));
  if (style === 'spiky') {
    [[0, 0.36, -0.05, -0.3, 0], [0.16, 0.3, -0.08, -0.4, -0.5], [-0.16, 0.3, -0.08, -0.4, 0.5], [0.08, 0.26, -0.24, -1.0, -0.3], [-0.08, 0.26, -0.24, -1.0, 0.3], [0, 0.16, -0.32, -1.5, 0]]
      .forEach(([x, y, z, rx, rz]) => head.push(P(new THREE.ConeGeometry(0.1, 0.26, 8), hair, [x, hy + y, z], [rx, 0, rz])));
  } else if (style === 'cap') {
    head.push(P(S(0.375, 18, 8, 0, Math.PI * 2, 0, 1.25), O.cap, [0, hy + 0.03, -0.01]));
    head.push(P(C(0.22, 0.22, 0.035, 18), darker(O.cap), [0, hy + 0.15, 0.32], [0.18, 0, 0], [1, 1, 1.25]));
    head.push(P(S(0.11, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#ffffff', [0, hy + 0.25, 0.27], [1.25, 0, 0], [1, 1, 0.35]));
    head.push(P(S(0.02, 6, 4), O.cap, [0, hy + 0.395, 0]));
  } else if (style === 'pony') {
    head.push(P(S(0.15, 10, 8), hair, [0, hy + 0.12, -0.44], [0.5, 0, 0], [0.75, 1.5, 0.75]));
    head.push(P(new THREE.TorusGeometry(0.06, 0.025, 6, 12), '#ff5c8a', [0, hy + 0.2, -0.36], [1.1, 0, 0]));
  } else if (style === 'twin') {
    head.push(P(S(0.13, 10, 8), hair, [0.38, hy - 0.08, -0.08], [0, 0, 0.25], [0.7, 1.55, 0.7]));
    head.push(P(S(0.13, 10, 8), hair, [-0.38, hy - 0.08, -0.08], [0, 0, -0.25], [0.7, 1.55, 0.7]));
    head.push(P(S(0.045, 6, 5), '#ff5c8a', [0.35, hy + 0.12, -0.06]), P(S(0.045, 6, 5), '#ff5c8a', [-0.35, hy + 0.12, -0.06]));
  } else if (style === 'long') {
    head.push(P(C(0.31, 0.3, 0.5, 16, 1), hair, [0, hy - 0.2, -0.12], [0, 0, 0], [1, 1, 0.62]));
    head.push(P(S(0.05, 8, 6), '#ffd23f', [0.24, hy + 0.22, 0.17]), P(S(0.04, 8, 6), '#ffd23f', [0.29, hy + 0.2, 0.15]));
  }
  if (style !== 'cap' && style !== 'long') head.push(P(S(0.12, 10, 8), hair, [0, hy - 0.12, -0.28], [0, 0, 0], [1.6, 1, 0.8]));

  // MẶT (mắt + đốm sáng) — tách riêng để chớp mắt
  const face = [];
  for (const sx of [1, -1]) {
    face.push(P(S(0.058, 12, 10), '#2a2035', [sx * 0.12, 0, 0], [0, 0, 0], [0.8, 1.3, 0.45]));
    face.push(P(S(0.02, 6, 5), '#ffffff', [sx * 0.12 + 0.018, 0.03, 0.025]));
    face.push(P(new THREE.BoxGeometry(0.08, 0.016, 0.01), darker(hair), [sx * 0.125, 0.115, -0.005], [0, 0, sx * -0.12]));
  }
  const mouth = [P(S(0.035, 10, 6), '#a8433f', [0, 0, 0], [0, 0, 0], [1.25, 1, 0.4])];

  // TAY (gốc = vai, thõng xuống)
  const arm = [
    P(C(0.085, 0.08, 0.16, 10), O.shirt, [0, -0.07, 0]),
    P(S(0.085, 10, 8), O.shirt, [0, 0, 0]),
    P(C(0.068, 0.062, 0.2, 10), skin, [0, -0.24, 0]),
    P(S(0.082, 10, 8), skin, [0, -0.36, 0.01]),
  ];
  // CHÂN (gốc = hông)
  const leg = girl ? [
    P(C(0.075, 0.07, 0.28, 10), skin, [0, -0.15, 0]),
    P(C(0.077, 0.077, 0.1, 10), '#ffffff', [0, -0.33, 0]),
  ] : [
    P(C(0.095, 0.088, 0.36, 10), O.pants, [0, -0.16, 0]),
  ];
  leg.push(P(S(0.1, 12, 8), O.shoe, [0, -0.43, 0.04], [0, 0, 0], [0.95, 0.65, 1.45]));
  leg.push(P(C(0.1, 0.1, 0.03, 12), O.sole, [0, -0.47, 0.04], [0, 0, 0], [0.95, 1, 1.45]));

  const g = {
    torso: mergeColored(torso), head: mergeColored(head), face: mergeColored(face), mouth: mergeColored(mouth),
    arm: mergeColored(arm), leg: mergeColored(leg),
  };
  Object.values(g).forEach(x => x.computeBoundingSphere());
  GEO.set(key, g);
  return g;
}

const LITE_MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
/** Tỉ lệ dáng (01/12): chân dài thêm LEG_UP m, đầu thu nhỏ HEAD_K */
export const LEG_UP = 0.14, LEG_K = 1.3, HEAD_K = 0.9;
/** 01/12 tối: thu nhỏ cả người (trẻ 10–13 tuổi ~1,25 m) để Pokémon cỡ vừa to gấp đôi người */
export const CHAR_K = 0.82;
const BAG_GEO = (() => { const g = new THREE.BoxGeometry(0.34, 0.36, 0.15); return g; })();
const XRAY_MAT = new THREE.MeshBasicMaterial({ color: '#8fdcff', transparent: true, opacity: 0.5, depthWrite: false, depthFunc: THREE.GreaterDepth });

// ───────────────────────── Đồ cầm tay ─────────────────────────
function fruitMesh(f) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(S(f.en === 'coconut' ? 0.13 : 0.1, 12, 10), new THREE.MeshLambertMaterial({ color: f.color }));
  if (f.en === 'apple' || f.en === 'peach') m.scale.set(1, 0.92, 1);
  const leaf = new THREE.Mesh(S(0.045, 6, 4), new THREE.MeshLambertMaterial({ color: f.leaf }));
  leaf.scale.set(1.4, 0.35, 0.7); leaf.position.set(0.04, 0.1, 0);
  g.add(m); if (f.en !== 'coconut') g.add(leaf);
  return g;
}

// ───────────────────────── Tư thế ─────────────────────────
const KEYS = ['by', 'bx', 'bz', 'byaw', 'tx', 'hx', 'hy', 'hz', 'aLx', 'aLz', 'aRx', 'aRz', 'lLx', 'lLz', 'lRx', 'lRz', 'mouth', 'eye'];
const pose = () => Object.fromEntries(KEYS.map(k => [k, 0]));
const clamp01 = v => Math.max(0, Math.min(1, v));
const sm = t => t * t * (3 - 2 * t);
const bump = (t, a, b) => clamp01((t - a) / (b - a));       // 0→1 giữa a..b

/** Tư thế của từng hoạt động. t = giây kể từ lúc bắt đầu; x = trạng thái riêng */
const ACT_POSE = {
  jump(p, t) {
    if (t < 0.22) { const k = sm(t / 0.22); p.by = -0.1 * k; p.bx = 0.25 * k; p.aLx = p.aRx = 0.6 * k; p.lLx = p.lRx = 0; }
    else if (t < 0.78) {
      const k = (t - 0.22) / 0.56;
      p.by = Math.sin(k * Math.PI) * 0.85; p.bx = -0.1;
      p.aLx = p.aRx = -2.7; p.aLz = 0.4; p.aRz = -0.4;
      p.lLx = -0.6; p.lRx = 0.35; p.mouth = 0.8; p.eye = 1;
    } else { const k = 1 - sm(clamp01((t - 0.78) / 0.25)); p.by = -0.09 * k; p.bx = 0.2 * k; p.aLz = 0.5 * k; p.aRz = -0.5 * k; }
  },
  sit(p, t) {
    p.by = -0.31 - LEG_UP; p.lLx = p.lRx = -1.45; p.lLz = 0.12; p.lRz = -0.12; p.bx = -0.05;
    p.aLx = p.aRx = 0.45; p.aLz = 0.35; p.aRz = -0.35;
    p.hy = Math.sin(t * 0.6) * 0.5; p.hx = Math.sin(t * 0.9) * 0.05;
  },
  // cưỡi Pokémon (30/11): ngồi dạng chân, tay vịn phía trước, nhún nhẹ theo nhịp
  ride(p, t, c) {
    const bob = Math.sin(t * 9) * 0.03 * clamp01((c && c.speed || 0) / 1.5);
    const run = clamp01((c && c.speed || 0) / 2);
    // 02/12: ngồi trên lưng, 2 chân ôm sát 2 bên sườn (không dạng ra ngoài), người cúi về trước,
    // 2 tay duỗi XUỐNG chống lên lưng Pokémon phía trước (bám lưng, như cưỡi ngựa không yên)
    p.by = -0.31 - LEG_UP + bob; p.lLx = p.lRx = -0.85; p.lLz = 0.34; p.lRz = -0.34; p.bx = 0.32 + run * 0.15;
    p.aLx = p.aRx = -0.62 - run * 0.1; p.aLz = 0.3; p.aRz = -0.3; p.hx = -0.22 - run * 0.1;
  },
  // cõng (02/12): bám sau lưng Pokémon đứng thẳng — 2 tay vòng lên vai, 2 chân quặp quanh hông, người áp sát
  piggy(p, t, c) {
    const run = clamp01((c && c.speed || 0) / 2);
    p.by = -0.31 - LEG_UP; p.lLx = p.lRx = -1.15; p.lLz = 0.55; p.lRz = -0.55; p.bx = 0.14 + run * 0.06;
    p.aLx = p.aRx = -2.35; p.aLz = 0.42; p.aRz = -0.42; p.hx = -0.1;
  },
  fly(p, t) {
    // 02/12: ngồi giữa 2 cánh, cúi sát, 2 tay chống / bám lưng
    p.by = -0.31 - LEG_UP; p.lLx = p.lRx = -0.9; p.lLz = 0.34; p.lRz = -0.34; p.bx = 0.42;
    p.aLx = p.aRx = -0.7; p.aLz = 0.32; p.aRz = -0.32; p.hx = -0.32 + Math.sin(t * 1.3) * 0.04;
  },
  // bay rà (01/12): 2 tay giơ thẳng bám chân Pokémon phía trên, chân đung đưa
  hang(p, t) {
    p.aLx = p.aRx = -3.0; p.aLz = 0.18; p.aRz = -0.18; p.hx = -0.2;
    p.lLx = Math.sin(t * 2.4) * 0.3; p.lRx = Math.sin(t * 2.4 + 0.8) * 0.3; p.bx = Math.sin(t * 2.4) * 0.05;
  },
  // bị Pokémon kéo chạy theo (01/12 tối): 2 tay nắm dây duỗi ra trước, người ngả ra sau một chút (chân vẫn chạy)
  tow(p, t) {
    p.aLx = p.aRx = -1.45; p.aLz = -0.28; p.aRz = 0.28; p.bx = -0.12; p.hx = 0.05 + Math.sin(t * 6) * 0.02; p.mouth = 0.4;
  },
  // ôm Pokémon nhỏ trước ngực
  // ôm (01/12): 2 tay vòng ra trước ngực ôm lấy Pokémon, đầu cúi nhìn, đung đưa nhẹ
  hug(p, t) {
    p.aLx = p.aRx = -1.35; p.aLz = -0.75; p.aRz = 0.75; p.hx = 0.22 + Math.sin(t * 1.7) * 0.03;
  },
  lie(p, t) {
    p.by = 0.3; p.bx = -Math.PI / 2; p.aLz = 1.25; p.aRz = -1.25; p.aLx = p.aRx = 0.2; p.lLz = 0.12; p.lRz = -0.12;
    p.hy = Math.sin(t * 0.5) * 0.35; p.tx = Math.sin(t * 1.6) * 0.02;
  },
  sleep(p, t) {
    ACT_POSE.lie(p, t); p.hy = 0.35; p.eye = 1; p.aLx = p.aRx = -0.55; p.aLz = -0.45; p.aRz = 0.45;
    p.tx = Math.sin(t * 1.1) * 0.03;
  },
  wave(p, t) {
    const k = sm(bump(t, 0, 0.25)) * (1 - sm(bump(t, 1.9, 2.2)));
    p.aRz = -2.15 * k + Math.sin(t * 13) * 0.3 * k; p.aRx = -0.2 * k;
    p.hz = 0.12 * k; p.bz = 0.04 * k; p.mouth = 0.5 * k;
  },
  sing(p, t) {
    p.bz = Math.sin(t * 3) * 0.07; p.hz = Math.sin(t * 3 + 0.5) * 0.15; p.hx = -0.15;
    p.aRx = -1.9; p.aRz = 0.35;                                      // cầm micro trước miệng
    p.aLz = 1.1 + Math.sin(t * 3) * 0.4; p.aLx = -0.4;
    p.mouth = 0.5 + Math.abs(Math.sin(t * 7)) * 0.6; p.eye = Math.sin(t * 0.8) > 0.6 ? 1 : 0;
  },
  dance(p, t) {
    const s = Math.sin(t * 6.5), c = Math.cos(t * 3.25);
    p.by = Math.abs(s) * 0.11; p.byaw = c * 0.55; p.bz = s * 0.06;
    p.aLz = 1.5 + s * 1.0; p.aRz = -(1.5 - s * 1.0); p.aLx = p.aRx = -0.3;
    p.lLx = Math.max(0, s) * -0.5; p.lRx = Math.max(0, -s) * -0.5; p.hz = -s * 0.12; p.mouth = 0.6;
  },
  pick(p, t) {
    const up = sm(bump(t, 0, 0.45)) * (1 - sm(bump(t, 1.2, 1.7)));
    p.aRx = -2.75 * up - 1.1 * sm(bump(t, 1.2, 1.7)) * (1 - bump(t, 2.0, 2.3)); p.aRz = 0.1;
    p.aLx = -0.5 * up; p.by = 0.06 * up; p.hx = -0.35 * up; p.lLx = p.lRx = 0.1 * up;
  },
  eat(p, t) {
    const k = sm(bump(t, 0, 0.3)) * (1 - sm(bump(t, 2.3, 2.6)));
    p.aRx = -2.15 * k; p.aRz = 0.55 * k; p.hx = 0.1 * k;
    p.mouth = k * (0.3 + Math.abs(Math.sin(t * 9)) * 0.7); p.eye = t > 1.0 && t < 2.2 ? 1 : 0;
  },
  throw(p, t) {
    const a = sm(bump(t, 0, 0.3)), b = sm(bump(t, 0.3, 0.5)), c = 1 - sm(bump(t, 0.55, 0.9));
    p.aRx = (-2.9 * a + 3.4 * b) * c; p.aRz = -0.2; p.byaw = (0.35 * a - 0.6 * b) * c; p.bx = (-0.1 * a + 0.25 * b) * c;
    p.aLx = -0.8 * a * c; p.lLx = -0.3 * b * c;
  },
  swim() { /* tính trong update (theo tốc độ) */ },
};
// hoạt động chỉ điều khiển 1 phần cơ thể (chân vẫn đi được): ôm Pokémon
const PARTIAL = { hug: ['aLx', 'aLz', 'aRx', 'aRz', 'hx'], tow: ['aLx', 'aLz', 'aRx', 'aRz', 'hx', 'bx', 'mouth'] };
export const ACT_DUR = { jump: 1.05, wave: 2.25, pick: 2.3, eat: 2.6, throw: 0.95 };

// ───────────────────────── Lớp nhân vật ─────────────────────────
export class Chibi {
  /** opts = { lite:bool (máy bạn khác: vật liệu nhẹ, không bóng mờ), xray:bool, shadow:bool } */
  constructor(look, opts = {}) {
    this.opts = opts;
    this.group = new THREE.Group();            // đặt vị trí + hướng (rotation.y) từ bên ngoài
    this.scaler = new THREE.Group(); this.scaler.scale.setScalar(CHAR_K); this.group.add(this.scaler);
    this.group.userData.chibi = this;
    this.body = new THREE.Group(); this.scaler.add(this.body);
    this.mat = opts.lite ? LITE_MAT : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, transparent: !!opts.xray });
    this.t = 0; this.phase = 0; this.blinkT = 2; this.blink = 0;
    this.act = null; this.actT = 0; this.actW = 0; this.prevAct = null; this.prevW = 0;
    this.swim = 0; this.swimGoal = 0; this.speed = 0;
    this.cur = pose();
    this.held = null;
    this.setLook(look);
  }
  setLook(look) {
    this.look = cleanLook(look);
    const g = buildParts(this.look);
    if (!this.parts) {
      const mk = (geo, parent, x = 0, y = 0, z = 0) => {
        const pivot = new THREE.Group(); pivot.position.set(x, y, z); parent.add(pivot);
        const m = new THREE.Mesh(geo, this.mat); pivot.add(m);
        m.castShadow = this.opts.shadow !== false;
        if (this.opts.xray) { m.renderOrder = 15; const xr = new THREE.Mesh(geo, XRAY_MAT); xr.renderOrder = 14; pivot.add(xr); m.userData.xr = xr; }
        return { pivot, m };
      };
      // 01/12: dáng HUẤN LUYỆN VIÊN — chân dài hơn, đầu nhỏ lại một chút (bớt chibi), có ba lô
      const torso = mk(g.torso, this.body, 0, LEG_UP, 0);
      const head = mk(g.head, this.body, 0, 1.03 + LEG_UP, 0);
      head.pivot.scale.setScalar(HEAD_K);
      const face = mk(g.face, head.pivot, 0, 0.33 - 0.02, 0.305);
      const mouth = mk(g.mouth, head.pivot, 0, 0.33 - 0.15, 0.315);
      face.m.castShadow = mouth.m.castShadow = false;
      const aL = mk(g.arm, this.body, 0.255, 0.94 + LEG_UP, 0), aR = mk(g.arm, this.body, -0.255, 0.94 + LEG_UP, 0);
      const lL = mk(g.leg, this.body, 0.105, 0.5 + LEG_UP, 0), lR = mk(g.leg, this.body, -0.105, 0.5 + LEG_UP, 0);
      lL.pivot.scale.y = lR.pivot.scale.y = LEG_K;
      // ba lô (màu theo áo phụ)
      const bp = new THREE.Mesh(BAG_GEO, new THREE.MeshLambertMaterial({ color: (this.look.outfit && this.look.outfit.shirt2) || '#e0503a' }));
      bp.position.set(0, 0.8 + LEG_UP, -0.2); bp.castShadow = this.opts.shadow !== false; torso.pivot.add(bp); bp.position.y -= LEG_UP;
      this.backpack = bp;
      this.parts = { torso, head, face, mouth, aL, aR, lL, lR };
      this.hand = new THREE.Group(); this.hand.position.set(0, -0.4, 0.06); aR.pivot.add(this.hand);
    } else {
      const P_ = this.parts;
      const set = (p, geo) => { p.m.geometry = geo; if (p.m.userData.xr) p.m.userData.xr.geometry = geo; };
      set(P_.torso, g.torso); set(P_.head, g.head); set(P_.face, g.face); set(P_.mouth, g.mouth);
      set(P_.aL, g.arm); set(P_.aR, g.arm); set(P_.lL, g.leg); set(P_.lR, g.leg);
    }
  }
  /** Cầm đồ trong tay phải: null | { fruit } | { ball } */
  hold(item) {
    if (this.held) { this.hand.remove(this.held); this.held = null; }
    if (!item) return;
    if (item.fruit) this.held = fruitMesh(item.fruit);
    else if (item.mesh) this.held = item.mesh;
    if (this.held) this.hand.add(this.held);
  }
  /** Bắt đầu hoạt động (null = thôi). Trả về số giây (hoạt động 1 lần) hoặc 0 (lặp mãi) */
  play(act) {
    if (act === this.act) { this.actT = act && ACT_DUR[act] ? 0 : this.actT; return ACT_DUR[act] || 0; }
    if (this.act) { this.prevAct = this.act; this.prevT = this.actT; this.prevW = this.actW; }
    this.act = act; this.actT = 0; this.actW = 0;
    return act ? (ACT_DUR[act] || 0) : 0;
  }
  stop() { if (this.act) this.play(null); }
  get busy() { return !!this.act; }
  setOpacity(o) { if (!this.opts.lite) { this.mat.opacity = o; this.mat.transparent = o < 1 || !!this.opts.xray; } }
  /** 02/12: nhìn ngang lúc cưỡi / cõng → ẩn tay + chân phía xa camera (bị thân Pokémon che). side: 'L' | 'R' | null */
  hideFar(side) {
    if (!this.parts || this._far === side) return;
    this._far = side;
    const P = this.parts;
    P.aL.pivot.visible = P.lL.pivot.visible = side !== 'L';
    P.aR.pivot.visible = P.lR.pivot.visible = side !== 'R';
  }
  setXray(on) { if (!this.parts) return; Object.values(this.parts).forEach(p => { if (p.m.userData.xr) p.m.userData.xr.visible = on; }); }

  /** speed: m/s đang di chuyển; swimming: đang ở dưới nước */
  update(dt, speed, swimming = false) {
    this.t += dt;
    this.speed += (speed - this.speed) * Math.min(1, dt * 10);
    this.swimGoal = swimming ? 1 : 0;
    this.swim += (this.swimGoal - this.swim) * Math.min(1, dt * 4);
    const v = this.speed, p = pose();

    // ── đi / chạy / đứng thở ──
    const mv = clamp01(v / 1.2), run = clamp01((v - 3.6) / 1.6);
    this.phase += dt * (3 + v * 2.1);
    const s = Math.sin(this.phase);
    const amp = (0.55 + 0.4 * run) * mv;
    p.lLx = s * amp; p.lRx = -s * amp;
    p.aLx = -s * amp * (0.85 + run * 0.3); p.aRx = s * amp * (0.85 + run * 0.3);
    p.aLz = 0.1 + run * 0.15; p.aRz = -0.1 - run * 0.15;
    p.by = Math.abs(Math.cos(this.phase)) * (0.035 + 0.05 * run) * mv;
    p.bx = (0.06 + 0.16 * run) * mv;
    p.byaw = s * 0.08 * mv;
    const idle = 1 - mv;
    p.tx = Math.sin(this.t * 2.2) * 0.012 * idle;
    p.aLz += Math.sin(this.t * 1.1) * 0.04 * idle; p.aRz -= Math.sin(this.t * 1.1 + 0.4) * 0.04 * idle;
    p.hy = Math.sin(this.t * 0.37) * 0.25 * idle * (Math.sin(this.t * 0.13) > 0.4 ? 1 : 0);
    p.hx = -0.04 * idle;

    // ── bơi ──
    if (this.swim > 0.01) {
      const sw = pose(), mvS = clamp01(v / 0.8);
      const st = this.t * (2.2 + v * 1.4);
      // bơi sải (đang đi) ↔ đạp nước (đứng yên)
      sw.bx = 1.25 * mvS; sw.by = -1.12 + 0.72 * mvS + Math.sin(this.t * 2) * 0.04;
      sw.aLx = (-1.7 + Math.sin(st) * 1.5) * mvS; sw.aRx = (-1.7 - Math.sin(st) * 1.5) * mvS;
      sw.aLz = 0.9 * (1 - mvS) + Math.sin(this.t * 3) * 0.3 * (1 - mvS); sw.aRz = -sw.aLz;
      sw.lLx = Math.sin(this.t * 13) * 0.35; sw.lRx = -sw.lLx;
      sw.hx = -0.75 * mvS;
      for (const k of KEYS) p[k] += (sw[k] - p[k]) * this.swim;
    }

    // ── hoạt động: hoà trộn vào ──
    const blendAct = (name, t, w) => {
      if (!name || w <= 0.001 || !ACT_POSE[name]) return;
      const a = pose();
      // giữ phần chạy/đi của chân/tay khi hoạt động là 1 lần (nhảy khi đang chạy vẫn đẹp)
      ACT_POSE[name](a, t, this);
      for (const k of (PARTIAL[name] || KEYS)) p[k] += (a[k] - p[k]) * w;
    };
    if (this.prevAct && this.prevW > 0) { this.prevT += dt; this.prevW = Math.max(0, this.prevW - dt * 5); blendAct(this.prevAct, this.prevT, this.prevW); if (this.prevW <= 0) this.prevAct = null; }
    if (this.act) {
      this.actT += dt;
      const dur = ACT_DUR[this.act];
      this.actW = Math.min(1, this.actW + dt * 5);
      blendAct(this.act, this.actT, this.actW);
      if (dur && this.actT >= dur) { this.prevAct = null; this.act = null; this.actW = 0; }
    }

    // ── chớp mắt ──
    this.blinkT -= dt;
    if (this.blinkT <= 0) { this.blink = 0.14; this.blinkT = 2 + Math.random() * 3.5; }
    if (this.blink > 0) this.blink -= dt;
    const eyeClosed = Math.max(p.eye, this.blink > 0 ? 1 : 0);

    if (this.gearUpdate) this.gearUpdate(dt, this.speed);
    // ── áp vào khớp (mượt) ──
    const c = this.cur, k = Math.min(1, dt * 14);
    for (const key of KEYS) c[key] += (p[key] - c[key]) * k;
    const P_ = this.parts;
    this.body.position.y = c.by;
    this.body.rotation.set(c.bx, c.byaw, c.bz, 'YXZ');
    P_.torso.pivot.scale.set(1, 1 + c.tx, 1);
    P_.head.pivot.rotation.set(c.hx, c.hy, c.hz, 'YXZ');
    P_.aL.pivot.rotation.set(c.aLx, 0, c.aLz, 'XZY'); P_.aR.pivot.rotation.set(c.aRx, 0, c.aRz, 'XZY');
    P_.lL.pivot.rotation.set(c.lLx, 0, c.lLz); P_.lR.pivot.rotation.set(c.lRx, 0, c.lRz);
    P_.face.pivot.scale.y = eyeClosed > 0.5 ? 0.12 : 1;
    P_.mouth.pivot.scale.set(1 + c.mouth * 0.2, 0.55 + c.mouth * 1.6, 1);
  }
  /** Toạ độ thế giới của bàn tay phải */
  handWorld(out = new THREE.Vector3()) { this.group.updateMatrixWorld(true); return this.hand.getWorldPosition(out); }
  dispose() { if (this.group.parent) this.group.parent.remove(this.group); if (!this.opts.lite) this.mat.dispose(); }
}

// ───────────────────────── Hạt bay lên (nốt nhạc, Zzz, tim, nước bắn) ─────────────────────────
const EMO_TEX = new Map();
function emoTex(ch, color) {
  const k = ch + color;
  if (EMO_TEX.has(k)) return EMO_TEX.get(k);
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  g.font = '900 46px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.35)'; g.strokeText(ch, 32, 34);
  g.fillStyle = color; g.fillText(ch, 32, 34);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  EMO_TEX.set(k, t);
  return t;
}
const EMO = { note: [['♪', '#ffe066'], ['♫', '#9ad8ff'], ['♪', '#ff9ad2']], zzz: [['Z', '#cfe3ff']], heart: [['♥', '#ff5c8a']], splash: [['•', '#d6f3ff']], star: [['★', '#ffe066']], alert: [['!', '#ff4a3a']] };
const live = [];
/** Thả 1 hạt tại pos (Vector3 thế giới) */
export function emote(scene, pos, kind = 'note', size = 0.38) {
  const list = EMO[kind] || EMO.note, [ch, col] = list[(Math.random() * list.length) | 0];
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: emoTex(ch, col), transparent: true, depthWrite: false }));
  s.renderOrder = 25; s.scale.setScalar(size); s.position.copy(pos);
  scene.add(s);
  const vx = (Math.random() - 0.5) * (kind === 'splash' ? 1.6 : 0.5), vz = (Math.random() - 0.5) * (kind === 'splash' ? 1.6 : 0.5);
  live.push({ s, t: 0, life: kind === 'zzz' ? 2.2 : kind === 'splash' ? 0.7 : 1.6, vx, vz, vy: kind === 'splash' ? 2.2 : 0.55, g: kind === 'splash' ? 6 : 0, size, kind });
}
export function updateEmotes(dt) {
  for (let i = live.length - 1; i >= 0; i--) {
    const e = live[i]; e.t += dt;
    e.vy -= e.g * dt;
    e.s.position.x += (e.vx + (e.kind === 'note' ? Math.sin(e.t * 5) * 0.3 : 0)) * dt;
    e.s.position.y += e.vy * dt; e.s.position.z += e.vz * dt;
    const k = e.t / e.life;
    e.s.material.opacity = k < 0.15 ? k / 0.15 : 1 - Math.max(0, (k - 0.6) / 0.4);
    if (e.kind === 'zzz') e.s.scale.setScalar(e.size * (0.6 + k * 0.8));
    if (e.t >= e.life) { e.s.parent && e.s.parent.remove(e.s); e.s.material.dispose(); live.splice(i, 1); }
  }
}
