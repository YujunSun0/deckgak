'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TOOLS: [string, string][] = [['/tools/builder', '배치툴'], ['/tools/smeech', '스미치 해금'], ['/tools/unlock', '해금 조건'], ['/tools/odds', '리롤 확률']];
export function ToolTabs() {
  const now = usePathname();
  return <div className="filters"><nav className="filter" aria-label="도구">{TOOLS.map(([href, label]) => <Link key={href} href={href} aria-current={now.startsWith(href) ? 'page' : undefined}>{label}</Link>)}</nav></div>;
}
