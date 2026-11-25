/**
 * 3d-world-weather.js — THỜI TIẾT theo từng khu của thế giới mở.
 *
 *  - Mỗi khu có bảng thời tiết riêng (Đồng cỏ hay mưa rào, Núi tuyết hay tuyết rơi, Hẻm đá đỏ có bão cát,
 *    Vườn hoa có mưa cánh hoa…). Đổi mỗi 4 giờ trong game (~12 phút), cố định theo ngày → mọi máy giống nhau.
 *  - Đi từ khu này sang khu khác thì trời CHUYỂN DẦN (mây, sương, ánh sáng, hạt mưa/tuyết) trong vài giây.
 *  - Hạt thời tiết đi theo camera, số lượng theo mức đồ họa (Core.weatherK).
 *  - Giông: chớp sáng + tiếng sấm. Ban đêm trời quang: đom đóm ở đồng cỏ / vườn hoa / hoang dã.
 *  - Thử nhanh: ?thoitiet=rain (sunny, cloudy, rain, storm, mist, snow, blizzard, dust, petals).
 */
import { THREE, Core } from './3d-core.js';

export const WEATHERS = {
  sunny:    { name: 'Nắng đẹp',  icon: '☀️', cloud: 0.15, fog: 1, dark: 0, grey: 0 },
  cloudy:   { name: 'Nhiều mây', icon: '⛅', cloud: 0.85, fog: 0.85, dark: 0.35, grey: 0.35 },
  rain:     { name: 'Mưa rào',   icon: '🌧️', cloud: 1, fog: 0.55, dark: 0.6, grey: 0.7, p: 'rain', amount: 1400, wind: 1 },
  storm:    { name: 'Giông',     icon: '⛈️', cloud: 1, fog: 0.42, dark: 0.78, grey: 0.85, p: 'rain', amount: 2300, wind: 3, lightning: true },
  mist:     { name: 'Sương mù',  icon: '🌫️', cloud: 0.7, fog: 0.28, dark: 0.25, grey: 0.6 },
  snow:     { name: 'Tuyết rơi', icon: '🌨️', cloud: 0.9, fog: 0.6, dark: 0.35, grey: 0.55, p: 'snow', amount: 1500, wind: 0.6 },
  blizzard: { name: 'Bão tuyết', icon: '❄️', cloud: 1, fog: 0.3, dark: 0.5, grey: 0.8, p: 'snow', amount: 2800, wind: 7 },
  dust:     { name: 'Bão cát',   icon: '🌪️', cloud: 0.4, fog: 0.32, dark: 0.2, grey: 0.1, tint: '#d9a873', p: 'dust', amount: 1800, wind: 8 },
  petals:   { name: 'Mưa hoa',   icon: '🌸', cloud: 0.3, fog: 0.95, dark: 0, grey: 0, p: 'petals', amount: 700, wind: 1.6 },
  clear:    { name: 'Trời quang', icon: '🌤️', cloud: 0.05, fog: 1.1, dark: 0, grey: 0 },
};
/** Bảng tỉ lệ theo khu (khoá = key của khu trong 3d-data-world.js) */
export const WEATHER_TABLE = {
  grass:  { sunny: 40, cloudy: 20, rain: 20, mist: 10, storm: 10 },
  beach:  { sunny: 45, cloudy: 15, rain: 15, storm: 15, clear: 10 },
  snow:   { snow: 40, clear: 25, blizzard: 15, mist: 20 },
  canyon: { clear: 45, dust: 30, cloudy: 15, storm: 10 },
  flower: { petals: 40, sunny: 25, rain: 20, mist: 15 },
  wild:   { cloudy: 25, rain: 25, mist: 25, sunny: 25 },
  plaza:  { sunny: 50, cloudy: 30, rain: 20 },
};
const BLOCK_HOURS = 4;

function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; }
export function pickWeather(zoneKey, gameHour, date = new Date()) {
  const force = new URLSearchParams(location.search).get('thoitiet');
  if (force && WEATHERS[force]) return force;
  const table = WEATHER_TABLE[zoneKey] || WEATHER_TABLE.plaza;
  const tot = Object.values(table).reduce((a, b) => a + b, 0);
  const r = hash(`${zoneKey}|${date.getFullYear()}-${date.getMonth()}-${date.getDate()}|${Math.floor(gameHour / BLOCK_HOURS)}`) * tot;
  let acc = 0;
  for (const [k, w] of Object.entries(table)) { acc += w; if (r <= acc) return k; }
  return Object.keys(table)[0];
}

