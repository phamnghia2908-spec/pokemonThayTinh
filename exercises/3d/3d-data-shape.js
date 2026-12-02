/**
 * 3d-data-shape.js — Dáng cơ thể Pokémon (02/12), lấy từ dữ liệu PokeAPI (pokemon_species.csv, cột shape_id).
 * Mỗi ký tự (hệ 16) là dáng của Pokémon số tương ứng (ký tự 0 = trống):
 *   1 Chỉ có đầu · 2 Thân rắn · 3 Thân cá · 4 Đầu + tay · 5 Đầu + đế · 6 Đứng 2 chân có đuôi · 7 Đầu + chân
 *   8 Bốn chân · 9 Một đôi cánh · a Xúc tu / nhiều chân · b Nhiều đầu · c Dáng người · d Nhiều cánh côn trùng · e Thân côn trùng
 * Dùng để chọn kiểu chở người: con ĐỨNG THẲNG → CÕNG (người bám sau lưng), con NẰM NGANG → CƯỠI (ngồi trên lưng).
 */
const SHAPE = '0888666666e2de2d99988992286668868866688cc997cceecd5b886666887cc66c6ccc55aa4cc88864b9773344111462ccee11b766cc61b86676553355cdc66c8323188887aae69c99922666888c88666889999eed3386ccc99866c66cc66661cd768896115811292c63dec6662288e3a99988588786c6cc66c88862699c6667668668888e1d1decc7cc9999ccced7686ced5666cc7c88cc886cc88666cc443333888466ed9cc99621133ee4455e63216164c8486c133812233c8854bccc99362cc888666c6699986cd888cc668855dbd888b722644661988c88147cc95666c6688eecca3396664c6c669d88984cb441666868ca24cc88c66286666886888886666668c999887aa996c6ccc36ccce4ce1e1c553886c85ee669458699cc8688ccc1149955b888c444aa3ee1abbb3336c544666681143666cccc899996e886ed8884496468cc6668668cc66999e5d88444886c8665b54c7ca5bb55e26666888c6122614a15889989244899988633399988e2eee9ed8835a887e6c5c88867cc1c6ac222881c66232586644441189aac6cc64cc698cc1c66c66686666999ee9885588888817c2982293366aaaa117c5ccc6649c515ba2d766c88667362468896c6cc88c8d8363486666866688eeec866bb887cc918cccc1c998886117ae66ee76ccc5593377821188966333c882c86898886c6d66665c28838c6868b116c9c6b888881';
export function bodyShape(id) { return parseInt(SHAPE[id] || '0', 16) || 0; }
/** Dáng đứng thẳng (lưng ở phía sau chứ không ở trên đỉnh) → cõng */
const UPRIGHT = new Set([1, 2, 4, 5, 6, 7, 12, 14]);
export function isUpright(id) { return UPRIGHT.has(bodyShape(id)); }
