import test from 'node:test';
import assert from 'node:assert/strict';
import { claimsOf, decide } from '../src/check.mjs';

const route = (summary: string, time = '00:10') => ({ summary, all_of: [], time });
const deck = (go: object[], steps: object[] = []) => ({ deck_name: '덱', go_routes: go, stop_conditions: [], core_items: [], boards: [], augments: [], item_moves: [], steps });
const step = (action: string, time = '00:20') => ({ stage: null, action, reason: null, time });
const run = (d: ReturnType<typeof deck>, verdicts: (string | undefined)[]) => decide(d, claimsOf(d).map((c, i) => ({ ...c, verdict: verdicts[i], reason: '' })), 60);

test('모두 맞으면 승인', () => assert.equal(run(deck([route('가')], [step('나')]), ['맞음', '맞음']).decision, 'approve'));
test('일부만 틀리면 그 줄만 뺀다', () => {
  const r = run(deck([route('가')], [step('나'), step('다')]), ['맞음', '틀림', '맞음']);
  assert.equal(r.decision, 'trim');
  assert.deepEqual(r.detail.steps.map((s: { action: string }) => s.action), ['다']);
});
test('가는 조건이 다 틀리면 보류하고 내용은 그대로 둔다', () => {
  const r = run(deck([route('가')], [step('나'), step('다'), step('라')]), ['없음', '맞음', '맞음', '맞음']);
  assert.equal(r.decision, 'hold');
  assert.equal(r.detail.go_routes.length, 1);
});
test('3분의 1 넘게 틀리면 보류', () => assert.equal(run(deck([route('가')], [step('나'), step('다'), step('라')]), ['맞음', '틀림', '애매함', '맞음']).decision, 'hold'));
test('답이 빠진 항목은 맞다고 보지 않는다', () => assert.equal(run(deck([route('가')]), [undefined]).decision, 'hold'));
test('영상 길이를 넘는 시각은 뺀다', () => assert.equal(run(deck([route('가'), route('나')], [step('다'), step('라', '05:00')]), ['맞음', '맞음', '맞음', '맞음']).decision, 'trim'));
