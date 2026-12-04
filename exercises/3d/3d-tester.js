/**
 * 3d-tester.js — BẢNG THỬ cho nick thử của thầy: tên "Tình" (hoặc "Tinh"), lớp 1–6.
 *  Nick khác KHÔNG thấy gì. Nút 🧪 bên trái màn hình mở bảng:
 *   · DV / KN / Đá Tiến Hoá: đặt số tuỳ ý
 *   · Túi: thêm ô, thêm Pokémon theo số (#id) + cấp, sửa cấp, chọn đi cùng, xoá
 *   · Giờ chơi: tắt giới hạn 20 phút / đặt lại giờ đã chơi
 *   · Bài hôm nay: đánh dấu đã xong / bỏ đánh dấu · đánh dấu qua N bài đầu của 1 lớp (thử mở ô Túi, câu hỏi theo bản đồ)
 *   · Gọi ngay: Đội Hoả Tiễn, Pokémon hoang dã lao tới (luật 4 phút), Pokémon hỏi chuyện · đặt lại rương / đào đồ / trò chuyện hôm nay
 *   · Dịch chuyển: tới 6 vùng đặc thù, hội quán gần nhất
 *   · 04/12: 🐞 Xem lỗi (phiên bản, file từ bộ nhớ đệm, lỗi lần chơi này, cái gì che màn hình) · 🛡️ không bị Đội Hoả Tiễn tấn công
 *  Mọi thay đổi lưu như dữ liệu thật (localStorage + Firebase) của nick thử.
 */
import { SKILL_TIMING } from './3d-skill-timing.js';
import { playSkill, loadTypeSkills } from './3d-skill.js';
import { species } from './3d-data-species.js';
const TEST_NAMES = ['tình', 'tinh'];
const TEST_CLASSES = ['1', '2', '3', '4', '5', '6'];
const KEY = 't3d_test';
const norm = s => String(s || '').normalize('NFC').trim().toLowerCase();
export const isTester = () => TEST_NAMES.includes(norm(localStorage.getItem('trainerName'))) && TEST_CLASSES.includes(String(localStorage.getItem('trainerClass') || '').trim());
export function testCfg() {
  if (!isTester()) return {};
  try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; }
}
const setCfg = o => localStorage.setItem(KEY, JSON.stringify({ ...testCfg(), ...o }));
/** ô Túi thêm cho nick thử */
export const testSlots = () => Math.max(0, parseInt(testCfg().slots, 10) || 0);
/** nick thử tắt giới hạn giờ chơi */
export const testNoLimit = () => !!testCfg().noLimit;

const $ = id => document.getElementById(id);
const num = k => parseInt(localStorage.getItem(k), 10) || 0;
const inv = () => { try { return JSON.parse(localStorage.getItem('pkm_inventory')) || []; } catch (e) { return []; } };
const saveInv = a => { localStorage.setItem('pkm_inventory', JSON.stringify(a)); cloud(); };
const cloud = () => { try { window.savePkmProgressToFirebase?.(); } catch (e) { /* */ } };
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dayKey = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

