import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseModels, MODELS } from '../src/gemini.mjs';

const all = ['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3-flash-preview'].map((n) => `models/${n}`);

test('분석 모델은 정해 둔 3개를 그대로 쓴다', () => {
  assert.deepEqual(chooseModels(all), MODELS);
});

test('없어진 모델 자리는 배치 그림 읽기 몫(3.7, 3.5)이 아닌 모델로 채운다', () => {
  const left = all.filter((n) => !n.endsWith('3.6-flash')).concat('models/gemini-3.4-flash');
  assert.deepEqual(chooseModels(left), ['gemini-3.8-flash', 'gemini-3-flash-preview', 'gemini-3.4-flash']);
});
