/**
 * 3d-fx-tier.js — QUY TẮC HIỆU ỨNG THEO HẠNG CHIÊU (thống nhất 27/11), dùng chung cho mọi hệ.
 *
 *            | Kiểu hoạ tiết         | Thời gian        | Vùng ảnh hưởng              | Địch phản ứng
 *  Nhẹ       | hạt mềm (bản 1)       | ~1–1,4 giây      | quanh địch ~1,5 m            | nháy màu, giật nhẹ
 *  Vừa       | hạt mềm, dày hơn      | ~2–2,5 giây      | quanh địch ~3 m              | BỊ ĐẨY LÙI rõ rồi bước về chỗ
 *  Nặng      | chân thực (đốm mềm)   | ~2,5–3 giây      | nửa sân, cảnh tối nhẹ        | đẩy lùi + HIỆU ỨNG BÁM NGƯỜI 2–3 giây sau khi chiêu xong
 *  Mega      | chân thực, nhiều lớp  | 1 giây tiến hoá + 3–3,5 giây | cả sân, tối hẳn, đổi góc camera | hất tung + đẩy lùi + bám người
 * Hiệu ứng dày nhất ở chỗ địch, nhạt dần ra xa. Hiệu ứng bám người CHỈ ĐỂ NHÌN (không trừ thêm máu).
 * Sửa số trong TIER_FX là mọi chiêu đổi theo.
 */
import { THREE } from './3d-core.js';
import { tween, emit } from './3d-skill.js';
import { SOFT } from './3d-fx-soft.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rnd = (a, b) => a + Math.random() * (b - a);
const C = c => new THREE.Color(c);

export const TIER_FX = {
  light:  { area: 1.5, push: 0,   pushHold: 0,   status: 0,   dim: 0 },
  medium: { area: 3,   push: 1.0, pushHold: 0.35, status: 0,  dim: 0 },
  heavy:  { area: 5,   push: 1.3, pushHold: 0.45, status: 2.6, dim: 0.35 },
  mega:   { area: 8,   push: 1.6, pushHold: 0.5, status: 3.2, dim: 0.6 },
};

/**
 * Đẩy lùi: địch trượt ra sau theo hướng đòn (bụi theo vết trượt), đứng khựng, rồi bước từng bước về chỗ cũ.
 * T: PkmSprite bị đánh · dir: hướng đòn (Vector3 nằm ngang) · dist: mét.
 */
export async function pushBack(T, dir, dist = 1, hold = 0.35) {
  if (!dist) return;
  const d = V(dir.x, 0, dir.z).normalize();
  const dustAt = () => V(T.group.position.x + T.body.position.x, T.group.position.y + 0.05, T.group.position.z + T.body.position.z);
  await tween(0.28, k => {
    const e = 1 - Math.pow(1 - k, 3);
    T.body.position.set(d.x * dist * e, T.body.position.y, d.z * dist * e);
    T.squash.set(1.15, 0.88);
    if (Math.random() < 0.7) emit({ pos: dustAt(), count: 2, speed: [0.4, 1.2], dir: V(-d.x, 0.6, -d.z), cone: 0.6, colors: [C('#c9b08a'), C('#a8916e')], life: [0.4, 0.7], size: [0.35, 0.7], drag: 2 });
  });
  await tween(hold, () => { T.squash.set(1 + Math.sin(Date.now() * 0.05) * 0.04, 1); });
  // bước về: 2–3 nhịp nhún
  const steps = 3;
  await tween(0.55, k => {
    const e = k * k * (3 - 2 * k), hop = Math.abs(Math.sin(k * Math.PI * steps)) * 0.12;
    T.body.position.set(d.x * dist * (1 - e), hop, d.z * dist * (1 - e));
    T.squash.set(1 - hop * 0.6, 1 + hop * 0.8);
  });
  T.body.position.set(0, 0, 0); T.squash.set(1, 1);
}

