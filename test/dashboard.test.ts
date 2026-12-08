import assert from 'node:assert/strict';
import test from 'node:test';
// @ts-ignore
import { tierChanges } from '../src/changes.mjs';
// @ts-ignore
import { isDay, today } from '../src/dashboard.mjs';

test('티어표에서 달라진 것만', () => {
  const d = (id: string, tier: string | null) => ({ id, name: `덱${id}`, tier, avg_place: 4 });
  assert.deepEqual(tierChanges([d('1', 'A'), d('2', 'B'), d('3', 'C')], [d('1', 'S'), d('2', 'B'), d('4', null)]), {
    moved: [{ name: '덱1', from: 'A', to: 'S', avgFrom: 4, avg: 4 }], added: [{ name: '덱4', tier: null, avg: 4 }], gone: [{ name: '덱3', tier: 'C' }],
  });
});
test('날짜는 한국 시간이고 형식을 확인한다', () => {
  assert.equal(today(Date.parse('2026-12-08T15:00:00Z')), '2026-12-09');
  assert.deepEqual(['2026-12-08', '2026-99-99', "x'", null].map(isDay), [true, false, false, false]);
});
