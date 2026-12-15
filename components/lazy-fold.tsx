'use client';
import { useState } from 'react';

// 접어 둔 내용은 처음 펼칠 때 그린다. 영상이 많은 덱은 접힌 목록만 요소가 1천 개를 넘어
// 휴대폰에서 첫 화면이 늦게 그려졌다(Lighthouse LCP). 한 번 펼친 뒤에는 접어도 남겨 둔다.
export function LazyFold({ className, summary, open = false, children }: { className: string; summary: React.ReactNode; open?: boolean; children: React.ReactNode }) {
  const [seen, setSeen] = useState(open);
  return (
    <details className={className} open={open} onToggle={(e) => { if (e.currentTarget.open) setSeen(true); }}>
      <summary>{summary}</summary>
      {seen && children}
    </details>
  );
}
