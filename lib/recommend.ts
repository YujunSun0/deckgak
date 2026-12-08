import 'server-only';
import recipes from '@/data/recipes.json';
import terms from '@/data/terms.json';
import { iconOf, info } from './info';

// 라이엇 확인 전에는 RECOMMEND=on인 본인 PC에서만 켠다.
export const recommendOn = () => process.env.RECOMMEND === 'on';
export { recipes };
const parts = [...new Set(Object.values(recipes as Record<string, string[]>).flat())];
export function inputData() {
  return {
    terms: { champions: info.champions.map((c) => ({ name: c.name })), items: terms.items },
    parts: parts.map((name) => ({ name, icon: iconOf('item', name) ?? '' })),
    champions: [...info.champions].sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name)).map((c) => ({ name: c.name, cost: c.cost, icon: iconOf('unit', c.name) ?? '' })),
  };
}
