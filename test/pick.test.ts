import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-ignore
import { byViews, pick, popularity } from '../src/queue.mjs';
const rows = (n: number, registered: boolean) => Array.from({ length: n }, (_, i) => ({ id: `${registered}${i}`, registered }));
const count = (r: number, o: number, limit = 20) => { const p = pick([...rows(r, true), ...rows(o, false)], limit); return [p.filter((x: { registered: boolean }) => x.registered).length, p.length, new Set(p).size]; };
test('등록 채널 몫 75%', () => { assert.deepEqual(count(30, 30), [15, 20, 20]); assert.deepEqual(count(200, 200, 100), [75, 100, 100]); });
test('한쪽이 모자라면 다른 쪽이 쓴다', () => { assert.deepEqual(count(0, 30), [0, 20, 20]); assert.deepEqual(count(30, 2), [18, 20, 20]); assert.deepEqual(count(3, 4), [3, 7, 7]); });
test('조회수와 구독자 기준', () => {
  const now = Date.parse('2026-12-09T00:00:00Z'), ago = (h: number) => new Date(now - h * 3_600_000);
  const v = (views: number, subs: number | null, h: number, registered = false) => popularity({ views, subs, published_at: ago(h), registered }, now);
  assert.deepEqual([v(5000, 20000, 60), v(500, 20000, 10), v(500, 20000, 60), v(9000, 300, 10), v(12000, 300, 60), v(9000, null, 60), v(10, 0, 60, true)], ['ok', 'wait', '조회수 부족', '작은 채널', 'ok', 'ok', 'ok']);
  const list = [{ id: 'a', views: 10000, published_at: ago(24) }, { id: 'b', views: 30000, published_at: ago(120) }, { id: 'c', views: 10000, published_at: ago(5) }];
  assert.deepEqual(list.sort(byViews).map((x) => x.id), ['b', 'c', 'a']);
});
