/**
 * ============================================================
 * PKM — LOGIC VƯỜN (gộp từ pkm_garden.js, đã đơn giản hóa)
 * ============================================================
 * Khu vườn là 1 khu vực của pkm.html (không còn trang pkm_garden.html riêng).
 * MỖI khu chỉ có 1 ô: TRỒNG (chọn 1 trong 5 loại), NUÔI (1 thú), CÁ (1 cá).
 *
 *  - Ô trống      -> bấm: chọn giống/thú/cá, tốn Danh vọng (DV) theo bảng giá.
 *  - Đang lớn     -> bấm: CHĂM SÓC (1 câu hỏi). Mỗi 24 giờ chăm 1 lần.
 *  - Quên chăm    -> KHÔNG chết, chỉ YẾU đi và ngừng lớn; chăm lại là lớn tiếp.
 *  - Chín         -> bấm: THU HOẠCH (1 câu hỏi), nhận ngay EXP + DV (bảng
 *                    pkm_garden_tree.js: harvestDV / harvestEXP). Không còn
 *                    công cụ, kho, nhà máy; không mở ô theo số bài học.
 *  - Câu hỏi nạp lười (chỉ tải pkm_quiz.js khi bấm chăm sóc/thu hoạch lần đầu).
 *
 * Dữ liệu: localStorage "pkm_garden_state" (đồng bộ Firebase như cũ), dạng mới:
 *   { v:2, plant:{tierId,boughtAt,activatedAt,lastCareAt,pausedMs}|null, animal:..., fish:... }
 * Dữ liệu bản cũ (lands/barn/pond/tools + kho) được chuyển 1 lần, có hoàn trả.
 * ============================================================
 */
