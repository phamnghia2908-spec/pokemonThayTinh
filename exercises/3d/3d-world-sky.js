/**
 * 3d-world-sky.js — BẦU TRỜI + ÁNH SÁNG + NGÀY/ĐÊM cho thế giới mở.
 *
 *  - Mỗi ngày bắt đầu ở 1 khung giờ khác nhau (không theo giờ thật vì học sinh hay học buổi tối):
 *    sáng 35% · trưa 25% · hoàng hôn 20% · đêm 20%. Rồi trời CHUYỂN DẦN: 1 giờ trong game = 3 phút.
 *  - Vòm trời vẽ bằng shader: màu chuyển, mặt trời / trăng, mây trôi, sao ban đêm.
 *  - Nắng (có bóng đổ ở mức đồ họa cao) đi theo người chơi; sương mờ phần xa (đỡ phải vẽ xa).
 *  - Thử nhanh: ?gio=18 để ép giờ, ?gio=18&dung=1 để đứng yên giờ đó.
 */
import { THREE, Core } from './3d-core.js';

const MIN_PER_HOUR = 3;                 // 1 giờ trong game = 3 phút thật
// khung màu theo giờ (nội suy giữa các mốc)
const KEYS = [
  { h: 0,  top: '#060d24', hor: '#1a2a4c', fog: '#16233d', sun: 0.0, sunCol: '#9fb4ff', hemi: 0.55, hemiSky: '#7f96d0', hemiGnd: '#1c2430', moon: 1, stars: 1, exp: 0.95 },
  { h: 4.6, top: '#0b1636', hor: '#2b3a63', fog: '#26324f', sun: 0.0, sunCol: '#9fb4ff', hemi: 0.6, hemiSky: '#8fa2d8', hemiGnd: '#222a36', moon: 1, stars: 0.8, exp: 0.95 },
  { h: 6,  top: '#4a6fb0', hor: '#ffb98a', fog: '#e8b597', sun: 1.1, sunCol: '#ffb070', hemi: 0.95, hemiSky: '#ffd9b8', hemiGnd: '#5a5a40', moon: 0, stars: 0.1, exp: 1 },
  { h: 8,  top: '#5b98dc', hor: '#cfe3f2', fog: '#c9dcea', sun: 2.2, sunCol: '#fff0d6', hemi: 1.05, hemiSky: '#dcecff', hemiGnd: '#5d6b3a', moon: 0, stars: 0, exp: 1.05 },
  { h: 12, top: '#4f8fe0', hor: '#c4def4', fog: '#c3d9ec', sun: 2.7, sunCol: '#fff6e6', hemi: 1.1, hemiSky: '#e6f2ff', hemiGnd: '#5d6b3a', moon: 0, stars: 0, exp: 1.05 },
  { h: 16, top: '#5a8fd2', hor: '#d9e2e6', fog: '#d4dde2', sun: 2.4, sunCol: '#ffe9c8', hemi: 1.05, hemiSky: '#e8eef6', hemiGnd: '#5d6b3a', moon: 0, stars: 0, exp: 1.05 },
  { h: 18, top: '#3c5594', hor: '#ff9e64', fog: '#e69a74', sun: 1.6, sunCol: '#ff8a4a', hemi: 0.9, hemiSky: '#ffc9a0', hemiGnd: '#55452f', moon: 0, stars: 0, exp: 1 },
  { h: 19.3, top: '#1d2a5c', hor: '#8a5a7a', fog: '#5e4a66', sun: 0.25, sunCol: '#ff7a5a', hemi: 0.7, hemiSky: '#a99ad0', hemiGnd: '#2a2632', moon: 0.6, stars: 0.5, exp: 0.95 },
  { h: 20.5, top: '#081130', hor: '#1f2f55', fog: '#1a2742', sun: 0.0, sunCol: '#9fb4ff', hemi: 0.55, hemiSky: '#7f96d0', hemiGnd: '#1c2430', moon: 1, stars: 1, exp: 0.95 },
  { h: 24, top: '#060d24', hor: '#1a2a4c', fog: '#16233d', sun: 0.0, sunCol: '#9fb4ff', hemi: 0.55, hemiSky: '#7f96d0', hemiGnd: '#1c2430', moon: 1, stars: 1, exp: 0.95 },
];
const _g = new THREE.Color();
const COLS = ['top', 'hor', 'fog', 'sunCol', 'hemiSky', 'hemiGnd'];
const NUMS = ['sun', 'hemi', 'moon', 'stars', 'exp'];
KEYS.forEach(k => COLS.forEach(c => { k[c] = new THREE.Color(k[c]); }));

