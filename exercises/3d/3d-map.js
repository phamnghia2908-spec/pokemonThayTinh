/**
 * 3d-map.js — Trang chính chế độ 1 người: bản đồ 3D theo từng lớp (lớp 2–6).
 *  - Mỗi bài = 1 Pokémon hoang đi lang thang trong khu của nó; Trùm đứng trên bục đá.
 *  - Quái nhỏ (không gắn bài): 1–2 câu là thắng, thắng xong biến mất rồi xuất hiện chỗ khác.
 *  - Bước vào vòng của quái → hỏi "Chiến đấu?" rồi mới vào trận (ngay tại chỗ).
 *  - Quảng trường cổng: đi vào cổng để sang bản đồ lớp khác.
 *  - Thời tiết đổi theo giờ, mỗi bản đồ một kiểu (3d-weather.js).
 */
import { THREE, Core, initCore, applyViewMode, VIEW_MODES } from './3d-core.js';
import { PkmSprite, updateSprites, shadowGeo, shadowMat, SpriteStats } from './3d-sprites.js';
import { buildWorld } from './3d-world.js';
import { initFX, glow, shockRing, sparkBurst, tween } from './3d-skill.js';
import { Battle } from './3d-battle.js';
import { Weather, pickWeather, PRESETS, minutesToNextHour, weatherIcon } from './3d-weather.js';
import { Sfx } from './3d-sound.js';
import { startPlaytime, isOver, lockNow } from './3d-playtime.js';
import { REGIONS, ALL_CLASSES, loadLessons, findTodayId, getPassed, getTeam, setMission, trainerClass, randomLessonNode } from './3d-data.js';
import { pickSpecies, wildInfo, RARITY, WILD_COUNT, WILD_RESPAWN, HITS_BY_STARS, QUICK_MAX_STARS, AGGRO_RATE } from './3d-wildlife.js';
import { QuickFight } from './3d-quickfight.js';
import { Perf } from './3d-perf.js';
import { Online } from './3d-online.js';
import { PvpBattle } from './3d-pvp.js';
import { Social, Bag } from './3d-social.js';

const AGGRO_R = 6, CHASE_SPEED = 3.6, CALM_AFTER = 20;   // hung dữ: tầm phát hiện, tốc độ đuổi, giây yên ổn sau trận

const $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const V = () => new THREE.Vector3();

const S = {
  classNum: null, data: null, world: null, todayId: null,
  wilds: [], minis: [], lead: null, leadData: null, team: [],
  trainer: null, T: { pos: V(), target: null, speed: 4.4, walkT: 0 },
  L: { pos: V() },
  battle: null, marker: null, ask: null, portalCD: 0, weatherHour: -1,
  view: localStorage.getItem('t3d_view') || 'iso',
  battleCam: localStorage.getItem('t3d_bcam') || 'low',
};
const H = (x, z) => (S.world ? S.world.heightAt(x, z) : 0);

// ───────────────────────── Khởi động ─────────────────────────
async function main() {
  // Giới hạn thời gian chơi 3D mỗi ngày (Secret PLAY_MINUTES): hết giờ thì khoá, không dựng thế giới
  if (isOver()) { lockNow({ onLoad: true }); return; }
  startPlaytime();
  initCore($('c'));
  initFX(Core.scene, $('fx-layer'));
  Perf.onChange = (t, reason) => {
    S.world?.setQuality(t); updateQualityBtn();
    if (S.world) applyWeather(true);
    if (reason === 'auto' || reason === 'drop') toast(`Đã chuyển chế độ ${Perf.cfg.name} cho mượt hơn`);
  };
  Perf.init(); updateQualityBtn();
  let cls = new URLSearchParams(location.search).get('lop') || trainerClass();
  if (!REGIONS[cls]) cls = trainerClass();
  buildRegionChips();
  bindHud();
  setLevelChip(localStorage.getItem('selected_level') || 'de');
  Core.onTick(tick);
  patchQuiz();
  Online.heightAt = H;
  Online.on('toast', toast);
  Online.on('match', d => startPvp(d));
  Social.init({ Online, S, setupLead, toast, goto: goToRemote });
  Bag.init({ S, setupLead, toast });
  Online.connect();
  await loadClass(cls);
}

/** spawn: 'today' (mặc định) | 'plaza' (đi qua cổng) */
async function loadClass(classNum, spawn = 'today') {
  S.classNum = classNum;
  showLoading(`Đang tải bản đồ Lớp ${classNum} · ${REGIONS[classNum].biome}…`);
  hideAsk();
  S.wilds.forEach(w => Core.scene.remove(w.p.group));
  S.minis.forEach(m => Core.scene.remove(m.p.group));
  S.wilds = []; S.minis = [];
  if (S.world) { S.world.dispose(); S.world = null; }

  let data;
  try { data = await loadLessons(classNum); }
  catch (e) { console.error(e); showLoading('Không tải được danh sách bài. Kiểm tra mạng rồi tải lại trang.', true); return; }
  if (!data.nodes.length) { showLoading(`Lớp ${classNum} chưa có bài học nào.`, true); return; }
  S.data = data;
  S.world = buildWorld(Core.scene, classNum, data.nodes, { allClasses: ALL_CLASSES });
  S.world.setQuality(Core.quality);
  applyWeather(true);
  drawMiniBase();

  $('hud-title').textContent = `Lớp ${classNum} · ${REGIONS[classNum].biome}`;
  document.querySelectorAll('.region-chip').forEach(b => b.classList.toggle('on', b.dataset.c === classNum));
  const u = new URL(location.href); u.searchParams.set('lop', classNum); history.replaceState(null, '', u);

  if (!S.trainer) S.trainer = makeTrainer();
  setupLead();

  S.todayId = await findTodayId(data.nodes, classNum);
  const passed = getPassed();
  S.world.zones.forEach(z => spawnWild(z, passed));
  for (let i = 0; i < WILD_COUNT; i++) spawnMini();

  if (spawn === 'plaza') placeAt(S.world.plaza.x, S.world.plaza.z);
  else placeNear((S.world.zones.find(z => z.node.id === S.todayId) || S.world.zones[0]));
  S.portalCD = 2.5;
  loadNearby(true);
  updateProgress();
  hideLoading();
  S.calm = 12;                 // mới vào map: 12 giây yên ổn để định hướng
  Perf.startProbe();
  Online.join(classNum, S.T.pos, S.leadData?.id);
}

/**
 * pkm_quiz.js khi BỎ QUA câu (hết 60 giây) thay MỌI nút trên trang bằng bản sao (mất sự kiện bấm) →
 * nút bản đồ / trận đấu "chết". Trong 3D chỉ cho thay các nút bên trong khung câu hỏi.
 * (Không sửa pkm_quiz.js — các trang cũ giữ nguyên.)
 */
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
    (ov || document).querySelectorAll('.option-btn, .cloze-btn, .match-node, button').forEach(el => {
      const c = el.cloneNode(true); el.parentNode?.replaceChild(c, el);
    });
    if (ov) ov.style.display = 'none';
    if (this.callback) this.callback(false);
  };
}

