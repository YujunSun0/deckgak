// 상점을 gold/2번 새로고침해 원하는 챔피언이 1, 2, 3장 이상 나올 확률.
// p: 한 칸에 그 코스트가 나올 확률, pool: 챔피언마다 장수, kinds: 그 코스트 챔피언 수, taken: 이미 나간 장수
export function chance({ p, pool, kinds, taken, gold }) {
  const slots = Math.floor(gold / 2) * 5, left = Math.max(0, pool - taken);
  // got[k] = k장 찾았을 확률. 찾은 건 바로 산다고 보고 남은 장수를 줄인다.
  let got = [1, 0, 0, 0];
  for (let i = 0; i < slots; i++) {
    const next = [0, 0, 0, 0];
    for (let k = 0; k <= 3; k++) {
      const rest = Math.max(0, left - k), q = k === 3 ? 0 : p * rest / (pool * (kinds - 1) + rest);
      next[k] += got[k] * (1 - q);
      if (k < 3) next[k + 1] += got[k] * q;
    }
    got = next;
  }
  return [got[1] + got[2] + got[3], got[2] + got[3], got[3]];
}