function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; }
/** Giờ bắt đầu của hôm nay (cố định cả ngày, khác nhau giữa các ngày) */
function startHour(d = new Date()) {
  const r = hash(`${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}|sky`);
  const r2 = hash(`${d.getDate()}|${d.getMonth()}|h2`);
  if (r < 0.35) return 7 + r2 * 3;          // sáng
  if (r < 0.60) return 11 + r2 * 3.5;       // trưa
  if (r < 0.80) return 16.6 + r2 * 1.4;     // hoàng hôn
  return 20.6 + r2 * 5;                     // đêm
}

const SKY_VS = `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`;
const SKY_FS = `
  uniform vec3 uTop, uHor, uFog, uSunDir, uSunCol; uniform float uTime, uCloud, uStars, uMoon, uSunK;
  varying vec3 vD;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
  float fb(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a*n(p); p = p*2.03 + 1.7; a *= 0.5; } return s; }
  void main(){
    vec3 d = normalize(vD);
    float y = d.y;
    vec3 c = mix(uHor, uTop, pow(clamp(y, 0.0, 1.0), 0.5));
    c = mix(c, uFog, smoothstep(0.08, -0.05, y));
    // mặt trời: đĩa + quầng
    float sd = max(dot(d, normalize(uSunDir)), 0.0);
    c += uSunCol * (pow(sd, 900.0) * 6.0 + pow(sd, 12.0) * 0.35) * uSunK;
    // trăng (đối diện mặt trời)
    float md = max(dot(d, normalize(-uSunDir + vec3(0.0, 0.6, 0.0))), 0.0);
    c += vec3(0.85, 0.9, 1.0) * (smoothstep(0.9993, 0.9996, md) * 1.2 + pow(md, 40.0) * 0.12) * uMoon;
    // sao
    if (uStars > 0.01 && y > 0.0) {
      vec2 sp = d.xz / (y + 0.4) * 140.0;
      float st = step(0.9965, h(floor(sp))) * smoothstep(0.0, 0.25, y);
      c += vec3(st) * uStars * (0.6 + 0.4 * sin(uTime * 3.0 + h(floor(sp)) * 40.0));
    }
    // mây
    if (y > -0.02) {
      vec2 uv = d.xz / (y + 0.18) * 1.4 + vec2(uTime * 0.012, uTime * 0.004);
      float cl = fb(uv * 1.3);
      float cov = smoothstep(0.62 - uCloud * 0.28, 0.85 - uCloud * 0.2, cl) * smoothstep(-0.02, 0.2, y);
      vec3 cc = mix(uHor * 1.05 + 0.1, vec3(1.0), 0.55) * (0.75 + 0.25 * fb(uv * 3.0 + 4.0));
      cc += uSunCol * pow(sd, 6.0) * 0.4 * uSunK;
      c = mix(c, cc, cov * 0.9);
    }
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export const Sky = {
  hour: 12, frozen: false, onNight: null, night: false,
  init(scene, tier) {
    const q = new URLSearchParams(location.search);
    const forced = parseFloat(q.get('gio'));
    this.hour = Number.isFinite(forced) ? forced : startHour();
    this.frozen = q.get('dung') === '1';
    const d = new Date();
    this.cloud = 0.25 + hash(`${d.getDate()}|cloud`) * 0.55;          // mỗi ngày nhiều / ít mây khác nhau
    this.mat = new THREE.ShaderMaterial({
      vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false,
      uniforms: {
        uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uFog: { value: new THREE.Color() },
        uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() },
        uTime: { value: 0 }, uCloud: { value: this.cloud }, uStars: { value: 0 }, uMoon: { value: 0 }, uSunK: { value: 1 },
      },
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -100;
    scene.add(this.mesh);
    scene.fog = new THREE.Fog('#c9dcea', 60, 190);
    this.sunDir = new THREE.Vector3();
    this.setTier(tier);
    this.apply();
  },
  setTier(t) {
    this.tier = t;
    const sun = Core.sun;
    sun.castShadow = t.shadow > 0;
    Core.renderer.shadowMap.enabled = t.shadow > 0;
    Core.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (t.shadow > 0) {
      sun.shadow.mapSize.set(t.shadow, t.shadow);
      sun.shadow.map?.dispose(); sun.shadow.map = null;
      const s = t.shadow >= 2048 ? 42 : 32;
      Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 220 });
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.bias = -0.0007; sun.shadow.normalBias = 0.05;
    }
    Core.scene.fog.far = t.fog; Core.scene.fog.near = t.fog * 0.3;
    Core.camera.far = t.fog + 40; Core.camera.updateProjectionMatrix();
    Core.scene.traverse(o => { if (o.material && o.material.needsUpdate !== undefined && o.isMesh && o.material.fog !== false) o.material.needsUpdate = true; });
  },
  /** Tham số trời ở giờ h (nội suy) */
  sample(h) {
    h = ((h % 24) + 24) % 24;
    let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].h <= h) i++;
    const a = KEYS[i], b = KEYS[i + 1], t = (h - a.h) / (b.h - a.h || 1);
    const o = {};
    COLS.forEach(c => { o[c] = a[c].clone().lerp(b[c], t); });
    NUMS.forEach(c => { o[c] = a[c] + (b[c] - a[c]) * t; });
    return o;
  },
  apply() {
    const P = this.sample(this.hour);
    // thời tiết (3d-world-weather.js): xám trời, nhiều mây, sương dày, tối bớt
    const Wt = this.weather;
    if (Wt) {
      const desat = (c, k) => { const l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11; c.lerp(_g.setRGB(l, l, l), k); c.multiplyScalar(1 - Wt.dark * 0.28); };
      desat(P.top, Wt.grey * 0.85); desat(P.hor, Wt.grey * 0.7); desat(P.fog, Wt.grey * 0.7);
      if (Wt.tint) { _g.set(Wt.tint); P.fog.lerp(_g, 0.6); P.hor.lerp(_g, 0.5); }
      P.sun *= 1 - Wt.dark * 0.95; P.hemi *= 1 - Wt.dark * 0.32; P.exp *= 1 - Wt.dark * 0.12;
    }
    const u = this.mat.uniforms;
    u.uTop.value.copy(P.top); u.uHor.value.copy(P.hor); u.uFog.value.copy(P.fog);
    u.uSunCol.value.copy(P.sunCol); u.uStars.value = P.stars; u.uMoon.value = P.moon;
    // đường đi mặt trời: mọc 6h hướng đông, lặn 18h hướng tây
    const day = (this.hour - 6) / 12;
    const el = Math.sin(Math.PI * Math.min(1, Math.max(0, day))) * 1.05 + (day < 0 || day > 1 ? -0.3 : 0);
    const az = Math.PI * (0.15 + day);
    this.sunDir.set(Math.cos(az) * Math.cos(el), Math.max(0.06, Math.sin(el)), Math.sin(az) * Math.cos(el) * 0.6 + 0.35).normalize();
    u.uSunDir.value.copy(this.sunDir);
    u.uSunK.value = Math.min(1, P.sun);
    u.uCloud.value = Wt ? Wt.cloud : this.cloud;
    if (this.tier) { const far = this.tier.fog * (Wt ? Wt.fog : 1); Core.scene.fog.far = far; Core.scene.fog.near = far * (Wt && Wt.fog < 0.5 ? 0.12 : 0.3); }
    const sc = Core.scene;
    sc.fog.color.copy(P.fog);
    sc.background = null;
    Core.hemi.color.copy(P.hemiSky); Core.hemi.groundColor.copy(P.hemiGnd); Core.hemi.intensity = P.hemi; this.hemiBase = P.hemi;
    // ban đêm: ánh trăng xanh nhạt thay nắng
    const isNight = P.sun < 0.3;
    Core.sun.intensity = isNight ? 0.45 : P.sun;
    Core.sun.color.copy(isNight ? new THREE.Color('#9fb4ff') : P.sunCol);
    if (isNight) this.sunDir.set(-this.sunDir.x, Math.max(0.5, this.sunDir.y + 0.4), -this.sunDir.z).normalize();
    Core.renderer.toneMappingExposure = P.exp;
    this.params = P;
    const night = this.hour >= 19 || this.hour < 5.6;
    if (night !== this.night) { this.night = night; this.onNight && this.onNight(night); }
  },
  update(dt) {
    if (!this.mat) return;
    if (!this.frozen) { this.hour = (this.hour + dt / (MIN_PER_HOUR * 60)) % 24; }
    this._t = (this._t || 0) + dt;
    if (this._t > 0.5) { this._t = 0; this.apply(); }
    this.mat.uniforms.uTime.value += dt;
    if (this.hemiBase != null) Core.hemi.intensity = this.hemiBase + (this.flash || 0) * 2.2;     // chớp sáng khi giông
    this.mesh.position.copy(Core.camera.position);
    // nắng + bóng đổ đi theo người chơi
    const tgt = Core.CAM.target;
    Core.sun.position.set(tgt.x + this.sunDir.x * 80, tgt.y + this.sunDir.y * 80, tgt.z + this.sunDir.z * 80);
    Core.sun.target.position.copy(tgt);
    Core.sun.target.updateMatrixWorld();
  },
  /** Tên khung giờ hiện tại (cho thanh trên cùng) */
  label() {
    const h = this.hour;
    const hh = String(Math.floor(h)).padStart(2, '0'), mm = String(Math.floor((h % 1) * 60)).padStart(2, '0');
    const name = h < 5 ? 'Đêm' : h < 10.5 ? 'Buổi sáng' : h < 14 ? 'Buổi trưa' : h < 17.4 ? 'Buổi chiều' : h < 19.3 ? 'Hoàng hôn' : 'Đêm';
    return `${name} · ${hh}:${mm}`;
  },
};
