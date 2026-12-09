import 'server-only';
import postgres from 'postgres';

// 개발 중 코드가 바뀔 때마다 새 연결이 생기지 않도록 하나를 계속 쓴다.
const g = globalThis as unknown as { deckgakSql?: ReturnType<typeof postgres> };
export function db() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL이 없습니다.');
  // Vercel은 6543(트랜잭션 풀러)으로 붙는다. 이 방식은 미리 준비한 쿼리를 쓸 수 없다.
  const pooled = new URL(process.env.DATABASE_URL).port === '6543';
  return (g.deckgakSql ??= postgres(process.env.DATABASE_URL, { ssl: 'require', max: 5, connect_timeout: 15, idle_timeout: 60, prepare: !pooled }));
}
