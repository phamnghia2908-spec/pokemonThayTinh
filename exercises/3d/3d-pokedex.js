/**
 * 3d-pokedex.js — Pokédex: soi Pokémon để biết thông tin (chốt 29/11).
 *
 *  - Pokémon chưa soi chỉ hiện "???" (không tên, không sao). Soi 1 lần → ghi vào Pokédex mãi mãi.
 *    Loài đã có trong túi cũng tính là đã biết.
 *  - Thẻ thông tin: tên, hệ, sao, cân nặng, chiều cao, cách đi cùng (cưỡi / lướt nước / bay / ôm),
 *    1 câu tiếng Anh ngắn có đọc to + nghĩa tiếng Việt.
 *  - Sổ Pokédex: các loài đã soi / đã bắt.
 *  - Lưu 't3d_dex' (mảng số Pokédex), gửi kèm lượt lưu Firebase sẵn có.
 */
import * as THREE from 'three';
import { Core } from './3d-core.js';
import { species } from './3d-data-species.js';
import { speakEn } from './3d-ui-actions.js';
import { areasFor } from './3d-areas.js';
import { displayHeight } from './3d-sprites.js';
import { isUpright } from './3d-data-shape.js';
import '../pkm_evolution_data.js';         // window.PKM_EVO — chuỗi tiến hoá (chung với 2D)
import '../pkm_level_rules.js';            // window.PKM_RULES.evoInfo — xét đủ điều kiện

const KEY = 't3d_dex';
const ART = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
const PNG = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;

export const TYPE_VI = {
  normal: 'Thường', fire: 'Lửa', water: 'Nước', electric: 'Điện', grass: 'Cỏ', ice: 'Băng', fighting: 'Giác Đấu',
  poison: 'Độc', ground: 'Đất', flying: 'Bay', psychic: 'Siêu Linh', bug: 'Bọ', rock: 'Đá', ghost: 'Ma',
  dragon: 'Rồng', dark: 'Bóng Tối', steel: 'Thép', fairy: 'Tiên',
};
const TYPE_COLOR = {
  normal: '#a8a77a', fire: '#ee8130', water: '#6390f0', electric: '#e5c21d', grass: '#7ac74c', ice: '#76cfcb', fighting: '#c22e28',
  poison: '#a33ea1', ground: '#d9b552', flying: '#a98ff3', psychic: '#f95587', bug: '#a6b91a', rock: '#b6a136', ghost: '#735797',
  dragon: '#6f35fc', dark: '#705746', steel: '#a7a7c7', fairy: '#d685ad',
};

/** Luật đi cùng (chốt 01/12 tối) — xét CẢ cân nặng LẪN chiều cao hiện trên màn hình (người chơi cao ~1,25 m):
 *   - Cưỡi trên cạn: ≥ 50 kg và cao ≥ 1,6 m
 *   - Bay cao (ngồi trên lưng): hệ Bay, ≥ 50 kg, cao ≥ 2 m
 *   - Kéo người bay rà (bám chân): hệ Bay, ≥ 20 kg, cao ≥ 1,6 m, chưa đủ bay cao
 *   - Kéo người chạy theo sau (trên cạn): ≥ 20 kg, không cưỡi được, không phải hệ Bay kéo bay được
 *   - Lướt nước: hệ Nước / Rồng · Ôm, ngồi vai: < 7 kg */
