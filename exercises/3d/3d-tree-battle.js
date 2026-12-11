/**
 * 3d-tree-battle.js — CẦU NỐI cây chiêu mới ↔ trận đấu thật (10/12/2026)
 *
 *  Thầy chốt 10/12:
 *   - Mỗi con có cây chiêu theo hệ: Nhẹ 8 · Vừa 4 · Nặng 2 · Mega 1. Mỗi hàng chọn 1, đi lần lượt Nhẹ → Vừa → Nặng → Mega.
 *     Đã chọn thì KHÔNG đổi được. Giá: Nhẹ 1 · Vừa 2 · Nặng 3 · Mega 4 điểm (đủ cây = 10 điểm).
 *   - ĐIỂM CHIÊU = số bài đã học (pkm_passed_maps, tính cả bài cũ) − điểm đã dồn cho các con đang có.
 *     Dồn cho con nào cũng được. THẢ con đi → điểm của con đó tự HOÀN lại (vì con đó không còn trong túi).
 *   - Mega: con đã tiến hoá ít nhất 1 lần; con không có tiến hoá thì cần Lv.30.
 *   - Chưa chọn hàng nào → trong trận chỉ có 1 chiêu cơ bản (chiêu tự do). Có điểm mà chưa chọn → bảng chọn hiện trước trận.
 *   - Quái hoang / Trùm / Gym / Đội Hoả Tiễn: ra chiêu NGẪU NHIÊN trong cây của hệ nó.
 *  Chỉ là hình ảnh + luật chọn: sát thương / hồi chiêu vẫn theo hạng như cũ (TIER_DMG, TIER_RULES ở 3d-data-skills.js).
 *
 *  Tên chiêu trong trận: tr_<hệ>_<ô>_<hạng>  (vd tr_fire_ball_light) → server.js / server-skills.js nhận hạng theo đuôi.
 *  Lưu: pk.tree = { light: 'ball', medium: 'beam', heavy: 'comet', mega: true } trong pkm_inventory (đồng bộ Firebase như pk.mark).
 *
 *  Dùng (trận):
 *    await prepareTypes([meType, enType]);          // nạp + biên dịch sẵn → lần ra chiêu đầu không khựng
 *    playerSkills(pk) → [{ id, name, short, tier, icon }]   enemyPick(type, ids) → 1 chiêu ngẫu nhiên
 *    playSkill('tr_…', { attacker, target, missed, onImpact, tree, seed, crit })   (3d-skill.js tự chuyển sang đây)
 */
import { SKILL_NAMES, SKILL_VI } from './3d-skill.js';
import { getPassed } from './3d-data.js';
import '../pkm_evolution_data.js';

export const TIERS = ['light', 'medium', 'heavy', 'mega'];
export const COST = { light: 1, medium: 2, heavy: 3, mega: 4 };
export const TIER_VN = { light: 'Nhẹ', medium: 'Vừa', heavy: 'Nặng', mega: 'Mega' };
/** ô của cây (thứ tự giống 3d-tree-recipe-std.js ROWS và server-skills.js) */
export const ROWS = {
  light: ['claw', 'combo', 'dive', 'glide', 'ball', 'volley', 'rain', 'swarm'],
  medium: ['blast', 'sweep', 'beam', 'wall'],
  heavy: ['comet', 'vortex'],
  mega: ['mega'],
};
export const MEGA_LV = 30;
const TYPES = ['normal', 'fire', 'water', 'grass', 'electric', 'ice', 'fighting', 'poison', 'ground', 'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy'];
const SIDE_VN = { melee: 'cận', ranged: 'xa', mega: 'Mega' };
const TYPE_VN = { fire: 'Lửa', ice: 'Băng', electric: 'Điện', water: 'Nước', grass: 'Cỏ', poison: 'Độc', ground: 'Đất', flying: 'Bay', psychic: 'Siêu Linh',
  fighting: 'Giác Đấu', ghost: 'Ma', dragon: 'Rồng', dark: 'Bóng Tối', steel: 'Thép', rock: 'Đá', bug: 'Bọ', fairy: 'Tiên', normal: 'Thường' };

