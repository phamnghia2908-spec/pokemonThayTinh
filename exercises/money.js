// =============== Firebase import & config ===============
import { initializeApp, getApp } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-app.js";
import { getFirestore, doc, getDoc, getDocs, collection, writeBatch } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCCVdzWiiFvcWiHVJN-x33YKarsjyziS8E",
  authDomain: "pokemon-capture-10d03.firebaseapp.com",
  projectId: "pokemon-capture-10d03",
  storageBucket: "pokemon-capture-10d03.firebasestorage.app",
  messagingSenderId: "1068125543917",
  appId: "1:1068125543917:web:57de4365ee56729ea8dbe4"
};
let app; try { app = initializeApp(firebaseConfig); } catch { app = getApp(); }
const db = getFirestore(app);

// =============== Google Sheet config ===============
const SHEET_ID = "1RRnMZJJd6U8_gQp80k5S_w7Li58nEts2mT5Nxg7CPIQ";
const CLASS_LIST = ["1", "2", "3", "4", "5", "6"];   // lớp nào không có sheet thì tự bỏ qua

/*
 * CẤU TRÚC DỮ LIỆU FIRESTORE (giữ nguyên như cũ):
 *   money/{lớp}-{tháng}-{năm}   : { <nickname>: {realName, nickname, parentName, heSo, totalX…, totalMoney, paid, paidDate, daysISO, order}, _summary: {...} }
 *   parents/{nickname}-{lớp}     : { realName, nickname, parentName, class, "<tháng>-<năm>": {...cùng dữ liệu...} }
 *
 * LƯỢT ĐỌC / GHI:
 *   - Tổng hợp: 1 lượt đọc / lớp / tháng; chỉ GHI học sinh có thay đổi (ghi theo lô cho nhanh).
 *   - Thống kê: đọc toàn bộ collection money 1 lần (mỗi lớp-tháng = 1 lượt), sau đó đổi cách xem /
 *     bấm chi tiết KHÔNG tốn thêm lượt nào. Đánh dấu nộp = 2 lượt ghi.
 */

// =============== Helpers ===============
const esc = t => String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const vnd = n => (Number(n) || 0).toLocaleString("vi-VN");

