import 'server-only';
import ids from '@/data/ids.json';
import terms from '@/data/terms.json';
import { db } from './db';
import { patchNow } from './decks';

const champ = new Map(terms.champions.map((c) => [c.id, c.name]));
const items = ids.items as Record<string, string>;
type Raw = { place: number; level: number; units: [string, number, string[]][] };
export async function recentWins() {
  const rows = await db()`select id, played_at, (select b from jsonb_array_elements(boards) b where (b->>'place')::int = 1 limit 1) board
    from matches where patch = ${patchNow()} order by played_at desc limit 20`;
  return rows.filter((r) => r.board).map((r) => {
    const b = r.board as Raw;
    const seen = new Set<string>();
    const units = b.units.map(([id, star, its]) => ({ name: champ.get(id) ?? '', star, items: its.map((i) => items[i]).filter(Boolean) }))
      .filter((u) => u.name && u.name !== '티버' && !seen.has(u.name) && seen.add(u.name));
    return { id: r.id as string, at: r.played_at as Date, level: b.level, units };
  });
}
