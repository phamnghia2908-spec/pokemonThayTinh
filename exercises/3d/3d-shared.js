/**
 * 3d-shared.js — DỮ LIỆU DÙNG CHUNG CẢ SERVER (Firestore, collection "t3d_world") — 03/12/2026.
 *
 *  • Pokémon 4★ của mỗi khu (1 con/khu/ngày): ai thu phục trước → biến mất ở khu đó với MỌI người.
 *    → doc t3d_world/<ngày>  field  l4_<lớp>: { by, at }
 *  • Huyền thoại 5★: cứ 2 ngày chỉ 1 con trên toàn bản đồ.
 *    → doc t3d_world/p2_<số chu kỳ 2 ngày>  field  l5: { by, at }
 *  • Rương vùng đặc thù: mỗi vùng mỗi ngày chỉ có CHEST_PER_AREA rương, ai mở trước được trước; mỗi người 1 rương/ngày.
 *    → doc t3d_world/<ngày>  field  chest_<vùng>: số rương đã mở · chestBy: { <tên-lớp>: vùng }
 *  Mất mạng / không ghi được → vẫn chơi được, chỉ giữ luật trên máy mình (không chặn học sinh).
 */
import { dayKey } from './3d-daily.js';

export const CHEST_PER_AREA = 3;
const FB = '10.12.0';
const CONFIG = {
  apiKey: 'AIzaSyCCVdzWiiFvcWiHVJN-x33YKarsjyziS8E', authDomain: 'pokemon-capture-10d03.firebaseapp.com', projectId: 'pokemon-capture-10d03',
  storageBucket: 'pokemon-capture-10d03.firebasestorage.app', messagingSenderId: '1068125543917', appId: '1:1068125543917:web:57de4365ee56729ea8dbe4',
};
let fs = null, db = null;
async function fire() {
  if (db) return;
  const appM = await import(`https://www.gstatic.com/firebasejs/${FB}/firebase-app.js`);
  fs = await import(`https://www.gstatic.com/firebasejs/${FB}/firebase-firestore.js`);
  const app = appM.getApps().length ? appM.getApp() : appM.initializeApp(CONFIG);
  db = fs.getFirestore(app);
}
const me = () => `${(localStorage.getItem('trainerName') || 'trainer').toLowerCase().trim()}-${localStorage.getItem('trainerClass') || '0'}`;
/** số chu kỳ 2 ngày (theo ngày Việt Nam) */
export const pairKey = () => Math.floor(Date.parse(dayKey() + 'T00:00:00Z') / 86400000 / 2);
const LKEY = 't3d_shared_local';
const local = () => { try { const o = JSON.parse(localStorage.getItem(LKEY)); if (o && o.day === dayKey()) return o; } catch (e) { /* */ } return { day: dayKey(), taken: {} }; };
const setLocal = o => localStorage.setItem(LKEY, JSON.stringify(o));

export const Shared = {
  day: {}, pair: {}, online: false, at: 0,
  async refresh(force = false) {
    if (!force && Date.now() - this.at < 30000) return;
    this.at = Date.now();
    try {
      await fire();
      const [a, b] = await Promise.all([fs.getDoc(fs.doc(db, 't3d_world', dayKey())), fs.getDoc(fs.doc(db, 't3d_world', 'p2_' + pairKey()))]);
      this.day = a.exists() ? a.data() : {}; this.pair = b.exists() ? b.data() : {}; this.online = true;
    } catch (e) { this.online = false; }
  },
  /** con Pokémon duy nhất này đã bị ai thu phục chưa */
  taken(key) {
    if (local().taken[key]) return true;
    return key === 'l5' ? !!this.pair.l5 : !!this.day[key];
  },
  /** ghi "mình đã thu phục" — trả false nếu người khác nhanh hơn */
  async take(key) {
    const o = local(); o.taken[key] = 1; setLocal(o);
    try {
      await fire();
      const ref = fs.doc(db, 't3d_world', key === 'l5' ? 'p2_' + pairKey() : dayKey());
      return await fs.runTransaction(db, async t => {
        const s = await t.get(ref), d = s.exists() ? s.data() : {};
        if (d[key] && d[key].by !== me()) return false;
        t.set(ref, { [key]: { by: me(), at: Date.now() } }, { merge: true });
        return true;
      });
    } catch (e) { return true; }
  },
  /** số rương còn lại ở 1 vùng hôm nay (theo lần đọc gần nhất) */
  chestLeft(area) { return Math.max(0, CHEST_PER_AREA - (this.day['chest_' + area] || 0)); },
  /** hôm nay mình đã mở rương nào chưa (máy mình hoặc server) */
  myChestToday() { return !!local().chest || !!(this.day.chestBy && this.day.chestBy[me()]); },
  /** mở 1 rương ở vùng area → { ok, reason } */
  async openChest(area) {
    if (this.myChestToday()) return { ok: false, reason: 'Mỗi ngày mỗi bạn chỉ mở được 1 rương thôi — mai quay lại nhé!' };
    let res = { ok: true };
    try {
      await fire();
      const ref = fs.doc(db, 't3d_world', dayKey());
      res = await fs.runTransaction(db, async t => {
        const s = await t.get(ref), d = s.exists() ? s.data() : {};
        const n = d['chest_' + area] || 0, by = d.chestBy || {};
        if (by[me()]) return { ok: false, reason: 'Hôm nay bạn đã mở 1 rương rồi!' };
        if (n >= CHEST_PER_AREA) return { ok: false, reason: 'Rương ở vùng này hôm nay đã có người mở hết rồi!' };
        t.set(ref, { ['chest_' + area]: n + 1, chestBy: { ...by, [me()]: area } }, { merge: true });
        return { ok: true };
      });
      this.at = 0; this.refresh(true);
    } catch (e) { res = { ok: true }; }       // mất mạng: vẫn cho mở (giữ luật 1 rương/ngày trên máy)
    if (res.ok) { const o = local(); o.chest = area; setLocal(o); }
    return res;
  },
};
