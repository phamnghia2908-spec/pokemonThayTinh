/**
 * 3d-tree-recipes.js — DANH MỤC CÂY CHIÊU 18 HỆ (09/12/2026)
 *  Chỉ TẢI file công thức của hệ đang cần (trận Lửa đấu Cỏ thì chỉ tải 2 file) → đỡ nặng lúc vào game.
 *  loadTree('fire') → { tree: { light:[8], medium:[4], heavy:[2], mega:[1] }, recipes: { key: công thức } }
 */
const FILES = {
  fire: ['./3d-tree-recipe-fire.js', (m) => ({ tree: m.FIRE_TREE, recipes: m.FIRE_RECIPES })],
  ice: ['./3d-tree-recipe-ice.js', (m) => m.ICE],
  electric: ['./3d-tree-recipe-electric.js', (m) => m.ELECTRIC],
  water: ['./3d-tree-recipe-water.js', (m) => m.WATER],
  grass: ['./3d-tree-recipe-grass.js', (m) => m.GRASS],
  poison: ['./3d-tree-recipe-poison.js', (m) => m.POISON],
  ground: ['./3d-tree-recipe-ground.js', (m) => m.GROUND],
  flying: ['./3d-tree-recipe-flying.js', (m) => m.FLYING],
  psychic: ['./3d-tree-recipe-psychic.js', (m) => m.PSYCHIC],
  fighting: ['./3d-tree-recipe-fighting.js', (m) => m.FIGHTING],
  ghost: ['./3d-tree-recipe-ghost.js', (m) => m.GHOST],
  dragon: ['./3d-tree-recipe-dragon.js', (m) => m.DRAGON],
  dark: ['./3d-tree-recipe-dark.js', (m) => m.DARK],
  bug: ['./3d-tree-recipe-bug.js', (m) => m.BUG],
  rock: ['./3d-tree-recipe-rock.js', (m) => m.ROCK],
  steel: ['./3d-tree-recipe-steel.js', (m) => m.STEEL],
  fairy: ['./3d-tree-recipe-fairy.js', (m) => m.FAIRY],
  normal: ['./3d-tree-recipe-normal.js', (m) => m.NORMAL],
};
export const TYPE_VN = { fire: 'Lửa', ice: 'Băng', electric: 'Điện', water: 'Nước', grass: 'Cỏ', poison: 'Độc', ground: 'Đất', flying: 'Bay', psychic: 'Siêu Linh',
  fighting: 'Giác Đấu', ghost: 'Ma', dragon: 'Rồng', dark: 'Bóng Tối', steel: 'Thép', rock: 'Đá', bug: 'Bọ', fairy: 'Tiên', normal: 'Thường' };
export const READY_TYPES = () => Object.keys(FILES);
const CACHE = {};
export function loadTree(type) {
  if (!FILES[type]) return Promise.reject(new Error('Chưa có cây chiêu hệ ' + type));
  return CACHE[type] || (CACHE[type] = import(FILES[type][0]).then(FILES[type][1]));
}
