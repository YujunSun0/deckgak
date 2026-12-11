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

test('덱 이름의 챔피언을 모두 쓴 전적만 닮은 전적으로 센다', () => {
  // 드레이븐만 보면 앞라인이 같은 다른 묶음(베인)이 더 많지만, 카이사까지 쓴 전적은 드레이븐 묶음에 있다.
  const b = (units: string[]) => ({ units, star: new Map(units.map((u) => [u, 2])) });
  const vayne = Array.from({ length: 6 }, () => b(['드레이븐', '베인', '브라움', '나르', '올라프']));
  const draven = Array.from({ length: 4 }, () => b(['드레이븐', '카이사', '브라움', '나르', '올라프']));
  const metas = [{ boards: vayne }, { boards: draven }];
  const final = { levels: [{ units: ['드레이븐', '카이사', '브라움', '나르', '올라프'] }] };
  assert.equal(matchMeta({ name: '카이사 드레이븐', carry: '드레이븐' }, final, metas, [...vayne, ...draven]), metas[1]);
});