export const RIDE_KG = 50, CARRY_KG = 7, PULL_KG = 20, RIDE_H = 1.6, FLY_MIN_H = 2;
export function moveRules(s) {
  if (!s) return { ride: false, surf: false, fly: false, glide: false, tow: false, assist: false, carry: false, upright: false, h: 0 };
  const h = displayHeight(s.id) || 0, flier = s.types.includes('flying');
  const ride = s.kg >= RIDE_KG && h >= RIDE_H;
  const fly = flier && s.kg >= RIDE_KG && h >= FLY_MIN_H;
  const glide = flier && !fly && s.kg >= PULL_KG && h >= RIDE_H;
  const tow = !ride && !glide && !fly && s.kg >= PULL_KG;
  const assist = s.kg >= CARRY_KG && s.kg < PULL_KG;          // 04/12: 🤝 Hỗ trợ — 7 kg tới dưới 20 kg chạy cùng, cả 2 nhanh hơn
  return { h, upright: isUpright(s.id), ride, fly, glide, tow, assist, surf: s.types.includes('water') || s.types.includes('dragon'), carry: s.kg < CARRY_KG };
}
export function mobility(s) {
  if (!s) return [];
  const r = moveRules(s), out = [];
  if (r.ride) out.push(r.upright ? { k: 'ride', ic: '🎒', vi: 'Cõng người được', en: 'piggyback' } : { k: 'ride', ic: '🏇', vi: 'Cưỡi được', en: 'ride' });
  if (r.tow) out.push({ k: 'tow', ic: '🪢', vi: 'Kéo người chạy theo', en: 'tow' });
  if (r.surf) out.push({ k: 'surf', ic: '🌊', vi: 'Lướt nước', en: 'surf' });
  if (r.fly) out.push({ k: 'fly', ic: '🪽', vi: 'Bay cao chở người', en: 'fly' });
  if (r.glide) out.push({ k: 'glide', ic: '🪁', vi: 'Kéo người bay rà', en: 'glide' });
  if (s.kg < CARRY_KG) out.push({ k: 'scout', ic: '🔭', vi: 'Trinh sát (khi ôm)', en: 'scout' });
  if (s.kg >= CARRY_KG && s.kg < 20) out.push({ k: 'assist', ic: '🤝', vi: 'Hỗ trợ chạy nhanh', en: 'support' });
  if (s.kg >= CARRY_KG && s.kg < 20) out.push({ k: 'dig', ic: '⛏️', vi: 'Tìm đồ lấp lánh', en: 'dig' });
  if (s.kg < CARRY_KG) out.push({ k: 'carry', ic: '🤗', vi: 'Ôm / ngồi vai', en: 'carry' });
  return out;
}

// ───────────── dữ liệu ─────────────
function loadSeen() { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return new Set(Array.isArray(a) ? a.map(Number) : []); } catch (e) { return new Set(); } }
function ownedIds() {
  try { return new Set((JSON.parse(localStorage.getItem('pkm_inventory')) || []).map(p => Number(p.id)).filter(Boolean)); }
  catch (e) { return new Set(); }
}
let seen = loadSeen(), owned = ownedIds(), ownedAt = 0;
const refreshOwned = () => { if (performance.now() - ownedAt > 3000) { owned = ownedIds(); ownedAt = performance.now(); } };
const saveCloud = () => { try { window.savePkmProgressToFirebase?.(); } catch (e) { /* lưu sau */ } };

export const Dex = {
  /** Đã biết loài này chưa (đã soi hoặc đang có trong túi) */
  known(id) { id = Number(id); if (seen.has(id)) return true; refreshOwned(); return owned.has(id); },
  seenCount() { return seen.size; },
  mark(id, cloud = true) {
    id = Number(id);
    if (!id || seen.has(id)) return false;
    seen.add(id);
    try { localStorage.setItem(KEY, JSON.stringify([...seen])); } catch (e) { /* */ }
    if (cloud) saveCloud();
    window.dispatchEvent(new CustomEvent('t3d-dex', { detail: { id } }));
    return true;
  },
  /** Soi 1 con trên bản đồ: tia quét từ người chơi tới con đó rồi mở thẻ thông tin */
  async scan(from, target, id) {
    const isNew = !this.known(id);
    await beam(from, target);
    this.mark(id);
    showCard(id, isNew);
  },
  card: (id) => showCard(id, false),
  open: () => openBook(),
};

