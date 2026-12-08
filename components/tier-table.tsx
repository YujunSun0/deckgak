import Link from 'next/link';
import { TREND } from '@/components/deck-flow';
import { LATE, pct, type Deck } from '@/lib/decks';
import { costOf, iconOf } from '@/lib/info';

// 덱을 대표하는 챔피언
const faceOf = (d: Deck) => [d.carry, ...(d.final?.core ?? []), ...d.sources.flatMap((s) => [...s.detail.core_items.map((c) => c.champion), ...s.detail.boards.flatMap((b) => b.units)])]
  .find((n): n is string => !!n && !!iconOf('unit', n));

function Tile({ deck }: { deck: Deck }) {
  const face = faceOf(deck), s = deck.stat;
  return (
    <Link href={`/decks/${deck.id}`} scroll={false} className="tile">
      <span className={`hex dot${face ? costOf(face) : 0}`}>{face && <img src={iconOf('unit', face)} alt="" loading="lazy" />}</span>
      <span className="tile-name">{deck.name}</span>
      {(s?.tier || deck.late) && s?.avg_place && <small>{s.avg_place.toFixed(2)}등{s.pick !== undefined && ` · 픽 ${pct(s.pick)}`}</small>}
      {s?.trend?.dir && <span className={`badge flow-${s.trend.dir}`}>{TREND[s.trend.dir]}</span>}
      {deck.badges.some((b) => b === '새 덱' || b === '새 조건') && <span className="badge hot">새로 뜸</span>}
    </Link>
  );
}
export function TierTable({ decks }: { decks: Deck[] }) {
  const none = decks.filter((d) => !d.stat?.tier && !d.late), late = decks.filter((d) => d.late);
  return (
    <div className="tiers">
      {['S', 'A', 'B', 'C'].map((t) => {
        const list = decks.filter((d) => d.stat?.tier === t);
        return list.length ? (
          <div key={t} className={`tier-row row-${t}`}>
            <div className="tier-mark" role="img" aria-label={`${t} 티어`}>{t}</div>
            <div className="tiles">{list.map((d) => <Tile key={d.id} deck={d} />)}</div>
          </div>
        ) : null;
      })}
      {late.length > 0 && (
        <div className="tier-row row-late">
          <div className="tier-mark" title={LATE}>후반<br />완성</div>
          <div className="tiles">{late.map((d) => <Tile key={d.id} deck={d} />)}</div>
        </div>
      )}
      {none.length > 0 && <details className="tier-more"><summary>전적이 부족해 티어가 없는 덱 {none.length}개</summary><div className="tiles">{none.map((d) => <Tile key={d.id} deck={d} />)}</div></details>}
    </div>
  );
}