// ───────────────────────── Thời tiết ─────────────────────────
function applyWeather(force) {
  const h = new Date().getHours();
  if (!force && h === S.weatherHour) return;
  S.weatherHour = h;
  const key = pickWeather(S.classNum);
  Weather.apply(key, S.world);
  updateWeatherChip();
}
function updateWeatherChip() {
  const P = PRESETS[Weather.key]; if (!P) return;
  $('hud-weather').innerHTML = `${weatherIcon(P.icon)}<span>${P.name}</span><small>đổi sau ${minutesToNextHour()}′</small>`;
}

// ───────────────────────── Tải dần theo khoảng cách ─────────────────────────
const LOAD_R = 38;
function loadNearby(force) {
  if (!S.world) return;
  [...S.wilds, ...S.minis]
    .filter(w => !w.loadReq && !w.hidden)
    .map(w => ({ w, d: Math.hypot(w.pos.x - S.T.pos.x, w.pos.z - S.T.pos.z) }))
    .filter(o => o.d < LOAD_R || (force && o.w.status === 'today'))
    .sort((a, b) => a.d - b.d)
    .forEach(({ w, d }) => {
      w.loadReq = true;
      w.p.load(d).then(ok => { if (ok && w.tag) { w.tag.position.y = w.p.height + 0.3; w.tag.visible = !(S.battle && S.battle.wild === w); } });
    });
}

// ───────────────────────── Quái bài ─────────────────────────
function statusOf(node, passed) {
  if (node.id === S.todayId) return 'today';
  return passed.includes(node.id) ? 'done' : 'todo';
}
function makeRing(scale = 1) {
  const r = new THREE.Mesh(new THREE.RingGeometry(1.45, 1.62, 48), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }));
  r.rotation.x = -Math.PI / 2; r.position.y = 0.06; r.scale.setScalar(scale);
  return r;
}
function spawnWild(zone, passed) {
  const node = zone.node, isBoss = zone.isBoss;
  const p = new PkmSprite(node.pokeId, { scale: isBoss ? 1.6 : 1 });
  const acts = ['wander', 'wander', 'wander', 'sleep', 'play'];
  const w = {
    kind: 'lesson', p, node, zone, isBoss,
    pos: V().set(zone.x + rand(-1, 1), 0, zone.z + rand(-1, 1)),
    act: isBoss ? 'guard' : acts[(Math.random() * acts.length) | 0],
    target: null, wait: rand(0.5, 3), speed: rand(0.8, 1.3), cooldown: 0,
    status: statusOf(node, passed),
  };
  if (isBoss) w.pos.set(zone.x, 0, zone.z);
  if (w.act === 'sleep') p.animSpeed = 0.35;
  w.pos.y = H(w.pos.x, w.pos.z) + (isBoss ? 0.3 : 0);
  p.group.position.copy(w.pos);
  w.tag = makeTag(w); w.tag.visible = false; p.group.add(w.tag);
  w.ring = makeRing(isBoss ? 1.5 : 1); p.group.add(w.ring);
  Core.scene.add(p.group);
  S.wilds.push(w);
}

// ───────────────────────── Pokémon hoang dã tự do (3d-wildlife.js) ─────────────────────────
function spawnMini(reuse) {
  const { id, rarity } = pickSpecies(S.classNum);
  const home = S.world.randomSpot([...S.minis.filter(m => m !== reuse).map(m => m.pos), ...S.wilds.map(w => w.pos)]);
  const p = new PkmSprite(id, { scale: rarity === 'e' ? 0.95 : rarity === 'r' ? 0.85 : 0.72 });
  const m = {
    kind: 'mini', p, home, pos: home.clone(), rarity, stars: 1, name: '', hits: 1, aggro: Math.random() < AGGRO_RATE,
    act: 'wander', target: null, wait: rand(0.5, 3), speed: rand(1.1, 2.0), cooldown: 0, status: 'mini',
    zone: { x: home.x, z: home.z, radius: 6 }, sparkT: rand(0, 1),
  };
  m.pos.y = H(m.pos.x, m.pos.z);
  p.group.position.copy(m.pos);
  m.tag = makeTag(m); m.tag.visible = false; p.group.add(m.tag);
  m.ring = makeRing(0.8); p.group.add(m.ring);
  Core.scene.add(p.group);
  if (reuse) { const i = S.minis.indexOf(reuse); S.minis[i] = m; } else S.minis.push(m);
  wildInfo(id).then(info => {
    m.name = info.name; m.stars = info.stars; m.hits = HITS_BY_STARS[info.stars] || 1;
    drawTag(m.tag, m);
  });
  return m;
}
/** Con hoang dã bị hạ / bị thu phục / bỏ chạy → biến mất, lát sau xuất hiện chỗ khác (loài mới) */
function defeatMini(m) {
  m.hidden = true;
  m.p.group.visible = false;
  setTimeout(() => {
    if (!S.world || !S.minis.includes(m)) return;
    Core.scene.remove(m.p.group);
    const n = spawnMini(m);
    const pos = n.pos.clone().setY(n.pos.y + 0.6);
    glow(pos, new THREE.Color(RARITY[n.rarity].color), 2.2, 0.6, { grow: 1.6 });
  }, WILD_RESPAWN * 1000);
}
/** Con hiếm / cực hiếm ở gần: thỉnh thoảng lấp lánh cho học sinh dễ thấy */
function sparkleRare(m, dt) {
  if (m.hidden || (m.rarity !== 'r' && m.rarity !== 'e') || !m.p.ready || !m.p.group.visible) return;
  m.sparkT -= dt;
  if (m.sparkT > 0) return;
  m.sparkT = m.rarity === 'e' ? 0.5 : 0.9;
  if (Math.abs(m.pos.x - S.T.pos.x) + Math.abs(m.pos.z - S.T.pos.z) > 30) return;
  const c = m.p.worldCenter(V()).add(V().set(rand(-0.4, 0.4), rand(0, 0.6), rand(-0.4, 0.4)));
  glow(c, new THREE.Color(RARITY[m.rarity].color), m.rarity === 'e' ? 1.1 : 0.8, 0.45, { grow: 1.5 });
}

