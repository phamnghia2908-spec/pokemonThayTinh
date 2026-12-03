/**
 * Đồng bộ dữ liệu "cứu game" (EXP, Danh vọng, Pokémon sở hữu, trang bị, chuỗi
 * ngày chơi...) lên Firebase "pokemon-capture-10d03".
 *
 * Logic lưu giống HỆT saveToFirestore() trong pkm_results.html — chỉ tách ra
 * file riêng để pkm.html cũng gọi được lúc bấm Thoát, không còn phải đợi học
 * sinh tự vào pkm_results.html bấm nút mới lưu.
 */
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getFirestore, doc, setDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
const FIREBASE_CONFIG = {
    apiKey: "AIzaSyCCVdzWiiFvcWiHVJN-x33YKarsjyziS8E",
    authDomain: "pokemon-capture-10d03.firebaseapp.com",
    projectId: "pokemon-capture-10d03",
    storageBucket: "pokemon-capture-10d03.firebasestorage.app",
    messagingSenderId: "1068125543917",
    appId: "1:1068125543917:web:57de4365ee56729ea8dbe4"
};
// getApps().find/getApp() — tránh lỗi "app already exists" nếu trang nào đó
// (ví dụ pkm.html) đã tự khởi tạo sẵn cùng 1 Firebase app này ở nơi khác.
const app = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
const db  = getFirestore(app);
// ✅ PHẢI giống hệt danh sách SAVE_KEYS trong pkm_results.html
const SAVE_KEYS = [
    'pkm_inventory', 'pkm_global_exp', 'pkm_global_dv',
    'pkm_passed_maps', 'pkm_equipped', 'pkm_owned_ids',
    'pkm_streak_days', 'pkm_last_play_date',
    'result_battle', 'pkm_skill_scores', 'pkm_garden_state',
    // bản 3D: huy hiệu nhà thi đấu, tiến độ thi, nhân vật, quả, độ thân thiết
    't3d_badges', 't3d_gym', 't3d_look', 't3d_fruits', 't3d_friend', 't3d_vquest', 't3d_vstreak',
    // hệ cấp mới 1–100: số Đá Tiến Hoá + cờ đã chuyển dữ liệu (để không trả EXP 2 lần)
    'pkm_evo_stones', 'pkm_lv_v2',
    // thời gian đã chơi 3D hôm nay (giới hạn PLAY_MINUTES) — gửi kèm, không tốn thêm lượt ghi
    't3d_playtime', 't3d_dex', 't3d_medals', 't3d_medal_sets',
    // 01/12: đã xong bài hôm nay, Hoả Tiễn hôm nay, đồng hồ 4 phút, lượt trò chuyện / đào đồ / rương hôm nay
    't3d_lesson_done', 't3d_today', 't3d_rocket_day', 't3d_fight_t', 't3d_buddy', 't3d_dig', 't3d_chest',
    // 02/12: cấp chiêu (nâng bằng KN), sức Pokémon, Cây Thế Giới hôm nay
    't3d_skill_lv', 't3d_stamina', 't3d_wtree',
    // 02/12 tối: tiến độ cốt truyện (nhiệm vụ đang làm, đội phụ, quà vùng)
    't3d_story',
    // 03/12: mùa, quà tân thủ, quà đăng nhập liên tiếp, trứng chờ nở
    'pkm_season', 'pkm_newbie', 'pkm_login', 't3d_eggs',
    // 03/12: dấu ấn hiếm đã mở, Nhà của tôi
    't3d_marks_rare', 't3d_home',
];
window.savePkmProgressToFirebase = async function () {
    const name = localStorage.getItem('trainerName') || 'trainer';
    const cls  = localStorage.getItem('trainerClass') || '0';
    const docId = `${name.toLowerCase().trim()}-${cls}`;
    try {
        const dataToSave = {
            trainerName: name,
            trainerClass: cls,
            savedAt: new Date().toISOString(),
        };
        SAVE_KEYS.forEach(key => {
            const raw = localStorage.getItem(key);
            if (raw) {
                try { dataToSave[key] = JSON.parse(raw); }
                catch { dataToSave[key] = raw; }
            }
        });
        // { merge: true } — chỉ ghi đè đúng các field trong SAVE_KEYS, không
        // xoá field nào khác đang có sẵn trên Firestore (kể cả field do
        // pkm_results.html hoặc file nào khác ghi mà danh sách này chưa biết
        // tới) — tránh lặp lại đúng lỗi "1 nơi lưu, 1 nơi lại xoá mất".
        await setDoc(doc(db, 'pokemonsuper', docId), dataToSave, { merge: true });
        console.log("✅ [SyncProgress] Đã lưu EXP/DV/kho đồ lên Firebase:", docId);
        return true;
    } catch (err) {
        console.error("❌ [SyncProgress] Lỗi lưu tiến trình:", err.message);
        return false;
    }
};