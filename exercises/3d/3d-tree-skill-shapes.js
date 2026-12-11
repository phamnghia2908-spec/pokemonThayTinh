/**
 * 3d-tree-skill-shapes.js — KHUÔN CHIÊU DÙNG CHUNG cho mọi hệ (09/12/2026)
 *
 *  Khuôn = "vũ đạo" của chiêu: ai đi đâu, bao lâu thì trúng, trúng mấy lần, trượt thì sao, ô ngẫu nhiên đổi được gì.
 *  Khuôn KHÔNG biết hệ nào: mọi thứ vẽ ra đều gọi qua c.art (bộ nét vẽ của hệ: ball, boom, trail, claws, jet, drops…).
 *  → Hệ Nước dùng lại khuôn 'orb' với nét vẽ Nước là ra Thuỷ Cầu; chỉ cần viết công thức (bảng dữ liệu) + nét vẽ.
 *
 *  11 khuôn: orb (phóng cầu) · volley (loạt đạn) · rain (mưa từ trời) · swarm (bầy đốm bay lượn) ·
 *            melee (lao vào đánh: claw cào / combo liên quyền / dive bổ nhào / blast quyền nổ / sweep quét đuôi) ·
 *            glide (lượn xuyên qua) · beam (phun tia) · wallroll (tường lăn trên đất) · comet (sao chổi lao xuống) ·
 *            vortex (lốc xoáy) · mega (đòn Mega: quả cầu khổng lồ từ trời).
 *  Mỗi khuôn: async (c, P) — c: ngữ cảnh (3d-tree-skill.js makeCtx), P: tham số cố định của công thức, c.r: biến thể đã bốc.
 */
import { THREE, shake } from './3d-core.js';
import { tween, wait, dust } from './3d-skill.js';
import { MOVES_BY, moveKind, resetUnit, pose, unpose, contact, windup, home, ghostTrail, feet, dirFlat } from './3d-tree-moves.js';
import { rngOf } from './3d-tree-skill.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const sideOf = (d) => V(-d.z, 0, d.x);
const ease = { out: (k) => 1 - Math.pow(1 - k, 3), inOut: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2), in: (k) => k * k * k };
const R = (a, b) => a + Math.random() * (b - a);
/** đặt Pokémon tại toạ độ THẾ GIỚI w (body là con của group) */
const placeAt = (u, w) => u.body.position.copy(w).sub(u.group.position);
/** thời gian ước tính từ lúc bắt đầu động tác vào đòn tới lúc chạm (để mục tiêu né đúng lúc khi TRƯỢT) */
const APPROACH_T = { dash: 0.62, zigzag: 0.78, leap: 0.85, teleport: 0.5, skydive: 1.2, afterimage: 0.3, run: 0.45 };

// ───────────── ĐƯỜNG BAY (đi từ a tới b, cùng thời gian) ─────────────
export const PATHS = {
  straight: (a, b) => (u) => V().lerpVectors(a, b, u * u * (3 - 2 * u) * 0.3 + u * 0.7).add(V(0, Math.sin(Math.PI * u) * 0.12, 0)),
  arc: (a, b, g) => { const h = 1.1 + g.f() * 0.6; return (u) => V().lerpVectors(a, b, u).add(V(0, Math.sin(Math.PI * u) * h, 0)); },
  wave: (a, b, g) => { const amp = 0.38 + g.f() * 0.15, n = g.f() < 0.5 ? 2 : 3, sg = g.f() < 0.5 ? 1 : -1, sd = sideOf(V().subVectors(b, a).setY(0).normalize());
    return (u) => V().lerpVectors(a, b, u).add(V(0, Math.sin(u * Math.PI * n) * amp * sg * Math.sin(Math.PI * u) + Math.sin(Math.PI * u) * 0.15, 0)).addScaledVector(sd, Math.sin(u * Math.PI * n) * 0.25 * sg); },
  spiral: (a, b, g) => { const d = V().subVectors(b, a).normalize(), n1 = V(0, 1, 0).cross(d).normalize(), n2 = d.clone().cross(n1), turns = 3 + g.f(), sg = g.f() < 0.5 ? 1 : -1;
    return (u) => { const r = 0.42 * Math.min(1, Math.sin(Math.PI * u) * 2.2), ang = u * turns * Math.PI * 2 * sg; return V().lerpVectors(a, b, u).addScaledVector(n1, Math.cos(ang) * r).addScaledVector(n2, Math.sin(ang) * r).add(V(0, Math.sin(Math.PI * u) * 0.2, 0)); }; },
  /** cong sang bên (bezier) — dùng cho loạt đạn / bầy đốm */
  curve: (a, b, side, h = 0.4) => { const m = V().lerpVectors(a, b, 0.5).add(side).add(V(0, h, 0)); return (u) => V().copy(a).multiplyScalar((1 - u) * (1 - u)).addScaledVector(m, 2 * u * (1 - u)).addScaledVector(b, u * u); },
};

// ───────────── VÀO CHIÊU tại chỗ (dùng chung cho chiêu đánh xa) ─────────────
/** THỜI KỲ 1 — GỒNG theo kiểu entry (chiêu hình thành dần trong c.TM.charge giây), gọi release() đúng lúc phóng.
 *  o.follow: chỗ chiêu hình thành (mặc định miệng/tay) · o.s: cỡ lõi gồng. Trả Promise khi xong cả động tác. */
