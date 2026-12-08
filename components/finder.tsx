'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ALIASES } from '@/src/aliases';
import { createParser, search, type Situation, type Terms } from '@/src/parse';
import { recommend } from '@/src/recommend.mjs';
import { Press } from './press';

type Pick = { name: string; icon: string; cost?: number };
type Route = { summary: string; all_of: { type: string; names: string[]; text: string }[]; time: string };
type Source = {
  video_id: string; channel: string; published_at: number; patch: string | null;
  detail: {
    go_routes: Route[]; core_items: { champion: string; items: string[] }[]; stop_conditions: { text: string }[];
    boards: { units: string[]; optional: string[] }[]; steps: { stage: string | null; action: string }[];
  };
};
export type FinderDeck = { id: string; meta: string | null; name: string; tier: string | null; avg: number | null; final: { core: string[] }; units: string[]; sources: Source[] };
type Hit = { deck: FinderDeck; route: Route; source: Source; fit: number; met: string[]; partly: string[]; missing: string[]; unknown: string[] };
type Props = { decks: FinderDeck[]; recipes: Record<string, string[]>; patch: string; terms: Terms; parts: Pick[]; made: Pick[]; champions: Pick[]; generic: Pick[]; initial: string };
type Recognition = {
  lang: string; interimResults: boolean; start(): void; abort(): void;
  onresult: (e: { results: { [i: number]: { [i: number]: { transcript: string } } } }) => void;
  onerror: (e: { error: string }) => void; onend: () => void;
};

const EMPTY: Situation = { items: [], units: [], stage: null, unknown: [] };
const KEEP = 'deckgak-finder';
const STAGES = [2, 3, 4, 5, 6].flatMap((a) => [1, 2, 3, 4, 5, 6, 7].map((b) => `${a}-${b}`));
const EXAMPLES = ['구인수, 카이사 2장', '대검, 조끼, 눈물', '니코 2장, 세라핀'];
const unitText = (u: Situation['units'][number]) => `${u.name}${u.count && u.count > 1 ? ` ${u.count}장` : ''}${u.star ? ` ${u.star}성` : ''}`;
const toText = (s: Situation) => [...s.items, ...s.units.map(unitText), ...(s.stage ? [s.stage] : [])].join(', ');
const sec = (t: string) => (/^\d+(:\d{1,2}){1,2}$/.test(t) ? t.split(':').reduce((a, n) => a * 60 + Number(n), 0) : 0);
// 부족한 조건(✕)이 있으면 점수가 높아도 몇 개 부족한지 알려준다.
const fitWord = (h: Hit) => (h.missing.length ? `조건 ${h.missing.length}개 부족` : h.fit >= 0.8 ? '딱 이 각' : h.fit >= 0.6 ? '노려볼 각' : '애매한 각');
const count = (a: string[], x: string) => a.filter((y) => y === x).length;

const TierMark = ({ t }: { t: string | null }) => <span className={`tier tier-${t ?? 'none'}`} role="img" aria-label={t ? `${t} 티어` : '티어 없음'}>{t ?? '–'}</span>;
const Check = ({ list, cls, mark, word }: { list: string[]; cls: string; mark: string; word: string }) => <>{list.map((x, i) => <li key={i} className={cls}><span className="mark" role="img" aria-label={word}>{mark}</span><span>{x}</span></li>)}</>;

