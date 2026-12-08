'use client';
import { useRouter } from 'next/navigation';

// 카드 어디를 눌러도 이동한다. 안에 있는 링크와 버튼은 원래대로 동작한다. 키보드는 카드 안의 링크를 쓴다.
export const inner = (t: EventTarget) => t instanceof Element && !!t.closest('a, button, summary, input, select');
export function Press({ href, className, children }: { href: string; className: string; children: React.ReactNode }) {
  const router = useRouter();
  return (
    <article className={className} data-press onClick={(e) => {
      if (inner(e.target) || getSelection()?.toString()) return;
      if (e.ctrlKey || e.metaKey) window.open(href, '_blank', 'noopener'); else router.push(href, { scroll: false });
    }}>{children}</article>
  );
}