// ───────── túi Pokémon ─────────
export const readInv = () => { try { return JSON.parse(localStorage.getItem('pkm_inventory')) || []; } catch (e) { return []; } };
function saveInv(inv) {
  localStorage.setItem('pkm_inventory', JSON.stringify(inv));
  try { window.savePkmProgressToFirebase?.(); } catch (e) { /* */ }
}

// ───────── bộ chiêu đã chọn của 1 con ─────────
/** chỉ giữ ô hợp lệ, đúng thứ tự (thiếu hàng dưới → hàng trên không tính) */
export function picksOf(pk) {
  const t = (pk && pk.tree) || {}, out = {};
  for (const row of TIERS) {
    const v = row === 'mega' ? (t.mega ? 'mega' : null) : t[row];
    if (!v || !ROWS[row].includes(v)) break;
    out[row] = row === 'mega' ? true : v;
  }
  return out;
}
const spentOn = pk => { const p = picksOf(pk); return TIERS.reduce((s, r) => s + (p[r] ? COST[r] : 0), 0); };

// ───────── điểm chiêu ─────────
export const pointsTotal = () => getPassed().length;
export const pointsUsed = (inv = readInv()) => inv.reduce((s, pk) => s + spentOn(pk), 0);
export const pointsFree = (inv = readInv()) => Math.max(0, pointsTotal() - pointsUsed(inv));

// ───────── điều kiện Mega ─────────
let _evoTo = null;
function evoSets() {
  if (_evoTo) return _evoTo;
  const E = window.PKM_EVO || {}, to = new Set(), from = new Set();
  for (const [k, list] of Object.entries(E)) { from.add(Number(k)); (list || []).forEach(o => to.add(Number(o[0]))); }
  return (_evoTo = { to, from });
}
/** { ok, why } — đã tiến hoá ít nhất 1 lần, hoặc loài không tiến hoá được thì Lv.30 */
export function megaReady(pk) {
  const id = Number(pk && pk.id), { to, from } = evoSets();
  if (to.has(id)) return { ok: true, why: '' };
  if (!from.has(id)) return (pk.lv || 1) >= MEGA_LV ? { ok: true, why: '' } : { ok: false, why: `Loài này không tiến hoá — cần Lv.${MEGA_LV}` };
  return { ok: false, why: 'Cần tiến hoá ít nhất 1 lần' };
}

/** hàng kế tiếp phải chọn (null = đủ cây) */
export function nextRow(pk) { const p = picksOf(pk); return TIERS.find(r => !p[r]) || null; }
/** con này đang chọn được hàng kế tiếp không (đủ điểm + đủ điều kiện) */
export function canPickNext(pk, inv = readInv()) {
  const row = nextRow(pk); if (!row) return false;
  if (pointsFree(inv) < COST[row]) return false;
  if (row === 'mega' && !megaReady(pk).ok) return false;
  return true;
}
/** chọn 1 ô (không đổi được). Trả { ok, msg } */
export function pickSlot(uid, row, slot) {
  const inv = readInv(), pk = inv.find(x => x.uid === uid);
  if (!pk) return { ok: false, msg: 'Không tìm thấy Pokémon.' };
  if (nextRow(pk) !== row) return { ok: false, msg: 'Chọn lần lượt Nhẹ → Vừa → Nặng → Mega.' };
  if (!ROWS[row].includes(slot)) return { ok: false, msg: 'Chiêu không hợp lệ.' };
  if (pointsFree(inv) < COST[row]) return { ok: false, msg: `Cần ${COST[row]} điểm chiêu (còn ${pointsFree(inv)}). Học thêm bài để có điểm nhé!` };
  if (row === 'mega') { const m = megaReady(pk); if (!m.ok) return { ok: false, msg: m.why }; }
  pk.tree = { ...picksOf(pk), [row]: row === 'mega' ? true : slot };
  saveInv(inv);
  if (window.__t3d?.leadData?.uid === uid) window.__t3d.leadData.tree = pk.tree;
  return { ok: true, msg: '', pk };
}

