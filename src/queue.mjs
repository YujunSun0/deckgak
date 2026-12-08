// 등록 채널 15개 + 새 채널 5개. 한쪽이 남으면 다른 쪽이 쓴다.
export function pick(rows, limit = 20, reserved = 15) {
  const reg = rows.filter((r) => r.registered), other = rows.filter((r) => !r.registered);
  const chosen = [...reg.slice(0, reserved), ...other.slice(0, limit - reserved)];
  const rest = rows.filter((r) => !chosen.includes(r));
  return [...chosen, ...rest.slice(0, Math.max(0, limit - chosen.length))].slice(0, limit);
}

export async function nextVideos(sql, limit) {
  const rows = await sql`select v.*, c.name channel, c.status = 'registered' registered from videos v join channels c on c.id = v.channel_id
    where v.status in ('queued', 'processing', 'failed') and v.attempts < 3 and v.published_at > now() - interval '7 days' and c.status <> 'blocked'
    order by v.score desc, v.published_at desc`;
  return pick(rows, limit);
}
