/**
 * 3d-tree-fx.js — LÕI VẼ HOẠ TIẾT cho HỆ CÂY CHIÊU MỚI (bản thử b, 08/12 — hướng CHÂN THỰC, nhẹ).
 *
 * Học cách làm của các bộ hiệu ứng lửa thật (MengTo fire-smoke, Effekseer…) nhưng KHÔNG dùng tia dò khối nặng:
 *  • Mỗi hạt là 1 tấm ảnh MỀM vẽ bằng nhiễu fbm lúc chạy (không tải ảnh ngoài): kênh R = mật độ, kênh G = độ nóng lõi.
 *  • Màu lấy theo NHIỆT ĐỘ trên 1 dải màu mượt 256 ô (trắng → vàng → cam → đỏ → đỏ sẫm), nguội dần theo tuổi hạt.
 *  • Bên trong mỗi hạt có nhiễu CUỘN LÊN theo thời gian (lửa "bốc", không trượt), mép bị ĂN MÒN dần nên lửa tự vỡ ra.
 *  • Lửa trộn kiểu "cộng sáng có che một phần" (premultiplied): sáng rực mà vẫn giữ màu cam trên nền trời sáng.
 *  • Khói là lớp riêng, trộn thường, sắp xếp xa → gần, màu nâu xám, phần dưới được lửa hắt ấm.
 *  • Ánh lửa hắt: 1 đèn điểm duy nhất (chập chờn) chiếu lên mặt đất / cây.
 *  • Chỉ 3 lần vẽ (khói, lửa, quầng) cho toàn bộ hiệu ứng; máy yếu: E.k = 0.5 tự giảm số hạt.
 */
