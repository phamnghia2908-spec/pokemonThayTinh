/**
 * 3d-capture.js — THU PHỤC Pokémon sau khi thắng (kiểu Legends Arceus).
 *
 *  Luật (đã chốt):
 *   - Túi tối đa 10 con (giống ấp trứng).
 *   - KHÔNG trùng dòng tiến hoá với con đã có (so evolution_chain như pkm_egg.js).
 *   - Con bắt được bắt đầu từ cấp 1, lưu đúng định dạng kho của pkm_egg.js.
 *   - Mỗi lần ném tốn DV theo sao; mỗi trận ném tối đa 3 lần; ném hụt con vật có thể bỏ chạy.
 *   - Trả lời đúng hết cả trận +10% tỉ lệ, chơi mức Khó +5% (tối đa 95%).
 *
 *  Hoạt cảnh 3D: trainer ném bóng vòng cung → bóng mở nắp, tia đỏ thu Pokémon vào →
 *  bóng rơi xuống đất lắc 1–3 lần → khoá lại (sao toả ra) hoặc bật mở (Pokémon thoát ra).
 */
import { THREE, Core, shake } from './3d-core.js';
import { Sfx } from './3d-sound.js';
import { tween, wait, glow, sparkBurst, dust, popText, FXU } from './3d-skill.js';
import { wildInfo } from './3d-wildlife.js';
import { itemOf, getEquipped } from './3d-data-gear.js';
import { slotCount, toNextSlot, baseRecord } from './3d-bagrules.js';
import { NAT, randomNature } from './3d-nature.js';
import { randomMark } from './3d-mark.js';

const { ease } = FXU;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ───────────────────────── Luật ─────────────────────────
// 03/12: chỉnh để sau 3 lần ném (chưa tính thưởng đúng hết) ≈ 1★ 90% · 2★ 75% · 3★ 50% · 4★ 35%
//          sao:  1     2     3     4     5     6
const RATE = [0, 0.57, 0.42, 0.24, 0.17, 0.08, 0.04];
const COST = [0, 10, 15, 25, 35, 50, 80];
const FLEE = [0, 0.05, 0.10, 0.15, 0.25, 0.35, 0.45];
export const MAX_THROWS = 3;
/** Số ô Túi: 3 + 1 ô cho mỗi 15 bài đã qua (3d-bagrules.js) */
export const bagMax = () => slotCount();

const getDV = () => parseInt(localStorage.getItem('pkm_global_dv'), 10) || 0;
const getInv = () => { try { return JSON.parse(localStorage.getItem('pkm_inventory')) || []; } catch (e) { return []; } };

/** Tỉ lệ bắt (0–0.95) */
export function catchChance(stars, { perfect = false, diff = 'de' } = {}) {
  let r = RATE[stars] ?? 0.3;
  if (perfect) r += 0.10;
  if (diff === 'kho') r += 0.05;
  r += NAT.luck();   // 03/12: tính cách May mắn của con đang đi cùng
  return Math.min(0.95, r);
}
export const catchCost = stars => COST[stars] ?? 25;
export const fleeChance = stars => FLEE[stars] ?? 0.15;

// ───────────────────────── Dữ liệu loài (PokeAPI, có cache) ─────────────────────────
async function species(id) {
  const KEY = 't3d_spec_' + id;
  try { const c = JSON.parse(localStorage.getItem(KEY)); if (c) return c; } catch (e) { /* */ }
  const r = await fetch(`https://pokeapi.co/api/v2/pokemon-species/${id}`);
  const d = await r.json();
  const out = { name: d.name, evolution_url: d.evolution_chain?.url || '' };
  try { localStorage.setItem(KEY, JSON.stringify(out)); } catch (e) { /* đầy bộ nhớ thì thôi */ }
  return out;
}
async function nextEvoName(url, speciesName) {
  try {
    const d = await (await fetch(url)).json();
    const find = n => (n.species.name === speciesName ? n : n.evolves_to.map(find).find(Boolean));
    const node = find(d.chain);
    if (node && node.evolves_to.length) return node.evolves_to[0].species.name;
    return 'Tối thượng (Không thể tiến hóa)';
  } catch (e) { return 'Chưa xác định'; }
}

/**
 * Kiểm tra có được ném bóng không.
 * → { ok, reason, info, spec, stars, cost, chance }
 */
