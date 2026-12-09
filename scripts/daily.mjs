// 매일 자동 실행. 실행: npm run daily [-- --limit 3]
// AUTO_APPROVE=true일 때만 점검을 통과한 덱을 자동 승인한다.
import { sql } from '../src/db.mjs';
import { analyze, findVideos, tidy } from '../src/collect.mjs';

const i = process.argv.indexOf('--limit');
const limit = i > 0 ? Number(process.argv[i + 1]) : 100;
const until = Date.now() + Number(process.env.MAX_MINUTES ?? 150) * 60_000;
const summary = { limit }, errors = [];
const [run] = await sql`insert into runs (job) values ('daily') returning id`;
// 한 단계가 실패해도 다음 단계는 계속한다.
async function step(name, fn) {
  try { summary[name] = await fn(); console.log(name, JSON.stringify(summary[name])); } catch (e) { errors.push(`${name}: ${e.message}`); console.error(name, e.message); }
}
await step('tidy', () => tidy(sql));
await step('find', () => findVideos(sql));
await step('analyze', () => analyze(sql, { limit, until, autoApprove: process.env.AUTO_APPROVE === 'true' }));
const a = summary.analyze;
if (a && !a.extracted && a.failed) errors.push(`영상 ${a.failed}개가 모두 실패`);
await sql`update runs set finished_at = now(), ok = ${!errors.length}, summary = ${sql.json(summary)}, error = ${errors.join('\n') || null} where id = ${run.id}`;
await sql.end({ timeout: 5 });
if (errors.length) process.exitCode = 1; // 실패하면 GitHub가 메일로 알려준다
