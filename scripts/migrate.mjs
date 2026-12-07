// db/*.sql을 번호순으로 한 번씩만 적용한다. 파일 하나가 실패하면 그 파일은 전부 취소된다.
// 실행: npm run migrate
import { readdir, readFile } from 'node:fs/promises';
import { sql } from '../src/db.mjs';

try {
  await sql`create schema if not exists private`;
  await sql`create table if not exists private.migrations (name text primary key, applied_at timestamptz not null default now())`;
  const done = new Set((await sql`select name from private.migrations`).map((r) => r.name));
  const files = (await readdir('db')).filter((f) => f.endsWith('.sql') && !done.has(f)).sort();
  for (const f of files) {
    const text = await readFile(`db/${f}`, 'utf8');
    await sql.begin(async (tx) => {
      await tx.unsafe(text).simple();
      await tx`insert into private.migrations (name) values (${f})`;
    });
    console.log(`적용: ${f}`);
  }
  if (!files.length) console.log('새로 적용할 파일이 없습니다.');
} finally {
  await sql.end({ timeout: 5 });
}
