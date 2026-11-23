/**
 * 3d-weather.js — Thời tiết + bầu trời cho từng bản đồ.
 *  - Mỗi bản đồ có bảng thời tiết riêng (tỉ lệ). Thời tiết được chọn theo GIỜ và theo LỚP
 *    (hash "lớp|ngày|giờ") → cùng một giờ mỗi bản đồ một kiểu, sang giờ sau lại đổi.
 *  - Bầu trời là vòm chuyển màu + mặt trời/trăng + sao + mây khối + cực quang.
 *  - Hạt thời tiết đi theo camera: mưa, tuyết, bão tuyết, bụi, cánh hoa, đom đóm.
 *  - Sấm chớp cho trời giông.
 */
import { THREE, Core } from './3d-core.js';

// ───────────────────────── Bộ thời tiết ─────────────────────────
export const PRESETS = {
  sunny:    { name: 'Nắng đẹp',      icon: 'sun',   top: '#5aa8f5', hor: '#cdeaff', fog: '#cfe6f5', near: 45, far: 95, hemi: 1.7, hemiSky: '#ffffff', sun: 1.8, sunCol: '#fff1d6', sunEl: 55, clouds: 7, disc: 'sun' },
  heat:     { name: 'Nắng gắt',      icon: 'sun',   top: '#4f9be8', hor: '#ffe7b8', fog: '#f3dcb0', near: 40, far: 90, hemi: 1.75, hemiSky: '#fff3d6', sun: 2.1, sunCol: '#ffe2a8', sunEl: 65, clouds: 2, disc: 'sun' },
  cloudy:   { name: 'Nhiều mây',     icon: 'cloud', top: '#8ea4ba', hor: '#d8e0e8', fog: '#d4dce4', near: 38, far: 85, hemi: 1.75, hemiSky: '#eef3f8', sun: 0.9, sunCol: '#f2f2f2', sunEl: 50, clouds: 16 },
  rain:     { name: 'Mưa',           icon: 'rain',  top: '#56687c', hor: '#9aa9b8', fog: '#94a3b2', near: 26, far: 66, hemi: 1.6, hemiSky: '#c9d4df', sun: 0.45, sunCol: '#dfe6ee', sunEl: 50, clouds: 18, cloudCol: '#8d98a4', particles: 'rain', amount: 1300 },
  storm:    { name: 'Giông bão',     icon: 'storm', top: '#2c3644', hor: '#5d6874', fog: '#55606c', near: 20, far: 55, hemi: 1.29, hemiSky: '#9aa6b2', sun: 0.3, sunCol: '#cfd8e2', sunEl: 50, clouds: 22, cloudCol: '#5f6872', particles: 'rain', amount: 2200, wind: 3, lightning: true },
  sunset:   { name: 'Hoàng hôn',     icon: 'sunset', top: '#3b4c8c', hor: '#ffb07a', fog: '#f2a77c', near: 40, far: 90, hemi: 1.66, hemiSky: '#ffd8b8', sun: 1.5, sunCol: '#ff9a5a', sunEl: 12, clouds: 8, cloudCol: '#ffc8a8', disc: 'sun', lamps: true },
  night:    { name: 'Đêm trăng',     icon: 'moon',  top: '#08112a', hor: '#243760', fog: '#1d2b4b', near: 26, far: 70, hemi: 0.85, hemiSky: '#8fa6d8', sun: 0.35, sunCol: '#b8c8ff', sunEl: 40, clouds: 4, cloudCol: '#3a4a70', disc: 'moon', stars: true, particles: 'fireflies', amount: 160, lamps: true },
  mist:     { name: 'Sương mù',      icon: 'mist',  top: '#b9c8d2', hor: '#e9eef0', fog: '#e4eaec', near: 10, far: 42, hemi: 1.75, hemiSky: '#ffffff', sun: 0.8, sunCol: '#ffffff', sunEl: 30, clouds: 6 },
  snow:     { name: 'Tuyết rơi',     icon: 'snow',  top: '#9db7d1', hor: '#e8f1f8', fog: '#e2ebf3', near: 30, far: 72, hemi: 1.8, hemiSky: '#ffffff', sun: 0.8, sunCol: '#f0f6ff', sunEl: 35, clouds: 14, cloudCol: '#e6edf4', particles: 'snow', amount: 1500 },
  clearCold:{ name: 'Trời quang lạnh', icon: 'sun', top: '#3f8ee8', hor: '#dff1ff', fog: '#e6f3ff', near: 45, far: 100, hemi: 1.75, hemiSky: '#ffffff', sun: 1.7, sunCol: '#f4f9ff', sunEl: 30, clouds: 4, disc: 'sun' },
  blizzard: { name: 'Bão tuyết',     icon: 'snow',  top: '#8a9db0', hor: '#dbe4ec', fog: '#d6dfe8', near: 10, far: 38, hemi: 1.79, hemiSky: '#ffffff', sun: 0.5, sunCol: '#eef3f8', sunEl: 35, clouds: 20, cloudCol: '#c6d0da', particles: 'snow', amount: 2800, wind: 7 },
  aurora:   { name: 'Cực quang',     icon: 'moon',  top: '#06122b', hor: '#173a52', fog: '#173048', near: 30, far: 80, hemi: 0.97, hemiSky: '#8fd8ff', sun: 0.35, sunCol: '#b8f0ff', sunEl: 40, clouds: 0, disc: 'moon', stars: true, aurora: true, particles: 'snow', amount: 500, lamps: true },
  dust:     { name: 'Bão cát',       icon: 'wind',  top: '#c08a52', hor: '#e8bf88', fog: '#d9a873', near: 12, far: 46, hemi: 1.79, hemiSky: '#ffe2bd', sun: 1.0, sunCol: '#ffd09a', sunEl: 40, clouds: 0, particles: 'dust', amount: 1800, wind: 8 },
  petals:   { name: 'Mưa hoa',       icon: 'flower', top: '#6fb0f0', hor: '#ffe3ef', fog: '#fbe1ec', near: 40, far: 90, hemi: 1.75, hemiSky: '#fff4fa', sun: 1.6, sunCol: '#fff0f5', sunEl: 50, clouds: 6, disc: 'sun', particles: 'petals', amount: 700, wind: 1.6 },
};

