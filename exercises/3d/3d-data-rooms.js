/**
 * 3d-data-rooms.js — Danh sách phòng của NGÔI NHÀ TỪ VỰNG + luật nhiệm vụ hằng ngày.
 *
 *  Thêm phòng mới: tạo file 3d-room-<tên>.js (chép 1 phòng có sẵn rồi sửa) và thêm tên file vào ROOM_FILES.
 *  File nào thiếu / lỗi thì nhà tự bỏ qua phòng đó.
 */
export const ROOM_FILES = ['./3d-room-classroom.js', './3d-room-colors.js', './3d-room-toys.js'];

/** Mỗi ngày tìm bao nhiêu đồ vật */
export const QUEST_COUNT = 3;
/** Thưởng khi xong nhiệm vụ trong ngày */
export const QUEST_DV = 20;
/** Mỗi mốc N ngày liên tiếp thưởng thêm */
export const STREAK_EVERY = 7, STREAK_DV = 50;
/**
 * Độ khó theo lớp:
 *  1 = "Find the pen."   2 = thêm màu "Find the red pen."   3 = thêm vị trí "Find the ball under the chair."
 */
export const LEVEL_BY_CLASS = { 2: 1, 3: 1, 4: 2, 5: 3, 6: 3 };
