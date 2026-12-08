import Link from 'next/link';
import { headline, type Cond, type Deck } from '@/lib/decks';
import { costOf, iconOf, kindOf, type Kind } from '@/lib/info';

export function Icon({ kind, name, size = 40, label = false }: { kind: Kind; name: string; size?: number; label?: boolean }) {
  const src = iconOf(kind, name);
  if (!src) return <span className="tag">{name}</span>;
  return (
    <span className="icon-box" data-tip={`${kind}:${name}`}>
      <img className={`icon ${kind}${kind === 'unit' ? ` cost${costOf(name)}` : ''}`} src={src} alt={label ? '' : name} loading="lazy" style={{ width: size, height: size }} />
      {label && <span className="icon-name">{name}</span>}
    </span>
  );
}
export const Units = ({ names, size, label }: { names: string[]; size?: number; label?: boolean }) => (
  <div className="icons">{names.map((n) => <Icon key={n} kind="unit" name={n} size={size} label={label} />)}</div>
);
export function Named({ name, size = 28 }: { name: string; size?: number }) {
  const kind = kindOf(name), src = kind && iconOf(kind, name);
  return <span className="named" data-tip={kind ? `${kind}:${name}` : undefined}>{src && <img className={`icon ${kind}`} src={src} alt="" loading="lazy" style={{ width: size, height: size }} />}{name}</span>;
}
export function Tier({ tier }: { tier: string | null | undefined }) {
  return tier ? <span className={`tier tier-${tier}`} role="img" aria-label={`${tier} 티어`}>{tier}</span> : <span className="tier tier-none" role="img" title="티어 없음" aria-label="티어 없음">–</span>;
}
const HOT = ['새 덱', '새 조건', '숨은 꿀덱'];
export const Badges = ({ list }: { list: string[] }) => <>{list.map((b) => <span key={b} className={`badge${HOT.includes(b) ? ' hot' : ''}`}>{b}</span>)}</>;

// "이 템 + 이 기물"을 한 줄로 보여준다.
function CondLine({ conds, fallback }: { conds: Cond[]; fallback: string }) {
  const named = conds.filter((c) => c.names.length);
  if (!named.length) return <p className="when-text">{fallback}</p>;
  return (
    <div className="cond">
      {named.slice(0, 3).map((c, i) => (
        <span key={i} className="cond-part">{i > 0 && <span className="plus">+</span>}{c.names.slice(0, 3).map((n) => <Named key={n} name={n} />)}</span>
      ))}
    </div>
  );
}

export function DeckCard({ deck }: { deck: Deck }) {
  const route = headline(deck);
  const units = deck.final?.levels.find((l) => l.level === 8)?.units ?? deck.final?.levels[0]?.units;
  const s = deck.stat;
  return (
    <article className="card deck">
      <div className="deck-if">
        <span className="if-label">이러면</span>
        {route ? <CondLine conds={route.all_of} fallback={route.summary} /> : <p className="when-text">가는 조건이 영상에 없어요</p>}
      </div>
      <div className="deck-then">
        <div className="deck-title"><Tier tier={s?.tier} /><Link className="cover" href={`/decks/${deck.id}`}><strong>{deck.name}</strong></Link><Badges list={deck.badges} /></div>
        <p className="sub">{[deck.play_style, s?.tier ? `평균 ${s.avg_place!.toFixed(2)}등 · ${s.games.toLocaleString()}판` : null, `채널 ${deck.buzz}곳`].filter(Boolean).join(' · ')}</p>
        {units ? <Units names={units} size={34} /> : <p className="sub">배치 확인 중</p>}
      </div>
    </article>
  );
}
