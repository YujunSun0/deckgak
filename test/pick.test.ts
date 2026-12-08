import test from 'node:test';
import assert from 'node:assert/strict';
import { pick } from '../src/collect.mjs';
const rows = (n: number, registered: boolean) => Array.from({ length: n }, (_, i) => ({ id: `${registered}${i}`, registered }));
const count = (r: number, o: number) => { const p = pick([...rows(r, true), ...rows(o, false)]); return [p.filter((x: { registered: boolean }) => x.registered).length, p.length, new Set(p).size]; };
test('등록 15 + 새 채널 5', () => assert.deepEqual(count(30, 30), [15, 20, 20]));
test('한쪽이 모자라면 다른 쪽이 쓴다', () => { assert.deepEqual(count(0, 30), [0, 20, 20]); assert.deepEqual(count(30, 2), [18, 20, 20]); assert.deepEqual(count(3, 4), [3, 7, 7]); });
