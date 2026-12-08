import { Filter, one, type Query } from '@/components/filter';
import { Icon } from '@/components/ui';
import { db } from '@/lib/db';
import { num, statPatch } from '@/lib/decks';
import { info } from '@/lib/info';

export const dynamic = 'force-dynamic';
export const metadata = { title: '3신기' };
type Set3 = { items: string[]; games: number; avg: number };
const MIN = 20, COSTS = [1, 2, 3, 4, 5, 7];
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const q = await searchParams, cost = Number(one(q.cost)), patch = await statPatch();
  const rows = await db()`select name, extra from stats where patch = ${patch} and band = 'DIAMOND+' and kind = 'unit'`;
  const sets = new Map(rows.map((r) => [r.name as string, (r.extra?.sets ?? []) as Set3[]]));
  const games = (n: string) => sets.get(n)?.[0]?.games ?? 0;
  return (
    <>
      <h1>챔피언 3신기</h1>
      <p className="sub">패치 {patch} · 다이아 이상 전적에서 가장 많이 쓴 아이템 3개 묶음 · {MIN}판 미만은 흐리게 표시</p>
      <div className="filters"><Filter path="/best" q={q} name="cost" label="코스트" options={[['', '전체'], ...COSTS.map((c): [string, string] => [String(c), `${c}코`])]} /></div>
      {!rows.length && <p className="notice">아직 모은 전적이 없어요.</p>}
      {COSTS.filter((c) => !cost || c === cost).map((c) => {
        const list = info.champions.filter((x) => x.cost === c && games(x.name)).sort((a, b) => games(b.name) - games(a.name));
        return list.length ? (
          <section key={c} className="tight">
            <h2>{c}코스트</h2>
            <div className="best">{list.map((x) => {
              const s = sets.get(x.name)![0];
              return (
                <div key={x.name} className="card best-row">
                  <Icon kind="unit" name={x.name} size={44} />
                  <div><strong>{x.name}</strong><p className="sub">{s.games}판 · 평균 {num(s.avg)}등</p></div>
                  <div className={`icons${s.games < MIN ? ' faint' : ''}`}>{s.items.map((n, i) => <Icon key={i} kind="item" name={n} size={32} />)}</div>
                </div>
              );
            })}</div>
          </section>
        ) : null;
      })}
    </>
  );
}
