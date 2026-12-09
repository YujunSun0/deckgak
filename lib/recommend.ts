import 'server-only';
import type { FinderDeck } from '@/components/finder';
import recipeData from '@/data/recipes.json';
import terms from '@/data/terms.json';
import { BAND, byTier, patchNow, type Deck } from './decks';
import { costOf, iconOf, info } from './info';

// 라이엇 확인 전에는 RECOMMEND=on인 본인 PC에서만 켠다.
export const recommendOn = () => process.env.RECOMMEND === 'on';
const recipes = recipeData as unknown as Record<string, string[]>;
const parts = [...new Set(Object.values(recipes).flat())];
const icon = (name: string) => ({ name, icon: iconOf('item', name) ?? '' });

// 같은 덱을 다룬 영상은 한 덱으로 합쳐져 있어서 추천에 한 번만 나온다.
// 덱 찾기는 누르는 즉시 바뀌도록 화면에서 계산한다. 계산에 필요한 것만 보낸다.
export function finderData(all: Deck[]) {
  const decks: FinderDeck[] = all.map((d) => ({ ...d, sources: d.sources.filter((s) => Date.now() - +s.published_at <= 7 * 86_400_000) }))
    .filter((d) => d.meta || (d.status === 'approved' && d.sources.length > 0)).sort(byTier).map((d) => ({
    id: d.id, name: d.name, tier: d.stat?.tier ?? null, avg: d.stat?.tier || d.late ? d.stat!.avg_place : null,
    carry: d.carry, items: d.items, emblems: d.emblems, late: d.late, adjusted: d.stat?.adjusted ?? 9,
    stat: d.meta && d.stat && (d.stat.tier || d.late) ? { top4: d.stat.top4, games: d.stat.games, band: BAND[d.stat.band] ?? '' } : null,
    final: { core: d.final?.core ?? [], flex: d.final?.flex ?? [], cluster: d.final?.cluster ?? 0, levels: (d.final?.levels ?? []).map((l) => ({ games: l.games, units: l.units })) },
    units: d.final?.levels.find((l) => l.level === 8)?.units ?? d.final?.levels[0]?.units ?? [],
    sources: d.sources.map((s) => ({
      video_id: s.video_id, published_at: +s.published_at, patch: s.patch,
      detail: {
        go_routes: s.detail.go_routes, core_items: s.detail.core_items, stop_conditions: s.detail.stop_conditions,
        boards: s.detail.boards.map((b) => ({ units: b.units, optional: b.optional })), steps: s.detail.steps.map((x) => ({ stage: x.stage, action: x.action })),
      },
    })),
  }));
  return {
    decks, recipes, patch: patchNow(),
    terms: { champions: [...new Set(terms.champions.flatMap((c) => [c.name, c.label]))].map((name) => ({ name })), items: terms.items },
    parts: parts.map(icon), made: Object.keys(recipes).sort((a, b) => a.localeCompare(b, 'ko')).map(icon),
    champions: [...info.champions].sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name, 'ko')).map((c) => ({ name: c.name, cost: c.cost, icon: iconOf('unit', c.name) ?? '' })),
    generic: [...new Set(terms.champions.filter((c) => c.name !== c.label).map((c) => c.name))].map((name) => ({ name, cost: costOf(name), icon: iconOf('unit', name) ?? '' })),
  };
}
