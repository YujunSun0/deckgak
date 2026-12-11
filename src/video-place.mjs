// 영상 배치 그림에서 읽은 자리를 덱의 레벨별 배치에 쓴다.
// 레벨 구성이 영상 배치와 많이 겹치면 겹치는 챔피언은 영상 자리에, 나머지는 기본 자리(가까운 빈칸)에 둔다.
import { isPiece } from './pieces.mjs';

export const MIN_SHARE = 0.6; // 레벨 챔피언 중 이만큼 이상이 영상 배치에 있어야 쓴다

// boards: [{cells:[{name,row,col}], ...출처}] 최신순. base: 기본 배치 [{name,row,col}]
// 돌려주는 값: { cells, pieces, board } 또는 null
/** @typedef {{ name: string, row: number, col: number }} Cell */
/** @template {{ cells: Cell[] }} B @param {string[]} units @param {B[]} boards @param {Cell[]} base @returns {{ cells: Cell[], pieces: Cell[], board: B } | null} */
export function fromVideo(units, boards, base) {
  /** @type {B | null} */
  let best = null, top = 0;
  for (const b of boards) {
    const champs = new Set(b.cells.filter((c) => !isPiece(c.name)).map((c) => c.name));
    const share = units.filter((u) => champs.has(u)).length / units.length;
    if (share > top + 1e-9) [best, top] = [b, share];
  }
  if (!best || top < MIN_SHARE || units.length * top < 3) return null;
  const want = new Set(units), /** @type {Cell[]} */ cells = best.cells.filter((c) => want.has(c.name)).map(({ name, row, col }) => ({ name, row, col }));
  const taken = new Set(cells.map((c) => `${c.row},${c.col}`)), placed = new Set(cells.map((c) => c.name));
  for (const u of units) {
    if (placed.has(u)) continue;
    const at = base.find((c) => c.name === u) ?? { row: 3, col: 3 };
    const spot = nearest(at, taken);
    if (!spot) continue;
    taken.add(`${spot.row},${spot.col}`);
    cells.push({ name: u, ...spot });
  }
  const pieces = best.cells.filter((c) => isPiece(c.name) && !taken.has(`${c.row},${c.col}`)).map(({ name, row, col }) => ({ name, row, col }));
  return { cells, pieces, board: best };
}

// 기본 자리가 비었으면 그대로, 아니면 같은 줄 가까운 칸, 그다음 가까운 줄.
function nearest({ row, col }, taken) {
  for (const dr of [0, 1, -1, 2, -2, 3, -3]) {
    const r = row + dr;
    if (r < 0 || r > 3) continue;
    for (const dc of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6]) {
      const c = col + dc;
      if (c >= 0 && c <= 6 && !taken.has(`${r},${c}`)) return { row: r, col: c };
    }
  }
  return null;
}
