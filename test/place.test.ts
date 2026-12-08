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
