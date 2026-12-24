// 챔피언·아이템·시너지 개별 페이지(/info/unit/아리)의 주소와 자료. "롤체 아리 아이템" 같은 검색을 받는다.
import 'server-only';
import { cache } from 'react';
import { db } from '@/lib/db';
import { allDecks, byTier, mainLevel, statPatch, type Deck } from '@/lib/decks';
import { details, synergies } from '@/lib/details';
import { info } from '@/lib/info';
import { ITEMS, made } from '@/lib/item-list';

export type EntityKind = 'unit' | 'item' | 'trait';
export const ENTITY_LABEL: Record<EntityKind, string> = { unit: '챔피언', item: '아이템', trait: '시너지' };

// 주소에는 빈칸 대신 -, 빗금(K/DA)은 뺀다. 한글은 그대로 둔다(검색 결과에 읽히는 주소).
export const slugOf = (name: string) => name.trim().replace(/\//g, '').replace(/\s+/g, '-');
export const entityPath = (kind: EntityKind, name: string) => `/info/${kind}/${encodeURIComponent(slugOf(name))}`;
const names: Record<EntityKind, () => string[]> = {
  unit: () => info.champions.map((c) => c.name),
  item: () => ITEMS.map((x) => x.name),
  trait: () => info.traits.map((t) => t.name),
};
export const entityNames = (kind: EntityKind) => names[kind]();
export function findEntity(kind: string, slug: string) {
  if (!(kind in names)) return null;
  let s = slug;
  try { s = decodeURIComponent(slug); } catch { /* 이미 풀린 주소 */ }
  const name = names[kind as EntityKind]().find((n) => slugOf(n) === s);
  return name ? { kind: kind as EntityKind, name } : null;
}

export type StatRow = { games: number; avg_place: number | null; top4: number | null; win: number | null; extra: { top?: { name: string; games: number }[]; sets?: { items: string[]; games: number; avg: number }[] } | null };
// 통계 페이지와 같은 기준: 성적은 마스터 이상, 3신기는 3신기 페이지와 같은 다이아 이상.
export const entityStats = cache(async (kind: 'unit' | 'item', name: string) => {
  const patch = await statPatch();
  const rows = (await db()`select band, games, avg_place, top4, win, extra from stats where patch = ${patch} and kind = ${kind} and name = ${name}`) as unknown as (StatRow & { band: string })[];
  return { patch, master: rows.find((r) => r.band === 'MASTER+') ?? null, diamond: rows.find((r) => r.band === 'DIAMOND+') ?? null };
});

// 이 챔피언·아이템·시너지가 중심인 덱. 티어 순(allDecks 순서)으로 몇 개만.
export async function relatedDecks(kind: EntityKind, name: string, limit = 6): Promise<Deck[]> {
  const decks = (await allDecks()).filter((d) => d.final);
  const has = (d: Deck) => {
    if (kind === 'unit') return d.carry === name || !!d.final?.core.includes(name);
    if (kind === 'item') return d.items.some((x) => x.items.includes(name));
    return synergies(mainLevel(d)?.units ?? []).some((s) => s.name === name);
  };
  const list = decks.filter(has).sort(byTier);
  // 챔피언은 캐리인 덱을 먼저 보여 준다.
  return (kind === 'unit' ? [...list.filter((d) => d.carry === name), ...list.filter((d) => d.carry !== name)] : list).slice(0, limit);
}

// 재료 아이템이면 이걸로 만드는 완성 아이템들.
export const madeFrom = (name: string) => Object.entries(made).filter(([, parts]) => parts.includes(name)).map(([n, parts]) => ({ name: n, other: parts.find((p) => p !== name) ?? name }));
export const traitChamps = (trait: string) => info.champions.filter((c) => (details.champions[c.name] ?? []).some((k) => k.traits.includes(trait))).sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name, 'ko'));

// 사이트맵이 쓰는 목록
export const allEntityPaths = () => (['unit', 'item', 'trait'] as EntityKind[]).flatMap((k) => entityNames(k).map((n) => entityPath(k, n)));
