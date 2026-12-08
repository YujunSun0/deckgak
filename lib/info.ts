import info from '@/data/info.json';
import terms from '@/data/terms.json';

const BASE = `https://ddragon.leagueoflegends.com/cdn/${info.version}/img/`;
const map = (a: { name: string; icon: string }[]) => new Map(a.map((x) => [x.name, BASE + x.icon]));
const champ = map(info.champions), item = map(info.items), trait = map(info.traits), augment = map(info.augments);
const costs = new Map(info.champions.map((c) => [c.name, c.cost]));
// 영상은 두 아칼리를 구분하지 않고 "아칼리"라고 부르기도 한다.
for (const { name, label } of terms.champions) if (name !== label && !champ.has(name)) { champ.set(name, champ.get(label)!); costs.set(name, costs.get(label)!); }

export type Kind = 'unit' | 'item' | 'trait' | 'augment';
export const iconOf = (kind: Kind, name: string) => ({ unit: champ, item, trait, augment })[kind].get(name);
export const kindOf = (name: string): Kind | null => (champ.has(name) ? 'unit' : item.has(name) ? 'item' : augment.has(name) ? 'augment' : trait.has(name) ? 'trait' : null);
export const costOf = (name: string) => costs.get(name) ?? 0;
// 랭크 티어 그림(라이엇 tft-regalia를 여백만 잘라 줄인 것)과 프로필 그림
export const rankIcon = (tier: string) => `/rank/${tier}.png`;
export const profileIcon = (id: number) => `${BASE}profileicon/${id}.png`;
export { info };
