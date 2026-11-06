/**
 * ============================================================
 * PKM WORLD (client) — khu chờ dạng bản đồ, thay cho danh sách 2 tab
 * ============================================================
 * Cần có trước: socket.io + pkm_presence.js (dùng chung 1 socket) +
 *               pkm_world_art.js (vẽ cảnh).
 * Server tương ứng: pkm_world_server.js (nó quyết định có những phòng nào).
 *
 * Gọi:   PkmWorld.start({ root, onPickPlayer(playerId, name), onToast(msg) })
 *        PkmWorld.stop()      // khi ghép được trận / rời trang
 *
 * - Sảnh chung ngoài trời có các cổng dẫn vào hội quán (Đất / Nước / Lửa).
 * - Đi bằng phím mũi tên/WASD hoặc chạm vào bản đồ.
 * - Chạm vào bạn khác -> thẻ nhỏ có nút "Thách đấu" (gọi onPickPlayer).
 * - Bước vào cổng để đổi phòng, hoặc bấm "Đổi phòng".
 * - Hình đại diện = Pokémon trong kho (nút "Đổi Pokémon" để chọn con khác).
 * ============================================================
 */
window.PkmWorld = (() => {
  // PHẢI khớp với pkm_world_server.js
  const W = 960, H = 640;
  const HALL = "__hall";
  const SPEED = 130, SEND_MS = 110;
  const EMOTES = ["👋", "❤️", "😄", "👍", "❓", "⚔️"];
  const STATUS_ICON = { in_match: "⚔️", searching: "🔍", busy: "⏳" };
  const STATUS_TEXT = { idle: "Đang rảnh", in_match: "Đang đấu", searching: "Đang tìm trận", busy: "Đang bận" };
  const THEME_ICON = { hall: "🏛️", earth: "🌿", water: "💧", fire: "🔥" };
  const spriteUrl = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const Art = () => window.PkmWorldArt;

  let opts = {}, P = null, sock = null, root = null, cv = null, g = null, ui = {};
  let running = false, raf = 0, lastT = 0, joinSeq = 0, joinTimer = 0, roomsTimer = 0;
  let roomKey = null, mySid = null;
  const me = { x: W / 2, y: H - 130, dir: 1, moving: false, pkmId: 0, name: "", emo: "", emoT: 0 };
  const others = new Map();            // sid -> người chơi khác
  let target = null, portals = [], roomsInfo = [], portalCooldown = 0;
  let zoom = 1, dpr = 1, camX = 0, camY = 0, cssW = 0, cssH = 0, fade = 0;
  let lastSent = 0, sentX = -1, sentY = -1;
  const keys = {};
  const imgs = new Map();

  const toast = m => { if (opts.onToast) opts.onToast(m); else console.log("[PkmWorld]", m); };
  const info = k => roomsInfo.find(r => r.key === k);
  const roomLabel = k => k === HALL ? "Sảnh chung" : ((info(k) && info(k).label) || k);
  const bounds = () => Art().bounds(roomKey === HALL);
  const spec = () => {
    const i = info(roomKey) || {};
    return { hall: roomKey === HALL, theme: i.theme || "earth", label: i.label || "", rooms: roomsInfo };
  };

  /* ===================== GIAO DIỆN (DOM) ===================== */
  function injectCss() {
    if (document.getElementById("pw-style")) return;
    const s = document.createElement("style");
    s.id = "pw-style";
    s.textContent = `
    #world-root{width:100%;max-width:720px;flex:1;min-height:0;display:flex;flex-direction:column;gap:8px;font-family:'Be Vietnam Pro',system-ui,sans-serif}
    .pw-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap;color:#fff;font-size:13px}
    .pw-room{font-weight:900;color:#ffcb05;font-size:15px}
    .pw-count{color:#9fb0d8;font-size:12px;flex:1}
    .pw-btn{background:rgba(255,255,255,.08);border:1px solid rgba(255,203,5,.4);color:#fff;border-radius:14px;padding:6px 12px;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit}
    .pw-btn:active{background:rgba(255,203,5,.25)}
    .pw-stage{position:relative;flex:1;min-height:200px;border:2px solid rgba(255,203,5,.35);border-radius:12px;overflow:hidden;background:#0a0c16}
    .pw-stage canvas{width:100%;height:100%;display:block;touch-action:none}
    .pw-card{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);background:#161a2e;border:2px solid #ffcb05;border-radius:14px;padding:10px 14px;color:#fff;text-align:center;display:none;min-width:190px;font-size:13px}
    .pw-card .nm{font-weight:900;font-size:15px}
    .pw-card .sub{color:#9fb0d8;font-size:11.5px;margin:2px 0 8px}
    .pw-card button{border:none;border-radius:14px;padding:7px 14px;font-weight:800;font-size:12px;cursor:pointer;font-family:inherit;margin:0 3px}
    .pw-card .go{background:linear-gradient(135deg,#ffcb05,#ff9500);color:#000}
    .pw-card .go:disabled{background:#444;color:#888;cursor:not-allowed}
    .pw-card .x{background:rgba(255,255,255,.1);color:#ddd}
    .pw-list{position:absolute;right:8px;top:8px;background:rgba(22,26,46,.96);border:2px solid #ffcb05;border-radius:12px;padding:6px;max-height:70%;overflow-y:auto;display:none;min-width:190px}
    .pw-list button{display:flex;justify-content:space-between;gap:14px;width:100%;background:none;border:none;color:#fff;padding:8px;border-radius:8px;font-size:13px;cursor:pointer;font-family:inherit;text-align:left}
    .pw-list button:active,.pw-list button.cur{background:rgba(255,203,5,.2)}
    .pw-list .n{color:#9fb0d8;font-size:12px}
    .pw-emotes{display:flex;justify-content:center;gap:6px}
    .pw-emotes button{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.15);border-radius:12px;font-size:18px;padding:4px 10px;cursor:pointer}
    .pw-hint{color:#7c89b0;font-size:11.5px;text-align:center}`;
    document.head.appendChild(s);
  }

  function buildUI() {
    injectCss();
    root.innerHTML = `
      <div class="pw-top">
        <span class="pw-room">Đang vào...</span><span class="pw-count"></span>
        <button class="pw-btn" data-a="rooms">🚪 Đổi phòng</button>
        <button class="pw-btn" data-a="skin">🔄 Đổi Pokémon</button>
      </div>
      <div class="pw-stage"><canvas></canvas><div class="pw-card"></div><div class="pw-list"></div></div>
      <div class="pw-emotes">${EMOTES.map(e => `<button data-e="${e}">${e}</button>`).join("")}</div>
      <div class="pw-hint">Chạm để di chuyển · chạm vào bạn khác để thách đấu · bước vào cổng để sang phòng khác</div>`;
    cv = root.querySelector("canvas");
    g = cv.getContext("2d");
    ui = {
      room: root.querySelector(".pw-room"), count: root.querySelector(".pw-count"),
      card: root.querySelector(".pw-card"), list: root.querySelector(".pw-list"),
    };
    root.querySelector('[data-a="rooms"]').onclick = toggleRooms;
    root.querySelector('[data-a="skin"]').onclick = nextSkin;
    root.querySelectorAll("[data-e]").forEach(b => b.onclick = () => emote(b.dataset.e));
  }

  function updateTop() {
    const i = info(roomKey);
    ui.room.textContent = roomKey ? ((THEME_ICON[roomKey === HALL ? "hall" : (i && i.theme)] || "🚪") + " " + roomLabel(roomKey)) : "Đang vào...";
    ui.count.textContent = roomKey ? (others.size + 1) + " người trong phòng" : "";
  }

  /* ===================== HÌNH ẢNH / AVATAR ===================== */
  function getImg(id) {
    if (!id) return null;
    let e = imgs.get(id);
    if (!e) {
      e = { img: new Image(), ok: false };
      e.img.onload = () => { e.ok = true; };
      e.img.src = spriteUrl(id);
      imgs.set(id, e);
    }
    return e.ok ? e.img : null;
  }
  function inventory() { try { return JSON.parse(localStorage.getItem("pkm_inventory")) || []; } catch (e) { return []; } }
  function pickAvatar() {
    const inv = inventory();
    const saved = Number(localStorage.getItem("pkm_world_avatar"));
    if (saved && inv.some(p => p.id === saved)) return saved;
    return inv[0] ? inv[0].id : 0;
  }
  function nextSkin() {
    const inv = inventory();
    if (!inv.length) return toast("Bạn chưa có Pokémon nào — vào Kho đồ trước đã!");
    const i = inv.findIndex(p => p.id === me.pkmId);
    const nxt = inv[(i + 1) % inv.length];
    me.pkmId = nxt.id;
    localStorage.setItem("pkm_world_avatar", nxt.id);
    if (sock && sock.connected) sock.emit("world:avatar", { pkmId: nxt.id });
  }

  /* ===================== MẠNG ===================== */
  function wire() {
    if (sock._pkmWorldWired) return;
    sock._pkmWorldWired = true;
    sock.on("world:enter", m => { if (!running || m.sid === mySid) return; addOther(m); updateTop(); });
    sock.on("world:leave", d => { if (!running) return; others.delete(d.sid); if (ui.card && ui.card.dataset.sid == d.sid) hideCard(); updateTop(); });
    sock.on("world:tick", arr => {
      if (!running) return;
      for (const [sid, x, y, dir] of arr) {
        const o = others.get(sid);
        if (o) { o.tx = x; o.ty = y; o.dir = dir; }
      }
    });
    sock.on("world:status", d => { const o = others.get(d.sid); if (o) o.status = d.status; });
    sock.on("world:avatar", d => { const o = others.get(d.sid); if (o) o.pkmId = d.pkmId; });
    sock.on("world:emote", d => {
      if (d.sid === mySid) { me.emo = d.t; me.emoT = 2.5; return; }
      const o = others.get(d.sid); if (o) { o.emo = d.t; o.emoT = 2.5; }
    });
    // Rớt mạng rồi nối lại -> tự vào lại đúng phòng cũ
    sock.on("connect", () => { if (running && roomKey) join(roomKey, { x: me.x, y: me.y }); });
  }

  function addOther(m) {
    others.set(m.sid, {
      sid: m.sid, playerId: m.playerId, name: m.name, className: m.className, pkmId: m.pkmId,
      x: m.x, y: m.y, tx: m.x, ty: m.y, dir: m.dir || 1, moving: false,
      status: m.status || "idle", emo: "", emoT: 0,
    });
  }

  // key rỗng = để server chọn phòng mặc định
  function join(key, spawn, tries = 0) {
    const seq = ++joinSeq;
    sock.emit("world:join", { room: key || "", x: spawn.x, y: spawn.y, pkmId: me.pkmId }, ack => {
      if (seq !== joinSeq || !running) return;
      if (!ack || !ack.ok) {
        if (ack && ack.reason === "no_hello" && tries < 8) return void setTimeout(() => { if (running && seq === joinSeq) join(key, spawn, tries + 1); }, 600);
        if (ack && ack.reason === "full") toast("Phòng này đang đầy, thử phòng khác nhé!");
        if (!roomKey && key !== HALL) join(HALL, { x: W / 2, y: H - 130 });
        return;
      }
      clearTimeout(joinTimer);
      if (ack.rooms) roomsInfo = ack.rooms;
      roomKey = ack.room; mySid = ack.you.sid;
      me.x = ack.you.x; me.y = ack.you.y; target = null;
      others.clear();
      ack.members.forEach(m => { if (m.sid !== mySid) addOther(m); });
      portalCooldown = performance.now() + 1500;
      fade = 1;
      hideCard(); buildPortals(); updateTop();
    });
  }

  function enterRoom(key) {
    if (!roomKey || key === roomKey) return;
    let spawn = { x: W / 2, y: H - 150 };
    if (key === HALL) {
      // Ra sảnh: đứng ngay trước cửa của hội quán vừa rời
      const b = Art().hallLayout(roomsInfo).buildings.find(x => x.key === roomKey);
      spawn = b ? { x: b.cx, y: Art().DOOR_Y + 66 } : { x: W / 2, y: H - 130 };
    }
    join(key, spawn);
  }

  function refreshRooms(cb) {
    if (!sock || !sock.connected) return;
    sock.emit("world:rooms", {}, ack => {
      if (!running) return;
      roomsInfo = (ack && ack.rooms) || roomsInfo;
      if (roomKey === HALL) buildPortals();
      updateTop();
      if (cb) cb();
    });
  }

  function emote(t) {
    if (!sock || !sock.connected || !roomKey) return;
    sock.emit("world:emote", { t });
  }

  /* ===================== CỔNG ===================== */
  function buildPortals() {
    if (roomKey === HALL) {
      const lay = Art().hallLayout(roomsInfo);
      portals = lay.buildings.map(b => ({ x: b.cx, y: lay.doorY, target: b.key, label: "", count: (info(b.key) || {}).count || 0, below: true }));
    } else {
      portals = [{ x: W / 2, y: H - 52, target: HALL, label: "Ra sảnh", count: null }];
    }
  }

  /* ===================== VÒNG LẶP ===================== */
  function update(dt) {
    const B = bounds();
    const dx = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0);
    const dy = (keys.arrowdown || keys.s ? 1 : 0) - (keys.arrowup || keys.w ? 1 : 0);
    let vx = 0, vy = 0;
    if (dx || dy) { target = null; const n = Math.hypot(dx, dy); vx = dx / n; vy = dy / n; }
    else if (target) {
      const ex = target.x - me.x, ey = target.y - me.y, d = Math.hypot(ex, ey);
      if (d < 4) target = null; else { vx = ex / d; vy = ey / d; }
    }
    me.moving = !!(vx || vy) && !!roomKey;
    if (me.moving) {
      me.x = clamp(me.x + vx * SPEED * dt, B.x0, B.x1);
      me.y = clamp(me.y + vy * SPEED * dt, B.y0, B.y1);
      if (vx > 0.1) me.dir = 1; else if (vx < -0.1) me.dir = -1;
    }
    // Gửi vị trí (chỉ khi đổi chỗ), thưa theo SEND_MS
    const now = performance.now();
    if (roomKey && sock.connected && now - lastSent > SEND_MS && (Math.abs(me.x - sentX) > 0.5 || Math.abs(me.y - sentY) > 0.5)) {
      lastSent = now; sentX = me.x; sentY = me.y;
      sock.emit("world:move", { x: Math.round(me.x), y: Math.round(me.y), dir: me.dir });
    }
    if (me.emoT > 0) me.emoT -= dt;
    // Người khác: trượt mượt về vị trí server báo
    const k = 1 - Math.exp(-dt * 12);
    others.forEach(o => {
      o.x += (o.tx - o.x) * k; o.y += (o.ty - o.y) * k;
      o.moving = Math.hypot(o.tx - o.x, o.ty - o.y) > 1.5;
      if (o.emoT > 0) o.emoT -= dt;
    });
    // Bước vào cổng
    if (now > portalCooldown) {
      for (const p of portals) {
        const ax = (me.x - p.x) / 28, ay = (me.y - p.y) / 16;
        if (ax * ax + ay * ay < 1) { portalCooldown = now + 1500; enterRoom(p.target); break; }
      }
    }
    if (fade > 0) fade = Math.max(0, fade - dt * 3);
  }

  function resize() {
    const r = cv.getBoundingClientRect();
    cssW = r.width; cssH = r.height;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.max(1, Math.round(cssW * dpr)); cv.height = Math.max(1, Math.round(cssH * dpr));
    zoom = clamp(cssW / 480, 1, 2.2);
  }

  function draw(t) {
    if (cv.clientWidth !== Math.round(cssW) || cv.clientHeight !== Math.round(cssH)) resize();
    const viewW = cssW / zoom, viewH = cssH / zoom;
    camX = viewW >= W ? (W - viewW) / 2 : clamp(me.x - viewW / 2, 0, W - viewW);
    camY = viewH >= H ? (H - viewH) / 2 : clamp(me.y - viewH / 2, 0, H - viewH);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = "#0a0c16"; g.fillRect(0, 0, cv.width, cv.height);

    if (roomKey) {
      g.setTransform(dpr * zoom, 0, 0, dpr * zoom, -camX * dpr * zoom, -camY * dpr * zoom);
      const sp = spec();
      Art().draw(g, t, sp);
      g.imageSmoothingEnabled = false;
      drawPortals(t);
      [me, ...others.values()].sort((a, b) => a.y - b.y).forEach(e => drawMon(e, t, e === me));
      if (target) { g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 2; g.beginPath(); g.arc(target.x, target.y, 6, 0, 7); g.stroke(); }
      Art().over(g, t, sp);
    }
    // ánh sáng mờ dần ở viền màn hình
    g.setTransform(1, 0, 0, 1, 0, 0);
    const cx = cv.width / 2, cy = cv.height / 2, vg = g.createRadialGradient(cx, cy, Math.min(cx, cy) * 0.55, cx, cy, Math.hypot(cx, cy));
    vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.38)");
    g.fillStyle = vg; g.fillRect(0, 0, cv.width, cv.height);
    if (fade > 0) { g.fillStyle = `rgba(0,0,0,${fade})`; g.fillRect(0, 0, cv.width, cv.height); }
  }

  function drawPortals(t) {
    portals.forEach(p => {
      const pulse = Math.sin(t * 3);
      g.save(); g.translate(p.x, p.y);
      g.fillStyle = "rgba(255,230,140,.22)"; g.beginPath(); g.ellipse(0, 0, 30, 16, 0, 0, 7); g.fill();
      g.lineWidth = 3; g.strokeStyle = "#ffe08a"; g.globalAlpha = 0.55 + 0.35 * pulse;
      g.beginPath(); g.ellipse(0, 0, 25 + 2 * pulse, 13, 0, 0, 7); g.stroke(); g.globalAlpha = 1;
      g.textAlign = "center";
      if (p.label) { g.fillStyle = "#fff"; g.font = "bold 12px system-ui"; g.fillText(p.label, 0, -22); }
      if (p.count != null) {
        const txt = "👥 " + p.count, w = g.measureText(txt).width + 12;
        g.font = "bold 10.5px system-ui";
        g.fillStyle = "rgba(0,0,0,.6)"; g.fillRect(-w / 2 - 2, 20, w + 4, 15);
        g.fillStyle = "#fff3c4"; g.fillText(txt, 0, 31);
      }
      g.restore();
    });
  }

  function drawMon(e, t, isMe) {
    const bob = e.moving ? Math.sin(t * 14) * 2 : 0;
    g.fillStyle = "rgba(0,0,0,.28)"; g.beginPath(); g.ellipse(e.x, e.y + 2, 14, 5, 0, 0, 7); g.fill();
    if (isMe) { g.strokeStyle = "rgba(255,226,122,.85)"; g.lineWidth = 2; g.beginPath(); g.ellipse(e.x, e.y + 2, 17, 7, 0, 0, 7); g.stroke(); }
    const img = getImg(e.pkmId);
    g.save(); g.translate(e.x, e.y + bob);
    if (e.dir === 1) g.scale(-1, 1);           // sprite gốc nhìn về bên trái
    if (img) g.drawImage(img, -24, -44, 48, 48);
    else { g.fillStyle = isMe ? "#ffcb05" : "#7fb5ff"; g.beginPath(); g.arc(0, -16, 14, 0, 7); g.fill(); g.fillStyle = "#222"; g.beginPath(); g.arc(4, -19, 2, 0, 7); g.arc(-4, -19, 2, 0, 7); g.fill(); }
    g.restore();
    // tên + biểu tượng trạng thái
    const icon = !isMe && STATUS_ICON[e.status] ? " " + STATUS_ICON[e.status] : "";
    const label = (e.name || "") + icon;
    g.font = "bold 11px system-ui"; g.textAlign = "center";
    const w = g.measureText(label).width + 10, ly = e.y + bob - 50;
    g.fillStyle = "rgba(0,0,0,.62)"; g.fillRect(e.x - w / 2, ly - 11, w, 15);
    g.fillStyle = isMe ? "#ffe27a" : "#fff"; g.fillText(label, e.x, ly);
    if (e.emoT > 0) {
      g.fillStyle = "#fff"; g.beginPath(); g.arc(e.x + 22, ly - 18, 13, 0, 7); g.fill();
      g.font = "16px system-ui"; g.fillStyle = "#222"; g.fillText(e.emo, e.x + 22, ly - 12);
    }
  }

  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    try { update(dt); draw(now / 1000); } catch (e) { console.error("[PkmWorld]", e); }
    raf = requestAnimationFrame(loop);
  }

  /* ===================== ĐIỀU KHIỂN ===================== */
  function onKeyDown(e) {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    keys[e.key.toLowerCase()] = 1;
    if (e.key.startsWith("Arrow")) e.preventDefault();
  }
  function onKeyUp(e) { delete keys[e.key.toLowerCase()]; }
  function onPointer(e) {
    if (!roomKey) return;
    const B = bounds(), r = cv.getBoundingClientRect();
    const wx = (e.clientX - r.left) / zoom + camX, wy = (e.clientY - r.top) / zoom + camY;
    ui.list.style.display = "none";
    let hit = null, best = 30;
    others.forEach(o => { const d = Math.hypot(o.x - wx, (o.y - 20) - wy); if (d < best) { best = d; hit = o; } });
    if (hit) return showCard(hit);
    hideCard();
    target = { x: clamp(wx, B.x0, B.x1), y: clamp(wy, B.y0, B.y1) };
  }

  function showCard(o) {
    const idle = o.status === "idle";
    ui.card.dataset.sid = o.sid;
    ui.card.innerHTML = `<div class="nm"></div><div class="sub"></div>
      <button class="go" ${idle ? "" : "disabled"}>⚔️ Thách đấu</button><button class="x">Đóng</button>`;
    ui.card.querySelector(".nm").textContent = o.name;
    ui.card.querySelector(".sub").textContent = (o.className ? "Lớp " + o.className + " · " : "") + (STATUS_TEXT[o.status] || "");
    ui.card.querySelector(".x").onclick = hideCard;
    ui.card.querySelector(".go").onclick = () => { hideCard(); if (opts.onPickPlayer) opts.onPickPlayer(o.playerId, o.name); };
    ui.card.style.display = "block";
  }
  function hideCard() { if (ui.card) { ui.card.style.display = "none"; delete ui.card.dataset.sid; } }

  function toggleRooms() {
    if (ui.list.style.display === "block") { ui.list.style.display = "none"; return; }
    hideCard();
    refreshRooms(renderRoomList);
    renderRoomList();
    ui.list.style.display = "block";
  }
  function renderRoomList() {
    ui.list.innerHTML = roomsInfo.map(r =>
      `<button data-k="${String(r.key).replace(/"/g, "&quot;")}" class="${r.key === roomKey ? "cur" : ""}"><span>${THEME_ICON[r.theme] || "🚪"} ${r.label}</span><span class="n">${r.count}</span></button>`).join("")
      || '<div style="color:#9fb0d8;font-size:12px;padding:8px">Đang tải...</div>';
    ui.list.querySelectorAll("button").forEach(b => b.onclick = () => { ui.list.style.display = "none"; enterRoom(b.dataset.k); });
  }

  /* ===================== START / STOP ===================== */
  function start(o) {
    if (running) return;
    opts = o || {};
    P = window.PkmPresence;
    root = opts.root;
    if (!P || !root || !window.PkmWorldArt) { console.error("PkmWorld: thiếu PkmPresence, PkmWorldArt hoặc root"); return; }
    buildUI();
    running = true; roomKey = null; mySid = null; others.clear();
    me.name = P.getName(); me.pkmId = pickAvatar();
    sock = P.connect();
    wire();
    resize();
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("resize", resize);
    cv.addEventListener("pointerdown", onPointer);

    const go = () => join("", { x: W / 2, y: H - 130 });   // server chọn phòng mặc định
    if (sock.connected) go(); else sock.once("connect", go);
    clearTimeout(joinTimer);
    joinTimer = setTimeout(() => { if (running && !roomKey) toast("Chưa vào được thế giới — kiểm tra server đã cập nhật pkm_world_server.js chưa."); }, 9000);
    roomsTimer = setInterval(() => refreshRooms(), 6000);
    lastT = performance.now();
    raf = requestAnimationFrame(loop);
  }

  function stop() {
    if (!running) return;
    running = false;
    cancelAnimationFrame(raf); clearTimeout(joinTimer); clearInterval(roomsTimer);
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("resize", resize);
    if (cv) cv.removeEventListener("pointerdown", onPointer);
    if (sock && sock.connected) sock.emit("world:leave");
    roomKey = null; mySid = null; others.clear();
  }

  return { start, stop };
})();