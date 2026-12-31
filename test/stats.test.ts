import assert from 'node:assert/strict';
import test from 'node:test';
// @ts-ignore
import { generalStats, videoCore, videoFit, videoFinal, FIT } from '../src/stats.mjs';

const board = (place: number, items: string[]) => ({ place, level: 8, traits: [], units: [['DA_Kaisa19', 2, items]] });
test('아이템 3개 묶음은 순서와 상관없이 세고 도적의 장갑은 뺀다', () => {
  const a = ['DA_GuinsoosRageblade', 'DA_InfinityEdge', 'DA_LastWhisper'];
  const rows = generalStats([{ boards: [board(1, a), board(3, [...a].reverse()), board(2, a.slice(0, 2)), board(8, ['DA_ThiefsGloves', ...a.slice(0, 2)])] }]);
  const { sets } = rows.find((r: { kind: string; name: string }) => r.kind === 'unit' && r.name === '카이사').extra;
  assert.deepEqual(sets, [{ items: ['구인수의 격노검', '무한의 대검', '최후의 속삭임'], games: 2, avg: 2 }]);
});

// 블라디미르 스미치(645): 19.2b 영상은 바드·누누 구성인데, 19.1b 전적에서는 클래식 진 배치가 붙었던 일
const vlad = [
  { boards: [{ level: 9, units: ['블라디미르', '쓰레쉬', '스미치', '바이', '잭스', '바드', '크산테', '멜', '누누와 윌럼프'] }] },
  { boards: [{ level: null, units: ['직스', '스미치'] }, { level: 9, units: ['블라디미르', '바드', '쓰레쉬', '스미치', '바이', '누누와 윌럼프', '크산테', '럭스', '나서스'] }] },
  { boards: [{ level: 9, units: ['블라디미르', '바드', '쓰레쉬', '스미치', '바이', '누누와 윌럼프', '나서스', '사미라'] }] },
  { boards: [{ level: 9, units: ['블라디미르', '스미치', '멜', '바이', '바드', '갈리오', '누누와 윌럼프', '에코', '럭스'] }] },
  { boards: [{ level: 9, units: ['블라디미르', '쓰레쉬', '스미치', '바이', '멜', '바드', '잭스', '누누와 윌럼프'] }] },
  { boards: [{ level: 10, units: ['블라디미르', '쓰레쉬', '스미치', '멜', '바드', '잭스', '갈리오', '크산테'] }] },
  { boards: [{ level: null, units: ['레넥톤', '타릭', '트리스타나', '직스', '카서스', '나르', '신드라', '누누와 윌럼프'] }] },
];
const jin = { levels: [{ level: 9, games: 1141, units: ['스미치', '진', '쓰레쉬', '블라디미르', '루시안', '갈리오', '나서스', '크산테', '멜'] }], core: [], flex: [], cluster: 2362 };

test('영상 공통 기물은 후반 배치 2개 이상, 절반 이상에 나온 것만 센다', () => {
  const core = videoCore(vlad);
  assert.deepEqual(new Set(core.units), new Set(['블라디미르', '스미치', '바드', '바이', '누누와 윌럼프', '쓰레쉬', '멜']));
  assert.equal(core.level, 9);
  assert.equal(videoCore(vlad.slice(0, 1)), null, '후반 배치가 하나뿐이면 판단하지 않는다');
});

test('영상 구성과 많이 다른 전적 배치표는 영상 기준 배치표로 바꾼다', () => {
  const core = videoCore(vlad);
  assert.ok(videoFit(jin, core) < FIT);
  const f = videoFinal(core);
  assert.equal(f.levels[0].level, 9);
  assert.equal(f.levels[0].units.length, 9);
  assert.ok(!f.levels[0].units.includes('진'));
  assert.ok(f.levels[0].units.includes('바드'));
  assert.equal(f.video, 7);
  const same = { ...jin, levels: [{ level: 9, games: 50, units: f.levels[0].units }] };
  assert.equal(videoFit(same, core), 1);
});
