import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addsInfo, popularName } from '../lib/deckname.ts';

const s = (video_id: string, deck: string, day = 1, patch = '19.1c') => ({ video_id, deck, patch, published_at: Date.UTC(2026, 11, day) });

test('지금 패치 영상에서 가장 많이 쓴 이름을 쓴다', () => {
  assert.equal(popularName([s('a', '로크 오로라'), s('b', '로크 오로라'), s('c', '오로라 재즈'), s('d', '재즈 오로라', 1, '19.1b'), s('e', '재즈 오로라', 1, '19.1b'), s('f', '재즈 오로라', 1, '19.1b')], '19.1c', '재즈 오로라'), '로크 오로라');
});

test('띄어쓰기와 끝의 "덱"은 같은 이름으로 센다', () => {
  assert.equal(popularName([s('a', '알룬 오로라 덱'), s('b', '알룬오로라')], '19.1c', '매니저 아리 알룬'), '알룬 오로라');
});

test('영상 하나뿐인 이름은 바꾸지 않는다', () => {
  assert.equal(popularName([s('a', '신속 타격대 케일'), s('b', '재즈 케일')], '19.1c', '재즈 케일 원래'), '재즈 케일 원래');
});

test('같은 영상이 여러 번 나와도 한 번으로 센다', () => {
  assert.equal(popularName([s('a', '잭스 리롤'), s('a', '잭스 리롤')], '19.1c', '원래'), '원래');
});

test('영상 수가 같으면 더 최근 이름', () => {
  assert.equal(popularName([s('a', '재즈 케일', 1), s('b', '재즈 케일', 2), s('c', '신속 타격대 케일', 3), s('d', '신속 타격대 케일', 4)], '19.1c', '원래'), '신속 타격대 케일');
});

test('원래 이름의 줄임이면 원래 이름을 둔다', () => {
  assert.equal(addsInfo('잭스 리롤', '경호대 잭스 세라핀 리롤'), false);
  assert.equal(addsInfo('그브 베인', '전쟁기계 베인 그레이브즈'), false);
  assert.equal(addsInfo('제리 밸류', '재즈 제리'), false);
  assert.equal(addsInfo('로크 오로라', '재즈 오로라'), true);
  assert.equal(addsInfo('신속 타격대 케일', '재즈 케일'), true);
  assert.equal(popularName([s('a', '잭스 리롤'), s('b', '잭스 리롤')], '19.1c', '경호대 잭스 세라핀 리롤'), '경호대 잭스 세라핀 리롤');
});
