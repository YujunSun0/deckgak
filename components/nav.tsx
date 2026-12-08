'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef, useState } from 'react';

export type Menu = { href: string; label: string; sub: [string, string][] };
// 마우스를 올리면 하위 메뉴가 펼쳐진다. 키보드는 아래 화살표. 터치에서는 누르면 바로 이동한다.
export function Nav({ menu }: { menu: Menu[] }) {
  const now = usePathname(), [open, setOpen] = useState(''), timer = useRef(0);
  const set = (href: string, ms: number) => { clearTimeout(timer.current); timer.current = window.setTimeout(() => setOpen(href), ms); };
  const shut = () => { clearTimeout(timer.current); setOpen(''); };
  const key = (e: React.KeyboardEvent<HTMLDivElement>, href: string) => {
    const box = e.currentTarget, links = [...box.querySelectorAll<HTMLElement>('.nav-sub a')], i = links.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape' && open) { (box.firstElementChild as HTMLElement).focus(); shut(); }
    else if (e.key === 'ArrowDown' || (e.key === 'ArrowUp' && i >= 0)) {
      e.preventDefault();
      if (e.key === 'ArrowUp') ((links[i - 1] ?? box.firstElementChild) as HTMLElement).focus();
      else if (links.length) links[Math.min(i + 1, links.length - 1)].focus();
      else if (menu.find((m) => m.href === href)?.sub.length) { clearTimeout(timer.current); setOpen(href); requestAnimationFrame(() => requestAnimationFrame(() => box.querySelector<HTMLElement>('.nav-sub a')?.focus())); }
    }
  };
  return (
    <nav aria-label="메뉴">{menu.map(({ href, label, sub }) => (
      <div key={href} className="nav-item" onPointerEnter={(e) => { if (e.pointerType === 'mouse') set(href, open ? 0 : 80); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') set('', 150); }}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) { clearTimeout(timer.current); if (open === href) setOpen(''); } }} onKeyDown={(e) => key(e, href)}>
        <Link href={href} onClick={shut} aria-expanded={sub.length ? open === href : undefined} aria-current={(href === '/' ? now === '/' : now.startsWith(href)) ? 'page' : undefined}>{label}</Link>
        {sub.length > 0 && open === href && <div className="nav-sub"><ul>{sub.map(([to, name]) => <li key={to}><Link href={to} onClick={shut} aria-current={to === location.pathname + location.search + location.hash ? 'page' : undefined}>{name}</Link></li>)}</ul></div>}
      </div>
    ))}</nav>
  );
}
