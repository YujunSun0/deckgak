import { Smeech } from '@/components/smeech';
import { Icon } from '@/components/ui';
import { champs, items, toolDecks, traits } from '@/lib/tools';
import { pageMeta, season } from '@/lib/seo';
import { Crumbs } from '@/components/crumbs';


export const dynamic = 'force-dynamic';
export const metadata = pageMeta('/tools/smeech', `롤토체스 스미치 해금 도우미 (시즌${season()})`, '롤토체스 스미치 해금 조건을 빠르게 채우는 방법을 알려드려요.');
export default async function Page() {
  const all = traits();
  const emblems = items().filter((i) => i.kind === 'emblem').map((i) => ({ name: i.name, icon: i.icon, trait: i.name.replace(/ 상징$/, '') })).filter((e) => all[e.trait]);
  return (
    <>
      <div className="smeech-head"><Icon kind="unit" name="스미치" size={52} /><div><h1>스미치 해금 도우미 <small>롤토체스 시즌{season()}</small></h1><Crumbs list={[['스미치 해금 도우미', '/tools/smeech']]} /><p className="sub"><b>9레벨</b>에 고유 시너지를 뺀 <b>시너지 9개</b>를 켜면 스미치가 해금돼요. 지금 가진 챔피언을 고르면 누구를 더 넣을지 찾아드려요.</p></div></div>
      <Smeech champs={champs()} traits={all} emblems={emblems} decks={(await toolDecks()).map((d) => ({ id: d.id, name: d.name, tier: d.tier, units: d.cells.map((c) => c.name) }))} />
    </>
  );
}
