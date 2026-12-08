// 말풍선과 배치표에 쓸 스킬, 사거리, 시너지, 아이템의 게임 안 정보를 data/details.json에 저장한다.
// 라이엇 공개 자료에 19시즌 설명이 없어 롤체지지 한 페이지에서 게임 문구만 읽는다. 그 사이트의 추천, 평가, 그림은 쓰지 않는다.
import { readFile, writeFile } from 'node:fs/promises';

const URL_ = 'https://lolchess.gg/champions/set19?hl=ko';
const file = process.argv[2];
let html;
if (file) html = await readFile(file, 'utf8');
else {
  const r = await fetch(URL_);
  if (!r.ok) throw new Error(`${r.status} ${URL_}`);
  html = await r.text();
}
const m = html.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s);
if (!m) throw new Error('페이지 구조가 바뀌었습니다.');
const queries = JSON.parse(m[1]).props.pageProps.dehydratedState.queries;
const get = (key, list) => {
  const a = queries.find((q) => q.queryKey[0] === key)?.state.data[list];
  if (!a?.length) throw new Error(`${key}가 없습니다.`);
  return a;
};
const WORD = { scaleAP: '주문력', scaleAD: '공격력', scaleHealth: '체력', scaleArmor: '방어력', scaleMR: '마법 저항력', scaleAS: '공격 속도', scaleDA: '피해 증폭', scaleCrit: '치명타', scaleCritMult: '치명타 피해', scaleSV: '모든 피해 흡혈', scaleDR: '내구력', TFTManaRegen: '마나 재생', scaleMana: '마나', Star: '성', Mana: '마나', goldCoins: '골드', set14AmpIcon: '' };
const unknown = new Set();
const clean = (s) => (s ?? '')
  .replace(/증가\?/g, '증가')
  .replace(/(%i:\w+%)(?=%i:)/g, '$1·')
  .replace(/%i:(\w+)%/g, (_, k) => { if (!(k in WORD)) unknown.add(k); return WORD[k] ?? ''; })
  .replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '').replace(/ ?\([^()\n]*\?[^()\n]*\)/g, '')
  // 게임 중에만 정해지는 값(?)이 든 줄은 뺀다.
  .split('\n').filter((l) => !/\?(%|\/|$)/.test(l) && !(/\?/.test(l) && /^\(|^[^.]{0,14}: /.test(l))).join('\n')
  .replace(/\?(?=만큼|의| 획득)/g, '일정량')
  .replace(/\n(?=\d+(\n|$))/g, ' ').replace(/(\S+) \1(?=\s)/g, '$1').replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').trim();

const info = JSON.parse(await readFile('data/info.json', 'utf8'));
const { champions: ours } = JSON.parse(await readFile('data/terms.json', 'utf8'));
const traits = get('traitsRefs', 'traits'), traitName = new Map(traits.map((t) => [t.key, t.name]));
const champs = new Map(get('championRefs', 'champions').map((c) => [c.ingameKey, c]));
const out = { at: new Date().toISOString(), champions: {}, traits: {}, items: {} };
for (const { id, name, label } of ours) {
  const c = champs.get(id);
  if (!c) { console.warn('없음:', name); continue; }
  // 아칼리처럼 이름이 같은 챔피언은 따로 넣고, 그냥 "아칼리"에는 둘 다 넣는다.
  for (const key of new Set([name, label])) (out.champions[key] ??= []).push({ traits: c.traits.map((k) => traitName.get(k)), skill: c.skill.name, text: clean(c.skill.desc), mana: c.skill.skillMana ? `${c.skill.startingMana ?? 0}/${c.skill.skillMana}` : null, range: c.attackRange, role: c.role, unlock: c.unlock ? clean(c.unlock.desc.replace(/%i:\w+%/g, '')).replace(/ \+ 요구 사항: (\d+)레벨/, ' ($1레벨부터)') : null });
}
for (const t of traits) out.traits[t.name] = { text: clean(t.desc), steps: t.styles.map((s) => [s.min, clean(t.stats[s.min]).replace(/^\(\d+[^)]*\)\s*/, '')]) , styles: t.styles.map((s) => [s.min, s.style]), unique: t.styles.length === 1 && t.styles[0].min <= 1 };
const known = new Set(info.items.map((i) => i.name));
for (const i of get('itemRefs', 'items')) if (known.has(i.name) && !out.items[i.name]) out.items[i.name] = { text: clean(i.desc), stat: clean(i.fromDesc).replace(/\n/g, ' · ') };
if (unknown.size) console.warn('뜻을 모르는 기호:', [...unknown].join(', '));
await writeFile('data/details.json', JSON.stringify(out));
console.log(Object.entries(out).slice(1).map(([k, v]) => `${k} ${Object.keys(v).length}`).join(', '));
