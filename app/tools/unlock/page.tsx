import Link from 'next/link';
import { Icon } from '@/components/ui';
import { details } from '@/lib/details';
import { info } from '@/lib/info';
import { pageMeta, season } from '@/lib/seo';
import { Crumbs } from '@/components/crumbs';


export const metadata = pageMeta('/tools/unlock', `롤체 시즌${season()} 해금 조건 정리`, `롤토체스 시즌${season()} 해금 챔피언과 해금 조건을 한눈에 정리했어요.`);
export default function Page() {
  const list = info.champions.map((c) => ({ ...c, unlock: details.champions[c.name]?.[0].unlock })).filter((c) => c.unlock).sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name, 'ko'));
  return (
    <>
      <h1>해금 조건 <small>롤체 시즌{season()} · {list.length}명</small></h1>
      <Crumbs list={[['해금 조건', '/tools/unlock']]} names={list.map((c) => c.name)} />
      <p className="sub">처음에는 상점에 안 나오고, 조건을 채우면 나오는 챔피언이에요.</p>
      {[1, 2, 3, 4, 5, 7].map((cost) => {
        const l = list.filter((c) => c.cost === cost);
        return l.length ? (
          <section key={cost} className="tight">
            <h2>{cost}코스트</h2>
            <div className="grid small">{l.map((c) => <div className="card holder" key={c.name}><Icon kind="unit" name={c.name} size={44} /><div><strong>{c.name}</strong><p className="unlock">{c.unlock}</p>{c.name === '스미치' && <Link href="/tools/smeech">해금 도우미 열기</Link>}</div></div>)}</div>
          </section>
        ) : null;
      })}
    </>
  );
}
