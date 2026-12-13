import { notFound } from 'next/navigation';
import { DeckDetail } from '@/components/deck-detail';
import { findDeck } from '@/lib/decks';
import { deckDescription, jsonLd, pageMeta, season, SITE_NAME, SITE_URL } from '@/lib/seo';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props) {
  const d = await findDeck((await params).id);
  if (!d) return { title: '없는 덱' };
  // 영상 덱 번호로 들어와도 같은 덱이면 대표 주소는 하나다.
  return pageMeta(`/decks/${d.id}`, `${d.name} 덱 공략, 배치, 아이템 (롤토체스 시즌${season()})`, deckDescription(d));
}
export default async function Page({ params }: Props) {
  const d = await findDeck((await params).id);
  if (!d) notFound();
  const updated = d.sources[0]?.published_at ?? d.stat?.calculated_at;
  const ld = {
    '@context': 'https://schema.org', '@type': 'Article', headline: `${d.name} 덱 공략`, description: deckDescription(d), inLanguage: 'ko',
    url: `${SITE_URL}/decks/${d.id}`, ...(updated && { dateModified: new Date(updated).toISOString() }),
    about: { '@type': 'VideoGame', name: '전략적 팀 전투 (롤토체스, TFT)' }, publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
    citation: d.sources.slice(0, 5).map((s) => ({ '@type': 'VideoObject', name: s.title, url: `https://www.youtube.com/watch?v=${s.video_id}`, author: s.channel })),
  };
  return <><script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} /><DeckDetail deck={d} /></>;
}
