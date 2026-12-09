import postgres from 'postgres';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL이 없습니다.');
// Vercel은 6543(트랜잭션 풀러)으로 붙는다. 이 방식은 미리 준비한 쿼리를 쓸 수 없다.
const pooled = new URL(process.env.DATABASE_URL).port === '6543';
export const sql = postgres(process.env.DATABASE_URL, { ssl: 'require', max: 3, connect_timeout: 15, prepare: !pooled, onnotice: () => {} });
