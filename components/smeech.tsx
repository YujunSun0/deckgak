'use client';
import { useDeferredValue, useMemo, useState } from 'react';
import type { Champ, Traits } from '@/lib/tools';
import { counts4, countTraits, findSmeech, GOAL, SIZE, traitList } from '@/src/synergy.mjs';
import { ChampPicker, shortName } from './champ-picker';

type Hit = { add: string[]; drop: string[]; gold: number; traits: { name: string; count: number }[] };
type Props = { champs: Champ[]; traits: Traits; emblems: { name: string; icon: string; trait: string }[]; decks: { id: string; name: string; tier: string | null; units: string[] }[] };
type Line = { name: string; count: number; rank: string | null; next: number | null };

export function Smeech({ champs, traits, emblems, decks }: Props) {
  const [picked, setPicked] = useState<string[]>([]), [own, setOwn] = useState<string[]>([]), [locked, setLocked] = useState(false), [full, setFull] = useState(false);
  const by = useMemo(() => new Map(champs.map((c) => [c.name, c])), [champs]);
  const usable = useMemo(() => champs.filter((c) => c.name !== '스미치' && c.name !== '내셔 남작'), [champs]);
  const want = useMemo(() => ({ picked, own, locked }), [picked, own, locked]), now = useDeferredValue(want);
  const hits = useMemo(() => (now.picked.length || now.own.length ? (findSmeech(now.picked, champs, traits, { emblems: now.own, locked: now.locked }) as Hit[]) : []), [now, champs, traits]);

  const toggle = (n: string) => { const has = picked.includes(n); setFull(!has && picked.length >= SIZE); if (has) setPicked(picked.filter((x) => x !== n)); else if (picked.length < SIZE) setPicked([...picked, n]); };
  const apply = (h: Hit) => setPicked([...picked.filter((p) => !h.drop.includes(p)), ...h.add]);
  const counts = countTraits(picked.map((n) => ({ name: n, traits: by.get(n)?.traits ?? [], star: 2 }))) as Map<string, number>;
  for (const t of own) counts.set(t, (counts.get(t) ?? 0) + 1);
  const lines = (traitList(counts, traits) as Line[]).filter((t) => counts4(t.name, traits));
  const on = lines.filter((t) => t.rank).length, started = picked.length > 0 || own.length > 0, top = hits[0];
  const face = (n: string, cls = '') => <span key={n} className={`sm-face ${cls}`} data-tip={`unit:${n}`}><img src={by.get(n)?.icon} alt="" className={`icon unit cost${by.get(n)?.cost}`} /><span className="row-name">{shortName(n)}</span></span>;
  const tag = (t: { name: string; count: number; next?: number | null }, off = false) => <span key={t.name} className={`sm-trait${off ? ' off' : ''}`} data-tip={`trait:${t.name}`}>{traits[t.name]?.icon && <img src={traits[t.name].icon} alt="" width={16} height={16} />}{t.name} <b>{off ? `${t.count}/${t.next}` : t.count}</b></span>;

  return (
    <div className="finder">
      <div className="finder-in card">
        <div className="finder-head"><h2>가진 챔피언 <small>{picked.length}/{SIZE}</small></h2>{started && <button type="button" className="link" onClick={() => { setPicked([]); setOwn([]); setFull(false); }}>모두 지우기</button>}</div>
        <label className="stage">덱에서 시작 <select value="" onChange={(e) => { const d = decks.find((x) => x.id === e.target.value); if (d) { setPicked(d.units.filter((u) => usable.some((c) => c.name === u)).slice(0, SIZE)); setFull(false); } }}><option value="">덱 고르기</option>{decks.map((d) => <option key={d.id} value={d.id}>{d.tier ? `${d.tier} ` : ''}{d.name}</option>)}</select></label>
        {full && <p className="sub" role="status">9명까지 고를 수 있어요. 먼저 한 명을 빼주세요.</p>}
        <ChampPicker champs={usable} has={(n) => picked.includes(n)} pick={toggle} />
        <details className="emblems"><summary>가진 상징 넣기{own.length > 0 && ` (${own.length}개)`}</summary>
          <div className="picks">{emblems.map((e) => <button type="button" key={e.name} className={`pick${own.includes(e.trait) ? ' on' : ''}`} aria-pressed={own.includes(e.trait)} aria-label={e.name} data-tip={`item:${e.name}`} onClick={() => setOwn((l) => (l.includes(e.trait) ? l.filter((x) => x !== e.trait) : [...l, e.trait]))}><img src={e.icon} alt="" loading="lazy" className="icon item" /></button>)}</div>
        </details>
      </div>

      <div>
        <div className="card sm-now">
          <div className="sm-bar"><span style={{ width: `${Math.min(1, on / GOAL) * 100}%` }} /></div>
          <b role="status">{on >= GOAL ? '해금 조건 완성!' : `시너지 ${on}/${GOAL}`}</b>
          {picked.length > 0 && <div className="sm-faces">{picked.map((n) => <button type="button" key={n} className="sm-off" aria-label={`${n} 빼기`} onClick={() => toggle(n)}>{face(n)}</button>)}</div>}
          {lines.length > 0 && <div className="sm-traits">{lines.map((t) => tag(t, !t.rank))}</div>}
          {!started && <p className="sub">가진 챔피언을 고르거나 덱을 골라보세요.</p>}
        </div>
        {started && on < GOAL && (
          <>
            <div className="finder-head sm-title"><h2>{!top ? '찾은 조합이 없어요' : top.drop.length ? `${top.drop.length}명 빼고 ${top.add.length}명 넣으면 해금` : `${top.add.length}명 더 넣으면 해금`}</h2><label className="sm-check"><input type="checkbox" checked={locked} onChange={(e) => setLocked(e.target.checked)} /> 해금 챔피언도 쓰기</label></div>
            {!top && <p className="notice">지금 챔피언으로는 9자리 안에 시너지 9개를 켜는 조합을 못 찾았어요. 챔피언을 빼거나 상징을 넣어보세요.</p>}
            {hits.map((h) => (
              <div key={`${h.drop}|${h.add}`} className="card hit">
                <div className="sm-faces">{h.drop.map((n) => face(n, 'drop'))}{h.drop.length > 0 && <span aria-label="대신">→</span>}{h.add.map((n) => face(n, 'add'))}</div>
                <div className="sm-traits">{h.traits.map((t) => tag(t))}</div>
                <div className="sm-foot"><span className="sub">추가 {h.gold}골드</span><button type="button" onClick={() => apply(h)}>이대로 넣기</button></div>
              </div>
            ))}
          </>
        )}
        <p className="sub">가진 챔피언은 2성, 새로 넣는 챔피언은 1성으로 봐요. 고유 시너지와 콜라보는 세지 않아요. 더 좋은 조합이 있을 수도 있어요.</p>
      </div>
    </div>
  );
}