/** Bảng thời tiết theo lớp (trọng số) */
export const WEATHER_TABLE = {
  '2': { sunny: 35, cloudy: 18, rain: 20, sunset: 15, night: 12 },
  '3': { sunny: 38, sunset: 20, rain: 14, storm: 12, night: 16 },
  '4': { snow: 34, clearCold: 24, blizzard: 16, aurora: 16, mist: 10 },
  '5': { heat: 34, dust: 24, sunset: 20, storm: 10, night: 12 },
  '6': { petals: 34, sunny: 14, rain: 18, night: 22, mist: 12 },
};

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967295;
}
/** Thời tiết của 1 lớp trong giờ hiện tại (có thể ép qua ?thoitiet=rain để thử) */
export function pickWeather(classNum, date = new Date()) {
  const force = new URLSearchParams(location.search).get('thoitiet');
  if (force && PRESETS[force]) return force;
  const table = WEATHER_TABLE[classNum] || WEATHER_TABLE['2'];
  const key = `${classNum}|${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}|${date.getHours()}`;
  const r = hash(key) * Object.values(table).reduce((a, b) => a + b, 0);
  let acc = 0;
  for (const [k, w] of Object.entries(table)) { acc += w; if (r <= acc) return k; }
  return Object.keys(table)[0];
}
export const minutesToNextHour = () => 60 - new Date().getMinutes();

// ───────────────────────── Bầu trời ─────────────────────────
let sky = null, discSprite = null, stars = null, clouds = null, auroraGrp = null;
function softTex(size = 64, inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, inner); gr.addColorStop(0.35, inner.replace(/[\d.]+\)$/, '0.6)')); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(cv);
}

