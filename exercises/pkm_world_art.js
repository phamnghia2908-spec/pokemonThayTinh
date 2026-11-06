/**
 * ============================================================
 * PKM WORLD ART — vẽ cảnh cho pkm_world.js (toàn bộ vẽ bằng canvas, không cần ảnh)
 * ============================================================
 * - Sảnh chung ngoài trời: sân lát đá, đài phun nước, cây, đèn, các hội quán.
 * - Bên trong: hội quán ĐẤT (rừng/đá/rêu), NƯỚC (hồ sen/thác), LỬA (dung nham/lò than).
 * - Nền tĩnh được vẽ 1 lần vào canvas đệm (nhẹ cho điện thoại); chỉ phần
 *   chuyển động (nước, lửa, đom đóm...) vẽ lại mỗi khung hình.
 *
 * API:  PkmWorldArt.draw(g, t, spec)      // nền + hiệu ứng, vẽ TRƯỚC nhân vật
 *       PkmWorldArt.over(g, t, spec)      // hạt bay (đom đóm, tàn lửa...), vẽ SAU nhân vật
 *       PkmWorldArt.hallLayout(rooms)     // vị trí các cổng ở sảnh
 *       PkmWorldArt.bounds(isHall)        // vùng đi lại được
 *   spec = { hall: bool, theme: "earth"|"water"|"fire", label: "...", rooms: [...] }
 * ============================================================
 */
