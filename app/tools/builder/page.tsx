import { Builder } from '@/components/builder';
import { one, type Query } from '@/components/filter';
import { champs, items, toolDecks, traits } from '@/lib/tools';
import { pageMeta, season } from '@/lib/seo';
import { Crumbs } from '@/components/crumbs';


export const dynamic = 'force-dynamic';
export const metadata = pageMeta('/tools/builder', `롤토체스 배치툴 (시즌${season()})`, '롤토체스 덱을 직접 짜 보는 배치툴. 챔피언을 놓으면 시너지가 바로 계산돼요.');
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const id = one((await searchParams).deck), decks = await toolDecks();
  return (
    <>
      <h1>배치툴 <small>롤토체스 시즌{season()}</small></h1>
      <Crumbs list={[['배치툴', '/tools/builder']]} />
      <p className="sub">챔피언을 눌러 넣고, 배치표에서 골라 자리와 별, 아이템을 바꿔보세요. 끌어다 놓아도 돼요.</p>
      <Builder key={id} champs={champs()} traits={traits()} items={items()} decks={decks} start={decks.find((d) => d.id === id) ?? null} />
    </>
  );
}
