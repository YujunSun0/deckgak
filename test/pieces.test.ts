import assert from 'node:assert/strict';
import { test } from 'node:test';
import { idolCount, instrumentCount, neighbors, placeIdol, placeInstruments } from '../src/pieces.mjs';

const steps: [number, string][] = [[3, '악기 1개, 25% 공격 속도, 5 마나'], [5, '악기 2개, 45% 공격 속도, 9 마나'], [7, '또한 10초마다 바닷바람이...']];
test('비치 팝 수에 맞는 악기 개수', () => {
  assert.deepEqual([2, 3, 4, 5, 7].map((n) => instrumentCount(steps, n)), [0, 1, 1, 2, 2]);
});
test('반 칸 밀린 줄의 이웃', () => {
  assert.deepEqual(neighbors(0, 3).map(String).sort(), ['0,2', '0,4', '1,2', '1,3'].sort());
  assert.deepEqual(neighbors(1, 3).map(String).sort(), ['0,3', '0,4', '1,2', '1,4', '2,3', '2,4'].sort());
  assert.deepEqual(neighbors(3, 6).map(String).sort(), ['2,6', '3,5'].sort());
});
test('악기는 비치 팝 챔피언 옆 빈칸에, 겹치지 않게', () => {
  const cells = [{ name: '팝1', row: 3, col: 0 }, { name: '팝2', row: 3, col: 2 }, { name: '탱', row: 0, col: 3 }];
  const out = placeInstruments(cells, 2, new Set(['팝1', '팝2']));
  assert.equal(out.length, 2);
  assert.deepEqual([out[0].row, out[0].col], [3, 1]);
  const all = [...cells, ...out].map((c) => `${c.row},${c.col}`);
  assert.equal(new Set(all).size, all.length);
});
test('지옥의 우상은 락 3명부터 앞줄 가운데', () => {
  assert.deepEqual([2, 3, 7].map(idolCount), [0, 1, 1]);
  assert.deepEqual(placeIdol([{ name: '탱', row: 0, col: 2 }]), [{ name: '지옥의 우상', row: 0, col: 3 }]);
  const full = [0, 1, 2, 3, 4, 5, 6].map((col) => ({ name: `t${col}`, row: 0, col }));
  assert.deepEqual(placeIdol(full), [{ name: '지옥의 우상', row: 1, col: 2 }]);
});
