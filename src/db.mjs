import postgres from 'postgres';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL이 없습니다.');
export const sql = postgres(process.env.DATABASE_URL, { ssl: /^(localhost|127\.0\.0\.1)$/.test(new URL(process.env.DATABASE_URL).hostname) ? false : 'require', max: 3, connect_timeout: 15, onnotice: () => {} });
