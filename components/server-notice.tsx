'use client';
import { useEffect, useState } from 'react';

type Notice = { id: string; kind: string; text: string };
const KEY = 'deckgak-notice';
const read = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; } };
// 게임 서버 점검·장애 알림. 닫으면 같은 공지는 다시 뜨지 않는다.
export function ServerNotice() {
  const [list, setList] = useState<Notice[]>([]);
  useEffect(() => {
    let on = true;
    fetch('/status').then((r) => (r.ok ? r.json() : [])).then((l: Notice[]) => { const shut = read(); if (on) setList(l.filter((x) => !shut.includes(x.id))); }).catch(() => {});
    return () => { on = false; };
  }, []);
  const close = (id: string) => {
    setList(list.filter((x) => x.id !== id));
    try { localStorage.setItem(KEY, JSON.stringify([...read(), id].slice(-20))); } catch { /* 저장이 막힌 브라우저 */ }
  };
  if (!list.length) return null;
  return <div className="server-notice" role="status"><div className="wrap">{list.map((x) => <div key={x.id}><b>{x.kind}</b><p>{x.text}</p><button type="button" aria-label="알림 닫기" onClick={() => close(x.id)}>✕</button></div>)}</div></div>;
}
