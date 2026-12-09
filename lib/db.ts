import 'server-only';
import postgres from 'postgres';

// 개발 중 코드가 바뀔 때마다 새 연결이 생기지 않도록 하나를 계속 쓴다.
const g = globalThis as unknown as { deckgakSql?: ReturnType<typeof postgres> };
export function db() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL이 없습니다.');
  // 세션 풀러는 모두 합쳐 15개까지만 붙는다. Vercel은 서버가 여러 대 뜨므로 한 대에 1개만 쓰고 5초 쉬면 돌려준다.
  // 6543(트랜잭션 풀러)은 한 연결에 쿼리를 겹쳐 보내면 멈춰서 쓰지 않는다.
  const vercel = !!process.env.VERCEL;
  return (g.deckgakSql ??= postgres(process.env.DATABASE_URL, { ssl: 'require', max: vercel ? 1 : 5, connect_timeout: 15, idle_timeout: vercel ? 5 : 60 }));
}