export async function catchCheck(id, { perfect, diff } = {}) {
  const info = await wildInfo(id);
  const stars = info.stars;
  const base = { info, stars, cost: catchCost(stars), chance: catchChance(stars, { perfect, diff }) };
  let spec;
  try { spec = await species(id); } catch (e) { return { ...base, ok: false, reason: 'Không tải được dữ liệu loài — kiểm tra mạng.' }; }
  const inv = getInv();
  const M = slotCount();
  if (inv.length >= M) return { ...base, spec, ok: false, reason: `Túi đã đầy ${inv.length}/${M} ô — thả bớt 1 con, hoặc qua thêm ${toNextSlot()} bài để mở ô mới.` };
  // trùng dòng tiến hoá? (con cũ thiếu evolution_url thì tra lại theo id)
  for (const p of inv) {
    let url = p.evolution_url;
    if (!url && p.id) { try { url = (await species(p.id)).evolution_url; } catch (e) { /* bỏ qua */ } }
    if (url && url === spec.evolution_url) return { ...base, spec, ok: false, dup: p.name, reason: `Bạn đã có ${p.name} cùng dòng tiến hoá.` };
  }
  if (getDV() < base.cost) return { ...base, spec, ok: false, reason: `Cần ${base.cost} DV để ném bóng (bạn có ${getDV()} DV).` };
  return { ...base, spec, ok: true };
}

export function spendDV(n) {
  const dv = Math.max(0, getDV() - n);
  localStorage.setItem('pkm_global_dv', dv);
  return dv;
}

/** Cho Pokémon vào túi — luật 01/12: luôn về DẠNG ĐẦU TIÊN, Lv.1 (bắt Charizard → Charmander Lv.1) */
export async function addCaught(id, chk) {
  const { info, spec, stars } = chk;
  const st = info.stats || {};
  const name = (spec.name || info.name || 'pokemon');
  const caughtAs = name.charAt(0).toUpperCase() + name.slice(1);
  let b = null;
  try { b = await baseRecord(id); } catch (e) { /* mạng lỗi → giữ loài vừa bắt, lần sau tự chuyển */ }
  const rec = b ? {
    uid: b.name.toLowerCase() + '_' + Date.now(), id: b.id, name: b.name,
    lv: 1, exp: 0, inTeam: false, position: null,
    type: b.type, baseStats: b.baseStats, height: b.height, gen: 1, stars: b.stars,
    caughtIn3D: true, v3: true, caughtAs, nature: randomNature(), mark: randomMark(),
  } : {
    uid: name + '_' + Date.now(), id: Number(id), name: caughtAs,
    lv: 1, exp: 0, inTeam: false, position: null,
    type: info.type || 'normal',
    baseStats: { hp: st.hp ?? 50, atk: st.attack ?? 50, def: st.defense ?? 50, sAtk: st['special-attack'] ?? 50 },
    evolution_url: spec.evolution_url, height: info.height || 10, gen: 1, stars,
    nextEvo: await nextEvoName(spec.evolution_url, spec.name),
    caughtIn3D: true, caughtAs, nature: randomNature(), mark: randomMark(),
  };
  const inv = getInv();
  inv.push(rec);
  localStorage.setItem('pkm_inventory', JSON.stringify(inv));
  try { window.savePkmProgressToFirebase?.(); } catch (e) { /* lưu sau cũng được */ }
  return rec;
}

