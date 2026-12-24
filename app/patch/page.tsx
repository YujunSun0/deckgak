import { Filter, one, type Query } from '@/components/filter';
import { Icon } from '@/components/ui';
import { notes, SCHEDULE_URL } from '@/data/notes.mjs';
import { costOf, type Kind } from '@/lib/info';
import { nextPatch } from '@/lib/notes';
import { pageMeta } from '@/lib/seo';
import { Crumbs } from '@/components/crumbs';

import { currentPatch } from '@/src/patch.mjs';

// 패치마다 따로 검색되게("롤토체스 19.1 패치노트") 지난 패치는 ?v=로 대표 주소를 따로 준다.
export async function generateMetadata({ searchParams }: { searchParams: Promise<Query> }) {
  const want = one((await searchParams).v), n = notes.find((x) => x.patch === want), latest = !n || n === notes[0], v = n?.patch ?? currentPatch();
  return pageMeta(latest ? '/patch' : `/patch?v=${v}`, `롤토체스 패치노트 ${v} 요약`, `롤토체스(롤체) ${v} 패치노트를 챔피언, 시너지, 아이템, 증강별로 쉽게 정리했어요. 상향, 하향, 조정을 한눈에 볼 수 있어요.`);
}
type Item = [Kind | '', string, 'up' | 'down' | 'mix', ...string[]];
const DIR = { up: '▲ 상향', down: '▼ 하향', mix: '● 조정' };
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const q = await searchParams, n = notes.find((x) => x.patch === one(q.v)) ?? notes[0], next = nextPatch();
  const groups = n.groups as unknown as [string, Item[]][], all = groups.flatMap((g) => g[1]);
  return (
    <>
      <h1>패치노트 <small>롤토체스 {n.patch}</small></h1>
      <Crumbs list={[['패치노트', '/patch'], ...(n === notes[0] ? [] : [[`${n.patch} 패치노트`, `/patch?v=${n.patch}`] as [string, string]])]} />
      <div className="card next-patch">
        {next ? <><strong className="dday">{next.dday}</strong><div><b>다음 패치 {next.patch} · {next.date} 예상</b><p className="sub">라이엇 공식 일정은 미국 시간 {next.us}이에요. 날짜는 바뀔 수 있어요. <a href={SCHEDULE_URL} target="_blank" rel="noopener">공식 일정 보기</a></p></div></>
          : <div><b>다음 패치 일정이 아직 나오지 않았어요.</b><p className="sub"><a href={SCHEDULE_URL} target="_blank" rel="noopener">공식 일정 보기</a></p></div>}
      </div>
      <div className="filters"><Filter path="/patch" q={q} name="v" label="패치" options={notes.map((x, i) => [i ? x.patch : '', x.patch])} /></div>
      <h2>{n.patch} <small>{n.title} · {n.when}</small></h2>
      <p>{n.lead}</p>
      <div className="patch-sum">{(['up', 'down', 'mix'] as const).map((d) => { const l = all.filter((x) => x[2] === d); return l.length ? <p key={d}><b className={`dir-${d}`}>{DIR[d]}</b> {l.map((x) => x[1]).join(', ')}</p> : null; })}</div>
      {groups.map(([title, list]) => (
        <section key={title} className="tight">
          <h2>{title} <small>{list.length}개</small></h2>
          <div className="grid small">{list.map(([kind, name, dir, ...lines]) => (
            <div key={name} className="card change">
              <div className="change-head">{kind && <Icon kind={kind} name={name} size={44} />}<strong>{name}{kind === 'unit' && <small> {costOf(name)}코스트</small>}</strong><b className={`dir-${dir}`}>{DIR[dir]}</b></div>
              <ul>{lines.map((l) => { const [a, b] = l.split(' → '); return <li key={l}>{b && l.split(' → ').length === 2 ? <>{a} → <b>{b}</b></> : l}</li>; })}</ul>
            </div>
          ))}</div>
        </section>
      ))}
      {n.fixes.length > 0 && <section className="tight"><h2>버그 수정</h2><ul className="fixes">{n.fixes.map((f) => <li key={f}>{f}</li>)}</ul></section>}
      <p className="sub patch-src">게임에 영향을 주는 것만 요약했어요. 출처: <a href={n.url} target="_blank" rel="noopener">{n.source}</a></p>
    </>
  );
}
