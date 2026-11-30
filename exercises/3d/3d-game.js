/**
 * 3d-game.js — Trang chính THẾ GIỚI MỞ (3d-game.html): 1 thế giới nối vòng, 5 khu theo lớp + quảng trường.
 *
 *  - Bài học của cả 5 lớp nằm trên đường uốn khúc trong khu của lớp đó; vào game xuất hiện cạnh BÀI ĐỀ XUẤT
 *    (theo lịch, hoặc bài tiếp theo sau bài xa nhất đã làm — có thể ở lớp khác lớp đăng ký).
 *  - Pokémon bài chỉ được dựng khi ở gần (tải dần), Pokémon hoang dã tự do luôn xuất hiện quanh người chơi,
 *    loài theo khu đang đứng; Vùng hoang dã có nhiều con hiếm hơn.
 *  - Cổng điện: chọn khu muốn tới. Quảng trường: nhà thi đấu, cửa hàng… (sắp mở).
 *  - Giao diện: luôn hiện (nút về, bản đồ nhỏ, Pokémon đi cùng + Túi, hoạt động, chat, bài hôm nay);
 *    còn lại gom vào thanh bên ☰ (3d-ui-drawer.js). 5 mức đồ họa.
 *  - Nhân vật chibi 3D (3d-char.js) + hoạt động tiếng Anh (3d-ui-actions.js) + đổi Pokémon bằng bóng (3d-ball-swap.js).
 *  - Trận đấu, đánh nhanh, thu phục, online, chat, túi: dùng lại các module của bản đồ cũ.
 */
import { THREE, Core, initCore, applyViewMode, VIEW_MODES, setFocusRect } from './3d-core.js';
import { PkmSprite, updateSprites, shadowGeo, shadowMat, SpriteStats } from './3d-sprites.js';
import { initFX, glow, shockRing, sparkBurst, tween, calcCP } from './3d-skill.js';
import { Battle, calcStats } from './3d-battle.js';
import { Coop, CoopBattle } from './3d-coop.js';
import { Sfx } from './3d-sound.js';
import { startPlaytime, isOver, lockNow } from './3d-playtime.js';
import { ALL_CLASSES, loadLessons, findTodayId, getPassed, getTeam, setMission, trainerClass, randomLessonNode, normalizeId } from './3d-data.js';
import { dailyLegendPool, dailyWaterPool, dayKey } from './3d-daily.js';
import { Dex } from './3d-pokedex.js';
import { addAura } from './3d-aura.js';
import { CamPad } from './3d-campad.js';
import { Mount, MOUNT_SAY, abilities } from './3d-mount.js';
import { species } from './3d-data-species.js';
import { DuoBattle } from './3d-duo.js';
import { Rocket } from './3d-rocket.js';
import { ROCKET_REWARD } from './3d-data-rocket.js';
import { Guild } from './3d-guild.js';
import { GUILD_ZONES, GUILD_REWARD, GUILD_REMATCH, GUILD_SET_BONUS, guildList, myMedals, addMedal, takeSetBonus } from './3d-data-guild.js';
import { addReward } from './3d-battle.js';
import { pickSpecies, wildInfo, RARITY, WILD_RESPAWN, HITS_BY_STARS, QUICK_MAX_STARS, AGGRO_RATE } from './3d-wildlife.js';
import { QuickFight } from './3d-quickfight.js';
import { Perf } from './3d-perf.js';
import { Online } from './3d-online.js';
import { PvpBattle } from './3d-pvp.js';
import { Social, Bag } from './3d-social.js';
import { buildOpenWorld, buildOverview } from './3d-world-open.js';
import { ZONES, GFX, GFX_ORDER, PLAZA, zoneByClass, NIGHT_POOL, NIGHT_SHARE, WATER_Y } from './3d-data-world.js';
import { Ambient } from './3d-world-ambient.js';
import { WORLD, wrap, nearX } from './3d-world-noise.js';
import { Drawer } from './3d-ui-drawer.js';
import { SoundUI } from './3d-ui-sound.js';
import { Chibi, loadLook, saveLook, DEFAULT_LOOK, emote, updateEmotes, ACT_DUR } from './3d-char.js';
import { Actions, speakEn } from './3d-ui-actions.js';
import { FRUITS, FRUIT_MAX } from './3d-data-actions.js';
import { ballSwap } from './3d-ball-swap.js';
import { treeNear } from './3d-world-flora.js';
import { dressChibi, tickGear } from './3d-char-gear.js';
import { getEquipped, gearLook } from './3d-data-gear.js';
import { Shop } from './3d-ui-shop.js';
import { Gym } from './3d-gym.js';
import { Rank } from './3d-ui-rank.js';
import { House } from './3d-vocab-house.js';
import { LEADERS } from './3d-data-gym.js';
import { Friends } from './3d-friends.js';
import { Party } from './3d-party.js';
const GYM_PKM = Object.fromEntries(Object.entries(LEADERS).map(([c, L]) => [c, L.pkm]));

const AGGRO_R = 6, CHASE_SPEED = 3.6, CALM_AFTER = 20;
const WILD_N = 30;                 // số Pokémon hoang dã quanh người chơi
const LESSON_SHOW_R = 62;          // dựng Pokémon bài khi tới gần
const LESSON_DROP_R = 90;

const $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const IMG = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;

const S = {
  data: {}, world: null, todayId: null, todayCls: null,
  lessons: [],              // mọi bài (cả 5 lớp) — chỉ con ở gần mới có sprite
  wilds: [],                // các bài đang được dựng (ở gần)
  minis: [], lead: null, leadData: null, team: [],
  trainer: null, char: null, T: { pos: V(), target: null, speed: 4.6, walkT: 0, run: false, vel: 0 },
  swim: false, swimLand: 0, swapping: false, emoT: 0,
  L: { pos: V() },
  battle: null, marker: null, ask: null, portalCD: 0, spotCD: 0,
  view: localStorage.getItem('t3d_view') || 'iso',
  battleCam: localStorage.getItem('t3d_bcam') || 'low',
  zone: null,
};
const H = (x, z) => (S.world ? S.world.heightAt(x, z) : 0);
Core.groundH = (x, z) => (S.world ? H(x, z) : -1e9);   // camera không chui xuống đất

// ───────────────────────── Khởi động ─────────────────────────
async function main() {
  // Giới hạn thời gian chơi 3D mỗi ngày (Secret PLAY_MINUTES): hết giờ thì khoá, không dựng thế giới
  if (isOver()) { lockNow({ onLoad: true }); return; }
  startPlaytime();
  initCore($('c'));
  Core.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  Core.scene.add(Core.sun.target);
  initFX(Core.scene, $('fx-layer'));
  // 5 mức đồ họa (khoá lưu riêng, máy chậm chỉ gợi ý hạ mức)
  Perf.order = GFX_ORDER; Perf.storeKey = 't3d_gfx'; Perf.suggestOnly = true; Perf.prOf = t => GFX[t].pr;
  Perf.onChange = (t, reason) => {
    S.world?.setQuality(t);
    if (reason === 'auto') toast(`Máy tự chọn đồ họa: ${GFX[t].label}. Đổi trong ☰ → Đồ họa`);
  };
  Perf.onSuggest = t => suggestLower(t);
  Perf.init('low');                             // lần đầu: Nhẹ cho chắc, máy tự đo rồi nâng/hạ
  bindHud();
  setLevel(localStorage.getItem('selected_level') || 'de');
  Core.onTick(tick);
  patchQuiz();
  Online.heightAt = H;
  Online.toWire = (x, z) => [wrap(x), wrap(z)];
  Online.toLocal = (x, z) => [nearX(x, S.T.pos.x), nearX(z, S.T.pos.z)];
  Online.on('match', d => startPvp(d));
  Online.on('toast', m => toast(m));
  // bạn bè (Firebase) + nhóm (server) — 3d-friends.js, 3d-party.js
  Friends.init({ name: Online.name, cls: Online.className || '0' });
  Party.init({
    Online, S, toast,
    teleport: (x, z) => teleportXZ(x, z),
    walkTo: (x, z, run) => {
      if (S.battle || S.swapping) return;
      const pt = V(x, 0, z);
      if (!S.world.isWalkable(x, z)) return;
      S.calm = Math.max(S.calm || 0, 1.5);           // đang đi theo trưởng nhóm: không tự hỏi đánh bài / quái
      S.T.run = run; S.T.speed = run ? 5.4 : 3.3; S.T.target = pt;
    },
  });
  // cùng nhóm đánh quái (3d-coop.js)
  Coop.init({
    Online, Party, S, toast,
    calcMine: () => { const d = S.leadData || {}; return { pkmId: S.lead ? S.lead.id : (d.id || 25), pname: d.name || 'Pokémon', type: d.type || 'normal', lv: d.lv || 1, maxHp: calcStats(d, false).maxHp, cp: calcCP(d.baseStats, d.lv || 1) }; },
    startGuest: (setup, hostName) => startCoopGuest(setup, hostName),
  });
  Social.init({
    Online, S, setupLead, toast, goto: goToRemote, Friends, Party,
    zoneName: (x, z) => { const Z = S.world && S.world.zoneAt(x, z); return Z ? `${Z.icon} ${Z.name}` : 'thế giới 3D'; },
    gotoXZ: (x, z, name) => { if (!S.battle) teleportXZ(x + 2, z + 2).then(() => toast(`📍 Đã tới chỗ ${name}!`)); },
  });
  Bag.init({ S, setupLead, toast });
  SoundUI.init({ tier: () => Perf.tier, onChange: updateSndIcon });
  Drawer.init({
    soundUI: SoundUI,
    zones: ZONES,
    onLessons: () => toggleLessons(true),
    onZone: z => travelTo(z),
    onFriends: () => Social.open('players'),
    onLook: () => { if (!S.battle) Actions.openLook(false); },
    onShop: () => { if (!S.battle) Shop.open(); },
    onDex: () => { if (!S.battle) Dex.open(); },
    onMedals: () => { if (!S.battle) Guild.openBook(S.todayCls); },
    onRank: () => Rank.open(),
    level: { get: () => localStorage.getItem('selected_level') || 'de', set: setLevel },
    view: { get: () => S.view, set: setView, list: Object.entries(VIEW_MODES).map(([v, m]) => ({ v, label: m.label })) },
    gfx: { get: () => Perf.tier, set: t => { Perf.set(t); toast(`Đồ họa: ${GFX[t].label}`); }, list: GFX_ORDER.map(v => ({ v, label: GFX[v].label })) },
    sound: { get: () => !Sfx.muted, set: on => { Sfx.setMuted(!on); if (on) Sfx.select(); } },
    stats: { get: () => $('perf').classList.contains('show'), set: on => $('perf').classList.toggle('show', on) },
    ambient: { get: () => Ambient.isOn(Perf.tier), set: on => { Ambient.set(on); toast(on ? '🍃 Đã bật tiếng môi trường' : 'Đã tắt tiếng môi trường'); } },
    toast,
  });
  Actions.init({
    context: actContext,
    run: doAct,
    current: () => (S.char && S.char.act && !ACT_DUR[S.char.act] ? S.char.act : (S.swim ? 'swim' : null)),
    look: {
      get: () => loadLook() || S.char?.look || DEFAULT_LOOK,
      preview: l => S.char && S.char.setLook(l),
      save: l => { saveLook(l); S.char && S.char.setLook(l); Online.setLook(lookPayload()); toast('✔ Đã lưu nhân vật!'); },
      camera: lookCamera,
    },
  });
  Mount.init({
    S, H, waterY: WATER_Y,
    isWalkable: (x, z) => S.world.isWalkable(x, z),
    caption: (e, n) => Actions.caption({ ...e, say: e.say.replace('{n}', n), vi: e.vi.replace('{n}', n) }, null, 'mount_' + e.word),
    act: a => Online.act(a),
    toast,
  });
  Rocket.init({
    S, H, get world() { return S.world; },
    canAttack: () => !S.battle && !S.swapping && !House.active && canBeAttacked(),
    onAttack: n => startDuo(n),
    say: (en, vi, T) => Actions.caption({ icon: '🚀', word: `${T.name} · ${T.team}`, say: en, vi }, null, 'rocket_' + en),
  });
  Guild.init({
    S, H, get world() { return S.world; },
    canAsk: () => !S.battle && !S.ask && !S.swapping && !House.active && (S.calm || 0) <= 0,
    ask: n => askGuild(n),
  });
  Shop.init({
    preview: eq => S.char && dressChibi(S.char, eq),
    commit: bought => {
      if (!S.char) return;
      dressChibi(S.char, getEquipped());
      Online.setLook(lookPayload());
      if (bought) for (let i = 0; i < 6; i++) setTimeout(() => emote(Core.scene, V(S.T.pos.x + (Math.random() - 0.5), S.trainer.position.y + 1 + Math.random(), S.T.pos.z + (Math.random() - 0.5)), 'star', 0.34), i * 90);
    },
    camera: on => { lookCamera(on, 0.34); S.spin = on; },
    toast,
  });
  Rank.init();
  House.init({ S, toast, flash, lessonWords: () => (S.lessons.find(l => l.node.id === S.todayId)?.node.words || []), cls: () => S.todayCls || trainerClass(), onExit: () => { S.spotCD = 6; } });
  Gym.init({ S, H, nearX, toast, resetActs: () => resetActs(), onBadge: () => { if (Rank.isOpen) Rank.render(); } });
  Online.look = lookPayload();
  Online.waterY = WATER_Y;
  Online.connect();
  await loadWorld();
}

/** Bài đề xuất: theo lịch lớp đăng ký; không có lịch → bài kế tiếp sau bài XA NHẤT đã làm (mọi lớp) */
async function findRecommended() {
  const tc = trainerClass();
  const passed = getPassed();
  // bài xa nhất đã làm (theo lớp rồi theo số bài)
  let best = null;
  for (const cls of ALL_CLASSES) for (const n of S.data[cls].nodes) {
    if (n.type !== 'island' || !passed.includes(n.id)) continue;
    const k = parseInt(cls, 10) * 1e6 + normalizeId(n.id.split(' ')[0]);
    if (!best || k > best.k) best = { k, cls, n };
  }
  // lịch của lớp đăng ký (nếu có thì ưu tiên)
  const id = await findTodayId(S.data[tc].nodes, tc);
  const sched = S.data[tc].nodes.find(n => n.id === id);
  const firstTodo = cls => S.data[cls].nodes.find(n => n.type === 'island' && !passed.includes(n.id));
  if (best && parseInt(best.cls, 10) > parseInt(tc, 10)) {
    // đã học vượt sang lớp trên → khu của lớp đó
    const nodes = S.data[best.cls].nodes, i = nodes.indexOf(best.n);
    const next = nodes.slice(i + 1).find(n => n.type === 'island' && !passed.includes(n.id))
      || ALL_CLASSES.filter(c => parseInt(c, 10) > parseInt(best.cls, 10)).map(firstTodo).find(Boolean) || best.n;
    return { id: next.id, cls: next.class || best.cls };
  }
  if (sched) return { id: sched.id, cls: tc };
  const t = firstTodo(tc) || S.data[tc].nodes[0];
  return { id: t?.id, cls: tc };
}