function buildSky() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, bot: { value: new THREE.Color() } },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 bot; varying vec3 vP;
      void main(){ float h = vP.y; vec3 c = h > 0.0 ? mix(hor, top, pow(min(1.0, h * 1.6), 0.7)) : mix(hor, bot, min(1.0, -h * 4.0)); gl_FragColor = vec4(c, 1.0); }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  sky = new THREE.Mesh(new THREE.SphereGeometry(190, 32, 16), mat);
  sky.renderOrder = -10;
  Core.scene.add(sky);

  discSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex(128), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  discSprite.renderOrder = -9;
  Core.scene.add(discSprite);

  // sao
  const N = 500, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const u = Math.random() * Math.PI * 2, v = Math.random() * 0.9 + 0.08;
    const r = 180;
    pos[i * 3] = Math.cos(u) * Math.sqrt(1 - v * v) * r; pos[i * 3 + 1] = v * r; pos[i * 3 + 2] = Math.sin(u) * Math.sqrt(1 - v * v) * r;
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.9, fog: false, depthWrite: false }));
  stars.renderOrder = -9;
  Core.scene.add(stars);

  // mây khối low-poly
  clouds = new THREE.Group();
  const cm = new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true, transparent: true, opacity: 0.95 });
  for (let i = 0; i < 24; i++) {
    const c = new THREE.Group();
    const n = 3 + (Math.random() * 3 | 0);
    for (let k = 0; k < n; k++) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(2 + Math.random() * 2.2, 0), cm);
      m.position.set(k * 2.6 - n * 1.3, Math.random() * 1.2, Math.random() * 2 - 1);
      m.scale.y = 0.6;
      c.add(m);
    }
    c.userData.speed = 0.4 + Math.random() * 0.8;
    c.position.set(Math.random() * 160 - 80, 22 + Math.random() * 8, Math.random() * 160 - 80);
    clouds.add(c);
  }
  clouds.userData.mat = cm;
  Core.scene.add(clouds);

  // cực quang: vài dải phát sáng uốn lượn
  auroraGrp = new THREE.Group();
  const auroraTex = (() => {
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128;
    const g = cv.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, 'rgba(120,80,255,0)'); gr.addColorStop(0.35, 'rgba(90,255,190,0.55)'); gr.addColorStop(0.8, 'rgba(60,220,160,0.25)'); gr.addColorStop(1, 'rgba(60,220,160,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 128);
    return new THREE.CanvasTexture(cv);
  })();
  for (let i = 0; i < 3; i++) {
    const geo = new THREE.PlaneGeometry(160, 26, 40, 1);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: auroraTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    m.position.set(0, 55 + i * 6, -90 + i * 12);
    m.rotation.x = -0.25;
    m.userData.base = Float32Array.from(geo.attributes.position.array);
    m.userData.phase = i * 1.7;
    auroraGrp.add(m);
  }
  Core.scene.add(auroraGrp);
}

// ───────────────────────── Hạt thời tiết ─────────────────────────
const BOX = { w: 60, h: 24 };
let rain = null, flakes = null, flakeData = null, flakeKind = null;

function buildRain(n) {
  const pos = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) {
    const x = Math.random() * BOX.w - BOX.w / 2, y = Math.random() * BOX.h, z = Math.random() * BOX.w - BOX.w / 2;
    pos.set([x, y, z, x, y - 0.7, z], i * 6);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#d8e8ff', transparent: true, opacity: 0.55, depthWrite: false }));
  l.frustumCulled = false; l.userData.n = n;
  return l;
}

