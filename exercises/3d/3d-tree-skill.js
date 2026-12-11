/**
 * 3d-tree-skill.js — BỘ MÁY "CÔNG THỨC CHIÊU" (09/12/2026)
 *
 *  Thầy chốt 09/12: mỗi chiêu mang đặc thù riêng nhưng có ĐỘ MỞ → cùng 1 chiêu, mỗi lần ra một khác mà vẫn nhận ra chiêu đó.
 *  Mỗi chiêu = 1 CÔNG THỨC (chỉ là bảng dữ liệu, xem 3d-tree-recipe-fire.js) gồm 3 lớp:
 *   1. LÕI CỐ ĐỊNH (bản sắc): khuôn chiêu (shape), hoạ tiết hệ, nhịp, kiểu kết thúc, "CHỮ KÝ" (chi tiết lần nào cũng có).
 *   2. Ô NGẪU NHIÊN có tỉ lệ (slots): đường bay, động tác vào, kiểu nổ, cỡ, tốc độ… — chỉ đổi TRONG KHOẢNG cho phép.
 *      + HIẾM (rare, ~5–8%): biến thể bất ngờ, chỉ là hình ảnh.
 *   3. NGỮ CẢNH (không ngẫu nhiên): dáng con ra chiêu, hạng chiêu, trúng / trượt / chí mạng, CHIÊU ĐÃ CHỌN Ở HÀNG DƯỚI.
 *  Quy tắc: không đổi màu chủ đạo · tổng thời gian lệch ≤ ±15% · không bốc trùng biến thể lần ngay trước ·
 *           mỗi lần ra chiêu 1 HẠT GIỐNG (seed) → mọi lựa chọn tính từ hạt giống (chơi online 2 máy thấy giống nhau).
 *
 *  KẾ THỪA (cây chiêu): Vừa mở màn bằng chiêu Nhẹ đã chọn (bản rút gọn) · Nặng mở màn bằng chiêu Vừa đã chọn ·
 *  Mega chạy liền Nhẹ → Vừa → Nặng đã chọn (rút gọn) rồi mới tung đòn Mega → 8 × 4 × 2 = 64 kiểu Mega mỗi hệ.
 *
 *  CHỐNG NẶNG: số hạt có TRẦN (bể hạt cố định của 3d-tree-fx.js) + watchQuality(E) tự hạ E.k (bớt hạt) khi máy chậm.
 *  Chỉ là HÌNH ẢNH: không đổi sát thương / luật game (game gọi onHit(roll, frac) để tự trừ máu theo luật cũ).
 *
 *  Dùng:  const roll = rollRecipe(R, { seed, kind, crit, miss });
 *         await castSkill(R, { A, T, roll, chain: [{ R: nhẹ, roll: r1 }, …], onHit });
 */
import { THREE, Core, shake } from './3d-core.js';
import { loadSet, applyStatus } from './3d-tree-status.js';
import { MOVES_BY, moveKind, impactAt, flinch, resetUnit, MOVE_FX, pose, unpose, feet } from './3d-tree-moves.js';
import { rowOf, freeze, brake, resetClock, flashScreen, timeScale, setStretch } from './3d-tree-timing.js';
import * as OLD from './3d-skill.js';
import { treeSfx } from './3d-tree-sound.js';
import { makeSpice } from './3d-tree-spice.js';
OLD.setFxTimeScale?.(timeScale);   // 10/12: khựng / chậm áp cả cho tween, wait, động tác (3d-skill.js mới có hàm này)

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ───────────── hạt giống → số ngẫu nhiên lặp lại được ─────────────
export function rngOf(seed) {
  let a = seed >>> 0;
  const f = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return {
    f, range: (lo, hi) => lo + f() * (hi - lo), int: (lo, hi) => lo + Math.floor(f() * (hi - lo + 1)),
    /** bốc theo tỉ lệ: [[giá trị, trọng số], …], tránh `avoid` nếu còn lựa chọn khác */
    pick(list, avoid) { const L = list.filter(([v]) => v !== avoid); const use = L.length ? L : list; const sum = use.reduce((s, [, w]) => s + w, 0); let r = f() * sum; for (const [v, w] of use) { r -= w; if (r <= 0) return v; } return use[use.length - 1][0]; },
  };
}
const LAST = new Map();   // biến thể lần trước của mỗi (chiêu, con) → không lặp lại liền

