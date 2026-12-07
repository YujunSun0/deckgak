// 라이엇 Data Dragon에서 시즌 19 공식 한국어 이름을 받아 data/terms.json에 저장한다.
import { mkdir, writeFile } from 'node:fs/promises';
const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${r.status} ${u}`); return r.json(); };
const version = (await get('https://ddragon.leagueoflegends.com/api/versions.json'))[0];
const load = async (k) => Object.values((await get(`https://ddragon.leagueoflegends.com/cdn/${version}/data/ko_KR/tft-${k}.json`)).data);
const names = (a) => [...new Set(a.map((x) => x.name?.trim()).filter(Boolean))];
const champs = await load('champion');
const terms = {
  version,
  champions: champs.map((c) => ({ id: c.id, name: c.name, cost: c.tier })),
  traits: names(await load('trait')),
  items: names(await load('item')),
  augments: names(await load('augments')),
};
await mkdir('data', { recursive: true });
await writeFile('data/terms.json', JSON.stringify(terms, null, 1));
// 라이엇 전적의 ID를 한국어 이름으로 바꾸는 표
const pairs = async (k) => Object.fromEntries((await load(k)).map((x) => [x.id, x.name]));
await writeFile('data/ids.json', JSON.stringify({ items: await pairs('item'), traits: await pairs('trait') }, null, 1));
console.log(version, terms.champions.map((c) => `${c.name}${c.cost}`).join(','));
console.log(terms.traits.join(',')); console.log(terms.items.join(','));
