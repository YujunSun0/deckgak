// 전적, 랭킹, 통계 갱신. 실행: npm run riot -- [--max 500] [--no-fetch] [--import data/matches.jsonl]
import { readFile } from 'node:fs/promises';
import { sql } from '../src/db.mjs';
import { KeyError, ladder } from '../src/riot.mjs';
import { calculate, collectMatches, saveMatch, saveRanking } from '../src/riot-job.mjs';

const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const summary = {}, errors = [];
const [run] = await sql`insert into runs (job) values ('riot') returning id`;
try {
  if (arg('--import')) {
    const seen = new Set((await sql`select id from matches`).map((r) => r.id));
    const list = (await readFile(arg('--import'), 'utf8')).split('\n').filter((l) => l.endsWith('}')).map((l) => JSON.parse(l)).filter((m) => !seen.has(m.id));
    for (let i = 0; i < list.length; i += 20) await Promise.all(list.slice(i, i + 20).map((m) => saveMatch(sql, m)));
    summary.imported = list.length;
  }
  if (!process.argv.includes('--no-fetch')) {
    try {
      const players = await ladder();
      summary.ranking = await saveRanking(sql, players);
      summary.matches = await collectMatches(sql, players, { max: Number(arg('--max') ?? 500), until: Date.now() + 20 * 60_000 });
    } catch (e) {
      // 키가 만료돼도 이미 모은 전적으로 계산한다.
      if (!(e instanceof KeyError)) throw e;
      summary.key = e.message;
    }
  }
  summary.stats = await calculate(sql);
} catch (e) { errors.push(e.message); console.error(e); }
console.log(JSON.stringify(summary));
await sql`update runs set finished_at = now(), ok = ${!errors.length}, summary = ${sql.json(summary)}, error = ${errors.join('\n') || null} where id = ${run.id}`;
await sql.end({ timeout: 5 });
if (errors.length) process.exitCode = 1;
