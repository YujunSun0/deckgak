import { Filter, one, type Query } from '@/components/filter';
import { Icon } from '@/components/ui';
import { db } from '@/lib/db';
import { num, statPatch } from '@/lib/decks';
import { info } from '@/lib/info';
import { pageMeta, season } from '@/lib/seo';
import { Crumbs } from '@/components/crumbs';


export const dynamic = 'force-dynamic';
export const metadata = pageMeta('/best', `롤체 3신기 한눈에 보기 (시즌${season()})`, `롤토체스 시즌${season()} 챔피언별 3신기(가장 잘 맞는 아이템 3개)를 실제 게임 전적으로 한눈에 보여드려요. 코스트별로 볼 수 있어요.`);
type Set3 = { items: string[]; games: number; avg: number };
const MIN = 20, COSTS = [1, 2, 3, 4, 5, 7];
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const q = await searchParams, cost = Number(one(q.cost)), patch = await statPatch();
  const rows = await db()`select name, extra from stats where patch = ${patch} and band = 'DIAMOND+' and kind = 'unit'`;
  const sets = new Map(rows.map((r) => [r.name as string, (r.extra?.sets ?? []) as Set3[]]));
  const tops = new Map(rows.map((r) => [r.name as string, ((r.extra?.top ?? []) as { name: string; games: number }[]).filter((t) => t.games >= MIN)]));
  const games = (n: string) => sets.get(n)?.[0]?.games ?? 0;
  const champs = info.champions.filter((x) => !cost || x.cost === cost);
  // 3신기가 적게 쓰인 챔피언은 하나씩 많이 드는 아이템을 대신 보여준다.
  const few = champs.filter((x) => games(x.name) < MIN && tops.get(x.name)?.length).sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name, 'ko'));
  return (
    <>
      <h1>챔피언 3신기 <small>롤체 시즌{season()}</small></h1>
      <Crumbs list={[['3신기', '/best']]} />
      <p className="sub">패치 {patch} · 다이아 이상 전적에서 가장 많이 쓴 아이템 3개 묶음 · {MIN}판 이상</p>
      <div className="filters"><Filter path="/best" q={q} name="cost" label="코스트" options={[['', '전체'], ...COSTS.map((c): [string, string] => [String(c), `${c}코`])]} /></div>
      {!rows.length && <p className="notice">아직 모은 전적이 없어요.</p>}
      {COSTS.filter((c) => !cost || c === cost).map((c) => {
        const list = info.champions.filter((x) => x.cost === c && games(x.name) >= MIN).sort((a, b) => games(b.name) - games(a.name));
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
      {few.length > 0 && (
        <details className="fold">
          <summary><h2>3신기를 잘 안 맞추는 챔피언 {few.length}명</h2></summary>
          <p className="sub">아이템 3개를 다 드는 경우가 드물어서, 하나씩 많이 드는 아이템을 보여줘요.</p>
          <div className="best">{few.map((x) => (
            <div key={x.name} className="card best-row">
              <Icon kind="unit" name={x.name} size={44} />
              <div><strong>{x.name}</strong><p className="sub">자주 드는 아이템</p></div>
              <div className="icons">{tops.get(x.name)!.map((t) => <Icon key={t.name} kind="item" name={t.name} size={32} />)}</div>
            </div>
          ))}</div>
        </details>
      )}
    </>
  );
}
