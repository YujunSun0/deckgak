import assert from 'node:assert/strict';
import { test } from 'node:test';
import { place } from '../src/place.mjs';

const u = (name: string, range: number, role: string, items = 0) => ({ name, range, role, items });
test('탱커는 앞, 원거리는 뒤, 캐리는 구석', () => {
  const at = new Map(place([u('탱', 1, 'APTank', 3), u('탱2', 1, 'ADTank'), u('근딜', 1, 'ADFighter', 3), u('캐리', 5, 'ADCarry', 3), u('보조', 4, 'APCaster')]).map((c) => [c.name, c]));
  assert.equal(at.get('탱')!.row, 0);
  assert.equal(at.get('근딜')!.row, 1);
  assert.deepEqual([at.get('캐리')!.row, at.get('캐리')!.col], [3, 0]);
  assert.equal(at.get('보조')!.row, 3);
});
test('기물이 한쪽에 몰려도 자리가 겹치거나 빠지지 않는다', () => {
  for (const list of [Array.from({ length: 11 }, (_, i) => u(`t${i}`, 1, 'APTank')), Array.from({ length: 11 }, (_, i) => u(`r${i}`, 4, 'APCaster', 3))]) {
    const out = place(list);
    assert.equal(new Set(out.map((c) => `${c.row},${c.col}`)).size, 11);
    assert.ok(out.every((c) => c.col >= 0 && c.col <= 6 && c.row >= 0 && c.row <= 3));
  }
});

test('영상 자리 말: 앞줄 탱커 하나, 구석 고정', () => {
  const list = [u('탱', 1, 'APTank', 3), u('탱2', 1, 'ADTank'), u('근딜', 1, 'ADFighter'), u('알리스타', 1, 'APTank')];
  const one = place(list, { oneTank: true, corner: [] });
  assert.deepEqual(one.filter((c) => c.row === 0).map((c) => c.name), ['탱']);
  const at = place(list, { oneTank: false, corner: ['알리스타'] }).find((c) => c.name === '알리스타')!;
  assert.deepEqual([at.row, at.col], [0, 0]);
});

test('무법자는 앞줄 오른쪽 끝에 일렬로', async () => {
  const { place } = await import('../src/place.mjs');
  const units = [{ name: '탱', range: 1, role: 'ADTank', items: 0 }, { name: '키아나', range: 1, role: 'ADFighter', items: 3 }, { name: '이블린', range: 1, role: 'APFighter', items: 0 }, { name: '딜', range: 4, role: 'APCaster', items: 3 }];
  const cells = place(units, { oneTank: false, corner: [], dive: ['키아나', '이블린'] });
  const at = (n: string) => { const c = cells.find((x) => x.name === n)!; return [c.row, c.col]; };
  assert.deepEqual(at('키아나'), [0, 6]);
  assert.deepEqual(at('이블린'), [0, 5]);
  const keys = cells.map((c) => `${c.row},${c.col}`);
  assert.equal(new Set(keys).size, keys.length);
});
test('이모코어 아무무 둘레는 비운다', async () => {
  const { place } = await import('../src/place.mjs');
  const { neighbors } = await import('../src/pieces.mjs');
  const units = ['아무무', '탱1', '탱2', '탱3'].map((name) => ({ name, range: 1, role: 'APTank', items: 0 }));
  const cells = place(units, { oneTank: false, corner: [], alone: ['아무무'] });
  const a = cells.find((c) => c.name === '아무무')!;
  const ring = new Set(neighbors(a.row, a.col).map(String));
  assert.ok(cells.every((c) => c === a || !ring.has(String([c.row, c.col]))));
});
test('원탱일 때 이모코어 아무무가 그 한 명의 탱커', async () => {
  const { place } = await import('../src/place.mjs');
  const units = [{ name: '갈리오', range: 1, role: 'APTank', items: 1 }, { name: '아무무', range: 1, role: 'APTank', items: 3 }, { name: '크산테', range: 1, role: 'ADTank', items: 0 }];
  const cells = place(units, { oneTank: true, corner: [], alone: ['아무무'] });
  assert.deepEqual(cells.filter((c) => c.row === 0).map((c) => c.name), ['아무무']);
});
