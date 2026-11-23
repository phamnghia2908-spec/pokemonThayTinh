/**
 * 3d-perf.js — Tự giảm tải theo sức máy: 3 mức Cao / Vừa / Nhẹ.
 *
 *  - Lần đầu vào: đo FPS trong khoảng giây 3–10 rồi tự chọn mức (máy yếu → Vừa hoặc Nhẹ).
 *  - Đang chơi mà FPS tụt dưới 20 suốt 5 giây → tự hạ 1 mức + hiện thông báo nhỏ.
 *  - Học sinh bấm nút HD/Vừa/Nhẹ để tự chọn → từ đó game không tự đổi nữa.
 *  - Mỗi mức quy định: độ nét, trang trí nhỏ, số Pokémon hoang dã hiện cùng lúc, bán kính ảnh động,
 *    lượng hạt thời tiết / hiệu ứng chiêu, và (phần online) số người chơi khác được vẽ.
 */
import { Core, setQuality } from './3d-core.js';

export const TIERS = {
  high: { label: 'HD', name: 'Cao', detail: true, wildMax: 30, animR: 40, weather: 1, fx: 1,
    others: { max: 12, r: 30, fx: true, lead: true } },
  mid: { label: 'Vừa', name: 'Vừa', detail: false, wildMax: 15, animR: 24, weather: 0.5, fx: 0.7,
    others: { max: 6, r: 20, fx: true, lead: true } },
  low: { label: 'Nhẹ', name: 'Nhẹ', detail: false, wildMax: 8, animR: 14, weather: 0.25, fx: 0.45,
    others: { max: 4, r: 15, fx: false, lead: false } },
};
const ORDER = ['high', 'mid', 'low'];

export const Perf = {
  tier: 'high',
  get cfg() { return TIERS[this.tier]; },
  manual: false,
  onChange: null,          // (tier, reason) => {}  — trang bản đồ cập nhật cảnh & nút
  _probe: null, _low: 0, _win: [],

  /** Đọc mức đã lưu (mặc định Cao, máy sẽ tự đo lại nếu học sinh chưa tự chọn) */
  init() {
    let t = localStorage.getItem('t3d_quality');
    if (t === 'low' && !localStorage.getItem('t3d_quality_v2')) t = 'mid';   // bản cũ chỉ có HD/Nhẹ
    this.manual = localStorage.getItem('t3d_quality_manual') === '1';
    this.apply(TIERS[t] ? t : 'high', 'init');
  },
  apply(t, reason) {
    if (!TIERS[t]) return;
    this.tier = t;
    setQuality(t);
    Core.fxK = TIERS[t].fx;
    Core.weatherK = TIERS[t].weather;
    localStorage.setItem('t3d_quality', t);
    localStorage.setItem('t3d_quality_v2', '1');
    this.onChange && this.onChange(t, reason);
  },
  /** Nút HD → Vừa → Nhẹ → HD (học sinh tự chọn) */
  cycle() {
    const t = ORDER[(ORDER.indexOf(this.tier) + 1) % ORDER.length];
    this.manual = true;
    localStorage.setItem('t3d_quality_manual', '1');
    this.apply(t, 'manual');
  },
  /** Bắt đầu đo sau khi bản đồ tải xong */
  startProbe() {
    if (this.manual) return;
    this._probe = { t: 0, n: 0, acc: 0 };
  },
  /** Gọi mỗi khung hình. busy = đang tải/chuyển cảnh (bỏ qua để không đo sai) */
  sample(dt, busy) {
    if (busy || dt <= 0 || dt > 0.5) return;
    const fps = 1 / dt;
    // 1) đo ban đầu: giây 3 → 10
    const P = this._probe;
    if (P) {
      P.t += dt;
      if (P.t > 3) { P.n++; P.acc += fps; }
      if (P.t > 10) {
        const avg = P.acc / Math.max(1, P.n);
        this._probe = null;
        const want = avg < 24 ? 'low' : avg < 40 ? 'mid' : this.tier;
        if (ORDER.indexOf(want) > ORDER.indexOf(this.tier)) this.apply(want, 'auto');
      }
      return;
    }
    // 2) canh chừng: FPS < 20 suốt 5 giây → hạ 1 mức
    if (this.manual || this.tier === 'low') return;
    if (fps < 20) this._low += dt; else this._low = Math.max(0, this._low - dt * 2);
    if (this._low > 5) {
      this._low = 0;
      this.apply(ORDER[ORDER.indexOf(this.tier) + 1], 'drop');
    }
  },
};
