// 판 위에 놓는 챔피언 아닌 것. 비치 팝의 악기(봉고)는 옆 칸 아군을 강화하고,
// 락의 지옥의 우상은 락 3명부터 판에 서는 기물이다. 둘 다 직접 자리를 정한다.
export const INSTRUMENT = '봉고', IDOL = '지옥의 우상';
/** @type {Record<string, string>} */
export const PIECE_TRAIT = { [INSTRUMENT]: '비치 팝', [IDOL]: '락' };
// 그림: 우리TFT에서 받음(2026-12-10 사용자 허락, 임시). 공식 자료에 그림이 생기면 바꾼다.
/** @type {Record<string, string>} */
export const PIECE_ICON = { [INSTRUMENT]: '/img/pieces/bongo.jpg', [IDOL]: '/img/pieces/idol.jpg' };
export const isPiece = (name) => name in PIECE_TRAIT;
export const idolCount = (rock) => (rock >= 3 ? 1 : 0);
const FRONT = [2, 3, 1, 4, 5, 0, 6];

// 우상은 앞줄 가운데부터, 앞줄이 차면 둘째 줄에 놓는다.
export function placeIdol(cells) {
  const taken = new Set(cells.map((c) => `${c.row},${c.col}`));
  for (const row of [0, 1]) for (const col of FRONT) if (!taken.has(`${row},${col}`)) return [{ name: IDOL, row, col }];
  return [];
}

// 시너지 단계 글("악기 1개, ...")에서 개수를 읽는다. 단계 글이 바뀌어도 따라간다.
export function instrumentCount(steps, count) {
  let n = 0;
  for (const [need, text] of steps ?? []) {
    const m = String(text).match(/악기 (\d+)개/);
    if (m && count >= need) n = Number(m[1]);
  }
  return n;
}

// 짝수 줄(0, 2)은 왼쪽에 붙고 홀수 줄(1, 3)은 반 칸 오른쪽으로 밀려 있다.
export function neighbors(row, col) {
  const side = row % 2 ? [col, col + 1] : [col - 1, col];
  return [[row, col - 1], [row, col + 1], ...[row - 1, row + 1].flatMap((r) => side.map((c) => [r, c]))]
    .filter(([r, c]) => r >= 0 && r <= 3 && c >= 0 && c <= 6);
}

// cells: [{name, row, col}], fans: 비치 팝 챔피언 이름 → 악기 n개의 자리
// 비치 팝 챔피언 옆을 가장 높게, 다른 아군 옆을 그다음으로 친다. 같으면 뒷줄, 왼쪽 칸.
export function placeInstruments(cells, n, fans) {
  const taken = new Set(cells.map((c) => `${c.row},${c.col}`)), who = new Map(cells.map((c) => [`${c.row},${c.col}`, c.name]));
  const out = [];
  for (let k = 0; k < n; k++) {
    let best = null, top = -1;
    for (let row = 3; row >= 0; row--) for (let col = 0; col <= 6; col++) {
      if (taken.has(`${row},${col}`)) continue;
      const score = neighbors(row, col).reduce((a, [r, c]) => { const x = who.get(`${r},${c}`); return a + (x === undefined || x === INSTRUMENT ? 0 : fans.has(x) ? 10 : 1); }, 0);
      if (score > top) [best, top] = [{ row, col }, score];
    }
    if (!best) break;
    taken.add(`${best.row},${best.col}`);
    who.set(`${best.row},${best.col}`, INSTRUMENT);
    out.push({ name: INSTRUMENT, ...best });
  }
  return out;
}
