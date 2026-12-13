// 덱 이름: 전적으로 묶은 덱은 이름이 지난 패치 전적에서 붙어 유튜브에서 부르는 이름과 다를 수 있다.
// 그래서 지금 패치 공략 영상에서 가장 많이 쓴 이름을 보여 준다(2026-12-14 사용자 결정).
// 단, 유튜브 이름이 원래 이름의 줄임(잭스 리롤 ⊂ 경호대 잭스 세라핀 리롤)이면 원래 이름이 더 자세하니 그대로 둔다.
import { ALIASES } from '../src/aliases.ts';

// 덱 종류를 말할 뿐 무슨 덱인지는 알려 주지 않는 말
const PLAIN = new Set(['덱', '리롤', '리롤덱', '밸류', '운영', '조합', '콜라보']);
const words = (s: string) => s.split(/[\s/·,]+/).map((w) => w.replace(/덱$/, '')).filter((w) => w && !PLAIN.has(w)).map((w) => ALIASES[w] ?? w);
// 유튜브 이름에 원래 이름에 없는 말(시너지, 챔피언)이 있을 때만 새 정보가 있다고 본다.
export const addsInfo = (popular: string, fallback: string) => {
  const have = fallback.replace(/\s+/g, '');
  return words(popular).some((w) => !have.includes(w.replace(/\s+/g, '')));
};
const tidy = (s: string) => s.replace(/\s*덱$/, '').trim();

export type NameSource = { video_id: string; deck: string; patch: string | null; published_at: Date | number };

const key = (s: string) => s.replace(/\s+/g, '').replace(/(덱|리롤덱)$/, '');

// 영상 둘 이상이 같은 이름을 써야 바꾼다. 같으면 더 최근에 쓴 이름이 이긴다. 없으면 원래 이름.
export function popularName(sources: NameSource[], patch: string, fallback: string): string {
  const now = sources.filter((s) => s.patch === patch);
  const groups = new Map<string, { videos: Set<string>; newest: number; shown: Map<string, number> }>();
  for (const s of now) {
    const name = s.deck?.trim();
    if (!name) continue;
    const g = groups.get(key(name)) ?? { videos: new Set(), newest: 0, shown: new Map() };
    g.videos.add(s.video_id);
    g.newest = Math.max(g.newest, +s.published_at);
    g.shown.set(name, (g.shown.get(name) ?? 0) + 1);
    groups.set(key(name), g);
  }
  const best = [...groups.values()].sort((a, b) => b.videos.size - a.videos.size || b.newest - a.newest)[0];
  if (!best || best.videos.size < 2) return fallback;
  const name = tidy([...best.shown].sort((a, b) => b[1] - a[1])[0][0]);
  return addsInfo(name, fallback) ? name : fallback;
}
