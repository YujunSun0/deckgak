// 사이트의 게임 정보가 공식 자료와 같은지 검사한다. 실행: npm run verify
// 매일 자동으로도 돌고, 다른 점이 있으면 실패해서 메일이 온다.
import { readFileSync } from 'node:fs';
import { midPatches, notes, schedule } from '../data/notes.mjs';
import { checkChampions, checkLocal, checkTraits } from '../src/verify.mjs';

const load = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));
const terms = load('terms.json'), info = load('info.json'), details = load('details.json'), patches = load('patches.json');
const get = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(30_000) }); if (!r.ok) throw new Error(`${r.status} ${u}`); return r; };
const page = async (u) => JSON.parse((await (await get(u)).text()).match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s)[1]).props.pageProps.page;
const text = (html) => html.replace(/<(style|script)[\s\S]*?<\/\1>/g, '').replace(/<\/?(li|p|h\d|div|br|td|tr|ul)\b[^>]*>/g, '\n').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').split('\n').map((l) => l.trim()).filter(Boolean);
const DD = 'https://ddragon.leagueoflegends.com', TFT = 'https://teamfighttactics.leagueoflegends.com';
let fail = 0;
async function check(title, fn) {
  let bad;
  try { bad = await fn(); } catch (e) { bad = [`확인하지 못함: ${e.message}`]; }
  console.log(`${bad.length ? '✕' : '✔'} ${title}`);
  for (const b of bad) console.log(`   - ${b}`);
  fail += bad.length;
}
const version = (await (await get(`${DD}/api/versions.json`)).json())[0];
const dd = async (k) => Object.values((await (await get(`${DD}/cdn/${version}/data/ko_KR/tft-${k}.json`)).json()).data);

await check('저장된 자료끼리 맞음', () => checkLocal({ terms, info, details, recipes: load('recipes.json'), notes, patches }));
await check(`라이엇 챔피언 이름과 코스트 (${version})`, async () => checkChampions(terms.champions, await dd('champion')));
await check('라이엇 아이템, 시너지, 증강 이름', async () => {
  const bad = [];
  for (const [k, ours] of [['item', info.items], ['trait', info.traits], ['augments', info.augments]]) {
    const a = new Set(ours.map((x) => x.name)), b = new Set((await dd(k)).map((x) => x.name?.trim()).filter(Boolean));
    for (const n of b) if (!a.has(n)) bad.push(`빠진 이름: ${n}`);
    for (const n of a) if (!b.has(n)) bad.push(`공식에 없는 이름: ${n}`);
  }
  return bad;
});
await check('공식 세트 소개의 시너지와 챔피언', async () => checkTraits(text(await (await get(`${TFT}/ko-kr/news/media/tft-set-19-prismatic-tour-overview/`)).text()), terms, details));
await check('공식 패치노트를 모두 요약함', async () => {
  const bad = [], html = await (await get(`${TFT}/en-us/news/game-updates/`)).text();
  const ids = [...new Set([...html.matchAll(/teamfight-tactics-patch-(\d+)-(\d+)/g)].filter((m) => Number(m[1]) >= 19).map((m) => `${m[1]}.${m[2]}`))];
  if (!ids.length) bad.push('패치노트 목록을 읽지 못함');
  for (const id of ids) {
    if (!notes.some((n) => n.patch === id)) bad.push(`새 패치: ${id}`);
    const p = await page(`${TFT}/en-us/news/game-updates/teamfight-tactics-patch-${id.replace('.', '-')}/`);
    const mids = p.blades.filter((b) => /mid-patch/i.test(b.title ?? '')).flatMap((b) => b.characters.flatMap((c) => c.changes.map((x) => x.title)));
    if (midPatches[id]?.length && !mids.length) bad.push(`${id} 추가 패치를 읽지 못함`);
    for (const t of mids) if (t && !midPatches[id]?.includes(t.trim().toUpperCase())) bad.push(`${id}에 새 추가 패치: ${t}`);
  }
  return bad;
});
await check('공식 패치 일정', async () => {
  const lines = text(await (await get('https://support.riotgames.com/en-us/tft/events/patch-schedule-teamfight-tactics')).text()), bad = [];
  const found = new Map();
  lines.forEach((l, i) => { const m = l.match(/^(?:TFT )?(\d+\.\d+)$/), d = m && Date.parse(`${lines[i + 1]?.replace(/\(.*/, '')} UTC`); if (d) found.set(m[1], new Date(d).toISOString().slice(0, 10)); });
  for (const { patch, us } of schedule) if (found.get(patch) !== us) bad.push(`${patch}: 우리 ${us}, 공식 ${found.get(patch) ?? '없음'}`);
  for (const [p, d] of found) if (Number(p.split('.')[0]) >= 19 && !schedule.some((s) => s.patch === p)) bad.push(`일정에 없는 패치: ${p} ${d}`);
  return bad;
});
await check('스킬 설명이 지금 패치보다 최신', () => {
  const now = patches.filter((p) => Date.parse(p.from) <= Date.now()).at(-1);
  // 자료를 가져온 사이트가 새 수치를 반영할 시간을 하루 준다.
  return Date.now() > Date.parse(now.from) + 86_400_000 && Date.parse(details.at) < Date.parse(now.from) ? [`${now.patch} 이후 다시 받지 않음: node scripts/build-details.mjs`] : [];
});
console.log(fail ? `\n다른 점 ${fail}개` : '\n모두 공식 자료와 같습니다.');
if (fail) process.exitCode = 1;
