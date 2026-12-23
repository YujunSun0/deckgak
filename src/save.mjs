import terms from '../data/terms.json' with { type: 'json' };
import { compare } from './merge.mjs';
import { patchAt } from './patch.mjs';
import info from '../data/info.json' with { type: 'json' };
import { ALIASES, ITEM_KINDS } from './aliases.ts';

const AUGMENTS = new Set(info.augments.map((a) => a.name.replace(/\s+/g, '')));

const items = new Set(terms.items);
// 줄임말·예전 이름을 공식 아이템 이름으로 바꾼다(구원 → 정령의 형상, 찬란한 구원 → 찬란한 정령의 형상, 메인 탱템 → 탱템).
export function itemName(n) {
  const t = (n ?? '').trim();
  if (items.has(t)) return t;
  if (ITEM_KINDS[t]) return ITEM_KINDS[t];
  const [, pre = '', body] = t.match(/^(찬란한 )?(.*)$/);
  const full = ALIASES[body];
  return full && items.has(pre + full) ? pre + full : t;
}
// 덱 하나의 아이템 이름을 모두 바꾼다. 바꾼 것이 있으면 true.
export function fixItems(deck) {
  let changed = false;
  const fix = (list) => list.map((n) => { const m = itemName(n); if (m !== n) changed = true; return m; });
  for (const c of deck.core_items ?? []) c.items = fix(c.items);
  for (const r of deck.go_routes ?? []) for (const c of r.all_of ?? []) if (c.type === '아이템') c.names = fix(c.names);
  return changed;
}
export const toSec = (t) => (/^\d+(:\d{1,2}){1,2}$/.test(t ?? '') ? t.split(':').reduce((s, n) => s * 60 + Number(n), 0) : null);

export function warningsOf(deck, duration) {
  const out = new Set();
  const visit = (v) => {
    if (!v || typeof v !== 'object') return;
    if ('time' in v) {
      const s = toSec(v.time);
      if (s === null || s > duration) out.add(`영상 시각 확인: ${v.time}`);
    }
    Object.values(v).forEach(visit);
  };
  visit(deck);
  const check = (n) => { if (!items.has(n) && !Object.values(ITEM_KINDS).includes(n)) out.add(`공식 목록에 없는 아이템: ${n}`); };
  deck.core_items.forEach((c) => c.items.forEach(check));
  deck.go_routes.forEach((r) => r.all_of.filter((c) => c.type === '아이템').forEach((c) => c.names.forEach(check)));
  return [...out];
}

export async function insertConditions(tx, sourceId, deck) {
  const rows = [
    ...deck.go_routes.flatMap((r, i) => (r.all_of.length ? r.all_of : [{ type: '기타', names: [], text: r.summary }])
      .map((c) => ({ kind: 'go', route_no: i + 1, type: c.type, names: c.names, text: c.text, timestamp_sec: toSec(r.time) }))),
    ...deck.stop_conditions.map((c) => ({ kind: 'stop', route_no: null, type: null, names: [], text: c.text, timestamp_sec: toSec(c.time) })),
  ];
  for (const r of rows) await tx`insert into deck_conditions (source_id, kind, route_no, type, names, text, timestamp_sec)
    values (${sourceId}, ${r.kind}, ${r.route_no}, ${r.type}, ${r.names}, ${r.text}, ${r.timestamp_sec})`;
}

// 영상 하나를 저장한다. 트랜잭션 안에서 불러야 한다.
export async function saveVideo(tx, { video: v, model, result }) {
  if (!v.channelId || !v.publishedAt) throw new Error(`${v.id}: 채널이나 올린 날짜 정보가 없습니다.`);
  await tx`select pg_advisory_xact_lock(19001)`; // 동시에 실행해도 같은 덱이 두 번 생기지 않게 한다
  const [old] = await tx`select status from videos where id = ${v.id}`;
  if (old?.status === 'done') return ['이미 저장됨'];

  await tx`insert into channels (id, name) values (${v.channelId}, ${v.channel}) on conflict (id) do update set name = excluded.name`;
  await tx`insert into videos (id, channel_id, title, published_at, duration_sec, patch, score, status, model, extracted, analyzed_at)
    values (${v.id}, ${v.channelId}, ${v.title}, ${v.publishedAt}, ${v.sec}, ${patchAt(v.publishedAt)}, ${v.score ?? null}, 'done', ${model}, ${tx.json(result)}, now())
    on conflict (id) do update set status = 'done', patch = excluded.patch, model = excluded.model, extracted = excluded.extracted, analyzed_at = now(), error = null`;

  const log = [];
  for (const deck of result.decks) {
    fixItems(deck);
    // 증강 소개 영상에서 증강 이름이 덱으로 나온 적이 있다(2026-12-13, 전방의 토대 등 4개).
    if (AUGMENTS.has(deck.deck_name?.replace(/\s+/g, ''))) { log.push(`뺌: ${deck.deck_name} (증강 이름)`); continue; }
    // 거절한 덱과, 이 영상이 이미 설명한 덱에는 합치지 않는다.
    const known = await tx`select d.id, d.name, d.status, s.detail from decks d join deck_sources s on s.deck_id = d.id
      where d.status <> 'rejected' and s.status <> 'rejected'
        and not exists (select 1 from deck_sources x where x.deck_id = d.id and x.video_id = ${v.id})`;
    const same = new Map(), maybe = new Map();
    for (const k of known) {
      const c = compare(deck, k.detail);
      if (c) (c.kind === 'same' ? same : maybe).set(k.id, { ...k, reason: c.reason });
    }
    let target = same.size === 1 ? [...same.values()][0] : null;
    if (target) {
      log.push(`합침: ${deck.deck_name} → ${target.name} (${target.reason})`);
      // 만료된 덱이 새 영상에 다시 나오면, 전에 승인한 적이 있을 때만 바로 승인 상태로 돌아온다.
      const fresh = Date.now() - Date.parse(v.publishedAt) <= 7 * 86_400_000;
      await tx`update decks d set updated_at = now(), carry = coalesce(carry, ${deck.carry}), play_style = coalesce(play_style, ${deck.play_style}),
        status = case when status = 'expired' and ${fresh}::boolean
          then case when exists (select 1 from deck_sources where deck_id = d.id and status = 'approved') then 'approved' else 'pending' end
          else status end where id = ${target.id}`;
    } else {
      [target] = await tx`insert into decks (name, carry, play_style) values (${deck.deck_name}, ${deck.carry}, ${deck.play_style}) returning id`;
      log.push(`새 덱: ${deck.deck_name}`);
    }
    for (const [id, k] of [...same, ...maybe]) {
      if (id === target.id) continue;
      const [a, b] = BigInt(id) < BigInt(target.id) ? [id, target.id] : [target.id, id];
      await tx`insert into merge_suggestions (deck_a, deck_b, reason) values (${a}, ${b}, ${k.reason}) on conflict do nothing`;
      log.push(`  합칠까? ${deck.deck_name} ↔ ${k.name} (${k.reason})`);
    }

    const [src] = await tx`insert into deck_sources (deck_id, video_id, detail, confidence, warnings)
      values (${target.id}, ${v.id}, ${tx.json(deck)}, ${deck.confidence}, ${warningsOf(deck, v.sec)}) returning id`;
    await insertConditions(tx, src.id, deck);
  }
  return log;
}
