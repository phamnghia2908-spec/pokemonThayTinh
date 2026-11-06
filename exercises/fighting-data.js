// fighting-data.js — Dữ liệu thuần cho chế độ Pokémon. Thêm con mới = thêm 1 khối vào FIGHT_DATA.lines.
// Mỗi dòng có đúng 2 skill: beam (tia/roi nối từ Pokémon tới người) và shot (đạn bay xoay tới).
// weak = vị trí điểm yếu so với TÂM sprite (tỉ lệ rộng/cao sprite, y âm = lên trên).
// root = gốc của beam (y) so với tâm sprite. Căn chỉnh: bấm phím D trong game để hiện vùng, click lên sprite để đặt điểm yếu,
// Shift+click để đặt gốc beam; toạ độ mới in ra console để dán lại vào file này.
const FIGHT_DATA = {
  W: 1280, H: 720, debug: false,
  answer: { colors: ["#2f7bf0", "#ef3b5d", "#2fb36b", "#f59e0b"], letters: ["A", "B", "C", "D"] },

  sprite: { // thứ tự thử: gif động showdown -> gif động gen5 -> ảnh tĩnh
    urls: dex => [
      `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/showdown/${dex}.gif`,
      `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/${dex}.gif`,
      `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${dex}.png`
    ]
  },

  speeds: { // mul càng nhỏ càng nhanh
    slow: { name: "Chậm", mul: 1.5 }, normal: { name: "Vừa", mul: 1.0 },
    fast: { name: "Nhanh", mul: 0.78 }, insane: { name: "Siêu nhanh", mul: 0.62 }
  },

  rules: {
    monScale: 0.28, monY: 0.36, farScale: 0.55, nearScale: 1.15, // kích thước / vị trí / xa-gần
    evolveLevels: [3, 5],        // cấp để lên dạng 2, dạng 3
    ballsPerLevel: 8,            // số đòn xử lý xong để lên 1 cấp
    hit: 1,                      // đấm trúng đòn thường
    weakBase: 2, weakStep: 1, weakTenBonus: 10, weakCooldown: 0.45, // điểm yếu: 2,3,4,... cứ 10 cú +10
    startApproach: 2.2, minApproach: 1.0, startSpawn: 1.6, minSpawn: 0.6, // giây (nhân với mul tốc độ)
    answerDur: 4.5,              // giây để 4 đòn đáp án bay tới người
    punchSpeeds: [3.4, 2.8, 2.2, 1.6, 1.1], // ngưỡng "đấm" theo độ nhạy 1-5 (bề rộng vai / giây)
    elbowRatio: 0.73
  },

  lines: [
    {
      id: "bulbasaur", name: "Fushigidane", emoji: "🌿", color: "#4ade80", weakName: "Nụ hoa", spread: 1,
      stages: [
        { dex: 1, name: "Fushigidane", size: 1.0, atk: 1, weak: { x: 0.07, y: -0.30 }, root: { y: -0.22 } },
        { dex: 2, name: "Fushigisou", size: 1.12, atk: 2, weak: { x: 0.04, y: -0.33 }, root: { y: -0.22 } },
        { dex: 3, name: "Fushigibana", size: 1.3, atk: 4, weak: { x: 0.0, y: -0.37 }, root: { y: -0.22 } }
      ],
      beam: { kind: "vine", name: "Roi mây", colors: ["#1f7a34", "#7be36f"], edge: "#0d4220", tip: ["#ffd9cf", "#ff3b30", "#7d0712"], glow: "rgba(255,50,40,.95)", fx: "#ffb703" },
      shot: { kind: "leaf", name: "Razor Leaf", colors: ["#2b9040", "#c4fba8"], edge: "#134d22", glow: "rgba(170,255,130,.95)", fx: "#7be36f" }
    },
    {
      id: "pichu", name: "Pichu", emoji: "⚡", color: "#facc15", weakName: "Má điện", spread: 0.5,
      stages: [
        { dex: 172, name: "Pichu", size: 0.9, atk: 1, weak: { x: 0.22, y: -0.02 }, root: { y: -0.08 } },
        { dex: 25, name: "Pikachu", size: 1.05, atk: 2, weak: { x: 0.24, y: 0.0 }, root: { y: -0.08 } },
        { dex: 26, name: "Raichu", size: 1.25, atk: 4, weak: { x: 0.27, y: 0.02 }, root: { y: -0.08 } }
      ],
      beam: { kind: "bolt", name: "Thunderbolt (tia sét)", colors: ["#f59e0b", "#fde047"], edge: "#92400e", tip: ["#ffffff", "#fde047", "#d97706"], glow: "rgba(255,230,60,.95)", fx: "#fde047" },
      shot: { kind: "orb", name: "Electro Ball", colors: ["#f59e0b", "#fff59d"], edge: "#92400e", glow: "rgba(255,235,80,.95)", fx: "#fde047" }
    },
    {
      id: "charmander", name: "Hitokage", emoji: "🔥", color: "#fb923c", weakName: "Lửa đuôi", spread: 0.5,
      stages: [
        { dex: 4, name: "Hitokage", size: 1.0, atk: 1, weak: { x: 0.28, y: 0.12 }, root: { y: -0.12 } },
        { dex: 5, name: "Lizardo", size: 1.12, atk: 2, weak: { x: 0.30, y: 0.05 }, root: { y: -0.15 } },
        { dex: 6, name: "Lizardon", size: 1.3, atk: 4, weak: { x: 0.32, y: 0.02 }, root: { y: -0.18 } }
      ],
      beam: { kind: "flame", name: "Flamethrower (phun lửa)", colors: ["#dc2626", "#fbbf24"], edge: "#7f1d1d", tip: ["#ffffff", "#fbbf24", "#dc2626"], glow: "rgba(255,120,30,.95)", fx: "#fb923c" },
      shot: { kind: "fire", name: "Ember", colors: ["#dc2626", "#fb923c"], edge: "#7f1d1d", glow: "rgba(255,140,40,.95)", fx: "#fb923c" }
    },
    {
      id: "squirtle", name: "Zenigame", emoji: "💧", color: "#38bdf8", weakName: "Mai rùa", spread: 0.5,
      stages: [
        { dex: 7, name: "Zenigame", size: 1.0, atk: 1, weak: { x: 0.0, y: 0.08 }, root: { y: -0.12 } },
        { dex: 8, name: "Kameil", size: 1.12, atk: 2, weak: { x: 0.0, y: 0.08 }, root: { y: -0.12 } },
        { dex: 9, name: "Kamex", size: 1.3, atk: 4, weak: { x: 0.0, y: -0.2 }, root: { y: -0.15 } }
      ],
      beam: { kind: "water", name: "Water Gun", colors: ["#1d4ed8", "#7dd3fc"], edge: "#1e3a8a", tip: ["#ffffff", "#7dd3fc", "#2563eb"], glow: "rgba(80,170,255,.95)", fx: "#7dd3fc" },
      shot: { kind: "bubble", name: "Bubble", colors: ["#38bdf8", "#e0f2fe"], edge: "#1e3a8a", glow: "rgba(120,200,255,.95)", fx: "#7dd3fc" }
    }
  ]
};
FIGHT_DATA.lineById = id => FIGHT_DATA.lines.find(l => l.id === id) || FIGHT_DATA.lines[0];