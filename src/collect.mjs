// 매일 하는 일: 영상 찾기 → 추출 → 다른 모델로 점검 → 만료 처리
import { createMatcher } from './boards.mjs';
import { checkPrompt, checkSchema, claimsOf, decide } from './check.mjs';
import { extractPrompt, extractSchema } from './extract.mjs';
import { BusyError, GoneError, liveModels, QuotaError, watch } from './gemini.mjs';
import { currentPatch, patchAt } from './patch.mjs';
import { nextVideos, popularity } from './queue.mjs';
import { lock, refresh } from './review.mjs';
import { insertConditions, saveVideo, warningsOf } from './save.mjs';
import { details, findIds, subscribers, score, seconds, skipReason } from './youtube.mjs';

const DAY = 86_400_000;
const PASS = 4;

export async function findVideos(sql) {
  const registered = new Set((await sql`select id from channels where status = 'registered'`).map((r) => r.id));
  const blocked = new Set((await sql`select id from channels where status = 'blocked'`).map((r) => r.id));
  const items = await details(await findIds([...registered], currentPatch()));
  const count = { found: items.length, queued: 0, skipped: 0 };
  for (const v of items) {
    const { channelId, channelTitle, title, publishedAt } = v.snippet;
    const points = score(v, registered.has(channelId));
    const skip = blocked.has(channelId) ? '차단한 채널' : skipReason(v) ?? (points < PASS ? '점수 미달' : null);
    await sql`insert into channels (id, name) values (${channelId}, ${channelTitle}) on conflict (id) do update set name = excluded.name`;
    const [row] = await sql`insert into videos (id, channel_id, title, published_at, duration_sec, patch, score, status, skip_reason, views)
      values (${v.id}, ${channelId}, ${title}, ${publishedAt}, ${seconds(v.contentDetails.duration)}, ${patchAt(publishedAt)}, ${points}, ${skip ? 'skipped' : 'queued'}, ${skip}, ${Number(v.statistics?.viewCount ?? 0)})
      on conflict (id) do nothing returning status`;
    if (row) count[row.status]++;
  }
  count.low = await sortOut(sql);
  return count;
}

async function extract(sql, v, model) {
  await sql`update videos set status = 'processing' where id = ${v.id}`;
  try {
    const result = await watch({ model, videoId: v.id, prompt: extractPrompt, schema: extractSchema, busyRetries: 0 });
    const video = { id: v.id, title: v.title, channel: v.channel, channelId: v.channel_id, publishedAt: new Date(v.published_at).toISOString(), sec: v.duration_sec, score: v.score };
    return await sql.begin((tx) => saveVideo(tx, { video, model, result }));
  } catch (e) {
    if (e instanceof QuotaError || e instanceof BusyError || e instanceof GoneError) await sql`update videos set status = 'queued' where id = ${v.id}`;
    else await sql`update videos set status = 'failed', attempts = attempts + 1, error = ${String(e.message).slice(0, 500)} where id = ${v.id}`;
    throw e;
  }
}

