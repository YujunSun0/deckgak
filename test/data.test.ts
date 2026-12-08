import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
// @ts-ignore
import { notes } from '../data/notes.mjs';
import { nextPatch } from '../lib/notes.ts';
// @ts-ignore
import { readBoard } from '../src/boards.mjs';
// @ts-ignore
import { sameUnit } from '../src/names.mjs';
// @ts-ignore
import { pickPatch } from '../src/riot-job.mjs';
// @ts-ignore
import { generalStats } from '../src/stats.mjs';
// @ts-ignore
import { checkChampions, checkLocal } from '../src/verify.mjs';

const load = (f: string) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));
const terms = load('terms.json');
const all = () => ({ terms: load('terms.json'), info: load('info.json'), details: load('details.json'), recipes: load('recipes.json'), patches: load('patches.json'), notes });

test('저장된 게임 정보에 빈 곳이나 어긋난 곳이 없음', () => assert.deepEqual(checkLocal(all()), []));
test('검사가 실제로 있었던 오류를 잡아냄', () => {
  const official = terms.champions.map((c: object) => ({ ...c }));
  const wrong = terms.champions.filter((c: { name: string }) => c.name !== '티버').map((c: { cost: number }) => ({ ...c, cost: Math.min(5, c.cost) }));
  assert.deepEqual(checkChampions(wrong, official).length, 5);
  const a = all();
  a.details.items['죽음의 검'].text = '';
  a.info.champions = a.info.champions.filter((c: { name: string }) => c.name !== '티버');
  const bad = checkLocal(a).join();
  assert.match(bad, /죽음의 검/);
  assert.match(bad, /티버/);
});
test('7코스트', () => assert.deepEqual(terms.champions.filter((c: { cost: number }) => c.cost === 7).map((c: { name: string }) => c.name).sort(), ['내셔 남작', '라칸', '소나', '스미치']));
test('두 아칼리와 티버를 따로 센다', () => {
  const board = (place: number, id: string) => ({ place, level: 8, traits: [], units: [[id, 2, []], ['DA_Tibbers19', 1, []]] });
  const rows = generalStats([{ boards: [board(1, 'DA_AkaliKDA19'), board(5, 'DA_Akali_TrueDamage19')] }]).filter((r: { kind: string }) => r.kind === 'unit');
  assert.deepEqual(rows.map((r: { name: string; avg_place: number }) => [r.name, r.avg_place]), [['K/DA 아칼리', 1], ['티버', 3], ['True Damage 아칼리', 5]]);
  assert.ok(readBoard(board(1, 'DA_AkaliKDA19')).star.has('아칼리'));
});
test('아칼리는 두 아칼리 모두와 같고 다른 챔피언은 이름이 같아야 함', () => {
  assert.ok(sameUnit('아칼리', 'K/DA 아칼리') && sameUnit('True Damage 아칼리', '아칼리'));
  assert.ok(!sameUnit('K/DA 아칼리', 'True Damage 아칼리'));
  const names: string[] = terms.champions.map((c: { label: string }) => c.label);
  for (const a of names) for (const b of names) assert.equal(sameUnit(a, b), a === b);
});
test('새 패치 전적이 쌓일 때까지 앞 패치를 쓴다', () => {
  const list = ['19.1', '19.1b', '19.1c'];
  assert.equal(pickPatch(new Map([['19.1b', 2000], ['19.1c', 299]]), list), '19.1b');
  assert.equal(pickPatch(new Map([['19.1b', 2000], ['19.1c', 300]]), list), '19.1c');
});
test('다음 패치 날짜는 한국 시간', () => {
  assert.deepEqual([nextPatch(Date.parse('2026-12-08T14:59:00Z'))!.dday, nextPatch(Date.parse('2026-12-08T15:00:00Z'))!.dday], ['D-8', 'D-7']);
  assert.equal(nextPatch(Date.parse('2026-12-16T03:00:00Z'))!.dday, '오늘');
  assert.equal(nextPatch(Date.parse('2026-12-17T03:00:00Z')), null);
});
