import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placeHints, placeTips } from '../src/place-tips.mjs';

test('자리 말만 고르고 "필드에 올린다"는 뜻의 배치는 뺀다', () => {
  const tips = placeTips([{ boards: [{ note: '메인 탱커 외 기물들을 2열에 배치' }, { note: '트위스티드 페이트 나오면 배치' }], steps: [{ action: '알리스타 구석 고정', reason: null }], augments: [{ reason: '뭉치는 배치라 좋음' }] }]);
  assert.deepEqual(tips, ['메인 탱커 외 기물들을 2열에 배치', '알리스타 구석 고정', '뭉치는 배치라 좋음']);
  assert.deepEqual(placeHints(tips, ['알리스타', '파이크']), { oneTank: true, corner: ['알리스타'], line: [] });
  assert.deepEqual(placeHints(['뭉치는 배치'], ['징크스']), { oneTank: false, corner: [], line: [] });
});

test('분석의 배치 팁(placement)을 먼저 쓰고, 상황 조건이 없는 것만 규칙에 쓴다', () => {
  const details = [{ placement: [
    { kind: '일렬', units: ['키아나', '이블린'], where: '앞줄 오른쪽 끝', why: '상대 딜러에게 파고듦', when: null },
    { kind: '상대 맞춤', units: ['키아나'], where: '상대 탱커 반대쪽 앞줄', why: null, when: '상대가 원탱일 때' },
    { kind: '구석', units: ['자야'], where: '뒷줄 오른쪽 구석', why: null, when: null },
  ] }];
  const tips = placeTips(details);
  assert.deepEqual(tips.slice(0, 2), ['키아나, 이블린 앞줄 오른쪽 끝 (상대 딜러에게 파고듦)', '상대가 원탱일 때: 키아나 상대 탱커 반대쪽 앞줄']);
  assert.deepEqual(placeHints(tips, ['키아나', '이블린', '자야'], details), { oneTank: false, corner: ['자야'], line: ['키아나', '이블린'] });
});
