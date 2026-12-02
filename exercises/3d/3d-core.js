/**
 * 3d-core.js — Lõi 3D dùng chung: renderer, scene, camera kiểu MU (nhìn chéo, bám nhân vật),
 * rung camera, dời tâm khung hình (để chừa chỗ cho khung quiz), chiếu toạ độ 3D → màn hình,
 * và vòng lặp khung hình.
 */
import * as THREE from 'three';
export { THREE };

const listeners = [];
export const Core = {
  THREE,
  renderer: null, scene: null, camera: null, canvas: null,
  quality: 'high',
  W: 1, H: 1,
  CAM: {
    target: new THREE.Vector3(),
    focus: new THREE.Vector3(),         // điểm camera muốn tới (lerp)
    yaw: Math.PI / 4, yawGoal: Math.PI / 4,
    pitch: THREE.MathUtils.degToRad(52), pitchGoal: THREE.MathUtils.degToRad(52),
    dist: 22, distGoal: 22,
    lookY: 0, lookYGoal: 0,             // nhìn cao hơn mặt đất (góc thấp: nhìn ngang tầm Pokémon)
    NORMAL: 22, HIGH: 36, BATTLE: 13,
    followK: 5,
    // Góc người chơi tự chỉnh (bàn điều khiển camera 3d-campad.js), cộng THÊM lên góc của game:
    // yaw: xoay thêm (rad) · pitch: nâng/hạ thêm (rad) · zoom: nhân khoảng cách
    user: { yaw: 0, pitch: 0, zoom: 1 },
    _u: { yaw: 0, pitch: 0, zoom: 1 },    // bản làm mượt
    viewYaw: Math.PI / 4,                 // hướng nhìn thật (đã cộng phần tự chỉnh)
    maxDist: 60,                          // giới hạn xa theo mức đồ hoạ
  },
  groundH: null,                          // hàm độ cao mặt đất (x,z) → camera không chui xuống đất
  // Vùng màn hình (px CSS) mà tâm cảnh nên rơi vào — mặc định cả màn hình
  focusRect: null,
  _viewOff: { x: 0, y: 0 },
  _shake: { t: 0, dur: 0, amp: 0 },
  time: 0,
  onTick(fn) { listeners.push(fn); return () => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; },
};

