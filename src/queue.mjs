// 무엇을 먼저 분석할지 고른다.
const HOUR = 3_600_000;
export const MIN_SUBS = 1000, MIN_VIEWS = 2000, HIT_VIEWS = 10000, WAIT_HOURS = 48;

// 등록 채널은 늘 분석한다. 나머지는 구독자 1,000명, 조회수 2,000회 이상만. 작은 채널도 1만 회가 넘으면 분석한다.
// 올라온 지 이틀이 안 된 영상은 조회수가 아직 덜 쌓였을 수 있어 기다린다.
export function popularity(v, now = Date.now()) {
  if (v.registered) return 'ok';
  if ((v.views ?? 0) >= HIT_VIEWS) return 'ok';
  if (v.subs !== null && v.subs !== undefined && v.subs < MIN_SUBS) return '작은 채널';
  if ((v.views ?? 0) >= MIN_VIEWS) return 'ok';
  return now - +new Date(v.published_at) < WAIT_HOURS * HOUR ? 'wait' : '조회수 부족';
}
// 조회수가 많은 영상부터, 같으면 새 영상부터. 유튜브 정책(III.E.4.h)상 조회수로 새 지표를 만들지 않고 받은 값 그대로 쓴다.
export const byViews = (a, b) => (b.views ?? 0) - (a.views ?? 0) || +new Date(b.published_at) - +new Date(a.published_at);

// 등록 채널 몫을 먼저 채우고, 한쪽이 남으면 다른 쪽이 쓴다.
export function pick(rows, limit = 20, reserved = Math.ceil(limit * 0.75)) {
  const reg = rows.filter((r) => r.registered), other = rows.filter((r) => !r.registered);
  const chosen = [...reg.slice(0, reserved), ...other.slice(0, limit - reserved)];
  const rest = rows.filter((r) => !chosen.includes(r));
  return [...chosen, ...rest.slice(0, Math.max(0, limit - chosen.length))].slice(0, limit);
}

export async function nextVideos(sql, limit) {
  const rows = await sql`select v.*, c.name channel, c.subs, c.status = 'registered' registered from videos v join channels c on c.id = v.channel_id
    where v.status in ('queued', 'processing', 'failed') and v.attempts < 3 and v.published_at > now() - interval '7 days' and c.status <> 'blocked'`;
  const now = Date.now();
  return pick(rows.filter((v) => popularity(v, now) === 'ok').sort(byViews), limit);
}