// ───────── tên chiêu + công thức ─────────
export const idOf = (type, row, slot) => `tr_${type}_${slot}_${row}`;
export function parseId(id) {
  const m = /^tr_([a-z]+)_([a-z]+)_(light|medium|heavy|mega)$/.exec(id || '');
  if (!m || !TYPES.includes(m[1])) return null;
  const i = ROWS[m[3]].indexOf(m[2]);
  return i < 0 ? null : { type: m[1], slot: m[2], row: m[3], i };
}
const TREES = {}, LOADING = {};
/** nạp cây 1 hệ + đăng ký tên 15 chiêu (bảng chọn / băng-rôn dùng SKILL_NAMES, SKILL_VI) */
export function ensureType(type) {
  if (!TYPES.includes(type)) type = 'normal';
  if (TREES[type]) return Promise.resolve(TREES[type]);
  return LOADING[type] || (LOADING[type] = import('./3d-tree-recipes.js').then(m => m.loadTree(type)).then(t => {
    for (const row of TIERS) t.tree[row].forEach((R, i) => {
      const id = idOf(type, row, ROWS[row][i]);
      SKILL_NAMES[id] = (R.en || R.vn).toUpperCase();
      SKILL_VI[id] = R.vn;
    });
    return (TREES[type] = t);
  }));
}
const recipeOf = (type, row, i) => TREES[type]?.tree[row]?.[i] || null;
/** nạp + dựng sẵn nét vẽ + biên dịch shader các hệ trong trận (gọi lúc vào trận) */
export async function prepareTypes(types) {
  const list = [...new Set(types.filter(Boolean))];
  await Promise.all(list.map(t => ensureType(t).catch(e => console.warn('[tree]', t, e))));
  const { preloadSkills } = await import('./3d-tree-skill.js');
  for (const t of list) { try { await preloadSkills(TYPES.includes(t) ? t : 'normal'); } catch (e) { console.warn('[tree preload]', t, e); } }
}

const SVG_ICON = {
  melee: '<path d="M5 19L19 5M9 19l10-10M5 15L15 5"/>',
  ranged: '<circle cx="15" cy="12" r="5"/><path d="M2 9h6M2 15h6M4 12h5"/>',
  medium: '<path d="M3 12h13M12 6l6 6-6 6"/><circle cx="20" cy="12" r="1.5"/>',
  heavy: '<path d="M12 2l3 7h7l-5.5 4.5L18 21l-6-4-6 4 1.5-7.5L2 9h7z"/>',
  mega: '<circle cx="12" cy="12" r="4"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4M4 4l3 3M17 17l3 3M4 20l3-3M17 7l3-3"/>',
};
function entry(type, row, i) {
  const R = recipeOf(type, row, i); if (!R) return null;
  const id = idOf(type, row, ROWS[row][i]);
  const icon = row === 'light' ? SVG_ICON[R.side === 'melee' ? 'melee' : 'ranged'] : SVG_ICON[row];
  return { id, type, tier: row, name: R.en || R.vn, vi: R.vn, short: `${R.vn} · ${TIER_VN[row]}${row === 'mega' ? '' : ' ' + SIDE_VN[R.side]}`, icon, tree: true };
}
/** chiêu cây con này đã chọn (để vào bảng chọn chiêu trong trận) — rỗng nếu chưa chọn gì */
export async function playerSkills(pk) {
  const type = (pk && pk.type) || 'normal', p = picksOf(pk);
  if (!TIERS.some(r => p[r])) return [];
  await ensureType(type);
  return TIERS.filter(r => p[r]).map(r => entry(type, r, r === 'mega' ? 0 : ROWS[r].indexOf(p[r]))).filter(Boolean);
}
/** cả cây 1 hệ (15 chiêu) — quái hoang / Trùm bốc ngẫu nhiên trong này */
export async function typeSkills(type) {
  await ensureType(type);
  const t = TYPES.includes(type) ? type : 'normal';
  return TIERS.flatMap(r => ROWS[r].map((s, i) => entry(t, r, i))).filter(Boolean);
}
/** 4 chiêu ngẫu nhiên (mỗi hạng 1) cho quái — gọi mỗi lượt để đa dạng */
export async function enemySkills(type, tiers = TIERS) {
  await ensureType(type);
  const t = TYPES.includes(type) ? type : 'normal';
  return tiers.map(r => entry(t, r, Math.floor(Math.random() * ROWS[r].length))).filter(Boolean);
}
/** bộ chọn ngẫu nhiên (quái / con chưa có cây) — từ hạt giống để 2 máy giống nhau */
function randomPicks(seed) {
  let a = (seed * 2654435761) >>> 0;
  const r = n => { a = (a * 1664525 + 1013904223) >>> 0; return a % n; };
  return { light: ROWS.light[r(8)], medium: ROWS.medium[r(4)], heavy: ROWS.heavy[r(2)], mega: true };
}

