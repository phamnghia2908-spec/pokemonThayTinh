/**
 * 3d-battle-life.js — GHÉP "HOẠT ĐỘNG LÚC CHỜ" (3d-tree-idle.js) VÀO MỌI CHẾ ĐỘ TRẬN (11/12/2026, thầy duyệt)
 *
 *  Trong lúc chờ trả lời, 2 con tự nghịch (ngáp, gãi, đuổi đuôi, ngủ gật…), khiêu khích nhau, thỉnh thoảng chơi trò cặp đôi.
 *  Thay hệ chờ cũ 3d-battle-idle.js (4 động tác) của trận bài học / Trùm; thêm mới cho Gym, đấu bạn, đánh nhanh, đánh đôi, đánh chung.
 *  CHỈ LÀ HÌNH ẢNH: không đổi luật, máu, lượt.
 *
 *  Tự động:
 *   - TẠM DỪNG khi trận đang bận (mặc định: <body class="bt-busy">, hoặc hàm busy() riêng) → 2 con về nguyên dáng.
 *   - Lúc ra chiêu: playSkill (3d-skill.js) đánh dấu u._busy cho 2 con → không nghịch giữa chiêu;
 *     xong chiêu tự gọi react(): trúng → con đánh ĂN MỪNG, con bị đánh ĐAU; hụt (trả lời sai) → con đánh NGÃ DẬP MẶT.
 *   - Tình huống được XẾP HÀNG, diễn ngay khi hết bận (lúc câu hỏi mới hiện ra).
 *   - hp(u, tỉ lệ): dưới 30% → con đó thở dốc, run; đối thủ của nó KHINH KHỈNH 1 lần.
 *   - Vào trận: cả 2 con GẦM khởi đầu.
 *
 *  Dùng:
 *    const life = battleLife();                       // hoặc battleLife({ busy: () => this.busy })
 *    life.add(meSprite, foeSprite, meType, foeType);  // mỗi cặp đấu 1 lần (đánh đôi / đánh chung: thêm cặp thứ 2)
 *    life.hp(sprite, hp / maxHp);                     // khi máu đổi
 *    life.stop();                                     // hết trận: trả các con về y nguyên
 */
import { Core } from './3d-core.js';
import { idleDuel } from './3d-tree-idle.js';
import './3d-idle-talk.js';   // 11/12: câu tiếng Anh + tiếng hiệu ứng khi nghịch (trong trận chỉ hiện chữ, không đọc)

const LOW = 0.3;
const isBusy = () => document.body.classList.contains('bt-busy');

export function battleLife({ busy = isBusy } = {}) {
  const L = { duels: [], duelOf: new Map(), foeOf: new Map(), q: new Map(), low: new Map(), paused: null, stopped: false };

  /** thêm 1 cặp đấu (gọi lại với con đã có thì bỏ qua) */
  L.add = (a, b, typeA = 'normal', typeB = 'normal') => {
    if (L.stopped || !a || !b || !a.group || !b.group || L.duelOf.has(a) || L.duelOf.has(b)) return false;
    let D;
    try { D = idleDuel(a, b, { typeA: typeA || 'normal', typeB: typeB || 'normal' }); }
    catch (e) { console.warn('[battle-life]', e); return false; }
    L.duels.push(D);
    L.duelOf.set(a, D); L.duelOf.set(b, D); L.foeOf.set(a, b); L.foeOf.set(b, a);
    a._life = L; b._life = L;
    if (L.paused) D.pause(true);
    L.event(a, 'start'); L.event(b, 'start');
    return true;
  };
  L.has = (u) => L.duelOf.has(u);

  /** tình huống: xếp hàng (mỗi con giữ tình huống mới nhất), diễn khi hết bận */
  L.event = (u, key) => { if (L.duelOf.has(u)) L.q.set(u, key); };

  /** playSkill gọi sau mỗi chiêu */
  L.react = (att, tgt, missed) => {
    if (missed) { L.event(att, 'wrong'); return; }
    L.event(att, 'hitGood'); L.event(tgt, 'hurt');
  };

  /** máu: dưới 30% → thở dốc; đối thủ khinh khỉnh 1 lần */
  L.hp = (u, frac) => {
    const D = L.duelOf.get(u); if (!D || !isFinite(frac)) return;
    const low = frac > 0 && frac < LOW;
    if (low === !!L.low.get(u)) return;
    L.low.set(u, low); D.setLow(u, low);
    if (low) { const f = L.foeOf.get(u); if (f) L.event(f, 'foeLow'); }
  };

  const off = Core.onTick(() => {
    let p = false; try { p = !!busy(); } catch (e) { /* */ }
    if (p !== L.paused) { L.paused = p; for (const D of L.duels) D.pause(p); }
    if (p || !L.q.size) return;
    for (const [u, key] of L.q) {
      if (u._busy) continue;                    // chiêu còn chạy (vd Gym không chờ hết chiêu) → đợi
      L.q.delete(u);
      const D = L.duelOf.get(u); if (D) D.event(u, key);
    }
  });

  L.stop = () => {
    if (L.stopped) return; L.stopped = true; off();
    for (const D of L.duels) { try { D.stop(); } catch (e) { /* */ } }
    for (const u of L.duelOf.keys()) { if (u._life === L) u._life = null; u._busy = 0; }
    L.duels = []; L.duelOf.clear(); L.foeOf.clear(); L.q.clear(); L.low.clear();
  };
  return L;
}
