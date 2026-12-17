import type { Tip } from '@/components/tips';
import { notes } from '@/data/notes.mjs';
import patches from '@/data/patches.json';
import recipes from '@/data/recipes.json';
import terms from '@/data/terms.json';
import { db } from '@/lib/db';
import { allDecks, byTier, statPatch } from '@/lib/decks';
import { details } from '@/lib/details';
import { sameUnit } from '@/src/names.mjs';
import { costOf, iconOf, info } from '@/lib/info';
import { groupLabel, statList } from '@/lib/item-groups';
import { groupByName } from '@/lib/item-list';

export const dynamic = 'force-dynamic';
// 말풍선 내용 전체. 화면에서 처음 필요할 때 한 번만 받는다.
export async function GET() {
  const [decks, stats] = await Promise.all([
    allDecks(),
    db()`select name, games, avg_place, extra from stats where patch = ${await statPatch()} and band = 'DIAMOND+' and kind = 'unit'`,
  ]);
  const stat = new Map(stats.map((s) => [s.name as string, s]));
  const live = decks.filter((d) => d.status === 'approved').sort(byTier);
  const made = recipes as Record<string, string[]>;
  const out: Record<string, Tip> = {};
  for (const name of new Set(terms.champions.flatMap((c) => [c.label, c.name]))) {
    const s = stat.get(name);
    out[`unit:${name}`] = {
      icon: iconOf('unit', name), cost: costOf(name),
      skills: (details.champions[name] ?? []).map((k) => ({ ...k, traits: k.traits.map((t) => ({ name: t, icon: iconOf('trait', t) })) })),
      items: ((s?.extra?.top ?? []) as { name: string }[]).map((t) => ({ name: t.name, icon: iconOf('item', t.name) })),
      stat: s && s.games >= 100 ? `평균 ${s.avg_place.toFixed(2)}등 · ${s.games.toLocaleString()}판` : null,
      decks: [...live.filter((d) => sameUnit(d.carry ?? '', name)), ...live.filter((d) => !sameUnit(d.carry ?? '', name) && d.final?.core.includes(name))].slice(0, 3).map((d) => ({ id: d.id, name: d.name, tier: d.stat?.tier ?? null })),
    };
  }
  for (const { name } of info.items) {
    const d = details.items[name];
    const g = groupByName.get(name);
    out[`item:${name}`] = { icon: iconOf('item', name), text: d?.text, sub: g && groupLabel(g), stats: statList(d?.stat), items: (made[name] ?? []).map((n) => ({ name: n, icon: iconOf('item', n) })) };
  }
  for (const { name } of info.traits) out[`trait:${name}`] = { icon: iconOf('trait', name), text: details.traits[name]?.text, steps: details.traits[name]?.steps.filter((x) => x[1]) };
  for (const a of info.augments) out[`augment:${a.name}`] = { icon: iconOf('augment', a.name), text: a.text };
  // 설명을 받은 뒤에 나온 공식 패치의 변경 내용을 붙인다. 오래된 패치가 먼저.
  const since = Date.parse((details as unknown as { at: string }).at);
  for (const n of [...notes].reverse()) {
    const from = Date.parse(patches.find((p) => p.patch === n.patch)?.from ?? '');
    if (!(from > since)) continue;
    for (const [, list] of n.groups as unknown as [string, [string, string, string, ...string[]][]][]) {
      for (const [kind, name, , ...lines] of list) {
        const keys = kind === 'unit' ? terms.champions.filter((c) => c.label === name || c.name === name).flatMap((c) => [`unit:${c.label}`, `unit:${c.name}`]) : [`${kind}:${name}`];
        for (const k of new Set(keys)) if (out[k]) (out[k].changed ??= []).push({ patch: n.patch, lines });
      }
    }
  }
  return Response.json(out, { headers: { 'Cache-Control': 'private, max-age=300' } });
}