function buildFlakes(kind, n) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), alpha = new Float32Array(n);
  const data = new Float32Array(n * 4);   // pha, tốc độ, ngẫu nhiên, ngẫu nhiên
  const palette = {
    snow: ['#ffffff', '#eef6ff'], dust: ['#e2b27a', '#c99258', '#f0cfa0'],
    petals: ['#ffb7d2', '#ff9cc4', '#ffd6e6', '#ffffff'], fireflies: ['#d8ff7a', '#fff38a', '#9dff9a'],
  }[kind].map(c => new THREE.Color(c));
  for (let i = 0; i < n; i++) {
    pos[i * 3] = Math.random() * BOX.w - BOX.w / 2; pos[i * 3 + 1] = Math.random() * BOX.h; pos[i * 3 + 2] = Math.random() * BOX.w - BOX.w / 2;
    if (kind === 'fireflies') pos[i * 3 + 1] = 0.3 + Math.random() * 3;
    const c = palette[(Math.random() * palette.length) | 0];
    col.set([c.r, c.g, c.b], i * 3);
    size[i] = kind === 'snow' ? 0.12 + Math.random() * 0.14 : kind === 'dust' ? 0.08 + Math.random() * 0.12 : kind === 'petals' ? 0.16 + Math.random() * 0.12 : 0.16 + Math.random() * 0.1;
    alpha[i] = 1;
    data.set([Math.random() * 6.28, 0.6 + Math.random() * 0.8, Math.random(), Math.random()], i * 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  g.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1));
  const glowy = kind === 'fireflies';
  const mat = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 300 }, uPetal: { value: kind === 'petals' ? 1 : 0 } },
    vertexShader: `attribute float size; attribute float alpha; attribute vec3 color; varying vec3 vC; varying float vA; uniform float uScale;
      void main(){ vC = color; vA = alpha; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vC; varying float vA; uniform float uPetal;
      void main(){ vec2 p = gl_PointCoord - 0.5; if (uPetal > 0.5) p.x *= 1.8; float d = length(p); float a = smoothstep(0.5, 0.15, d);
        gl_FragColor = vec4(vC, a * vA); }`,
    transparent: true, depthWrite: false, blending: glowy ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  return { pts, data };
}

