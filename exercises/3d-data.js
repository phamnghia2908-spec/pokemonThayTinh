/**
 * 3d-data.js — Dữ liệu cho bản đồ 3D: danh sách bài theo lớp (Google Sheets), bài hôm nay
 * (lịch Firebase), tiến độ (pkm_passed_maps), đội hình (pkm_inventory).
 * Cách đọc mã bài, chọn Pokémon cho từng bài, gom Boss… GIỮ ĐÚNG như pkm_map.js để
 * bản 3D và bản cũ dùng chung tiến độ.
 */

// Lớp 1 đã gộp vào lớp 2 → bản đồ 3D có 5 vùng: lớp 2–6
export const REGIONS = {
  '2': { name: 'Kanto',  biome: 'Làng Đồng Cỏ' },
  '3': { name: 'Hoenn',  biome: 'Bờ Biển Nhiệt Đới' },
  '4': { name: 'Sinnoh', biome: 'Núi Tuyết' },
  '5': { name: 'Unova',  biome: 'Hẻm Núi Đá Đỏ' },
  '6': { name: 'Kalos',  biome: 'Vườn Hoa Thần Tiên' },
};
export const ALL_CLASSES = Object.keys(REGIONS);

const rowsToArr = r => Array.isArray(r) ? r : Object.values(r);

export function normalizeId(idStr) {
  if (!idStr || typeof idStr !== 'string') return 0;
  const parts = idStr.split('-');
  if (parts.length < 2) return 0;
  return (parseInt(parts[0], 10) || 0) * 1000 + (parseInt(parts[1], 10) || 0) * 10 + (parseInt(parts[2], 10) || 0);
}
export function extractCodeFromTitle(title) {
  if (!title || typeof title !== 'string') return '';
  const p = title.trim().split(/[-\s.]+/);
  if (p.length >= 3 && /^\d+$/.test(p[0]) && /^\d+$/.test(p[1]) && /^\d+$/.test(p[2])) return p[0] + p[1] + p[2];
  return '';
}

let _rowsP = null;
export function ensureVocabRows() {
  if (_rowsP) return _rowsP;
  _rowsP = (async () => {
    let rows;
    const cached = sessionStorage.getItem('allVocabData');
    if (cached) rows = JSON.parse(cached);
    else {
      const res = await fetch(window.SHEET_URL);
      const json = await res.json();
      rows = json.data || json;
      try { sessionStorage.setItem('allVocabData', JSON.stringify(rows)); } catch (e) { /* quá lớn */ }
    }
    const colID = (window.COLS_URL?.ID !== undefined) ? window.COLS_URL.ID : 1;
    const colWord = (window.COLS_URL?.WORD !== undefined) ? window.COLS_URL.WORD : 2;
    return { rows, colID, colWord };
  })();
  _rowsP.catch(() => { _rowsP = null; });
  return _rowsP;
}

export const getPassed = () => { try { return JSON.parse(localStorage.getItem('pkm_passed_maps')) || []; } catch (e) { return []; } };
export const trainerClass = () => {
  const c = (localStorage.getItem('trainerClass') || '2').trim();
  return REGIONS[c] ? c : (parseInt(c, 10) > 6 ? '6' : '2');      // lớp 1 → bản đồ lớp 2
};

/**
 * Danh sách "điểm" trên bản đồ của 1 lớp, đúng thứ tự như pkm_map.js:
 * mỗi bài (VD "3-04-1 Colors") là 1 con quái, cứ hết nhóm bài chia hết cho 5 thì có 1 Boss.
 */