/** bốc biến thể cho 1 lần ra chiêu. pin: ghim sẵn ô nào (trang thử). */
export function rollRecipe(R, { seed = (Math.random() * 1e9) | 0, kind = 'biped', crit = false, miss = false, pin = {}, who = '' } = {}) {
  const g = rngOf(seed), last = LAST.get(R.key + who) || {}, out = { seed, crit, miss, kind };
  for (const [k, s] of Object.entries(R.slots || {})) {
    if (pin[k] !== undefined && pin[k] !== '') { out[k] = s.type === 'pick' ? (typeof s.list[0][0] === 'number' ? +pin[k] : pin[k]) : +pin[k]; continue; }
    if (s.type === 'pick') out[k] = g.pick(s.byKind?.[kind] || s.list, s.noRepeat ? last[k] : undefined);
    else if (s.type === 'range') out[k] = g.range(s.min, s.max);
    else if (s.type === 'int') out[k] = g.int(s.min, s.max);
  }
  out.rare = pin.rare !== undefined ? pin.rare : (R.rare && g.f() < (R.rareChance ?? 0.07) ? g.pick(R.rare) : '');
  if (crit && R.onCrit) R.onCrit(out);
  if (miss && R.onMiss) R.onMiss(out);
  LAST.set(R.key + who, out);
  return out;
}
/** mô tả biến thể bằng lời (trang thử) */
export function describe(R, r) {
  const parts = [];
  for (const [k, s] of Object.entries(R.slots || {})) {
    if (!s.vn || r[k] === undefined) continue;
    if (s.type === 'pick') parts.push(`${s.vn}: ${s.names?.[r[k]] ?? r[k]}`);
    else parts.push(`${s.vn}: ${s.fmt ? s.fmt(r[k]) : (+r[k]).toFixed(2)}`);
  }
  if (r.rare) parts.push(`★ HIẾM: ${R.rareNames?.[r.rare] || r.rare}`);
  if (r.crit) parts.push('CHÍ MẠNG'); if (r.miss) parts.push('TRƯỢT');
  return parts.join(' · ');
}

// ───────────── CHỐNG NẶNG: tự hạ / nâng số hạt theo tốc độ khung hình ─────────────
export const QUALITY = { fps: 60, k: 1, auto: true, min: 0.3, cap: 1 };
const watched = new Set();
/** tự chỉnh chất lượng: đo mỗi 0,3 giây; dưới 40 hình/giây bớt hạt nhanh (×0,8), dưới 25 bớt mạnh (×0,6); trên 55 tăng lại từ từ.
 *  QUALITY.cap: trần chất lượng do game đặt (vd máy yếu đã biết từ 3d-perf.js → 0.6). */
export function watchQuality(E) {
  if (watched.has(E)) return; watched.add(E);
  E.k = Math.min(E.k, QUALITY.k, QUALITY.cap);
  let acc = 0, n = 0;
  Core.onTick((dt) => {
    acc += dt; n++;
    if (acc < 0.3) return;
    const fps = n / acc; acc = 0; n = 0;
    QUALITY.fps = QUALITY.fps * 0.4 + fps * 0.6;
    if (!QUALITY.auto) { E.k = Math.min(QUALITY.k, QUALITY.cap); return; }
    if (QUALITY.fps < 25) E.k = Math.max(QUALITY.min, E.k * 0.6);
    else if (QUALITY.fps < 40) E.k = Math.max(QUALITY.min, E.k * 0.8);
    else if (QUALITY.fps > 55) E.k = Math.min(QUALITY.cap, E.k + 0.04);
    QUALITY.k = E.k;
  });
}