export function Finder({ decks, recipes, patch, terms, parts, made, champions, generic, initial }: Props) {
  const parse = useMemo(() => createParser(terms), [terms]);
  const [s, setS] = useState<Situation>(() => ({ ...parse(initial), unknown: [] }));
  const [text, setText] = useState('');
  const [tab, setTab] = useState<'unit' | 'made'>('unit');
  const [cost, setCost] = useState(0);
  const [notice, setNotice] = useState('');
  const [voice, setVoice] = useState<'none' | 'ready' | 'on'>('none');
  const rec = useRef<Recognition | null>(null);
  const heard = useRef<(t: string) => void>(() => {});

  const icons = useMemo(() => new Map([...parts, ...made, ...champions, ...generic].map((p) => [p.name, p])), [parts, made, champions, generic]);
  const unitNames = useMemo(() => new Set([...champions, ...generic].map((c) => c.name)), [champions, generic]);
  const hits = useMemo(() => recommend(s, decks, { recipes, patch }) as unknown as Hit[], [s, decks, recipes, patch]);
  const picked = s.items.length + s.units.length > 0;
  const suggest = useMemo(() => {
    const q = text.trim();
    if (!q) return [];
    const names = [...search(q, Object.keys(ALIASES)).map((a) => ALIASES[a]), ...search(q, [...icons.keys()])];
    return [...new Set(names)].filter((n) => icons.has(n)).slice(0, 8);
  }, [text, icons]);

  // 새로고침, 뒤로 가기, 주소 복사를 해도 고른 상황이 남는다.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) {
      const t = toText(s), url = t ? `/?q=${encodeURIComponent(t)}` : '/';
      try { sessionStorage.setItem(KEEP, t); } catch { /* 저장이 막힌 브라우저 */ }
      if (location.pathname === '/' && location.pathname + location.search !== url) window.history.replaceState(null, '', url);
      return;
    }
    started.current = true;
    try {
      const kept = sessionStorage.getItem(KEEP);
      if (initial) sessionStorage.setItem(KEEP, initial);
      else if (kept) setS({ ...parse(kept), unknown: [] });
    } catch { /* 저장이 막힌 브라우저 */ }
  }, [s, initial, parse]);

  const merge = (n: Situation) => setS((o) => {
    const units = o.units.map((u) => ({ ...u }));
    for (const u of n.units) {
      const old = units.find((x) => x.name === u.name);
      if (!old) units.push({ ...u });
      else {
        if (u.star) old.star = u.star;
        if (u.count) old.count = u.count;
        else if (!u.star) old.count = Math.min(9, (old.count ?? 1) + 1);
      }
    }
    return { items: [...o.items, ...n.items].slice(0, 12), units: units.slice(0, 12), stage: n.stage ?? o.stage, unknown: [] };
  });
  const add = (name: string) => {
    setNotice('');
    merge(unitNames.has(name) ? { ...EMPTY, units: [{ name, count: null, star: null }] } : { ...EMPTY, items: [name] });
  };
  const addText = (t: string) => {
    const n = parse(t.slice(0, 200));
    if (n.items.length || n.units.length || n.stage) {
      merge(n);
      setText('');
      setNotice(n.unknown.length ? `못 알아들은 말: ${n.unknown.join(', ')}` : '');
    } else if (suggest[0] && t === text) { add(suggest[0]); setText(''); } else if (t.trim()) setNotice(`“${t.trim()}”에 맞는 이름이 없어요.`);
  };
  useEffect(() => { heard.current = addText; });
  const dropItem = (name: string) => setS((o) => { const i = o.items.indexOf(name); return { ...o, items: o.items.filter((_, j) => j !== i) }; });
  const dropUnit = (name: string) => setS((o) => ({ ...o, units: o.units.flatMap((u) => (u.name !== name ? [u] : (u.count ?? 1) > 1 ? [{ ...u, count: u.count! - 1 }] : [])) }));

  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    const R = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!R) return;
    const r = new R();
    r.lang = 'ko-KR';
    r.interimResults = false;
    r.onresult = (e) => heard.current(e.results[0][0].transcript);
    r.onerror = (e) => { if (e.error !== 'aborted') setNotice('음성을 알아듣지 못했어요. 마이크 권한을 확인해 주세요.'); };
    r.onend = () => setVoice('ready');
    rec.current = r;
    setVoice('ready');
    return () => r.abort();
  }, []);
  const talk = () => {
    if (voice === 'on') { rec.current?.abort(); return; }
    setNotice('');
    try { rec.current?.start(); setVoice('on'); } catch { setVoice('ready'); }
  };

  // 휴대폰에서는 결과가 고르는 칸 아래에 있어서, 결과가 안 보일 때 알려주는 버튼을 띄운다.
  const out = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    if (!out.current) return;
    const o = new IntersectionObserver(([e]) => setSeen(e.isIntersecting || e.boundingClientRect.top < 0), { rootMargin: '0px 0px -120px' });
    o.observe(out.current);
    return () => o.disconnect();
  }, []);

  const grid = (list: Pick[], kind: 'unit' | 'item') => (
    <div className="picks">{list.map((p) => {
      const u = s.units.find((x) => x.name === p.name), n = kind === 'item' ? count(s.items, p.name) : u ? (u.count ?? 1) : 0;
      return (
        <button type="button" key={p.name} className={`pick${n ? ' on' : ''}`} data-tip={`${kind}:${p.name}`} aria-label={`${p.name} 넣기${n ? `, 지금 ${n}` : ''}`} onClick={() => add(p.name)}>
          <img src={p.icon} alt="" loading="lazy" className={`icon ${kind}${p.cost ? ` cost${p.cost}` : ''}`} />{n > 0 && <span className="num">{n}</span>}
        </button>
      );
    })}</div>
  );
  const face = (name: string, kind: 'unit' | 'item', key: string | number) => {
    const p = icons.get(name), style = { '--s': kind === 'unit' ? '52px' : '28px' } as CSSProperties;
    if (!p) return <span key={key} className="tag">{name}</span>;
    return <span key={key} className="icon-box" data-tip={`${kind}:${name}`}><img src={p.icon} alt={name} loading="lazy" className={`icon ${kind}${p.cost ? ` cost${p.cost}` : ''}`} style={style} /></span>;
  };

  const line = (names: string[]) => <div className="row-units">{names.map((n) => <div key={n} className="row-unit"><span className="row-face">{face(n, 'unit', n)}<span className="row-name" aria-hidden="true">{n.replace(/^(K\/DA|True Damage) /, '')}</span></span></div>)}</div>;

  return (
    <div className="finder">
      <div className="finder-in card">
        <div className="finder-head"><h2>내 상황</h2>{(picked || s.stage) && <button type="button" className="link" onClick={() => { setS(EMPTY); setNotice(''); }}>모두 지우기</button>}</div>
        <form onSubmit={(e) => { e.preventDefault(); addText(text); }}>
          <input aria-label="아이템이나 챔피언 찾기" value={text} maxLength={200} onChange={(e) => { setText(e.target.value); setNotice(''); }} placeholder="구인수, 카이사 2장, ㅋㅇㅅ" autoComplete="off" />
          {voice !== 'none' && <button type="button" className="ghost" aria-pressed={voice === 'on'} onClick={talk}>{voice === 'on' ? '듣는 중…' : '말하기'}</button>}
        </form>
        {suggest.length > 0 && <div className="suggest" role="group" aria-label="찾은 이름">{suggest.map((n) => <button type="button" key={n} onClick={() => { add(n); setText(''); }}><img src={icons.get(n)!.icon} alt="" className="icon" width={24} height={24} />{n}</button>)}</div>}
        <p className="warn" role="status">{notice}</p>
        <div className="chips">
          {[...new Set(s.items)].map((n) => <button type="button" key={n} className="chip" aria-label={`${n} 빼기`} onClick={() => dropItem(n)}>{icons.has(n) && <img src={icons.get(n)!.icon} alt="" className="icon" />}{n}{count(s.items, n) > 1 && ` ${count(s.items, n)}개`} ✕</button>)}
          {s.units.map((u) => <button type="button" key={u.name} className="chip" aria-label={`${u.name} 빼기`} onClick={() => dropUnit(u.name)}>{icons.has(u.name) && <img src={icons.get(u.name)!.icon} alt="" className="icon" />}{unitText(u)} ✕</button>)}
          {!picked && <span className="sub">가진 템과 챔피언을 눌러보세요. 챔피언을 여러 번 누르면 2장, 3장이 돼요.</span>}
        </div>
        <h3>재료</h3>
        <div className="parts">{grid(parts, 'item')}</div>
        <div className="tabs">
          <div className="filter" role="group" aria-label="고를 종류">
            <button type="button" aria-pressed={tab === 'unit'} onClick={() => setTab('unit')}>챔피언</button>
            <button type="button" aria-pressed={tab === 'made'} onClick={() => setTab('made')}>완성템</button>
          </div>
          {tab === 'unit' && <div className="costs" role="group" aria-label="코스트">{[1, 2, 3, 4, 5, 7].map((c) => <button type="button" key={c} className={`cost-dot dot${c}`} aria-pressed={cost === c} aria-label={`${c}코스트만`} onClick={() => setCost(cost === c ? 0 : c)}>{c}</button>)}</div>}
        </div>
        <div className="pick-scroll">{tab === 'made' ? grid(made, 'item') : grid(champions.filter((c) => !cost || c.cost === cost), 'unit')}</div>
        <label className="stage">지금 스테이지 <select value={s.stage ?? ''} onChange={(e) => { const v = e.target.value; setS((o) => ({ ...o, stage: v || null })); }}><option value="">안 고름</option>{(s.stage && !STAGES.includes(s.stage) ? [s.stage, ...STAGES] : STAGES).map((x) => <option key={x}>{x}</option>)}</select></label>
      </div>

      <div className="finder-out" ref={out}>
        <div className="finder-head"><h2>{hits.length ? '갈 만한 덱' : '지금 성적 좋은 덱'}</h2><span className="sub" role="status">{picked ? (hits.length ? `${hits.length}개 찾음` : '맞는 덱 없음') : ''}</span></div>
        {picked && !hits.length && <p className="notice">딱 맞는 조건부 덱이 없어요. 템이나 챔피언을 더 넣거나, 성적 좋은 덱을 참고해 보세요.</p>}
        {!picked && <div className="examples"><span className="sub">이렇게 찾아보세요</span>{EXAMPLES.map((x) => <button type="button" className="chip" key={x} onClick={() => merge(parse(x))}>{x}</button>)}</div>}
        {hits.map((h, i) => {
          const major = s.stage ? `${s.stage[0]}-` : null, steps = h.source.detail.steps;
          const next = steps.find((x) => major && x.stage?.includes(major)) ?? steps[0];
          const core = h.source.detail.core_items[0], stops = h.deck.sources.flatMap((x) => x.detail.stop_conditions.map((c) => c.text));
          return (
            <Press key={h.deck.id} href={`/decks/${h.deck.id}`} className={`card hit${i ? '' : ' first'}`}>
              <div className="deck-title"><TierMark t={h.deck.tier} /><Link href={`/decks/${h.deck.id}`} scroll={false}><strong>{h.deck.name}</strong></Link><span className={`fit${h.fit >= 0.8 && !h.missing.length ? ' good' : ''}`}>{fitWord(h)}</span></div>
              {h.deck.units.length > 0 && line(h.deck.units)}
              {core && <div className="core"><span>{core.champion} 템</span>{core.items.slice(0, 4).map((n, k) => face(n, 'item', k))}</div>}
              <ul className="checks">
                <Check list={h.met} cls="ok" mark="✔" word="맞음" />
                <Check list={h.partly} cls="part" mark="△" word="일부 맞음" />
                <Check list={h.missing} cls="no" mark="✕" word="부족" />
                <Check list={h.unknown} cls="ask" mark="?" word="직접 확인" />
              </ul>
              {next && <p className="next"><b>다음 행동</b> {next.stage ? `${next.stage} ` : ''}{next.action}</p>}
              <details>
                <summary>근거와 포기 조건</summary>
                <p>{h.route.summary} <a className="at" href={`https://www.youtube.com/watch?v=${h.source.video_id}&t=${sec(h.route.time)}s`} target="_blank" rel="noopener">▶ {h.source.channel} {h.route.time}</a></p>
                {stops.length > 0 ? <ul className="checks"><Check list={stops} cls="no" mark="✕" word="포기" /></ul> : <p className="sub">포기 조건은 영상에서 말하지 않았어요.</p>}
              </details>
            </Press>
          );
        })}
        {!hits.length && decks.filter((d, i) => d.tier && (!d.meta || decks.findIndex((o) => o.meta === d.meta) === i)).slice(0, 4).map((d) => (
          <Press key={d.id} href={`/decks/${d.id}`} className="card hit">
            <div className="deck-title"><TierMark t={d.tier} /><Link href={`/decks/${d.id}`} scroll={false}><strong>{d.name}</strong></Link>{d.avg !== null && <span className="sub">평균 {d.avg.toFixed(2)}등</span>}</div>
            {line(d.units)}
          </Press>
        ))}
      </div>
      {picked && !seen && <button type="button" className="to-hits primary" onClick={() => out.current?.scrollIntoView({ block: 'start' })}>{hits.length ? `갈 만한 덱 ${hits.length}개 보기` : '성적 좋은 덱 보기'} ↓</button>}
    </div>
  );
}
