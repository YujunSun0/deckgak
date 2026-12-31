import Link from 'next/link';
import { HexBoard } from '@/components/hex-board';
import { Badges, Icon, Named, Tier, Units } from '@/components/ui';
import { DeckFlow } from '@/components/deck-flow';
import { Carousel } from '@/components/carousel';
import { boardsOf, carouselOf, tipsOf } from '@/lib/panel';
import { PlaceTips } from '@/components/fold';
import { LazyFold } from '@/components/lazy-fold';
import recipeData from '@/data/recipes.json';
import { routeText } from '@/lib/text';
import { buildUps, coreItems, goRoutes, stepPlan } from '@/lib/digest';
import { ago, BAND, goldOf, LATE, mainLevel, num, pct, planOf, statPatch, when, type Deck, type Detail, type Source } from '@/lib/decks';

// 여러 영상의 항목을 한데 모은다. 어느 영상에서 나왔는지는 맨 아래 출처에만 적는다.
type Lists = Pick<Detail, 'go_routes' | 'stop_conditions' | 'core_items' | 'boards' | 'augments' | 'item_moves' | 'steps'>;
function gather<K extends keyof Lists>(sources: Source[], key: K) {
  return sources.flatMap((source) => (source.detail[key] as Lists[K][number][]).map((row) => ({ row })));
}

// 조합 재료. 핵심 템의 3신기에는 완성 아이템만 넣는다.
const PARTS = new Set(Object.values(recipeData as unknown as Record<string, string[]>).flat());
// 캐리와 덱 이름에 나오는 챔피언. 핵심 템에서 영상 수와 상관없이 맨 앞에 둔다.
const keepOf = (d: Deck) => [...new Set([d.carry, ...d.sources.flatMap((s) => s.detail.core_items.map((r) => r.champion)).filter((c) => d.name.includes(c))].filter((c): c is string => !!c))];
const levelOf = (b: { level: number | null }) => (b.level ? `${b.level}레벨` : '최종');
const stageOf = (b: { kind: string; level: number | null }) => `${b.kind === '중반' ? '중반' : '초반'}${b.level ? ` ${b.level}레벨` : ''}`;
const sourceRow = (x: Source) => <li key={x.video_id}><a href={`https://www.youtube.com/watch?v=${x.video_id}`} target="_blank" rel="noopener">{x.title}</a> <span className="sub">YouTube · {x.channel} · {ago(+x.published_at)} · 패치 {x.patch ?? '확인 중'}</span></li>;

