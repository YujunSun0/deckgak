'use client';
import { useState } from 'react';
import type { Champ } from '@/lib/tools';
import { ALIASES } from '@/src/aliases';
import { search } from '@/src/parse';

export const shortName = (n: string) => n.replace(/^(K\/DA|True Damage) /, '');
// 챔피언 고르기: 이름(초성, 줄임말)과 시너지로 찾고 코스트로 거른다.
export function ChampPicker({ champs, has, pick, drag }: { champs: Champ[]; has: (name: string) => boolean; pick: (name: string) => void; drag?: boolean }) {
  const [q, setQ] = useState(''), [cost, setCost] = useState(0), text = q.trim();
  const full = text ? search(text, Object.keys(ALIASES)).map((a) => ALIASES[a]) : [];
  const list = champs.filter((c) => (!cost || c.cost === cost) && (!text || search(text, [c.name, ...c.traits]).length > 0 || full.includes(c.name)));
  return (
    <>
      <div className="tabs">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="챔피언, 시너지 찾기" aria-label="챔피언, 시너지 찾기" autoComplete="off" />
        <div className="costs" role="group" aria-label="코스트">{[1, 2, 3, 4, 5, 7].map((c) => <button type="button" key={c} className={`cost-dot dot${c}`} aria-pressed={cost === c} aria-label={`${c}코스트만`} onClick={() => setCost(cost === c ? 0 : c)}>{c}</button>)}</div>
      </div>
      <div className="pick-scroll tall"><div className="picks units">{list.map((c) => (
        <button type="button" key={c.name} className={`pick${has(c.name) ? ' on' : ''}`} data-tip={`unit:${c.name}`} aria-pressed={has(c.name)} aria-label={`${c.name}${c.locked ? ' (해금 필요)' : ''}`} onClick={() => pick(c.name)} draggable={drag} onDragStart={(e) => e.dataTransfer.setData('text/plain', `champ:${c.name}`)}>
          <img src={c.icon} alt="" loading="lazy" draggable={false} className={`icon unit cost${c.cost}`} /><span className="row-name">{shortName(c.name)}</span>
          {c.locked && <span className="lock" aria-hidden="true"><svg viewBox="0 0 24 24" width="11" height="11"><path d="M7 10V7a5 5 0 0 1 10 0v3h1a1 1 0 0 1 1 1v9H5v-9a1 1 0 0 1 1-1zm2 0h6V7a3 3 0 0 0-6 0z" fill="currentColor" /></svg></span>}
        </button>
      ))}</div>{!list.length && <p className="sub">맞는 챔피언이 없어요.</p>}</div>
    </>
  );
}
