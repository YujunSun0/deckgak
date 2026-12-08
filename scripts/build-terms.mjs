// 라이엇 Data Dragon에서 시즌 19 공식 한국어 이름을 받아 data/terms.json에 저장한다.
import { mkdir, writeFile } from 'node:fs/promises';
const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${r.status} ${u}`); return r.json(); };
const version = (await get('https://ddragon.leagueoflegends.com/api/versions.json'))[0];
const load = async (k) => Object.values((await get(`https://ddragon.leagueoflegends.com/cdn/${version}/data/ko_KR/tft-${k}.json`)).data);
const names = (a) => [...new Set(a.map((x) => x.name?.trim()).filter(Boolean))];
const champs = await load('champion');
// 이름이 같은 다른 챔피언은 화면과 통계에서 따로 부른다.
const LABEL = { DA_AkaliKDA19: 'K/DA 아칼리', DA_Akali_TrueDamage19: 'True Damage 아칼리' };
const label = (c) => LABEL[c.id] ?? c.name;
const terms = {
  version,
  champions: champs.map((c) => ({ id: c.id, name: c.name, label: label(c), cost: c.cost })),
  traits: names(await load('trait')),
  items: names(await load('item')),
  augments: names(await load('augments')),
};
await mkdir('data', { recursive: true });
await writeFile('data/terms.json', JSON.stringify(terms, null, 1));
// 라이엇 전적의 ID를 한국어 이름으로 바꾸는 표
const pairs = async (k) => Object.fromEntries((await load(k)).map((x) => [x.id, x.name]));
await writeFile('data/ids.json', JSON.stringify({ items: await pairs('item'), traits: await pairs('trait') }, null, 1));
// 화면에 쓸 이름, 그림, 설명
const uniq = (a) => [...new Map(a.filter((x) => x.name?.trim()).map((x) => [x.name.trim(), x])).values()];
const img = (x) => `${x.image.group}/${x.image.icon ?? x.image.full}`;
const info = {
  version,
  champions: champs.map((c) => ({ name: label(c), cost: c.cost, icon: img(c) })), // tier는 등급이고 cost가 가격이다
  items: uniq(await load('item')).map((x) => ({ name: x.name.trim(), icon: img(x) })),
  traits: uniq(await load('trait')).map((x) => ({ name: x.name.trim(), icon: img(x) })),
  augments: uniq(await load('augments')).map((x) => ({ name: x.name.trim(), icon: img(x), text: (x.description ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() })),
};
await writeFile('data/info.json', JSON.stringify(info));
console.log(version, terms.champions.map((c) => `${c.name}${c.cost}`).join(','));
console.log(terms.traits.join(',')); console.log(terms.items.join(','));
