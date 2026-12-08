import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { readBoard } from '../src/boards.mjs';
import { describe, findMetas, matchMeta } from '../src/meta.mjs';
import { rankDecks } from '../src/stats.mjs';

const { champions } = JSON.parse(readFileSync(new URL('../data/terms.json', import.meta.url), 'utf8'));
const id = (n: string) => champions.find((c: { label: string }) => c.label === n).id;
const A = ['베인', '자크', '올라프', '요릭', '타릭', '파이크', '그레이브즈', '나르'], B = ['제리', '갈리오', '레오나', '문도 박사', '잭스', '바이', '바드', '누누와 윌럼프'];
const board = (units: string[], place: number) => ({ place, level: 8, units: units.map((u) => [id(u), 2, []]), traits: [] });
// 한 게임에 A 덱 2명, B 덱 2명
const games = (n: number) => Array.from({ length: n }, () => ({ band: 'MASTER+', boards: [board(A, 1), board(A, 3), board(B, 5), board(B, 7)] }));

test('닮은 배치끼리 묶고, 적게 쓰인 덱은 뺀다', () => {
  const many = games(60).flatMap((g) => g.boards.map(readBoard)), metas = findMetas(many);
  assert.deepEqual(metas.map((m) => m.boards.length), [120, 120]);
  assert.equal(findMetas(games(40).flatMap((g) => g.boards.map(readBoard))).length, 0);
  assert.deepEqual([...describe(metas[0]).final!.levels[0].units].sort(), metas[0].boards[0].units.sort());
});

test('영상 덱은 이름에 나온 챔피언을 쓰는 덱에만 잇는다', () => {
  const boards = games(60).flatMap((g) => g.boards.map(readBoard)), metas = findMetas(boards), final = { levels: [{ units: A }] };
  assert.equal(matchMeta({ name: '베인', carry: '베인' }, final, metas, boards), metas.find((m) => m.boards[0].star.has('베인')));
  assert.equal(matchMeta({ name: '카이사 베인', carry: '베인' }, final, metas, boards), null);
  assert.equal(matchMeta({ name: '베인', carry: '베인' }, null, metas, boards), null);
});

test('영상이 없어도 많이 쓰는 덱에 성적과 픽률이 나온다', () => {
  const { metas, ranked } = rankDecks(games(60), []);
  assert.equal(ranked.length, 0);
  assert.deepEqual(metas.map((m) => [m.games, m.avg_place, m.pick]).sort(), [[120, 2, 0.5], [120, 6, 0.5]]);
});