/** Máy yếu: chỉ hiện N con hoang dã gần nhất; con xa đứng yên (ngừng ảnh động) */
function applyWildCap() {
  if (S.battle && !S.battle.quick) return;          // trận lớn tự ẩn các con khác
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
  const cv = sprite.userData.cv, g = cv.getContext('2d');
  g.clearRect(0, 0, cv.width, cv.height);
  const t = TAG[w.status];
  let label = w.kind === 'mini' ? `${w.name || '…'} ${'★'.repeat(w.stars || 1)}` : w.isBoss ? `TRÙM · Bài ${w.node.range}` : `${w.node.code} · ${w.node.name}`;
  g.font = '800 30px system-ui, sans-serif';
  while (g.measureText(label).width > 370 && label.length > 6) label = label.slice(0, -2) + '…';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const full = label + (w.act === 'sleep' ? '  Zzz' : '');
  g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,0.7)'; g.fillStyle = w.isBoss ? '#ffd24a' : '#ffffff';
  g.strokeText(full, 192, 28); g.fillText(full, 192, 28);
  g.font = '900 34px system-ui, sans-serif';
  const bw = g.measureText(t.text).width + 44;
  const badge = w.kind === 'mini' ? (w.aggro ? { color: '#e5483b', label: 'Hung dữ', fg: '#ffffff' } : RARITY[w.rarity] || RARITY.c) : null;
  const btxt = badge ? (w.aggro ? badge.label : w.rarity === 'c' ? t.text : badge.label) : t.text;
  const bw2 = g.measureText(btxt).width + 44;
  g.fillStyle = badge ? badge.color : t.bg; g.beginPath(); roundRect(g, 192 - bw2 / 2, 62, bw2, 54, 27); g.fill();
  g.fillStyle = badge ? (badge.fg || '#10203a') : t.fg; g.fillText(btxt, 192, 90);
  sprite.material.map.needsUpdate = true;
}
function roundRect(g, x, y, w, h, r) {
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function refreshStatuses() {
  const passed = getPassed();
  S.wilds.forEach(w => { const st = statusOf(w.node, passed); if (st !== w.status) { w.status = st; drawTag(w.tag, w); } });
  updateProgress();
  if ($('lesson-panel').classList.contains('show')) renderLessonList();
}

// ───────────────────────── Đi lang thang ─────────────────────────
function updateWild(w, dt) {
  if (w.cooldown > 0) w.cooldown -= dt;
  if (w.hidden || (S.battle && S.battle.wild === w) || (S.ask && S.ask.target === w)) return;
  if (w.kind === 'mini' && w.aggro && !w.capped && aggroUpdate(w, dt)) return;
  if (w.act === 'sleep' || w.act === 'guard') return;
  if (Math.abs(w.pos.x - S.T.pos.x) + Math.abs(w.pos.z - S.T.pos.z) > 60) return;
  if (!w.target) {
    w.wait -= dt;
    if (w.wait <= 0) {
      for (let k = 0; k < 4; k++) {
        const a = rand(0, Math.PI * 2), r = rand(0.4, w.zone.radius);
        const x = w.zone.x + Math.cos(a) * r, z = w.zone.z + Math.sin(a) * r;
        if (S.world.isWalkable(x, z)) { w.target = V().set(x, 0, z); break; }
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
  w.pos.x += vx; w.pos.z += vz; w.pos.y = H(w.pos.x, w.pos.z);
  w.p.group.position.copy(w.pos);
  if (w.act === 'play' || w.kind === 'mini') w.p.body.position.y = Math.abs(Math.sin(Core.time * 9 + w.speed)) * 0.22;
  w.p.faceByVelocity(vx, vz);
}

// ───────────────────────── Trainer + Pokémon chiến ─────────────────────────
function makeTrainer() {
  const g = new THREE.Group();
  const flat = c => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.8, 8), flat('#e5483b')); body.position.y = 0.95;
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.28, 0.55, 8), flat('#2b3a67')); legs.position.y = 0.3;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), flat('#f6d3b3')); head.position.y = 1.6;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), flat('#e5483b')); cap.position.y = 1.65;
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 8), flat('#c23a2f')); brim.position.set(0, 1.66, 0.3);
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.45, 0.2), flat('#f2c14e')); bag.position.set(0, 1.0, -0.35);
  const sh = new THREE.Mesh(shadowGeo, shadowMat); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.02; sh.scale.set(1.1, 0.7, 1);
  g.add(body, legs, head, cap, brim, bag, sh);
  // Bóng mờ khi bị cây che (chỉ vẽ chỗ bị che), trainer vẽ đè lên sau
  const xr = new THREE.MeshBasicMaterial({ color: '#8fdcff', transparent: true, opacity: 0.5, depthWrite: false, depthFunc: THREE.GreaterDepth });
  [body, legs, head, cap].forEach(m => { const c = new THREE.Mesh(m.geometry, xr); c.position.copy(m.position); c.renderOrder = 14; g.add(c); });
  [body, legs, head, cap, brim, bag].forEach(m => { m.material = m.material.clone(); m.material.transparent = true; m.renderOrder = 15; });
  Core.scene.add(g);
  S.marker = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.5, 32), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }));
  S.marker.rotation.x = -Math.PI / 2;
  Core.scene.add(S.marker);
  return g;
}

