import recipes from '@/data/recipes.json';
import { details } from '@/lib/details';
import { info } from '@/lib/info';
import { groupOf, parseStat } from '@/lib/item-groups';

// 도감과 말풍선이 같이 쓰는 아이템 목록: 분류와 능력치를 붙여 둔다.
export const made = recipes as Record<string, string[]>;
const PARTS = new Set(Object.values(made).flat());
export const ITEMS = info.items.map((x) => ({ ...x, group: groupOf(x, made, PARTS, details.items[x.name]?.text), stats: parseStat(details.items[x.name]?.stat ?? '') }));
export const groupByName = new Map(ITEMS.map((x) => [x.name, x.group]));
