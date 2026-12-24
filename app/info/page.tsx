import { Filter, one, type Query } from '@/components/filter';
import { Icon } from '@/components/ui';
import { Fragment } from 'react';
import { details } from '@/lib/details';
import { info } from '@/lib/info';
import { search } from '@/src/parse';
import { pageMeta, season } from '@/lib/seo';
import { josa } from '@/lib/text';
import { chipOn, groupLabel, GROUPS, STATS, statList, statValue, type Group, type Stat } from '@/lib/item-groups';
import { Crumbs } from '@/components/crumbs';
import Link from 'next/link';
import { entityPath } from '@/lib/entity';
import { ITEMS, made } from '@/lib/item-list';

const ABOUT: Record<string, string> = { unit: '챔피언 스킬과 코스트', item: '아이템 조합법과 효과', trait: '시너지 효과와 단계', augment: '증강 효과' };
// 아이템 분류마다 따로 검색되게 제목, 설명, 대표 주소를 준다("롤체 유물 목록" 같은 검색어). [큰 제목, 검색 제목, 설명]
const GROUP_META: Record<Group, [string, string, string]> = {
  made: ['완성 아이템 목록', '완성 아이템 조합법 목록', '재료 2개로 만드는 완성 아이템의 조합법과 능력치, 효과'],
  radiant: ['찬란한 아이템 목록', '찬란한 아이템 목록 (효과 정리)', '찬란한 아이템의 능력치와 효과'],
  artifact: ['유물 목록', '유물 아이템 목록 (효과 정리)', '유물 아이템의 능력치와 효과'],
  emblem: ['상징 목록', '상징 아이템 목록과 조합법', '시너지 상징 아이템의 조합법과 효과'],
  support: ['지원 아이템 목록', '지원 아이템 목록 (효과 정리)', '지원 아이템의 능력치와 효과'],
  trait: ['시너지 전용 아이템 목록', '시너지 전용 아이템 목록', '특정 시너지에서만 나오는 아이템의 효과'],
  consumable: ['소모품 목록', '소모품 아이템 목록', '소모품 아이템의 효과'],
  part: ['재료 아이템 목록', '재료 아이템 목록', '완성 아이템의 재료가 되는 기본 아이템과 능력치'],
};
const TITLE: Record<string, string> = { unit: '챔피언 도감 (스킬, 코스트)', item: '아이템 조합법 도감', trait: '시너지 도감 (효과, 단계)', augment: '증강 도감 (효과 정리)' };
const LEAD: Record<string, string> = { unit: '챔피언의 코스트, 시너지, 스킬', item: '아이템 조합법, 능력치, 효과', trait: '시너지 효과와 단계별 수치', augment: '증강 효과' };
const groupOfQuery = (q: Query) => GROUPS.find(([g]) => g === one(q.g))?.[0] ?? '';
export async function generateMetadata({ searchParams }: { searchParams: Promise<Query> }) {
  const q = await searchParams, k = one(q.kind), kind = k in ABOUT ? k : 'unit', g = kind === 'item' ? groupOfQuery(q) : '';
  if (g) return pageMeta(`/info?kind=item&g=${g}`, `롤체 시즌${season()} ${GROUP_META[g][1]}`, `롤토체스(롤체) 시즌${season()} ${josa(GROUP_META[g][2], '을', '를')} 한곳에서 볼 수 있어요.`);
  return pageMeta(kind === 'unit' ? '/info' : `/info?kind=${kind}`, `롤토체스 시즌${season()} ${TITLE[kind]}`,
    `롤토체스(롤체) 시즌${season()} ${josa(ABOUT[kind], '을', '를')} 한곳에서 찾아보세요.`);
}
const KINDS: Record<string, string> = { unit: '챔피언', item: '아이템', trait: '시너지', augment: '증강' };
const ORDER = GROUPS.map(([g]) => g);
const SORTS: [string, string][] = [['', '기본'], ['name', '이름순']];
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const q = await searchParams, kind = KINDS[one(q.kind)] ? one(q.kind) : 'unit', text = one(q.q).slice(0, 40);
  const pick = <T extends { name: string }>(a: T[]) => (text ? search(text, a.map((x) => x.name)).map((n) => a.find((x) => x.name === n)!) : a);
  const champs = pick(info.champions), traits = pick(info.traits), augs = pick(info.augments);
  // 아이템: 분류(g) → 능력치(stat, 그 값이 큰 순) → 이름순(sort=name)
  const group = groupOfQuery(q), stat = STATS.find(([k]) => k === one(q.stat))?.[0] ?? '', byName = one(q.sort) === 'name';
  const items = pick(ITEMS).filter((x) => (!group || x.group === group) && (!stat || statValue(stat, x.stats) > 0))
    .sort((a, b) => (byName ? a.name.localeCompare(b.name, 'ko') : stat ? statValue(stat, b.stats) - statValue(stat, a.stats) : ORDER.indexOf(a.group) - ORDER.indexOf(b.group)));
  const sections = !group && !stat && !byName ? GROUPS.map(([g, label]) => [label, items.filter((x) => x.group === g)] as const).filter(([, l]) => l.length) : [['', items] as const];
  const count = { unit: champs, item: items, trait: traits, augment: augs }[kind]!.length;
  return (
    <>
      <h1>{group ? GROUP_META[group][0] : `${KINDS[kind]} 도감`} <small>롤토체스 시즌{season()}</small></h1>
      <p className="sub">{group ? `${GROUP_META[group][2]}예요.` : `롤체 시즌${season()} ${josa(LEAD[kind], '을', '를')} 한곳에 모았어요.`}</p>
      <Crumbs list={[['도감', '/info'], ...(kind === 'unit' ? [] : [[`${KINDS[kind]} 도감`, `/info?kind=${kind}`] as [string, string]]), ...(group ? [[GROUP_META[group][0], `/info?kind=item&g=${group}`] as [string, string]] : [])]}
        names={text ? undefined : (kind === 'item' ? items : kind === 'trait' ? traits : kind === 'augment' ? augs : champs).map((x) => x.name)} />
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
        return l.length ? <section key={c}><h2>{c}코스트</h2><div className="grid small">{l.map((x) => <div className="card holder" key={x.name}><Icon kind="unit" name={x.name} size={44} /><div><strong><Link href={entityPath('unit', x.name)}>{x.name}</Link></strong>{(details.champions[x.name] ?? []).map((k, i) => <div key={i}><p className="sub">{k.traits.join(' · ')}</p><p className="skill">{k.skill}</p>{k.unlock && <p className="unlock"><b>해금</b> {k.unlock}</p>}</div>)}</div></div>)}</div></section> : null;
      })}
      {kind === 'trait' && <div className="grid">{traits.map((x) => { const d = details.traits[x.name]; return <div className="card holder" key={x.name}><Icon kind="trait" name={x.name} size={44} /><div><strong><Link href={entityPath('trait', x.name)}>{x.name}</Link></strong><p className="sub lines-text">{d?.text}</p>{d?.steps.filter((t) => t[1]).map((t) => <p className="step" key={t[0]}><b>{t[0]}</b> {t[1]}</p>)}<div className="icons">{info.champions.filter((c) => details.champions[c.name]?.some((k) => k.traits.includes(x.name))).map((c) => <Icon key={c.name} kind="unit" name={c.name} size={32} />)}</div></div></div>; })}</div>}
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
        <div><strong><Link href={entityPath('item', x.name)}>{x.name}</Link></strong>
          {parts && <span className="recipe" aria-label={`조합: ${parts.join(' + ')}`}>{parts.map((n, i) => <Fragment key={i}>{i > 0 && '+'}<Icon kind="item" name={n} size={20} /></Fragment>)}</span>}
        </div>
      </div>
      {!!chips.length && <ul className="stat-chips">{chips.map((c) => <li key={c} className={chipOn(stat, c) ? 'on' : undefined}>{c}</li>)}</ul>}
      {d?.text && <p className="item-text lines-text">{d.text}</p>}
    </div>
  );
}