// ═════════════════════════ HIỆU ỨNG BÁM NGƯỜI (chỉ để nhìn) ═════════════════════════
const FIRE_GLOW = [C('#ff7a1a'), C('#ffa52e'), C('#ffc24a')];
const FIRE_DEEP = [C('#c2280a'), C('#e0400e'), C('#a81e06')];
const STATUS = {
  /** Lửa: cháy âm ỉ — đốm lửa mềm bốc từ thân, tàn lửa, khói mỏng, nhuốm cam nhấp nháy */
  fire(T, dur, s = 1) {
    return tween(dur, k => {
      const c = T.worldCenter(V()), w = Math.max(0.3, T.width * 0.35), f = 1 - k * 0.7;
      if (Math.random() < 0.7 * f) SOFT.softEmit({ pos: V(c.x + rnd(-w, w), c.y - T.height * 0.25 + rnd(0, T.height * 0.4), c.z + rnd(-w, w) * 0.5), count: 1, dir: V(0, 1, 0), cone: 0.3, speed: [0.8, 1.6], colors: FIRE_GLOW, life: [0.35, 0.6], size: [0.35 * s, 0.75 * s], drag: 1.5, gravity: -2, hot: 0.65, peak: 0.85 });
      if (Math.random() < 0.35 * f) SOFT.softEmit({ pos: V(c.x + rnd(-w, w), c.y - T.height * 0.2, c.z), count: 1, add: false, dir: V(0, 1, 0), cone: 0.3, speed: [0.8, 1.4], colors: FIRE_DEEP, life: [0.4, 0.6], size: [0.45 * s, 0.9 * s], gravity: -2, hot: 0.5, peak: 0.8 });
      if (Math.random() < 0.25) emit({ pos: c, spread: w, count: 1, speed: [0.5, 1.5], dir: V(0, 1, 0), cone: 0.6, colors: [C('#ffd84a'), C('#ff9a2a')], life: [0.5, 0.9], size: [0.08, 0], gravity: -1.5 });
      if (Math.random() < 0.05 * f) T.flash([1.8, 1.2, 0.85], 0.08);
    });
  },
};

// ── 17 hệ còn lại (28/11): mềm, nhẹ máy, nhạt dần trong 2–3 giây ──
/** Chạy fn mỗi khung hình trong dur giây; fn nhận (c tâm thân, w nửa bề ngang, h chiều cao, f độ đậm 1→0, dt) */
function linger(T, dur, fn, end) {
  return tween(dur, (k, dt) => {
    const c = T.worldCenter(V()), w = Math.max(0.3, T.width * 0.38), h = Math.max(0.6, T.height);
    const f = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    fn(c, w, h, f * 1.45, dt, k); // ×1.45: dày hạt hơn, rõ hơn
  }).then(() => end && end());
}
/** Vài sprite bay vòng quanh đầu / thân (sao choáng, vòng tâm linh, bọ…) */
function orbiters(T, n, map, cols, size, o = {}) {
  const L = LFX();
  const list = [];
  for (let i = 0; i < n; i++) list.push(L.spr(map(), cols[i % cols.length], 0.01, { add: o.add !== false, opacity: 0, rot: rnd(0, 6) }));
  return {
    update(c, w, h, f, k) {
      list.forEach((sp, i) => {
        const a = Core_time() * (o.speed || 4) + i / n * Math.PI * 2;
        const r = (o.r || 1) * w * (1 + 0.15 * Math.sin(Core_time() * 6 + i));
        const y = (o.y == null ? c.y + h * 0.55 : c.y + h * o.y) + Math.sin(Core_time() * 5 + i * 2) * 0.08 * h * (o.bob || 1);
        sp.position.set(c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r * 0.6);
        sp.scale.setScalar(size * (0.85 + 0.15 * Math.sin(Core_time() * 9 + i)));
        sp.material.opacity = Math.min(1, k * 8, f);
        if (o.spin) sp.material.rotation += 0.08;
      });
    },
    kill() { list.forEach(sp => L.kill(sp)); },
  };
}
let _L = null, _time = () => performance.now() / 1000;
const LFX = () => _L;
const Core_time = () => _time();
/** 3d-skill-light.js gọi để đưa bộ công cụ vào (tránh vòng import) */
export function bindStatusKit(L, timeFn) { _L = L; if (timeFn) _time = timeFn; }
const softRise = (c, w, h, cols, s, add = true) => SOFT.softEmit({ pos: V(c.x + rnd(-w, w), c.y - h * 0.3 + rnd(0, h * 0.4), c.z + rnd(-w, w) * 0.5), count: 1, add, dir: V(0, 1, 0), cone: 0.35, speed: [0.6, 1.3], colors: cols, life: [0.4, 0.7], size: [0.3 * s, 0.7 * s], drag: 1.5, gravity: -1.5, hot: 0.45, peak: 0.8 });