// 영상 하나의 검수 대기 항목을 모두 점검한다.
export async function checkVideo(sql, videoId, model, { autoApprove = false, ask = watch, itemWarning = null } = {}) {
  const sources = await sql`select s.id, s.detail, v.duration_sec from deck_sources s join videos v on v.id = s.video_id
    where s.video_id = ${videoId} and s.status = 'pending' and s.check_result is null order by s.id`;
  const count = { approve: 0, trim: 0, hold: 0 };
  const claims = sources.flatMap((s) => claimsOf(s.detail).map((c) => ({ ...c, source: s.id, deck: s.detail.deck_name })));
  claims.forEach((c, i) => { c.id = i + 1; });
  let verdicts = new Map();
  if (claims.length) {
    const r = await ask({ model, videoId, prompt: checkPrompt(claims), schema: checkSchema, busyRetries: 0 });
    verdicts = new Map(r.verdicts.map((x) => [x.id, x]));
  }
  await sql.begin(async (tx) => {
    await lock(tx);
    for (const s of sources) {
      // 점검하는 사이에 사용자가 검수했으면 건드리지 않는다.
      const [now] = await tx`select deck_id from deck_sources where id = ${s.id} and status = 'pending' for update`;
      if (!now) continue;
      const mine = claims.filter((c) => c.source === s.id).map((c) => ({ key: c.key, i: c.i, verdict: verdicts.get(c.id)?.verdict, reason: verdicts.get(c.id)?.reason }));
      const d = decide(s.detail, mine, s.duration_sec);
      if (itemWarning && d.decision !== 'hold') {
        // 전적에서 그 챔피언이 거의 안 드는 아이템은 뺀다.
        d.detail.core_items = d.detail.core_items.map((c) => ({ ...c, items: c.items.filter((item) => {
          const w = itemWarning(c.champion, item);
          if (w) d.removed.push({ text: `${c.champion}: ${item}`, verdict: '전적', reason: w });
          return !w;
        }) })).filter((c) => c.items.length);
        if (d.removed.length) d.decision = 'trim';
      }
      count[d.decision]++;
      const result = { model, at: new Date().toISOString(), decision: d.decision, reason: d.reason, removed: d.removed };
      const approve = autoApprove && d.decision !== 'hold';
      await tx`update deck_sources set detail = ${tx.json(d.detail)}, warnings = ${warningsOf(d.detail, s.duration_sec)}, check_result = ${tx.json(result)},
        status = ${approve ? 'approved' : 'pending'} where id = ${s.id}`;
      if (d.decision === 'trim') {
        await tx`delete from deck_conditions where source_id = ${s.id}`;
        await insertConditions(tx, s.id, d.detail);
      }
      if (approve) await refresh(tx, now.deck_id);
    }
    await tx`update videos set checked_at = now() where id = ${videoId}`;
  });
  return count;
}

const REST_MS = 10 * 60_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function analyze(sql, { limit = 20, until = Infinity, autoApprove = false, log = console.log } = {}) {
  const MODELS = await liveModels(), alive = new Set(MODELS), rest = new Map(); // rest: 붐벼서 쉬는 모델 → 다시 쓸 시각
  const games = await sql`select boards from matches where patch = ${currentPatch()} order by played_at desc limit 1500`;
  const itemWarning = games.length ? createMatcher(games).itemWarning : null;
  const sum = { extracted: 0, decks: 0, failed: 0, checked: 0, checkFailed: 0, approve: 0, trim: 0, hold: 0, models: MODELS, quota: [], busy: [], videos: [] };
  // 한도를 다 쓴 모델은 이번 실행에서 그만 쓴다. 붐비는 모델은 같은 모델로 다시 보내지 않고(실패도 한도에 들어간다)
  // 잠깐 쉬게 하고 다음 모델로 넘어간다. 영상은 대기에 남는다.
  const stop = (e, model) => {
    if (!(e instanceof QuotaError || e instanceof BusyError || e instanceof GoneError)) return false;
    if (e instanceof BusyError) { rest.set(model, Date.now() + REST_MS); if (!sum.busy.includes(model)) sum.busy.push(model); }
    else { alive.delete(model); sum.quota.push(model); }
    log(`  ${e instanceof BusyError ? `${model} 붐빔, ${REST_MS / 60_000}분 쉼` : e.message}`);
    return true;
  };
  const ready = (m) => alive.has(m) && (rest.get(m) ?? 0) <= Date.now();
  // 쓸 수 있는 모델. 모두 쉬는 중이면 가장 먼저 깨는 모델을 기다린다(끝낼 시각 안에서만).
  const nextModel = async (avoid) => {
    for (;;) {
      const m = MODELS.find((x) => x !== avoid && ready(x));
      if (m) return m;
      const wake = Math.min(...MODELS.filter((x) => x !== avoid && alive.has(x)).map((x) => rest.get(x) ?? 0));
      if (!Number.isFinite(wake) || wake > until) return null;
      await sleep(Math.max(0, wake - Date.now()));
    }
  };
  const check = async (id, usedModel) => {
    const model = await nextModel(usedModel);
    if (!model) return;
    try {
      const c = await checkVideo(sql, id, model, { autoApprove, itemWarning });
      sum.checked++;
      for (const k of Object.keys(c)) sum[k] += c[k];
      log(`  점검 ${id}: 통과 ${c.approve}, 일부 삭제 ${c.trim}, 보류 ${c.hold}`);
    } catch (e) {
      if (!stop(e, model)) { sum.checkFailed++; log(`  점검 실패 ${id}: ${e.message}`); }
    }
  };
  // 어제 점검하지 못한 영상부터
  for (const v of await sql`select id, model from videos where status = 'done' and checked_at is null and published_at > now() - interval '7 days' order by published_at desc`) {
    if (Date.now() > until || !alive.size) break;
    await check(v.id, v.model);
  }
  const queue = await nextVideos(sql, limit);
  // 대시보드에서 어떤 영상이 어떻게 됐는지 볼 수 있게 남긴다.
  while (queue.length && alive.size && Date.now() < until) {
    const v = queue[0], model = await nextModel();
    if (!model) break;
    try {
      log(`${v.id} ${v.title}`);
      const lines = await extract(sql, v, model);
      queue.shift();
      sum.extracted++;
      sum.decks += lines.filter((l) => /^(새 덱|합침)/.test(l)).length;
      sum.videos.push({ id: v.id, model, lines: lines.map((l) => l.trim()) });
      lines.forEach((l) => log(`  ${l}`));
      await check(v.id, model);
    } catch (e) {
      if (!stop(e, model)) { queue.shift(); sum.failed++; sum.videos.push({ id: v.id, model, error: String(e.message).slice(0, 200) }); log(`  실패: ${e.message}`); }
    }
  }
  return sum;
}