// ───────────── NGỮ CẢNH 1 lần ra chiêu (khuôn chiêu dùng) ─────────────
const sideOf = (d) => V(-d.z, 0, d.x);
const TIER_REACT = { 1: null, 2: 'knockslide', 3: 'launch', 4: 'launch', 5: 'launch' };
export function makeCtx(R, { A, T, roll, F, onHit, mini = false }) {
  const dir = V().subVectors(T.group.position, A.group.position).setY(0).normalize();
  const TM = rowOf(R.tier, mini);
  const c = {
    A, T, r: roll, F, E: F.E, K: F.K, type: R.type, tier: R.tier, mini, dir, side: sideOf(dir), R,
    /** ÂM THANH (11/12): c.sfx.charge / whoosh / snap / impact / tap / stream / rumble — 3d-tree-sound.js */
    sfx: treeSfx(R.type, R.tier, mini),
    /** NHỊP của chiêu này (3d-tree-timing.js): charge, travel, dash, brake, hitstop, slow, tap, after */
    TM,
    /** thời gian bay: không nhanh hơn TM.travel (đủ chậm để nhìn rõ) */
    travel(base = 0) { return Math.max(base, TM.travel) / c.sp; },
    /** thời gian lao tới cận chiến tối thiểu */
    dashT(base = 0) { return Math.max(base, TM.dash) / c.sp; },
    /** kéo chậm cả cảnh (đòn lao tới): k = tốc độ; stretch(1) = thôi */
    stretch(k = 1) { if (!mini) setStretch(k); if (k < 1) c.sfx.whoosh(); },
    /** sát lúc chạm: chậm lại (gọi trước khi chạm TM.brake giây) */
    brakeNow() { if (!mini && TM.brake > 0) brake(TM.brakeK, TM.brake); },
    /** hẹn chậm lại đúng lúc sắp chạm: t = còn bao lâu (giây chiêu) tới lúc chạm */
    brakeAt(t) { if (mini || !(TM.brake > 0)) return; const w = Math.max(0, t - TM.brake * 0.8); c.E.wait(w).then(() => c.brakeNow()); },
    /** GỒNG: chiêu hình thành dần ở pos() trong TM.charge giây — lõi lớn dần, hạt tụ vào, đất dưới chân rực, con co người run run.
     *  o.s cỡ · o.pose false = không đổi dáng · o.k nhân thời gian. Trả Promise khi gồng xong. */
    async gather(pos, o = {}) {
      const dur = TM.charge * (o.k ?? 1) / c.sp, a = c.art, s = (o.s ?? 1) * c.sz;
      if (!(dur > 0) || !a) return;
      c.sfx.charge(dur); if (R.tier >= 4 && !mini) c.sfx.rumble(dur + 0.4);
      const feetP = feet(A);
      if (!mini) { a.glowGround && a.glowGround(V(feetP.x, 0, feetP.z), { s: 0.9 + 0.3 * R.tier, life: dur + 0.4 }); a.light && a.light(pos(), 4 + 3 * R.tier, dur); }
      const ch = a.charge(pos, dur, { s });
      if (o.pose !== false) await OLD.tween(dur, (k) => { const tr = Math.sin(k * 55) * 0.05 * k; pose(A, { sx: 1 + 0.06 * k + tr, sy: 1 - 0.1 * k }); A.body.position.y = Math.abs(Math.sin(k * 40)) * 0.02 * k; });
      await ch;
      if (o.pose !== false) { A.body.position.y = 0; pose(A, { sx: 0.9, sy: 1.14 }); OLD.wait(0.1).then(() => unpose(A)); }
      a.flash && a.flash(pos(), 0.45 * s + 0.1 * R.tier, 0.16);
    },
    /** HẬU CHẤN: giữ cảnh TM.after giây (vết cháy, khói, mục tiêu phản ứng) */
    after(k = 1) { return mini ? Promise.resolve() : OLD.wait(TM.after * k); },
    /** bộ "nét vẽ" của hệ (khuôn chiêu chỉ gọi nét vẽ, không biết hệ nào) */
    art: F._art || (F._art = R.art ? R.art(F) : null),
    /** miệng / tay: trước mặt, cao ~60% thân */
    from() { const p = A.worldCenter(V()); p.y += A.height * 0.12; return p.addScaledVector(dir, Math.max(0.3, A.width * 0.38)); },
    at() { const b = T.worldCenter(V()); b.y -= T.height * 0.05; return b; },
    ground(u = T) { return V(u.group.position.x + u.body.position.x, 0, u.group.position.z + u.body.position.z); },
    hits: 0,
    /** 1 lần CHẠM: chớp + rung + báo game trừ máu (frac = phần sát thương của lần chạm này).
     *  final: lần chạm cuối → phản ứng theo hạng (Nhẹ giật nhẹ, Vừa bật lùi, Nặng/Mega hất tung); react: ép động tác khác (vd 'flatten') */
    async hit({ strong = false, frac = 1, final = true, react, at = null, stop } = {}) {
      if (roll.miss) return;
      c.hits++;
      // KHỰNG rồi mới nổ: cú chính khựng theo hạng (+ chớp trắng), cú phụ khựng nhỏ; stop:false = không khựng (tia phun liên tục)
      const big = final && !mini;
      const st = stop === false ? 0 : stop ?? (big ? TM.hitstop * (strong || roll.crit ? 1.2 : 1) : TM.tap);
      if (st > 0) {
        // điểm chạm loé sáng TRƯỚC khi khựng → lúc đứng hình thấy rõ chỗ va chạm
        if (at && c.art && c.art.flash) c.art.flash(at, (big ? 0.55 + 0.12 * R.tier : 0.3) * c.sz, st + 0.18);
        if (big) c.sfx.snap();
        T.flash('white', st + 0.08);
        if (big) flashScreen(0.12 + 0.07 * R.tier + (roll.crit ? 0.1 : 0), st + 0.25);
        await freeze(st, { slow: big ? TM.slow : 0, slowK: TM.slowK, units: [A, T] });
      }
      if (big) c.sfx.impact(strong || roll.crit); else if (stop !== false) c.sfx.tap();
      impactAt(T, R.type, strong || roll.crit);
      shake((roll.crit ? 0.26 : 0.1) * (strong ? 1.5 : 1) * (mini ? 0.6 : 1), 0.2);
      onHit && onHit(roll, frac);
      const mv = !final || mini ? null : react !== undefined ? react : TIER_REACT[R.tier + (roll.crit ? 1 : 0)];
      if (mv && MOVES_BY[mv]) MOVES_BY[mv].run({ A, T, type: R.type });
      else flinch(T, c.dir, strong || roll.crit);
    },
    /** bám lên người theo hạng (trong chuỗi kế thừa rút gọn thì bỏ — đòn cuối mới bám) */
    status(extra = 0) { if (roll.miss || mini) return; applyStatus(T, R.type, Math.min(4, R.tier + extra + (roll.crit ? 1 : 0))); },
    /** mục tiêu NÉ (khi trượt): t = còn bao lâu chiêu tới */
    dodge(t = 0.5) { if (!roll.miss) return null; const k = moveKind(T); const mv = k === 'wing' ? 'flydodge' : ['sidestep', 'hopback', 'burrowdodge'][roll.seed % 3]; return MOVES_BY[mv].run({ A, T, type: R.type, t }); },
    /** bản rút gọn (chuỗi kế thừa) chạy nhanh hơn, nhỏ hơn */
    sp: mini ? 1.35 : 1, sz: mini ? 0.8 : 1,
  };
  return c;
}

