/**
 * 3d-story-map.js — NHIỆM VỤ CỐT TRUYỆN CHẠY THẬT TRÊN BẢN ĐỒ (Đợt B, 04/12/2026 — vùng Kanto).
 *
 *  • Nhân vật cốt truyện (hình 2D) đứng cố định trên map, AI CŨNG THẤY. Chỗ đứng: 3d-story-places.js.
 *    Không mang nhiệm vụ của họ mà chạm vào → họ chào bâng quơ (3d-npc.js lo).
 *  • Nhiệm vụ hôm nay: người cần gặp có dấu ❗ (chỉ máy mình thấy). Nhiệm vụ không có người → 1 Pokémon của truyện
 *    đứng ở địa điểm làm "điểm truyện". Bạn đồng hành (Misty, Brock…) đứng cạnh, chỉ máy mình thấy.
 *  • Đi tới: dải 📖 / nút "Bắt đầu" → bảng chỉ đường: 🌀 Dịch chuyển tới gần (cách ~18 m rồi tự chạy tới)
 *    hoặc 🚶 tự đi theo mũi tên vàng dưới chân.
 *  • Nói chuyện kiểu game: bong bóng trên đầu người nói, mỗi lần 1 câu (tự đọc 🔊, có tiếng Việt), chạm để sang câu.
 *    Tới lượt mình: câu hỏi → bấm 🎤 rồi NÓI, khó thì 💡 Gợi ý hiện đáp án đúng để chọn/nói theo; câu đáp → máy đọc mẫu trước.
 *    Đúng → khen; sai → sửa nhẹ; cả 2 đều nói tiếp.
 *    Máy không có / không cho micro → chạm câu mẫu để trả lời.
 *  • Bước nói chuyện, nhận quà, tiến hoá, chia tay, đánh nhau, đọc to → diễn trên map. Bước khác (xếp chữ, đoán Pokémon,
 *    làm bài…) → mở hộp cốt truyện cũ ngay tại chỗ, xong lại quay về map.
 *  • Vùng khác Kanto: chạy như cũ (dạng chữ) — làm ở Đợt C.
 */