async function loadWorld() {
  showLoading('Đang tải danh sách bài của 5 lớp…');
  try {
    const arr = await Promise.all(ALL_CLASSES.map(c => loadLessons(c)));
    ALL_CLASSES.forEach((c, i) => { S.data[c] = arr[i]; });
  } catch (e) { console.error(e); showLoading('Không tải được danh sách bài. Kiểm tra mạng rồi tải lại trang.', true); return; }
  const nodes = Object.fromEntries(ALL_CLASSES.map(c => [c, S.data[c].nodes]));
  showLoading('Đang dựng thế giới…');
  await new Promise(r => setTimeout(r, 30));
  S.world = buildOpenWorld(Core.scene, nodes, Perf.tier);
  S.world.onNight = on => { if (S.trainerLamp) S.trainerLamp.visible = on; if (window.__t3dReady) toast(on ? '🌙 Trời tối rồi — Pokémon ban đêm bắt đầu xuất hiện!' : '🌅 Trời sáng rồi!'); };
  S.world.weather.onThunder = () => Sfx.thunder(0.5);
  S.world.weather.onChange = W => { if (window.__t3dReady) toast(`${W.icon} ${W.name}`); };
  // mọi bài của cả 5 lớp
  S.lessons = [];
  S.world.zones.forEach(Z => Z.spots.forEach(sp => S.lessons.push({
    kind: 'lesson', node: sp.node, spot: sp, isBoss: sp.isBoss, cls: Z.cls, p: null, status: 'todo',
    pos: V(sp.x, 0, sp.z), zone: { x: sp.x, z: sp.z, radius: sp.radius }, cooldown: 0,
  })));
  const rec = await findRecommended();
  S.todayId = rec.id; S.todayCls = rec.cls;
  refreshStatuses(true);
  if (!S.trainer) S.trainer = makeTrainer();
  Gym.setupNPCs(S.world.plazaSpots);
  setupLead();
  const today = S.lessons.find(l => l.node.id === S.todayId) || S.lessons[0];
  placeNear(today.spot);
  showLoading('Đang dựng cảnh quanh bạn… 0%');
  S.world.onProgress = null;
  await S.world.warm(S.T.pos.x, S.T.pos.z);
  for (let i = 0; i < WILD_N; i++) spawnMini();
  updateLessonSprites(true);
  S.overview = buildOverview(S.world.layout, 240, () => { S.overviewDone = true; });
  hideLoading();
  S.calm = 12;
  Perf.startProbe();
  Online.join('world', S.T.pos, S.leadData?.id);
  updateZoneHud(true);
  const z = zoneByClass(rec.cls);
  toast(`📍 Bài hôm nay ở khu ${z.icon} ${z.name} (Lớp ${rec.cls})`);
  if (!loadLook() && !/[?&]notrainer=1/.test(location.search)) setTimeout(() => Actions.openLook(true), 600);
}

// ───────────────────────── Hoạt động của nhân vật ─────────────────────────
function getFruits() { try { return JSON.parse(localStorage.getItem('t3d_fruits')) || {}; } catch (e) { return {}; } }
function setFruits(f) { localStorage.setItem('t3d_fruits', JSON.stringify(f)); }
const fruitTotal = f => Object.values(f).reduce((a, b) => a + b, 0);
const picked = new Map();                 // cây vừa hái → hết quả 10 phút
const treeKey = t => `${Math.round(t.x)},${Math.round(t.z)}`;

/** Chỗ đang đứng có gì: nước để bơi, cây có quả, quả trong túi, trời tối */
function actContext() {
  const px = S.T.pos.x, pz = S.T.pos.z;
  let water = S.swim;
  for (let i = 0; i < 16 && !water; i++) { const a = i / 8 * Math.PI, r = i < 8 ? 2.5 : 4.5; if (H(px + Math.cos(a) * r, pz + Math.sin(a) * r) < WATER_Y - 0.3) water = true; }
  const t = treeNear(px, pz, 2.2, FRUITS);
  const fruit = t && !(picked.get(treeKey(t)) > performance.now()) ? { ...t, fruit: FRUITS[t.k] } : null;
  const fr = getFruits(), fk = Object.keys(fr).find(k => fr[k] > 0);
  return { water, fruit, food: fk ? FRUITS[fk] : null, foodKey: fk, night: !!S.world?.sky.night };
}
function resetActs() {
  Actions.close();
  if (Shop.isOpen) Shop.close();
  if (S.char) { S.char.stop(); S.char.hold(null); }
  if (S.swim) endSwim();
  Online.act(null);
}
function stopAct() {
  if (S.char && S.char.act && !ACT_DUR[S.char.act]) S.char.stop();
  Online.act(null);
}
function endSwim() {
  S.swim = false; S.swimLand = 0;
  Online.act(null);
}
/** Làm 1 hoạt động. Trả về false nếu không làm được (không hiện chữ) */
function doAct(key, info) {
  if (S.battle || S.swapping || !S.char) return false;
  if (Mount.on && !Mount.stop()) return false;        // đang cưỡi → xuống trước
  const C = S.char;
  if (S.swim && key !== 'swim') {
    if (H(S.T.pos.x, S.T.pos.z) < WATER_Y - 0.15) { toast('🏊 Lên bờ trước đã nhé!'); return false; }
    endSwim();
  }
  if (C.act === key && !ACT_DUR[key]) { stopAct(); return false; }          // bấm lại = thôi
  const bounce = () => { if (S.L) S.L.happy = 1; };
  switch (key) {
    case 'swim': {
      if (S.swim) return true;
      const px = S.T.pos.x, pz = S.T.pos.z;
      let best = null;
      for (let r = 1.5; r <= 6 && !best; r += 0.75) for (let i = 0; i < 24; i++) {
        const a = i / 24 * Math.PI * 2, x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r;
        if (H(x, z) < WATER_Y - 0.5) { best = V(x + Math.cos(a) * 1.5, 0, z + Math.sin(a) * 1.5); break; }
      }
      if (!best) { toast('Không có chỗ nước đủ sâu ở gần.'); return false; }
      C.stop(); S.swim = true; S.swimLand = -3;
      S.T.target = best; S.T.speed = 3.4;
      Online.act('swim');
      return true;
    }
    case 'pick': {
      const t = info.fruit;
      if (!t) return false;
      const fr = getFruits();
      if (fruitTotal(fr) >= FRUIT_MAX) { toast(`🧺 Túi quả đầy rồi (${FRUIT_MAX} quả) — cho Pokémon ăn bớt nhé!`); return false; }
      S.T.target = null;
      S.trainer.rotation.y = Math.atan2(nearX(t.x, S.T.pos.x) - S.T.pos.x, nearX(t.z, S.T.pos.z) - S.T.pos.z);
      C.play('pick'); Online.act('pick');
      picked.set(treeKey(t), performance.now() + 10 * 60e3);
      setTimeout(() => C.hold({ fruit: t.fruit }), 950);
      setTimeout(() => {
        C.hold(null);
        const f = getFruits(); f[t.k] = (f[t.k] || 0) + 1; setFruits(f);
        toast(`🧺 +1 quả ${t.fruit.vi} (${t.fruit.en}) — túi có ${fruitTotal(f)} quả`);
        Online.act(null);
      }, 2200);
      return true;
    }
    case 'eat': {
      const fk = info.food && Object.keys(FRUITS).find(k => FRUITS[k] === info.food);
      const fr = getFruits();
      if (!fk || !(fr[fk] > 0)) return false;
      fr[fk]--; if (!fr[fk]) delete fr[fk]; setFruits(fr);
      S.T.target = null;
      C.play('eat'); C.hold({ fruit: info.food }); Online.act('eat');
      setTimeout(() => {
        C.hold(null);
        bounce();
        const lp = S.L.pos, top = S.lead ? S.lead.height * 0.9 + 0.3 : 1;
        for (let i = 0; i < 3; i++) setTimeout(() => {
          emote(Core.scene, V(lp.x, lp.y + top, lp.z), 'heart', 0.34);
          emote(Core.scene, V(S.T.pos.x, S.trainer.position.y + 1.9, S.T.pos.z), 'heart', 0.3);
        }, i * 180);
        const fkey = 't3d_friend', id = S.leadData.uid || S.leadData.id;
        let fm = {}; try { fm = JSON.parse(localStorage.getItem(fkey)) || {}; } catch (e) { /* */ }
        fm[id] = Math.min(999, (fm[id] || 0) + 1); localStorage.setItem(fkey, JSON.stringify(fm));
        toast(`❤️ ${S.leadData.name || 'Pokémon'} ăn cùng bạn — thân thiết +1 (${fm[id]})`);
        Online.act(null);
      }, 2300);
      return true;
    }
    default: {
      S.T.target = null;
      C.play(key);
      Online.act(key);
      if (key === 'jump' || key === 'wave') { setTimeout(bounce, 250); setTimeout(() => Online.act(null), (ACT_DUR[key] || 1) * 1000); }
      if (key === 'jump') setTimeout(() => Sfx.synth && Sfx.synth.tone({ type: 'sine', f0: 300, f1: 700, dur: 0.18, vol: 0.06 }), 200);
      S.emoT = 0.2;
      return true;
    }
  }
}
/** Ngoại hình gửi cho bạn online: dáng người + trang phục đang mặc */
function lookPayload() { return { ...(loadLook() || S.char?.look || DEFAULT_LOOK), eq: gearLook() }; }
/** Bảng chọn nhân vật / cửa hàng: kéo camera lại gần, nhìn thẳng vào mặt */
let camSave = null;
function lookCamera(on, frac = 0.44) {
  const C = Core.CAM;
  if (on) {
    if (!camSave) camSave = { d: C.distGoal, p: C.pitchGoal, l: C.lookYGoal, y: C.yawGoal };
    S.T.target = null; stopAct();
    const land = Core.W > Core.H;
    C.distGoal = land ? 6.2 : frac < 0.4 ? 13 : 9; C.pitchGoal = THREE.MathUtils.degToRad(9); C.lookYGoal = 0.85;
    C.yawGoal = S.trainer.rotation.y + 0.35;
    setFocusRect(land ? { x: 0, y: 0, w: Core.W - Math.min(420, Core.W * 0.5), h: Core.H } : { x: 0, y: 0, w: Core.W, h: Core.H * frac });
    S.lookOpen = true;
  } else {
    if (camSave) { C.distGoal = camSave.d; C.pitchGoal = camSave.p; C.lookYGoal = camSave.l; camSave = null; }
    setFocusRect(null);
    S.lookOpen = false; S.spin = false;
    S.char && S.char.play('wave');
  }
}

// ───────────────────────── Bài học: dựng / dọn theo khoảng cách ─────────────────────────
function statusOf(node, passed) {
  if (node.id === S.todayId) return 'today';
  if (node.type === 'boss') return passed.includes(node.id) ? 'done' : 'todo';
  return passed.includes(node.id) ? 'done' : 'todo';
}
function updateLessonSprites(force) {
  const px = S.T.pos.x, pz = S.T.pos.z;
  const active = [];
  for (const l of S.lessons) {
    const nx = nearX(l.spot.x, px), nz = nearX(l.spot.z, pz);
    const d = Math.hypot(nx - px, nz - pz);
    if (!l.p && d < LESSON_SHOW_R) activateLesson(l, nx, nz);
    else if (l.p && d > LESSON_DROP_R && !(S.battle && S.battle.wild === l)) deactivateLesson(l);
    else if (l.p) {
      // thế giới nối vòng: giữ con bài ở bản sao gần người chơi
      const sx = nearX(l.pos.x, px) - l.pos.x, sz = nearX(l.pos.z, pz) - l.pos.z;
      if (sx || sz) { l.pos.x += sx; l.pos.z += sz; l.zone.x += sx; l.zone.z += sz; if (l.target) { l.target.x += sx; l.target.z += sz; } l.p.group.position.copy(l.pos); }
    }
    if (l.p) active.push(l);
  }
  S.wilds = active;
}
function activateLesson(l, nx, nz) {
  const isBoss = l.isBoss;
  const p = new PkmSprite(l.node.pokeId, { scale: isBoss ? 1.6 : 1 });
  const acts = ['wander', 'wander', 'wander', 'sleep', 'play'];
  Object.assign(l, { p, act: isBoss ? 'guard' : acts[(Math.random() * acts.length) | 0], target: null, wait: rand(0.5, 3), speed: rand(0.8, 1.3), loadReq: false });
  l.zone = { x: nx, z: nz, radius: l.spot.radius };
  l.pos.set(nx + (isBoss ? 0 : rand(-1, 1)), 0, nz + (isBoss ? 0 : rand(-1, 1)));
  l.pos.y = H(l.pos.x, l.pos.z) + (isBoss ? 0.35 : 0);
  if (l.act === 'sleep') p.animSpeed = 0.35;
  p.group.position.copy(l.pos);
  l.tag = makeTag(l); l.tag.visible = false; p.group.add(l.tag);
  l.ring = makeRing(isBoss ? 1.5 : 1); p.group.add(l.ring);
  Core.scene.add(p.group);
}
function deactivateLesson(l) {
  Core.scene.remove(l.p.group);
  l.tag?.material.map.dispose(); l.tag?.material.dispose();
  l.p = null; l.tag = null; l.ring = null; l.loadReq = false;
}

// ───────────────────────── Tải ảnh động theo khoảng cách ─────────────────────────
const LOAD_R = 40;
function loadNearby() {
  if (!S.world) return;
  [...S.wilds, ...S.minis]
    .filter(w => w.p && !w.loadReq && !w.hidden)
    .map(w => ({ w, d: Math.hypot(w.pos.x - S.T.pos.x, w.pos.z - S.T.pos.z) }))
    .filter(o => o.d < LOAD_R || o.w.status === 'today')
    .sort((a, b) => a.d - b.d)
    .forEach(({ w, d }) => {
      w.loadReq = true;
      w.p.load(d).then(ok => { if (ok && w.tag) { w.tag.position.y = w.p.height + 0.3; w.tag.visible = !(S.battle && S.battle.wild === w); } });
    });
}

