/**
 * 3d-tree-mega.js — ĐÒN MEGA HỢP THỂ (10/12/2026, thầy chốt cách A + B)
 *
 *  Mega KHÔNG còn chạy nối đuôi Nhẹ → Vừa → Nặng. Ba chiêu đã chọn bên dưới GÓP PHẦN vào 1 đòn duy nhất, CÙNG LÚC, dồn về 1 điểm:
 *   • NHẸ góp VAI của Pokémon:
 *       cận chiến (Cào / Liên Quyền / Bổ Nhào / Lượn) → Pokémon THẬT SỰ lao vào đánh, chạm đúng lúc đòn Mega rơi xuống
 *       đánh xa (Hoả Cầu / Loạt Đạn / Mưa / Bầy Đốm) → Pokémon bay lơ lửng điều khiển; "đồ phụ" (cầu bay vòng, hàng đạn, mây mưa, bầy đốm)
 *       hiện quanh người lúc gồng rồi lao theo, tới cùng lúc
 *   • VỪA góp HÌNH của đòn Mega: blast nổ cuộn (cầu) · beam CỘT TIA · wall TƯỜNG · sweep VỆT QUÉT
 *   • NẶNG góp CÁCH GIÁNG xuống: comet TỪ TRỜI RƠI · vortex XOÁY bao quanh mục tiêu
 *     → 8 hình Mega: cột tia từ trời · thiên thạch · vệt quét dọc từ trời · tường rơi · tia xoắn ốc · lốc nhấc bổng rồi nổ · vệt quét xoay quanh · tường vòng khép lại
 *  4 thời kỳ: GỒNG (TM.charge ~1,5s: mặt trời lõi hình thành + đồ phụ hiện ra) → TIẾN (TM.travel ~1,6s: mọi thứ tới ĐÚNG 1 thời điểm)
 *             → KHỰNG (0,3s) rồi 1 VỤ NỔ CHUNG trong cảnh chậm → HẬU CHẤN. Tổng ~6–7 giây.
 *  Chỉ là hình ảnh: sát thương vẫn do game tính (onHit gọi 1 lần ở cú chạm chung).
 */
import { THREE, shake } from './3d-core.js';
import { tween, wait, dust } from './3d-skill.js';
import { pose, unpose, feet, ghostTrail, home } from './3d-tree-moves.js';
import { PATHS, placeAt, ease } from './3d-tree-skill-shapes.js';
import { rngOf } from './3d-tree-skill.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);

/** chiêu Nhẹ → vai; chiêu Vừa → hình; chiêu Nặng → cách giáng */
export function roleOf(Rc) {
  if (!Rc) return null;
  if (Rc.shapeKey === 'melee') return ['claw', 'combo', 'dive'].includes(Rc.params?.contact) ? Rc.params.contact : 'claw';
  if (Rc.shapeKey === 'glide') return 'glide';
  return ['orb', 'volley', 'rain', 'swarm'].includes(Rc.shapeKey) ? Rc.shapeKey : 'orb';
}
export function formOf(Rc) {
  if (!Rc) return null;
  if (Rc.shapeKey === 'beam') return 'beam';
  if (Rc.shapeKey === 'wallroll') return 'wall';
  if (Rc.shapeKey === 'melee' && Rc.params?.contact === 'sweep') return 'sweep';
  return 'blast';
}
export const deliveryOf = (Rc) => (Rc ? (Rc.shapeKey === 'vortex' ? 'vortex' : 'comet') : null);
export const MELEE_ROLES = ['claw', 'combo', 'dive', 'glide'];
export const FUSION_VN = {
  role: { claw: 'lao vào cào', combo: 'lao vào đấm liên hồi', dive: 'nhảy bổ xuống', glide: 'lượn xuyên qua', orb: 'cầu bay vòng rồi lao theo', volley: 'hàng đạn bắn theo', rain: 'mây mưa trên đầu địch', swarm: 'bầy đốm lao theo' },
  form: { blast: 'nổ cuộn', beam: 'cột tia', wall: 'bức tường', sweep: 'vệt quét' },
  delivery: { comet: 'từ trời rơi xuống', vortex: 'xoáy bao quanh' },
};

