import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Fragment } from 'react';
import { Crumbs } from '@/components/crumbs';
import { DeckCard, Icon } from '@/components/ui';
import { BAND, num, pct } from '@/lib/decks';
import { details } from '@/lib/details';
import { ENTITY_LABEL, entityPath, entityStats, findEntity, madeFrom, relatedDecks, traitChamps, type EntityKind, type StatRow } from '@/lib/entity';
import { costOf } from '@/lib/info';
import { groupLabel, statList } from '@/lib/item-groups';
import { groupByName, made } from '@/lib/item-list';
import { pageMeta, season } from '@/lib/seo';
import { josa } from '@/lib/text';

// 챔피언·아이템·시너지 개별 페이지. 공식 자료(도감)와 전적 통계, 덱을 한곳에 모은다.
// 전적과 덱은 매일 바뀌므로 10분마다 새로 만든다(덱 페이지와 같음).
export const revalidate = 600;
export async function generateStaticParams() { return []; }
type Props = { params: Promise<{ kind: string; name: string }> };

const MIN = 20; // 3신기·통계는 이보다 적은 판이면 보여 주지 않는다(3신기 페이지와 같음).
const listText = (a: string[]) => a.join(', ');

async function describe(kind: EntityKind, name: string) {
  const s = season();
  if (kind === 'unit') {
    const k = details.champions[name]?.[0], st = (await entityStats('unit', name)).master;
    const perf = st && st.games >= 100 && st.avg_place ? ` 마스터 이상 게임에서 평균 ${num(st.avg_place)}등이에요.` : '';
    return { title: `${name} 아이템, 3신기, 덱 (롤체 시즌${s})`, desc: `롤토체스(롤체) 시즌${s} ${costOf(name)}코스트 챔피언 ${josa(name, '이에요', '예요')}.${k ? ` 시너지는 ${listText(k.traits)}.` : ''}${perf} 스킬, 3신기, 자주 쓰는 아이템, ${josa(name, '이', '가')} 들어가는 덱을 정리했어요.` };
  }
  if (kind === 'item') {
    const parts = made[name], g = groupByName.get(name);
    return { title: `${name} 조합법, 효과 (롤체 시즌${s})`, desc: `롤토체스(롤체) 시즌${s} ${g ? `${groupLabel(g)} 아이템 ` : ''}${name}${parts ? `: ${parts.join(' + ')}로 만들어요.` : '.'} 능력치, 효과, 잘 맞는 챔피언과 덱을 정리했어요.` };
  }
  const champs = traitChamps(name).map((c) => c.name);
  return { title: `${name} 시너지 효과, 챔피언, 덱 (롤체 시즌${s})`, desc: `롤토체스(롤체) 시즌${s} ${name} 시너지의 단계별 효과와 챔피언(${listText(champs.slice(0, 8))}${champs.length > 8 ? ' 등' : ''}), ${josa(name, '을', '를')} 쓰는 덱을 정리했어요.` };
}

export async function generateMetadata({ params }: Props) {
  const { kind, name } = await params, e = findEntity(kind, name);
  if (!e) return { title: '없는 페이지' };
  const { title, desc } = await describe(e.kind, e.name);
  return pageMeta(entityPath(e.kind, e.name), title, desc.slice(0, 300));
}

export default async function Page({ params }: Props) {
  const { kind, name: slug } = await params, e = findEntity(kind, slug);
  if (!e) notFound();
  const { kind: k, name } = e, { desc } = await describe(k, name), decks = await relatedDecks(k, name);
  const listPath = k === 'unit' ? '/info' : `/info?kind=${k}`;
  return (
    <>
      <Crumbs list={[['도감', '/info'], ...(k === 'unit' ? [] : [[`${ENTITY_LABEL[k]} 도감`, listPath] as [string, string]]), [name, entityPath(k, name)]]} />
      <div className="entity-head">
        <Icon kind={k} name={name} size={64} />
        <div>
          <h1>{name} <small>롤토체스 시즌{season()} {k === 'unit' ? `${costOf(name)}코스트 챔피언` : k === 'item' ? `${groupByName.get(name) ? groupLabel(groupByName.get(name)!) : ''} 아이템` : '시너지'}</small></h1>
          <p className="sub">{desc}</p>
        </div>
      </div>
      {k === 'unit' && <Unit name={name} />}
      {k === 'item' && <Item name={name} />}
      {k === 'trait' && <Trait name={name} />}
      {decks.length > 0 && (
        <section>
          <h2>{josa(name, '이', '가')} 들어가는 덱 <small>티어 순</small></h2>
          <div className="grid">{decks.map((d) => <DeckCard key={d.id} deck={d} />)}</div>
        </section>
      )}
      <p className="sub entity-more"><Link href={listPath}>{ENTITY_LABEL[k]} 도감 전체 보기</Link>{k !== 'trait' && <> · <Link href={k === 'unit' ? '/stats' : '/stats?kind=item'}>{ENTITY_LABEL[k]} 통계</Link></>}{k === 'unit' && <> · <Link href="/best">3신기 한눈에 보기</Link></>}</p>
    </>
  );
}