// ───────── RA CHIÊU (3d-skill.js playSkill gặp tên tr_… thì gọi hàm này) ─────────
let _say = 0;
function say(text) {
  if (!text) return;
  const now = performance.now(), queue = now - _say < 1200; _say = now;
  import('./3d-ui-actions.js').then(m => m.speakEn(text + '!', { queue, rate: 0.95 })).catch(() => {});
}
/**
 * ctx = { attacker, target, missed, onImpact, crit, seed, tree (chiêu đã chọn của con ra đòn — để vẽ chuỗi kế thừa), fast (bỏ chuỗi) }
 */
export async function playTree(id, ctx) {
  let hit = false, A = ctx.attacker, T = ctx.target, resetUnit = null;
  const onHit = () => { if (hit) return; hit = true; ctx.onImpact && ctx.onImpact(); };
  try {
    const P = parseId(id); if (!P) throw new Error('Chiêu cây sai tên: ' + id);
    await ensureType(P.type);
    const R = recipeOf(P.type, P.row, P.i); if (!R) throw new Error('Chưa có chiêu ' + id);
    const { rollRecipe, castSkill } = await import('./3d-tree-skill.js');
    const M = await import('./3d-tree-moves.js'); resetUnit = M.resetUnit;
    say(R.en || '');
    const seed = Number.isFinite(ctx.seed) ? ctx.seed >>> 0 : (Math.random() * 2147483647) >>> 0;
    const kind = M.moveKind(A), who = 'u' + (A.id || '') + (ctx.who || '');
    const roll = rollRecipe(R, { seed, kind, crit: !!ctx.crit, miss: !!ctx.missed, who });
    // chuỗi kế thừa: Vừa ← Nhẹ đã chọn · Nặng ← Nhẹ + Vừa · Mega ← Nhẹ → Vừa → Nặng (con chưa có cây / quái: bốc theo hạt giống)
    let chain = [];
    if (!ctx.fast && P.row !== 'light') {
      const pk = picksOf({ tree: ctx.tree }), rnd = randomPicks(seed);
      const slot = row => (pk[row] && ROWS[row].includes(pk[row]) ? pk[row] : rnd[row]);
      const rows = P.row === 'medium' ? ['light'] : P.row === 'heavy' ? ['light', 'medium'] : ['light', 'medium', 'heavy'];   // 11/12: Nặng nhận gia vị cả Nhẹ + Vừa
      chain = rows.map((row, i) => {
        const X = recipeOf(P.type, row, ROWS[row].indexOf(slot(row)));
        return X && { R: X, roll: rollRecipe(X, { seed: (seed * 31 + i * 7) >>> 0, kind, who }) };
      }).filter(Boolean);
    }
    await castSkill(R, { A, T, roll, chain, onHit });
  } catch (e) {
    console.error('[tree skill]', id, e);
  } finally {
    if (!ctx.missed && !hit) onHit();     // chiêu lỗi giữa chừng vẫn trừ máu đúng luật
    if (resetUnit) {
      try { resetUnit(A); } catch (e) { /* */ }
      // mục tiêu: để hết động tác bị hất rồi mới về chỗ
      setTimeout(() => { try { if (!T._moveLock) resetUnit(T); } catch (e) { /* */ } }, 600);
    }
  }
}