/**
 * c: ngữ cảnh chiêu Mega (makeCtx) · parts: { 1: {R, roll}, 2: {R, roll}, 3: {R, roll} } chiêu đã chọn bên dưới (thiếu thì bốc theo hạt giống)
 */
export async function megaFusion(c, parts = {}) {
  const { A, T, r, art, E } = c;
  const g = rngOf(((r.seed | 0) + 4242) >>> 0);
  const role = roleOf(parts[1]?.R) || g.pick([['claw', 1], ['combo', 1], ['orb', 1], ['volley', 1], ['rain', 1], ['swarm', 1]]);
  const form = formOf(parts[2]?.R) || g.pick([['blast', 1], ['beam', 1], ['wall', 1], ['sweep', 1]]);
  const deliv = deliveryOf(parts[3]?.R) || g.pick([['comet', 1], ['vortex', 1]]);
  const melee = MELEE_ROLES.includes(role);
  c.fusion = { role, form, deliv };
  const TM = c.TM, G = TM.charge, ADV = TM.travel;
  const tg = c.ground(T), hitP = c.at();
  if (r.miss) { tg.addScaledVector(c.dir, 1.6).addScaledVector(c.side, 0.6); hitP.addScaledVector(c.dir, 1.6).addScaledVector(c.side, 0.6); }
  const dodge = c.dodge(G + ADV * 0.85);
  const pillar = art.pillar || ((p, o = {}) => E.every(0.03, o.dur ?? 0.6, () => art.flame(V(p.x + R(-0.3, 0.3), 0.2, p.z + R(-0.3, 0.3)), { vel: V(0, R(6, 9), 0), s: 1.1, life: 0.5, drag: 0.4 })));
  const shock = art.shock || ((p, o = {}) => { for (let i = 0; i < 16; i++) { const an = (i / 16) * Math.PI * 2; art.flame(V(p.x, 0.3, p.z), { vel: V(Math.cos(an) * 6 * (o.s ?? 1), 0.6, Math.sin(an) * 6 * (o.s ?? 1)), s: 1.1, life: 0.6, drag: 2.2 }); } });
  A._moveLock = true;
  const home0 = A.body.position.clone();

  // ═══════════ THỜI KỲ 1 — GỒNG: lõi Mega hình thành trên đầu + đồ phụ / vai hiện ra ═══════════
  const core = A.worldCenter(V()).add(V(0, A.height * 0.5 + (melee ? 1.0 : 1.25), 0)).addScaledVector(c.dir, 0.35);   // trong khung hình
  const hover = melee ? 0 : 0.75;
  art.glowGround(feet(A), { s: 1.8, life: G + 0.6 });
  art.glowGround(tg, { s: 1.6, life: G + ADV + 0.2 });                    // chỗ sắp giáng xuống rực dần (báo trước)
  art.light && art.light(core, 14, G);
  art.charge(() => core, G, { s: 1.5 });
  E.every(0.025, G, (u) => { const d = V(R(-1, 1), R(-0.5, 1), R(-1, 1)).normalize(); art.flame(core.clone().addScaledVector(d, 2.6 + u), { vel: d.clone().multiplyScalar(-5.5), s: 0.6 + 0.4 * u, life: 0.45, drag: 0.2 }); });
  const body = tween(G, (k) => {
    if (melee) { const tr = Math.sin(k * 60) * 0.05 * k; pose(A, { sx: 1.08 + 0.12 * k + tr, sy: 1 - 0.2 * k }); }
    else { A.body.position.y = hover * ease.out(Math.min(1, k * 2)) + Math.sin(k * 9) * 0.05; pose(A, { sx: 0.96, sy: 1.08 + 0.06 * k }); }
  });
  // đồ phụ theo vai (chiêu Nhẹ)
  const acc = makeAccessories(c, role, G, ADV, hitP, tg);
  await body;
  // lõi "bốc cháy" thành mặt trời Mega (chữ ký hệ)
  art.flash(core, 1.3, 0.25); shake(0.12, 0.2);
  const sunDur = ADV + 0.15;
  art.sun(core, { s: 1.15, dur: sunDur });

  // ═══════════ THỜI KỲ 2 — TIẾN: mọi thứ tới ĐÚNG lúc ADV ═══════════
  c.brakeAt(ADV);
  const jobs = [deliver(c, form, deliv, core, ADV, hitP, tg), acc.go()];
  if (melee) jobs.push(meleeRole(c, role, ADV, hitP));
  else jobs.push(tween(ADV, (k) => { A.body.position.y = hover + Math.sin(k * 12) * 0.05; pose(A, { sx: 0.92, sy: 1.16 }); }));   // đứng điều khiển
  await E.wait(ADV);

  // ═══════════ THỜI KỲ 3 — CHẠM CHUNG: khựng → 1 vụ nổ chung trong cảnh chậm ═══════════
  await c.hit({ strong: true, at: hitP, react: 'launch' });
  art.blast(tg, { s: form === 'blast' ? 1.45 : 1.15 });
  art.boom(hitP, { s: 0.9, kind: 'round' });
  art.crack(tg, { s: 1.6, dur: 2.8 });
  art.ground(tg, { r: 2.6, n: 12, dur: 2.6, s: 0.7 });
  shock(tg, { s: 1.2, n: 22 });
  art.light && art.light(hitP, 12, 0.3);
  shake(0.6, 0.55);
  formAccent(c, form, deliv, tg, hitP, pillar, shock);
  acc.impact();
  c.status(0);
  await Promise.all(jobs);

  // ═══════════ THỜI KỲ 4 — HẬU CHẤN: khói, đất cháy, Pokémon thu thế về chỗ ═══════════
  art.smoke && art.smoke(hitP.clone().add(V(0, 1.2, 0)), { n: 4, s: 1.4 });
  if (melee) { await wait(0.2); await home(A, 0.5, 0.6); }
  else await tween(0.45, (k) => { A.body.position.y = hover * (1 - ease.inOut(k)); pose(A, { sx: 1, sy: 1 + 0.1 * (1 - k) }); });
  A.body.position.copy(home0).setY(0); unpose(A); A._moveLock = false;
  if (dodge) await dodge;
  await c.after();
}

