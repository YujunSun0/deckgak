// 자동 실행에서만 쓴다. 오늘 수집이 끝났으면 go=false
import { appendFile } from 'node:fs/promises';
import { sql } from '../src/db.mjs';
import { dayStart, isDue } from '../src/due.mjs';

const runs = await sql`select ok, summary from runs where job = 'daily' and started_at >= ${dayStart()}`;
const go = process.env.GITHUB_EVENT_NAME !== 'schedule' || isDue(runs);
console.log(go ? '실행합니다.' : '오늘 수집은 이미 끝나서 건너뜁니다.');
if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `go=${go}\n`);
await sql.end({ timeout: 5 });
