import { db } from '@/lib/db';
import { statPatch } from '@/lib/decks';
import { staleText } from '@/lib/stale';

// 통계·티어표 위 한 줄 안내. 수집이 다시 돌면 저절로 사라진다(lib/stale.ts).
export async function DataNotice() {
  const patch = await statPatch();
  const [r] = await db()`select count(*)::int n, min(played_at) a, max(played_at) b from matches where patch = ${patch}`;
  const text = r && staleText(patch, r.n, r.a, r.b);
  return text ? <p className="data-notice" role="note">{text}</p> : null;
}
