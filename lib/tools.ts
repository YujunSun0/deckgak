import 'server-only';
import recipes from '@/data/recipes.json';
import { allDecks, byTier, mainLevel } from './decks';
import { details } from './details';
import { iconOf, info } from './info';
import { boardsOf } from './panel';

export type Champ = { name: string; cost: number; icon: string; traits: string[]; range: number; locked: boolean };
export type Traits = Record<string, { icon?: string; styles: [number, string][]; steps?: [number, string][]; unique: boolean }>;
export type ToolItem = { name: string; icon: string; kind: 'normal' | 'emblem' | 'etc' };
export type ToolDeck = { id: string; name: string; tier: string | null; cells: { name: string; row: number; col: number; star: number; items: string[] }[] };

export const champs = (): Champ[] => [...info.champions].sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name, 'ko')).map((c) => {
  const d = details.champions[c.name]?.[0];
  return { name: c.name, cost: c.cost, icon: iconOf('unit', c.name) ?? '', traits: d?.traits ?? [], range: d?.range ?? 1, locked: !!d?.unlock };
});
export const traits = (): Traits => Object.fromEntries(Object.entries(details.traits).map(([name, t]) => [name, { icon: iconOf('trait', name), styles: t.styles, steps: t.steps as [number, string][], unique: t.unique }]));
const order = { normal: 0, emblem: 1, etc: 2 };
// 재료와 소모품은 빼고 기물이 드는 아이템만
export const items = (): ToolItem[] => {
  const parts = new Set((Object.values(recipes) as string[][]).flat());
  return info.items.filter((i) => !parts.has(i.name) && !/복제기|제거기|재조합기|상자|퀘스트|칩$|가방$|셀러리|앙코르|주술$|믹스$|업그레이드|재활용/.test(i.name))
    .map((i): ToolItem => ({ name: i.name, icon: iconOf('item', i.name) ?? '', kind: /상징$/.test(i.name) ? 'emblem' : i.name in recipes ? 'normal' : 'etc' }))
    .sort((a, b) => order[a.kind] - order[b.kind] || a.name.localeCompare(b.name, 'ko'));
};
export const toolDecks = async (): Promise<ToolDeck[]> => (await allDecks()).filter((d) => d.meta && d.final?.levels.length).sort(byTier).map((d) => {
  const level = mainLevel(d)!.level, board = boardsOf(d).find((b) => b.level === level)!;
  return { id: d.id, name: d.name, tier: d.stat?.tier ?? null, cells: board.cells.map((c) => ({ name: c.name, row: c.row, col: c.col, star: c.star ?? 2, items: c.items.map((i) => i.name) })) };
});
