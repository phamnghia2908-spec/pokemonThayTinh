/**
 * 3d-story-places.js — ĐỊA ĐIỂM CỐT TRUYỆN → CHỖ TRÊN BẢN ĐỒ (Đợt B, 04/12/2026). Sửa ở đây, không cần đụng code.
 *
 *  Mỗi địa điểm (place) của nhiệm vụ được đặt vào nơi có cảnh giống nhất trên map. Cách ghi:
 *    { city: 'lab' }                → trước cửa 1 toà nhà ở Thành phố Khởi Đầu (lab, center, police, school, mom, daycare, post, bakery, flower, home2)
 *    { gym: 0..4 }                  → cạnh 1 trong 5 nhà thi đấu ở quảng trường (0 Đồng cỏ · 1 Bờ biển · 2 Núi tuyết · 3 Hẻm núi · 4 Vườn hoa)
 *    { spot: 'shop' | 'rank' | 'vocab' } → cạnh Cửa hàng / Bảng xếp hạng / Ngôi nhà Từ vựng
 *    { zone: 'grass', ang: 0, r: 0.5 } → trong 1 khu lớp. r: 0 = tâm khu, 1 = mép khu. ang (độ): 0 = phía ngoài cùng,
 *                                      180 = phía gần quảng trường, 90 / -90 = hai bên.
 *    { area: 'swamp' }              → NGAY NGOÀI mép 1 vùng đặc thù (swamp, cave, canyon, mountain, volcano) — đứng ngoài để em nào cũng tới được.
 *  Chỗ ghi ra có vật cản (cây, nước) thì game tự dời sang chỗ đứng được gần nhất.
 */
export const STORY_PLACES = {
  // ── Thành phố Khởi Đầu (phòng nghiên cứu, trung tâm, nhà thi đấu, sân vận động…) ──
  "Professor Oak's Lab": { city: 'lab' },
  'Viridian City': { city: 'center' },
  'Pewter Museum': { city: 'school' },
  'Pewter City': { city: 'home2' },
  'Cerulean City': { city: 'center' },
  'Vermilion City': { city: 'post' },
  'Saffron City': { city: 'center' },
  'Celadon City': { city: 'flower' },
  'Fuchsia City': { city: 'daycare' },
  'Perfume Shop': { city: 'flower' },
  'Celadon Department Store': { spot: 'shop' },
  'Indigo Plateau': { spot: 'rank' },
  'Indigo Stadium': { spot: 'rank' },
  'Saffron Arena': { spot: 'rank' },
  'Pummelo Stadium': { spot: 'rank' },
  'Pewter Gym': { gym: 0 },
  'Viridian Gym': { gym: 0 },
  'Cerulean Gym': { gym: 1 },
  'Mikan Gym': { gym: 1 },
  'Trovita Gym': { gym: 1 },
  'Vermilion Gym': { gym: 2 },
  'Cinnabar Gym': { gym: 3 },
  'Saffron Gym': { gym: 3 },
  'Fuchsia Gym': { gym: 3 },
  'Celadon Gym': { gym: 4 },
  // ── Đồng cỏ (đường cỏ, rừng) ──
  'Route 1': { zone: 'grass', ang: 180, r: 0.62 },
  'Route 2': { zone: 'grass', ang: 150, r: 0.55 },
  'Route 3': { zone: 'grass', ang: -150, r: 0.55 },
  'Route 24': { zone: 'grass', ang: 120, r: 0.45 },
  'Route 25': { zone: 'grass', ang: 90, r: 0.5 },
  'Route 11': { zone: 'grass', ang: -120, r: 0.45 },
  'Route 8': { zone: 'grass', ang: -90, r: 0.5 },
  'Route 16': { zone: 'grass', ang: 60, r: 0.55 },
  'Route 15': { zone: 'grass', ang: -60, r: 0.55 },
  'Viridian Forest': { zone: 'grass', ang: 20, r: 0.35 },
  'Safari Zone': { zone: 'grass', ang: -20, r: 0.6 },
  'Kangaskhan Valley': { zone: 'grass', ang: 0, r: 0.7 },
  'Hidden Village': { area: 'swamp' },
  'Toxic Swamp': { area: 'swamp' },
  // ── Bờ biển, biển ──
  'Cerulean Cape': { zone: 'beach', ang: 150, r: 0.5 },
  'Vermilion Beach': { zone: 'beach', ang: 180, r: 0.4 },
  'S.S. Anne': { zone: 'beach', ang: -160, r: 0.55 },
  'Butterfree Coast': { zone: 'beach', ang: 120, r: 0.6 },
  'Valencia Island': { zone: 'beach', ang: 60, r: 0.5 },
  'Tangelo Island': { zone: 'beach', ang: -60, r: 0.5 },
  'Grapefruit Islands': { zone: 'beach', ang: 20, r: 0.6 },
  'Shamouti Island': { zone: 'beach', ang: -20, r: 0.7 },
  // ── Tuyết ──
  'Seafoam Islands': { zone: 'snow', ang: -150, r: 0.5 },
  // ── Hang, núi, hẻm ──
  'Mt. Moon': { zone: 'canyon', ang: 170, r: 0.5 },
  'Grampa Canyon': { zone: 'canyon', ang: -160, r: 0.45 },
  'Pokémon Tower': { area: 'cave' },
  'Pokémon Mansion': { area: 'cave' },
  'Lavender Town': { area: 'cave' },
};
/** địa điểm chưa có trong bảng → dùng chỗ này */
export const PLACE_DEFAULT = { zone: 'grass', ang: 180, r: 0.5 };

