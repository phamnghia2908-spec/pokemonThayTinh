/**
 * 3d-tree-spice.js — "GIA VỊ" KẾ THỪA 3 LỚP (thầy chốt 11/12/2026)
 *
 *   Nhẹ  → HOẠ TIẾT  (motif): nét nhỏ rắc lên chiêu trên — 8 kiểu theo khuôn chiêu Nhẹ (18 hệ dùng chung khuôn → hệ nào cũng có)
 *          claw vết rạch · combo loé chớp liên tiếp · dive sao băng lao dốc · glide dải uốn lượn ·
 *          orb cầu to xoắn · volley loạt đạn nhỏ · rain mũi tên / mưa rơi · swarm đốm bay chập chờn
 *   Vừa  → HÌNH DÁNG (shape): cách xếp vụ nổ / đường đi — cone dồn 1 điểm toé nón · pincer gọng kìm khép · line thành luồng · ring thành vòng
 *          (mỗi chiêu Vừa khai báo R.shapeTag; chưa khai báo thì đoán theo khuôn)
 *   Nặng → HÌNH THỨC (form): self tự thân lao vào · launch đứng xa phóng tới (R.formTag; chưa có thì theo cận / xa)
 *
 *  Vừa nhận hoạ tiết · Nặng nhận hoạ tiết + hình dáng · Mega nhận cả 3 (+ logic riêng của Mega).
 *  LÕI ~70% / GIA VỊ ~30%: gia vị chỉ rắc ở 4 điểm cố định — gather (gồng) · travel (đường đi) · impact (nổ) · after (hậu chấn);
 *  không bao giờ thay động tác chính. Chỉ dùng nét vẽ của hệ (c.art) → hệ nào cũng chạy, màu đúng hệ.
 *  Không có chiêu dưới (trang thử "không kế thừa") → spice rỗng: các hàm không làm gì.
 */
import { THREE } from './3d-core.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);

export const MOTIF_VN = { claw: 'vết rạch', combo: 'loé chớp liên tiếp', dive: 'sao băng lao dốc', glide: 'dải uốn lượn', orb: 'cầu xoắn',
  volley: 'loạt đạn nhỏ', rain: 'mưa rơi từ trời', swarm: 'đốm bay chập chờn' };
export const SHAPE_TAG_VN = { cone: 'dồn 1 điểm, toé nón', pincer: 'gọng kìm khép lại', line: 'thành luồng', ring: 'thành vòng bao' };
export const FORM_VN = { self: 'tự thân lao vào', launch: 'đứng xa phóng tới' };

/** khuôn chiêu Nhẹ → hoạ tiết */
export function motifOf(L) {
  if (!L) return null;
  if (L.shapeKey === 'melee') return ['claw', 'combo', 'dive'].includes(L.params?.contact) ? L.params.contact : 'claw';
  return ['glide', 'orb', 'volley', 'rain', 'swarm'].includes(L.shapeKey) ? L.shapeKey : 'orb';
}
/** chiêu Vừa → hình dáng */
export function shapeTagOf(M) {
  if (!M) return null;
  if (M.shapeTag) return M.shapeTag;
  if (M.shapeKey === 'beam') return 'line';
  if (M.shapeKey === 'wallroll') return 'ring';
  if (M.shapeKey === 'melee' && M.params?.contact === 'sweep') return 'pincer';
  return 'cone';
}
/** chiêu Nặng → hình thức */
export function formOf(H) { if (!H) return null; return H.formTag || (H.side === 'melee' ? 'self' : 'launch'); }

