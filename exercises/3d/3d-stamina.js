/**
 * 3d-stamina.js — SỨC ⚡ CỦA POKÉMON (chốt 02/12/2026). Khuyến khích bắt và dùng nhiều Pokémon.
 *
 *  - Mỗi con có thanh sức 10 phút (SECS). Con ĐANG ĐI CÙNG mất 1 giây sức mỗi giây trên bản đồ
 *    (cưỡi / cõng / bay mất như bình thường). Mỗi trận đánh mất thêm 1 phút (BATTLE_COST).
 *  - Con KHÔNG đi cùng (nằm trong Túi) hồi đầy sau 15 phút (REST_SECS). Sang ngày mới: tất cả hồi đầy.
 *  - Quả Cây Thế Giới: mỗi quả đúng +1 phút, hái đủ 5 quả → hồi đầy (3d-world-tree.js gọi feed / fill).
 *  - Hết sức: con đó về bóng nghỉ, người đi một mình (game ẩn Pokémon đi cùng) cho tới khi đổi con khác.
 *  - Trận đánh: con đi cùng hết sức → game TỰ ĐỔI sang con khoẻ nhất trong đội. Cả đội đều mệt → cho con mệt đánh.
 *  Lưu: localStorage t3d_stamina = { d: 'YYYY-MM-DD', m: { uid: { s: giây còn lại, t: lúc cập nhật (ms) } } }
 */
import { natureOf } from './3d-nature.js';
export const SECS = 600, REST_SECS = 900, BATTLE_COST = 60, FRUIT_SECS = 60;
const KEY = 't3d_stamina';
const day = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const load = () => {
  let o = null; try { o = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* */ }
  if (!o || o.d !== day() || !o.m) o = { d: day(), m: {} };
  return o;
};
const keyOf = p => (p && (p.uid || ('id' + p.id))) || '';

export const Stamina = {
  st: load(),
  activeKey: '',
  _save: 0,
  save(force) {
    const now = Date.now();
    if (!force && now - this._save < 5000) return;
    this._save = now;
    try { localStorage.setItem(KEY, JSON.stringify(this.st)); } catch (e) { /* */ }
  },
  /** Sức còn lại (giây) của 1 Pokémon (inventory entry), tính cả phần đã hồi khi nằm trong Túi */
  get(p) {
    if (this.st.d !== day()) this.st = load();
    const k = keyOf(p); if (!k) return SECS;
    const e = this.st.m[k]; if (!e) return SECS;
    if (k === this.activeKey) return e.s;
    const rest = Math.max(0, (Date.now() - (e.t || Date.now())) / 1000) * (SECS / REST_SECS);
    return Math.min(SECS, e.s + rest);
  },
  set(p, s) {
    const k = keyOf(p); if (!k) return;
    this.st.m[k] = { s: Math.max(0, Math.min(SECS, s)), t: Date.now() };
  },
  frac(p) { return this.get(p) / SECS; },
  tired(p) { return this.get(p) <= 0.5; },
  /** Đổi con đi cùng: chốt sức con cũ (bắt đầu hồi), con mới bắt đầu tính */
  setActive(p) {
    const k = keyOf(p);
    if (k === this.activeKey) return;
    if (this.activeKey && this.st.m[this.activeKey]) this.st.m[this.activeKey].t = Date.now();
    const s = p ? this.get(p) : SECS;
    this.activeKey = k;
    if (k) this.st.m[k] = { s, t: Date.now() };
    this.save(true);
  },
  /** Mỗi khung hình: con đi cùng mất sức. Trả về true đúng lúc vừa hết sức */
  drain(p, dt) {
    if (!p || p._borrowed) return false;
    const k = keyOf(p); if (k !== this.activeKey) this.setActive(p);
    const e = this.st.m[k]; if (!e) return false;
    const before = e.s;
    e.s = Math.max(0, e.s - dt * (natureOf(p) === 'loyal' ? 0.8 : 1)); e.t = Date.now();   // 03/12: Trung thành mệt chậm hơn 20%
    this.save();
    return before > 0.5 && e.s <= 0.5;
  },
  /** Trận đánh: mất thêm 1 phút */
  battle(p) { if (!p || p._borrowed) return; this.set(p, this.get(p) - BATTLE_COST); this.save(true); },
  /** Ăn quả: hồi thêm (giây) */
  feed(p, secs = FRUIT_SECS) { if (!p) return; this.set(p, this.get(p) + secs); this.save(true); },
  fill(p) { if (!p) return; this.set(p, SECS); this.save(true); },
  /** Con khoẻ nhất trong đội (khác con đang đi cùng), null nếu cả đội mệt */
  bestOther(team, cur) {
    let best = null, bs = 0.5;
    for (const p of team || []) { if (!p || keyOf(p) === keyOf(cur)) continue; const s = this.get(p); if (s > bs) { bs = s; best = p; } }
    return best;
  },
  /** Chữ hiển thị: "⚡ 7:30" */
  label(p) { const s = Math.ceil(this.get(p)); return `⚡ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; },
};
