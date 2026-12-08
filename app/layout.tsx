import type { Metadata } from 'next';
import { Black_Han_Sans } from 'next/font/google';
import Link from 'next/link';
import { Nav } from '@/components/nav';
import { Tips } from '@/components/tips';
import { recommendOn } from '@/lib/recommend';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './globals.css';

const display = Black_Han_Sans({ weight: '400', preload: false, variable: '--display' });

export const metadata: Metadata = {
  title: { default: '덱각', template: '%s | 덱각' },
  description: '이 템에 이 기물이면 무슨 덱? 최신 공략 영상과 전적으로 알려드려요.',
  robots: { index: false, follow: false },
  icons: 'data:,',
};

const MENU: [string, string][] = [['/decks', '티어표'], ['/best', '3신기'], ['/stats', '통계'], ['/ranking', '랭킹'], ['/tools', '도구'], ['/info', '도감'], ['/patch', '패치노트']];
export default function Layout({ children, modal }: { children: React.ReactNode; modal: React.ReactNode }) {
  return (
    <html lang="ko" className={display.variable}>
      <body>
        <a className="skip" href="#main">본문으로 건너뛰기</a>
        <header className="top">
          <div className="wrap">
            <Link href="/" className="logo">덱<span>각</span></Link>
            <Nav menu={[['/', recommendOn() ? '덱 찾기' : '홈'], ...MENU]} />
          </div>
        </header>
        <main id="main" className="wrap">{children}</main>
        <footer className="wrap">
          <p>덱 조건은 공략 영상을 AI가 정리한 내용이라 틀릴 수 있어요. 덱 상세 아래의 출처에서 확인해 주세요.</p>
          <p>덱각은 Riot Games의 보증을 받지 않으며, Riot Games 또는 Riot Games 자산의 제작이나 관리에 공식적으로 관여한 사람의 견해를 반영하지 않습니다. Riot Games와 모든 관련 자산은 Riot Games, Inc.의 상표 또는 등록상표입니다.</p>
        </footer>
        {modal}
        <Tips />
      </body>
    </html>
  );
}