// 덱 상세. 전체 화면과 모달이 함께 쓴다.
export async function DeckDetail({ deck: d }: { deck: Deck }) {
  const go = gather(d.sources, 'go_routes'), stop = gather(d.sources, 'stop_conditions'), items = gather(d.sources, 'core_items');
  const steps = gather(d.sources, 'steps'), augs = gather(d.sources, 'augments'), moves = gather(d.sources, 'item_moves'), boards = gather(d.sources, 'boards');
  const early = boards.filter((b) => b.row.kind !== '최종'), spoken = boards.filter((b) => b.row.kind === '최종');
  // 영상이 많으면 같은 말이 반복돼 페이지가 길어진다. 겹치는 것만 펼치고 나머지는 접는다.
  const goPick = goRoutes(d.sources), core = coreItems(d.sources, { keep: keepOf(d), parts: PARTS }), plan = stepPlan(d.sources);
  const build = buildUps(early.map((b) => b.row)), buildTop = [...build.top].sort((a, b) => +b.kind.startsWith('초반') - +a.kind.startsWith('초반'));
  const videos = [...new Map(d.sources.map((x) => [x.video_id, x])).values()];
  const more = (n: number, what: string, body: React.ReactNode) => n > 0 && <LazyFold className="more" summary={`${what} ${n}개 더 보기`}>{body}</LazyFold>;
  // 추천 배치는 레벨마다 영상끼리 가장 겹치는 배치 하나만 펼친다.
  const said = buildUps(spoken.map((b) => ({ ...b.row, kind: levelOf(b.row) }))), saidTop = [...said.top].sort((x, y) => (x.level ?? 99) - (y.level ?? 99));
  const goRow = (row: (typeof go)[number]['row'], i: number) => (
    <li key={i}>
      <p>{row.summary}</p>
      {row.all_of.some((c) => c.names.length) && <div className="conds">{row.all_of.flatMap((c) => c.names).map((n, j) => <Named key={j} name={n} />)}</div>}
    </li>
  );
  const stepList = (list: (typeof steps)[number]['row'][]) => <ol className="steps">{list.map((row, i) => <li key={i}><b>{row.stage ?? '·'}</b><div><p>{row.action}</p>{row.reason && <p className="sub">{row.reason}</p>}</div></li>)}</ol>;
  const coreCard = (x: ReturnType<typeof coreItems>['main'][number]) => (
    <div className="card holder" key={x.champion}>
      <Icon kind="unit" name={x.champion} size={44} />
      <div>
        <strong>{x.champion}</strong> <span className="sub">영상 {x.videos}곳</span>
        <div className="icons">{x.best.map((n) => <Icon key={n} kind="item" name={n} size={32} />)}</div>
        <p className="sub">{x.best.join(', ')}</p>
        {x.other.length > 0 && <div className="alt"><span className="sub">대체템</span>{x.other.map((n) => <Icon key={n} kind="item" name={n} size={24} />)}</div>}
      </div>
    </div>
  );
  const s = d.stat;
  const route = go[0]?.row.summary, newest = d.newest;
  const updated = newest ? new Date(newest).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', timeZone: 'Asia/Seoul' }) : null;
  const boardRows = (list: (typeof boards)[number]['row'][], label: (b: (typeof boards)[number]['row']) => string) => list.map((row, i) => (
    <div className="level" key={i}>
      <b>{label(row)}</b>
      <div>
        <Units list={row.units.map((name) => ({ name }))} />
        {row.optional.length > 0 && <div className="opt"><span className="sub">바꿔 넣기</span><Units list={row.optional.map((name) => ({ name }))} /></div>}
        {row.note && <p className="sub">{row.note}</p>}
      </div>
    </div>
  ));
  return (
    <>
      <div className="deck-title page">{!d.late && <Tier tier={s?.tier} />}<h1>{d.name}</h1><Badges list={d.badges} /></div>
      <p className="sub">{[d.carry && `캐리 ${d.carry}`, planOf(d)?.text ?? d.play_style, goldOf(d) !== null && `완성 ${goldOf(d)}골드`, d.buzz ? `최근 공략 ${d.buzz}곳` : null].filter(Boolean).join(' · ')}</p>
      {/* 검색과 AI 답변이 그대로 인용할 수 있게, 언제 가는 덱인지 한 문장과 최근 공략 날짜를 맨 위에 둔다. */}
      {(route || updated) && <p className="lead">{route && routeText(route)}{updated && <span className="sub"> {route ? '· ' : ''}최근 공략 {updated}</span>}</p>}
      {d.status === 'expired' && <p className="notice">최근 7일 동안 새 공략이 없어요. 조건이 지금과 다를 수 있어요.</p>}
      {d.late && <p className="notice">{LATE}</p>}
      {s && s.games > 0 && (
        <div className={s.tier || d.late ? '' : 'dim'}>
          <dl className="numbers">
            <div><dt>평균 등수</dt><dd>{num(s.avg_place)}</dd></div>
            <div><dt>4등 이내</dt><dd>{pct(s.top4)}</dd></div>
            <div><dt>1등</dt><dd>{pct(s.win)}</dd></div>
            {s.pick !== undefined && <div><dt>픽률</dt><dd>{pct(s.pick)}</dd></div>}
            <div><dt>표본</dt><dd>{s.games.toLocaleString()}판</dd></div>
          </dl>
          <p className="sub">패치 {await statPatch()} · {BAND[s.band]} · {when(s.calculated_at)} 집계{s.tier || d.late ? '' : ' · 100판 미만이라 참고만 하세요'}</p>
        </div>
      )}

      <section className="tight">
        <h2>배치표</h2>
        {d.final ? (
          <>
            <HexBoard start={mainLevel(d)!.level} levels={boardsOf(d)} />
            <p className="sub">{d.final.video ? `기물은 공략 영상 ${d.final.video}개의 후반 배치에 함께 나온 것으로 채웠어요. 통계를 내는 패치 ${await statPatch()} 전적에서는 이 구성을 찾지 못해서 별과 아이템은 비워 뒀어요. ` : `기물, 별, 아이템은 비슷한 배치 ${d.final.cluster.toLocaleString()}개에서 뽑았어요. `}{boardsOf(d).some((l) => l.from) ? '자리는 공략 영상의 배치 그림에서 읽었어요. 영상과 구성이 다른 레벨은 기본 위치예요.' : '자리는 라이엇이 공개하지 않아 사거리와 역할에 맞춰 놓은 기본 위치예요.'} 상대에 맞게 옮겨 주세요.{tipsOf(d).length > 0 && ' 아래 영상 팁도 반영했어요.'}</p>
            <PlaceTips tips={tipsOf(d)} />
          </>
        ) : <p className="sub">배치 확인 중 (전적 부족)</p>}
        {d.items.length > 0 && <Carousel list={carouselOf(d)} />}
        {d.final && <p><Link className="button" href={`/tools/builder?deck=${d.id}`}>배치툴에서 바꿔보기</Link></p>}
        {d.emblems.length > 0 && <p className="place-emblems">자주 쓰는 상징 {d.emblems.map((e) => <span key={e.name}><Named name={e.name} /><span className="sub">{Math.round(e.share * 100)}%</span></span>)}</p>}
      </section>

      <DeckFlow deck={d} />

      {!d.sources.length ? <p className="notice">가는 조건과 운영 순서는 아직 준비 중이에요.</p> : <div className="two">
        <section className="card go">
          <h2>이러면 간다</h2>
          {go.length ? (
            <>
              {goPick.chips.length > 0 && <p className="go-chips"><span className="sub">영상들이 많이 꼽은 조건</span>{goPick.chips.map((c) => <span key={c.name}><Named name={c.name} /><span className="sub">{c.videos}곳</span></span>)}</p>}
              <ul className="plain">{goPick.top.map(goRow)}</ul>
              {more(goPick.rest.length, '다른 조건', <ul className="plain">{goPick.rest.map(goRow)}</ul>)}
            </>
          ) : <p className="sub">아직 정보가 없어요.</p>}
        </section>
        <section className="card stop">
          <h2>이러면 포기</h2>
          {stop.length ? <>
            <ul className="plain">{stop.slice(0, 3).map(({ row }, i) => <li key={i}><p>{row.text}</p></li>)}</ul>
            {more(stop.length - 3, '다른 조건', <ul className="plain">{stop.slice(3).map(({ row }, i) => <li key={i}><p>{row.text}</p></li>)}</ul>)}
          </> : <p className="sub">아직 정보가 없어요.</p>}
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
      {items.length > 0 && core.main.length > 0 && (
        <section>
          <h2>핵심 템 <small>공략</small></h2>
          <div className="grid small">{core.main.map(coreCard)}</div>
          {more(core.rest.length, '영상 한 곳만 말한 챔피언', <div className="grid small">{core.rest.map(coreCard)}</div>)}
        </section>
      )}
      {spoken.length > 0 && <LazyFold className="fold" summary={<h2>추천 배치</h2>}>
        {boardRows(saidTop, levelOf)}
        {more(said.rest.length, '다른 영상 배치', boardRows(said.rest, levelOf))}
      </LazyFold>}
      {early.length > 0 && <section>
        <h2>초중반 빌드업</h2>
        {boardRows(buildTop, stageOf)}
        {more(build.rest.length, '다른 영상 빌드업', boardRows(build.rest, stageOf))}
      </section>}
      {plan.main && <details className="fold" open>
        <summary><h2>운영 순서</h2></summary>
        <p className="sub">단계를 가장 자세히 짚은 영상({plan.main.channel}) 기준이에요.</p>
        {stepList(plan.main.detail.steps)}
        {more(plan.rest.length, '다른 영상 운영 순서', plan.rest.map((x) => <div key={x.video_id}><p className="sub">{x.channel}</p>{stepList(x.detail.steps)}</div>))}
      </details>}
      {augs.length > 0 && <LazyFold className="fold" summary={<h2>증강</h2>}><ul className="plain">{augs.map(({ row }, i) => <li key={i}><span className={`badge${row.recommend ? ' hot' : ''}`}>{row.recommend ? '추천' : '피하기'}</span> <Named name={row.name} />{row.reason && <span className="sub">{row.reason} </span>}</li>)}</ul></LazyFold>}
      {moves.length > 0 && <LazyFold className="fold" summary={<h2>아이템 옮기기</h2>}><ul className="plain">{moves.map(({ row }, i) => <li key={i}>{row.when}: <Named name={row.from} />→ <Named name={row.to} /></li>)}</ul></LazyFold>}
      {d.sources.length > 0 && <section>
        <h2>출처</h2>
        <ul className="plain">{videos.slice(0, 3).map(sourceRow)}</ul>
        {more(videos.length - 3, '영상', <ul className="plain">{videos.slice(3).map(sourceRow)}</ul>)}
      </section>}
    </>
  );
}