(() => {
  'use strict';
  const CFG = window.GardenConfig;
  if (!CFG) { console.error('pkm.js: thiếu pkm_garden_tree.js (GardenConfig)'); return; }
  const $ = s => document.querySelector(s);
  const STORAGE_KEY = 'pkm_garden_state', WH_KEY = 'pkm_garden_warehouse';
  const FLAG_KEY = 'pkm_garden_v2_migrated', NOTICE_KEY = 'pkm_garden_v2_notice';
  const DAY_MS = 24 * 60 * 60 * 1000, INTERVAL = CFG.CARE_INTERVAL_MS, EARLY_GRACE = 5 * 60 * 60 * 1000;
  const KINDS = {
    plant:  { tiers: CFG.PLANT_TIERS,  title: 'Trồng trọt', pick: 'Chọn hạt giống', zone: '.zone-plot' },
    animal: { tiers: CFG.ANIMAL_TIERS, title: 'Chăn nuôi',  pick: 'Chọn thú nuôi',  zone: '.zone-pen' },
    fish:   { tiers: CFG.FISH_TIERS,   title: 'Ao cá',      pick: 'Chọn cá',        zone: '.zone-pond' },
  };
  const KIND_LIST = ['plant', 'animal', 'fish'];
  const findTier = (kind, id) => KINDS[kind].tiers.find(t => t.id === id) || null;
  const findAnyTier = id => { for (const k of KIND_LIST) { const t = findTier(k, id); if (t) return t; } return null; };
  const costOf = t => (t.seedCostDV ?? t.priceDV);
  const aniUrl = t => CFG.POKEMON_ANI_URL(t.pokemon);
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  /* ============ NẠP CÂU HỎI HÔM NAY (chép nguyên từ vườn cũ) ============ */
  let _firebaseRefs = null;
  async function getFirebaseRefs() {
      if (_firebaseRefs) return _firebaseRefs;
      const { initializeApp } = await import(
          "https://www.gstatic.com/firebasejs/10.5.0/firebase-app.js"
      );
      const { getFirestore, doc, getDoc } = await import(
          "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js"
      );
      const app = initializeApp(CFG.LESSON_FIREBASE_CONFIG, "gardenLessonApp");
      const db = getFirestore(app);
      _firebaseRefs = { db, doc, getDoc };
      return _firebaseRefs;
  }

  const realTrainerClass = localStorage.getItem("trainerClass") || "1";

  function extractCodeFromTitle(title) {
      if (!title || typeof title !== "string") return "";
      const parts = title.trim().split(/[-\s.]+/);
      if (
          parts.length >= 3 &&
          /^\d+$/.test(parts[0]) &&
          /^\d+$/.test(parts[1]) &&
          /^\d+$/.test(parts[2])
      ) {
          return parts[0] + parts[1] + parts[2];
      }
      return "";
  }
  function rowsToArr(r) {
      return Array.isArray(r) ? r : Object.values(r);
  }

  let _vocabCache = null;
  async function ensureVocabRows() {
      if (_vocabCache) return _vocabCache;
      let rows = [];
      const cachedData = sessionStorage.getItem("allVocabData");
      if (cachedData) {
          rows = JSON.parse(cachedData);
      } else {
          const response = await fetch(window.SHEET_URL);
          const json = await response.json();
          rows = json.data || json;
          sessionStorage.setItem("allVocabData", JSON.stringify(rows));
      }
      const colID = window.COLS_URL?.ID !== undefined ? window.COLS_URL.ID : 1;
      const colWord = window.COLS_URL?.WORD !== undefined ? window.COLS_URL.WORD : 2;
      _vocabCache = { rows, colID, colWord };
      return _vocabCache;
  }

  function buildLessonPreviewByCode(rows, colID, colWord, code) {
      if (!code) return null;
      let fullId = null;
      const words = [];
      const seen = new Set();
      for (const r of rows) {
          const d = rowsToArr(r);
          const unitRaw = d[colID]?.toString().trim();
          if (!unitRaw) continue;
          if (extractCodeFromTitle(unitRaw) !== code) continue;
          if (!fullId) fullId = unitRaw;
          const w = d[colWord];
          if (w && !seen.has(w)) { seen.add(w); words.push(w); }
      }
      if (!fullId) return null;
      const namePart = fullId.includes(" ") ? fullId.substring(fullId.indexOf(" ") + 1) : "";
      return { fullId, lessonName: namePart.trim() || fullId, words };
  }
  function getMaxNewLessonCode(lichData) {
      let max = 0;
      Object.values(lichData || {}).forEach((entry) => {
          if (entry && entry.type === "new" && entry.code) {
              const n = parseInt(entry.code, 10);
              if (!isNaN(n) && n > max) max = n;
          }
      });
      return max;
  }
  function pickPersonalizedFillLesson(rows, colID, colWord, lichData, passedMaps) {
      const maxCode = getMaxNewLessonCode(lichData);
      if (!maxCode) return null;
      const uniqueIds = [
          ...new Set(
              rows.map((r) => rowsToArr(r)[colID]?.toString().trim())
                  .filter((id) => id && id.startsWith(realTrainerClass + "-")),
          ),
      ];
      const candidates = uniqueIds.filter((id) => {
          const code = extractCodeFromTitle(id);
          const n = parseInt(code, 10);
          return code && !isNaN(n) && n < maxCode && !passedMaps.includes(id);
      });
      const pool = candidates.length > 0 ? candidates : uniqueIds.filter((id) => !passedMaps.includes(id));
      if (pool.length === 0) return null;
      const pickedId = pool[Math.floor(Math.random() * pool.length)];
      const namePart = pickedId.includes(" ") ? pickedId.substring(pickedId.indexOf(" ") + 1) : "";
      const words = rows
          .filter((r) => rowsToArr(r)[colID]?.toString().trim() === pickedId)
          .map((r) => rowsToArr(r)[colWord])
          .filter(Boolean);
      return { fullId: pickedId, lessonName: namePart.trim() || pickedId, words };
  }
  async function loadTodayMissionForQuiz() {
      const { rows, colID, colWord } = await ensureVocabRows();
      const iso = new Date().toISOString().split("T")[0];
      const passedMaps = JSON.parse(localStorage.getItem("pkm_passed_maps")) || [];
      let lichData = {};
      try {
          const { db, doc, getDoc } = await getFirebaseRefs();
          const snap = await getDoc(doc(db, "lich", realTrainerClass));
          if (snap.exists()) lichData = snap.data();
      } catch (e) {
          console.warn("⚠️ [Garden] Không tải được lịch học hôm nay:", e);
      }
      const entry = lichData[iso];
      let mission = null;
      if (entry && entry.code) {
          const preview = buildLessonPreviewByCode(rows, colID, colWord, entry.code);
          if (preview) {
              mission = { id: preview.fullId, type: "quest", class: realTrainerClass };
              localStorage.setItem("selected_lesson_name", preview.lessonName);
          }
      }
      if (!mission) {
          const fill = pickPersonalizedFillLesson(rows, colID, colWord, lichData, passedMaps);
          if (fill) {
              mission = { id: fill.fullId, type: "quest_fill", class: realTrainerClass };
              localStorage.setItem("selected_lesson_name", fill.lessonName);
          }
      }
      if (mission) localStorage.setItem("current_mission", JSON.stringify(mission));
      return !!mission;
  }

  // ===== 2. STATE =====

  /* ============ TIỀN TỆ ============ */
  const round1 = n => Math.round(n * 10) / 10;
  const getDV = () => parseFloat(localStorage.getItem('pkm_global_dv')) || 0;
  const getEXP = () => parseFloat(localStorage.getItem('pkm_global_exp')) || 0;
  const refreshHud = () => { if (window.PkmTown && PkmTown.refreshProfile) PkmTown.refreshProfile(); };
  function addCurrency(dv, exp) {
    if (dv) localStorage.setItem('pkm_global_dv', round1(getDV() + dv));
    if (exp) localStorage.setItem('pkm_global_exp', round1(getEXP() + exp));
    refreshHud();
  }
  const toast = m => { if (window.PkmTown && PkmTown.toast) PkmTown.toast(m); else console.log('[Garden]', m); };

  /* ============ TRẠNG THÁI + CHUYỂN DỮ LIỆU BẢN CŨ ============ */
  let S = { v: 2, plant: null, animal: null, fish: null };
  const saveState = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(S));
  const cleanEnt = e => e && e.tierId ? { tierId: e.tierId, boughtAt: e.boughtAt || Date.now(), activatedAt: e.activatedAt || null, lastCareAt: e.lastCareAt || null, pausedMs: e.pausedMs || 0, readyAt: e.readyAt || null } : null;

  function migrateOld(raw) {
    const st = { v: 2, plant: null, animal: null, fish: null };
    const firstRun = localStorage.getItem(FLAG_KEY) !== '1';   // chỉ hoàn trả đúng 1 lần
    let dv = 0, exp = 0; const notes = [];
    const map = { plant: raw.lands, animal: raw.barn, fish: raw.pond };
    KIND_LIST.forEach(kind => {
      const alive = (Array.isArray(map[kind]) ? map[kind] : []).filter(e => e && e.tierId && !e.dead);
      st[kind] = cleanEnt(alive[0]);
      if (firstRun) alive.slice(1).forEach(e => { const t = findTier(kind, e.tierId); if (t) { dv += costOf(t); notes.push('ô thừa: ' + t.nameVN); } });
    });
    if (firstRun) {
      const tools = raw.tools || {}; let n = 0; Object.values(tools).forEach(q => { n += Number(q) || 0; });
      if (n) { exp += round1(n * 0.1); notes.push(n + ' công cụ'); }
      let wh = null; try { wh = JSON.parse(localStorage.getItem(WH_KEY) || 'null'); } catch (e) { }
      if (wh) {
        Object.entries(wh.raw || {}).forEach(([id, q]) => { const t = findAnyTier(id); if (t) dv += round1(t.harvestDV * 0.6) * q; });
        Object.entries(wh.processed || {}).forEach(([rid, q]) => {
          const m = /^(.+)_r(\d)$/.exec(rid), t = m && findAnyTier(m[1]); if (!t) return;
          const mult = m[2] === '1' ? 1 : 2; dv += t.harvestDV * (1.6 + mult) * q; exp += t.harvestEXP * (1.6 + mult) * q;
        });
        if (Object.keys(wh.raw || {}).length || Object.keys(wh.processed || {}).length) notes.push('hàng trong kho');
        localStorage.setItem(WH_KEY, JSON.stringify({ raw: {}, processed: {} }));
      }
      dv = round1(dv); exp = round1(exp);
      if (dv || exp) {
        addCurrency(dv, exp);
        localStorage.setItem(NOTICE_KEY, JSON.stringify({ dv, exp, notes }));
      }
      localStorage.setItem(FLAG_KEY, '1');
    }
    return st;
  }

  function reload() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch (e) { }
    if (raw && raw.v === 2) S = { v: 2, plant: cleanEnt(raw.plant), animal: cleanEnt(raw.animal), fish: cleanEnt(raw.fish) };
    else if (raw && (Array.isArray(raw.lands) || Array.isArray(raw.barn) || Array.isArray(raw.pond))) { S = migrateOld(raw); saveState(); }
    else S = { v: 2, plant: null, animal: null, fish: null };
  }

  /* ============ VÒNG ĐỜI: lớn / yếu / chín (KHÔNG chết) ============ */
  function info(kind, ent, now = Date.now()) {
    if (!ent || !ent.tierId) return { status: 'empty' };
    const tier = findTier(kind, ent.tierId); if (!tier) return { status: 'empty' };
    const required = tier.days * DAY_MS;
    if (!ent.activatedAt) return { status: 'seed', tier, progress: 0, health: 100, canCare: true, required, leftMs: required, careInMs: 0 };
    const since = now - ent.lastCareAt, stalled = since > INTERVAL;
    const elapsed = (stalled ? ent.lastCareAt + INTERVAL : now) - ent.activatedAt - (ent.pausedMs || 0);
    if (ent.readyAt || elapsed >= required) return { status: 'ready', tier, progress: 1, health: 100 };
    const health = stalled ? Math.max(0, Math.round(100 * (1 - Math.min(1, (since - INTERVAL) / INTERVAL)))) : 100;
    return {
      status: stalled ? 'weak' : 'growing', tier, progress: Math.min(0.99, elapsed / required), health,
      canCare: since >= INTERVAL - EARLY_GRACE, leftMs: required - elapsed,
      careInMs: Math.max(0, ent.lastCareAt + INTERVAL - EARLY_GRACE - now),
    };
  }
  function applyCare(ent) {
    const now = Date.now();
    if (!ent.activatedAt) { ent.activatedAt = now; ent.pausedMs = 0; ent.lastCareAt = now; return; }
    const since = now - ent.lastCareAt;
    if (since > INTERVAL) ent.pausedMs = (ent.pausedMs || 0) + (since - INTERVAL);   // lúc yếu thì ngừng lớn
    const scheduled = ent.lastCareAt + INTERVAL;
    ent.lastCareAt = now < scheduled ? scheduled : now;                               // chăm sớm: giữ đúng lịch
  }
  function fmt(ms) {
    const m = Math.max(1, Math.ceil(ms / 60000)); if (m < 60) return m + ' phút';
    const h = Math.floor(m / 60); if (h < 24) return h + ' giờ' + (m % 60 ? ' ' + (m % 60) + ' phút' : '');
    return Math.floor(h / 24) + ' ngày' + (h % 24 ? ' ' + (h % 24) + ' giờ' : '');
  }

  /* ============ CÂU HỎI (nạp lười pkm_quiz.js) ============ */
  const G = { busy: false };
  function loadScript(src, type) {
    return new Promise((res, rej) => {
      const s = document.createElement('script'); if (type) s.type = type; s.src = src;
      s.onload = res; s.onerror = () => rej(new Error('không tải được ' + src)); document.head.appendChild(s);
    });
  }
  let quizP = null;
  function ensureQuiz() {
    if (window.QuizManager) return Promise.resolve(true);
    if (!quizP) quizP = (async () => {
      try {
        await loadScript('tacham.js');
        await loadScript('pkm_quiz.js', 'module');
        for (let i = 0; i < 80 && !window.QuizManager; i++) await sleep(100);
        return !!window.QuizManager;
      } catch (e) { console.warn('⚠️ [Garden]', e); quizP = null; return false; }
    })();
    return quizP;
  }
  // Hỏi 1 câu (đúng/sai không ảnh hưởng). Không tải được câu hỏi thì vẫn cho qua.
  async function askOne() {
    const ok = await ensureQuiz();
    if (!ok) { toast('Chưa tải được câu hỏi — vẫn tính là hoàn thành.'); return; }
    try {
      const hasMission = await loadTodayMissionForQuiz();
      if (hasMission) { const ready = await window.QuizManager.prepareData(); if (ready) { window.QuizManager.loadLevel(); window.QuizManager.initSkillPools(); } }
    } catch (e) { console.warn('⚠️ [Garden] Không chuẩn bị được câu hỏi hôm nay:', e); }
    await new Promise(resolve => {
      let done = false; const fin = () => { if (!done) { done = true; resolve(); } };
      setTimeout(fin, 90000);       // an toàn: không khóa màn hình mãi
      window.QuizManager.ask(fin);
    });
  }

  /* ============ HÀNH ĐỘNG ============ */
  function fx(kind, text) {
    const z = $('#zone-' + kind); if (!z) return;
    const el = document.createElement('div'); el.className = 'fx'; el.textContent = text; z.appendChild(el);
    setTimeout(() => el.remove(), 1600);
  }
  function buy(kind, id) {
    const t = findTier(kind, id); if (!t) return;
    const cost = costOf(t);
    if (getDV() < cost) return toast(`Không đủ ${cost} Danh Vọng.`);
    addCurrency(-cost, 0);
    S[kind] = { tierId: id, boughtAt: Date.now(), activatedAt: null, lastCareAt: null, pausedMs: 0, readyAt: null };
    saveState(); closePicker(); render();
    toast(`Đã chọn ${t.nameVN}! Chạm vào để chăm sóc và bắt đầu.`);
  }
  async function care(kind) {
    G.busy = true;
    try {
      await askOne();
      reload(); const ent = S[kind], inf = info(kind, ent);
      if (inf.status === 'empty' || inf.status === 'ready') return;
      applyCare(ent); saveState(); render();
      fx(kind, '💧✨'); toast('Chăm sóc xong! Tiếp tục lớn nhé 🌱');
    } finally { G.busy = false; }
  }
  async function harvest(kind) {
    G.busy = true;
    try {
      await askOne();
      reload(); const ent = S[kind], inf = info(kind, ent);
      if (inf.status !== 'ready') return;
      const t = inf.tier;
      addCurrency(t.harvestDV, t.harvestEXP);
      S[kind] = null; saveState(); render();
      fx(kind, `+${t.harvestDV} DV  +${t.harvestEXP} EXP`);
      toast(`Thu hoạch ${t.nameVN}: +${t.harvestDV} DV, +${t.harvestEXP} EXP 🎉`);
    } finally { G.busy = false; }
  }
  async function tap(kind) {
    if (G.busy || !KINDS[kind]) return;
    reload();
    const inf = info(kind, S[kind]);
    if (inf.status === 'empty') return openPicker(kind);
    if (inf.status === 'ready') return harvest(kind);
    if (!inf.canCare) return toast(`Hôm nay đã chăm rồi. Quay lại sau ${fmt(inf.careInMs)} nhé!`);
    return care(kind);
  }

  /* ============ CHỌN GIỐNG ============ */
  function iconHTML(kind, t) {
    return kind === 'plant' ? `<span class="pi-ic">${t.growEmoji}</span>` : `<img class="pi-ic" src="${aniUrl(t)}" alt="" onerror="this.style.visibility='hidden'">`;
  }
  function openPicker(kind) {
    G.busy = true;
    const ov = $('#pick-overlay'); if (!ov) { G.busy = false; return; }
    $('#pick-title').textContent = KINDS[kind].pick;
    $('#pick-dv').textContent = fmtNum(getDV());
    $('#pick-list').innerHTML = KINDS[kind].tiers.map(t => {
      const cost = costOf(t), can = getDV() >= cost;
      return `<button class="pick-item ${can ? '' : 'off'}" data-id="${t.id}">${iconHTML(kind, t)}
        <span class="pi-main"><b>${t.name} · ${t.nameVN}</b><small>⏱ ${t.days} ngày · thu về +${t.harvestDV} DV, +${t.harvestEXP} EXP</small></span>
        <span class="pi-cost">${cost} DV</span></button>`;
    }).join('');
    $('#pick-list').querySelectorAll('.pick-item').forEach(b => b.onclick = () => buy(kind, b.dataset.id));
    ov.classList.add('open');
  }
  function closePicker() { const ov = $('#pick-overlay'); if (ov) ov.classList.remove('open'); G.busy = false; }
  const fmtNum = n => Number.isInteger(n) ? n : n.toFixed(1);
  (function bindPicker() {
    const ov = $('#pick-overlay'); if (!ov) return;
    $('#pick-close').addEventListener('click', closePicker);
    ov.addEventListener('click', e => { if (e.target === ov) closePicker(); });
  })();

  /* ============ HIỂN THỊ ============ */
  const lastHTML = {};
  function slotHTML(kind, inf) {
    if (inf.status === 'empty') return `<div class="slot empty"><div class="plus">＋</div><div class="chip">${KINDS[kind].pick}</div></div>`;
    const t = inf.tier, weak = inf.status === 'weak', ready = inf.status === 'ready';
    let visual;
    if (kind === 'plant') {
      const em = (inf.status === 'seed' || inf.progress < 0.5) ? t.emoji : t.growEmoji;
      visual = `<div class="crops ${weak ? 'weak' : ''} ${ready ? 'ready' : ''}">${Array(12).fill('<i>' + em + '</i>').join('')}</div>`;
    } else {
      visual = `<div class="roam ${weak ? 'weak' : ''} ${ready ? 'ready' : ''}"><img src="${aniUrl(t)}" alt="" onerror="this.style.visibility='hidden'"></div>`;
    }
    let status = '';
    if (ready) status = `<div class="chip ready">✋ Thu hoạch! +${t.harvestDV} DV +${t.harvestEXP} EXP</div>`;
    else if (inf.status === 'seed') status = `<div class="chip care">💧 Chạm để chăm sóc &amp; bắt đầu</div>`;
    else {
      const pct = weak ? inf.health : Math.round(inf.progress * 100);
      status = `<div class="bar ${weak ? 'weak' : ''}"><i style="width:${pct}%"></i></div>
        <div class="chip ${weak || inf.canCare ? 'care' : ''}">${weak ? '😵 Yếu — chăm sóc ngay!' : inf.canCare ? '💧 Đến giờ chăm sóc!' : '⏳ Còn ' + fmt(inf.leftMs)}</div>`;
    }
    return `<div class="slot">${visual}<div class="nm2">${t.name} · ${t.nameVN}</div>${status}</div>`;
  }
  function render() {
    reload();
    KIND_LIST.forEach(kind => {
      const z = $('#zone-' + kind); if (!z) return;
      let box = z.querySelector('.slot-wrap'); if (!box) { box = document.createElement('div'); box.className = 'slot-wrap'; z.prepend(box); }
      const html = slotHTML(kind, info(kind, S[kind]));
      if (lastHTML[kind] !== html) { box.innerHTML = html; lastHTML[kind] = html; }
    });
    refreshBadges();
  }
  // Báo trên khu vườn thu nhỏ ở thị trấn: có gì cần chăm / thu hoạch không
  function refreshBadges() {
    let alert = false;
    KIND_LIST.forEach(kind => {
      const inf = info(kind, S[kind]);
      const st = inf.status === 'ready' ? 'ready' : ((inf.status === 'seed' || inf.status === 'growing' || inf.status === 'weak') && inf.canCare ? 'care' : '');
      const z = $('#scene-farm #zone-' + kind), m = $('#scene-town .garden ' + KINDS[kind].zone);
      [z, m].forEach(el => { if (el) { if (st) el.dataset.st = st; else delete el.dataset.st; } });
      if (st) alert = true;
    });
    const g = $('#scene-town .garden'); if (g) { if (alert) g.dataset.alert = '1'; else delete g.dataset.alert; }
  }

  function showMigrationNotice() {
    let n = null; try { n = JSON.parse(localStorage.getItem(NOTICE_KEY) || 'null'); } catch (e) { }
    if (!n || !window.PkmTown || !PkmTown.openDlg) return;
    localStorage.removeItem(NOTICE_KEY);
    PkmTown.openDlg({
      icon: '🌾', name: 'Khu vườn đã nâng cấp',
      en: 'Your garden has been upgraded. Items from the old garden were converted for you.',
      vn: `Vườn giờ đơn giản hơn: mỗi khu 1 ô, bấm là chăm sóc/thu hoạch. Phần cũ đã được hoàn lại: +${n.dv || 0} DV, +${n.exp || 0} EXP${n.notes && n.notes.length ? ' (' + n.notes.join(', ') + ')' : ''}.`,
      choices: [{ en: 'OK', vn: 'Đã hiểu', cls: 'confirm', fn: () => PkmTown.closeDlg() }],
    });
  }

  /* ============ KHỞI ĐỘNG ============ */
  reload(); refreshBadges();
  setInterval(() => { const f = $('#scene-farm'); if (f && !f.hidden && !G.busy) render(); else refreshBadges(); }, 20000);
  window.addEventListener('load', () => setTimeout(() => { refreshHud(); showMigrationNotice(); }, 1200));
  window.PkmGarden = { tap, render, refreshBadges, get busy() { return G.busy; }, _info: kind => info(kind, S[kind]), _state: () => JSON.parse(JSON.stringify(S)) };
})();