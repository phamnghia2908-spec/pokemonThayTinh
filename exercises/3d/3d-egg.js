/**
 * 3d-egg.js — TRỨNG POKÉMON từ rương vùng đặc thù (03/12/2026).
 *  Bấm vào trứng 3 lần → trứng nứt → nở ra Pokémon (vào túi chính, dạng đầu Lv.1, có tính cách).
 *  Túi đầy → trứng được cất (t3d_eggs), có ô trống thì nở tiếp từ thẻ 🥚 trong bảng 📋 Nhiệm vụ.
 *  Trùng dòng tiến hoá với con đã có → đổi thành DV (bằng giá 1 lần ném bóng).
 */
import { species } from './3d-data-species.js';
import { natureTag } from './3d-nature.js';

const IMG = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
const KEY = 't3d_eggs';
const CSS = `
#egg-ov { position: fixed; inset: 0; z-index: 90; display: none; align-items: center; justify-content: center; flex-direction: column; background: radial-gradient(circle at 50% 45%, rgba(255,240,180,.35), rgba(8,14,30,.88) 60%); color: #fff; text-align: center; }
#egg-ov.show { display: flex; }
#egg-ov .egg { width: 150px; height: 190px; border-radius: 50% 50% 46% 46% / 60% 60% 40% 40%; background: radial-gradient(circle at 35% 30%, #fff, #f3ead2 45%, #d9c79c);
  box-shadow: 0 10px 40px rgba(255,220,120,.55), inset -10px -14px 0 rgba(0,0,0,.06); position: relative; cursor: pointer; border: 0; animation: eggIdle 1.6s ease-in-out infinite; }
#egg-ov .egg::before, #egg-ov .egg::after { content: ''; position: absolute; border-radius: 50%; background: #7cc6ff; opacity: .8; }
#egg-ov .egg::before { width: 34px; height: 26px; left: 30px; top: 60px; } #egg-ov .egg::after { width: 24px; height: 20px; right: 34px; top: 110px; background: #ff9ac7; }
#egg-ov .egg.c1 { animation: eggShake .35s; } #egg-ov .egg.c2 { animation: eggShake .35s; filter: drop-shadow(0 0 16px #fff6b0); }
#egg-ov .crack { position: absolute; inset: 0; pointer-events: none; opacity: 0; }
#egg-ov .egg.c1 .crack.k1, #egg-ov .egg.c2 .crack { opacity: 1; }
@keyframes eggIdle { 0%,100% { transform: rotate(-4deg); } 50% { transform: rotate(4deg) translateY(-6px); } }
@keyframes eggShake { 0%,100% { transform: rotate(0); } 25% { transform: rotate(-14deg); } 75% { transform: rotate(14deg); } }
#egg-ov .flash { position: fixed; inset: 0; background: #fff; opacity: 0; pointer-events: none; }
#egg-ov .flash.go { animation: eggFlash .7s ease-out; } @keyframes eggFlash { 0% { opacity: 1; } 100% { opacity: 0; } }
#egg-ov .mon { width: 170px; height: 170px; image-rendering: pixelated; animation: eggPop .6s cubic-bezier(.2,1.6,.4,1); }
@keyframes eggPop { from { transform: scale(.1); } to { transform: scale(1); } }
#egg-ov h3 { margin: 8px 0 2px; font-size: 26px; font-weight: 900; } #egg-ov p { margin: 4px 16px; font-weight: 800; color: #e6eeff; }
#egg-ov .hint { margin-top: 16px; font-weight: 900; color: #ffe28a; font-size: 18px; }
#egg-ov button.ok { margin-top: 18px; height: 54px; min-width: 200px; border-radius: 16px; background: #ffcb05; color: #3a2a00; font-weight: 900; font-size: 18px; }
`;
const crackSvg = (k, d) => `<svg class="crack ${k}" viewBox="0 0 150 190"><path d="${d}" fill="none" stroke="#6b5a3a" stroke-width="4" stroke-linejoin="round"/></svg>`;

