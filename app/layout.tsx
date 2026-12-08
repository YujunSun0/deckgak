import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: { default: '덱각', template: '%s | 덱각' },
  description: '이 템에 이 기물이면 무슨 덱? 최신 공략 영상과 전적으로 알려드려요.',
  robots: { index: false, follow: false },
  icons: 'data:,',
};

const MENU = [['/decks', '덱'], ['/stats', '통계'], ['/ranking', '랭킹'], ['/info', '기본 정보']];
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <a className="skip" href="#main">본문으로 건너뛰기</a>
        <header className="top">
          <div className="wrap">
            <Link href="/" className="logo">덱<span>각</span></Link>
            <nav aria-label="메뉴">{MENU.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}</nav>
          </div>
        </header>
        <main id="main" className="wrap">{children}</main>
        <footer className="wrap">
          <p>덱 조건은 공략 영상을 AI가 정리한 내용이라 틀릴 수 있어요. 출처 영상에서 확인해 주세요.</p>
          <p>덱각은 Riot Games의 보증을 받지 않으며, Riot Games 또는 Riot Games 자산의 제작이나 관리에 공식적으로 관여한 사람의 견해를 반영하지 않습니다. Riot Games와 모든 관련 자산은 Riot Games, Inc.의 상표 또는 등록상표입니다.</p>
        </footer>
      </body>
    </html>
  );
}