// ───────────────────────── Pokémon hoang dã tự do (quanh người chơi) ─────────────────────────
const RANK = { c: 0, u: 1, r: 2, e: 3, L: 4, X: 5 };
function pickFromPool(pool) {
  const tot = pool.reduce((a, [, r]) => a + RARITY[r].w, 0);
  let r = Math.random() * tot;
  for (const [id, rr] of pool) { r -= RARITY[rr].w; if (r <= 0) return { id, rarity: rr }; }
  return { id: pool[0][0], rarity: pool[0][1] };
}
function speciesAt(x, z) {
  const Z = S.world.zoneAt(x, z);
  // ban đêm: một phần Pokémon là loài chỉ ra đêm (Ghost, Dark, cú…)
  if (S.world.sky.night && Math.random() < NIGHT_SHARE) return { ...pickFromPool(NIGHT_POOL), cls: Z.cls || S.todayCls, night: true };
  if (Z.cls) return { ...pickSpecies(Z.cls), cls: Z.cls };
  // vùng hoang dã / quảng trường: loài của mọi khu, bốc 2 lần lấy con hiếm hơn.
  // Riêng Vùng hoang dã (không phải quảng trường) có thêm huyền thoại 4★/5★ rất hiếm (3d-daily.js).
  // ~1% mỗi lần xuất hiện là huyền thoại 4★, ~0,07% là 5★ (4 phiếu 'c' trống = trọng số 40)
  if (Z.key === 'wild') { const lg = pickFromPool([[0, 'c'], [0, 'c'], [0, 'c'], [0, 'c'], ...dailyLegendPool()]); if (lg.id) return { ...lg, cls: S.todayCls, legend: true }; }
  const c = ALL_CLASSES[(Math.random() * ALL_CLASSES.length) | 0];
  const a = pickSpecies(c), b = pickSpecies(c);
  return { ...(RANK[b.rarity] > RANK[a.rarity] ? b : a), cls: c };
}
function makeRing(scale = 1) {
  const r = new THREE.Mesh(new THREE.RingGeometry(1.45, 1.62, 48), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }));
  r.rotation.x = -Math.PI / 2; r.position.y = 0.06; r.scale.setScalar(scale);
  return r;
}
/** Chỗ nước sâu, xa bờ (quanh vòng 5 m cũng là nước) — cho Pokémon hệ Nước bơi */
const WATER_N = 5;
function isDeep(x, z, r = 5) {
  if (H(x, z) > WATER_Y - 1.0) return false;
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; if (H(x + Math.cos(a) * r, z + Math.sin(a) * r) > WATER_Y - 0.3) return false; }
  return true;
}
function deepSpot(avoid, px, pz, rMin, rMax) {
  for (let t = 0; t < 60; t++) {
    const a = Math.random() * Math.PI * 2, r = rMin + Math.random() * (rMax - rMin);
    const x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r;
    if (!isDeep(x, z)) continue;
    if (avoid.some(o => Math.hypot(o.x - x, o.z - z) < 6)) continue;
    return V(x, 0, z);
  }
  return null;
}
function spawnMini(reuse, near = false) {
  const others = [...S.minis.filter(m => m !== reuse && !m.hidden).map(m => m.pos)];
  // giữ khoảng WATER_N con hệ Nước bơi ngoài xa bờ (nếu quanh đây có nước sâu)
  const wantWater = S.minis.filter(m => m !== reuse && m.water && !m.hidden).length < WATER_N;
  const wHome = wantWater ? deepSpot(others, S.T.pos.x, S.T.pos.z, near ? 14 : 18, near ? 60 : 80) : null;
  const home = wHome || S.world.randomSpot(others, S.T.pos.x, S.T.pos.z, near ? 14 : 20, near ? 60 : 85);
  if (!home) return null;
  const Zw = wHome ? S.world.zoneAt(home.x, home.z) : null;
  const { id, rarity, cls } = wHome ? { ...pickFromPool(dailyWaterPool(Zw.cls || S.todayCls)), cls: Zw.cls || S.todayCls } : speciesAt(home.x, home.z);
  const p = new PkmSprite(id, { scale: rarity === 'X' || rarity === 'L' ? 1.05 : rarity === 'e' ? 0.95 : rarity === 'r' ? 0.85 : 0.72 });
  const m = {
    kind: 'mini', p, home, pos: home.clone(), rarity, cls, stars: 1, name: '', hits: 1, aggro: Math.random() < AGGRO_RATE,
    act: 'wander', target: null, wait: rand(0.5, 3), speed: rand(1.1, 2.0), cooldown: 0, status: 'mini',
    zone: { x: home.x, z: home.z, radius: wHome ? 9 : 6 }, sparkT: rand(0, 1), water: !!wHome,
  };
  if (m.water) m.aggro = false;                    // con dưới nước không đuổi theo người
  m.pos.y = m.water ? WATER_Y : H(m.pos.x, m.pos.z);
  p.group.position.copy(m.pos);
  m.tag = makeTag(m); m.tag.visible = false; p.group.add(m.tag);
  m.ring = makeRing(0.8); p.group.add(m.ring);
  Core.scene.add(p.group);
  if (reuse) { const i = S.minis.indexOf(reuse); S.minis[i] = m; } else S.minis.push(m);
  wildInfo(id).then(info => { m.name = info.name; m.stars = info.stars; m.hits = HITS_BY_STARS[info.stars] || 1; drawTag(m.tag, m); });
  return m;
}
function dropMini(m) {
  Core.scene.remove(m.p.group);
  m.tag?.material.map.dispose(); m.tag?.material.dispose();
}
/** Con bị hạ / thu phục / bỏ chạy → biến mất, lát sau xuất hiện chỗ khác quanh người chơi */
function defeatMini(m) {
  m.hidden = true;
  m.p.group.visible = false;
  setTimeout(() => {
    if (!S.world || !S.minis.includes(m)) return;
    dropMini(m);
    const n = spawnMini(m, true);
    if (n) glow(n.pos.clone().setY(n.pos.y + 0.6), new THREE.Color(RARITY[n.rarity].color), 2.2, 0.6, { grow: 1.6 });
  }, WILD_RESPAWN * 1000);
}
/** Con ở quá xa (người chơi đã đi khỏi) → đưa về quanh người chơi với loài của khu mới */
function recycleMinis() {
  const T = S.T.pos;
  let budget = 2;
  for (const m of S.minis) {
    if (budget <= 0) break;
    if (m.hidden || m.chasing || (S.battle && S.battle.wild === m)) continue;
    if (Math.hypot(m.pos.x - T.x, m.pos.z - T.z) < 100) continue;
    dropMini(m);
    if (spawnMini(m)) budget--;
  }
}
function sparkleRare(m, dt) {
  if (m.hidden || (m.rarity !== 'r' && m.rarity !== 'e') || !m.p.ready || !m.p.group.visible) return;
  m.sparkT -= dt;
  if (m.sparkT > 0) return;
  m.sparkT = m.rarity === 'e' ? 0.5 : 0.9;
  if (Math.abs(m.pos.x - S.T.pos.x) + Math.abs(m.pos.z - S.T.pos.z) > 30) return;
  const c = m.p.worldCenter(V()).add(V(rand(-0.4, 0.4), rand(0, 0.6), rand(-0.4, 0.4)));
  glow(c, new THREE.Color(RARITY[m.rarity].color), m.rarity === 'e' ? 1.1 : 0.8, 0.45, { grow: 1.5 });
}
function applyWildCap() {
  if (S.battle && !S.battle.quick) return;
  const cfg = Perf.cfg, T = S.T.pos;
  S.minis.filter(m => !m.hidden)
    .map(m => ({ m, d: Math.hypot(m.pos.x - T.x, m.pos.z - T.z) }))
    .sort((a, b) => a.d - b.d)
    .forEach(({ m, d }, i) => {
      const keep = i < cfg.wildMax || m.chasing || (S.battle && S.battle.wild === m);
      m.capped = !keep;
      m.p.group.visible = keep;
      m.p.animSpeed = d > cfg.animR ? 0 : m.act === 'sleep' ? 0.35 : 1;
    });
  S.wilds.forEach(w => {
    const d = Math.hypot(w.pos.x - T.x, w.pos.z - T.z);
    w.p.animSpeed = d > cfg.animR * 1.5 ? 0 : w.act === 'sleep' ? 0.35 : 1;
  });
  // nhãn trên đầu: con nào sát camera thì ẩn (nhãn không bị che nên sẽ to che cả màn hình)
  const cam = Core.camera.position;
  for (const w of [...S.wilds, ...S.minis]) {
    if (!w.tag || !w.p || !w.p.ready || w.hidden) continue;
    const near = w.p.group.position.distanceTo(cam) < 6.5;
    if (!(S.battle && S.battle.wild === w)) w.tag.visible = !near;
  }
}

// ───────────────────────── Nhãn trên đầu ─────────────────────────
const TAG = {
  today: { bg: '#ffcb05', fg: '#4a3500', text: 'Bài hôm nay' },
  todo: { bg: '#ffffff', fg: '#24406b', text: 'Chưa làm' },
  done: { bg: '#23804a', fg: '#ffffff', text: 'Đã làm' },
  mini: { bg: '#8a5ae6', fg: '#ffffff', text: 'Hoang dã' },
};
function makeTag(w) {
  const cv = document.createElement('canvas'); cv.width = 384; cv.height = 128;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  const k = w.isBoss ? 1.25 : w.kind === 'mini' ? 0.8 : 1;
  s.scale.set(3.2 * k, 1.07 * k, 1); s.center.set(0.5, 0); s.renderOrder = 30;
  s.userData.cv = cv;
  drawTag(s, w);
  return s;
}
function drawTag(sprite, w) {
  if (!sprite) return;
  const cv = sprite.userData.cv, g = cv.getContext('2d');
  g.clearRect(0, 0, cv.width, cv.height);
  const t = TAG[w.status] || TAG.todo;
  const unk = w.kind === 'mini' && !Dex.known(w.p.id);   // chưa soi Pokédex → "???"
  let label = w.kind === 'mini' ? (unk ? '???' : `${w.name || '…'} ${'★'.repeat(w.stars || 1)}`) : w.isBoss ? `TRÙM · Bài ${w.node.range}` : `${w.node.code} · ${w.node.name}`;
  g.font = '800 30px system-ui, sans-serif';
  while (g.measureText(label).width > 370 && label.length > 6) label = label.slice(0, -2) + '…';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const full = label + (w.act === 'sleep' ? '  Zzz' : '');
  g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,0.7)'; g.fillStyle = w.isBoss ? '#ffd24a' : '#ffffff';
  g.strokeText(full, 192, 28); g.fillText(full, 192, 28);
  g.font = '900 34px system-ui, sans-serif';
  const badge = w.kind === 'mini' ? (w.aggro ? { color: '#e5483b', label: 'Hung dữ', fg: '#ffffff' } : unk ? { color: '#c9d3e3', label: 'Chưa rõ' } : RARITY[w.rarity] || RARITY.c) : null;
  const btxt = badge ? (w.aggro || unk ? badge.label : w.rarity === 'c' ? t.text : badge.label) : (w.kind === 'lesson' ? `Lớp ${w.cls} · ${t.text}` : t.text);
  const bw2 = g.measureText(btxt).width + 44;
  g.fillStyle = badge ? badge.color : t.bg; g.beginPath(); g.roundRect(192 - bw2 / 2, 62, bw2, 54, 27); g.fill();
  g.fillStyle = badge ? (badge.fg || '#10203a') : t.fg; g.fillText(btxt, 192, 90);
  sprite.material.map.needsUpdate = true;
}
function refreshStatuses(first) {
  const passed = getPassed();
  S.lessons.forEach(l => { const st = statusOf(l.node, passed); if (st !== l.status || first) { l.status = st; if (l.tag) drawTag(l.tag, l); } });
  updateZoneHud(true);
  if ($('lesson-panel').classList.contains('show')) renderLessonList();
}

// ───────────────────────── Đi lang thang ─────────────────────────
function updateWild(w, dt) {
  if (w.cooldown > 0) w.cooldown -= dt;
  if (w.hidden || !w.p || (S.battle && S.battle.wild === w) || (S.ask && S.ask.target === w)) return;
  if (w.kind === 'mini' && w.aggro && !w.capped && aggroUpdate(w, dt)) return;
  if (w.act === 'sleep' || w.act === 'guard') return;
  if (Math.abs(w.pos.x - S.T.pos.x) + Math.abs(w.pos.z - S.T.pos.z) > 60) return;
  if (!w.target) {
    w.wait -= dt;
    if (w.wait <= 0) {
      for (let k = 0; k < 4; k++) {
        const a = rand(0, Math.PI * 2), r = rand(0.4, w.zone.radius);
        const x = w.zone.x + Math.cos(a) * r, z = w.zone.z + Math.sin(a) * r;
        if (w.water ? isDeep(x, z, 3) : S.world.isWalkable(x, z)) { w.target = V(x, 0, z); break; }
      }
      if (!w.target) w.wait = 1;
      if (w.act === 'play') w.speed = rand(1.6, 2.4);
    }
    return;
  }
  const dx = w.target.x - w.pos.x, dz = w.target.z - w.pos.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.1) { w.target = null; w.wait = w.act === 'play' ? rand(0.2, 1) : rand(1, 4); return; }
  const step = Math.min(d, w.speed * dt);
  const vx = dx / d * step, vz = dz / d * step;
  w.pos.x += vx; w.pos.z += vz; w.pos.y = w.water ? WATER_Y : H(w.pos.x, w.pos.z);
  w.p.group.position.copy(w.pos);
  if (w.water) w.p.body.position.y = -Math.min(0.35, w.p.height * 0.22) + Math.sin(Core.time * 2.4 + w.speed) * 0.07;   // nổi nhấp nhô
  else if (w.act === 'play' || w.kind === 'mini') w.p.body.position.y = Math.abs(Math.sin(Core.time * 9 + w.speed)) * 0.22;
  w.p.faceByVelocity(vx, vz);
}

