import assert from 'node:assert/strict';
import test from 'node:test';
// @ts-ignore
import { abilityText, findSet, itemText, newestSet, numbers, setNumber, traitText } from '../src/cdragon.mjs';

// 17시즌 브라이어의 실제 게임 파일 일부
const briar = {
  desc: '기본 지속 효과: 잃은 체력 @PercentMissingHealth@%당 공격 속도를 <TFTBonus>@ModifiedAS@% (%i:scaleAP%)</TFTBonus> 얻습니다.<br><br>사용 시: 대상에게 <physicalDamage>@ModifiedDamage@(%i:scaleAD%)</physicalDamage>의 물리 피해를 입힙니다. 대상이 탱커일 경우 피해량이 <TFTBonus>@PercentBonusDamage*100@%</TFTBonus> 증가합니다.',
  variables: [
    { name: 'PercentMissingHealth', value: [1, 1, 1, 1, 1, 1, 1] },
    { name: 'ADDamage', value: [3.3, 120, 180, 285, 485, 3.3, 3.3] },
    { name: 'PercentBonusDamage', value: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5] },
    { name: 'AS', value: [2, 2, 2, 2.5, 2.5, 2, 2] },
  ],
};
const spell = { mSpellCalculations: {
  ModifiedDamage: { __type: 'GameCalculation', mFormulaParts: [{ __type: 'SubPartScaledProportionalToStat', mStat: 3, mRatio: 1, mSubpart: { __type: 'NamedDataValueCalculationPart', mDataValue: 'ADDamage' } }] },
  ModifiedAS: { __type: 'GameCalculation', mPrecision: 1, mFormulaParts: [{ __type: 'SubPartScaledProportionalToStat', mRatio: 0.01, mSubpart: { __type: 'NamedDataValueCalculationPart', mDataValue: 'AS' } }] },
} };

test('스킬 설명을 1~3성 수치로 채운다', () => {
  assert.equal(abilityText(briar, spell),
    '기본 지속 효과: 잃은 체력 1%당 공격 속도를 2/2/2.5% (주문력) 얻습니다.\n사용 시: 대상에게 120/180/285(공격력)의 물리 피해를 입힙니다. 대상이 탱커일 경우 피해량이 50% 증가합니다.');
});

test('계산을 못 하는 줄은 빼고, 게임 중 정해지는 횟수는 말로 푼다', () => {
  const a = { desc: '방어력 비례 @Armor@ 피해<br>로켓 @Count@(%i:scaleAS%)발을 쏩니다.', variables: [] };
  assert.equal(abilityText(a, { mSpellCalculations: { Armor: { __type: 'GameCalculation', mFormulaParts: [{ __type: 'StatByNamedDataValueCalculationPart', mStat: 1, mDataValue: 'X' }] } } }), '로켓 공격 속도에 따라 여러 발을 쏩니다.');
});

test('시너지 단계마다 그 단계의 값을 넣는다', () => {
  const t = traitText({
    name: '도전자', desc: '아군이 공격 속도를 @TeamwideAS*100@% 얻습니다.<br><br><row>(@MinUnits@) @AS*100@% %i:scaleAS%</row><br><row>(@MinUnits@) @AS*100@% %i:scaleAS%</row>',
    effects: [{ minUnits: 2, style: 1, variables: { AS: 0.15, TeamwideAS: 0.1 } }, { minUnits: 5, style: 5, variables: { AS: 0.55, TeamwideAS: 0.1 } }],
  });
  assert.deepEqual(t, { text: '아군이 공격 속도를 10% 얻습니다.', steps: [[2, '15% 공격 속도'], [5, '55% 공격 속도']], styles: [[2, 'bronze'], [5, 'gold']], unique: false });
});

test('아이템 설명, 숫자 비교, 세트 찾기', () => {
  assert.equal(itemText({ desc: '매초 공격 속도 @AS*100@% 획득', effects: { AS: 0.07 } }).text, '매초 공격 속도 7% 획득');
  assert.equal(numbers('120/180/285(공격력), 50%'), numbers('50% 그리고 120/180/285'));
  assert.notEqual(numbers('120/180'), numbers('120/181'));
  assert.equal(setNumber('DA_AkaliKDA19'), 19);
  const data = { setData: [{ mutator: 'TFTSet19', champions: [{ apiName: 'A' }, { apiName: 'B' }] }, { mutator: 'TFTSet20_PAIRS', champions: [] }, { mutator: 'TFTSet20', champions: [{ apiName: 'C' }] }] };
  assert.equal(findSet(data, ['A', 'B'])?.mutator, 'TFTSet19');
  assert.equal(findSet(data, ['A', 'X', 'Y']), null);
  assert.equal(newestSet(data), 20);
});
