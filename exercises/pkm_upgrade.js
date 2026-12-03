/**
 * pkm_upgrade.js — TRUNG TÂM NÂNG CẤP & TIẾN HOÁ (trang 2D). Luật dùng chung với bản 3D: pkm_level_rules.js
 *
 *  - Cấp Lv.1 → Lv.100, nâng bằng EXP: Lv.1–30 5 EXP/cấp · Lv.31–60 10 EXP · Lv.61–100 15 EXP. Có nút +1 và +5 cấp.
 *  - Tiến hoá đúng cấp thật của từng loài (pkm_evolution_data.js), tiến hoá xong giữ nguyên cấp.
 *  - Loài cần đá / thân thiết → 1 Đá Tiến Hoá (50 DV, mua ngay tại đây hoặc ở Cửa hàng 3D). Nhiều nhánh → tự chọn.
 *  - Lần đầu vào sau khi cập nhật: mọi Pokémon về Lv.1, trả lại EXP (chạy 1 lần/nick, xem PKM_RULES.migrate).
 */
let selectedUid = null;
const R = () => window.PKM_RULES;
const IMG = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
const ART = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
const readInv = () => { try { return JSON.parse(localStorage.getItem('pkm_inventory')) || []; } catch (e) { return []; } };
const $ = id => document.getElementById(id);

/** CP theo luật mới (giữ tên hàm cũ cho các chỗ khác nếu có gọi) */
function calculateCP(pkm) { return R().cp(pkm.baseStats, pkm.lv); }

function updateTopBar() {
  $('global-exp-display').innerText = R().exp().toLocaleString();
  if ($('stone-display')) $('stone-display').innerText = R().stones();
  if ($('dv-display')) $('dv-display').innerText = R().dv().toLocaleString();
}

function updateUI() {
  updateTopBar();
  const list = $('inventory-list'); if (!list) return;
  list.innerHTML = '';
  readInv().forEach(p => {
    const item = document.createElement('div');
    item.className = `pkm-item ${selectedUid === p.uid ? 'active' : ''}`;
    item.onclick = () => selectPkm(p.uid);
    const evo = R().evoInfo(p);
    const dot = evo.ready.length ? ' <span title="Tiến hoá được!" style="color:#2ecc71">●</span>' : '';
    item.innerHTML = `<img src="${IMG(p.id)}"><div class="pkm-info"><b>${p.name}${dot}</b><span>Lv.${p.lv || 1} | CP: ${calculateCP(p).toLocaleString()}</span></div>`;
    list.appendChild(item);
  });
  if (selectedUid) renderDetail(selectedUid);
}

function selectPkm(uid) {
  selectedUid = uid;
  $('empty-state').style.display = 'none';
  $('pkm-detail').style.display = 'block';
  updateUI();
}

function renderDetail(uid) {
  const p = readInv().find(i => i.uid === uid);
  if (!p) return;
  const lv = p.lv || 1, rules = R();
  $('main-img').src = ART(p.id);
  $('pkm-name').innerText = p.name;
  $('pkm-lv-tag').innerText = `LEVEL ${lv} / ${rules.LV_MAX} — TỔNG CHIẾN LỰC: ${calculateCP(p).toLocaleString()}`;

  const b = p.baseStats || {}, sAtk = b.sAtk || b.atk || 20;
  const rows = [['hp', b.hp], ['atk', b.atk], ['def', b.def], ['satk', sAtk]];
  rows.forEach(([k, base]) => {
    const cur = rules.stat(base, lv);
    $('stat-' + k).innerText = cur;
    // mỗi cấp chỉ +0,5% nên hiện số lẻ cho học sinh thấy vẫn tăng
    const gain = (base || 0) * (Math.pow(1.005, lv) - Math.pow(1.005, lv - 1));
    $('next-' + k).innerText = lv >= rules.LV_MAX ? 'MAX' : `+${gain.toFixed(1).replace('.', ',')}`;
  });

  const exp = rules.exp();
  const c1 = rules.costFor(lv, 1), c5 = rules.costFor(lv, 5);
  const btn = $('upgrade-btn'), btn5 = $('upgrade5-btn'), notice = $('evo-notice');
  const max = lv >= rules.LV_MAX;
  const cap = rules.lvCap ? rules.lvCap() : rules.LV_MAX, locked = !max && lv >= cap;   // 03/12: khoá cấp theo chặng cốt truyện
  btn.innerText = max ? 'ĐÃ ĐẠT LV.100' : locked ? `🔒 CẤP TỐI ĐA HIỆN TẠI LV.${cap}` : `NÂNG 1 CẤP (${c1} EXP)`;
  btn5.innerText = `+${Math.min(5, rules.LV_MAX - lv, Math.max(0, cap - lv)) || 0} CẤP (${rules.costFor(lv, Math.min(5, Math.max(0, cap - lv)))} EXP)`;
  btn.disabled = max || locked || exp < c1;
  btn5.disabled = max || locked || exp < c5;
  notice.innerText = max ? '' : locked ? `🔒 Hoàn thành thêm 1 chặng 📖 Cốt truyện (bản 3D) để mở Lv.${cap + 1}.` : exp < c1 ? `Cần ${c1} EXP để lên Lv.${lv + 1}.` : `Lên Lv.${lv + 1}: +${(rules.cp(p.baseStats, lv + 1) - calculateCP(p)).toLocaleString()} CP · cấp tối đa hiện tại Lv.${cap}`;
  btn.onclick = () => doLevel(uid, 1);
  btn5.onclick = () => doLevel(uid, 5);
  renderEvo(p);
}