async function castEntry(c, entry, release0, o = {}) {
  const release = () => { c.sfx && c.sfx.whoosh(0.8); return release0(); };   // 11/12: tiếng vút lúc phóng
  const { A, art } = c, s = c.sz * (o.s ?? 1);
  if (c.mini) { await release(); return; }
  const follow = o.follow || (() => c.from());
  const G = c.TM.charge / c.sp;
  if (entry === 'recoil' && MOVES_BY.recoil) {
    // gồng tại chỗ (lõi lớn dần) → ngả ra lấy hơi → chồm tới phóng
    await c.gather(follow, { k: 0.65, s: o.s });
    let go; const ready = new Promise((r) => (go = r));
    art.charge(follow, 0.4, { s });
    await MOVES_BY.recoil.run({ A, T: c.T, type: c.type, onRelease: async () => { go(); await release(); } });
    await ready;
  } else if (entry === 'hop' || entry === 'hover') {
    // bật lên, lơ lửng GỒNG trên không, phóng xuống rồi đáp
    const H = entry === 'hover' ? 0.9 : 0.75;
    await tween(0.32, (k) => { A.body.position.y = ease.out(k) * H; pose(A, { sx: 1 - 0.08 * k, sy: 1 + 0.1 * k }); });
    let up = true;
    const bob = tween(G * 0.8 + 0.15, (k) => { if (up) A.body.position.y = H + Math.sin(k * Math.PI * 2) * 0.06; });
    await c.gather(follow, { k: 0.8, pose: false, s: o.s });
    pose(A, { sx: 0.9, sy: 1.14 });
    await release(); up = false; await bob;
    await tween(0.25, (k) => { A.body.position.y = H * (1 - ease.in(k)); }); A.body.position.y = 0; pose(A, { sx: 1.2, sy: 0.82 }); dust(feet(A), 5);
    await wait(0.08); unpose(A);
  } else if (entry === 'spin' && MOVES_BY.spin) {
    await c.gather(follow, { k: 0.5, s: o.s });
    await MOVES_BY.spin.run({ A, T: c.T, type: c.type, onRelease: release });
  } else if (entry === 'stomp') {
    // gồng (đất dưới chân rực dần) → nhảy nhỏ → dậm mạnh: chiêu bùng dưới chân rồi phóng
    await c.gather(() => feet(A).setY(0.35), { k: 0.7, s: (o.s ?? 1) * 0.8 });
    await tween(0.22, (k) => { A.body.position.y = Math.sin(k * Math.PI / 2) * 0.55; pose(A, { sx: 0.9, sy: 1.12 }); });
    await tween(0.08, (k) => { A.body.position.y = 0.55 * (1 - ease.in(k)); });
    A.body.position.y = 0; pose(A, { sx: 1.38, sy: 0.66 }); shake(0.22, 0.25); dust(feet(A), 14);
    art.boom(feet(A).setY(0.25), { s: 0.5, kind: 'small' });
    const rel = release(); await wait(0.15); unpose(A); await rel;
  } else if (entry === 'raise') {
    // vươn cao → lõi tụ trên đỉnh đầu → cột chiêu bắn thẳng lên trời
    await tween(0.3, (k) => { const e = ease.out(k); pose(A, { sx: 1 - 0.1 * e, sy: 1 + 0.22 * e }); A.body.position.y = 0.2 * e; });
    const topF = () => A.worldTop(V()).add(V(0, 0.25, 0));
    await c.gather(topF, { k: 0.75, pose: false, s: o.s });
    const top = topF();
    await c.E.every(0.016, 0.4, () => art.flame(top.clone().add(V(R(-0.12, 0.12), 0, R(-0.12, 0.12))), { vel: V(R(-0.3, 0.3), R(9, 12), R(-0.3, 0.3)), s: 0.7, life: 0.5, drag: 0.2 }));
    art.flash(top, 0.6, 0.25);
    const rel = release();
    await tween(0.3, (k) => { A.body.position.y = 0.2 * (1 - k); pose(A, { sx: 1, sy: 1 + 0.22 * (1 - k) }); });
    unpose(A); A.body.position.y = 0; await rel;
  } else {
    await c.gather(follow, { s: o.s });
    const rel = release(); await wait(0.12); unpose(A); await rel;
  }
}

// ═════════════ 1. PHÓNG CẦU (orb) ═════════════
export async function orb(c, P) {
  const { r, art, E } = c, dir = c.dir, s = (P.s || 1.1) * r.size * c.sz;
  const flyDur = c.travel(P.fly || 0.42) / r.speed;
  await castEntry(c, r.entry, throwBall, { s: (P.s || 1.1) * r.size * 0.8 });
  async function throwBall() {
    const a = c.from();
    let b = c.at();
    if (r.miss) b = b.clone().addScaledVector(dir, 1.6).addScaledVector(c.side, 0.5);
    const fly = (path, o) => art.ball(path, { s, spin: r.spin, tail: r.tail, ...o });
    const total = r.rare === 'triple' ? flyDur * 1.3 : r.rare === 'bounce' ? flyDur * 1.25 : flyDur * (r.path === 'arc' || r.path === 'spiral' ? 1.2 : 1);
    const dodge = c.dodge(total * 0.8);
    c.brakeAt(total);
    if (r.rare === 'triple') {
      const m = V().lerpVectors(a, b, 0.55).add(V(0, 0.25, 0)), sd = c.side;
      await Promise.all([-1, 0, 1].map((k) => fly((u) => { const p = V().lerpVectors(a, m, u); p.addScaledVector(sd, Math.sin(Math.PI * u) * 0.8 * k); p.y += Math.sin(Math.PI * u) * (k === 0 ? 0.7 : 0.25); return p; },
        { s: s * 0.55, dur: flyDur * 0.75, spin: r.spin * (k || 1), tail: 4 })));
      art.flash(m, 0.6 * s, 0.2); art.embers(m, { n: 6, s: 0.8 });
      await fly(PATHS.straight(m, b), { s: s * 1.1, dur: flyDur * 0.55 });
    } else if (r.rare === 'bounce') {
      const g = V().lerpVectors(a, b, 0.55); g.y = 0.15;
      await fly((u) => V().lerpVectors(a, g, u).add(V(0, Math.sin(Math.PI * u) * 0.5 * (1 - u), 0)), { dur: flyDur * 0.55 });
      art.boom(g, { s: 0.45, kind: 'small' }); art.scorch(g, 1.2); dust(g, 6);
      await fly((u) => V().lerpVectors(g, b, u).add(V(0, Math.sin(Math.PI * u) * 0.9, 0)), { dur: flyDur * 0.7 });
    } else {
      await fly(PATHS[r.path || 'straight'](a, b, rngOf(r.seed + 7)), { dur: total });
    }
    // THỜI KỲ 3: chạm → KHỰNG → nổ (trong cảnh chậm)
    const at = r.miss ? V(b.x, 0.35, b.z) : b;
    const boom = r.boom || 'round';
    await c.hit({ strong: r.crit || boom === 'double', at });
    art.boom(at, { s: (boom === 'double' ? 0.7 : 1.15) * r.size * c.sz, dir, kind: boom });
    if (boom === 'double') E.wait(0.2).then(() => { art.boom(at.clone().add(V(0, 0.2, 0)), { s: 1.35 * r.size * c.sz, dir, kind: 'round' }); shake(r.crit ? 0.32 : 0.16, 0.25); });
    art.ground(V(at.x, 0, at.z), { r: 0.85, n: r.fires || 4, dur: 1.5, s: 0.5 });
    c.status();
    if (dodge) await dodge;
  }
  await c.after();
}

