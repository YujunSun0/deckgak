import 'server-only';
import postgres from 'postgres';

// 개발 중 코드가 바뀔 때마다 새 연결이 생기지 않도록 하나를 계속 쓴다.
const g = globalThis as unknown as { deckgakSql?: ReturnType<typeof postgres> };
export function db() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL이 없습니다.');
  return (g.deckgakSql ??= postgres(process.env.DATABASE_URL, { ssl: 'require', max: 5, connect_timeout: 15, idle_timeout: 60 }));
}
