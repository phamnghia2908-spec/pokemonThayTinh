/**
 * 3d-perks.js — Lợi thế của Pokémon theo cỡ (chốt 01/12/2026)
 *
 *  🔭 TRINH SÁT — Pokémon < 7 kg đang được ÔM / ngồi VAI:
 *     · nút 🔍 Soi với xa gấp đôi (24 m)
 *     · đánh hơi Pokémon hiếm (≥ 3★) trong 60 m: báo hướng + vòng nhấp nháy trên bản đồ nhỏ
 *     · trò chuyện đúng: thân thiết +2 (thay vì +1)
 *  ⛏️ TÌM ĐỒ — Pokémon 7–20 kg đang ĐI CÙNG (không cưỡi):
 *     · thấy các chỗ lấp lánh ✨ quanh mình (tối đa 3), đi tới là Pokémon đào lên: DV / KN / đôi khi Đá Tiến Hoá
 *     · tối đa DIG_DAY_MAX lần mỗi ngày, mỗi ngày tối đa 1 Đá
 *     · chạy cùng nhanh hơn 15%
 */
import { THREE, Core } from './3d-core.js';
import { species } from './3d-data-species.js';
import { dust, glow } from './3d-skill.js';
import { emote } from './3d-char.js';

export const SCOUT_KG = 7, DIG_KG = 20, DIG_DAY_MAX = 12, RARE_R = 60;
const dayKey = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

