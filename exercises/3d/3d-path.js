/**
 * 3d-path.js — Tìm đường cho nhân vật (A* trên lưới, đi vòng qua cây, đá, vách, nước).
 *
 *  findPath(from, to, canGo, opts) → [{x,z}, …] (đã làm mượt) hoặc null.
 *   - Tìm trong vùng bán kính `radius` quanh điểm xuất phát. Đích ở xa hơn → trả đường tới điểm GẦN ĐÍCH NHẤT
 *     tìm được (partial = true); đi hết đoạn đó thì gọi lại để đi tiếp (đi xa bao nhiêu cũng được).
 *   - canGo(x, z) → true nếu đứng được. Có bộ nhớ đệm theo ô nên mỗi lần tìm chỉ gọi vài nghìn lần.
 *  lineClear(a, b, canGo) → đi thẳng từ a tới b được không (thử mỗi 0,5 m).
 *  nearestOk(p, canGo, maxR) → điểm đứng được gần p nhất (bấm vào gốc cây / vách / mép nước).
 */

export function lineClear(a, b, canGo, step = 0.5) {
  const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), n = Math.ceil(d / step);
  for (let i = 1; i <= n; i++) { const t = i / n; if (!canGo(a.x + dx * t, a.z + dz * t)) return false; }
  return true;
}

export function nearestOk(p, canGo, maxR = 12) {
  if (canGo(p.x, p.z)) return { x: p.x, z: p.z };
  for (let r = 0.75; r <= maxR; r += 0.75) {
    const n = Math.max(8, Math.round(r * 6));
    for (let k = 0; k < n; k++) {
      const a = k / n * Math.PI * 2, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
      if (canGo(x, z)) return { x, z };
    }
  }
  return null;
}

/** Hàng đợi ưu tiên nhỏ (heap) */
class Heap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(n) { const a = this.a; a.push(n); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p].f <= n.f) break; a[i] = a[p]; i = p; } a[i] = n; }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) { let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < a.length && a[l].f < (m === i ? last.f : a[m].f)) m = l; if (r < a.length && a[r].f < (m === i ? last.f : a[m].f)) m = r; if (m === i) break; a[i] = a[m]; i = m; } a[i] = last; }
    return top;
  }
}

const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];

export function findPath(from, to, canGo, { step = 1.2, radius = 48, maxNodes = 4000 } = {}) {
  const ox = from.x, oz = from.z;
  const R = Math.ceil(radius / step);
  const cache = new Map();
  const ok = (i, j) => {
    const k = i * 4096 + j;
    let v = cache.get(k);
    if (v === undefined) { v = canGo(ox + i * step, oz + j * step); cache.set(k, v); }
    return v;
  };
  const gi = Math.round((to.x - ox) / step), gj = Math.round((to.z - oz) / step);
  const h = (i, j) => Math.hypot(i - gi, j - gj);
  const start = { i: 0, j: 0, g: 0, hh: h(0, 0), f: h(0, 0), p: null };
  const open = new Heap(), seen = new Map([[0, start]]);
  open.push(start);
  let best = start, n = 0;
  while (open.size && n++ < maxNodes) {
    const c = open.pop();
    if (c.closed) continue;
    c.closed = true;
    if (c.hh < best.hh) best = c;
    if (c.i === gi && c.j === gj) { best = c; break; }
    for (const [di, dj, w] of DIRS) {
      const i = c.i + di, j = c.j + dj;
      if (Math.abs(i) > R || Math.abs(j) > R) continue;
      if (!ok(i, j)) continue;
      if (di && dj && (!ok(c.i + di, c.j) || !ok(c.i, c.j + dj))) continue;   // không lách chéo qua góc
      const k = i * 4096 + j, g = c.g + w;
      const o = seen.get(k);
      if (o && (o.closed || o.g <= g)) continue;
      const hh = h(i, j), nd = { i, j, g, hh, f: g + hh * 1.05, p: c };
      seen.set(k, nd); open.push(nd);
    }
  }
  if (best === start) return null;
  // dựng lại đường (theo ô)
  const cells = [];
  for (let c = best; c; c = c.p) cells.push(c);
  cells.reverse();
  const reached = best.i === gi && best.j === gj;
  // nhìn thẳng giữa 2 ô (dùng bộ nhớ đệm ô, rất nhẹ)
  const los = (a, b) => {
    const di = b.i - a.i, dj = b.j - a.j, n = Math.ceil(Math.max(Math.abs(di), Math.abs(dj)) * 2);
    for (let t = 1; t <= n; t++) {
      const fi = a.i + di * t / n, fj = a.j + dj * t / n;
      if (!ok(Math.round(fi), Math.round(fj)) || !ok(Math.floor(fi + 0.5 - 0.35), Math.floor(fj + 0.5 - 0.35)) || !ok(Math.floor(fi + 0.5 + 0.35), Math.floor(fj + 0.5 + 0.35))) return false;
    }
    return true;
  };
  const out = [];
  let k = 0, a = cells[0];
  while (k < cells.length - 1) {
    let far = k + 1;
    for (let m = Math.min(cells.length - 1, k + 40); m > k + 1; m--) if (los(a, cells[m])) { far = m; break; }
    out.push({ x: ox + cells[far].i * step, z: oz + cells[far].j * step });
    a = cells[far]; k = far;
  }
  if (reached && out.length) out[out.length - 1] = { x: to.x, z: to.z };
  out.partial = !reached;
  return out;
}