/** RA CHIÊU: nạp bộ hoạ tiết hệ → (chuỗi kế thừa rút gọn) → chạy công thức với biến thể đã bốc */
/** bóng dưới chân bám theo thân khi Pokémon lao / lượn / bị hất (bóng là con của group, thân thì dịch trong group) */
const shadowFollow = new Set();
let shadowTick = null;
function followShadows(us) {
  us.forEach((u) => u && u.shadow && shadowFollow.add(u));
  if (!shadowTick) shadowTick = Core.onTick(() => { for (const u of shadowFollow) { u.shadow.position.x = u.body.position.x; u.shadow.position.z = u.body.position.z; } });
  return () => us.forEach((u) => { if (!u || !u.shadow) return; shadowFollow.delete(u); u.shadow.position.x = 0; u.shadow.position.z = 0; });
}

/** dựng sẵn bộ nét vẽ + BIÊN DỊCH SẴN shader (đá 3D, kiếm 3D, ánh sáng…) của 1 hệ → lần ra chiêu đầu không bị khựng.
 *  Game gọi lúc vào trận cho 2 hệ của 2 con: await preloadSkills('fire'); */
export async function preloadSkills(type) {
  const { loadTree } = await import('./3d-tree-recipes.js');
  const t = await loadTree(type), F = await loadSet(type), R0 = Object.values(t.recipes)[0];
  import('./3d-tree-mega.js').catch(() => {});   // nạp sẵn Mega hợp thể (lần đầu ra Mega không khựng)
  import('./3d-tree-props.js').then((m) => m.preloadProps()).catch(() => {});   // 11/12: mặt nạ đạo cụ ảo (nắm đấm, hàm răng…)
  if (!F._art && R0 && R0.art) F._art = R0.art(F);
  warmUp(F); return F;
}
function warmUp(F) {
  if (F._warm) return; F._warm = true;
  try { if (Core.renderer && Core.scene && Core.camera) Core.renderer.compile(Core.scene, Core.camera); } catch (e) { /* bỏ qua */ }
}
export async function castSkill(R, { A, T, roll, onHit, chain = [] } = {}) {
  const F = await loadSet(R.type);
  if (!F._art && R.art) F._art = R.art(F);
  warmUp(F);
  watchQuality(F.E);
  followShadows([A, T]);   // (bám mãi: thân về 0 thì bóng cũng về 0, không tốn gì)
  // bụi chân lúc lao/nhảy/dậm = khói mềm trộn thường của hệ (không cộng sáng) — hết chiêu trả lại bụi cũ
  const art = F._art || null, prevDust = MOVE_FX.dust;
  MOVE_FX.dust = (p, n = 6) => { const a = F._art; if (!a) return; const E = F.E, m = Math.max(1, Math.round(n / 5));
    for (let i = 0; i < E.count(m); i++) { const an = Math.random() * 6.283;   // bụi mỏng sát đất, trong suốt nhiều (không thành cục khói đậm)
      E.spawn({ layer: 'smoke', cell: (a.cfg && a.cfg.puff) || 'puff', pos: new THREE.Vector3(p.x + Math.cos(an) * 0.2, 0.12, p.z + Math.sin(an) * 0.15), vel: new THREE.Vector3(Math.cos(an) * 0.8, 0.25, Math.sin(an) * 0.5), drag: 2,
        s: 0.45 + Math.random() * 0.2, sz: (u) => 0.6 + u * 1.2, spin: Math.random() - 0.5, life: 0.6 + Math.random() * 0.3, heat: 0, dens: 0.3, erode: 0.7 }); } };
  try {
  // MEGA HỢP THỂ (thầy chốt 10/12, cách A+B): chiêu đã chọn bên dưới KHÔNG chạy nối đuôi mà góp phần CÙNG LÚC vào đòn Mega
  // 11/12: Mega RIÊNG của hệ (theo Z-Move) — chiêu đã chọn bên dưới chỉ là "gia vị", khuôn tự đọc P.parts
  // 11/12 (thầy chốt): KẾ THỪA 3 LỚP — Nhẹ → hoạ tiết · Vừa → hình dáng · Nặng → hình thức; BỎ mở màn.
  // Chiêu khai báo ownSpice/ownMega tự rắc gia vị (c.spice, 3d-tree-spice.js) ở 4 điểm: gồng · đường đi · nổ · hậu chấn.
  if (R.ownSpice || R.ownMega) {
    const parts = {};
    for (const L of chain) if (L && L.R && L.R.tier < R.tier) parts[L.R.tier] = { R: L.R, roll: L.roll };
    const c = makeCtx(R, { A, T, roll, F, onHit });
    c.spice = makeSpice(c, parts, R.tier);
    await R.shape(c, { ...(R.params || {}), parts });
    resetUnit(A);
    return;
  }
  if (R.shapeKey === 'mega' && chain.length) {
    const { megaFusion } = await import('./3d-tree-mega.js');
    const parts = {};
    for (const L of chain) if (L && L.R) parts[L.R.tier] = { R: L.R, roll: L.roll };
    await megaFusion(makeCtx(R, { A, T, roll, F, onHit }), parts);
    resetUnit(A);
    return;
  }
  for (const L of chain) {
    if (!L || !L.R) continue;
    if (L.R.tier !== R.tier - 1) continue;   // hệ chưa làm gia vị: vẫn mở màn bằng đúng 1 chiêu hàng ngay dưới (như cũ)
    const LF = L.R.type === R.type ? F : await loadSet(L.R.type);
    const lr = { ...L.roll, miss: roll.miss, crit: false, rare: '' };
    await L.R.shape(makeCtx(L.R, { A, T, roll: lr, F: LF, onHit: onHit ? (r, f) => onHit(r, f * 0.35) : null, mini: true }), L.R.params || {});
    resetUnit(A);
  }
  { const c = makeCtx(R, { A, T, roll, F, onHit }); if (R.decorate) R.decorate(c);   // 11/12: chiêu Nhẹ mang VẬT HOẠ TIẾT của mình (3d-tree-elem-fire.js)
    await R.shape(c, R.params || {}); }
  resetUnit(A);
  } finally { MOVE_FX.dust = prevDust; resetClock(); void art; }
}
