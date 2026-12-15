// 전적 수집이 멈춘 동안(라이엇 정식 키 대기) 통계가 언제 모은 판 기준인지 알리는 문구.
// 마지막 판이 이틀 안이면 매일 수집이 돌고 있다는 뜻이라 null(안내 없음)이다.
const STALE = 2 * 86_400_000;
const day = (d: Date | string) => new Date(d).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric' });
export function staleText(patch: string, n: number, from: Date | string, to: Date | string, now = Date.now()) {
  if (!n || now - new Date(to).getTime() <= STALE) return null;
  const a = day(from), b = day(to), [am] = a.split(' '), [bm, bd] = b.split(' ');
  const span = a === b ? a : am === bm ? `${a}~${bd}` : `${a}~${b}`;
  return `지금 통계는 ${span}에 모은 ${patch} ${n.toLocaleString('ko-KR')}판 기준이에요. 라이엇 정식 승인이 나면 매일 새로 갱신돼요.`;
}
