/**
 * pkm_level_rules.js — LUẬT CẤP ĐỘ, TIẾN HOÁ, ĐÁ TIẾN HOÁ, THẢ POKÉMON (dùng chung cho trang 2D và bản 3D).
 *
 *  Nạp SAU pkm_evolution_data.js:
 *    2D:  <script src="pkm_evolution_data.js"></script><script src="pkm_level_rules.js"></script>
 *    3D:  import '../pkm_evolution_data.js'; import '../pkm_level_rules.js';   → dùng window.PKM_RULES
 *
 *  Luật (chốt 28/11/2026):
 *   - Cấp thật Lv.1 → Lv.100. Nâng bằng EXP của nick (thắng trận KHÔNG tự lên cấp). 03/12: tự do tới Lv.30, sau đó mỗi chặng cốt truyện +1 cấp (lvCap):
 *       Lv.1–30: 5 EXP/cấp · Lv.31–60: 10 EXP/cấp · Lv.61–100: 15 EXP/cấp.
 *   - Mỗi cấp: chỉ số +0,5%, chiến lực (CP) +0,6% → Lv.100 mạnh ~×1,6. Sức mạnh chủ yếu đến từ TIẾN HOÁ.
 *   - Tiến hoá theo cấp thật của từng loài (bảng PKM_EVO). Tiến hoá xong GIỮ NGUYÊN cấp.
 *     Loài cần đá / độ thân thiết → 1 "Đá Tiến Hoá" (tự hoá thành đá hợp với loài). Nhiều nhánh → người chơi chọn.
 *   - Đá Tiến Hoá: 50 DV/viên (key pkm_evo_stones, đồng bộ Firebase).
 *   - Thả Pokémon: trả lại ½ giá ném bóng theo số sao (DV).
 *   - Chuyển dữ liệu 1 lần cho mỗi nick (key pkm_lv_v2): mọi Pokémon về Lv.1, trả lại (cấp − 1) × 20 EXP
 *     (giá nâng cấp cũ ở 2D). Con đã tiến hoá giữ nguyên dạng tiến hoá.
 *  Muốn đổi số: sửa các hằng số ngay dưới đây (2D và 3D cùng đổi theo).
 */
