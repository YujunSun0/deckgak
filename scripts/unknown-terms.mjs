// 줄임말 사전에 넣을 후보: 덱 출처에서 "공식 목록에 없는 아이템"으로 걸린 말을 많이 나온 순서로 보여 준다.
// 실행: npm run unknown-terms  → 뜻을 찾아 확인한 말은 src/aliases.ts에 넣는다.
import { sql } from '../src/db.mjs';
const rows = await sql`select substring(w from '공식 목록에 없는 아이템: (.*)') term, count(*)::int n, array_agg(distinct s.status) status
  from deck_sources s, unnest(s.warnings) w where w like '공식 목록에 없는 아이템:%' group by 1 order by 2 desc`;
if (!rows.length) console.log('모르는 말이 없어요.');
for (const r of rows) console.log(`${String(r.n).padStart(3)}  ${r.term}  (${r.status.join(', ')})`);
await sql.end();
