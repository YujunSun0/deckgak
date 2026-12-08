import 'server-only';
import type { HexLevel } from '@/components/hex-board';
import { place } from '@/src/place.mjs';
import { carousel, mainLevel, type Deck } from './decks';
import { details, synergies } from './details';
import { costOf, iconOf, kindOf } from './info';

export function boardsOf(d: Deck): HexLevel[] {
  const kit = (u: string) => d.final?.kit?.[u];
  return (d.final?.levels ?? []).map(({ level, units }) => ({
    level,
    cells: place(units.map((u) => ({ name: u, range: details.champions[u]?.[0].range ?? 1, role: details.champions[u]?.[0].role ?? '', items: (kit(u)?.items.length ?? 0) + (u === d.carry ? 1 : 0) })))
      .map((c) => ({ ...c, icon: iconOf('unit', c.name), cost: costOf(c.name), star: kit(c.name)?.star ?? null, items: (kit(c.name)?.items ?? []).map((i) => ({ name: i, icon: iconOf('item', i) })) })),
    traits: synergies(units).map((t) => ({ ...t, icon: iconOf('trait', t.name) })),
  }));
}

export const carouselOf = (d: Deck) => carousel(d).map((x) => ({ ...x, icon: iconOf('item', x.name) }));
// 티어표에서 펼쳤을 때 보여줄 내용
export function panelOf(d: Deck) {
  const go = d.sources.flatMap((s) => s.detail.go_routes), stop = d.sources.flatMap((s) => s.detail.stop_conditions);
  const named = (n: string) => { const kind = kindOf(n); return { name: n, kind, icon: kind ? iconOf(kind, n) : undefined }; };
  return {
    levels: boardsOf(d), start: mainLevel(d)?.level ?? 0, video: d.sources.length > 0, carousel: carouselOf(d),
    stat: d.stat?.games ? { top4: d.stat.top4, win: d.stat.win, games: d.stat.games } : null,
    go: go.slice(0, 3).map((r) => ({ text: r.summary, names: [...new Set(r.all_of.flatMap((c) => c.names))].slice(0, 4).map(named) })),
    stop: stop.slice(0, 2).map((x) => x.text), more: Math.max(0, go.length - 3) + Math.max(0, stop.length - 2),
  };
}
export type PanelData = ReturnType<typeof panelOf>;
