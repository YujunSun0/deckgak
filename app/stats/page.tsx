import Link from 'next/link';
import { Filter, one, type Query } from '@/components/filter';
import { Icon, Tier } from '@/components/ui';
import { db } from '@/lib/db';
import { allDecks, BAND, byTier, num, pct, statPatch, when } from '@/lib/decks';
import type { Kind } from '@/lib/info';
import { recentWins } from '@/lib/wins';

export const dynamic = 'force-dynamic';
export const metadata = { title: '통계' };
const KINDS: Record<string, string> = { unit: '챔피언', item: '아이템', trait: '시너지', deck: '덱', wins: '최근 1등 덱' };
type Row = { name: string; games: number; avg_place: number | null; top4: number | null; win: number | null; extra: { top: { name: string }[] } | null };
const Nums = ({ r }: { r: Pick<Row, 'games' | 'avg_place' | 'top4' | 'win'> }) => <><td><b>{num(r.avg_place)}</b></td><td>{pct(r.top4)}</td><td>{pct(r.win)}</td><td>{r.games.toLocaleString()}</td></>;

export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const q = await searchParams, sql = db();
  const kind = KINDS[one(q.kind)] ? one(q.kind) : 'unit';
  const general = ['unit', 'item', 'trait'].includes(kind);
  const latest = await statPatch();
  const patches = (await sql`select distinct patch from stats order by patch desc`).map((r) => r.patch as string);
  const patch = patches.includes(one(q.patch)) ? one(q.patch) : await statPatch();
  const band = one(q.band) === 'd' ? 'DIAMOND+' : 'MASTER+';
  const [total] = await sql`select * from stats where patch = ${patch} and band = ${band} and kind = 'total'`;
  const rows = general ? ((await sql`select * from stats where patch = ${patch} and band = ${band} and kind = ${kind} and games >= 10 order by (games < 100), avg_place`) as unknown as Row[]) : [];
  const decks = general || kind === 'deck' ? await allDecks() : [];
  const related = (name: string) => decks.filter((d) => d.status === 'approved' && (d.carry === name || d.sources.some((s) => s.detail.go_routes.some((r) => r.all_of.some((c) => c.names.includes(name)))))).slice(0, 2);
  return (
    <>
      <h1>통계</h1>
      <div className="filters">
        <Filter path="/stats" q={q} name="kind" label="종류" options={Object.entries(KINDS).map(([k, v]) => [k === 'unit' ? '' : k, v])} />
        {general && <Filter path="/stats" q={q} name="band" label="구간" options={[['', '마스터 이상'], ['d', '다이아 이상']]} />}
        {general && patches.length > 1 && <Filter path="/stats" q={q} name="patch" label="패치" options={patches.map((p) => [p === latest ? '' : p, p])} />}
      </div>
      {general && total && <p className="sub">패치 {patch} · {BAND[band]} 유저가 참여한 {Number(total.extra.games).toLocaleString()}게임 · {when(total.calculated_at)} 집계 · 100판 미만은 흐리게 표시{kind === 'trait' ? ' · 숫자는 시너지에 속한 기물 수' : ''}</p>}
      {general && (rows.length && total ? (
        <div className="scroll">
          <table>
            <thead><tr><th className="l">{KINDS[kind]}</th><th>픽률</th><th>평균 등수</th><th>4등 이내</th><th>1등</th><th>표본</th>{kind !== 'trait' && <><th className="l">{kind === 'unit' ? '자주 쓰는 아이템' : '자주 드는 챔피언'}</th><th className="l">가는 조건</th></>}</tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.name} className={r.games < 100 ? 'dim' : ''}>
                <td className="l"><span className="named"><Icon kind={kind as Kind} name={kind === 'trait' ? r.name.replace(/ \d+$/, '') : r.name} size={32} />{r.name}</span></td>
                <td>{pct(r.games / total.games)}</td><Nums r={r} />
                {kind !== 'trait' && (
                  <>
                    <td className="l"><div className="icons">{r.extra?.top.map((t) => <Icon key={t.name} kind={kind === 'unit' ? 'item' : 'unit'} name={t.name} size={28} />)}</div></td>
                    <td className="l">{related(r.name).map((d) => <Link key={d.id} className="mini" href={`/decks/${d.id}`}>{d.name}</Link>)}</td>
                  </>
                )}
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <p className="notice">아직 모은 전적이 없어요.</p>)}
      {kind === 'deck' && (
        <div className="scroll">
          <table>
            <thead><tr><th>티어</th><th className="l">덱</th><th>픽률</th><th>평균 등수</th><th>4등 이내</th><th>1등</th><th>표본</th><th className="l">구간</th></tr></thead>
            <tbody>{decks.filter((d) => d.stat?.games).sort(byTier).map((d) => <tr key={d.id} className={d.stat!.tier ? '' : 'dim'}><td><Tier tier={d.stat!.tier} /></td><td className="l"><Link href={`/decks/${d.id}`}>{d.name}</Link></td><td>{pct(d.stat!.pick)}</td><Nums r={d.stat!} /><td className="l">{BAND[d.stat!.band]}</td></tr>)}</tbody>
          </table>
        </div>
      )}
      {kind === 'wins' && (await recentWins()).map((w) => (
        <div className="card win" key={w.id}>
          <p className="sub">{when(w.at)} · {w.level}레벨</p>
          <div className="icons">{w.units.map((u) => (
            <div className="unit-win" key={u.name}>
              <Icon kind="unit" name={u.name} size={44} /><span className="stars" aria-label={`${u.star}성`}>{'★'.repeat(u.star)}</span>
              <div className="mini-items">{u.items.map((x, k) => <Icon key={k} kind="item" name={x} size={16} />)}</div>
            </div>
          ))}</div>
        </div>
      ))}
    </>
  );
}
