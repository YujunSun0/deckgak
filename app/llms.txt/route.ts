import { GROUPS, groupLabel } from '@/lib/item-groups';
import { notes } from '@/data/notes.mjs';
// AI 검색(ChatGPT, Claude, 퍼플렉시티 등)이 사이트를 빨리 이해하도록 요약한 안내문(llmstxt.org 형식).
import { allDecks, byTier, planOf, risingDecks, statPatch } from '@/lib/decks';
import { RISE_DAYS, riseText } from '@/lib/rising';
import { season, SITE_URL } from '@/lib/seo';
import { routeText } from '@/lib/text';
import { currentPatch } from '@/src/patch.mjs';

export const dynamic = 'force-dynamic';

export async function GET() {
  const decks = (await allDecks()).filter((d) => d.status === 'approved').sort(byTier);
  const guide = currentPatch(), stat = await statPatch(), same = guide === stat;
  const line = (d: (typeof decks)[number]) => {
    const st = d.stat, route = d.sources.flatMap((s) => s.detail.go_routes.map((g) => g.summary))[0];
    const facts = [st?.tier && `${st.tier}티어`, d.carry && `${d.carry} 캐리`, planOf(d)?.text, st?.avg_place && `평균 ${Number(st.avg_place).toFixed(2)}등`].filter(Boolean).join(', ');
    return `- [${d.name}](${SITE_URL}/decks/${d.id}): ${facts}${route ? `. ${routeText(route)}` : ''}`;
  };
  const body = `# 덱각

> 롤토체스(전략적 팀 전투, TFT, 롤체) 시즌${season()} 한국어 공략 사이트. "이 아이템에 이 기물이면 무슨 덱?"에 답한다. 한국 공략 유튜브 영상에서 덱별로 언제 가는지(아이템·기물·상징·증강 조건), 배치, 핵심 아이템을 뽑고, 라이엇 API의 마스터 이상 실제 게임 전적으로 등수와 티어를 매긴다. ${same ? `지금 패치는 ${guide}이고` : `공략 영상은 지금 패치 ${guide} 기준이고, 티어와 등수는 전적이 충분히 모인 ${stat} 패치 게임 기준이다. 새 패치 전적이 모이면 바뀐다.`} 매일 갱신한다.

- 티어(S, A, B, C)는 마스터 이상 게임의 평균 등수로 매긴다. 표본이 적은 덱은 티어를 매기지 않는다.
- 덱마다 출처 영상 링크가 있다. 덱각은 라이엇 게임즈와 관련이 없다.

## 주요 페이지
- [덱 티어표](${SITE_URL}/decks): 지금 패치의 덱 티어, 리롤·8레벨·9레벨 덱
- [3신기](${SITE_URL}/best): 챔피언별로 가장 잘 맞는 아이템 3개
- [통계](${SITE_URL}/stats): 챔피언, 아이템, 시너지, 덱별 평균 등수와 픽률
- [도감](${SITE_URL}/info): 챔피언, [아이템 조합법](${SITE_URL}/info?kind=item), [시너지](${SITE_URL}/info?kind=trait), [증강](${SITE_URL}/info?kind=augment)
- 아이템 분류별 목록: ${GROUPS.map(([g]) => `[${groupLabel(g)}](${SITE_URL}/info?kind=item&g=${g})`).join(', ')}
- [패치노트](${SITE_URL}/patch): 최신 패치 요약. 지난 패치: ${notes.slice(1).map((n) => `[${n.patch}](${SITE_URL}/patch?v=${n.patch})`).join(', ') || '없음'}
- [한국 서버 랭킹](${SITE_URL}/ranking): 챌린저, 그랜드마스터, 마스터 순위
- [자주 묻는 질문](${SITE_URL}/faq): 티어 기준, 공략 패치와 전적 패치, 지금 뜨는 덱 기준, 갱신 주기
- 도구: [배치툴](${SITE_URL}/tools/builder), [리롤 확률 계산기](${SITE_URL}/tools/odds), [스미치 해금 도우미](${SITE_URL}/tools/smeech), [해금 조건 정리](${SITE_URL}/tools/unlock)

## 지금 뜨는 덱 (패치 ${guide} 공략 영상, 최근 ${RISE_DAYS}일 기준)
${risingDecks(decks).some((x) => x.rise.old) ? '새 패치 공략 영상이 아직 적어, "직전 패치 포함" 덱은 직전 패치 영상도 함께 셌다.\n' : ''}${risingDecks(decks).map(({ deck, rise }) => `- [${deck.name}](${SITE_URL}/decks/${deck.id}): ${riseText(rise)}`).join('\n') || '- 아직 없음'}

## 덱 (티어 순, 티어·등수는 ${stat} 패치 마스터 이상 전적)
${decks.slice(0, 60).map(line).join('\n')}
`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, s-maxage=3600' } });
}
