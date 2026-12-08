// 배치표. 라이엇 전적에는 기물 위치가 없어서 사거리, 역할, 든 아이템으로 기본 자리를 정한다.
// 줄은 0이 맨 앞, 3이 맨 뒤. 칸은 왼쪽부터 0~6.
const FRONT = [2, 3, 1, 4, 5, 0, 6], SIDE = [1, 2, 4, 0, 5, 3, 6], BACK = [0, 1, 6, 5, 2, 4, 3];

// units: [{name, range, role, items: 개수}] → [{name, row, col}]
export function place(units) {
  const rows = [[], [], [], []];
  const tank = (u) => /Tank$/.test(u.role);
  // 아이템을 많이 든 기물부터 좋은 자리를 준다. 맨 앞은 탱커가 먼저다.
  for (const u of [...units].sort((a, b) => Number(tank(b)) - Number(tank(a)) || b.items - a.items)) {
    let r = u.range >= 3 ? 3 : u.range === 2 || (!tank(u) && u.items >= 2) ? 1 : 0;
    if (r === 0 && rows[0].length >= 5) r = 1;
    while (rows[r].length >= 7) r = r === 3 ? 2 : r + 1;
    rows[r].push(u);
  }
  const order = [FRONT, SIDE, SIDE, BACK];
  return rows.flatMap((list, row) => list.sort((a, b) => Number(row === 0 && tank(b)) - Number(row === 0 && tank(a)) || b.items - a.items).map((u, i) => ({ name: u.name, row, col: order[row][i] })));
}
