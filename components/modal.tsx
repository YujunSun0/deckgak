'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';

export function Modal({ children }: { children: React.ReactNode }) {
  const router = useRouter(), box = useRef<HTMLDivElement>(null), closing = useRef(false);
  const close = () => { if (!closing.current) { closing.current = true; router.back(); } };
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const behind = [...document.querySelectorAll<HTMLElement>('.top, #main, body > footer')];
    for (const el of behind) el.inert = true;
    document.documentElement.classList.add('locked');
    box.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('keydown', key);
      for (const el of behind) el.inert = false;
      document.documentElement.classList.remove('locked');
      before?.focus({ preventScroll: true });
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="modal-back" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="덱 상세" tabIndex={-1} ref={box}>
        <div className="modal-bar">
          <button type="button" className="link" onClick={() => location.reload()}>전체 화면으로</button>
          <button type="button" className="modal-close" aria-label="닫기" onClick={close}>✕</button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}
