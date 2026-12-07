import { readFileSync } from 'node:fs';
import { ALIASES } from './aliases.ts';

const terms = JSON.parse(readFileSync(new URL('../data/terms.json', import.meta.url), 'utf8'));
const byName = new Map(terms.champions.map((c) => [c.name, c]));
const squash = (s) => String(s ?? '').toLowerCase().replace(/[\s./]/g, '');

// 덱 이름에서 꼭 있어야 할 챔피언과 시너지를 찾는다.
export function anchors(deck) {
  const units = new Set();
  let traits = [], text = squash(deck.deck_name);
  for (const name of [...terms.traits].sort((a, b) => b.length - a.length)) {
    const key = squash(name), i = text.indexOf(key);
    if (i < 0 || (key.length < 2 && !new RegExp(`\\d${key}`).test(text))) continue;
    const num = text.slice(0, i).match(/(\d+)$/)?.[1];
    traits.push([name, num ? Number(num) : 1]);
    text = text.replace(key, ' ');
  }
  const names = [...terms.champions.map((c) => [c.name, c.name]), ...Object.entries(ALIASES).filter(([, n]) => byName.has(n))].sort((a, b) => b[0].length - a[0].length);
  const words = String(deck.deck_name).split(/\s+/);
  for (const [word, name] of names) {
    const key = squash(word);
    if (key.length >= 2 ? text.includes(key) : words.includes(word)) { units.add(name); text = text.replace(key, ' '); }
  }
  for (const c of String(deck.carry ?? '').split(/[,/·&]|\s와\s|\s과\s/)) if (byName.has(c.trim())) units.add(c.trim());
  return { units: [...units], traits };
}
