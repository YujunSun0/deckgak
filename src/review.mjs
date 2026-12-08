// F-03 검수: 승인, 수정 후 승인, 거절, 합치기, 나누기. 쓰기 함수는 트랜잭션 안에서 불러야 한다.
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { insertConditions, toSec, warningsOf } from './save.mjs';

const terms = JSON.parse(readFileSync(new URL('../data/terms.json', import.meta.url), 'utf8'));
const champs = new Set(terms.champions.map((c) => c.name));
export class UserError extends Error {}

// 승인하기 전에 확인한다. 문제가 있으면 사용자에게 보여줄 문장을 돌려준다.
export function problems(d, duration) {
  const out = [];
  const isText = (v) => typeof v === 'string' && v.trim() !== '';
  const isList = (v) => Array.isArray(v) && v.every(isText);
  const need = (ok, msg) => { if (!ok) out.push(msg); };
  const champ = (n) => need(champs.has(n), `챔피언 이름을 확인해 주세요: ${n || '(빈칸)'}`);
  const rules = {
    go_routes: (r) => {
      need(isText(r.summary), '가는 조건의 내용이 비어 있어요.');
      if (!Array.isArray(r.all_of)) return need(false, '가는 조건의 형식이 잘못됐어요.');
      r.all_of.forEach((c) => need(isText(c?.text) && isText(c?.type) && isList(c?.names), '가는 조건의 세부 조건이 비어 있어요.'));
    },
    stop_conditions: (r) => need(isText(r.text), '포기 조건의 내용이 비어 있어요.'),
    core_items: (r) => { champ(r.champion); need(isList(r.items) && r.items.length, '핵심 아이템이 비어 있어요.'); },
    boards: (r) => {
      need(['초반 빌드업', '중반', '최종'].includes(r.kind), '배치의 구분을 확인해 주세요.');
      need(r.level === null || (Number.isInteger(r.level) && r.level >= 1 && r.level <= 11), '배치의 레벨을 확인해 주세요.');
      if (!isList(r.units) || !isList(r.optional)) return need(false, '배치의 기물 형식이 잘못됐어요.');
      [...r.units, ...r.optional].forEach(champ);
    },
    augments: (r) => need(isText(r.name) && typeof r.recommend === 'boolean', '증강 이름이 비어 있어요.'),
    item_moves: (r) => { need(isText(r.when), '아이템을 옮기는 때가 비어 있어요.'); champ(r.from); champ(r.to); },
    steps: (r) => need(isText(r.action), '운영 내용이 비어 있어요.'),
  };
  if (!d || !isText(d.deck_name)) return ['덱 정보의 형식이 잘못됐어요.'];
  for (const [key, rule] of Object.entries(rules)) {
    if (!Array.isArray(d[key])) { out.push(`${key} 항목이 없어요.`); continue; }
    for (const r of d[key]) {
      if (!r || typeof r !== 'object') { out.push(`${key} 형식이 잘못됐어요.`); continue; }
      rule(r);
      const s = toSec(r.time);
      need(s !== null && s <= duration, `영상 시각을 확인해 주세요: ${r.time || '(빈칸)'} (예: 03:27)`);
    }
  }
  return [...new Set(out)];
}

export const lock = (tx) => tx`select pg_advisory_xact_lock(19001)`; // 자동 저장(save.mjs)과 겹치지 않게 한다

// 승인된 영상이 하나라도 있으면 승인, 없고 대기가 있으면 대기, 모두 거절이면 거절
export const refresh = (tx, deckId) => tx`update decks d set updated_at = now(), status = (
  select case when bool_or(status = 'approved') then 'approved' when bool_or(status = 'pending') then 'pending' else 'rejected' end
  from deck_sources where deck_id = d.id) where id = ${deckId}`;

export async function review(tx, { sourceId, decision, detail, deck }) {
  if (!['approved', 'rejected', 'pending'].includes(decision)) throw new UserError('알 수 없는 결정이에요.');
  await lock(tx);
  const [s] = await tx`select s.id, s.deck_id, s.detail, s.status, d.name, d.carry, d.play_style, v.duration_sec
    from deck_sources s join decks d on d.id = s.deck_id join videos v on v.id = s.video_id where s.id = ${sourceId} for update of s, d`;
  if (!s) throw new UserError('이미 없어진 항목이에요. 새로고침해 주세요.');
  const before = { name: s.name, carry: s.carry, play_style: s.play_style, detail: s.detail };
  const after = structuredClone(before);
  if (decision === 'approved') {
    if (detail) after.detail = detail;
    if (deck) {
      const text = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);
      Object.assign(after, { name: text(deck.name), carry: text(deck.carry), play_style: text(deck.play_style) });
    }
    const bad = problems(after.detail, s.duration_sec);
    if (!after.name) bad.push('덱 이름이 비어 있어요.');
    if (after.carry && after.carry !== before.carry && !champs.has(after.carry)) bad.push(`캐리 이름을 확인해 주세요: ${after.carry}`);
    if (bad.length) throw new UserError(bad.join('\n'));
  }
  const edited = !isDeepStrictEqual(before, after);
  if (edited) {
    await tx`update decks set name = ${after.name}, carry = ${after.carry}, play_style = ${after.play_style} where id = ${s.deck_id}`;
    await tx`update deck_sources set detail = ${tx.json(after.detail)}, warnings = ${warningsOf(after.detail, s.duration_sec)} where id = ${s.id}`;
    await tx`delete from deck_conditions where source_id = ${s.id}`;
    await insertConditions(tx, s.id, after.detail);
  }
  await tx`update deck_sources set status = ${decision} where id = ${s.id}`;
  const label = decision === 'pending' ? 'reopened' : edited ? 'edited' : decision;
  await tx`insert into reviews (deck_id, source_id, before, after, decision)
    values (${s.deck_id}, ${s.id}, ${tx.json(before)}, ${edited ? tx.json(after) : null}, ${label})`;
  await refresh(tx, s.deck_id);
  return label;
}

