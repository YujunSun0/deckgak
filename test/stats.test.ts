import assert from 'node:assert/strict';
import test from 'node:test';
// @ts-ignore
import { generalStats } from '../src/stats.mjs';

const board = (place: number, items: string[]) => ({ place, level: 8, traits: [], units: [['DA_Kaisa19', 2, items]] });
test('아이템 3개 묶음은 순서와 상관없이 세고 도적의 장갑은 뺀다', () => {
  const a = ['DA_GuinsoosRageblade', 'DA_InfinityEdge', 'DA_LastWhisper'];
  const rows = generalStats([{ boards: [board(1, a), board(3, [...a].reverse()), board(2, a.slice(0, 2)), board(8, ['DA_ThiefsGloves', ...a.slice(0, 2)])] }]);
  const { sets } = rows.find((r: { kind: string; name: string }) => r.kind === 'unit' && r.name === '카이사').extra;
  assert.deepEqual(sets, [{ items: ['구인수의 격노검', '무한의 대검', '최후의 속삭임'], games: 2, avg: 2 }]);
});
