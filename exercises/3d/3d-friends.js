/**
 * 3d-friends.js — KẾT BẠN (lưu Firebase, mọi lớp, tối đa 30 bạn).
 *
 *  Firestore: collection "pkm_friends", mỗi học sinh 1 hồ sơ, id = "<tên viết thường>-<lớp>" (giống pokemonsuper).
 *    { name, cls, friends: { khoá: { n, c, t } }, inc: { … lời mời nhận được }, out: { … lời mời đã gửi } }
 *  Gửi lời mời = ghi vào inc của bạn ấy + out của mình. Đồng ý = cả 2 bên thêm vào friends, xoá lời mời.
 *  Máy lắng nghe hồ sơ của mình (onSnapshot) nên lời mời đến ngay; server chỉ "gõ cửa" cho nhanh (w3:friend:ping).
 *  Danh sách khoá bạn được gửi lên server (Online.setFriends) → nhắn riêng chỉ khi 2 bên là bạn.
 *
 *  Tốn lượt đọc Firebase rất ít: 1 lần đọc lúc vào + mỗi lần hồ sơ đổi; tìm bạn theo tên + lớp = 1 lần đọc.
 */
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCCVdzWiiFvcWiHVJN-x33YKarsjyziS8E',
  authDomain: 'pokemon-capture-10d03.firebaseapp.com',
  projectId: 'pokemon-capture-10d03',
  storageBucket: 'pokemon-capture-10d03.firebasestorage.app',
  messagingSenderId: '1068125543917',
  appId: '1:1068125543917:web:57de4365ee56729ea8dbe4',
};
const COL = 'pkm_friends';
export const FRIEND_MAX = 30;

/** Khoá bạn bè (khớp server: tên viết thường - lớp) */
export const friendKey = (name, cls) => `${String(name || '').trim().slice(0, 30).toLowerCase().trim()}-${cls || '0'}`;

