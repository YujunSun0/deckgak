'use client';
import Link from 'next/link';
import { useId, useRef, useState } from 'react';
import type { PanelData } from '@/lib/panel';
import { ALIASES } from '@/src/aliases';
import { search } from '@/src/parse';
import { HexBoard } from './hex-board';
import { Carousel } from './carousel';
import { inner } from './press';
import { PanelSkeleton } from './skeleton';

const cache = new Map<string, Promise<PanelData>>();
function load(id: string) {
  let p = cache.get(id);
  if (!p) {
    p = fetch(`/panel/${id}`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<PanelData>; });
    p.catch(() => cache.delete(id));
    cache.set(id, p);
  }
  return p;
}
const pct = (v: number | null) => (v === null ? '-' : `${(v * 100).toFixed(1)}%`);

// 티어표 한 줄. 누르면 배치표와 조건이 펼쳐진다.
export function Fold({ id, name, className, children }: { id: string; name: string; className: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false), [data, setData] = useState<PanelData | null>(null), [bad, setBad] = useState(false);
  const panel = useId(), root = useRef<HTMLElement>(null);
  const fetchData = () => { setBad(false); load(id).then(setData, () => setBad(true)); };
  const toggle = () => { if (!open && !data) fetchData(); setOpen(!open); };
  const shut = () => {
    setOpen(false);
    // 긴 내용을 접었을 때 보던 덱이 화면 밖으로 사라지지 않게 한다.
    if (root.current && root.current.getBoundingClientRect().top < 70) root.current.scrollIntoView({ block: 'start' });
  };
  return (
    <article className={`${className}${open ? ' open' : ''}`} ref={root}>
      <div className="row-head" data-press onPointerDown={() => { load(id).catch(() => {}); }} onClick={(e) => { if (!inner(e.target) && !getSelection()?.toString()) toggle(); }}>
        {children}
        <button type="button" className="chevron" aria-expanded={open} aria-controls={panel} aria-label={`${name} 자세히`} onClick={toggle}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
      </div>
      <div className="fold-body" id={panel} inert={!open}><div>
        {bad ? <p className="notice">불러오지 못했어요. <button type="button" className="link" onClick={fetchData}>다시 시도</button></p>
          : data ? <Panel id={id} data={data} shut={shut} />
            : <div className="fold-in" role="status" aria-label="불러오는 중">{open && <PanelSkeleton />}</div>}
      </div></div>
    </article>
  );
}

function Panel({ id, data: d, shut }: { id: string; data: PanelData; shut: () => void }) {
  return (
    <div className="fold-in">
      {d.stat && <p className="fold-stat">4등 이내 <b>{pct(d.stat.top4)}</b> 1등 <b>{pct(d.stat.win)}</b> 표본 <b>{d.stat.games.toLocaleString()}판</b></p>}
      {d.levels.length > 0 && <HexBoard levels={d.levels} start={d.start} />}
      {d.carousel.length > 0 && <Carousel list={d.carousel} />}
      {d.levels.length > 0 && <p className="sub">{d.levels.some((l) => l.from) ? '자리는 공략 영상의 배치 그림에서 읽었어요. 영상에 없는 레벨은 기본 위치예요.' : '자리는 사거리와 역할에 맞춘 기본 위치예요.'}{d.tips.length > 0 && ' 아래 영상 팁도 반영했어요.'}</p>}
      {d.levels.length > 0 && <PlaceTips tips={d.tips} />}
      {d.video ? (
        <div className="two">
          <section className="go"><h3>이러면 간다</h3>{d.go.length ? <ul className="plain">{d.go.map((r, i) => <li key={i}>{r.text}{r.names.length > 0 && <div className="conds">{r.names.map((n) => <span key={n.name} className="named" data-tip={n.kind ? `${n.kind}:${n.name}` : undefined}>{n.icon && <img src={n.icon} alt="" className="icon" width={24} height={24} />}{n.name}</span>)}</div>}</li>)}</ul> : <p className="sub">아직 정보가 없어요.</p>}</section>
          <section className="stop"><h3>이러면 포기</h3>{d.stop.length ? <ul className="plain">{d.stop.map((t, i) => <li key={i}>{t}</li>)}</ul> : <p className="sub">아직 정보가 없어요.</p>}</section>
        </div>
      ) : <p className="sub">가는 조건은 아직 준비 중이에요.</p>}
      <div className="fold-foot">
        <Link className="button primary" href={`/decks/${id}`} scroll={false}>전체 공략 보기{d.more > 0 && ` (조건 ${d.more}개 더)`}</Link>
        <button type="button" onClick={shut}>접기</button>
      </div>
    </div>
  );
}

// 덱 이름, 챔피언, 시너지로 티어표를 거른다. 초성과 줄임말도 된다.
type Row = { id: string; words: string[]; node: React.ReactNode };
export function DeckSearch({ rows, late, lateText, rest }: { rows: Row[]; late: Row[]; lateText: string; rest: Row[] }) {
  const [q, setQ] = useState('');
  const text = q.trim();
  const full = text ? [...new Set(search(text, Object.keys(ALIASES)).map((a) => ALIASES[a]))] : [];
  const hit = (x: { words: string[] }) => !text || search(text, x.words).length > 0 || x.words.some((w) => full.includes(w));
  const main = rows.filter(hit), end = late.filter(hit), low = rest.filter(hit), total = main.length + end.length + low.length;
  return (
    <>
      <div className="deck-search">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="덱, 챔피언, 시너지 찾기 (ㅈㄹ, 베인, 재즈)" aria-label="덱 찾기" autoComplete="off" />
        <span className="sub" role="status">{text && `${total}개`}</span>
      </div>
      <div className="tiers">
        {main.map((x) => <div key={x.id}>{x.node}</div>)}
        {text && !total && <p className="notice">“{text}”에 맞는 덱이 없어요. <button type="button" className="link" onClick={() => setQ('')}>지우기</button></p>}
        {end.length > 0 && <section className="late"><h2>후반 완성 덱</h2><p className="sub">{lateText}</p><div className="tiers">{end.map((x) => <div key={x.id}>{x.node}</div>)}</div></section>}
        {low.length > 0 && <details className="tier-more" open={!!text || undefined}><summary>전적이 부족해 티어가 없는 덱 {low.length}개</summary><div className="tiers pad">{low.map((x) => <div key={x.id}>{x.node}</div>)}</div></details>}
      </div>
    </>
  );
}

// 영상에서 나온 자리 말. 규칙 배치에도 반영돼 있다(src/place-tips.mjs).
export function PlaceTips({ tips }: { tips: string[] }) {
  if (!tips.length) return null;
  return <div className="place-tips"><h3>영상 배치 팁</h3><ul className="plain">{tips.map((t) => <li key={t}>{t}</li>)}</ul></div>;
}
