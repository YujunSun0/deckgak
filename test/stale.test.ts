import test from 'node:test';
import assert from 'node:assert/strict';
import { staleText } from '../lib/stale.ts';

const from = '2026-12-04T01:25:43Z', to = '2026-12-08T13:49:07Z';
test('수집이 멈추면 모은 기간과 판 수를 알린다', () => {
  assert.equal(staleText('19.1b', 3356, from, to, Date.parse('2026-12-15T00:00:00Z')),
    '지금 통계는 12월 4일~8일에 모은 19.1b 3,356판 기준이에요. 라이엇 정식 승인이 나면 매일 새로 갱신돼요.');
});
test('이틀 안에 모은 판이 있으면 안내하지 않는다', () => {
  assert.equal(staleText('19.1b', 3356, from, to, Date.parse('2026-12-09T00:00:00Z')), null);
  assert.equal(staleText('19.1b', 0, from, to, Date.parse('2026-12-15T00:00:00Z')), null);
});
test('달이 바뀌면 두 날짜에 달을 모두 적는다', () => {
  assert.match(staleText('19.2', 10, '2026-12-30T05:00:00Z', '2027-01-02T05:00:00Z', Date.parse('2027-01-10T00:00:00Z'))!, /12월 30일~1월 2일/);
});