/** Nhân vật cốt truyện ở ĐÂU khi không có nhiệm vụ (ai cũng thấy). Không ghi → nơi họ xuất hiện lần đầu trong truyện. */
export const NPC_HOME = { 'Misty': 'Cerulean Gym', 'Brock': 'Pewter Gym', 'Gary': 'Route 2', 'Tracey': 'Valencia Island', 'Jessie & James': 'Route 11' };

/** Cư dân thành phố (3d-npc.js) đóng luôn vai trong truyện khi nhiệm vụ diễn ra trong thành phố */
export const RESIDENT_OF = { 'Professor Oak': 'oak', 'Nurse Joy': 'joy', 'Officer Jenny': 'jenny', 'Mom': 'mom' };

/** Tên gộp: Jessie, James, Meowth → 1 nhóm. Tên không có hình riêng → hình chung. */
export const NAME_JOIN = { 'Jessie': 'Jessie & James', 'James': 'Jessie & James', 'Meowth': 'Jessie & James', 'Team Rocket': 'Jessie & James' };
export const EXTRA_SPR = { 'Nina': 'lass', 'Lily': 'beauty', 'Sara': 'lass', 'Ben': 'youngster', 'Picnicker': 'picnicker', 'Fisherman': 'fisherman' };

/** Câu chào bâng quơ (khi bạn KHÔNG mang nhiệm vụ của người này) theo vai */
export const ROLE_LINES = {
  'Bạn đồng hành': [['Hi! Where are you going?', 'Chào! Bạn đi đâu đấy?'], ['Let\'s train hard together!', 'Cùng luyện tập chăm chỉ nhé!'], ['My Pokémon are my friends.', 'Pokémon là bạn của mình.']],
  'Thủ lĩnh nhà thi đấu': [['I am a Gym Leader.', 'Tôi là thủ lĩnh nhà thi đấu.'], ['Train hard, then come and battle me!', 'Luyện tập chăm vào rồi tới đấu với tôi nhé!']],
  'Đối thủ': [['Hey! I\'m better than you!', 'Này! Tớ giỏi hơn cậu đấy!'], ['Smell you later!', 'Hẹn gặp lại nhé, đồ chậm chạp!']],
  'Phản diện': [['Prepare for trouble!', 'Chuẩn bị gặp rắc rối đi!'], ['We want your Pikachu!', 'Bọn ta muốn con Pikachu của ngươi!'], ['Team Rocket is blasting off!', 'Đội Hoả Tiễn bay xa rồi!']],
  'Giáo sư / Tiến sĩ': [['Pokémon are wonderful!', 'Pokémon thật tuyệt vời!'], ['I study Pokémon every day.', 'Ngày nào tôi cũng nghiên cứu Pokémon.']],
  '': [['Hello! Nice to meet you!', 'Xin chào! Rất vui được gặp bạn!'], ['What a nice day!', 'Hôm nay đẹp trời quá!'], ['Good luck on your journey!', 'Chúc bạn đi đường may mắn!']],
};

/** Câu mẫu để học sinh ĐÁP LẠI khi bước không có câu hỏi (theo kiểu bước) */
export const REPLY = {
  talk: [['Thank you!', 'Cảm ơn ạ!'], ['OK! Let\'s go!', 'Được! Đi thôi!']],
  meet: [['Nice to meet you!', 'Rất vui được gặp bạn!'], ['Hello! I\'m {name}.', 'Xin chào! Mình là {name}.']],
  gift: [['Thank you so much!', 'Cảm ơn nhiều ạ!'], ['Wow! I love it!', 'Ôi! Mình thích lắm!']],
  farewell: [['Goodbye! See you!', 'Tạm biệt! Hẹn gặp lại!'], ['I will miss you.', 'Mình sẽ nhớ bạn.']],
  evolve: [['Wow! It evolved!', 'Ôi! Nó tiến hoá rồi!'], ['You are so strong!', 'Bạn mạnh quá!']],
  observe: [['Wow! I see it!', 'Ôi! Mình thấy nó rồi!'], ['It is so cute!', 'Nó dễ thương quá!']],
  rescue: [['Don\'t worry! I\'m here!', 'Đừng lo! Có mình đây!'], ['Let\'s help it!', 'Cùng giúp nó nào!']],
  care: [['Are you OK?', 'Bạn ổn chứ?'], ['Let\'s help it!', 'Cùng giúp nó nào!']],
  directions: [['Thank you! Let\'s go!', 'Cảm ơn! Đi thôi!'], ['Turn left. OK!', 'Rẽ trái. Được rồi!']],
  call: [['Hello! I\'m OK.', 'A lô! Con ổn ạ.'], ['Thank you! Bye!', 'Cảm ơn! Chào nhé!']],
  fight: [['Let\'s battle!', 'Đấu thôi!'], ['I\'m ready!', 'Mình sẵn sàng rồi!']],
  scene: [['Wow!', 'Ôi!'], ['Let\'s go!', 'Đi thôi!']],
  default: [['OK! Let\'s go!', 'Được! Đi thôi!'], ['Wow! Cool!', 'Ôi! Hay quá!']],
};
