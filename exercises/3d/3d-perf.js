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
  // ultra / xlow chỉ dùng ở thế giới mở (3d-game.html, 5 mức); bản đồ cũ vẫn 3 mức high/mid/low
  ultra: { label: 'S.CT', name: 'Siêu chi tiết', detail: true, wildMax: 30, animR: 46, weather: 1, fx: 1,
    others: { max: 14, r: 34, fx: true, lead: true } },
  high: { label: 'HD', name: 'Cao', detail: true, wildMax: 30, animR: 40, weather: 1, fx: 1,
    others: { max: 12, r: 30, fx: true, lead: true } },
  mid: { label: 'Vừa', name: 'Vừa', detail: false, wildMax: 15, animR: 24, weather: 0.5, fx: 0.7,
    others: { max: 6, r: 20, fx: true, lead: true } },
  low: { label: 'Nhẹ', name: 'Nhẹ', detail: false, wildMax: 8, animR: 14, weather: 0.25, fx: 0.45,
    others: { max: 4, r: 15, fx: false, lead: false } },
  xlow: { label: 'S.Nhẹ', name: 'Siêu nhẹ', detail: false, wildMax: 6, animR: 10, weather: 0.15, fx: 0.3,
    others: { max: 3, r: 12, fx: false, lead: false } },
};
const ORDER = ['high', 'mid', 'low'];

export const Perf = {
  tier: 'high',
  order: ORDER,            // thế giới mở đổi thành 5 mức
  storeKey: 't3d_quality', // thế giới mở dùng khoá riêng (không lẫn với bản đồ cũ)
  suggestOnly: false,      // true: máy chậm thì chỉ GỢI Ý hạ mức (onSuggest), không tự hạ
  onSuggest: null,
  prOf: null,              // (tier) => độ nét tối đa (thế giới mở lấy theo bảng GFX)
  get cfg() { return TIERS[this.tier]; },
  manual: false,
  onChange: null,          // (tier, reason) => {}  — trang bản đồ cập nhật cảnh & nút
  _probe: null, _low: 0, _win: [],

  /** Đọc mức đã lưu (mặc định Cao, máy sẽ tự đo lại nếu học sinh chưa tự chọn) */
  init(defaultTier = 'high') {
    let t = localStorage.getItem(this.storeKey);
    if (this.storeKey === 't3d_quality' && t === 'low' && !localStorage.getItem('t3d_quality_v2')) t = 'mid';   // bản cũ chỉ có HD/Nhẹ
    this.manual = localStorage.getItem(this.storeKey + '_manual') === '1';
    if (!this.order.includes(t)) t = null;
    this.firstRun = !t;
    this.apply(t || defaultTier, 'init');
  },
  apply(t, reason) {
    if (!TIERS[t]) return;
    this.tier = t;
    setQuality(t, this.prOf ? this.prOf(t) : undefined);
    Core.fxK = TIERS[t].fx;
    Core.weatherK = TIERS[t].weather;
    localStorage.setItem(this.storeKey, t);
    if (this.storeKey === 't3d_quality') localStorage.setItem('t3d_quality_v2', '1');
    this.onChange && this.onChange(t, reason);
  },
  /** Nút HD → Vừa → Nhẹ → HD (học sinh tự chọn) */
  cycle() {
    const t = this.order[(this.order.indexOf(this.tier) + 1) % this.order.length];
    this.set(t);
  },
  /** Học sinh tự chọn 1 mức */
  set(t) {
    this.manual = true;
    localStorage.setItem(this.storeKey + '_manual', '1');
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
        const O = this.order;
        const want = O.length > 3
          ? (avg < 20 ? 'xlow' : avg < 30 ? 'low' : avg < 42 ? 'mid' : 'high')
          : (avg < 24 ? 'low' : avg < 40 ? 'mid' : this.tier);
        if (O.indexOf(want) > O.indexOf(this.tier) || (O.length > 3 && this.firstRun && want !== this.tier)) this.apply(want, 'auto');
      }
      return;
    }
    // thế giới mở: chậm kéo dài → chỉ gợi ý hạ mức (mỗi 3 phút tối đa 1 lần)
    if (this.suggestOnly) {
      if (fps < 20) this._low += dt; else this._low = Math.max(0, this._low - dt * 2);
      const O = this.order, i = O.indexOf(this.tier);
      if (this._low > 6 && i < O.length - 1 && (Core.time - (this._sugT ?? -999)) > 180) {
        this._low = 0; this._sugT = Core.time;
        this.onSuggest && this.onSuggest(O[i + 1]);
      }
      return;
    }
    // 2) canh chừng: FPS < 20 suốt 5 giây → hạ 1 mức
    if (this.manual || this.tier === this.order[this.order.length - 1]) return;
    if (fps < 20) this._low += dt; else this._low = Math.max(0, this._low - dt * 2);
    if (this._low > 5) {
      this._low = 0;
      this.apply(this.order[this.order.indexOf(this.tier) + 1], 'drop');
    }
  },
};
