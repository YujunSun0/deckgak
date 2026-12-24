import type { MetadataRoute } from 'next';
import { allDecks } from '@/lib/decks';
import { SITE_URL } from '@/lib/seo';
import { GROUPS } from '@/lib/item-groups';
import { allEntityPaths } from '@/lib/entity';
import { notes } from '@/data/notes.mjs';

export const dynamic = 'force-dynamic';
const PAGES = ['', '/decks', '/faq', '/decks?style=reroll', '/decks?style=8', '/decks?style=9', '/best', '/stats', '/stats?kind=item', '/stats?kind=trait', '/stats?kind=deck',
  '/info', '/info?kind=item', '/info?kind=trait', '/info?kind=augment', '/patch', '/stats?kind=wins', '/ranking', '/tools/builder', '/tools/odds', '/tools/smeech', '/tools/unlock'];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // 아이템 분류(유물, 상징 등)와 지난 패치노트도 따로 검색되게 넣는다.
  const extra = [...GROUPS.map(([g]) => `/info?kind=item&g=${g}`), ...notes.slice(1).map((n) => `/patch?v=${n.patch}`), ...allEntityPaths()];
  const now = new Date(), decks = (await allDecks()).filter((d) => d.status === 'approved');
  return [
    ...[...PAGES, ...extra].map((p) => ({ url: `${SITE_URL}${p.replace(/&/g, '&amp;')}`, lastModified: now, changeFrequency: 'daily' as const, priority: p === '' || p === '/decks' ? 1 : 0.7 })),
    ...decks.map((d) => ({ url: `${SITE_URL}/decks/${d.id}`, lastModified: new Date(d.newest || now), changeFrequency: 'daily' as const, priority: 0.8 })),
  ];
}