// ───────────────────────── Người huấn luyện + Pokémon đi cùng ─────────────────────────
function makeTrainer() {
  const look = loadLook() || DEFAULT_LOOK;
  S.char = new Chibi(look, { xray: true, shadow: true });
  dressChibi(S.char, getEquipped());
  const g = S.char.group;
  const sh = new THREE.Mesh(shadowGeo, shadowMat); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.03; sh.scale.set(0.95, 0.7, 1);
  g.add(sh); S.trainerShadow = sh;
  // đèn nhỏ ban đêm (ánh sáng quanh mình cho dễ nhìn)
  const lamp = new THREE.PointLight('#ffe2a8', 6, 9, 1.6); lamp.position.set(0, 2.2, 0.6); lamp.visible = false; g.add(lamp);
  S.trainerLamp = lamp;
  Core.scene.add(g);
  S.marker = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.5, 32), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }));
  S.marker.rotation.x = -Math.PI / 2;
  Core.scene.add(S.marker);
  return g;
}
/** Chọn Pokémon đi cùng. Đổi con khác lúc đang chơi → thu vào bóng + ném bóng mới ra (3d-ball-swap.js) */
function setupLead() {
  if (Mount.on) Mount.stop(true);
  S.team = getTeam();
  let idx = parseInt(localStorage.getItem('t3d_lead') || '0', 10) || 0;
  if (idx >= S.team.length) idx = 0;
  let inv = []; try { inv = JSON.parse(localStorage.getItem('pkm_inventory')) || []; } catch (e) { /* */ }
  const byUid = inv.find(p => p.uid && p.uid === localStorage.getItem('t3d_lead_uid'));
  const prev = S.leadData;
  S.leadData = byUid || S.team[idx] || inv[0] || { id: 25, name: 'Pikachu', lv: 5, type: 'electric', baseStats: { hp: 35, atk: 55, def: 40, sAtk: 50 }, _borrowed: true };
  $('lead-img').src = IMG(S.leadData.id);
  $('lead-name').textContent = S.leadData.name || 'Pokémon';
  $('lead-sub').textContent = S.leadData._borrowed ? 'Mượn tạm (túi trống)' : `Lv ${S.leadData.lv || 1} · đang đi cùng`;
  Online.avatar(S.leadData.id);
  const same = prev && S.lead && prev.id === S.leadData.id && (prev.uid || '') === (S.leadData.uid || '');
  if (same) return;
  const old = S.lead;
  const P = new PkmSprite(S.leadData.id, { scale: 0.95 });
  addAura(P, S.leadData.id);                      // 4★/5★: hào quang VIP
  Core.scene.add(P.group);
  S.L.vel = null; S.L.hopping = false;
  const canAnim = old && S.char && !S.battle && !S.swapping && !S.swim && window.__t3dReady;
  if (!canAnim) {
    if (old) Core.scene.remove(old.group);
    S.lead = P; P.group.position.copy(S.L.pos); P.load(0);
    return;
  }
  // ── đổi bằng bóng ──
  S.swapping = true; S.T.target = null;
  stopAct();
  const yaw = S.trainer.rotation.y;
  let at = V(S.T.pos.x + Math.sin(yaw) * 1.7, 0, S.T.pos.z + Math.cos(yaw) * 1.7);
  if (!S.world.isWalkable(at.x, at.z)) at.copy(S.L.pos);
  at.y = H(at.x, at.z);
  P.group.visible = false; P.group.position.copy(at);
  S.lead = old;                                   // con cũ vẫn ở ngoài cho tới lúc bị thu vào
  const fast = Perf.tier === 'low' || Perf.tier === 'xlow';
  Promise.race([P.load(0), new Promise(r => setTimeout(r, 4000))])
    .then(() => ballSwap({ char: S.char, oldP: old, newP: P, at, fast }))
    .catch(e => console.warn('[3D] đổi Pokémon:', e))
    .finally(() => {
      Core.scene.remove(old.group);
      P.group.visible = true; P.body.scale.setScalar(1);
      S.lead = P; S.L.pos.copy(at); S.L.vel = null;
      S.swapping = false;
      toast(`✨ Go, ${S.leadData.name || 'Pokémon'}!`);
    });
}
function placeAt(x, z) {
  S.T.pos.set(x, H(x, z), z);
  S.T.target = null;
  S.L.pos.set(x - 1.2, 0, z + 1);
  if (!S.world.isWalkable(S.L.pos.x, S.L.pos.z)) S.L.pos.copy(S.T.pos);
  S.L.pos.y = H(S.L.pos.x, S.L.pos.z);
  if (S.trainer) S.trainer.position.copy(S.T.pos);
  if (S.lead) S.lead.group.position.copy(S.L.pos);
  Core.CAM.focus.copy(S.T.pos); Core.CAM.target.copy(S.T.pos);
}
/** Đứng cạnh 1 bài (trên đường, nhìn về phía bài) */
function placeNear(spot) {
  const r = spot.road || spot;
  const nx = nearX(r.x, S.T.pos.x), nz = nearX(r.z, S.T.pos.z);
  let x = nx, z = nz;
  if (!S.world.isWalkable(x, z)) for (let k = 0; k < 16; k++) { const a = k / 16 * 6.28; if (S.world.isWalkable(nx + Math.cos(a) * 3, nz + Math.sin(a) * 3)) { x = nx + Math.cos(a) * 3; z = nz + Math.sin(a) * 3; break; } }
  placeAt(x, z);
  const sx = nearX(spot.x, x), sz = nearX(spot.z, z);
  if (Math.hypot(sx - x, sz - z) > 0.5) Core.CAM.yawGoal = Core.CAM.yaw = Math.atan2(x - sx, z - sz);
}
function clampPos(p) { return p; }            // thế giới không có rìa

/** Đi được không (đang bơi thì đi được cả dưới nước) */
function canGo(x, z) {
  if (Mount.on) return Mount.canGo(x, z);
  if (S.world.isWalkable(x, z)) return true;
  return S.swim && H(x, z) < WATER_Y - 0.05;
}
function updateTrainer(dt) {
  const T = S.T;
  const ox = T.pos.x, oz = T.pos.z;
  if (!S.battle && T.target && !S.swapping) {
    const dx = T.target.x - T.pos.x, dz = T.target.z - T.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.12) { T.target = null; }
    else {
      const inW = S.swim && H(T.pos.x, T.pos.z) < WATER_Y - 0.4;
      const sp = inW ? 2.3 : T.speed * Mount.speedMul();
      const step = Math.min(d, sp * dt);
      const nx = T.pos.x + dx / d * step, nz = T.pos.z + dz / d * step;
      if (canGo(nx, nz)) { T.pos.x = nx; T.pos.z = nz; }
      else if (canGo(nx, T.pos.z)) T.pos.x = nx;
      else if (canGo(T.pos.x, nz)) T.pos.z = nz;
      else T.target = null;
      S.trainer.rotation.y = Math.atan2(dx, dz);
      T.walkT += dt * 10;
    }
  }
  T.pos.y = H(T.pos.x, T.pos.z);
  const vel = dt > 0 ? Math.hypot(T.pos.x - ox, T.pos.z - oz) / dt : 0;
  T.vel = vel;
  // ── bơi: dưới nước sâu thì nổi lên mặt nước; lên bờ một lúc là thôi bơi ──
  const ground = H(T.pos.x, T.pos.z);
  const inWater = S.swim && ground < WATER_Y - 0.15;
  if (S.swim) {
    if (ground > WATER_Y + 0.05) { S.swimLand += dt; if (S.swimLand > 0.9 && !T.target) endSwim(); }
    else S.swimLand = Math.min(S.swimLand, 0);
    if (inWater && vel > 0.5) { S.emoT -= dt; if (S.emoT <= 0) { S.emoT = 0.35; emote(Core.scene, V(T.pos.x, WATER_Y + 0.1, T.pos.z), 'splash', 0.22); } }
  }
  S.trainer.position.copy(T.pos);
  if (inWater) S.trainer.position.y = WATER_Y;
  if (Mount.on && !S.battle) Mount.update(dt);          // cưỡi / lướt nước / bay / ôm (3d-mount.js)
  const seated = Mount.on && Mount.mode !== 'hug' && Mount.mode !== 'shoulder';
  if (S.trainerShadow) S.trainerShadow.visible = !inWater && !seated && !(S.char.act === 'lie' || S.char.act === 'sleep');
  if (S.char) {
    S.char.update(dt, S.battle || seated ? 0 : vel, inWater);
    // ôm / ngồi vai: tắt bóng xuyên của người (không thì bóng xuyên đè lên Pokémon trước ngực)
    const xr = !inWater && !(S.char.act === 'lie' || S.char.act === 'sleep') && !(Mount.mode === 'hug' || Mount.mode === 'shoulder');
    if (xr !== S.xrayOn) { S.xrayOn = xr; S.char.setXray(xr); }
  }
  loopEmotes(dt);
  if (!S.battle && S.lead && !S.swapping && !Mount.on) updateFollower(dt);
  else if (S.lead && S.L.hopping) { S.L.hopping = false; S.lead.body.position.y = 0; S.lead.mat.rotation = 0; S.lead.animSpeed = 1; }
  const m = S.marker;
  if (m) { m.material.opacity = Math.max(0, m.material.opacity - dt * 1.2); m.scale.setScalar(1 + (1 - m.material.opacity) * 0.6); }
}
/** Nốt nhạc khi hát, Zzz khi ngủ, sao khi nhảy múa */
const LOOP_EMO = { sing: ['note', 0.55, 1.9], sleep: ['zzz', 1.0, 0.9], dance: ['star', 1.2, 1.7] };
function loopEmotes(dt) {
  const e = S.char && LOOP_EMO[S.char.act];
  if (!e) return;
  S.emoT -= dt;
  if (S.emoT > 0) return;
  S.emoT = e[1];
  emote(Core.scene, V(S.T.pos.x + (Math.random() - 0.5) * 0.4, S.trainer.position.y + e[2], S.T.pos.z + (Math.random() - 0.5) * 0.4), e[0], 0.36);
  if (S.char.act === 'sleep' && S.lead) emote(Core.scene, V(S.L.pos.x, S.L.pos.y + S.lead.height * 0.8 + 0.3, S.L.pos.z), 'zzz', 0.26);
}
const PET_NEAR = { sit: 1, lie: 1, sleep: 1, sing: 1, dance: 1 };
function updateFollower(dt) {
  const T = S.T, L = S.L, P = S.lead;
  if (!L.vel) { L.vel = V(); L.phase = 0; L.idleT = 2 + Math.random() * 4; L.happy = 0; L.stuck = 0; L.lean = 0; }
  L.hopping = true;
  const yaw = S.trainer.rotation.y, fx = Math.sin(yaw), fz = Math.cos(yaw);
  const moving = !!T.target;
  let gx = T.pos.x - fx * 1.3 + fz * 0.6, gz = T.pos.z - fz * 1.3 - fx * 0.6;
  const dT = Math.hypot(T.pos.x - L.pos.x, T.pos.z - L.pos.z);
  const want = V();
  // Pokémon làm theo hoạt động: ngồi/nằm/ngủ/hát/nhảy múa → lại đứng sát bên cạnh
  const act = S.char && !moving ? S.char.act : null;
  const pet = act && PET_NEAR[act];
  if (pet) { gx = T.pos.x + fz * 0.95 + fx * 0.35; gz = T.pos.z - fx * 0.95 + fz * 0.35; if (!S.world.isWalkable(gx, gz)) { gx = L.pos.x; gz = L.pos.z; } }
  const dG = Math.hypot(gx - L.pos.x, gz - L.pos.z);
  if (S.swim) { /* chủ đang bơi: đứng chờ trên bờ */ }
  else if (pet ? dG > 0.25 : (moving || dT > 2.2)) {
    const dx = gx - L.pos.x, dz = gz - L.pos.z, d = Math.hypot(dx, dz);
    if (d > 0.15) { const sp = Math.min(T.speed * (dT > 5 ? 1.9 : 1.15), d * 3.2); want.set(dx / d * sp, 0, dz / d * sp); }
  }
  L.vel.lerp(want, Math.min(1, dt * (want.lengthSq() > L.vel.lengthSq() ? 5 : 7)));
  const sp = L.vel.length();
  if (sp > 0.02) {
    const nx = L.pos.x + L.vel.x * dt, nz = L.pos.z + L.vel.z * dt, W = S.world;
    if (W.isWalkable(nx, nz)) { L.pos.x = nx; L.pos.z = nz; L.stuck = 0; }
    else if (W.isWalkable(nx, L.pos.z)) L.pos.x = nx;
    else if (W.isWalkable(L.pos.x, nz)) L.pos.z = nz;
    else L.stuck += dt;
    if (!S.swim && (L.stuck > 1.2 || dT > 14)) { L.pos.set(gx, 0, gz); if (!W.isWalkable(gx, gz)) L.pos.copy(T.pos); L.vel.set(0, 0, 0); L.stuck = 0; }
    if (sp > 0.35) P.faceByVelocity(L.vel.x, L.vel.z);
  }
  const k = Math.min(1.4, sp / T.speed);
  let hop = 0;
  if (k > 0.08) {
    const prev = L.phase;
    L.phase += dt * (9 + 5 * k);
    hop = Math.abs(Math.sin(L.phase)) * (0.1 + 0.12 * k);
    if (Math.floor(prev / Math.PI) !== Math.floor(L.phase / Math.PI)) P.squash.set(1.1, 0.88);
    L.idleT = 3 + Math.random() * 5;
  } else {
    L.idleT -= dt;
    if (L.idleT <= 0) { L.happy = 1; L.idleT = 4 + Math.random() * 6; }
    if (L.happy > 0) {
      L.happy = Math.max(0, L.happy - dt * 1.1);
      const h = 1 - L.happy;
      hop = Math.abs(Math.sin(h * Math.PI * 2)) * 0.22 * L.happy;
      if (L.happy > 0 && Math.abs(Math.sin(h * Math.PI * 2)) < 0.06) P.squash.set(1.08, 0.9);
    }
    L.phase = 0;
  }
  const r = V(); Core.camera.getWorldDirection(r);
  const side = L.vel.x * -r.z + L.vel.z * r.x;
  L.lean += (THREE.MathUtils.clamp(-side * 0.05, -0.16, 0.16) - L.lean) * Math.min(1, dt * 8);
  // làm theo chủ khi đã tới cạnh
  if (pet && dG < 0.4) {
    const t = Core.time;
    if (act === 'sing' || act === 'dance') {
      hop = Math.abs(Math.sin(t * (act === 'dance' ? 6.5 : 4))) * (act === 'dance' ? 0.2 : 0.1);
      L.lean = Math.sin(t * (act === 'dance' ? 3.25 : 2)) * 0.16;
      if (hop < 0.01) P.squash.set(1.08, 0.92);
    } else if (act === 'sleep') { P.squash.set(1.14 + Math.sin(t * 1.1) * 0.02, 0.76 - Math.sin(t * 1.1) * 0.02); L.lean = 0.25; }
    else { P.squash.set(1 + Math.sin(t * 1.8) * 0.025, 1 - Math.sin(t * 1.8) * 0.025); }
    P.faceToward(T.pos.x + fx * 3, T.pos.z + fz * 3);
  }
  P.mat.rotation = L.lean;
  P.body.position.y = hop;
  P.animSpeed = 1 + k * 0.7;
  L.pos.y = H(L.pos.x, L.pos.z);
  P.group.position.copy(L.pos);
}

