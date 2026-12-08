import assert from 'node:assert/strict';
import test from 'node:test';
// @ts-ignore
import { checkPassword, checkToken, makeToken } from '../src/session.mjs';

const P = 'correct-horse', now = Date.parse('2026-12-08T00:00:00Z');
test('비밀번호가 맞을 때만, 설정이 없거나 짧으면 항상 거절', () => {
  assert.ok(checkPassword(P, P));
  for (const [a, b] of [['x', P], ['', ''], ['1234567', '1234567'], [null, P], [P, undefined]]) assert.equal(checkPassword(a, b), false);
});
test('로그인 확인표: 14일, 고치거나 비밀번호를 바꾸면 무효', () => {
  const t = makeToken(P, now);
  assert.ok(checkToken(t, P, now + 13 * 86_400_000));
  assert.equal(checkToken(t, P, now + 15 * 86_400_000), false);
  assert.equal(checkToken(t, 'new-password', now), false);
  assert.equal(checkToken(t.replace(/^\d/, '9'), P, now), false);
  for (const bad of ['', undefined, '9999999999999', '9999999999999.', 'x.y', makeToken('', now)]) assert.equal(checkToken(bad, P, now), false);
  assert.equal(checkToken(makeToken('', now), '', now), false);
});
