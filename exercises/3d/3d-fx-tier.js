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
/** Gắn hiệu ứng bám người theo hệ (hệ chưa có hiệu ứng riêng thì bỏ qua) */
export function applyStatus(type, T, dur, s = 1) {
  const fn = STATUS[type];
  return fn && dur > 0 ? fn(T, dur, s) : Promise.resolve();
}
export const TIER = { TIER_FX, pushBack, applyStatus };
