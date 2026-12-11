import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixName, toCells } from '../src/board-read.mjs';

const names = ['갈리오', '신드라', '세라핀', '리 신', '트위스티드 페이트', '애니', '미스 포츈'];
test('이름표 글자를 공식 이름으로', () => {
  assert.equal(fixName('갈리오', names), '갈리오');
  assert.equal(fixName('칼리오', names), '갈리오'); // 초성 하나 다름
  assert.equal(fixName('세라핀 (...)', names), '세라핀');
  assert.equal(fixName('리신', names), '리 신');
  assert.equal(fixName('봉고', names), '봉고');
  assert.equal(fixName('트페', names), '트위스티드 페이트');
  assert.equal(fixName('미포', names), '미스 포츈');
  assert.equal(fixName('럭스', names), null);
  assert.equal(fixName('', names), null);
});
test('상자 좌표로 칸 계산, 2·4줄은 반 칸 밀림', () => {
  // 판: 위 100, 왼쪽 0, 아래 500, 오른쪽 750 → 칸 너비 100, 줄 높이 100
  const at = (row: number, col: number) => { const x = col * 100 + (row % 2) * 50; return [100 + row * 100 + 10, x + 10, 100 + row * 100 + 90, x + 90]; };
  const units = [[0, 0], [1, 0], [1, 6], [3, 3], [2, 6]].map(([r, c]) => ({ name: `${r}${c}`, box: at(r, c), items: [] }));
  assert.deepEqual(toCells([100, 0, 500, 750], units).map((c) => [c.row, c.col]), [[0, 0], [1, 0], [1, 6], [3, 3], [2, 6]]);
});