const pair = (a, b) => (BigInt(a) < BigInt(b) ? [a, b] : [b, a]);

export async function markDifferent(tx, { a, b }) {
  const [x, y] = pair(a, b);
  await tx`update merge_suggestions set status = 'different' where deck_a = ${x} and deck_b = ${y}`;
}

// gone의 영상을 모두 keep으로 옮기고 gone을 지운다.
export async function merge(tx, { keep, gone }) {
  if (keep === gone) throw new UserError('같은 덱이에요.');
  await lock(tx);
  const decks = await tx`select id from decks where id in (${keep}, ${gone}) for update`;
  if (decks.length < 2) throw new UserError('이미 합쳐졌거나 없어진 덱이에요. 새로고침해 주세요.');
  const shared = await tx`select 1 from deck_sources x join deck_sources y on x.video_id = y.video_id where x.deck_id = ${keep} and y.deck_id = ${gone}`;
  if (shared.length) throw new UserError('한 영상에서 따로 설명한 덱이라 합칠 수 없어요.');
  await tx`update deck_sources set deck_id = ${keep} where deck_id = ${gone}`;
  await tx`update reviews set deck_id = ${keep} where deck_id = ${gone}`;
  await tx`update decks k set carry = coalesce(k.carry, g.carry), play_style = coalesce(k.play_style, g.play_style)
    from decks g where k.id = ${keep} and g.id = ${gone}`;
  // 없어지는 덱의 병합 후보를 남는 덱으로 옮긴다.
  await tx`insert into merge_suggestions (deck_a, deck_b, reason, status)
    select least(o, ${keep}::bigint), greatest(o, ${keep}::bigint), reason, status
    from (select case when deck_a = ${gone}::bigint then deck_b else deck_a end o, reason, status from merge_suggestions
      where ${gone}::bigint in (deck_a, deck_b)) t where o <> ${keep}::bigint
    on conflict do nothing`;
  await tx`delete from decks where id = ${gone}`;
  await refresh(tx, keep);
}

// 잘못 합쳐진 영상 하나를 새 덱으로 떼어낸다.
export async function split(tx, { sourceId }) {
  await lock(tx);
  const [s] = await tx`select s.id, s.deck_id, s.detail, (select count(*)::int from deck_sources where deck_id = s.deck_id) n
    from deck_sources s where s.id = ${sourceId} for update`;
  if (!s) throw new UserError('이미 없어진 항목이에요. 새로고침해 주세요.');
  if (s.n < 2) throw new UserError('영상이 하나뿐인 덱은 나눌 수 없어요.');
  const [d] = await tx`insert into decks (name, carry, play_style) values (${s.detail.deck_name}, ${s.detail.carry}, ${s.detail.play_style}) returning id`;
  await tx`update deck_sources set deck_id = ${d.id} where id = ${s.id}`;
  await tx`update reviews set deck_id = ${d.id} where source_id = ${s.id}`;
  const [a, b] = pair(s.deck_id, d.id);
  await tx`insert into merge_suggestions (deck_a, deck_b, reason, status) values (${a}, ${b}, '직접 나눔', 'different')`;
  await refresh(tx, s.deck_id);
  await refresh(tx, d.id);
}

export async function load(sql) {
  const sources = await sql`select s.id, s.deck_id, s.detail, s.warnings, s.status, s.check_result,
      d.name, d.carry, d.play_style, d.status deck_status, (select count(*)::int from deck_sources x where x.deck_id = d.id) sources,
      v.id video_id, v.title, v.published_at, v.duration_sec, c.name channel
    from deck_sources s join decks d on d.id = s.deck_id join videos v on v.id = s.video_id join channels c on c.id = v.channel_id
    order by v.published_at desc, v.id, s.id`;
  // 한 영상이 따로 설명한 덱끼리는 합칠 수 없으므로 묻지 않는다.
  const pairs = await sql`select m.deck_a a, m.deck_b b, m.reason from merge_suggestions m
    join decks x on x.id = m.deck_a join decks y on y.id = m.deck_b
    where m.status = 'pending' and x.status <> 'rejected' and y.status <> 'rejected'
      and not exists (select 1 from deck_sources p join deck_sources q on p.video_id = q.video_id where p.deck_id = m.deck_a and q.deck_id = m.deck_b)
    order by m.deck_a, m.deck_b`;
  // 자동 점검 채점: 점검을 통과한 항목을 그대로 승인했으면 맞은 것, 고치거나 거절했으면 틀린 것
  const [grade] = await sql`select count(*)::int total, count(*) filter (where r.decision = 'approved')::int correct
    from deck_sources s join lateral (select decision from reviews where source_id = s.id and decision <> 'reopened' order by id desc limit 1) r on true
    where s.check_result->>'decision' in ('approve', 'trim')`;
  return { sources, pairs, grade };
}