/** HỘP ĐEN: nhật ký vì sao game bị thoát (ghi ở 3d-game.html) */
const BB_ICON = { crash: '💥', error: '🐞', gpu: '🖥️', exit: '🚪' };
const bbList = () => { try { return (window.__bb && window.__bb.list()) || []; } catch (e) { return []; } };
const statTxt = s => !s ? '' : [
  s.fps != null && `${s.fps} hình/giây`, s.heap != null && `bộ nhớ ${s.heap} MB`, s.geo != null && `${s.geo} khối · ${s.tex} ảnh · ${s.calls} lần vẽ · ${s.tris}k tam giác`,
  s.gfx && `đồ hoạ ${s.gfx}`, s.where && `ở ${s.where}`, s.battle && 'ĐANG ĐÁNH TRẬN', s.mount && `đang ${s.mount}`, s.lead && `đi cùng #${s.lead}`, s.wild != null && `${s.wild} Pokémon hoang dã quanh`, s.mins != null && `chơi ${s.mins} phút`,
].filter(Boolean).join(' · ');
const when = t => new Date(t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
function crashHtml(n) {
  const L = bbList().slice(-n).reverse();
  if (!L.length) return '<p class="tp-note">Chưa có lần thoát nào được ghi.</p>';
  return '<div style="max-height:220px;overflow:auto;font-size:12px;line-height:1.35">' + L.map(e =>
    `<div style="padding:5px 0;border-bottom:1px solid #ffffff22"><b>${BB_ICON[e.k] || '•'} ${when(e.t)}</b> — ${esc(e.m)}${e.s ? `<br><span style="opacity:.75">↳ ${esc(statTxt(e.s))}</span>` : ''}</div>`).join('') + '</div>';
}
function crashText(n) {
  return 'Nhật ký thoát game 3D (' + navigator.userAgent + ')\n' + bbList().slice(-n).map(e => `${when(e.t)} [${e.k}] ${e.m}${e.s ? ' || ' + statTxt(e.s) : ''}`).join('\n');
}

/** 🎬 Thử chiêu: thanh trượt cho 1 hạng chiêu */
const TM_KEYS = [['start', 'Lấy đà ×', 0.5, 3, 0.05], ['travel', 'Bay / lao tới ×', 0.5, 3, 0.05], ['hitstop', 'Khựng lúc trúng (giây)', 0, 0.8, 0.02],
  ['impact', 'Chậm sau trúng ×', 0.5, 4, 0.05], ['impactTime', 'Chậm trong (giây)', 0.1, 2, 0.05], ['end', 'Tan hiệu ứng ×', 0.5, 3, 0.05]];
function timingHtml(tier) {
  const c = SKILL_TIMING[tier] || SKILL_TIMING.heavy, slider = (k, lab, a, b, st, v) => `<label class="tp-row" style="gap:6px">${lab}
    <input type="range" data-tm="${k}" min="${a}" max="${b}" step="${st}" value="${v}" style="flex:1"><b style="width:40px">${(+v).toFixed(2)}</b></label>`;
  return `<div class="tp-row">${[['light', 'Nhẹ'], ['medium', 'Vừa'], ['heavy', 'Nặng'], ['mega', 'MEGA'], ['shared', 'Chung']].map(([k, l]) =>
    `<button data-tier="${k}" style="${k === tier ? 'background:#ffcb05;color:#3a2a00' : ''}">${l}</button>`).join('')}</div>
    ${slider('speed', 'Tốc độ chung ×', 0.5, 2.5, 0.05, SKILL_TIMING.speed || 1)}
    ${TM_KEYS.map(([k, l, a, b, st]) => slider(k, l, a, b, st, c[k] ?? 1)).join('')}
    <button data-a="tmplay">▶ Xem thử (đứng gần 1 Pokémon hoang dã)</button><button data-a="tmcopy">📋 Sao chép số</button><button data-a="tmreset">Về số trong file</button>
    <p class="tp-note">Số × : 1 = như cũ, lớn hơn = chậm hơn. Số đang kéo chỉ áp dụng trên máy này cho tới khi chép vào file 3d-skill-timing.js.</p>`;
}


/** 🐞 XEM LỖI (04/12): phiên bản đang chạy, file nào tải từ bộ nhớ đệm, lỗi của lần chơi này, cái gì đang che màn hình */
const ver = () => { try { const m = JSON.parse(document.querySelector('script[type=importmap]').textContent).imports; return (String(m['./3d-quests.js'] || '').split('v=')[1]) || '?'; } catch (e) { return '?'; } };
function files() {
  const L = performance.getEntriesByType('resource').filter(r => /\/3d\/3d-[\w-]+\.js/.test(r.name) || /exercises\/[\w-]+\.js/.test(r.name));
  const v = ver(), odd = L.filter(r => /\/3d\/3d-/.test(r.name) && !r.name.includes('v=' + v)).map(r => r.name.split('/').pop());
  const cached = L.filter(r => r.transferSize === 0 && r.decodedBodySize > 0).length;
  return { n: L.length, cached, odd };
}
const descEl = el => { if (!el || el === document.documentElement) return 'trang'; const cs = getComputedStyle(el);
  return (el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '')) + ` (z ${cs.zIndex}, nền ${cs.backgroundColor})`; };