Object.assign(STATUS, {
  /** Thường: choáng — sao vàng xoay trên đầu */
  normal(T, dur, s = 1) {
    const L = LFX(); if (!L) return Promise.resolve();
    const o = orbiters(T, 3, () => L.tex('star'), [C('#ffe27a'), C('#ffffff')], 0.35 * s, { r: 0.9, speed: 5, spin: true });
    return linger(T, dur, (c, w, h, f, dt, k) => { o.update(c, w, h, f, k); if (Math.random() < 0.04 * f) T.squash.set(1.04, 0.97); }, () => o.kill());
  },
  /** Nước: ướt sũng — giọt nước nhỏ xuống, bọt nổi lên, ánh xanh */
  water(T, dur, s = 1) {
    return linger(T, dur, (c, w, h, f) => {
      if (Math.random() < 0.6 * f) emit({ pos: V(c.x + rnd(-w, w), c.y + rnd(-h * 0.1, h * 0.35), c.z + rnd(-w, w) * 0.5), count: 1, speed: [0.05, 0.3], colors: [C('#7fd4ff'), C('#cfefff')], life: [0.5, 0.8], size: [0.12 * s, 0.04], gravity: 9 });
      if (Math.random() < 0.15 * f && LFX()) { const L = LFX(), b = L.spr(L.tex('bubble'), C('#bfeaff'), 0.01, { add: false }); b.position.set(c.x + rnd(-w, w), c.y - h * 0.2, c.z + rnd(-w, w) * 0.4); const sz = rnd(0.12, 0.22) * s; tween(0.7, kk => { b.position.y += 0.012; b.scale.setScalar(sz * Math.sin(kk * Math.PI)); }).then(() => L.kill(b)); }
      if (Math.random() < 0.04 * f) T.flash([1, 1.5, 2.3], 0.08);
    });
  },
  /** Điện: tê liệt — tia lửa điện lách tách, giật run, nháy vàng */
  electric(T, dur, s = 1) {
    return linger(T, dur, (c, w, h, f) => {
      if (Math.random() < 0.35 * f) { const p = V(c.x + rnd(-w, w), c.y + rnd(-h * 0.3, h * 0.4), c.z + rnd(-w, w) * 0.5); emit({ pos: p, count: 5, speed: [1.5, 3.5], colors: [C('#fff27a'), C('#ffffff'), C('#ffd400')], life: [0.08, 0.18], size: [0.1 * s, 0] }); LFX() && LFX().glint(p, C('#fff7b0'), 0.35 * s, 0.12); }
      if (Math.random() < 0.12 * f) { T.body.position.x = rnd(-0.04, 0.04); T.flash([2.2, 2.1, 1], 0.06); } else T.body.position.x *= 0.6;
    }, () => { T.body.position.x = 0; });
  },
  /** Cỏ: hạt hút sức — chồi lá xoay quanh, đốm xanh rút lên */
  grass(T, dur, s = 1) {
    const L = LFX(); if (!L) return Promise.resolve();
    const o = orbiters(T, 4, () => L.tex('leaf'), [C('#7fdc4a'), C('#b6ff7a')], 0.3 * s, { r: 1.1, speed: 3, y: 0.15, spin: true, add: false });
    return linger(T, dur, (c, w, h, f, dt, k) => {
      o.update(c, w, h, f, k);
      if (Math.random() < 0.35 * f) emit({ pos: V(c.x + rnd(-w, w), c.y + rnd(-h * 0.2, h * 0.3), c.z + rnd(-w, w) * 0.5), count: 1, speed: [0.4, 0.9], dir: V(0, 1, 0), cone: 0.4, colors: [C('#9cff6a'), C('#e4ffb0')], life: [0.5, 0.8], size: [0.14 * s, 0], gravity: -1 });
    }, () => o.kill());
  },
  /** Băng: đóng băng một phần — hơi lạnh, lấp lánh, ánh xanh lạnh */
  ice(T, dur, s = 1) {
    return linger(T, dur, (c, w, h, f) => {
      const L = LFX();
      if (L && Math.random() < 0.12 * f) L.dustPuff(V(c.x + rnd(-w, w), c.y - h * 0.3, c.z + rnd(-w, w) * 0.5), 0.5 * s, 1, '#d8f2ff');
      if (L && Math.random() < 0.18 * f) L.glint(V(c.x + rnd(-w, w), c.y + rnd(-h * 0.3, h * 0.45), c.z + rnd(-w, w) * 0.5), C('#e8fbff'), rnd(0.25, 0.45) * s, 0.35);
      if (Math.random() < 0.05 * f) T.flash([1.4, 2, 2.6], 0.1);
    });
  },
  /** Giác Đấu: choáng sau cú đấm — sao cam xoay + nhói đỏ */
  fighting(T, dur, s = 1) {
    const L = LFX(); if (!L) return Promise.resolve();
    const o = orbiters(T, 3, () => L.tex('star'), [C('#ffb347'), C('#ffffff')], 0.32 * s, { r: 0.8, speed: 6, spin: true });
    return linger(T, dur, (c, w, h, f, dt, k) => { o.update(c, w, h, f, k); if (Math.random() < 0.05 * f) T.flash([2.2, 1.3, 1], 0.08); }, () => o.kill());
  },
  /** Độc: trúng độc — bong bóng tím sủi lên, nháy tím */
  poison(T, dur, s = 1) {
    return linger(T, dur, (c, w, h, f) => {
      const L = LFX();
      if (L && Math.random() < 0.25 * f) { const b = L.spr(L.tex('bubble'), Math.random() < 0.5 ? C('#c86cff') : C('#9b4fc0'), 0.01, { add: false }); b.position.set(c.x + rnd(-w, w), c.y + rnd(-h * 0.2, h * 0.3), c.z + rnd(-w, w) * 0.4); const sz = rnd(0.12, 0.25) * s; tween(0.8, kk => { b.position.y += 0.01; b.scale.setScalar(sz * Math.min(1, kk * 4)); b.material.opacity = 1 - kk * kk; }).then(() => { emit({ pos: b.position, count: 3, speed: [0.4, 1], colors: [C('#c86cff'), C('#f0b0ff')], life: [0.15, 0.3], size: [0.08, 0] }); L.kill(b); }); }
      if (Math.random() < 0.05 * f) T.flash([1.8, 1, 2.3], 0.1);
    });
  },
  /** Đất: bụi bám — bụi cuộn dưới chân, sỏi lả tả */
  ground(T, dur, s = 1) {
    return linger(T, dur, (c, w, h, f) => {
      const L = LFX();
      if (L && Math.random() < 0.12 * f) L.dustPuff(V(c.x + rnd(-w, w), c.y - h * 0.35, c.z + rnd(-w, w) * 0.5), 0.6 * s, 1);
      if (Math.random() < 0.25 * f) emit({ pos: V(c.x + rnd(-w, w), c.y + rnd(0, h * 0.4), c.z + rnd(-w, w) * 0.5), count: 1, speed: [0.1, 0.4], colors: [C('#a88b5e'), C('#7d6644')], life: [0.5, 0.7], size: [0.1 * s, 0.06], gravity: 9 });
    });
  },
  /** Bay: gió cuốn — luồng gió trắng xoáy quanh thân, lông vũ bay */
  flying(T, dur, s = 1) {
    const L = LFX(); if (!L) return Promise.resolve();
    const o = orbiters(T, 5, () => L.tex('smoke'), [C('#ffffff'), C('#e6efff')], 0.45 * s, { r: 1.2, speed: 7, y: 0.2, add: false, bob: 2 });
    return linger(T, dur, (c, w, h, f, dt, k) => {
      o.update(c, w, h, f * 0.6, k);
      if (Math.random() < 0.04 * f) { const fe = L.spr(L.tex('feather'), C('#ffffff'), 0.3 * s, { add: false, rot: rnd(0, 6) }); fe.position.set(c.x + rnd(-w, w), c.y + h * 0.4, c.z); tween(0.9, kk => { fe.position.y -= 0.012; fe.position.x += Math.sin(kk * 9) * 0.01; fe.material.opacity = 1 - kk; }).then(() => L.kill(fe)); }
    }, () => o.kill());
  },
  /** Siêu Linh: rối loạn — vòng sáng hồng xoay trên đầu + đốm lấp lánh */
  psychic(T, dur, s = 1) {
    const L = LFX(); if (!L) return Promise.resolve();
    const o = orbiters(T, 4, () => L.tex('star'), [C('#ff8fd0'), C('#d6a0ff')], 0.22 * s, { r: 0.7, speed: 4 });
    const ring = L.spr(L.TXring(), C('#ff7ac8'), 0.01, { opacity: 0 });
    return linger(T, dur, (c, w, h, f, dt, k) => {
      o.update(c, w, h, f, k);
      ring.position.set(c.x, c.y + h * 0.62, c.z); ring.scale.setScalar(w * 2.4 * (1 + 0.1 * Math.sin(Core_time() * 6))); ring.material.opacity = 0.6 * f * Math.min(1, k * 8); ring.material.rotation += 0.05;
      if (Math.random() < 0.04 * f) T.flash([2.2, 1.4, 2.4], 0.08);
    }, () => { o.kill(); L.kill(ring); });
  },
  /** Bọ: bầy bọ đốm sáng vo ve quanh thân */
  bug(T, dur, s = 1) {
    const L = LFX(); if (!L) return Promise.resolve();
    const o = orbiters(T, 6, () => L.TXglow(), [C('#c8f05a'), C('#9be15d')], 0.16 * s, { r: 1.1, speed: 9, y: 0.25, bob: 3 });
    return linger(T, dur, (c, w, h, f, dt, k) => o.update(c, w, h, f, k), () => o.kill());
  },
  /** Đá: sỏi đá rơi lả tả + bụi */
  rock(T, dur, s = 1) {
    return linger(T, dur, (c, w, h, f) => {
      const L = LFX();
      if (Math.random() < 0.2 * f) emit({ pos: V(c.x + rnd(-w, w), c.y + h * 0.5, c.z + rnd(-w, w) * 0.5), count: 1, speed: [0.1, 0.3], colors: [C('#b8a27a'), C('#8c7752')], life: [0.5, 0.7], size: [0.14 * s, 0.1], gravity: 10 });
      if (L && Math.random() < 0.06 * f) L.dustPuff(V(c.x + rnd(-w, w), c.y - h * 0.35, c.z), 0.5 * s, 1);
    });
  },
  /** Ma: bị ám — khói tím đen cuộn lên, lửa ma tím */
  ghost(T, dur, s = 1) {
    return linger(T, dur, (c, w, h, f) => {
      const L = LFX();
      if (L && Math.random() < 0.18 * f) { const m = L.spr(L.tex('smoke'), Math.random() < 0.5 ? C('#2b1640') : C('#4a2470'), 0.01, { add: false, opacity: 0.8, rot: rnd(0, 6) }); m.position.set(c.x + rnd(-w, w), c.y - h * 0.2, c.z + rnd(-w, w) * 0.4); const s0 = rnd(0.4, 0.7) * s; tween(0.9, kk => { m.position.y += 0.012; m.scale.setScalar(s0 * (0.6 + kk)); m.material.opacity = 0.75 * (1 - kk); m.material.rotation += 0.02; }).then(() => L.kill(m)); }
      if (Math.random() < 0.4 * f) softRise(c, w, h, [C('#8f5cff'), C('#b98cff')], s * 0.7);
      if (Math.random() < 0.04 * f) T.flash([1, 0.7, 1.8], 0.1);
    });
  },
  /** Rồng: hào quang rồng xanh tím bốc lên */
  dragon(T, dur, s = 1) {
    return linger(T, dur, (c, w, h, f) => {
      if (Math.random() < 0.55 * f) softRise(c, w, h, [C('#5a7bff'), C('#8a5aff'), C('#4ad8ff')], s);
      if (Math.random() < 0.04 * f) T.flash([1.3, 1.2, 2.4], 0.08);
    });
  },
  /** Bóng Tối: bị bóng tối bủa vây — khói đen cuộn sát thân */
  dark(T, dur, s = 1) {
    return linger(T, dur, (c, w, h, f) => {
      const L = LFX();
      if (L && Math.random() < 0.22 * f) { const m = L.spr(L.tex('smoke'), Math.random() < 0.5 ? C('#140d1c') : C('#2a1d33'), 0.01, { add: false, opacity: 0.85, rot: rnd(0, 6) }); const a = rnd(0, 6.28); m.position.set(c.x + Math.cos(a) * w, c.y + rnd(-h * 0.3, h * 0.3), c.z + Math.sin(a) * w * 0.5); const s0 = rnd(0.45, 0.8) * s; tween(0.8, kk => { m.scale.setScalar(s0 * (0.6 + kk * 0.8)); m.material.opacity = 0.8 * Math.sin(kk * Math.PI); m.material.rotation += 0.03; }).then(() => L.kill(m)); }
      if (Math.random() < 0.04 * f) T.flash([0.7, 0.6, 0.9], 0.1);
    });
  },
  /** Thép: mảnh kim loại loé sáng + tia lửa ma sát */
  steel(T, dur, s = 1) {
    return linger(T, dur, (c, w, h, f) => {
      const L = LFX();
      if (L && Math.random() < 0.15 * f) L.glint(V(c.x + rnd(-w, w), c.y + rnd(-h * 0.3, h * 0.45), c.z + rnd(-w, w) * 0.5), C('#ffffff'), rnd(0.3, 0.5) * s, 0.25);
      if (Math.random() < 0.2 * f) emit({ pos: V(c.x + rnd(-w, w), c.y + rnd(-h * 0.2, h * 0.3), c.z), count: 3, speed: [1.5, 3], colors: [C('#fff6d8'), C('#ffd27a')], life: [0.15, 0.3], size: [0.08 * s, 0], gravity: 8 });
    });
  },
  /** Tiên: lấp lánh hồng + tim nhỏ bay lên */
  fairy(T, dur, s = 1) {
    return linger(T, dur, (c, w, h, f) => {
      const L = LFX();
      if (L && Math.random() < 0.15 * f) L.glint(V(c.x + rnd(-w, w), c.y + rnd(-h * 0.3, h * 0.5), c.z + rnd(-w, w) * 0.5), C('#ffd0ec'), rnd(0.25, 0.45) * s, 0.35);
      if (L && Math.random() < 0.06 * f) { const ht = L.spr(L.tex('heart'), C('#ff8fcf'), 0.01, { add: false }); ht.position.set(c.x + rnd(-w, w), c.y, c.z); const sz = rnd(0.2, 0.3) * s; tween(0.9, kk => { ht.position.y += 0.012; ht.scale.setScalar(sz * Math.min(1, kk * 5)); ht.material.opacity = 1 - kk * kk; }).then(() => L.kill(ht)); }
    });
  },
});

/** Gắn hiệu ứng bám người theo hệ (hệ chưa có hiệu ứng riêng thì bỏ qua) */
export function applyStatus(type, T, dur, s = 1) {
  const fn = STATUS[type];
  return fn && dur > 0 ? fn(T, dur, s * 1.5) : Promise.resolve(); // hiệu ứng bám to hơn cho dễ thấy
}
export const TIER = { TIER_FX, pushBack, applyStatus };