let SPARK = null;
function sparkMat() {
  if (SPARK) return SPARK;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  gr.addColorStop(0, 'rgba(255,255,220,1)'); gr.addColorStop(0.35, 'rgba(255,220,90,.75)'); gr.addColorStop(1, 'rgba(255,200,60,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#fff'; g.beginPath();
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, r = i % 2 ? 7 : 26; g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
  g.fill();
  SPARK = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  return SPARK;
}

export const Perks = {
  spots: [], seen: new Set(), radarT: 0, spawnT: 0,
  /** ctx = { S, H, isWalkable(x,z), toast, onReward({dv,exp,stone}) } */
  init(ctx) { this.ctx = ctx; },
  kg() { const s = species(this.ctx.S.leadData?.id); return s ? s.kg : 99; },
  /** Đang ôm / ngồi vai Pokémon nhỏ */
  scout(mode) { return (mode === 'hug' || mode === 'shoulder') && this.kg() < SCOUT_KG; },
  /** Pokémon 7–20 kg đang đi cùng (không cưỡi) */
  digger(mode) { const k = this.kg(); return !mode && k >= SCOUT_KG && k < DIG_KG; },
  scanRange(mode) { return this.scout(mode) ? 24 : 12; },
  speedMul(mode) { return this.digger(mode) ? 1.15 : 1; },
  friendGain(mode) { return this.scout(mode) ? 2 : 1; },
  digCount() { try { const o = JSON.parse(localStorage.getItem('t3d_dig') || 'null'); return o && o.day === dayKey() ? o : { day: dayKey(), n: 0, stone: 0 }; } catch (e) { return { day: dayKey(), n: 0, stone: 0 }; } },

  /** Mỗi khung hình (chỉ khi đang ở bản đồ, không trong trận) */
  update(dt, mode, free) {
    if (!this.ctx) return;
    const S = this.ctx.S, P = S.T.pos;
    // ── trinh sát: đánh hơi Pokémon hiếm ──
    if (this.scout(mode) && free) {
      this.radarT -= dt;
      if (this.radarT <= 0) {
        this.radarT = 2;
        const rare = S.minis.filter(m => m.p && !m.hidden && (m.stars || 1) >= 3 && Math.hypot(m.pos.x - P.x, m.pos.z - P.z) < RARE_R && !this.seen.has(m));
        if (rare.length) {
          const m = rare[0]; this.seen.add(m);
          const dx = m.pos.x - P.x, dz = m.pos.z - P.z, d = Math.round(Math.hypot(dx, dz));
          this.ctx.toast(`🔭 ${S.leadData?.name || 'Pokémon'} đánh hơi thấy Pokémon hiếm ${'★'.repeat(m.stars || 3)} cách khoảng ${d} m — xem vòng nhấp nháy trên bản đồ nhỏ!`);
          emote(Core.scene, V(S.T.pos.x, S.trainer.position.y + 2.1, S.T.pos.z), 'alert', 0.34);
        }
      }
    }
    // ── tìm đồ: chỗ lấp lánh ──
    const dig = this.digger(mode) && free;
    this.spots.forEach(o => { o.spr.visible = dig; });
    if (!dig) return;
    const cnt = this.digCount();
    if (cnt.n >= DIG_DAY_MAX) { this.clear(); return; }
    // dọn chỗ quá xa, thêm chỗ mới
    this.spots = this.spots.filter(o => { const far = Math.hypot(o.x - P.x, o.z - P.z) > 70; if (far) Core.scene.remove(o.spr); return !far; });
    this.spawnT -= dt;
    if (this.spots.length < 3 && this.spawnT <= 0) {
      this.spawnT = 6;
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * Math.PI * 2, r = 14 + Math.random() * 22, x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r;
        if (!this.ctx.isWalkable(x, z)) continue;
        const spr = new THREE.Sprite(sparkMat()); spr.scale.setScalar(0.9); spr.renderOrder = 20;
        spr.position.set(x, this.ctx.H(x, z) + 0.45, z);
        Core.scene.add(spr);
        this.spots.push({ x, z, spr, t: Math.random() * 6 });
        break;
      }
    }
    for (const o of this.spots) {
      o.t += dt;
      o.spr.position.y = this.ctx.H(o.x, o.z) + 0.45 + Math.sin(o.t * 3) * 0.12;
      o.spr.material.rotation = o.t;
      o.spr.scale.setScalar(0.8 + Math.sin(o.t * 5) * 0.15);
      if (Math.hypot(o.x - P.x, o.z - P.z) < 1.4 && !o.busy) { o.busy = true; this.dig(o); }
    }
  },
  dig(o) {
    const S = this.ctx.S;
    const cnt = this.digCount();
    // Pokémon chạy lại đào
    if (S.L && S.L.pos) S.L.pos.set(o.x + 0.6, S.L.pos.y, o.z + 0.3);
    if (S.L) S.L.happy = 1;
    const at = V(o.x, this.ctx.H(o.x, o.z) + 0.2, o.z);
    dust(at, 18); glow(at.clone().setY(at.y + 0.4), new THREE.Color('#ffe28a'), 1.6, 0.4);
    Core.scene.remove(o.spr);
    this.spots = this.spots.filter(x => x !== o);
    cnt.n++;
    const r = Math.random();
    let rew;
    if (r < 0.1 && cnt.stone < 1) { cnt.stone++; rew = { stone: 1 }; }
    else if (r < 0.35) rew = { exp: 2 + Math.floor(Math.random() * 3) };
    else rew = { dv: 3 + Math.floor(Math.random() * 6) };
    localStorage.setItem('t3d_dig', JSON.stringify(cnt));
    this.ctx.onReward(rew);
    const nm = S.leadData?.name || 'Pokémon';
    this.ctx.toast(`⛏️ ${nm} đào được ${rew.stone ? '💎 1 Đá Tiến Hoá' : rew.exp ? `+${rew.exp} KN` : `+${rew.dv} DV`}! (${cnt.n}/${DIG_DAY_MAX} hôm nay)`);
    emote(Core.scene, V(o.x, at.y + 1.2, o.z), 'star', 0.34);
  },
  clear() { this.spots.forEach(o => Core.scene.remove(o.spr)); this.spots = []; },
  /** Chấm trên bản đồ nhỏ: chỗ lấp lánh + Pokémon hiếm (khi trinh sát) */
  markers(mode) {
    const S = this.ctx?.S; if (!S) return { dig: [], rare: [] };
    const P = S.T.pos;
    return {
      dig: this.digger(mode) ? this.spots.map(o => ({ x: o.x, z: o.z })) : [],
      rare: this.scout(mode) ? S.minis.filter(m => m.p && !m.hidden && (m.stars || 1) >= 3 && Math.hypot(m.pos.x - P.x, m.pos.z - P.z) < RARE_R).map(m => ({ x: m.pos.x, z: m.pos.z })) : [],
    };
  },
};
