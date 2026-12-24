// 자주 묻는 질문. AI 검색과 처음 온 사람이 사이트를 이해하도록, 코드가 실제로 하는 일만 적는다.
// 근거: 티어 src/stats.mjs(MIN_GAMES, adjusted, tierOf), 배지 lib/decks.ts(finish), 뜨는 덱 lib/rising.ts, 덱 이름 lib/deckname.ts.
// 계산 방식을 바꾸면 이 페이지도 같이 고친다.
import Link from 'next/link';
import { statPatch } from '@/lib/decks';
import { RISE_DAYS, RISE_MIN } from '@/lib/rising';
import { jsonLd, pageMeta, SITE_URL } from '@/lib/seo';
import { Crumbs } from '@/components/crumbs';
import { currentPatch } from '@/src/patch.mjs';
import { MIN_GAMES } from '@/src/tier.mjs';

export const dynamic = 'force-dynamic';
export const metadata = pageMeta('/faq', '자주 묻는 질문 (티어 기준, 갱신 주기)', '덱각 티어는 어떻게 매기는지, 공략 패치와 전적 패치가 왜 다른지, 지금 뜨는 덱 기준, 덱 조건의 출처를 정리했어요.');

type QA = { q: string; a: string; link?: [string, string] };

function list(guide: string, stat: string): QA[] {
  return [
    { q: '덱각은 어떤 사이트예요?', a: `롤토체스(TFT, 롤체) 덱 추천 사이트예요. "이 템에 이 기물이면 무슨 덱?"에 답하려고, 한국 공략 유튜브 영상에서 덱마다 언제 가는지(아이템, 기물, 상징, 증강 조건), 배치, 핵심 아이템을 정리하고 라이엇 API의 실제 게임 전적으로 등수와 티어를 매겨요.`, link: ['/decks', '덱 티어표 보기'] },
    { q: '티어는 어떻게 매기나요?', a: `마스터 이상 게임에서 그 덱의 평균 등수로 매겨요. 판수가 적으면 운이 크게 섞이니, 평균 4.5등인 가상의 ${MIN_GAMES}판을 더해 보정한 등수를 써요. 보정 등수가 4.2등 이하면 S, 4.4등 이하면 A, 4.6등 이하면 B, 그보다 높으면 C예요. 마스터 이상 게임이 ${MIN_GAMES}판이 안 되면 다이아 이상 게임 성적을 써요.` },
    { q: '티어가 없는 덱은 왜 그래요?', a: `전적이 ${MIN_GAMES}판이 안 되면 티어를 매기지 않고 "표본 부족"으로 보여 줘요. 9·10레벨까지 가서 완성하는 덱은 완성한 판만 잡혀 등수가 실제보다 좋게 나오므로, 티어 대신 "후반 완성 덱"으로 따로 보여 줘요.` },
    { q: '공략 패치와 전적 패치가 왜 달라요?', a: guide === stat
      ? `지금은 둘 다 ${guide} 패치예요. 새 패치가 나오면 공략 영상은 바로 새 패치로 바뀌지만, 등수와 티어는 새 패치 게임이 충분히 모일 때까지 이전 패치 전적으로 보여 줄 수 있어요. 그때는 덱 페이지에 어느 패치 전적인지 함께 적어요.`
      : `공략 영상은 지금 패치(${guide}) 기준이지만, 등수와 티어는 게임이 충분히 모인 ${stat} 패치 전적이에요. 새 패치 게임이 충분히 모이면 바뀌어요. 그 사이 메타 변화는 "지금 뜨는 덱"에서 먼저 볼 수 있어요.` },
    { q: '"지금 뜨는 덱"은 무슨 기준이에요?', a: `지금 패치(${guide}) 공략 영상만 세요. 최근 ${RISE_DAYS}일 동안 그 덱을 다룬 채널 수가 많은 순서이고, 같으면 영상 수, 그다음 조회수 순서예요. 채널 하나가 영상 하나만 올린 덱은 넣지 않아요. 패치 직후처럼 새 패치 덱이 ${RISE_MIN}개가 안 되면 직전 패치 영상도 함께 세고 "직전 패치 포함"이라고 표시해요. 전적이 쌓이기 전이라도 메타 변화를 빨리 볼 수 있어요.`, link: ['/', '지금 뜨는 덱 보기'] },
    { q: '덱 이름은 어떻게 정해요?', a: '실제 게임에서 함께 쓰인 기물로 덱을 묶고, 이름은 지금 패치 공략 영상에서 둘 이상이 쓴 가장 흔한 이름을 보여 줘요. 그 이름이 원래 이름의 줄임이면 더 자세한 원래 이름을 둬요. 예전 이름으로 검색해도 같은 덱이 나와요.' },
    { q: '가는 조건과 배치는 어디서 나와요?', a: '한국 롤토체스 공략 유튜브 영상을 AI가 읽고 정리한 내용이에요. AI가 틀릴 수 있어서 덱 페이지 아래에 출처 영상과 올라온 날짜를 모두 달아 두었어요. 중요한 판단 전에는 출처 영상을 확인해 주세요.' },
    { q: '얼마나 자주 갱신돼요?', a: '새 공략 영상 정리와 티어 계산은 하루에 여러 번 자동으로 돌아요. 덱 페이지 첫 줄에 가장 최근 공략 날짜, 통계 부분에 집계 시각이 나와요.' },
    { q: '덱 옆 배지는 무슨 뜻이에요?', a: '새 덱: 24시간 안에 처음 나온 덱. 새 조건: 24시간 안에 새 공략이 붙은 덱. 숨은 꿀덱: S·A티어인데 최근 7일 공략 채널이 1곳 이하인 덱. 패치 전: 공략 영상이 모두 지난 패치인 덱. 의견 갈림: 같은 증강을 두고 추천과 비추천이 갈린 덱. 표본 부족: 티어를 매길 전적이 모자란 덱.' },
    { q: '라이엇 게임즈 공식 사이트예요?', a: '아니에요. 덱각은 라이엇 게임즈의 보증이나 후원을 받지 않는 팬 사이트예요. 게임 전적은 라이엇 API, 챔피언과 아이템 그림은 라이엇 Data Dragon에서 받아요.' },
    { q: '가입이나 로그인이 필요해요?', a: '필요 없어요. 덱각은 개인정보를 받지 않고, 배치툴과 덱 찾기에 넣은 내용은 내 브라우저에만 저장돼요.', link: ['/privacy', '개인정보처리방침'] },
  ];
}

export default async function Page() {
  const items = list(currentPatch() ?? '', await statPatch());
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', url: `${SITE_URL}/faq`, mainEntity: items.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })) };
  return (
    <article className="policy">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />
      <h1>자주 묻는 질문</h1>
      <Crumbs list={[['자주 묻는 질문', '/faq']]} />
      {items.map((x) => (
        <section key={x.q}>
          <h2>{x.q}</h2>
          <p>{x.a}</p>
          {x.link && <p><Link href={x.link[0]}>{x.link[1]}</Link></p>}
        </section>
      ))}
    </article>
  );
}