/** chụp nhanh: cái gì đang phủ giữa màn hình, các bảng nào đang mở */
export function snapshot(why) {
  const W = innerWidth, H = innerHeight, at = (x, y) => document.elementsFromPoint(x, y).slice(0, 4).map(descEl).join(' › ');
  const open = ['t3d-qp', 'stp', 'sdl', 'sm-ov', 'ask-card', 'drawer', 'tst-panel'].map(id => $(id)).filter(e => e && getComputedStyle(e).display !== 'none' && (e.classList.contains('show') || e.id === 'tst-panel'))
    .map(e => { const c = e.firstElementChild, r = c ? c.getBoundingClientRect() : null, cs = c ? getComputedStyle(c) : null;
      return `#${e.id}: ${e.innerHTML.length} ký tự${c ? ` · khung ${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}×${Math.round(r.height)} hiện=${cs.display}/${cs.visibility}/${cs.opacity}` : ' · KHÔNG CÓ KHUNG'}`; });
  const m = `${why} → giữa màn hình: ${at(W / 2, H / 2)} | bảng đang mở: ${open.join(' ; ') || 'không'} | màn ${W}×${H} ×${devicePixelRatio}`;
  window.__elog && window.__elog('kiểm tra', m);
  return m;
}
function errHtml() {
  const E = (window.__errLog || []).slice(-25).reverse(), f = files();
  return `<div style="font-size:12px;line-height:1.4">Phiên bản: <b>${esc(ver())}</b> · ${f.n} file · ${f.cached} file lấy từ bộ nhớ đệm${f.odd.length ? `<br><b style="color:#ff8a7a">⚠️ File khác phiên bản: ${esc(f.odd.join(', '))}</b>` : ''}
    <br><span style="opacity:.7">${esc(navigator.userAgent)}</span></div>
    <div style="max-height:260px;overflow:auto;font-size:12px;line-height:1.35;margin-top:6px">${E.length ? E.map(e =>
      `<div style="padding:4px 0;border-bottom:1px solid #ffffff22;white-space:pre-wrap;word-break:break-word"><b style="color:${e.k === 'kiểm tra' ? '#7fd0ff' : e.k === 'cảnh báo' ? '#ffd75e' : '#ff8a7a'}">[${esc(e.k)}] ${when(e.t)}</b> ${esc(e.m)}</div>`).join('')
      : '<p class="tp-note">Chưa có lỗi nào trong lần chơi này.</p>'}</div>`;
}
function errText() {
  const f = files();
  return `Lỗi game 3D · phiên bản ${ver()} · ${f.n} file (${f.cached} từ bộ nhớ đệm)${f.odd.length ? ' · KHÁC PHIÊN BẢN: ' + f.odd.join(', ') : ''}\n${navigator.userAgent}\nMàn ${innerWidth}×${innerHeight} ×${devicePixelRatio}\n`
    + (window.__errLog || []).slice(-40).map(e => `${when(e.t)} [${e.k}] ${e.m}`).join('\n');
}
const ROCKET_OFF_KEY = 't3d_rocket_day';