export async function loadLessons(classNum) {
  const { rows, colID, colWord } = await ensureVocabRows();
  const ids = [...new Set(
    rows.map(r => rowsToArr(r)[colID]?.toString().trim()).filter(id => id && id.startsWith(classNum + '-'))
  )].sort((a, b) => normalizeId(a) - normalizeId(b));

  const wordsOf = new Map();
  for (const r of rows) {
    const d = rowsToArr(r);
    const id = d[colID]?.toString().trim();
    if (!id || !id.startsWith(classNum + '-')) continue;
    const w = d[colWord];
    if (!w) continue;
    if (!wordsOf.has(id)) wordsOf.set(id, []);
    const list = wordsOf.get(id);
    if (!list.includes(w)) list.push(w);
  }

  const nodes = [];
  let no = 0;
  ids.forEach((id, index) => {
    const head = id.split(' ')[0].split('-');
    const lessonNum = parseInt(head[1], 10) || 0;
    const partNum = parseInt(head[2], 10) || 0;
    const name = (id.includes(' ') ? id.substring(id.indexOf(' ') + 1) : '').trim() || id;
    no++;
    nodes.push({
      id, type: 'island', class: classNum, no, lessonNum, partNum, name,
      code: `${lessonNum}-${partNum}`,
      words: wordsOf.get(id) || [],
      pokeId: (parseInt(classNum, 10) * 100) + lessonNum * 10 + partNum,   // giống pkm_map.js
    });
    const nextId = ids[index + 1];
    const isLastOfGroup = !nextId || nextId.split('-')[1] !== head[1];
    if (lessonNum % 5 === 0 && isLastOfGroup) {
      nodes.push({
        id: `BOSS-${classNum}-${lessonNum}`, type: 'boss', class: classNum, isBossNode: true,
        range: `${lessonNum - 4}-${lessonNum}`, name: `Trùm bài ${lessonNum - 4}–${lessonNum}`,
        pokeId: 0, words: [],
      });
    }
  });
  // Trùm: lấy Pokémon NẰM TIẾP trong dải ID của lớp, không trùng con nào đang làm quái bài.
  // Ưu tiên số đuôi 9, 8, 7… của nhóm bài đó (VD lớp 3 sau bài 5 → 359), hết thì dò tiếp lên.
  const used = new Set(nodes.filter(n => n.type === 'island').map(n => n.pokeId));
  nodes.filter(n => n.type === 'boss').forEach(n => {
    const L = parseInt(n.range.split('-')[1], 10);
    const base = parseInt(classNum, 10) * 100 + L * 10;
    let id = 0;
    for (const d of [9, 8, 7, 6, 5, 4]) if (!used.has(base + d)) { id = base + d; break; }
    for (let k = base + 10; !id && k < base + 200; k++) if (!used.has(k)) id = k;
    n.pokeId = Math.min(1025, id || base + 9);
    used.add(n.pokeId);
  });
  data_cache.set(classNum, { nodes, ids, rows, colID, colWord });
  return { nodes, ids, rows, colID, colWord };
}
const data_cache = new Map();

/** Quái nhỏ: loài trong dải ID của lớp (cls*100 … cls*100+99) mà không trùng quái bài/Trùm */
export function miniPool(classNum, nodes) {
  const used = new Set(nodes.map(n => n.pokeId));
  const base = parseInt(classNum, 10) * 100, out = [];
  for (let id = base; id < base + 100; id++) if (id > 0 && !used.has(id)) out.push(id);
  return out.length ? out : [base + 1];
}

/** Từ vựng ngẫu nhiên trong toàn lớp (cho quái nhỏ): chọn 1 bài bất kỳ có từ */
export function randomLessonNode(nodes) {
  const pool = nodes.filter(n => n.type === 'island' && n.words.length >= 4);
  return pool[Math.floor(Math.random() * pool.length)] || nodes.find(n => n.type === 'island');
}

/** Từ vựng cho Boss: mỗi bài trong khoảng lấy ngẫu nhiên 1 từ (giống pkm_map.js) */
export function buildBossVocab(data, node) {
  const { rows, colID, colWord, ids } = data;
  const [a, b] = node.range.split('-').map(n => parseInt(n, 10));
  const wordList = [], bossItems = [];
  for (let L = a; L <= b; L++) {
    const ofLesson = ids.filter(id => { const p = id.split(' ')[0].split('-'); return p[0] === node.class && parseInt(p[1], 10) === L; });
    const items = [];
    ofLesson.forEach(fullId => rows.forEach(r => {
      const d = rowsToArr(r);
      if (d[colID]?.toString().trim() === fullId.trim() && d[colWord]) items.push({ lessonId: fullId, word: d[colWord] });
    }));
    if (!items.length) continue;
    const pick = items[Math.floor(Math.random() * items.length)];
    wordList.push(pick.word); bossItems.push(pick);
  }
  return { wordList, bossItems };
}

