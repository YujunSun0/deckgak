import assert from 'node:assert/strict';
import { test } from 'node:test';
import { guessName, guessWord } from '../src/name-guess.ts';

const names = ['드레이븐', '비에고', '소나', '카이사', '신속타격대', '징크스', '알리스타', '아리', '비치 팝', '트위스티드 페이트', 'K/DA 아칼리', '전쟁기계', '베인'];
const as = (n: string) => guessName(n, names).map((g) => g.as);
test('줄임말, 받침 오타, 운영 말을 모르는 말로 버리지 않는다', () => {
  assert.deepEqual(guessWord('드븐', names), { word: '드븐', as: '드레이븐', how: 'alias' });
  assert.deepEqual(guessWord('드븓', names), { word: '드븓', as: '드레이븐', how: 'typo' });
  assert.equal(guessWord('Rush10', names).how, 'play');
  assert.equal(guessWord('신타', names).as, '신속타격대');
  assert.equal(guessWord('5아이오닉', names).as, 'Ionic Spark');
  assert.equal(guessWord('뷁', names).how, 'unknown');
});
test('앞부분 줄임은 오타보다 먼저 본다: 알리는 아리가 아니라 알리스타', () => {
  assert.deepEqual(guessWord('알리', names), { word: '알리', as: '알리스타', how: 'short' });
});
test('띄어쓰기, 붙여 쓰기, 리롤·덱 꼬리, 상징 앞말', () => {
  assert.deepEqual(as('드븓 비에고'), ['드레이븐', '비에고']);
  assert.deepEqual(as('7비치팝'), ['비치 팝']);
  assert.deepEqual(as('비치 팝 일라오이'), ['비치 팝', null]);
  assert.deepEqual(as('재즈 트위스티드 페이트'), [null, '트위스티드 페이트']);
  assert.deepEqual(as('KDA리롤'), ['K/DA']);
  assert.deepEqual(as('비치팝 아칼리'), ['비치 팝', 'K/DA 아칼리']);
  assert.deepEqual(as('4전기 베인'), ['전쟁기계', '베인']);
});