// ───────────────────────── Gặp quái / cổng / nhà → hỏi trước ─────────────────────────
function checkEncounter(dt) {
  if (S.battle || S.ask || S.swim || S.swapping || S.lookOpen) return;
  S.portalCD = Math.max(0, S.portalCD - dt);
  S.spotCD = Math.max(0, S.spotCD - dt);
  for (const w of [...S.wilds, ...S.minis]) {
    if (w.hidden || !w.p) continue;
    const d = Math.hypot(w.pos.x - S.T.pos.x, w.pos.z - S.T.pos.z);
    const trig = w.isBoss ? 2.4 : w.kind === 'mini' ? 1.3 : 1.6;
    if (w.ring) {
      w.ring.material.opacity = THREE.MathUtils.clamp((7 - d) / 4, 0, 0.85);
      w.ring.material.color.set(w.status === 'today' ? '#ffcb05' : w.isBoss ? '#ff6b5a' : w.kind === 'mini' ? (w.aggro ? '#ff4a3a' : !Dex.known(w.p.id) ? '#ffffff' : (RARITY[w.rarity] || RARITY.c).color) : '#ffffff');
    }
    if (w.capped || w.chasing) continue;
    if (d < trig && w.cooldown <= 0 && w.p.ready) {
      if (w.kind === 'mini' && w.aggro) { if (canBeAttacked()) { engage(w); return; } continue; }
      askBattle(w); return;
    }
  }
  const px = S.T.pos.x, pz = S.T.pos.z;
  if (S.portalCD <= 0) for (const g of S.world.gates) {
    if (Math.hypot(nearX(g.x, px) - px, nearX(g.z, pz) - pz) < 2.4) { askGate(g); return; }
  }
  if (S.spotCD <= 0) for (const sp of S.world.plazaSpots) {
    if (Math.hypot(nearX(sp.x, px) - px, nearX(sp.z, pz) - pz) < sp.r) {
      S.spotCD = 8;
      if (sp.kind === 'gym') { showAsk({ badge: 'NHÀ THI ĐẤU', badgeBg: '#ff6b5a', badgeFg: '#fff', title: sp.label, sub: sp.sub, yes: 'Vào thi', no: 'Để sau', img: IMG(GYM_PKM[sp.cls] || 25), onYes: () => Gym.open(sp.cls), onNo: () => {} }); return; }
      if (sp.kind === 'vocab') { showAsk({ badge: 'TỪ VỰNG', badgeBg: '#4f7fd6', badgeFg: '#fff', title: sp.label, sub: sp.sub, yes: 'Vào nhà', no: 'Để sau', onYes: () => House.enter(), onNo: () => {} }); return; }
      if (sp.kind === 'rank') { showAsk({ badge: 'XẾP HẠNG', badgeBg: '#2fd07a', badgeFg: '#04321a', title: sp.label, sub: sp.sub, yes: 'Xem bảng', no: 'Để sau', onYes: () => Rank.open(), onNo: () => {} }); return; }
      if (sp.kind === 'shop') { showAsk({ badge: 'CỬA HÀNG', badgeBg: '#ffcb05', title: sp.label, sub: sp.sub, yes: 'Vào xem', no: 'Để sau', onYes: () => Shop.open(), onNo: () => {} }); return; }
      showAsk({ badge: 'SẮP MỞ', badgeBg: '#7fdcff', badgeFg: '#0b2a44', title: sp.label, sub: sp.sub, yes: 'Đã hiểu', no: 'Đóng', onYes: () => {}, onNo: () => {} });
      return;
    }
  }
}
function showAsk(cfg) {
  S.T.target = null;
  S.ask = cfg;
  $('ask-badge').textContent = cfg.badge; $('ask-badge').style.background = cfg.badgeBg || '#ffcb05'; $('ask-badge').style.color = cfg.badgeFg || '#3a2a00';
  $('ask-title').textContent = cfg.title;
  $('ask-sub').textContent = cfg.sub || '';
  $('ask-words').innerHTML = (cfg.words || []).slice(0, 8).map(w => `<span>${escapeHtml(w)}</span>`).join('') + ((cfg.words || []).length > 8 ? `<span class="more">+${cfg.words.length - 8}</span>` : '');
  $('ask-img').src = cfg.img || '';
  $('ask-img').style.display = cfg.img ? '' : 'none';
  $('ask-yes').textContent = cfg.yes || 'Chiến đấu';
  $('ask-no').textContent = cfg.no || 'Để sau';
  $('ask-scan').style.display = cfg.onScan ? '' : 'none';
  $('ask-scan').onclick = () => cfg.onScan && cfg.onScan();
  $('ask-yes').onclick = () => { hideAsk(); cfg.onYes(); };
  $('ask-no').onclick = () => { hideAsk(); cfg.onNo && cfg.onNo(); };
  $('ask-card').classList.add('show');
}
function hideAsk() { S.ask = null; $('ask-card')?.classList.remove('show'); }

function askBattle(w) {
  const later = () => { w.cooldown = 10; };
  // Bắt buộc xong bài hôm nay mới đánh hoang dã / Trùm (chốt 29/11)
  if ((w.kind === 'mini' || w.isBoss) && !lessonDoneToday()) { later(); askLessonFirst(); return; }
  if (w.kind === 'mini') {
    const scan = () => scanWild(w).then(() => { if (S.ask && S.ask.target === w) askBattle(w); });
    if (!Dex.known(w.p.id)) {
      showAsk({ target: w, badge: 'HOANG DÃ · CHƯA RÕ', badgeBg: '#c9d3e3', badgeFg: '#10203a', img: IMG(w.p.id),
        title: 'Pokémon ???', sub: 'Chưa có trong Pokédex — bấm 🔍 Soi để biết đây là con gì, mạnh cỡ nào.',
        onYes: () => engage(w), onNo: later, onScan: scan });
      return;
    }
    const rr = RARITY[w.rarity] || RARITY.c;
    showAsk({ target: w, badge: `HOANG DÃ · ${rr.label.toUpperCase()}`, badgeBg: rr.color, badgeFg: '#10203a', img: IMG(w.p.id),
      title: `${w.name || 'Pokémon hoang dã'} ${'★'.repeat(w.stars || 1)}`,
      sub: (w.stars || 1) <= QUICK_MAX_STARS ? `Đánh nhanh tại chỗ · ${w.hits} câu · thắng xong ném bóng thu phục` : `Vào vòng đấu · ${w.hits} câu · có nút Bỏ chạy · thắng xong ném bóng thu phục`,
      onYes: () => engage(w), onNo: later });
    return;
  }
  const st = w.isBoss ? 'TRÙM' : { today: 'BÀI HÔM NAY', todo: 'CHƯA LÀM', done: 'ĐÃ LÀM' }[w.status];
  const bg = w.isBoss ? '#e5483b' : { today: '#ffcb05', todo: '#ffffff', done: '#23804a' }[w.status];
  const fg = w.isBoss || w.status === 'done' ? '#ffffff' : w.status === 'todo' ? '#24406b' : '#3a2a00';
  showAsk({
    target: w, badge: `${st} · LỚP ${w.cls}`, badgeBg: bg, badgeFg: fg, img: IMG(w.p.id),
    title: w.isBoss ? `Trùm ôn tập bài ${w.node.range}` : `Bài ${w.node.code} · ${w.node.name}`,
    sub: w.isBoss ? 'Mỗi bài trong nhóm lấy 1 từ · khoảng 12 lượt' : `${w.node.words.length} từ · khoảng 8–10 lượt${w.status === 'done' ? ' · đánh lại để ôn' : ''}`,
    words: w.isBoss ? [] : w.node.words, onYes: () => startBattle(w), onNo: later,
  });
}
/** Nút cưỡi: hiện các kiểu đi cùng dùng được ngay chỗ đang đứng */
const RIDE_VI = { ride: '🏇 Cưỡi', surf: '🌊 Lướt nước', fly: '🪽 Bay', hug: '🤗 Ôm', shoulder: '🧸 Ngồi vai' };
function updateRideBtn() {
  const b = $('btn-ride'); if (!b || !S.leadData) return;
  const a = abilities(S.leadData.id), any = a.ride || a.surf || a.fly || a.carry;
  b.style.display = any && !S.battle ? '' : 'none';
  b.textContent = Mount.on ? '👣 Xuống' : a.fly ? '🪽 Cưỡi' : a.ride ? '🏇 Cưỡi' : a.surf ? '🌊 Lướt' : '🤗 Ôm';
  b.classList.toggle('on', Mount.on);
}
function toggleRideMenu() {
  const pop = $('ride-pop');
  if (Mount.on) { pop.classList.remove('show'); Mount.stop(); updateRideBtn(); return; }
  if (pop.classList.contains('show')) { pop.classList.remove('show'); return; }
  const opts = Mount.options();
  if (!opts.length) {
    const s = species(S.leadData.id), a = abilities(S.leadData.id);
    toast(a.surf ? `🌊 ${s.name} chỉ lướt được trên nước — ra gần mép nước rồi bấm lại nhé.` : `${s.name} chưa đi cùng kiểu này ở đây được.`);
    return;
  }
  if (opts.length === 1) { Mount.start(opts[0]); updateRideBtn(); return; }
  pop.innerHTML = opts.map(o => `<button data-m="${o}">${RIDE_VI[o]}</button>`).join('');
  pop.querySelectorAll('button').forEach(btn => btn.onclick = () => { pop.classList.remove('show'); Mount.start(btn.dataset.m); updateRideBtn(); });
  pop.classList.add('show');
}
/** Đã xong bài hôm nay chưa: qua bài hôm nay / đã qua 1 bài mới trong ngày / đã học hết bài của lớp */
function lessonDoneToday() {
  if (localStorage.getItem('t3d_lesson_day') === dayKey()) return true;
  const passed = getPassed();
  if (S.todayId && passed.includes(S.todayId)) return true;
  const mine = S.lessons.filter(l => l.cls === S.todayCls && !l.isBoss);
  return mine.length > 0 && mine.every(l => passed.includes(l.node.id));
}
/** Popup: chưa xong bài hôm nay → dẫn tới bài */
function askLessonFirst() {
  const l = S.lessons.find(o => o.node.id === S.todayId);
  showAsk({ badge: 'CHƯA XONG BÀI HÔM NAY', badgeBg: '#ffcb05', title: '📚 Làm bài hôm nay trước nhé!',
    sub: `Qua bài ${l ? l.node.code + ' · ' + l.node.name : 'hôm nay'} rồi mới đánh Pokémon hoang dã và Trùm được.`,
    img: l ? IMG(l.node.pokeId) : '', yes: 'Đến bài hôm nay', no: 'Để sau',
    onYes: () => { if (l) teleportToLesson(l); }, onNo: () => {} });
}
/** Soi 1 con bằng Pokédex (tia quét + thẻ thông tin), rồi vẽ lại bảng tên */
function scanWild(w) {
  return Dex.scan(S.T.pos.clone(), w.pos.clone(), w.p.id).then(() => {
    S.minis.forEach(m => { if (m.p.id === w.p.id && m.tag) drawTag(m.tag, m); });
  });
}
/** Nút 🔍 Soi: soi con gần nhất trong 12 m (ưu tiên con chưa biết); không có thì mở sổ Pokédex */
function scanNearest() {
  if (S.battle) return;
  const T = S.T.pos;
  const list = [...S.minis.filter(m => !m.hidden && m.p), ...S.lessons.filter(l => l.p && !l.hidden)]
    .map(w => ({ w, d: Math.hypot(w.pos.x - T.x, w.pos.z - T.z) })).filter(o => o.d < 12)
    .sort((a, b) => (Dex.known(a.w.p.id) - Dex.known(b.w.p.id)) || a.d - b.d);
  if (!list.length) { Dex.open(); return; }
  scanWild(list[0].w);
}
/** Cổng điện: chọn khu muốn tới */
function askGate(g) {
  S.T.target = null;
  S.ask = { gate: g };
  const box = $('region-pop');
  const here = S.world.zoneAt(S.T.pos.x, S.T.pos.z);
  box.innerHTML = `<div class="rp-h">⚡ Cổng điện — muốn đi đâu?</div>
    <button class="region-chip" data-z="plaza">🏛️ Quảng trường<small>Nhà thi đấu, cửa hàng…</small></button>
    ${ZONES.map(z => `<button class="region-chip ${here === z ? 'on' : ''}" data-z="${z.cls}">${z.icon} ${z.name}<small>Lớp ${z.cls}</small></button>`).join('')}
    <button class="region-chip stay" data-z="">Ở lại</button>`;
  box.classList.add('show');
  box.querySelectorAll('.region-chip').forEach(b => b.onclick = () => {
    box.classList.remove('show'); S.ask = null; S.portalCD = 4;
    if (b.dataset.z) travelTo(b.dataset.z);
    else { const a = V(S.T.pos.x - nearX(g.x, S.T.pos.x), 0, S.T.pos.z - nearX(g.z, S.T.pos.z)).normalize(); S.T.target = S.T.pos.clone().addScaledVector(a, 3); }
  });
}
function flash() { const fl = $('teleport-flash'); fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go'); }

/** Dịch chuyển: 'plaza' hoặc mã lớp (tới cửa khu) */
async function travelTo(z) {
  if (S.battle || !S.world) return;
  hideAsk(); toggleLessons(false);
  let x, zz;
  if (z === 'plaza') { x = 0; zz = 11; }
  else { const Z = S.world.zones.find(o => o.cls === z); x = Z.entry.x; zz = Z.entry.z; }
  await teleportXZ(x, zz);
  if (z !== 'plaza') { const Z = zoneByClass(z); toast(`${Z.icon} ${Z.name} · Lớp ${z}`); }
}
async function teleportXZ(x, z) {
  S.calm = Math.max(S.calm || 0, 5);
  const gold = new THREE.Color('#ffcb05');
  const from = S.T.pos.clone().setY(S.T.pos.y + 0.8);
  glow(from, gold, 3, 0.5, { grow: 1.6 }); sparkBurst(from, [gold, new THREE.Color('#ffffff')], 30, 0.8);
  flash();
  await new Promise(r => setTimeout(r, 240));
  placeAt(x, z);
  if (!S.world.isWalkable(x, z)) for (let k = 1; k < 24; k++) { const a = k * 2.4, r = 1 + k * 0.4; if (S.world.isWalkable(x + Math.cos(a) * r, z + Math.sin(a) * r)) { placeAt(x + Math.cos(a) * r, z + Math.sin(a) * r); break; } }
  await S.world.warm(S.T.pos.x, S.T.pos.z);
  updateLessonSprites(true);
  recycleMinis(); recycleMinis(); recycleMinis();
  const to = V(S.T.pos.x, S.T.pos.y + 0.8, S.T.pos.z);
  glow(to, gold, 3, 0.6, { grow: 1.8 }); shockRing(to, gold, 0.3, 4, 0.6, true); sparkBurst(to, [gold, new THREE.Color('#ffffff')], 40, 1);
  updateZoneHud(true);
}

/** Được thách đấu (hoặc mình thách) và server đã ghép → đấu 1 vs 1 ngay tại chỗ */
async function startPvp(d) {
  if (House.active) House.exit();
  if (Gym.isOpen || Gym.active) Gym.close();
  if (Rank.isOpen) Rank.close();
  resetActs();
  if (S.battle || !S.world) return;
  hideAsk(); toggleLessons(false); Drawer.toggle(false);
  $('ol-card')?.classList.remove('show');
  S.T.target = null;
  S.mapYaw = Core.CAM.yawGoal;
  const cls = S.world.zoneAt(S.T.pos.x, S.T.pos.z).cls || S.todayCls;
  setMission(randomLessonNode(S.data[cls].nodes), S.data[cls]);
  [...S.wilds, ...S.minis].forEach(o => { if (o.p) o.p.group.visible = false; });
  const b = new PvpBattle({ online: Online, match: d, lead: S.lead, leadData: S.leadData, trainer: { obj: S.trainer, pos: S.T.pos }, world: S.world });
  Mount.suspend();                                 // đang cưỡi / bay → tạm xuống để Pokémon ra đánh
  S.battle = b; CamPad.use('battle');   // góc tự chỉnh trong trận nhớ riêng
  await b.run();
  S.battle = null; CamPad.use('map'); Mount.resume();
  S.calm = CALM_AFTER;
  [...S.wilds, ...S.minis].forEach(o => { if (o.p) o.p.group.visible = !o.hidden; });
  S.L.pos.copy(S.lead.group.position);
  Core.CAM.yawGoal = S.mapYaw ?? Math.PI / 4;
  applyViewMode(S.view);
}

async function engage(w) {
  hideAsk();
  const quick = w.kind === 'mini' && (w.stars || 1) <= QUICK_MAX_STARS;
  // bạn cùng nhóm ở gần (≤ 30 m) & đang rảnh → mời vào đánh cùng (10 giây; đánh nhanh 5 giây)
  const pn = !S.battle && Coop.partnerNear();
  if (pn) {
    resetActs(); S.T.target = null;
    w.target = null; w.chasing = false; hideAlert(w);
    S.battle = { wild: w, pending: true, quick };
    const co = await Coop.offer(pn, w, quick);
    S.battle = null;
    if (co) return startBattle(w, co);
  }
  if (quick) return startQuickFight(w);
  return startBattle(w);
}
/** Bật/tắt chế độ "đang đánh cùng" cho hình của bạn cùng nhóm (ẩn Pokémon đi theo + cảnh đánh của bạn ấy) */
function coopRemote(key, on) {
  const p = Party.pos.get(key); const r = p && Online.bySid(p.sid);
  if (r) { r.inCoop = on; if (on) r.endFight(true); }
}
function missionFor(w) {
  const cls = w.cls || S.todayCls;
  const data = S.data[cls];
  return { node: w.kind === 'lesson' ? w.node : randomLessonNode(data.nodes), data, cls };
}
async function startQuickFight(w) {
  resetActs();
  S.T.target = null;
  const M = missionFor(w); setMission(M.node, M.data);
  w.target = null; w.chasing = false; hideAlert(w); w.p.body.position.set(0, 0, 0);
  const q = new QuickFight({ wild: w, lead: S.lead, leadData: S.leadData, trainer: { obj: S.trainer, pos: S.T.pos }, world: S.world, aggressive: !!w.aggro, fx: o => Online.fx(o) });
  Mount.suspend();
  S.battle = q;
  Online.setBusy(true);
  Online.fx({ k: 'start', wid: w.p.id, x: w.pos.x, z: w.pos.z, stars: w.stars || 1, kind: 'quick' });
  const res = await q.run();
  S.battle = null; Mount.resume();
  Online.setBusy(false);
  Online.fx({ k: 'end', res: res.caught ? 'caught' : res.fled ? 'fled' : res.won ? 'win' : 'flee' });
  w.cooldown = 6;
  S.calm = CALM_AFTER;
  S.L.pos.copy(S.lead.group.position);
  if (res.won || res.caught || res.fled) defeatMini(w);
}

// ───────────────────────── Pokémon HUNG DỮ ─────────────────────────
function inSafeZone(x, z) {
  if (Math.hypot(wrap(x), wrap(z)) < PLAZA.r + 6) return true;
  return S.wilds.some(o => !o.hidden && Math.hypot(o.pos.x - x, o.pos.z - z) < (o.isBoss ? 4.5 : 3));
}
function canBeAttacked() {
  if (S.battle || S.ask || (S.calm || 0) > 0) return false;
  if (!lessonDoneToday()) return false;              // chưa xong bài hôm nay: quái không tấn công
  if (document.querySelector('#lesson-panel.show, .side-panel.show, #bigmap.show')) return false;
  return !inSafeZone(S.T.pos.x, S.T.pos.z);
}
function makeAlert() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = '#e5483b'; g.beginPath(); g.arc(64, 64, 54, 0, 7); g.fill();
  g.lineWidth = 8; g.strokeStyle = '#fff'; g.stroke();
  g.fillStyle = '#fff'; g.font = '900 84px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 64, 70);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.renderOrder = 31; s.scale.setScalar(0.9); s.center.set(0.5, 0);
  return s;
}
function showAlert(w) {
  if (!w.alert) { w.alert = makeAlert(); w.p.group.add(w.alert); }
  w.alert.position.y = w.p.height + 1.25;
  w.alert.visible = true;
  tween(0.3, k => w.alert.scale.setScalar(0.9 * (k < 0.6 ? k / 0.6 * 1.3 : 1.3 - (k - 0.6) / 0.4 * 0.3)));
  Sfx.synth?.tone({ type: 'square', f0: 880, f1: 880, dur: 0.07, vol: 0.07 });
  Sfx.synth?.tone({ type: 'square', f0: 1320, f1: 1320, dur: 0.1, vol: 0.07, delay: 0.09 });
}
function hideAlert(w) { if (w && w.alert) w.alert.visible = false; }
function aggroUpdate(w, dt) {
  const d = Math.hypot(w.pos.x - S.T.pos.x, w.pos.z - S.T.pos.z);
  if (!w.chasing) {
    if (d < AGGRO_R && w.cooldown <= 0 && w.p.ready && canBeAttacked()) { w.chasing = true; w.chaseT = 0; w.target = null; showAlert(w); }
    else return false;
  }
  w.chaseT += dt;
  if (!canBeAttacked() || w.chaseT > 7 || Math.hypot(w.pos.x - w.zone.x, w.pos.z - w.zone.z) > 16) { w.chasing = false; hideAlert(w); w.cooldown = 8; return false; }
  if (w.chaseT < 0.45) return true;
  if (d < 1.3) { w.chasing = false; hideAlert(w); S.T.target = null; engage(w); return true; }
  const step = Math.min(d, CHASE_SPEED * dt);
  const vx = (S.T.pos.x - w.pos.x) / d * step, vz = (S.T.pos.z - w.pos.z) / d * step;
  const nx = w.pos.x + vx, nz = w.pos.z + vz;
  if (S.world.isWalkable(nx, nz)) { w.pos.x = nx; w.pos.z = nz; }
  w.pos.y = H(w.pos.x, w.pos.z);
  w.p.group.position.copy(w.pos);
  w.p.body.position.y = Math.abs(Math.sin(Core.time * 14)) * 0.25;
  w.p.faceByVelocity(vx, vz);
  return true;
}

