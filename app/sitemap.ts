import type { MetadataRoute } from 'next';
import { allDecks } from '@/lib/decks';
import { SITE_URL } from '@/lib/seo';

export const dynamic = 'force-dynamic';
const PAGES = ['', '/decks', '/faq', '/decks?style=reroll', '/decks?style=8', '/decks?style=9', '/best', '/stats', '/stats?kind=item', '/stats?kind=trait', '/stats?kind=deck',
  '/info', '/info?kind=item', '/info?kind=trait', '/info?kind=augment', '/patch', '/ranking', '/tools/builder', '/tools/odds', '/tools/smeech', '/tools/unlock'];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date(), decks = (await allDecks()).filter((d) => d.status === 'approved');
  return [
    ...PAGES.map((p) => ({ url: `${SITE_URL}${p.replace(/&/g, '&amp;')}`, lastModified: now, changeFrequency: 'daily' as const, priority: p === '' || p === '/decks' ? 1 : 0.7 })),
    ...decks.map((d) => ({ url: `${SITE_URL}/decks/${d.id}`, lastModified: new Date(d.newest || now), changeFrequency: 'daily' as const, priority: 0.8 })),
  ];
}
