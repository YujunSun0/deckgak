// 관리자 대시보드에 보여줄 내용을 읽는다. 쓰기는 하지 않는다.
import { nextVideos } from './queue.mjs';
import { dayStart } from './due.mjs';
import { currentPatch } from './patch.mjs';

export const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d ?? '') && !Number.isNaN(Date.parse(d));
export const today = (now = Date.now()) => new Date(now + 9 * 3_600_000).toISOString().slice(0, 10);

// 하루(한국 시간) 동안의 일
export async function loadDay(sql, day) {
  const from = new Date(`${day}T00:00:00+09:00`), to = new Date(+from + 86_400_000);
  const [found, analyzed, sources, runs, reviews] = await Promise.all([
    sql`select v.id, v.title, c.name channel, v.score, v.status, v.skip_reason, v.error, v.published_at, v.duration_sec from videos v join channels c on c.id = v.channel_id
      where v.found_at >= ${from} and v.found_at < ${to} order by (v.status = 'skipped'), v.score desc, v.published_at desc`,
    sql`select v.id, v.title, c.name channel, v.score, v.model, v.published_at, v.duration_sec, v.analyzed_at, v.checked_at from videos v join channels c on c.id = v.channel_id
      where v.status = 'done' and v.analyzed_at >= ${from} and v.analyzed_at < ${to} order by v.analyzed_at desc, v.id`,
    // 덱의 첫 영상이면 새 덱, 아니면 있던 덱에 더해진 것이다.
    sql`select s.id, s.video_id, s.detail, s.status, s.warnings, s.check_result, d.name deck, d.status deck_status,
        s.id = (select min(x.id) from deck_sources x where x.deck_id = d.id) is_new, m.id meta_id, m.name meta, m.tier
      from deck_sources s join decks d on d.id = s.deck_id join videos v on v.id = s.video_id left join meta_decks m on m.id = d.meta_id and m.active
      where v.status = 'done' and v.analyzed_at >= ${from} and v.analyzed_at < ${to} order by s.id`,
    sql`select id, job, started_at, finished_at, ok, summary, error from runs where started_at >= ${from} and started_at < ${to} order by id desc`,
    sql`select r.decision, r.created_at, d.name deck, v.title video from reviews r join decks d on d.id = r.deck_id left join deck_sources s on s.id = r.source_id left join videos v on v.id = s.video_id
      where r.created_at >= ${from} and r.created_at < ${to} order by r.id desc`,
  ]);
  return { found, analyzed: analyzed.map((v) => ({ ...v, sources: sources.filter((s) => s.video_id === v.id) })), runs, reviews };
}

// 지금까지 쌓인 양과 앞으로 할 일
export async function loadTotals(sql) {
  const [videos, skips, sources, [site], [match], [pairs], history, queue, [last]] = await Promise.all([
    sql`select status, count(*)::int n, count(*) filter (where checked_at is null)::int unchecked from videos group by 1`,
    sql`select coalesce(skip_reason, '기타') reason, count(*)::int n from videos where status = 'skipped' group by 1 order by 2 desc`,
    sql`select status, count(*)::int n from deck_sources group by 1`,
    sql`select count(*)::int decks, count(*) filter (where exists (select 1 from decks d join deck_sources s on s.deck_id = d.id where d.meta_id = m.id and s.status = 'approved' and d.status in ('approved', 'expired')))::int explained from meta_decks m where active`,
    sql`select count(*)::int n, max(played_at) last from matches where patch = ${currentPatch()}`,
    sql`select count(*)::int n from merge_suggestions where status = 'pending'`,
    sql`select to_char(g.day, 'YYYY-MM-DD') as day,
        (select count(*)::int from videos where (found_at at time zone 'Asia/Seoul')::date = g.day) found,
        (select count(*)::int from videos where status = 'done' and (analyzed_at at time zone 'Asia/Seoul')::date = g.day) analyzed,
        (select count(*)::int from deck_sources where (created_at at time zone 'Asia/Seoul')::date = g.day) decks,
        (select coalesce(sum((summary->'matches'->>'saved')::int), 0)::int from runs where job = 'riot' and (started_at at time zone 'Asia/Seoul')::date = g.day) games
      from generate_series((now() at time zone 'Asia/Seoul')::date - 13, (now() at time zone 'Asia/Seoul')::date, interval '1 day') g(day) order by 1`,
    nextVideos(sql, 1000),
    sql`select max(started_at) at from runs where job = 'daily'`,
  ]);
  const of = (list, s) => list.find((x) => x.status === s)?.n ?? 0;
  return {
    patch: currentPatch(), skips, history, pairs: pairs.n, site, match,
    found: videos.reduce((a, v) => a + v.n, 0), skipped: of(videos, 'skipped'), done: of(videos, 'done'), failed: of(videos, 'failed'),
    unchecked: videos.find((v) => v.status === 'done')?.unchecked ?? 0,
    sources: { pending: of(sources, 'pending'), approved: of(sources, 'approved'), rejected: of(sources, 'rejected') },
    lastRun: last.at,
    // 오전 9시가 지났는데 오늘 자동 수집이 없으면 알린다.
    missed: Date.now() > +dayStart() + 5 * 3_600_000 && !(last.at >= dayStart()),
    waiting: queue.length,
    // 7일이 지나면 분석하지 않으므로 내일까지 못 하면 버려지는 영상
    expiring: queue.filter((v) => Date.now() - +v.published_at > 6 * 86_400_000).length,
    next: queue.slice(0, 10).map((v) => ({ views: v.views, subs: v.subs, id: v.id, title: v.title, channel: v.channel, score: v.score, published_at: v.published_at, duration_sec: v.duration_sec })),
  };
}