export const Egg = {
  /** ctx = { hatch(id) → Promise<{ok, rec} | {full:true} | {dup:true, dv}>, toast, sfx } */
  init(ctx) {
    this.ctx = ctx;
    const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
    const o = document.createElement('div'); o.id = 'egg-ov'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Trứng Pokémon');
    document.body.appendChild(o); this.ov = o;
  },
  pending() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } },
  setPending(a) { localStorage.setItem(KEY, JSON.stringify(a)); try { window.savePkmProgressToFirebase?.(); } catch (e) { /* */ } },
  /** cất trứng để nở sau */
  keep(id) { const a = this.pending(); a.push(id); this.setPending(a); },
  /** mở màn nở trứng cho loài id (fromPending: đang nở trứng đã cất) */
  show(id, fromPending = false) {
    let taps = 0;
    this.ov.innerHTML = `<button class="egg" aria-label="Bấm vào trứng">${crackSvg('k1', 'M20 95 L45 80 L60 100 L80 78 L95 96')}${crackSvg('k2', 'M95 96 L110 82 L130 98 M60 100 L70 125 L90 118')}</button>
      <div class="hint">🥚 Bấm vào trứng để nở! (3 lần)</div><div class="flash"></div>`;
    this.ov.classList.add('show');
    const egg = this.ov.querySelector('.egg');
    egg.onclick = async () => {
      taps++; this.ctx.sfx?.();
      egg.className = 'egg c' + Math.min(2, taps); void egg.offsetWidth;
      if (taps < 3) return;
      egg.onclick = null;
      this.ov.querySelector('.flash').classList.add('go');
      const res = await this.ctx.hatch(id);
      const sp = species(id) || { name: '#' + id, stars: 1 };
      if (res.ok) {
        if (fromPending) this.setPending(this.pending().filter((x, i, a) => i !== a.indexOf(id)));
        const r = res.rec || {};
        this.ov.innerHTML = `<img class="mon" src="${IMG(r.id || id)}" alt=""><h3>${r.name || sp.name}!</h3>
          <p>${'★'.repeat(r.stars || sp.stars)} · Lv.1 · ${natureTag(r)}</p><p>đã vào túi của bạn</p><button class="ok">Tuyệt vời!</button>`;
      } else if (res.dup) {
        if (fromPending) this.setPending(this.pending().filter((x, i, a) => i !== a.indexOf(id)));
        this.ov.innerHTML = `<img class="mon" src="${IMG(id)}" alt=""><h3>${sp.name}</h3><p>Bạn đã có Pokémon cùng dòng tiến hoá rồi,</p><p>nên trứng được đổi thành <b>+${res.dv} DV</b> 💰</p><button class="ok">OK</button>`;
      } else {
        if (!fromPending) this.keep(id);
        this.ov.innerHTML = `<div style="font-size:90px">🥚</div><h3>Túi đầy rồi!</h3><p>Trứng đã được cất. Khi túi có ô trống, mở 📋 Nhiệm vụ → thẻ 🥚 để nở.</p><button class="ok">OK</button>`;
      }
      this.ov.querySelector('.ok').onclick = () => this.ov.classList.remove('show');
    };
  },
  /** thẻ "trứng chờ nở" trong bảng Nhiệm vụ */
  card(host) {
    const a = this.pending();
    if (!host || !a.length) return;
    const el = document.createElement('div');
    el.className = 'qstory'; el.style.background = 'linear-gradient(135deg,#6b4a00,#3a2a00)';
    el.innerHTML = `<span class="i">🥚</span><div class="t"><small>TRỨNG CHỜ NỞ</small><b>Bạn có ${a.length} trứng Pokémon</b><small>Cần 1 ô trống trong túi</small></div><button data-egg>Nở</button>`;
    host.insertBefore(el, host.children[1] || null);
    el.querySelector('[data-egg]').onclick = () => { document.getElementById('t3d-qp')?.classList.remove('show'); this.show(a[0], true); };
  },
};
