import assert from 'node:assert/strict';
import test from 'node:test';
// @ts-ignore
import { checkSummary, midDay, nextLetter, readSchedule, update } from '../src/patchwatch.mjs';

const known = { unit: new Set(['가렌', '리 신']), trait: new Set(['펜타킬']), item: new Set(['신동 상징']), augment: new Set<string>() };
const source = ['Garen shield: 50% → 40%', 'Lee Sin Health: 1200 → 1,300', 'Fixed a bug where Sona did not cast.'];

test('원문에 없는 숫자와 모르는 이름은 뺀다', () => {
  const s = checkSummary({ title: '밸런스 패치', lead: '가렌이 약해졌어요.', changes: [
    { kind: 'unit', name: '가렌', dir: 'down', lines: ['보호막 50% → 40%', '지속 시간 6초 → 4초'] },
    { kind: 'unit', name: '리 신', dir: 'up', lines: ['체력 1,200 -> 1300 HP'] },
    { kind: 'unit', name: '없는챔프', dir: 'up', lines: ['체력 1200 → 1300'] },
    { kind: 'unit', name: '가렌', dir: 'down', lines: ['보호막 50% → 40%'] },
  ], fixes: ['소나가 스킬을 써요.', '피해가 99% 늘어요.'] }, source, known);
  assert.deepEqual(s.groups, [['챔피언', [['unit', '가렌', 'down', '보호막 50% → 40%'], ['unit', '리 신', 'up', '체력 1,200 → 1300 체력']]]]);
  assert.deepEqual(s.fixes, ['소나가 스킬을 써요.']);
  assert.equal(s.dropped.length, 2);
});
test('숫자가 섞인 첫 문장은 직접 만든다', () => {
  const s = checkSummary({ title: 'x', lead: '가렌 99% 하향', changes: [{ kind: 'unit', name: '가렌', dir: 'down', lines: ['보호막 50% → 40%'] }], fixes: [] }, source, known);
  assert.equal(s.lead, '가렌 등이 약해졌어요.');
});
test('일정, 날짜, 다음 글자', () => {
  assert.deepEqual(readSchedule(['TFT 19.2', 'December 15, 2026', '19.1', 'December 1, 2026 (Live)', '18.5', 'May 1, 2026']), [{ patch: '19.1', us: '2026-12-01' }, { patch: '19.2', us: '2026-12-15' }]);
  assert.equal(midDay('DECEMBER 8TH', '2026-12-01T19:00:00Z'), '2026-12-08');
  assert.equal(midDay('JANUARY 3RD', '2026-12-30T19:00:00Z'), '2027-01-03');
  assert.equal(midDay('HOTFIX', '2026-12-01T19:00:00Z'), null);
  assert.equal(nextLetter([{ patch: '19.1' }, { patch: '19.1b' }, { patch: '19.1c' }], '19.1'), '19.1d');
  assert.equal(nextLetter([{ patch: '19.2' }], '19.2'), '19.2b');
});
test('새 추가 패치: 수치가 바뀌면 새 패치, 버그 수정뿐이면 앞 패치에 붙인다', async () => {
  const data = { schedule: [{ patch: '19.1', us: '2026-12-01' }], midPatches: { '19.1': ['DECEMBER 2ND'] }, notes: [{ patch: '19.1', fixes: [], groups: [] }] };
  const patches = [{ patch: '19.1', from: '2026-12-01T21:00:00Z' }];
  const articles = new Map([['19.1', { published: '2026-12-01T19:00:00Z', body: '', mids: [{ title: 'DECEMBER 9TH', html: '<p>fix</p>' }, { title: 'DECEMBER 8TH', html: '<p>Garen shield: 50% → 40%</p>' }, { title: 'DECEMBER 2ND', html: '' }] }]]);
  const summarize = async (lines: string[]) => /Garen/.test(lines.join()) ? checkSummary({ title: '패치', lead: '가렌이 약해졌어요.', changes: [{ kind: 'unit', name: '가렌', dir: 'down', lines: ['보호막 50% → 40%'] }], fixes: [] }, lines, known) : checkSummary({ changes: [], fixes: ['고쳤어요.'] }, lines, known);
  const log = await update({ data, patches, ids: ['19.1'], articles, schedule: [], summarize });
  assert.equal(log.length, 2);
  assert.deepEqual(patches.map((p) => [p.patch, p.from]), [['19.1', '2026-12-01T21:00:00Z'], ['19.1b', '2026-12-08T21:00:00Z']]);
  assert.deepEqual(data.notes.map((n) => [n.patch, n.fixes]), [['19.1b', ['고쳤어요.']], ['19.1', []]]);
  assert.deepEqual(data.midPatches['19.1'].sort(), ['DECEMBER 2ND', 'DECEMBER 8TH', 'DECEMBER 9TH']);
  assert.deepEqual(await update({ data, patches, ids: ['19.1'], articles, schedule: [], summarize }), []);
});

test('공식 뉴스에서 다음 시즌 소식을 찾는다', async () => {
  const { newsItems, seasonNews } = await import('../src/patchwatch.mjs');
  const page = { blades: [{ items: [
    { title: 'Teamfight Tactics patch 19.1', publishedAt: '2026-12-01T19:00:00Z', action: { payload: { url: '/en-us/news/game-updates/teamfight-tactics-patch-19-1' } } },
    { title: 'TFT Dev: Next Set Sneak Peek', publishedAt: '2026-11-02T17:00:00Z', action: { payload: { url: '/en-us/news/dev/new-client-set-20-tease' } } },
    { title: 'TFT Set 20 Overview', publishedAt: '2026-11-17T14:00:00Z', action: { payload: { url: 'https://youtube.com/x' } } },
    { title: 'Sign In', action: { payload: { url: '/' } } },
    { title: 'Top 100 sets of 2026', publishedAt: '2026-11-01T00:00:00Z', action: { payload: { url: '/x' } } },
  ] }] };
  const items = newsItems(page);
  assert.equal(items.length, 4);
  const r = seasonNews(items, 19);
  assert.equal(r?.set, 20);
  assert.deepEqual(r.items.map((x: { at: string }) => x.at.slice(0, 10)), ['2026-11-02', '2026-11-17']);
  assert.equal(seasonNews(items, 20), null);
});
