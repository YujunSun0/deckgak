// 도감 아이템 분류와 능력치 필터. 기준은 공식 자료(CommunityDragon 아이템 ID = 그림 파일 이름)와 게임 안 설명 글이다.
// 역할(AD·AP·탱)은 사람이 정하지 않고 아이템이 실제로 주는 능력치로 나눈다. 한 아이템이 여러 능력치 칸에 들어갈 수 있다.
export type Group = 'made' | 'radiant' | 'artifact' | 'emblem' | 'support' | 'trait' | 'consumable' | 'part';
export const GROUPS: [Group, string][] = [['made', '완성'], ['radiant', '찬란한'], ['artifact', '유물'], ['emblem', '상징'], ['support', '지원'], ['trait', '시너지 전용'], ['consumable', '소모품'], ['part', '재료']];
export type Item = { name: string; icon: string };
export function groupOf(x: Item, recipes: Record<string, string[]>, parts: Set<string>, text = ''): Group {
  const id = x.icon.split('/').pop() ?? '';
  if (/상징$/.test(x.name)) return 'emblem';
  if (/^(찬란한|프리즘) /.test(x.name) || /Radiant/.test(id)) return 'radiant';
  if (x.name in recipes) return 'made';
  if (parts.has(x.name)) return 'part';
  if (/Artifact/.test(id)) return 'artifact';
  if (/소모품:/.test(text) || /Consumable|Reforger|Salvager|LuckyItemChest|MasterworkUpgrade/.test(id)) return 'consumable';
  if (/[A-Za-z]\d\d_/.test(id)) return 'trait';
  return 'support';
}

// "공격력 +15% · 주문력 +15% · 마법 저항력 +20" → { 공격력: 15, 주문력: 15, 마법 저항력: 20 }
export const parseStat = (s: string) => Object.fromEntries([...(s ?? '').matchAll(/([가-힣 ]+?) \+(\d+)%?/g)].map((m) => [m[1].trim(), Number(m[2])]));
export type Stat = 'ad' | 'ap' | 'tank' | 'as' | 'crit' | 'mana';
export const STATS: [Stat, string][] = [['ad', '공격력(AD)'], ['ap', '주문력(AP)'], ['tank', '탱커(체력·방어)'], ['as', '공격 속도'], ['crit', '치명타'], ['mana', '마나']];
const TANK = ['체력', '방어력', '마법 저항력', '내구력'];
// 능력치 칸마다 정렬에 쓸 값. 탱커는 체력 10을 방어력 1로 쳐서 더한다.
export function statValue(stat: Stat, s: Record<string, number>) {
  if (stat === 'tank') return (s['체력'] ?? 0) / 10 + (s['방어력'] ?? 0) + (s['마법 저항력'] ?? 0) + (s['내구력'] ?? 0);
  return s[{ ad: '공격력', ap: '주문력', as: '공격 속도', crit: '치명타', mana: '마나 재생' }[stat]] ?? 0;
}
// 능력치 칸에 들어가는 능력치 이름들.
export const statKeys = (stat: Stat) => (stat === 'tank' ? TANK : [{ ad: '공격력', ap: '주문력', as: '공격 속도', crit: '치명타', mana: '마나 재생' }[stat]]);
// "공격력 +15% · 주문력 +15%" → ['공격력 +15%', '주문력 +15%']
export const statList = (s?: string | null) => (s ?? '').split(' · ').map((x) => x.trim()).filter(Boolean);
// 칩 하나("체력 +300")가 고른 능력치 칸에 들어가는지.
export const chipOn = (stat: Stat | '', chip: string) => !!stat && statKeys(stat).includes(chip.replace(/ \+.*/, ''));
export const groupLabel = (g: Group) => GROUPS.find(([k]) => k === g)![1];