// ───────────────────────── Áp dụng / cập nhật ─────────────────────────
export const Weather = {
  key: null, preset: null, world: null, _flashT: 0, _nextBolt: 6, onThunder: null,

  apply(key, world) {
    if (!sky) { buildSky(); Core.onTick(dt => this.update(dt)); }
    const P = PRESETS[key] || PRESETS.sunny;
    this.key = key; this.preset = P; this.world = world;
    const sc = Core.scene;
    sky.material.uniforms.top.value.set(P.top);
    sky.material.uniforms.hor.value.set(P.hor);
    sky.material.uniforms.bot.value.set(P.fog);
    sc.background = new THREE.Color(P.hor);
    sc.fog = new THREE.Fog(P.fog, P.near, P.far);
    Core.hemi.intensity = P.hemi; Core.hemi.color.set(P.hemiSky);
    Core.renderer.toneMappingExposure = 1;
    Core.hemi.groundColor.set(world?.biome?.hemiGround || '#5a7a3a');
    Core.sun.intensity = P.sun; Core.sun.color.set(P.sunCol);
    const el = THREE.MathUtils.degToRad(P.sunEl), az = 0.7;
    this.sunDir = new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)).normalize();
    Core.sun.position.copy(this.sunDir).multiplyScalar(30);
    // đĩa mặt trời / trăng
    discSprite.visible = !!P.disc;
    if (P.disc === 'sun') { discSprite.material.color.set(P.sunCol); discSprite.scale.setScalar(P.sunEl < 20 ? 46 : 30); }
    if (P.disc === 'moon') { discSprite.material.color.set('#dfe8ff'); discSprite.scale.setScalar(16); }
    stars.visible = !!P.stars;
    auroraGrp.visible = !!P.aurora;
    // mây
    const nC = P.clouds || 0;
    clouds.children.forEach((c, i) => { c.visible = i < nC; });
    clouds.userData.mat.color.set(P.cloudCol || '#ffffff');
    // hạt
    if (rain) { sc.remove(rain); rain.geometry.dispose(); rain = null; }
    if (flakes) { sc.remove(flakes); flakes.geometry.dispose(); flakes = null; }
    const amt = Math.round((P.amount || 0) * (Core.weatherK ?? (Core.quality === 'high' ? 1 : 0.5)));
    if (P.particles === 'rain') { rain = buildRain(amt); sc.add(rain); }
    else if (P.particles) { const f = buildFlakes(P.particles, amt); flakes = f.pts; flakeData = f.data; flakeKind = P.particles; sc.add(flakes); }
    world?.setNight?.(!!P.lamps);
    this._nextBolt = 3 + Math.random() * 5;
  },

  update(dt) {
    const P = this.preset; if (!P) return;
    const cam = Core.camera.position;
    sky.position.copy(cam);
    stars.position.copy(cam);
    if (discSprite.visible) discSprite.position.copy(cam).addScaledVector(this.sunDir, 170);
    // mây trôi
    clouds.children.forEach(c => {
      if (!c.visible) return;
      c.position.x += c.userData.speed * dt * (1 + (P.wind || 0) * 0.3);
      if (c.position.x - Core.CAM.target.x > 90) c.position.x -= 180;
      if (c.position.x - Core.CAM.target.x < -90) c.position.x += 180;
      if (Math.abs(c.position.z - Core.CAM.target.z) > 90) c.position.z = Core.CAM.target.z + (Math.random() * 160 - 80);
    });
    if (auroraGrp.visible) {
      auroraGrp.position.set(cam.x, 0, cam.z);
      auroraGrp.children.forEach(m => {
        const a = m.geometry.attributes.position, b = m.userData.base;
        for (let i = 0; i < a.count; i++) a.array[i * 3 + 2] = b[i * 3 + 2] + Math.sin(b[i * 3] * 0.06 + Core.time * 0.5 + m.userData.phase) * 8;
        a.needsUpdate = true;
        m.material.opacity = 0.65 + Math.sin(Core.time * 0.7 + m.userData.phase) * 0.25;
      });
    }
    const tgt = Core.CAM.target;
    const wind = P.wind || 0;
    // mưa
    if (rain) {
      rain.position.set(tgt.x, 0, tgt.z);
      const a = rain.geometry.attributes.position.array, n = rain.userData.n;
      const sp = this.key === 'storm' ? 34 : 26;
      for (let i = 0; i < n; i++) {
        const o = i * 6;
        a[o + 1] -= sp * dt; a[o + 4] -= sp * dt;
        a[o] += wind * dt; a[o + 3] = a[o] + wind * 0.04;
        if (a[o + 4] < 0) {
          const x = Math.random() * BOX.w - BOX.w / 2, z = Math.random() * BOX.w - BOX.w / 2, y = BOX.h + Math.random() * 4;
          a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = x + wind * 0.04; a[o + 4] = y - 0.7; a[o + 5] = z;
        }
      }
      rain.geometry.attributes.position.needsUpdate = true;
    }
    // tuyết / bụi / hoa / đom đóm
    if (flakes) {
      flakes.position.set(tgt.x, 0, tgt.z);
      flakes.material.uniforms.uScale.value = Core.renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(Core.camera.fov / 2)));
      const g = flakes.geometry, p = g.attributes.position.array, al = g.attributes.alpha.array, d = flakeData;
      const n = g.attributes.position.count, t = Core.time;
      for (let i = 0; i < n; i++) {
        const o = i * 3, ph = d[i * 4], sp = d[i * 4 + 1];
        if (flakeKind === 'snow') { p[o + 1] -= (1.4 + sp) * dt * (wind > 3 ? 1.8 : 1); p[o] += (Math.sin(t * sp + ph) * 0.6 + wind) * dt; p[o + 2] += Math.cos(t * 0.7 + ph) * 0.4 * dt; }
        else if (flakeKind === 'dust') { p[o] += (wind + sp * 3) * dt; p[o + 1] += Math.sin(t * 2 + ph) * 0.6 * dt - 0.2 * dt; p[o + 2] += Math.sin(t + ph) * 0.8 * dt; }
        else if (flakeKind === 'petals') { p[o + 1] -= (0.7 + sp * 0.5) * dt; p[o] += (Math.sin(t * 1.3 + ph) * 1.2 + wind) * dt; p[o + 2] += Math.cos(t * 0.9 + ph) * 0.6 * dt; }
        else { p[o] += Math.sin(t * 0.6 + ph) * 0.5 * dt; p[o + 1] += Math.cos(t * 0.9 + ph * 2) * 0.3 * dt; p[o + 2] += Math.cos(t * 0.5 + ph) * 0.5 * dt; al[i] = 0.35 + 0.65 * Math.max(0, Math.sin(t * 2.2 * sp + ph)); }
        // quấn trong hộp quanh camera
        if (p[o + 1] < 0) p[o + 1] += BOX.h;
        if (p[o + 1] > BOX.h) p[o + 1] -= BOX.h;
        if (flakeKind === 'fireflies' && (p[o + 1] < 0.2 || p[o + 1] > 4)) p[o + 1] = 0.5 + Math.random() * 3;
        if (p[o] > BOX.w / 2) p[o] -= BOX.w; if (p[o] < -BOX.w / 2) p[o] += BOX.w;
        if (p[o + 2] > BOX.w / 2) p[o + 2] -= BOX.w; if (p[o + 2] < -BOX.w / 2) p[o + 2] += BOX.w;
      }
      g.attributes.position.needsUpdate = true;
      if (flakeKind === 'fireflies') g.attributes.alpha.needsUpdate = true;
    }
    // sấm chớp
    if (P.lightning) {
      this._nextBolt -= dt;
      if (this._nextBolt <= 0) {
        this._nextBolt = 5 + Math.random() * 9;
        this._flashT = 0.45;
        const el = document.getElementById('lightning-flash');
        if (el) { el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); }
        setTimeout(() => this.onThunder && this.onThunder(), 300 + Math.random() * 900);
      }
      if (this._flashT > 0) {
        this._flashT -= dt;
        const k = this._flashT > 0.3 || (this._flashT > 0.1 && this._flashT < 0.2) ? 1 : 0;
        Core.hemi.intensity = P.hemi + k * 2.2;
      } else Core.hemi.intensity = P.hemi;
    }
  },
};