/** Bài hôm nay: theo lịch Firebase (lich/<lớp>/<ngày>.code); không có lịch → bài đầu tiên chưa làm */
export async function findTodayId(nodes, classNum) {
  const iso = new Date().toISOString().split('T')[0];
  try {
    const { initializeApp, getApps } = await import('https://www.gstatic.com/firebasejs/10.5.0/firebase-app.js');
    const { getFirestore, doc, getDoc } = await import('https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js');
    const cfg = {
      apiKey: 'AIzaSyBQ1pPmSdBV8M8YdVbpKhw_DOetmzIMwXU', authDomain: 'lop-hoc-thay-tinh.firebaseapp.com',
      projectId: 'lop-hoc-thay-tinh', storageBucket: 'lop-hoc-thay-tinh.firebasestorage.app',
      messagingSenderId: '391812475288', appId: '1:391812475288:web:ca4c275ac776d69deb23ed',
    };
    const app = getApps().length ? getApps()[0] : initializeApp(cfg);
    const snap = await Promise.race([
      getDoc(doc(getFirestore(app), 'lich', classNum)),
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 5000)),
    ]);
    const entry = snap.exists() ? snap.data()[iso] : null;
    if (entry && entry.code) {
      const hit = nodes.find(n => n.type === 'island' && extractCodeFromTitle(n.id) === entry.code);
      if (hit) return hit.id;
    }
  } catch (e) { console.warn('[3D] Không đọc được lịch học:', e.message || e); }
  const passed = getPassed();
  const firstTodo = nodes.find(n => n.type === 'island' && !passed.includes(n.id));
  return (firstTodo || nodes[0])?.id || null;
}

/** Ghi current_mission + từ vựng giống pkm_map.js trước khi vào trận */
export function setMission(node, data) {
  if (node.type === 'boss') {
    const { wordList, bossItems } = buildBossVocab(data, node);
    const name = `TRÙM CUỐI (Ôn tập bài ${node.range})`;
    localStorage.setItem('selected_lesson_name', name);
    localStorage.setItem('current_mission', JSON.stringify({ id: node.id, type: 'boss', class: node.class, range: node.range, isBoss: true, bossItems }));
    localStorage.setItem('wordBank', JSON.stringify(wordList));
    return wordList;
  }
  localStorage.setItem('selected_lesson_name', node.name);
  localStorage.setItem('current_mission', JSON.stringify({ id: node.id, type: 'island', class: node.class }));
  localStorage.setItem('wordBank', JSON.stringify(node.words));
  return node.words;
}

/** Đội hình (tối đa 3, theo position) */
export function getTeam() {
  let inv = [];
  try { inv = JSON.parse(localStorage.getItem('pkm_inventory')) || []; } catch (e) { inv = []; }
  return inv.filter(p => p.inTeam && (!p.position || p.position <= 3)).sort((a, b) => (a.position || 0) - (b.position || 0));
}

/** Thông tin hệ + tên của 1 Pokémon (PokeAPI), có cache localStorage */
export async function pokeInfo(id) {
  const KEY = 't3d_pinfo2_' + id;
  try { const c = JSON.parse(localStorage.getItem(KEY)); if (c) return c; } catch (e) { /* */ }
  try {
    const res = await fetch(`https://pokeapi.co/api/v2/pokemon/${id}`);
    const d = await res.json();
    const info = {
      name: d.name.charAt(0).toUpperCase() + d.name.slice(1),
      type: d.types?.[0]?.type?.name || 'normal',
      height: d.height || 10,
      stats: Object.fromEntries((d.stats || []).map(x => [x.stat.name, x.base_stat])),
    };
    localStorage.setItem(KEY, JSON.stringify(info));
    return info;
  } catch (e) { return { name: 'Pokémon #' + id, type: 'normal', height: 10, stats: {} }; }
}
