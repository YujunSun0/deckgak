import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fromVideo } from '../src/video-place.mjs';

const video = { cells: [{ name: '애니', row: 0, col: 3 }, { name: '타릭', row: 1, col: 0 }, { name: '봉고', row: 2, col: 1 }, { name: '애쉬', row: 3, col: 0 }, { name: '룰루', row: 3, col: 1 }, { name: '직스', row: 3, col: 6 }] };
const base = [{ name: '애니', row: 0, col: 2 }, { name: '타릭', row: 0, col: 3 }, { name: '애쉬', row: 3, col: 0 }, { name: '룰루', row: 3, col: 1 }, { name: '직스', row: 3, col: 6 }, { name: '자크', row: 0, col: 3 }];

test('겹치는 챔피언은 영상 자리, 없는 챔피언은 가까운 빈칸', () => {
  const r = fromVideo(['애니', '타릭', '애쉬', '룰루', '직스', '자크'], [video], base);
  assert.ok(r);
  const at = (n: string) => r.cells.find((c) => c.name === n);
  assert.deepEqual([at('타릭')?.row, at('타릭')?.col], [1, 0]);
  assert.deepEqual([at('자크')?.row, at('자크')?.col], [0, 4]); // 기본 자리(0,3)는 애니가 차지 → 옆 칸
  assert.deepEqual(r.pieces, [{ name: '봉고', row: 2, col: 1 }]);
  const keys = r.cells.map((c) => `${c.row},${c.col}`);
  assert.equal(new Set(keys).size, keys.length);
});
test('겹치는 챔피언이 적으면 쓰지 않는다', () => {
  assert.equal(fromVideo(['애니', '바이', '잭스', '세라핀', '나서스'], [video], []), null);
});
test('더 많이 겹치는 영상 배치를 고른다', () => {
  const other = { cells: [{ name: '애니', row: 0, col: 0 }, { name: '애쉬', row: 3, col: 3 }, { name: '룰루', row: 3, col: 4 }] };
  assert.equal(fromVideo(['애니', '타릭', '애쉬', '룰루', '직스'], [other, video], base)?.board, video);
});
