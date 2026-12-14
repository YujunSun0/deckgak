import { test } from 'node:test';
import assert from 'node:assert/strict';
import { josa, routeText } from '../lib/text.ts';

test('은/는은 받침으로 고른다', () => {
  assert.equal(josa('잭스 리롤', '은', '는'), '잭스 리롤은');
  assert.equal(josa('재즈 아리', '은', '는'), '재즈 아리는');
  assert.equal(josa('K/DA', '은', '는'), 'K/DA는');
});

test('가는 조건 요약을 문장으로 바꾼다', () => {
  assert.equal(routeText('잭스가 잡혔을 때'), '잭스가 잡혔을 때 가요.');
  assert.equal(routeText('초반에 연승을 했거나 골드가 넉넉할 때 진입한다.'), '초반에 연승을 했거나 골드가 넉넉할 때 가요.');
});

test('"때 진입"도 "때 가요"로', () => {
  assert.equal(routeText('약속된 보호 증강을 획득했을 때 진입.'), '약속된 보호 증강을 획득했을 때 가요.');
});