// ═════════════ 2. LOẠT ĐẠN (volley) ═════════════
export async function volley(c, P) {
  const { A, r, art, E } = c, dir = c.dir, n = c.mini ? Math.min(3, r.n) : r.n, s = (P.s || 0.55) * c.sz, gap = (P.gap || 0.13) / (r.tempo * c.sp);
  const fly = c.travel(0.3) * 0.75;
  const dodge = c.dodge(fly + gap * n * 0.5);
  // gồng: từng viên đạn nhỏ hiện dần quanh tay trước khi bắn
  await castEntry(c, r.entry === 'strafe' ? 'stand' : r.entry, async () => {
    const shots = [];
    for (let i = 0; i < n; i++) {
      const last = i === n - 1, big = last && r.rare === 'finale';
      if (r.entry === 'strafe') A.body.position.copy(c.side).multiplyScalar(Math.sin((i / Math.max(1, n - 1)) * Math.PI * 2) * 0.55);
      pose(A, { sx: 1.12, sy: 0.9 }); E.wait(0.05).then(() => pose(A, { sx: 1, sy: 1 }));
      const a = c.from();
      let b = c.at().add(V(R(-0.12, 0.12), R(-0.15, 0.15), 0));
      if (r.miss) b = b.clone().addScaledVector(dir, 1.5).addScaledVector(c.side, (i % 2 ? 0.5 : -0.5));
      const k = i % 2 ? 1 : -1;
      const path = r.pattern === 'fan' ? PATHS.curve(a, b, c.side.clone().multiplyScalar(k * (0.6 + 0.25 * (i % 3))), 0.2)
        : r.pattern === 'zig' ? PATHS.curve(a, b, V(), k * 0.55)
          : r.pattern === 'spread' ? PATHS.curve(a, b, c.side.clone().multiplyScalar(R(-0.9, 0.9)), R(0, 0.8))
            : PATHS.straight(a, b);
      art.flash(a, 0.25, 0.1);
      const d = big ? fly * 1.3 : fly;
      if (last) c.brakeAt(d);
      shots.push(art.ball(path, { s: big ? s * 1.8 : s, dur: d, spin: k, tail: big ? 6 : 3, light: 0.6 }).then(async () => {
        const at = r.miss ? V(b.x, 0.3, b.z) : b;
        await c.hit({ frac: 1 / n, final: last, strong: big, at });   // viên thường khựng nhẹ, viên cuối khựng to
        art.boom(at, { s: big ? 0.9 : last ? 0.6 : 0.42, kind: big || last ? 'round' : 'small', dir });
        if (big || last) art.ground(V(at.x, 0, at.z), { r: 0.7, n: big ? 5 : 3, dur: 1.2, s: 0.45 });
        if (last) c.status();
      }));
      await wait(gap * (big ? 1.6 : 1));
    }
    await Promise.all(shots);
  }, { s: 0.6 });
  if (dodge) await dodge;
  await c.after();
}

// ═════════════ 3. MƯA TỪ TRỜI (rain) ═════════════
export async function rain(c, P) {
  const { T, r, art, E } = c, n = c.mini ? Math.ceil(r.n / 2) : r.n, s = (P.s || 1) * c.sz;
  const g = c.ground(T), dodge = c.dodge(0.9);
  await castEntry(c, c.mini ? 'stand' : 'raise', async () => {
    const span = r.span / c.sp, all = [];
    // báo trước: đất dưới mục tiêu rực dần (thấy chỗ sắp rơi)
    if (!c.mini) art.glowGround(g, { s: 1.4, life: 1.2 + span });
    const at = (x, z, k, o = {}) => all.push(art.drops(V(x, 0, z), { n: k, r: o.r ?? 0.25, s, span: o.span ?? 0.15, H: 4.5, burn: o.burn ?? 0.8 }));
    if (r.pattern === 'march') {
      const a = c.ground(c.A);
      for (let i = 1; i <= 4; i++) { const q = V().lerpVectors(a, g, 0.35 + i * 0.1625); E.wait((i - 1) * span / 4).then(() => at(q.x, q.z, Math.ceil(n / 4), { r: 0.45 })); }
    } else if (r.pattern === 'ring') {
      for (let i = 0; i < n - 1; i++) { const an = (i / (n - 1)) * Math.PI * 2; E.wait(i * span / n).then(() => at(g.x + Math.cos(an) * 1.35, g.z + Math.sin(an) * 1.0, 1, { r: 0.05, span: 0 })); }
      E.wait(span).then(() => at(g.x, g.z, 1, { r: 0.05, span: 0, burn: 1.2 }));
    } else if (r.pattern === 'cross') {
      for (let i = 0; i < n; i++) { const q = (i / (n - 1)) * 2 - 1, d = i % 2 ? c.dir : c.side; E.wait(i * span / n).then(() => at(g.x + d.x * q * 1.5, g.z + d.z * q * 1.5, 1, { r: 0.08, span: 0 })); }
    } else {
      all.push(art.drops(g, { n, r: 1.7, s, span, H: 4.5, burn: 0.9 }));
    }
    // giọt đầu chạm đất ~0,75s → khựng nhỏ; cụm cuối → khựng to + bám
    const hitP = c.at();
    await wait(0.85);
    await c.hit({ frac: 0.5, final: false, at: hitP });
    const rest = Math.max(0.1, span * 0.8);
    c.brakeAt(rest);
    await wait(rest);
    await c.hit({ frac: 0.5, at: hitP });
    art.boom(hitP, { s: 0.8 * c.sz, kind: 'round' });
    c.status();
    if (r.rare === 'meteor') { await wait(0.1); await art.drops(g, { n: 1, r: 0.01, s: s * 2.4, span: 0, H: 6, burn: 1.6 }); art.boom(g.clone().setY(0.3), { s: 1.3, kind: 'round' }); shake(0.3, 0.3); }
  });
  if (dodge) await dodge;
  await c.after();
}

// ═════════════ 4. BẦY ĐỐM (swarm) ═════════════
export async function swarm(c, P) {
  const { A, r, art, E } = c, n = c.mini ? 4 : r.n, s = (P.s || 0.5) * c.sz;
  const fly = c.travel(P.fly || 0.55);
  const dodge = c.dodge(1.2);
  const center = () => A.worldCenter(V()).add(V(0, A.height * 0.2, 0));
  const motes = [];
  for (let i = 0; i < n; i++) motes.push({ ph: (i / n) * Math.PI * 2, r: R(0.55, 0.95), y: R(-0.25, 0.45), pos: center(), live: true, w: R(0.8, 1.2) });
  // THỜI KỲ 1: đốm hiện DẦN từng con quanh người (con sau hiện muộn hơn) + lượn theo đội hình
  const form = r.formation, G = c.mini ? 0.4 : Math.max(0.85, c.TM.charge * 1.2) / c.sp;
  if (!c.mini) art.glowGround(feet(A), { s: 1.0, life: G + 0.3 });
  let t0 = 0;
  const loop = E.tween(G, (u, dt) => {
    t0 += dt;
    const ctr = center();
    motes.forEach((m, i) => {
      if (!m.live || m.go) return;
      const born = Math.min(1, Math.max(0, (u - (i / n) * 0.5) * 4));
      if (born <= 0) return;
      if (form === 'line') m.pos.copy(ctr).addScaledVector(c.side, (i - (n - 1) / 2) * 0.32).add(V(0, 0.6 + Math.sin(t0 * 6 + i) * 0.08, 0));
      else if (form === 'burst') m.pos.copy(ctr).add(V(Math.cos(m.ph * 3 + t0 * 2) * m.r * u * 1.3, m.y + u * 0.4, Math.sin(m.ph * 3 + t0 * 2) * m.r * u * 0.8));
      else m.pos.copy(ctr).add(V(Math.cos(m.ph + t0 * 3.2 * r.dirn) * m.r, m.y + Math.sin(t0 * 5 + i) * 0.1, Math.sin(m.ph + t0 * 3.2 * r.dirn) * m.r * 0.7));
      art.mote(m.pos, s * m.w * born, { ph: m.ph });
    });
    if (!c.mini) pose(A, { sx: 0.95 + Math.sin(t0 * 40) * 0.02 * u, sy: 1.08 });
  });
  await loop; unpose(A);
  // THỜI KỲ 2: lần lượt lao tới mục tiêu theo đường cong riêng
  const flights = [];
  motes.forEach((m, i) => {
    const d0 = i * (r.pace / c.sp), last = i === n - 1;
    if (last) E.wait(d0).then(() => c.brakeAt(fly));
    flights.push(E.wait(d0).then(async () => {
      const a = m.pos.clone();
      let b = c.at().add(V(R(-0.25, 0.25), R(-0.2, 0.3), R(-0.2, 0.2)));
      if (r.miss) b.addScaledVector(c.dir, 1.4).addScaledVector(c.side, R(-0.6, 0.6));
      const path = PATHS.curve(a, b, c.side.clone().multiplyScalar(R(-1, 1) * r.curl), R(0.2, 0.9) * r.curl);
      m.go = true;
      const pv = m.pos.clone();
      await E.tween(fly, (u, dt) => { m.pos.copy(path(u)); const v = m.pos.clone().sub(pv).divideScalar(Math.max(dt, 1e-3)); pv.copy(m.pos); art.mote(m.pos, s * m.w * 1.15, { ph: m.ph, fly: true, vel: v }); if (Math.random() < 0.3) art.spark(m.pos, {}); });
      m.live = false;
      await c.hit({ frac: 1 / n, final: last, at: m.pos.clone() });
      art.boom(m.pos, { s: last ? 1.0 : 0.6, kind: last ? 'round' : 'small' }); art.embers(m.pos, { n: 3, speed: 1.2 });
      if (!r.miss) art.lick(c.ground().add(V(R(-0.4, 0.4), 0, R(-0.3, 0.3))), { s: 0.7 });
      if (last) { c.status(); art.ground(c.ground(), { r: 1.0, n: 5, dur: 1.4, s: 0.55 }); art.glowGround(c.ground(), { s: 1.2, life: 0.8 }); }
    }));
  });
  await Promise.all(flights);
  if (dodge) await dodge;
  await c.after();
}