/** Biểu tượng SVG nhỏ cho HUD */
export function weatherIcon(icon) {
  const s = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';
  const I = {
    sun: `<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>`,
    cloud: `<path d="M17.5 19H8a5 5 0 1 1 .9-9.9A6 6 0 0 1 20 11a4 4 0 0 1-2.5 8z"/>`,
    rain: `<path d="M17.5 15H8a5 5 0 1 1 .9-9.9A6 6 0 0 1 20 7a4 4 0 0 1-2.5 8z"/><path d="M8 19l-1 2M12 19l-1 2M16 19l-1 2"/>`,
    storm: `<path d="M17.5 14H8a5 5 0 1 1 .9-9.9A6 6 0 0 1 20 6a4 4 0 0 1-2.5 8z"/><path d="M12 14l-2 4h4l-2 4"/>`,
    sunset: `<path d="M17 18a5 5 0 0 0-10 0M12 2v7M4.2 10.2l1.4 1.4M1 18h2M21 18h2M18.4 11.6l1.4-1.4M23 22H1"/>`,
    moon: `<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>`,
    mist: `<path d="M3 8h18M5 12h14M3 16h18M7 20h10"/>`,
    snow: `<path d="M12 2v20M4.9 7l14.2 10M4.9 17L19.1 7M9 4l3 2 3-2M9 20l3-2 3 2"/>`,
    wind: `<path d="M3 8h11a3 3 0 1 0-3-3M3 16h15a3 3 0 1 1-3 3M3 12h18"/>`,
    flower: `<circle cx="12" cy="12" r="2.5"/><path d="M12 9.5a3 3 0 1 1 0-6 3 3 0 1 1 0 6zM12 14.5a3 3 0 1 0 0 6 3 3 0 1 0 0-6zM9.5 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0zM14.5 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0z"/>`,
  };
  return `<svg viewBox="0 0 24 24" ${s} aria-hidden="true">${I[icon] || I.sun}</svg>`;
}
