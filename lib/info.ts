import info from '@/data/info.json';

const BASE = `https://ddragon.leagueoflegends.com/cdn/${info.version}/img/`;
const map = (a: { name: string; icon: string }[]) => new Map(a.map((x) => [x.name, BASE + x.icon]));
const champ = map(info.champions), item = map(info.items), trait = map(info.traits), augment = map(info.augments);
const costs = new Map(info.champions.map((c) => [c.name, c.cost]));

export type Kind = 'unit' | 'item' | 'trait' | 'augment';
export const iconOf = (kind: Kind, name: string) => ({ unit: champ, item, trait, augment })[kind].get(name);
export const kindOf = (name: string): Kind | null => (champ.has(name) ? 'unit' : item.has(name) ? 'item' : augment.has(name) ? 'augment' : trait.has(name) ? 'trait' : null);
export const costOf = (name: string) => costs.get(name) ?? 0;
export { info };