// ═════════════ 5. LAO VÀO ĐÁNH (melee) ═════════════
/**
 * P.contact: 'claw' | 'combo' | 'dive' | 'blast' | 'sweep' — đòn khi chạm. r.approach: động tác vào (dash/zigzag/leap/teleport/skydive/afterimage)
 * 4 thời kỳ: GỒNG (chiêu bọc quanh người, co người run) → LAO tới (kéo chậm cho đủ c.TM.dash, sát lúc chạm chậm thêm) → KHỰNG rồi nổ → HẬU CHẤN
 */
export async function melee(c, P) {
  const { A, T, r } = c;
  const mv = MOVES_BY[r.approach] ? r.approach : 'dash';
  const base = APPROACH_T[mv] || 0.6;
  if (!c.mini) await c.gather(() => A.worldCenter(V()), { s: 0.7, k: 0.75 });
  const dodge = c.dodge(base);
  // lao: chuyển động gốc ~0,36 giây → kéo chậm cả cảnh cho đủ TM.dash (Nhẹ 0,42 · Vừa 0,46 · Nặng 0,5)
  c.stretch(Math.min(1, 0.36 / c.TM.dash));
  c.brakeAt(base);
  let touches = 0;
  const onContact = async (strong) => {
    c.stretch(1);
    touches++;
    const at = r.miss ? c.at().addScaledVector(c.dir, -0.2) : c.at();
    const many = mv === 'afterimage', last = !many || touches >= 3;
    await CONTACT[P.contact](c, at, { last, many, strong });
  };
  try { await MOVES_BY[mv].run({ A, T, type: c.type, onContact }); } finally { c.stretch(1); }
  if (dodge) await dodge;
  await c.after();
}
const CONTACT = {
  /** CÀO: vết cào hiện → KHỰNG (vết cào đứng hình) → bùng; r.tilt chéo xuống / chéo lên / chữ X */
  async claw(c, at, { last, many }) {
    const { r, art } = c, s = 1.05 * c.sz * (many ? 0.8 : 1);
    const t = r.tilt === 'up' ? 0.55 : -0.55;
    const p1 = art.claws(at, { s, n: many ? 2 : r.claws, tilt: t + R(-0.08, 0.08) });
    await wait(0.06);
    await c.hit({ frac: many ? 1 / 3 : 1, final: last, at });
    if (r.tilt === 'cross' && last) { art.claws(at, { s, n: r.claws, tilt: 0.55 }); await wait(0.1); }
    if (last) { art.boom(at, { s: 0.55 * c.sz, kind: 'small', dir: c.dir }); c.status(); if (r.rare === 'burn5') art.claws(at.clone().add(V(0, 0.1, 0)), { s: s * 1.5, n: 5, tilt: t }); }
    await (many ? wait(0.05) : p1.then(() => 0));
  },
  /** LIÊN QUYỀN: r.hits cú đấm trái–phải (mỗi cú khựng nhẹ) rồi cú kết khựng to (đấm móc / nổ) */
  async combo(c, at, { last, many }) {
    const { A, r, art } = c, n = many ? 1 : c.mini ? 2 : r.hits;
    for (let i = 0; i < n; i++) {
      const k = i % 2 ? 1 : -1, p = at.clone().addScaledVector(c.E.camR, k * 0.22).add(V(0, R(-0.2, 0.25), 0));
      A.body.position.addScaledVector(c.dir, 0.12); pose(A, { sx: 1.18, sy: 0.88 });
      art.punch(p, { s: 0.6 * c.sz, dir: c.dir });
      await c.hit({ frac: 0.7 / (n * (many ? 3 : 1)), final: false, at: p });
      await wait(0.075 / (r.tempo || 1));
      A.body.position.addScaledVector(c.dir, -0.12); pose(A, { sx: 1, sy: 1 });
      await wait(0.03 / (r.tempo || 1));
    }
    if (!last) return;
    // cú kết: thu tay lấy đà 1 nhịp → khựng → bùng
    pose(A, { sx: 0.9, sy: 1.1 }); A.body.position.addScaledVector(c.dir, -0.1);
    await wait(0.14 / (r.tempo || 1));
    A.body.position.addScaledVector(c.dir, 0.22); pose(A, { sx: 1.25, sy: 0.85 });
    if (r.finisher === 'upper') {
      await tween(0.12, (k) => { A.body.position.y = Math.sin(k * Math.PI) * 0.5; pose(A, { sx: 0.85, sy: 1.2 }); });
      await c.hit({ strong: true, frac: 0.3, react: c.tier >= 2 ? 'launch' : null, at });
      c.E.every(0.02, 0.3, () => c.art.flame(c.ground().add(V(R(-0.2, 0.2), 0.2, R(-0.2, 0.2))), { vel: V(0, R(5, 7), 0), s: 0.8, life: 0.45, drag: 0.6 }));
    } else {
      art.punch(at, { s: 0.8 * c.sz, dir: c.dir });
      await c.hit({ strong: true, frac: 0.3, at });
      art.boom(at, { s: 0.9 * c.sz, dir: c.dir, kind: 'cone' });
    }
    c.status();
  },
  /** BỔ NHÀO: rơi xuống đè → KHỰNG → nứt đất than hồng / vòng lửa / cột lửa */
  async dive(c, at, { last }) {
    const { r, art } = c, g = c.ground();
    await c.hit({ strong: true, react: c.mini ? null : 'flatten', at: at.clone().setY(0.4) });
    if (r.impact === 'ring') { for (let i = 0; i < 8; i++) { const an = (i / 8) * Math.PI * 2; art.lick(V(g.x + Math.cos(an) * 1.0, 0, g.z + Math.sin(an) * 0.8), { s: 0.8 }); } art.ground(g, { r: 1.2, n: 4, dur: 1.2, s: 0.5 }); }
    else if (r.impact === 'pillar') { c.E.every(0.02, 0.4, () => art.flame(g.clone().add(V(R(-0.3, 0.3), 0.2, R(-0.3, 0.3))), { vel: V(R(-0.3, 0.3), R(5, 8), R(-0.3, 0.3)), s: 1.0, life: 0.55, drag: 0.5 })); }
    art.crack(g, { s: 0.75 * c.sz, dur: 1.6 });
    art.boom(at.clone().setY(0.4), { s: 0.8 * c.sz, kind: 'small' });
    if (last) c.status();
  },
  /** QUYỀN NỔ: áp sát → GỒNG nắm đấm (xoay / tụ lửa) → đấm → KHỰNG → nấm lửa cuộn */
  async blast(c, at, { last }) {
    const { A, r, art } = c, wT = Math.max(0.3, c.TM.charge * 0.55) / c.sp;
    if (!c.mini) {
      if (r.windup === 'spin') await tween(wT, (k) => pose(A, { spin: ease.inOut(k) * Math.PI * 2 }));
      else { art.charge(() => c.from(), wT, { s: 0.75 }); await tween(wT, (k) => { A.body.position.addScaledVector(c.dir, -0.006); pose(A, { sx: 1.1 + 0.05 * Math.sin(k * 40), sy: 0.9 }); }); }
      unpose(A);
    }
    A.body.position.addScaledVector(c.dir, 0.3); pose(A, { sx: 1.25, sy: 0.85 });
    art.punch(at, { s: 1.0 * c.sz, dir: c.dir });
    await c.hit({ strong: true, at });
    art.blast(c.ground(), { s: r.size * c.sz * (c.mini ? 0.6 : 0.85) });
    if (r.rare === 'chain') c.E.wait(0.35).then(() => art.blast(c.ground().addScaledVector(c.dir, 1.2), { s: 0.55 }));
    if (last) c.status();
    await wait(0.25); pose(A, { sx: 1, sy: 1 });
  },
  /** QUÉT ĐUÔI: xoay người quét vòng cung; giữa nhát quét KHỰNG (vệt quét đứng hình) rồi quét nốt */
  async sweep(c, at, { last }) {
    const { A, r, art } = c, n = c.mini ? 1 : r.sweeps;
    for (let i = 0; i < n; i++) {
      const sg = (i % 2 ? -1 : 1) * r.dirn, ctr = A.worldCenter(V()), y0 = r.arc === 'low' ? 0.35 : r.arc === 'high' ? 1.25 : 0.3;
      const y1 = r.arc === 'rising' ? 1.6 : y0, rad = Math.max(1.1, A.width * 0.9), D = 0.34 / c.sp;
      const path = (u) => { const an = (-0.75 + u * 1.5) * sg * Math.PI * 0.75; return V(ctr.x, 0, ctr.z).addScaledVector(c.dir, Math.cos(an) * rad).addScaledVector(c.side, Math.sin(an) * rad).setY(y0 + (y1 - y0) * u); };
      const sp = tween(D, (k) => pose(A, { spin: ease.inOut(k) * Math.PI * 2 * sg }));
      art.trail(path, { dur: D, s: 0.95 * c.sz, head: true });
      await wait(D * 0.5);
      await c.hit({ frac: 1 / n, final: i === n - 1 && last, strong: i === n - 1, at });
      await sp; unpose(A);
      if (r.arc === 'low' || i === n - 1) for (let j = 0; j < 4; j++) art.lick(path(j / 3).setY(0), { s: 0.6 });
    }
    if (last) c.status();
  },
};

