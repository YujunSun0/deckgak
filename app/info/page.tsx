import { Filter, one, type Query } from '@/components/filter';
import { Icon } from '@/components/ui';
import { Fragment } from 'react';
import { details } from '@/lib/details';
import { info } from '@/lib/info';
import { search } from '@/src/parse';
import { pageMeta, season } from '@/lib/seo';
import { chipOn, groupLabel, GROUPS, STATS, statList, statValue, type Stat } from '@/lib/item-groups';
import { ITEMS, made } from '@/lib/item-list';

const ABOUT: Record<string, string> = { unit: '챔피언 스킬과 코스트', item: '아이템 조합법과 효과', trait: '시너지 효과와 단계', augment: '증강 효과' };
export async function generateMetadata({ searchParams }: { searchParams: Promise<Query> }) {
  const k = one((await searchParams).kind), kind = k in ABOUT ? k : 'unit';
  return pageMeta(kind === 'unit' ? '/info' : `/info?kind=${kind}`, `롤토체스 시즌${season()} ${ABOUT[kind].split(/[과와]/)[0]} 도감`,
    `롤토체스(롤체) 시즌${season()} ${ABOUT[kind]}을 한곳에서 찾아보세요.`);
}
const KINDS: Record<string, string> = { unit: '챔피언', item: '아이템', trait: '시너지', augment: '증강' };
const ORDER = GROUPS.map(([g]) => g);
const SORTS: [string, string][] = [['', '기본'], ['name', '이름순']];
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const q = await searchParams, kind = KINDS[one(q.kind)] ? one(q.kind) : 'unit', text = one(q.q).slice(0, 40);
  const pick = <T extends { name: string }>(a: T[]) => (text ? search(text, a.map((x) => x.name)).map((n) => a.find((x) => x.name === n)!) : a);
  const champs = pick(info.champions), traits = pick(info.traits), augs = pick(info.augments);
  // 아이템: 분류(g) → 능력치(stat, 그 값이 큰 순) → 이름순(sort=name)
  const group = GROUPS.find(([g]) => g === one(q.g))?.[0] ?? '', stat = STATS.find(([k]) => k === one(q.stat))?.[0] ?? '', byName = one(q.sort) === 'name';
  const items = pick(ITEMS).filter((x) => (!group || x.group === group) && (!stat || statValue(stat, x.stats) > 0))
    .sort((a, b) => (byName ? a.name.localeCompare(b.name, 'ko') : stat ? statValue(stat, b.stats) - statValue(stat, a.stats) : ORDER.indexOf(a.group) - ORDER.indexOf(b.group)));
  const sections = !group && !stat && !byName ? GROUPS.map(([g, label]) => [label, items.filter((x) => x.group === g)] as const).filter(([, l]) => l.length) : [['', items] as const];
  const count = { unit: champs, item: items, trait: traits, augment: augs }[kind]!.length;
  return (
    <>
      <h1>도감</h1>
      <div className="filters">
        <Filter path="/info" q={q} name="kind" label="종류" options={Object.entries(KINDS).map(([k, v]) => [k === 'unit' ? '' : k, v])} />
        <form className="find" action="/info">
          {kind !== 'unit' && <input type="hidden" name="kind" value={kind} />}
          {kind === 'item' && (['g', 'stat', 'sort'] as const).map((n) => one(q[n]) && <input key={n} type="hidden" name={n} value={one(q[n])} />)}
          <input name="q" key={kind + text} defaultValue={text} aria-label="이름 찾기" placeholder="이름 찾기 (초성 가능)" /><button>찾기</button>
        </form>
      </div>
      {kind === 'item' && <div className="filters">
        <Filter path="/info" q={q} name="g" label="아이템 분류" options={[['', '전체'], ...GROUPS]} />
        <Filter path="/info" q={q} name="stat" label="능력치" options={[['', '능력치 전체'], ...STATS]} />
        <Filter path="/info" q={q} name="sort" label="정렬" options={stat ? [['', '능력치 높은 순'], ['name', '이름순']] : SORTS} />
      </div>}
      {kind === 'item' && stat && <p className="sub">고른 능력치를 주는 아이템만, 많이 주는 순서로 보여요.{stat === 'tank' ? ' 탱커는 체력 10을 방어력·마법 저항력 1로 쳐서 더했어요.' : ''}</p>}
      {!count && <p className="notice">“{text}”와 맞는 이름이 없어요.</p>}
      {kind === 'unit' && [1, 2, 3, 4, 5, 7].map((c) => {
        const l = champs.filter((x) => x.cost === c);
        return l.length ? <section key={c}><h2>{c}코스트</h2><div className="grid small">{l.map((x) => <div className="card holder" key={x.name}><Icon kind="unit" name={x.name} size={44} /><div><strong>{x.name}</strong>{(details.champions[x.name] ?? []).map((k, i) => <div key={i}><p className="sub">{k.traits.join(' · ')}</p><p className="skill">{k.skill}</p>{k.unlock && <p className="unlock"><b>해금</b> {k.unlock}</p>}</div>)}</div></div>)}</div></section> : null;
      })}
      {kind === 'trait' && <div className="grid">{traits.map((x) => { const d = details.traits[x.name]; return <div className="card holder" key={x.name}><Icon kind="trait" name={x.name} size={44} /><div><strong>{x.name}</strong><p className="sub lines-text">{d?.text}</p>{d?.steps.filter((t) => t[1]).map((t) => <p className="step" key={t[0]}><b>{t[0]}</b> {t[1]}</p>)}<div className="icons">{info.champions.filter((c) => details.champions[c.name]?.some((k) => k.traits.includes(x.name))).map((c) => <Icon key={c.name} kind="unit" name={c.name} size={32} />)}</div></div></div>; })}</div>}
      {kind === 'item' && sections.map(([label, list]) => <section key={label || 'all'}>{label && <h2>{label} <small>{list.length}개</small></h2>}<div className="grid small">{list.map((x) => <ItemCard key={x.name} x={x} stat={stat} tag={!label} />)}</div></section>)}
      {kind === 'augment' && <div className="grid small">{augs.map((x) => <div className="card holder" key={x.name}><Icon kind="augment" name={x.name} size={44} /><div><strong>{x.name}</strong><p className="sub">{x.text}</p></div></div>)}</div>}
    </>
  );
}

// 롤체지지 가이드처럼: 위에는 그림·이름·조합, 가운데 능력치 칩, 아래에 흐린 설명.
function ItemCard({ x, stat, tag }: { x: (typeof ITEMS)[number]; stat: Stat | ''; tag: boolean }) {
  const d = details.items[x.name], chips = statList(d?.stat), parts = made[x.name];
  return (
    <div className="card item-card">
      {tag && <span className="item-tag">{groupLabel(x.group)}</span>}
      <div className="item-top">
        <Icon kind="item" name={x.name} size={40} />
        <div><strong>{x.name}</strong>
          {parts && <span className="recipe" aria-label={`조합: ${parts.join(' + ')}`}>{parts.map((n, i) => <Fragment key={i}>{i > 0 && '+'}<Icon kind="item" name={n} size={20} /></Fragment>)}</span>}
        </div>
      </div>
      {!!chips.length && <ul className="stat-chips">{chips.map((c) => <li key={c} className={chipOn(stat, c) ? 'on' : undefined}>{c}</li>)}</ul>}
      {d?.text && <p className="item-text lines-text">{d.text}</p>}
    </div>
  );
}
