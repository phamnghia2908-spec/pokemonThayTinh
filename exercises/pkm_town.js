/**
 * ============================================================
 * PKM TOWN — logic của pkm.html (giao diện nằm hết trong pkm_town.css)
 * ============================================================
 * - 11/12: BỎ nhân vật đi lại (NO_HERO = true): chỉ bấm thẳng vào toà nhà để mở. Muốn bật lại thì đặt NO_HERO = false.
 * - Nhân vật của mình = Pokémon trong kho (cùng khóa 'pkm_world_avatar' với Đấu Online).
 * - Đi bằng phím mũi tên/WASD hoặc chạm vào mặt đất.
 * - Chạm trực tiếp vào tòa nhà, HOẶC đi Pokémon tới cửa tòa nhà -> mở.
 * - Có 3 khu vực: 'town' (thị trấn), 'farm' (khu vườn), 'center' (Trung tâm Pokémon).
 *   Đi vào cổng thì màn hình mờ đi rồi chuyển sang khu khác.
 * - Mọi phần tử bấm được trong HTML có thuộc tính:
 *     data-act="tên-hành-động"   (xem bảng ACT bên dưới)
 *     data-solid                 (chặn không cho Pokémon đi xuyên qua)
 *     data-pad="front|inside"    (vùng "bước vào là mở": front = trước cửa, inside = ngay trong ô)
 * - Toạ độ trong file này tính theo đơn vị cqw (1 = 1% chiều rộng khung cảnh).
 * ============================================================
 */