// ───────────── NẶNG + VỪA: lõi Mega giáng xuống (8 kiểu) ─────────────
async function deliver(c, form, deliv, core, D, hitP, tg) {
  const { A, art, E } = c, dir = c.dir, side = c.side;
  const p0 = core.clone();
  const sky = V(tg.x, 3.3, tg.z).addScaledVector(dir, -0.4);
  if (deliv === 'comet') {
    // lõi bay lên cao trên đầu địch trong 40% đầu, rồi giáng xuống
    const up = D * 0.4, down = D - up;
    await E.tween(up, (u) => { core.copy(V().lerpVectors(p0, sky, ease.inOut(u))); });
    if (form === 'beam') {
      // CỘT TIA TỪ TRỜI: tia rọi thẳng xuống, đầu tia chạm đất đúng lúc
      const end = V(tg.x, 0.3, tg.z), col = (dx) => (u) => V().lerpVectors(sky, end, ease.in(u)).addScaledVector(c.side, dx);
      art.trail(col(0), { dur: down, s: 1.9, head: true });
      art.trail(col(0.28), { dur: down, s: 1.1, head: false }); art.trail(col(-0.28), { dur: down, s: 1.1, head: false });
      await E.tween(down, (u) => core.copy(col(0)(u)));
    } else if (form === 'sweep') {
      // VỆT QUÉT DỌC: lõi vạch 1 vòng cung dọc từ trời bổ xuống
      // vòng tròn đứng tâm trên đầu địch: từ đỉnh vung ra phía mình rồi bổ thẳng xuống người địch
      const rad = 1.6, C0 = hitP.clone().add(V(0, rad, 0)), path = (u) => { const an = Math.PI * (1 - u); return C0.clone().addScaledVector(dir, -Math.sin(an) * rad * 0.9).add(V(0, -Math.cos(an) * rad, 0)); };
      const start = path(0);
      await E.tween(down * 0.25, (u) => core.lerpVectors(sky, start, u));
      art.trail(path, { dur: down * 0.75, s: 1.8, head: true });
      await E.tween(down * 0.75, (u) => core.copy(path(ease.in(u))));
    } else if (form === 'wall') {
      // TƯỜNG RƠI: lõi tách thành hàng 5 khối rơi thẳng xuống thành 1 đường ngang qua địch
      const n = 5, falls = [];
      for (let i = 0; i < n; i++) {
        const q = (i / (n - 1) - 0.5) * 3.2, end = V(tg.x, 0.4, tg.z).addScaledVector(side, q), st = sky.clone().addScaledVector(side, q * 1.3).add(V(0, R(-0.3, 0.3), 0));
        falls.push(art.ball((u) => V().lerpVectors(st, end, ease.in(u)), { s: 0.7, dur: down, tail: 4, light: 0.5 }));
      }
      core.copy(V(tg.x, -10, tg.z));
      await Promise.all(falls);
    } else {
      // THIÊN THẠCH: cả khối lõi rơi xuống
      await E.tween(down, (u) => { core.lerpVectors(sky, hitP, ease.in(u)); art.light && art.light(core, 16, 0.05); });
    }
  } else {
    // XOÁY bao quanh mục tiêu
    const top = V(tg.x, 3.4, tg.z);
    if (form === 'beam') {
      // TIA XOẮN ỐC: lõi lao tới theo đường xoắn ốc rộng, để lại dải tia
      const path = PATHS.spiral(p0, hitP, rngOf(7));
      const wide = (u) => path(u).sub(V().lerpVectors(p0, hitP, u)).multiplyScalar(2.4).add(V().lerpVectors(p0, hitP, u));
      art.trail(wide, { dur: D, s: 1.6, head: true });
      await E.tween(D, (u) => core.copy(wide(ease.inOut(u))));
    } else if (form === 'sweep') {
      // VỆT QUÉT XOAY: 3 vệt quét xoay quanh địch, khép dần vào
      const arms = [0, 1, 2].map((i) => (u) => { const an = i * 2.094 + u * Math.PI * 3, rr = 2.4 * (1 - u) + 0.3; return V(tg.x + Math.cos(an) * rr, 0.5 + u * 0.8, tg.z + Math.sin(an) * rr * 0.8); });
      const s0 = core.clone();
      E.tween(D * 0.5, (u) => core.lerpVectors(s0, top, u));
      await Promise.all(arms.map((p) => art.trail(p, { dur: D, s: 1.3, head: true })));
    } else if (form === 'wall') {
      // TƯỜNG VÒNG KHÉP LẠI: vòng tường lửa quanh địch co dần vào
      const s0 = core.clone();
      let accT = 0;
      await E.tween(D, (u, dt) => {
        core.lerpVectors(s0, top, Math.min(1, u * 2));
        accT += dt; if (accT < 0.06) return; accT = 0;
        const rr = 2.4 * (1 - ease.in(u)) + 0.5, N = 10;
        for (let i = 0; i < N; i++) if (Math.random() < 0.5) { const an = (i / N) * Math.PI * 2 + u * 2; art.lick(V(tg.x + Math.cos(an) * rr, 0, tg.z + Math.sin(an) * rr * 0.85), { s: 0.55 + 0.5 * u }); }
      });
    } else {
      // LỐC NHẤC BỔNG: lõi bay tới sát đất dưới địch, cột lốc dựng lên cuốn địch lên
      const low = V(tg.x, 0.5, tg.z), s0 = core.clone();
      await E.tween(D * 0.35, (u) => core.lerpVectors(s0, low, ease.inOut(u)));
      let accT = 0;
      await E.tween(D * 0.65, (u, dt) => {
        core.lerpVectors(low, V(tg.x, 2.2, tg.z), u);
        if (!c.r.miss) c.T.body.position.y = 1.1 * ease.out(u) + Math.sin(E.time * 14) * 0.04;
        accT += dt; while (accT > 0.012) { accT -= 0.012; const a0 = R(0, 6.28), h0 = R(0, 3.6) * (0.3 + u);
          art.flame(V(tg.x + Math.cos(a0) * (0.7 + h0 * 0.25), h0, tg.z + Math.sin(a0) * (0.7 + h0 * 0.25)), { vel: V(-Math.sin(a0) * 4, 2.5, Math.cos(a0) * 4), s: 1, life: 0.4, drag: 0.6 }); }
      });
      hitP.y = Math.max(hitP.y, 1.5);
    }
  }
  void A;
}