function Perf({ st, patch, label }: { st: StatRow | null; patch: string; label: string }) {
  if (!st || st.games < MIN) return null;
  return (
    <section className="card entity-box">
      <h2>{label} <small>패치 {patch} · {BAND['MASTER+']} · {st.games.toLocaleString()}판{st.games < 100 ? ' · 판 수가 적어요' : ''}</small></h2>
      <ul className="entity-stats">
        <li><b>{num(st.avg_place)}</b><span>평균 등수</span></li>
        <li><b>{pct(st.top4)}</b><span>4등 안</span></li>
        <li><b>{pct(st.win)}</b><span>1등</span></li>
      </ul>
    </section>
  );
}

const Linked = ({ kind, name, size = 36 }: { kind: EntityKind; name: string; size?: number }) => (
  <Link className="entity-link" href={entityPath(kind, name)}><Icon kind={kind} name={name} size={size} /><span>{name}</span></Link>
);

async function Unit({ name }: { name: string }) {
  const forms = details.champions[name] ?? [], { patch, master, diamond } = await entityStats('unit', name);
  const sets = (diamond?.extra?.sets ?? []).filter((s) => s.games >= MIN).slice(0, 3), top = (master?.extra?.top ?? []).filter((t) => t.games >= MIN).slice(0, 6);
  return (
    <>
      {forms.map((f, i) => (
        <section key={i} className="card entity-box">
          <h2>스킬: {f.skill} <small>{[f.mana && `마나 ${f.mana}`, f.range && `사거리 ${f.range}`].filter(Boolean).join(' · ')}</small></h2>
          <div className="entity-traits">{f.traits.map((t) => <Linked key={t} kind="trait" name={t} size={28} />)}</div>
          <p className="lines-text">{f.text}</p>
          {f.unlock && <p className="sub"><b>해금 조건</b> {f.unlock}</p>}
        </section>
      ))}
      <Perf st={master} patch={patch} label="성적" />
      {sets.length > 0 && (
        <section className="card entity-box">
          <h2>3신기 <small>패치 {patch} · {BAND['DIAMOND+']} · 가장 많이 쓴 아이템 3개 묶음</small></h2>
          {sets.map((s) => (
            <div key={s.items.join()} className="entity-set">
              <span className="entity-set-items">{s.items.map((n) => <Link key={n} href={entityPath('item', n)}><Icon kind="item" name={n} size={36} /></Link>)}</span>
              <span className="sub">{s.items.join(' · ')}<br />평균 {num(s.avg)}등 · {s.games.toLocaleString()}판</span>
            </div>
          ))}
        </section>
      )}
      {top.length > 0 && <section className="card entity-box"><h2>자주 쓰는 아이템 <small>{BAND['MASTER+']}</small></h2><div className="entity-grid">{top.map((t) => <Linked key={t.name} kind="item" name={t.name} />)}</div></section>}
    </>
  );
}

async function Item({ name }: { name: string }) {
  const d = details.items[name], parts = made[name], into = madeFrom(name), { patch, master } = await entityStats('item', name);
  const champs = (master?.extra?.top ?? []).filter((t) => t.games >= MIN).slice(0, 8);
  return (
    <>
      <section className="card entity-box">
        <h2>효과</h2>
        {parts && <p className="recipe-line"><b>조합법</b> {parts.map((n, i) => <Fragment key={i}>{i > 0 && ' + '}<Linked kind="item" name={n} size={28} /></Fragment>)}</p>}
        {!!statList(d?.stat).length && <ul className="stat-chips">{statList(d?.stat).map((c) => <li key={c}>{c}</li>)}</ul>}
        {d?.text && <p className="lines-text">{d.text}</p>}
      </section>
      {into.length > 0 && <section className="card entity-box"><h2>{josa(name, '으로', '로')} 만드는 아이템</h2><div className="entity-grid">{into.map((x) => <span key={x.name} className="entity-into"><Icon kind="item" name={x.other} size={24} /> + = <Linked kind="item" name={x.name} /></span>)}</div></section>}
      <Perf st={master} patch={patch} label="이 아이템을 낀 챔피언 성적" />
      {champs.length > 0 && <section className="card entity-box"><h2>잘 맞는 챔피언 <small>{BAND['MASTER+']} · 많이 낀 순</small></h2><div className="entity-grid">{champs.map((t) => <Linked key={t.name} kind="unit" name={t.name} />)}</div></section>}
    </>
  );
}

function Trait({ name }: { name: string }) {
  const d = details.traits[name], champs = traitChamps(name);
  return (
    <>
      <section className="card entity-box">
        <h2>효과</h2>
        {d?.text && <p className="lines-text">{d.text}</p>}
        {d?.steps.filter((t) => t[1]).map((t) => <p key={t[0]} className="step"><b>{t[0]}</b> {t[1]}</p>)}
      </section>
      {champs.length > 0 && <section className="card entity-box"><h2>{name} 챔피언 <small>{champs.length}명</small></h2><div className="entity-grid">{champs.map((c) => <Linked key={c.name} kind="unit" name={c.name} />)}</div></section>}
    </>
  );
}