(() => {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const stage = $('#stage'), view = $('#view'), me = $('#me'), meImg = me.querySelector('img'), nm = me.querySelector('.nm');
  const fadeEl = $('#fade'), ava = $('#ava'), avaImg = $('#ava-img');
  const spriteUrl = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const NO_HERO = true;   // 11/12: không cần con nhân vật di chuyển nữa
  if (NO_HERO) me.style.display = 'none';

  /* ===================== HỒ SƠ (EXP, danh vọng, tên) ===================== */
  function refreshProfile() {
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
    set('display-name', localStorage.getItem('trainerName') || 'Trainer');
    set('display-class', 'Lớp ' + (localStorage.getItem('trainerClass') || '0'));
    set('display-exp', localStorage.getItem('pkm_global_exp') || '0');
    set('display-dv', localStorage.getItem('pkm_global_dv') || '0');
    nm.textContent = localStorage.getItem('trainerName') || 'Bạn';
  }
  window.addEventListener('pageshow', refreshProfile);
  refreshProfile();

  /* ===================== POKÉMON ĐẠI DIỆN ===================== */
  let pkmId = 0;
  const inventory = () => { try { return JSON.parse(localStorage.getItem('pkm_inventory')) || []; } catch (e) { return []; } };
  function setAvatar(id) {
    pkmId = id || 0;
    me.classList.toggle('noimg', !pkmId);
    ava.classList.toggle('empty', !pkmId);
    avaImg.style.display = pkmId ? '' : 'none';
    if (pkmId) { meImg.src = spriteUrl(pkmId); avaImg.src = spriteUrl(pkmId); }
  }
  meImg.onerror = () => me.classList.add('noimg');
  meImg.onload = () => me.classList.remove('noimg');
  (function initAvatar() {
    const inv = inventory(), saved = Number(localStorage.getItem('pkm_world_avatar'));
    setAvatar(saved && inv.some(p => p.id === saved) ? saved : (inv[0] ? inv[0].id : 0));
  })();
  ava.addEventListener('click', () => {
    const inv = inventory();
    if (!inv.length) return toast('Bạn chưa có Pokémon nào — hãy ấp trứng trước nhé!');
    const i = inv.findIndex(p => p.id === pkmId);
    const nxt = inv[(i + 1) % inv.length];
    localStorage.setItem('pkm_world_avatar', nxt.id);
    setAvatar(nxt.id);
  });

  function toast(msg) {
    const t = $('#toast'); if (!t) return;
    t.innerText = msg; t.style.display = 'block';
    clearTimeout(toast._t); toast._t = setTimeout(() => t.style.display = 'none', 2200);
  }

  /* ===================== HỘP THOẠI ===================== */
  const dlg = { ov: $('#dlg-overlay'), icon: $('#dlg-portrait'), name: $('#dlg-name'), qen: $('#dlg-question-en'), qvn: $('#dlg-question-vn'), ch: $('#dlg-choices') };
  const isDlg = () => dlg.ov.classList.contains('open') || !!document.querySelector('#pick-overlay.open') || !!(window.PkmGarden && window.PkmGarden.busy);
  function speak(text) {
    try { if (!window.speechSynthesis) return; window.speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = 0.95; window.speechSynthesis.speak(u); } catch (e) { }
  }
  function closeDlg() { dlg.ov.classList.remove('open'); if (window.speechSynthesis) window.speechSynthesis.cancel(); }
  function openDlg({ icon, name, en, vn, choices }) {
    dlg.icon.textContent = icon; dlg.name.textContent = name; dlg.qen.textContent = en; dlg.qvn.textContent = vn;
    dlg.ch.innerHTML = '';
    choices.forEach(c => {
      const el = document.createElement(c.href ? 'a' : 'div');
      if (c.href) el.href = c.href;
      el.className = 'dlg-choice-btn ' + (c.cls || '');
      el.innerHTML = `<span class="dlg-choice-en">${c.en}</span><span class="dlg-choice-vn">${c.vn}</span>`;
      if (c.fn) el.addEventListener('click', c.fn);
      dlg.ch.appendChild(el);
    });
    dlg.ov.classList.add('open'); speak(en);
  }
  $('#dlg-close').addEventListener('click', closeDlg);
  dlg.ov.addEventListener('click', e => { if (e.target === dlg.ov) closeDlg(); });
  const stay = (vn) => ({ en: 'No, stay here', vn, fn: closeDlg, cls: 'danger' });

  // 4 quầy trong Trung tâm Pokémon (nội dung giữ nguyên như bản cũ)
  const STATIONS = {
    'list-team': { icon: '🗂️', name: 'Quản lý Pokémon', en: 'Do you want to view your Pokémon List, or arrange your Team?', vn: 'Bạn muốn xem Danh sách Pokémon, hay sắp xếp Đội hình?',
      choices: [{ en: 'A. View Pokémon List', vn: 'Xem danh sách Pokémon', href: 'pkm_list.html' }, { en: 'B. Arrange Team', vn: 'Sắp xếp đội hình', href: 'pkm_team.html' }] },
    // 03/12: bỏ Ấp trứng ở 2D — Pokémon mới có từ thu phục (3D), trứng trong rương vùng đặc thù, quà cốt truyện, gói tân thủ
    'egg-upgrade': { icon: '⬆️', name: 'Nâng cấp Pokémon', en: 'Do you want to upgrade your Pokémon?', vn: 'Bạn muốn nâng cấp Pokémon?',
      choices: [{ en: 'A. Upgrade Pokémon', vn: 'Nâng cấp Pokémon', href: 'pkm_upgrade.html' }] },
    'item-store': { icon: '🛒', name: 'Cửa hàng', en: 'Do you want to equip Items, or visit the Store?', vn: 'Bạn muốn trang bị Đồ, hay vào Cửa hàng?',
      choices: [{ en: 'A. Equip Items', vn: 'Trang bị đồ', href: 'pkm_items.html' }, { en: 'B. Visit Store', vn: 'Vào cửa hàng', href: 'pkm_store.html' }] },
    'instruct-ranking': { icon: '🏆', name: 'Bảng xếp hạng', en: 'Do you want to read the Instructions, or see the Ranking?', vn: 'Bạn muốn xem Hướng dẫn, hay xem Bảng xếp hạng?',
      choices: [{ en: 'A. Read Instructions', vn: 'Xem hướng dẫn chơi', href: 'pkm_instruct.html' }, { en: 'B. See Ranking', vn: 'Xem bảng xếp hạng', href: 'pkm_ranking.html' }] },
  };
  const dlgStation = id => openDlg(STATIONS[id]);

  // Bản đồ thế giới: hỏi mỗi lần — bản 3D mới hay bản 2D cũ
  const dlgMap = () => openDlg({ icon: '🗺️', name: 'Bản đồ thế giới', en: 'Choose your World Map: 3D or 2D?', vn: 'Chọn bản đồ: 3D hay 2D?',
    choices: [{ en: 'A. 3D World Map', vn: 'Bản đồ 3D — đi lại, bắt Pokémon, gặp bạn bè', href: '3d/3d-game.html', cls: 'confirm' },
      { en: 'B. Classic 2D Map', vn: 'Bản đồ 2D như cũ — nhẹ, hợp máy yếu', href: 'pkm_map.html' }] });
  const dlgDoor = () => openDlg({ icon: '🚪', name: 'Cổng Ra', en: 'Do you want to see your results, or exit the game?', vn: 'Bạn muốn xem kết quả, hay thoát trò chơi?',
    choices: [{ en: 'A. See Results', vn: 'Xem kết quả', href: 'pkm_results.html', cls: 'confirm' },
      { en: 'B. Exit Game', vn: 'Thoát trò chơi', cls: 'danger', fn: () => { closeDlg(); if (window.__pkmGoExit) window.__pkmGoExit(); else location.href = '../index.html'; } }] });
  const dlgKey = () => openDlg({ icon: '🔑', name: 'Phụ huynh', en: 'Do you want to see your studying results, or get support?', vn: 'Bạn muốn xem kết quả học tập, hay cần hỗ trợ?',
    choices: [{ en: 'A. See studying results', vn: 'Xem kết quả học tập', href: 'parents.html', cls: 'confirm' }, { en: 'B. Get Support', vn: 'Hỗ trợ học sinh', href: 'hotrohocsinh.html' }] });
  /* ===================== BẢNG HÀNH ĐỘNG ===================== */
  const ACT = {
    map: dlgMap,
    parent: dlgKey,
    exit: dlgDoor,
    test: () => { location.href = 'test-student.html?from=hall'; },
    battle: () => { location.href = 'pkm_battle_online.html'; },
    study: () => { if (window.pkmRandomPlay) window.pkmRandomPlay(); else toast('Chưa tải được phần Học bài, thử lại nhé.'); },
    farm: () => go('farm'),
    center: () => go('center'),
    back: () => go('town'),
    'slot-plant': () => window.PkmGarden && window.PkmGarden.tap('plant'),
    'slot-animal': () => window.PkmGarden && window.PkmGarden.tap('animal'),
    'slot-fish': () => window.PkmGarden && window.PkmGarden.tap('fish'),
  };
  function trigger(act) {
    if (busy || isDlg()) return;
    if (ACT[act]) ACT[act]();
    else if (act.startsWith('st-')) dlgStation(act.slice(3));
  }

  /* ===================== ĐO ĐẠC KHU VỰC HIỆN TẠI ===================== */
  let scene = 'town', unit = 1, H = 62.5, portrait = false, solids = [], pads = [], busy = false;
  const P = { x: 50, y: 70, dir: 1, moving: false, target: null };
  let inPad = null, grace = 0;

  function measure() {
    const r = stage.getBoundingClientRect();
    unit = r.width / 100; H = r.height / unit; portrait = H > 100;
    solids = []; pads = [];
    $('#scene-' + scene).querySelectorAll('[data-solid],[data-pad]').forEach(el => {
      const b = el.getBoundingClientRect(), L = (b.left - r.left) / unit, T = (b.top - r.top) / unit, R = (b.right - r.left) / unit, B = (b.bottom - r.top) / unit;
      const w = R - L, h = B - T, cx = (L + R) / 2, act = el.dataset.act;
      if (el.hasAttribute('data-solid')) {
        const shrinkTop = el.classList.contains('fountain') ? 0.4 : 0.18;
        solids.push({ l: L + w * 0.03, r: R - w * 0.03, t: T + h * shrinkTop, b: B - 0.6 });
      }
      if (el.dataset.pad === 'inside') pads.push({ act, pl: L + w * 0.1, pr: R - w * 0.1, pt: T + h * 0.35, pb: B });
      else if (el.dataset.pad === 'front') { const hw = Math.max(2.2, w * 0.14); pads.push({ act, pl: cx - hw, pr: cx + hw, pt: B - 0.6, pb: B + 3 }); }
    });
  }
  const rad = () => portrait ? 2.2 : 1.4;
  const blocked = (x, y) => solids.some(s => x > s.l - rad() && x < s.r + rad() && y > s.t && y < s.b + 0.3);
  const bounds = () => ({ x0: 2.5, x1: 97.5, y0: 3, y1: H - 1.2 });

  /* ===================== CHUYỂN KHU VỰC ===================== */
  function frontOf(sel, dy) { // điểm ngay trước 1 phần tử (theo cqw)
    const el = $(sel), r = stage.getBoundingClientRect(); if (!el) return null;
    const b = el.getBoundingClientRect();
    return { x: ((b.left + b.right) / 2 - r.left) / unit, y: (b.bottom - r.top) / unit + dy };
  }
  function place(pt) {
    if (!pt) pt = { x: 50, y: H * 0.8 };
    const B = bounds(); P.x = clamp(pt.x, B.x0, B.x1); P.y = clamp(pt.y, B.y0, B.y1);
    for (let i = 0; i < 40 && blocked(P.x, P.y); i++) P.y += 0.6;   // lỡ rơi vào vật cản thì dịch xuống
    P.target = null;
  }
  function spawn(from, to) {
    if (to === 'town') {
      if (from === 'farm') place(frontOf('#scene-town [data-act="farm"]', 3.5));
      else if (from === 'center') place(frontOf('#scene-town [data-act="center"]', 3.5));
      else place(frontOf('#scene-town .fountain', 2.5));
    } else {
      const g = $('#scene-' + to + ' .gate'), r = stage.getBoundingClientRect(), b = g.getBoundingClientRect();
      const tg = g.querySelector('.tag'), top = Math.min(b.top, tg ? tg.getBoundingClientRect().top : b.top);   // đứng trên biển "Ra thị trấn"
      place({ x: ((b.left + b.right) / 2 - r.left) / unit, y: (top - r.top) / unit - 1.5 });
    }
  }
  function go(name) {
    if (busy || name === scene) return;
    busy = true; const from = scene;
    fadeEl.classList.add('on');
    setTimeout(() => {
      $$('.scene').forEach(s => s.hidden = true);
      $('#scene-' + name).hidden = false;
      scene = name; stage.dataset.scene = name;
      measure(); spawn(from, name);
      inPad = null; grace = performance.now() + 900;
      view.scrollTop = 0; followScroll(true);
      if (window.PkmGarden) { if (name === 'farm') window.PkmGarden.render(); else window.PkmGarden.refreshBadges(); }
      fadeEl.classList.remove('on');
      setTimeout(() => { busy = false; }, 260);
    }, 270);
  }

  /* ===================== ĐIỀU KHIỂN ===================== */
  const keys = {};
  addEventListener('keydown', e => {
    if (NO_HERO || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return;
    keys[e.key.toLowerCase()] = 1;
    if (e.key.startsWith('Arrow')) e.preventDefault();
  });
  addEventListener('keyup', e => { delete keys[e.key.toLowerCase()]; });
  stage.addEventListener('pointerdown', e => {
    if (busy || isDlg()) return;
    const el = e.target.closest('[data-act]');
    if (el) return trigger(el.dataset.act);          // chạm thẳng vào tòa nhà -> mở ngay
    if (NO_HERO) return;
    const r = stage.getBoundingClientRect(), B = bounds();
    P.target = { x: clamp((e.clientX - r.left) / unit, B.x0, B.x1), y: clamp((e.clientY - r.top) / unit, B.y0, B.y1) };
  });

  /* ===================== VÒNG LẶP ===================== */
  let last = performance.now(), stuck = 0;
  function update(dt) {
    if (NO_HERO) return;
    let vx = 0, vy = 0;
    if (!busy && !isDlg()) {
      const dx = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0);
      const dy = (keys.arrowdown || keys.s ? 1 : 0) - (keys.arrowup || keys.w ? 1 : 0);
      if (dx || dy) { P.target = null; const n = Math.hypot(dx, dy); vx = dx / n; vy = dy / n; }
      else if (P.target) {
        const ex = P.target.x - P.x, ey = P.target.y - P.y, d = Math.hypot(ex, ey);
        if (d < 0.8) P.target = null; else { vx = ex / d; vy = ey / d; }
      }
    }
    const B = bounds(), spd = portrait ? 44 : 26, ox = P.x, oy = P.y;
    if (vx || vy) {
      const nx = clamp(P.x + vx * spd * dt, B.x0, B.x1); if (!blocked(nx, P.y)) P.x = nx;
      const ny = clamp(P.y + vy * spd * dt, B.y0, B.y1); if (!blocked(P.x, ny)) P.y = ny;
      if (vx > 0.1) P.dir = 1; else if (vx < -0.1) P.dir = -1;
    }
    const moved = Math.hypot(P.x - ox, P.y - oy);
    P.moving = moved > 0.001;
    // đang bấm đi mà kẹt vào vật cản quá 0.4 giây thì thôi
    stuck = (P.target && (vx || vy) && moved < spd * dt * 0.2) ? stuck + dt : 0;
    if (stuck > 0.4) { P.target = null; stuck = 0; }

    // bước vào vùng cửa -> mở (chỉ khi vừa bước vào)
    let now = null;
    for (const p of pads) if (P.x > p.pl && P.x < p.pr && P.y > p.pt && P.y < p.pb) { now = p.act; break; }
    if (now && now !== inPad && performance.now() > grace && !busy && !isDlg()) trigger(now);
    inPad = now;
  }

  function followScroll(snap) { // trên điện thoại khung cảnh cao hơn màn hình -> cuộn theo Pokémon
    if (NO_HERO) return;
    if (view.scrollHeight <= view.clientHeight + 2) return;
    const sr = stage.getBoundingClientRect(), vr = view.getBoundingClientRect();
    const want = (sr.top + P.y * unit - vr.top) - view.clientHeight * 0.55;
    view.scrollTop += snap ? want : want * 0.1;
  }
  function render() {
    me.style.left = P.x + 'cqw'; me.style.top = P.y + 'cqw';
    me.classList.toggle('walk', P.moving);
    meImg.classList.toggle('flip', P.dir === 1);   // sprite gốc nhìn sang trái
    followScroll(false);
  }
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    try { update(dt); render(); } catch (e) { console.error('[PkmTown]', e); }
    requestAnimationFrame(frame);
  }

  /* ===================== KHỞI ĐỘNG ===================== */
  new ResizeObserver(() => { measure(); place({ x: P.x, y: P.y }); }).observe(stage);
  requestAnimationFrame(() => {
    measure(); spawn(null, 'town'); grace = performance.now() + 600;
    last = performance.now(); requestAnimationFrame(frame);
  });
  window.PkmTown = { go, trigger, setAvatar, toast, refreshProfile, openDlg, closeDlg, get scene() { return scene; }, get pos() { return { x: P.x, y: P.y }; } };
})();