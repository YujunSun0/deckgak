// 매일 실행. 실행: node scripts/cdragon-watch.mjs [--dry]
// 1) CommunityDragon(게임 파일)에 지금 시즌 자료가 있으면 스킬·시너지·아이템 설명을 그 자료로 바꾼다.
//    처음 바꿀 때는 지금 글과 숫자가 모두 같은 항목만 바꾼다. 한 번 바뀐 항목은 그 뒤로 패치마다 게임 파일을 따른다.
// 2) 시험 서버(pbe)에 새 시즌이 나오면 data/next-season.json에 챔피언과 시너지를 적고, GitHub에 알린다.
import { appendFile, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { BASE, abilityText, findSet, getJson, itemText, newestSet, numbers, setNumber, traitText } from '../src/cdragon.mjs';

const dry = process.argv.includes('--dry');
const read = async (f) => JSON.parse(await readFile(f, 'utf8'));
const { champions: ours } = await read('data/terms.json');
const ids = ours.map((c) => c.id), current = Math.max(...ids.map(setNumber).filter((n) => n));
const details = await read('data/details.json');
const from = (details.from ??= { champions: [], traits: [], items: [] }); // 게임 파일로 바꾼 항목
const report = { set: current, live: '없음', switched: 0, updated: 0, kept: 0, next: null };

const live = await getJson(`${BASE}/latest/cdragon/tft/ko_kr.json`);
const set = findSet(live, ids);
let changed = false;
// 바꿀지 정한다. 이미 바꾼 항목이면 그대로 따르고, 처음이면 숫자가 같을 때만 바꾼다.
function adopt(kind, key, oldText, newText) {
  if (!newText) return false;
  const mine = from[kind].includes(key);
  if (!mine && numbers(oldText) !== numbers(newText)) { report.kept++; return false; }
  if (!mine) { from[kind].push(key); report.switched++; }
  if (oldText !== newText) { report.updated++; changed = true; }
  return true;
}

if (set) {
  report.live = set.mutator;
  const byId = new Map(set.champions.map((c) => [c.apiName, c]));
  for (const { id, name, label } of ours) {
    const c = byId.get(id);
    if (!c) continue;
    const bin = await getJson(`${BASE}/latest/game/characters/${id.toLowerCase()}.cdtb.bin.json`).catch(() => null);
    const spell = Object.entries(bin ?? {}).find(([k, v]) => /Spell$/.test(k) && v?.mSpell?.mSpellCalculations)?.[1]?.mSpell;
    const text = abilityText(c.ability, spell);
    // 이름이 같은 챔피언(아칼리 둘)은 label 항목을 바꾸고, 이름 항목은 아래에서 다시 묶는다.
    const e = details.champions[label]?.[0];
    if (e && adopt('champions', label, e.text, text)) Object.assign(e, { text, skill: c.ability.name || e.skill });
  }
  for (const { name, label } of ours) if (name !== label) details.champions[name] = ours.filter((o) => o.name === name).map((o) => details.champions[o.label]?.[0]).filter(Boolean);
  // 같은 이름의 시너지가 여럿이면(게임마다 바뀌는 변형) 어느 것인지 몰라 건드리지 않는다.
  const twice = new Set(set.traits.map((t) => t.name).filter((n, i, a) => a.indexOf(n) !== i));
  for (const t of set.traits) {
    const old = details.traits[t.name];
    if (!old || twice.has(t.name)) continue;
    const next = traitText(t);
    const oldAll = [old.text, ...old.steps.map((s) => s[1])].join('\n'), newAll = [next.text, ...next.steps.map((s) => s[1])].join('\n');
    if (adopt('traits', t.name, oldAll, newAll)) Object.assign(old, { text: next.text, steps: next.steps });
  }
  for (const i of live.items) {
    const old = details.items[i.name];
    if (!old) continue;
    const { text } = itemText(i);
    if (text.length > 5 && adopt('items', i.name, old.text, text)) old.text = text;
  }
}

// 시험 서버의 새 시즌
const pbe = await getJson(`${BASE}/pbe/cdragon/tft/ko_kr.json`);
const n = newestSet(pbe);
if (n > current) {
  const s = pbe.setData.find((x) => x.mutator === `TFTSet${n}`);
  report.next = n;
  const file = 'data/next-season.json';
  const old = existsSync(file) ? await read(file) : null;
  const snap = {
    set: n, name: s.name, found: old?.set === n ? old.found : new Date().toISOString().slice(0, 10),
    champions: s.champions.filter((c) => c.cost >= 1 && c.traits?.length).map((c) => ({ id: c.apiName, name: c.name, cost: c.cost, traits: c.traits })),
    traits: s.traits.map((t) => t.name),
  };
  if (!dry && JSON.stringify(old) !== JSON.stringify(snap)) await writeFile(file, JSON.stringify(snap, null, 1));
}

if (changed) details.at = new Date().toISOString();
if (!dry && (changed || report.switched)) await writeFile('data/details.json', JSON.stringify(details));
const done = { champions: from.champions.length, traits: from.traits.length, items: from.items.length };
console.log(`게임 파일 자료: ${report.live} · 새로 바꿈 ${report.switched} · 내용 갱신 ${report.updated} · 숫자가 달라 그대로 둠 ${report.kept}`);
console.log(`게임 파일을 따르는 항목: 챔피언 ${done.champions}, 시너지 ${done.traits}, 아이템 ${done.items}`);
console.log(report.next ? `시험 서버에 ${report.next}시즌이 있어요.` : `시험 서버에 새 시즌 없음 (가장 높은 세트 ${n})`);
if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `next=${report.next ?? ''}\n`);
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `### 게임 파일 자료\n${report.live} · 새로 바꿈 ${report.switched} · 갱신 ${report.updated} · 그대로 ${report.kept} · 다음 시즌 ${report.next ?? '없음'}\n`);
