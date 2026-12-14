// 세로 덱 카드 그림: /decks/{id}/card. 쇼츠 워크플로우(OPCT)가 받아서 장면 그림으로 쓴다.
import { cardImage } from '@/lib/card';
import { allDecks, findDeck, mainLevel, patchNow, planOf, risingDecks } from '@/lib/decks';
import { costOf, iconOf } from '@/lib/info';
import { RISE_DAYS, riseText } from '@/lib/rising';
import { routeText } from '@/lib/text';
import { SITE_URL } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const d = await findDeck((await params).id);
  if (!d) return new Response('없는 덱', { status: 404 });
  const up = risingDecks(await allDecks()), rank = up.findIndex((x) => x.deck.id === d.id), rise = up[rank]?.rise;
  const units = (mainLevel(d)?.units ?? []).map((name) => ({ name, cost: costOf(name), icon: iconOf('unit', name) })).sort((a, b) => b.cost - a.cost);
  const items = (d.items.find((x) => x.champion === d.carry)?.items ?? d.items[0]?.items ?? []).map((name) => ({ name, icon: iconOf('item', name) }));
  const route = d.sources.flatMap((s) => s.detail.go_routes.map((g) => g.summary))[0];
  const st = d.stat, patch = patchNow();
  const stats = [
    rise ? `최근 ${RISE_DAYS}일 ${riseText(rise)}` : `공략 영상 ${d.sources.length}개`,
    st?.avg_place ? `${st.patch && st.patch !== patch ? `${st.patch} 전적 ` : ''}평균 ${Number(st.avg_place).toFixed(2)}등 · 4등 이내 ${(Number(st.top4) * 100).toFixed(1)}%` : '',
  ];
  const png = await cardImage({
    title: d.name, tier: st?.tier, badge: rank >= 0 ? `지금 뜨는 덱 ${rank + 1}위` : undefined,
    line: [d.carry && `${d.carry} 캐리`, planOf(d)?.text, `${patch} 공략`].filter(Boolean).join(' · '),
    when: route ? routeText(route) : '', units, items, stats, url: `${SITE_URL.replace(/^https?:\/\//, '')}/decks/${d.id}`,
  });
  png.headers.set('Cache-Control', 'public, s-maxage=3600');
  return png;
}