async function fetchSheetValues(sheetName) {
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&headers=0&sheet=${encodeURIComponent(sheetName)}`;
  // Cầu chì mạng: Google Sheets chậm/giới hạn tốc độ thì báo lỗi sau 15 giây thay vì treo mãi
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);
  let res;
  try {
    res = await fetch(url, { signal: controller.signal });
  } catch (e) {
    throw new Error(`Không tải được sheet "${sheetName}" (mạng chậm hoặc bị chặn): ${e.message}`);
  } finally {
    clearTimeout(timeoutId);
  }
  const text = await res.text();
  let cleaned = text.replace(/^\)\]\}'\s*\n?/, "");
  if (cleaned.includes("google.visualization.Query.setResponse(")) {
    const start = cleaned.indexOf("(") + 1;
    const end = cleaned.lastIndexOf(")");
    cleaned = cleaned.substring(start, end);
  }
  const obj = JSON.parse(cleaned);
  if (!obj.table) throw new Error(`Không có sheet "${sheetName}"`);
  return obj.table.rows.map(r => r.c.map(c => (c?.v != null ? String(c.v) : "")));
}

function normalizeNickname(raw) {
  return String(raw || "").toLowerCase().trim().replace(/^[\s,.;]+|[\s,.;]+$/g, "").replace(/\s+/g, " ");
}
function ddmmyyyyToISO(dateStr) {
  const m = String(dateStr).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}
function isoToDDMMYYYY(isoStr) {
  if (!isoStr) return "";
  const [y, m, d] = isoStr.split("-");
  return `${d}/${m}/${y}`;
}
// Ngày theo giờ Việt Nam (toISOString dùng giờ quốc tế → trước 7h sáng bị lùi 1 ngày)
function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Parse ngày từ header (Date(YYYY,MM,DD) của GViz, dd/mm/yyyy, dd/mm) -> ISO YYYY-MM-DD
function parseHeaderDateToISO(cellText, fallbackYear) {
  const s = String(cellText || "").trim();
  let m = s.match(/^Date\((\d{4}),\s*(\d{1,2}),\s*(\d{1,2})\)$/);
  if (m) return `${m[1]}-${String(Number(m[2]) + 1).padStart(2, "0")}-${String(Number(m[3])).padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})\/(\d{1,2})$/);
  if (m && fallbackYear) return `${fallbackYear}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return null;
}

function normalizeMark(raw) {
  const s = String(raw || "").toLowerCase().trim();
  const noSpace = s.replace(/\s+/g, "");
  if (noSpace === "x") return "x";
  if (noSpace === "1/2x" || noSpace === "0.5x" || s === "half" || s === "nửa" || s === "½x") return "half";
  if (noSpace === "cp") return "cp";
  if (noSpace === "kp" || noSpace === "k") return "kp";
  return noSpace.length ? "other" : "";
}

function parseAnyDateToISO(val, fallbackYear) {
  if (!val) return null;
  const s = String(val).trim();
  let m = s.match(/^Date\((\d{4}),(\d{1,2}),(\d{1,2})\)$/);
  if (m) return `${m[1]}-${String(Number(m[2]) + 1).padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/);
  if (m) return `${m[3] || fallbackYear}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return null;
}

// =============== Tìm cột nộp tiền ở dòng 1 ===============
function findPaidColIndexFromLine1(headerLine1, month, year) {
  let paidColIndex = null;
  headerLine1.forEach((cell, idx) => {
    const iso = parseHeaderDateToISO(cell, year);
    if (!iso) return;
    const [y, m] = iso.split("-").map(Number);
    if (y === Number(year) && m === Number(month)) paidColIndex = idx;
  });
  return paidColIndex;
}
// Quét TOÀN BỘ dòng 1 để tìm mọi tháng/năm đã có cột nộp tiền (dùng cho "Tổng hợp tất cả")
function findAllPaidMonthsFromLine1(headerLine1, fallbackYear) {
  const seen = new Set(), months = [];
  headerLine1.forEach(cell => {
    const iso = parseHeaderDateToISO(cell, fallbackYear);
    if (!iso) return;
    const [y, m] = iso.split("-").map(Number);
    const key = `${m}-${y}`;
    if (!seen.has(key)) { seen.add(key); months.push({ month: m, year: y }); }
  });
  months.sort((a, b) => (a.year - b.year) || (a.month - b.month));
  return months;
}

// =============== So sánh dữ liệu (bỏ qua "order", mảng không lệ thuộc thứ tự) ===============
function isEqualSmart(a, b) {
  const omitOrder = obj => { if (!obj || typeof obj !== "object") return obj; const { order, ...rest } = obj; return rest; };
  const normalizeVal = v => {
    if (Array.isArray(v)) return [...v].sort();
    if (typeof v === "string" && v.trim() !== "" && !isNaN(Number(v))) return Number(v);
    return v === undefined ? null : v;
  };
  const A = omitOrder(a), B = omitOrder(b);
  const keys = new Set([...Object.keys(A || {}), ...Object.keys(B || {})]);
  for (const k of keys) {
    const va = normalizeVal(A?.[k]), vb = normalizeVal(B?.[k]);
    if (typeof va === "object" && va !== null && !Array.isArray(va) && typeof vb === "object" && vb !== null && !Array.isArray(vb)) {
      const subKeys = new Set([...Object.keys(va), ...Object.keys(vb)]);
      for (const sk of subKeys) if (JSON.stringify(normalizeVal(va[sk])) !== JSON.stringify(normalizeVal(vb[sk]))) return false;
    } else if (JSON.stringify(va) !== JSON.stringify(vb)) return false;
  }
  return true;
}

// =============== Bộ nhớ tạm các tài liệu money đã đọc (đỡ đọc lại) ===============
const CACHE = new Map();   // "lớp-tháng-năm" -> { cls, month, year, data }
const docId = (cls, month, year) => `${cls}-${Number(month)}-${Number(year)}`;
function parseDocId(id) {
  const m = /^(.+)-(\d{1,2})-(\d{4})$/.exec(id);
  return m ? { cls: m[1], month: Number(m[2]), year: Number(m[3]) } : null;
}
function cachePut(id, data) {
  const p = parseDocId(id); if (!p) return;
  CACHE.set(id, { ...p, data });
}
async function getMoneyDoc(cls, month, year, fresh = false) {
  const id = docId(cls, month, year);
  if (!fresh && CACHE.has(id)) return CACHE.get(id).data;
  if (!fresh && Stats.loaded) return null;                          // đã tải toàn bộ thống kê → không có nghĩa là chưa tổng hợp
  const snap = await getDoc(doc(db, "money", id));
  if (!snap.exists()) { CACHE.delete(id); return null; }
  const data = snap.data();
  cachePut(id, data);
  return data;
}

// Học sinh trong 1 tài liệu money (bỏ _summary) — luôn tính lại tổng từ từng học sinh cho chắc đúng
const studentsOf = data => Object.entries(data || {}).filter(([k, v]) => k !== "_summary" && v && typeof v === "object" && "totalMoney" in v);
function totalsFromDoc(data) {
  let totalClassMoney = 0, totalPaid = 0, totalUnpaid = 0, nPaid = 0, nUnpaid = 0;
  for (const [, v] of studentsOf(data)) {
    const m = Number(v.totalMoney) || 0;
    totalClassMoney += m;
    if (v.paid) { totalPaid += m; nPaid++; } else { totalUnpaid += m; if (m > 0) nUnpaid++; }
  }
  return { totalClassMoney, totalPaid, totalUnpaid, nPaid, nUnpaid };
}
function rowsFromDoc(data) {
  return studentsOf(data).map(([nick, v]) => ({
    order: v.order || 9999, realName: v.realName || "", nickname: v.nickname || nick, parentName: v.parentName || "",
    heSo: v.heSo ?? "", totalX: v.totalX || 0, totalHalf: v.totalHalf || 0, totalCP: v.totalCP || 0, totalKP: v.totalKP || 0,
    totalOther: v.totalOther || 0, totalMoney: v.totalMoney || 0, paid: !!v.paid, paidDate: v.paidDate || null,
  })).sort((a, b) => a.order - b.order);
}
const summaryOnly = t => ({ totalClassMoney: t.totalClassMoney, totalPaid: t.totalPaid, totalUnpaid: t.totalUnpaid });

// Ghi theo lô (tối đa 450 thao tác / lô) — số lượt ghi không đổi nhưng chạy nhanh hơn nhiều
async function commitOps(ops) {
  for (let i = 0; i < ops.length; i += 450) {
    const b = writeBatch(db);
    ops.slice(i, i + 450).forEach(([ref, obj]) => b.set(ref, obj, { merge: true }));
    await b.commit();
  }
}

// =============== Tổng hợp 1 lớp – 1 tháng (chỉ ghi khi có thay đổi) ===============
async function summarizeClassMonth(className, month, year, preloadedValues = null) {
  const values = preloadedValues || await fetchSheetValues(className);
  if (values.length < 4) throw new Error("Sheet thiếu dữ liệu (cần >= 4 dòng)");

  const headerLine1 = values[0], headerLine2 = values[1];
  const paidColIndex = findPaidColIndexFromLine1(headerLine1, month, year);
  if (paidColIndex === null) throw new Error(`Không tìm thấy cột nộp tiền cho tháng ${month}/${year}`);

  const dayCols = [];
  headerLine2.forEach((cell, idx) => {
    const iso = parseHeaderDateToISO(cell, year);
    if (!iso) return;
    const [y, m] = iso.split("-").map(Number);
    if (y === Number(year) && m === Number(month)) dayCols.push({ idx, iso });
  });

  const id = docId(className, month, year);
  const moneyRef = doc(db, "money", id);
  const oldMoneyData = (await getMoneyDoc(className, month, year, true)) || {};   // 1 lượt đọc

  const rowsOut = [], changed = {}, ops = [];
  for (let r = 3; r < values.length; r++) {
    const row = values[r];
    const realName = row[1] || "", parentName = row[2] || "";
    const heSo = parseFloat(row[3] || 0);
    const nickname = normalizeNickname(row[4] || "");
    if (!nickname) continue;

    let totalX = 0, totalHalf = 0, totalCP = 0, totalKP = 0, totalOther = 0;
    const daysISO = { x: [], half: [], cp: [], kp: [], other: [] };
    dayCols.forEach(({ idx, iso }) => {
      const mark = normalizeMark(row[idx]);
      if (mark === "x") { totalX++; daysISO.x.push(iso); }
      else if (mark === "half") { totalHalf++; daysISO.half.push(iso); }
      else if (mark === "cp") { totalCP++; daysISO.cp.push(iso); }
      else if (mark === "kp") { totalKP++; daysISO.kp.push(iso); }
      else if (mark === "other") { totalOther++; daysISO.other.push(iso); }
    });
    const totalMoney = Math.round((totalX + 0.5 * totalHalf) * heSo);
    const isoPaid = parseAnyDateToISO(row[paidColIndex] || "", year);

    const newData = {
      order: r, realName, nickname, parentName, heSo,
      totalX, totalHalf, totalCP, totalKP, totalOther,
      totalMoney, paid: !!isoPaid, paidDate: isoPaid || null, daysISO,
    };
    if (!isEqualSmart(newData, oldMoneyData[nickname] || {})) {
      changed[nickname] = newData;
      ops.push([doc(db, "parents", `${nickname}-${className}`), { realName, nickname, parentName, class: Number(className), [`${month}-${year}`]: newData }]);
    }
    rowsOut.push(newData);
  }

  const merged = { ...oldMoneyData, ...changed };
  const totals = totalsFromDoc(merged);
  const newSummary = summaryOnly(totals);
  if (!isEqualSmart(newSummary, oldMoneyData._summary || {})) changed._summary = newSummary;
  merged._summary = newSummary;

  if (Object.keys(changed).length > 0) ops.push([moneyRef, changed]);
  if (ops.length) await commitOps(ops);
  cachePut(id, merged);
  Stats.refresh();
  return { rowsOut, totals: newSummary, written: ops.length };
}

// =============== Cập nhật nộp tiền từ sheet (chỉ cột nộp tiền) ===============
async function updatePaymentsFromSheet(className, month, year) {
  const values = await fetchSheetValues(className);
  if (values.length < 4) throw new Error("Sheet thiếu dữ liệu (cần >= 4 dòng)");
  const paidColIndex = findPaidColIndexFromLine1(values[0], month, year);
  if (paidColIndex === null) throw new Error(`Không tìm thấy cột nộp tiền cho tháng ${month}/${year}`);

  const data = await getMoneyDoc(className, month, year, true);
  if (!data) throw new Error(`Chưa có dữ liệu tháng ${month}/${year} của lớp ${className} — bấm "Tổng hợp" trước.`);

  const ops = [], moneyPatch = {};
  let missing = 0;
  for (let r = 3; r < values.length; r++) {
    const nickname = normalizeNickname(values[r][4] || "");
    if (!nickname) continue;
    const cur = data[nickname];
    if (!cur) { missing++; continue; }                         // học sinh mới chưa tổng hợp → bỏ qua, không báo lỗi
    const iso = parseAnyDateToISO(values[r][paidColIndex] || "", year);
    const paid = !!iso, paidDate = iso || null;
    if (!!cur.paid === paid && (cur.paidDate || null) === paidDate) continue;
    cur.paid = paid; cur.paidDate = paidDate;
    moneyPatch[nickname] = { paid, paidDate };
    ops.push([doc(db, "parents", `${nickname}-${className}`), { [`${month}-${year}`]: { paid, paidDate } }]);
  }
  const totals = summaryOnly(totalsFromDoc(data));
  data._summary = totals;
  if (ops.length) { moneyPatch._summary = totals; ops.push([doc(db, "money", docId(className, month, year)), moneyPatch]); await commitOps(ops); }
  cachePut(docId(className, month, year), data);
  Stats.refresh();
  return { rows: rowsFromDoc(data), totals, changed: ops.length ? ops.length - 1 : 0, missing };
}

// =============== Đánh dấu nộp / huỷ nộp 1 học sinh (dùng chung mọi bảng) ===============
async function setPaid(cls, month, year, nick, paid, dateISO) {
  const data = await getMoneyDoc(cls, month, year);
  if (!data || !data[nick]) throw new Error("Không thấy học sinh này trong dữ liệu tháng — bấm \"Tổng hợp\" lại.");
  data[nick] = { ...data[nick], paid: !!paid, paidDate: paid ? dateISO : null };
  const totals = summaryOnly(totalsFromDoc(data));
  data._summary = totals;
  await commitOps([
    [doc(db, "parents", `${nick}-${cls}`), { [`${month}-${year}`]: { paid: !!paid, paidDate: paid ? dateISO : null } }],
    [doc(db, "money", docId(cls, month, year)), { [nick]: { paid: !!paid, paidDate: paid ? dateISO : null }, _summary: totals }],
  ]);
  cachePut(docId(cls, month, year), data);
  Stats.refresh();
  return totals;
}
/** Hỏi ngày nộp rồi đánh dấu. Trả về true nếu đã ghi */
async function askAndToggle(cls, month, year, nick, curPaid) {
  let dateISO = null;
  if (!curPaid) {
    const d = prompt(`Nhập ngày nộp (dd/mm/yyyy) cho "${nick}" — để trống = hôm nay:`);
    if (d === null) return false;                                  // bấm Huỷ
    dateISO = d.trim() ? ddmmyyyyToISO(d.trim()) : todayISO();
    if (!dateISO) { alert("Ngày không đúng dạng dd/mm/yyyy"); return false; }
  } else if (!confirm(`Huỷ trạng thái "đã nộp" của ${nick}?`)) return false;
  try { await setPaid(cls, month, year, nick, !curPaid, dateISO); return true; }
  catch (e) { alert("Cập nhật thất bại: " + e.message); console.error(e); return false; }
}

// =============== UI: tổng hợp 1 tháng ===============
const $ = id => document.getElementById(id);
const classSelect = $("classSelect"), monthSelect = $("monthSelect"), yearInput = $("yearInput");
const summarizeBtn = $("summarizeBtn"), paymentsBtn = $("paymentsBtn"), viewBtn = $("viewBtn");
const summaryTBody = document.querySelector("#summaryTable tbody");

// Mặc định: năm + tháng hiện tại
yearInput.value = new Date().getFullYear();
monthSelect.value = String(new Date().getMonth() + 1);

const busy = (on) => [summarizeBtn, paymentsBtn, viewBtn, $("summarizeClassAllBtn"), $("summarizeAllBtn")].forEach(b => { if (b) b.disabled = on; });
const sel = () => ({ cls: classSelect.value, month: Number(monthSelect.value), year: Number(yearInput.value) });

summarizeBtn.addEventListener("click", async () => {
  const { cls, month, year } = sel();
  busy(true); summarizeBtn.textContent = "Đang tổng hợp...";
  try {
    await summarizeClassMonth(cls, month, year);
    renderSummary(cls, month, year);
  } catch (e) { alert("Lỗi tổng hợp: " + e.message); console.error(e); }
  finally { busy(false); summarizeBtn.textContent = "Tổng hợp"; }
});

paymentsBtn.addEventListener("click", async () => {
  const { cls, month, year } = sel();
  busy(true); paymentsBtn.textContent = "Đang cập nhật nộp tiền...";
  try {
    const r = await updatePaymentsFromSheet(cls, month, year);
    renderSummary(cls, month, year);
    alert(`Đã đồng bộ nộp tiền: ${r.changed} học sinh thay đổi.` + (r.missing ? `\n${r.missing} học sinh mới chưa có trong dữ liệu — bấm "Tổng hợp" để thêm.` : ""));
  } catch (e) { alert("Lỗi cập nhật nộp tiền: " + e.message); console.error(e); }
  finally { busy(false); paymentsBtn.textContent = "Cập nhật nộp tiền"; }
});

viewBtn.addEventListener("click", async () => {
  const { cls, month, year } = sel();
  viewBtn.disabled = true; viewBtn.textContent = "Đang tải dữ liệu...";
  try {
    const data = await getMoneyDoc(cls, month, year, true);
    if (!data) throw new Error("Chưa có dữ liệu tổng hợp cho lớp/tháng này.");
    renderSummary(cls, month, year);
  } catch (e) { alert("Lỗi xem dữ liệu: " + e.message); console.error(e); }
  finally { viewBtn.disabled = false; viewBtn.textContent = "Xem dữ liệu"; }
});

// Bảng 1 tháng (dựng từ bộ nhớ tạm — không đọc thêm)
function renderSummary(cls, month, year) {
  const data = CACHE.get(docId(cls, month, year))?.data;
  const rows = rowsFromDoc(data);
  const totals = totalsFromDoc(data);
  $("summaryTitle").textContent = data ? `Lớp ${cls} — Tháng ${month}/${year}` : "";
  summaryTBody.innerHTML = rows.map((r, i) => `<tr>
      <td>${i + 1}</td><td>${esc(r.realName)}</td><td>${esc(r.nickname)}</td><td>${esc(r.parentName)}</td>
      <td>${isFinite(r.heSo) ? esc(r.heSo) : ""}</td><td>${r.totalX}</td><td>${r.totalHalf}</td><td>${r.totalCP}</td><td>${r.totalKP}</td><td>${r.totalOther}</td>
      <td class="num">${vnd(r.totalMoney)}</td>
      <td class="${r.paid ? "paid-true" : "paid-false"}">${r.paid ? "Đã nộp" : "Chưa nộp"}</td>
      <td>${isoToDDMMYYYY(r.paidDate)}</td>
      <td><button class="secondary small" data-nick="${esc(r.nickname)}" data-paid="${r.paid ? 1 : 0}">${r.paid ? "Huỷ nộp" : "Đánh dấu đã nộp"}</button></td>
    </tr>`).join("");
  summaryTBody.querySelectorAll("button[data-nick]").forEach(btn => btn.addEventListener("click", async () => {
    btn.disabled = true;
    if (await askAndToggle(cls, month, year, btn.dataset.nick, btn.dataset.paid === "1")) renderSummary(cls, month, year);
    else btn.disabled = false;
  }));
  $("totalClassMoney").textContent = vnd(totals.totalClassMoney);
  $("totalPaid").textContent = vnd(totals.totalPaid);
  $("totalUnpaid").textContent = vnd(totals.totalUnpaid);
}

// =============== XEM NHIỀU THÁNG THEO LỚP ===============
async function viewClassMultiMonth(className, year) {
  const months = [];
  for (let m = 1; m <= 12; m++) {
    if (await getMoneyDoc(className, m, year)) months.push(m);   // đã có trong bộ nhớ tạm thì không đọc lại
  }
  renderMultiMonthTable(className, year, months);
}

function renderMultiMonthTable(className, year, months) {
  const byNick = {};
  months.forEach(m => {
    const data = CACHE.get(docId(className, m, year))?.data;
    studentsOf(data).forEach(([nick, v]) => {
      const s = byNick[nick] || (byNick[nick] = { realName: v.realName || "", nickname: v.nickname || nick, parentName: v.parentName || "", months: {}, totalPaid: 0, totalUnpaid: 0, order: v.order || 9999 });
      const money = Number(v.totalMoney || 0);
      s.months[m] = { totalMoney: money, paid: !!v.paid };
      if (v.paid) s.totalPaid += money; else s.totalUnpaid += money;
    });
  });
  $("multiMonthTitle").textContent = `Lớp ${className} — cả năm ${year}`;
  $("multiMonthHeader").innerHTML = "<th>STT</th><th>Tên</th><th>Nickname</th><th>Phụ huynh</th>" +
    months.map(m => `<th>Tháng ${m}</th>`).join("") + "<th>Tổng đã nộp</th><th>Tổng chưa nộp</th>";
  const students = Object.values(byNick).sort((a, b) => a.order - b.order);
  const monthTotals = Object.fromEntries(months.map(m => [m, { paid: 0, unpaid: 0 }]));
  let grandPaid = 0, grandUnpaid = 0;
  let html = students.map((stu, idx) => {
    grandPaid += stu.totalPaid; grandUnpaid += stu.totalUnpaid;
    return `<tr><td>${idx + 1}</td><td>${esc(stu.realName)}</td><td>${esc(stu.nickname)}</td><td>${esc(stu.parentName)}</td>` +
      months.map(m => {
        const info = stu.months[m];
        if (!info) return "<td>-</td>";
        monthTotals[m][info.paid ? "paid" : "unpaid"] += info.totalMoney;
        return `<td class="${info.paid ? "paid-true" : "paid-false"}">${vnd(info.totalMoney)}<br>${info.paid ? "Đã nộp" : "Chưa nộp"}
          <button class="payBtn small" data-nick="${esc(stu.nickname)}" data-month="${m}" data-paid="${info.paid ? 1 : 0}">${info.paid ? "Huỷ" : "Nộp"}</button></td>`;
      }).join("") +
      `<td class="num">${vnd(stu.totalPaid)}</td><td class="num">${vnd(stu.totalUnpaid)}</td></tr>`;
  }).join("");
  html += `<tr class="grand-total"><td colspan="4"><b>TỔNG CỘNG</b></td>` +
    months.map(m => `<td><b>Đã: ${vnd(monthTotals[m].paid)}<br>Chưa: ${vnd(monthTotals[m].unpaid)}</b></td>`).join("") +
    `<td><b>${vnd(grandPaid)}</b></td><td><b>${vnd(grandUnpaid)}</b></td></tr>`;
  $("multiMonthBody").innerHTML = html;
  $("multiMonthBody").querySelectorAll("button.payBtn").forEach(btn => btn.addEventListener("click", async () => {
    btn.disabled = true;
    // trước đây nút này không cập nhật _summary → tổng tháng bị lệch; nay dùng chung setPaid
    if (await askAndToggle(className, Number(btn.dataset.month), year, btn.dataset.nick, btn.dataset.paid === "1")) renderMultiMonthTable(className, year, months);
    else btn.disabled = false;
  }));
}

$("multiMonthBtn").addEventListener("click", () => viewClassMultiMonth(classSelect.value, Number(yearInput.value)));

// =============== TỔNG HỢP HÀNG LOẠT ===============
async function summarizeOneClassAllMonths(className, fallbackYear, onProgress, onlyYear = null) {
  const results = [];
  try {
    const values = await fetchSheetValues(className);
    if (values.length < 4) { results.push({ cls: className, status: "skip", reason: "Sheet thiếu dữ liệu" }); return results; }
    let monthsFound = findAllPaidMonthsFromLine1(values[0], fallbackYear);
    if (onlyYear) monthsFound = monthsFound.filter(x => x.year === onlyYear);
    if (monthsFound.length === 0) { results.push({ cls: className, status: "skip", reason: onlyYear ? `Không có cột nộp tiền nào của năm ${onlyYear}` : "Không tìm thấy cột nộp tiền nào" }); return results; }
    for (let i = 0; i < monthsFound.length; i++) {
      const { month, year } = monthsFound[i];
      if (onProgress) onProgress({ cls: className, month, year, index: i + 1, total: monthsFound.length });
      try {
        const { totals, written } = await summarizeClassMonth(className, month, year, values);
        results.push({ cls: className, month, year, status: "ok", totals, written });
      } catch (e) { results.push({ cls: className, month, year, status: "error", reason: e.message }); }
    }
  } catch (e) { results.push({ cls: className, status: "skip", reason: e.message }); }
  return results;
}

function renderBatchResults(results) {
  const box = $("batchResultsBox"), list = $("batchResultsList");
  box.style.display = "block";
  const ok = results.filter(r => r.status === "ok"), skip = results.filter(r => r.status === "skip"), err = results.filter(r => r.status === "error");
  const writes = ok.reduce((s, r) => s + (r.written || 0), 0);
  list.innerHTML = `<li class="batch-sum">Tổng: ${ok.length} thành công, ${skip.length} bỏ qua, ${err.length} lỗi · đã ghi ${writes} thay đổi lên Firebase</li>` +
    results.map(r => r.status === "ok"
      ? `<li><span class="paid-true">✅</span> Lớp ${esc(r.cls)} — Tháng ${r.month}/${r.year}: Tổng ${vnd(r.totals.totalClassMoney)}đ (Đã nộp ${vnd(r.totals.totalPaid)}đ / Chưa nộp ${vnd(r.totals.totalUnpaid)}đ)${r.written ? ` · ghi ${r.written}` : " · không đổi"}</li>`
      : r.status === "skip"
        ? `<li><span style="color:#aaa;">⏭️</span> Lớp ${esc(r.cls)}: bỏ qua — ${esc(r.reason)}</li>`
        : `<li><span class="paid-false">❌</span> Lớp ${esc(r.cls)}${r.month ? ` — Tháng ${r.month}/${r.year}` : ""}: lỗi — ${esc(r.reason)}</li>`).join("");
}

async function runBatch(btn, label, classes, onlyYear) {
  const fallbackYear = Number(yearInput.value);
  busy(true);
  let results = [];
  try {
    for (const cls of classes) {
      results = results.concat(await summarizeOneClassAllMonths(cls, fallbackYear, p => {
        btn.textContent = `Đang xử lý lớp ${p.cls} — Tháng ${p.month}/${p.year} (${p.index}/${p.total})`;
      }, onlyYear));
    }
    renderBatchResults(results);
  } catch (e) { alert("Lỗi khi tổng hợp: " + e.message); console.error(e); }
  finally { busy(false); btn.textContent = label; }
}
$("summarizeAllBtn").addEventListener("click", e => runBatch(e.currentTarget, "Tổng hợp TẤT CẢ lớp", CLASS_LIST, $("onlyYearChk").checked ? Number(yearInput.value) : null));
$("summarizeClassAllBtn").addEventListener("click", e => runBatch(e.currentTarget, "Tổng hợp CẢ NĂM lớp này", [classSelect.value], $("onlyYearChk").checked ? Number(yearInput.value) : null));

// ======================================================================
// =============== 📊 THỐNG KÊ: theo năm / từ trước đến giờ / một tháng ===============
// ======================================================================
const Stats = {
  loaded: false, mode: "year", year: new Date().getFullYear(), month: new Date().getMonth() + 1, cls: "all",
  detail: null, onlyUnpaid: false,

  async load() {
    const btn = $("stLoad");
    btn.disabled = true; btn.textContent = "Đang tải...";
    try {
      const snap = await getDocs(collection(db, "money"));     // mỗi lớp-tháng = 1 lượt đọc
      CACHE.clear();
      snap.forEach(d => cachePut(d.id, d.data()));
      this.loaded = true;
      $("stReadInfo").textContent = `Đã tải ${snap.size} lớp-tháng (${snap.size} lượt đọc) lúc ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}. Đổi cách xem / bấm chi tiết không tốn thêm lượt.`;
      const years = this.years();
      if (years.length && !years.includes(this.year)) this.year = years[years.length - 1];
      this.render();
    } catch (e) { alert("Lỗi tải thống kê: " + e.message); console.error(e); }
    finally { btn.disabled = false; btn.textContent = this.loaded ? "🔄 Tải lại" : "📊 Xem thống kê"; }
  },
  /** Sau khi tổng hợp / đánh dấu nộp: vẽ lại từ bộ nhớ tạm (không đọc thêm) */
  refresh() { if (this.loaded) this.render(); },

  entries() { return [...CACHE.values()].filter(e => this.cls === "all" || e.cls === this.cls); },
  years() { return [...new Set([...CACHE.values()].map(e => e.year))].sort((a, b) => a - b); },
  classes(list) { return [...new Set(list.map(e => e.cls))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })); },
  sum(list) {
    const t = { total: 0, paid: 0, unpaid: 0, nUnpaid: 0 };
    list.forEach(e => { const x = totalsFromDoc(e.data); t.total += x.totalClassMoney; t.paid += x.totalPaid; t.unpaid += x.totalUnpaid; t.nUnpaid += x.nUnpaid; });
    return t;
  },
  cell(t, attrs = "", title = "") {
    if (!t || !t.total) return `<td class="st-empty" ${attrs}>–</td>`;
    const pct = Math.round(t.paid / t.total * 100);
    const cls = t.unpaid === 0 ? "st-full" : pct < 50 ? "st-low" : "";
    return `<td class="st-cell ${cls}" ${attrs} title="${esc(title)}">
      <div class="st-t">${vnd(t.total)}</div><div class="st-p">✓ ${vnd(t.paid)}</div><div class="st-u">✗ ${vnd(t.unpaid)}</div>
      <div class="st-bar"><i style="width:${pct}%"></i></div></td>`;
  },

  render() {
    // thanh chọn
    const years = this.years();
    $("stYear").innerHTML = years.map(y => `<option value="${y}" ${y === this.year ? "selected" : ""}>${y}</option>`).join("") || `<option>${this.year}</option>`;
    $("stMonthYear").innerHTML = $("stYear").innerHTML;
    $("stMonth").value = String(this.month);
    const allCls = this.classes([...CACHE.values()]);
    $("stClass").innerHTML = `<option value="all">Tất cả lớp</option>` + allCls.map(c => `<option value="${esc(c)}" ${c === this.cls ? "selected" : ""}>Lớp ${esc(c)}</option>`).join("");
    document.querySelectorAll(".st-mode").forEach(b => b.classList.toggle("on", b.dataset.mode === this.mode));
    $("stYearBox").style.display = this.mode === "year" ? "" : "none";
    $("stMonthBox").style.display = this.mode === "month" ? "" : "none";

    // phạm vi đang xem
    const scope = this.entries().filter(e => this.mode === "all" || (this.mode === "year" ? e.year === this.year : e.year === this.year && e.month === this.month));
    const t = this.sum(scope);
    const label = this.mode === "all" ? "Từ trước đến giờ" : this.mode === "year" ? `Năm ${this.year}` : `Tháng ${this.month}/${this.year}`;
    $("stCards").innerHTML = `
      <div class="st-card"><small>${label}${this.cls !== "all" ? ` · Lớp ${esc(this.cls)}` : ""} — Tổng tiền</small><b>${vnd(t.total)}đ</b></div>
      <div class="st-card ok"><small>Đã thu</small><b>${vnd(t.paid)}đ</b><span>${t.total ? Math.round(t.paid / t.total * 100) : 0}%</span></div>
      <div class="st-card bad"><small>Còn nợ</small><b>${vnd(t.unpaid)}đ</b><span>${t.nUnpaid} lượt chưa nộp</span></div>`;

    const box = $("stTable");
    if (!scope.length) { box.innerHTML = `<p class="st-note">Chưa có dữ liệu cho phạm vi này. Hãy bấm "Tổng hợp" ở phần dưới trước.</p>`; this.renderDetail(); return; }

    if (this.mode === "year") {
      const cls = this.classes(scope);
      const months = [...new Set(scope.map(e => e.month))].sort((a, b) => a - b);
      const multi = cls.length > 1;
      let h = `<table class="st-table"><thead><tr><th>Tháng</th>${cls.map(c => `<th class="st-link" data-cls="${esc(c)}" title="Xem bảng cả năm của lớp">Lớp ${esc(c)}</th>`).join("")}${multi ? "<th>Cả tháng</th>" : ""}</tr></thead><tbody>`;
      months.forEach(m => {
        const row = scope.filter(e => e.month === m);
        h += `<tr><th class="st-link" data-month="${m}" title="Xem tất cả lớp của tháng này">Tháng ${m}</th>` +
          cls.map(c => { const e = row.find(x => x.cls === c); return this.cell(e && this.sum([e]), e ? `data-open="${esc(docId(c, m, this.year))}"` : "", `Lớp ${c} tháng ${m}/${this.year} — bấm để xem chi tiết`); }).join("") +
          (multi ? this.cell(this.sum(row), `data-month="${m}"`, "Bấm để xem các lớp tháng này") : "") + "</tr>";
      });
      h += `</tbody><tfoot><tr><th>Cả năm</th>${cls.map(c => this.cell(this.sum(scope.filter(e => e.cls === c)))).join("")}${multi ? this.cell(this.sum(scope)) : ""}</tr></tfoot></table>`;
      box.innerHTML = h;
    } else if (this.mode === "all") {
      const cls = this.classes(scope);
      const ys = [...new Set(scope.map(e => e.year))].sort((a, b) => a - b);
      const multi = cls.length > 1;
      let h = `<table class="st-table"><thead><tr><th>Năm</th>${cls.map(c => `<th>Lớp ${esc(c)}</th>`).join("")}${multi ? "<th>Cả năm</th>" : ""}</tr></thead><tbody>`;
      ys.forEach(y => {
        const row = scope.filter(e => e.year === y);
        h += `<tr><th class="st-link" data-year="${y}" title="Xem theo tháng của năm này">${y}</th>` +
          cls.map(c => this.cell(this.sum(row.filter(e => e.cls === c)), `data-year="${y}"`, `Bấm để xem từng tháng năm ${y}`)).join("") +
          (multi ? this.cell(this.sum(row), `data-year="${y}"`) : "") + "</tr>";
      });
      h += `</tbody><tfoot><tr><th>Tổng</th>${cls.map(c => this.cell(this.sum(scope.filter(e => e.cls === c)))).join("")}${multi ? this.cell(this.sum(scope)) : ""}</tr></tfoot></table>`;
      box.innerHTML = h;
    } else {
      const cls = this.classes(scope);
      box.innerHTML = `<div class="st-mcards">` + cls.map(c => {
        const e = scope.find(x => x.cls === c), s = this.sum([e]);
        const pct = s.total ? Math.round(s.paid / s.total * 100) : 0;
        return `<button class="st-mcard ${s.unpaid === 0 ? "st-full" : ""}" data-open="${esc(docId(c, this.month, this.year))}">
          <b>Lớp ${esc(c)}</b><span class="st-t">${vnd(s.total)}đ</span><span class="st-p">✓ ${vnd(s.paid)}</span><span class="st-u">✗ ${vnd(s.unpaid)} (${s.nUnpaid} em)</span>
          <span class="st-bar"><i style="width:${pct}%"></i></span><small>Bấm để xem danh sách</small></button>`;
      }).join("") + `</div>`;
    }

    box.querySelectorAll("[data-open]").forEach(el => el.addEventListener("click", () => { this.detail = el.dataset.open; this.renderDetail(true); }));
    box.querySelectorAll("[data-month]").forEach(el => el.addEventListener("click", () => { this.mode = "month"; this.month = Number(el.dataset.month); this.render(); }));
    box.querySelectorAll("[data-year]").forEach(el => el.addEventListener("click", () => { this.mode = "year"; this.year = Number(el.dataset.year); this.render(); }));
    box.querySelectorAll("th[data-cls]").forEach(el => el.addEventListener("click", () => {
      classSelect.value = el.dataset.cls; yearInput.value = this.year;
      viewClassMultiMonth(el.dataset.cls, this.year).then(() => $("multiMonthTable").scrollIntoView({ behavior: "smooth" }));
    }));
    this.renderDetail();
  },

  // ───── Danh sách chi tiết 1 lớp – 1 tháng ─────
  renderDetail(scroll = false) {
    const box = $("stDetail");
    const e = this.detail && CACHE.get(this.detail);
    if (!e) { box.innerHTML = ""; return; }
    const rows = rowsFromDoc(e.data), t = totalsFromDoc(e.data);
    const show = this.onlyUnpaid ? rows.filter(r => !r.paid && r.totalMoney > 0) : rows;
    box.innerHTML = `
      <div class="st-dhead">
        <h3>Lớp ${esc(e.cls)} — Tháng ${e.month}/${e.year}</h3>
        <span>Tổng <b>${vnd(t.totalClassMoney)}đ</b> · <span class="paid-true">Đã thu ${vnd(t.totalPaid)}đ (${t.nPaid} em)</span> · <span class="paid-false">Còn nợ ${vnd(t.totalUnpaid)}đ (${t.nUnpaid} em)</span></span>
        <label class="st-chk"><input type="checkbox" id="stOnlyUnpaid" ${this.onlyUnpaid ? "checked" : ""}> Chỉ xem chưa nộp</label>
        <button id="stCopy" class="view small">📋 Copy danh sách chưa nộp</button>
        <button id="stClose" class="small">✕ Đóng</button>
      </div>
      <div class="st-scroll"><table class="st-dtable"><thead><tr><th>STT</th><th>Tên thật</th><th>Nickname</th><th>Phụ huynh</th><th>Buổi</th><th>Tiền</th><th>Trạng thái</th><th>Ngày nộp</th><th></th></tr></thead>
      <tbody>${show.map((r, i) => `<tr>
        <td>${i + 1}</td><td>${esc(r.realName)}</td><td>${esc(r.nickname)}</td><td>${esc(r.parentName)}</td>
        <td>${r.totalX + 0.5 * r.totalHalf}${r.totalHalf ? ` <small>(${r.totalHalf}×½)</small>` : ""}</td>
        <td class="num">${vnd(r.totalMoney)}</td>
        <td class="${r.paid ? "paid-true" : "paid-false"}">${r.paid ? "Đã nộp" : "Chưa nộp"}</td>
        <td>${isoToDDMMYYYY(r.paidDate)}</td>
        <td><button class="${r.paid ? "small" : "secondary small"}" data-nick="${esc(r.nickname)}" data-paid="${r.paid ? 1 : 0}">${r.paid ? "Huỷ nộp" : "Đánh dấu đã nộp"}</button></td>
      </tr>`).join("") || `<tr><td colspan="9" class="st-note">Không còn em nào chưa nộp 🎉</td></tr>`}</tbody></table></div>`;
    $("stOnlyUnpaid").onchange = ev => { this.onlyUnpaid = ev.target.checked; this.renderDetail(); };
    $("stClose").onclick = () => { this.detail = null; this.renderDetail(); };
    $("stCopy").onclick = () => this.copyUnpaid(e, rows);
    box.querySelectorAll("button[data-nick]").forEach(btn => btn.addEventListener("click", async () => {
      btn.disabled = true;
      if (!(await askAndToggle(e.cls, e.month, e.year, btn.dataset.nick, btn.dataset.paid === "1"))) btn.disabled = false;
    }));
    if (scroll) box.scrollIntoView({ behavior: "smooth", block: "start" });
  },
  copyUnpaid(e, rows) {
    const list = rows.filter(r => !r.paid && r.totalMoney > 0);
    if (!list.length) { alert("Không còn em nào chưa nộp."); return; }
    const text = `Lớp ${e.cls} — học phí tháng ${e.month}/${e.year} còn chưa nộp:\n` +
      list.map((r, i) => `${i + 1}. ${r.realName || r.nickname}${r.parentName ? ` (PH: ${r.parentName})` : ""}: ${r.totalX + 0.5 * r.totalHalf} buổi — ${vnd(r.totalMoney)}đ`).join("\n") +
      `\nTổng: ${vnd(list.reduce((s, r) => s + r.totalMoney, 0))}đ`;
    const done = () => alert(`Đã copy ${list.length} em chưa nộp. Dán vào Zalo là gửi được.`);
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done, () => fallback());
    else fallback();
    function fallback() { const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); done(); }
  },
};

$("stLoad").addEventListener("click", () => Stats.load());
document.querySelectorAll(".st-mode").forEach(b => b.addEventListener("click", () => {
  Stats.mode = b.dataset.mode;
  if (!Stats.loaded) { Stats.load(); return; }
  Stats.render();
}));
$("stYear").addEventListener("change", e => { Stats.year = Number(e.target.value); Stats.render(); });
$("stMonthYear").addEventListener("change", e => { Stats.year = Number(e.target.value); Stats.render(); });
$("stMonth").addEventListener("change", e => { Stats.month = Number(e.target.value); Stats.render(); });
$("stClass").addEventListener("change", e => { Stats.cls = e.target.value; Stats.render(); });
