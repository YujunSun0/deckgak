import 'server-only';
import raw from '@/data/details.json';

export type Skill = { traits: string[]; skill: string; text: string; mana: string | null };
export type TraitInfo = { text: string; steps: [number, string][] };
export const details = raw as unknown as { champions: Record<string, Skill[]>; traits: Record<string, TraitInfo>; items: Record<string, { text: string; stat: string }> };

// 배치에서 켜지는 시너지. K/DA는 별 레벨로 켜지고 콜라보는 게임마다 달라 숫자를 세지 않는다.
export function synergies(units: string[]) {
  const n = new Map<string, number>();
  for (const u of units) for (const t of details.champions[u]?.length === 1 ? details.champions[u][0].traits : []) n.set(t, (n.get(t) ?? 0) + 1);
  const out: { name: string; count: number | null }[] = [];
  for (const [name, count] of n) {
    if (name === 'K/DA') { if (count >= 2) out.push({ name, count: null }); } else if (count >= (details.traits[name]?.steps[0]?.[0] ?? 99)) out.push({ name, count });
  }
  return out.sort((a, b) => (b.count ?? 2) - (a.count ?? 2));
}
