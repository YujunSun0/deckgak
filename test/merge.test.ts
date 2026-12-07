import test from 'node:test';
import assert from 'node:assert/strict';
import { compare } from '../src/merge.mjs';

const d = (deck_name: string, carry: string | null = null, play_style: string | null = null, units: string[] = []) =>
  ({ deck_name, carry, play_style, core_items: [], boards: units.length ? [{ kind: '최종', units }] : [] });
const kind = (a: object, b: object) => {
  const r = [compare(a, b)?.kind ?? null, compare(b, a)?.kind ?? null];
  assert.equal(r[0], r[1], '순서를 바꿔도 같아야 한다');
  return r[0];
};

test('어순과 표기가 달라도 같은 덱', () => {
  assert.equal(kind(d('알룬 아리 덱', '아리', '8레벨 운영'), d('아리 알룬')), 'same');
  assert.equal(kind(d('K/DA 키아나 리롤', '키아나', '2코 리롤'), d('KDA 키아나', '키아나')), 'same');
});
test('이름이 덜 자세하면 애매함', () => assert.equal(kind(d('애쉬 리롤', '애쉬', '리롤'), d('애쉬 룰루 덱', '애쉬', '2코 리롤')), 'maybe'));
test('못 알아들은 말이 섞이면 애매함', () => assert.equal(kind(d('드분 카이사 리롤', '카이사', '3코 리롤'), d('카이사 리롤', '카이사', '2코 리롤')), 'maybe'));
test('운영 방식이 다르면 다른 덱', () => assert.equal(kind(d('베인 리롤', '베인'), d('베인', '베인', '9레벨 운영')), null));
test('캐리만 같으면 다른 덱', () => assert.equal(kind(d('재즈 아리', '아리'), d('알룬 아리', '아리')), null));
test('최종 기물이 겹치면 같은 덱', () => {
  const u = ['키아나', '그라가스', '크산테', '이블린', '에코'];
  assert.equal(kind(d('꿀덱', '키아나', '리롤', u), d('키아나 그라가스', '키아나', '리롤', u)), 'same');
});