function setupLead() {
  S.team = getTeam();
  let idx = parseInt(localStorage.getItem('t3d_lead') || '0', 10) || 0;
  if (idx >= S.team.length) idx = 0;
  // con đi cùng chọn trong Túi (3d-social.js) — có thể là bất kỳ con nào trong túi
  let inv = []; try { inv = JSON.parse(localStorage.getItem('pkm_inventory')) || []; } catch (e) { /* */ }
  const byUid = inv.find(p => p.uid && p.uid === localStorage.getItem('t3d_lead_uid'));
  S.leadData = byUid || S.team[idx] || inv[0] || { id: 25, name: 'Pikachu', type: 'electric', lv: 5, baseStats: { hp: 35, atk: 55, def: 40, sAtk: 50 }, _borrowed: true };
  if (S.lead) Core.scene.remove(S.lead.group);
  S.lead = new PkmSprite(S.leadData.id);
  S.lead.enableXray('#ffe08a');
  S.lead.group.position.copy(S.L.pos);
  Core.scene.add(S.lead.group);
  S.lead.load(-2).then(() => S.lead.ensureBack(-1));
  Online.avatar(S.leadData.id);
  $('lead-img').src = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${S.leadData.id}.png`;
  $('lead-name').textContent = S.leadData.name || 'Pokémon';
  $('lead-sub').textContent = S.leadData._borrowed ? 'Mượn tạm (túi trống)' : `Lv ${S.leadData.lv || 1} · đang đi cùng`;
  if (S.lead) { S.L.vel = null; S.L.hopping = false; }
}

function placeAt(x, z) {
  S.T.pos.set(x, 0, z); clampPos(S.T.pos);
  S.T.target = null;
  S.L.pos.copy(S.T.pos).add(V().set(-1, 0, 0.6));
  Core.CAM.focus.set(S.T.pos.x, H(S.T.pos.x, S.T.pos.z), S.T.pos.z);
  Core.CAM.target.copy(Core.CAM.focus);
}
function placeNear(zone) {
  // đứng trên đường mòn cạnh khu bài (chắc chắn đi được)
  const r = zone.road;
  const dx = r.x - zone.x, dz = r.z - zone.z, l = Math.hypot(dx, dz) || 1;
  placeAt(r.x + dx / l * 1.5, r.z + dz / l * 1.5 + (l < 0.5 ? 4.5 : 0));
}
function clampPos(p) {
  const b = S.world?.bounds; if (!b) return;
  p.x = THREE.MathUtils.clamp(p.x, b.minX, b.maxX);
  p.z = THREE.MathUtils.clamp(p.z, b.minZ, b.maxZ);
}

function updateTrainer(dt) {
  const T = S.T;
  if (T.target && !S.battle) {
    const dx = T.target.x - T.pos.x, dz = T.target.z - T.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.08) T.target = null;
    else {
      const step = Math.min(d, T.speed * dt);
      const nx = T.pos.x + dx / d * step, nz = T.pos.z + dz / d * step;
      if (S.world.isWalkable(nx, nz)) { T.pos.x = nx; T.pos.z = nz; }
      else if (S.world.isWalkable(nx, T.pos.z)) T.pos.x = nx;          // trượt dọc vật cản
      else if (S.world.isWalkable(T.pos.x, nz)) T.pos.z = nz;
      else T.target = null;
      S.trainer.rotation.y = Math.atan2(dx, dz);
      T.walkT += dt * 12;
    }
    clampPos(T.pos);
  }
  T.pos.y = H(T.pos.x, T.pos.z);
  S.trainer.position.set(T.pos.x, T.pos.y + (T.target ? Math.abs(Math.sin(T.walkT)) * 0.08 : 0), T.pos.z);
  if (S.battle && S.battle.dir) S.trainer.rotation.y = Math.atan2(S.battle.dir.x, S.battle.dir.z);

  if (!S.battle && S.lead) updateFollower(dt);
  else if (S.lead && S.L.hopping) { S.L.hopping = false; S.lead.body.position.y = 0; S.lead.mat.rotation = 0; S.lead.animSpeed = 1; }
  const m = S.marker;
  if (m) { m.material.opacity = Math.max(0, m.material.opacity - dt * 1.2); m.scale.setScalar(1 + (1 - m.material.opacity) * 0.6); }
}

// ───────────────────────── Pokémon đi theo: chạy mềm, nhún nhảy, nghiêng người ─────────────────────────
// Đích = sau lưng chếch 1 bên người huấn luyện; vận tốc được làm mượt (tăng/giảm tốc dần),
// đi thì nhảy lóc cóc theo nhịp bước + nghiêng theo hướng chạy, đứng yên thì thỉnh thoảng nhún vui.
function updateFollower(dt) {
  const T = S.T, L = S.L, P = S.lead;
  if (!L.vel) { L.vel = V(); L.phase = 0; L.idleT = 2 + Math.random() * 4; L.happy = 0; L.stuck = 0; L.lean = 0; }
  L.hopping = true;
  const yaw = S.trainer.rotation.y, fx = Math.sin(yaw), fz = Math.cos(yaw);
  const moving = !!T.target;
  // chỗ muốn đứng: sau lưng 1.3, lệch phải 0.6 (đứng yên thì không cần chen sát)
  const gx = T.pos.x - fx * 1.3 + fz * 0.6, gz = T.pos.z - fz * 1.3 - fx * 0.6;
  const dT = Math.hypot(T.pos.x - L.pos.x, T.pos.z - L.pos.z);
  const want = V();
  if (moving || dT > 2.2) {
    const dx = gx - L.pos.x, dz = gz - L.pos.z, d = Math.hypot(dx, dz);
    if (d > 0.15) {
      const sp = Math.min(T.speed * (dT > 5 ? 1.9 : 1.15), d * 3.2);
      want.set(dx / d * sp, 0, dz / d * sp);
    }
  }
  L.vel.lerp(want, Math.min(1, dt * (want.lengthSq() > L.vel.lengthSq() ? 5 : 7)));
  const sp = L.vel.length();
  if (sp > 0.02) {
    const nx = L.pos.x + L.vel.x * dt, nz = L.pos.z + L.vel.z * dt, W = S.world;
    if (W.isWalkable(nx, nz)) { L.pos.x = nx; L.pos.z = nz; L.stuck = 0; }
    else if (W.isWalkable(nx, L.pos.z)) L.pos.x = nx;
    else if (W.isWalkable(L.pos.x, nz)) L.pos.z = nz;
    else L.stuck += dt;
    if (L.stuck > 1.2 || dT > 14) { L.pos.set(gx, 0, gz); if (!W.isWalkable(gx, gz)) L.pos.copy(T.pos); L.vel.set(0, 0, 0); L.stuck = 0; }
    if (sp > 0.35) P.faceByVelocity(L.vel.x, L.vel.z);
  }
  // nhịp bước: chạy nhanh → nhảy nhanh hơn, cao hơn
  const k = Math.min(1.4, sp / T.speed);
  let hop = 0;
  if (k > 0.08) {
    const prev = L.phase;
    L.phase += dt * (9 + 5 * k);
    hop = Math.abs(Math.sin(L.phase)) * (0.1 + 0.12 * k);
    if (Math.floor(prev / Math.PI) !== Math.floor(L.phase / Math.PI)) P.squash.set(1.1, 0.88);   // chạm đất → bẹp nhẹ
    L.idleT = 3 + Math.random() * 5;
  } else {
    // đứng yên: thỉnh thoảng nhún 2 cái cho sinh động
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
  // nghiêng người theo hướng chạy ngang màn hình
  const side = Core.camera ? (() => { const r = V(); Core.camera.getWorldDirection(r); return L.vel.x * -r.z + L.vel.z * r.x; })() : 0;
  L.lean += (THREE.MathUtils.clamp(-side * 0.05, -0.16, 0.16) - L.lean) * Math.min(1, dt * 8);
  P.mat.rotation = L.lean;
  P.body.position.y = hop;
  P.animSpeed = 1 + k * 0.7;
  L.pos.y = H(L.pos.x, L.pos.z);
  P.group.position.copy(L.pos);
}

// ───────────────────────── Gặp quái / cổng → hỏi trước ─────────────────────────
function checkEncounter(dt) {
  if (S.battle || S.ask) return;
  S.portalCD = Math.max(0, S.portalCD - dt);
  for (const w of [...S.wilds, ...S.minis]) {
    if (w.hidden) continue;
    const d = Math.hypot(w.pos.x - S.T.pos.x, w.pos.z - S.T.pos.z);
    const trig = w.isBoss ? 2.4 : w.kind === 'mini' ? 1.3 : 1.6;
    w.ring.material.opacity = THREE.MathUtils.clamp((7 - d) / 4, 0, 0.85);
    w.ring.material.color.set(w.status === 'today' ? '#ffcb05' : w.isBoss ? '#ff6b5a' : w.kind === 'mini' ? (w.aggro ? '#ff4a3a' : (RARITY[w.rarity] || RARITY.c).color) : '#ffffff');
    if (w.capped || w.chasing) continue;
    if (d < trig && w.cooldown <= 0 && w.p.ready) {
      if (w.kind === 'mini' && w.aggro) { if (canBeAttacked()) { engage(w); return; } continue; }
      askBattle(w); return;
    }
  }
  if (S.portalCD <= 0) for (const pt of S.world.portals) {
    if (Math.hypot(pt.x - S.T.pos.x, pt.z - S.T.pos.z) < 1.8) { askPortal(pt); return; }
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
  $('ask-yes').onclick = () => { hideAsk(); cfg.onYes(); };
  $('ask-no').onclick = () => { hideAsk(); cfg.onNo && cfg.onNo(); };
  $('ask-card').classList.add('show');
}
function hideAsk() { S.ask = null; $('ask-card')?.classList.remove('show'); }

function askBattle(w) {
  const IMG = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${w.p.id}.png`;
  const later = () => { w.cooldown = 10; };
  if (w.kind === 'mini') {
    const rr = RARITY[w.rarity] || RARITY.c;
    showAsk({ target: w, badge: `HOANG DÃ · ${rr.label.toUpperCase()}`, badgeBg: rr.color, badgeFg: '#10203a', img: IMG,
      title: `${w.name || 'Pokémon hoang dã'} ${'★'.repeat(w.stars || 1)}`,
      sub: (w.stars || 1) <= QUICK_MAX_STARS ? `Đánh nhanh tại chỗ · ${w.hits} câu · thắng xong ném bóng thu phục` : `Vào vòng đấu · ${w.hits} câu · có nút Bỏ chạy · thắng xong ném bóng thu phục`,
      onYes: () => engage(w), onNo: later });
    return;
  }
  const st = w.isBoss ? 'TRÙM' : { today: 'BÀI HÔM NAY', todo: 'CHƯA LÀM', done: 'ĐÃ LÀM' }[w.status];
  const bg = w.isBoss ? '#e5483b' : { today: '#ffcb05', todo: '#ffffff', done: '#23804a' }[w.status];
  const fg = w.isBoss || w.status === 'done' ? '#ffffff' : w.status === 'todo' ? '#24406b' : '#3a2a00';
  showAsk({
    target: w, badge: st, badgeBg: bg, badgeFg: fg, img: IMG,
    title: w.isBoss ? `Trùm ôn tập bài ${w.node.range}` : `Bài ${w.node.code} · ${w.node.name}`,
    sub: w.isBoss ? 'Mỗi bài trong nhóm lấy 1 từ · khoảng 12 lượt' : `${w.node.words.length} từ · khoảng 8–10 lượt${w.status === 'done' ? ' · đánh lại để ôn' : ''}`,
    words: w.isBoss ? [] : w.node.words, onYes: () => startBattle(w), onNo: later,
  });
}
function askPortal(pt) {
  showAsk({
    badge: 'CỔNG DỊCH CHUYỂN', badgeBg: '#3fa6ff', badgeFg: '#fff', title: `Đi tới Lớp ${pt.cls}?`, sub: pt.name,
    yes: 'Dịch chuyển', no: 'Ở lại',
    onYes: () => { flash(); setTimeout(() => loadClass(pt.cls, 'plaza'), 260); },
    onNo: () => { S.portalCD = 4; const a = V().subVectors(S.T.pos, V().set(pt.x, 0, pt.z)).setY(0).normalize(); S.T.target = V().copy(S.T.pos).addScaledVector(a, 2.5); },
  });
}
function flash() { const fl = $('teleport-flash'); fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go'); }

/** Được thách đấu (hoặc mình thách) và server đã ghép → đấu 1 vs 1 ngay tại chỗ */
async function startPvp(d) {
  if (S.battle || !S.world) return;
  hideAsk(); toggleLessons(false);
  $('ol-card')?.classList.remove('show');
  S.T.target = null;
  S.mapYaw = Core.CAM.yawGoal;
  setMission(randomLessonNode(S.data.nodes), S.data);
  [...S.wilds, ...S.minis].forEach(o => { o.p.group.visible = false; });
  const b = new PvpBattle({ online: Online, match: d, lead: S.lead, leadData: S.leadData, trainer: { obj: S.trainer, pos: S.T.pos }, world: S.world });
  S.battle = b;
  await b.run();
  S.battle = null;
  S.calm = CALM_AFTER;
  [...S.wilds, ...S.minis].forEach(o => { o.p.group.visible = !o.hidden; });
  S.L.pos.copy(S.lead.group.position);
  Core.CAM.yawGoal = S.mapYaw ?? Math.PI / 4;
  applyViewMode(S.view);
}

/** Pokémon hoang dã 1★–2★ → đánh nhanh tại chỗ; còn lại → vòng đấu */
function engage(w) {
  hideAsk();
  if (w.kind === 'mini' && (w.stars || 1) <= QUICK_MAX_STARS) return startQuickFight(w);
  return startBattle(w);
}
async function startQuickFight(w) {
  S.T.target = null;
  setMission(randomLessonNode(S.data.nodes), S.data);
  w.target = null; w.chasing = false; hideAlert(w); w.p.body.position.set(0, 0, 0);
  const q = new QuickFight({ wild: w, lead: S.lead, leadData: S.leadData, trainer: { obj: S.trainer, pos: S.T.pos }, world: S.world, aggressive: !!w.aggro, fx: o => Online.fx(o) });
  S.battle = q;
  Online.setBusy(true);
  Online.fx({ k: 'start', wid: w.p.id, x: w.pos.x, z: w.pos.z, stars: w.stars || 1, kind: 'quick' });
  const res = await q.run();
  S.battle = null;
  Online.setBusy(false);
  Online.fx({ k: 'end', res: res.caught ? 'caught' : res.fled ? 'fled' : res.won ? 'win' : 'flee' });
  w.cooldown = 6;
  S.calm = CALM_AFTER;
  S.L.pos.copy(S.lead.group.position);
  if (res.won || res.caught || res.fled) defeatMini(w);
}

// ───────────────────────── Pokémon HUNG DỮ: thấy mình là lao tới ─────────────────────────
function inSafeZone(x, z) {
  const pl = S.world.plaza;
  if (Math.hypot(pl.x - x, pl.z - z) < pl.r + 3) return true;                   // quảng trường cổng
  return S.wilds.some(o => !o.hidden && Math.hypot(o.pos.x - x, o.pos.z - z) < (o.isBoss ? 4.5 : 3));   // quanh quái bài
}
function canBeAttacked() {
  if (S.battle || S.ask || (S.calm || 0) > 0) return false;
  if (document.querySelector('#lesson-panel.show, .side-panel.show')) return false;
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
/** trả về true nếu con này đang đuổi (bỏ qua đi lang thang thường) */
function aggroUpdate(w, dt) {
  const d = Math.hypot(w.pos.x - S.T.pos.x, w.pos.z - S.T.pos.z);
  if (!w.chasing) {
    if (d < AGGRO_R && w.cooldown <= 0 && w.p.ready && canBeAttacked()) {
      w.chasing = true; w.chaseT = 0; w.target = null; showAlert(w);
    } else return false;
  }
  w.chaseT += dt;
  if (!canBeAttacked() || w.chaseT > 7 || Math.hypot(w.pos.x - w.zone.x, w.pos.z - w.zone.z) > 16) {
    w.chasing = false; hideAlert(w); w.cooldown = 8; return false;   // bỏ cuộc, quay về
  }
  if (w.chaseT < 0.45) return true;          // khựng lại 1 nhịp sau khi hiện ❗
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

async function startBattle(w) {
  S.T.target = null;
  S.mapYaw = Core.CAM.yawGoal;
  const isMini = w.kind === 'mini';
  const lessons = S.data.nodes.filter(n => n.type === 'island');
  let node = w.node;
  if (isMini) node = randomLessonNode(S.data.nodes);
  setMission(node, S.data);
  w.target = null; w.p.body.position.set(0, 0, 0);
  [...S.wilds, ...S.minis].forEach(o => { if (o !== w) o.p.group.visible = false; });
  const progress = isMini ? 0 : w.isBoss ? Math.min(1, (parseInt(w.node.range.split('-')[1], 10) || 1) / Math.max(1, lessons[lessons.length - 1]?.lessonNum || 1))
    : lessons.indexOf(w.node) / Math.max(1, lessons.length - 1);
  const b = new Battle({
    wild: w, lead: S.lead, leadData: S.leadData, isBoss: w.isBoss, isMini, miniHits: w.hits, node, aggressive: !!w.aggro,
    classNum: S.classNum, progress, world: S.world,
    getCamMode: () => S.battleCam,
    setCamMode: m => { S.battleCam = m; localStorage.setItem('t3d_bcam', m); },
    trainer: { obj: S.trainer, pos: S.T.pos },
    fx: o => Online.fx(o),
  });
  S.battle = b;
  Online.setBusy(true);
  Online.fx({ k: 'start', wid: w.p.id, x: w.pos.x, z: w.pos.z, stars: w.stars || 1, kind: w.isBoss ? 'boss' : isMini ? 'battle' : 'lesson' });
  const res = await b.run();
  S.battle = null;
  Online.setBusy(false);
  Online.fx({ k: 'end', res: res.caught ? 'caught' : res.fled ? 'fled' : res.won ? 'win' : 'lose' });
  w.cooldown = 6; w.chasing = false; hideAlert(w);
  S.calm = CALM_AFTER;
  [...S.wilds, ...S.minis].forEach(o => { o.p.group.visible = !o.hidden; });
  const away = V().subVectors(S.T.pos, w.pos).setY(0).normalize();
  const back = V().copy(w.pos).addScaledVector(away, 5);
  if (S.world.isWalkable(back.x, back.z)) S.T.pos.copy(back);
  clampPos(S.T.pos);
  S.L.pos.copy(S.lead.group.position);
  Core.CAM.yawGoal = S.mapYaw ?? Math.PI / 4;
  applyViewMode(S.view);
  if (isMini && (res.won || res.caught || res.fled)) defeatMini(w);
  refreshStatuses();
  if (res.won && !isMini) glow(w.p.worldTop(V()), new THREE.Color('#2fd07a'), 2.5, 0.8, { grow: 1.8 });
}

// ───────────────────────── Input ─────────────────────────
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
/** Dò điểm chạm trên địa hình cao thấp (đi dọc tia rồi chia đôi) */
function pickGround(r) {
  const o = r.origin, d = r.direction;
  let t = 0, prev = 0;
  for (; t < 320; t += 0.6) {
    const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
    if (y <= H(x, z)) break;
    prev = t;
  }
  if (t >= 320) return null;
  let a = prev, b = t;
  for (let i = 0; i < 12; i++) { const m = (a + b) / 2; const x = o.x + d.x * m, y = o.y + d.y * m, z = o.z + d.z * m; if (y <= H(x, z)) b = m; else a = m; }
  return V().set(o.x + d.x * b, 0, o.z + d.z * b);
}
function onPointer(e) {
  if (S.battle || !S.world) return;
  if (S.ask) { const tgt = S.ask.target; hideAsk(); if (tgt) tgt.cooldown = 3; }
  const r = Core.canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, Core.camera);
  const other = Online.pick(ray);                 // chạm vào bạn khác → thẻ thách đấu
  if (other) { Online.showCard(other); return; }
  const vis = [...S.wilds, ...S.minis].filter(w => w.p.sprite.visible && w.p.group.visible);
  const hits = ray.intersectObjects(vis.map(w => w.p.sprite), false);
  let pt;
  if (hits.length) { const w = vis.find(o => o.p.sprite === hits[0].object); pt = w.pos.clone().setY(0); w.cooldown = 0; }
  else pt = pickGround(ray.ray);
  if (!pt) return;
  clampPos(pt);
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
  $('btn-high').onclick = () => { const o = ['iso', 'high', 'low']; setView(o[(o.indexOf(S.view) + 1) % o.length]); };
  setView(S.view);
  $('btn-quality').onclick = () => Perf.cycle();
  $('btn-today').onclick = () => { if (!S.battle && S.world) teleportTo(S.wilds.find(o => o.node.id === S.todayId) || S.wilds[0]); };
  $('btn-lead').onclick = () => { if (!S.battle) Bag.open(); };
  $('btn-region').onclick = () => $('region-pop').classList.toggle('show');
  $('btn-lessons').onclick = () => toggleLessons();
  $('lp-close').onclick = () => toggleLessons(false);
  document.querySelectorAll('.lp-f').forEach(b => b.onclick = () => {
    lpFilter = b.dataset.f;
    document.querySelectorAll('.lp-f').forEach(x => x.classList.toggle('on', x === b));
    renderLessonList();
  });
  document.querySelectorAll('.lv-chip').forEach(b => b.onclick = () => setLevelChip(b.dataset.lv));
  $('mini').addEventListener('pointerdown', e => {
    if (S.battle || !S.world || !miniBase) return;
    const r = e.currentTarget.getBoundingClientRect();
    const k = e.currentTarget.width / r.width;
    const pt = miniBase.inv((e.clientX - r.left) * k, (e.clientY - r.top) * k);
    clampPos(pt);
    S.T.target = pt; S.marker.position.set(pt.x, H(pt.x, pt.z) + 0.06, pt.z); S.marker.material.opacity = 1;
  });
  $('btn-stats').onclick = () => $('perf').classList.toggle('show');
  const syncSnd = () => $('btn-sound').classList.toggle('muted', Sfx.muted);
  $('btn-sound').onclick = () => { Sfx.setMuted(!Sfx.muted); syncSnd(); if (!Sfx.muted) Sfx.select(); };
  syncSnd();
  Weather.onThunder = () => Sfx.thunder(0.6);
}
function setView(mode) {
  S.view = VIEW_MODES[mode] ? mode : 'iso';
  localStorage.setItem('t3d_view', S.view);
  $('view-lbl').textContent = VIEW_MODES[S.view].label;
  $('btn-high').classList.toggle('on', S.view !== 'iso');
  if (!S.battle) applyViewMode(S.view);
}
function setLevelChip(lv) {
  localStorage.setItem('selected_level', lv);
  document.querySelectorAll('.lv-chip').forEach(b => b.classList.toggle('on', b.dataset.lv === lv));
}
function updateQualityBtn() { $('btn-quality').textContent = Perf.cfg.label; }
function toast(msg) {
  let t = $('t3d-toast');
  if (!t) { t = document.createElement('div'); t.id = 't3d-toast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
}
function buildRegionChips() {
  const box = $('region-pop');
  box.innerHTML = Object.entries(REGIONS).map(([c, r]) => `<button class="region-chip" data-c="${c}">Lớp ${c}<small>${r.biome}</small></button>`).join('');
  box.querySelectorAll('.region-chip').forEach(b => b.onclick = () => {
    box.classList.remove('show');
    if (b.dataset.c === S.classNum || S.battle) return;
    flash(); setTimeout(() => loadClass(b.dataset.c, 'plaza'), 260);
  });
}
function updateProgress() {
  const lessons = S.wilds.filter(w => !w.isBoss);
  const passed = getPassed();
  const done = lessons.filter(w => passed.includes(w.node.id)).length;
  $('hud-prog-text').textContent = `Đã làm ${done}/${lessons.length}`;
  $('hud-prog-fill').style.width = (lessons.length ? done / lessons.length * 100 : 0) + '%';
}

// ───────────────────────── Danh sách bài + dịch chuyển ─────────────────────────
let lpFilter = 'all';
function toggleLessons(force) {
  const p = $('lesson-panel');
  const show = force ?? !p.classList.contains('show');
  p.classList.toggle('show', show);
  p.setAttribute('aria-hidden', show ? 'false' : 'true');
  if (show) document.querySelectorAll('.side-panel.show').forEach(o => { o.classList.remove('show'); o.setAttribute('aria-hidden', 'true'); });
  if (show) { renderLessonList(); const cur = p.querySelector('.lp-item.today'); if (cur) cur.scrollIntoView({ block: 'center' }); }
}
function renderLessonList() {
  if (!S.world) return;
  const lessons = S.wilds.filter(w => !w.isBoss);
  const passed = getPassed();
  const done = lessons.filter(w => passed.includes(w.node.id)).length;
  $('lp-title').textContent = `Lớp ${S.classNum} · ${lessons.length} bài`;
  $('lp-sub').textContent = `Đã làm ${done} · Chưa làm ${lessons.length - done} · Chạm để dịch chuyển`;
  const IMG = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
  let html = '', lastGroup = -1;
  S.wilds.forEach((w, i) => {
    if (lpFilter !== 'all' && !w.isBoss && w.status !== lpFilter && !(lpFilter === 'todo' && w.status === 'today')) return;
    if (lpFilter !== 'all' && w.isBoss) return;
    const ln = w.isBoss ? parseInt(w.node.range.split('-')[1], 10) : w.node.lessonNum;
    const grp = Math.floor((Math.max(1, ln) - 1) / 5);
    if (grp !== lastGroup) { lastGroup = grp; html += `<div class="lp-group">Bài ${grp * 5 + 1}–${grp * 5 + 5}</div>`; }
    const st = w.isBoss ? (passed.includes(w.node.id) ? 'done' : 'todo') : w.status;
    const label = { today: 'Hôm nay', todo: 'Chưa làm', done: 'Đã làm' }[st];
    const title = w.isBoss ? `TRÙM · Ôn bài ${w.node.range}` : `${w.node.code} · ${w.node.name}`;
    const sub = w.isBoss ? 'Đánh Trùm để ôn tập cả nhóm bài' : `${w.node.words.length} từ`;
    html += `<button class="lp-item ${st === 'today' ? 'today' : ''} ${w.isBoss ? 'boss' : ''}" data-i="${i}">
      <img src="${IMG(w.p.id)}" alt="" loading="lazy">
      <span class="nm"><b>${escapeHtml(title)}</b><small>${escapeHtml(sub)}</small></span>
      <span class="lp-st ${st}">${label}</span></button>`;
  });
  $('lp-list').innerHTML = html || '<div class="lp-group" style="text-transform:none">Không có bài nào ở mục này.</div>';
  $('lp-list').querySelectorAll('.lp-item').forEach(b => b.onclick = () => teleportTo(S.wilds[+b.dataset.i]));
}
function escapeHtml(t) { return String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

/** Tìm tới 1 bạn cùng map: gần thì đi bộ, xa thì dịch chuyển tới cạnh bạn ấy */
function goToRemote(r) {
  if (S.battle || !S.world || !r) return;
  const d = Math.hypot(r.pos.x - S.T.pos.x, r.pos.z - S.T.pos.z);
  let pt = null;
  for (const a of [0, 1.6, -1.6, 3.1, 0.8, -0.8]) {
    const x = r.pos.x + Math.cos(a) * 2, z = r.pos.z + Math.sin(a) * 2;
    if (S.world.isWalkable(x, z)) { pt = V(x, 0, z); break; }
  }
  if (!pt) pt = r.pos.clone().setY(0);
  if (d < 25) { S.T.target = pt; S.marker.position.set(pt.x, H(pt.x, pt.z) + 0.06, pt.z); S.marker.material.opacity = 1; return; }
  S.calm = Math.max(S.calm || 0, 4);
  flash();
  setTimeout(() => { placeAt(pt.x, pt.z); toast(`📍 Đã tới chỗ ${r.name}!`); }, 260);
}
function teleportTo(w) {
  if (S.battle || !w) return;
  toggleLessons(false); hideAsk();
  S.calm = Math.max(S.calm || 0, 4);
  const gold = new THREE.Color('#ffcb05');
  const from = S.T.pos.clone().setY(S.T.pos.y + 0.8);
  glow(from, gold, 3, 0.5, { grow: 1.6 });
  sparkBurst(from, [gold, new THREE.Color('#ffffff')], 30, 0.8);
  flash();
  setTimeout(() => {
    placeNear(w.zone);
    S.lead.group.position.copy(S.L.pos);
    loadNearby();
    const to = V().set(S.T.pos.x, H(S.T.pos.x, S.T.pos.z) + 0.8, S.T.pos.z);
    glow(to, gold, 3, 0.6, { grow: 1.8 });
    shockRing(to, gold, 0.3, 4, 0.6, true);
    sparkBurst(to, [gold, new THREE.Color('#ffffff')], 40, 1);
    shockRing(w.pos, new THREE.Color('#ffffff'), 0.5, 3.5, 0.8, true);
  }, 240);
}

// ───────────────────────── Bản đồ nhỏ ─────────────────────────
let miniBase = null;
function drawMiniBase() {
  const cv = $('mini'); const SZ = cv.width, Wd = S.world;
  miniBase = document.createElement('canvas'); miniBase.width = miniBase.height = SZ;
  const g = miniBase.getContext('2d');
  const { minX, minZ, W, D } = Wd.size;
  const k = SZ / Math.max(W, D), ox = (Math.max(W, D) - W) / 2, oz = (Math.max(W, D) - D) / 2;
  const mx = x => (x - minX + ox) * k, mz = z => (z - minZ + oz) * k;
  g.fillStyle = '#0b1a2e'; g.fillRect(0, 0, SZ, SZ);
  // tô nền theo độ cao địa hình
  const step = Math.max(1, Math.max(W, D) / 90);
  for (let x = minX; x < minX + W; x += step) for (let z = minZ; z < minZ + D; z += step) {
    const h = Wd.heightAt(x, z);
    g.fillStyle = h < Wd.waterY + 0.1 ? '#3fa6dd' : h > 1.5 ? Wd.biome.minimapHigh || '#4a7f45' : (Wd.biome.minimap || Wd.biome.outer);
    g.fillRect(mx(x), mz(z), step * k + 1, step * k + 1);
  }
  g.strokeStyle = Wd.biome.road[1]; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); Wd.curve.getSpacedPoints(240).forEach((p, i) => i ? g.lineTo(mx(p.x), mz(p.z)) : g.moveTo(mx(p.x), mz(p.z))); g.stroke();
  g.fillStyle = Wd.biome.plaza[0]; g.beginPath(); g.arc(mx(Wd.plaza.x), mz(Wd.plaza.z), Wd.plaza.r * k, 0, 7); g.fill();
  Wd.portals.forEach(p => { g.fillStyle = BIOME_COLORS[p.cls] || '#3fa6ff'; g.beginPath(); g.arc(mx(p.x), mz(p.z), 5, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); });
  miniBase.map = { mx, mz };
  miniBase.inv = (px, py) => V().set(px / k + minX - ox, 0, py / k + minZ - oz);
}
const BIOME_COLORS = { '2': '#7cd35e', '3': '#3fc4ff', '4': '#bfefff', '5': '#ff8a3c', '6': '#ff7ac0' };
function drawMini() {
  if (!miniBase || !S.world) return;
  const g = $('mini').getContext('2d');
  g.drawImage(miniBase, 0, 0);
  const { mx, mz } = miniBase.map;
  for (const m of S.minis) { if (m.hidden) continue; g.fillStyle = m.aggro ? '#ff4a3a' : (RARITY[m.rarity] || RARITY.c).color; g.beginPath(); g.arc(mx(m.pos.x), mz(m.pos.z), m.rarity === 'c' ? 2 : 3, 0, 7); g.fill(); }
  for (const w of S.wilds) {
    g.fillStyle = w.status === 'today' ? '#ffcb05' : w.status === 'done' ? '#2fd07a' : '#ffffff';
    g.beginPath(); g.arc(mx(w.pos.x), mz(w.pos.z), w.isBoss || w.status === 'today' ? 4.5 : 3, 0, 7); g.fill();
    if (w.isBoss) { g.strokeStyle = '#ff6b5a'; g.lineWidth = 2; g.stroke(); }
  }
  g.fillStyle = '#e5483b'; g.strokeStyle = '#fff'; g.lineWidth = 2;
  g.beginPath(); g.arc(mx(S.T.pos.x), mz(S.T.pos.z), 5.5, 0, 7); g.fill(); g.stroke();
  // hướng camera
  const a = Core.CAM.viewYaw;
  g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(mx(S.T.pos.x), mz(S.T.pos.z)); g.lineTo(mx(S.T.pos.x - Math.sin(a) * 14), mz(S.T.pos.z - Math.cos(a) * 14)); g.stroke();
}

function showLoading(msg, isError) {
  $('loading').classList.add('show');
  $('loading-msg').textContent = msg;
  $('loading').classList.toggle('error', !!isError);
}
function hideLoading() { window.__t3dReady = true; $('loading').classList.remove('show', 'error'); }

// ───────────────────────── Vòng lặp ─────────────────────────
let hudT = 0, fpsN = 0, fpsT = 0, wT = 0;
function tick(dt) {
  Perf.sample(dt, !S.world || !window.__t3dReady);
  if (!S.world) return;
  S.calm = Math.max(0, (S.calm || 0) - dt);
  Online.update(dt, S.T.pos, S.trainer ? S.trainer.rotation.y : 0);
  S.world.update(dt);
  S.wilds.forEach(w => updateWild(w, dt));
  S.minis.forEach(m => { updateWild(m, dt); sparkleRare(m, dt); });
  updateTrainer(dt);
  checkEncounter(dt);
  if (!S.battle) Core.CAM.focus.set(S.T.pos.x, S.T.pos.y, S.T.pos.z);
  updateSprites(dt, Core.CAM.target, Core.CAM.dist * Core.CAM._u.zoom * (Core.aspectFactor || 1) * 1.2);
  hudT += dt; fpsN++; fpsT += dt; wT += dt;
  if (hudT > 0.25) { drawMini(); loadNearby(); applyWildCap(); hudT = 0; }
  if (wT > 30) { wT = 0; applyWeather(false); updateWeatherChip(); }
  if (fpsT > 1) {
    const r = Core.renderer.info.render;
    $('perf').textContent = `${Math.round(fpsN / fpsT)} FPS · ${r.calls} draw · ${(r.triangles / 1000).toFixed(0)}k tam giác · sprite ${SpriteStats.ok} (cache ${SpriteStats.fromCache}) lỗi ${SpriteStats.err}`;
    fpsN = 0; fpsT = 0;
  }
}

main().catch(e => { console.error(e); showLoading('Lỗi khởi động 3D: ' + (e.message || e), true); });
window.__t3d = S;
window.__t3dOnline = Online;
