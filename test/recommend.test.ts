import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { make, recommend, recommendAll, recommendStat } from '../src/recommend.mjs';
const recipes = JSON.parse(readFileSync(new URL('../data/recipes.json', import.meta.url), 'utf8'));
const now = Date.parse('2026-12-08T00:00:00Z');
const cond = (type: string, names: string[], text = names.join()) => ({ type, names, text });
const deck = (id: number, all_of: object[], o: { days?: number; patch?: string; core?: object[] } = {}) => ({ id, name: `덱${id}`, final: null, sources: [{ published_at: new Date(now - (o.days ?? 0) * 864e5), patch: o.patch ?? 'p',
  detail: { go_routes: [{ summary: '', all_of, time: '00:01' }], core_items: o.core ?? [], boards: [], steps: [] } }] });
const go = (s: object, ...decks: object[]) => recommend({ items: [], units: [], stage: null, ...s }, decks, { recipes, patch: 'p', now }).map((x: { deck: { id: number } }) => x.deck.id);
const u = (name: string, count: number | null = null, star: number | null = null) => ({ name, count, star });

test('재료를 두 번 쓰지 않는다', () => assert.deepEqual(make(['B.F. 대검', '연습용 장갑', '여신의 눈물'], ['무한의 대검', '정의의 손길'], recipes), ['무한의 대검']));
test('아이템과 기물이 맞는 덱을 먼저', () => assert.deepEqual(go({ items: ['B.F. 대검', '연습용 장갑'], units: [u('비에고')] },
  deck(1, [cond('기물', ['아리'])]), deck(2, [cond('아이템', ['무한의 대검']), cond('기물', ['비에고'])])), [2]));
test('7일 지난 덱은 뺀다', () => assert.deepEqual(go({ units: [u('비에고')] }, deck(1, [cond('기물', ['비에고'])], { days: 8 })), []));
test('여럿 중 하나면 되는 조건', () => assert.deepEqual(go({ items: ['B.F. 대검', '연습용 장갑'] }, deck(1, [cond('아이템', ['B.F. 대검', '쇠사슬 조끼', '여신의 눈물', '연습용 장갑'], '시작 아이템 중 2개 이상')]), deck(2, [cond('아이템', ['무한의 대검', '죽음의 검'], '무한의 대검 또는 죽음의 검')])).length, 2));
test('최신 영상이 먼저', () => assert.deepEqual(go({ units: [u('비에고')] }, deck(1, [cond('기물', ['비에고'])], { days: 5 }), deck(2, [cond('기물', ['비에고'])], { days: 1 })), [2, 1]));
test('이전 패치는 뒤로', () => assert.deepEqual(go({ units: [u('비에고')] }, deck(1, [cond('기물', ['비에고'])], { patch: 'old' }), deck(2, [cond('기물', ['비에고'])], { days: 3 })), [2, 1]));
test('맞는 게 없으면 빈 목록', () => { assert.deepEqual(go({ units: [u('아리')] }, deck(1, [cond('기물', ['비에고'])])), []); assert.deepEqual(go({}, deck(1, [cond('기물', ['비에고'])])), []); });
test('AP템처럼 이름 없는 조건', () => assert.deepEqual(go({ items: ['여신의 눈물'] }, deck(1, [cond('아이템', [], 'AD템')]), deck(2, [cond('아이템', [], 'AP템')])), [2]));
test('2성 조건은 3장이면 맞음', () => assert.deepEqual(go({ units: [u('직스', 3)] }, deck(1, [cond('기물', ['직스'], '직스 3성')]), deck(2, [cond('기물', ['직스'], '직스 2성')])), [2, 1]));
test('시점이 지난 경로는 낮춘다', () => { const d = deck(1, [cond('기물', ['비에고'], '2-1 이전에 비에고')]); assert.equal(recommend({ items: [], units: [u('비에고')], stage: '3-2' }, [d], { recipes, patch: 'p', now })[0].fit < 0.7, true); });
test('증강 조건만 있는 덱은 같은 조건이면 뒤로', () => assert.deepEqual(go({ items: ['무한의 대검'] }, deck(1, [cond('증강', ['가'])], { core: [{ champion: '비에고', items: ['무한의 대검'] }] }), deck(2, [cond('아이템', ['무한의 대검'])])), [2, 1]));
test('포함 N개 이상은 이름 하나로 다 맞다고 보지 않는다', () => { const [h] = recommend({ items: ['구인수의 격노검'], units: [u('비에고')], stage: null }, [deck(1, [cond('아이템', ['구인수의 격노검'], '구인수의 격노검 포함 AD 완제템 3개 이상'), cond('기물', ['비에고'])])], { recipes, patch: 'p', now }); assert.equal(h.met.length, 1); assert.equal(h.partly.length, 1); });
test('부족한 조건이 있는 덱은 최신이어도 아래로', () => assert.deepEqual(go({ units: [u('비에고')] }, deck(1, [cond('기물', ['비에고']), cond('아이템', ['무한의 대검'])]), deck(2, [cond('기물', ['비에고'])], { days: 5 })), [2, 1]));
test('상징은 AP, AD 재료로 치지 않는다', () => { const ap = deck(1, [cond('아이템', [], 'AP템')]), ad = deck(2, [cond('아이템', [], 'AD템')]); for (const i of Object.keys(recipes).filter((x) => /상징$/.test(x))) assert.deepEqual(go({ items: [i] }, ap, ad), []); });
test('한 덱에 조건이 여럿이면 부족한 것 없는 조건을 고른다', () => {
  const d = deck(1, [cond('기물', ['비에고']), cond('아이템', ['무한의 대검'])]);
  (d.sources[0].detail.go_routes as object[]).push({ summary: '', all_of: [cond('기물', ['비에고', '아리'], '비에고 또는 아리')], time: '00:02' });
  assert.equal(recommend({ items: [], units: [u('비에고')], stage: null }, [d], { recipes, patch: 'p', now })[0].missing.length, 0);
});

