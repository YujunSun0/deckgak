// 글자만 다루는 작은 함수들(시험에서 바로 부를 수 있게 다른 모듈을 가져오지 않는다).
// 받침이 있으면 a, 없으면 b(은/는). 한글이 아니면 받침 없음으로 본다.
export const josa = (word: string, a: string, b: string) => {
  const c = word.trim().charCodeAt(word.trim().length - 1) - 0xac00;
  return word + (c >= 0 && c <= 11171 && c % 28 ? a : b);
};
// 가는 조건 요약을 문장으로. "~때"로 끝나면 "~때 가요.", 아니면 "가는 조건: ~."
export function routeText(summary: string) {
  // "~때 진입", "~때 간다"처럼 끝나도 "~때 가요"로 맞춘다.
  const t = summary.trim().replace(/[.。]$/, '').replace(/때\s*(진입|진입한다|간다|가기|가세요|가요)$/, '때');
  if (!t) return '';
  return /때$/.test(t) ? `${t} 가요.` : `가는 조건: ${t}.`;
}