// ───────────── hình đòn (Vừa) thêm vào vụ nổ chung ─────────────
function formAccent(c, form, deliv, tg, hitP, pillar, shock) {
  const { art, E } = c;
  if (form === 'beam') { pillar(tg, { dur: 0.9, s: 1.2, H: 5 }); }
  else if (form === 'wall') {
    // tường lửa bùng cao đúng chỗ va chạm (đường ngang khi từ trời, vòng tròn khi xoáy)
    for (let i = 0; i < 14; i++) {
      const p = deliv === 'comet' ? V(tg.x, 0, tg.z).addScaledVector(c.side, (i / 13 - 0.5) * 3.4) : V(tg.x + Math.cos(i / 14 * 6.283) * 0.9, 0, tg.z + Math.sin(i / 14 * 6.283) * 0.8);
      E.wait(i * 0.012).then(() => pillar(p, { dur: 0.35, s: 0.7, H: 3.5 }));
    }
  } else if (form === 'sweep') { shock(tg, { s: 1.6, n: 26, speed: 7 }); E.wait(0.15).then(() => shock(tg, { s: 1.1, n: 18, speed: 5 })); }
  else E.wait(0.3).then(() => { art.blast(tg, { s: 1.05 }); shake(0.3, 0.3); });   // nổ cuộn 2 nhịp
  if (deliv === 'vortex') { c.T.body.position.y = Math.max(0, c.T.body.position.y); E.wait(0.5).then(() => { c.T.body.position.y = 0; }); }
  void hitP;
}

