import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// @ts-ignore
import { chance } from '../src/odds.mjs';
// @ts-ignore
import { countTraits, findSmeech, GOAL, SIZE, traitList } from '../src/synergy.mjs';

const load = (f: string) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));
const details = load('details.json'), info = load('info.json');
const champs = info.champions.map((c: { name: string; cost: number }) => ({ ...c, traits: details.champions[c.name][0].traits, locked: !!details.champions[c.name][0].unlock }));
const of = (name: string, star = 1, emblems: string[] = []) => ({ name, star, emblems, traits: champs.find((c: { name: string }) => c.name === name).traits });
type Hit = { add: string[]; drop: string[]; gold: number; traits: { name: string; count: number }[] };
// 찾은 조합을 처음부터 다시 세어 정말 9개인지 본다.
const real = (picked: string[], h: Hit, emblems: string[] = []) => {
  const keep = picked.filter((p) => !h.drop.includes(p)), units = [...keep.map((n) => of(n, 2)), ...h.add.map((n) => of(n, 1))], n = countTraits(units);
  for (const t of emblems) n.set(t, (n.get(t) ?? 0) + 1);
  assert.ok(units.length <= SIZE);
  return traitList(n, details.traits).filter((t: { rank: string | null; name: string }) => t.rank && t.rank !== 'unique' && t.name !== '콜라보').length;
};

test('같은 기물은 한 번, K/DA는 별만큼 센다', () => {
  assert.equal(countTraits([of('나르'), of('나르', 2)]).get('재주꾼'), 1);
  assert.equal(countTraits([of('니코', 3), of('릴리아', 2)]).get('K/DA'), 5);
});
test('상징은 그 시너지가 없는 기물에게만', () => {
  assert.equal(countTraits([of('나르', 1, ['재주꾼'])]).get('재주꾼'), 1);
  assert.equal(countTraits([of('나르', 1, ['락'])]).get('락'), 1);
});
test('스미치 해금: 찾은 조합이 정말 시너지 9개', () => {
  for (const picked of [[], ['나르', '올라프', '갈리오'], ['아리', '알룬', '가렌', '레오나', '크산테', '말자하']]) {
    const list: Hit[] = findSmeech(picked, champs, details.traits);
    assert.ok(list.length, picked.join());
    for (const h of list) { assert.ok(real(picked, h) >= GOAL); assert.ok(!h.add.some((n) => champs.find((c: { name: string }) => c.name === n).locked)); }
  }
});
test('나르, 올라프, 갈리오는 6명을 더하면 된다', () => assert.equal(findSmeech(['나르', '올라프', '갈리오'], champs, details.traits)[0].add.length, 6));
test('상징이 있으면 덜 넣어도 된다', () => {
  const p = ['나르', '올라프', '갈리오'], e = ['재즈', '재주꾼'];
  const [h] = findSmeech(p, champs, details.traits, { emblems: e });
  assert.ok(h.add.length < 6);
  assert.ok(real(p, h, e) >= GOAL);
});
test('자리가 꽉 차면 바꿀 기물을 알려준다', () => {
  const p = ['베인', '그레이브즈', '자크', '올라프', '요릭', '타릭', '파이크', '나르'], list: Hit[] = findSmeech(p, champs, details.traits, { locked: true });
  for (const h of list) assert.ok(real(p, h) >= GOAL);
});
test('리롤 확률: 많이 쓸수록 높고, 다 나갔으면 0', () => {
  const o = { p: 0.3, pool: 10, kinds: 22, taken: 0, gold: 30 }, a = chance(o);
  assert.ok(a[0] > a[1] && a[1] > a[2] && chance({ ...o, gold: 60 })[0] > a[0]);
  // 75칸에서 한 장 이상: 1 - (1 - 0.3/22)^75
  assert.ok(Math.abs(a[0] - (1 - (1 - 0.3 / 22) ** 75)) < 1e-6);
  assert.equal(chance({ ...o, taken: 10 })[0], 0);
});