async function startBattle(w, co) {
  resetActs();
  S.T.target = null;
  S.mapYaw = Core.CAM.yawGoal;
  const isMini = w.kind === 'mini';
  const M = missionFor(w);
  const node = M.node;
  setMission(node, M.data);
  const lessons = M.data.nodes.filter(n => n.type === 'island');
  w.target = null; w.p.body.position.set(0, 0, 0);
  [...S.wilds, ...S.minis].forEach(o => { if (o !== w && o.p) o.p.group.visible = false; });
  const progress = isMini ? 0 : w.isBoss ? Math.min(1, (parseInt(w.node.range.split('-')[1], 10) || 1) / Math.max(1, lessons[lessons.length - 1]?.lessonNum || 1))
    : lessons.indexOf(w.node) / Math.max(1, lessons.length - 1);
  const BattleCls = co ? CoopBattle : Battle;
  if (co) { co.toWire = Online.toWire; co.toLocal = Online.toLocal; coopRemote(co.key, true); }
  const b = new BattleCls({
    coop: co, wild: w, lead: S.lead, leadData: S.leadData, isBoss: w.isBoss, isMini, miniHits: w.hits, node, aggressive: !!w.aggro,
    classNum: M.cls, progress, world: S.world,
    getCamMode: () => S.battleCam,
    setCamMode: m => { S.battleCam = m; localStorage.setItem('t3d_bcam', m); },
    trainer: { obj: S.trainer, pos: S.T.pos },
    fx: o => Online.fx(o),
  });
  Mount.suspend();                                 // đang cưỡi / bay → tạm xuống để Pokémon ra đánh
  S.battle = b; CamPad.use('battle');   // góc tự chỉnh trong trận nhớ riêng
  window.__t3dLearning = !isMini;                 // đang đánh bài / Trùm: không trừ giờ chơi (3d-playtime.js)
  Online.setBusy(true);
  Online.fx({ k: 'start', wid: w.p.id, x: w.pos.x, z: w.pos.z, stars: w.stars || 1, kind: w.isBoss ? 'boss' : isMini ? 'battle' : 'lesson' });
  const res = await b.run();
  S.battle = null; CamPad.use('map'); Mount.resume(); window.__t3dLearning = false;
  if (co) coopRemote(co.key, false);
  Online.setBusy(false);
  Online.fx({ k: 'end', res: res.caught ? 'caught' : res.fled ? 'fled' : res.won ? 'win' : 'lose' });
  w.cooldown = 6; w.chasing = false; hideAlert(w);
  S.calm = CALM_AFTER;
  [...S.wilds, ...S.minis].forEach(o => { if (o.p) o.p.group.visible = !o.hidden; });
  const away = V().subVectors(S.T.pos, w.pos).setY(0).normalize();
  const back = V().copy(w.pos).addScaledVector(away, 5);
  if (S.world.isWalkable(back.x, back.z)) S.T.pos.copy(back);
  S.L.pos.copy(S.lead.group.position);
  Core.CAM.yawGoal = S.mapYaw ?? Math.PI / 4;
  applyViewMode(S.view);
  if (isMini && (res.won || res.caught || res.fled)) defeatMini(w);
  refreshStatuses();
  if (res.won && !isMini && w.p) glow(w.p.worldTop(V()), new THREE.Color('#2fd07a'), 2.5, 0.8, { grow: 1.8 });
}

/** Trận 2v2 với NPC (3d-duo.js) — Đội Hoả Tiễn / Hội quán. Trả về { won, ... } */
async function startDuo(npc, opts = {}) {
  if (S.battle || !S.world) return null;
  resetActs(); hideAsk(); Drawer.toggle(false);
  S.T.target = null;
  S.mapYaw = Core.CAM.yawGoal;
  const M = missionFor({ kind: 'mini', cls: npc.cls || S.todayCls });
  setMission(M.node, M.data);
  [...S.wilds, ...S.minis].forEach(o => { if (o.p) o.p.group.visible = false; });
  // 2 Pokémon của NPC ra sân giữa NPC và người chơi; con thứ 2 trong đội của mình ra cạnh con đi cùng
  const toMe = V(S.T.pos.x - npc.pos.x, 0, S.T.pos.z - npc.pos.z).normalize();
  const side = V(-toMe.z, 0, toMe.x);
  const mk = async (id, at) => { const p = new PkmSprite(id, {}); p.group.position.set(at.x, Math.max(H(at.x, at.z), WATER_Y), at.z); Core.scene.add(p.group); await Promise.race([p.load(95), new Promise(r => setTimeout(r, 4000))]); return p; };
  const base = V().copy(npc.pos).addScaledVector(toMe, 2.5);
  const L0 = S.leadData, team = getTeam().filter(p => (p.uid && L0.uid) ? p.uid !== L0.uid : !(p.id === L0.id && (p.position || 0) === (L0.position || 0)));
  const allyData = team[0] || null;
  const e0 = await mk(npc.ids[0], base);
  const e1 = allyData && npc.ids[1] ? await mk(npc.ids[1], V().copy(base).addScaledVector(side, 2.6)) : null;
  const ally = allyData ? { data: allyData, sprite: await mk(allyData.id, V().copy(S.T.pos).addScaledVector(side, -1.6)) } : null;
  [e0, e1, ally?.sprite].forEach(p => p && glow(p.worldCenter(V()), new THREE.Color('#ffffff'), 1.6, 0.35, { grow: 1.4 }));
  const wild = { p: e0, pos: e0.group.position.clone(), kind: 'npc', node: M.node };
  const b = new DuoBattle({
    wild, e1, ally, lead: S.lead, leadData: S.leadData, node: M.node, classNum: M.cls, progress: 0.5, world: S.world,
    npc: { name: npc.T.name, title: `🚀 Đội Hoả Tiễn · ${npc.T.team}`, color: '#e5483b', bannerTitle: 'ĐỘI HOẢ TIỄN TẤN CÔNG!', winLine: 'Đội Hoả Tiễn rút lui — hôm nay không làm phiền bạn nữa.', ...opts.npc },
    reward: opts.reward || ROCKET_REWARD,
    getCamMode: () => S.battleCam,
    setCamMode: m => { S.battleCam = m; localStorage.setItem('t3d_bcam', m); },
    trainer: { obj: S.trainer, pos: S.T.pos },
  });
  Mount.suspend();
  S.battle = b; CamPad.use('battle');
  Online.setBusy(true);
  const res = await b.run();
  S.battle = null; CamPad.use('map'); Mount.resume();
  Online.setBusy(false);
  S.calm = CALM_AFTER;
  [...S.wilds, ...S.minis].forEach(o => { if (o.p) o.p.group.visible = !o.hidden; });
  S.L.pos.copy(S.lead.group.position);
  Core.CAM.yawGoal = S.mapYaw ?? Math.PI / 4;
  applyViewMode(S.view);
  refreshStatuses();
  return res;
}

/** Chủ hội quán hỏi thách đấu (3d-guild.js) */
function askGuild(n) {
  const g = n.g, have = myMedals().has(g.id);
  if (!lessonDoneToday()) { askLessonFirst(); return; }
  speakEn(g.hello[0]);
  showAsk({ badge: `HỘI QUÁN · ${GUILD_ZONES[g.cls].place.toUpperCase()}`, badgeBg: g.color, badgeFg: '#ffffff', img: IMG(g.ids[0]),
    title: `${g.title} ${g.name}: "${g.hello[0]}"`,
    sub: `${g.hello[1]} — Đấu 2 đấu 2. ${have ? `✅ Bạn đã có huân chương này · thắng +${GUILD_REMATCH.dv} DV` : `Thắng nhận 🏅 ${g.medal} + ${GUILD_REWARD.dv} DV`}`,
    yes: 'Thách đấu!', no: 'Để sau', onYes: () => runGuild(n), onNo: () => {} });
}
async function runGuild(n) {
  const g = n.g, have = myMedals().has(g.id);
  const res = await startDuo({ cls: g.cls, pos: n.pos, ids: g.ids, T: { name: g.name, team: g.title } }, {
    npc: { name: `${g.title} ${g.name}`, title: `🏅 Hội quán ${GUILD_ZONES[g.cls].place}`, color: g.color, bannerTitle: 'THÁCH ĐẤU HỘI QUÁN!',
      winLine: have ? 'Bạn đã có huân chương của người này rồi.' : `Nhận được 🏅 ${g.medal}!` },
    reward: have ? GUILD_REMATCH : GUILD_REWARD,
  });
  if (!res) return;
  Actions.caption({ icon: g.icon, word: `${g.title} ${g.name}`, say: res.won ? g.lose[0] : 'Good try! Come back again!', vi: res.won ? g.lose[1] : 'Cố gắng lắm! Lần sau quay lại nhé!' }, null, 'guild_' + g.id);
  if (res.won && addMedal(g.id)) {
    const M = myMedals();
    let setDone = false;
    if (guildList(g.cls).every(x => M.has(x.id)) && takeSetBonus(g.cls)) { addReward(GUILD_SET_BONUS.exp, GUILD_SET_BONUS.dv); setDone = true; }
    Guild.refresh();
    try { window.savePkmProgressToFirebase?.(); } catch (e) { /* */ }
    setTimeout(() => Guild.showMedal(g, setDone), 900);
  }
}

