// 배치표. 라이엇 전적에는 기물 위치가 없어서 사거리, 역할, 든 아이템으로 기본 자리를 정한다.
// 줄은 0이 맨 앞, 3이 맨 뒤. 칸은 왼쪽부터 0~6.
const FRONT = [2, 3, 1, 4, 5, 0, 6], SIDE = [1, 2, 4, 0, 5, 3, 6], BACK = [0, 1, 6, 5, 2, 4, 3];

// units: [{name, range, role, items: 개수}] → [{name, row, col}]
// hints: 영상에서 나온 자리 규칙(place-tips.mjs). oneTank=앞줄에 탱커 하나만, corner=구석에 둘 챔피언.
/** @param {{ name: string, range: number, role: string, items: number }[]} units @param {{ oneTank: boolean, corner: string[] }} [hints] */
export function place(units, hints = { oneTank: false, corner: [] }) {
  const rows = [[], [], [], []];
  const tank = (u) => /Tank$/.test(u.role);
  // 아이템을 많이 든 기물부터 좋은 자리를 준다. 맨 앞은 탱커가 먼저다.
  for (const u of [...units].sort((a, b) => Number(tank(b)) - Number(tank(a)) || b.items - a.items)) {
    let r = u.range >= 3 ? 3 : u.range === 2 || (!tank(u) && u.items >= 2) ? 1 : 0;
    if (r === 0 && rows[0].length >= (hints.oneTank ? 1 : 5)) r = 1;
    while (rows[r].length >= 7) r = r === 3 ? 2 : r + 1;
    rows[r].push(u);
  }
  const order = [FRONT, SIDE, SIDE, BACK];
  const cells = rows.flatMap((list, row) => list.sort((a, b) => Number(row === 0 && tank(b)) - Number(row === 0 && tank(a)) || b.items - a.items).map((u, i) => ({ name: u.name, row, col: order[row][i] })));
  // 구석에 둘 챔피언은 같은 줄 맨 왼쪽(비었으면 그대로, 차 있으면 맨 오른쪽) 칸과 자리를 바꾼다.
  for (const name of hints.corner) {
    const c = cells.find((x) => x.name === name); if (!c || c.col === 0 || c.col === 6) continue;
    const to = cells.some((x) => x.row === c.row && x.col === 0 && hints.corner.includes(x.name)) ? 6 : 0;
    const other = cells.find((x) => x.row === c.row && x.col === to);
    if (other) other.col = c.col;
    c.col = to;
  }
  return cells;
}