// ───────────────────────── Quả bóng 3D ─────────────────────────
export function makeBall(r, topColor = '#e8352b') {
  const red = new THREE.MeshLambertMaterial({ color: topColor });
  const white = new THREE.MeshLambertMaterial({ color: '#f5f5f2' });
  const black = new THREE.MeshLambertMaterial({ color: '#1b1b22' });
  const g = new THREE.Group();
  const spin = new THREE.Group();               // xoay khi bay / lắc
  g.add(spin);
  const top = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), red);
  const bottom = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), white);
  const band = new THREE.Mesh(new THREE.TorusGeometry(r * 1.005, r * 0.075, 6, 28), black);
  band.rotation.x = Math.PI / 2;
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.36, r * 0.36, r * 0.1, 16), black);
  ring.rotation.x = Math.PI / 2; ring.position.z = r * 0.95;
  const btnMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.24, r * 0.24, r * 0.14, 16), btnMat);
  btn.rotation.x = Math.PI / 2; btn.position.z = r * 0.99;
  // nắp mở quanh bản lề phía sau
  const lid = new THREE.Group(); lid.position.set(0, 0, -r);
  top.position.set(0, 0, r); lid.add(top);
  const core = new THREE.Mesh(new THREE.SphereGeometry(r * 0.8, 12, 8), new THREE.MeshBasicMaterial({ color: '#ff4a3a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  spin.add(lid, bottom, band, ring, btn, core);
  g.traverse(o => { o.renderOrder = 16; });
  Core.scene.add(g);
  return { g, spin, lid, btnMat, core, mats: [red, white, black, btnMat, core.material] };
}
export function disposeBall(b) {
  Core.scene.remove(b.g);
  b.g.traverse(o => o.geometry && o.geometry.dispose());
  b.mats.forEach(m => m.dispose());
}
const tone = o => Sfx.synth && Sfx.synth.tone(o);
const noise = o => Sfx.synth && Sfx.synth.noise(o);

/**
 * Hoạt cảnh ném bóng.
 * opts = { from:Vector3 (tay trainer), target:PkmSprite, success:bool, fled:bool, toward:Vector3 (phía camera/trainer) }
 * Trả về Promise khi xong. Pokémon được đưa về nguyên trạng nếu thoát ra.
 */
export async function throwBall({ from, target, success, fled, toward }) {
  const r = 0.3;
  const w = itemOf(getEquipped().weapon);            // ô Bóng đang mặc → màu nắp bóng
  const B = makeBall(r, w ? w.rank.color : undefined);
  const T = target;
  const groundY = T.group.position.y;
  const tc = T.worldCenter(V());
  const back = V().subVectors(toward || from, tc).setY(0).normalize();
  const hover = V().copy(tc).addScaledVector(back, Math.max(0.6, T.width * 0.45)).add(V(0, 0.45, 0));
  const face = () => B.g.lookAt(V(toward ? toward.x : from.x, B.g.position.y, toward ? toward.z : from.z));

  // 1) ném vòng cung
  Sfx.whoosh(1, 0.5);
  const ctrl = V().lerpVectors(from, hover, 0.5).add(V(0, 2.2, 0));
  const pt = V();
  B.g.position.copy(from);
  await tween(0.62, (k, dt) => {
    const t = k, u = 1 - t;
    pt.set(from.x * u * u + 2 * ctrl.x * u * t + hover.x * t * t, from.y * u * u + 2 * ctrl.y * u * t + hover.y * t * t, from.z * u * u + 2 * ctrl.z * u * t + hover.z * t * t);
    B.g.position.copy(pt);
    B.spin.rotation.x -= dt * 16;
  });
  B.spin.rotation.set(0, 0, 0); face();
  tone({ type: 'square', f0: 900, f1: 600, dur: 0.06, vol: 0.08 });
  await tween(0.14, k => { B.g.position.y = hover.y + Math.sin(k * Math.PI) * 0.25; });

  // 2) mở nắp, tia đỏ thu Pokémon vào bóng
  tone({ type: 'sine', f0: 500, f1: 1400, dur: 0.5, vol: 0.07 });
  await tween(0.16, k => { B.lid.rotation.x = -1.15 * ease.out(k); B.core.material.opacity = 0.9 * k; });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#ff5a4a', transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.renderOrder = 23; Core.scene.add(beam);
  const setBeam = (a, b, rad) => {
    const d = V().subVectors(b, a), len = d.length();
    beam.position.lerpVectors(a, b, 0.5);
    beam.scale.set(rad, Math.max(0.01, len), rad);
    if (len > 1e-4) beam.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  };
  const homeBody = T.body.position.clone();
  T.flash([3, 0.7, 0.6], 0.6);
  glow(tc, new THREE.Color('#ff4a3a'), 2.4, 0.5, { grow: 1.4 });
  await tween(0.5, k => {
    const e = ease.in(k);
    const c = T.worldCenter(V());
    setBeam(B.g.position, c, 0.06 + 0.3 * Math.sin(k * Math.PI) * Math.max(0.6, T.width * 0.4));
    beam.material.opacity = 0.75 * Math.sin(k * Math.PI);
    T.body.scale.setScalar(Math.max(0.001, 1 - e));
    const local = V().subVectors(B.g.position, T.group.position);
    T.body.position.lerpVectors(homeBody, local.setY(local.y - T.height * 0.5 * (1 - e)), e);
  });
  T.group.visible = false;
  Core.scene.remove(beam); beam.geometry.dispose(); beam.material.dispose();
  noise({ dur: 0.08, vol: 0.1, f0: 3000, f1: 1500, q: 1 });
  await tween(0.12, k => { B.lid.rotation.x = -1.15 * (1 - k); B.core.material.opacity = 0.9 * (1 - k); });

  // 3) rơi xuống đất, nảy 2 lần
  const y0 = B.g.position.y, yG = groundY + r;
  await tween(0.32, k => { B.g.position.y = y0 + (yG - y0) * ease.in(k); });
  tone({ type: 'sine', f0: 220, f1: 120, dur: 0.08, vol: 0.12 }); dust(V(B.g.position.x, groundY, B.g.position.z), 5);
  for (const h of [0.35, 0.12]) {
    await tween(0.18 + h * 0.4, k => { B.g.position.y = yG + Math.sin(k * Math.PI) * h; });
    tone({ type: 'sine', f0: 200, f1: 120, dur: 0.06, vol: 0.08 });
  }
  B.g.position.y = yG;
  await wait(0.3);

  // 4) lắc: thành công 3 lần; thoát thì 0–2 lần
  const shakes = success ? 3 : Math.floor(Math.random() * 3);
  for (let i = 0; i < shakes; i++) {
    tone({ type: 'triangle', f0: 700, f1: 520, dur: 0.07, vol: 0.07 });
    await tween(0.5, k => { B.spin.rotation.z = Math.sin(k * Math.PI * 2) * 0.5 * (1 - k * 0.3); B.g.position.y = yG + Math.abs(Math.sin(k * Math.PI * 2)) * 0.03; });
    B.spin.rotation.z = 0;
    B.btnMat.color.set(i % 2 ? '#ffffff' : '#ff6a5a');
    await wait(0.38);
  }

  if (success) {
    // 5a) KHOÁ — tách! sao toả ra
    B.btnMat.color.set('#ffffff');
    noise({ dur: 0.05, vol: 0.18, f0: 4000, f1: 2500, q: 2 });
    [1046, 1318, 1568, 2093].forEach((f, i) => tone({ type: 'sine', f0: f, f1: f, dur: 0.22, vol: 0.06, delay: 0.08 + i * 0.09 }));
    const top = V().copy(B.g.position).add(V(0, 0.15, 0));
    sparkBurst(top, [new THREE.Color('#ffe066'), new THREE.Color('#ffffff'), new THREE.Color('#9ad8ff')], 50, 1);
    glow(top, new THREE.Color('#ffe066'), 2.2, 0.5, { grow: 1.8 });
    popText(V().copy(B.g.position).add(V(0, 1.1, 0)), 'Thu phục!', 'tag');
    await wait(1.0);
    await tween(0.35, k => { B.g.scale.setScalar(1 - k); B.g.position.y = yG + k * 0.4; });
    disposeBall(B);
    // Pokémon nằm trong bóng → ẩn hẳn (trận sẽ khép lại)
    T.body.scale.setScalar(1); T.body.position.copy(homeBody);
    return { success: true };
  }

  // 5b) BẬT MỞ — Pokémon thoát ra
  noise({ dur: 0.25, vol: 0.16, f0: 2000, f1: 500, q: 0.8 });
  tone({ type: 'sawtooth', f0: 400, f1: 150, dur: 0.25, vol: 0.06 });
  glow(B.g.position, new THREE.Color('#ff4a3a'), 2.6, 0.4, { grow: 1.8 });
  shake(0.12, 0.2);
  T.group.visible = true;
  const local = V().subVectors(B.g.position, T.group.position);
  tween(0.25, k => { B.lid.rotation.x = -1.6 * ease.out(k); B.g.scale.setScalar(1 - k * 0.2); }).then(() =>
    tween(0.3, k => B.mats.forEach(m => { m.transparent = true; m.opacity = 1 - k; })).then(() => disposeBall(B)));
  await tween(0.35, k => {
    const e = ease.out(k);
    T.body.scale.setScalar(Math.max(0.001, e));
    T.body.position.lerpVectors(local, homeBody, e);
  });
  T.body.scale.setScalar(1); T.body.position.copy(homeBody);
  T.flash('white', 0.2); T.squash.set(1.2, 0.85);
  popText(T.worldTop(V()), 'Thoát ra!', 'miss');
  await wait(0.5);
  if (fled) {
    // bỏ chạy: nhảy đi rồi mờ dần
    const dir = V().subVectors(T.group.position, toward || from).setY(0).normalize();
    const p0 = T.group.position.clone();
    dust(p0, 8);
    Sfx.whoosh(0.8, 0.4);
    await tween(0.7, k => {
      T.group.position.copy(p0).addScaledVector(dir, k * 3);
      T.body.position.y = Math.abs(Math.sin(k * Math.PI * 3)) * 0.5;
      T.setOpacity(1 - k);
    });
    T.body.position.set(0, 0, 0);
    T.group.position.copy(p0);
    popText(V().copy(p0).add(V(0, 2, 0)), 'Bỏ chạy mất!', 'miss');
  }
  return { success: false, fled: !!fled };
}
