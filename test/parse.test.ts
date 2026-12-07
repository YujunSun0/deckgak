import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { canMake, createParser, search } from '../src/parse.ts';

const terms = JSON.parse(readFileSync(new URL('../data/terms.json', import.meta.url), 'utf8'));
const recipes = JSON.parse(readFileSync(new URL('../data/recipes.json', import.meta.url), 'utf8'));
const parse = createParser(terms);
const u = (name: string, count: number | null = null, star: number | null = null) => ({ name, count, star });

test('기본 예시', () => assert.deepEqual(parse('대검 장갑 눈물, 비에고 2장, 2-5'), {
  items: ['B.F. 대검', '연습용 장갑', '여신의 눈물'], units: [u('비에고', 2)], stage: '2-5', unknown: [] }));
test('붙여 쓴 수량과 성', () => assert.deepEqual(parse('키아나4장 직스2성').units, [u('키아나', 4), u('직스', null, 2)]));
test('우리말 수량', () => assert.deepEqual(parse('니코 세 장 릴리아 두장').units, [u('니코', 3), u('릴리아', 2)]));
test('띄어 쓴 이름', () => assert.deepEqual(parse('트위스티드 페이트 2장, 리 신').units, [u('트위스티드 페이트', 2), u('리 신')]));
test('완성 이름이 재료보다 우선', () => assert.deepEqual(parse('무한의 대검 대검').items, ['무한의 대검', 'B.F. 대검']));
test('같은 재료 여러 개', () => assert.deepEqual(parse('대검 2개 활활 활').items, ['B.F. 대검', 'B.F. 대검', '곡궁']));
test('조사와 군더더기', () => { const r = parse('구인수랑 드븐이 있는데 무슨 덱 가지?'); assert.deepEqual([r.items, r.units, r.unknown], [['구인수의 격노검'], [u('드레이븐')], []]); });
test('한 글자 챔피언은 단어가 같을 때만', () => { assert.deepEqual(parse('진짜 멜론').units, []); assert.deepEqual(parse('진 멜 2성').units, [u('진'), u('멜', null, 2)]); });
test('조사처럼 끝나는 이름', () => assert.deepEqual(parse('조이 바이 유미').units, [u('조이'), u('바이'), u('유미')]));
test('스테이지를 수량으로 착각하지 않음', () => { const r = parse('비에고 3-2'); assert.deepEqual([r.units, r.stage], [[u('비에고')], '3-2']); });
test('모르는 말은 알려줌', () => assert.deepEqual(parse('대검 뿅뿅').unknown, ['뿅뿅']));
test('말하듯 쓴 문장', () => { const r = parse('구인수 나왔고 직스 2성인데 3-2'); assert.deepEqual([r.items, r.units, r.unknown], [['구인수의 격노검'], [u('직스', null, 2)], []]); });
test('빗금이 든 이름', () => assert.deepEqual([parse('KDA상징 니코 5장').items, parse('대검/장갑').items], [['K/DA 상징'], ['B.F. 대검', '연습용 장갑']]));
test('빈 입력', () => assert.deepEqual(parse('  '), { items: [], units: [], stage: null, unknown: [] }));
test('모든 공식 이름을 알아들음', () => {
  for (const c of terms.champions) assert.equal(parse(c.name).units[0]?.name, c.name);
  for (const i of terms.items) assert.deepEqual(parse(i).items, [i]);
});
test('초성 검색', () => { const n = terms.champions.map((c: { name: string }) => c.name); assert.equal(search('ㅂㅇㄱ', n)[0], '비에고'); assert.ok(search('키', n).includes('키아나')); assert.deepEqual(search('', n), []); });
test('재료를 중복해서 쓰지 않음', () => {
  assert.ok(canMake(['B.F. 대검', '연습용 장갑'], ['무한의 대검'], recipes));
  assert.ok(!canMake(['B.F. 대검', '연습용 장갑', '여신의 눈물'], ['무한의 대검', '정의의 손길'], recipes));
  assert.ok(canMake(['무한의 대검', '여신의 눈물', '연습용 장갑'], ['무한의 대검', '정의의 손길'], recipes));
});