function doLevel(uid, n) {
  const r = R().levelUp(uid, n);
  if (!r.ok) { $('evo-notice').innerText = r.msg; return; }
  const img = $('main-img'); img.classList.remove('evo-flash'); void img.offsetWidth; img.classList.add('evo-flash');
  updateUI();
  const evo = R().evoInfo(r.pk);
  if (evo.ready.some(o => !o.stone)) $('evo-notice').innerText = `${r.msg} ✨ ${r.pk.name} đã có thể tiến hoá!`;
  else $('evo-notice').innerText = r.msg;
}

/** Ô tiến hoá: các dạng tiến hoá + điều kiện + nút mua đá */
function renderEvo(p) {
  const box = $('evo-box'); if (!box) return;
  const rules = R(), evo = rules.evoInfo(p);
  if (evo.final) { box.innerHTML = `<div class="evo-h">🌟 ${evo.text}</div>`; return; }
  const needStone = evo.options.some(o => o.stone);
  box.innerHTML = `<div class="evo-h">✨ Tiến hoá — ${evo.text}</div>
    <div class="evo-opts">${evo.options.map(o => `<button class="evo-opt ${o.ready ? 'ready' : ''}" data-id="${o.id}" ${o.ready ? '' : 'disabled'}>
      <img src="${IMG(o.id)}" alt=""><b>${o.name}</b><small>${o.stone ? (o.ready ? 'Dùng 1 Đá Tiến Hoá' : 'Cần 1 Đá Tiến Hoá') : (o.ready ? 'Tiến hoá ngay!' : `Lên Lv.${o.lv}`)}</small></button>`).join('')}</div>
    ${needStone ? `<button class="btn-stone" id="buy-stone" ${rules.dv() < rules.STONE_PRICE ? 'disabled' : ''}>💎 Mua Đá Tiến Hoá (${rules.STONE_PRICE} DV) — đang có ${rules.stones()} viên</button>` : ''}`;
  box.querySelectorAll('.evo-opt.ready').forEach(el => el.onclick = () => doEvolve(p.uid, Number(el.dataset.id), el));
  const bs = $('buy-stone');
  if (bs) bs.onclick = () => { const r = rules.buyStone(1); $('evo-notice').innerText = r.msg; updateUI(); };
}

async function doEvolve(uid, toId, el) {
  const p = readInv().find(i => i.uid === uid); if (!p) return;
  const opt = R().evoInfo(p).options.find(o => o.id === toId);
  if (opt && opt.stone && !confirm(`Dùng 1 Đá Tiến Hoá để ${p.name} tiến hoá thành ${opt.name}?`)) return;
  document.querySelectorAll('.evo-opt').forEach(b => b.disabled = true);
  el.innerHTML += '<small>Đang tiến hoá…</small>';
  const img = $('main-img');
  img.classList.remove('evo-flash'); void img.offsetWidth; img.classList.add('evo-flash');
  const r = await R().evolve(uid, toId);
  setTimeout(() => {
    img.classList.remove('evo-flash');
    updateUI();
    $('evo-notice').innerText = r.ok ? `🎉 ${r.msg}` : r.msg;
    if (r.ok) alert(`🎉 Chúc mừng! ${r.msg}`);
  }, 500);
}

window.onload = () => {
  if (!window.PKM_RULES) { document.body.insertAdjacentHTML('afterbegin', '<p style="color:#f66;padding:10px">Thiếu file pkm_level_rules.js</p>'); return; }
  // chuyển hệ cấp (chỉ khi dữ liệu đã tải từ Firebase trong lần đăng nhập này — tránh trả EXP 2 lần)
  if (localStorage.getItem('pkm_data_synced') === 'true') {
    const back = R().migrate();
    if (back > 0) setTimeout(() => alert(`🎉 Hệ thống nâng cấp mới: Pokémon lên tới Lv.100 và tiến hoá đúng cấp như game thật!\nMọi Pokémon về Lv.1, bạn được trả lại ${back} EXP.`), 300);
  }
  updateUI();
};