// ───────────── tia quét ─────────────
let glowTex = null;
function glow() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}
function beam(from, target) {
  return new Promise(res => {
    if (!from || !target || !Core.scene) { res(); return; }
    beep(880, 0.08); setTimeout(() => beep(1320, 0.1), 120);
    const N = 14, dots = [];
    for (let i = 0; i < N; i++) {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: i % 2 ? '#7fe3ff' : '#ff5a5a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
      m.renderOrder = 30; Core.scene.add(m); dots.push(m);
    }
    const ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: '#7fe3ff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    Core.scene.add(ring);
    const a = from.clone().setY(from.y + 1.2), b = target.clone().setY(target.y + 0.8);
    const t0 = performance.now(), dur = 700;
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / dur);
      dots.forEach((m, i) => {
        const t = ((i / N) + k * 1.5) % 1;
        m.position.lerpVectors(a, b, t);
        m.scale.setScalar(0.35 + 0.15 * Math.sin(t * Math.PI));
        m.material.opacity = Math.sin(k * Math.PI) * 0.9;
      });
      ring.position.copy(b); ring.scale.setScalar(1.2 + 1.6 * k); ring.material.opacity = 0.7 * Math.sin(k * Math.PI);
      if (k < 1) requestAnimationFrame(step);
      else { dots.forEach(m => { Core.scene.remove(m); m.material.dispose(); }); Core.scene.remove(ring); ring.material.dispose(); res(); }
    };
    step();
  });
}
function beep(f, d) {
  try {
    const ctx = window.__t3dAudioCtx; if (!ctx || localStorage.getItem('t3d_sfx') === '0') return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f; g.gain.value = 0.05;
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + d);
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + d);
  } catch (e) { /* */ }
}

