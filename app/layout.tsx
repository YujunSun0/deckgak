import type { Metadata } from 'next';
import { Analytics } from '@vercel/analytics/next';
import { Black_Han_Sans } from 'next/font/google';
import Link from 'next/link';
import { Nav, type Menu } from '@/components/nav';
import { ServerNotice } from '@/components/server-notice';
import { Tips } from '@/components/tips';
import { notes } from '@/data/notes.mjs';
import { recommendOn } from '@/lib/recommend';
import { indexable, season, SITE_NAME, SITE_URL, YOUTUBE_URL } from '@/lib/seo';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './globals.css';

const display = Black_Han_Sans({ weight: '400', preload: false, variable: '--display' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `덱각 - 롤토체스 시즌${season()} 덱 추천, 티어표, 3신기`, template: '%s | 덱각' },
  description: `이 템에 이 기물이면 무슨 덱? 롤토체스(롤체, TFT) 시즌${season()} 덱 티어표, 덱 추천, 배치, 3신기를 최신 공략 영상과 실제 게임 전적으로 알려드려요.`,
  applicationName: SITE_NAME,
  robots: indexable() ? { index: true, follow: true } : { index: false, follow: false },
  // 구글 서치 콘솔과 네이버 서치어드바이저 소유 확인(공개 값). 지우면 확인이 풀린다.
  verification: {
    google: 'TSxS6nBikoCdbfowo9SLNfZGPHywz8PiwUrwZtvHO-E',
    other: { 'naver-site-verification': 'bd818d9f24ff4dc2e2589f3e02e015f99c17c2a6' },
  },
  openGraph: { siteName: SITE_NAME, locale: 'ko_KR', type: 'website' },
  twitter: { card: 'summary_large_image' },
};

const costs = (path: string) => [1, 2, 3, 4, 5, 7].map((c): [string, string] => [`${path}?cost=${c}`, `${c}코스트`]);
const menu = (): Menu[] => [
  { href: '/', label: recommendOn() ? '덱 찾기' : '홈', sub: [] },
  { href: '/decks', label: '티어표', sub: [['/decks', '전체 덱'], ['/decks?style=reroll', '리롤 덱'], ['/decks?style=8', '8레벨 덱'], ['/decks?style=9', '9레벨 이상 덱'], ['/decks?flow=up', '뜨는 덱'], ['/decks?view=tile', '간단히 보기'], ['/decks?view=list', '최신 조건순']] },
  { href: '/best', label: '3신기', sub: [['/best', '전체 챔피언'], ...costs('/best')] },
  { href: '/stats', label: '통계', sub: [['/stats', '챔피언'], ['/stats?kind=item', '아이템'], ['/stats?kind=trait', '시너지'], ['/stats?kind=deck', '덱'], ['/stats?kind=wins', '최근 1등 덱']] },
  { href: '/ranking', label: '랭킹', sub: [['/ranking', '전체'], ['/ranking?tier=CHALLENGER', '챌린저'], ['/ranking?tier=GRANDMASTER', '그랜드마스터'], ['/ranking?tier=MASTER', '마스터'], ['/ranking?tier=DIAMOND', '다이아']] },
  { href: '/tools', label: '도구', sub: [['/tools/builder', '배치툴'], ['/tools/smeech', '스미치 해금 도우미'], ['/tools/unlock', '해금 조건'], ['/tools/odds', '리롤 확률']] },
  { href: '/info', label: '도감', sub: [['/info', '챔피언'], ['/info?kind=item', '아이템'], ['/info?kind=trait', '시너지'], ['/info?kind=augment', '증강']] },
  { href: '/patch', label: '패치노트', sub: notes.map((n, k): [string, string] => [k ? `/patch?v=${n.patch}` : '/patch', `${n.patch} 패치`]) },
];
export default function Layout({ children, modal }: { children: React.ReactNode; modal: React.ReactNode }) {
  return (
    <html lang="ko" className={display.variable}>
      <body>
        <a className="skip" href="#main">본문으로 건너뛰기</a>
        <header className="top">
          <div className="wrap">
            <Link href="/" className="logo">덱<span>각</span></Link>
            <Nav menu={menu()} />
          </div>
        </header>
        <ServerNotice />
        <main id="main" className="wrap">{children}</main>
        <footer className="wrap">
          <p>덱 조건은 공략 영상을 AI가 정리한 내용이라 틀릴 수 있어요. 덱 상세 아래의 출처에서 확인해 주세요.</p>
          <p>덱각은 Riot Games의 보증을 받지 않으며, Riot Games 또는 Riot Games 자산의 제작이나 관리에 공식적으로 관여한 사람의 견해를 반영하지 않습니다. Riot Games와 모든 관련 자산은 Riot Games, Inc.의 상표 또는 등록상표입니다.</p>
          <p>영상 정보는 YouTube API 서비스를 이용해요 · <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">YouTube 약관</a> · <a href={YOUTUBE_URL} target="_blank" rel="noopener">덱각 유튜브</a> · <Link href="/faq">자주 묻는 질문</Link> · <Link href="/privacy">개인정보처리방침</Link></p>
        </footer>
        {modal}
        <Tips />
        <Analytics />
      </body>
    </html>
  );
}
