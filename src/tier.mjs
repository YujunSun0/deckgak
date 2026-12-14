// 티어 기준. 사이트의 자주 묻는 질문(app/faq)도 이 값을 그대로 보여 준다.
export const MIN_GAMES = 100;

// 판수가 적으면 운이 크게 섞이니, 평균 4.5등인 가상의 100판을 더해 보정한다.
export const adjusted = (avg, n) => (avg * n + 4.5 * 100) / (n + 100);
export const tierOf = (avg, n) => {
  if (n < MIN_GAMES) return null;
  const a = adjusted(avg, n);
  return a <= 4.2 ? 'S' : a <= 4.4 ? 'A' : a <= 4.6 ? 'B' : 'C';
};