// ═════════════ 6. LƯỢN XUYÊN QUA (glide) ═════════════
export async function glide(c, P) {
  const { A, r, art, E } = c, dir = c.dir, k = moveKind(A);
  const a0 = A.worldCenter(V()), tc = c.at();
  const H = r.height, sg = r.dirn;
  let path, hitU;
  if (r.pattern === 'loop') {
    const rad = 1.3; hitU = 0.32;
    path = (u) => { if (u < 0.25) return V().lerpVectors(a0, tc.clone().addScaledVector(dir, -rad), ease.inOut(u / 0.25)).setY(a0.y + Math.sin(u / 0.25 * Math.PI) * H * 0.5);
      if (u < 0.8) { const an = ((u - 0.25) / 0.55) * Math.PI * 2 * sg + Math.PI; return V(tc.x, 0, tc.z).addScaledVector(dir, Math.cos(an) * rad).addScaledVector(c.side, Math.sin(an) * rad).setY(tc.y + 0.2 + Math.sin(an * 2) * 0.25); }
      return V().lerpVectors(tc.clone().addScaledVector(dir, -rad), a0, ease.inOut((u - 0.8) / 0.2)).setY(a0.y + Math.sin((u - 0.8) / 0.2 * Math.PI) * H * 0.4); };
  } else if (r.pattern === 'swoop') {
    hitU = 0.45; const far = tc.clone().addScaledVector(dir, 2.2).setY(a0.y + H);
    path = (u) => u < 0.45 ? PATHS.curve(a0, tc, V(0, H * 1.6, 0), 0)(u / 0.45) : PATHS.curve(tc, a0, c.side.clone().multiplyScalar(2.6 * sg).add(far.clone().sub(tc).multiplyScalar(0.8)), H * 0.5)((u - 0.45) / 0.55);
  } else {
    hitU = 0.38; const beyond = tc.clone().addScaledVector(dir, 2.0);
    path = (u) => u < 0.5 ? V().lerpVectors(a0, beyond, u / 0.5).add(V(0, Math.sin(u / 0.5 * Math.PI) * H * 0.4, 0)) : PATHS.curve(beyond, a0, c.side.clone().multiplyScalar(2.4 * sg), H)((u - 0.5) / 0.5);
  }
  const dur = Math.max(P.dur || 1.2, c.TM.travel * 2) / c.sp, dodge = c.dodge(dur * hitU);
  // gồng: chiêu bọc kín người, co người lấy đà
  if (!c.mini) { await c.gather(() => A.worldCenter(V()), { s: 0.7, k: 0.7 }); pose(A, { sx: 1.15, sy: 0.85 }); }
  const off = ghostTrail(A, { every: 0.05, life: 0.25, op: 0.25, color: '#ff9a40' });
  A._moveLock = true;
  let hit = false;
  c.brakeAt(dur * hitU);
  const tr = art.trail((u) => path(u), { dur, s: 0.85 * c.sz, head: false });
  if (r.rare === 'double') E.wait(dur * 0.18).then(() => art.trail((u) => path(u).add(V(0, 0.35, 0)), { dur: dur * 0.85, s: 0.6, head: false }));
  await tween(dur, (u) => {
    const w = path(u), y = w.y - A.height * 0.5;
    placeAt(A, w); A.body.position.y = Math.max(0, y);
    const v = path(Math.min(1, u + 0.02)).sub(w);
    A.sprite.material.rotation = THREE.MathUtils.clamp(-v.y * 6, -0.5, 0.5) * (k === 'round' ? 0 : 1);
    pose(A, { sx: 1.12, sy: 0.9 });
    if (!hit && u >= hitU) { hit = true; const p = c.at(); c.hit({ at: p }).then(() => { art.boom(p, { s: 0.65 * c.sz, kind: 'round' }); c.status(); }); }
  });
  await tr; off(); A.body.position.set(0, 0, 0); A.sprite.material.rotation = 0; unpose(A); A._moveLock = false;
  if (dodge) await dodge;
  await c.after();
}

