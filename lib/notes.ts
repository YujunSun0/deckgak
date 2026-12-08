import { schedule } from '../data/notes.mjs';

const DAY = 86_400_000, KST = 9 * 3_600_000;
// 다음 정규 패치. 공식 일정은 미국 날짜라 한국은 하루 뒤로 본다.
export function nextPatch(now = Date.now()) {
  const today = Math.floor((now + KST) / DAY);
  for (const { patch, us } of schedule) {
    const day = Date.parse(us) / DAY + 1, left = day - today;
    if (left < 0) continue;
    const text = (n: number) => new Date(n * DAY).toLocaleDateString('ko-KR', { timeZone: 'UTC', month: 'long', day: 'numeric', weekday: 'short' });
    return { patch, dday: left ? `D-${left}` : '오늘', date: text(day), us: text(day - 1) };
  }
  return null;
}
