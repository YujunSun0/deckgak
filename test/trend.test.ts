import assert from 'node:assert/strict';
import test from 'node:test';
// @ts-ignore
import { spread, trend } from '../src/trend.mjs';

test('기복: 1등 아니면 8등이면 크고, 가운데 등수가 많으면 적다', () => {
  assert.equal(spread([60, 10, 5, 5, 5, 5, 10, 60]), 'swing');
  assert.equal(spread([5, 10, 30, 50, 50, 30, 10, 5]), 'steady');
  assert.equal(spread([25, 25, 25, 25, 25, 25, 25, 25]), null);
  assert.equal(spread([40, 0, 0, 0, 0, 0, 0, 40]), null, '판 수 부족');
});
const T = Date.parse('2026-12-08T03:00:00Z'), boards = (n: number, at: number) => Array.from({ length: n }, () => ({ at }));
const old = T - 72 * 3_600_000;
test('흐름: 최근 이틀 픽률이 크게 늘면 up, 줄면 down, 비슷하면 null', () => {
  const all = [...boards(2000, old), ...boards(2000, T)], go = (a: number, b: number) => trend([...boards(a, old), ...boards(b, T)], all).dir;
  assert.equal(go(50, 150), 'up');
  assert.equal(go(150, 50), 'down');
  assert.equal(go(100, 110), null);
  assert.equal(go(5, 9), null, '적은 판의 우연');
});
test('흐름: 앞 기간 전적이 적으면 판단하지 않는다', () => {
  const r = trend(boards(300, T), [...boards(500, old), ...boards(3000, T)]);
  assert.deepEqual([r.dir, r.from], [null, null]);
  assert.equal(trend([{}], [{}, {}]), null);
});
test('흐름: 날짜는 한국 시간', () => assert.deepEqual(trend(boards(40, Date.parse('2026-12-07T15:30:00Z')), boards(400, Date.parse('2026-12-07T15:30:00Z'))).days, [{ day: '2026-12-08', pick: 0.1, games: 40 }]));
// @ts-ignore
import { readNotices } from '../src/notice.mjs';
test('서버 공지: 한국어로, 끝난 점검은 뺀다', () => {
  const m = (id: number, status: string, archive: string | null) => ({ id, maintenance_status: status, archive_at: archive, titles: [{ locale: 'ko_KR', content: '점검 안내' }], updates: [{ id: 1, publish: true, updated_at: '2026-12-08T00:00:00Z', translations: [{ locale: 'en_US', content: 'x' }, { locale: 'ko_KR', content: '6시부터' }] }] });
  const now = Date.parse('2026-12-08T12:00:00Z');
  assert.deepEqual(readNotices({ maintenances: [m(1, 'scheduled', '2026-12-09T01:00:00Z'), m(2, 'complete', null), m(3, 'in_progress', '2026-12-08T01:00:00Z')], incidents: [] }, now), [{ id: '1-1', kind: '점검 예정', text: '6시부터' }]);
  assert.deepEqual(readNotices(null), []);
});