// ───────────────────────── Hạt thời tiết (đi theo camera) ─────────────────────────
const BOX = { w: 60, h: 26 };
function buildRain(n) {
  const pos = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) {
    const x = Math.random() * BOX.w - BOX.w / 2, y = Math.random() * BOX.h, z = Math.random() * BOX.w - BOX.w / 2;
    pos.set([x, y, z, x, y - 0.9, z], i * 6);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#e4eeff', transparent: true, opacity: 0.65, depthWrite: false }));
  l.frustumCulled = false; l.userData.n = n; l.renderOrder = 25;
  return l;
}
function buildFlakes(kind, n) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), alpha = new Float32Array(n), data = new Float32Array(n * 4);
  const palette = {
    snow: ['#ffffff', '#eef6ff'], dust: ['#e2b27a', '#c99258', '#f0cfa0'],
    petals: ['#ffb7d2', '#ff9cc4', '#ffd6e6', '#ffffff'], fireflies: ['#d8ff7a', '#fff38a', '#9dff9a'],
  }[kind].map(c => new THREE.Color(c));
  for (let i = 0; i < n; i++) {
    pos[i * 3] = Math.random() * BOX.w - BOX.w / 2; pos[i * 3 + 1] = Math.random() * BOX.h; pos[i * 3 + 2] = Math.random() * BOX.w - BOX.w / 2;
    if (kind === 'fireflies') pos[i * 3 + 1] = 0.3 + Math.random() * 3;
    const c = palette[(Math.random() * palette.length) | 0]; col.set([c.r, c.g, c.b], i * 3);
    size[i] = kind === 'snow' ? 0.12 + Math.random() * 0.14 : kind === 'dust' ? 0.08 + Math.random() * 0.12 : kind === 'petals' ? 0.16 + Math.random() * 0.12 : 0.16 + Math.random() * 0.1;
    alpha[i] = 1;
    data.set([Math.random() * 6.28, 0.6 + Math.random() * 0.8, Math.random(), Math.random()], i * 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  g.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 300 }, uPetal: { value: kind === 'petals' ? 1 : 0 }, uFade: { value: 1 } },
    vertexShader: `attribute float size; attribute float alpha; attribute vec3 color; varying vec3 vC; varying float vA; uniform float uScale;
      void main(){ vC = color; vA = alpha; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vC; varying float vA; uniform float uPetal, uFade;
      void main(){ vec2 p = gl_PointCoord - 0.5; if (uPetal > 0.5) p.x *= 1.8; float d = length(p); float a = smoothstep(0.5, 0.15, d);
        gl_FragColor = vec4(vC, a * vA * uFade); }`,
    transparent: true, depthWrite: false, blending: kind === 'fireflies' ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false; pts.renderOrder = 25;
  pts.userData = { kind, data };
  return pts;
}

