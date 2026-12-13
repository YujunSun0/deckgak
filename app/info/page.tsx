import { Filter, one, type Query } from '@/components/filter';
import { Icon } from '@/components/ui';
import recipes from '@/data/recipes.json';
import { details } from '@/lib/details';
import { info } from '@/lib/info';
import { search } from '@/src/parse';
import { pageMeta, season } from '@/lib/seo';

const ABOUT: Record<string, string> = { unit: '챔피언 스킬과 코스트', item: '아이템 조합법과 효과', trait: '시너지 효과와 단계', augment: '증강 효과' };
export async function generateMetadata({ searchParams }: { searchParams: Promise<Query> }) {
  const k = one((await searchParams).kind), kind = k in ABOUT ? k : 'unit';
  return pageMeta(kind === 'unit' ? '/info' : `/info?kind=${kind}`, `롤토체스 시즌${season()} ${ABOUT[kind].split(/[과와]/)[0]} 도감`,
    `롤토체스(롤체) 시즌${season()} ${ABOUT[kind]}을 한곳에서 찾아보세요.`);
}
const KINDS: Record<string, string> = { unit: '챔피언', item: '아이템', trait: '시너지', augment: '증강' };
const made = recipes as Record<string, string[]>;
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const q = await searchParams, kind = KINDS[one(q.kind)] ? one(q.kind) : 'unit', text = one(q.q).slice(0, 40);
  const pick = <T extends { name: string }>(a: T[]) => (text ? search(text, a.map((x) => x.name)).map((n) => a.find((x) => x.name === n)!) : a);
  const champs = pick(info.champions), traits = pick(info.traits), augs = pick(info.augments);
  const items = pick([...info.items].sort((a, b) => Number(!made[a.name]) - Number(!made[b.name])));
  const count = { unit: champs, item: items, trait: traits, augment: augs }[kind]!.length;
  return (
    <>
      <h1>도감</h1>
      <div className="filters">
        <Filter path="/info" q={q} name="kind" label="종류" options={Object.entries(KINDS).map(([k, v]) => [k === 'unit' ? '' : k, v])} />
        <form className="find" action="/info">
          {kind !== 'unit' && <input type="hidden" name="kind" value={kind} />}
          <input name="q" key={kind + text} defaultValue={text} aria-label="이름 찾기" placeholder="이름 찾기 (초성 가능)" /><button>찾기</button>
        </form>
      </div>
      {!count && <p className="notice">“{text}”와 맞는 이름이 없어요.</p>}
      {kind === 'unit' && [1, 2, 3, 4, 5, 7].map((c) => {
        const l = champs.filter((x) => x.cost === c);
        return l.length ? <section key={c}><h2>{c}코스트</h2><div className="grid small">{l.map((x) => <div className="card holder" key={x.name}><Icon kind="unit" name={x.name} size={44} /><div><strong>{x.name}</strong>{(details.champions[x.name] ?? []).map((k, i) => <div key={i}><p className="sub">{k.traits.join(' · ')}</p><p className="skill">{k.skill}</p>{k.unlock && <p className="unlock"><b>해금</b> {k.unlock}</p>}</div>)}</div></div>)}</div></section> : null;
      })}
      {kind === 'trait' && <div className="grid">{traits.map((x) => { const d = details.traits[x.name]; return <div className="card holder" key={x.name}><Icon kind="trait" name={x.name} size={44} /><div><strong>{x.name}</strong><p className="sub lines-text">{d?.text}</p>{d?.steps.filter((t) => t[1]).map((t) => <p className="step" key={t[0]}><b>{t[0]}</b> {t[1]}</p>)}<div className="icons">{info.champions.filter((c) => details.champions[c.name]?.some((k) => k.traits.includes(x.name))).map((c) => <Icon key={c.name} kind="unit" name={c.name} size={32} />)}</div></div></div>; })}</div>}
      {kind === 'item' && <div className="grid small">{items.map((x) => <div className="card holder" key={x.name}><Icon kind="item" name={x.name} size={44} /><div><strong>{x.name}</strong>{made[x.name] && <p className="sub">{made[x.name].join(' + ')}</p>}{details.items[x.name] && <p className="sub lines-text">{details.items[x.name].text}</p>}</div></div>)}</div>}
      {kind === 'augment' && <div className="grid small">{augs.map((x) => <div className="card holder" key={x.name}><Icon kind="augment" name={x.name} size={44} /><div><strong>{x.name}</strong><p className="sub">{x.text}</p></div></div>)}</div>}
    </>
  );
}