// ───────────── NHẸ cận chiến: Pokémon thật sự lao vào, chạm đúng lúc D ─────────────
async function meleeRole(c, role, D, hitP) {
  const { A, T, art } = c, dir = c.dir;
  const dash = Math.max(0.5, c.TM.dash), start = D - dash;
  const w0 = A.worldCenter(V()).setY(0);
  const front = V(T.group.position.x, 0, T.group.position.z).addScaledVector(dir, -(Math.max(0.5, T.width * 0.5) + Math.max(0.35, A.width * 0.35)));
  await wait(Math.max(0, start));
  const off = ghostTrail(A, { every: 0.03, life: 0.3, op: 0.45, color: '#ffb050' });
  art.charge(() => A.worldCenter(V()), dash, { s: 0.8 });
  dust(feet(A), 10);
  if (role === 'dive') {
    await tween(dash, (k) => { const w = V().lerpVectors(w0, front, k); placeAt(A, w); A.body.position.y = Math.sin(k * Math.PI) * 2.4 * (1 - k * 0.3); pose(A, k < 0.5 ? { sx: 0.82, sy: 1.22 } : { sx: 0.75, sy: 1.3 }); });
  } else if (role === 'glide') {
    const beyond = front.clone().addScaledVector(dir, 0.4);
    art.trail((u) => V().lerpVectors(w0, beyond, u).add(V(0, 0.6 + Math.sin(u * Math.PI) * 0.8, 0)), { dur: dash, s: 0.9, head: false });
    await tween(dash, (k) => { const w = V().lerpVectors(w0, beyond, k); placeAt(A, w); A.body.position.y = 0.2 + Math.sin(k * Math.PI) * 0.8; pose(A, { sx: 1.15, sy: 0.88 }); });
  } else {
    await tween(dash, (k) => { placeAt(A, V().lerpVectors(w0, front, ease.in(k))); A.body.position.y = Math.abs(Math.sin(k * Math.PI * 3)) * 0.15; pose(A, { sx: 0.84, sy: 1.14 }); });
  }
  off();
  A.body.position.y = 0;
  pose(A, { sx: 1.3, sy: 0.8 });
  // vết đòn của chính Pokémon đúng lúc chạm (đứng hình cùng vụ khựng)
  if (role === 'claw') art.claws(hitP, { s: 1.3, n: 4, tilt: -0.55 });
  else if (role === 'combo') { art.punch(hitP, { s: 1.2, dir }); art.punch(hitP.clone().addScaledVector(c.E.camR, 0.3), { s: 0.9, dir }); }
  else if (role === 'dive') { art.crack(c.ground(), { s: 1, dur: 2 }); dust(feet(A), 18); }
  else art.boom(hitP, { s: 0.7, kind: 'small' });
}

