import { Filter, one, type Query } from '@/components/filter';
import { Icon } from '@/components/ui';
import recipes from '@/data/recipes.json';
import { info } from '@/lib/info';
import { search } from '@/src/parse';

export const metadata = { title: '기본 정보' };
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
      <h1>기본 정보</h1>
      <div className="filters">
        <Filter path="/info" q={q} name="kind" label="종류" options={Object.entries(KINDS).map(([k, v]) => [k === 'unit' ? '' : k, v])} />
        <form className="find" action="/info">
          {kind !== 'unit' && <input type="hidden" name="kind" value={kind} />}
          <input name="q" key={kind + text} defaultValue={text} aria-label="이름 찾기" placeholder="이름 찾기 (초성 가능)" /><button>찾기</button>
        </form>
      </div>
      {!count && <p className="notice">“{text}”와 맞는 이름이 없어요.</p>}
      {kind === 'unit' && [1, 2, 3, 4, 5].map((c) => {
        const l = champs.filter((x) => x.cost === c);
        return l.length ? <section key={c}><h2>{c}코스트</h2><div className="icons wide">{l.map((x) => <Icon key={x.name} kind="unit" name={x.name} size={56} label />)}</div></section> : null;
      })}
      {kind === 'trait' && <div className="icons wide">{traits.map((x) => <Icon key={x.name} kind="trait" name={x.name} size={40} label />)}</div>}
      {kind === 'item' && <div className="grid small">{items.map((x) => <div className="card holder" key={x.name}><Icon kind="item" name={x.name} size={44} /><div><strong>{x.name}</strong>{made[x.name] && <p className="sub">{made[x.name].join(' + ')}</p>}</div></div>)}</div>}
      {kind === 'augment' && <div className="grid small">{augs.map((x) => <div className="card holder" key={x.name}><Icon kind="augment" name={x.name} size={44} /><div><strong>{x.name}</strong><p className="sub">{x.text}</p></div></div>)}</div>}
    </>
  );
}
