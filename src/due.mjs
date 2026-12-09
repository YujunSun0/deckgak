// GitHub 예약은 빠지거나 늦을 수 있어 하루 네 번 깨우고, 오늘 할 일이 남았을 때만 실행한다.
const HOUR = 3_600_000;
export const MAX_RUNS = 2; // GitHub 무료 시간(월 2,000분)을 아낀다

// 하루는 한국 시간 새벽 4시에 시작한다.
export const dayStart = (now = Date.now()) => new Date(Math.floor((now + 5 * HOUR) / (24 * HOUR)) * 24 * HOUR - 5 * HOUR);

// runs: 오늘의 영상 수집 기록. 시험 실행(limit 0)은 빼고, 실패했거나 AI가 붐벼서 덜 했으면 한 번 더 한다.
export function isDue(runs, max = MAX_RUNS) {
  const real = runs.filter((r) => r.summary?.limit !== 0);
  return real.length < max && !real.some((r) => r.ok && !r.summary?.analyze?.busy?.length);
}