export const Tester = {
  /** Lần trước game bị thoát bất thường → hiện bảng lý do (chỉ nick thử) */
  showCrash() {
    // chỉ những gì xảy ra Ở LẦN CHƠI TRƯỚC (dòng 'crash' được ghi ngay lúc mở trang nhưng nói về lần trước)
    const t0 = window.__bbSessionStart || Date.now();
    const L = bbList().filter(e => e.k === 'crash' ? e.t >= t0 - 60000 : (e.k !== 'exit' && e.t < t0)).slice(-4).reverse();
    if (!L.length) return;
    css();
    const p = document.createElement('div'); p.id = 'tst-panel';
    p.innerHTML = `<div class="tp-h"><b>💥 Lần trước game bị thoát — lý do</b><button data-x>✕</button></div>
      <section>${L.map(e => `<div style="padding:6px 0;border-bottom:1px solid #ffffff22"><b>${BB_ICON[e.k] || '•'} ${when(e.t)}</b><br>${esc(e.m)}${e.s ? `<br><span style="opacity:.75;font-size:12px">↳ Lúc đó: ${esc(statTxt(e.s))}</span>` : ''}</div>`).join('')}</section>
      <section><button data-c>📋 Sao chép gửi thầy / Claude</button></section>
      <p class="tp-note">Xem lại đầy đủ trong 🧪 → Nhật ký thoát game.</p>`;
    document.body.appendChild(p);
    p.querySelector('[data-x]').onclick = () => p.remove();
    p.querySelector('[data-c]').onclick = async () => { const t = crashText(30); try { await navigator.clipboard.writeText(t); this.ctx?.toast?.('🧪 Đã sao chép'); } catch (e) { prompt('Sao chép đoạn này:', t); } };
    window.__bbNew = false;
  },
  /** ctx = { S, toast, setupLead, teleport(x,z), lessonsOf(cls) → [id], areas() → [...], guilds() → [...], callRocket(), forceFight(), buddyNow() } */
  init(ctx) {
    if (!isTester()) return;
    this.ctx = ctx;
    css();
    const b = document.createElement('button');
    b.id = 'tst-btn'; b.textContent = '🧪'; b.title = 'Bảng thử (chỉ nick thử)';
    b.onclick = () => this.toggle();
    document.body.appendChild(b);
    // bấm Nhiệm vụ / dải cốt truyện / chỉ đường → 0,8 giây sau tự ghi lại màn hình đang ra sao (xem trong 🐞 Xem lỗi)
    document.addEventListener('click', e => {
      const t = e.target.closest && e.target.closest('#btn-quest, #st-strip, #sm-dist, #t3d-qp [data-st], #stp [data-go]');
      if (t) setTimeout(() => snapshot('Sau khi bấm ' + (t.id || t.textContent.trim().slice(0, 20))), 800);
    }, true);
    // đặc quyền: không bị Đội Hoả Tiễn tấn công (đánh dấu "hôm nay đã bị tấn công" → cả đội rút lui)
    const noRocket = () => { if (testCfg().noRocket && Date.now() - (this.rocketCallT || 0) > 600000) localStorage.setItem(ROCKET_OFF_KEY, dayKey()); };
    noRocket(); setInterval(noRocket, 20000);
  },
  toggle() {
    if ($('tst-panel')) { $('tst-panel').remove(); return; }
    const p = document.createElement('div'); p.id = 'tst-panel';
    document.body.appendChild(p);
    this.render();
  },
  render() {
    const p = $('tst-panel'); if (!p) return;
    const c = testCfg(), I = inv(), S = this.ctx.S;
    const leadUid = S.leadData?.uid;
    p.innerHTML = `
      <div class="tp-h"><b>🧪 Bảng thử · ${esc(localStorage.getItem('trainerName'))} lớp ${esc(localStorage.getItem('trainerClass'))}</b><button data-a="close">✕</button></div>
      <section><h4>🐞 Xem lỗi (lần chơi này)</h4>${errHtml()}
        <button data-a="chkq">🔍 Thử bấm Nhiệm vụ rồi xem</button><button data-a="errcopy">📋 Sao chép gửi Claude</button><button data-a="errclear">Xoá</button>
        <p class="tp-note">Gặp lỗi (ví dụ tối màn hình): bấm ra ngoài hoặc tải lại KHÔNG cần — mở 🧪 ngay, bấm 📋 Sao chép rồi dán gửi.</p></section>
      <section><h4>🛡️ Đặc quyền</h4>
        <label class="ck"><input id="tp-norocket" type="checkbox" ${c.noRocket ? 'checked' : ''}> Không bị Đội Hoả Tiễn tấn công</label><button data-a="norocket">Lưu</button></section>
      <section><h4>💰 Điểm</h4>
        <label>DV <input id="tp-dv" type="number" value="${num('pkm_global_dv')}"></label>
        <label>KN <input id="tp-exp" type="number" value="${num('pkm_global_exp')}"></label>
        <label>💎 Đá <input id="tp-st" type="number" value="${num('pkm_evo_stones')}"></label>
        <button data-a="money">Lưu điểm</button></section>
      <section><h4>🎒 Túi (${I.length} con · thêm ${testSlots()} ô thử)</h4>
        <div class="tp-row"><label>Thêm ô <input id="tp-slots" type="number" min="0" max="30" value="${testSlots()}"></label><button data-a="slots">Lưu</button></div>
        <div class="tp-row"><label>Pokémon số # <input id="tp-id" type="number" min="1" max="1025" placeholder="25"></label><label>Lv <input id="tp-lv" type="number" min="1" max="100" value="1"></label>
          <label class="ck"><input id="tp-keep" type="checkbox"> giữ đúng dạng</label><button data-a="add">Thêm</button></div>
        <div class="tp-list">${I.map(pk => `<div class="tp-pk${pk.uid && pk.uid === leadUid ? ' lead' : ''}"><img src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${pk.id}.png" alt="">
          <span>${esc(pk.name)} #${pk.id}</span><input type="number" min="1" max="100" value="${pk.lv || 1}" data-lv="${esc(pk.uid)}">
          <button data-lead="${esc(pk.uid)}">${pk.uid && pk.uid === leadUid ? 'Đang đi cùng' : 'Đi cùng'}</button><button data-del="${esc(pk.uid)}">Xoá</button></div>`).join('')}</div>
        <button data-a="lvs">Lưu cấp</button></section>
      <section><h4>⏱ Giờ chơi</h4>
        <label class="ck"><input id="tp-nolim" type="checkbox" ${c.noLimit ? 'checked' : ''}> Không giới hạn giờ chơi (nick thử)</label>
        <button data-a="nolim">Lưu</button><button data-a="ptreset">Đặt lại giờ đã chơi hôm nay = 0</button></section>
      <section><h4>📚 Bài học</h4>
        <button data-a="done">Đánh dấu ĐÃ XONG bài hôm nay</button><button data-a="undone">Bỏ đánh dấu (chưa xong)</button>
        <div class="tp-row"><label>Qua <input id="tp-np" type="number" min="0" max="60" value="15"> bài đầu của lớp <input id="tp-pc" type="number" min="1" max="6" value="${esc(S.todayCls || 3)}"></label><button data-a="pass">Đánh dấu đã qua</button></div>
        <button data-a="unpass">Xoá hết bài đã qua</button></section>
      <section><h4>⚡ Gọi ngay</h4>
        <button data-a="rocket">🚀 Đội Hoả Tiễn tới</button><button data-a="force">⚔️ Pokémon lao tới</button><button data-a="buddy">💬 Pokémon hỏi chuyện</button>
        <button data-a="daily">Đặt lại rương / đào đồ / trò chuyện / Hoả Tiễn hôm nay</button></section>
      <section><h4>🧭 Dịch chuyển</h4>
        ${this.ctx.areas().map((A, i) => `<button data-tp="${i}">${A.icon} ${esc(A.name)}</button>`).join('')}
        <button data-a="guild">🏅 Hội quán gần nhất</button></section>
      <section><h4>🎬 Thử chiêu (nhịp hiệu ứng)</h4>${timingHtml(this.tier || 'heavy')}</section>
      <section><h4>📋 Nhật ký thoát game (hộp đen)</h4>${crashHtml(12)}
        <button data-a="bbcopy">📋 Sao chép gửi thầy / Claude</button><button data-a="bbclear">Xoá nhật ký</button></section>
      <p class="tp-note">Sau khi đổi Túi / bài đã qua, nên tải lại trang để mọi thứ cập nhật.</p>`;
    p.querySelectorAll('[data-a]').forEach(b => b.onclick = () => this.act(b.dataset.a));
    p.querySelectorAll('[data-tier]').forEach(b => b.onclick = () => { this.tier = b.dataset.tier; this.render(); });
    p.querySelectorAll('[data-tm]').forEach(inp => inp.oninput = () => {
      const t = this.tier || 'heavy', k = inp.dataset.tm, v = parseFloat(inp.value);
      if (k === 'speed') SKILL_TIMING.speed = v; else SKILL_TIMING[t][k] = v;
      inp.nextElementSibling.textContent = v.toFixed(2);
      localStorage.setItem('t3d_skill_timing_test', JSON.stringify(SKILL_TIMING));
    });
    p.querySelectorAll('[data-lead]').forEach(b => b.onclick = () => { localStorage.setItem('t3d_lead_uid', b.dataset.lead); this.ctx.setupLead(); setTimeout(() => this.render(), 300); });
    p.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { saveInv(inv().filter(x => x.uid !== b.dataset.del)); this.render(); });
    p.querySelectorAll('[data-tp]').forEach(b => b.onclick = () => { const A = this.ctx.areas()[+b.dataset.tp]; this.ctx.teleport(A.x + A.R + 3, A.z); });
  },
  async act(a) {
    const C = this.ctx, S = C.S;
    const ok = m => C.toast('🧪 ' + m);
    switch (a) {
      case 'close': $('tst-panel')?.remove(); return;
      case 'tmplay': {   // con đi cùng ra chiêu (đúng hạng đang chỉnh) vào Pokémon hoang dã gần nhất
        const t = this.tier || 'heavy';
        const w = [...S.wilds].filter(o => o.p).sort((a, b) => a.pos.distanceTo(S.T.pos) - b.pos.distanceTo(S.T.pos))[0];
        if (!w || !S.lead) { ok('Cần đứng gần 1 Pokémon hoang dã để xem thử'); return; }
        const sp = species(S.leadData.id), type = sp ? sp.types[0] : 'normal';
        const list = await loadTypeSkills(type), sk = t === 'shared' ? 'tackle' : (list.find(k => k.tier === t) || list[0] || { id: 'tackle' }).id;
        $('tst-panel')?.remove();
        await playSkill(sk, { attacker: S.lead, target: w.p, type, missed: false, power: 1, onImpact: () => {} });
        this.toggle(); return;
      }
      case 'tmcopy': { const t = 'export const SKILL_TIMING = ' + JSON.stringify(SKILL_TIMING, null, 2) + ';'; try { await navigator.clipboard.writeText(t); ok('Đã sao chép — dán vào file 3d-skill-timing.js hoặc gửi Claude'); } catch (e) { prompt('Sao chép đoạn này:', t); } return; }
      case 'tmreset': localStorage.removeItem('t3d_skill_timing_test'); ok('Đã bỏ số đang thử — tải lại trang để dùng lại số trong file'); return;
      case 'errcopy': { const t = errText(); try { await navigator.clipboard.writeText(t); ok('Đã sao chép — dán vào tin nhắn gửi nhé'); } catch (e) { prompt('Sao chép đoạn này:', t); } return; }
      case 'errclear': if (window.__errLog) window.__errLog.length = 0; this.render(); return;
      case 'chkq': {
        $('tst-panel')?.remove(); document.getElementById('btn-quest')?.click();
        await new Promise(r => setTimeout(r, 900)); snapshot('🔍 Thử bấm Nhiệm vụ'); document.getElementById('t3d-qp')?.classList.remove('show');
        try { const Q = (await import('./3d-quests.js')).Quests; window.__elog?.('kiểm tra', '3d-quests.js đang chạy là bản ' + (String(Q.open).includes('lỗi dữ liệu') ? 'MỚI (có tự sửa dữ liệu)' : 'CŨ (chưa có bản sửa)')); } catch (e) { window.__elog?.('kiểm tra', 'Không đọc được 3d-quests.js: ' + e.message); }
        this.toggle(); return;
      }
      case 'norocket': {
        const on = $('tp-norocket').checked; setCfg({ noRocket: on });
        if (on) localStorage.setItem(ROCKET_OFF_KEY, dayKey()); else localStorage.removeItem(ROCKET_OFF_KEY);
        cloud(); ok(on ? 'Đội Hoả Tiễn sẽ không tấn công nick này (nút 🚀 vẫn gọi được)' : 'Đội Hoả Tiễn hoạt động lại bình thường'); break;
      }
      case 'bbclear': window.__bb && __bb.clear(); this.render(); return;
      case 'bbcopy': { const t = crashText(30); try { await navigator.clipboard.writeText(t); ok('Đã sao chép nhật ký — dán vào tin nhắn gửi nhé'); } catch (e) { prompt('Sao chép đoạn này:', t); } return; }
      case 'money':
        localStorage.setItem('pkm_global_dv', String(+$('tp-dv').value || 0));
        localStorage.setItem('pkm_global_exp', String(+$('tp-exp').value || 0));
        localStorage.setItem('pkm_evo_stones', String(+$('tp-st').value || 0));
        cloud(); ok('Đã lưu DV / KN / Đá'); break;
      case 'slots': setCfg({ slots: Math.max(0, +$('tp-slots').value || 0) }); ok('Đã đổi số ô Túi thử'); break;
      case 'add': {
        const id = +$('tp-id').value, lv = Math.max(1, Math.min(100, +$('tp-lv').value || 1));
        if (!id) { ok('Nhập số Pokémon (1–1025)'); return; }
        try {
          const B = await import('./3d-bagrules.js');
          let r = await B.baseRecord(id);
          if ($('tp-keep').checked) { const W = await import('./3d-wildlife.js'); const info = await W.wildInfo(id); const st = info.stats || {};
            r = { ...r, id, name: (info.name || r.name).replace(/^./, x => x.toUpperCase()), type: info.type || r.type, baseStats: { hp: st.hp ?? 50, atk: st.attack ?? 50, def: st.defense ?? 50, sAtk: st['special-attack'] ?? 50 } }; }
          const a2 = inv();
          a2.push({ uid: r.name.toLowerCase() + '_t' + Date.now(), id: r.id, name: r.name, lv, exp: 0, inTeam: a2.filter(x => x.inTeam).length < 6, position: a2.filter(x => x.inTeam).length + 1,
            type: r.type, baseStats: r.baseStats, height: r.height, gen: 1, stars: r.stars, v3: true, caughtIn3D: true });
          saveInv(a2); ok(`Đã thêm ${r.name} Lv.${lv}`);
        } catch (e) { ok('Không tải được dữ liệu Pokémon (mạng?)'); }
        break;
      }
      case 'lvs': { const a2 = inv(); $('tst-panel').querySelectorAll('[data-lv]').forEach(i => { const pk = a2.find(x => x.uid === i.dataset.lv); if (pk) pk.lv = Math.max(1, Math.min(100, +i.value || 1)); }); saveInv(a2); ok('Đã lưu cấp'); break; }
      case 'nolim': setCfg({ noLimit: $('tp-nolim').checked }); ok('Đã lưu — tải lại trang để áp dụng'); break;
      case 'ptreset': localStorage.setItem('t3d_playtime', JSON.stringify({ d: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }), s: 0 })); cloud(); ok('Giờ đã chơi hôm nay = 0 (tải lại trang)'); break;
      case 'done': localStorage.setItem('t3d_lesson_done', dayKey() + '|' + S.todayId); cloud(); ok('Đã đánh dấu xong bài hôm nay'); break;
      case 'undone': localStorage.removeItem('t3d_lesson_done'); cloud(); ok('Đã bỏ đánh dấu bài hôm nay'); break;
      case 'pass': {
        const n = Math.max(0, +$('tp-np').value || 0), cls = String(+$('tp-pc').value || 3);
        const ids = (await C.lessonsOf(cls)).slice(0, n);
        let P = []; try { P = JSON.parse(localStorage.getItem('pkm_passed_maps')) || []; } catch (e) { /* */ }
        localStorage.setItem('pkm_passed_maps', JSON.stringify([...new Set([...P, ...ids])]));
        cloud(); ok(`Đã đánh dấu qua ${ids.length} bài lớp ${cls} — tải lại trang`); break;
      }
      case 'unpass': localStorage.setItem('pkm_passed_maps', '[]'); cloud(); ok('Đã xoá hết bài đã qua — tải lại trang'); break;
      case 'rocket': this.rocketCallT = Date.now(); C.callRocket(); ok('Đội Hoả Tiễn đang tới'); $('tst-panel')?.remove(); break;
      case 'force': C.forceFight(); ok('Pokémon hoang dã sắp lao tới'); $('tst-panel')?.remove(); break;
      case 'buddy': C.buddyNow(); $('tst-panel')?.remove(); break;
      case 'daily': ['t3d_chest', 't3d_dig', 't3d_buddy', 't3d_rocket_day', 't3d_rocket_hunt', 't3d_fight_t'].forEach(k => localStorage.removeItem(k)); cloud(); ok('Đã đặt lại các lượt hôm nay'); break;
      case 'guild': { const G = C.guilds(); if (!G.length) { ok('Không thấy hội quán'); return; } const P = S.T.pos; G.sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)); C.teleport(G[0].x + 12, G[0].z); break; }
    }
    if (a !== 'close') this.render();
  },
};