import { THREE, Core } from './3d-core.js';
import { Npc, STORY_SPR } from './3d-npc.js';
import { PkmSprite } from './3d-sprites.js';
import { Story, FIGHT } from './3d-story.js';
import { STORY_NPCS, STORY_RULES, loadStoryRegion } from './3d-story-data.js';
import { ZONES, ZONE_R, PLAZA } from './3d-data-world.js';
import { species } from './3d-data-species.js';
import { speakEn } from './3d-ui-actions.js';
import { startRecording, transcribeBoth } from '../all-shared.js';
import { STORY_PLACES, PLACE_DEFAULT, NPC_HOME, RESIDENT_OF, NAME_JOIN, EXTRA_SPR, ROLE_LINES, REPLY } from './3d-story-places.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pname = () => (localStorage.getItem('trainerName') || 'friend').trim();
const fill = t => String(t ?? '').replace(/\{name\}/g, pname());
const pick = a => a[Math.floor(Math.random() * a.length)];
const join = n => NAME_JOIN[n] || n;
const REGION = 'kanto';
const TELE_D = 18;                       // dịch chuyển tới chỗ cách người cần gặp bao xa (m)
const IN_DLG = new Set(['lesson', 'puzzle', 'order', 'choose', 'vocab', 'tree', 'shop', 'find', 'who']);
const PRAISE = [['Great job!', 'Giỏi lắm!'], ['Yes! That\'s right!', 'Đúng rồi!'], ['Wonderful!', 'Tuyệt vời!'], ['Well done!', 'Làm tốt lắm!']];
const PRAISE_SOFT = [['Great!', 'Tuyệt!'], ['Nice!', 'Hay lắm!'], ['Good!', 'Tốt lắm!']];
const STOP = new Set(['a', 'an', 'the', 'it', 'is', 'its', 'i', 'think', 'um', 'uh', 'to', 'of', 'and']);
/** chữ thường, bỏ dấu câu */
const norm = t => String(t || '').toLowerCase().replace(/[’`]/g, "'").replace(/é/g, 'e').replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
const toks = t => norm(t).split(' ').filter(w => w && !STOP.has(w));
/** câu nghe được giống câu mẫu bao nhiêu (0..1) */
function score(heard, opt) {
  const h = new Set(toks(heard)), o = toks(opt); if (!o.length) return 0;
  return o.filter(w => h.has(w) || [...h].some(x => x.length > 3 && (x.startsWith(w.slice(0, 4)) || w.startsWith(x.slice(0, 4))))).length / o.length;
}
const micSupported = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);

const CSS = `
#sm-ov { position: fixed; inset: 0; z-index: 60; display: none; }
#sm-ov.show { display: block; }
#sm-ov .x { position: absolute; right: 10px; top: calc(env(safe-area-inset-top, 0px) + 10px); height: 38px; padding: 0 14px; border-radius: 19px; background: rgba(16,32,58,.85); color: #fff; font-weight: 900; font-size: 13px; }
#sm-ov .tap { position: absolute; left: 50%; bottom: calc(16px + var(--sab, 0px)); transform: translateX(-50%); padding: 8px 18px; border-radius: 20px; background: rgba(16,32,58,.8); color: #ffcb05; font-weight: 900; font-size: 14px; animation: smPulse 1.2s ease-in-out infinite; pointer-events: none; }
@keyframes smPulse { 50% { opacity: .55; } }
#sm-bub { position: fixed; z-index: 61; left: 0; top: 0; transform: translate(-50%, -100%); width: max-content; max-width: min(84vw, 380px); background: #fffdf5; color: #14233d;
  border-radius: 18px; padding: 10px 46px 10px 14px; box-shadow: 0 8px 24px rgba(0,0,0,.35); border: 3px solid #ffcb05; display: none; pointer-events: none; }
#sm-bub.show { display: block; animation: smIn .18s ease-out; }
@keyframes smIn { from { transform: translate(-50%, -92%) scale(.92); opacity: .3; } }
#sm-bub::after { content: ''; position: absolute; left: var(--tail, 50%); bottom: -12px; margin-left: -10px; border: 10px solid transparent; border-bottom: 0; border-top-color: #ffcb05; }
#sm-bub .n { font-size: 12px; font-weight: 900; color: #c45f00; } #sm-bub .e { font-size: 19px; font-weight: 900; color: #1d4ed8; line-height: 1.25; }
#sm-bub .v { font-size: 14px; font-weight: 800; color: #5b6880; margin-top: 3px; } body.st-novi #sm-bub .v { display: none; }
#sm-bub .s { position: absolute; right: 6px; top: 6px; width: 36px; height: 36px; border-radius: 50%; background: #4f7fd6; color: #fff; font-size: 17px; pointer-events: auto; }
#sm-bub.me { border-color: #3ddc84; } #sm-bub.me::after { border-top-color: #3ddc84; } #sm-bub.me .n { color: #1d7a45; }
#sm-ans { position: fixed; z-index: 62; left: 50%; bottom: calc(10px + var(--sab, 0px)); transform: translateX(-50%); width: min(560px, 96vw); background: #13253f; color: #fff;
  border-radius: 20px; padding: 10px 12px 12px; box-shadow: 0 -6px 26px rgba(0,0,0,.4); border: 2px solid #ffcb05; display: none; }
#sm-ans.show { display: block; animation: smUp .2s ease-out; } @keyframes smUp { from { transform: translate(-50%, 30px); opacity: 0; } }
#sm-ans .h { display: flex; align-items: center; gap: 8px; font-weight: 900; color: #ffcb05; font-size: 14px; } #sm-ans .h span { flex: 1; }
#sm-ans .h button { height: 32px; padding: 0 12px; border-radius: 16px; background: rgba(255,255,255,.12); color: #dbe6ff; font-weight: 900; font-size: 12px; }
#sm-ans .q { font-size: 13px; color: #cfe0ff; font-weight: 800; margin: 2px 0 6px; } body.st-novi #sm-ans .q small { display: none; }
#sm-ans .ops { display: grid; gap: 6px; } #sm-ans .ops[hidden] { display: none; }
#sm-ans .op { display: flex; align-items: center; gap: 8px; min-height: 48px; border-radius: 14px; background: #fff; color: #14233d; padding: 4px 6px 4px 12px; text-align: left; font-weight: 900; font-size: 17px; border: 3px solid transparent; }
#sm-ans .op b { flex: 1; } #sm-ans .op small { display: block; font-size: 12px; color: #6b7891; font-weight: 800; } body.st-novi #sm-ans .op small { display: none; }
#sm-ans .op i { font-style: normal; width: 38px; height: 38px; border-radius: 50%; background: #eef3ff; display: flex; align-items: center; justify-content: center; font-size: 17px; flex: none; }
#sm-ans .op.ok { border-color: #3ddc84; background: #d8f7e6; } #sm-ans .op.no { border-color: #ff9f43; background: #fff1e0; }
#sm-ans .mic { display: flex; align-items: center; gap: 10px; margin-top: 8px; }
#sm-ans .mic button { flex: none; width: 64px; height: 64px; border-radius: 50%; background: #e5483b; color: #fff; font-size: 28px; box-shadow: 0 4px 12px rgba(229,72,59,.5); }
#sm-ans .mic button.on { animation: smRec 1s ease-in-out infinite; background: #ff2d55; }
@keyframes smRec { 50% { box-shadow: 0 0 0 10px rgba(255,45,85,.25); } }
#sm-ans .mic div { flex: 1; font-size: 13px; font-weight: 800; color: #dbe6ff; line-height: 1.35; }
#sm-ans .btns { display: flex; gap: 8px; margin-top: 8px; } #sm-ans .btns button { flex: 1; height: 50px; border-radius: 14px; font-weight: 900; font-size: 16px; background: #ffcb05; color: #3a2a00; }
#sm-ans .btns button.g { background: rgba(255,255,255,.14); color: #fff; }
#sm-dist { position: fixed; left: 50%; transform: translateX(-50%); top: calc(env(safe-area-inset-top, 0px) + 104px); z-index: 29; display: none; padding: 5px 12px; border-radius: 16px;
  background: rgba(16,32,58,.86); color: #ffcb05; font-weight: 900; font-size: 13px; border: 1px solid rgba(255,203,5,.5); white-space: nowrap; }
#sm-dist.show { display: block; }
.sm-g { text-align: left; } .sm-g .t { font-size: 20px; font-weight: 900; line-height: 1.2; color: #14233d; } .sm-g .t small { display: block; font-size: 14px; color: #6b7891; }
.sm-g .st { margin: 8px 0; font-size: 15px; line-height: 1.45; } .sm-g .wh { display: grid; gap: 5px; margin: 8px 0; }
.sm-g .wh div { padding: 8px 12px; border-radius: 12px; background: #eef3ff; font-weight: 800; font-size: 14px; }
`;

export const StoryMap = {
  /** ctx = { S, H, nearX, Areas, teleport(x, z) → Promise, walkTo(pt), toast(msg), busy() } */
  init(ctx) {
    this.ctx = ctx; this.cur = null; this.mode = null; this.homes = new Map(); this.key = ''; this.t = 0; this.pops = [];
    this.micOff = !micSupported();
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const ov = document.createElement('div'); ov.id = 'sm-ov';
    ov.innerHTML = '<button class="x" type="button">⏸ Tạm dừng</button><div class="tap">Chạm để nghe tiếp ▶</div>';
    ov.addEventListener('click', e => { if (e.target.closest('.x')) { this.pauseTalk(); return; } this.tap(); });
    document.body.appendChild(ov); this.ov = ov;
    const bub = document.createElement('div'); bub.id = 'sm-bub';
    bub.innerHTML = '<div class="n"></div><div class="e"></div><div class="v"></div><button class="s" type="button" aria-label="Nghe lại">🔊</button>';
    bub.querySelector('.s').onclick = e => { e.stopPropagation(); if (this.line) speakEn(fill(this.line[0])); };
    document.body.appendChild(bub); this.bub = bub;
    const ans = document.createElement('div'); ans.id = 'sm-ans'; document.body.appendChild(ans); this.ans = ans;
    const dist = document.createElement('button'); dist.id = 'sm-dist'; dist.type = 'button'; dist.onclick = () => this.guide();
    document.body.appendChild(dist); this.dist = dist;
    // mũi tên vàng dưới chân chỉ về phía người cần gặp
    const sh = new THREE.Shape(); sh.moveTo(0, 0.75); sh.lineTo(0.42, 0.1); sh.lineTo(0.16, 0.1); sh.lineTo(0.16, -0.45); sh.lineTo(-0.16, -0.45); sh.lineTo(-0.16, 0.1); sh.lineTo(-0.42, 0.1); sh.closePath();
    const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); g.scale(1, 1, -1);
    this.arrow = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffcb05', transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, side: THREE.DoubleSide }));
    this.arrow.scale.setScalar(1.5);
    this.arrow.renderOrder = 999; this.arrow.visible = false; Core.scene.add(this.arrow);
    // móc vào Npc (3d-npc.js) và Story (3d-story.js)
    window.__t3dNpcMark = n => !!(this.cur && this.cur.host === n && Story.due() && !this.mode && Story.quest?.steps[Story.st.step]?.do !== 'lesson');
    window.__t3dNpcTalk = n => {
      if (!this.cur || !Story.due() || this.mode || !this.cur.all.includes(n)) return false;
      if (Story.quest?.steps[Story.st.step]?.do === 'lesson') return false;
      this.begin(n); return true;
    };
    Story.onPlay = () => this.onPlay();
    Story.onStep = (s, i) => this.onStep(s, i);
    window.__t3dStoryMap = this;
    this.setupHomes().catch(e => console.warn('[story-map] homes', e));
  },

  // ───────── chỗ đứng ─────────
  /** chỗ này đứng được không (đất, không nước, không trong vùng đặc thù, không vật cản) */
  good(x, z) {
    const { S, H, Areas } = this.ctx, W = S.world;
    if (!W || !W.isWalkable(x, z) || H(x, z) < W.waterY + 0.25) return false;
    if (Areas && Areas.list && Areas.list.length && (Areas.at(x, z) || Areas.blocked(x, z))) return false;
    return Npc.free(x, z);
  },
  /** dời ra chỗ đứng được gần nhất (xoắn ốc, tối đa ~34 m) */
  fix(x, z) {
    if (this.good(x, z)) return { x, z };
    for (let k = 1; k < 140; k++) { const a = k * 2.4, r = 0.6 + k * 0.24, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (this.good(X, Z)) return { x: X, z: Z }; }
    return { x, z };
  },
  /** địa điểm truyện → toạ độ + tên chỗ trên map (nhớ lại; 2 địa điểm ngoài thành phố trùng chỗ nhau → dời ra ≥ 14 m) */
  resolve(place) {
    const C = this.placeCache || (this.placeCache = new Map());
    if (C.has(place)) return C.get(place);
    let p = this.resolveRaw(place);
    const spec = STORY_PLACES[place] || PLACE_DEFAULT;
    if (!spec.city && spec.gym == null && !spec.spot) {
      for (let t = 0; t < 8 && [...C.values()].some(o => Math.hypot(o.x - p.x, o.z - p.z) < 14); t++) {
        const d = Math.hypot(p.x, p.z) || 1, q = this.fix(p.x - p.z / d * 16, p.z + p.x / d * 16); p = { ...p, x: q.x, z: q.z };
      }
    }
    if (!p.tmp) C.set(place, p);
    return p;
  },
  resolveRaw(place) {
    const spec = STORY_PLACES[place] || PLACE_DEFAULT, W = this.ctx.S.world;
    let x = 0, z = 0, where = '';
    if (spec.city && W.cityHomes && W.cityHomes[spec.city]) {
      const h = W.cityHomes[spec.city], sx = Math.sin(h.a) * 1.8, sz = -Math.cos(h.a) * 1.8, d = Math.hypot(h.door.x, h.door.z) || 1;
      x = h.door.x + sx - h.door.x / d * 1.2; z = h.door.z + sz - h.door.z / d * 1.2; where = `Thành phố Khởi Đầu · trước ${h.title}`;
    } else if (spec.gym != null || spec.spot) {
      const list = spec.gym != null ? (W.plazaSpots || []).filter(s => s.kind === 'gym') : (W.plazaSpots || []).filter(s => s.kind === spec.spot);
      const s = list[spec.gym != null ? spec.gym % Math.max(1, list.length) : 0] || { x: 0, z: 12, label: 'Quảng trường' };
      const d = Math.hypot(s.x, s.z) || 1, px = -s.z / d, pz = s.x / d;
      x = s.x + px * 3.6 - s.x / d * 2.5; z = s.z + pz * 3.6 - s.z / d * 2.5; where = `Thành phố Khởi Đầu · ${s.label}`;
    } else if (spec.area) {
      const A = (this.ctx.Areas?.list || []).find(a => a.key === spec.area);
      if (A) { const d = Math.hypot(A.x, A.z) || 1; x = A.x - A.x / d * (A.R + 6); z = A.z - A.z / d * (A.R + 6); where = `Ngoài cửa ${A.icon} ${A.name}`; }
      else return Object.assign(this.resolveZone(PLACE_DEFAULT), { tmp: true });     // vùng đặc thù chưa dựng xong → tạm, lần sau tính lại
    } else return this.resolveZone(spec);
    const p = this.fix(x, z); return { x: p.x, z: p.z, where };
  },
  resolveZone(spec) {
    const Z = ZONES.find(o => o.key === spec.zone) || ZONES[0];
    const a = Z.angle + (spec.ang || 0) * Math.PI / 180, r = (spec.r ?? 0.5) * ZONE_R;
    const p = this.fix(Z.x + Math.cos(a) * r, Z.z + Math.sin(a) * r);
    return { x: p.x, z: p.z, where: `${Z.icon || ''} ${Z.name} (khu lớp ${Z.cls})`.trim() };
  },
  inCity(p) { return Math.hypot(p.x, p.z) < (PLAZA.r || 70) + 4; },

  // ───────── nhân vật ─────────
  def(name, extra = {}) {
    const info = STORY_NPCS.find(n => n.name === name) || {}, role = info.role || '';
    const kid = /Tommy|Max|Bonnie|Ritchie/.test(name);
    const pkm = { 'Jessie & James': 52, 'Misty': 175, 'Brock': 37, 'Tracey': 123, 'Professor Ivy': 0 }[name];
    return Object.assign({ id: 'st:' + name, story: name, spr: STORY_SPR[name] || EXTRA_SPR[name] || 'youngster', name, vi: role || 'Nhân vật', k: kid ? 0.86 : 1.05,
      lines: ROLE_LINES[role] || ROLE_LINES[''], pkm: pkm || undefined }, extra);
  },
  /** 3 chỗ đứng quanh 1 điểm (người thứ i) */
  slot(at, i) {
    if (!i) return at;
    const d = Math.hypot(at.x, at.z) || 1, ox = -at.x / d, oz = -at.z / d, a = (i % 2 ? 1 : -1) * (0.9 + Math.floor((i - 1) / 2) * 0.7);
    const p = this.fix(at.x + (Math.cos(a) * ox - Math.sin(a) * oz) * 3.3, at.z + (Math.sin(a) * ox + Math.cos(a) * oz) * 3.3);
    return p;
  },
  /** người cốt truyện Kanto đứng cố định — ai cũng thấy */
  async setupHomes() {
    const quests = await loadStoryRegion(REGION);
    this.kanto = quests;
    for (let t = 0; t < 60 && !(this.ctx.S.world && this.ctx.Areas?.list?.length && Npc.list); t++) await new Promise(r => setTimeout(r, 500));
    const first = new Map();
    for (const q of quests) for (const raw of q.npcs || []) { const nm = join(raw); if (!RESIDENT_OF[nm] && !first.has(nm)) first.set(nm, q.place); }
    const byPlace = new Map();
    for (const [nm, pl] of first) { const place = NPC_HOME[nm] || pl; if (!byPlace.has(place)) byPlace.set(place, []); byPlace.get(place).push(nm); }
    for (const [place, names] of byPlace) {
      const at = this.resolve(place);
      names.forEach((nm, i) => { const p = this.slot(at, i + 1); const n = Npc.add(this.def(nm), p.x, p.z, Math.atan2(-p.x, -p.z)); n.storyHome = place; this.homes.set(nm, n); });
    }
    this.key = '';          // dựng lại nhiệm vụ hôm nay
  },
  /** dựng cảnh của nhiệm vụ hôm nay (chỉ máy mình thấy) */
  setupQuest() {
    this.clearQuest();
    const q = Story.quest;
    if (!q || q.region !== REGION || !Story.due() || !this.ctx.S.world) return;
    const at = this.resolve(q.place), city = this.inCity(at), all = [], people = new Map(), spawned = [], offed = [];
    const names = [];
    for (const s of q.steps) if (s.npc && !['call', 'radio'].includes(s.do)) names.push(join(s.npc));
    for (const raw of q.npcs || []) names.push(join(raw));
    const main = new Set(names);                                   // người trong truyện (không tính bạn đồng hành)
    for (const raw of q.with || []) names.push(join(raw));
    const uniq = [...new Set(names)];
    let slot = 0;
    for (const nm of uniq) {
      let n = null;
      if (city && RESIDENT_OF[nm]) n = Npc.byId(RESIDENT_OF[nm]);
      else if (this.homes.get(nm) && this.homes.get(nm).storyHome === q.place) n = this.homes.get(nm);
      if (!n) {
        const p = this.slot(at, slot++);
        n = Npc.add(this.def(nm), p.x, p.z, Math.atan2(-p.x, -p.z)); n.questOnly = true; spawned.push(n);
        const h = this.homes.get(nm); if (h) { h.off = true; offed.push(h); }
      }
      people.set(nm, n); all.push(n);
    }
    let host = all[0] || null;
    // không có ai → 1 Pokémon của truyện làm "điểm truyện"
    if (!main.size) {
      const st = q.steps.find(s => s.pokemon && !Array.isArray(s.pokemon)) || q.steps.find(s => Array.isArray(s.pokemon));
      const id = (st && (Array.isArray(st.pokemon) ? st.pokemon[0] : st.pokemon)) || q.pokemon[0] || 25;
      const p = this.slot(at, 0);
      host = Npc.add({ id: 'stp:' + id, spr: 'pkm:' + id, name: species(id)?.name || 'Pokémon', vi: '📖 Điểm truyện', k: 1, lines: [[`${species(id)?.name || 'Pokémon'}!`, 'Pokémon nhìn bạn tò mò.']] }, p.x, p.z, 0);
      host.questOnly = true; spawned.push(host);
      for (const o of spawned) if (o !== host && o.pos.distanceTo(host.pos) < 1.5) { const np = this.slot(at, slot++); Npc.moveTo(o, np.x, np.z); }
      all.unshift(host);
    }
    this.cur = { q, at, where: at.where, host, all, people, spawned, offed, refined: false };
  },
  clearQuest() {
    if (!this.cur) return;
    for (const n of this.cur.spawned) Npc.remove(n);
    for (const n of this.cur.offed) n.off = false;
    for (const n of this.cur.all) n.hold = false;
    this.cur = null;
  },
  /** khi lại gần: chỗ đứng đã ghi có thể bị cây (dựng sau) che → dời ra chỗ trống */
  refine() {
    const c = this.cur; if (!c || c.refined) return;
    c.refined = true;
    for (const n of c.spawned) if (!this.good(n.base.x, n.base.z)) { const p = this.fix(n.base.x, n.base.z); Npc.moveTo(n, p.x, p.z); }
  },

  // ───────── đi tới ─────────
  hostPos() { const n = this.cur.host, { nearX, S } = this.ctx; return { x: nearX(n.pos.x, S.T.pos.x), z: nearX(n.pos.z, S.T.pos.z) }; },
  distToHost() { const p = this.hostPos(), T = this.ctx.S.T.pos; return Math.hypot(p.x - T.x, p.z - T.z); },
  onPlay() {
    if (this.key !== this.questKey()) { this.key = this.questKey(); this.setupQuest(); }
    if (!this.cur) return false;
    const s = Story.quest.steps[Story.st.step];
    if (!s || s.do === 'lesson') return false;
    this.guide(); return true;
  },
  questKey() { return `${Story.quest ? Story.quest.no : 0}:${Story.due()}`; },
  /** bảng chỉ đường */
  guide() {
    try { this.guide0(); }
    catch (e) { console.error('[story-map] guide', e); Story.hideDlg(); this.ctx.toast('⚠️ Không mở được chỉ đường: ' + (e && e.message || e)); }
  },
  guide0() {
    if (!this.cur) return;
    const q = this.cur.q, n = this.cur.host, d = Math.round(this.distToHost()), D = Story.dlg;
    Story.close();
    D.classList.add('show');
    D.innerHTML = `<div class="dc sm-g"><div class="dl-top"><span>📖 Nhiệm vụ ${q.no}${Story.st.step ? ' · đang làm dở' : ''}</span><span class="dots"></span><button data-close>✕</button></div>
      <div class="t">${esc(q.title[0])}<small>${esc(q.title[1])}</small></div>
      <div class="st">${esc(fill(q.story))}</div>
      <div class="wh"><div>📍 ${esc(q.place)} → <b>${esc(this.cur.where)}</b></div><div>👤 Gặp: <b>${esc(n.def.name)}</b> ${n.def.vi ? '· ' + esc(n.def.vi) : ''} — cách bạn ${d} m</div></div>
      ${d > 30 ? `<button class="dl-next blue" data-tp>🌀 Dịch chuyển tới gần</button><button class="dl-next" data-walk>🚶 Tự đi bộ (theo mũi tên vàng)</button>`
        : `<button class="dl-next blue" data-go>💬 Tới nói chuyện</button>`}</div>`;
    D.querySelector('[data-close]').onclick = () => Story.hideDlg();
    D.querySelector('[data-tp]')?.addEventListener('click', () => { Story.hideDlg(); this.teleportNear(); });
    D.querySelector('[data-walk]')?.addEventListener('click', () => { Story.hideDlg(); this.ctx.toast('🚶 Đi theo mũi tên vàng dưới chân nhé! Tới nơi chạm vào người có dấu ❗'); });
    D.querySelector('[data-go]')?.addEventListener('click', () => { Story.hideDlg(); this.approach(); });
  },
  /** dịch chuyển tới chỗ cách người cần gặp ~18 m, rồi tự chạy tới */
  async teleportNear() {
    const c = this.cur; if (!c || this.ctx.busy()) return;
    const h = c.host.pos, d0 = Math.hypot(h.x, h.z) || 1;
    const base = Math.atan2(-h.z / d0, -h.x / d0);              // ưu tiên phía quảng trường (thường là đường đi)
    let pt = null;
    for (let k = 0; k < 24 && !pt; k++) {
      const a = base + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.27, r = TELE_D + (k > 12 ? -5 : 0);
      const x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r;
      if (this.good(x, z) && this.clearTo(x, z, h.x, h.z)) pt = { x, z };      // đứng được + nhìn thẳng tới người cần gặp (khỏi đi vòng)
    }
    for (let k = 0; k < 24 && !pt; k++) { const a = base + k * 0.27, x = h.x + Math.cos(a) * TELE_D, z = h.z + Math.sin(a) * TELE_D; if (this.good(x, z)) pt = { x, z }; }
    if (!pt) pt = this.fix(h.x - Math.cos(base) * -TELE_D, h.z - Math.sin(base) * -TELE_D);
    await this.ctx.teleport(pt.x, pt.z);
    this.refine();
    setTimeout(() => this.approach(), 700);
  },
  clearTo(ax, az, bx, bz) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d);
    for (let i = 1; i < n - 2; i++) { const k = i / n, x = ax + (bx - ax) * k, z = az + (bz - az) * k; if (!this.good(x, z)) return false; }
    return true;
  },
  approach() {
    const c = this.cur; if (!c || this.mode) return;
    const n = c.host, { S } = this.ctx;
    if (this.distToHost() < 2.9) { this.begin(n); return; }
    const pt = Npc.approach(n, S.T.pos);
    this.ctx.walkTo(pt);
    Npc.want(n);
  },

  // ───────── nói chuyện trên map ─────────
  mappable(s) { return !!s && !IN_DLG.has(s.do); },
  begin(n) {
    if (this.mode || !this.cur) return;
    Npc.pending = null; Npc.hide();
    this.mode = 'map';
    for (const o of this.cur.all) o.hold = true;
    const S = this.ctx.S; this.calm0 = S.calm || 0; S.calm = 1e6;           // đang nói chuyện: tắt các bảng tự bật (nhắc làm bài…)
    $('ask-no')?.click();
    Story.hideDlg(); Story.close();
    this.frame(n);
    this.ov.classList.add('show');
    this.runSteps();
  },
  /** máy quay: đứng sau lưng mình nhìn về phía người nói */
  frame(n) {
    const C = Core.CAM, { S, nearX } = this.ctx; if (!C || !n) return;
    if (!this.camSave) this.camSave = { dist: C.distGoal, pitch: C.pitchGoal };
    const x = nearX(n.pos.x, S.T.pos.x), z = nearX(n.pos.z, S.T.pos.z);
    C.yawGoal = Math.atan2(S.T.pos.x - x, S.T.pos.z - z) + 1.15; C.distGoal = 8.5; C.pitchGoal = 0.62;      // nhìn chéo: thấy cả mình lẫn người nói
    // cỏ cao / bụi giữa máy quay và 2 người → rạp xuống (giống lúc đánh nhau)
    const cx = Math.sin(C.yawGoal), cz = Math.cos(C.yawGoal), T = S.T.pos;
    S.world.clearAreas?.([{ x: T.x, z: T.z, r: 3.5 }, { x, z, r: 3.5 }, { x: (T.x + x) / 2, z: (T.z + z) / 2, r: 3 }, ...[3, 6, 9].map(k => ({ x: T.x + cx * k, z: T.z + cz * k, r: 2.6 + k * 0.2 }))]);
  },
  async runSteps() {
    while (this.mode === 'map') {
      const q = Story.quest, i = Story.st.step;
      if (!q || !this.cur || q !== this.cur.q) { this.end(); return; }
      if (i >= q.steps.length) { this.end(); Story.dlg.classList.add('show'); Story.complete(); return; }
      const s = q.steps[i];
      if (!this.mappable(s)) { this.toDlg(s, i); return; }
      const ok = await this.playStep(s);
      if (!ok || this.mode !== 'map') return;
      Story.st.step++; Story.save();
    }
  },
  /** bước không diễn trên map → hộp cốt truyện cũ (xong tự quay về map qua Story.onStep) */
  toDlg(s, i) {
    this.hideUi();
    if (s.do === 'lesson') { this.end(); Story.dlg.classList.add('show'); Story.drawStep(s, i); return; }
    this.mode = 'dlg';
    Story.dlg.classList.add('show'); Story.drawStep(s, i);
  },
  onStep(s) {
    if (this.mode !== 'dlg' || !this.mappable(s) || !this.cur || this.distToHost() > 14) return false;
    Story.hideDlg(); this.mode = 'map'; this.ov.classList.add('show'); this.runSteps(); return true;
  },
  speaker(s) {
    const c = this.cur;
    let nm = s.npc ? join(s.npc) : (FIGHT.has(s.do) && s.vs && s.vs !== 'wild' ? join(s.vs) : '');
    if (s.do === 'call' || s.do === 'radio') return { n: null, label: s.do === 'call' ? `📞 ${nm || '…'}` : '📻 Radio' };
    if (nm && c.people.get(nm)) return { n: c.people.get(nm), label: nm };
    if (nm) return { n: c.host, label: nm };
    return { n: null, label: '📖 Câu chuyện' };
  },
  async playStep(s) {
    const who = this.speaker(s);
    const lines = (s.say || []).concat(s.notes || [], s.clues || []);
    if (who.n) this.frame(who.n);
    for (const l of lines) {
      const mine = /^(excuse me|thank you|hello, officer|hi, i'm \{name\})/i.test(l[0]);      // câu của chính mình trong lời thoại
      if (!(await this.say(mine ? { n: null, label: '🧒 ' + pname(), me: true } : who, l))) return false;
    }
    // tới lượt mình
    let res;
    if (s.do === 'speak' && lines.length) res = await this.answer({ q: ['Read it aloud with me!', 'Đọc to theo nhé!'], opts: lines.slice(0, 2), right: null });
    else if (s.ask) {
      if (!(await this.say(who, s.ask.q))) return false;
      res = await this.answer({ q: s.ask.q, opts: s.ask.a.map(t => [t, '']), right: 0 });
    } else {
      const R = REPLY[FIGHT.has(s.do) ? 'fight' : s.do] || REPLY.default;
      res = await this.answer({ q: ['Say:', 'Nghe mẫu rồi nói theo 1 câu:'], opts: R, right: null });
    }
    if (!res) return false;
    // đáp lại (đúng hay sai đều nói tiếp)
    if (res.heard || res.tap != null) await this.say({ n: null, label: '🧒 ' + pname(), me: true }, [res.said, ''], { auto: 1.4 });
    if (s.ask && !res.right) { if (!(await this.say(who.n ? who : { n: this.cur.host, label: this.cur.host.def.name }, [`Hmm… I think it is "${fill(s.ask.a[0])}".`, `Hình như là "${fill(s.ask.a[0])}" đó.`]))) return false; }
    else if (!(await this.say(who.n ? who : { n: this.cur.host, label: this.cur.host.def.name }, pick(s.ask ? PRAISE : PRAISE_SOFT), { auto: 1.5 }))) return false;
    // việc của bước
    const mon = Array.isArray(s.pokemon) ? s.pokemon : s.pokemon ? [s.pokemon] : [];
    if (FIGHT.has(s.do)) return this.fight(s, mon);
    if (s.do === 'gift') {
      Story.giveSide(s.pokemon); this.popMon(s.pokemon, who.n);
      const nm = species(s.pokemon)?.name || 'Pokémon';
      await this.say({ n: null, label: '🎉' }, [`${nm} is with you now!`, `${nm} đã về với bạn!`], { auto: 2.6 });
    }
    if (s.do === 'evolve') { const x = Story.st.side.find(p => p.id === s.from); if (x) { x.id = s.to; Story.save(); } this.popMon(s.to, who.n); this.ctx.toast(`✨ ${species(s.from)?.name || ''} tiến hoá thành ${species(s.to)?.name || ''}!`); }
    if (s.do === 'farewell' && !STORY_RULES.farewellKeeps) { Story.st.side = Story.st.side.filter(p => p.id !== s.pokemon); Story.save(); }
    return true;
  },
  /** đánh nhau: dùng trận sẵn có ngay tại chỗ */
  async fight(s, mon) {
    for (;;) {
      this.hideUi(); this.mode = 'fight';
      const res = await Story.ctx.fight(mon[0] || 25, s.do);
      if (!this.cur) return false;
      this.mode = 'map'; this.ov.classList.add('show');
      if (res && (res.won || res.caught)) { this.ctx.toast(s.badge ? `🏅 Bạn giành được ${s.badge}!` : '🎉 Thắng rồi!'); return true; }
      const again = await this.choice(res === null ? '⚠️ Chỗ này hẹp quá, chưa đấu được.' : '💪 Chưa thắng — Pokémon nghỉ một chút rồi đấu lại nhé!', ['⚔️ Đấu lại', 'Để sau']);
      if (again !== 0) { this.pauseTalk(); return false; }
    }
  },
  /** Pokémon nhận được hiện ra, nhảy lên rồi chạy tới chỗ mình */
  popMon(id, from) {
    const { S, H } = this.ctx; if (!id) return;
    const src = from && from.char ? from.char.group.position : S.T.pos;
    const p = new PkmSprite(id, { scale: 0.85 }); const x = src.x + 0.8, z = src.z + 0.8;
    p.group.position.set(x, H(x, z), z); Core.scene.add(p.group);
    p.load(30).then(() => { p.squash.set(1.3, 0.7); }).catch(() => {});
    this.pops.push({ p, t: 0 });
  },
  /** hiện 1 câu trên đầu người nói; chờ chạm (auto: tự sang sau n giây) */
  say(who, line, { auto = 0 } = {}) {
    return new Promise(res => {
      this.line = line; this.who = who; this.bubT = 0;
      const b = this.bub;
      b.classList.remove('show'); void b.offsetWidth;
      b.classList.toggle('me', !!who.me);
      b.querySelector('.n').textContent = who.label || '';
      b.querySelector('.e').textContent = fill(line[0]);
      b.querySelector('.v').textContent = line[1] && line[1] !== '…' ? fill(line[1]) : '';
      b.classList.add('show'); this.place();
      if (!who.me) speakEn(fill(line[0]));
      this.ov.querySelector('.tap').style.display = '';
      this.wait = ok => { this.wait = null; clearTimeout(this.autoT); res(ok); };
      if (auto) this.autoT = setTimeout(() => this.wait && this.wait(true), auto * 1000);
    });
  },
  tap() { if (this.ans.classList.contains('show')) return; if (this.wait) this.wait(true); },
  /** lượt của học sinh: câu mẫu + 🎤. Trả { right, said, heard, tap } (null nếu tạm dừng) */
  answer({ q, opts, right }) {
    return new Promise(res => {
      this.ov.querySelector('.tap').style.display = 'none';
      // 04/12 (thầy chốt): câu hỏi → chỉ hiện câu hỏi + 🎤; bấm 💡 Gợi ý mới hiện ĐÁP ÁN ĐÚNG để chọn hoặc nói theo.
      //                    câu đáp lại → hiện câu mẫu, máy TỰ ĐỌC MẪU trước rồi (nếu đã cho phép micro) tự bật mic.
      const isQ = right != null, show = isQ ? [right] : opts.map((o, k) => k);
      const A = this.ans; let done = false, tries = 0;
      A.innerHTML = `<div class="h"><span>🗣️ Đến lượt bạn!</span>${isQ ? '<button data-hint>💡 Gợi ý</button>' : ''}<button data-skip>Bỏ qua ▶</button></div>
        <div class="q">${isQ ? esc(fill(q[0])) + ' ' : ''}<small>${esc(fill(q[1] || ''))}</small></div>
        <div class="ops"${isQ ? ' hidden' : ''}>${show.map(k => `<button class="op" data-k="${k}"><b>${isQ ? '💡 ' : ''}${esc(fill(opts[k][0]))}${opts[k][1] ? `<small>${esc(fill(opts[k][1]))}</small>` : ''}</b><i data-hear>🔊</i></button>`).join('')}</div>
        <div class="mic">${this.micOff ? '' : '<button data-mic aria-label="Nói">🎤</button>'}<div data-st></div></div>`;
      A.classList.add('show');
      const st = A.querySelector('[data-st]'), ops = A.querySelector('.ops');
      const tip = () => this.micOff
        ? (isQ && ops.hidden ? 'Máy này chưa dùng được micro — bấm <b>💡 Gợi ý</b> rồi chạm vào câu trả lời nhé.' : 'Máy này chưa dùng được micro — <b>chạm vào câu</b> để trả lời (đọc to theo cũng được!).')
        : (isQ && ops.hidden ? 'Bấm <b>🎤</b> rồi <b>nói</b> câu trả lời. Khó quá thì bấm <b>💡 Gợi ý</b>.' : 'Nghe mẫu rồi bấm <b>🎤</b> <b>nói theo</b>. Chưa nói được thì chạm vào câu.');
      st.innerHTML = tip();
      const finish = r => { if (done) return; done = true; clearTimeout(autoT); this.stopRec(); A.classList.remove('show'); this.answering = null; res(r); };
      this.answering = () => finish(null);
      const judge = (k, heard) => {
        const isRight = right == null ? true : k === right;
        A.querySelectorAll('.op').forEach(b => { if (+b.dataset.k === k) b.classList.add(isRight ? 'ok' : 'no'); b.disabled = true; });
        setTimeout(() => finish({ right: isRight, said: heard || fill(opts[k][0]), heard, tap: heard ? null : k }), 650);
      };
      A.querySelectorAll('.op').forEach(b => b.onclick = e => {
        if (e.target.closest('[data-hear]')) { speakEn(fill(opts[+b.dataset.k][0])); return; }
        speakEn(fill(opts[+b.dataset.k][0])); judge(+b.dataset.k, '');
      });
      A.querySelector('[data-skip]').onclick = () => finish({ right: right == null, said: '', heard: '', tap: null, skip: true });
      const mic = A.querySelector('[data-mic]');
      const listen = async () => {
        if (done) return;
        if (this.rec) { try { this.rec.stop(); } catch (e) { /* */ } return; }
        try { this.rec = await startRecording(6000); this.micReady = true; }
        catch (e) { this.micOff = true; mic && mic.remove(); st.innerHTML = tip(); return; }
        mic.classList.add('on'); mic.textContent = '⏹'; st.innerHTML = '🎤 Đang nghe… nói đi! (chạm ⏹ khi nói xong)';
        const blob = await this.rec.blob; this.rec = null;
        if (done) return;
        mic.classList.remove('on'); mic.textContent = '🎤'; st.textContent = 'Đang nghe lại…';
        let heard = '';
        try { const r = await transcribeBoth(blob); heard = (r.server || r.browser || '').trim(); } catch (e) { /* */ }
        if (done) return;
        if (!heard) { tries++; st.innerHTML = tries < 2 ? 'Chưa nghe rõ — bấm 🎤 nói to hơn chút nhé!' : 'Vẫn chưa nghe rõ — ' + (isQ ? 'bấm <b>💡 Gợi ý</b> rồi chạm vào câu nhé.' : '<b>chạm vào câu</b> để trả lời nhé.'); return; }
        let best = 0, bk = right ?? 0;
        opts.forEach((o, k) => { const sc = score(heard, fill(o[0])); if (sc > best) { best = sc; bk = k; } });
        st.innerHTML = `🎤 Mình nghe: “<b>${esc(heard)}</b>”`;
        // không giống câu nào: câu hỏi → coi như trả lời sai (vẫn nói tiếp); câu đáp → nói gì cũng được
        judge(best >= 0.5 || right == null ? bk : -1, heard);
      };
      if (mic) mic.onclick = () => { clearTimeout(autoT); listen(); };
      /** đọc 1 câu mẫu rồi (nếu đã từng cho phép micro) tự bật mic khi đọc xong */
      let autoT = 0;
      const readThenListen = t => {
        speakEn(t); clearTimeout(autoT);
        if (mic && this.micReady) autoT = setTimeout(() => { if (!done && !this.rec) listen(); }, 900 + t.split(/\s+/).length * 420);
      };
      A.querySelector('[data-hint]')?.addEventListener('click', e => {
        e.currentTarget.remove(); ops.hidden = false; st.innerHTML = tip();
        readThenListen(fill(opts[right][0]));
      });
      if (!isQ) setTimeout(() => !done && readThenListen(fill(opts[0][0])), 350);
      else if (mic && this.micReady) autoT = setTimeout(() => { if (!done && !this.rec) listen(); }, 700);
    });
  },
  /** hỏi chọn 1 trong vài nút (dùng khi thua trận…) */
  choice(msg, btns) {
    return new Promise(res => {
      this.ov.querySelector('.tap').style.display = 'none';
      const A = this.ans;
      A.innerHTML = `<div class="h"><span>${esc(msg)}</span></div><div class="btns">${btns.map((t, k) => `<button data-k="${k}" class="${k ? 'g' : ''}">${esc(t)}</button>`).join('')}</div>`;
      A.classList.add('show');
      this.answering = () => { A.classList.remove('show'); this.answering = null; res(-1); };
      A.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { A.classList.remove('show'); this.answering = null; res(+b.dataset.k); });
    });
  },
  stopRec() { if (this.rec) { try { this.rec.stop(); } catch (e) { /* */ } } },
  hideUi() { this.ov.classList.remove('show'); this.bub.classList.remove('show'); this.ans.classList.remove('show'); this.stopRec(); },
  /** tạm dừng giữa chừng (đã lưu tới bước đang làm) */
  pauseTalk() {
    const w = this.wait, a = this.answering;
    this.end();
    if (w) w(false); if (a) a();
    this.ctx.toast('⏸ Đã tạm dừng — chạm lại người có dấu ❗ để nói tiếp nhé.');
  },
  end() {
    if (this.mode && this.ctx.S.calm > 1e5) this.ctx.S.calm = Math.max(3, this.calm0 || 0);
    this.mode = null; this.hideUi(); this.line = null;
    if (!this.ctx.S.battle) this.ctx.S.world?.clearAreas?.([]);
    if (this.camSave) { Core.CAM.distGoal = this.camSave.dist; Core.CAM.pitchGoal = this.camSave.pitch; this.camSave = null; }
  },
  /** bong bóng bám đầu người nói (hoặc đầu mình) */
  place() {
    if (!this.bub.classList.contains('show') || !this.who) return;
    const { S, H } = this.ctx, n = this.who.n;
    let p;
    if (n && n.char) { p = n.char.group.position.clone(); p.y += (n.char.h || 2) + 0.25; }
    else { const T = S.trainer ? S.trainer.position : S.T.pos; p = V(T.x, (S.trainer ? T.y : H(T.x, T.z)) + 2.3, T.z); }
    p.project(Core.camera);
    const r = Core.canvas.getBoundingClientRect(), w = this.bub.offsetWidth || 260, hh = this.bub.offsetHeight || 90;
    const ax = (p.x + 1) / 2 * r.width, x = Math.max(w / 2 + 8, Math.min(r.width - w / 2 - 8, ax));
    const y = Math.max(hh + 12, Math.min(r.height - 150, (1 - p.y) / 2 * r.height));
    this.bub.style.left = `${r.left + x}px`; this.bub.style.top = `${r.top + y}px`;
    this.bub.style.setProperty('--tail', `${Math.max(16, Math.min(w - 16, w / 2 + ax - x))}px`);
  },

  update(dt) {
    if (!this.ctx) return;
    const { S, H, nearX } = this.ctx; if (!S.T || !S.world) return;
    this.t -= dt;
    if (this.t <= 0) {
      this.t = 1;
      const k = this.questKey();
      if (k !== this.key && !this.mode && this.kanto) { this.key = k; this.setupQuest(); }
      if (this.mode === 'dlg' && !Story.dlg.classList.contains('show')) this.end();          // đóng hộp cũ giữa chừng
    }
    const c = this.cur, due = c && Story.due();
    let d = 1e9;
    if (c) { d = this.distToHost(); if (d < 60) this.refine(); for (const o of c.all) { o.hold = !!due; if (o.tag) o.tag.visible = this.mode !== 'map'; } }      // người cần gặp đứng yên chờ · lúc nói chuyện ẩn biển tên cho đỡ rối      // người cần gặp đứng yên chờ

    // mũi tên + khoảng cách
    const showArrow = !!(due && !this.mode && !S.battle && d > 10 && !this.ctx.busy());
    this.arrow.visible = showArrow;
    if (showArrow) {
      const p = this.hostPos(), T = S.T.pos, a = Math.atan2(p.x - T.x, p.z - T.z);
      const x = T.x + Math.sin(a) * 2.3, z = T.z + Math.cos(a) * 2.3;
      this.arrow.position.set(x, H(x, z) + 0.12 + Math.sin(Core.time * 4) * 0.05, z); this.arrow.rotation.y = a;
    }
    const showDist = !!(due && !this.mode && d > 10 && !Story.dlg.classList.contains('show') && !Story.panel.classList.contains('show'));
    this.dist.classList.toggle('show', showDist);
    if (showDist) { const t = `📖 ${c.host.def.name} · ${d < 1000 ? Math.round(d) + ' m' : '…'} · bấm để 🌀`; if (this.dist.textContent !== t) this.dist.textContent = t; }
    if (this.mode === 'map') this.place();
    // Pokémon vừa nhận: nhảy lên → chạy tới mình → biến mất
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const o = this.pops[i], g = o.p.group; o.t += dt;
      if (o.t > 1) { const T = S.T.pos, mx = T.x - g.position.x, mz = T.z - g.position.z, md = Math.hypot(mx, mz); if (md > 1.2) { const s = Math.min(md, 4 * dt); g.position.x += mx / md * s; g.position.z += mz / md * s; o.p.faceByVelocity(mx, mz); } }
      g.position.y = H(g.position.x, g.position.z) + (o.t < 0.8 ? Math.sin(o.t / 0.8 * Math.PI) * 1.2 : 0);
      o.p.update(dt);
      if (o.t > 4) { o.p.setOpacity && o.p.setOpacity(Math.max(0, 1 - (o.t - 4) * 2)); }
      if (o.t > 4.5) { Core.scene.remove(g); this.pops.splice(i, 1); }
    }
  },
};