// ───────────── NHẸ đánh xa: đồ phụ hiện lúc gồng, lao theo, tới cùng lúc ─────────────
function makeAccessories(c, role, G, D, hitP, tg) {
  const { A, art, E } = c, dir = c.dir;
  const ctr = () => A.worldCenter(V()).add(V(0, 0.3, 0));
  const none = { go: () => Promise.resolve(), impact() {} };
  if (MELEE_ROLES.includes(role)) {
    // cận chiến: chiêu bọc kín người khi gồng
    art.charge(() => A.worldCenter(V()), G, { s: 0.9 });
    return none;
  }
  if (role === 'orb') {
    // 3 quả cầu bay vòng quanh người lúc gồng → bay vòng cung lao vào, tới đúng lúc
    const n = 3, pos = [0, 1, 2].map(() => V());
    const orbit = (i, t) => ctr().add(V(Math.cos(t * 3 + i * 2.094) * 1.1, Math.sin(t * 4 + i) * 0.25, Math.sin(t * 3 + i * 2.094) * 0.8));
    const ph = [];
    for (let i = 0; i < n; i++) ph.push(art.ball((u) => pos[i].copy(orbit(i, u * (G + D * 0.5))), { s: 0.5 * Math.min(1, 0.3 + i * 0.3 + 0.4), dur: G + D * 0.35, tail: 3, light: 0.5 }));
    return {
      go: async () => {
        await E.wait(D * 0.35);
        const fly = D * 0.65;
        await Promise.all(pos.map((p, i) => { const a = p.clone(), b = hitP.clone().add(V(0, (i - 1) * 0.25, 0)); return art.ball(PATHS.curve(a, b, c.side.clone().multiplyScalar((i - 1) * 1.6), 0.8), { s: 0.6, dur: fly, tail: 5, light: 0.6 }); }));
      },
      impact() { for (let i = 0; i < 3; i++) E.wait(0.05 * i).then(() => art.boom(hitP.clone().add(V(R(-0.5, 0.5), R(-0.2, 0.5), R(-0.3, 0.3))), { s: 0.6, kind: 'small' })); },
    };
  }
  if (role === 'volley') {
    // hàng 5 viên đạn xoè quạt hiện dần trước mặt → bắn so le, tới cùng lúc
    const n = 5, pts = [];
    for (let i = 0; i < n; i++) { const q = (i / (n - 1) - 0.5) * 2; pts.push(() => ctr().addScaledVector(dir, 0.6).addScaledVector(c.side, q * 1.0).add(V(0, 0.3 + (1 - q * q) * 0.4, 0))); }
    pts.forEach((f, i) => E.wait(G * 0.12 * i).then(() => art.charge(f, G * (1 - 0.12 * i) + D * 0.3, { s: 0.45 })));
    return {
      go: async () => {
        await Promise.all(pts.map((f, i) => E.wait(D * (0.3 + 0.06 * i)).then(() => { const a = f(), dur = D * (0.7 - 0.06 * i); art.flash(a, 0.3, 0.1);
          return art.ball(PATHS.curve(a, hitP.clone().add(V(R(-0.15, 0.15), R(-0.2, 0.2), 0)), c.side.clone().multiplyScalar((i - 2) * 0.5), 0.3), { s: 0.42, dur, tail: 3, light: 0.5 }); })));
      },
      impact() { art.sparks && art.sparks(hitP, { n: 16, s: 1.2 }); },
    };
  }
  if (role === 'rain') {
    // mây chiêu tụ trên đầu địch lúc gồng → mưa trút xuống, giọt đầu chạm đất đúng lúc
    const cloud = [0, 1, 2, 3].map((i) => V(tg.x + Math.cos(i * 1.57) * 1.0, 3.2, tg.z + Math.sin(i * 1.57) * 0.8));
    cloud.forEach((p, i) => E.wait(G * 0.15 * i).then(() => art.charge(() => p, G * (1 - 0.15 * i) + D * 0.4, { s: 0.6 })));
    return {
      go: async () => { await E.wait(Math.max(0, D - 0.68)); await art.drops(tg, { n: 12, r: 1.8, s: 1, span: 0.25, H: 3.4, burn: 1 }); },
      impact() { art.embers && art.embers(hitP, { n: 12, spread: 1.6, speed: 2 }); },
    };
  }
  // swarm: bầy đốm hiện dần quanh người, lượn vòng → lao theo đường cong, tới cùng lúc
  const n = 7, motes = [];
  for (let i = 0; i < n; i++) motes.push({ ph: (i / n) * 6.283, r: R(0.8, 1.2), y: R(-0.2, 0.6), pos: ctr(), go: false });
  let t0 = 0;
  E.tween(G + D * 0.4, (u, dt) => { t0 += dt; const C0 = ctr();
    motes.forEach((m, i) => { if (m.go) return; const born = Math.min(1, Math.max(0, (t0 / G - i / n * 0.6) * 3)); if (born <= 0) return;
      m.pos.copy(C0).add(V(Math.cos(m.ph + t0 * 3) * m.r, m.y + Math.sin(t0 * 5 + i) * 0.1, Math.sin(m.ph + t0 * 3) * m.r * 0.7)); art.mote(m.pos, 0.5 * born, { ph: m.ph }); }); });
  return {
    go: async () => {
      await E.wait(D * 0.4);
      const fly = D * 0.6;
      await Promise.all(motes.map((m, i) => { m.go = true; const a = m.pos.clone(), b = hitP.clone().add(V(R(-0.3, 0.3), R(-0.2, 0.3), R(-0.2, 0.2))), path = PATHS.curve(a, b, c.side.clone().multiplyScalar(R(-1.4, 1.4)), R(0.3, 1.2)), pv = a.clone();
        return E.tween(fly, (u, dt) => { m.pos.copy(path(u)); const v = m.pos.clone().sub(pv).divideScalar(Math.max(dt, 1e-3)); pv.copy(m.pos); art.mote(m.pos, 0.55, { ph: m.ph, fly: true, vel: v }); }); }));
    },
    impact() { motes.forEach((m, i) => E.wait(0.03 * i).then(() => art.boom(m.pos, { s: 0.45, kind: 'small' }))); },
  };
}
