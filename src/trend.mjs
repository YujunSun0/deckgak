// 덱의 기복과 픽률 흐름. 계산만 한다.

// places: 1~8등을 한 판 수 → 'steady' 기복 적음, 'swing' 기복 큼, null 보통이거나 판 수 부족
export const MIN_SPREAD = 150;
export function spread(places) {
  const n = places.reduce((a, b) => a + b, 0);
  if (n < MIN_SPREAD) return null;
  const avg = places.reduce((a, c, i) => a + c * (i + 1), 0) / n;
  const sd = Math.sqrt(places.reduce((a, c, i) => a + c * (i + 1 - avg) ** 2, 0) / n);
  // 1~8등이 고르게 나오면 2.29다.
  return sd <= 2.12 ? 'steady' : sd >= 2.43 ? 'swing' : null;
}

const HOUR = 3_600_000, MIN = 1600, MIN_DAY = 400;
const day = (t) => new Date(t + 9 * HOUR).toISOString().slice(0, 10);
// mine: 이 덱을 쓴 배치, all: 같은 구간의 모든 배치. at은 게임 시각(ms).
// 최근 48시간 픽률을 그 전과 비교해, 우연으로 보기 어려운 차이만 up/down으로 돌려준다.
export function trend(mine, all) {
  const list = all.filter((b) => b.at), own = mine.filter((b) => b.at);
  if (!list.length) return null;
  const total = Map.groupBy(list, (b) => day(b.at)), part = Map.groupBy(own, (b) => day(b.at));
  const days = [...total].filter(([, l]) => l.length >= MIN_DAY).sort((a, b) => a[0].localeCompare(b[0]))
    .map(([d, l]) => ({ day: d, pick: (part.get(d)?.length ?? 0) / l.length, games: part.get(d)?.length ?? 0 }));
  const cut = list.reduce((m, b) => Math.max(m, b.at), 0) - 48 * HOUR, late = (b) => b.at > cut;
  const n2 = list.filter(late).length, n1 = list.length - n2, x2 = own.filter(late).length, x1 = own.length - x2;
  const from = x1 / n1, to = x2 / n2, mid = (x1 + x2) / (n1 + n2), z = (to - from) / Math.sqrt(mid * (1 - mid) * (1 / n1 + 1 / n2));
  const sure = n1 >= MIN && n2 >= MIN && Math.abs(z) >= 3;
  return { days, from: n1 >= MIN ? from : null, to, dir: sure && to >= from * 1.25 ? 'up' : sure && to <= from * 0.8 ? 'down' : null };
}
