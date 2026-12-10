'use client';
import { useState } from 'react';

type Pic = { name: string; icon?: string };
export type HexLevel = { level: number; cells: { row: number; col: number; name: string; icon?: string; cost: number; star: number | null; items: Pic[] }[]; traits: (Pic & { count: number | null; rank: string })[]; idol?: boolean };

export function HexBoard({ levels, start }: { levels: HexLevel[]; start: number }) {
  const [at, setAt] = useState(start);
  const now = levels.find((l) => l.level === at) ?? levels[0];
  return (
    <>
      <div className="filter" role="group" aria-label="레벨">{levels.map((l) => <button key={l.level} aria-pressed={l === now} onClick={() => setAt(l.level)}>{l.level}레벨</button>)}</div>
      <div className="place card">
        <ul className="place-traits">{now.traits.map((t) => <li key={t.name} data-tip={`trait:${t.name}`}><span className={`trait-hex ${t.rank}`}>{t.icon && <img src={t.icon} alt="" />}</span>{t.name}{t.count && <b>{t.count}</b>}</li>)}</ul>
        <div className="hexes">
          <p className="place-side">상대 쪽</p>
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="hex-row">{[0, 1, 2, 3, 4, 5, 6].map((col) => {
              const c = now.cells.find((x) => x.row === row && x.col === col);
              return (
                <div key={col} className="cell">
                  {c ? (
                    <div className={c.cost ? `dot${c.cost}` : 'piece'} data-tip={c.cost ? `unit:${c.name}` : 'trait:비치 팝'}>
                      <span className="cell-hex">{c.icon && <img src={c.icon} alt={c.name} />}</span>
                      {c.star && <span className={`cell-star star${c.star}`} aria-label={`${c.star}성`}>{'★'.repeat(c.star)}</span>}
                      <span className="cell-low"><span className="cell-name">{c.name}</span>{c.items.length > 0 && <span className="cell-items">{c.items.map((i) => <img key={i.name} src={i.icon} alt={i.name} data-tip={`item:${i.name}`} />)}</span>}</span>
                    </div>
                  ) : <span className="cell-hex" />}
                </div>
              );
            })}</div>
          ))}
        </div>
        {now.idol && <p className="sub place-idol">락 3명 이상이면 지옥의 우상이 소환돼요. 우상의 자리는 아직 확인 중이라 판에 넣지 않았어요.</p>}
      </div>
    </>
  );
}
