import Link from 'next/link';
import { notFound } from 'next/navigation';
import { one, type Query } from '@/components/filter';
import { SituationInput } from '@/components/situation-input';
import { Badges, DeckCard, Tier } from '@/components/ui';
import { allDecks, byTier, patchNow, watchUrl, type Deck, type Route, type Source } from '@/lib/decks';
import { inputData, recipes, recommendOn } from '@/lib/recommend';
import { createParser } from '@/src/parse';
import { recommend } from '@/src/recommend.mjs';

export const dynamic = 'force-dynamic';
export const metadata = { title: '상황별 추천' };
type Hit = { deck: Deck; route: Route; source: Source; fit: number; met: string[]; partly: string[]; missing: string[]; unknown: string[] };

const Lines = ({ title, list, cls }: { title: string; list: string[]; cls: string }) => (list.length ? <div className={`lines ${cls}`}><b>{title}</b><ul>{list.map((x, i) => <li key={i}>{x}</li>)}</ul></div> : null);

export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  if (!recommendOn()) notFound();
  const text = one((await searchParams).q).slice(0, 200);
  const data = inputData();
  const s = createParser(data.terms)(text);
  const decks = await allDecks();
  const hits = recommend(s, decks.filter((d) => d.status === 'approved'), { recipes, patch: patchNow() }) as Hit[];
  const major = s.stage ? `${s.stage[0]}-` : null;
  return (
    <>
      <h1>상황별 추천</h1>
      <SituationInput key={text} {...data} initial={text} />
      {hits.map((h, i) => {
        const steps = h.source.detail.steps, next = steps.find((x) => major && x.stage?.includes(major)) ?? steps[0];
        return (
          <article key={h.deck.id} className="card hit">
            <div className="deck-title">
              <span className="rank">{i + 1}</span><Tier tier={h.deck.stat?.tier} /><Link href={`/decks/${h.deck.id}`}><strong>{h.deck.name}</strong></Link>
              <span className="fit">적합도 {Math.round(h.fit * 100)}%</span><Badges list={h.deck.badges} />
            </div>
            <p>{h.route.summary} <a className="at" href={watchUrl(h.source.video_id, h.route.time)} target="_blank" rel="noopener">▶ {h.source.channel} {h.route.time}</a></p>
            <div className="line-grid">
              <Lines title="맞는 조건" list={h.met} cls="ok" />
              <Lines title="일부 맞음" list={h.partly} cls="part" />
              <Lines title="부족한 조건" list={h.missing} cls="no" />
              <Lines title="직접 확인할 조건" list={h.unknown} cls="ask" />
              <Lines title="이러면 포기" list={h.deck.sources.flatMap((x) => x.detail.stop_conditions.map((c) => c.text))} cls="no" />
              {next && <Lines title="다음 행동" list={[`${next.stage ? `${next.stage} ` : ''}${next.action}`]} cls="ask" />}
            </div>
          </article>
        );
      })}
      {!hits.length && s.items.length + s.units.length > 0 && (
        <>
          <p className="notice">딱 맞는 조건부 덱이 없어요. 성적이 좋은 덱을 참고해 보세요.</p>
          <div className="grid">{decks.filter((d) => d.stat?.tier).sort(byTier).slice(0, 4).map((d) => <DeckCard key={d.id} deck={d} />)}</div>
        </>
      )}
    </>
  );
}