const meta = (id: string, core: string[], o: object = {}) => ({ id, name: id, carry: core[0], stat: {}, sources: [], items: [{ champion: core[0], items: ['무한의 대검'] }], emblems: [], late: false, adjusted: 4.5,
  final: { core, flex: [['올라프', 70]], cluster: 100, levels: [{ games: 100, units: core }] }, ...o });
const st = (s: object, ...d: object[]) => recommendStat({ items: [], units: [], stage: null, ...s }, d, { recipes });
test('전적 기준: 고른 기물을 많이 쓰는 덱', () => assert.deepEqual(st({ units: [u('나르'), u('올라프')] }, meta('m1', ['아리']), meta('m2', ['베인', '나르'])).map((h) => h.deck.id), ['m2']));
test('전적 기준: 하나만 고르면 딱 이 각이라고 하지 않는다', () => assert.equal(st({ units: [u('베인')] }, meta('m1', ['베인']))[0].fit < 0.8, true));
test('전적 기준: 재료로 만들 수 있는 템을 본다', () => { const [h] = st({ items: ['B.F. 대검', '연습용 장갑'], units: [u('나르')] }, meta('m1', ['베인', '나르'])); assert.equal(h.met.length, 2); });
test('합친 목록: 같은 덱은 한 번, 부족한 덱보다 전적 기준이 먼저', () => {
  const v = deck(1, [cond('기물', ['비에고']), cond('아이템', ['무한의 대검'])]);
  const both = { ...meta('m1', ['비에고']), sources: v.sources };
  const r = recommendAll({ items: [], units: [u('비에고')], stage: null }, [both, v], { recipes, patch: 'p', now });
  assert.deepEqual(r.map((h: { deck: { id: unknown } }) => h.deck.id), ['m1', 1]);
  assert.equal(r[0].route, null);
});
