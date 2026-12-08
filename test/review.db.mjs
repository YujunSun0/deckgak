// 실제 DB에서 시험하고 모두 취소한다. 실행: npm run test:db
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { sql } from '../src/db.mjs';
import { saveVideo } from '../src/save.mjs';
import { checkVideo } from '../src/collect.mjs';
import { load, markDifferent, merge, review, split, UserError } from '../src/review.mjs';

after(() => sql.end({ timeout: 5 }));
const deck = (deck_name, carry) => ({ deck_name, carry, play_style: '리롤', confidence: 0.9,
  go_routes: [{ summary: '요약', all_of: [{ type: '기물', names: [carry], text: '많이 모음' }], time: '00:10' }],
  stop_conditions: [], core_items: [], boards: [], augments: [], item_moves: [], steps: [] });
const video = (id, decks) => ({ model: 't', result: { decks }, video: { id, channelId: 'test-ch', channel: '시험', title: id, publishedAt: new Date().toISOString(), sec: 60 } });

// 시험용 영상 2개: t1(덱 x, y), t2(덱 z)
const run = (name, fn) => test(name, async () => {
  class Undo extends Error {}
  await sql.begin(async (tx) => {
    await saveVideo(tx, video('t1', [deck('시험가', '니달리'), deck('시험나', '알리스타')]));
    await saveVideo(tx, video('t2', [deck('시험다', '쉬바나')]));
    const rows = await tx`select s.id, s.deck_id, s.detail from deck_sources s where video_id in ('t1', 't2') order by s.id`;
    const deckOf = async (d) => (await tx`select * from decks where id = ${d}`)[0];
    await fn(tx, rows, deckOf);
    throw new Undo();
  }).catch((e) => { if (!(e instanceof Undo)) throw e; });
});

run('승인, 거절, 되돌리기', async (tx, [x], deckOf) => {
  assert.equal(await review(tx, { sourceId: x.id, decision: 'approved', detail: x.detail }), 'approved');
  assert.equal((await deckOf(x.deck_id)).status, 'approved');
  await review(tx, { sourceId: x.id, decision: 'rejected' });
  assert.equal((await deckOf(x.deck_id)).status, 'rejected');
  assert.equal(await review(tx, { sourceId: x.id, decision: 'pending' }), 'reopened');
  assert.equal((await deckOf(x.deck_id)).status, 'pending');
});
run('수정하면 조건도 바뀌고 전후가 남음', async (tx, [x], deckOf) => {
  const detail = structuredClone(x.detail);
  detail.go_routes[0].all_of[0].text = '고친 내용';
  assert.equal(await review(tx, { sourceId: x.id, decision: 'approved', detail, deck: { name: '새 이름', carry: '니달리', play_style: '' } }), 'edited');
  assert.equal((await deckOf(x.deck_id)).name, '새 이름');
  assert.deepEqual((await tx`select text from deck_conditions where source_id = ${x.id}`).map((r) => r.text), ['고친 내용']);
  const [r] = await tx`select * from reviews where source_id = ${x.id}`;
  assert.equal(r.before.detail.go_routes[0].all_of[0].text, '많이 모음');
  assert.equal(r.after.detail.go_routes[0].all_of[0].text, '고친 내용');
});
run('잘못된 이름과 시각은 승인 안 됨', async (tx, [x]) => {
  const detail = structuredClone(x.detail);
  detail.boards.push({ kind: '최종', level: 8, units: ['없는챔피언'], optional: [], note: null, time: '09:99' });
  await assert.rejects(review(tx, { sourceId: x.id, decision: 'approved', detail }), (e) => e instanceof UserError && /없는챔피언/.test(e.message) && /09:99/.test(e.message));
});
run('합치고 다시 나누기', async (tx, [x, y, z], deckOf) => {
  await tx`insert into merge_suggestions values (${y.deck_id}, ${z.deck_id}, '이유', 'different')`;
  await review(tx, { sourceId: z.id, decision: 'approved' });
  await merge(tx, { keep: x.deck_id, gone: z.deck_id });
  assert.equal(await deckOf(z.deck_id), undefined);
  assert.equal((await deckOf(x.deck_id)).status, 'approved');
  assert.equal((await tx`select 1 from merge_suggestions where deck_a = ${x.deck_id} and deck_b = ${y.deck_id}`).length, 1);
  assert.equal((await tx`select 1 from reviews where source_id = ${z.id}`).length, 1);
  await split(tx, { sourceId: z.id });
  assert.equal((await deckOf(x.deck_id)).status, 'pending');
  const [s] = await tx`select deck_id from deck_sources where id = ${z.id}`;
  assert.equal((await deckOf(s.deck_id)).status, 'approved');
});
run('한 영상의 두 덱은 합칠 수 없고 후보에도 안 나옴', async (tx, [x, y]) => {
  await tx`insert into merge_suggestions values (${x.deck_id}, ${y.deck_id}, '이유')`;
  await assert.rejects(merge(tx, { keep: x.deck_id, gone: y.deck_id }), UserError);
  assert.ok(!(await load(tx)).pairs.some((p) => p.a === x.deck_id));
});
run('다른 덱이라고 하면 다시 안 물음', async (tx, [x, , z]) => {
  await tx`insert into merge_suggestions values (${x.deck_id}, ${z.deck_id}, '이유')`;
  assert.ok((await load(tx)).pairs.some((p) => p.a === x.deck_id));
  await markDifferent(tx, { a: z.deck_id, b: x.deck_id });
  assert.ok(!(await load(tx)).pairs.some((p) => p.a === x.deck_id));
});

run('자동 점검: 켜기 전에는 승인하지 않고, 켜면 통과한 것만 승인', async (tx, [x, y]) => {
  const fake = Object.assign((...a) => tx(...a), { begin: (fn) => fn(tx) });
  const ask = async () => ({ verdicts: [{ id: 1, verdict: '맞음', reason: '' }, { id: 2, verdict: '틀림', reason: '다름' }] });
  assert.deepEqual(await checkVideo(fake, 't1', 'm', { ask }), { approve: 1, trim: 0, hold: 1 });
  const all = await tx`select status, check_result->>'decision' d from deck_sources where video_id = 't1' order by id`;
  assert.deepEqual(all.map((r) => [r.status, r.d]), [['pending', 'approve'], ['pending', 'hold']]);
  await tx`update deck_sources set check_result = null where video_id = 't1'`;
  await checkVideo(fake, 't1', 'm', { ask, autoApprove: true });
  const st = await tx`select id, status from deck_sources where video_id = 't1' order by id`;
  assert.deepEqual(st.map((r) => r.status), ['approved', 'pending']);
});
