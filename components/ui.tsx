import Link from 'next/link';
import type { CSSProperties } from 'react';
import { Press } from '@/components/press';
import { headline, type Cond, type Deck } from '@/lib/decks';
import { costOf, iconOf, kindOf, type Kind } from '@/lib/info';

// 그림 크기는 css의 --s로 정한다. 휴대폰에서는 한꺼번에 작아진다.
const sized = (size: number) => ({ '--s': `${size}px` }) as CSSProperties;
export function Icon({ kind, name, size = 40 }: { kind: Kind; name: string; size?: number }) {
  const src = iconOf(kind, name);
  if (!src) return <span className="tag">{name}</span>;
  return (
    <span className="icon-box" data-tip={`${kind}:${name}`}>
      <img className={`icon ${kind}${kind === 'unit' ? ` cost${costOf(name)}` : ''}`} src={src} alt={name} loading="lazy" style={sized(size)} />
    </span>
  );
}
// 기물 한 줄. 사이트 어디서나 같은 크기로, 이름은 그림 안에 보여준다.
export const shortName = (n: string) => n.replace(/^(K\/DA|True Damage) /, '');
export function Units({ list }: { list: { name: string; star?: number; items?: string[] }[] }) {
  const stars = list.some((u) => u.star), items = list.some((u) => u.items?.length);
  return (
    <div className="row-units">{list.map(({ name, star, items: its }) => (
      <div key={name} className="row-unit">
        {stars && <span className={`cell-star star${star}`} aria-label={star ? `${star}성` : undefined}>{'★'.repeat(star ?? 0)}</span>}
        <span className="row-face"><Icon kind="unit" name={name} size={52} /><span className="row-name" aria-hidden="true">{shortName(name)}</span></span>
        {items && <div className="mini-items">{its?.map((x, i) => <Icon key={i} kind="item" name={x} size={18} />)}</div>}
      </div>
    ))}</div>
  );
}
export function Named({ name, size = 28 }: { name: string; size?: number }) {
  const kind = kindOf(name), src = kind && iconOf(kind, name);
  return <span className="named" data-tip={kind ? `${kind}:${name}` : undefined}>{src && <img className={`icon ${kind}`} src={src} alt="" loading="lazy" style={sized(size)} />}{name}</span>;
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

export function DeckCard({ deck, note }: { deck: Deck; note?: string }) {
  const route = headline(deck);
  const units = deck.final?.levels.find((l) => l.level === 8)?.units ?? deck.final?.levels[0]?.units;
  const s = deck.stat;
  return (
    <Press href={`/decks/${deck.id}`} className="card deck">
      <div className="deck-if">
        <span className="if-label">이러면</span>
        {route ? <CondLine conds={route.all_of} fallback={route.summary} /> : <p className="when-text">가는 조건은 아직 준비 중이에요</p>}
      </div>
      <div className="deck-then">
        <div className="deck-title"><Tier tier={s?.tier} /><Link className="cover" href={`/decks/${deck.id}`} scroll={false}><strong>{deck.name}</strong></Link><Badges list={deck.badges} /></div>
        <p className="sub">{[deck.play_style, s?.tier ? `평균 ${s.avg_place!.toFixed(2)}등 · ${s.games.toLocaleString()}판` : null, note ?? (deck.buzz ? `최근 공략 ${deck.buzz}곳` : null)].filter(Boolean).join(' · ')}</p>
        {units ? <Units list={units.map((name) => ({ name, ...deck.final?.kit?.[name] }))} /> : <p className="sub">배치 확인 중</p>}
      </div>
    </Press>
  );
}
