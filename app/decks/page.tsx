import { Filter, one, type Query } from '@/components/filter';
import { DeckCard } from '@/components/ui';
import { allDecks, byNewest, byTier, isReroll } from '@/lib/decks';

export const dynamic = 'force-dynamic';
export const metadata = { title: '덱' };
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const q = await searchParams;
  const period = one(q.period), sort = one(q.sort), style = one(q.style);
  const days = ['1', '3', '7'].includes(period) ? Number(period) : null;
  const list = (await allDecks())
    .filter((d) => !days || Date.now() - d.newest <= days * 86_400_000)
    .filter((d) => (style === 'reroll' ? isReroll(d) : style === 'level' ? !isReroll(d) : true))
    .sort(sort === 'tier' ? byTier : byNewest);
  return (
    <>
      <h1>덱 <small>{list.length}개</small></h1>
      <div className="filters">
        <Filter path="/decks" q={q} name="period" label="기간" options={[['', '전체'], ['1', '24시간'], ['3', '3일'], ['7', '7일']]} />
        <Filter path="/decks" q={q} name="style" label="운영 방식" options={[['', '전체'], ['reroll', '리롤'], ['level', '리롤 외']]} />
        <Filter path="/decks" q={q} name="sort" label="정렬" options={[['', '최신순'], ['tier', '티어순']]} />
      </div>
      {list.length ? <div className="grid">{list.map((d) => <DeckCard key={d.id} deck={d} />)}</div> : <p className="notice">조건에 맞는 덱이 없어요. 기간을 넓혀보세요.</p>}
    </>
  );
}
