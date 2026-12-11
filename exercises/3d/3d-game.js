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
import { dailyLegendPool, dailyWaterPool, dayKey, daily4Star, legend5, seeded } from './3d-daily.js';
import { Shared, pairKey } from './3d-shared.js';
import { Dex } from './3d-pokedex.js';
import { addAura } from './3d-aura.js';
import { CamPad } from './3d-campad.js';
import { Mount, MOUNT_SAY, abilities } from './3d-mount.js';
import { species } from './3d-data-species.js';
import { DuoBattle } from './3d-duo.js';
import { Rocket } from './3d-rocket.js';
import { ROCKET_REWARD } from './3d-data-rocket.js';
import { Guild } from './3d-guild.js';
import { GUILD_ZONES, GUILD_REWARD, GUILD_HITS, GUILD_REMATCH, GUILD_SET_BONUS, guildList, myMedals, addMedal, takeSetBonus } from './3d-data-guild.js';
import { addReward } from './3d-battle.js';
import { pickSpecies, wildInfo, RARITY, WILD_RESPAWN, HITS_BY_STARS, QUICK_MAX_STARS, AGGRO_RATE } from './3d-wildlife.js';
import { QuickFight } from './3d-quickfight.js';
import { Perf } from './3d-perf.js';
import { Online } from './3d-online.js';
import { PvpBattle } from './3d-pvp.js';
import { Social, Bag, chooseKeep } from './3d-social.js';
import { migrateBag, needsMigrate } from './3d-bagrules.js';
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
import { Home } from './3d-home.js';
import { Npc } from './3d-npc.js';
import { StoryMap } from './3d-story-map.js';      // 04/12 đợt B: nhiệm vụ cốt truyện trên bản đồ
import { Party } from './3d-party.js';
import { planRoute, refine, lineClear, nearestOk } from './3d-path.js';
import { Buddy, BUDDY_REWARD } from './3d-buddy.js';
import { Perks } from './3d-perks.js';
import { Tester, isTester } from './3d-tester.js';
import { Areas } from './3d-areas.js';
import { refreshFlora } from './3d-world-flora.js';
import { Stamina } from './3d-stamina.js';
import { WTree } from './3d-world-tree.js';
import { SkillUp } from './3d-skill-up.js';
import { Quests } from './3d-quests.js';
import { Story } from './3d-story.js';
import { NAT, randomNature, natureTag } from './3d-nature.js';
import { catchCheck, addCaught, catchCost } from './3d-capture.js';
import { Egg } from './3d-egg.js';
import { randomMark } from './3d-mark.js';
import { addFloraExclusions } from './3d-world-flora.js';
import { idleBrain } from './3d-tree-idle.js';   // 11/12: Pokémon đi cùng nghịch ngợm khi chủ đứng yên
import { setTalkGate } from './3d-idle-talk.js';   // 11/12: …và nói câu tiếng Anh (ngoài trận đọc to)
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
      S.calm = Math.max(S.calm || 0, 1.5);           // đang đi theo trưởng nhóm: không tự hỏi đánh bài / quái
      S.T.run = run; S.T.speed = run ? 5.4 : 3.3;
      if (!S.T.goal || Math.hypot(S.T.goal.x - x, S.T.goal.z - z) > 1.5) goTo(V(x, 0, z));
    },
  });
  // cùng nhóm đánh quái (3d-coop.js)
  Coop.init({
    Online, Party, S, toast, hideAsk: () => hideAsk(), locked: () => !lessonDoneToday(),
    calcMine: () => { const d = S.leadData || {}; return { pkmId: S.lead ? S.lead.id : (d.id || 25), pname: d.name || 'Pokémon', type: d.type || 'normal', lv: d.lv || 1, maxHp: calcStats(d, false).maxHp, cp: calcCP(d.baseStats, d.lv || 1) }; },
    startGuest: (setup, hostName) => startCoopGuest(setup, hostName),
  });
  Social.init({
    Online, S, setupLead, toast, goto: goToRemote, Friends, Party,
    zoneName: (x, z) => { const Z = S.world && S.world.zoneAt(x, z); return Z ? `${Z.icon} ${Z.name}` : 'thế giới 3D'; },
    gotoXZ: (x, z, name) => { if (!S.battle) teleportXZ(x + 2, z + 2).then(() => toast(`📍 Đã tới chỗ ${name}!`)); },
  });
  Bag.init({ S, setupLead, toast, evolveFx: (pk, opt, job) => evolveOnMap(pk, opt, job) });
  // lợi thế theo cỡ: trinh sát (ôm Pokémon < 7 kg) · tìm đồ (Pokémon 7–20 kg đi cùng) — 3d-perks.js
  Perks.init({
    S, H, toast, isWalkable: (x, z) => S.world.isWalkable(x, z),
    onReward: r => {
      const add = (k, n) => localStorage.setItem(k, String((parseInt(localStorage.getItem(k), 10) || 0) + n));
      if (r.dv) add('pkm_global_dv', r.dv);
      if (r.exp) add('pkm_global_exp', r.exp);
      if (r.stone) add('pkm_evo_stones', r.stone);
    },
  });
  // 6 vùng đặc thù theo hệ (3d-areas.js)
  Areas.init({
    S, H, toast, get world() { return S.world; }, avoid: () => WTree.list,
    leadTypes: () => species(S.leadData?.id)?.types || [],
    flying: () => Mount.mode === 'fly',
    lessonSpots: () => S.lessons.map(l => l.spot),
    spawnIn: A => spawnAreaMini(A),
    onChest: (r, A) => {
      const add = (k, n) => localStorage.setItem(k, String((parseInt(localStorage.getItem(k), 10) || 0) + n));
      add('pkm_global_dv', r.dv); if (r.stone) add('pkm_evo_stones', r.stone);
      Sfx.win && Sfx.win();
      toast(`🎁 Rương báu ${A.icon} ${A.name}: +${r.dv} DV${r.stone ? ' · 💎 +1 Đá Tiến Hoá' : ''}${r.egg ? ' · 🥚 1 TRỨNG POKÉMON!' : ''} (mỗi ngày 1 rương)`);
      if (r.egg) setTimeout(() => Egg.show(r.egg), 1200);
      try { window.savePkmProgressToFirebase?.(); } catch (e) { /* */ }
    },
  });
  window.__t3dInArea = (x, z) => !!Areas.at(x, z);
  // 🌳 Cây Thế Giới ở gần tâm mỗi khu (3d-world-tree.js)
  WTree.init({
    S, H, waterY: WATER_Y, toast, speakEn,
    layout: () => S.world?.layout, landmarks: () => S.world?.landmarks?.items || [],
    nodesOf: cls => S.data[cls]?.nodes || [], passed: () => getPassed(),
    ask: cfg => showAsk(cfg),
    reward: (kn, dv, stone) => {
      const add = (k, n) => localStorage.setItem(k, String((parseInt(localStorage.getItem(k), 10) || 0) + n));
      if (kn) add('pkm_global_exp', kn); if (dv) add('pkm_global_dv', dv); if (stone) add('pkm_evo_stones', stone);
    },
    stamina: { feed: p => { Stamina.feed(p); if (S.leadRest && Stamina.get(p) >= 60) leadBack(); staminaHud(); }, fill: p => { Stamina.fill(p); if (S.leadRest) leadBack(); staminaHud(); } },
    sfx: { ok: () => Sfx.select && Sfx.select(), miss: () => Sfx.miss && Sfx.miss(), win: () => Sfx.win && Sfx.win() },
  });
  // Pokémon đi cùng trò chuyện (3d-buddy.js)
  Buddy.init({
    S, toast,
    canTalk: () => !!S.world && !!S.lead && window.__t3dReady && !S.battle && !S.ask && !S.swapping && !S.forced && !House.active && !Home.active && !Gym.active
      && lessonDoneToday() && !$('bigmap').classList.contains('show') && !document.querySelector('.side-panel.show, #keep-pick'),
    lessonIds: () => [...getPassed().filter(id => !String(id).startsWith('BOSS')), S.todayId].filter(Boolean),
    leadTop: () => { const v = S.lead.worldTop(V()); v.y += 0.25; return v; },
    toScreen: v => { const p = v.clone().project(Core.camera); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight, on: p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1 }; },
    onAsk: () => { if (S.L) { S.L.happy = 1; S.L.trick = null; } },
    onCorrect: rewarded => {
      const lp = S.L.pos, top = S.lead ? S.lead.height * 0.9 + 0.3 : 1;
      S.L.happy = 1;
      Quests.talk();                                  // 📋 nhiệm vụ: trò chuyện đúng
      for (let i = 0; i < 3; i++) setTimeout(() => emote(Core.scene, V(lp.x, lp.y + top, lp.z), 'heart', 0.34), i * 180);
      if (!rewarded) return;
      localStorage.setItem('pkm_global_dv', String((parseInt(localStorage.getItem('pkm_global_dv'), 10) || 0) + BUDDY_REWARD.dv));
      localStorage.setItem('pkm_global_exp', String((parseInt(localStorage.getItem('pkm_global_exp'), 10) || 0) + BUDDY_REWARD.exp));
      const fkey = 't3d_friend', id = S.leadData.uid || S.leadData.id;
      let fm = {}; try { fm = JSON.parse(localStorage.getItem(fkey)) || {}; } catch (e) { /* */ }
      fm[id] = Math.min(999, (fm[id] || 0) + Perks.friendGain(Mount.mode) * NAT.friend());   // 03/12: Hiền lành ×2 localStorage.setItem(fkey, JSON.stringify(fm));
    },
  });
  SoundUI.init({ tier: () => Perf.tier, onChange: updateSndIcon });
  SkillUp.init({ toast, leadTypes: () => species(S.leadData?.id)?.types || [], save: () => { try { window.savePkmProgressToFirebase?.(); } catch (e) { /* */ } } });
  Drawer.init({
    onSkill: () => SkillUp.open(),
    soundUI: SoundUI,
    zones: ZONES,
    onLessons: () => toggleLessons(true),
    onZone: z => travelTo(z),
    onFriends: () => Social.open('players'),
    onLook: () => { if (!S.battle) Actions.openLook(false); },
    onShop: () => { if (!S.battle && !gate('mua sắm')) Shop.open(); },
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
  { // bánh xe hoạt động: chưa xong bài hôm nay thì chưa mở
    const ba = $('btn-act'), orig = ba && ba.onclick;
    if (ba && orig) ba.onclick = e => { if (!Actions.isOpen && gate('làm các hoạt động (nhảy, hát, bơi, hái quả…)')) return; orig.call(ba, e); };
  }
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
    // đi săn (sau khi xong bài hôm nay): chỉ chờ khi đang trận / trong nhà / đang có thẻ hỏi / đang đổi Pokémon
    canHunt: () => !!S.world && !S.battle && !S.swapping && !House.active && !Gym.active && lessonDoneToday(),
    lessonDone: () => lessonDoneToday(),
    onAttack: n => startDuo(n, { noFlee: true }),
    toast,
    say: (en, vi, T) => Actions.caption({ icon: '🚀', word: `${T.name} · ${T.team}`, say: en, vi }, null, 'rocket_' + en),
  });
  Guild.init({
    S, H, get world() { return S.world; },
    canAsk: () => !S.battle && !S.ask && !S.swapping && !House.active && !Home.active && (S.calm || 0) <= 0 && !S.forced && lessonDoneToday() && !Buddy.bubble,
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
  Home.init({ S, toast, flash, onExit: () => { S.spotCD = 6; },
    prepQuiz: () => { const cls = S.todayCls || trainerClass(); if (!S.data || !S.data[cls]) return; const pool = lessonPoolFor(cls); setMission(pool.length ? pool[Math.floor(Math.random() * pool.length)] : randomLessonNode(S.data[cls].nodes), S.data[cls]); }, friends: () => Friends.list(), myKey: () => (Friends.me && Friends.me.key) || `${(localStorage.getItem('trainerName') || 'trainer').toLowerCase().trim()}-${localStorage.getItem('trainerClass') || '0'}` });
  window.__t3dHome = Home;
  House.init({ S, toast, flash, lessonWords: () => (S.lessons.find(l => l.node.id === S.todayId)?.node.words || []), cls: () => S.todayCls || trainerClass(), onExit: () => { S.spotCD = 6; } });
  Npc.init({ S, H, nearX, homes: () => S.world && S.world.cityHomes, busy: () => !!S.battle || House.active || Home.active, onTalk: n => !!(window.__t3dNpcTalk && window.__t3dNpcTalk(n)), questMark: n => !!(window.__t3dNpcMark && window.__t3dNpcMark(n)) });
  window.__t3dNpc = Npc;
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
  let rec = await findRecommended();
  // bài hôm nay GHIM cả ngày (đánh xong / qua bài rồi cũng không đổi sang bài khác đến hết ngày)
  try {
    const pin = JSON.parse(localStorage.getItem('t3d_today') || 'null');
    const done = (localStorage.getItem('t3d_lesson_done') || '').split('|');
    const doneL = done[0] === dayKey() && S.lessons.find(l => l.node.id === done[1]);
    if (pin && pin.day === dayKey() && S.lessons.some(l => l.node.id === pin.id)) rec = pin;
    else if (doneL) rec = { id: doneL.node.id, cls: doneL.cls };          // mất ghim nhưng hôm nay đã xong 1 bài → giữ bài đó
    if (rec !== pin) localStorage.setItem('t3d_today', JSON.stringify({ day: dayKey(), id: rec.id, cls: rec.cls }));
  } catch (e) { /* */ }
  S.todayId = rec.id; S.todayCls = rec.cls;
  refreshStatuses(true);
  if (!S.trainer) S.trainer = makeTrainer();
  Gym.setupNPCs(S.world.plazaSpots);
  Npc.setup();
  StoryMap.init({ S, H, nearX, Areas, toast, teleport: (x, z) => teleportXZ(x, z), busy: () => !!S.battle || House.active || Home.active,   // 04/12 đợt B
    walkTo: pt => { const far = Math.hypot(pt.x - S.T.pos.x, pt.z - S.T.pos.z) > 9; if (!Mount.on) Actions.gait(far ? 'run' : 'walk'); S.T.run = far; S.T.speed = far ? 5.4 : 3.3; goTo(pt); } });
  // Luật Túi 01/12: Pokémon cũ về dạng đầu Lv.1 (đền bù EXP + Đá) · nhiều con hơn số ô → chọn con giữ lại
  if (needsMigrate() && localStorage.getItem('pkm_data_synced') === 'true') {
    showLoading('Đang chuyển Túi Pokémon sang luật mới…');
    try { S.bagNews = await Promise.race([migrateBag(), new Promise(r => setTimeout(() => r(null), 12000))]); } catch (e) { console.warn('[bag v3]', e); }
  }
  try { S.bagKeep = await chooseKeep(); } catch (e) { console.warn('[bag keep]', e); }
  setupLead();
  WTree.place();                                   // 🌳 Cây Thế Giới (đặt trước để vùng đặc thù tránh ra)
  addFloraExclusions(WTree.list.map(t => ({ x: t.x, z: t.z, r: 10 })));
  Areas.place();                                   // 6 vùng đặc thù (vị trí cố định, tránh bài / cổng)
  window.__t3dGrassSkip = (x, z) => !!Areas.at(x, z) || !!WTree.near(x, z, 6.5);
  refreshFlora();
  const today = S.lessons.find(l => l.node.id === S.todayId) || S.lessons[0];
  placeNear(today.spot);
  showLoading('Đang dựng cảnh quanh bạn… 0%');
  S.world.onProgress = null;
  await S.world.warm(S.T.pos.x, S.T.pos.z);
  for (let i = 0; i < WILD_N; i++) spawnMini();
  syncUniques(true); setInterval(() => syncUniques(false), 60000);   // 03/12: Pokémon 4★/5★ duy nhất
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
  if (Mount.on) return;                     // đang cưỡi / ôm / bay: giữ nguyên tư thế (Mount tự quản)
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
  const p = new PkmSprite(l.node.pokeId, { scale: isBoss ? 1.3 : 1 });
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
// ───────── 03/12: Pokémon duy nhất — 4★ mỗi khu mỗi ngày · Huyền thoại 5★ mỗi 2 ngày (3d-shared.js) ─────────
function uniqueHome(cls, key) {
  const Z = (S.world.zones || []).find(z => z.cls === cls);
  if (!Z) return null;
  const rnd = seeded('uhome', key, dayKey()), pts = (Z.path && Z.path.length ? Z.path : Z.spots) || [];
  for (let t = 0; t < 24 && pts.length; t++) {
    const p = pts[Math.floor(pts.length * (0.3 + rnd() * 0.55))], a = rnd() * Math.PI * 2, r = 7 + rnd() * 7;
    const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
    if (S.world.isWalkable(x, z)) return V(x, 0, z);
  }
  return null;
}
async function syncUniques(first) {
  if (!S.world || !S.world.zones) return;
  await Shared.refresh(first);
  const want = ALL_CLASSES.map(cls => ({ key: 'l4_' + cls, id: daily4Star(cls), cls, rarity: 'e' }));
  const L5 = legend5(pairKey());
  if (L5.id) want.push({ key: 'l5', id: L5.id, cls: L5.cls, rarity: 'L' });
  for (const u of want) {
    if (!u.id) continue;
    const have = S.minis.find(m => m.unique === u.key);
    if (Shared.taken(u.key)) {
      if (have && !(S.battle && S.battle.wild === have)) { S.minis.splice(S.minis.indexOf(have), 1); dropMini(have); }
      continue;
    }
    if (have) continue;
    const home = uniqueHome(u.cls, u.key);
    if (!home) continue;
    const m = spawnMini(null, false, { home, id: u.id, rarity: u.rarity, cls: u.cls });
    if (!m) continue;
    m.unique = u.key; m.aggro = false; m.zone.radius = 3;
  }
  if (first) {
    const free = want.filter(u => u.id && u.key !== 'l5' && !Shared.taken(u.key)).length;
    setTimeout(() => {
      if (free) toast(`⭐ Hôm nay mỗi khu có 1 Pokémon 4★ duy nhất (còn ${free} khu) — ai thu phục trước là của người đó!`);
      if (L5.id && !Shared.taken('l5')) setTimeout(() => toast(`🌟 Huyền thoại ${species(L5.id)?.name || ''} đang ở khu Lớp ${L5.cls} — 2 ngày mới có 1 con!`), 4500);
    }, 6000);
  }
}
function spawnMini(reuse, near = false, force = null) {
  const others = [...S.minis.filter(m => m !== reuse && !m.hidden).map(m => m.pos)];
  // giữ khoảng WATER_N con hệ Nước bơi ngoài xa bờ (nếu quanh đây có nước sâu)
  const wantWater = S.minis.filter(m => m !== reuse && m.water && !m.hidden).length < WATER_N;
  const wHome = wantWater ? deepSpot(others, S.T.pos.x, S.T.pos.z, near ? 14 : 18, near ? 60 : 80) : null;
  const home = force ? force.home : (wHome || S.world.randomSpot(others, S.T.pos.x, S.T.pos.z, near ? 14 : 20, near ? 60 : 85));
  if (!home) return null;
  const Zw = wHome && !force ? S.world.zoneAt(home.x, home.z) : null;
  const { id, rarity, cls } = force ? force : Zw ? { ...pickFromPool(dailyWaterPool(Zw.cls || S.todayCls)), cls: Zw.cls || S.todayCls } : speciesAt(home.x, home.z);
  const p = new PkmSprite(id, {});                 // cỡ theo chiều cao thật của loài (3d-sprites.js displayHeight)
  const m = {
    kind: 'mini', p, home, pos: home.clone(), rarity, cls, stars: 1, name: '', hits: 1, aggro: Math.random() < AGGRO_RATE,
    act: 'wander', target: null, wait: rand(0.5, 3), speed: rand(1.1, 2.0), cooldown: 0, status: 'mini',
    zone: { x: home.x, z: home.z, radius: Zw ? 9 : 6 }, sparkT: rand(0, 1), water: !!Zw,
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
  if (m.unique) {   // 03/12: con duy nhất — bị thu phục thì mất hẳn, chỉ bị hạ thì lát sau hiện lại đúng chỗ
    if (m.uniqueCaught) { const i = S.minis.indexOf(m); if (i >= 0) S.minis.splice(i, 1); dropMini(m); }
    else setTimeout(() => { if (S.minis.includes(m) && !Shared.taken(m.unique)) { m.hidden = false; m.p.group.visible = true; } }, WILD_RESPAWN * 1000);
    return;
  }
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
    if (m.unique || m.hidden || m.chasing || (S.battle && S.battle.wild === m)) continue;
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
  if (w.forced) return;                                   // đang lao tới vì luật "4 phút phải đánh 1 trận"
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
/**
 * Tiến hoá NGAY TẠI CHỖ trên bản đồ (chốt 01/12): Pokémon sáng trắng, nhấp nháy đổi qua lại dạng cũ ↔ mới, loé sáng → dạng mới.
 * Con đang đi cùng: tiến hoá ngay cạnh người. Con khác: được thả ra cạnh người, tiến hoá xong thì về bóng.
 * job = Promise kết quả PKM_RULES.evolve → trả lại kết quả đó.
 */
async function evolveOnMap(pk, opt, job) {
  if (S.battle || S.swapping || !S.world) return job;
  const isLead = S.leadData && S.leadData.uid === pk.uid && S.lead;
  S.swapping = true; stopWalk(); stopAct();
  if (Mount.on) Mount.stop(true);
  const yaw = S.trainer.rotation.y;
  let at = isLead ? S.lead.group.position.clone() : V(S.T.pos.x + Math.sin(yaw) * 1.8, 0, S.T.pos.z + Math.cos(yaw) * 1.8);
  if (!isLead && !S.world.isWalkable(at.x, at.z)) at.copy(S.L.pos);
  at.y = H(at.x, at.z);
  let A = isLead ? S.lead : null;
  const loadP = p => Promise.race([p.load(0), new Promise(r => setTimeout(r, 4000))]);
  if (!A) { A = new PkmSprite(pk.id, { scale: 0.95 }); A.group.position.copy(at); Core.scene.add(A.group); await loadP(A); glow(at.clone().setY(at.y + 0.6), new THREE.Color('#ffffff'), 1.4, 0.4); }
  const B = new PkmSprite(opt.id, { scale: 0.95 });
  B.group.position.copy(at); B.group.visible = false; Core.scene.add(B.group);
  const bReady = loadP(B);
  S.trainer.rotation.y = Math.atan2(at.x - S.T.pos.x, at.z - S.T.pos.z);
  speakEn(`What? ${pk.name} is evolving!`);
  toast(`✨ What? ${pk.name} is evolving! — Ồ! ${pk.name} đang tiến hoá!`);
  Sfx.charge && Sfx.charge('psychic', 1, 2.6);
  const white = (p, k) => p.mat.color.setScalar(k);
  const top = () => at.clone().setY(at.y + Math.max(A.height || 1, 1) * 0.6);
  white(A, 7); glow(top(), new THREE.Color('#bfe3ff'), 2, 0.9, { grow: 1.4 });
  await new Promise(r => setTimeout(r, 900));
  await bReady; white(B, 7);
  // đổi qua lại cũ ↔ mới, nhanh dần
  let gap = 420;
  for (let i = 0; i < 11; i++) {
    const b = i % 2 === 0;
    A.group.visible = !b; B.group.visible = b;
    await new Promise(r => setTimeout(r, gap)); gap = Math.max(90, gap * 0.78);
  }
  const r = await job;
  if (!r || !r.ok) {
    white(A, 1); A.group.visible = true; Core.scene.remove(B.group);
    if (!isLead) setTimeout(() => Core.scene.remove(A.group), 1200);
    S.swapping = false;
    return r || { ok: false, msg: 'Chưa tiến hoá được.' };
  }
  A.group.visible = false; B.group.visible = true;
  glow(top(), new THREE.Color('#ffffff'), 3.2, 0.7, { grow: 2 });
  sparkBurst(top(), [new THREE.Color('#ffffff'), new THREE.Color('#bfe3ff'), new THREE.Color('#ffe28a')], 60, 1.2);
  tween(0.7, k => white(B, 7 - 6 * k));
  B.squash.set(1.25, 0.8); tween(0.5, k => B.squash.set(1.25 - 0.25 * k, 0.8 + 0.2 * k));
  setTimeout(() => {
    speakEn(`Congratulations! Your ${pk.name} evolved into ${opt.name}!`);
    toast(`🎉 Congratulations! ${pk.name} evolved into ${opt.name}! — Chúc mừng! ${pk.name} đã tiến hoá thành ${opt.name}!`);
  }, 500);
  Sfx.win && Sfx.win();
  if (isLead) {
    Core.scene.remove(A.group);
    S.lead = B; S.L.pos.copy(at); S.L.vel = null;
    let inv = []; try { inv = JSON.parse(localStorage.getItem('pkm_inventory')) || []; } catch (e) { /* */ }
    S.leadData = inv.find(p => p.uid === pk.uid) || { ...S.leadData, id: opt.id, name: opt.name };
    S.team = getTeam();
    $('lead-img').src = IMG(S.leadData.id); $('lead-name').textContent = S.leadData.name;
    Online.avatar(S.leadData.id);
    addAura(B, S.leadData.id);
  } else {
    Core.scene.remove(A.group);
    setTimeout(() => {               // về bóng
      tween(0.4, k => { B.squash.set(1 - k, 1 - k); B.setOpacity(1 - k); });
      setTimeout(() => Core.scene.remove(B.group), 450);
    }, 2600);
  }
  S.swapping = false;
  return r;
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
  $('lead-sub').textContent = S.leadData._borrowed ? 'Mượn tạm (túi trống)' : `Lv ${S.leadData.lv || 1} · ${natureTag(S.leadData)}`;   // 03/12: hiện tính cách
  Online.avatar(S.leadData.id);
  if (!S.leadData._borrowed) Quests.lead(S.leadData.uid || ('id' + S.leadData.id));
  if (!S.leadData._borrowed) { if (Stamina.tired(S.leadData)) { S.leadRest = true; Stamina.setActive(null); } else { S.leadRest = false; Stamina.setActive(S.leadData); } }
  setTimeout(staminaHud, 50);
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
  // vùng đặc thù: Pokémon đi cùng phải đúng hệ (đang bay cao thì qua được hết) — 3d-areas.js
  if (Areas.list.length) { const A = Areas.at(x, z); if (A && !Areas.allowed(A)) return false; if (Areas.blocked(x, z)) return false; }
  if (WTree.blocked(x, z)) return false;           // thân Cây Thế Giới
  if (Mount.on) return Mount.canGo(x, z);
  if (S.world.isWalkable(x, z)) return true;
  // Pokémon hệ Băng đi cùng: đóng băng mặt nước để đi bộ lên
  if (H(x, z) < WATER_Y + 0.1 && iceWalker()) return true;
  return S.swim && H(x, z) < WATER_Y - 0.05;
}
const iceWalker = () => !Mount.on && !!S.leadData && (species(S.leadData.id)?.types || []).includes('ice');
/** Pokémon hoang dã riêng của vùng đặc thù: xuất hiện trong vùng, loài đúng hệ của vùng (2–4★) */
function spawnAreaMini(A) {
  const pool = Areas.pool(A); if (!pool.length) return null;
  const P = S.T.pos, ax = nearX(A.x, P.x), az = nearX(A.z, P.z);
  let home = null;
  for (let i = 0; i < 20 && !home; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * (A.R - 4); const x = ax + Math.cos(a) * r, z = az + Math.sin(a) * r; if (S.world.isWalkable(x, z) && !Areas.blocked(x, z) && Math.hypot(x - P.x, z - P.z) > 6) home = V(x, 0, z); }
  if (!home) return null;
  const id = pool[Math.floor(Math.random() * pool.length)];
  const m = spawnMini(null, false, { home, id, rarity: 'r', cls: S.world.zoneAt(home.x, home.z).cls || S.todayCls });
  if (m) { m.zone.radius = 5; m.areaKey = A.key; m.aggro = false; }
  return m;
}
// ───── Đi tới 1 điểm: đi thẳng nếu được, không thì tìm đường vòng (3d-path.js); đích xa thì đi từng chặng ─────
const okXZ = (x, z) => canGo(x, z);
function goTo(pt) {
  const T = S.T;
  let g = { x: pt.x, z: pt.z };
  if (!okXZ(g.x, g.z)) g = nearestOk(g, okXZ, 14) || g;       // bấm vào gốc cây / vách / mép nước → chỗ gần nhất đứng được
  T.goal = V(g.x, 0, g.z); T.replans = 0; T.stuckFrom = null; T.noWay = false; T.stall = 0;
  planPath();
  return T.goal;
}
function setWp(x, z) { const t = V(x, 0, z); t._wp = true; S.T.target = t; }
function planPath() {
  const T = S.T, G = T.goal;
  if (!G) return;
  const d = Math.hypot(G.x - T.pos.x, G.z - T.pos.z);
  if (d < 45 && lineClear(T.pos, G, okXZ)) { T.path = []; setWp(G.x, G.z); return; }
  // 04/12: tìm 2 tầng (gần rồi xa: vòng qua hồ dài, lên đồi) — 3d-path.js planRoute
  const p = planRoute(T.pos, G, okXZ);
  if (p.unreachable) T.noWay = true;                    // không có đường tới đích: đi tới chỗ gần nhất rồi dừng, báo 1 câu
  if (!p.length) { noWay(); return; }
  T.path = p; nextOnPath();
}
/** 04/12: lấy điểm tiếp theo trên đường, chèn đường mịn nếu đi thẳng bị vướng (3d-path.js refine) */
function nextOnPath() {
  const T = S.T, r = refine(T.pos, T.path.shift(), okXZ);
  const f = r.shift(); if (r.length) T.path.unshift(...r);
  setWp(f.x, f.z);
}
/** 04/12: hết đường → dừng hẳn (không chạy thẳng vào vách / nước rồi khựng mãi) */
function noWay() {
  const T = S.T, G = T.goal;
  if (G && Math.hypot(G.x - T.pos.x, G.z - T.pos.z) > 4) toast('🧭 Chưa có đường đi tới chỗ đó — thử bấm chỗ khác gần hơn nhé!');
  stopWalk();
}
/** Tới 1 điểm trên đường: lấy điểm tiếp theo / tìm chặng mới / dừng */
function nextWaypoint() {
  const T = S.T;
  if (!T.target || !T.target._wp) { T.target = null; T.goal = null; T.path = null; return; }
  if (T.path && T.path.length) { nextOnPath(); return; }
  const G = T.goal;
  if (G && Math.hypot(G.x - T.pos.x, G.z - T.pos.z) > 0.6 && T.noWay) { noWay(); return; }
  if (G && Math.hypot(G.x - T.pos.x, G.z - T.pos.z) > 0.6 && T.replans++ < 40) {
    // chặng mới mà không tiến thêm được chút nào → thôi
    if (T.stuckFrom && Math.hypot(T.stuckFrom.x - T.pos.x, T.stuckFrom.z - T.pos.z) < 0.5) { noWay(); return; }
    T.stuckFrom = T.pos.clone();
    planPath(); return;
  }
  T.target = null; T.goal = null; T.path = null;
}
function stopWalk() { S.T.target = null; S.T.goal = null; S.T.path = null; }
function updateTrainer(dt) {
  const T = S.T;
  const ox = T.pos.x, oz = T.pos.z;
  if (!S.battle && T.target && !S.swapping) {
    const dx = T.target.x - T.pos.x, dz = T.target.z - T.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.12) nextWaypoint();
    else {
      const inW = S.swim && H(T.pos.x, T.pos.z) < WATER_Y - 0.4;
      const sp = inW ? 2.3 : T.speed * Mount.speedMul() * Perks.speedMul(Mount.mode);
      const step = Math.min(d, sp * dt);
      const nx = T.pos.x + dx / d * step, nz = T.pos.z + dz / d * step;
      if (canGo(nx, nz) || !canGo(T.pos.x, T.pos.z)) { T.pos.x = nx; T.pos.z = nz; T.stall = 0; }   // 04/12: đang kẹt ở chỗ không đứng được → cho bước ra
      else if (canGo(nx, T.pos.z)) T.pos.x = nx;
      else if (canGo(T.pos.x, nz)) T.pos.z = nz;
      else if (T.target._wp && T.goal && T.replans++ < 40 && (T.stall = (T.stall || 0) + 1) < 12) planPath();    // vướng → tìm đường lại (04/12: tối đa 12 lần liền không nhích)
      else stopWalk();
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
  // đi trên mặt nước nhờ Pokémon hệ Băng: tấm băng dưới chân
  const onIce = !inWater && !Mount.on && ground < WATER_Y + 0.02 && iceWalker();
  if (onIce) S.trainer.position.y = WATER_Y + 0.03;
  if (onIce && !S.iceDisc) {
    S.iceDisc = new THREE.Mesh(new THREE.CircleGeometry(1.3, 18), new THREE.MeshLambertMaterial({ color: '#dff6ff', transparent: true, opacity: 0.85, depthWrite: false }));
    S.iceDisc.rotation.x = -Math.PI / 2; Core.scene.add(S.iceDisc);
  }
  if (S.iceDisc) { S.iceDisc.visible = onIce; if (onIce) S.iceDisc.position.set(T.pos.x, WATER_Y + 0.02, T.pos.z); }
  if (S.lead && !S.lead._sharpReq) S.lead.setSharp(true);         // 02/12: làm nét ảnh con đi cùng (1 lần / con)
  if (Mount.on && !S.battle) Mount.update(dt);          // cưỡi / lướt nước / bay / ôm (3d-mount.js)
  const seated = Mount.on && Mount.mode !== 'hug' && Mount.mode !== 'shoulder' && Mount.mode !== 'tow' && Mount.mode !== 'assist';   // bị kéo chạy theo: chân vẫn chạy
  if (S.trainerShadow) S.trainerShadow.visible = !inWater && !seated && !(S.char.act === 'lie' || S.char.act === 'sleep');
  if (S.char) {
    S.char.update(dt, S.battle || seated ? 0 : vel, inWater);
    // ôm / ngồi vai: tắt bóng xuyên của người (không thì bóng xuyên đè lên Pokémon trước ngực)
    const xr = !inWater && !(S.char.act === 'lie' || S.char.act === 'sleep') && !Mount.on;   // cưỡi / ôm / bay: tắt bóng xuyên (không thì người hiện đè lên Pokémon)
    if (xr !== S.xrayOn) { S.xrayOn = xr; S.char.setXray(xr); }
  }
  loopEmotes(dt);
  if (S.leadRest && S.lead) {                  // Pokémon mệt đang nghỉ trong bóng: đi theo vô hình, sẵn sàng hiện lại
    S.L.pos.copy(S.T.pos); S.lead.group.position.copy(S.T.pos); if (!S.battle) S.lead.group.visible = false;
  } else if (!S.battle && S.lead && !S.swapping && !Mount.on) updateFollower(dt);
  if (S.leadRest || S.battle || !S.lead || S.swapping || Mount.on) followerLifeOff();   // 11/12: vào trận / cưỡi / đổi con → thôi nghịch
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
  if (L.trick && (moving || pet || S.swim)) { if (L.trick.kind === 'wiggle') P.mat.rotation = 0; L.trick = null; }
  let circling = false;
  if (L.trick && L.trick.kind === 'circle') {
    L.trick.t += dt;
    const a = L.trick.a0 + L.trick.t * 2.3 * L.trick.dir, cx = T.pos.x + Math.cos(a) * 1.7, cz = T.pos.z + Math.sin(a) * 1.7;
    if (L.trick.t > 2.8 || !S.world.isWalkable(cx, cz)) L.trick = null; else { gx = cx; gz = cz; circling = true; }
  }
  const dG = Math.hypot(gx - L.pos.x, gz - L.pos.z);
  if (S.swim) { /* chủ đang bơi: đứng chờ trên bờ */ }
  else if (pet ? dG > 0.25 : (moving || dT > 2.2 || circling)) {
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
    if (L.idleT <= 0 && !L.trick) {
      // lúc rảnh tự chơi: nhảy cẫng / chạy vòng quanh chủ / lắc lư / hiện ♪ ♥ ★
      L.idleT = 4 + Math.random() * 6;
      const r = Math.random();
      if (r < 0.35 || pet) L.happy = 1;
      else if (r < 0.55) L.trick = { kind: 'circle', t: 0, a0: Math.atan2(L.pos.z - T.pos.z, L.pos.x - T.pos.x), dir: Math.random() < 0.5 ? 1 : -1 };
      else if (r < 0.78) L.trick = { kind: 'wiggle', t: 0 };
      else emote(Core.scene, V(L.pos.x, L.pos.y + (P.height || 1) * 0.9 + 0.3, L.pos.z), ['note', 'heart', 'star'][Math.floor(Math.random() * 3)], 0.32);
    }
    if (L.trick && L.trick.kind === 'wiggle') {
      L.trick.t += dt;
      P.mat.rotation = Math.sin(L.trick.t * 18) * 0.28 * (1 - L.trick.t / 0.9);
      if (L.trick.t > 0.9) { P.mat.rotation = 0; L.trick = null; }
    }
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
  followerLife(dt, k <= 0.08 && !moving && !L.trick && !pet && !S.swim && !(L.happy > 0));
}
/** 11/12: NGHỊCH NGỢM NGOÀI TRẬN (3d-tree-idle.js) — chủ đứng yên đủ lâu → con đi cùng tự chơi 1 mình
 *  (ngáp, gãi, đuổi đuôi, ngủ gật, hắt xì…). Chủ đi tiếp → thôi ngay, chạy theo. Chỉ là hình ảnh. */
const FL_WAIT = 1.5, FL_GAP = [2, 4];   // thầy chọn 11/12: nghịch nhiều (giống trong trận)
let FL = null;
// đọc câu chỉ khi rảnh: không trong trận / câu hỏi / hội thoại Pokémon đi cùng / nhà / Gym (máy đang nói thì 3d-idle-talk.js tự im)
setTalkGate(() => !S.battle && !S.ask && !Buddy.bubble && !document.hidden && !House.active && !Home.active && !Gym.active && !S.swapping);
function followerLifeOff() { if (FL) { FL.B.stop(); FL = null; } }
function followerLife(dt, calm) {
  const P = S.lead;
  if (FL && FL.u !== P) followerLifeOff();
  if (!P) return;
  if (!calm) { if (FL) { FL.still = 0; if (FL.on) { FL.on = false; FL.B.pause(true); } } return; }
  if (!FL) { try { FL = { u: P, B: idleBrain(P, { type: S.leadData?.type || 'normal', auto: false, voice: true }), still: 0, next: 0.5, on: false }; FL.B.pause(true); } catch (e) { FL = null; return; } }
  FL.still += dt;
  if (FL.still < FL_WAIT) return;
  if (!FL.on) { FL.on = true; FL.B.pause(false); FL.next = 0.3; }
  S.L.idleT = 5;                                  // trò cũ (nhảy cẫng / chạy vòng / lắc lư) nhường chỗ
  if (FL.B.acting || P._busy || P._moveLock && !FL.B._lock) return;
  FL.next -= dt; if (FL.next > 0) return;
  FL.next = FL_GAP[0] + Math.random() * (FL_GAP[1] - FL_GAP[0]);
  if (Math.random() < 0.18) return;               // thỉnh thoảng chỉ đứng thở
  const a = FL.B.choose(['solo']); if (!a) return;
  FL.B.recent.push(a.key); if (FL.B.recent.length > 3) FL.B.recent.shift();
  FL.B.play(a.key);
}

// ───────────────────────── Gặp quái / cổng / nhà → hỏi trước ─────────────────────────
/** Đang đi tới 1 đích ở xa và vật này không nằm gần đích → chỉ đi ngang qua */
function passingBy(x, z) {
  const G = S.T.goal;
  return !!(G && S.T.target && Math.hypot(G.x - x, G.z - z) > 4);
}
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
      if (passingBy(w.pos.x, w.pos.z)) continue;          // đang đi tới chỗ khác → đi ngang qua thì không hỏi
      askBattle(w); return;
    }
  }
  const px = S.T.pos.x, pz = S.T.pos.z;
  if (S.portalCD <= 0) for (const g of S.world.gates) {
    if (Math.hypot(nearX(g.x, px) - px, nearX(g.z, pz) - pz) < 2.4 && !passingBy(nearX(g.x, px), nearX(g.z, pz))) { askGate(g); return; }
  }
  if (S.spotCD <= 0) for (const sp of S.world.plazaSpots) {
    if (Math.hypot(nearX(sp.x, px) - px, nearX(sp.z, pz) - pz) < sp.r) {
      S.spotCD = 8;
      if (sp.kind === 'gym') { showAsk({ badge: 'NHÀ THI ĐẤU', badgeBg: '#ff6b5a', badgeFg: '#fff', title: sp.label, sub: sp.sub, yes: 'Vào thi', no: 'Để sau', img: IMG(GYM_PKM[sp.cls] || 25), onYes: () => { if (!gate('vào Nhà thi đấu')) Gym.open(sp.cls); }, onNo: () => {} }); return; }
      if (sp.kind === 'vocab') { showAsk({ badge: 'TỪ VỰNG', badgeBg: '#4f7fd6', badgeFg: '#fff', title: sp.label, sub: sp.sub, yes: 'Vào nhà', no: 'Để sau', onYes: () => { if (!gate('vào Ngôi nhà Từ vựng')) House.enter(); }, onNo: () => {} }); return; }
      if (sp.kind === 'rank') { showAsk({ badge: 'XẾP HẠNG', badgeBg: '#2fd07a', badgeFg: '#04321a', title: sp.label, sub: sp.sub, yes: 'Xem bảng', no: 'Để sau', onYes: () => Rank.open(), onNo: () => {} }); return; }
      if (sp.kind === 'shop') { showAsk({ badge: 'CỬA HÀNG', badgeBg: '#ffcb05', title: sp.label, sub: sp.sub, yes: 'Vào xem', no: 'Để sau', onYes: () => { if (!gate('mua sắm')) Shop.open(); }, onNo: () => {} }); return; }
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
  if (!isTodayLesson(w) && !lessonDoneToday()) { later(); askLessonFirst(w.kind === 'mini' ? 'đánh Pokémon hoang dã' : w.isBoss ? 'đánh Trùm' : 'làm bài khác'); return; }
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
const RIDE_VI = { ride: '🏇 Cưỡi', surf: '🌊 Lướt nước', fly: '🪽 Bay cao', glide: '🪁 Bay rà', tow: '🪢 Kéo chạy theo', assist: '🤝 Hỗ trợ', hug: '🤗 Ôm', shoulder: '🧸 Ngồi vai' };
/** Nút ⋯ (Khác): gom Túi, Cưỡi, Bạn bè, Hoạt động, Bài hôm nay. Ngoài màn chỉ còn Soi + Nhiệm vụ (+ Xuống khi đang cưỡi) */
function setupMoreTray() {
  const more = document.createElement('button'); more.id = 'btn-more'; more.className = 'map-only'; more.setAttribute('aria-label', 'Các nút khác');
  more.innerHTML = '<span class="ic">⋯</span><span class="lbl">Khác</span><i class="dot"></i>';
  const tray = document.createElement('div'); tray.id = 'more-tray'; tray.setAttribute('role', 'menu');
  document.body.append(more, tray);
  const ride = document.createElement('button'); ride.id = 'tray-ride';
  ride.onclick = () => { tray.classList.remove('show'); toggleRideMenu(); };
  const put = id => { const el = $(id); if (el && el.parentElement !== tray) tray.appendChild(el); };
  const home = document.createElement('button'); home.id = 'tray-home'; home.innerHTML = '🏠 Về nhà';
  home.onclick = () => { tray.classList.remove('show'); if (S.battle || House.active || S.swapping) { toast('Xong việc đang làm rồi hãy về nhà nhé!'); return; } if (S.ask) hideAsk(); Home.enter(); };
  const fill = () => { put('btn-lead'); tray.appendChild(ride); tray.appendChild(home); put('btn-chat'); put('btn-act'); put('btn-today'); };
  fill(); setTimeout(fill, 1500); setTimeout(fill, 5000);
  more.onclick = () => { fill(); updateRideBtn(); tray.classList.toggle('show'); };
  tray.addEventListener('click', e => { if (e.target !== tray && e.target.closest('button')) setTimeout(() => tray.classList.remove('show'), 0); });
  document.addEventListener('pointerdown', e => { if (!tray.contains(e.target) && e.target !== more && !more.contains(e.target)) tray.classList.remove('show'); }, true);
  setInterval(() => { const cb = $('chat-badge'); more.classList.toggle('has', !!(cb && cb.classList.contains('on'))); }, 2000);
}
function updateRideBtn() {
  const b = $('btn-ride'); if (!b || !S.leadData) return;
  const a = abilities(S.leadData.id), any = a.ride || a.surf || a.fly || a.glide || a.tow || a.assist || a.carry;
  b.style.display = Mount.on && !S.battle ? '' : 'none';              // ngoài màn chỉ hiện nút 👣 Xuống khi đang cưỡi; muốn cưỡi → ⋯ Khác
  const tr = $('tray-ride'); if (tr) { tr.style.display = !Mount.on ? '' : 'none'; tr.classList.toggle('off', !any || !!S.leadRest); }
  b.textContent = Mount.on ? '👣 Xuống' : !any ? '🏇 Cưỡi / 🤗 Ôm' : a.fly ? (a.upright ? '🪽 Cõng bay' : '🪽 Cưỡi') : a.ride ? (a.upright ? '🎒 Cõng' : '🏇 Cưỡi') : a.glide ? '🪁 Bay rà' : a.tow ? '🪢 Kéo' : a.assist ? '🤝 Hỗ trợ' : a.surf ? '🌊 Lướt' : '🤗 Ôm';
  b.classList.toggle('on', Mount.on);
  if (tr) tr.textContent = b.textContent;
}
function toggleRideMenu() {
  const pop = $('ride-pop');
  if (Mount.on) { pop.classList.remove('show'); Mount.stop(); updateRideBtn(); return; }
  if (pop.classList.contains('show')) { pop.classList.remove('show'); return; }
  { const a = abilities(S.leadData.id), any = a.ride || a.surf || a.fly || a.glide || a.tow || a.assist || a.carry, s = species(S.leadData.id);
    if (S.leadRest) { toast(`😴 ${S.leadData.name} đang mệt, nghỉ trong bóng — cho ăn hoặc đợi hồi sức rồi cưỡi / ôm nhé.`); return; }
    if (!any) { toast(`${s?.name || S.leadData.name} nặng ${s?.kg ?? '?'} kg: quá nặng để ôm (dưới 7 kg) mà chưa đủ to để kéo / cưỡi (từ 20 kg). Tiến hoá lên hoặc cho Pokémon khác đi cùng nhé!`); return; } }
  if (gate('cưỡi / ôm / bay cùng Pokémon')) return;
  const opts = Mount.options();
  if (!opts.length) {
    const s = species(S.leadData.id), a = abilities(S.leadData.id);
    toast(a.surf ? `🌊 ${s.name} chỉ lướt được trên nước — ra gần mép nước rồi bấm lại nhé.` : `${s.name} chưa đi cùng kiểu này ở đây được.`);
    return;
  }
  if (opts.length === 1) { Mount.start(opts[0]); updateRideBtn(); return; }
  const up = abilities(S.leadData.id).upright, lab = o => up && o === 'ride' ? '🎒 Cõng' : up && o === 'fly' ? '🪽 Cõng bay cao' : RIDE_VI[o];
  pop.innerHTML = opts.map(o => `<button data-m="${o}">${lab(o)}</button>`).join('');
  pop.querySelectorAll('button').forEach(btn => btn.onclick = () => { pop.classList.remove('show'); Mount.start(btn.dataset.m); updateRideBtn(); });
  pop.classList.add('show');
}
/** Đã xong bài hôm nay chưa = đã đánh HẾT trận của đúng bài hôm nay trong ngày (thắng hay thua đều được) */
// ───────────────────────── ⚡ SỨC POKÉMON (02/12) ─────────────────────────
let staT = 0;
function staminaHud() {
  const f = S.leadData && !S.leadData._borrowed ? Stamina.frac(S.leadData) : 1;
  const bar = document.querySelector('#lead-sta i'); if (!bar) return;
  bar.style.width = Math.round(f * 100) + '%';
  bar.style.background = f > 0.5 ? '#3ddc84' : f > 0.2 ? '#ffc83d' : '#ff5a4a';
  $('lead-av')?.classList.toggle('tired', !!S.leadRest);
  if (S.leadData && !S.leadData._borrowed) $('lead-sub').textContent = S.leadRest ? `${Stamina.label(S.leadData)} · đang nghỉ trong bóng` : `Lv ${S.leadData.lv || 1} · ${natureTag(S.leadData).split(' ')[0]} · ${Stamina.label(S.leadData)}`;   // 03/12: + biểu tượng tính cách
}
function staminaTick(dt) {
  if (!S.leadData || S.leadData._borrowed || House.active) return;
  if (!S.leadRest && !S.battle && !S.swapping && window.__t3dReady) {
    if (Stamina.drain(S.leadData, dt)) onLeadTired();
  }
  staT -= dt; if (staT > 0) return; staT = 1;
  // đang nghỉ mà đã hồi được ≥ 3 phút → tự ra lại
  if (S.leadRest && Stamina.get(S.leadData) >= 180 && !S.battle) leadBack(`💪 ${S.leadData.name || 'Pokémon'} đã khoẻ lại và ra đi cùng bạn!`);
  staminaHud();
}
function onLeadTired() {
  const name = S.leadData.name || 'Pokémon';
  if (Mount.on) Mount.stop(true);
  S.leadRest = true;
  Stamina.setActive(null);                       // con này bắt đầu nghỉ (hồi sức trong bóng)
  const at = S.lead ? S.lead.group.position.clone() : S.T.pos.clone();
  glow(at.setY(at.y + 0.6), new THREE.Color('#ff6b6b'), 1.2, 0.4);
  speakEn(`${name} is tired!`);
  const other = Stamina.bestOther(S.team, S.leadData);
  if (other) {
    showAsk({ badge: '⚡ MỆT RỒI', badgeBg: '#ff7a59', badgeFg: '#fff', title: `${name} mệt rồi!`, sub: `${name} về bóng nghỉ (khoảng 15 phút là khoẻ). Đổi sang ${other.name || 'con khác'} đi cùng nhé?`,
      img: IMG(other.id), yes: `Đổi sang ${other.name || 'con khác'}`, no: 'Mở Túi chọn', onYes: () => switchLead(other), onNo: () => Bag.open() });
  } else toast(`😴 ${name} mệt rồi — cả đội đều đang nghỉ, bạn đi bộ một mình nhé. Bắt thêm Pokémon để có bạn đi cùng!`);
  staminaHud();
}
function leadBack(msg) {
  S.leadRest = false;
  Stamina.setActive(S.leadData);
  if (S.lead) { S.L.pos.set(S.T.pos.x - 1.2, 0, S.T.pos.z + 1); if (!S.world.isWalkable(S.L.pos.x, S.L.pos.z)) S.L.pos.copy(S.T.pos); S.L.pos.y = H(S.L.pos.x, S.L.pos.z); S.lead.group.position.copy(S.L.pos); S.lead.group.visible = true; S.L.vel = null; }
  if (msg) toast(msg);
  staminaHud();
}
/** Đổi ngay sang 1 con khác trong đội (không cần mở Túi) */
function switchLead(p, instant) {
  if (!p) return;
  if (p.uid) localStorage.setItem('t3d_lead_uid', p.uid);
  else { localStorage.removeItem('t3d_lead_uid'); const i = (S.team || []).indexOf(p); if (i >= 0) localStorage.setItem('t3d_lead', String(i)); }
  const wasRest = S.leadRest;
  S.leadRest = false;
  if (instant || wasRest) { const sw = S.swapping; S.swapping = true; setupLead(); S.swapping = sw; }
  else setupLead();
  if (S.lead) S.lead.group.visible = true;
}
window.__t3dSta = { ensure: () => ensureFreshLead(), Stamina };          // để chạy thử
/** Trước mỗi trận: con đi cùng hết sức → tự đổi sang con khoẻ nhất trong đội. Cả đội mệt → cho con mệt đánh */
function ensureFreshLead() {
  if (!S.leadData || S.leadData._borrowed) return;
  if (!Stamina.tired(S.leadData) && !S.leadRest) { Stamina.battle(S.leadData); return; }
  const other = Stamina.bestOther(S.team, S.leadData);
  if (other) {
    toast(`⚡ ${S.leadData.name || 'Pokémon'} mệt rồi → ${other.name || 'Pokémon'} ra đánh thay!`);
    switchLead(other, true);
    Stamina.battle(S.leadData);
  } else {
    toast('😴 Cả đội đều mệt — Pokémon mệt vẫn cố ra đánh!');
    if (S.lead) { S.lead.group.visible = true; S.lead.group.position.copy(S.L.pos); }
  }
}

function lessonDoneToday() {
  if (!S.todayId) return false;
  return localStorage.getItem('t3d_lesson_done') === dayKey() + '|' + S.todayId;
}
const isTodayLesson = w => w && w.kind === 'lesson' && !w.isBoss && w.node && w.node.id === S.todayId;
/** Chặn mọi hoạt động khi chưa xong bài hôm nay. Trả true = đã chặn (và hiện nhắc). */
function gate(what) {
  if (lessonDoneToday()) return false;
  askLessonFirst(what);
  return true;
}
window.__t3dGate = what => gate(what);
window.__t3dLocked = () => !lessonDoneToday();
/** Popup: chưa xong bài hôm nay → dẫn tới bài */
function askLessonFirst(what) {
  const l = S.lessons.find(o => o.node.id === S.todayId);
  showAsk({ badge: 'CHƯA XONG BÀI HÔM NAY', badgeBg: '#ffcb05', title: '📚 Làm bài hôm nay trước nhé!',
    sub: `Đánh hết bài ${l ? l.node.code + ' · ' + l.node.name : 'hôm nay'} (thắng hay thua đều được) rồi mới ${what || 'làm các việc khác'} nhé.`,
    img: l ? IMG(l.node.pokeId) : '', yes: 'Đến bài hôm nay', no: 'Để sau',
    onYes: () => { if (l) { S.backSpot = { x: S.T.pos.x, z: S.T.pos.z, what: what || '' }; teleportToLesson(l); } }, onNo: () => {} });
}
/** Xong bài hôm nay mà trước đó bị gọi về từ chỗ khác → hỏi có quay lại chỗ cũ không */
function askGoBack() {
  const B = S.backSpot; S.backSpot = null;
  if (!B || !lessonDoneToday()) return;
  setTimeout(() => showAsk({ badge: 'ĐÃ XONG BÀI HÔM NAY', badgeBg: '#2fd07a', title: '🎉 Quay lại chỗ cũ không?',
    sub: `Bạn đã xong bài hôm nay! Quay lại chỗ lúc nãy${B.what ? ` để ${B.what}` : ''} nhé?`,
    yes: 'Quay lại', no: 'Ở đây', onYes: () => teleportXZ(B.x, B.z), onNo: () => {} }), 1200);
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
    .map(w => ({ w, d: Math.hypot(w.pos.x - T.x, w.pos.z - T.z) })).filter(o => o.d < Perks.scanRange(Mount.mode))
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
    <button class="region-chip" data-z="home">🏠 Về nhà<small>Vườn rau, ao cá, Pokémon</small></button>
    <button class="region-chip" data-z="plaza">🏛️ Quảng trường<small>Nhà thi đấu, cửa hàng…</small></button>
    ${ZONES.map(z => `<button class="region-chip ${here === z ? 'on' : ''}" data-z="${z.cls}">${z.icon} ${z.name}<small>Lớp ${z.cls}</small></button>`).join('')}
    <button class="region-chip stay" data-z="">Ở lại</button>`;
  box.classList.add('show');
  box.querySelectorAll('.region-chip').forEach(b => b.onclick = () => {
    box.classList.remove('show'); S.ask = null; S.portalCD = 4;
    if (b.dataset.z === 'home') Home.enter();
    else if (b.dataset.z) travelTo(b.dataset.z);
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
  if (Home.active) Home.exit();
  if (Gym.isOpen || Gym.active) Gym.close();
  if (Rank.isOpen) Rank.close();
  resetActs();
  if (S.battle || !S.world) return;
  hideAsk(); toggleLessons(false); Drawer.toggle(false);
  $('ol-card')?.classList.remove('show');
  S.T.target = null;
  S.mapYaw = Core.CAM.yawGoal;
  const cls = S.world.zoneAt(S.T.pos.x, S.T.pos.z).cls || S.todayCls;
  { const pool = lessonPoolFor(cls); setMission(pool.length ? pool[Math.floor(Math.random() * pool.length)] : randomLessonNode(S.data[cls].nodes), S.data[cls]); }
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
/** "Lớp thật" của học sinh = lớp có bài cao nhất đã qua (không theo lớp đăng ký) */
function realClass() {
  let m = 0;
  for (const id of getPassed()) { const c = parseInt(String(id).split('-')[0], 10); if (c > m) m = c; }
  return Math.max(m, parseInt(S.todayCls, 10) || 0) || parseInt(trainerClass(), 10) || 2;
}
/** Bài để hỏi khi đánh hoang dã / NPC ở bản đồ lớp `cls` (chốt 01/12):
 *  thấp hơn / bằng / cao hơn 1 lớp → cả lớp đó · cao hơn từ 2 lớp → 10 bài đầu của lớp đó */
function lessonPoolFor(cls) {
  const all = (S.data[cls]?.nodes || []).filter(n => n.type === 'island' && n.words.length >= 4);
  return parseInt(cls, 10) >= realClass() + 2 ? all.slice(0, 10) : all;
}
function missionFor(w) {
  const cls = w.cls || S.todayCls;
  const data = S.data[cls];
  if (w.kind === 'lesson') return { node: w.node, data, cls };
  const pool = lessonPoolFor(cls);
  return { node: pool.length ? pool[Math.floor(Math.random() * pool.length)] : randomLessonNode(data.nodes), data, cls };
}
async function startQuickFight(w) {
  resetActs();
  ensureFreshLead();
  S.T.target = null;
  const M = missionFor(w); setMission(M.node, M.data);
  w.target = null; w.chasing = false; hideAlert(w); w.p.body.position.set(0, 0, 0);
  const q = new QuickFight({ wild: w, lead: S.lead, leadData: S.leadData, trainer: { obj: S.trainer, pos: S.T.pos }, world: S.world, aggressive: !!w.aggro, fx: o => Online.fx(o) });
  Mount.suspend();
  S.battle = q;
  Online.setBusy(true);
  Online.fx({ k: 'start', wid: w.p.id, x: w.pos.x, z: w.pos.z, stars: w.stars || 1, kind: w.story ? 'story' : 'quick' });   // 04/12: trận cốt truyện chỉ hiện trên máy mình
  const res = await q.run();
  S.battle = null; Mount.resume();
  Online.setBusy(false);
  Online.fx({ k: 'end', res: res.caught ? 'caught' : res.fled ? 'fled' : res.won ? 'win' : 'flee' });
  w.cooldown = 6; w.forcedFight = false;
  S.calm = CALM_AFTER;
  S.L.pos.copy(S.lead.group.position);
  if (res.won) Quests.win();
  if (res.caught && w.unique) { w.uniqueCaught = true; Shared.take(w.unique); }
  if (res.won || res.caught || res.fled) defeatMini(w);
  return res;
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

// ───── Luật 4 phút (chốt 30/11): sau khi xong bài hôm nay, cứ 4 phút chơi trên bản đồ mà chưa đánh trận nào
//       thì 1 Pokémon hoang dã tự lao tới → vào trận ngay, không từ chối, không bỏ chạy. Đánh xong là tính lại từ 0.
//       Mọi trận đều tính (bài, Trùm, hoang dã, đánh nhanh, Hoả Tiễn, Hội quán, đấu bạn, Nhà thi đấu).
//       Trong Ngôi nhà Từ vựng đồng hồ tạm dừng.
const FORCE = { sec: 240, warn: 30 };
function loadFightT() {
  try { const o = JSON.parse(localStorage.getItem('t3d_fight_t') || 'null'); return o && o.day === dayKey() ? o.t : 0; } catch (e) { return 0; }
}
function saveFightT() { localStorage.setItem('t3d_fight_t', JSON.stringify({ day: dayKey(), t: Math.round(S.fightT || 0) })); }
function forceTick(dt) {
  if (S.fightT == null) S.fightT = loadFightT();
  if (S.battle || Gym.active) { if (S.fightT) { S.fightT = 0; saveFightT(); } S.forceWarned = false; return; }
  if (House.active || !lessonDoneToday() || !window.__t3dReady) return;
  if (S.forced) { forcedStep(dt); return; }
  S.fightT += Math.min(dt, 0.25);
  if ((S._ftSave = (S._ftSave || 0) + dt) > 5) { S._ftSave = 0; saveFightT(); }
  if (!S.forceWarned && S.fightT >= FORCE.sec - FORCE.warn) {
    S.forceWarned = true;
    toast('⏰ Lâu rồi chưa đánh trận nào — đánh 1 trận đi, không thì 30 giây nữa Pokémon hoang dã sẽ tự lao tới!');
  }
  if (S.fightT >= FORCE.sec && !S.swapping) startForced();
}
function startForced() {
  const P = S.T.pos, onWater = Mount.mode === 'surf';
  const cand = S.minis.filter(m => m.p && m.p.ready && !m.hidden && !m.capped && !!m.water === onWater)
    .map(m => [m, Math.hypot(m.pos.x - P.x, m.pos.z - P.z)]).filter(([, d]) => d < 90).sort((a, b) => a[1] - b[1]);
  if (!cand.length) { if (!S._forceSpawn || S._forceSpawn < Core.time) { S._forceSpawn = Core.time + 3; spawnMini(null, true); } return; }
  const w = cand[0][0];
  hideAsk(); Drawer.toggle(false); toggleLessons(false); resetActs();
  // xuất hiện cách ~9 m rồi lao tới
  for (let i = 0; i < 16; i++) {
    const a = Math.random() * Math.PI * 2, x = P.x + Math.cos(a) * 9, z = P.z + Math.sin(a) * 9;
    if (onWater || S.world.isWalkable(x, z) || i === 15) { w.pos.x = x; w.pos.z = z; break; }
  }
  w.forced = true; w.forcedFight = true; w.chasing = true; w.target = null; w.chaseT = 0;
  showAlert(w);
  S.forced = w;
  toast('⚔️ Một Pokémon hoang dã lao tới — chiến đấu thôi!');
}
function forcedStep(dt) {
  const w = S.forced;
  if (!w || !w.p || w.capped || w.hidden) { S.forced = null; if (w) { w.forced = false; w.chasing = false; } return; }
  if (S.ask && S.ask.target !== w) hideAsk();
  const P = S.T.pos, d = Math.hypot(w.pos.x - P.x, w.pos.z - P.z);
  if (d < 1.4 || (w.chaseT += dt) > 10) {
    S.forced = null; w.forced = false; w.chasing = false; hideAlert(w); S.T.target = null;
    engage(w);
    return;
  }
  const step = Math.min(d, CHASE_SPEED * 1.4 * dt);
  const vx = (P.x - w.pos.x) / d * step, vz = (P.z - w.pos.z) / d * step;
  w.pos.x += vx; w.pos.z += vz;
  w.pos.y = Math.max(H(w.pos.x, w.pos.z), WATER_Y);
  w.p.group.position.copy(w.pos);
  w.p.body.position.y = Math.abs(Math.sin(Core.time * 14)) * 0.25;
  w.p.faceByVelocity(vx, vz);
}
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
  ensureFreshLead();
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
    noFlee: (isTodayLesson(w) && !lessonDoneToday()) || !!w.forcedFight,   // bài hôm nay (lần đầu trong ngày) / trận bắt buộc 4 phút: đánh đến hết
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
  w.cooldown = 6; w.chasing = false; w.forcedFight = false; hideAlert(w);
  S.calm = CALM_AFTER;
  [...S.wilds, ...S.minis].forEach(o => { if (o.p) o.p.group.visible = !o.hidden; });
  const away = V().subVectors(S.T.pos, w.pos).setY(0).normalize();
  const back = V().copy(w.pos).addScaledVector(away, 5);
  if (S.world.isWalkable(back.x, back.z)) S.T.pos.copy(back);
  S.L.pos.copy(S.lead.group.position);
  Core.CAM.yawGoal = S.mapYaw ?? Math.PI / 4;
  applyViewMode(S.view);
  if (isMini && res.caught && w.unique) { w.uniqueCaught = true; Shared.take(w.unique); toast(`🏆 Bạn là người đầu tiên thu phục ${w.name || 'Pokémon'} hôm nay!`); }
  if (isMini && (res.won || res.caught || res.fled)) defeatMini(w);
  refreshStatuses();
  if (res.won && !isMini && w.p) glow(w.p.worldTop(V()), new THREE.Color('#2fd07a'), 2.5, 0.8, { grow: 1.8 });
  if (res.won && !w.isBoss) Quests.win();          // 📋 nhiệm vụ: thắng trận hoang dã
  if (isTodayLesson(w) && lessonDoneToday()) askGoBack();
}

/** Trận 2v2 với NPC (3d-duo.js) — Đội Hoả Tiễn / Hội quán. Trả về { won, ... } */
async function startDuo(npc, opts = {}) {
  if (S.battle || !S.world) return null;
  resetActs(); hideAsk(); Drawer.toggle(false);
  ensureFreshLead();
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
    noFlee: !!opts.noFlee,
    needHits: opts.hits || 5,
    crew: [npc.ch, npc.ch2, npc.cat].filter(Boolean),          // người của đội NPC (+ Meowth) đứng sau Pokémon của họ, làm trò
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
  if (gate('thách đấu Hội quán')) return;
  speakEn(g.hello[0]);
  showAsk({ badge: `HỘI QUÁN · ${GUILD_ZONES[g.cls].place.toUpperCase()}`, badgeBg: g.color, badgeFg: '#ffffff', img: IMG(g.ids[0]),
    title: `${g.title} ${g.name}: "${g.hello[0]}"`,
    sub: `${g.hello[1]} — Đấu 2 đấu 2. ${have ? `✅ Bạn đã có huân chương này · thắng +${GUILD_REMATCH.dv} DV` : `Thắng nhận 🏅 ${g.medal} + ${GUILD_REWARD.dv} DV`}`,
    yes: 'Thách đấu!', no: 'Để sau', onYes: () => runGuild(n), onNo: () => {} });
}
async function runGuild(n) {
  const g = n.g, have = myMedals().has(g.id);
  if (n.beacon) n.beacon.visible = false;              // trong trận: tắt cột sáng
  // vào ĐÚNG hội quán: người chơi + chủ hội quán đứng 2 đầu sân đấu
  n.busy = true;
  const A = Guild.arenaSpots(n);
  await teleportXZ(A.me.x, A.me.z);
  n.pos.set(A.npc.x, H(A.npc.x, A.npc.z), A.npc.z); n.ch.group.position.copy(n.pos);
  n.ch.group.rotation.y = Math.atan2(A.me.x - A.npc.x, A.me.z - A.npc.z);
  S.trainer.rotation.y = Math.atan2(A.npc.x - A.me.x, A.npc.z - A.me.z);
  toast(`🏅 Vào Hội quán ${g.title} ${g.name}!`);
  const res = await startDuo({ cls: g.cls, pos: n.pos, ids: g.ids, ch: n.ch, T: { name: g.name, team: g.title } }, {
    npc: { name: `${g.title} ${g.name}`, title: `🏅 Hội quán ${GUILD_ZONES[g.cls].place}`, color: g.color, bannerTitle: 'THÁCH ĐẤU HỘI QUÁN!',
      winLine: have ? 'Bạn đã có huân chương của người này rồi.' : `Nhận được 🏅 ${g.medal}!` },
    reward: have ? GUILD_REMATCH : GUILD_REWARD,
    hits: GUILD_HITS,
  });
  if (n.beacon) n.beacon.visible = true;
  n.busy = false; n.state = 'back';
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
  if (WTree.active) {                              // đang hái quả Cây Thế Giới: chạm để chọn quả
    const r0 = Core.canvas.getBoundingClientRect();
    WTree.tap(new THREE.Vector2(((e.clientX - r0.left) / r0.width) * 2 - 1, -((e.clientY - r0.top) / r0.height) * 2 + 1)); return;
  }
  if (S.battle || !S.world) return;
  if (S.ask) { const tgt = S.ask.target; if (S.ask.gate) { $('region-pop').classList.remove('show'); S.portalCD = 3; } hideAsk(); if (tgt) tgt.cooldown = 3; }
  const r = Core.canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, Core.camera);
  const other = Online.pick(ray);
  if (other) { Online.showCard(other); return; }
  const np = Npc.pick(ray);
  const vis = np ? [] : [...S.wilds, ...S.minis].filter(w => w.p && w.p.sprite.visible && w.p.group.visible);
  const hits = np ? [] : ray.intersectObjects(vis.map(w => w.p.sprite), false);
  let pt;
  Npc.pending = null;
  if (np) {                                         // chạm cư dân → đi tới nói chuyện
    if (Math.hypot(np.char.group.position.x - S.T.pos.x, np.char.group.position.z - S.T.pos.z) < 2.9) { S.T.target = null; Npc.talk(np); return; }
    pt = Npc.approach(np, S.T.pos); Npc.want(np);
  }
  else if (hits.length) { const w = vis.find(o => o.p.sprite === hits[0].object); pt = w.pos.clone().setY(0); w.cooldown = 0; }
  else pt = pickGround(ray.ray);
  if (!pt) return;
  if (S.lookOpen || S.swapping || Gym.isOpen || Rank.isOpen) return;
  const far = Math.hypot(pt.x - S.T.pos.x, pt.z - S.T.pos.z) > 9;
  if (!S.swim || H(S.T.pos.x, S.T.pos.z) > WATER_Y - 0.15) {
    if ((!S.T.target || S.T.run !== far) && !Mount.on) Actions.gait(far ? 'run' : 'walk');
    S.T.run = far; S.T.speed = far ? 5.4 : 3.3;
  }
  if (S.char && S.char.act && !ACT_DUR[S.char.act]) stopAct();
  Actions.close();
  const gpt = hits.length ? pt : goTo(pt);
  if (hits.length) goTo(pt);
  if (np) Npc.want(np);
  S.marker.position.set(gpt.x, H(gpt.x, gpt.z) + 0.06, gpt.z);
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
  // 02/12: nút 📖 Từ vựng — chạm là vào thẳng Ngôi nhà Từ vựng (ra ngoài là về đúng chỗ đang đứng)
  $('btn-vocab').onclick = () => { if (S.battle || !S.world || House.active) return; if (!gate('làm nhiệm vụ từ vựng')) House.enter(); };
  // 02/12 tối: 📋 NHIỆM VỤ HÔM NAY (3d-quests.js) + nút ⋯ gom các nút ít dùng
  Quests.init({
    lessonDone: () => lessonDoneToday(), vocabDone: () => House.doneToday(), treeDone: () => Object.keys(WTree.state().done || {}).length > 0,
    goLesson: () => $('btn-today').click(),
    goVocab: () => { if (S.battle || !S.world || House.active) return; if (!gate('làm nhiệm vụ từ vựng')) House.enter(); },
    goTree: () => {
      if (S.battle || !S.world) return;
      const T = S.T.pos; let best = null;
      for (const t of WTree.list) { if (WTree.doneToday(t.cls)) continue; const d = Math.hypot(nearX(t.x, T.x) - T.x, nearX(t.z, T.z) - T.z); if (!best || d < best.d) best = { t, d }; }
      if (!best) { toast('🌳 Hôm nay bạn đã hái hết các Cây Thế Giới rồi!'); return; }
      const t = best.t, x = nearX(t.x, T.x), z = nearX(t.z, T.z), a = Math.atan2(T.x - x, T.z - z);
      goTo(V(x + Math.sin(a) * 7.5, 0, z + Math.cos(a) * 7.5));
      toast(`🌳 Đang đi tới ${t.name} (${t.zone})…`);
    },
    toast, sfx: () => Sfx.select && Sfx.select(), save: () => { try { window.savePkmProgressToFirebase?.(); } catch (e) { /* */ } },
    storyCard: host => { Egg.card(host); Story.card(host); }, storyDue: () => Story.due() || Story.hasReward() || Egg.pending().length > 0,
  });
  setupStory();
  Egg.init({
    toast, sfx: () => Sfx.select && Sfx.select(),
    hatch: async id => { const r = await giveMain(id); if (r.ok && r.rec && Math.random() < 0.1) { r.rec.mark = randomMark(1); patchInv(r.rec.uid, { mark: r.rec.mark }); } if (r.dup) { const k = 'pkm_global_dv'; localStorage.setItem(k, String((parseInt(localStorage.getItem(k), 10) || 0) + r.dv)); try { window.savePkmProgressToFirebase?.(); } catch (e) { /* */ } } return r; },
  });
  setupMoreTray();
  const vocabBtn = () => {
    const b = $('btn-vocab'), t = $('btn-today'); if (!b) return;
    b.classList.toggle('due', !House.doneToday());
    if (t && t.offsetWidth) document.documentElement.style.setProperty('--todayW', t.offsetWidth + 'px');
    const qb = $('btn-quest'); if (qb && qb.offsetWidth) document.documentElement.style.setProperty('--qW', qb.offsetWidth + 'px');
  };
  vocabBtn(); setInterval(vocabBtn, 1500);
  $('btn-today').onclick = () => { if (!S.battle && S.world) { const l = S.lessons.find(o => o.node.id === S.todayId); if (l) teleportToLesson(l); } };
  $('btn-lead').onclick = () => { if (!S.battle) Bag.open(); };
  $('btn-dex').onclick = () => scanNearest();
  $('btn-ride').onclick = () => toggleRideMenu();
  setInterval(updateRideBtn, 700);
  document.addEventListener('t3d:openbag', e => { if (!S.battle) Bag.open(e.detail?.uid); });
  setInterval(checkEvo, 4000); setTimeout(checkEvo, 2500);
  // HỘP ĐEN (02/12): mỗi 5 giây ghi số đo máy → nếu game tắt đột ngột, lần sau biết lúc đó máy ra sao
  let bbFrames = 0, bbT0 = performance.now();
  const bbCount = () => { bbFrames++; requestAnimationFrame(bbCount); }; requestAnimationFrame(bbCount);
  setInterval(() => {
    try {
      const now = performance.now(), fps = bbFrames * 1000 / Math.max(1, now - bbT0); bbFrames = 0; bbT0 = now;
      const i = Core.renderer.info, T = S.T.pos, Z = S.world && S.world.zoneAt(T.x, T.z), A = Areas.list.length ? Areas.at(T.x, T.z) : null;
      window.__bbStat = {
        fps: Math.round(fps), heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null,
        geo: i.memory.geometries, tex: i.memory.textures, calls: i.render.calls, tris: Math.round(i.render.triangles / 1000),
        gfx: Perf.tier, where: A ? A.name : Z ? Z.name : '', battle: !!S.battle, mount: Mount.mode || '', lead: S.leadData ? S.leadData.id : 0,
        wild: S.wilds.length, mins: Math.round((Date.now() - (window.__bbStart || Date.now())) / 60000),
      };
    } catch (e) { /* đo lỗi thì thôi */ }
  }, 5000);
  window.__bbStart = Date.now();
  Core.canvas.addEventListener('webglcontextlost', () => window.__bb && __bb.log('gpu', 'MẤT ĐỒ HOẠ (WebGL) — máy hết bộ nhớ đồ hoạ, màn hình sẽ đen / đứng'));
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
// ───────────────────────── Cốt truyện (3d-story.js) ─────────────────────────
let STORY_LESSONS = null;
/** danh sách bài theo thứ tự cho cốt truyện: từ bài 3011 (3-1-1), lớp 3 → 4 → 5 → 6, hết thì vòng lại */
function storyLessons() {
  if (STORY_LESSONS) return STORY_LESSONS;
  const out = [];
  for (const cls of ['3', '4', '5', '6']) {
    const nodes = (S.data[cls]?.nodes || []).filter(n => n.type === 'island' && !(cls === '3' && normalizeId(n.id.split(' ')[0]) < 3011));
    nodes.sort((a, b) => normalizeId(a.id.split(' ')[0]) - normalizeId(b.id.split(' ')[0]));
    out.push(...nodes);
  }
  return (STORY_LESSONS = out.length ? out : null);
}
/** sửa vài trường của 1 con trong túi */
function patchInv(uid, o) { let inv = []; try { inv = JSON.parse(localStorage.getItem('pkm_inventory')) || []; } catch (e) { /* */ } const r = inv.find(x => x.uid === uid); if (!r) return; Object.assign(r, o); localStorage.setItem('pkm_inventory', JSON.stringify(inv)); try { window.savePkmProgressToFirebase?.(); } catch (e) { /* */ } }
/** 03/12: cho 1 Pokémon vào túi chính miễn phí (quà, trứng) → { ok, rec } | { full } | { dup, dv } | { ok:false, reason } */
async function giveMain(id) {
  let chk;
  try { chk = await catchCheck(id); } catch (e) { return { ok: false, reason: 'Lỗi mạng — thử lại sau.' }; }
  if (chk.ok || (chk.spec && !chk.dup && !/Túi đã đầy/.test(chk.reason || '') && /DV/.test(chk.reason || ''))) {
    try { return { ok: true, rec: await addCaught(id, chk) }; } catch (e) { return { ok: false, reason: 'Lỗi mạng — thử lại sau.' }; }
  }
  if (/Túi đã đầy/.test(chk.reason || '')) return { full: true };
  if (chk.dup) return { dup: true, dv: catchCost(chk.stars) };
  return { ok: false, reason: chk.reason };
}
function setupStory() {
  Story.init({
    toast, sfx: () => Sfx.select && Sfx.select(), save: () => { try { window.savePkmProgressToFirebase?.(); } catch (e) { /* */ } },
    busy: () => !!S.battle || !S.world,
    lessonByNo: no => { const L = storyLessons(); if (!L) return null; const n = L[(no - 1) % L.length]; return { id: n.id, title: n.title || n.id }; },
    lessonDoneToday: id => localStorage.getItem('t3d_lesson_done') === dayKey() + '|' + id,
    goLesson: id => { const l = S.lessons.find(x => x.node.id === id); if (l) teleportToLesson(l); else toast('Không tìm thấy bài này trên bản đồ.'); },
    goVocab: () => { if (S.battle || !S.world || House.active) return; if (!gate('làm nhiệm vụ từ vựng')) House.enter(); },
    goTree: () => $('btn-quest') && Quests.list().find(q => q.id === 'tree')?.go?.(),
    /** đấu nhanh ngay tại chỗ với 1 Pokémon của bước cốt truyện */
    fight: async (id) => {
      if (S.battle || !S.world) return null;
      let home = null;
      for (let k = 0; k < 12 && !home; k++) {
        const a = Math.random() * Math.PI * 2, x = S.T.pos.x + Math.cos(a) * 4.5, z = S.T.pos.z + Math.sin(a) * 4.5;
        if (S.world.isWalkable(x, z)) home = V(x, 0, z);
      }
      if (!home) return null;
      const m = spawnMini(null, false, { home, id, rarity: 'c', cls: S.todayCls });
      if (!m) return null;
      m.aggro = false; m.story = true;
      await new Promise(r => setTimeout(r, 500));
      let res = null;
      try { res = await startQuickFight(m); } catch (e) { console.error(e); }
      const i = S.minis.indexOf(m); if (i >= 0) { S.minis.splice(i, 1); dropMini(m); }
      return res || { won: false };
    },
    addMain: async id => {
      const r = await giveMain(id);
      if (r.ok) return r;
      return { ok: false, reason: r.full ? 'Túi đầy rồi — thả bớt 1 con rồi nhận nhé.' : r.dup ? 'Bạn đã có Pokémon cùng dòng tiến hoá — chọn con khác nhé.' : (r.reason || 'Lỗi mạng — thử lại sau.') };
    },
  });
}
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
const BIG_R = [45, 80, 130];       // bản đồ lớn: 3 mức phóng (bán kính, mét)
const BM = { lv: 1, ox: 0, oz: 0 };   // mức phóng + độ kéo lệch khỏi chỗ mình
/** Ảnh nền địa hình: bản nét (480 px) khi dựng xong, trước đó dùng bản 240 px */
function overviewImg() {
  if (!S.overviewHi && S.overviewDone && !S._ovHiStarted) { S._ovHiStarted = true; const cv = buildOverview(S.world.layout, 480, () => { S.overviewHi = cv; }); }
  return S.overviewHi || S.overview;
}
/** Vẽ vùng quanh (cx, cz), bán kính R mét, lên canvas SZ×SZ. big = bản đồ lớn (chấm to + chữ) */
function drawArea(g, SZ, R, cx, cz, big) {
  const k = SZ / (R * 2), px = S.T.pos.x, pz = S.T.pos.z;
  g.fillStyle = '#0b1a2e'; g.fillRect(0, 0, SZ, SZ);
  const ov = overviewImg();
  if (ov) {
    // cắt ảnh toàn cảnh quanh tâm (thế giới nối vòng → vẽ 9 bản để không hở ở chỗ nối)
    const ok = ov.width / WORLD, ccx = (wrap(cx) + WORLD / 2) * ok, ccz = (wrap(cz) + WORLD / 2) * ok, r = R * ok;
    g.imageSmoothingEnabled = true;
    for (const ox of [-ov.width, 0, ov.width]) for (const oz of [-ov.height, 0, ov.height]) g.drawImage(ov, ccx - r - ox, ccz - r - oz, r * 2, r * 2, 0, 0, SZ, SZ);
  }
  const M = (x, z) => [(wrap(x - cx) + R) * k, (wrap(z - cz) + R) * k];
  const inside = (x, y, m = 4) => x > -m && y > -m && x < SZ + m && y < SZ + m;
  const u = big ? SZ / 360 : 1;                         // hệ số cỡ chấm
  const label = (txt, x, y, col, size) => {
    g.font = `900 ${size}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = size * 0.3; g.strokeStyle = 'rgba(11,26,46,.9)'; g.strokeText(txt, x, y); g.fillStyle = col; g.fillText(txt, x, y);
  };
  const icon = (txt, x, y, bg, r) => {
    g.fillStyle = bg; g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.5, r * 0.18);
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke();
    g.font = `${Math.round(r * 1.25)}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(txt, x, y + r * 0.08);
  };
  // tên khu (bản đồ lớn)
  if (big) {
    ZONES.forEach(Z => { const [x, y] = M(Z.x, Z.z); if (inside(x, y, 40)) label(`${Z.icon} ${Z.name}`, x, y - 30 * u, '#ffffff', 15 * u); });
    { const [x, y] = M(0, 0); if (inside(x, y, 40)) label('🏛 Quảng trường', x, y, '#ffe9b0', 14 * u); }
  }
  // vùng đặc thù theo hệ
  for (const A of Areas.markers()) {
    const [x, y] = M(A.x, A.z), r = A.R * k;
    if (!inside(x, y, r + 10)) continue;
    g.fillStyle = A.color + '44'; g.strokeStyle = A.color; g.lineWidth = 2 * u; g.setLineDash([5 * u, 4 * u]);
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); g.setLineDash([]);
    if (big) { label(`${A.icon} ${A.name}`, x, y - 6 * u, '#ffffff', 12 * u); label(A.types, x, y + 9 * u, '#ffe9b0', 9.5 * u); }
    else icon(A.icon, x, y, A.color, 6.5);
  }
  // bài
  for (const l of S.lessons) {
    const [x, y] = M(l.spot.x, l.spot.z);
    if (!inside(x, y)) continue;
    const today = l.node.id === S.todayId;
    g.fillStyle = today ? '#ffcb05' : l.status === 'done' ? '#2fd07a' : '#ffffff';
    g.beginPath(); g.arc(x, y, (l.isBoss || today ? 4.5 : 2.6) * u, 0, 7); g.fill();
    if (l.isBoss) { g.strokeStyle = '#ff6b5a'; g.lineWidth = 2 * u; g.stroke(); }
    if (big && today) label('★ Bài hôm nay', x, y - 13 * u, '#ffcb05', 12 * u);
    else if (big && R <= BIG_R[0] + 1) label(l.isBoss ? 'Trùm' : `Bài ${l.node.code}`, x, y - 9 * u, '#e8eef8', 9 * u);
  }
  for (const m of S.minis) { if (m.hidden) continue; const [x, y] = M(m.pos.x, m.pos.z); if (!inside(x, y)) continue; g.fillStyle = m.aggro ? '#ff4a3a' : (RARITY[m.rarity] || RARITY.c).color; g.beginPath(); g.arc(x, y, (m.rarity === 'c' ? 2 : 3) * (big ? u * 0.8 : 1), 0, 7); g.fill(); }
  for (const gt of S.world.gates) { const [x, y] = M(gt.x, gt.z); if (!inside(x, y)) continue; g.fillStyle = '#7fdcff'; g.beginPath(); g.arc(x, y, 5 * u, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5 * u; g.stroke(); }
  // Hội quán + Đội Hoả Tiễn: biểu tượng nổi bật
  for (const gm of Guild.markers()) { const [x, y] = M(gm.x, gm.z); if (inside(x, y)) icon(gm.have ? '✅' : '🏅', x, y, gm.have ? '#3f7d4c' : '#e0a100', (gm.have ? 6 : 8) * (big ? u * 1.1 : 1)); }
  { // lợi thế theo cỡ: chỗ lấp lánh ✨ (tìm đồ) + Pokémon hiếm (trinh sát)
    const pk = Perks.markers(Mount.mode), ph = (performance.now() / 700) % 1;
    for (const o of pk.dig) { const [x, y] = M(o.x, o.z); if (inside(x, y)) icon('✨', x, y, '#8a6a00', 6.5 * (big ? u : 1)); }
    for (const o of pk.rare) { const [x, y] = M(o.x, o.z); if (!inside(x, y)) continue; g.strokeStyle = `rgba(255,214,64,${1 - ph})`; g.lineWidth = 2.5 * u; g.beginPath(); g.arc(x, y, (5 + ph * 10) * u, 0, 7); g.stroke(); }
  }
  for (const wt of WTree.list) { const [x, y] = M(wt.x, wt.z); if (inside(x, y)) icon(WTree.doneToday(wt.cls) ? '🌲' : '🌳', x, y, '#2f8f47', 9 * (big ? u * 1.1 : 1)); }
  for (const rm of Rocket.markers()) { const [x, y] = M(rm.x, rm.z); if (inside(x, y)) icon('🚀', x, y, '#c62f25', 8.5 * (big ? u * 1.1 : 1)); }
  for (const r of Online.remotes.values()) { if (Party.isMemberSid(r.sid)) continue; const [x, y] = M(r.pos.x, r.pos.z); if (!inside(x, y)) continue; g.fillStyle = '#4fc3ff'; g.beginPath(); g.arc(x, y, 3.5 * u, 0, 7); g.fill(); }
  Party.drawMini(g, M, SZ);
  // đường đang đi (nét chấm vàng)
  if (S.T.goal && S.T.target) {
    const pts = [S.T.pos, S.T.target, ...(S.T.path || []), S.T.goal];
    g.save(); g.setLineDash([4 * u, 4 * u]); g.strokeStyle = 'rgba(255,214,64,.95)'; g.lineWidth = 2.5 * u;
    g.beginPath(); pts.forEach((p, i) => { const [x, y] = M(p.x, p.z); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); g.restore();
    const [gx, gy] = M(S.T.goal.x, S.T.goal.z);
    g.fillStyle = '#ffd640'; g.beginPath(); g.arc(gx, gy, 4 * u, 0, 7); g.fill();
  }
  // mũi tên chỉ về quảng trường và bài hôm nay (khi ở ngoài khung)
  const arrow = (tx, tz, col, lbl) => {
    const dx = wrap(tx - cx), dz = wrap(tz - cz), d = Math.hypot(dx, dz);
    if (d < R * 0.9) return;
    const a = Math.atan2(dz, dx), Rr = SZ / 2 - 12 * u, x = SZ / 2 + Math.cos(a) * Rr, y = SZ / 2 + Math.sin(a) * Rr;
    g.save(); g.translate(x, y); g.rotate(a); g.scale(u, u);
    g.fillStyle = col; g.strokeStyle = '#0b1a2e'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(10, 0); g.lineTo(-6, -7); g.lineTo(-3, 0); g.lineTo(-6, 7); g.closePath(); g.fill(); g.stroke();
    g.restore();
    label(lbl, x - Math.cos(a) * 16 * u, y - Math.sin(a) * 16 * u, col, 15 * u);
  };
  arrow(0, 0, '#e8dcc4', '🏛');
  const tl = S.lessons.find(l => l.node.id === S.todayId);
  if (tl) arrow(tl.spot.x, tl.spot.z, '#ffcb05', '★');
  // MÌNH: chấm đỏ viền trắng + mũi tên hướng nhìn (bản đồ lớn: to, có vòng nhấp nháy)
  let [mx, my] = M(px, pz);
  const off = !inside(mx, my, -6);
  if (off) arrow(px, pz, '#ff5a4a', 'Bạn');
  else {
    const a = Core.CAM.viewYaw;
    if (big) {
      const ph = (performance.now() / 900) % 1;
      g.strokeStyle = `rgba(255,90,74,${1 - ph})`; g.lineWidth = 3 * u;
      g.beginPath(); g.arc(mx, my, (10 + ph * 18) * u, 0, 7); g.stroke();
      g.save(); g.translate(mx, my); g.rotate(-a); g.scale(u, u);
      g.fillStyle = '#ff3b2f'; g.strokeStyle = '#fff'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(0, -15); g.lineTo(10, 9); g.lineTo(0, 4); g.lineTo(-10, 9); g.closePath(); g.fill(); g.stroke();
      g.restore();
      label('Bạn', mx, my + 22 * u, '#ffffff', 12 * u);
    } else {
      g.fillStyle = '#e5483b'; g.strokeStyle = '#fff'; g.lineWidth = 2;
      g.beginPath(); g.arc(mx, my, 6, 0, 7); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(mx, my); g.lineTo(mx - Math.sin(a) * 22, my - Math.cos(a) * 22); g.stroke();
    }
  }
}
function drawMini() {
  const cv = $('mini'); if (!cv || !S.world) return;
  drawArea(cv.getContext('2d'), cv.width, MINI_R, S.T.pos.x, S.T.pos.z, false);
  if ($('bigmap').classList.contains('show')) drawBig();
}
/** Bản đồ lớn = vùng QUANH MÌNH (phóng to / thu nhỏ / kéo để xem, nút về chỗ mình) */
function drawBig() {
  const cv = $('bigmap-cv'); if (!cv || !S.world) return;
  drawArea(cv.getContext('2d'), cv.width, BIG_R[BM.lv], S.T.pos.x + BM.ox, S.T.pos.z + BM.oz, true);
  const Z = S.world.zoneAt(S.T.pos.x, S.T.pos.z);
  const t = $('bigmap-title'); if (t) t.textContent = `🗺️ Quanh bạn · ${Z ? `${Z.icon || ''} ${Z.name}` : ''}`;
  $('bm-in').disabled = BM.lv === 0; $('bm-out').disabled = BM.lv === BIG_R.length - 1;
}
/** Chạm 1 điểm trên bản đồ lớn → tự đi (chạy) tới đó; chạm trúng Hội quán / Hoả Tiễn / bài / cổng thì tới đúng chỗ đó */
function bigMapTap(e) {
  const cv = $('bigmap-cv'), r = cv.getBoundingClientRect();
  const R = BIG_R[BM.lv], cx = S.T.pos.x + BM.ox, cz = S.T.pos.z + BM.oz;
  const fx = (e.clientX - r.left) / r.width, fz = (e.clientY - r.top) / r.height;
  const wx = cx + (fx * 2 - 1) * R, wz = cz + (fz * 2 - 1) * R;
  const tol = R * 2 * 26 / r.width;                       // ~26 điểm ảnh màn hình
  const P = S.T.pos;
  const cands = [
    ...Guild.markers().map(m => ({ x: m.x, z: m.z, name: `🏅 Hội quán ${m.name || ''}`.trim(), off: 2.2 })),
    ...Rocket.markers().map(m => ({ x: m.x, z: m.z, name: '🚀 Đội Hoả Tiễn', off: 3 })),
    ...WTree.list.map(t => ({ x: t.x, z: t.z, name: `🌳 ${t.name}`, off: 7 })),
    ...S.lessons.map(l => ({ x: l.spot.x, z: l.spot.z, name: l.node.id === S.todayId ? '★ Bài hôm nay' : `Bài ${l.node.code}`, off: 2.5 })),
    ...S.world.gates.map(g => ({ x: g.x, z: g.z, name: '🌀 Cổng điện', off: 0 })),
  ].map(c => ({ ...c, x: nearX(c.x, wx), z: nearX(c.z, wz) }))
    .map(c => ({ ...c, d: Math.hypot(c.x - wx, c.z - wz) })).filter(c => c.d < tol).sort((a, b) => a.d - b.d);
  let tx = wx, tz = wz, name = '';
  if (cands.length) {
    const c = cands[0]; name = c.name;
    const dx = P.x - c.x, dz = P.z - c.z, dd = Math.hypot(dx, dz) || 1;
    tx = c.x + dx / dd * c.off; tz = c.z + dz / dd * c.off;          // dừng trước mặt, không đâm vào người
  }
  $('bigmap').classList.remove('show');
  if (S.battle || S.swapping) return;
  if (S.char && S.char.act && !ACT_DUR[S.char.act]) stopAct();
  Actions.close();
  S.T.run = true; S.T.speed = 5.4; Actions.gait('run');
  const g = goTo(V(tx, 0, tz));
  S.marker.position.set(g.x, H(g.x, g.z) + 0.06, g.z); S.marker.material.opacity = 1;
  toast(name ? `Đang đi tới ${name}…` : 'Đang đi tới chỗ bạn chọn…');
}
function openBigMap() {
  BM.ox = 0; BM.oz = 0;
  $('bigmap').classList.add('show');
  drawBig();
  if (S._bmBound) return;
  S._bmBound = true;
  const cv = $('bigmap-cv');
  $('bm-in').onclick = () => { BM.lv = Math.max(0, BM.lv - 1); drawBig(); };
  $('bm-out').onclick = () => { BM.lv = Math.min(BIG_R.length - 1, BM.lv + 1); drawBig(); };
  $('bm-me').onclick = () => { BM.ox = 0; BM.oz = 0; drawBig(); };
  let drag = null;
  cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, ox: BM.ox, oz: BM.oz, moved: false }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => {
    if (!drag) return;
    if (!drag.moved && Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 8) return;
    drag.moved = true;
    const m = BIG_R[BM.lv] * 2 / cv.getBoundingClientRect().width;      // mét trên 1 điểm ảnh màn hình
    BM.ox = drag.ox - (e.clientX - drag.x) * m; BM.oz = drag.oz - (e.clientY - drag.y) * m;
    const lim = BIG_R[BM.lv] * 1.5; BM.ox = Math.max(-lim, Math.min(lim, BM.ox)); BM.oz = Math.max(-lim, Math.min(lim, BM.oz));
    drawBig();
  });
  const end = () => { drag = null; };
  cv.addEventListener('pointerup', e => { const d = drag; drag = null; if (d && !d.moved) bigMapTap(e); }); cv.addEventListener('pointercancel', end);
  cv.addEventListener('wheel', e => { e.preventDefault(); BM.lv = Math.max(0, Math.min(BIG_R.length - 1, BM.lv + (e.deltaY > 0 ? 1 : -1))); drawBig(); }, { passive: false });
}

function showLoading(msg, isError) {
  $('loading').classList.add('show');
  $('loading-msg').textContent = msg;
  $('loading').classList.toggle('error', !!isError);
}
function hideLoading() {
  window.__t3dReady = true; $('loading').classList.remove('show', 'error');
  if (window.__bbNew && isTester()) setTimeout(() => Tester.showCrash(), 1500);   // nick thử: lần trước bị thoát → hiện lý do
  if (S.bagNews && (S.bagNews.n || S.bagNews.exp || S.bagNews.stones) || S.bagKeep) {
    const msg = [];
    if (S.bagNews && S.bagNews.n) msg.push(`🔄 ${S.bagNews.n} Pokémon trở về dạng đầu Lv.1`);
    if (S.bagNews && S.bagNews.exp) msg.push(`+${S.bagNews.exp} EXP đền bù`);
    if (S.bagNews && S.bagNews.stones) msg.push(`+${S.bagNews.stones} 💎 Đá Tiến Hoá`);
    if (S.bagKeep && S.bagKeep.dv) msg.push(`thả ${S.bagKeep.released.length} con · +${S.bagKeep.dv} DV`);
    S.bagNews = S.bagKeep = null;
    const t = msg.join(' · ');
    setTimeout(() => toast('🎒 Túi theo luật mới: ' + t + '. Mở Túi để nâng cấp lại nhé!'), 2500);
  }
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
  if (House.active || Home.active) {         // trong Ngôi nhà Từ vựng / Nhà của tôi: cảnh ngoài tạm dừng
    House.update(dt); Home.update(dt); updateEmotes(dt);
    Ambient.update(dt, { tier: Perf.tier, zone: 'plaza', night: false, weather: null, water: 0, busy: true });
    return;
  }
  S.calm = Math.max(0, (S.calm || 0) - dt);
  Online.update(dt, S.T.pos, S.trainer ? S.trainer.rotation.y : 0);
  S.world.update(dt, S.T.pos.x, S.T.pos.z);
  S.wilds.forEach(w => updateWild(w, dt));
  S.minis.forEach(m => { updateWild(m, dt); sparkleRare(m, dt); });
  if (S.spin && S.trainer) S.trainer.rotation.y += dt * 0.7;
  Gym.update(dt); Npc.update(dt); StoryMap.update(dt);
  Party.update(dt);
  if (!S.battle) { Rocket.update(dt); Guild.update(dt); }   // Đội Hoả Tiễn + Hội quán
  forceTick(dt);                                             // luật 4 phút phải đánh 1 trận
  Buddy.update(dt);                                          // Pokémon đi cùng trò chuyện
  staminaTick(dt);                                           // ⚡ sức Pokémon đi cùng (3d-stamina.js)
  if (S.world && !S.battle) Areas.update(dt);
  if (S.world) WTree.update(dt);
  Perks.update(dt, Mount.mode, !!S.world && !S.battle && !S.swapping && !House.active && !Gym.active && lessonDoneToday());
  updateTrainer(dt);
  updateEmotes(dt);
  tickGear(dt);
  checkEncounter(dt);
  if (!S.battle && !WTree.active) {
    Core.CAM.focus.set(S.T.pos.x, Mount.on ? S.trainer.position.y - 0.4 : S.T.pos.y, S.T.pos.z);
    // bay cao: camera lùi xa để thấy cả vùng
    const fc = Mount.mode === 'fly';
    if (fc) { Core.CAM.distGoal = Core.CAM.NORMAL * 1.4; S._flyCam = true; } else if (S._flyCam) { Core.CAM.distGoal = Core.CAM.NORMAL; S._flyCam = false; }
  }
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
window.__t3dReloadLead = () => { try { if (S.world) setupLead(); } catch (e) { console.error(e); } };   // 03/12: gói quà tân thủ vừa thêm Pokémon khởi đầu
window.__t3dOnline = Online;
window.__t3dPerf = Perf;
window.__t3dSocial = { Friends, Party, Coop, engage: w => engage(w) };
// bảng thử cho nick thử (Tình lớp 1–6) — 3d-tester.js
Tester.init({
  S, toast, setupLead, teleport: (x, z) => teleportXZ(x, z),
  lessonsOf: async cls => (S.data[cls]?.nodes || []).filter(n => n.type === 'island').map(n => n.id),
  areas: () => Areas.markers(),
  guilds: () => Guild.markers().map(m => ({ x: nearX(m.x, S.T.pos.x), z: nearX(m.z, S.T.pos.z) })),
  callRocket: () => { localStorage.removeItem('t3d_rocket_day'); Rocket.hunter = null; localStorage.setItem('t3d_rocket_hunt', JSON.stringify({ day: dayKey(), at: Date.now() - 1000 })); },
  forceFight: () => { S.fightT = FORCE.sec - 0.5; S.forceWarned = true; },
  buddyNow: () => { Buddy.timer = 0; },
});
window.__t3dTeleport = (x, z) => teleportXZ(x, z); window.__t3dGo = (x, z) => goTo(V(x, 0, z)); window.__t3dCoreCam = Core.CAM; window.__t3dCam = Core.camera; window.__t3dActs = { doAct, actContext, Actions, setupLead, treeNear, placeAt, Shop, Gym, Rank, House };
