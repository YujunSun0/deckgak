import assert from 'node:assert/strict';
import test from 'node:test';
// @ts-ignore
import { dayStart, isDue } from '../src/due.mjs';

test('하루는 한국 시간 새벽 4시부터', () => {
  const at = (s: string) => dayStart(Date.parse(s)).toISOString();
  assert.equal(at('2026-12-08T18:59:00Z'), '2026-12-07T19:00:00.000Z');
  assert.equal(at('2026-12-08T19:47:00Z'), '2026-12-08T19:00:00.000Z');
  assert.equal(at('2026-12-09T04:23:00Z'), '2026-12-08T19:00:00.000Z');
});
test('할 일이 남았을 때만 다시 실행', () => {
  const ok = { ok: true, summary: { limit: 20, analyze: { busy: [] } } }, busy = { ok: true, summary: { limit: 20, analyze: { busy: ['m'] } } }, bad = { ok: false, summary: {} }, dead = { ok: null, summary: null };
  assert.ok(isDue([]));
  assert.ok(isDue([{ ok: true, summary: { limit: 0 } }]));
  for (const r of [busy, bad, dead]) { assert.ok(isDue([r])); assert.equal(isDue([r, r]), false); assert.equal(isDue([r, ok]), false); }
  assert.equal(isDue([ok]), false);
});