// ═════════════ 7. PHUN TIA (beam) ═════════════
export async function beam(c, P) {
  const { r, art, E } = c, dur = Math.max(r.dur, c.TM.travel * 1.4) / c.sp;
  const dodge = c.dodge(0.5);
  await castEntry(c, c.mini ? 'stand' : r.entry, async () => {
    const a = c.from().addScaledVector(c.dir, 0.15);
    const aim = c.at(); if (r.miss) aim.addScaledVector(c.dir, 1.6).addScaledVector(c.side, 0.7);
    const tgt = aim.clone();
    let tick = 0; c.sfx && c.sfx.stream(dur);
    // luồng phun liên tục: các nhịp trúng KHÔNG khựng (khựng làm giật luồng), chỉ nhịp cuối khựng to
    const move = E.tween(dur, (u, dt) => {
      if (r.aim === 'sweep') tgt.copy(aim).addScaledVector(c.side, Math.sin(u * Math.PI * 2) * 0.9);
      else if (r.aim === 'rise') tgt.copy(aim).add(V(0, -0.6 + u * 1.2, 0));
      tick += dt; if (tick > 0.26 && u < 0.85) { tick = 0; c.hit({ frac: 0.2, final: false, stop: false }); }
    });
    const end = E.wait(dur * 0.82).then(() => c.hit({ frac: 0.2, strong: true, at: aim.clone() }));
    if (r.aim === 'pulse') { for (let i = 0; i < 3; i++) { await art.jet(a, tgt, { dur: dur / 3 * 0.8, s: c.sz, spread: r.spread }); await wait(dur / 3 * 0.2); } }
    else await art.jet(a, tgt, { dur, s: c.sz, spread: r.spread });
    await move; await end;
    art.boom(aim, { s: 0.9 * c.sz, kind: 'round', dir: c.dir });
    c.status();
    const g = c.ground();
    art.ground(g, { r: 0.9, n: 4, dur: 1.3, s: 0.6 });
    if (r.rare === 'ring') for (let i = 0; i < 10; i++) { const an = (i / 10) * Math.PI * 2; art.lick(V(g.x + Math.cos(an) * 1.2, 0, g.z + Math.sin(an) * 0.9), { s: 0.9 }); }
    art.smoke(c.at().add(V(0, 1.4, 0)), { n: 3, s: 1.1 });
  }, { s: 0.9 });
  if (dodge) await dodge;
  await c.after();
}

// ═════════════ 8. TƯỜNG LĂN TRÊN ĐẤT (wallroll) ═════════════
export async function wallroll(c, P) {
  const { A, T, r, art, E } = c, s = r.height * c.sz, W = r.width * (c.mini ? 0.75 : 1), dur = Math.max(P.dur || 1.0, c.TM.travel * 1.5) / (r.speed * c.sp);
  const dodge = c.dodge(dur * 0.85);
  await castEntry(c, c.mini ? 'stand' : 'stomp', async () => {
    const a = c.ground(A).addScaledVector(c.dir, 0.8), b = c.ground(T).addScaledVector(c.dir, r.miss ? 1.8 : 0.1);
    const walls = r.pattern === 'twin' ? [-1, 1] : [0];
    let hit = null;
    c.brakeAt(dur * 0.85);
    await Promise.all(walls.map((w) => E.tween(dur, (u) => {
      let p, d;
      if (w) {
        const st = a.clone().addScaledVector(c.side, w * 1.6);
        p = PATHS.curve(st, b, c.side.clone().multiplyScalar(w * 0.8), 0)(u); d = PATHS.curve(st, b, c.side.clone().multiplyScalar(w * 0.8), 0)(Math.min(1, u + 0.02)).sub(p).setY(0).normalize();
      } else if (r.pattern === 'arc') { p = PATHS.curve(a, b, c.side.clone().multiplyScalar(r.dirn * 1.4), 0)(u); d = PATHS.curve(a, b, c.side.clone().multiplyScalar(r.dirn * 1.4), 0)(Math.min(1, u + 0.02)).sub(p).setY(0).normalize(); }
      else { p = V().lerpVectors(a, b, u); d = c.dir.clone(); }
      // tường mọc DẦN từ đất (u nhỏ) rồi cao vút lúc tới nơi
      const sd = sideOf(d), grow = Math.min(1, 0.25 + u * 2) * (u > 0.9 ? (1 - u) / 0.1 * 0.6 + 0.4 : 1);
      const N = Math.max(3, Math.round(W * 2.2 * (w ? 0.6 : 1)));
      for (let i = 0; i < N; i++) if (Math.random() < 0.55) art.lick(p.clone().addScaledVector(sd, ((i / (N - 1)) - 0.5) * W * (w ? 0.6 : 1)), { s: s * grow * R(0.75, 1.1) });
      if (Math.random() < 0.35) art.glowGround(p, { s: 0.5, life: 0.5 });
      if (!hit && u > 0.85) hit = c.hit({ strong: true, at: c.at() });
    })));
    await hit;
    art.boom(c.at(), { s: 0.85 * c.sz, kind: 'round' });
    c.status();
    art.crack(b, { s: 0.8, dur: 1.4 });
    if (r.rare === 'tall') { E.every(0.02, 0.5, () => art.flame(b.clone().add(V(R(-0.5, 0.5), 0.2, R(-0.4, 0.4))), { vel: V(0, R(5, 8), 0), s: 1.1, life: 0.6, drag: 0.5 })); shake(0.2, 0.3); }
  }, { s: 0.9 });
  if (dodge) await dodge;
  await c.after();
}

