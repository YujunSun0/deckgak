import Link from 'next/link';
import { SituationInput } from '@/components/situation-input';
import { DeckCard } from '@/components/ui';
import { allDecks, byNewest, byTier, patchNow, when } from '@/lib/decks';
import { inputData, recommendOn } from '@/lib/recommend';

export const dynamic = 'force-dynamic';
export default async function Home() {
  const decks = await allDecks();
  const tiers = decks.filter((d) => d.stat?.tier).sort(byTier).slice(0, 6);
  const fresh = decks.filter((d) => d.status === 'approved' && Date.now() - d.newest <= 86_400_000).sort(byNewest);
  const gems = decks.filter((d) => d.badges.includes('숨은 꿀덱')).sort(byTier).slice(0, 4);
  const freshSection = (
    <section>
      <div className="head"><h2>오늘 새로 뜬 덱과 조건</h2><Link href="/decks?period=1">모두 보기</Link></div>
      {fresh.length ? <div className="grid">{fresh.slice(0, 6).map((d) => <DeckCard key={d.id} deck={d} />)}</div> : <p className="sub">최근 24시간에는 새 덱이 없어요.</p>}
    </section>
  );
  // 새 덱이 없는 날은 티어를 먼저 보여준다.
  return (
    <>
      <section className="hero">
        <h1>지금 무슨 덱 각이지?</h1>
        {recommendOn() ? <SituationInput {...inputData()} /> : <p className="sub">공략 영상에서 찾은 “이러면 이 덱”을 매일 모아요.</p>}
      </section>
      {fresh.length > 0 && freshSection}
      <section>
        <div className="head"><h2>성적 좋은 덱</h2><Link href="/decks?sort=tier">모두 보기</Link></div>
        {tiers[0] ? <p className="sub">패치 {patchNow()} · 덱마다 100판 이상 · {when(tiers[0].stat!.calculated_at)} 집계</p> : <p className="sub">티어를 매길 전적이 아직 부족해요.</p>}
        <div className="grid">{tiers.map((d) => <DeckCard key={d.id} deck={d} />)}</div>
      </section>
      {!fresh.length && freshSection}
      {gems.length > 0 && (
        <section>
          <h2>숨은 꿀덱</h2>
          <p className="sub">성적은 좋은데 최근 7일간 다룬 채널이 한 곳 이하인 덱이에요.</p>
          <div className="grid">{gems.map((d) => <DeckCard key={d.id} deck={d} />)}</div>
        </section>
      )}
    </>
  );
}