window.PkmWorldArt = (() => {
  const W = 960, H = 640, TAU = Math.PI * 2, S = 2;
  const DOOR_Y = 246;                      // chân cổng ở sảnh
  const FX = 480, FY = 440;                // đài phun nước

  const TH = {
    earth: { wall: "#4d3a27", wall2: "#6b5238", floor1: "#9b8359", floor2: "#8c744d", trim: "#d2a84e", roof: "#3f8a3e", roof2: "#2c6a2e", door: "#5a3a22", glass: "#f6e6a4" },
    water: { wall: "#cfe3f1", wall2: "#eaf5fc", floor1: "#c4e0f1", floor2: "#b3d5ea", trim: "#f2d36b", roof: "#2c77bd", roof2: "#1f5c9a", door: "#1d4e89", glass: "#c9efff" },
    fire:  { wall: "#2c1416", wall2: "#4b2224", floor1: "#2f2629", floor2: "#272024", trim: "#ffb43a", roof: "#b8281f", roof2: "#8a1c16", door: "#2a0d0a", glass: "#ffa24a" },
  };
  const themeOf = t => TH[t] || TH.earth;

  /* ---------- tiện ích vẽ ---------- */
  function rr(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function glow(g, x, y, r, c0) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, c0); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(a) {
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function shadow(g, x, y, rx, ry, a = 0.25) { g.fillStyle = `rgba(0,0,0,${a})`; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); }

  function flame(g, x, y, s, t, seed) {
    const fl = 1 + 0.12 * Math.sin(t * 9 + seed) + 0.08 * Math.sin(t * 14.3 + seed * 2), sw = Math.sin(t * 5 + seed) * 2 * s;
    g.save();
    g.globalCompositeOperation = "lighter"; glow(g, x, y - 12 * s, 38 * s, "rgba(255,140,40,.38)");
    g.globalCompositeOperation = "source-over";
    [["#ff4d12", 1, 1], ["#ff9d22", 0.72, 0.8], ["#ffe27a", 0.42, 0.58]].forEach(([c, k, hk]) => {
      const w = 10 * s * k, h = 30 * s * fl * hk;
      g.fillStyle = c; g.beginPath(); g.moveTo(x - w, y);
      g.bezierCurveTo(x - w * 1.25, y - h * 0.45, x + sw * 0.4, y - h * 0.55, x + sw, y - h);
      g.bezierCurveTo(x + w * 0.4, y - h * 0.55, x + w * 1.25, y - h * 0.45, x + w, y);
      g.closePath(); g.fill();
    });
    g.restore();
  }

  /* ---------- bố cục sảnh ---------- */
  function hallLayout(rooms) {
    const list = (rooms || []).filter(r => r.theme !== "hall");
    const n = Math.max(1, list.length), margin = 70, gap = 18;
    const bw = Math.min(210, (W - margin * 2 - gap * (n - 1)) / n);
    const x0 = (W - (bw * n + gap * (n - 1))) / 2 + bw / 2;
    return {
      doorY: DOOR_Y,
      buildings: list.map((r, i) => ({ key: r.key, label: r.label, theme: r.theme, cx: x0 + i * (bw + gap), w: bw })),
    };
  }
  function bounds(isHall) { return isHall ? { x0: 24, x1: W - 24, y0: 240, y1: H - 24 } : { x0: 90, x1: W - 90, y0: 72, y1: H - 24 }; }

  /* ===================================================================
     SẢNH NGOÀI TRỜI
     =================================================================== */
  function cobble(g, r, clip, bx, by, bw, bh, base) {
    g.save(); clip(); g.clip();
    g.fillStyle = base; g.fillRect(bx, by, bw, bh);
    const sh = 14, sw = 24;
    for (let yy = by, row = 0; yy < by + bh; yy += sh, row++) {
      for (let xx = bx - (row % 2 ? sw / 2 : 0); xx < bx + bw; xx += sw) {
        const dark = r() < 0.5;
        g.fillStyle = dark ? `rgba(110,90,55,${0.05 + r() * 0.10})` : `rgba(255,248,225,${0.06 + r() * 0.12})`;
        rr(g, xx + 1, yy + 1, sw - 2, sh - 2, 3); g.fill();
      }
    }
    g.restore();
  }

  function tree(g, x, y, s, pal) {
    shadow(g, x, y + 2, 24 * s, 8 * s);
    g.fillStyle = "#6b4a2f"; rr(g, x - 5 * s, y - 32 * s, 10 * s, 34 * s, 3); g.fill();
    [[0, -50, 30, pal[0]], [-9, -58, 22, pal[1]], [10, -54, 20, pal[1]], [-10, -66, 11, pal[2]]].forEach(([dx, dy, rad, c]) => {
      g.fillStyle = c; g.beginPath(); g.arc(x + dx * s, y + dy * s, rad * s, 0, TAU); g.fill();
    });
  }
  function bush(g, x, y, s, c1, c2) {
    shadow(g, x, y + 2, 20 * s, 6 * s, 0.2);
    [[-10, -8, 11, c1], [10, -8, 11, c1], [0, -14, 13, c2]].forEach(([dx, dy, rad, c]) => { g.fillStyle = c; g.beginPath(); g.arc(x + dx * s, y + dy * s, rad * s, 0, TAU); g.fill(); });
  }
  function lampPost(g, x, y) {
    shadow(g, x, y + 2, 10, 4);
    g.fillStyle = "#2b2f3a"; g.fillRect(x - 2, y - 52, 4, 52); g.fillRect(x - 6, y - 4, 12, 4);
    g.fillStyle = "#f6df9a"; rr(g, x - 8, y - 70, 16, 20, 4); g.fill();
    g.strokeStyle = "#2b2f3a"; g.lineWidth = 2; rr(g, x - 8, y - 70, 16, 20, 4); g.stroke();
    g.fillStyle = "#2b2f3a"; g.beginPath(); g.moveTo(x - 11, y - 70); g.lineTo(x, y - 80); g.lineTo(x + 11, y - 70); g.fill();
  }
  function flowerBed(g, x, y, r, cols) {
    shadow(g, x, y + 6, 46, 14, 0.2);
    g.fillStyle = "#7a5a3a"; g.beginPath(); g.ellipse(x, y + 2, 44, 16, 0, 0, TAU); g.fill();
    g.fillStyle = "#4f9a43"; g.beginPath(); g.ellipse(x, y - 2, 40, 13, 0, 0, TAU); g.fill();
    for (let i = 0; i < 22; i++) {
      const a = r() * TAU, d = Math.sqrt(r()), fx = x + Math.cos(a) * 36 * d, fy = y - 3 + Math.sin(a) * 10 * d;
      g.fillStyle = cols[i % cols.length]; g.beginPath(); g.arc(fx, fy, 3, 0, TAU); g.fill();
      g.fillStyle = "#fff6b0"; g.beginPath(); g.arc(fx, fy, 1.1, 0, TAU); g.fill();
    }
  }
  function bench(g, x, y) {
    shadow(g, x, y + 4, 34, 7, 0.2);
    g.fillStyle = "#5d4129"; g.fillRect(x - 28, y - 4, 5, 12); g.fillRect(x + 23, y - 4, 5, 12);
    g.fillStyle = "#a9763f"; rr(g, x - 32, y - 14, 64, 10, 3); g.fill();
    g.fillStyle = "#c18d52"; rr(g, x - 32, y - 14, 64, 4, 2); g.fill();
    g.fillStyle = "#8a5c30"; rr(g, x - 30, y - 28, 60, 10, 3); g.fill();
  }

  function ornament(g, theme, cx, y, th, r) {
    if (theme === "earth") {
      [[-16, 0, 9], [0, -6, 12], [16, 0, 9]].forEach(([dx, dy, rad], i) => { g.fillStyle = i === 1 ? "#5fb552" : "#3f8a3e"; g.beginPath(); g.arc(cx + dx, y + dy, rad, 0, TAU); g.fill(); });
    } else if (theme === "water") {
      g.fillStyle = "#7fd0f5";
      [-1, 0, 1].forEach(k => { g.beginPath(); g.moveTo(cx + k * 16 - 7, y + 4); g.quadraticCurveTo(cx + k * 16 - 2, y - 22 + Math.abs(k) * 8, cx + k * 16 + 7, y - 8 + Math.abs(k) * 6); g.quadraticCurveTo(cx + k * 16 + 8, y, cx + k * 16 + 7, y + 4); g.fill(); });
    } else {
      g.fillStyle = "#ff7a22";
      [-1, 0, 1].forEach(k => { g.beginPath(); g.moveTo(cx + k * 16 - 8, y + 4); g.lineTo(cx + k * 16, y - 26 + Math.abs(k) * 9); g.lineTo(cx + k * 16 + 8, y + 4); g.fill(); });
      g.fillStyle = "#ffd05a";
      [-1, 0, 1].forEach(k => { g.beginPath(); g.moveTo(cx + k * 16 - 4, y + 4); g.lineTo(cx + k * 16, y - 14 + Math.abs(k) * 6); g.lineTo(cx + k * 16 + 4, y + 4); g.fill(); });
    }
  }

  function building(g, b, r, anim) {
    const th = themeOf(b.theme), x = b.cx - b.w / 2, w = b.w;
    const yTop = 20, yEave = 100, yBase = DOOR_Y - 14, hW = yBase - yEave;
    shadow(g, b.cx, yBase + 8, w / 2 + 16, 12, 0.24);

    // tường
    let gr = g.createLinearGradient(0, yEave, 0, yBase);
    gr.addColorStop(0, th.wall2); gr.addColorStop(1, th.wall);
    g.fillStyle = gr; rr(g, x + 8, yEave - 6, w - 16, hW + 6, 5); g.fill();
    g.save(); rr(g, x + 8, yEave - 6, w - 16, hW + 6, 5); g.clip();
    if (b.theme === "water") {
      g.strokeStyle = "rgba(44,119,189,.30)"; g.lineWidth = 2;
      for (let yy = yEave + 12; yy < yBase; yy += 15) { g.beginPath(); for (let xx = x + 8; xx <= x + w - 8; xx += 4) { const yv = yy + Math.sin((xx + yy) * 0.16) * 3; xx === x + 8 ? g.moveTo(xx, yv) : g.lineTo(xx, yv); } g.stroke(); }
    } else if (b.theme === "fire") {
      g.strokeStyle = "rgba(0,0,0,.4)"; g.lineWidth = 1.5;
      for (let yy = yEave, k = 0; yy < yBase; yy += 14, k++) { g.beginPath(); g.moveTo(x + 8, yy); g.lineTo(x + w - 8, yy); g.stroke(); for (let xx = x + 8 + (k % 2) * 14; xx < x + w - 8; xx += 28) { g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx, yy + 14); g.stroke(); } }
      glow(g, b.cx, yBase, w * 0.5, "rgba(255,110,30,.22)");
    } else {
      g.strokeStyle = "rgba(0,0,0,.28)"; g.lineWidth = 1.5;
      for (let xx = x + 8; xx < x + w - 8; xx += 18) { g.beginPath(); g.moveTo(xx, yEave); g.lineTo(xx, yBase); g.stroke(); }
      g.fillStyle = "rgba(124,190,70,.38)";
      for (let i = 0; i < 12; i++) { g.beginPath(); g.arc(x + 8 + r() * (w - 16), yBase - 4 - r() * 34, 5 + r() * 8, 0, TAU); g.fill(); }
    }
    g.restore();
    g.fillStyle = "rgba(0,0,0,.28)"; g.fillRect(x + 8, yBase - 10, w - 16, 10);
    g.fillStyle = th.trim; rr(g, x + 4, yEave - 8, 10, hW + 10, 3); g.fill(); rr(g, x + w - 14, yEave - 8, 10, hW + 10, 3); g.fill();

    // cửa sổ
    const ww = 22, wh = 28, wy = yEave + 24;
    [x + w * 0.17, x + w * 0.83 - ww].forEach(wx => {
      g.fillStyle = th.trim; rr(g, wx - 3, wy - 3, ww + 6, wh + 6, 4); g.fill();
      g.fillStyle = th.glass; rr(g, wx, wy, ww, wh, 3); g.fill();
      if (b.theme === "fire") glow(g, wx + ww / 2, wy + wh / 2, 26, "rgba(255,150,50,.4)");
      g.strokeStyle = "rgba(60,40,20,.65)"; g.lineWidth = 2; g.beginPath(); g.moveTo(wx + ww / 2, wy); g.lineTo(wx + ww / 2, wy + wh); g.moveTo(wx, wy + wh / 2); g.lineTo(wx + ww, wy + wh / 2); g.stroke();
    });

    // cửa chính (vòm)
    const dw = 24, dh = 50;
    g.fillStyle = th.trim; g.beginPath(); g.moveTo(b.cx - dw - 4, yBase); g.lineTo(b.cx - dw - 4, yBase - dh); g.arc(b.cx, yBase - dh, dw + 4, Math.PI, 0); g.lineTo(b.cx + dw + 4, yBase); g.fill();
    g.fillStyle = th.door; g.beginPath(); g.moveTo(b.cx - dw, yBase); g.lineTo(b.cx - dw, yBase - dh); g.arc(b.cx, yBase - dh, dw, Math.PI, 0); g.lineTo(b.cx + dw, yBase); g.fill();
    gr = g.createLinearGradient(0, yBase - dh - dw, 0, yBase);
    if (b.theme === "fire") { gr.addColorStop(0, "rgba(255,120,30,0)"); gr.addColorStop(1, "rgba(255,150,40,.85)"); }
    else if (b.theme === "water") { gr.addColorStop(0, "rgba(160,230,255,0)"); gr.addColorStop(1, "rgba(160,230,255,.75)"); }
    else { gr.addColorStop(0, "rgba(255,230,150,0)"); gr.addColorStop(1, "rgba(255,230,150,.55)"); }
    g.fillStyle = gr; g.beginPath(); g.moveTo(b.cx - dw, yBase); g.lineTo(b.cx - dw, yBase - dh); g.arc(b.cx, yBase - dh, dw, Math.PI, 0); g.lineTo(b.cx + dw, yBase); g.fill();
    g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 2; g.beginPath(); g.moveTo(b.cx, yBase - dh - dw); g.lineTo(b.cx, yBase); g.stroke();
    // bậc thềm
    g.fillStyle = "#d5c9a6"; rr(g, b.cx - 36, yBase, 72, 7, 2); g.fill();
    g.fillStyle = "#c2b58f"; rr(g, b.cx - 42, yBase + 7, 84, 7, 2); g.fill();

    // mái cong
    const roof = () => { g.beginPath(); g.moveTo(x - 16, yEave + 4); g.quadraticCurveTo(x + 2, yEave - 10, x + 24, yTop + 8); g.lineTo(x + w - 24, yTop + 8); g.quadraticCurveTo(x + w - 2, yEave - 10, x + w + 16, yEave + 4); g.closePath(); };
    roof(); gr = g.createLinearGradient(0, yTop, 0, yEave); gr.addColorStop(0, th.roof); gr.addColorStop(1, th.roof2); g.fillStyle = gr; g.fill();
    g.save(); roof(); g.clip(); g.strokeStyle = "rgba(0,0,0,.28)"; g.lineWidth = 2;
    for (let yy = yTop + 12, k = 0; yy < yEave + 8; yy += 10, k++) for (let xx = x - 20 + (k % 2) * 8; xx < x + w + 20; xx += 16) { g.beginPath(); g.arc(xx, yy, 8, 0.1, Math.PI - 0.1); g.stroke(); }
    g.fillStyle = "rgba(255,255,255,.10)"; g.fillRect(x, yTop, w, 6);
    g.restore();
    g.fillStyle = th.trim; g.fillRect(x - 16, yEave + 2, w + 32, 5); rr(g, x + 20, yTop + 2, w - 40, 8, 3); g.fill();
    ornament(g, b.theme, b.cx, yTop + 2, th, r);

    // bảng tên
    const label = String(b.label || "").toUpperCase(), pw = Math.min(w - 34, 156), py = yEave + 14;
    g.fillStyle = "#24170e"; rr(g, b.cx - pw / 2, py, pw, 22, 6); g.fill();
    g.strokeStyle = th.trim; g.lineWidth = 2; rr(g, b.cx - pw / 2, py, pw, 22, 6); g.stroke();
    let fs = 12; g.font = `bold ${fs}px system-ui`;
    while (g.measureText(label).width > pw - 12 && fs > 8) { fs--; g.font = `bold ${fs}px system-ui`; }
    g.fillStyle = "#fff3c4"; g.textAlign = "center"; g.fillText(label, b.cx, py + 15);

    // trang trí chân tòa nhà
    if (b.theme === "earth") { bush(g, x + 2, yBase + 8, 0.9, "#3f8a3e", "#5fb552"); bush(g, x + w - 2, yBase + 8, 0.9, "#3f8a3e", "#5fb552"); }
    if (b.theme === "water") { [x + 2, x + w - 2].forEach(px => { g.fillStyle = "#2c77bd"; rr(g, px - 9, yBase - 6, 18, 14, 4); g.fill(); g.fillStyle = "#ff9ec0"; g.beginPath(); g.arc(px, yBase - 8, 7, 0, TAU); g.fill(); g.fillStyle = "#ffd0e0"; g.beginPath(); g.arc(px, yBase - 9, 3.5, 0, TAU); g.fill(); }); }
    if (b.theme === "fire") {
      [b.cx - 48, b.cx + 48].forEach(px => { g.fillStyle = "#3a3236"; g.beginPath(); g.moveTo(px - 10, yBase - 12); g.lineTo(px + 10, yBase - 12); g.lineTo(px + 6, yBase + 6); g.lineTo(px - 6, yBase + 6); g.fill(); g.fillStyle = "#ff7a22"; g.beginPath(); g.ellipse(px, yBase - 12, 10, 3, 0, 0, TAU); g.fill(); anim.flames.push({ x: px, y: yBase - 12, s: 0.55, seed: px }); });
    }
  }

  function paintHall(g, rooms) {
    const r = rng(1234), anim = { fountain: true, lamps: [], flames: [], hall: true };
    // cỏ
    let gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#80cc6c"); gr.addColorStop(1, "#4c9a47");
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) {
      const x = r() * W, y = r() * H;
      g.strokeStyle = r() < 0.5 ? "rgba(40,110,45,.35)" : "rgba(180,235,125,.32)"; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 3, y - 3 - r() * 4); g.stroke();
    }
    for (let i = 0; i < 16; i++) glow(g, r() * W, r() * H, 70 + r() * 70, "rgba(255,255,200,.07)");

    const lay = hallLayout(rooms);
    // lối đi từ mỗi cửa xuống sân
    lay.buildings.forEach(b => {
      cobble(g, r, () => { g.beginPath(); g.rect(b.cx - 30, DOOR_Y - 14, 60, FY - (DOOR_Y - 14)); }, b.cx - 30, DOOR_Y - 14, 60, FY - (DOOR_Y - 14), "#d6c9a3");
      g.strokeStyle = "rgba(120,100,60,.5)"; g.lineWidth = 3; g.strokeRect(b.cx - 30, DOOR_Y - 14, 60, FY - (DOOR_Y - 14));
    });
    // sân lát đá hình elip
    const ell = () => { g.beginPath(); g.ellipse(FX, FY + 20, 350, 172, 0, 0, TAU); };
    shadow(g, FX, FY + 30, 358, 178, 0.18);
    cobble(g, r, ell, FX - 350, FY - 160, 700, 340, "#d8cba6");
    g.lineWidth = 7; g.strokeStyle = "#a39466"; ell(); g.stroke();
    g.lineWidth = 2; g.strokeStyle = "rgba(255,248,220,.7)"; g.beginPath(); g.ellipse(FX, FY + 20, 340, 163, 0, 0, TAU); g.stroke();
    // hoa văn la bàn quanh đài phun nước
    g.strokeStyle = "rgba(150,120,60,.55)"; g.lineWidth = 3;
    g.beginPath(); g.ellipse(FX, FY + 6, 120, 58, 0, 0, TAU); g.stroke();
    for (let i = 0; i < 16; i++) { const a = i * TAU / 16; g.beginPath(); g.moveTo(FX + Math.cos(a) * 120, FY + 6 + Math.sin(a) * 58); g.lineTo(FX + Math.cos(a) * 150, FY + 6 + Math.sin(a) * 73); g.stroke(); }

    // cây hai bên
    [[44, 300, 1.1], [48, 380, 0.95], [40, 470, 1.2], [52, 560, 1], [916, 300, 1.1], [912, 385, 1], [920, 470, 1.15], [908, 560, 0.95]]
      .forEach(([x, y, s], i) => tree(g, x, y, s, i % 4 === 1 ? ["#d9739a", "#f08fb3", "#ffc1d6"] : ["#2f7d3b", "#3c9a4a", "#6cc15d"]));
    // bụi cây quanh sân
    for (let a = 0.12; a < Math.PI - 0.12; a += 0.26) { const px = FX + Math.cos(a) * 372, py = FY + 20 + Math.sin(a) * 190; if (px > 90 && px < 870) bush(g, px, py, 0.9 + r() * 0.3, "#3a8a3f", "#58ae4d"); }
    flowerBed(g, 150, 330, r, ["#ff7aa8", "#ffd54a", "#ffffff", "#c084fc"]);
    flowerBed(g, 810, 330, r, ["#ff7aa8", "#ffd54a", "#ffffff", "#c084fc"]);

    lay.buildings.forEach(b => building(g, b, r, anim));

    // ghế, đèn
    bench(g, 300, 515); bench(g, 660, 515);
    [[170, 395], [790, 395], [310, 585], [650, 585]].forEach(([x, y]) => { lampPost(g, x, y); anim.lamps.push({ x, y: y - 60 }); });

    // đài phun nước
    shadow(g, FX, FY + 10, 92, 40, 0.28);
    g.fillStyle = "#9e978a"; g.beginPath(); g.ellipse(FX, FY + 12, 82, 40, 0, 0, TAU); g.fill();
    g.fillStyle = "#c9c3b4"; g.beginPath(); g.ellipse(FX, FY + 4, 82, 40, 0, 0, TAU); g.fill();
    gr = g.createRadialGradient(FX, FY + 2, 5, FX, FY + 2, 70); gr.addColorStop(0, "#8be0f7"); gr.addColorStop(1, "#3aa6d8");
    g.fillStyle = gr; g.beginPath(); g.ellipse(FX, FY + 4, 68, 31, 0, 0, TAU); g.fill();
    g.fillStyle = "#b9b3a4"; g.fillRect(FX - 9, FY - 34, 18, 38);
    g.fillStyle = "#d5cfc0"; g.beginPath(); g.ellipse(FX, FY - 36, 26, 10, 0, 0, TAU); g.fill();
    g.fillStyle = "#6fcbee"; g.beginPath(); g.ellipse(FX, FY - 37, 20, 7, 0, 0, TAU); g.fill();

    // biển chỉ dẫn
    g.fillStyle = "#5d4129"; g.fillRect(FX - 40, 586, 6, 26); g.fillRect(FX + 34, 586, 6, 26);
    g.fillStyle = "#a9763f"; rr(g, FX - 96, 566, 192, 34, 7); g.fill();
    g.strokeStyle = "#5d4129"; g.lineWidth = 3; rr(g, FX - 96, 566, 192, 34, 7); g.stroke();
    g.fillStyle = "#fff3c4"; g.textAlign = "center"; g.font = "bold 14px system-ui"; g.fillText("SẢNH CHUNG", FX, 584);
    g.font = "10.5px system-ui"; g.fillStyle = "#ffe9a8"; g.fillText("Bước vào cổng để vào hội quán", FX, 596);
    return anim;
  }

  /* ===================================================================
     NỘI THẤT 3 HỘI QUÁN
     =================================================================== */
  function pillar(g, x, w, theme) {
    const c = { earth: ["#5a3d24", "#8d6840", "#4a3019"], water: ["#c3d6e3", "#ffffff", "#aebfcc"], fire: ["#120c0e", "#4b2a26", "#0b0708"] }[theme];
    const gr = g.createLinearGradient(x, 0, x + w, 0);
    gr.addColorStop(0, c[0]); gr.addColorStop(0.4, c[1]); gr.addColorStop(1, c[2]);
    g.fillStyle = gr; g.fillRect(x, 0, w, H);
    g.fillStyle = themeOf(theme).trim; g.fillRect(x - 3, 0, w + 6, 12); g.fillRect(x - 3, H - 14, w + 6, 14);
    if (theme === "earth") {
      g.strokeStyle = "#4f9a43"; g.lineWidth = 3;
      for (let k = 0; k < 2; k++) { g.beginPath(); for (let y = 10; y < H; y += 6) { const xv = x + w / 2 + Math.sin(y * 0.05 + k * 3) * (w / 2 - 4); y === 10 ? g.moveTo(xv, y) : g.lineTo(xv, y); } g.stroke(); }
      g.fillStyle = "#6cc15d"; for (let y = 40; y < H; y += 46) { g.beginPath(); g.ellipse(x + w / 2 + Math.sin(y * 0.05) * 10, y, 5, 3, 0.6, 0, TAU); g.fill(); }
    } else if (theme === "water") {
      g.fillStyle = "rgba(44,119,189,.35)"; g.fillRect(x + w * 0.4, 0, 4, H);
      g.fillStyle = "rgba(44,119,189,.5)"; for (let y = 30; y < H; y += 80) { g.beginPath(); g.arc(x + w / 2, y, 6, 0, TAU); g.fill(); }
    } else {
      g.strokeStyle = "#ff7a22"; g.lineWidth = 2; g.beginPath(); let yy = 10; g.moveTo(x + w / 2, yy);
      while (yy < H) { yy += 26; g.lineTo(x + w / 2 + (((yy / 26) | 0) % 2 ? 8 : -8), yy); } g.stroke();
    }
  }

  function exitArch(g, th) {
    g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.ellipse(FX, H - 10, 90, 34, 0, 0, TAU); g.fill();
    g.fillStyle = th.trim; g.beginPath(); g.moveTo(FX - 56, H); g.lineTo(FX - 56, H - 40); g.arc(FX, H - 40, 56, Math.PI, 0); g.lineTo(FX + 56, H); g.fill();
    const gr = g.createLinearGradient(0, H - 100, 0, H); gr.addColorStop(0, "#1a2a3a"); gr.addColorStop(1, "#bfe6ff");
    g.fillStyle = gr; g.beginPath(); g.moveTo(FX - 46, H); g.lineTo(FX - 46, H - 40); g.arc(FX, H - 40, 46, Math.PI, 0); g.lineTo(FX + 46, H); g.fill();
    g.fillStyle = "rgba(255,255,255,.12)"; g.beginPath(); g.ellipse(FX, H - 58, 60, 20, 0, 0, TAU); g.fill();
  }

  function paintInterior(g, theme, label) {
    const th = themeOf(theme), r = rng(hash(theme + "|" + label)), anim = { theme, flames: [], glows: [], hall: false };

    // sàn
    for (let y = 64, j = 0; y < H; y += 48, j++) for (let x = 0, i = 0; x < W; x += 48, i++) {
      g.fillStyle = (i + j) % 2 ? th.floor1 : th.floor2; g.fillRect(x, y, 48, 48);
      g.fillStyle = r() < 0.5 ? `rgba(0,0,0,${0.02 + r() * 0.05})` : `rgba(255,255,255,${0.02 + r() * 0.04})`; g.fillRect(x, y, 48, 48);
      g.strokeStyle = "rgba(0,0,0,.13)"; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, 47, 47);
    }

    if (theme === "earth") floorEarth(g, th, r, anim);
    if (theme === "water") floorWater(g, th, r, anim);
    if (theme === "fire") floorFire(g, th, r, anim);

    // tường trên
    let gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, th.wall); gr.addColorStop(1, th.wall2);
    g.fillStyle = gr; g.fillRect(0, 0, W, 64);
    g.strokeStyle = "rgba(0,0,0,.22)"; g.lineWidth = 1.5;
    for (let y = 0, k = 0; y < 60; y += 16, k++) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); for (let x = (k % 2) * 30; x < W; x += 60) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 16); g.stroke(); } }
    g.fillStyle = th.trim; g.fillRect(0, 60, W, 6);
    gr = g.createLinearGradient(0, 66, 0, 104); gr.addColorStop(0, "rgba(0,0,0,.30)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 66, W, 38);

    if (theme === "earth") wallEarth(g, th, anim);
    if (theme === "water") wallWater(g, th, anim);
    if (theme === "fire") wallFire(g, th, anim);

    pillar(g, 0, 34, theme); pillar(g, W - 34, 34, theme);

    // bảng tên phòng
    const text = String(label || "").toUpperCase(), pw = 270;
    g.fillStyle = "#24170e"; rr(g, FX - pw / 2, 10, pw, 40, 9); g.fill();
    g.strokeStyle = th.trim; g.lineWidth = 3; rr(g, FX - pw / 2, 10, pw, 40, 9); g.stroke();
    g.strokeStyle = "rgba(255,255,255,.25)"; g.lineWidth = 1; rr(g, FX - pw / 2 + 4, 14, pw - 8, 32, 6); g.stroke();
    g.fillStyle = "#fff3c4"; g.textAlign = "center"; g.font = "bold 22px system-ui"; g.fillText(text, FX, 38);

    exitArch(g, th);
    return anim;
  }

  /* ----- ĐẤT ----- */
  function floorEarth(g, th, r) {
    g.fillStyle = "rgba(100,160,60,.28)";
    for (let i = 0; i < 26; i++) { const e = r() < 0.5 ? 110 + r() * 60 : 780 + r() * 60; g.beginPath(); g.ellipse(e, 90 + r() * 520, 18 + r() * 26, 10 + r() * 14, r() * 3, 0, TAU); g.fill(); }
    g.strokeStyle = "rgba(0,0,0,.18)"; g.lineWidth = 1.5;
    for (let i = 0; i < 18; i++) { let x = r() * W, y = 80 + r() * 540; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 26; y += (r() - 0.3) * 18; g.lineTo(x, y); } g.stroke(); }
    // thảm tròn trung tâm
    shadow(g, FX, 352, 206, 108, 0.2);
    g.fillStyle = "#2a6a39"; g.beginPath(); g.ellipse(FX, 346, 200, 102, 0, 0, TAU); g.fill();
    g.strokeStyle = "#e6c36a"; g.lineWidth = 4; g.beginPath(); g.ellipse(FX, 346, 190, 94, 0, 0, TAU); g.stroke();
    g.fillStyle = "#378a48"; g.beginPath(); g.ellipse(FX, 346, 160, 78, 0, 0, TAU); g.fill();
    g.strokeStyle = "rgba(230,195,106,.7)"; g.lineWidth = 2; g.setLineDash([8, 8]); g.beginPath(); g.ellipse(FX, 346, 130, 62, 0, 0, TAU); g.stroke(); g.setLineDash([]);
    for (let i = 0; i < 8; i++) {
      g.save(); g.translate(FX, 346); g.rotate(i * TAU / 8); g.fillStyle = i % 2 ? "#7cc05a" : "#a8dc6e";
      g.beginPath(); g.ellipse(0, -34, 11, 28, 0, 0, TAU); g.fill(); g.restore();
    }
    g.fillStyle = "#e6c36a"; g.beginPath(); g.ellipse(FX, 346, 14, 8, 0, 0, TAU); g.fill();
    // đá tảng
    [[190, 500, 1], [780, 240, 1.1], [745, 480, 0.8], [165, 220, 0.9]].forEach(([x, y, s]) => {
      shadow(g, x, y + 6, 40 * s, 12 * s, 0.25);
      g.fillStyle = "#7f8076"; g.beginPath(); g.ellipse(x, y - 8 * s, 34 * s, 24 * s, 0, 0, TAU); g.fill();
      g.fillStyle = "#9a9b90"; g.beginPath(); g.ellipse(x - 6 * s, y - 14 * s, 24 * s, 15 * s, 0, 0, TAU); g.fill();
      g.fillStyle = "rgba(110,190,70,.7)"; g.beginPath(); g.ellipse(x + 8 * s, y - 24 * s, 16 * s, 6 * s, 0, 0, TAU); g.fill();
    });
    // chậu cây góc
    [[130, 150], [830, 150], [130, 570], [830, 570]].forEach(([x, y]) => {
      shadow(g, x, y + 6, 28, 9);
      g.fillStyle = "#a0603a"; g.beginPath(); g.moveTo(x - 16, y - 18); g.lineTo(x + 16, y - 18); g.lineTo(x + 11, y + 4); g.lineTo(x - 11, y + 4); g.fill();
      g.fillStyle = "#c27a4c"; g.fillRect(x - 18, y - 22, 36, 6);
      [[-12, -34, "#3f8a3e"], [12, -34, "#3f8a3e"], [0, -42, "#5fb552"], [-6, -52, "#7fd068"], [8, -50, "#5fb552"]].forEach(([dx, dy, c]) => { g.fillStyle = c; g.beginPath(); g.ellipse(x + dx, y + dy, 9, 15, dx * 0.04, 0, TAU); g.fill(); });
    });
    // đèn lồng đá
    [[260, 200], [700, 200]].forEach(([x, y]) => {
      shadow(g, x, y + 4, 16, 6); g.fillStyle = "#8a8b80"; g.fillRect(x - 10, y - 8, 20, 10); g.fillRect(x - 4, y - 26, 8, 20);
      g.fillStyle = "#a6a79b"; rr(g, x - 14, y - 46, 28, 22, 4); g.fill(); g.fillStyle = "#ffe9a8"; g.fillRect(x - 8, y - 42, 16, 14);
      g.fillStyle = "#6f7066"; g.beginPath(); g.moveTo(x - 20, y - 46); g.lineTo(x, y - 58); g.lineTo(x + 20, y - 46); g.fill();
    });
  }
  function wallEarth(g, th) {
    [150, 300, 660, 810].forEach(x => {
      g.fillStyle = "#2f6b3a"; g.beginPath(); g.moveTo(x - 16, 0); g.lineTo(x + 16, 0); g.lineTo(x + 16, 46); g.lineTo(x, 56); g.lineTo(x - 16, 46); g.fill();
      g.strokeStyle = th.trim; g.lineWidth = 2; g.stroke();
      g.fillStyle = "#a8dc6e"; g.beginPath(); g.ellipse(x, 26, 6, 11, 0.7, 0, TAU); g.fill(); g.beginPath(); g.ellipse(x, 26, 6, 11, -0.7, 0, TAU); g.fill();
    });
    g.fillStyle = "rgba(124,190,70,.5)"; for (let x = 70; x < W; x += 74) { g.beginPath(); g.ellipse(x, 62, 12, 5, 0, 0, TAU); g.fill(); }
  }

  /* ----- NƯỚC ----- */
  const POND = { x: FX, y: 352, rx: 196, ry: 94 };
  function floorWater(g, th, r, anim) {
    g.strokeStyle = "rgba(255,255,255,.45)"; g.lineWidth = 1.5;
    for (let i = 0; i < 20; i++) { let x = r() * W, y = 80 + r() * 540; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 30, y - 10, x + 60, y + 14, x + 90, y); g.stroke(); }
    // hồ
    const p = POND;
    shadow(g, p.x, p.y + 10, p.rx + 18, p.ry + 14, 0.22);
    g.fillStyle = "#e8f1f6"; g.beginPath(); g.ellipse(p.x, p.y, p.rx + 14, p.ry + 12, 0, 0, TAU); g.fill();
    g.strokeStyle = "#b6c9d6"; g.lineWidth = 3; g.stroke();
    const gr = g.createRadialGradient(p.x, p.y, 10, p.x, p.y, p.rx);
    gr.addColorStop(0, "#8fe3fa"); gr.addColorStop(0.6, "#49aee3"); gr.addColorStop(1, "#2a82c4");
    g.fillStyle = gr; g.beginPath(); g.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, TAU); g.fill();
    // lá sen + hoa sen
    for (let i = 0; i < 9; i++) {
      const a = r() * TAU, d = 0.25 + r() * 0.65, x = p.x + Math.cos(a) * p.rx * d, y = p.y + Math.sin(a) * p.ry * d, s = 0.8 + r() * 0.7;
      g.fillStyle = "#3b9c5a"; g.beginPath(); g.ellipse(x, y, 17 * s, 8 * s, 0, 0.3, TAU - 0.1); g.lineTo(x, y); g.fill();
      g.fillStyle = "#58bf75"; g.beginPath(); g.ellipse(x - 2, y - 1, 12 * s, 5 * s, 0, 0.3, TAU - 0.1); g.lineTo(x, y); g.fill();
      if (i % 3 === 0) { g.fillStyle = "#ff9ec0"; for (let k = -1; k <= 1; k++) { g.beginPath(); g.ellipse(x + k * 5, y - 5, 4, 8, k * 0.5, 0, TAU); g.fill(); } g.fillStyle = "#ffe08a"; g.beginPath(); g.arc(x, y - 4, 2.5, 0, TAU); g.fill(); }
    }
    // đá bước qua hồ
    for (let i = 0; i < 6; i++) {
      const x = FX + Math.sin(i * 1.1) * 14, y = 458 - i * 36;
      g.fillStyle = "rgba(0,0,0,.2)"; g.beginPath(); g.ellipse(x + 2, y + 4, 20, 9, 0, 0, TAU); g.fill();
      g.fillStyle = "#d5e0e8"; g.beginPath(); g.ellipse(x, y, 19, 9, 0, 0, TAU); g.fill();
      g.fillStyle = "#eef5f9"; g.beginPath(); g.ellipse(x - 2, y - 2, 13, 5, 0, 0, TAU); g.fill();
    }
    // chậu sen + san hô/pha lê
    [[130, 150], [830, 150], [130, 570], [830, 570]].forEach(([x, y]) => {
      shadow(g, x, y + 6, 28, 9);
      g.fillStyle = "#2c77bd"; g.beginPath(); g.moveTo(x - 17, y - 16); g.lineTo(x + 17, y - 16); g.lineTo(x + 12, y + 4); g.lineTo(x - 12, y + 4); g.fill();
      g.fillStyle = "#4f9bdc"; g.fillRect(x - 19, y - 20, 38, 6);
      g.fillStyle = "#3b9c5a"; g.beginPath(); g.ellipse(x, y - 24, 22, 8, 0, 0, TAU); g.fill();
      g.fillStyle = "#ff9ec0"; for (let k = -1; k <= 1; k++) { g.beginPath(); g.ellipse(x + k * 7, y - 36, 5, 11, k * 0.45, 0, TAU); g.fill(); }
      g.fillStyle = "#ffe08a"; g.beginPath(); g.arc(x, y - 33, 3, 0, TAU); g.fill();
    });
    [[200, 500, 1], [770, 235, 1.1]].forEach(([x, y, s]) => {
      shadow(g, x, y + 4, 32 * s, 9 * s, 0.22);
      [[-14, 26, "#7fe0ff"], [0, 40, "#a6eeff"], [14, 22, "#5cc6f0"]].forEach(([dx, h, c]) => { g.fillStyle = c; g.beginPath(); g.moveTo(x + dx * s - 8 * s, y); g.lineTo(x + dx * s, y - h * s); g.lineTo(x + dx * s + 8 * s, y); g.fill(); g.fillStyle = "rgba(255,255,255,.5)"; g.beginPath(); g.moveTo(x + dx * s - 3 * s, y); g.lineTo(x + dx * s, y - h * s); g.lineTo(x + dx * s + 1 * s, y); g.fill(); });
    });
  }
  function wallWater(g, th) {
    [[100, 190], [770, 860]].forEach(([a, b]) => {
      g.fillStyle = "#8fd6f5"; g.fillRect(a, 0, b - a, 62);
      g.fillStyle = "#bfeaff"; g.fillRect(a + 6, 0, b - a - 12, 62);
      g.fillStyle = "#e6f6ff"; g.beginPath(); g.ellipse((a + b) / 2, 66, (b - a) / 2 + 6, 9, 0, 0, TAU); g.fill();
    });
    [230, 290, 670, 730].forEach(x => {
      g.fillStyle = "#2c77bd"; g.beginPath(); g.moveTo(x - 14, 0); g.lineTo(x + 14, 0); g.lineTo(x + 14, 44); g.lineTo(x, 54); g.lineTo(x - 14, 44); g.fill();
      g.strokeStyle = th.trim; g.lineWidth = 2; g.stroke();
      g.strokeStyle = "#cdeeff"; g.lineWidth = 2; g.beginPath(); g.arc(x, 24, 7, 0.2, Math.PI - 0.2); g.stroke(); g.beginPath(); g.arc(x, 32, 7, 0.2, Math.PI - 0.2); g.stroke();
    });
  }

  /* ----- LỬA ----- */
  function floorFire(g, th, r, anim) {
    g.lineJoin = "round";
    for (let i = 0; i < 16; i++) {
      let x = 120 + r() * 720, y = 90 + r() * 520; const pts = [[x, y]];
      for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 60; y += (r() - 0.4) * 40; pts.push([x, y]); }
      g.strokeStyle = "rgba(255,90,20,.55)"; g.lineWidth = 5; g.beginPath(); pts.forEach(([a, b], k) => k ? g.lineTo(a, b) : g.moveTo(a, b)); g.stroke();
      g.strokeStyle = "#ffb43a"; g.lineWidth = 1.8; g.stroke();
      anim.glows.push({ x: pts[2][0], y: pts[2][1], r: 46, seed: i });
    }
    // sông dung nham hai bên
    [[38, 78], [W - 78, W - 38]].forEach(([a, b]) => {
      g.fillStyle = "#0f0a0c"; g.fillRect(a - 8, 66, b - a + 16, H - 66);
      const gr = g.createLinearGradient(a, 0, b, 0); gr.addColorStop(0, "#c92f0c"); gr.addColorStop(0.5, "#ffb02e"); gr.addColorStop(1, "#c92f0c");
      g.fillStyle = gr; g.fillRect(a, 72, b - a, H - 72);
      g.fillStyle = "rgba(60,20,10,.55)"; for (let i = 0; i < 12; i++) { g.beginPath(); g.ellipse(a + r() * (b - a), 90 + r() * 520, 6 + r() * 5, 3 + r() * 3, 0, 0, TAU); g.fill(); }
      anim.lava = (anim.lava || []).concat([[a, b]]);
    });
    // thảm đỏ + bục lễ
    g.fillStyle = "#7d1717"; g.fillRect(FX - 34, 290, 68, H - 290);
    g.strokeStyle = th.trim; g.lineWidth = 3; g.strokeRect(FX - 34, 290, 68, H - 290);
    g.strokeStyle = "rgba(255,180,58,.6)"; g.lineWidth = 1.5; g.strokeRect(FX - 26, 290, 52, H - 290);
    shadow(g, FX, 262, 148, 66, 0.3);
    g.fillStyle = "#17100f"; g.beginPath(); g.ellipse(FX, 252, 140, 60, 0, 0, TAU); g.fill();
    g.strokeStyle = th.trim; g.lineWidth = 4; g.stroke();
    g.fillStyle = "#2a1a1c"; g.beginPath(); g.ellipse(FX, 252, 112, 46, 0, 0, TAU); g.fill();
    g.strokeStyle = "rgba(255,180,58,.8)"; g.lineWidth = 2;
    for (let i = 0; i < 16; i++) { const a = i * TAU / 16; g.beginPath(); g.moveTo(FX + Math.cos(a) * 100, 252 + Math.sin(a) * 41); g.lineTo(FX + Math.cos(a) * 112, 252 + Math.sin(a) * 46); g.stroke(); }
    g.fillStyle = "#ff7a22"; g.beginPath(); g.moveTo(FX - 18, 262); g.quadraticCurveTo(FX - 22, 238, FX, 214); g.quadraticCurveTo(FX + 22, 238, FX + 18, 262); g.closePath(); g.fill();
    g.fillStyle = "#ffd05a"; g.beginPath(); g.moveTo(FX - 8, 262); g.quadraticCurveTo(FX - 10, 246, FX, 232); g.quadraticCurveTo(FX + 10, 246, FX + 8, 262); g.closePath(); g.fill();
    // lò than 4 góc
    [[250, 160], [710, 160], [250, 500], [710, 500]].forEach(([x, y]) => {
      shadow(g, x, y + 8, 30, 10, 0.3);
      g.fillStyle = "#3a3236"; g.beginPath(); g.moveTo(x - 20, y - 20); g.lineTo(x + 20, y - 20); g.lineTo(x + 13, y + 8); g.lineTo(x - 13, y + 8); g.fill();
      g.fillStyle = "#52474c"; g.fillRect(x - 22, y - 24, 44, 7);
      g.fillStyle = "#ff5a1a"; g.beginPath(); g.ellipse(x, y - 21, 18, 5, 0, 0, TAU); g.fill();
      anim.flames.push({ x, y: y - 22, s: 1.15, seed: x + y });
    });
  }
  function wallFire(g, th, anim) {
    [130, 830].forEach(x => {
      g.fillStyle = "#8a1515"; g.beginPath(); g.moveTo(x - 20, 0); g.lineTo(x + 20, 0); g.lineTo(x + 20, 48); g.lineTo(x, 60); g.lineTo(x - 20, 48); g.fill();
      g.strokeStyle = th.trim; g.lineWidth = 2; g.stroke();
      g.fillStyle = th.trim; g.beginPath(); g.moveTo(x - 8, 40); g.quadraticCurveTo(x - 11, 22, x, 8); g.quadraticCurveTo(x + 11, 22, x + 8, 40); g.closePath(); g.fill();
    });
    [200, 290, 670, 760].forEach(x => {
      g.fillStyle = "#3a3236"; g.fillRect(x - 3, 30, 6, 22); g.fillRect(x - 9, 26, 18, 6);
      anim.flames.push({ x, y: 26, s: 0.6, seed: x });
    });
  }

  /* ===================================================================
     CACHE + VẼ MỖI KHUNG HÌNH
     =================================================================== */
  let cache = null, sig = "";
  function getScene(spec) {
    const k = (spec.hall ? "H|" + (spec.rooms || []).map(r => r.key + ":" + r.theme + ":" + r.label).join(",") : "I|" + spec.theme + "|" + spec.label);
    if (cache && sig === k) return cache;
    const c = document.createElement("canvas"); c.width = W * S; c.height = H * S;
    const g = c.getContext("2d"); g.scale(S, S);
    const anim = spec.hall ? paintHall(g, spec.rooms || []) : paintInterior(g, spec.theme, spec.label);
    cache = { canvas: c, anim }; sig = k;
    return cache;
  }

  function draw(g, t, spec) {
    const sc = getScene(spec), a = sc.anim;
    g.save(); g.imageSmoothingEnabled = true; g.drawImage(sc.canvas, 0, 0, W, H); g.restore();
    g.save();
    if (a.hall) animHall(g, t, a);
    else if (a.theme === "water") animWater(g, t);
    else if (a.theme === "fire") animFire(g, t, a);
    (a.flames || []).forEach(f => flame(g, f.x, f.y, f.s, t, f.seed));
    g.restore();
  }

  function animHall(g, t, a) {
    // đài phun nước
    g.save(); g.beginPath(); g.ellipse(FX, FY + 4, 68, 31, 0, 0, TAU); g.clip();
    for (let i = 0; i < 3; i++) {
      const p = (t * 0.45 + i / 3) % 1;
      g.strokeStyle = `rgba(255,255,255,${(1 - p) * 0.55})`; g.lineWidth = 2;
      g.beginPath(); g.ellipse(FX, FY + 4, 8 + 58 * p, 4 + 26 * p, 0, 0, TAU); g.stroke();
    }
    g.fillStyle = "rgba(255,255,255,.18)"; for (let i = 0; i < 6; i++) { const x = FX + Math.sin(t * 0.8 + i * 2) * 44, y = FY + 4 + Math.cos(t * 0.6 + i * 3) * 18; g.beginPath(); g.ellipse(x, y, 7, 2, 0, 0, TAU); g.fill(); }
    g.restore();
    const jh = 34 + 6 * Math.sin(t * 7);
    const gr = g.createLinearGradient(0, FY - 40 - jh, 0, FY - 36); gr.addColorStop(0, "rgba(200,240,255,0)"); gr.addColorStop(1, "rgba(200,240,255,.9)");
    g.fillStyle = gr; g.fillRect(FX - 2.5, FY - 40 - jh, 5, jh);
    for (let k = 0; k < 14; k++) {
      const q = (t * 1.1 + k / 14) % 1, dir = Math.sin(k * 2.399) * 52;
      const x = FX + dir * q, y = FY - 40 - 40 * (1 - Math.pow(2 * q - 1, 2)) + 40 * q * q * 0.9;
      g.fillStyle = `rgba(215,245,255,${0.85 - q * 0.4})`; g.beginPath(); g.arc(x, y + 2, 2.2, 0, TAU); g.fill();
    }
    // đèn đường
    g.save(); g.globalCompositeOperation = "lighter";
    a.lamps.forEach((l, i) => glow(g, l.x, l.y, 64 + 3 * Math.sin(t * 2 + i), "rgba(255,210,120,.26)"));
    g.restore();
  }

  function animWater(g, t) {
    const p = POND;
    g.save(); g.beginPath(); g.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, TAU); g.clip();
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.22 + i / 4) % 1;
      g.strokeStyle = `rgba(255,255,255,${(1 - k) * 0.4})`; g.lineWidth = 2;
      g.beginPath(); g.ellipse(p.x + Math.sin(i * 2.1) * 60, p.y + Math.cos(i * 1.7) * 24, 14 + 90 * k, 6 + 38 * k, 0, 0, TAU); g.stroke();
    }
    g.strokeStyle = "rgba(255,255,255,.26)"; g.lineWidth = 2;
    for (let i = 0; i < 9; i++) { const y = p.y - p.ry + 10 + i * 20, off = Math.sin(t * 1.2 + i) * 20; g.beginPath(); g.moveTo(p.x - 130 + off, y); g.quadraticCurveTo(p.x + off, y - 8, p.x + 130 + off, y); g.stroke(); }
    for (let i = 0; i < 3; i++) { // cá
      const a = t * (0.35 + i * 0.12) + i * 2.1, x = p.x + Math.cos(a) * p.rx * 0.7, y = p.y + Math.sin(a) * p.ry * 0.62, dir = a + Math.PI / 2;
      g.save(); g.translate(x, y); g.rotate(Math.atan2(Math.cos(a) * p.ry * 0.62, -Math.sin(a) * p.rx * 0.7));
      g.fillStyle = i === 1 ? "rgba(255,150,60,.8)" : "rgba(255,255,255,.7)"; g.beginPath(); g.ellipse(0, 0, 11, 4.5, 0, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(-9, 0); g.lineTo(-17, -5 + Math.sin(t * 9 + i) * 2); g.lineTo(-17, 5 + Math.sin(t * 9 + i) * 2); g.fill(); g.restore();
    }
    g.restore();
    // thác nước chảy
    [[100, 190], [770, 860]].forEach(([a, b]) => {
      g.save(); g.beginPath(); g.rect(a + 6, 0, b - a - 12, 62); g.clip();
      for (let i = 0; i < 14; i++) { const x = a + 10 + ((i * 53) % (b - a - 20)), y = ((t * 90 + i * 37) % 80) - 18; g.fillStyle = "rgba(255,255,255,.6)"; g.fillRect(x, y, 3, 22); }
      g.restore();
    });
  }

  function animFire(g, t, a) {
    g.save(); g.globalCompositeOperation = "lighter";
    a.glows.forEach(o => { const k = 0.5 + 0.5 * Math.sin(t * 2 + o.seed); glow(g, o.x, o.y, o.r, `rgba(255,110,30,${0.10 + 0.14 * k})`); });
    g.restore();
    (a.lava || []).forEach(([x0, x1]) => {
      g.save(); g.beginPath(); g.rect(x0, 72, x1 - x0, H - 72); g.clip();
      for (let i = 0; i < 12; i++) { const y = H - ((t * 40 + i * 53) % (H - 72)); g.fillStyle = "rgba(255,230,140,.55)"; g.beginPath(); g.ellipse(x0 + ((i * 17) % (x1 - x0)), y, 7, 3, 0, 0, TAU); g.fill(); }
      g.globalCompositeOperation = "lighter"; glow(g, (x0 + x1) / 2, H / 2, 280, `rgba(255,100,20,${0.12 + 0.05 * Math.sin(t * 1.5)})`);
      g.restore();
    });
  }

  /* ----- hạt bay phía trên nhân vật ----- */
  function over(g, t, spec) {
    g.save();
    if (spec.hall) {
      for (let i = 0; i < 18; i++) { // cánh hoa rơi
        const x = ((i * 61 + t * 16 * (1 + (i % 3) * 0.3) + Math.sin(t + i) * 22) % W + W) % W, y = (i * 41 + t * 22 * (1 + (i % 3) * 0.25)) % H;
        g.save(); g.translate(x, y); g.rotate(t + i); g.fillStyle = i % 2 ? "rgba(255,190,215,.9)" : "rgba(255,255,255,.85)"; g.beginPath(); g.ellipse(0, 0, 4, 2, 0, 0, TAU); g.fill(); g.restore();
      }
    } else if (spec.theme === "earth") {
      g.globalCompositeOperation = "lighter";
      for (let i = 0; i < 22; i++) {
        const x = (i * 53.7) % W + Math.sin(t * 0.5 + i) * 40, y = 90 + (i * 97.3) % 470 + Math.cos(t * 0.4 + i * 1.3) * 30, k = 0.35 + 0.65 * Math.pow(Math.sin(t * 1.8 + i), 2);
        glow(g, x, y, 14, `rgba(210,255,120,${0.55 * k})`); g.fillStyle = `rgba(255,255,200,${k})`; g.beginPath(); g.arc(x, y, 1.6, 0, TAU); g.fill();
      }
    } else if (spec.theme === "water") {
      for (let i = 0; i < 22; i++) {
        const x = 60 + (i * 67.1) % 840 + Math.sin(t + i) * 8, y = H - ((t * 22 * (0.6 + (i % 5) * 0.15) + i * 61) % (H - 80));
        g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, 2 + (i % 4), 0, TAU); g.stroke();
        g.fillStyle = "rgba(255,255,255,.35)"; g.beginPath(); g.arc(x - 1, y - 1, 0.9, 0, TAU); g.fill();
      }
    } else if (spec.theme === "fire") {
      g.globalCompositeOperation = "lighter";
      for (let i = 0; i < 34; i++) {
        const x = (i * 37.7) % W + Math.sin(t * 1.5 + i) * 14, y = H - ((t * 36 * (0.5 + (i % 4) * 0.25) + i * 53) % H), k = 1 - (H - y) / H;
        glow(g, x, y, 9, `rgba(255,130,40,${0.5 * k})`); g.fillStyle = `rgba(255,220,120,${0.9 * k})`; g.beginPath(); g.arc(x, y, 1.4 + (i % 3) * 0.5, 0, TAU); g.fill();
      }
    }
    g.restore();
  }

  return { draw, over, hallLayout, bounds, DOOR_Y, W, H };
})();