// ───────── Lớp truy cập dữ liệu (Firestore thật; bài test có thể thay bằng window.__FRIEND_DB) ─────────
async function firestoreDB() {
  const V = '10.12.0';
  const appM = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
  const fs = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`);
  const app = appM.getApps().length ? appM.getApp() : appM.initializeApp(FIREBASE_CONFIG);
  const db = fs.getFirestore(app);
  const ref = k => fs.doc(db, COL, k);
  return {
    async get(k) { const s = await fs.getDoc(ref(k)); return s.exists() ? s.data() : null; },
    merge(k, obj) { return fs.setDoc(ref(k), obj, { merge: true }); },
    /** xoá 1 mục trong map: field = 'inc' | 'out' | 'friends' */
    async del(k, field, sub) {
      try { await fs.updateDoc(ref(k), new fs.FieldPath(field, sub), fs.deleteField()); } catch (e) { if (e.code !== 'not-found') throw e; }
    },
    listen(k, cb) { return fs.onSnapshot(ref(k), s => cb(s.exists() ? s.data() : null), e => console.warn('[friends]', e)); },
    async exists(name, cls) {
      const s = await fs.getDoc(fs.doc(db, 'pokemonsuper', `${String(name).toLowerCase().trim()}-${cls}`));
      return s.exists() ? (s.data().trainerName || name) : null;
    },
  };
}

export const Friends = {
  me: null, data: { friends: {}, inc: {}, out: {} }, ready: false, error: null,
  _l: [],
  on(cb) { this._l.push(cb); },
  emit() { this._l.forEach(cb => { try { cb(this); } catch (e) { console.error(e); } }); },

  async init({ name, cls }) {
    this.me = { key: friendKey(name, cls), name: String(name || '').trim(), cls: cls || '0' };
    try {
      this.db = window.__FRIEND_DB || await firestoreDB();
      this.db.listen(this.me.key, d => {
        this.data = { friends: (d && d.friends) || {}, inc: (d && d.inc) || {}, out: (d && d.out) || {} };
        this.ready = true; this.emit();
      });
      // ghi tên/lớp lên hồ sơ của mình (để bạn bè thấy tên đẹp)
      this.db.merge(this.me.key, { name: this.me.name, cls: this.me.cls }).catch(() => {});
    } catch (e) { this.error = e; console.warn('[friends] không kết nối được Firebase', e); this.emit(); }
  },
  keys() { return Object.keys(this.data.friends); },
  list() { return Object.entries(this.data.friends).map(([key, v]) => ({ key, name: v.n, cls: v.c, t: v.t })).sort((a, b) => a.name.localeCompare(b.name, 'vi')); },
  incoming() { return Object.entries(this.data.inc).map(([key, v]) => ({ key, name: v.n, cls: v.c, t: v.t })).sort((a, b) => b.t - a.t); },
  outgoing() { return Object.entries(this.data.out).map(([key, v]) => ({ key, name: v.n, cls: v.c, t: v.t })); },
  isFriend(key) { return !!this.data.friends[key]; },
  relation(key) { return this.data.friends[key] ? 'friend' : this.data.out[key] ? 'sent' : this.data.inc[key] ? 'incoming' : 'none'; },

  /**
   * Gửi lời mời kết bạn. checkExists = true khi gõ tên + lớp bằng tay (kiểm tra có học sinh này không).
   * Trả về { ok, msg, kind: 'sent' | 'accepted' }
   */
  async request(name, cls, checkExists = false) {
    if (!this.db) return { ok: false, msg: 'Chưa kết nối được máy chủ bạn bè.' };
    name = String(name || '').trim(); cls = String(cls || '').trim();
    if (!name || !cls) return { ok: false, msg: 'Nhập đủ tên và lớp của bạn ấy nhé.' };
    const key = friendKey(name, cls);
    if (key === this.me.key) return { ok: false, msg: 'Đó là bạn mà! 😄' };
    if (this.isFriend(key)) return { ok: false, msg: `${name} đã là bạn của bạn rồi.` };
    if (this.keys().length >= FRIEND_MAX) return { ok: false, msg: `Danh sách bạn đã đủ ${FRIEND_MAX} người.` };
    if (this.data.inc[key]) return this.accept(key);                // bạn ấy đã mời mình trước → đồng ý luôn
    if (checkExists) {
      try {
        const real = await this.db.exists(name, cls);
        if (!real) return { ok: false, msg: `Không tìm thấy "${name}" ở lớp ${cls}. Kiểm tra lại tên (đúng như lúc đăng nhập) nhé.` };
        name = real;
      } catch (e) { return { ok: false, msg: 'Mạng đang chậm, thử lại sau nhé.' }; }
    }
    const t = Date.now();
    try {
      await this.db.merge(key, { inc: { [this.me.key]: { n: this.me.name, c: this.me.cls, t } } });
      await this.db.merge(this.me.key, { out: { [key]: { n: name, c: cls, t } } });
    } catch (e) { return { ok: false, msg: 'Chưa gửi được lời mời (lỗi mạng).' }; }
    return { ok: true, kind: 'sent', key, msg: `📨 Đã gửi lời mời kết bạn tới ${name}.` };
  },
  async accept(key) {
    const v = this.data.inc[key]; if (!v) return { ok: false, msg: 'Lời mời không còn nữa.' };
    if (this.keys().length >= FRIEND_MAX) return { ok: false, msg: `Danh sách bạn đã đủ ${FRIEND_MAX} người.` };
    const t = Date.now();
    try {
      await this.db.merge(this.me.key, { friends: { [key]: { n: v.n, c: v.c, t } } });
      await this.db.merge(key, { friends: { [this.me.key]: { n: this.me.name, c: this.me.cls, t } } });
      await this.db.del(this.me.key, 'inc', key);
      await this.db.del(key, 'out', this.me.key);
    } catch (e) { return { ok: false, msg: 'Chưa đồng ý được (lỗi mạng).' }; }
    return { ok: true, kind: 'accepted', key, msg: `🤝 ${v.n} và bạn đã là bạn bè!` };
  },
  async decline(key) {
    try { await this.db.del(this.me.key, 'inc', key); await this.db.del(key, 'out', this.me.key); } catch (e) { /* */ }
    return { ok: true };
  },
  async cancel(key) {
    try { await this.db.del(this.me.key, 'out', key); await this.db.del(key, 'inc', this.me.key); } catch (e) { /* */ }
    return { ok: true };
  },
  async remove(key) {
    try { await this.db.del(this.me.key, 'friends', key); await this.db.del(key, 'friends', this.me.key); } catch (e) { return { ok: false, msg: 'Lỗi mạng.' }; }
    return { ok: true };
  },
};
