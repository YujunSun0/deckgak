import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placeHints, placeTips } from '../src/place-tips.mjs';

test('자리 말만 고르고 "필드에 올린다"는 뜻의 배치는 뺀다', () => {
  const tips = placeTips([{ boards: [{ note: '메인 탱커 외 기물들을 2열에 배치' }, { note: '트위스티드 페이트 나오면 배치' }], steps: [{ action: '알리스타 구석 고정', reason: null }], augments: [{ reason: '뭉치는 배치라 좋음' }] }]);
  assert.deepEqual(tips, ['메인 탱커 외 기물들을 2열에 배치', '알리스타 구석 고정', '뭉치는 배치라 좋음']);
  assert.deepEqual(placeHints(tips, ['알리스타', '파이크']), { oneTank: true, corner: ['알리스타'] });
  assert.deepEqual(placeHints(['뭉치는 배치'], ['징크스']), { oneTank: false, corner: [] });
});
