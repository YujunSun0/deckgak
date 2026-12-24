import type { CSSProperties } from 'react';
import Link from 'next/link';
import { DataNotice } from '@/components/data-notice';
import { Crumbs } from '@/components/crumbs';
import { Filter, one, type Query } from '@/components/filter';
import { Icon, Tier, Units } from '@/components/ui';
import { db } from '@/lib/db';
import { allDecks, BAND, byTier, num, pct, statPatch, when } from '@/lib/decks';
import recipes from '@/data/recipes.json';
import { rankOf } from '@/lib/details';
import { costOf, type Kind } from '@/lib/info';
import { recentWins } from '@/lib/wins';
import { pageMeta, season } from '@/lib/seo';

export const dynamic = 'force-dynamic';
// 종류마다 다른 페이지로 검색되게 제목과 대표 주소를 따로 둔다.
export async function generateMetadata({ searchParams }: { searchParams: Promise<Query> }) {
  const k = one((await searchParams).kind), name = k in KINDS && k !== 'unit' ? KINDS[k] : '챔피언';
  return pageMeta(k in KINDS && k !== 'unit' ? `/stats?kind=${k}` : '/stats', `롤토체스 시즌${season()} ${name} 통계`,
    `롤토체스(롤체) 시즌${season()} 마스터 이상 게임의 ${name}별 평균 등수, 4등 안 비율, 1등 비율, 픽률을 보여드려요.`);
}
const KINDS: Record<string, string> = { unit: '챔피언', item: '아이템', trait: '시너지', deck: '덱', wins: '최근 1등 덱' };
type Row = { name: string; games: number; avg_place: number | null; top4: number | null; win: number | null; extra: { top: { name: string }[] } | null };
const ITEM_KINDS: [string, string][] = [['', '일반'], ['emblem', '상징'], ['radiant', '찬란한'], ['etc', '유물·기타'], ['part', '재료'], ['all', '전체']];
const PARTS = new Set((Object.values(recipes) as string[][]).flat());
const itemKindOf = (n: string) => (/상징$/.test(n) ? 'emblem' : /^(찬란한|프리즘) /.test(n) ? 'radiant' : n in recipes ? '' : PARTS.has(n) ? 'part' : 'etc');
const RANKS: [string, string][] = [['', '고유 빼고 전체'], ['chromatic', '프리즘'], ['gold', '골드'], ['silver', '실버'], ['bronze', '브론즈'], ['unique', '고유']];
const traitRank = (label: string) => { const m = label.match(/^(.*) (\d+)$/); return m ? rankOf(m[1], Number(m[2])) : ''; };
type Sort = 'avg' | 'pick' | 'top4' | 'win' | 'games';
const HEADS: [Sort, string][] = [['avg', '평균 등수'], ['pick', '픽률'], ['top4', 'TOP4 비율'], ['win', '1등 비율'], ['games', '표본']];
// 평균 등수 색: 4.5등이 딱 중간이다.
const good = (v: number | null) => (v === null ? '' : v <= 4.2 ? 'p-best' : v < 4.45 ? 'p-good' : v <= 4.6 ? '' : v <= 4.8 ? 'p-bad' : 'p-worst');
const bar = (v: number | null | undefined, max = 1) => <span className="bar" style={{ '--v': Math.min(1, (v ?? 0) / max) } as CSSProperties}>{pct(v)}</span>;
const Nums = ({ r, pick, max }: { r: Pick<Row, 'games' | 'avg_place' | 'top4' | 'win'>; pick: number | undefined; max: number }) => (
  <><td className="c key-col"><b className={good(r.avg_place)}>{num(r.avg_place)}</b></td><td>{bar(pick, max)}</td><td>{bar(r.top4)}</td><td>{pct(r.win)}</td><td className="soft">{r.games.toLocaleString()}</td></>
);