// ───────── BẢNG CÂY CHIÊU (mở từ túi Pokémon, hoặc tự hiện trước trận khi có điểm) ─────────
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CSS = `
#tree-pick { position: fixed; inset: 0; z-index: 95; background: rgba(6,12,26,.6); display: none; align-items: center; justify-content: center; font-family: system-ui, sans-serif; }
#tree-pick.show { display: flex; }
#tree-pick .tp-card { width: min(640px, 96vw); max-height: 94vh; overflow-y: auto; background: #13253f; color: #fff; border-radius: 22px; padding: 14px; box-shadow: 0 10px 40px rgba(0,0,0,.5); border: 2px solid var(--tc, #ffcb05); }
#tree-pick .tp-h { display: flex; align-items: center; gap: 10px; }
#tree-pick .tp-h img { width: 54px; height: 54px; image-rendering: pixelated; background: rgba(255,255,255,.08); border-radius: 12px; }
#tree-pick .tp-h b { font-size: 17px; font-weight: 900; display: block; }
#tree-pick .tp-h small { color: #b9c7dc; font-weight: 800; font-size: 12px; }
#tree-pick .tp-pts { margin-left: auto; text-align: right; font-size: 11px; font-weight: 800; color: #b9c7dc; }
#tree-pick .tp-pts b { font-size: 22px; color: #ffe14d; display: block; }
#tree-pick .tp-note { margin: 8px 0 4px; font-size: 12.5px; font-weight: 800; color: #ffe48a; }
#tree-pick .tp-row { margin-top: 8px; }
#tree-pick .tp-lab { font-size: 12px; font-weight: 900; color: #b9c7dc; margin-bottom: 4px; }
#tree-pick .tp-lab i { font-style: normal; color: #ffe14d; }
#tree-pick .tp-cells { display: flex; flex-wrap: wrap; gap: 5px; justify-content: center; }
#tree-pick .tp-c { flex: 1 1 22%; min-width: 120px; max-width: 200px; min-height: 46px; border-radius: 12px; padding: 5px 8px; background: rgba(255,255,255,.08); color: #fff; text-align: left; border: 2px solid transparent; font: 800 13px system-ui, sans-serif; }
#tree-pick .tp-c small { display: block; font-size: 10.5px; color: #b9c7dc; font-weight: 700; }
#tree-pick .tp-c.melee { box-shadow: inset 4px 0 0 #ff8a5b; } #tree-pick .tp-c.ranged { box-shadow: inset 4px 0 0 #5bc0ff; } #tree-pick .tp-c.mega { box-shadow: inset 4px 0 0 #ffe14d; }
#tree-pick .tp-c.got { background: var(--tc, #ffcb05); color: #10203a; } #tree-pick .tp-c.got small { color: #213a5e; }
#tree-pick .tp-c.open { border-color: #ffe14d; animation: tpPulse 1.2s infinite; }
#tree-pick .tp-c.sel { border-color: #fff; background: rgba(255,225,77,.25); animation: none; }
#tree-pick .tp-c.off { opacity: .38; }
@keyframes tpPulse { 50% { border-color: rgba(255,225,77,.3); } }
#tree-pick .tp-info { margin-top: 10px; background: rgba(255,255,255,.06); border-radius: 14px; padding: 10px; font-size: 12.5px; line-height: 1.45; min-height: 40px; color: #dfe8f5; }
#tree-pick .tp-info b { color: #ffe14d; font-size: 14px; }
#tree-pick .tp-btns { display: flex; gap: 8px; margin-top: 10px; flex-wrap: wrap; }
#tree-pick .tp-btns button { flex: 1; min-width: 120px; height: 44px; border-radius: 14px; font: 900 14px system-ui, sans-serif; background: rgba(255,255,255,.12); color: #fff; }
#tree-pick .tp-btns .go { background: #2fd07a; color: #06301a; } #tree-pick .tp-btns .go:disabled { opacity: .4; }
#tree-pick .tp-btns .yes { background: #ff6b5a; color: #fff; }
#tree-pick .tp-why { color: #ff9b8f; font-weight: 800; font-size: 12px; margin-top: 6px; min-height: 16px; }
`;
const ROW_SHOW = [['mega', 'MEGA (4 điểm)'], ['heavy', 'Nặng (3 điểm)'], ['medium', 'Vừa (2 điểm)'], ['light', 'Nhẹ (1 điểm)']];
const TYPE_COL = { normal: '#c8c4a8', fire: '#ff8a3d', water: '#4fa3ff', grass: '#5fd068', electric: '#ffd23d', ice: '#8fe3f0', fighting: '#e0614f', poison: '#b06ad8', ground: '#e0b85a', flying: '#9fb3ff', psychic: '#ff6fa8', bug: '#a8c83a', rock: '#c8aa5a', ghost: '#8a74c8', dragon: '#7a66ff', dark: '#8a7462', steel: '#a8b8c8', fairy: '#ff9ee0' };