// ───────────────────────── Bộ điều khiển ─────────────────────────
export const WorldWeather = {
  key: null, cur: null, fade: 0,
  onThunder: null, onChange: null,
  init(sky) {
    this.sky = sky;
    this.cur = { cloud: 0.2, fog: 1, dark: 0, grey: 0, tint: null };
    this.parts = null; this.partsKind = null; this.ff = null;
    this._bolt = 6; this._flash = 0;
  },
  /** Gọi mỗi khung hình: zoneKey của khu đang đứng */
  update(dt, zoneKey) {
    if (!this.sky) return;
    const key = pickWeather(zoneKey, this.sky.hour);
    if (key !== this.key) { this.key = key; this.W = WEATHERS[key]; this.onChange && this.onChange(this.W); }
    const W = this.W, C = this.cur;
    // nội suy dần tới thời tiết mới (~5 giây)
    const k = 1 - Math.exp(-dt * 0.6);
    C.cloud += (W.cloud - C.cloud) * k; C.fog += (W.fog - C.fog) * k; C.dark += (W.dark - C.dark) * k; C.grey += (W.grey - C.grey) * k;
    C.tint = W.tint || null;
    this.sky.weather = C;
    // hạt: đổi loại thì mờ dần cái cũ rồi hiện cái mới
    const amtK = Core.weatherK ?? 0.5;
    const want = W.p ? `${W.p}:${Math.round((W.amount || 0) * amtK)}` : null;
    if (want !== this.partsKind) {
      this.fade -= dt * 1.5;
      if (this.fade <= 0 || !this.parts) {
        this.disposeParts();
        this.partsKind = want;
        if (W.p && amtK > 0) {
          const n = Math.max(40, Math.round((W.amount || 0) * amtK));
          this.parts = W.p === 'rain' ? buildRain(n) : buildFlakes(W.p, n);
          Core.scene.add(this.parts);
        }
        this.fade = 0;
      }
    } else this.fade = Math.min(1, this.fade + dt * 0.8);
    this.setPartsOpacity(this.fade);
    // đom đóm: ban đêm, trời không mưa, ở khu nhiều cỏ hoa
    const wantFF = this.sky.night && !W.p && ['grass', 'flower', 'wild'].includes(zoneKey) && amtK > 0.2;
    if (wantFF && !this.ff) { this.ff = buildFlakes('fireflies', Math.round(160 * amtK)); Core.scene.add(this.ff); }
    if (!wantFF && this.ff) { Core.scene.remove(this.ff); this.ff.geometry.dispose(); this.ff.material.dispose(); this.ff = null; }
    this.stepParticles(dt, W);
    // sấm chớp
    if (W.lightning) {
      this._bolt -= dt;
      if (this._bolt <= 0) {
        this._bolt = 6 + Math.random() * 10; this._flash = 0.45;
        const el = document.getElementById('lightning-flash');
        if (el) { el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); }
        setTimeout(() => this.onThunder && this.onThunder(), 300 + Math.random() * 900);
      }
    }
    if (this._flash > 0) { this._flash -= dt; this.sky.flash = this._flash > 0.3 || (this._flash > 0.1 && this._flash < 0.2) ? 1 : 0; }
    else this.sky.flash = 0;
  },
  setPartsOpacity(a) {
    if (!this.parts) return;
    if (this.parts.isLineSegments) this.parts.material.opacity = 0.65 * a;
    else this.parts.material.uniforms.uFade.value = a;
  },
  disposeParts() { if (this.parts) { Core.scene.remove(this.parts); this.parts.geometry.dispose(); this.parts.material.dispose(); this.parts = null; } },
  stepParticles(dt, W) {
    const tgt = Core.CAM.target, wind = W.wind || 0, t = Core.time;
    const P = this.parts;
    if (P && P.isLineSegments) {
      P.position.set(tgt.x, tgt.y - 4, tgt.z);
      const a = P.geometry.attributes.position.array, n = P.userData.n, sp = this.key === 'storm' ? 34 : 26;
      for (let i = 0; i < n; i++) {
        const o = i * 6;
        a[o + 1] -= sp * dt; a[o + 4] -= sp * dt; a[o] += wind * dt; a[o + 3] = a[o] + wind * 0.04;
        if (a[o + 4] < 0) { const x = Math.random() * BOX.w - BOX.w / 2, z = Math.random() * BOX.w - BOX.w / 2, y = BOX.h + Math.random() * 4; a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = x; a[o + 4] = y - 0.9; a[o + 5] = z; }
      }
      P.geometry.attributes.position.needsUpdate = true;
    }
    for (const F of [P && !P.isLineSegments ? P : null, this.ff]) {
      if (!F) continue;
      const kind = F.userData.kind, d = F.userData.data;
      F.position.set(tgt.x, F === this.ff ? tgt.y : tgt.y - 4, tgt.z);
      F.material.uniforms.uScale.value = Core.renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(Core.camera.fov / 2)));
      const g = F.geometry, p = g.attributes.position.array, al = g.attributes.alpha.array, n = g.attributes.position.count;
      for (let i = 0; i < n; i++) {
        const o = i * 3, ph = d[i * 4], sp = d[i * 4 + 1];
        if (kind === 'snow') { p[o + 1] -= (1.4 + sp) * dt * (wind > 3 ? 1.8 : 1); p[o] += (Math.sin(t * sp + ph) * 0.6 + wind) * dt; p[o + 2] += Math.cos(t * 0.7 + ph) * 0.4 * dt; }
        else if (kind === 'dust') { p[o] += (wind + sp * 3) * dt; p[o + 1] += Math.sin(t * 2 + ph) * 0.6 * dt - 0.2 * dt; p[o + 2] += Math.sin(t + ph) * 0.8 * dt; }
        else if (kind === 'petals') { p[o + 1] -= (0.7 + sp * 0.5) * dt; p[o] += (Math.sin(t * 1.3 + ph) * 1.2 + wind) * dt; p[o + 2] += Math.cos(t * 0.9 + ph) * 0.6 * dt; }
        else { p[o] += Math.sin(t * 0.6 + ph) * 0.5 * dt; p[o + 1] += Math.cos(t * 0.9 + ph * 2) * 0.3 * dt; p[o + 2] += Math.cos(t * 0.5 + ph) * 0.5 * dt; al[i] = 0.35 + 0.65 * Math.max(0, Math.sin(t * 2.2 * sp + ph)); }
        if (p[o + 1] < 0) p[o + 1] += BOX.h; if (p[o + 1] > BOX.h) p[o + 1] -= BOX.h;
        if (kind === 'fireflies' && (p[o + 1] < 0.2 || p[o + 1] > 4)) p[o + 1] = 0.5 + Math.random() * 3;
        if (p[o] > BOX.w / 2) p[o] -= BOX.w; if (p[o] < -BOX.w / 2) p[o] += BOX.w;
        if (p[o + 2] > BOX.w / 2) p[o + 2] -= BOX.w; if (p[o + 2] < -BOX.w / 2) p[o + 2] += BOX.w;
      }
      g.attributes.position.needsUpdate = true;
      if (kind === 'fireflies') g.attributes.alpha.needsUpdate = true;
    }
  },
  /** Thời tiết đang có (cho HUD và tiếng môi trường) */
  get current() { return this.W || WEATHERS.sunny; },
};
