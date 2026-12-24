import { notFound } from 'next/navigation';
import { DeckDetail } from '@/components/deck-detail';
import { Crumbs } from '@/components/crumbs';
import { findDeck } from '@/lib/decks';
import { deckDescription, jsonLd, pageMeta, season, SITE_NAME, SITE_URL } from '@/lib/seo';

// 덱 페이지는 처음 방문 때 만들어 10분 동안 저장해 두고 그대로 보낸다(ISR).
// 매번 DB를 읽어 그리면 휴대폰에서 첫 화면(LCP)이 늦었다. 덱 자료는 하루 몇 번만 바뀐다.
export const revalidate = 600;
export async function generateStaticParams() { return []; }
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
  return <><script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} /><Crumbs list={[['덱 티어표', '/decks'], [d.name, `/decks/${d.id}`]]} /><DeckDetail deck={d} /></>;
}
