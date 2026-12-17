import test from 'node:test';
import assert from 'node:assert/strict';
import { groupOf, parseStat, chipOn, statList, statValue } from '../lib/item-groups.ts';

const recipes = { '피바라기': ['B.F. 대검', '음전자 망토'] };
const parts = new Set(['B.F. 대검', '음전자 망토']);
const g = (name: string, icon: string, text = '') => groupOf({ name, icon: `tft-item/${icon}.png` }, recipes, parts, text);
test('공식 ID와 설명으로 아이템 종류를 나눈다', () => {
  assert.equal(g('피바라기', 'DA_Bloodthirster'), 'made');
  assert.equal(g('B.F. 대검', 'DA_BFSword'), 'part');
  assert.equal(g('비전 마법사 상징', 'DA_Arcanist19_Emblem'), 'emblem');
  assert.equal(g('찬란한 피바라기', 'DA_Bloodthirster_Radiant'), 'radiant');
  assert.equal(g('프리즘 크라운가드', 'DA_CrownguardRadiant'), 'radiant');
  assert.equal(g('죽음의 저항', 'DA_Artifact_DeathsDefiance'), 'artifact');
  assert.equal(g('승천의 부적', 'DA_Item_Artifact_TalismanOfAscension'), 'artifact');
  assert.equal(g('아이템 제거기', 'DA_Consumable_ItemRemover'), 'consumable');
  assert.equal(g('앙코르', 'DA_IonicSpark19_GreaterEncore', '…\n소모품: 이 아이템은 사용하면 사라집니다.'), 'consumable');
  assert.equal(g('바드의 여행자 나팔', 'DA_Bard19_UniqueItem'), 'trait');
  assert.equal(g('지크의 전령', 'DA_ZekesHerald'), 'support');
});
test('능력치를 읽어 칸별 값과 글을 만든다', () => {
  const s = parseStat('공격력 +15% · 주문력 +15% · 마법 저항력 +20 · 체력 +300 · 모든 피해 흡혈 +20%');
  assert.deepEqual(s, { 공격력: 15, 주문력: 15, '마법 저항력': 20, 체력: 300, '모든 피해 흡혈': 20 });
  assert.equal(statValue('ad', s), 15);
  assert.equal(statValue('tank', s), 50);
  assert.equal(statValue('crit', s), 0);
  const chips = statList('공격력 +15% · 체력 +300 · 마나 재생 +1');
  assert.deepEqual(chips, ['공격력 +15%', '체력 +300', '마나 재생 +1']);
  assert.deepEqual(chips.map((c) => chipOn('tank', c)), [false, true, false]);
  assert.equal(chipOn('mana', '마나 재생 +1'), true);
  assert.equal(chipOn('', '공격력 +15%'), false);
});