export function initCore(canvas) {
  Core.canvas = canvas;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  Core.renderer = renderer;

  const scene = new THREE.Scene();
  Core.scene = scene;

  const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 220);
  Core.camera = camera;

  Core.hemi = new THREE.HemisphereLight('#ffffff', '#5a8a3a', 1.6);
  scene.add(Core.hemi);
  const sun = new THREE.DirectionalLight('#fff4dd', 1.6);
  sun.position.set(10, 20, 6);
  scene.add(sun);
  Core.sun = sun;

  applyPixelRatio();
  resize();
  // Safari iOS: thanh địa chỉ co/giãn làm đổi chiều cao → theo dõi cả visualViewport
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 250));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);

  const clock = new THREE.Clock();
  const loop = () => {
    // hết giờ chơi (3d-playtime.js) → dừng cập nhật + vẽ
    if (window.__t3dFrozen) { clock.getDelta(); requestAnimationFrame(loop); return; }
    const dt = Math.min(clock.getDelta(), 0.2);   // máy yếu (5–10 hình/giây) vẫn đi đúng tốc độ
    Core.time += dt;
    // mỗi phần cập nhật chạy riêng: 1 chỗ lỗi không được làm đứng cả game (hiệu ứng, di chuyển…)
    for (let i = 0; i < listeners.length; i++) {
      try { listeners[i](dt); }
      catch (e) { if (!listeners[i]._warned) { listeners[i]._warned = true; console.error('[3D] lỗi trong vòng cập nhật:', e); } }
    }
    updateCamera(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  return Core;
}

export function setQuality(q, maxPR) {
  Core.quality = q;
  Core.maxPR = maxPR;
  applyPixelRatio();
}
function applyPixelRatio() {
  const dpr = window.devicePixelRatio || 1;
  const cap = Core.maxPR ?? (Core.quality === 'high' || Core.quality === 'ultra' ? 2 : Core.quality === 'mid' ? 1.5 : Core.quality === 'xlow' ? 0.75 : 1);
  Core.renderer.setPixelRatio(Math.min(dpr, cap));
}

export function resize() {
  const w = window.visualViewport ? Math.round(window.visualViewport.width) : window.innerWidth;
  const h = window.visualViewport ? Math.round(window.visualViewport.height) : window.innerHeight;
  Core.W = w; Core.H = h;
  Core.renderer.setSize(w, h, false);
  Core.canvas.style.width = w + 'px';
  Core.canvas.style.height = h + 'px';
  Core.camera.aspect = w / h;
  Core.camera.updateProjectionMatrix();
  document.documentElement.style.setProperty('--vh', h + 'px');
  window.dispatchEvent(new CustomEvent('t3d-resize', { detail: { w, h, portrait: h >= w } }));
}
export const isPortrait = () => Core.H >= Core.W;

/** Đặt vùng màn hình (px CSS) chứa tâm cảnh, null = cả màn hình. */
export function setFocusRect(rect) { Core.focusRect = rect; }

/** Các góc nhìn trên bản đồ: chéo (kiểu MU), cao (nhìn xa), thấp (ngang tầm, như game 3D) */
export const VIEW_MODES = {
  iso:  { pitch: 52, dist: 22, lookY: 0,   label: 'Góc chéo' },
  high: { pitch: 62, dist: 36, lookY: 0,   label: 'Góc cao' },
  low:  { pitch: 16, dist: 10, lookY: 1.1, label: 'Góc thấp' },
};
export function applyViewMode(mode) {
  const m = VIEW_MODES[mode] || VIEW_MODES.iso;
  const C = Core.CAM;
  C.pitchGoal = THREE.MathUtils.degToRad(m.pitch);
  C.distGoal = m.dist;
  C.lookYGoal = m.lookY;
  C.NORMAL = m.dist;
}

/** Rung camera */
export function shake(amp = 0.25, dur = 0.3) {
  const s = Core._shake;
  if (amp >= s.amp * (1 - s.t / Math.max(s.dur, 0.001))) { s.amp = amp; s.dur = dur; s.t = 0; }
}

/** Vector đi ra xa camera / sang phải màn hình, trên mặt đất */
export function camGroundAxes() {
  const y = Core.CAM.viewYaw;
  return {
    fwd: new THREE.Vector3(-Math.sin(y), 0, -Math.cos(y)),
    right: new THREE.Vector3(Math.cos(y), 0, -Math.sin(y)),
  };
}

const _p = new THREE.Vector3();
/** Toạ độ 3D → px CSS trên màn hình (đã tính dời tâm) */
export function worldToScreen(v) {
  _p.copy(v).project(Core.camera);
  return { x: (_p.x + 1) / 2 * Core.W, y: (1 - _p.y) / 2 * Core.H, behind: _p.z > 1 };
}

function updateCamera(dt) {
  const C = Core.CAM;
  const k = 1 - Math.exp(-dt * 4);
  C.target.lerp(C.focus, 1 - Math.exp(-dt * C.followK));
  let dy = C.yawGoal - C.yaw;
  dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  C.yaw += dy * k;
  C.pitch += (C.pitchGoal - C.pitch) * k;
  C.dist += (C.distGoal - C.dist) * k;
  C.lookY += (C.lookYGoal - C.lookY) * k;
  // phần tự chỉnh của người chơi (mượt)
  const U = C.user, u = C._u, ku = 1 - Math.exp(-dt * 10);
  u.yaw += (U.yaw - u.yaw) * ku; u.pitch += (U.pitch - u.pitch) * ku; u.zoom += (U.zoom - u.zoom) * ku;
  const yaw = C.yaw + u.yaw;
  C.viewYaw = yaw;
  const pitch = THREE.MathUtils.clamp(C.pitch + u.pitch, THREE.MathUtils.degToRad(6), THREE.MathUtils.degToRad(80));
  // hạ thấp góc thì nhìn ngang ngực nhân vật (như game 3D thật), không chúi xuống đất
  const lowK = u.pitch < 0 ? THREE.MathUtils.clamp((THREE.MathUtils.degToRad(24) - pitch) / THREE.MathUtils.degToRad(16), 0, 1) : 0;
  const lookY = Math.max(C.lookY, 1.0 * lowK);

  const s = Core._shake;
  let sx = 0, sy = 0;
  if (s.t < s.dur) {
    s.t += dt;
    const a = s.amp * (1 - s.t / s.dur);
    sx = (Math.random() * 2 - 1) * a; sy = (Math.random() * 2 - 1) * a;
  }
  // Màn dọc: góc nhìn ngang hẹp → lùi camera ra xa hơn (chỉ ở chế độ bản đồ)
  const aspect = Core.W / Core.H;
  const af = (!Core.focusRect && aspect < 1) ? Math.pow(Math.min(2.2, 1 / aspect), 0.75) : 1;
  Core.aspectFactor = af;
  const dist = THREE.MathUtils.clamp(C.dist * u.zoom, 4, Math.max(C.dist, C.maxDist)) * af;
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cam = Core.camera;
  cam.position.set(
    C.target.x + Math.sin(yaw) * cp * dist + sx,
    C.target.y + lookY + sp * dist + sy,
    C.target.z + Math.cos(yaw) * cp * dist
  );
  // không cho camera chui xuống đất / vào trong đồi
  if (Core.groundH) { const gy = Core.groundH(cam.position.x, cam.position.z) + 0.8; if (cam.position.y < gy) cam.position.y = gy; }
  cam.lookAt(C.target.x + sx * 0.5, C.target.y + lookY, C.target.z);

  // Dời tâm khung hình về focusRect (VD: nửa trên khi quiz chiếm nửa dưới)
  const W = Core.W, H = Core.H;
  let gx = 0, gy = 0;
  if (Core.focusRect) {
    const r = Core.focusRect;
    gx = W / 2 - (r.x + r.w / 2);
    gy = H / 2 - (r.y + r.h / 2);
  }
  const o = Core._viewOff;
  o.x += (gx - o.x) * k; o.y += (gy - o.y) * k;
  if (Math.abs(o.x) < 0.5 && Math.abs(o.y) < 0.5 && !Core.focusRect) {
    if (cam.view && cam.view.enabled) cam.clearViewOffset();
  } else {
    cam.setViewOffset(W, H, o.x, o.y, W, H);
  }
}
