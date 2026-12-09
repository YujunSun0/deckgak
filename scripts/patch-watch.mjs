// 공식 패치노트와 일정을 확인해 data/notes.json, data/patches.json을 고친다. 매일 자동 실행에서 돈다.
// 실행: node --env-file=.env scripts/patch-watch.mjs [--dry] [--replay 19.1c]
// --replay: 마지막 추가 패치를 모르는 척 다시 요약해 결과만 보여준다(파일은 그대로).
import { appendFile, readFile, writeFile } from 'node:fs/promises';
import { ask, BusyError, GoneError, liveModels, QuotaError } from '../src/gemini.mjs';
import { checkSummary, midDay, htmlLines, listUrl, nameTable, pageData, pageUrl, patchIds, readArticle, readSchedule, SCHEDULE, summaryPrompt, summarySchema, update } from '../src/patchwatch.mjs';

const read = async (f) => JSON.parse(await readFile(new URL(`../data/${f}`, import.meta.url), 'utf8'));
const get = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(30_000), headers: { 'User-Agent': 'deckgak-patch-watch' } }); if (!r.ok) throw new Error(`${r.status} ${u}`); return r.text(); };
const [data, patches, info, terms] = await Promise.all(['notes.json', 'patches.json', 'info.json', 'terms.json'].map(read));

const ids = patchIds(await get(listUrl));
if (!ids.length) throw new Error('공식 패치노트 목록을 읽지 못했어요. 페이지 구조가 바뀌었을 수 있어요.');
const articles = new Map();
for (const id of ids) articles.set(id, readArticle(pageData(await get(pageUrl(id)))));
const schedule = readSchedule(htmlLines(await get(SCHEDULE)));

// 영어 이름 → 사이트 이름. 라이엇 자료의 같은 ID끼리 짝짓는다.
const DD = 'https://ddragon.leagueoflegends.com/cdn';
const dd = async (lang, k) => Object.values(JSON.parse(await get(`${DD}/${terms.version}/data/${lang}/tft-${k}.json`)).data);
const label = new Map(terms.champions.map((c) => [c.id, c.label]));
const pairs = [];
for (const [k, kind] of [['champion', 'unit'], ['trait', 'trait'], ['item', 'item'], ['augments', 'augment']]) {
  const ko = new Map((await dd('ko_KR', k)).map((x) => [x.id, label.get(x.id) ?? x.name?.trim()]));
  for (const x of await dd('en_US', k)) if (x.name?.trim() && ko.get(x.id)) pairs.push([x.name.trim(), ko.get(x.id), kind]);
}
const known = { unit: new Set(info.champions.map((c) => c.name)), trait: new Set(info.traits.map((t) => t.name)), item: new Set(info.items.map((i) => i.name)), augment: new Set(info.augments.map((a) => a.name)) };

// 무료 모델을 차례로 쓴다. 한도나 혼잡이면 다음 모델로.
let models = null;
async function summarize(lines) {
  if (!lines.length) return checkSummary({}, lines, known);
  models ??= await liveModels({ lite: true });
  const prompt = summaryPrompt(lines, nameTable(lines.join('\n'), pairs));
  for (const model of [...new Set(models)]) {
    try {
      const sum = checkSummary(await ask({ model, prompt, schema: summarySchema }), lines, known);
      for (const d of sum.dropped) console.log(`  뺌: ${d}`);
      return sum;
    } catch (e) {
      if (!(e instanceof QuotaError || e instanceof BusyError || e instanceof GoneError)) throw e;
      console.log(`  ${model}: ${e.message.slice(0, 80)}`);
    }
  }
  throw new Error('모든 무료 모델을 쓸 수 없어요. 다음 실행 때 다시 해요.');
}

const replay = process.argv.includes('--replay') ? process.argv[process.argv.indexOf('--replay') + 1] : null;
if (replay) {
  const base = replay.replace(/[a-z]$/, ''), list = data.midPatches[base] ?? [], art = articles.get(base);
  const last = [...list].sort((a, b) => (midDay(b, art.published) ?? '').localeCompare(midDay(a, art.published) ?? ''))[0];
  data.midPatches[base] = list.filter((t) => t !== last);
  data.notes = data.notes.filter((n) => n.patch !== replay);
  patches.splice(patches.findIndex((p) => p.patch === replay), 1);
}
const log = await update({ data, patches, ids, articles, schedule, summarize });
console.log(log.length ? log.join('\n') : '바뀐 것 없음');
if (replay) console.log(JSON.stringify(data.notes.find((n) => n.patch === replay) ?? null, null, 1), patches.at(-1));
if (log.length && !process.argv.includes('--dry') && !replay) {
  await writeFile(new URL('../data/notes.json', import.meta.url), JSON.stringify(data, null, 1) + '\n');
  await writeFile(new URL('../data/patches.json', import.meta.url), JSON.stringify(patches, null, 1) + '\n');
}
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `### 패치노트 확인\n${log.map((l) => `- ${l}`).join('\n') || '바뀐 것 없음'}\n`);
