import Link from 'next/link';
import { HexBoard } from '@/components/hex-board';
import { Badges, Icon, Named, Tier, Units } from '@/components/ui';
import { DeckFlow } from '@/components/deck-flow';
import { Carousel } from '@/components/carousel';
import { boardsOf, carouselOf, tipsOf } from '@/lib/panel';
import { PlaceTips } from '@/components/fold';
import { routeText } from '@/lib/text';
import { ago, BAND, goldOf, LATE, mainLevel, num, pct, planOf, statPatch, when, type Deck, type Detail, type Source } from '@/lib/decks';

// 여러 영상의 항목을 한데 모은다. 어느 영상에서 나왔는지는 맨 아래 출처에만 적는다.
type Lists = Pick<Detail, 'go_routes' | 'stop_conditions' | 'core_items' | 'boards' | 'augments' | 'item_moves' | 'steps'>;
function gather<K extends keyof Lists>(sources: Source[], key: K) {
  return sources.flatMap((source) => (source.detail[key] as Lists[K][number][]).map((row) => ({ row })));
}

// 덱 상세. 전체 화면과 모달이 함께 쓴다.
export async function DeckDetail({ deck: d }: { deck: Deck }) {
  const go = gather(d.sources, 'go_routes'), stop = gather(d.sources, 'stop_conditions'), items = gather(d.sources, 'core_items');
  const steps = gather(d.sources, 'steps'), augs = gather(d.sources, 'augments'), moves = gather(d.sources, 'item_moves'), boards = gather(d.sources, 'boards');
  const early = boards.filter((b) => b.row.kind !== '최종'), spoken = boards.filter((b) => b.row.kind === '최종');
  const s = d.stat;
  const route = go[0]?.row.summary, newest = d.newest;
  const updated = newest ? new Date(newest).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', timeZone: 'Asia/Seoul' }) : null;
  const boardRows = (list: typeof boards, label: (b: (typeof boards)[number]['row']) => string) => list.map(({ row }, i) => (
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
            <p className="sub">기물, 별, 아이템은 비슷한 배치 {d.final.cluster.toLocaleString()}개에서 뽑았어요. {boardsOf(d).some((l) => l.from) ? '자리는 공략 영상의 배치 그림에서 읽었어요. 영상과 구성이 다른 레벨은 기본 위치예요.' : '자리는 라이엇이 공개하지 않아 사거리와 역할에 맞춰 놓은 기본 위치예요.'} 상대에 맞게 옮겨 주세요.{tipsOf(d).length > 0 && ' 아래 영상 팁도 반영했어요.'}</p>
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
            <ul className="plain">{go.map(({ row }, i) => (
              <li key={i}>
                <p>{row.summary}</p>
                {row.all_of.some((c) => c.names.length) && <div className="conds">{row.all_of.flatMap((c) => c.names).map((n, j) => <Named key={j} name={n} />)}</div>}
              </li>
            ))}</ul>
          ) : <p className="sub">아직 정보가 없어요.</p>}
        </section>
        <section className="card stop">
          <h2>이러면 포기</h2>
          {stop.length ? <ul className="plain">{stop.map(({ row }, i) => <li key={i}><p>{row.text}</p></li>)}</ul> : <p className="sub">아직 정보가 없어요.</p>}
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
          <h2>핵심 템 <small>공략</small></h2>
          <div className="grid small">{items.map(({ row }, i) => (
            <div className="card holder" key={i}>
              <Icon kind="unit" name={row.champion} size={44} />
              <div>
                <strong>{row.champion}</strong>
                <div className="icons">{row.items.map((n, j) => <Icon key={j} kind="item" name={n} size={32} />)}</div>
                <p className="sub">{row.items.join(', ')}</p>
              </div>
            </div>
          ))}</div>
        </section>
      )}
      {spoken.length > 0 && <details className="fold"><summary><h2>추천 배치</h2></summary>{boardRows(spoken, (b) => (b.level ? `${b.level}레벨` : '최종'))}</details>}
      {early.length > 0 && <section><h2>초중반 빌드업</h2>{boardRows(early, (b) => `${b.kind === '중반' ? '중반' : '초반'}${b.level ? ` ${b.level}레벨` : ''}`)}</section>}
      {steps.length > 0 && <details className="fold" open><summary><h2>운영 순서</h2></summary><ol className="steps">{steps.map(({ row }, i) => <li key={i}><b>{row.stage ?? '·'}</b><div><p>{row.action}</p>{row.reason && <p className="sub">{row.reason}</p>}</div></li>)}</ol></details>}
      {augs.length > 0 && <details className="fold"><summary><h2>증강</h2></summary><ul className="plain">{augs.map(({ row }, i) => <li key={i}><span className={`badge${row.recommend ? ' hot' : ''}`}>{row.recommend ? '추천' : '피하기'}</span> <Named name={row.name} />{row.reason && <span className="sub">{row.reason} </span>}</li>)}</ul></details>}
      {moves.length > 0 && <details className="fold"><summary><h2>아이템 옮기기</h2></summary><ul className="plain">{moves.map(({ row }, i) => <li key={i}>{row.when}: <Named name={row.from} />→ <Named name={row.to} /></li>)}</ul></details>}
      {d.sources.length > 0 && <section>
        <h2>출처</h2>
        <ul className="plain">{[...new Map(d.sources.map((x) => [x.video_id, x])).values()].map((x) => <li key={x.video_id}><a href={`https://www.youtube.com/watch?v=${x.video_id}`} target="_blank" rel="noopener">{x.title}</a> <span className="sub">YouTube · {x.channel} · {ago(+x.published_at)} · 패치 {x.patch ?? '확인 중'}</span></li>)}</ul>
      </section>}
    </>
  );
}
