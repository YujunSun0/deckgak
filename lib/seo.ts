// 검색엔진과 AI 검색이 읽는 정보. 2026-12-13 사용자 결정으로 수집을 연다.
// 다시 막을 때는 SITE_INDEX=0. Vercel 미리보기 배포와 로컬 개발은 늘 막는다.
import type { Metadata } from 'next';
import { currentPatch } from '@/src/patch.mjs';
import { mainLevel, planOf, type Deck } from './decks';
import { josa, routeText } from './text';

export const SITE_URL = (process.env.SITE_URL ?? 'https://deckgak.vercel.app').replace(/\/$/, '');
export const indexable = () =>
  process.env.SITE_INDEX !== '0' && process.env.VERCEL_ENV !== 'preview' && process.env.NODE_ENV === 'production';
export const SITE_NAME = '덱각';
export const YOUTUBE_URL = 'https://www.youtube.com/channel/UCus2rBBHsFAcC0pd-HwR3Cw';
// 사이트와 유튜브 채널이 같은 운영자임을 검색엔진에 알린다(홈에 넣음).
export const siteLd = () => ({ '@context': 'https://schema.org', '@graph': [
  { '@type': 'Organization', '@id': `${SITE_URL}/#org`, name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/apple-icon`, sameAs: [YOUTUBE_URL] },
  { '@type': 'WebSite', '@id': `${SITE_URL}/#site`, name: SITE_NAME, url: SITE_URL, inLanguage: 'ko', publisher: { '@id': `${SITE_URL}/#org` } },
] });
export const season = () => (currentPatch() ?? '').split('.')[0] || '19';

// 페이지 제목과 설명. 사람들은 "롤토체스"와 "롤체"를 반반 써서 둘 다 넣는다(docs/05-알리기.md).
export function pageMeta(path: string, title: string, description: string): Metadata {
  return { title, description, alternates: { canonical: path }, openGraph: { title, description, url: path } };
}

const list = (a: string[], n: number) => a.filter(Boolean).slice(0, n).join(', ');

// 덱 페이지 첫 문장과 설명: 어떤 덱이고 언제 가는지 한 문장으로.
export function deckLine(d: Deck) {
  const plan = planOf(d)?.text, route = d.sources.flatMap((s) => s.detail.go_routes.map((g) => g.summary))[0];
  const head = [d.carry && `${d.carry} 캐리`, plan].filter(Boolean).join(' ');
  return [`${josa(d.name, '은', '는')} ${head ? `${head} ` : ''}덱이에요.`, route ? routeText(route) : ''].filter(Boolean).join(' ');
}

// 공략 영상은 지금 패치, 등수·티어는 전적이 모인 패치라서 둘이 다를 수 있다. 다르면 나눠 적는다.
export function patchNote(d: Deck) {
  const guide = currentPatch() ?? '', stat = d.stat?.patch;
  return !stat || stat === guide ? `${guide} 패치 기준` : `공략은 ${guide} 패치, 등수는 ${stat} 패치 전적 기준`;
}

export function deckDescription(d: Deck) {
  const units = mainLevel(d)?.units ?? [], items = d.items.find((x) => x.champion === d.carry)?.items ?? d.items[0]?.items ?? [];
  const parts = [deckLine(d), units.length ? `배치: ${list(units, 9)}.` : '', items.length ? `핵심 아이템: ${list(items, 3)}.` : '',
    `롤토체스(롤체) 시즌${season()}, ${patchNote(d)}. 공략 영상 ${d.sources.length}개와 실제 게임 전적으로 정리했어요.`];
  return parts.filter(Boolean).join(' ').slice(0, 300);
}

// JSON-LD는 <script>에 넣으므로 <를 바꿔 스크립트가 끊기지 않게 한다(Next.js JSON-LD 안내).
export const jsonLd = (data: object) => ({ __html: JSON.stringify(data).replace(/</g, '\\u003c') });
