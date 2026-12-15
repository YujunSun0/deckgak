import Link from 'next/link';
import { DataNotice } from '@/components/data-notice';
import { one, type Query } from '@/components/filter';
import { Finder } from '@/components/finder';
import { Rising } from '@/components/rising';
import { TierTable } from '@/components/tier-table';
import { DeckCard } from '@/components/ui';
import { allDecks, byNewest, byTier, statPatch, when } from '@/lib/decks';
import { nextPatch } from '@/lib/notes';
import { finderData, recommendOn } from '@/lib/recommend';
import { jsonLd, siteLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';
export const metadata = { alternates: { canonical: '/' } };
export default async function Home({ searchParams }: { searchParams: Promise<Query> }) {
  const text = one((await searchParams).q).slice(0, 200);
  const decks = await allDecks(), next = nextPatch();
  const tiers = decks.filter((d) => d.stat?.tier || d.late).sort(byTier);
  const fresh = decks.filter((d) => d.status === 'approved' && d.sources.length > 0 && Date.now() - d.newest <= 86_400_000).sort(byNewest);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(siteLd())} />
      <div className="head hero"><h1>지금 무슨 덱 각이지?</h1><Link href="/patch">{next ? `다음 패치 ${next.patch} · ${next.dday}` : '패치노트'}</Link></div>
      {recommendOn() && <Finder {...finderData(decks)} initial={text} />}
      <Rising decks={decks} />
      <section>
        <div className="head"><h2>덱 티어표</h2><Link href="/decks">모두 보기</Link></div>
        {tiers[0] ? <p className="sub">패치 {await statPatch()} · 실제 게임에서 많이 쓰는 덱 · {when(tiers[0].stat!.calculated_at)} 집계</p> : <p className="sub">티어를 매길 전적이 아직 부족해요.</p>}
        <DataNotice />
        <TierTable decks={tiers} />
      </section>
      {fresh.length > 0 && (
        <section>
          <div className="head"><h2>오늘 새로 뜬 덱과 조건</h2><Link href="/decks?view=list&period=1">모두 보기</Link></div>
          <div className="grid">{fresh.slice(0, 6).map((d) => <DeckCard key={d.id} deck={d} />)}</div>
        </section>
      )}
    </>
  );
}
