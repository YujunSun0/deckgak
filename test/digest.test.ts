import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildUps, coreItems, goRoutes, stepPlan, type DigestSource } from '../lib/digest.ts';

const src = (id: string, d: Partial<DigestSource['detail']>): DigestSource => ({
  video_id: id, channel: id, detail: { go_routes: [], stop_conditions: [], core_items: [], boards: [], steps: [], ...d },
});
const go = (summary: string, ...names: string[]) => ({ summary, all_of: [{ names }] });

test('핵심 템은 챔피언마다 많이 나온 3개와 대체템으로 묶는다', () => {
  const r = coreItems([
    src('a', { core_items: [{ champion: '세라핀', items: ['쇼진의 창', '모렐로노미콘', '공허의 지팡이'] }] }),
    src('b', { core_items: [{ champion: '세라핀', items: ['모렐로노미콘', '공허의 지팡이', '라바돈의 죽음모자'] }, { champion: '문도 박사', items: ['가고일 돌갑옷'] }] }),
    src('c', { core_items: [{ champion: '세라핀', items: ['모렐로노미콘', '쇼진의 창', '찬란한 대천사의 지팡이'] }] }),
  ]);
  assert.deepEqual(r.main.map((x) => [x.champion, x.videos, x.best, x.other]), [['세라핀', 3, ['모렐로노미콘', '쇼진의 창', '공허의 지팡이'], ['라바돈의 죽음모자']]]);
  assert.deepEqual(r.rest.map((x) => x.champion), ['문도 박사']);
});

test('캐리와 덱 이름 챔피언은 한 곳만 말해도 맨 앞에, 재료는 3신기에서 뺀다', () => {
  const r = coreItems([
    src('a', { core_items: [{ champion: '그웬', items: ['푸른 파수꾼'] }, { champion: '징크스', items: ['구인수의 격노검', '곡궁'] }] }),
    src('b', { core_items: [{ champion: '그웬', items: ['이온 충격기'] }, { champion: '알리스타', items: ['거인의 허리띠'] }] }),
  ], { keep: ['징크스'], parts: new Set(['곡궁', '거인의 허리띠']) });
  assert.deepEqual(r.main.map((x) => [x.champion, x.best, x.other]), [['징크스', ['구인수의 격노검'], ['곡궁']], ['그웬', ['푸른 파수꾼', '이온 충격기'], []]]);
  assert.deepEqual(r.rest, []);
});

test('한 영상에서 같은 챔피언이 두 번 나와도 한 번만 센다', () => {
  const r = coreItems([src('a', { core_items: [{ champion: '잭스', items: ['피바라기'] }, { champion: '잭스', items: ['피바라기', '거인의 결의'] }] })]);
  assert.deepEqual(r.main.map((x) => [x.videos, x.best]), [[1, ['피바라기', '거인의 결의']]]);
});

test('이러면 간다는 여러 영상이 같이 말한 조건의 문장 3개를 고른다', () => {
  const r = goRoutes([
    src('a', { go_routes: [go('잭스 일찍', '잭스'), go('교환의 장', '교환의 장')] }),
    src('b', { go_routes: [go('잭스와 쇼진', '잭스', '쇼진의 창')] }),
    src('c', { go_routes: [go('잭스 쇼진 또', '쇼진의 창', '잭스'), go('맵이 좋을 때')] }),
  ]);
  assert.deepEqual(r.top.map((x) => x.summary), ['잭스와 쇼진', '잭스 일찍', '교환의 장']);
  assert.deepEqual(r.rest.map((x) => x.summary), ['잭스 쇼진 또', '맵이 좋을 때']);
  assert.deepEqual(r.chips, [{ name: '잭스', videos: 3 }, { name: '쇼진의 창', videos: 2 }]);
});

test('빌드업은 단계마다 가장 많이 겹치는 배치 하나', () => {
  const b = (kind: string, ...units: string[]) => ({ kind, level: 6, units, optional: [], note: null });
  const list = [b('중반', '잭스', '바드'), b('중반', '잭스', '나서스', '세라핀'), b('중반', '잭스', '나서스', '세라핀', '케넨'), b('초반 빌드업', '케넨')];
  const r = buildUps(list);
  assert.deepEqual(r.top, [list[1], list[3]]);
  assert.equal(r.rest.length, 2);
});

test('운영 순서는 단계가 가장 많은 영상, 같으면 최신', () => {
  const st = (n: number) => Array.from({ length: n }, (_, i) => ({ stage: `${i + 2}-1`, action: '할 일', reason: null }));
  const r = stepPlan([src('a', { steps: st(1) }), src('b', { steps: st(4) }), src('c', { steps: st(5) }), src('d', {})]);
  assert.equal(r.main?.video_id, 'c');
  assert.deepEqual(r.rest.map((s) => s.video_id), ['a', 'b']);
  assert.equal(stepPlan([src('a', { steps: st(3) }), src('b', { steps: st(3) })]).main?.video_id, 'a');
  assert.equal(stepPlan([src('a', { steps: st(1) }), src('b', { steps: st(2) })]).main?.video_id, 'b');
});