// 구독자 수를 새로 받고, 조회수가 모자란 대기 영상을 뺀다.
export async function sortOut(sql) {
  const waiting = await sql`select v.id, v.views, v.published_at, v.channel_id, c.status = 'registered' registered from videos v join channels c on c.id = v.channel_id where v.status = 'queued'`;
  const subs = await subscribers([...new Set(waiting.map((v) => v.channel_id))]);
  for (const [id, n] of subs) await sql`update channels set subs = ${n} where id = ${id}`;
  let low = 0;
  for (const v of waiting) {
    const why = popularity({ ...v, subs: subs.get(v.channel_id) });
    if (why === 'ok' || why === 'wait') continue;
    await sql`update videos set status = 'skipped', skip_reason = ${why} where id = ${v.id} and status = 'queued'`;
    low++;
  }
  return low;
}

// 지워진 영상 정리, 유튜브 데이터 갱신, 7일 지난 덱 만료
export async function tidy(sql) {
  const live = await sql`select id from videos where status <> 'skipped'`;
  const found = new Map((await details(live.map((r) => r.id))).filter((v) => v.status.privacyStatus !== 'private').map((v) => [v.id, v]));
  const gone = live.map((r) => r.id).filter((id) => !found.has(id));
  // 유튜브 오류로 한꺼번에 빠진 것일 수 있으면 아무것도 바꾸지 않는다.
  const trust = gone.length <= Math.max(3, live.length * 0.2);
  for (const [id, v] of found) await sql`update videos set title = ${v.snippet.title}, views = ${Number(v.statistics?.viewCount ?? 0)}, fetched_at = now() where id = ${id}`;
  for (const [cid, name] of new Map([...found.values()].map((v) => [v.snippet.channelId, v.snippet.channelTitle]))) if (cid && name) await sql`update channels set name = ${name} where id = ${cid}`;
  if (trust) for (const id of gone) {
    await sql.begin(async (tx) => {
      await lock(tx);
      const rows = await tx`update deck_sources set status = 'rejected' where video_id = ${id} returning deck_id`;
      await tx`update videos set status = 'skipped', skip_reason = '삭제 또는 비공개' where id = ${id}`;
      for (const r of rows) await refresh(tx, r.deck_id);
    });
  }
  // 유튜브 데이터는 30일 넘게 보관하지 않는다.
  const old = await sql`delete from videos where status = 'skipped' and fetched_at < now() - interval '29 days' returning id`;
  // 구독자 수는 대기 영상을 고를 때만 쓴다. 대기 영상이 없는 채널은 지워서 오래된 값이 남지 않게 한다.
  await sql`update channels set subs = null where subs is not null and id not in (select channel_id from videos where status = 'queued')`;
  const expired = await sql`update decks d set status = 'expired', updated_at = now() where status in ('approved', 'pending')
    and not exists (select 1 from deck_sources s join videos v on v.id = s.video_id where s.deck_id = d.id and s.status <> 'rejected' and v.published_at > now() - ${`${7 * DAY} milliseconds`}::interval)
    returning id`;
  return { gone: trust ? gone.length : `확인 필요 ${gone.length}`, oldVideos: old.length, expiredDecks: expired.length };
}
