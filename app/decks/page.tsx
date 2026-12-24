import { Filter, one, type Query } from '@/components/filter';
import { DeckRows } from '@/components/deck-row';
import { DataNotice } from '@/components/data-notice';
import { Rising } from '@/components/rising';
import { TierTable } from '@/components/tier-table';
import { DeckCard } from '@/components/ui';
import { allDecks, byNewest, byTier, planOf, statPatch, type Deck } from '@/lib/decks';
import { pageMeta, season } from '@/lib/seo';
import { Crumbs } from '@/components/crumbs';

import { currentPatch } from '@/src/patch.mjs';

export const dynamic = 'force-dynamic';
const STYLE: Record<string, string> = { reroll: '리롤 덱', '8': '8레벨 운영 덱', '9': '9레벨 운영 덱' };
export async function generateMetadata({ searchParams }: { searchParams: Promise<Query> }) {
  const s = one((await searchParams).style), style = STYLE[s];
  return pageMeta(style ? `/decks?style=${s}` : '/decks', `롤토체스 ${style ?? '덱'} 티어표 (시즌${season()} ${currentPatch()})`,
    `롤토체스(롤체) 시즌${season()} ${style ?? '덱'} 티어표와 덱 추천. 등수, 배치, 핵심 아이템, 가는 조건을 공략 영상과 실제 게임 전적으로 정리했어요.`);
}
const FLOW: Record<string, (d: Deck) => boolean> = { up: (d) => d.stat?.trend?.dir === 'up', down: (d) => d.stat?.trend?.dir === 'down', steady: (d) => d.stat?.spread === 'steady' };
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const q = await searchParams;
  const period = one(q.period), style = one(q.style), flow = one(q.flow), cards = one(q.view) === 'list';
  const days = cards && ['1', '3', '7'].includes(period) ? Number(period) : null;
  const all = await allDecks();
  const list = all
    .filter((d) => !cards || d.sources.length > 0)
    .filter((d) => !days || Date.now() - d.newest <= days * 86_400_000)
    .filter((d) => !['reroll', '8', '9'].includes(style) || planOf(d)?.kind === style)
    .filter((d) => !FLOW[flow] || FLOW[flow](d))
    .sort(cards ? byNewest : byTier);
  return (
    <>
      <h1>덱 티어표 <small>롤토체스 시즌{season()} · {list.length}개</small></h1>
      <Crumbs list={[['덱 티어표', '/decks'], ...(STYLE[style] ? [[`${STYLE[style]} 티어표`, `/decks?style=${style}`] as [string, string]] : [])]} names={list.map((d) => d.name)} />
      <p className="sub">패치 {await statPatch()} 실제 게임에서 많이 쓰는 덱 · 티어는 평균 등수 기준 · 픽률은 그 덱을 쓴 비율</p>
      <DataNotice />
      {!period && !style && !flow && !one(q.view) && <Rising decks={all} />}
      <div className="filters">
        <Filter path="/decks" q={q} name="view" label="보기" options={[['', '티어표'], ['tile', '간단히'], ['list', '최신 조건순']]} />
        <Filter path="/decks" q={q} name="style" label="운영 방식" options={[['', '전체'], ['reroll', '리롤'], ['8', '8레벨'], ['9', '9레벨 이상']]} />
        <Filter path="/decks" q={q} name="flow" label="흐름" options={[['', '전체'], ['up', '뜨는 덱'], ['down', '식는 덱'], ['steady', '기복 적은 덱']]} />
        {cards && <Filter path="/decks" q={q} name="period" label="기간" options={[['', '전체'], ['1', '24시간'], ['3', '3일'], ['7', '7일']]} />}
      </div>
      {!list.length ? <p className="notice">조건에 맞는 덱이 없어요. 필터를 바꿔보세요.</p> : cards ? <div className="grid">{list.map((d) => <DeckCard key={d.id} deck={d} />)}</div> : one(q.view) === 'tile' ? <TierTable decks={list} /> : <DeckRows decks={list} />}
    </>
  );
}