/**
 * Mở bảng cây chiêu của 1 con.
 *  opts.gate = true: hiện TRƯỚC TRẬN (con có điểm mà chưa chọn) → nút "Vào trận"; chưa có chiêu Nhẹ thì phải chọn ít nhất 1.
 *  Trả Promise khi đóng bảng.
 */
export async function openTree(pk0, opts = {}) {
  if (!document.getElementById('tree-pick-css')) { const st = document.createElement('style'); st.id = 'tree-pick-css'; st.textContent = CSS; document.head.appendChild(st); }
  let box = document.getElementById('tree-pick');
  if (!box) { box = document.createElement('div'); box.id = 'tree-pick'; document.body.appendChild(box); }
  const type = TYPES.includes(pk0.type) ? pk0.type : 'normal';
  box.innerHTML = '<div class="tp-card"><div class="tp-note">Đang tải cây chiêu…</div></div>'; box.classList.add('show');
  try { await ensureType(type); } catch (e) { box.innerHTML = '<div class="tp-card"><div class="tp-note">Chưa tải được cây chiêu. Kiểm tra mạng rồi thử lại nhé.</div><div class="tp-btns"><button class="x">Đóng</button></div></div>'; }
  return new Promise(resolve => {
    let sel = null, confirm = false;
    const close = () => { box.classList.remove('show'); box.innerHTML = ''; resolve(); };
    const xb = box.querySelector('.tp-btns .x'); if (xb) { xb.onclick = close; return; }
    const draw = () => {
      const inv = readInv(), pk = inv.find(x => x.uid === pk0.uid) || pk0, p = picksOf(pk), row = nextRow(pk), free = pointsFree(inv);
      const mega = megaReady(pk), afford = row && free >= COST[row] && (row !== 'mega' || mega.ok);
      const must = opts.gate && !p.light && afford;
      const T = TREES[type];
      box.style.setProperty('--tc', TYPE_COL[type] || '#ffcb05');
      const cell = (r, i) => {
        const R = T.tree[r][i], slot = ROWS[r][i], got = r === 'mega' ? !!p.mega : p[r] === slot;
        const isOpen = r === row && afford, isSel = sel && sel.r === r && sel.i === i;
        const off = !got && !isOpen;
        return `<button class="tp-c ${R.side} ${got ? 'got' : ''} ${isOpen ? 'open' : ''} ${isSel ? 'sel' : ''} ${off ? 'off' : ''}" data-r="${r}" data-i="${i}">${got ? '✓ ' : ''}${esc(R.vn)}<small>${esc(R.en || '')} · ${SIDE_VN[R.side] || ''}</small></button>`;
      };
      const R = sel ? T.tree[sel.r][sel.i] : null;
      const status = !row ? '🌟 Đã đủ cả cây chiêu!'
        : row === 'mega' && !mega.ok ? `🔒 Mega: ${mega.why}.`
        : free < COST[row] ? `Cần ${COST[row]} điểm để mở hàng ${TIER_VN[row]} (còn ${free}). Học thêm bài để có điểm nhé!`
        : `👉 Chọn 1 chiêu hàng ${TIER_VN[row]} (${COST[row]} điểm). Đã chọn thì KHÔNG đổi được.`;
      box.innerHTML = `<div class="tp-card">
        <div class="tp-h"><img src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${Number(pk.id) || 25}.png" alt="">
          <div><b>🌳 Cây chiêu · ${esc(pk.name || 'Pokémon')}</b><small>Hệ ${TYPE_VN[type] || esc(type)} · chọn lần lượt Nhẹ → Vừa → Nặng → Mega · chiêu trên mở màn bằng chiêu đã chọn ở dưới</small></div>
          <div class="tp-pts"><b>${free}</b>điểm chiêu<br><span style="font-weight:700">(${pointsTotal()} bài đã học)</span></div></div>
        ${opts.gate ? `<div class="tp-note">${must ? '⚔️ Chọn chiêu cho ' + esc(pk.name) + ' trước khi vào trận nhé! Chưa chọn thì chỉ có 1 chiêu cơ bản.' : '⚔️ Bạn còn điểm chiêu — chọn thêm trước khi vào trận, hoặc để dành cho con khác.'}</div>` : ''}
        ${ROW_SHOW.map(([r, lab]) => `<div class="tp-row"><div class="tp-lab">${lab}${p[r] ? ' <i>✓ đã chọn</i>' : ''}</div><div class="tp-cells">${T.tree[r].map((_, i) => cell(r, i)).join('')}</div></div>`).join('')}
        <div class="tp-info">${R ? `<b>${esc(R.vn)}</b> · ${esc(R.en || '')} · ${TIER_VN[sel.r]} ${SIDE_VN[R.side] || ''}<br>${esc(R.core || '')}` : status}</div>
        <div class="tp-why" id="tp-why"></div>
        <div class="tp-btns">
          ${R ? `<button class="pv">▶ Xem thử</button>` : ''}
          ${R && sel.r === row && afford ? `<button class="${confirm ? 'yes' : 'go'}">${confirm ? `Chắc chắn chọn ${esc(R.vn)}?` : `Chọn · ${COST[sel.r]} điểm`}</button>` : ''}
          <button class="x" ${must ? 'disabled style="opacity:.35"' : ''}>${opts.gate ? (must ? 'Chọn 1 chiêu Nhẹ để vào trận' : 'Vào trận') : 'Đóng'}</button>
        </div></div>`;
      box.querySelectorAll('.tp-c').forEach(b => b.onclick = () => { sel = { r: b.dataset.r, i: +b.dataset.i }; confirm = false; draw(); });
      const pv = box.querySelector('.pv');
      if (pv) pv.onclick = () => {
        // xem thử ở trang thử chiêu (tab mới): đúng hệ, đúng con, đúng chuỗi kế thừa đã chọn
        const key = T.tree[sel.r][sel.i].key, q = new URLSearchParams({ t: type, s: key, a: String(Number(pk.id) || 25), auto: '1' });
        for (const r of ['light', 'medium', 'heavy']) if (p[r]) q.set('p' + r[0], T.tree[r][ROWS[r].indexOf(p[r])].key);
        window.open('./3d-tree-skill.html?' + q.toString(), '_blank');
      };
      const go = box.querySelector('.go, .yes');
      if (go) go.onclick = () => {
        if (!confirm) { confirm = true; draw(); return; }
        const r = pickSlot(pk.uid, sel.r, ROWS[sel.r][sel.i]);
        if (!r.ok) { document.getElementById('tp-why').textContent = r.msg; return; }
        try { import('./3d-sound.js').then(m => m.Sfx.select && m.Sfx.select()); } catch (e) { /* */ }
        opts.onPick && opts.onPick(r.pk, sel.r);
        sel = null; confirm = false; draw();
      };
      const x = box.querySelector('.tp-btns .x');
      if (x && !must) x.onclick = close;
    };
    draw();
  });
}
/** gọi TRƯỚC TRẬN: con đi cùng có điểm mà chưa chọn hàng kế tiếp → hiện bảng chọn (chưa có chiêu Nhẹ thì bắt chọn) */
const _reminded = new Set();
export async function gateBeforeBattle(pk) {
  if (!pk || !pk.uid) return;
  const inv = readInv(), me = inv.find(x => x.uid === pk.uid);
  if (!me || !canPickNext(me, inv)) return;
  // chưa có chiêu Nhẹ → BẮT chọn; đã có rồi mà còn điểm → nhắc 1 lần mỗi hàng (có thể để dành điểm cho con khác)
  const key = me.uid + ':' + nextRow(me);
  if (picksOf(me).light && _reminded.has(key)) return;
  _reminded.add(key);
  await openTree(me, { gate: true });
  const after = readInv().find(x => x.uid === pk.uid);
  if (after) pk.tree = after.tree;
}