// ───────────── giao diện ─────────────
let css = false;
function addCss() {
  if (css) return; css = true;
  const st = document.createElement('style');
  st.textContent = `
.dx-wrap { position: fixed; inset: 0; z-index: 60; display: flex; align-items: center; justify-content: center; background: rgba(8,14,30,.55); padding: 14px; }
.dx-card { width: min(380px, 100%); max-height: 92vh; overflow: auto; border-radius: 22px; background: #fff; color: #18233d; box-shadow: 0 14px 40px rgba(0,0,0,.45);
  border: 4px solid #e5483b; font-family: inherit; }
.dx-top { position: relative; background: linear-gradient(160deg, #e5483b, #b8242b); color: #fff; padding: 12px 14px 0; border-radius: 16px 16px 0 0; min-height: 150px; }
.dx-top .dx-no { font-weight: 800; font-size: 13px; opacity: .85; }
.dx-top .dx-new { position: absolute; right: 12px; top: 10px; background: #ffcb05; color: #3a2a00; font-weight: 900; font-size: 12px; padding: 3px 9px; border-radius: 99px; }
.dx-top img { display: block; margin: 0 auto; width: 150px; height: 150px; object-fit: contain; filter: drop-shadow(0 6px 8px rgba(0,0,0,.35)); }
.dx-body { padding: 10px 16px 16px; }
.dx-name { font-size: 24px; font-weight: 900; margin: 0; }
.dx-stars { color: #f2a900; font-size: 20px; letter-spacing: 1px; }
.dx-types { display: flex; gap: 6px; margin: 6px 0 10px; flex-wrap: wrap; }
.dx-types span { color: #fff; font-weight: 800; font-size: 12px; padding: 4px 10px; border-radius: 99px; }
.dx-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.dx-grid div { background: #f1f4fa; border-radius: 12px; padding: 8px 10px; }
.dx-grid small { display: block; color: #5a6b8c; font-weight: 700; font-size: 11px; }
.dx-grid b { font-size: 16px; }
.dx-mob { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
.dx-mob span { background: #e9f7ee; color: #1d6b3a; font-weight: 800; font-size: 12px; padding: 5px 10px; border-radius: 99px; }
.dx-mob span.off { background: #f1f4fa; color: #7a879f; }
.dx-evo { margin-top: 12px; background: #f2f0ff; border-radius: 14px; padding: 10px 12px; }
.dx-evo-h { font-weight: 900; font-size: 13px; color: #4b3aa8; margin-bottom: 6px; }
.dx-evo p { margin: 6px 0 0; font-size: 13px; line-height: 1.4; }
.dx-evo-row { display: flex; align-items: center; gap: 4px; overflow-x: auto; padding-bottom: 2px; }
.dx-evo-ar { color: #8b7fd6; font-weight: 900; flex: none; }
.dx-evo-st { display: flex; flex-wrap: wrap; gap: 4px; justify-content: center; flex: none; max-width: 100%; }
.dx-evo-st.br { flex: 1 1 auto; min-width: 0; border: 2px dashed #c6bdf5; border-radius: 12px; padding: 14px 4px 4px; position: relative; }
.dx-evo-st.br small { position: absolute; top: 1px; left: 0; right: 0; text-align: center; font-size: 10px; font-weight: 900; color: #6d5fd0; }
.dx-evo-it { display: flex; flex-direction: column; align-items: center; width: 68px; padding: 2px; border-radius: 10px; background: #fff; color: #18233d; }
.dx-evo-it img { width: 48px; height: 48px; image-rendering: pixelated; }
.dx-evo-it b { font-size: 9.5px; line-height: 1.1; text-align: center; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dx-evo-it i { font-style: normal; font-size: 10px; font-weight: 900; color: #fff; background: #6d5fd0; border-radius: 99px; padding: 1px 6px; }
.dx-evo-it.cur { outline: 3px solid #ffcb05; }
.dx-evo-it.unk img { filter: brightness(0) opacity(.45); }
.dx-evo-it[disabled] { opacity: 1; cursor: default; }
.dx-evo-me { margin-top: 8px; font-size: 12px; font-weight: 700; color: #4a5672; }
button.dx-evo-me.ok { display: block; width: 100%; background: linear-gradient(90deg,#ffcb05,#ff9f1a); color: #3a2400; border-radius: 12px; padding: 8px 10px; font-size: 13px; animation: dxPulse 1.4s ease-in-out infinite; }
@keyframes dxPulse { 50% { transform: scale(1.03); } }
@media (prefers-reduced-motion: reduce) { button.dx-evo-me.ok { animation: none; } }
.dx-say { margin-top: 12px; display: flex; gap: 10px; align-items: flex-start; background: #fff7d6; border-radius: 14px; padding: 10px 12px; }
.dx-say p { margin: 0; font-weight: 800; line-height: 1.35; }
.dx-say p small { display: block; font-weight: 600; color: #6b5a1a; margin-top: 3px; }
.dx-say button { flex: none; width: 38px; height: 38px; border-radius: 50%; background: #ffcb05; font-size: 18px; }
.dx-btns { display: flex; gap: 8px; margin-top: 14px; }
.dx-btns button { flex: 1; height: 44px; border-radius: 14px; font-weight: 900; font-size: 15px; background: #e8edf7; color: #24406b; }
.dx-btns button.pri { background: #e5483b; color: #fff; }
.dx-book { width: min(560px, 100%); height: min(640px, 92vh); display: flex; flex-direction: column; border-radius: 22px; background: #fff; color: #18233d;
  border: 4px solid #e5483b; overflow: hidden; }
.dx-bh { background: linear-gradient(160deg, #e5483b, #b8242b); color: #fff; padding: 12px 14px; display: flex; align-items: center; gap: 10px; }
.dx-bh b { font-size: 18px; flex: 1; }
.dx-bh small { display: block; font-weight: 700; opacity: .9; }
.dx-bh button { width: 36px; height: 36px; border-radius: 50%; background: rgba(255,255,255,.2); color: #fff; font-size: 18px; font-weight: 900; }
.dx-tabs { display: flex; gap: 6px; padding: 8px 10px; background: #f5f7fb; }
.dx-tabs button { flex: 1; height: 34px; border-radius: 10px; font-weight: 800; background: #e3e9f4; color: #24406b; }
.dx-tabs button.on { background: #24406b; color: #fff; }
.dx-list { flex: 1; overflow: auto; padding: 10px; display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 8px; align-content: start; }
.dx-it { background: #f1f4fa; border-radius: 14px; padding: 6px 4px 8px; text-align: center; font-family: inherit; color: #18233d; }
.dx-it img { width: 72px; height: 72px; object-fit: contain; image-rendering: pixelated; }
.dx-it b { display: block; font-size: 12px; }
.dx-it small { color: #f2a900; font-size: 11px; }
.dx-it.own { background: #e9f7ee; }
@media (orientation: landscape) and (max-height: 520px) {
  .dx-card { width: min(700px, 100%); display: flex; }
  .dx-top { width: 38%; flex: none; border-radius: 16px 0 0 16px; }
  .dx-top img { width: 150px; height: 150px; margin-top: 24px; }
  .dx-body { flex: 1; max-height: 88vh; overflow: auto; padding-top: 12px; }
}
.dx-empty { grid-column: 1 / -1; text-align: center; color: #5a6b8c; padding: 30px 10px; font-weight: 700; line-height: 1.5; }`;
  document.head.appendChild(st);
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const kgTxt = kg => kg >= 10 ? Math.round(kg) : kg;

/** Câu tiếng Anh ngắn cho học sinh tiểu học + nghĩa Việt */
function sentence(s) {
  const t = s.types.map(x => x[0].toUpperCase() + x.slice(1));
  const type = t.length > 1 ? `${t[0]} and ${t[1]}` : t[0];
  const tVi = s.types.map(x => TYPE_VI[x]).join(' và ');
  const kg = kgTxt(s.kg);
  const big = s.kg >= RIDE_KG ? ['It is big. I can ride it!', 'Nó to lắm. Mình cưỡi được!']
    : s.kg < CARRY_KG ? ['It is small. I can hold it!', 'Nó nhỏ xíu. Mình ôm được!']
    : ['It can walk with me.', 'Nó đi cùng mình được.'];
  return {
    en: `This is ${s.name}. It is a ${type} type. It weighs ${kg} kilograms. ${big[0]}`,
    vi: `Đây là ${s.name}. Nó thuộc hệ ${tVi}. Nó nặng ${kg} ki-lô-gam. ${big[1]}`,
  };
}

// ───────────── chuỗi tiến hoá ─────────────
const EVO = () => window.PKM_EVO || {};
let preOf = null;    // id loài → id dạng trước (dựng 1 lần)
function prevOf(id) {
  if (!preOf) { preOf = {}; Object.entries(EVO()).forEach(([from, list]) => (list || []).forEach(([to]) => { preOf[to] = Number(from); })); }
  return preOf[id];
}
const stageNow = id => { let n = 0, c = id, g = 0; while (prevOf(c) && g++ < 6) { n++; c = prevOf(c); } return n; };
const nextOf = id => (EVO()[id] || []).map(([to, name, lv]) => ({ id: to, name, lv }));
const STONE_LV = [16, 32];                 // tiến hoá bằng đá cũng cần đủ cấp (khớp pkm_level_rules.js)
const condTxt = (lv, st = 0) => lv > 0 ? `Lv.${lv}` : `Lv.${STONE_LV[Math.min(st, 1)]}+💎`;
/** các tầng: [[{id}], [{id,lv,from}...], ...] bắt đầu từ dạng đầu tiên */
function evoStages(id) {
  let root = id, guard = 0;
  while (prevOf(root) && guard++ < 5) root = prevOf(root);
  const stages = [[{ id: root }]];
  for (let i = 0; i < 4; i++) {
    const nx = stages[i].flatMap(x => nextOf(x.id).map(n => ({ ...n, from: x.id, st: i })));
    if (!nx.length) break;
    stages.push(nx);
  }
  return stages;
}
function evoHtml(s) {
  const stages = evoStages(s.id);
  const mine = (() => { try { return (JSON.parse(localStorage.getItem('pkm_inventory')) || []).filter(p => Number(p.id) === s.id); } catch (e) { return []; } })();
  const nexts = nextOf(s.id);
  let how;
  if (!nexts.length) how = stages.length > 1 ? `<b>${esc(s.name)}</b> là <b>dạng cuối</b> — không tiến hoá nữa.` : `<b>${esc(s.name)}</b> không tiến hoá.`;
  else if (nexts.length > 1) {
    const st = nexts.every(n => !(n.lv > 0)) ? ' — cần <b>1 Đá Tiến Hoá</b>' : '';
    how = `Có <b>${nexts.length} hướng tiến hoá</b>, được <b>chọn 1</b>${st}. Con nào hiện <b>???</b> thì soi được mới biết tên.`;
  } else how = `Tiến hoá thành <b>${Dex.known(nexts[0].id) ? esc(nexts[0].name) : '???'}</b> khi ${nexts[0].lv > 0 ? `đạt <b>Lv.${nexts[0].lv}</b>` : `đạt <b>${condTxt(0, stageNow(s.id)).replace('+💎', '')}</b> và dùng <b>1 Đá Tiến Hoá</b> (mua ở Cửa hàng)`}.`;
  // con mình đang có: con nào đủ điều kiện?
  const R = window.PKM_RULES; let mineHtml = '';
  if (R && mine.length && nexts.length) {
    const rd = mine.find(p => { try { return R.evoInfo(p).ready.length > 0; } catch (e) { return false; } });
    const best = rd || mine.slice().sort((a, b) => (b.lv || 1) - (a.lv || 1))[0];
    mineHtml = rd
      ? `<button class="dx-evo-me ok" data-uid="${esc(rd.uid || '')}">✨ ${esc(rd.nickname || rd.name)} Lv.${rd.lv || 1} của bạn <b>tiến hoá được!</b> · Mở Túi</button>`
      : `<div class="dx-evo-me">Con của bạn: Lv.${best.lv || 1} — ${(() => {
          const lvs = nexts.filter(n => n.lv > 0).map(n => n.lv), need = lvs.length ? Math.min(...lvs) : 0, stones = Number(localStorage.getItem('pkm_evo_stones') || 0);
          const sl = STONE_LV[Math.min(stageNow(s.id), 1)]; return need ? `cần <b>Lv.${need}</b> (còn ${Math.max(0, need - (best.lv || 1))} cấp)` : `cần <b>Lv.${sl}</b> (còn ${Math.max(0, sl - (best.lv || 1))} cấp) + <b>1 Đá Tiến Hoá</b> (bạn đang có ${stones})`;
        })()}</div>`;
  }
  const item = x => {
    const k = Dex.known(x.id), sp = species(x.id), nm = k && sp ? sp.name : '???';
    return `<button class="dx-evo-it${x.id === s.id ? ' cur' : ''}${k ? '' : ' unk'}" data-id="${x.id}" ${k && x.id !== s.id ? '' : 'disabled'}>
      ${x.lv !== undefined ? `<i>${condTxt(x.lv, x.st)}</i>` : ''}<img src="${PNG(x.id)}" alt="" loading="lazy"><b>${esc(nm)}</b></button>`;
  };
  const chain = stages.length > 1 ? `<div class="dx-evo-row">${stages.map((st, i) => (i ? '<span class="dx-evo-ar">➜</span>' : '') + `<div class="dx-evo-st${st.length > 1 ? ' br' : ''}">${st.length > 1 ? '<small>chọn 1</small>' : ''}${st.map(item).join('')}</div>`).join('')}</div>` : '';
  return `<div class="dx-evo"><div class="dx-evo-h">🧬 Tiến hoá · Evolution</div>${chain}<p>${how}</p>${mineHtml}</div>`;
}

function close(el) { el.remove(); }
function showCard(id, isNew) {
  const s = species(id); if (!s) return;
  addCss();
  const say = sentence(s), mob = mobility(s);
  const el = document.createElement('div'); el.className = 'dx-wrap';
  el.innerHTML = `<div class="dx-card" role="dialog" aria-label="Pokédex">
    <div class="dx-top"><div class="dx-no">Pokédex · Số ${String(s.id).padStart(4, '0')}</div>${isNew ? '<div class="dx-new">MỚI!</div>' : ''}
      <img src="${ART(s.id)}" alt="" onerror="this.src='${PNG(s.id)}'"></div>
    <div class="dx-body">
      <h2 class="dx-name">${esc(s.name)}</h2>
      <div class="dx-stars">${'★'.repeat(s.stars)}<span style="color:#d5dbe6">${'★'.repeat(Math.max(0, 5 - s.stars))}</span>${s.legend ? ' <small style="color:#d6339b;font-weight:900;font-size:13px">HUYỀN THOẠI</small>' : ''}</div>
      <div class="dx-types">${s.types.map(t => `<span style="background:${TYPE_COLOR[t]}">${TYPE_VI[t]}</span>`).join('')}</div>
      <div class="dx-grid"><div><small>Cân nặng · Weight</small><b>${kgTxt(s.kg)} kg</b></div><div><small>Chiều cao · Height</small><b>${s.m} m</b></div></div>
      <div class="dx-mob">${mob.length ? mob.map(m => `<span>${m.ic} ${m.vi}</span>`).join('') : '<span class="off">🚶 Đi bên cạnh</span>'}</div>
      <div class="dx-mob dx-area">${areasFor(s.id).map(A => `<span style="background:${A.color}22;color:#333">${A.icon} Vào được ${A.name}</span>`).join('') || '<span class="off">Chưa vào được vùng đặc thù nào</span>'}</div>
      <div class="dx-say"><button aria-label="Nghe lại">🔊</button><p>${esc(say.en)}<small>${esc(say.vi)}</small></p></div>
      ${evoHtml(s)}
      <div class="dx-btns"><button data-a="book">📖 Pokédex</button><button class="pri" data-a="ok">OK</button></div>
    </div></div>`;
  document.body.appendChild(el);
  const speak = () => speakEn(say.en, { rate: 0.85 });
  el.querySelector('.dx-say button').onclick = speak;
  el.querySelector('[data-a="ok"]').onclick = () => close(el);
  el.querySelector('[data-a="book"]').onclick = () => { close(el); openBook(); };
  el.querySelectorAll('.dx-evo-it:not([disabled])').forEach(b => b.onclick = () => { close(el); showCard(Number(b.dataset.id), false); });
  const me = el.querySelector('.dx-evo-me.ok');
  if (me) me.onclick = () => { close(el); document.dispatchEvent(new CustomEvent('t3d:openbag', { detail: { uid: me.dataset.uid } })); };
  el.onclick = e => { if (e.target === el) close(el); };
  setTimeout(speak, 250);
}

function openBook(tab = 'seen') {
  addCss(); refreshOwned(); owned = ownedIds();
  const el = document.createElement('div'); el.className = 'dx-wrap';
  const draw = () => {
    const ids = tab === 'own' ? [...owned] : [...new Set([...seen, ...owned])];
    ids.sort((a, b) => a - b);
    el.innerHTML = `<div class="dx-book" role="dialog" aria-label="Sổ Pokédex">
      <div class="dx-bh"><b>📕 Pokédex<small>Đã biết ${new Set([...seen, ...owned]).size} loài · Đã bắt ${owned.size} loài</small></b><button aria-label="Đóng" data-a="x">✕</button></div>
      <div class="dx-tabs"><button data-t="seen" class="${tab === 'seen' ? 'on' : ''}">Đã biết</button><button data-t="own" class="${tab === 'own' ? 'on' : ''}">Đã bắt</button></div>
      <div class="dx-list">${ids.length ? ids.map(id => { const s = species(id); return s ? `<button class="dx-it ${owned.has(id) ? 'own' : ''}" data-id="${id}"><img src="${PNG(id)}" alt="" loading="lazy"><b>${esc(s.name)}</b><small>${'★'.repeat(s.stars)}</small></button>` : ''; }).join('')
        : '<div class="dx-empty">Chưa có loài nào.<br>Đứng gần Pokémon rồi bấm <b>🔍 Soi</b> để ghi vào Pokédex!</div>'}</div></div>`;
    el.querySelector('[data-a="x"]').onclick = () => close(el);
    el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; draw(); });
    el.querySelectorAll('.dx-it').forEach(b => b.onclick = () => showCard(Number(b.dataset.id), false));
  };
  draw();
  el.onclick = e => { if (e.target === el) close(el); };
  document.body.appendChild(el);
}