(function () {
  const LV_MAX = 100;
  const STAT_GROWTH = 0.005;           // +0,5% chỉ số mỗi cấp
  const CP_GROWTH = 0.006;             // +0,6% chiến lực mỗi cấp
  const STONE_PRICE = 50;              // DV / Đá Tiến Hoá
  const CATCH_COST = [0, 10, 15, 25, 35, 50, 80];   // giá ném bóng theo sao 1–6 (khớp 3d/3d-capture.js)
  const OLD_LV_COST = 20;              // giá 1 cấp ở hệ cũ (để trả lại EXP)
  const K = { inv: 'pkm_inventory', exp: 'pkm_global_exp', dv: 'pkm_global_dv', stones: 'pkm_evo_stones', mig: 'pkm_lv_v2' };

  const num = k => parseInt(localStorage.getItem(k), 10) || 0;
  const setNum = (k, v) => localStorage.setItem(k, String(Math.max(0, Math.round(v))));
  const readInv = () => { try { return JSON.parse(localStorage.getItem(K.inv)) || []; } catch (e) { return []; } };
  const save = inv => {
    if (inv) localStorage.setItem(K.inv, JSON.stringify(inv));
    try { window.savePkmProgressToFirebase && window.savePkmProgressToFirebase(); } catch (e) { /* lưu sau */ }
  };

  /** Giá EXP để đi từ cấp lv lên lv+1 */
  const stepCost = lv => (lv <= 30 ? 5 : lv <= 60 ? 10 : 15);
  /** Tổng EXP để nâng n cấp từ lv (chặn ở Lv.100) */
  function costFor(lv, n) {
    let c = 0;
    for (let i = 0; i < n && lv + i < LV_MAX; i++) c += stepCost(lv + i);
    return c;
  }
  const stat = (base, lv) => Math.round((base || 0) * Math.pow(1 + STAT_GROWTH, Math.max(1, lv || 1) - 1));
  const cpBonus = lv => 1 + (Math.max(1, lv || 1) - 1) * CP_GROWTH;
  function cp(baseStats, lv) {
    const b = baseStats || {};
    const base = (b.hp || 0) * 15 + (b.def || 0) * 17.6 + (b.atk || 0) * 20 + (b.sAtk || b.atk || 0) * 28.8;
    return Math.floor(base * cpBonus(lv));
  }

  // ───────── Tiến hoá ─────────
  // 01/12: tiến hoá bằng ĐÁ (và thân thiết) cũng cần ĐỦ CẤP: từ dạng đầu Lv.16, từ dạng giữa Lv.32
  //  (trước đây chỉ cần có đá → Pichu Lv.1 tiến hoá liền 2 lần thành Raichu)
  const STONE_LV = [16, 32];
  const stageOf = id => { let n = 0, cur = Number(id), g = 0; const E = window.PKM_EVO || {};
    while (g++ < 6) { const from = Object.keys(E).find(k => (E[k] || []).some(o => o[0] === cur)); if (!from) break; n++; cur = Number(from); } return n; };
  const evoList = id => { const st = stageOf(id); return ((window.PKM_EVO || {})[id] || []).map(([to, name, lv]) => ({ id: to, name, lv: lv || STONE_LV[Math.min(st, 1)], stone: !lv })); };
  /**
   * Trạng thái tiến hoá của 1 Pokémon:
   *  { final, options: [{id,name,lv,stone,ready}], ready: [...], text }  — text là câu hướng dẫn cho người chơi.
   */
  function evoInfo(pk) {
    const opts = evoList(pk.id);
    if (!opts.length) return { final: true, options: [], ready: [], text: `${pk.name} đã ở dạng tiến hoá cuối cùng.` };
    const lv = pk.lv || 1, stones = num(K.stones);
    opts.forEach(o => { o.ready = lv >= o.lv && (!o.stone || stones > 0); });
    const parts = opts.map(o => o.stone ? `${o.name}: Lv.${o.lv} + 1 Đá Tiến Hoá` : `${o.name}: lên Lv.${o.lv}`);
    const uniq = [...new Set(parts)];
    return { final: false, options: opts, ready: opts.filter(o => o.ready), text: uniq.length > 3 ? `Có ${opts.length} dạng tiến hoá — cần 1 Đá Tiến Hoá, được chọn dạng muốn.` : uniq.join(' · ') };
  }

  /** Lấy chỉ số gốc + hệ + chiều cao của loài mới (PokeAPI) */
  async function fetchSpecies(id) {
    const r = await fetch(`https://pokeapi.co/api/v2/pokemon/${id}`);
    if (!r.ok) throw new Error('PokeAPI ' + r.status);
    const d = await r.json();
    const g = n => (d.stats.find(s => s.stat.name === n) || {}).base_stat;
    return {
      baseStats: { hp: g('hp') || 50, atk: g('attack') || 50, def: g('defense') || 50, sAtk: g('special-attack') || g('attack') || 50 },
      type: d.types && d.types[0] ? d.types[0].type.name : 'normal',
      height: d.height || 10,
    };
  }

  // ───────── Các thao tác (trả về { ok, msg, ... }) ─────────
  /** Chưa chuyển sang hệ cấp mới thì chưa cho nâng/tiến hoá (tránh lẫn cấp cũ và mới khi trả EXP) */
  const NOT_READY = { ok: false, msg: 'Hãy về Thị trấn một lần để đồng bộ dữ liệu sang hệ cấp mới, rồi quay lại nâng cấp nhé!' };
  const ready = () => !!localStorage.getItem(K.mig);
  /**
   * 03/12: KHOÁ CẤP THEO CỐT TRUYỆN — lên tự do tới Lv.30, mỗi CHẶNG cốt truyện hoàn thành (bản 3D) mở thêm 1 cấp (tối đa 100).
   * Bản 3D ghi sẵn st.cap trong t3d_story (đồng bộ Firebase) → 2D đọc lại.
   */
  const LV_FREE = 30;
  function lvCap() {
    let st = null; try { st = JSON.parse(localStorage.getItem('t3d_story')); } catch (e) { /* */ }
    const c = st && (st.cap || (LV_FREE + (st.chDone || 0)));
    return Math.max(LV_FREE, Math.min(LV_MAX, c || LV_FREE));
  }
  const capMsg = (pk, cap) => `🔒 ${pk.name} đang ở cấp tối đa hiện tại (Lv.${cap}). Hoàn thành thêm 1 chặng 📖 Cốt truyện (bản 3D) để mở Lv.${cap + 1}!`;
  /** Nâng n cấp bằng EXP */
  function levelUp(uid, n = 1) {
    if (!ready()) return NOT_READY;
    const inv = readInv(), pk = inv.find(p => p.uid === uid);
    if (!pk) return { ok: false, msg: 'Không tìm thấy Pokémon.' };
    const lv = pk.lv || 1, cap = lvCap();
    if (lv >= LV_MAX) return { ok: false, msg: `${pk.name} đã đạt cấp tối đa Lv.${LV_MAX}.` };
    if (lv >= cap) return { ok: false, locked: true, msg: capMsg(pk, cap) };
    n = Math.min(n, LV_MAX - lv, cap - lv);
    const cost = costFor(lv, n), exp = num(K.exp);
    if (exp < cost) return { ok: false, msg: `Cần ${cost} EXP để lên ${n} cấp (bạn có ${exp} EXP).` };
    setNum(K.exp, exp - cost);
    pk.lv = lv + n;
    save(inv);
    return { ok: true, msg: `${pk.name} lên Lv.${pk.lv}!`, pk, cost };
  }
  /** Tiến hoá thành loài toId (phải nằm trong danh sách đủ điều kiện) */
  async function evolve(uid, toId) {
    if (!ready()) return NOT_READY;
    let inv = readInv(), pk = inv.find(p => p.uid === uid);
    if (!pk) return { ok: false, msg: 'Không tìm thấy Pokémon.' };
    const info = evoInfo(pk), opt = info.ready.find(o => o.id === Number(toId));
    if (!opt) return { ok: false, msg: info.text };
    let sp;
    try { sp = await fetchSpecies(opt.id); } catch (e) { return { ok: false, msg: 'Mạng đang chậm, chưa tải được dạng tiến hoá. Thử lại nhé!' }; }
    inv = readInv(); pk = inv.find(p => p.uid === uid);           // đọc lại phòng khi vừa đổi ở tab khác
    if (!pk) return { ok: false, msg: 'Không tìm thấy Pokémon.' };
    if (opt.stone) {
      const s = num(K.stones);
      if (s < 1) return { ok: false, msg: 'Bạn chưa có Đá Tiến Hoá. Mua ở Cửa hàng (50 DV).' };
      setNum(K.stones, s - 1);
    }
    const from = pk.name;
    pk.id = opt.id; pk.name = opt.name;
    pk.baseStats = sp.baseStats; pk.type = sp.type; pk.height = sp.height;
    pk.evolution_url = undefined; pk.nextEvo = null;
    save(inv);
    return { ok: true, msg: `${from} đã tiến hoá thành ${opt.name}!`, from, pk, usedStone: opt.stone };
  }
  /** Mua đá */
  function buyStone(n = 1) {
    const cost = STONE_PRICE * n, dv = num(K.dv);
    if (dv < cost) return { ok: false, msg: `Cần ${cost} DV để mua ${n} Đá Tiến Hoá (bạn có ${dv} DV).` };
    setNum(K.dv, dv - cost); setNum(K.stones, num(K.stones) + n);
    save();
    return { ok: true, msg: `Đã mua ${n} Đá Tiến Hoá 💎`, stones: num(K.stones) };
  }
  /** DV nhận lại khi thả */
  const releaseRefund = pk => Math.ceil((CATCH_COST[Math.max(1, Math.min(6, (pk && pk.stars) || 1))] || 10) / 2);
  /** Thả Pokémon: trả DV. Kiểm tra "đang đi cùng / trong đội hình" do giao diện tự làm. */
  function release(uid) {
    const inv = readInv(), pk = inv.find(p => p.uid === uid);
    if (!pk) return { ok: false, msg: 'Không tìm thấy Pokémon.' };
    const dv = releaseRefund(pk);
    setNum(K.dv, num(K.dv) + dv);
    save(inv.filter(p => p.uid !== uid));
    return { ok: true, msg: `Đã thả ${pk.name}, nhận lại ${dv} DV. Tạm biệt nhé! 👋`, dv, pk };
  }

  /**
   * Chuyển sang hệ cấp mới — chạy đúng 1 lần cho mỗi nick (cờ pkm_lv_v2 đồng bộ Firebase).
   * Trả về số EXP đã trả lại (0 nếu đã chuyển từ trước).
   */
  function migrate() {
    if (localStorage.getItem(K.mig)) return 0;
    const inv = readInv();
    let back = 0;
    inv.forEach(p => { const lv = parseInt(p.lv, 10) || 1; if (lv > 1) back += (lv - 1) * OLD_LV_COST; p.lv = 1; });
    if (back) setNum(K.exp, num(K.exp) + back);
    localStorage.setItem(K.mig, new Date().toISOString().slice(0, 10));
    save(inv);
    return back;
  }

  window.PKM_RULES = {
    LV_MAX, LV_FREE, STONE_PRICE, CATCH_COST, KEYS: K, lvCap,
    ready, stepCost, costFor, stat, cp, cpBonus, evoInfo, levelUp, evolve, buyStone, release, releaseRefund, migrate,
    stones: () => num(K.stones), exp: () => num(K.exp), dv: () => num(K.dv),
  };
})();