// ═════════════ 9. SAO CHỔI (comet) — tự biến thành sao chổi lao xuống ═════════════
export async function comet(c, P) {
  const { A, r, art, E } = c, k = moveKind(A);
  const dur = c.travel(P.dur || 0.5);
  const dodge = c.dodge(1.0 + dur);
  // 1) GỒNG: chiêu bọc kín người, đất dưới chân rực, nén người thấp
  if (!c.mini) {
    const g = c.gather(() => A.worldCenter(V()), { s: 1.0, pose: false });
    await tween(c.TM.charge / c.sp, (q) => pose(A, { sx: 1 + 0.25 * q + Math.sin(q * 50) * 0.03 * q, sy: 1 - 0.28 * q }));
    await g;
  }
  dust(feet(A), 10);
  const g0 = A.worldCenter(V());
  const sky = g0.clone().addScaledVector(c.dir, r.angle === 'shallow' ? -3 : -0.8).addScaledVector(c.side, r.angle === 'spiral' ? 1.5 : 0.4).setY(8);
  A._moveLock = true;
  await tween(0.32 / c.sp, (q) => { placeAt(A, V().lerpVectors(g0, sky, ease.in(q))); pose(A, { sx: 0.8, sy: 1.25 }); });
  A.sprite.visible = false; A.shadow.visible = false;
  // bóng đỏ dưới chân mục tiêu báo trước chỗ rơi
  if (!c.mini) art.glowGround(c.ground(), { s: 1.6, life: 0.5 + dur });
  if (r.rare === 'split') { for (let i = 0; i < 2; i++) { const p0 = sky.clone().addScaledVector(c.side, (i ? 1 : -1) * 1.8), t1 = c.ground().addScaledVector(c.side, (i ? 1 : -1) * 0.9).setY(0.3);
    art.ball((u) => V().lerpVectors(p0, t1, ease.in(u)), { s: 0.6, dur: 0.45, tail: 4 }).then(() => art.boom(t1, { s: 0.6, kind: 'small' })); } await wait(0.3); }
  else await wait(0.3 / c.sp);
  // 2) lao xuống theo góc r.angle, thân bọc lửa + đuôi dài; sát đất chậm lại
  const land = c.at(); if (r.miss) land.addScaledVector(c.dir, 1.4);
  const path = r.angle === 'spiral'
    ? (u) => { const p = V().lerpVectors(sky, land, ease.in(u)), an = u * Math.PI * 3, rad = (1 - u) * 1.4; return p.addScaledVector(c.side, Math.cos(an) * rad).addScaledVector(c.dir, Math.sin(an) * rad * 0.6); }
    : (u) => V().lerpVectors(sky, land, ease.in(u));
  A.sprite.visible = true; A.shadow.visible = true;
  const off = ghostTrail(A, { every: 0.03, life: 0.3, op: 0.5, color: '#ffb050' });
  const head = art.head(() => A.worldCenter(V()), dur, { s: 1.3 * c.sz });
  art.trail((u) => path(u).add(V(0, 0.2, 0)), { dur, s: r.tail * c.sz, head: false });
  c.brakeAt(dur);
  await tween(dur, (q) => { const w = path(q); placeAt(A, w); A.body.position.y = Math.max(0, w.y - A.height * 0.5); pose(A, { sx: 0.8, sy: 1.25 }); A.sprite.material.rotation = k === 'round' ? q * 8 : 0; });
  off(); await head;
  // 3) CHẠM: khựng → nổ cuộn + nứt đất + đốm cháy; mục tiêu bị hất tung
  pose(A, { sx: 1.4, sy: 0.65 }); A.sprite.material.rotation = 0;
  await c.hit({ strong: true, at: land });
  const g = c.ground();
  if (r.impact === 'ring') { for (let i = 0; i < 12; i++) { const an = (i / 12) * Math.PI * 2; E.wait(i * 0.02).then(() => art.lick(V(g.x + Math.cos(an) * 1.4, 0, g.z + Math.sin(an) * 1.1), { s: 1.1 })); } art.boom(land, { s: 1.2, kind: 'round' }); }
  else art.blast(g, { s: 1.1 * c.sz });
  art.crack(g, { s: 1.0 * c.sz, dur: 2.0 });
  art.ground(g, { r: 1.6, n: 7, dur: 2.0, s: 0.6 });
  shake(0.4, 0.35);
  c.status();
  await wait(0.35);
  await home(A, 0.45, 0.9); A._moveLock = false;
  if (dodge) await dodge;
  await c.after(0.6);
}

// ═════════════ 10. LỐC XOÁY (vortex) ═════════════
export async function vortex(c, P) {
  const { T, r, art, E } = c, H = r.H * (c.mini ? 0.7 : 1) * c.sz, arms = r.arms, sg = r.dirn;
  const dodge = c.dodge(0.8);
  await castEntry(c, c.mini ? 'stand' : 'spin', async () => {
    const g = c.ground(T); if (r.miss) g.addScaledVector(c.dir, 1.6);
    const pos = g.clone();
    const start = c.ground(c.A).addScaledVector(c.dir, 1.0);
    // đất bén lửa quanh chân (báo trước chỗ cột lốc dựng lên)
    art.ground(g, { r: 1.8, n: c.mini ? 5 : 10, dur: 2.2, s: 0.5 });
    art.glowGround(g, { s: 1.6, life: 2.4 });
    if (r.origin !== 'travel') await wait(0.4);
    const radius = (h, grow) => (0.95 + 0.85 * h / H - 0.3 * Math.exp(-((h / H - 0.25) ** 2) / 0.012)) * (0.75 + 0.25 * grow);
    let tick = 0, acc = 0;
    const dur = (c.mini ? 1.0 : 1.5) / c.sp; c.sfx && c.sfx.stream(dur);
    await E.tween(dur, (u, dt) => {
      const grow = Math.min(1, u * 1.8), Hn = H * (0.25 + 0.75 * grow);
      if (r.origin === 'travel') pos.lerpVectors(start, g, Math.min(1, u * 1.8));
      acc += dt;
      const step = 0.01 / Math.max(0.45, E.k);
      while (acc > step) {
        acc -= step;
        const arm = (Math.random() * arms) | 0, a0 = arm * Math.PI * 2 / arms + E.time * 4.2 * sg + R(-0.35, 0.35), deepL = Math.random() < 0.5;
        art.flame(V(pos.x, 0.2, pos.z), { deep: deepL, s: 1, life: R(0.55, 0.8),
          fn: (p, dt2, q) => { const h = q * Hn, a = a0 + q * 5.5 * sg, rr = radius(h, grow); p.pos.set(pos.x + Math.cos(a) * rr, h + 0.2, pos.z + Math.sin(a) * rr); p.vel.set(0, 0, 0); } });
        if (Math.random() < 0.3) art.flame(V(pos.x + R(-0.15, 0.15), R(0, 0.3) * Hn + 0.3, pos.z + R(-0.15, 0.15)), { vel: V(0, R(2.5, 4), 0), s: 1.1, life: R(0.5, 0.7), drag: 0.3, core: true });
      }
      if (Math.random() < 0.5) { const a0 = R(0, 6.28), h0 = R(0.2, 0.9) * Hn, r0 = radius(h0, grow) + R(0.2, 0.6), sd = R(0, 9);
        art.spark(V(pos.x + Math.cos(a0) * r0, h0, pos.z + Math.sin(a0) * r0), { life: R(0.8, 1.3), fn: (p, dt2, q) => { const a = a0 + q * 7 * sg + sd, rr = r0 + q * 1.6; p.vel.set((pos.x + Math.cos(a) * rr - p.pos.x) / Math.max(dt2, 1e-3), 1.2, (pos.z + Math.sin(a) * rr - p.pos.z) / Math.max(dt2, 1e-3)); } }); }
      if (Math.random() < 0.15 && grow > 0.6) art.smoke(V(pos.x, Hn + 0.4, pos.z), { n: 1, s: 1.3 });
      art.light(V(pos.x, 1.6, pos.z), 10 + Math.sin(E.time * 13) * 2.5, 0.05);
      if (!r.miss && !c.mini) T.body.position.y = Math.min(0.9, u * 1.4) * (u < 0.9 ? 1 : (1 - u) * 10) * 0.6 + Math.sin(E.time * 14) * 0.04;
      tick += dt; if (tick > 0.3 && u > 0.2) { tick = 0; c.hit({ frac: 0.15, final: false, stop: false }); }
    });
    T.body.position.y = 0;
    // kết: KHỰNG rồi nổ trên đỉnh (top) hoặc sụp xuống toả vòng lửa (collapse)
    const top = V(pos.x, H * 0.85, pos.z);
    await c.hit({ strong: true, frac: 0.4, at: r.finish === 'collapse' ? V(pos.x, 0.8, pos.z) : top });
    if (r.finish === 'collapse') {
      for (let i = 0; i < 14; i++) { const an = (i / 14) * Math.PI * 2; E.wait(R(0, 0.1)).then(() => art.flame(V(pos.x, 0.3, pos.z), { vel: V(Math.cos(an) * 5, 0.8, Math.sin(an) * 5), s: 1.1, life: 0.6, drag: 2.5 })); }
      art.boom(V(pos.x, 0.6, pos.z), { s: 1.1, kind: 'round' }); art.crack(pos, { s: 1, dur: 1.6 });
    } else {
      art.boom(top, { s: 1.3, kind: 'round' });
      art.embers(top, { n: 14, spread: 1.6, speed: 2.4 });
      E.wait(0.25).then(() => art.drops(pos, { n: 6, r: 1.4, s: 0.7, span: 0.3, H: H * 0.8, burn: 0.6 }));
    }
    c.status();
  }, { s: 0.9 });
  if (dodge) await dodge;
  await c.after();
}