function css() {
  if ($('tst-css')) return;
  const s = document.createElement('style'); s.id = 'tst-css';
  s.textContent = `
body.in-battle #tst-btn, body.in-battle #tst-panel { display: none; }
#tst-btn { position: fixed; left: 8px; top: 50%; z-index: 95; width: 44px; height: 44px; border-radius: 50%; background: #6d5fd0; color: #fff; font-size: 22px; box-shadow: 0 4px 12px rgba(0,0,0,.3); }
#tst-panel { position: fixed; left: 58px; top: 8px; bottom: 8px; z-index: 96; width: min(460px, calc(100vw - 66px)); overflow: auto; background: #12233d; color: #fff; border-radius: 16px; border: 2px solid #6d5fd0; padding: 10px 12px; font-size: 13px; }
#tst-panel .tp-h { display: flex; justify-content: space-between; align-items: center; position: sticky; top: -10px; background: #12233d; padding: 4px 0; }
#tst-panel section { border-top: 1px solid #2a4366; padding: 8px 0; } #tst-panel h4 { margin: 0 0 6px; font-size: 14px; color: #ffd75e; }
#tst-panel label { display: inline-flex; align-items: center; gap: 4px; margin: 2px 8px 2px 0; } #tst-panel input[type=number] { width: 70px; height: 30px; border-radius: 8px; border: 1px solid #3a5a84; background: #0b1a2e; color: #fff; padding: 0 6px; }
#tst-panel button { height: 32px; padding: 0 10px; margin: 3px 4px 3px 0; border-radius: 9px; background: #24476f; color: #fff; font-weight: 700; }
#tst-panel .tp-row { display: flex; flex-wrap: wrap; align-items: center; }
#tst-panel .tp-list { max-height: 220px; overflow: auto; margin: 4px 0; }
#tst-panel .tp-pk { display: flex; align-items: center; gap: 6px; padding: 2px 0; } #tst-panel .tp-pk img { width: 36px; height: 36px; image-rendering: pixelated; }
#tst-panel .tp-pk span { flex: 1; min-width: 0; } #tst-panel .tp-pk input { width: 54px; } #tst-panel .tp-pk.lead span { color: #2fd07a; font-weight: 800; }
#tst-panel .tp-note { color: #8ea2bd; font-size: 11.5px; }`;
  document.head.appendChild(s);
}
