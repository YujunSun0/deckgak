// 두 영상이 설명한 덱이 같은 덱인지 판단한다. 확실하면 same, 애매하면 maybe, 아니면 null.
import { anchors } from './anchors.mjs';

const style = (d) => {
  const s = `${d.deck_name} ${d.play_style ?? ''}`;
  if (/리롤/.test(s)) return 'reroll';
  return /(?:[89]|10)\s*레벨|운영/.test(s) ? 'level' : null;
};
const plain = (d) => d.deck_name.toLowerCase().replace(/[\s./]|리롤|덱/g, '');
const finals = (d) => (d.boards ?? []).filter((b) => b.kind === '최종').map((b) => new Set(b.units));
const mentioned = (d) => new Set([...(d.boards ?? []).flatMap((b) => b.units), ...(d.core_items ?? []).map((c) => c.champion)]);

function overlap(a, b) {
  let best = 0;
  for (const x of finals(a)) for (const y of finals(b)) {
    const min = Math.min(x.size, y.size);
    if (min >= 5) best = Math.max(best, [...x].filter((u) => y.has(u)).length / min);
  }
  return best;
}

export function compare(a, b) {
  const sa = style(a), sb = style(b);
  if (sa && sb && sa !== sb) return null;
  const x = anchors(a), y = anchors(b);
  const tag = (k) => [...k.units, ...k.traits.map(([t, n]) => (n > 1 ? `${n}${t}` : t))];
  const A = new Set(tag(x)), B = new Set(tag(y));
  const within = (p, q) => p.size > 0 && [...p].every((t) => q.has(t));
  const equal = within(A, B) && within(B, A);

  // 핵심이 하나뿐이면 못 알아들은 말(예: 드분 카이사)이 섞였을 수 있어 이름과 운영 방식까지 같아야 한다.
  if (equal && (A.size >= 2 || (sa && sa === sb && plain(a) === plain(b)))) return { kind: 'same', reason: `핵심이 같음: ${[...A].join(', ')}` };
  const o = overlap(a, b);
  if (o >= 0.7 && a.carry && a.carry === b.carry) return { kind: 'same', reason: `캐리가 같고 최종 기물 ${Math.round(o * 100)}% 겹침` };

  const shared = [...A].filter((t) => B.has(t));
  if (!shared.length) return null;
  const inside = (p, q, deck) => within(p, new Set([...q, ...mentioned(deck)]));
  if (inside(A, B, b) || inside(B, A, a) || o >= 0.7) return { kind: 'maybe', reason: `함께 나온 핵심: ${shared.join(', ')}` };
  return null;
}