// ═════════════ 11. MEGA đơn (khi không có chiêu dưới — trang thử "không kế thừa"): mặt trời từ trời rơi xuống ═════════════
/** Trong trận, Mega luôn chạy HỢP THỂ (3d-tree-mega.js). Khuôn này chỉ dùng khi không có chiêu dưới nào. */
export async function mega(c, P) {
  const { A, r, art, E } = c;
  const dodge = c.dodge(3.2);
  const g = c.ground(c.T), top = A.worldTop(V());
  const sun = top.clone().add(V(0, 1.6, 0));
  A._moveLock = true;
  const G = c.TM.charge / c.sp;
  const rise = tween(0.6, (k) => { A.body.position.y = 0.7 * ease.out(k); pose(A, { sx: 0.95, sy: 1.1 }); });
  const S0 = r.rare === 'twin' ? 0.7 : 1;
  const suns = r.rare === 'twin' ? [sun.clone().addScaledVector(c.side, -1.2), sun.clone().addScaledVector(c.side, 1.2)] : [sun];
  // GỒNG: mặt trời lớn DẦN (lõi nhỏ → khổng lồ) + lửa khắp nơi hút vào
  suns.forEach((p) => art.charge(() => p, G, { s: S0 * 1.2 }));
  E.every(0.02, G, () => { const p = suns[(Math.random() * suns.length) | 0], d = V(R(-1, 1), R(-0.4, 1), R(-1, 1)).normalize();
    art.flame(p.clone().addScaledVector(d, 3), { vel: d.clone().multiplyScalar(-6), s: 0.7, life: 0.45, drag: 0.2 }); });
  art.glowGround(feet(A), { s: 2, life: G + 0.5 });
  await rise; await wait(Math.max(0, G - 0.6));
  const life = 0.45 + c.TM.travel + 0.3;
  suns.forEach((p) => art.sun(p, { s: S0 * 1.1, dur: life }));
  art.flash(sun, 1.2, 0.25);
  if (r.rare === 'twin') { const m = sun.clone(); await E.tween(0.35, (u) => { suns[0].lerpVectors(suns[0], m, u); suns[1].lerpVectors(suns[1], m, u); }); art.flash(m, 1.4, 0.3); }
  const p0 = suns[0].clone(), high = V(g.x, 6.5, g.z).addScaledVector(c.dir, -0.5), land = V(g.x, 0.9, g.z);
  art.glowGround(g, { s: 2.4, life: 0.45 + c.TM.travel });
  await E.tween(0.45, (u) => { for (const s of suns) s.copy(V().lerpVectors(p0, high, ease.inOut(u))); });
  const fall = c.travel(0.55) * 0.7;
  c.brakeAt(fall);
  await E.tween(fall, (u) => {
    const q = ease.in(u);
    for (const s of suns) {
      s.copy(V().lerpVectors(high, land, q));
      if (r.descent === 'spiral') s.addScaledVector(c.side, Math.cos(u * 9) * (1 - u) * 1.3).addScaledVector(c.dir, Math.sin(u * 9) * (1 - u) * 1.0);
    }
    art.light(suns[0], 18, 0.05);
  });
  await c.hit({ strong: true, at: land });
  art.blast(g, { s: 1.6 });
  art.crack(g, { s: 1.5, dur: 2.6 });
  art.ground(g, { r: 2.6, n: 14, dur: 2.6, s: 0.7 });
  const N = r.pillars;
  for (let i = 0; i < N; i++) { const an = (i / N) * Math.PI * 2, p = V(g.x + Math.cos(an) * 1.9, 0.2, g.z + Math.sin(an) * 1.5);
    E.wait(0.1 + i * 0.05).then(() => E.every(0.03, 0.5, () => art.flame(p.clone().add(V(R(-0.15, 0.15), 0, R(-0.15, 0.15))), { vel: V(0, R(5, 7), 0), s: 0.9, life: 0.5, drag: 0.5 }))); }
  shake(0.55, 0.5);
  c.status(0);
  await tween(0.4, (k) => { A.body.position.y = 0.7 * (1 - ease.inOut(k)); });
  A.body.position.y = 0; unpose(A); A._moveLock = false;
  if (dodge) await dodge;
  await c.after();
}

export const SHAPES = { orb, volley, rain, swarm, melee, glide, beam, wallroll, comet, vortex, mega };
export const SHAPE_VN = { orb: 'Phóng cầu', volley: 'Loạt đạn', rain: 'Mưa từ trời', swarm: 'Bầy đốm', melee: 'Lao vào đánh', glide: 'Lượn xuyên qua',
  beam: 'Phun tia', wallroll: 'Tường lăn', comet: 'Sao chổi', vortex: 'Lốc xoáy', mega: 'Đòn Mega' };
export { castEntry, placeAt, ease, APPROACH_T };
void resetUnit; void windup; void contact; void dirFlat;
