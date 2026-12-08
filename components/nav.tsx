'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function Nav({ menu }: { menu: [string, string][] }) {
  const now = usePathname();
  return <nav aria-label="메뉴">{menu.map(([href, label]) => <Link key={href} href={href} aria-current={(href === '/' ? now === '/' : now.startsWith(href)) ? 'page' : undefined}>{label}</Link>)}</nav>;
}
