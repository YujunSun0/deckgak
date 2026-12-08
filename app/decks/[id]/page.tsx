import { notFound } from 'next/navigation';
import { HexBoard, type HexLevel } from '@/components/hex-board';
import { Badges, Icon, Named, Tier, Units } from '@/components/ui';
import { details, synergies } from '@/lib/details';
import { costOf, iconOf } from '@/lib/info';
import { place } from '@/src/place.mjs';
import { ago, allDecks, BAND, mainLevel, num, pct, statPatch, watchUrl, when, type Detail, type Final, type Source } from '@/lib/decks';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ id: string }> };
const find = async (p: Props['params']) => {
  const { id } = await p;
  return (await allDecks()).find((d) => d.id === id || d.members.includes(id));
};
export async function generateMetadata({ params }: Props) {
  return { title: (await find(params))?.name ?? '없는 덱' };
}

// 여러 영상의 항목을 한데 모으고, 어느 영상에서 나왔는지 함께 남긴다.
type Lists = Pick<Detail, 'go_routes' | 'stop_conditions' | 'core_items' | 'boards' | 'augments' | 'item_moves' | 'steps'>;
function gather<K extends keyof Lists>(sources: Source[], key: K) {
  return sources.flatMap((source) => (source.detail[key] as Lists[K][number][]).map((row) => ({ row, source })));
}
const At = ({ source, time }: { source: Source; time: string }) => <a className="at" href={watchUrl(source.video_id, time)} target="_blank" rel="noopener">▶ {source.channel} {time}</a>;

function boardOf(final: Final, carry: string | null, { level, units }: Final['levels'][number]): HexLevel {
  const kit = (u: string) => final.kit?.[u];
  const spots = place(units.map((u) => ({ name: u, range: details.champions[u]?.[0].range ?? 1, role: details.champions[u]?.[0].role ?? '', items: (kit(u)?.items.length ?? 0) + (u === carry ? 1 : 0) })));
  return {
    level,
    cells: spots.map((c) => ({ ...c, icon: iconOf('unit', c.name), cost: costOf(c.name), star: kit(c.name)?.star ?? null, items: (kit(c.name)?.items ?? []).map((i) => ({ name: i, icon: iconOf('item', i) })) })),
    traits: synergies(units).map((t) => ({ ...t, icon: iconOf('trait', t.name) })),
  };
}

