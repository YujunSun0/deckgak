import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placeRules } from '../src/place-rules.mjs';

test('무법자가 켜졌을 때 근접 무법자만 일렬로', () => {
  const units = [{ name: '키아나', range: 1, traits: ['무법자'] }, { name: '오로라', range: 4, traits: ['무법자'] }, { name: '아무무', range: 1, traits: ['이모코어'] }];
  const r = placeRules(units, new Set(['무법자', '이모코어']));
  assert.deepEqual(r.dive, ['키아나']);
  assert.deepEqual(r.alone, ['아무무']);
  assert.equal(r.notes.length, 2);
  assert.deepEqual(placeRules(units, new Set()).dive, []);
});
