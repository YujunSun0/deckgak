import { SPREAD, TREND } from '@/components/deck-flow';
import { DeckSearch, Fold } from '@/components/fold';
import { Icon, Tier, Units } from '@/components/ui';
import { goldOf, LATE, mainLevel, pct, planOf, type Deck } from '@/lib/decks';
import { synergies } from '@/lib/details';
import { iconOf } from '@/lib/info';

// 티어표 한 줄: 시너지, 기물별 별과 아이템을 상세에 들어가지 않고 본다.
export function DeckRow({ deck: d }: { deck: Deck }) {
  const s = d.stat, level = mainLevel(d), kit = d.final?.kit ?? {}, plan = planOf(d), gold = goldOf(d);
  return (
    <Fold id={d.id} name={d.name} className={`card row row-${d.late ? 'late' : s?.tier ?? 'none'}`}>
      <div className="row-info">
        <div className="deck-title">{!d.late && <Tier tier={s?.tier} />}<strong>{d.name}</strong></div>
        <p className="sub">{s?.avg_place ? `평균 ${s.avg_place.toFixed(2)}등` : '전적 부족'}{s?.pick !== undefined && ` · 픽 ${pct(s.pick)}`}</p>
        <div className="row-tags">
          {plan && <span className={`badge plan-${plan.kind}`}>{plan.text}</span>}
          {gold !== null && <span className="badge gold-cost" title="대표 배치의 기물 값을 모두 더한 값">{gold}골드</span>}
          {s?.trend?.dir && <span className={`badge flow-${s.trend.dir}`} title="최근 이틀 픽률을 그 전과 비교">{TREND[s.trend.dir]}</span>}
          {s?.spread && <span className="badge" title={SPREAD[s.spread].long}>{SPREAD[s.spread].text}</span>}
          {d.badges.some((b) => b === '새 덱' || b === '새 조건') && <span className="badge hot">새로 뜸</span>}
        </div>
      </div>
      {level ? (
        <div className="row-main">
          <div className="row-traits">
            {synergies(level.units).map((t) => <span key={t.name} className="row-trait" data-tip={`trait:${t.name}`}><span className={`trait-hex ${t.rank}`}>{iconOf('trait', t.name) && <img src={iconOf('trait', t.name)} alt={t.name} />}</span>{t.count}</span>)}
            {d.emblems.map((e) => <span key={e.name} className="row-emblem" title={`${pct(e.share)}가 썼어요`}><Icon kind="item" name={e.name} size={20} /><span className="wide">{e.name}</span> {Math.round(e.share * 100)}%</span>)}
          </div>
          <Units list={level.units.map((name) => ({ name, ...kit[name] }))} />
        </div>
      ) : <p className="sub">배치 확인 중 (전적 부족)</p>}
    </Fold>
  );
}

export function DeckRows({ decks }: { decks: Deck[] }) {
  const list = (want: (d: Deck) => boolean) => decks.filter(want).map((d) => {
    const units = mainLevel(d)?.units ?? [];
    return { id: d.id, words: [...new Set([d.name, ...d.names, ...units, ...synergies(units).map((t) => t.name)])], node: <DeckRow deck={d} /> };
  });
  return <DeckSearch rows={list((d) => !!d.stat?.tier)} late={list((d) => d.late)} lateText={LATE} rest={list((d) => !d.stat?.tier && !d.late)} />;
}
