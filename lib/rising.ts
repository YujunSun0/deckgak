// 지금 뜨는 덱: 전적이 아직 없는 새 패치에서도 메타를 빨리 보이게, 최근 공략 영상으로 순위를 매긴다.
// 지금 패치 영상만 센다. 여러 채널이 다룰수록, 영상이 많을수록, 조회수가 많을수록 위로 간다.
export type RiseSource = { video_id: string; channel_id: string; published_at: Date | number; patch: string | null; views?: number | null };
export type Rise = { videos: number; channels: number; views: number; old?: boolean };
// 새 패치 덱이 이만큼 안 되면 직전 패치 영상도 함께 센다(패치 직후 1~2일은 새 공략이 적다).
export const RISE_MIN = 3;
export const RISE_DAYS = 5;

export function rise(sources: RiseSource[], patch: string | string[], now = Date.now(), days = RISE_DAYS): Rise {
  const ok = new Set([patch].flat()), seen = new Map<string, RiseSource>();
  for (const s of sources) if (s.patch && ok.has(s.patch) && now - +s.published_at <= days * 86_400_000) seen.set(s.video_id, s);
  const list = [...seen.values()];
  return { videos: list.length, channels: new Set(list.map((s) => s.channel_id)).size, views: list.reduce((a, s) => a + (Number(s.views) || 0), 0) };
}

// 두 채널 이상이 다뤘거나 영상이 둘 이상이어야 뜬다고 본다.
export const rising = (r: Rise) => r.channels >= 2 || r.videos >= 2;
export const byRise = (a: Rise, b: Rise) => b.channels - a.channels || b.videos - a.videos || b.views - a.views;

// 지금 패치로 순위를 매기고, 모자라면 직전 패치까지 센 덱을 뒤에 붙인다(old 표시).
export function rankRising<T extends { sources: RiseSource[] }>(decks: T[], patch: string, prev: string | null, now = Date.now(), limit = 6) {
  const ranked = (ps: string[]) => decks.map((deck) => ({ deck, rise: rise(deck.sources, ps, now) })).filter((x) => rising(x.rise)).sort((a, b) => byRise(a.rise, b.rise));
  const fresh = ranked([patch]);
  if (fresh.length >= RISE_MIN || !prev) return fresh.slice(0, limit);
  const have = new Set(fresh.map((x) => x.deck));
  return [...fresh, ...ranked([patch, prev]).filter((x) => !have.has(x.deck)).map((x) => ({ ...x, rise: { ...x.rise, old: true } }))].slice(0, limit);
}

export function viewsText(n: number) {
  if (n >= 10_000) return `${Math.round(n / 1_000) / 10}만`;
  return n.toLocaleString('ko-KR');
}
export const riseText = (r: Rise) => [r.old ? '직전 패치 포함' : '', `공략 영상 ${r.videos}개`, `${r.channels}개 채널`, r.views ? `조회 ${viewsText(r.views)}` : ''].filter(Boolean).join(' · ');
