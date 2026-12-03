/**
 * 3d-ui-drawer.js — THANH BÊN ẩn/hiện (nút ☰) của thế giới mở: gom các chức năng ít dùng cho
 * màn hình chơi thoáng. Màn dọc trượt từ dưới lên, màn ngang trượt từ phải sang.
 *
 * Mục: Bài học · Chuyển khu · Bạn bè · Cửa hàng · Cấp độ câu hỏi · Góc camera · Đồ họa (5 mức)
 *      · Âm thanh (game / môi trường / giọng đọc, có to nhỏ) · Thông số máy · Nhân vật · Hướng dẫn.
 * Góc camera và âm thanh còn có nút nhanh ngoài màn hình (dưới bản đồ nhỏ).
 * Phần nào chưa làm (Hướng dẫn) hiện nhãn "Sắp có".
 */
const $ = id => document.getElementById(id);
const X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const SOON = '<span class="dw-soon">Sắp có</span>';

export const Drawer = {
  /** ctx: { zones, onLessons, onZone(cls|'plaza'), onFriends, level:{get,set}, view:{get,set,list}, gfx:{get,set,list}, sound:{get,set}, stats:{get,set}, toast } */
  init(ctx) {
    this.ctx = ctx;
    let p = $('drawer');
    if (!p) {
      p = document.createElement('div');
      p.id = 'drawer'; p.className = 'side-panel map-only'; p.setAttribute('aria-hidden', 'true');
      p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Chức năng');
      document.body.appendChild(p);
    }
    this.el = p;
    $('btn-menu').onclick = () => this.toggle();
  },
  isOpen() { return this.el?.classList.contains('show'); },
  toggle(show) {
    const p = this.el;
    show = show ?? !p.classList.contains('show');
    if (show) {
      document.getElementById('snd-pop')?.classList.remove('show');
      document.querySelectorAll('.side-panel.show, #lesson-panel.show').forEach(o => { if (o !== p) { o.classList.remove('show'); o.setAttribute('aria-hidden', 'true'); } });
      this.render();
    }
    p.classList.toggle('show', show);
    p.setAttribute('aria-hidden', show ? 'false' : 'true');
    $('btn-menu')?.classList.toggle('on', show);
  },
  render() {
    const c = this.ctx;
    const chips = (name, list, cur) => list.map(o => `<button class="dw-chip ${o.v === cur ? 'on' : ''}" data-g="${name}" data-v="${o.v}">${o.label}</button>`).join('');
    this.el.innerHTML = `
      <div class="lp-head"><div><div class="lp-title">Chức năng</div><div class="lp-sub">Các nút ít dùng gom ở đây cho màn hình thoáng</div></div>
        <button class="ibtn" id="dw-close" aria-label="Đóng">${X}</button></div>
      <div class="dw-body">
        <div class="dw-sec"><div class="dw-h">Học</div>
          <button class="dw-row" id="dw-lessons"><span class="ic">📖</span><span><b>Danh sách bài</b><small>Xem bài từng khu, chạm để dịch chuyển</small></span></button>
        </div>
        <div class="dw-sec"><div class="dw-h">Chuyển khu</div>
          <div class="dw-zones">
            <button class="dw-zone" data-z="plaza"><span>🏛️</span><b>Quảng trường</b></button>
            ${c.zones.map(z => `<button class="dw-zone" data-z="${z.cls}" style="--zc:${z.mini}"><span>${z.icon}</span><b>${z.name}</b><small>Lớp ${z.cls}</small></button>`).join('')}
          </div>
        </div>
        <div class="dw-sec"><div class="dw-h">Bạn bè</div>
          <button class="dw-row" id="dw-friends"><span class="ic">👥</span><span><b>Bạn bè & Chat</b><small>Người chơi gần đây, nhắn tin, thách đấu</small></span></button>
          <button class="dw-row" id="dw-rank"><span class="ic">🏆</span><span><b>Huy hiệu & Xếp hạng</b><small>Huy hiệu nhà thi đấu của bạn, bảng xếp hạng cả trường</small></span></button>
          <button class="dw-row" id="dw-dex"><span class="ic">📕</span><span><b>Pokédex</b><small>Các loài đã soi và đã bắt — soi Pokémon bằng nút 🔍 Soi</small></span></button>
          <button class="dw-row" id="dw-medal"><span class="ic">🏅</span><span><b>Huân chương hội quán</b><small>Thắng chủ hội quán lưu động để sưu tập — mỗi khu 20 cái</small></span></button>
          <button class="dw-row" id="dw-skill"><span class="ic">⚔️</span><span><b>Nâng chiêu & đổi điểm</b><small>Dùng KN nâng chiêu riêng của hệ (10 cấp) · đổi DV ↔ KN</small></span></button>
          <button class="dw-row" id="dw-shop"><span class="ic">🛍️</span><span><b>Cửa hàng</b><small>Trang phục cho người huấn luyện — mặc thử trước khi mua</small></span></button>
        </div>
        <div class="dw-sec"><div class="dw-h">Cấp độ câu hỏi</div><div class="dw-chips">${chips('lv', [{ v: 'de', label: 'Dễ' }, { v: 'trung_binh', label: 'Trung bình' }, { v: 'kho', label: 'Khó' }], c.level.get())}</div></div>
        <div class="dw-sec"><div class="dw-h">Góc camera</div><div class="dw-chips">${chips('view', c.view.list, c.view.get())}</div></div>
        <div class="dw-sec"><div class="dw-h">Đồ họa</div><div class="dw-chips">${chips('gfx', c.gfx.list, c.gfx.get())}</div>
          <div class="dw-note">Máy chậm, nóng hay giật thì chọn mức nhẹ hơn. Máy khỏe thì chọn chi tiết hơn cho đẹp.</div></div>
        <div class="dw-sec"><div class="dw-h">Âm thanh</div><div id="dw-sound"></div></div>
        <div class="dw-sec"><div class="dw-h">Khác</div>
          <button class="dw-row" id="dw-stats"><span class="ic">📊</span><span><b>Thông số máy</b><small>${c.stats.get() ? 'Đang hiện — chạm để ẩn' : 'Hiện số khung hình (FPS)'}</small></span></button>
          <button class="dw-row" id="dw-look"><span class="ic">🧑</span><span><b>Nhân vật</b><small>Chọn bạn nam/nữ, màu da, màu tóc, kiểu tóc</small></span></button>
          <button class="dw-row" disabled><span class="ic">❓</span><span><b>Hướng dẫn</b><small>Chỉ từng bước cách chơi</small></span>${SOON}</button>
        </div>
      </div>`;
    // âm thanh: 3 nhóm bật/tắt + to nhỏ (3d-ui-sound.js)
    const snd = $('dw-sound');
    if (snd && c.soundUI) { const draw = () => { snd.innerHTML = c.soundUI.html(); c.soundUI.bind(snd, draw); }; draw(); }
    $('dw-close').onclick = () => this.toggle(false);
    $('dw-lessons').onclick = () => { this.toggle(false); c.onLessons(); };
    $('dw-friends').onclick = () => { this.toggle(false); c.onFriends(); };
    $('dw-rank').onclick = () => { this.toggle(false); c.onRank && c.onRank(); };
    $('dw-shop').onclick = () => { this.toggle(false); c.onShop && c.onShop(); };
    $('dw-skill').onclick = () => { this.toggle(false); c.onSkill && c.onSkill(); };
    $('dw-dex').onclick = () => { this.toggle(false); c.onDex && c.onDex(); };
    $('dw-medal').onclick = () => { this.toggle(false); c.onMedals && c.onMedals(); };
    $('dw-look').onclick = () => { this.toggle(false); c.onLook && c.onLook(); };
    $('dw-stats').onclick = () => { c.stats.set(!c.stats.get()); this.render(); };
    this.el.querySelectorAll('.dw-zone').forEach(b => b.onclick = () => { this.toggle(false); c.onZone(b.dataset.z); });
    this.el.querySelectorAll('.dw-chip').forEach(b => b.onclick = () => {
      const g = b.dataset.g, v = b.dataset.v;
      if (g === 'lv') c.level.set(v);
      else if (g === 'view') c.view.set(v);
      else if (g === 'gfx') c.gfx.set(v);
      else if (g === 'snd') c.sound.set(v === '1');
      else if (g === 'amb') c.ambient.set(v === '1');
      this.render();
    });
  },
};