export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const q = await searchParams, sql = db();
  const sort = HEADS.find(([k]) => k === one(q.sort))?.[0] ?? 'avg';
  const cost = /^[123457]$/.test(one(q.cost)) ? Number(one(q.cost)) : 0;
  const kind = KINDS[one(q.kind)] ? one(q.kind) : 'unit';
  const general = ['unit', 'item', 'trait'].includes(kind);
  const latest = await statPatch();
  const patches = (await sql`select distinct patch from stats order by patch desc`).map((r) => r.patch as string);
  const patch = patches.includes(one(q.patch)) ? one(q.patch) : await statPatch();
  const band = one(q.band) === 'd' ? 'DIAMOND+' : 'MASTER+';
  const itemKind = ITEM_KINDS.find(([k]) => k === one(q.item))?.[0] ?? '', rank = RANKS.find(([k]) => k === one(q.rank))?.[0] ?? '';
  // 늦게 나오는 7코는 이긴 판에만 잡혀서 성적이 부풀려지므로 따로 본다.
  const keep = (r: Row) => kind === 'unit' ? (cost ? costOf(r.name) === cost : costOf(r.name) < 7)
    : kind === 'item' ? itemKind === 'all' || itemKindOf(r.name) === itemKind
      : rank ? traitRank(r.name) === rank : traitRank(r.name) !== 'unique';
  const [total] = await sql`select * from stats where patch = ${patch} and band = ${band} and kind = 'total'`;
  const rows = general ? ((await sql`select * from stats where patch = ${patch} and band = ${band} and kind = ${kind} and games >= 10 order by (games < 100), avg_place`) as unknown as Row[]).filter(keep) : [];
  const of = (r: Pick<Row, 'games' | 'avg_place' | 'top4' | 'win'> & { pick?: number }) => ({ avg: -(r.avg_place ?? 9), pick: r.pick ?? r.games, top4: r.top4 ?? 0, win: r.win ?? 0, games: r.games })[sort];
  if (sort !== 'avg') rows.sort((a, b) => Number(a.games < 100) - Number(b.games < 100) || of(b) - of(a));
  const decks = general || kind === 'deck' ? await allDecks() : [];
  const tiered = decks.filter((d) => d.meta && d.stat?.tier).sort(byTier);
  // 캐리로 쓰는 덱이 먼저, 그다음 자주 넣는 덱
  const related = (name: string) => kind === 'item' ? tiered.filter((d) => d.items.some((x) => x.items.includes(name))).slice(0, 2)
    : [...new Set([...tiered.filter((d) => d.carry === name), ...tiered.filter((d) => d.final?.core.includes(name))])].slice(0, 2);
  const maxPick = total ? Math.max(0, ...rows.map((r) => r.games)) / total.games : 1;
  const deckRows = kind === 'deck' ? decks.filter((d) => d.stat?.games && !d.late).sort((a, b) => Number(!a.stat!.tier) - Number(!b.stat!.tier) || (sort === 'avg' ? byTier(a, b) : of(b.stat!) - of(a.stat!))) : [];
  const heads = HEADS.map(([k, v]) => {
    const p = new URLSearchParams(Object.entries(q).map(([n, x]) => [n, one(x)]));
    if (k === 'avg') p.delete('sort'); else p.set('sort', k);
    return <th key={k} className={k === 'avg' ? 'c key-col' : ''} aria-sort={sort === k ? (k === 'avg' ? 'ascending' : 'descending') : undefined}><Link className="sort" href={`/stats?${p}`} scroll={false}>{v}<span aria-hidden="true">{sort === k ? (k === 'avg' ? ' ▲' : ' ▼') : ''}</span></Link></th>;
  });
  return (
    <>
      <h1>{KINDS[kind]} 통계 <small>롤토체스 시즌{season()}</small></h1>
      <Crumbs list={[['통계', '/stats'], ...(kind === 'unit' ? [] : [[`${KINDS[kind]} 통계`, `/stats?kind=${kind}`] as [string, string]])]} />
      <div className="filters">
        <Filter path="/stats" q={q} name="kind" label="종류" options={Object.entries(KINDS).map(([k, v]) => [k === 'unit' ? '' : k, v])} />
        {kind === 'unit' && <Filter path="/stats" q={q} name="cost" label="코스트" options={[['', '1~5코'], ...[1, 2, 3, 4, 5, 7].map((c): [string, string] => [String(c), `${c}코`])]} />}
        {kind === 'item' && <Filter path="/stats" q={q} name="item" label="아이템 종류" options={ITEM_KINDS} />}
        {kind === 'trait' && <Filter path="/stats" q={q} name="rank" label="시너지 단계" options={RANKS} />}
        {general && <Filter path="/stats" q={q} name="band" label="구간" options={[['', '마스터 이상'], ['d', '다이아 이상']]} />}
        {general && patches.length > 1 && <Filter path="/stats" q={q} name="patch" label="패치" options={patches.map((p) => [p === latest ? '' : p, p])} />}
      </div>
      <DataNotice />
      {general && total && <p className="sub">패치 {patch} · {BAND[band]} 유저가 참여한 {Number(total.extra.games).toLocaleString()}게임 · {when(total.calculated_at)} 집계 · 100판 미만은 흐리게 표시{kind === 'trait' ? ' · 숫자는 시너지에 속한 기물 수' : kind === 'unit' && cost === 7 ? ' · 7코는 늦게 나와서 성적이 높게 보여요' : ''}</p>}
      {general && (rows.length && total ? (
        <div className="scroll">
          <table>
            <thead><tr><th className="l">{KINDS[kind]}</th>{heads}{kind !== 'trait' && <><th className="l">{kind === 'unit' ? '자주 쓰는 아이템' : '자주 드는 챔피언'}</th><th className="l">많이 쓰는 덱</th></>}</tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.name} className={r.games < 100 ? 'dim' : ''}>
                <td className="l"><span className="named"><Icon kind={kind as Kind} name={kind === 'trait' ? r.name.replace(/ \d+$/, '') : r.name} size={32} />{r.name}</span></td>
                <Nums r={r} pick={r.games / total.games} max={maxPick} />
                {kind !== 'trait' && (
                  <>
                    <td className="l"><div className="icons">{r.extra?.top.map((t) => <Icon key={t.name} kind={kind === 'unit' ? 'item' : 'unit'} name={t.name} size={28} />)}</div></td>
                    <td className="l">{related(r.name).map((d) => <Link key={d.id} className="mini" href={`/decks/${d.id}`} scroll={false}><Tier tier={d.stat?.tier} />{d.name}</Link>)}</td>
                  </>
                )}
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <p className="notice">이 조건에 맞는 전적이 아직 없어요.</p>)}
      {kind === 'deck' && (
        <div className="scroll">
          <table>
            <thead><tr><th className="l">덱</th>{heads}<th className="l">구간</th></tr></thead>
            <tbody>{deckRows.map((d) => <tr key={d.id} className={d.stat!.tier ? '' : 'dim'}><td className="l"><Link className="mini" href={`/decks/${d.id}`} scroll={false}><Tier tier={d.stat!.tier} />{d.name}</Link></td><Nums r={d.stat!} pick={d.stat!.pick} max={Math.max(0.01, ...deckRows.map((x) => x.stat!.pick ?? 0))} /><td className="l">{BAND[d.stat!.band]}</td></tr>)}</tbody>
          </table>
        </div>
      )}
      {kind === 'wins' && (await recentWins()).map((w) => (
        <div className="card win" key={w.id}>
          <p className="sub">{when(w.at)} · {w.level}레벨</p>
          <Units list={w.units} />
        </div>
      ))}
    </>
  );
}