export default async function Page({ params }: Props) {
  const d = await find(params);
  if (!d) notFound();
  const go = gather(d.sources, 'go_routes'), stop = gather(d.sources, 'stop_conditions'), items = gather(d.sources, 'core_items');
  const steps = gather(d.sources, 'steps'), augs = gather(d.sources, 'augments'), moves = gather(d.sources, 'item_moves'), boards = gather(d.sources, 'boards');
  const early = boards.filter((b) => b.row.kind !== '최종'), spoken = boards.filter((b) => b.row.kind === '최종');
  const s = d.stat;
  const boardRows = (list: typeof boards, label: (b: (typeof boards)[number]['row']) => string) => list.map(({ row, source }, i) => (
    <div className="level" key={i}>
      <b>{label(row)}</b>
      <div>
        <Units list={row.units.map((name) => ({ name }))} />
        {row.optional.length > 0 && <div className="opt"><span className="sub">바꿔 넣기</span><Units list={row.optional.map((name) => ({ name }))} /></div>}
        {row.note && <p className="sub">{row.note}</p>}
        <At source={source} time={row.time} />
      </div>
    </div>
  ));
  return (
    <>
      <div className="deck-title page"><Tier tier={s?.tier} /><h1>{d.name}</h1><Badges list={d.badges} /></div>
      <p className="sub">{[d.carry && `캐리 ${d.carry}`, d.play_style, d.sources.length ? `최근 7일 채널 ${d.buzz}곳` : null].filter(Boolean).join(' · ')}</p>
      {d.status === 'expired' && <p className="notice">최근 7일 동안 새 영상이 없어 추천에서는 내려간 덱이에요.</p>}
      {d.late && <p className="notice">후반까지 살아남아야 완성되는 덱이라 등수가 실제보다 높게 나와요. 완성하지 못하고 진 판은 여기에 안 잡혀요.</p>}
      {s && s.games > 0 && (
        <div className={s.tier ? '' : 'dim'}>
          <dl className="numbers">
            <div><dt>평균 등수</dt><dd>{num(s.avg_place)}</dd></div>
            <div><dt>4등 이내</dt><dd>{pct(s.top4)}</dd></div>
            <div><dt>1등</dt><dd>{pct(s.win)}</dd></div>
            {s.pick !== undefined && <div><dt>픽률</dt><dd>{pct(s.pick)}</dd></div>}
            <div><dt>표본</dt><dd>{s.games.toLocaleString()}판</dd></div>
          </dl>
          <p className="sub">패치 {await statPatch()} · {BAND[s.band]} · {when(s.calculated_at)} 집계{s.tier ? '' : ' · 100판 미만이라 참고만 하세요'}</p>
        </div>
      )}

      <section className="tight">
        <h2>배치표</h2>
        {d.final ? (
          <>
            <HexBoard start={mainLevel(d)!.level} levels={d.final.levels.map((l) => boardOf(d.final!, d.carry, l))} />
            <p className="sub">기물, 별, 아이템은 비슷한 배치 {d.final.cluster.toLocaleString()}개에서 뽑았어요. 자리는 라이엇이 공개하지 않아 사거리와 역할에 맞춰 놓은 기본 위치예요. 상대에 맞게 옮겨 주세요.</p>
          </>
        ) : <p className="sub">배치 확인 중 (전적 부족)</p>}
        {d.emblems.length > 0 && <p className="place-emblems">자주 쓰는 상징 {d.emblems.map((e) => <span key={e.name}><Named name={e.name} /><span className="sub">{Math.round(e.share * 100)}%</span></span>)}</p>}
      </section>

      {!d.sources.length ? <p className="notice">아직 이 덱을 다룬 영상이 없어요. 가는 조건과 운영 순서는 영상이 올라오면 채워져요.</p> : <div className="two">
        <section className="card go">
          <h2>이러면 간다</h2>
          {go.length ? (
            <ul className="plain">{go.map(({ row, source }, i) => (
              <li key={i}>
                <p>{row.summary}</p>
                {row.all_of.some((c) => c.names.length) && <div className="conds">{row.all_of.flatMap((c) => c.names).map((n, j) => <Named key={j} name={n} />)}</div>}
                <At source={source} time={row.time} />
              </li>
            ))}</ul>
          ) : <p className="sub">영상에서 말하지 않았어요.</p>}
        </section>
        <section className="card stop">
          <h2>이러면 포기</h2>
          {stop.length ? <ul className="plain">{stop.map(({ row, source }, i) => <li key={i}><p>{row.text}</p><At source={source} time={row.time} /></li>)}</ul> : <p className="sub">영상에서 말하지 않았어요.</p>}
        </section>
      </div>}

      {d.items.length > 0 && (
        <section>
          <h2>많이 쓰는 아이템 <small>실제 전적</small></h2>
          <div className="grid small">{d.items.map((x) => (
            <div className="card holder" key={x.champion}>
              <Icon kind="unit" name={x.champion} size={44} />
              <div>
                <strong>{x.champion}</strong>
                <div className="icons">{x.items.map((n) => <Icon key={n} kind="item" name={n} size={32} />)}</div>
                <p className="sub">{x.items.join(', ')}</p>
              </div>
            </div>
          ))}</div>
        </section>
      )}
      {items.length > 0 && (
        <section>
          <h2>핵심 템 <small>영상</small></h2>
          <div className="grid small">{items.map(({ row, source }, i) => (
            <div className="card holder" key={i}>
              <Icon kind="unit" name={row.champion} size={44} />
              <div>
                <strong>{row.champion}</strong>
                <div className="icons">{row.items.map((n, j) => <Icon key={j} kind="item" name={n} size={32} />)}</div>
                <p className="sub">{row.items.join(', ')}</p>
                <At source={source} time={row.time} />
              </div>
            </div>
          ))}</div>
        </section>
      )}
      {spoken.length > 0 && <details className="fold"><summary><h2>영상이 알려준 배치</h2></summary>{boardRows(spoken, (b) => (b.level ? `${b.level}레벨` : '최종'))}</details>}
      {early.length > 0 && <section><h2>초중반 빌드업</h2>{boardRows(early, (b) => `${b.kind === '중반' ? '중반' : '초반'}${b.level ? ` ${b.level}레벨` : ''}`)}</section>}
      {steps.length > 0 && <details className="fold" open><summary><h2>운영 순서</h2></summary><ol className="steps">{steps.map(({ row, source }, i) => <li key={i}><b>{row.stage ?? '·'}</b><div><p>{row.action}</p>{row.reason && <p className="sub">{row.reason}</p>}<At source={source} time={row.time} /></div></li>)}</ol></details>}
      {augs.length > 0 && <details className="fold"><summary><h2>증강</h2></summary><ul className="plain">{augs.map(({ row, source }, i) => <li key={i}><span className={`badge${row.recommend ? ' hot' : ''}`}>{row.recommend ? '추천' : '피하기'}</span> <Named name={row.name} />{row.reason && <span className="sub">{row.reason} </span>}<At source={source} time={row.time} /></li>)}</ul></details>}
      {moves.length > 0 && <details className="fold"><summary><h2>아이템 옮기기</h2></summary><ul className="plain">{moves.map(({ row, source }, i) => <li key={i}>{row.when}: <Named name={row.from} />→ <Named name={row.to} /><At source={source} time={row.time} /></li>)}</ul></details>}
      {d.sources.length > 0 && <section>
        <h2>출처 영상</h2>
        <ul className="plain">{d.sources.map((x) => <li key={x.id}><a href={`https://www.youtube.com/watch?v=${x.video_id}`} target="_blank" rel="noopener">{x.title}</a> <span className="sub">{x.channel} · {ago(+x.published_at)} · 패치 {x.patch ?? '확인 중'}{x.deck !== d.name && ` · 영상에서는 "${x.deck}"`}</span></li>)}</ul>
      </section>}
    </>
  );
}