/** KHÁCH: vào trận bạn cùng nhóm vừa mở (3d-coop.js) — sân, quái, bài do máy chủ gửi */
async function startCoopGuest(setup, hostName) {
  if (S.battle || !S.world) { Coop.send({ k: 'leave', why: 'busy' }); return; }
  resetActs(); hideAsk(); toggleLessons(false); Drawer.toggle(false);
  $('ol-card')?.classList.remove('show');
  S.T.target = null;
  S.mapYaw = Core.CAM.yawGoal;
  // cùng bài với người mở trận (câu hỏi theo cấp độ Dễ/TB/Khó của mình); quái hoang dã → bài ngẫu nhiên của khu
  const cls = setup.cls && S.data[setup.cls] ? setup.cls : S.todayCls;
  const data = S.data[cls];
  const node = (setup.nodeId && data.nodes.find(n => n.id === setup.nodeId)) || randomLessonNode(data.nodes);
  setMission(node, data);
  [...S.wilds, ...S.minis].forEach(o => { if (o.p) o.p.group.visible = false; });
  // con quái "của mình" (cùng loài, cùng cấp với con của chủ)
  const [ex, ez] = Online.toLocal(setup.G.e1[0], setup.G.e1[1]);
  const ep = new PkmSprite(setup.wid, { scale: setup.escale || 1 });
  ep.group.position.set(ex, H(ex, ez), ez);
  Core.scene.add(ep.group);
  await Promise.race([ep.load(95), new Promise(r => setTimeout(r, 4000))]);
  const wild = { p: ep, pos: ep.group.position.clone(), node, isBoss: setup.isBoss, stars: setup.stars, rarity: setup.rarity, kind: setup.isMini ? 'mini' : 'lesson' };
  const hostKey = Coop.partnerKey;
  coopRemote(hostKey, true);
  const b = new CoopBattle({
    coop: { role: 'guest', id: setup.id, setup, partner: setup.host, key: hostKey, name: hostName, toWire: Online.toWire, toLocal: Online.toLocal },
    wild, lead: S.lead, leadData: S.leadData, isBoss: setup.isBoss, isMini: setup.isMini, miniHits: setup.miniHits, node, aggressive: setup.aggressive,
    classNum: cls, progress: 0, world: S.world,
    getCamMode: () => S.battleCam,
    setCamMode: m => { S.battleCam = m; localStorage.setItem('t3d_bcam', m); },
    trainer: { obj: S.trainer, pos: S.T.pos },
  });
  Mount.suspend();                                 // đang cưỡi / bay → tạm xuống để Pokémon ra đánh
  S.battle = b; CamPad.use('battle');   // góc tự chỉnh trong trận nhớ riêng
  window.__t3dLearning = !setup.isMini;
  Online.setBusy(true);
  await b.run();
  S.battle = null; CamPad.use('map'); Mount.resume(); window.__t3dLearning = false;
  coopRemote(hostKey, false);
  Online.setBusy(false);
  Core.scene.remove(ep.group);
  S.calm = CALM_AFTER;
  [...S.wilds, ...S.minis].forEach(o => { if (o.p) o.p.group.visible = !o.hidden; });
  S.L.pos.copy(S.lead.group.position);
  Core.CAM.yawGoal = S.mapYaw ?? Math.PI / 4;
  applyViewMode(S.view);
  refreshStatuses();
}

// ───────────────────────── Chạm / kéo ─────────────────────────
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const drag = { id: null, x: 0, y: 0, moved: false };
function onDown(e) {
  if (S.battle || !S.world) return;
  drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY; drag.moved = false;
  Core.canvas.setPointerCapture?.(e.pointerId);
}
function onMove(e) {
  if (drag.id !== e.pointerId || S.battle) return;
  const dx = e.clientX - drag.x;
  if (!drag.moved && Math.abs(dx) + Math.abs(e.clientY - drag.y) > 12) drag.moved = true;
  if (drag.moved) { Core.CAM.yawGoal -= dx * 0.008; Core.CAM.yaw = Core.CAM.yawGoal; drag.x = e.clientX; drag.y = e.clientY; }
}
function onUp(e) { if (drag.id !== e.pointerId) return; drag.id = null; if (!drag.moved) onPointer(e); }
function pickGround(r) {
  const o = r.origin, d = r.direction;
  let t = 0, prev = 0;
  for (; t < 320; t += 0.6) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y <= H(x, z)) break; prev = t; }
  if (t >= 320) return null;
  let a = prev, b = t;
  for (let i = 0; i < 12; i++) { const m = (a + b) / 2; const x = o.x + d.x * m, y = o.y + d.y * m, z = o.z + d.z * m; if (y <= H(x, z)) b = m; else a = m; }
  return V(o.x + d.x * b, 0, o.z + d.z * b);
}
function onPointer(e) {
  if (S.battle || !S.world) return;
  if (S.ask) { const tgt = S.ask.target; if (S.ask.gate) { $('region-pop').classList.remove('show'); S.portalCD = 3; } hideAsk(); if (tgt) tgt.cooldown = 3; }
  const r = Core.canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, Core.camera);
  const other = Online.pick(ray);
  if (other) { Online.showCard(other); return; }
  const vis = [...S.wilds, ...S.minis].filter(w => w.p && w.p.sprite.visible && w.p.group.visible);
  const hits = ray.intersectObjects(vis.map(w => w.p.sprite), false);
  let pt;
  if (hits.length) { const w = vis.find(o => o.p.sprite === hits[0].object); pt = w.pos.clone().setY(0); w.cooldown = 0; }
  else pt = pickGround(ray.ray);
  if (!pt) return;
  if (S.lookOpen || S.swapping || Gym.isOpen || Rank.isOpen) return;
  const far = Math.hypot(pt.x - S.T.pos.x, pt.z - S.T.pos.z) > 9;
  if (!S.swim || H(S.T.pos.x, S.T.pos.z) > WATER_Y - 0.15) {
    if (!S.T.target || S.T.run !== far) Actions.gait(far ? 'run' : 'walk');
    S.T.run = far; S.T.speed = far ? 5.4 : 3.3;
  }
  if (S.char && S.char.act && !ACT_DUR[S.char.act]) stopAct();
  Actions.close();
  S.T.target = pt;
  S.marker.position.set(pt.x, H(pt.x, pt.z) + 0.06, pt.z);
  S.marker.material.opacity = 1;
}

