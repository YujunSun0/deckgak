import { test } from 'node:test';
import assert from 'node:assert/strict';
import { byRise, rise, rising, riseText, viewsText } from '../lib/rising.ts';

const DAY = 86_400_000, now = Date.UTC(2026, 11, 14);
const s = (video_id: string, channel_id: string, daysAgo: number, patch = '19.1c', views = 1000) => ({ video_id, channel_id, published_at: now - daysAgo * DAY, patch, views });

test('지금 패치의 최근 영상만 센다', () => {
  const r = rise([s('a', 'x', 1), s('b', 'y', 2), s('c', 'z', 9), s('d', 'w', 1, '19.1b')], '19.1c', now);
  assert.deepEqual(r, { videos: 2, channels: 2, views: 2000 });
});

test('같은 영상은 한 번만 센다', () => {
  assert.equal(rise([s('a', 'x', 1), s('a', 'x', 1)], '19.1c', now).videos, 1);
});

test('채널 수, 영상 수, 조회수 순서로 정렬한다', () => {
  const a = { videos: 5, channels: 1, views: 9e6 }, b = { videos: 2, channels: 2, views: 10 }, c = { videos: 3, channels: 2, views: 5 };
  assert.deepEqual([a, b, c].sort(byRise), [c, b, a]);
});

test('한 채널 영상 하나는 뜬다고 보지 않는다', () => {
  assert.equal(rising({ videos: 1, channels: 1, views: 1e6 }), false);
  assert.equal(rising({ videos: 2, channels: 1, views: 0 }), true);
});

test('조회수는 만 단위로 줄인다', () => {
  assert.equal(viewsText(654_535), '65.5만');
  assert.equal(viewsText(8_728), '8,728');
  assert.equal(riseText({ videos: 3, channels: 2, views: 120_000 }), '공략 영상 3개 · 2개 채널 · 조회 12만');
});

test('새 패치 덱이 모자라면 직전 패치까지 세고 표시한다', async () => {
  const { rankRising } = await import('../lib/rising.ts');
  const a = { id: 'a', sources: [s('a1', 'x', 1, '19.2'), s('a2', 'y', 1, '19.2')] };
  const b = { id: 'b', sources: [s('b1', 'x', 2, '19.1c'), s('b2', 'y', 3, '19.1c'), s('b3', 'z', 3, '19.1c')] };
  const c = { id: 'c', sources: [s('c1', 'x', 9, '19.1c'), s('c2', 'y', 9, '19.1c')] };
  const r = rankRising([a, b, c], '19.2', '19.1c', now);
  assert.deepEqual(r.map((x) => [x.deck.id, !!x.rise.old]), [['a', false], ['b', true]]);
  const full = rankRising([a, b, c], '19.2', null, now);
  assert.deepEqual(full.map((x) => x.deck.id), ['a']);
});