export function createTreeFX(THREE, { scene, camera, onTick, max = 700, maxDeep = 500, maxSmoke = 160, maxGlow = 120,
  // tuỳ hệ: màu khói/hơi (tối → sáng, giá trị 0..1), tốc độ nhiễu cuộn bên trong (lửa bốc nhanh, băng gần như đứng yên),
  // mức nhiễu làm vỡ hình (lửa 1, tinh thể ít), màu ánh hắt
  smokeA = [0.14, 0.12, 0.11], smokeB = [0.34, 0.31, 0.29], flow = 0.9, smokeFlow = 0.12, noiseAmt = 1, lightColor = '#ff7a22', hiMask = 0 } = {}) {
  const V3 = THREE.Vector3;

  // ─────────── nhiễu ───────────
  function hash(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
  function vn(x, y, s = 0, P = 0) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const w = (q) => P ? ((q % P) + P) % P : q;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(w(xi), w(yi), s), b = hash(w(xi + 1), w(yi), s), c = hash(w(xi), w(yi + 1), s), d = hash(w(xi + 1), w(yi + 1), s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, s = 0, oct = 4, P = 0) { let t = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < oct; i++) { t += a * vn(x * f, y * f, s + i * 17, P ? P * f : 0); n += a; a *= 0.5; f *= 2; } return t / n; }
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  // nhiễu lặp 64×64 cho chuyển động bên trong hạt
  const NZ = 64, nzData = new Uint8Array(NZ * NZ * 4);
  for (let y = 0; y < NZ; y++) for (let x = 0; x < NZ; x++) {
    const o = (y * NZ + x) * 4;
    nzData[o] = Math.round(255 * fbm(x / 16, y / 16, 3, 4, 4));
    nzData[o + 1] = Math.round(255 * fbm(x / 8, y / 8, 9, 3, 8));
    nzData[o + 2] = 0; nzData[o + 3] = 255;
  }
  const noiseTex = new THREE.DataTexture(nzData, NZ, NZ, THREE.RGBAFormat);
  noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; noiseTex.magFilter = noiseTex.minFilter = THREE.LinearFilter; noiseTex.needsUpdate = true;

  // ─────────── dải màu nhiệt (mỗi hệ 1 hàng 256 ô, mượt) ───────────
  const RW = 256, RH = 8;
  const rcv = document.createElement('canvas'); rcv.width = RW; rcv.height = RH;
  const rampTex = new THREE.CanvasTexture(rcv);
  rampTex.colorSpace = THREE.SRGBColorSpace; rampTex.generateMipmaps = false; rampTex.minFilter = rampTex.magFilter = THREE.LinearFilter;
  rampTex.flipY = false;
  const rampIdx = {}; let rampN = 0;
  /** stops: [[vị trí 0..1, '#màu'], ...] */
  function addRamp(name, stops) {
    const row = rampIdx[name] ?? rampN++;
    rampIdx[name] = row;
    const g = rcv.getContext('2d'), gr = g.createLinearGradient(0, 0, RW, 0);
    stops.forEach(([t, c]) => gr.addColorStop(t, c));
    g.fillStyle = gr; g.fillRect(0, row, RW, 1);
    rampTex.needsUpdate = true;
    return row;
  }

  // ─────────── atlas ảnh mềm 4×4 ô ───────────
  const CELL = 96, N = 8;   // 64 ô
  const acv = document.createElement('canvas'); acv.width = acv.height = CELL * N;
  const atlasTex = new THREE.CanvasTexture(acv);
  atlasTex.colorSpace = THREE.NoColorSpace; atlasTex.generateMipmaps = true; atlasTex.minFilter = THREE.LinearMipmapLinearFilter;
  const cellIdx = {}, groups = {};
  /** shapes: [{ name, fn(u, v, i) → [mật độ, nóng] }], u,v ∈ [-1,1], v = +1 là ĐỈNH (hướng lên / hướng bay) */
  function setAtlas(shapes) {
    const g = acv.getContext('2d'), img = g.createImageData(acv.width, acv.height), d = img.data;
    shapes.forEach((s, i) => {
      cellIdx[s.name] = i;
      if (s.group) (groups[s.group] = groups[s.group] || []).push(i);
      const ox = (i % N) * CELL, oy = Math.floor(i / N) * CELL;
      for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
        const u = (x + 0.5) / CELL * 2 - 1, v = 1 - (y + 0.5) / CELL * 2;
        const [r, h] = s.fn(u, v, i);
        const o = ((oy + y) * acv.width + ox + x) * 4;
        d[o] = Math.round(255 * Math.max(0, Math.min(1, r))); d[o + 1] = Math.round(255 * Math.max(0, Math.min(1, h))); d[o + 2] = 0; d[o + 3] = 255;
      }
    });
    g.putImageData(img, 0, 0);
    atlasTex.needsUpdate = true;
  }

  // ─────────── shader ───────────
  const vert = /* glsl */`
    attribute vec3 iPos; attribute vec4 iSz; attribute vec4 iA; attribute vec4 iB;
    uniform vec3 uCamR; uniform vec3 uCamU;
    varying vec2 vUv; varying vec2 vLoc; varying vec4 vA; varying vec4 vB; varying float vH;
    void main() {
      vec2 p = position.xy * iSz.xy;
      float c = cos(iSz.z), s = sin(iSz.z);
      p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
      vec3 w = iSz.w > 0.5 ? iPos + vec3(p.x, 0.0, -p.y) : iPos + uCamR * p.x + uCamU * p.y;
      float cell = floor(iA.x + 0.5);
      float cx = mod(cell, ${N}.0), cy = floor(cell / ${N}.0 + 0.001);
      vec2 uvc = mix(vec2(0.01), vec2(0.99), uv);
      vUv = vec2((cx + uvc.x) / ${N}.0, 1.0 - (cy + 1.0 - uvc.y) / ${N}.0);
      vLoc = uv; vA = iA; vB = iB; vH = w.y;
      gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
    }`;
  // iA: ô, tuổi (0..1), nhiệt, hàng màu · iB: độ đặc, che sáng (occ), hạt giống, ăn mòn
  const frag = (mode) => /* glsl */`
    uniform sampler2D uAtlas; uniform sampler2D uRamp; uniform sampler2D uNoise; uniform float uTime;
    uniform vec3 uSmA; uniform vec3 uSmB; uniform float uFlow; uniform float uNz; uniform float uHi;
    varying vec2 vUv; varying vec2 vLoc; varying vec4 vA; varying vec4 vB; varying float vH;
    void main() {
      vec4 t = texture2D(uAtlas, vUv);
      float age = vA.y, seed = vB.z;
      float row = (vA.w + 0.5) / ${RH}.0;
      ${mode === 'glow' ? `
        float a = t.r * vB.x;
        vec3 col = texture2D(uRamp, vec2(clamp(vA.z, 0.02, 0.98), row)).rgb;
        gl_FragColor = vec4(col * a, 0.0);
      ` : `
      vec2 nq = vLoc * vec2(1.0, 0.75) + vec2(seed * 7.13, seed * 3.7 - uTime * uFlow - age * 0.6 * uNz);
      float n = texture2D(uNoise, nq).r * 0.62 + texture2D(uNoise, nq * 2.1 + vec2(0.3, -uTime * 0.4)).g * 0.38;
      float dens = t.r * ${mode === 'smoke' ? 'mix(1.0, 0.45 + 1.1 * n, uNz)' : 'mix(1.0, 0.72 + 0.56 * n, uNz)'};
      float er = age * vB.w;
      // mép MỀM: dải chuyển rộng (không cắt sắc) — như đốm lửa mềm của hoạ tiết cũ
      float a = smoothstep(er * 0.8, er * 0.8 + ${mode === 'smoke' ? '0.45' : '0.55'}, dens) * vB.x;
      ${mode === 'smoke' ? `
        a *= smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(0.55, 1.0, age));
        a *= smoothstep(-0.05, 0.25, vH);
        float warm = vA.z * (1.0 - age) * (0.6 + 0.4 * (1.0 - vLoc.y));
        vec3 base = mix(uSmA, uSmB, smoothstep(0.2, 0.9, n + vLoc.y * 0.3));
        vec3 col = base + texture2D(uRamp, vec2(0.55, row)).rgb * warm * 0.55;
        gl_FragColor = vec4(col * a, a);
      ` : `
        float T = vA.z * (0.38 + 0.42 * t.g + 0.32 * dens) - age * 0.42;
        a *= smoothstep(0.06, 0.26, T) * (1.0 - smoothstep(0.82, 1.0, age));
        ${mode === 'deep' ? `
        // LỚP THÂN (trộn thường): giữ màu đỏ cam đậm, rõ trên nền sáng — không lên trắng
        vec3 col = texture2D(uRamp, vec2(clamp(0.12 + T * 0.62, 0.02, 0.98), row)).rgb;
        a *= 0.85;
        gl_FragColor = vec4(col * a, a);` : `
        // LỚP SÁNG (cộng sáng một phần): lõi vàng trắng phát sáng
        // hệ có đốm bóng (nước/băng): lớp sáng chỉ hiện ở chỗ sáng của hình (kênh G), phần thân để lớp thân lo
        a *= mix(1.0, smoothstep(0.42, 0.9, t.g), uHi);
        vec3 col = texture2D(uRamp, vec2(clamp(T, 0.02, 0.98), row)).rgb;
        gl_FragColor = vec4(col * a * 1.15, a * vB.y);`}
      `}
      `}
      if (gl_FragColor.a + dot(gl_FragColor.rgb, vec3(1.0)) < 0.004) discard;
    }`;

  function makePool(n, mode) {
    const g = new THREE.InstancedBufferGeometry();
    const base = new THREE.PlaneGeometry(1, 1);
    g.index = base.index; g.attributes.position = base.attributes.position; g.attributes.uv = base.attributes.uv;
    const A = (k) => new THREE.InstancedBufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', A(3)); g.setAttribute('iSz', A(4)); g.setAttribute('iA', A(4)); g.setAttribute('iB', A(4));
    g.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag(mode),
      uniforms: { uAtlas: { value: atlasTex }, uRamp: { value: rampTex }, uNoise: { value: noiseTex }, uTime: { value: 0 },
        uSmA: { value: new V3(...smokeA) }, uSmB: { value: new V3(...smokeB) }, uFlow: { value: mode === 'smoke' ? smokeFlow : flow }, uNz: { value: mode === 'smoke' ? 1 : noiseAmt }, uHi: { value: hiMask },
        uCamR: { value: new V3(1, 0, 0) }, uCamU: { value: new V3(0, 1, 0) } },
      transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = mode === 'smoke' ? 18 : mode === 'deep' ? 19 : mode === 'fire' ? 20 : 22;
    scene.add(mesh);
    return { g, mat, mesh, n, list: [], mode };
  }
  const fire = makePool(max, 'fire'), deep = makePool(maxDeep, 'deep'), smoke = makePool(maxSmoke, 'smoke'), glow = makePool(maxGlow, 'glow');
  const pools = [smoke, deep, fire, glow];

  // ─────────── ánh lửa hắt (1 đèn điểm, chập chờn) ───────────
  const light = new THREE.PointLight(lightColor, 0, 10, 1.4);
  scene.add(light);
  const lightState = { e: 0, goal: 0, pos: new V3(), hold: 0 };

  const E = { k: 1, time: 0, ramp: addRamp, rampIdx, cellIdx, setAtlas, noise: { vn, fbm, sm }, stats: { fire: 0, smoke: 0, glow: 0, peak: 0 } };
  const camR = new V3(), camU = new V3(), camFwd = new V3(), _v = new V3();

  /**
   * o: { layer: 'fire'|'smoke'|'glow', cell, pos, vel, acc, drag, size:[w,h] | s, sz(u)→hệ số cỡ, rot, spin, life,
   *      heat (~1 lửa thường, 1.3 trắng nóng), pal, dens, occ (che sáng 0..1), erode, flat, align, stretch, buoy, fn(p, dt, u), delay }
   */
  E.spawn = function (o) {
    const P = o.layer === 'smoke' ? smoke : o.layer === 'glow' ? glow : o.layer === 'deep' ? deep : fire;
    // 09/12 chống nặng: trần số hạt co theo chất lượng E.k (máy chậm → ít hạt hơn, kể cả hạt sinh theo nhịp không qua E.count);
    // riêng khói/quầng (tấm to, tốn điểm ảnh nhất) co mạnh hơn
    const cap = P === smoke || P === glow ? P.n * Math.max(0.25, E.k * E.k) : P.n * Math.max(0.35, E.k);
    if (P.list.length >= cap) return null;
    const s = o.size || [o.s || 1, o.s || 1];
    const p = {
      cell: typeof o.cell === 'string' ? (groups[o.cell] ? groups[o.cell][(Math.random() * groups[o.cell].length) | 0] : (cellIdx[o.cell] ?? 0)) : (o.cell || 0),
      pos: o.pos ? o.pos.clone() : new V3(), vel: o.vel ? o.vel.clone() : new V3(), acc: o.acc || null,
      drag: o.drag || 0, w: s[0], h: s[1], sz: o.sz || null, rot: o.rot ?? (o.align ? 0 : (typeof o.cell === 'string' && /^(wisp|jet|drop|trail)/.test(o.cell)) ? (Math.random() - 0.5) * 0.3 : Math.random() * 6.283), spin: o.spin || 0,
      life: o.life || 1, t: 0, heat: o.heat ?? 1, pal: typeof o.pal === 'string' ? (rampIdx[o.pal] ?? 0) : (o.pal || 0),
      dens: o.dens ?? 1, occ: o.occ ?? (P === smoke ? 1 : 0.35), erode: o.erode ?? (P === smoke ? 0.7 : 0.85), seed: Math.random(),
      flat: o.flat ? 1 : 0, align: !!o.align, stretch: o.stretch || 0, buoy: o.buoy || 0, fn: o.fn || null, delay: o.delay || 0, scl: 1,
    };
    P.list.push(p);
    return p;
  };
  E.count = (n) => Math.max(1, Math.round(n * E.k));
  /** lấy 1 ô ngẫu nhiên trong nhóm (để 2 lớp dùng CÙNG 1 hình) */
  E.pick = (g) => groups[g] ? groups[g][(Math.random() * groups[g].length) | 0] : (cellIdx[g] ?? 0);
  E.camR = camR; E.camU = camU;   // trục phải / lên của camera (cập nhật mỗi khung)
  E.camPos = () => camera.position;
  /** ánh lửa hắt lên đất/cây: e = cường độ, giữ trong hold giây rồi tắt dần */
  E.light = (pos, e = 6, hold = 0.2) => { lightState.pos.copy(pos); lightState.goal = Math.max(lightState.goal, e); lightState.hold = Math.max(lightState.hold, hold); };
  E.clear = () => pools.forEach(P => P.list.length = 0);
  /** xoá hết hạt + huỷ mọi hẹn giờ đang chạy (dùng ở trang thử khi đổi hoạ tiết) */
  E.reset = () => { pools.forEach(P => P.list.length = 0); timers.length = 0; hooks.forEach(h => h.reset && h.reset()); };
  /** móc thêm cho từng hệ (vd đá 3D của hệ Đất): { tick(dt), reset(), visible(v) } — chạy mỗi khung sau đồng hồ */
  const hooks = [];
  E.scene = scene;
  E.addHook = (h) => { hooks.push(h); return h; };
  /** bật/tắt cả bộ (trang thử nhiều hệ: chỉ hiện hệ đang xem) */
  E.setVisible = (v) => { pools.forEach(P => P.mesh.visible = v); hooks.forEach(h => h.visible && h.visible(v)); if (!v) { lightState.goal = 0; lightState.e = 0; light.intensity = 0; } };
  E.lightObj = light;

  function upload(P, dt) {
    const L = P.list;
    if (P === smoke && L.length > 1) {
      for (const p of L) p._d = _v.copy(p.pos).sub(camera.position).dot(camFwd);
      L.sort((a, b) => b._d - a._d);
    }
    const aP = P.g.attributes.iPos.array, aS = P.g.attributes.iSz.array, aA = P.g.attributes.iA.array, aB = P.g.attributes.iB.array;
    let j = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i];
      if (p.delay > 0) { p.delay -= dt; L[j++] = p; continue; }
      p.t += dt;
      if (p.t >= p.life) continue;
      const u = p.t / p.life;
      if (p.fn) p.fn(p, dt, u);
      if (p.acc) p.vel.addScaledVector(p.acc, dt);
      if (p.buoy) p.vel.y += p.buoy * (0.3 + u * 1.7) * dt;
      if (p.drag) p.vel.multiplyScalar(Math.exp(-p.drag * dt));
      p.pos.addScaledVector(p.vel, dt);
      p.rot += p.spin * dt;
      L[j++] = p;
      const k = j - 1;
      let rot = p.rot, sh = 1;
      if ((p.align || p.stretch) && !p.flat) {
        const sx = p.vel.dot(camR), sy = p.vel.dot(camU), sp = Math.hypot(sx, sy);
        if (p.align && sp > 0.05) rot = Math.atan2(sy, sx) - Math.PI / 2 + p.rot;
        if (p.stretch) sh = 1 + Math.min(2.5, sp * p.stretch);
      }
      const g = p.sz ? p.sz(u) : 1;
      aP[k * 3] = p.pos.x; aP[k * 3 + 1] = p.pos.y; aP[k * 3 + 2] = p.pos.z;
      aS[k * 4] = p.w * g * p.scl; aS[k * 4 + 1] = p.h * g * sh * p.scl; aS[k * 4 + 2] = rot; aS[k * 4 + 3] = p.flat;
      aA[k * 4] = p.cell; aA[k * 4 + 1] = u; aA[k * 4 + 2] = p.heat; aA[k * 4 + 3] = p.pal;
      aB[k * 4] = P === glow ? p.dens * (1 - u) * Math.min(1, u * 12) : p.dens; aB[k * 4 + 1] = p.occ; aB[k * 4 + 2] = p.seed; aB[k * 4 + 3] = p.erode;
    }
    for (let i = 0; i < j; i++) if (L[i].delay > 0) { aS[i * 4] = 0; aS[i * 4 + 1] = 0; }
    L.length = j;
    P.g.instanceCount = j;
    for (const n of ['iPos', 'iSz', 'iA', 'iB']) P.g.attributes[n].needsUpdate = true;
  }

  // ─────────── đồng hồ riêng ───────────
  const timers = [];
  E.wait = (s) => new Promise(r => timers.push({ t: 0, dur: Math.max(0, s), fn: null, done: r }));
  E.tween = (s, fn) => new Promise(r => timers.push({ t: 0, dur: Math.max(0.001, s), fn, done: r }));
  E.every = (s, dur, fn) => { let acc = s; return E.tween(dur, (u, dt) => { acc += dt; while (acc >= s) { acc -= s; fn(u); } }); };

  onTick((dt) => {
    E.time += dt;
    for (let i = timers.length - 1; i >= 0; i--) {
      const tm = timers[i]; tm.t += dt;
      const u = Math.min(1, tm.t / tm.dur || 1);
      if (tm.fn) tm.fn(u, dt);
      if (tm.t >= tm.dur) { timers.splice(i, 1); tm.done(); }
    }
    for (const h of hooks) h.tick && h.tick(dt);
    camera.updateMatrixWorld();
    camR.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
    camU.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
    camFwd.setFromMatrixColumn(camera.matrixWorld, 2).normalize().negate();
    for (const P of pools) {
      const U = P.mat.uniforms; U.uCamR.value.copy(camR); U.uCamU.value.copy(camU); U.uTime.value = E.time;
      upload(P, dt);
    }
    if (lightState.hold > 0) lightState.hold -= dt; else lightState.goal *= Math.exp(-dt / 0.25);
    lightState.e += (lightState.goal - lightState.e) * (1 - Math.exp(-dt / (lightState.goal > lightState.e ? 0.05 : 0.3)));
    light.position.copy(lightState.pos); light.position.y += 0.6;
    light.intensity = lightState.e * (1 + 0.12 * Math.sin(E.time * 23) + 0.08 * Math.sin(E.time * 37));
    // (đèn luôn bật, chỉ đổi cường độ: bật/tắt đèn làm game phải dịch lại shader → giật)
    E.stats.fire = fire.list.length + deep.list.length; E.stats.smoke = smoke.list.length; E.stats.glow = glow.list.length;
    E.stats.peak = Math.max(E.stats.peak, E.stats.fire + E.stats.smoke + E.stats.glow);
  });
  return E;
}
