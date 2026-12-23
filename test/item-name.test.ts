import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixItems, itemName, warningsOf } from '../src/save.mjs';

test('줄임말·예전 이름을 공식 아이템 이름으로 바꾼다', () => {
  assert.equal(itemName('구원'), '정령의 형상');
  assert.equal(itemName('찬란한 구원'), '찬란한 정령의 형상');
  assert.equal(itemName('수맹'), '수호자의 맹세');
  assert.equal(itemName('메인 탱템'), '탱템');
  assert.equal(itemName('방어 아이템'), '탱템');
  assert.equal(itemName('찬템'), '찬란한 아이템');
  assert.equal(itemName('구원의 영혼'), '구원의 영혼'); // 증강 이름은 그대로
});
test('탱템 같은 종류 말은 경고하지 않고, 증강 칸 이름은 건드리지 않는다', () => {
  const deck = { core_items: [{ champion: '가렌', items: ['메인 탱템', '구원'] }], go_routes: [{ all_of: [{ type: '증강', names: ['수맹'] }, { type: '아이템', names: ['수맹'] }] }] };
  assert.equal(fixItems(deck), true);
  assert.deepEqual(deck.core_items[0].items, ['탱템', '정령의 형상']);
  assert.deepEqual(deck.go_routes[0].all_of.map((c) => c.names[0]), ['수맹', '수호자의 맹세']);
  assert.deepEqual(warningsOf(deck, 600), []);
});