/** parts = { 1: {R}, 2: {R}, 3: {R} } → gia vị cho chiêu hạng `tier` (chỉ lấy các hàng DƯỚI nó) */
export function makeSpice(c, parts = {}, tier = c.tier) {
  const motif = tier > 1 ? motifOf(parts[1] && parts[1].R) : null;
  const shape = tier > 2 ? shapeTagOf(parts[2] && parts[2].R) : null;
  const form = tier > 3 ? formOf(parts[3] && parts[3].R) : null;
  const { art, E, A, T, dir } = c;
  const big = tier >= 4 ? 1.5 : tier >= 3 ? 1.2 : 1;
  const S = {
    motif, shape, form,
    describe() { return [motif && 'hoạ tiết: ' + MOTIF_VN[motif], shape && 'hình dáng: ' + SHAPE_TAG_VN[shape], form && 'hình thức: ' + FORM_VN[form]].filter(Boolean).join(' · '); },

    // ───── HOẠ TIẾT ─────
    /** lúc GỒNG quanh pos() trong dur giây */
    gather(pos, dur = 0.6) {
      if (!motif || c.mini) return;
      if (motif === 'swarm') { const n = 5; for (let i = 0; i < n; i++) { const ph = (i / n) * Math.PI * 2; E.tween(dur, (u) => { const p = pos(), a = ph + u * 9, r = 0.55 + 0.15 * Math.sin(u * 7 + i); art.mote(p.clone().add(V(Math.cos(a) * r, Math.sin(a * 1.3) * 0.25, Math.sin(a) * r * 0.6)), 0.38, { ph: i }); }); } }
      else if (motif === 'orb') { E.tween(dur, (u) => { const p = pos(), a = u * 12; art.mote(p.clone().add(V(Math.cos(a) * 0.6, 0.1, Math.sin(a) * 0.4)), 0.55, { ph: 1 }); }); }
      else if (motif === 'combo') { for (let i = 0; i < 3; i++) E.wait(dur * (0.25 + i * 0.25)).then(() => art.flash(pos().add(V(R(-0.3, 0.3), R(-0.2, 0.3), 0)), 0.35, 0.12)); }
      else if (motif === 'claw') { E.wait(dur * 0.6).then(() => art.claws(pos(), { s: 0.55, n: 2, tilt: 0.55 })); }
      else if (motif === 'glide') { const p0 = pos(); art.trail((u) => { const a = u * Math.PI * 3; return p0.clone().add(V(Math.cos(a) * 0.7, -0.3 + u * 0.9, Math.sin(a) * 0.45)); }, { dur, s: 0.5, head: false }); }
      else if (motif === 'dive') { const p0 = pos(); art.trail((u) => p0.clone().add(V(0.6 - u * 0.6, 2.4 * (1 - u), 0)), { dur: Math.min(dur, 0.4), s: 0.6 }); }
      else if (motif === 'volley') { for (let i = 0; i < 3; i++) E.wait(dur * i / 3).then(() => art.mote(pos().add(V(R(-0.4, 0.4), R(0, 0.4), 0)), 0.45, { ph: i })); }
      else if (motif === 'rain') { const p0 = pos(); for (let i = 0; i < 4; i++) E.wait(i * dur / 4).then(() => art.flame(p0.clone().add(V(R(-0.5, 0.5), 0.8, 0)), { vel: V(0, 4, 0), s: 0.45, life: 0.3, core: true })); }
    },
    /** dọc ĐƯỜNG ĐI path(u) trong dur giây */
    travel(path, dur = 0.6) {
      if (!motif || c.mini) return;
      if (motif === 'glide') art.trail((u) => path(u).add(V(0, Math.sin(u * Math.PI * 4) * 0.35, 0)), { dur, s: 0.55, head: false });
      else if (motif === 'dive') art.trail((u) => path(u).add(V(0, 0.45, 0)), { dur, s: 0.7 });
      else if (motif === 'swarm') { for (let i = 0; i < 3; i++) { const ph = i * 2.1; E.tween(dur, (u) => art.mote(path(u).add(V(Math.cos(u * 14 + ph) * 0.4, Math.sin(u * 11 + ph) * 0.35, 0)), 0.36, { ph: i })); } }
      else if (motif === 'volley') { for (let i = 0; i < 3; i++) E.wait(dur * i * 0.22).then(() => art.ball((u) => path(Math.min(1, u)).add(V(0, 0.25 * Math.sin(u * Math.PI), 0)), { s: 0.42, dur: dur * 0.8, tail: 3 })); }
      else if (motif === 'orb') { const off = V(0, 0.45, 0); art.ball((u) => path(u).add(off.clone().applyAxisAngle(V(1, 0, 0), u * 9)), { s: 0.55, dur, tail: 5 }); }
      else if (motif === 'combo') { for (let i = 1; i < 4; i++) E.wait(dur * i / 4).then(() => art.flash(path(i / 4), 0.35, 0.12)); }
      else if (motif === 'claw') { E.wait(dur * 0.5).then(() => art.claws(path(0.5), { s: 0.5, n: 2 })); }
      else if (motif === 'rain') { for (let i = 1; i < 4; i++) E.wait(dur * i / 4).then(() => { const p = path(i / 4); art.flame(V(p.x, 0.2, p.z), { vel: V(0, 3, 0), s: 0.6, life: 0.35, core: true }); }); }
    },
    /** lúc NỔ tại at */
    impact(at, s = 1) {
      if (!motif) return; s *= big * c.sz;
      const g = V(at.x, 0, at.z);
      if (motif === 'claw') { art.claws(at, { s: 0.85 * s, n: 3, tilt: -0.55 }); E.wait(0.1).then(() => art.claws(at, { s: 0.85 * s, n: 3, tilt: 0.55 })); }
      else if (motif === 'combo') { for (let i = 0; i < 4; i++) E.wait(i * 0.07).then(() => art.punch(at.clone().add(V(R(-0.4, 0.4), R(-0.3, 0.4), R(-0.2, 0.2))), { s: 0.7 * s, dir })); }
      else if (motif === 'dive') { const sky = at.clone().add(V(-0.6, 4, 0)); art.ball((u) => V().lerpVectors(sky, at, u * u), { s: 0.7 * s, dur: 0.35, tail: 6 }).then(() => art.boom(at, { s: 0.6 * s, kind: 'small' })); }
      else if (motif === 'glide') { art.trail((u) => { const a = u * Math.PI * 2.2; return g.clone().add(V(Math.cos(a) * 1.1 * s, 0.4 + u * 1.2, Math.sin(a) * 0.8 * s)); }, { dur: 0.5, s: 0.6 * s, head: false }); }
      else if (motif === 'orb') { for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2, p = at.clone().add(V(Math.cos(a) * 0.9 * s, 0.3 + Math.sin(a) * 0.5, 0)); E.wait(0.08 * i).then(() => art.boom(p, { s: 0.45 * s, kind: 'small' })); } }
      else if (motif === 'volley') { for (let i = 0; i < 5; i++) { const a = R(0, 6.28); E.wait(0.05 * i).then(() => { const p = at.clone().add(V(Math.cos(a) * 0.8, R(-0.2, 0.6), Math.sin(a) * 0.5)); art.flash(p, 0.3, 0.1); art.flame(p, { vel: V(Math.cos(a) * 2, 1, Math.sin(a) * 2), s: 0.6, life: 0.3, drag: 2, core: true }); }); } }
      else if (motif === 'rain') { art.drops(g, { n: Math.round(6 * s), r: 1.3 * s, s: 0.6, span: 0.4, H: 3.6, burn: 0.6 }); }
      else if (motif === 'swarm') { for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; E.tween(0.6, (u) => art.mote(at.clone().add(V(Math.cos(a + u * 5) * (0.3 + u * 1.2 * s), 0.2 + u * 0.8, Math.sin(a + u * 5) * (0.3 + u * 0.8 * s))), 0.38, { ph: i })); } }
    },
    /** HẬU CHẤN trên đất g */
    after(g) {
      if (!motif || c.mini) return;
      if (motif === 'rain') E.wait(0.2).then(() => art.drops(g, { n: 4, r: 1.8, s: 0.45, span: 0.6, H: 3.4, burn: 0.5 }));
      else if (motif === 'swarm') { for (let i = 0; i < 4; i++) { const a = R(0, 6.28); E.tween(1.2, (u) => art.mote(V(g.x + Math.cos(a + u * 2) * 1.1, 0.4 + u * 1.2, g.z + Math.sin(a + u * 2) * 0.7), 0.3, { ph: i })); } }
      else if (motif === 'claw') { for (const sg of [-1, 1]) art.scorch(V(g.x + 0.3 * sg, 0, g.z), 0.7, 1.8); }
      else art.embers && art.embers(g.clone().add(V(0, 0.4, 0)), { n: 6, spread: 1.2 });
    },

    // ───── HÌNH DÁNG (chiêu Nặng / Mega dùng lúc nổ) ─────
    /** xếp vụ nổ theo hình dáng của chiêu Vừa đã chọn */
    shapeBurst(at, s = 1, extra = {}) {
      if (!shape) return; s *= big * c.sz; const g = V(at.x, 0, at.z);
      if (shape === 'cone') { art.boom(at, { s: 0.9 * s, kind: 'cone', dir }); art.boom(at.clone().addScaledVector(dir, 0.9 * s), { s: 0.6 * s, kind: 'small' }); }
      else if (shape === 'pincer') { extra.pincer ? extra.pincer(at, s) : null; }
      else if (shape === 'line') { const a = at.clone().addScaledVector(dir, -2.2 * s), b = at.clone().addScaledVector(dir, 2.0 * s); art.jet(a, b, { dur: 0.45, s: 0.7 * s, spread: 1.4 });
        for (let i = 0; i <= 6; i++) E.wait(i * 0.04).then(() => { const p = V().lerpVectors(a, b, i / 6); art.lick(V(p.x, 0, p.z), { s: 0.8 }); }); }
      else if (shape === 'ring') { const n = 14; for (let i = 0; i < n; i++) { const an = (i / n) * Math.PI * 2; E.wait(i * 0.02).then(() => art.lick(V(g.x + Math.cos(an) * 1.4 * s, 0, g.z + Math.sin(an) * 1.1 * s), { s: 1.0 })); }
        art.shock(g, { s: 0.8 * s, n: 16, speed: 5 }); }
    },
  };
  return S;
}
