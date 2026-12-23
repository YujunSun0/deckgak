import 'server-only';
import postgres from 'postgres';

// 개발 중 코드가 바뀔 때마다 새 연결이 생기지 않도록 하나를 계속 쓴다.
const g = globalThis as unknown as { deckgakSql?: ReturnType<typeof postgres> };
export function db() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL이 없습니다.');
  // Vercel은 서버가 여러 대 떠서 6543(트랜잭션 풀러)으로 붙는다. 세션 풀러(5432)는 모두 합쳐 15개까지라 금방 찬다.
  // 트랜잭션 풀러는 미리 준비한 쿼리를 못 쓰고, 한 연결에 쿼리를 겹쳐 보내면 멈추므로 둘 다 끈다.
  const pooled = new URL(process.env.DATABASE_URL).port === '6543';
  return (g.deckgakSql ??= postgres(process.env.DATABASE_URL, {
    // 내 컴퓨터 전용 DB(127.0.0.1)는 암호화 연결이 없다.
    ssl: /^(localhost|127\.0\.0\.1)$/.test(new URL(process.env.DATABASE_URL).hostname) ? false : 'require', max: pooled ? 3 : 5, connect_timeout: 15, idle_timeout: pooled ? 5 : 60,
    ...(pooled && { prepare: false, max_pipeline: 1 }),
  }));
}