// ───────────────────────── HUD ─────────────────────────
function bindHud() {
  Core.canvas.addEventListener('pointerdown', onDown);
  Core.canvas.addEventListener('pointermove', onMove);
  Core.canvas.addEventListener('pointerup', onUp);
  Core.canvas.addEventListener('pointercancel', () => { drag.id = null; });
  setView(S.view);
  // nút nhanh dưới bản đồ nhỏ: đổi góc camera (vòng chéo → cao → thấp) + âm thanh
  $('btn-cam').onclick = () => {
    // đang tự chỉnh → bấm lần đầu chỉ về góc chuẩn hiện tại; sau đó mới đổi lần lượt 3 góc
    if (CamPad.custom()) { CamPad.reset(); setView(S.view); return; }
    const ks = Object.keys(VIEW_MODES); setView(ks[(ks.indexOf(S.view) + 1) % ks.length]); Sfx.select && Sfx.select();
  };
  $('btn-snd').onclick = () => SoundUI.togglePop();
  // bàn điều khiển camera riêng (bản đồ + trận)
  $('btn-campad').onclick = () => { CamPad.toggle(); $('btn-campad').classList.toggle('on', CamPad.isOpen); };
  $('bt-campad').onclick = () => { CamPad.toggle(); $('bt-campad').classList.toggle('on', CamPad.isOpen); };
  CamPad.onChange = custom => { const l = $('btn-cam-lbl'); if (l && !S.battle) l.textContent = custom ? 'Tự chỉnh' : VIEW_MODES[S.view].label; };
  CamPad.use('map');
  updateSndIcon();
  $('btn-today').onclick = () => { if (!S.battle && S.world) { const l = S.lessons.find(o => o.node.id === S.todayId); if (l) teleportToLesson(l); } };
  $('btn-lead').onclick = () => { if (!S.battle) Bag.open(); };
  $('btn-dex').onclick = () => scanNearest();
  $('btn-ride').onclick = () => toggleRideMenu();
  setInterval(updateRideBtn, 700);
  document.addEventListener('t3d:openbag', e => { if (!S.battle) Bag.open(e.detail?.uid); });
  setInterval(checkEvo, 4000); setTimeout(checkEvo, 2500);
  $('lp-close').onclick = () => toggleLessons(false);
  document.querySelectorAll('.lp-f').forEach(b => b.onclick = () => {
    lpFilter = b.dataset.f;
    document.querySelectorAll('.lp-f').forEach(x => x.classList.toggle('on', x === b));
    renderLessonList();
  });
  $('mini').addEventListener('pointerdown', () => { if (!S.battle && S.world) openBigMap(); });
  $('bigmap-close').onclick = () => $('bigmap').classList.remove('show');
  Weather_noop();
}
function Weather_noop() { /* thời tiết mưa/tuyết: bước 2 */ }
function setView(mode) {
  S.view = VIEW_MODES[mode] ? mode : 'iso';
  localStorage.setItem('t3d_view', S.view);
  if (!S.battle) applyViewMode(S.view);
  const l = $('btn-cam-lbl'); if (l) l.textContent = VIEW_MODES[S.view].label;
}
function updateSndIcon() { const i = $('btn-snd-ic'); if (i) i.textContent = Sfx.muted ? '🔇' : '🔊'; }
function setLevel(lv) { localStorage.setItem('selected_level', lv); }
/** Gợi ý tiến hoá: chấm đỏ trên nút Túi + báo 1 lần cho mỗi con / mỗi mức đủ điều kiện */
function checkEvo() {
  const R = window.PKM_RULES; if (!R) return;
  let inv = []; try { inv = JSON.parse(localStorage.getItem('pkm_inventory')) || []; } catch (e) { return; }
  const ready = inv.filter(pk => { try { return R.evoInfo(pk).ready.length > 0; } catch (e) { return false; } });
  $('btn-lead')?.classList.toggle('evo-dot', ready.length > 0);
  if (!ready.length || S.battle) return;
  let told = []; try { told = JSON.parse(localStorage.getItem('t3d_evo_told') || '[]'); } catch (e) { /* */ }
  const keyOf = pk => pk.uid + ':' + pk.id + ':' + R.evoInfo(pk).ready.map(o => o.id).join(',');
  const fresh = ready.filter(pk => !told.includes(keyOf(pk)));
  if (!fresh.length) return;
  told = [...told, ...fresh.map(keyOf)].slice(-200);
  localStorage.setItem('t3d_evo_told', JSON.stringify(told));
  toast(fresh.length === 1 ? `✨ ${fresh[0].nickname || fresh[0].name} tiến hoá được rồi! Mở 🎒 Túi để tiến hoá.` : `✨ ${fresh.length} Pokémon tiến hoá được rồi! Mở 🎒 Túi để xem.`);
}
function toast(msg) {
  let t = $('t3d-toast');
  if (!t) { t = document.createElement('div'); t.id = 't3d-toast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
}
function suggestLower(t) {
  showAsk({ badge: 'MÁY ĐANG CHẬM', badgeBg: '#ff9a3c', badgeFg: '#2a1400', title: `Chuyển đồ họa sang "${GFX[t].label}"?`,
    sub: 'Hình đơn giản hơn nhưng chơi mượt hơn. Đổi lại được trong ☰ → Đồ họa.', yes: 'Chuyển', no: 'Giữ nguyên',
    onYes: () => { Perf.set(t); toast(`Đồ họa: ${GFX[t].label}`); }, onNo: () => {} });
}
/** Tên khu + tiến độ bài của khu đang đứng + giờ trong game */
function updateZoneHud(force) {
  if (!S.world) return;
  const Z = S.world.zoneAt(S.T.pos.x, S.T.pos.z);
  if (Z !== S.zone || force) {
    const entered = S.zone && Z !== S.zone && !force;
    S.zone = Z;
    $('hud-title').textContent = `${Z.icon} ${Z.name}${Z.cls ? ` · Lớp ${Z.cls}` : ''}`;
    if (entered) toast(`${Z.icon} ${Z.name}${Z.cls ? ` · Lớp ${Z.cls}` : ''}`);
  }
  const cls = Z.cls || S.todayCls;
  const ls = S.lessons.filter(l => l.cls === cls && !l.isBoss);
  const done = ls.filter(l => l.status === 'done').length;
  $('hud-prog-text').textContent = `Lớp ${cls}: ${done}/${ls.length}`;
  $('hud-prog-fill').style.width = (ls.length ? done / ls.length * 100 : 0) + '%';
  const W = S.world.weather.current;
  $('hud-weather').textContent = `${W.icon} ${W.name} · ${S.world.sky.label()}`;
}

// ───────────────────────── Danh sách bài (theo khu) + dịch chuyển ─────────────────────────
let lpFilter = 'all', lpCls = null;
function toggleLessons(force) {
  const p = $('lesson-panel');
  const show = force ?? !p.classList.contains('show');
  p.classList.toggle('show', show);
  p.setAttribute('aria-hidden', show ? 'false' : 'true');
  if (show) document.querySelectorAll('.side-panel.show').forEach(o => { o.classList.remove('show'); o.setAttribute('aria-hidden', 'true'); });
  if (show) { lpCls = (S.zone && S.zone.cls) || S.todayCls; renderLessonList(); const cur = p.querySelector('.lp-item.today'); if (cur) cur.scrollIntoView({ block: 'center' }); }
}
function renderLessonList() {
  if (!S.world) return;
  const tabs = $('lp-zones');
  tabs.innerHTML = ZONES.map(z => `<button class="lp-z ${z.cls === lpCls ? 'on' : ''}" data-c="${z.cls}">${z.icon} Lớp ${z.cls}</button>`).join('');
  tabs.querySelectorAll('.lp-z').forEach(b => b.onclick = () => { lpCls = b.dataset.c; renderLessonList(); });
  const list = S.lessons.filter(l => l.cls === lpCls);
  const lessons = list.filter(l => !l.isBoss);
  const done = lessons.filter(l => l.status === 'done').length;
  const Z = zoneByClass(lpCls);
  $('lp-title').textContent = `${Z.icon} ${Z.name} · Lớp ${lpCls}`;
  $('lp-sub').textContent = `${lessons.length} bài · Đã làm ${done} · Chạm để dịch chuyển`;
  let html = '', lastGroup = -1;
  list.forEach((w, i) => {
    if (lpFilter !== 'all' && !w.isBoss && w.status !== lpFilter && !(lpFilter === 'todo' && w.status === 'today')) return;
    if (lpFilter !== 'all' && w.isBoss) return;
    const ln = w.isBoss ? parseInt(w.node.range.split('-')[1], 10) : w.node.lessonNum;
    const grp = Math.floor((Math.max(1, ln) - 1) / 5);
    if (grp !== lastGroup) { lastGroup = grp; html += `<div class="lp-group">Bài ${grp * 5 + 1}–${grp * 5 + 5}</div>`; }
    const st = w.status;
    const label = { today: 'Hôm nay', todo: 'Chưa làm', done: 'Đã làm' }[st];
    const title = w.isBoss ? `TRÙM · Ôn bài ${w.node.range}` : `${w.node.code} · ${w.node.name}`;
    const sub = w.isBoss ? 'Đánh Trùm để ôn tập cả nhóm bài' : `${w.node.words.length} từ`;
    html += `<button class="lp-item ${st === 'today' ? 'today' : ''} ${w.isBoss ? 'boss' : ''}" data-i="${S.lessons.indexOf(w)}">
      <img src="${IMG(w.node.pokeId)}" alt="" loading="lazy">
      <span class="nm"><b>${escapeHtml(title)}</b><small>${escapeHtml(sub)}</small></span>
      <span class="lp-st ${st}">${label}</span></button>`;
  });
  $('lp-list').innerHTML = html || '<div class="lp-group" style="text-transform:none">Không có bài nào ở mục này.</div>';
  $('lp-list').querySelectorAll('.lp-item').forEach(b => b.onclick = () => teleportToLesson(S.lessons[+b.dataset.i]));
}
function escapeHtml(t) { return String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
async function teleportToLesson(l) {
  if (S.battle || !l) return;
  toggleLessons(false); hideAsk();
  const r = l.spot.road;
  await teleportXZ(r.x, r.z);
  const sx = nearX(l.spot.x, S.T.pos.x), sz = nearX(l.spot.z, S.T.pos.z);
  Core.CAM.yawGoal = Math.atan2(S.T.pos.x - sx, S.T.pos.z - sz);
  if (l.p) shockRing(l.pos, new THREE.Color('#ffffff'), 0.5, 3.5, 0.8, true);
}
function goToRemote(r) {
  if (S.battle || !S.world || !r) return;
  const d = Math.hypot(r.pos.x - S.T.pos.x, r.pos.z - S.T.pos.z);
  let pt = null;
  for (const a of [0, 1.6, -1.6, 3.1, 0.8, -0.8]) { const x = r.pos.x + Math.cos(a) * 2, z = r.pos.z + Math.sin(a) * 2; if (S.world.isWalkable(x, z)) { pt = V(x, 0, z); break; } }
  if (!pt) pt = r.pos.clone().setY(0);
  if (d < 25) { S.T.target = pt; S.marker.position.set(pt.x, H(pt.x, pt.z) + 0.06, pt.z); S.marker.material.opacity = 1; return; }
  teleportXZ(pt.x, pt.z).then(() => toast(`📍 Đã tới chỗ ${r.name}!`));
}

// ───────────────────────── Bản đồ nhỏ (quanh mình) + bản đồ lớn ─────────────────────────
const MINI_R = 75;                 // bản đồ nhỏ hiện ±75 m quanh mình
function drawMini() {
  const cv = $('mini'); if (!cv || !S.world) return;
  const g = cv.getContext('2d'), SZ = cv.width, k = SZ / (MINI_R * 2);
  const px = S.T.pos.x, pz = S.T.pos.z;
  g.fillStyle = '#0b1a2e'; g.fillRect(0, 0, SZ, SZ);
  if (S.overview) {
    // cắt ảnh toàn cảnh quanh mình (thế giới nối vòng → vẽ 4 bản để không hở ở chỗ nối)
    const ov = S.overview, ok = ov.width / WORLD;
    const cx = (wrap(px) + WORLD / 2) * ok, cz = (wrap(pz) + WORLD / 2) * ok, r = MINI_R * ok;
    g.imageSmoothingEnabled = true;
    for (const ox of [-ov.width, 0, ov.width]) for (const oz of [-ov.height, 0, ov.height]) {
      g.drawImage(ov, cx - r - ox, cz - r - oz, r * 2, r * 2, 0, 0, SZ, SZ);
    }
  }
  const M = (x, z) => [(wrap(x - px) + MINI_R) * k, (wrap(z - pz) + MINI_R) * k];
  // bài
  for (const l of S.lessons) {
    const [x, y] = M(l.spot.x, l.spot.z);
    if (x < -4 || y < -4 || x > SZ + 4 || y > SZ + 4) continue;
    g.fillStyle = l.status === 'today' ? '#ffcb05' : l.status === 'done' ? '#2fd07a' : '#ffffff';
    g.beginPath(); g.arc(x, y, l.isBoss || l.status === 'today' ? 4.5 : 2.6, 0, 7); g.fill();
    if (l.isBoss) { g.strokeStyle = '#ff6b5a'; g.lineWidth = 2; g.stroke(); }
  }
  for (const m of S.minis) { if (m.hidden) continue; const [x, y] = M(m.pos.x, m.pos.z); g.fillStyle = m.aggro ? '#ff4a3a' : (RARITY[m.rarity] || RARITY.c).color; g.beginPath(); g.arc(x, y, m.rarity === 'c' ? 2 : 3, 0, 7); g.fill(); }
  for (const gt of S.world.gates) { const [x, y] = M(gt.x, gt.z); if (x < 0 || y < 0 || x > SZ || y > SZ) continue; g.fillStyle = '#7fdcff'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); }
  for (const r of Online.remotes.values()) { if (Party.isMemberSid(r.sid)) continue; const [x, y] = M(r.pos.x, r.pos.z); g.fillStyle = '#4fc3ff'; g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill(); }
  Party.drawMini(g, M, SZ);
  // mũi tên chỉ về quảng trường và bài hôm nay (khi ở ngoài khung)
  const arrow = (tx, tz, col, label) => {
    const dx = wrap(tx - px), dz = wrap(tz - pz), d = Math.hypot(dx, dz);
    if (d < MINI_R * 0.9) return;
    const a = Math.atan2(dz, dx), R = SZ / 2 - 12, x = SZ / 2 + Math.cos(a) * R, y = SZ / 2 + Math.sin(a) * R;
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = col; g.strokeStyle = '#0b1a2e'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(10, 0); g.lineTo(-6, -7); g.lineTo(-3, 0); g.lineTo(-6, 7); g.closePath(); g.fill(); g.stroke();
    g.restore();
    g.font = '900 15px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 4; g.strokeStyle = '#0b1a2e'; g.strokeText(label, x - Math.cos(a) * 16, y - Math.sin(a) * 16);
    g.fillStyle = col; g.fillText(label, x - Math.cos(a) * 16, y - Math.sin(a) * 16);
  };
  arrow(0, 0, '#e8dcc4', '🏛');
  const tl = S.lessons.find(l => l.node.id === S.todayId);
  if (tl) arrow(tl.spot.x, tl.spot.z, '#ffcb05', '★');
  // mình + hướng camera
  g.fillStyle = '#e5483b'; g.strokeStyle = '#fff'; g.lineWidth = 2;
  g.beginPath(); g.arc(SZ / 2, SZ / 2, 6, 0, 7); g.fill(); g.stroke();
  const a = Core.CAM.viewYaw;
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(SZ / 2, SZ / 2); g.lineTo(SZ / 2 - Math.sin(a) * 22, SZ / 2 - Math.cos(a) * 22); g.stroke();
}
function openBigMap() {
  const box = $('bigmap'), cv = $('bigmap-cv');
  box.classList.add('show');
  const SZ = cv.width, g = cv.getContext('2d'), k = SZ / WORLD;
  g.fillStyle = '#0b1a2e'; g.fillRect(0, 0, SZ, SZ);
  if (S.overview) { g.imageSmoothingEnabled = true; g.drawImage(S.overview, 0, 0, SZ, SZ); }
  const M = (x, z) => [(wrap(x) + WORLD / 2) * k, (wrap(z) + WORLD / 2) * k];
  g.textAlign = 'center'; g.textBaseline = 'middle';
  ZONES.forEach(Z => { const [x, y] = M(Z.x, Z.z); g.font = '900 26px system-ui'; g.lineWidth = 6; g.strokeStyle = 'rgba(11,26,46,.85)'; g.strokeText(`${Z.icon} Lớp ${Z.cls}`, x, y); g.fillStyle = '#fff'; g.fillText(`${Z.icon} Lớp ${Z.cls}`, x, y); });
  { const [x, y] = M(0, 0); g.font = '900 22px system-ui'; g.strokeText('🏛 Quảng trường', x, y + 26); g.fillStyle = '#ffe9b0'; g.fillText('🏛 Quảng trường', x, y + 26); }
  for (const gt of S.world.gates) { const [x, y] = M(gt.x, gt.z); g.fillStyle = '#7fdcff'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); }
  const tl = S.lessons.find(l => l.node.id === S.todayId);
  if (tl) { const [x, y] = M(tl.spot.x, tl.spot.z); g.fillStyle = '#ffcb05'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.strokeStyle = '#3a2a00'; g.lineWidth = 2; g.stroke(); }
  const [mx, my] = M(S.T.pos.x, S.T.pos.z);
  g.fillStyle = '#e5483b'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(mx, my, 9, 0, 7); g.fill(); g.stroke();
  $('bigmap-zones').innerHTML = `<button class="region-chip" data-z="plaza">🏛️ Quảng trường</button>` + ZONES.map(z => `<button class="region-chip" data-z="${z.cls}">${z.icon} ${z.name}<small>Lớp ${z.cls}</small></button>`).join('');
  $('bigmap-zones').querySelectorAll('.region-chip').forEach(b => b.onclick = () => { box.classList.remove('show'); travelTo(b.dataset.z); });
}

function showLoading(msg, isError) {
  $('loading').classList.add('show');
  $('loading-msg').textContent = msg;
  $('loading').classList.toggle('error', !!isError);
}
function hideLoading() {
  window.__t3dReady = true; $('loading').classList.remove('show', 'error');
  // vào game mà chưa xong bài hôm nay → nhắc 1 lần
  setTimeout(() => { if (S.world && !S.battle && !S.ask && !lessonDoneToday()) askLessonFirst(); }, 1500);
}

/** pkm_quiz.js khi bỏ qua câu thay mọi nút trên trang → chỉ cho thay nút trong khung câu hỏi */
function patchQuiz(tries = 0) {
  const Q = window.QuizManager;
  if (!Q) { if (tries < 40) setTimeout(() => patchQuiz(tries + 1), 250); return; }
  if (Q._t3dPatched) return;
  Q._t3dPatched = true;
  Q.handleSkip = function () {
    if (this._feedbackShown) return;
    this._feedbackShown = true;
    this.stopTimer();
    try { window.speechSynthesis.cancel(); } catch (e) { /* */ }
    const ov = document.getElementById('quiz-overlay');
    (ov || document).querySelectorAll('.option-btn, .cloze-btn, .match-node, button').forEach(el => { const c = el.cloneNode(true); el.parentNode?.replaceChild(c, el); });
    if (ov) ov.style.display = 'none';
    if (this.callback) this.callback(false);
  };
}

// ───────────────────────── Tiếng môi trường ─────────────────────────
let waterT = 0, waterK = 0;
function ambientTick(dt) {
  const px = S.T.pos.x, pz = S.T.pos.z;
  waterT -= dt;
  if (waterT <= 0) {           // có nước quanh mình không (để nghe sóng)
    waterT = 1; let n = 0;
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, r = i % 2 ? 14 : 28; if (H(px + Math.cos(a) * r, pz + Math.sin(a) * r) < WATER_Y) n++; }
    waterK = Math.min(1, n / 5);
  }
  Ambient.update(dt, { tier: Perf.tier, zone: S.world.zoneAt(px, pz).key, night: S.world.sky.night, weather: S.world.weather.current, water: waterK, busy: !!S.battle });
}

// ───────────────────────── Vòng lặp ─────────────────────────
let hudT = 0, fpsN = 0, fpsT = 0, slowT = 0;
function tick(dt) {
  Perf.sample(dt, !S.world || !window.__t3dReady);
  if (!S.world || !window.__t3dReady) return;
  if (House.active) {                        // trong Ngôi nhà Từ vựng: cảnh ngoài tạm dừng
    House.update(dt); updateEmotes(dt);
    Ambient.update(dt, { tier: Perf.tier, zone: 'plaza', night: false, weather: null, water: 0, busy: true });
    return;
  }
  S.calm = Math.max(0, (S.calm || 0) - dt);
  Online.update(dt, S.T.pos, S.trainer ? S.trainer.rotation.y : 0);
  S.world.update(dt, S.T.pos.x, S.T.pos.z);
  S.wilds.forEach(w => updateWild(w, dt));
  S.minis.forEach(m => { updateWild(m, dt); sparkleRare(m, dt); });
  if (S.spin && S.trainer) S.trainer.rotation.y += dt * 0.7;
  Gym.update(dt);
  Party.update(dt);
  if (!S.battle) { Rocket.update(dt); Guild.update(dt); }   // Đội Hoả Tiễn + Hội quán
  updateTrainer(dt);
  updateEmotes(dt);
  tickGear(dt);
  checkEncounter(dt);
  if (!S.battle) Core.CAM.focus.set(S.T.pos.x, Mount.on ? S.trainer.position.y - 0.4 : S.T.pos.y, S.T.pos.z);
  S.world.camCut(S.T.pos.x, S.T.pos.z, Core.camera.position, !S.battle);
  updateSprites(dt, Core.CAM.target, Core.CAM.dist * Core.CAM._u.zoom * (Core.aspectFactor || 1) * 1.2);
  hudT += dt; fpsN++; fpsT += dt; slowT += dt;
  if (hudT > 0.25) { drawMini(); loadNearby(); applyWildCap(); ambientTick(hudT); hudT = 0; }
  if (slowT > 0.7) { slowT = 0; if (!S.battle) { updateLessonSprites(); recycleMinis(); } updateZoneHud(); }
  if (fpsT > 1) {
    const r = Core.renderer.info.render, st = S.world.stats();
    $('perf').textContent = `${Math.round(fpsN / fpsT)} FPS · ${GFX[Perf.tier].label} · ${r.calls} lần vẽ · ${(r.triangles / 1000).toFixed(0)}k tam giác · ${st.chunks} mảnh · cỏ ${st.grass}`;
    fpsN = 0; fpsT = 0;
  }
}

main().catch(e => { console.error(e); showLoading('Lỗi khởi động 3D: ' + (e.message || e), true); });
window.__t3d = S;
window.__t3dOnline = Online;
window.__t3dPerf = Perf;
window.__t3dSocial = { Friends, Party, Coop, engage: w => engage(w) };
window.__t3dCoreCam = Core.CAM; window.__t3dCam = Core.camera; window.__t3dActs = { doAct, actContext, Actions, setupLead, treeNear, placeAt, Shop, Gym, Rank, House };
