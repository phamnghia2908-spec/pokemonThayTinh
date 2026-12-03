/**
 * 3d-story-kalos.js — Nhiệm vụ cốt truyện vùng Kalos (36 nhiệm vụ, số 327–362). TỰ SINH — sửa câu chữ thoải mái.
 * Cách đọc: xem chú thích đầu file 3d-story-data.js.
 */
export const QUESTS = [
  {
    id: "kalos-01-01",
    no: 327,
    region: "kalos",
    chapter: 1,
    ep: 1,
    main: true,
    kind: "rescue",
    title: ["The Brave Frog", "Chú ếch dũng cảm"],
    story: "Một con Garchomp bị điều khiển leo lên tháp Prism. Froakie nhảy lên cứu Pikachu, còn Clemont và Bonnie xin đi cùng bạn.",
    place: "Prism Tower",
    npcs: ["Clemont", "Bonnie"],
    with: ["Clemont", "Bonnie"],
    join: ["Clemont", "Bonnie"],
    pokemon: [656, 445],
    gift: { pokemon: 656, lv: 43 },
    steps: [
      {
        do: "rescue",
        say: [
          ["Help! Pikachu is caught by Garchomp on top of the tower!", "Cứu với! Pikachu bị Garchomp tóm trên đỉnh tháp!"],
        ],
        ask: { q: ["What do we need?", "Chúng ta cần gì?"], a: ["a brave friend", "an umbrella", "a map"] },
      },
      {
        do: "care",
        pokemon: 656,
        need: "some berries",
        say: [
          ["Oh no! Froakie is hungry.", "Ôi không! Froakie đang đói."],
        ],
        ask: {
          q: ["Froakie is hungry. What does it need?", "Froakie đang đói. Nó cần gì?"],
          a: ["some berries", "a blanket", "a torch"],
        },
      },
      {
        do: "gift",
        pokemon: 656,
        say: [
          ["Froakie wants to come with you!", "Froakie muốn đi cùng bạn!"],
        ],
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 30, dv: 15, stone: 0 },
  },
  {
    id: "kalos-01-02",
    no: 328,
    region: "kalos",
    chapter: 1,
    ep: 2,
    main: true,
    kind: "talk",
    title: ["Mega Evolution", "Siêu tiến hoá"],
    story: "Giáo sư Sycamore nghiên cứu Siêu tiến hoá — sức mạnh của tình bạn giữa người và Pokémon.",
    place: "Lumiose City",
    npcs: ["Professor Sycamore"],
    with: ["Clemont", "Bonnie"],
    pokemon: [445, 681],
    steps: [
      {
        do: "talk",
        npc: "Professor Sycamore",
        say: [
          ["Hello, {name}! Welcome!", "Chào cháu! Chào mừng nhé!"],
        ],
        ask: {
          q: ["Who are you talking to?", "Bạn đang nói chuyện với ai?"],
          a: ["Professor Sycamore", "Officer Jenny", "Nurse Joy"],
        },
      },
      {
        do: "research",
        pokemon: 445,
        notes: [
          ["Garchomp is a Dragon / Ground type Pokémon.", "Garchomp là Pokémon hệ Rồng / Đất."],
          ["It is 1.9 metres tall and it weighs 95 kilograms.", "Nó cao 1.9 mét và nặng 95 ki-lô-gam."],
          ["It lives near lakes and high mountains.", "Nó sống gần hồ nước và núi cao."],
        ],
        ask: { q: ["How tall is Garchomp?", "Garchomp cao bao nhiêu?"], a: ["1.9 metres", "4.8 metres", "0.8 metres"] },
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 20, dv: 15, stone: 0 },
  },
  {
    id: "kalos-01-03",
    no: 329,
    region: "kalos",
    chapter: 1,
    ep: 3,
    main: true,
    kind: "meet",
    title: ["A Summer Camp Friend", "Người bạn trại hè"],
    story: "Serena nhận ra bạn trên TV — hai người từng gặp nhau ở trại hè của Giáo sư Oak!",
    place: "Vaniville Town",
    npcs: ["Serena"],
    with: ["Clemont", "Bonnie", "Serena"],
    join: ["Serena"],
    pokemon: [653],
    steps: [
      {
        do: "talk",
        npc: "Serena",
        say: [
          ["Hi! I'm Serena. Nice to meet you!", "Chào bạn! Mình là Serena. Rất vui được gặp bạn!"],
          ["Can I travel with you?", "Mình đi cùng bạn được không?"],
        ],
        ask: { q: ["What is your new friend's name?", "Bạn mới của bạn tên là gì?"], a: ["Serena", "Gary", "Tom"] },
      },
      {
        do: "practice",
        vs: "Serena",
        pokemon: [653],
        say: [
          ["Let's have a friendly battle!", "Đấu giao hữu nhé!"],
        ],
        ask: {
          q: ["Which type is strong against Fire type?", "Hệ nào mạnh hơn hệ Lửa?"],
          a: ["Water", "Normal", "Steel"],
        },
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 20, dv: 15, stone: 0 },
  },
  {
    id: "kalos-01-04",
    no: 330,
    region: "kalos",
    chapter: 1,
    ep: 4,
    main: true,
    kind: "catch",
    title: ["Little Flame Bird", "Chú chim lửa nhỏ"],
    story: "Fletchling nhỏ bé nhưng bay rất nhanh.",
    place: "Route 4",
    npcs: [],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [661],
    gift: { pokemon: 661, lv: 43 },
    steps: [
      {
        do: "observe",
        pokemon: 661,
        say: [
          ["Shh! Walk slowly. Don't let Fletchling see you.", "Suỵt! Đi thật chậm. Đừng để Fletchling nhìn thấy."],
          ["Look! Fletchling is playing.", "Nhìn kìa! Fletchling đang chơi đùa."],
        ],
        ask: {
          q: ["What is Fletchling doing?", "Fletchling đang làm gì?"],
          a: ["playing", "sleeping", "sitting in a tree"],
        },
      },
      {
        do: "catch",
        vs: "wild",
        pokemon: [661],
        say: [
          ["Go, Poké Ball! … Fletchling is caught!", "Đi nào, Poké Ball! … Đã thu phục được Fletchling!"],
        ],
        ask: {
          q: ["Which Pokémon did you catch?", "Bạn đã thu phục Pokémon nào?"],
          a: ["Fletchling", "Zygarde", "Bunnelby"],
        },
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 30, dv: 30, stone: 0 },
  },
  {
    id: "kalos-02-01",
    no: 331,
    region: "kalos",
    chapter: 2,
    ep: 1,
    main: false,
    kind: "call",
    title: ["A Call from the Professor", "Cuộc gọi của Giáo sư"],
    story: "Vừa tới Santalune City, Professor Sycamore gọi điện nhờ bạn ghi chép về Chespin.",
    place: "Santalune Forest",
    area: "center",
    npcs: ["Professor Sycamore"],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [650, 651, 652],
    steps: [
      {
        do: "call",
        npc: "Professor Sycamore",
        say: [
          ["Hello, {name}! It's Professor Sycamore.", "Chào cháu! Professor Sycamore đây."],
          ["Can you send me some notes about Chespin?", "Cháu gửi cho ta vài ghi chép về Chespin được không?"],
        ],
        ask: {
          q: ["What does Professor Sycamore want?", "Professor Sycamore muốn gì?"],
          a: ["notes about Chespin", "a new bike", "a birthday cake"],
        },
      },
      {
        do: "research",
        pokemon: 650,
        notes: [
          ["Chespin is a Grass type Pokémon.", "Chespin là Pokémon hệ Cỏ."],
          ["It is 0.4 metres tall and it weighs 9 kilograms.", "Nó cao 0.4 mét và nặng 9 ki-lô-gam."],
          ["It lives in forests and fields.", "Nó sống trong rừng và cánh đồng."],
        ],
        ask: {
          q: ["Where does Chespin live?", "Chespin sống ở đâu?"],
          a: ["in forests and fields", "in dark, old towers", "in grassy fields"],
        },
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 20, dv: 15, stone: 0 },
  },
  {
    id: "kalos-02-02",
    no: 332,
    region: "kalos",
    chapter: 2,
    ep: 2,
    main: true,
    kind: "gym",
    title: ["Bug Badge", "Huy hiệu Bug"],
    story: "Viola là nhiếp ảnh gia — cô ấy muốn chụp được khoảnh khắc đẹp nhất của trận đấu.",
    place: "Santalune Gym",
    area: "gym",
    npcs: ["Viola"],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [283, 666, 709],
    badge: "Bug Badge",
    steps: [
      {
        do: "talk",
        npc: "Viola",
        say: [
          ["Welcome to the Santalune Gym! I'm Viola.", "Chào mừng tới nhà thi đấu Santalune! Ta là Viola."],
          ["I use Bug type Pokémon. Are you ready?", "Ta dùng Pokémon hệ Bọ. Sẵn sàng chưa?"],
        ],
        ask: {
          q: ["What type of Pokémon does Viola use?", "Viola dùng Pokémon hệ gì?"],
          a: ["Bug", "Dragon", "Fighting"],
        },
      },
      {
        do: "gym",
        vs: "Viola",
        pokemon: [283, 666],
        say: [
          ["Let's battle!", "Đấu nào!"],
        ],
        badge: "Bug Badge",
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 40, dv: 40, stone: 1 },
  },
  {
    id: "kalos-02-03",
    no: 333,
    region: "kalos",
    chapter: 2,
    ep: 3,
    main: false,
    kind: "rocket",
    title: ["Team Rocket Strikes!", "Team Rocket tấn công!"],
    story: "Team Rocket bắt cóc Diggersby ở Route 22! Đuổi theo và giải cứu nó.",
    place: "Route 22",
    npcs: [],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [660, 664, 665],
    vs: "Team Rocket",
    steps: [
      {
        do: "trace",
        pokemon: 660,
        to: "the cave",
        say: [
          ["Look! Footprints on the ground.", "Nhìn kìa! Có dấu chân trên mặt đất."],
          ["They go to the cave. Let's follow them!", "Chúng dẫn tới hang đá. Đi theo nào!"],
        ],
        ask: { q: ["Where do the footprints go?", "Dấu chân dẫn tới đâu?"], a: ["the cave", "the hill", "the lake"] },
      },
      {
        do: "rocket",
        vs: "Team Rocket",
        pokemon: [664, 665],
        say: [
          ["We're Team Rocket! Your Pokémon are ours now!", "Bọn ta là đội Rocket! Pokémon của các ngươi giờ là của bọn ta!"],
          ["Oh no! They took Diggersby!", "Ôi không! Chúng bắt mất Diggersby!"],
        ],
        ask: {
          q: ["What do you say to them?", "Bạn nói gì với chúng?"],
          a: ["Give the Pokémon back!", "Thank you very much!", "Happy birthday!"],
        },
        npcs: ["Jessie", "James", "Meowth"],
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 20, dv: 15, stone: 0 },
  },
  {
    id: "kalos-02-04",
    no: 334,
    region: "kalos",
    chapter: 2,
    ep: 4,
    main: false,
    kind: "read",
    title: ["A Letter from Home", "Lá thư từ nhà"],
    story: "Bạn nhận được thư của mẹ ở Trung tâm Pokémon Santalune City. Đọc thư rồi chụp ảnh gửi mẹ.",
    place: "Santalune Forest",
    area: "center",
    npcs: [],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [676, 667, 668],
    steps: [
      {
        do: "read",
        text: "letter",
        say: [
          ["Dear {name},", "Con yêu,"],
          ["I hope you are happy in Santalune City. Pallet Town is sunny today.", "Mẹ mong con vui ở Santalune City. Hôm nay ở Pallet trời nắng."],
          ["Please send me a photo of Furfrou! Love, Mom", "Gửi mẹ một tấm ảnh Furfrou nhé! Thương con, Mẹ"],
        ],
        ask: { q: ["What does Mom want?", "Mẹ muốn gì?"], a: ["a photo of Furfrou", "a new hat", "some cake"] },
      },
      {
        do: "photo",
        pokemon: 676,
        pose: "eating berries",
        say: [
          ["Take a photo when Furfrou is eating berries.", "Hãy chụp ảnh khi Furfrou đang ăn quả mọng."],
        ],
        ask: {
          q: ["Choose the best caption for your photo.", "Chọn lời chú thích đúng cho bức ảnh."],
          a: ["Furfrou is eating berries.", "Furfrou is drinking water.", "Furfrou is rolling."],
        },
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 20, dv: 30, stone: 0 },
  },
  {
    id: "kalos-03-01",
    no: 335,
    region: "kalos",
    chapter: 3,
    ep: 1,
    main: true,
    kind: "meet",
    title: ["The Masked Wrestler", "Đô vật đeo mặt nạ"],
    story: "Hawlucha bảo vệ một tảng đá lớn cho các Pokémon nhỏ.",
    place: "Route 7",
    npcs: [],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [701],
    gift: { pokemon: 701, lv: 44 },
    steps: [
      {
        do: "talk",
        npc: "Friend",
        say: [
          ["Hi! I'm Friend. Nice to meet you!", "Chào bạn! Mình là Friend. Rất vui được gặp bạn!"],
          ["Can I travel with you?", "Mình đi cùng bạn được không?"],
        ],
        ask: { q: ["What is your new friend's name?", "Bạn mới của bạn tên là gì?"], a: ["Friend", "Gary", "Tom"] },
      },
      {
        do: "gift",
        pokemon: 701,
        say: [
          ["Hawlucha joins your team!", "Hawlucha gia nhập đội của bạn!"],
        ],
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 30, dv: 15, stone: 0 },
  },
  {
    id: "kalos-03-02",
    no: 336,
    region: "kalos",
    chapter: 3,
    ep: 2,
    main: false,
    kind: "practice",
    title: ["Training Day", "Ngày luyện tập"],
    story: "Một huấn luyện viên ở Route 7 thách đấu. Nhớ hệ nào mạnh hơn hệ nào nhé!",
    place: "Route 7",
    npcs: [],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [669, 670, 671],
    steps: [
      {
        do: "practice",
        vs: "Picnicker",
        pokemon: [669, 670],
        say: [
          ["Hi! I'm a Picnicker. Let's have a battle!", "Chào bạn! Mình là Cô bé dã ngoại. Đấu một trận nhé!"],
        ],
        ask: {
          q: ["Which type is strong against Psychic type?", "Hệ nào mạnh hơn hệ Siêu Linh?"],
          a: ["Ghost", "Steel", "Normal"],
        },
      },
      {
        do: "research",
        pokemon: 671,
        notes: [
          ["Florges is a Fairy type Pokémon.", "Florges là Pokémon hệ Tiên."],
          ["It is 1.1 metres tall and it weighs 10 kilograms.", "Nó cao 1.1 mét và nặng 10 ki-lô-gam."],
          ["It lives in flower gardens.", "Nó sống trong vườn hoa."],
        ],
        ask: { q: ["How tall is Florges?", "Florges cao bao nhiêu?"], a: ["1.1 metres", "2.8 metres", "0.4 metres"] },
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 20, dv: 15, stone: 0 },
  },
  {
    id: "kalos-03-03",
    no: 337,
    region: "kalos",
    chapter: 3,
    ep: 3,
    main: true,
    kind: "gym",
    title: ["Cliff Badge", "Huy hiệu Cliff"],
    story: "Grant thích leo núi. Trong trận đấu, Froakie tiến hoá thành Frogadier!",
    place: "Cyllage Gym",
    area: "gym",
    npcs: ["Grant"],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [698, 696, 656, 657],
    evolve: [656, 657],
    badge: "Cliff Badge",
    steps: [
      {
        do: "talk",
        npc: "Grant",
        say: [
          ["Welcome to the Cyllage Gym! I'm Grant.", "Chào mừng tới nhà thi đấu Cyllage! Ta là Grant."],
          ["I use Rock type Pokémon. Are you ready?", "Ta dùng Pokémon hệ Đá. Sẵn sàng chưa?"],
        ],
        ask: {
          q: ["What type of Pokémon does Grant use?", "Grant dùng Pokémon hệ gì?"],
          a: ["Rock", "Fighting", "Steel"],
        },
      },
      {
        do: "gym",
        vs: "Grant",
        pokemon: [698, 696],
        say: [
          ["Let's battle!", "Đấu nào!"],
        ],
        badge: "Cliff Badge",
      },
      {
        do: "evolve",
        from: 656,
        to: 657,
        say: [
          ["Froakie evolved into Frogadier in the middle of the battle!", "Froakie tiến hoá thành Frogadier ngay giữa trận!"],
        ],
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 40, dv: 40, stone: 1 },
  },
  {
    id: "kalos-03-04",
    no: 338,
    region: "kalos",
    chapter: 3,
    ep: 4,
    main: false,
    kind: "scene",
    title: ["Under the Stars", "Dưới bầu trời sao"],
    story: "Cả nhóm cắm trại gần Glittering Cave. Ngắm hoàng hôn, trò chuyện, và quan sát Pangoro vào buổi tối.",
    place: "Glittering Cave",
    area: "cave",
    when: "night",
    npcs: ["Clemont"],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [675, 683, 684],
    steps: [
      {
        do: "scene",
        say: [
          ["Clemont: Look at the sunset! It's beautiful.", "Clemont: Nhìn hoàng hôn kìa! Đẹp quá."],
          ["{name}: Tomorrow we will go to a new place!", "Bạn: Ngày mai chúng ta sẽ tới một nơi mới!"],
          ["Clemont: I can't wait!", "Clemont: Mình mong quá!"],
        ],
        ask: {
          q: ["When will you go to a new place?", "Khi nào bạn tới nơi mới?"],
          a: ["tomorrow", "yesterday", "last week"],
        },
      },
      {
        do: "observe",
        pokemon: 675,
        say: [
          ["Shh! Walk slowly. Don't let Pangoro see you.", "Suỵt! Đi thật chậm. Đừng để Pangoro nhìn thấy."],
          ["Look! Pangoro is training.", "Nhìn kìa! Pangoro đang luyện tập."],
        ],
        ask: { q: ["What is Pangoro doing?", "Pangoro đang làm gì?"], a: ["training", "flying", "looking at the sky"] },
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 20, dv: 30, stone: 0 },
  },
  {
    id: "kalos-04-01",
    no: 339,
    region: "kalos",
    chapter: 4,
    ep: 1,
    main: false,
    kind: "read",
    title: ["Signs of Shalour City", "Biển báo ở Shalour City"],
    story: "Đọc biển báo ở cổng Shalour City để biết giờ mở cửa. Có một Pokémon lạ trốn sau biển báo!",
    place: "Ambrette Town",
    area: "deep",
    npcs: [],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [688, 689, 692],
    steps: [
      {
        do: "read",
        text: "sign",
        say: [
          ["Welcome to Shalour City!", "Chào mừng tới Shalour City!"],
          ["The Pokémon Center is open from 7 a.m. to 10 p.m.", "Trung tâm Pokémon mở cửa từ 7 giờ sáng tới 10 giờ tối."],
        ],
        ask: {
          q: ["When does the Pokémon Center close?", "Trung tâm Pokémon đóng cửa lúc mấy giờ?"],
          a: ["at 10 p.m.", "at 7 a.m.", "at 10 a.m."],
        },
      },
      {
        do: "who",
        pokemon: 688,
        clues: [
          ["It is a Rock / Water type Pokémon.", "Nó là Pokémon hệ Đá / Nước."],
          ["It is 0.5 metres tall.", "Nó cao 0.5 mét."],
          ["It likes rolling.", "Nó thích lăn tròn."],
        ],
        ask: { q: ["Who's that Pokémon?", "Pokémon này là ai?"], a: ["Binacle", "Sliggoo", "Inkay"] },
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 20, dv: 15, stone: 0 },
  },
  {
    id: "kalos-04-02",
    no: 340,
    region: "kalos",
    chapter: 4,
    ep: 2,
    main: true,
    kind: "meet",
    title: ["The Roller-Skating Girl", "Cô bạn trượt patin"],
    story: "Korrina và Lucario đang tìm Viên đá Siêu tiến hoá. Họ đi cùng bạn một thời gian.",
    place: "Tower of Mastery",
    npcs: ["Korrina"],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [448],
    steps: [
      {
        do: "talk",
        npc: "Korrina",
        say: [
          ["Hi! I'm Korrina. Nice to meet you!", "Chào bạn! Mình là Korrina. Rất vui được gặp bạn!"],
          ["Can I travel with you?", "Mình đi cùng bạn được không?"],
        ],
        ask: { q: ["What is your new friend's name?", "Bạn mới của bạn tên là gì?"], a: ["Korrina", "Gary", "Tom"] },
      },
      {
        do: "practice",
        vs: "Korrina",
        pokemon: [448],
        say: [
          ["Let's have a friendly battle!", "Đấu giao hữu nhé!"],
        ],
        ask: { q: ["Which type is strong against Rock type?", "Hệ nào mạnh hơn hệ Đá?"], a: ["Water", "Psychic", "Bug"] },
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 20, dv: 15, stone: 0 },
  },
  {
    id: "kalos-04-03",
    no: 341,
    region: "kalos",
    chapter: 4,
    ep: 3,
    main: true,
    kind: "gym",
    title: ["Rumble Badge", "Huy hiệu Rumble"],
    story: "Korrina và Lucario rất mạnh. Fletchling tiến hoá thành Fletchinder ngay trên sân!",
    place: "Shalour Gym",
    area: "gym",
    npcs: ["Korrina"],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [619, 67, 701, 661, 662],
    evolve: [661, 662],
    badge: "Rumble Badge",
    steps: [
      {
        do: "talk",
        npc: "Korrina",
        say: [
          ["Welcome to the Shalour Gym! I'm Korrina.", "Chào mừng tới nhà thi đấu Shalour! Ta là Korrina."],
          ["I use Fighting type Pokémon. Are you ready?", "Ta dùng Pokémon hệ Giác Đấu. Sẵn sàng chưa?"],
        ],
        ask: {
          q: ["What type of Pokémon does Korrina use?", "Korrina dùng Pokémon hệ gì?"],
          a: ["Fighting", "Flying", "Rock"],
        },
      },
      {
        do: "gym",
        vs: "Korrina",
        pokemon: [619, 67, 701],
        say: [
          ["Let's battle!", "Đấu nào!"],
        ],
        badge: "Rumble Badge",
      },
      {
        do: "evolve",
        from: 661,
        to: 662,
        say: [
          ["Fletchling evolved into Fletchinder in the middle of the battle!", "Fletchling tiến hoá thành Fletchinder ngay giữa trận!"],
        ],
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 40, dv: 40, stone: 1 },
  },
  {
    id: "kalos-04-04",
    no: 342,
    region: "kalos",
    chapter: 4,
    ep: 4,
    main: false,
    kind: "order",
    title: ["Our Story So Far", "Câu chuyện của chúng mình"],
    story: "Trước khi rời Shalour City, cả nhóm cùng nhớ lại chuyện đã qua. Xếp lại câu chuyện theo đúng thứ tự.",
    place: "Shalour City",
    area: "center",
    npcs: [],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [693, 697, 699],
    steps: [
      {
        do: "order",
        events: [
          ["First, we arrived in Shalour City.", "Đầu tiên, chúng mình tới Shalour City."],
          ["Then, we met Clawitzer.", "Sau đó, chúng mình gặp Clawitzer."],
          ["Next, we won the Rumble Badge.", "Tiếp theo, chúng mình giành Rumble Badge."],
          ["Finally, we said goodbye to Shalour City.", "Cuối cùng, chúng mình tạm biệt Shalour City."],
        ],
        say: [
          ["Put the story in the right order: first, then, next, finally.", "Xếp lại câu chuyện theo đúng thứ tự: đầu tiên, sau đó, tiếp theo, cuối cùng."],
        ],
      },
      {
        do: "observe",
        pokemon: 693,
        say: [
          ["Shh! Walk slowly. Don't let Clawitzer see you.", "Suỵt! Đi thật chậm. Đừng để Clawitzer nhìn thấy."],
          ["Look! Clawitzer is swimming.", "Nhìn kìa! Clawitzer đang bơi."],
        ],
        ask: {
          q: ["What is Clawitzer doing?", "Clawitzer đang làm gì?"],
          a: ["swimming", "playing in the water", "drinking water"],
        },
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 20, dv: 30, stone: 0 },
  },
  {
    id: "kalos-05-01",
    no: 343,
    region: "kalos",
    chapter: 5,
    ep: 1,
    main: true,
    kind: "ride",
    title: ["Riding Gogoat", "Cưỡi Gogoat"],
    story: "Ở Kalos, người ta cưỡi Skiddo và Gogoat đi khắp phố.",
    place: "Route 12",
    npcs: [],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [672, 673],
    steps: [
      {
        do: "ride",
        pokemon: 672,
        say: [
          ["Climb on Skiddo's back. Hold on tight!", "Trèo lên lưng Skiddo. Bám chắc vào nhé!"],
          ["We're going across the sea.", "Chúng ta sẽ đi qua biển."],
        ],
        ask: { q: ["What do you need to do?", "Bạn cần làm gì?"], a: ["Hold on tight.", "Jump off.", "Go to sleep."] },
      },
      {
        do: "observe",
        pokemon: 673,
        say: [
          ["Shh! Walk slowly. Don't let Gogoat see you.", "Suỵt! Đi thật chậm. Đừng để Gogoat nhìn thấy."],
          ["Look! Gogoat is sleeping in the sun.", "Nhìn kìa! Gogoat đang ngủ dưới nắng."],
        ],
        ask: { q: ["What is Gogoat doing?", "Gogoat đang làm gì?"], a: ["sleeping in the sun", "laughing", "flying"] },
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 20, dv: 15, stone: 0 },
  },
  {
    id: "kalos-05-02",
    no: 344,
    region: "kalos",
    chapter: 5,
    ep: 2,
    main: true,
    kind: "rescue",
    title: ["The Little Dragon", "Chú rồng bé nhỏ"],
    story: "Goomy trốn khỏi bọn xấu và cần được che chở.",
    place: "Route 14",
    area: "swamp",
    npcs: [],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [704, 710],
    gift: { pokemon: 704, lv: 45 },
    steps: [
      {
        do: "rescue",
        say: [
          ["Help! Goomy is running away from bad people!", "Cứu với! Goomy đang chạy trốn bọn xấu!"],
        ],
        ask: { q: ["What do we need?", "Chúng ta cần gì?"], a: ["a safe place to hide", "a loud song", "a race"] },
        pokemon: 704,
      },
      {
        do: "care",
        pokemon: 704,
        need: "some berries",
        say: [
          ["Oh no! Goomy is hungry.", "Ôi không! Goomy đang đói."],
        ],
        ask: {
          q: ["Goomy is hungry. What does it need?", "Goomy đang đói. Nó cần gì?"],
          a: ["some berries", "a blanket", "a torch"],
        },
      },
      {
        do: "gift",
        pokemon: 704,
        say: [
          ["Goomy wants to come with you!", "Goomy muốn đi cùng bạn!"],
        ],
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 30, dv: 15, stone: 0 },
  },
  {
    id: "kalos-05-03",
    no: 345,
    region: "kalos",
    chapter: 5,
    ep: 3,
    main: true,
    kind: "gym",
    title: ["Plant Badge", "Huy hiệu Plant"],
    story: "Thách đấu Ramos ở Coumarine để giành Huy hiệu Plant.",
    place: "Coumarine Gym",
    area: "gym",
    npcs: ["Ramos"],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [189, 70, 673, 704, 705, 711],
    evolve: [704, 705],
    badge: "Plant Badge",
    steps: [
      {
        do: "talk",
        npc: "Ramos",
        say: [
          ["Welcome to the Coumarine Gym! I'm Ramos.", "Chào mừng tới nhà thi đấu Coumarine! Ta là Ramos."],
          ["I use Grass type Pokémon. Are you ready?", "Ta dùng Pokémon hệ Cỏ. Sẵn sàng chưa?"],
        ],
        ask: {
          q: ["What type of Pokémon does Ramos use?", "Ramos dùng Pokémon hệ gì?"],
          a: ["Grass", "Rock", "Fighting"],
        },
      },
      {
        do: "gym",
        vs: "Ramos",
        pokemon: [189, 70, 673],
        say: [
          ["Let's battle!", "Đấu nào!"],
        ],
        badge: "Plant Badge",
      },
      {
        do: "evolve",
        from: 704,
        to: 705,
        say: [
          ["Goomy evolved into Sliggoo in the middle of the battle!", "Goomy tiến hoá thành Sliggoo ngay giữa trận!"],
        ],
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 40, dv: 40, stone: 1 },
  },
  {
    id: "kalos-05-04",
    no: 346,
    region: "kalos",
    chapter: 5,
    ep: 4,
    main: false,
    kind: "ride",
    title: ["Riding Dragalge", "Cưỡi Dragalge"],
    story: "Đường tới Route 12 quá xa. Dragalge sẽ chở bạn đi. Ở bên kia có Phantump đang chờ.",
    place: "Route 12",
    npcs: [],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [690, 691, 708],
    ride: 691,
    steps: [
      {
        do: "ride",
        pokemon: 691,
        say: [
          ["Climb on Dragalge's back. Hold on tight!", "Trèo lên lưng Dragalge. Bám chắc vào nhé!"],
          ["We're going across the river.", "Chúng ta sẽ đi qua con sông."],
        ],
        ask: { q: ["What do you need to do?", "Bạn cần làm gì?"], a: ["Hold on tight.", "Jump off.", "Go to sleep."] },
      },
      {
        do: "research",
        pokemon: 708,
        notes: [
          ["Phantump is a Ghost / Grass type Pokémon.", "Phantump là Pokémon hệ Ma / Cỏ."],
          ["It is 0.4 metres tall and it weighs 7 kilograms.", "Nó cao 0.4 mét và nặng 7 ki-lô-gam."],
          ["It lives in dark, old towers.", "Nó sống trong những toà tháp cũ tối tăm."],
        ],
        ask: {
          q: ["Where does Phantump live?", "Phantump sống ở đâu?"],
          a: ["in dark, old towers", "in forests", "in swamps"],
        },
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 20, dv: 30, stone: 0 },
  },
  {
    id: "kalos-06-01",
    no: 347,
    region: "kalos",
    chapter: 6,
    ep: 1,
    main: true,
    kind: "care",
    title: ["The Bat Egg", "Quả trứng dơi"],
    story: "Quả trứng bạn nhận nở ra Noibat nhỏ xíu, rất thích táo.",
    place: "Lumiose City",
    npcs: [],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [714],
    gift: { pokemon: 714, lv: 45 },
    steps: [
      {
        do: "care",
        pokemon: 714,
        need: "a good sleep",
        say: [
          ["Oh no! Noibat is tired.", "Ôi không! Noibat đang mệt."],
        ],
        ask: {
          q: ["Noibat is tired. What does it need?", "Noibat đang mệt. Nó cần gì?"],
          a: ["a good sleep", "a race", "a battle"],
        },
      },
      {
        do: "gift",
        pokemon: 714,
        say: [
          ["Noibat trusts you now!", "Noibat đã tin tưởng bạn!"],
        ],
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 30, dv: 15, stone: 0 },
  },
  {
    id: "kalos-06-02",
    no: 348,
    region: "kalos",
    chapter: 6,
    ep: 2,
    main: false,
    kind: "duo",
    title: ["Double Battle", "Đấu đôi"],
    story: "Bạn và Clemont cùng đấu đôi với hai huấn luyện viên ở Lumiose Gym.",
    place: "Lumiose Gym",
    area: "gym",
    npcs: ["Clemont"],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [686, 687, 694],
    steps: [
      {
        do: "duo",
        vs: "Two Trainers",
        pokemon: [686, 687],
        say: [
          ["Let's do it together, Clemont!", "Cùng nhau nào, Clemont!"],
        ],
        ask: {
          q: ["Which type is strong against Flying type?", "Hệ nào mạnh hơn hệ Bay?"],
          a: ["Rock", "Grass", "Fighting"],
        },
        partner: "Clemont",
      },
      {
        do: "photo",
        pokemon: 694,
        pose: "running",
        say: [
          ["Take a photo when Helioptile is running.", "Hãy chụp ảnh khi Helioptile đang chạy."],
        ],
        ask: {
          q: ["Choose the best caption for your photo.", "Chọn lời chú thích đúng cho bức ảnh."],
          a: ["Helioptile is running.", "Helioptile is drinking water.", "Helioptile is smelling flowers."],
        },
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 20, dv: 15, stone: 0 },
  },
  {
    id: "kalos-06-03",
    no: 349,
    region: "kalos",
    chapter: 6,
    ep: 3,
    main: true,
    kind: "gym",
    title: ["Voltage Badge", "Huy hiệu Voltage"],
    story: "Thủ lĩnh hoá ra là Clemont — người bạn đồng hành của bạn!",
    place: "Lumiose Gym",
    area: "gym",
    npcs: ["Clemont"],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [659, 695, 405, 705, 706],
    evolve: [705, 706],
    badge: "Voltage Badge",
    steps: [
      {
        do: "talk",
        npc: "Clemont",
        say: [
          ["Welcome to the Lumiose Gym! I'm Clemont.", "Chào mừng tới nhà thi đấu Lumiose! Ta là Clemont."],
          ["I use Normal type Pokémon. Are you ready?", "Ta dùng Pokémon hệ Thường. Sẵn sàng chưa?"],
        ],
        ask: {
          q: ["What type of Pokémon does Clemont use?", "Clemont dùng Pokémon hệ gì?"],
          a: ["Normal", "Fire", "Ghost"],
        },
      },
      {
        do: "gym",
        vs: "Clemont",
        pokemon: [659, 695, 405],
        say: [
          ["Let's battle!", "Đấu nào!"],
        ],
        badge: "Voltage Badge",
      },
      {
        do: "evolve",
        from: 705,
        to: 706,
        say: [
          ["Sliggoo evolved into Goodra in the middle of the battle!", "Sliggoo tiến hoá thành Goodra ngay giữa trận!"],
        ],
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 40, dv: 40, stone: 1 },
  },
  {
    id: "kalos-06-04",
    no: 350,
    region: "kalos",
    chapter: 6,
    ep: 4,
    main: true,
    kind: "farewell",
    title: ["Goodbye, Friend", "Tạm biệt bạn nhé"],
    story: "Goodra quay về đầm lầy để bảo vệ các bạn nhỏ ở đó.",
    place: "Route 14",
    area: "swamp",
    npcs: [],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [706],
    farewell: 706,
    steps: [
      {
        do: "scene",
        say: [
          ["Goodra has to stay here.", "Goodra phải ở lại đây rồi."],
          ["It's the best for it.", "Đó là điều tốt nhất cho nó."],
        ],
      },
      {
        do: "farewell",
        pokemon: 706,
        say: [
          ["Goodbye, Goodra. I will miss you.", "Tạm biệt Goodra. Mình sẽ nhớ bạn lắm."],
        ],
        ask: {
          q: ["What do you say to your friend?", "Bạn nói gì với người bạn?"],
          a: ["Goodbye! Take care!", "Good morning!", "Happy birthday!"],
        },
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 20, dv: 30, stone: 0 },
  },
  {
    id: "kalos-07-01",
    no: 351,
    region: "kalos",
    chapter: 7,
    ep: 1,
    main: true,
    kind: "gym",
    title: ["Fairy Badge", "Huy hiệu Fairy"],
    story: "Thách đấu Valerie ở Laverre để giành Huy hiệu Fairy.",
    place: "Laverre Gym",
    area: "gym",
    npcs: ["Valerie"],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [682, 303, 700],
    badge: "Fairy Badge",
    steps: [
      {
        do: "talk",
        npc: "Valerie",
        say: [
          ["Welcome to the Laverre Gym! I'm Valerie.", "Chào mừng tới nhà thi đấu Laverre! Ta là Valerie."],
          ["I use Fairy type Pokémon. Are you ready?", "Ta dùng Pokémon hệ Tiên. Sẵn sàng chưa?"],
        ],
        ask: {
          q: ["What type of Pokémon does Valerie use?", "Valerie dùng Pokémon hệ gì?"],
          a: ["Fairy", "Flying", "Grass"],
        },
      },
      {
        do: "gym",
        vs: "Valerie",
        pokemon: [682, 303, 700],
        say: [
          ["Let's battle!", "Đấu nào!"],
        ],
        badge: "Fairy Badge",
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 40, dv: 40, stone: 1 },
  },
  {
    id: "kalos-07-02",
    no: 352,
    region: "kalos",
    chapter: 7,
    ep: 2,
    main: true,
    kind: "festival",
    title: ["Serena's Showcase", "Màn trình diễn của Serena"],
    story: "Serena và Braixen biểu diễn trong buổi Showcase.",
    place: "Showcase Hall",
    npcs: ["Serena"],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [654, 674],
    steps: [
      {
        do: "festival",
        event: "dance contest",
        say: [
          ["Welcome to the Laverre City festival!", "Chào mừng tới lễ hội Laverre City!"],
          ["The dance contest starts at seven o'clock.", "Cuộc thi nhảy bắt đầu lúc 7 giờ."],
        ],
        ask: {
          q: ["What time does the dance contest start?", "Cuộc thi nhảy bắt đầu lúc mấy giờ?"],
          a: ["at seven o'clock", "at two o'clock", "at four o'clock"],
        },
      },
      {
        do: "photo",
        pokemon: 654,
        pose: "playing",
        say: [
          ["Take a photo when Braixen is playing.", "Hãy chụp ảnh khi Braixen đang chơi đùa."],
        ],
        ask: {
          q: ["Choose the best caption for your photo.", "Chọn lời chú thích đúng cho bức ảnh."],
          a: ["Braixen is playing.", "Braixen is floating in the air.", "Braixen is singing."],
        },
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 20, dv: 15, stone: 0 },
  },
  {
    id: "kalos-07-03",
    no: 353,
    region: "kalos",
    chapter: 7,
    ep: 3,
    main: false,
    kind: "interview",
    title: ["What Do You Like?", "Bạn thích Pokémon nào?"],
    story: "Phóng viên nhí như bạn đi phỏng vấn người dân Laverre City: Pokémon bạn thích nhất là gì?",
    place: "Anistar City",
    npcs: [],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [677, 685, 655],
    steps: [
      {
        do: "interview",
        npcs: ["Sara", "Lily", "Nina"],
        say: [
          ["What's your favourite Pokémon?", "Pokémon bạn thích nhất là gì?"],
          ["Sara: My favourite Pokémon is Espurr.", "Sara: Pokémon mình thích nhất là Espurr."],
          ["Lily: My favourite Pokémon is Slurpuff.", "Lily: Pokémon mình thích nhất là Slurpuff."],
          ["Nina: My favourite Pokémon is Delphox.", "Nina: Pokémon mình thích nhất là Delphox."],
        ],
        ask: { q: ["Who likes Espurr?", "Ai thích Espurr?"], a: ["Sara", "Lily", "Nina"] },
      },
      {
        do: "research",
        pokemon: 677,
        notes: [
          ["Espurr is a Psychic type Pokémon.", "Espurr là Pokémon hệ Siêu Linh."],
          ["It is 0.3 metres tall and it weighs 3.5 kilograms.", "Nó cao 0.3 mét và nặng 3.5 ki-lô-gam."],
          ["It lives in quiet, old places.", "Nó sống ở nơi yên tĩnh, cổ xưa."],
        ],
        ask: { q: ["How tall is Espurr?", "Espurr cao bao nhiêu?"], a: ["0.3 metres", "0.8 metres", "0.1 metres"] },
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 20, dv: 15, stone: 0 },
  },
  {
    id: "kalos-07-04",
    no: 354,
    region: "kalos",
    chapter: 7,
    ep: 4,
    main: true,
    kind: "gym",
    title: ["Psychic Badge", "Huy hiệu Psychic"],
    story: "Frogadier tiến hoá thành Greninja. Khi bạn và Greninja đồng lòng, nó biến hình thật đặc biệt!",
    place: "Anistar Gym",
    area: "gym",
    npcs: ["Olympia"],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [678, 561, 657, 658],
    evolve: [657, 658],
    badge: "Psychic Badge",
    steps: [
      {
        do: "talk",
        npc: "Olympia",
        say: [
          ["Welcome to the Anistar Gym! I'm Olympia.", "Chào mừng tới nhà thi đấu Anistar! Ta là Olympia."],
          ["I use Psychic type Pokémon. Are you ready?", "Ta dùng Pokémon hệ Siêu Linh. Sẵn sàng chưa?"],
        ],
        ask: {
          q: ["What type of Pokémon does Olympia use?", "Olympia dùng Pokémon hệ gì?"],
          a: ["Psychic", "Dark", "Fighting"],
        },
      },
      {
        do: "gym",
        vs: "Olympia",
        pokemon: [678, 561],
        say: [
          ["Let's battle!", "Đấu nào!"],
        ],
        badge: "Psychic Badge",
      },
      {
        do: "evolve",
        from: 657,
        to: 658,
        say: [
          ["Frogadier evolved into Greninja in the middle of the battle!", "Frogadier tiến hoá thành Greninja ngay giữa trận!"],
        ],
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 40, dv: 55, stone: 1 },
  },
  {
    id: "kalos-08-01",
    no: 355,
    region: "kalos",
    chapter: 8,
    ep: 1,
    main: false,
    kind: "directions",
    title: ["Finding the Way in Snowbelle City", "Tìm đường ở Snowbelle City"],
    story: "Snowbelle City rộng quá! Hỏi cô cảnh sát Jenny đường tới Trung tâm Pokémon. Trên đường đi, có một Bergmite đang chơi.",
    place: "Route 17",
    area: "deep",
    npcs: ["Officer Jenny"],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [712, 679, 680],
    steps: [
      {
        do: "directions",
        npc: "Officer Jenny",
        to: "the Pokémon Center",
        say: [
          ["Excuse me, where is the Pokémon Center?", "Xin lỗi, Trung tâm Pokémon ở đâu ạ?"],
          ["Go past the fountain. It is in front of the park.", "Đi qua đài phun nước. Nó ở phía trước công viên."],
        ],
        ask: {
          q: ["Where is the Pokémon Center?", "Trung tâm Pokémon ở đâu?"],
          a: ["in front of the park", "behind the school", "between the two red houses"],
        },
      },
      {
        do: "observe",
        pokemon: 712,
        say: [
          ["Shh! Walk slowly. Don't let Bergmite see you.", "Suỵt! Đi thật chậm. Đừng để Bergmite nhìn thấy."],
          ["Look! Bergmite is swimming.", "Nhìn kìa! Bergmite đang bơi."],
        ],
        ask: {
          q: ["What is Bergmite doing?", "Bergmite đang làm gì?"],
          a: ["swimming", "floating in the air", "looking at the sky"],
        },
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 20, dv: 15, stone: 0 },
  },
  {
    id: "kalos-08-02",
    no: 356,
    region: "kalos",
    chapter: 8,
    ep: 2,
    main: true,
    kind: "care",
    title: ["The Little Squishy", "Bé Squishy"],
    story: "Bonnie chăm sóc một Pokémon nhỏ xanh tên Squishy. Nó có sức mạnh bí ẩn.",
    place: "Winding Woods",
    area: "swamp",
    npcs: ["Bonnie"],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [718],
    steps: [
      {
        do: "care",
        pokemon: 718,
        need: "some berries",
        say: [
          ["Oh no! Zygarde is hungry.", "Ôi không! Zygarde đang đói."],
        ],
        ask: {
          q: ["Zygarde is hungry. What does it need?", "Zygarde đang đói. Nó cần gì?"],
          a: ["some berries", "a blanket", "a torch"],
        },
      },
      {
        do: "research",
        pokemon: 718,
        notes: [
          ["Zygarde is a Dragon / Ground type Pokémon.", "Zygarde là Pokémon hệ Rồng / Đất."],
          ["It is 5 metres tall and it weighs 305 kilograms.", "Nó cao 5 mét và nặng 305 ki-lô-gam."],
          ["It lives near lakes and high mountains.", "Nó sống gần hồ nước và núi cao."],
        ],
        ask: { q: ["What type is Zygarde?", "Zygarde thuộc hệ gì?"], a: ["Dragon / Ground", "Bug", "Fighting"] },
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 20, dv: 15, stone: 0 },
  },
  {
    id: "kalos-08-03",
    no: 357,
    region: "kalos",
    chapter: 8,
    ep: 3,
    main: true,
    kind: "gym",
    title: ["Iceberg Badge", "Huy hiệu Iceberg"],
    story: "Thách đấu Wulfric ở Snowbelle để giành Huy hiệu Iceberg.",
    place: "Snowbelle Gym",
    area: "gym",
    npcs: ["Wulfric"],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [460, 713, 662, 663],
    evolve: [662, 663],
    badge: "Iceberg Badge",
    steps: [
      {
        do: "talk",
        npc: "Wulfric",
        say: [
          ["Welcome to the Snowbelle Gym! I'm Wulfric.", "Chào mừng tới nhà thi đấu Snowbelle! Ta là Wulfric."],
          ["I use Grass type Pokémon. Are you ready?", "Ta dùng Pokémon hệ Cỏ. Sẵn sàng chưa?"],
        ],
        ask: {
          q: ["What type of Pokémon does Wulfric use?", "Wulfric dùng Pokémon hệ gì?"],
          a: ["Grass", "Dark", "Fire"],
        },
      },
      {
        do: "gym",
        vs: "Wulfric",
        pokemon: [460, 713],
        say: [
          ["Let's battle!", "Đấu nào!"],
        ],
        badge: "Iceberg Badge",
      },
      {
        do: "evolve",
        from: 662,
        to: 663,
        say: [
          ["Fletchinder evolved into Talonflame in the middle of the battle!", "Fletchinder tiến hoá thành Talonflame ngay giữa trận!"],
        ],
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 40, dv: 40, stone: 1 },
  },
  {
    id: "kalos-08-04",
    no: 358,
    region: "kalos",
    chapter: 8,
    ep: 4,
    main: true,
    kind: "evolve",
    title: ["A New Form", "Hình dạng mới"],
    story: "Noibat tiến hoá thành Noivern để cứu bạn khỏi Pokémon xấu.",
    place: "Route 17",
    npcs: [],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [714, 715],
    evolve: [714, 715],
    steps: [
      {
        do: "practice",
        vs: "wild",
        pokemon: [714],
        say: [
          ["This battle is very hard!", "Trận đấu này khó quá!"],
        ],
        ask: {
          q: ["Which type is strong against Flying type?", "Hệ nào mạnh hơn hệ Bay?"],
          a: ["Rock", "Poison", "Dark"],
        },
      },
      {
        do: "evolve",
        from: 714,
        to: 715,
        say: [
          ["Look! Noibat is glowing…", "Nhìn kìa! Noibat đang phát sáng…"],
          ["Noibat evolved into Noivern!", "Noibat đã tiến hoá thành Noivern!"],
        ],
        ask: { q: ["What did Noibat evolve into?", "Noibat tiến hoá thành gì?"], a: ["Noivern", "Scatterbug", "Gogoat"] },
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 20, dv: 30, stone: 0 },
  },
  {
    id: "kalos-09-01",
    no: 359,
    region: "kalos",
    chapter: 9,
    ep: 1,
    main: false,
    kind: "talk",
    title: ["Welcome to Lumiose Stadium", "Chào mừng tới Lumiose Stadium"],
    story: "Bạn tới Lumiose Stadium. Ghé Trung tâm Pokémon để cô Joy chăm sóc Pokémon, rồi tìm hiểu về Dedenne sống quanh đây.",
    place: "Lumiose Stadium",
    area: "center",
    npcs: ["Nurse Joy"],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [702, 703, 707, 719],
    steps: [
      {
        do: "talk",
        npc: "Nurse Joy",
        say: [
          ["Welcome to the Pokémon Center in Lumiose Stadium!", "Chào mừng tới Trung tâm Pokémon Lumiose Stadium!"],
          ["Let me take care of your Pokémon.", "Để cô chăm sóc Pokémon cho cháu nhé."],
          ["They will be ready in five minutes.", "Năm phút nữa chúng sẽ khoẻ lại."],
        ],
        ask: {
          q: ["How long do you need to wait?", "Bạn phải chờ bao lâu?"],
          a: ["five minutes", "five hours", "five days"],
        },
      },
      {
        do: "research",
        pokemon: 702,
        notes: [
          ["Dedenne is an Electric / Fairy type Pokémon.", "Dedenne là Pokémon hệ Điện / Tiên."],
          ["It is 0.2 metres tall and it weighs 2.2 kilograms.", "Nó cao 0.2 mét và nặng 2.2 ki-lô-gam."],
          ["It lives near power plants.", "Nó sống gần nhà máy điện."],
        ],
        ask: {
          q: ["Where does Dedenne live?", "Dedenne sống ở đâu?"],
          a: ["near power plants", "in lakes and the sea", "in cold, snowy places"],
        },
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 20, dv: 15, stone: 0 },
  },
  {
    id: "kalos-09-02",
    no: 360,
    region: "kalos",
    chapter: 9,
    ep: 2,
    main: true,
    kind: "league",
    title: ["The Final Battle", "Trận chung kết"],
    story: "Chung kết giải Lumiose: Greninja đối đầu Charizard siêu tiến hoá của Alain!",
    place: "Lumiose Stadium",
    area: "gym",
    npcs: ["Alain"],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [6, 658, 720],
    steps: [
      {
        do: "talk",
        npc: "Alain",
        say: [
          ["I'm Alain. I won't lose!", "Mình là Alain. Mình sẽ không thua đâu!"],
        ],
        ask: {
          q: ["What do you say before a battle?", "Trước trận đấu bạn nói gì?"],
          a: ["Let's do our best!", "Good night!", "I'm hungry."],
        },
      },
      {
        do: "league",
        vs: "Alain",
        pokemon: [6, 658, 720],
        say: [
          ["Go! Do your best!", "Tiến lên! Cố hết sức nào!"],
        ],
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 60, dv: 60, stone: 1 },
  },
  {
    id: "kalos-09-03",
    no: 361,
    region: "kalos",
    chapter: 9,
    ep: 3,
    main: true,
    kind: "rocket",
    title: ["The Giant Roots", "Những rễ cây khổng lồ"],
    story: "Đội Flare dùng Zygarde làm rễ cây mọc khắp thành phố. Cả Kalos cùng chung tay!",
    place: "Prism Tower",
    npcs: ["Lysandre"],
    with: ["Clemont", "Bonnie", "Serena"],
    pokemon: [718, 716, 717, 721],
    vs: "Team Flare",
    steps: [
      {
        do: "rocket",
        vs: "Team Flare",
        pokemon: [718, 716],
        say: [
          ["Team Flare wants a beautiful world… only for us!", "Đội Flare muốn một thế giới đẹp… chỉ cho bọn ta!"],
          ["Oh no! They took Pikachu!", "Ôi không! Chúng bắt mất Pikachu!"],
        ],
        ask: {
          q: ["What do you say to them?", "Bạn nói gì với chúng?"],
          a: ["Give the Pokémon back!", "Thank you very much!", "Happy birthday!"],
        },
        npcs: ["Team Flare Grunt"],
      },
      {
        do: "rescue",
        pokemon: 25,
        say: [
          ["Help! Pikachu is caught in a fishing net!", "Cứu với! Pikachu bị mắc vào lưới đánh cá!"],
        ],
        ask: { q: ["What do you need to help it?", "Bạn cần gì để giúp nó?"], a: ["scissors", "a pillow", "a cup"] },
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 20, dv: 15, stone: 0 },
  },
  {
    id: "kalos-09-04",
    no: 362,
    region: "kalos",
    chapter: 9,
    ep: 4,
    main: true,
    kind: "farewell",
    title: ["Goodbye, Friend", "Tạm biệt bạn nhé"],
    story: "Greninja ở lại cùng Zygarde dọn sạch rễ cây khắp Kalos. Các bạn cũng chia tay nhau.",
    place: "Terminus Cave",
    npcs: [],
    with: ["Clemont", "Bonnie", "Serena"],
    leave: ["Serena", "Clemont", "Bonnie"],
    pokemon: [658],
    farewell: 658,
    steps: [
      {
        do: "scene",
        say: [
          ["Greninja has to stay here.", "Greninja phải ở lại đây rồi."],
          ["It's the best for it.", "Đó là điều tốt nhất cho nó."],
        ],
      },
      {
        do: "farewell",
        pokemon: 658,
        say: [
          ["Goodbye, Greninja. I will miss you.", "Tạm biệt Greninja. Mình sẽ nhớ bạn lắm."],
        ],
        ask: {
          q: ["What do you say to your friend?", "Bạn nói gì với người bạn?"],
          a: ["Goodbye! Take care!", "Good morning!", "Happy birthday!"],
        },
      },
      {
        do: "lesson",
        say: [
          ["Now let's do today's lesson!", "Giờ cùng làm bài học hôm nay nào!"],
        ],
      },
    ],
    reward: { kn: 20, dv: 30, stone: 0 },
  },
];
