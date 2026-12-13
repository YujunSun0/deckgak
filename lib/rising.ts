// 지금 뜨는 덱: 전적이 아직 없는 새 패치에서도 메타를 빨리 보이게, 최근 공략 영상으로 순위를 매긴다.
// 지금 패치 영상만 센다. 여러 채널이 다룰수록, 영상이 많을수록, 조회수가 많을수록 위로 간다.
export type RiseSource = { video_id: string; channel_id: string; published_at: Date | number; patch: string | null; views?: number | null };
export type Rise = { videos: number; channels: number; views: number };
export const RISE_DAYS = 5;

export function rise(sources: RiseSource[], patch: string, now = Date.now(), days = RISE_DAYS): Rise {
  const seen = new Map<string, RiseSource>();
  for (const s of sources) if (s.patch === patch && now - +s.published_at <= days * 86_400_000) seen.set(s.video_id, s);
  const list = [...seen.values()];
  return { videos: list.length, channels: new Set(list.map((s) => s.channel_id)).size, views: list.reduce((a, s) => a + (Number(s.views) || 0), 0) };
}

// 두 채널 이상이 다뤘거나 영상이 둘 이상이어야 뜬다고 본다.
export const rising = (r: Rise) => r.channels >= 2 || r.videos >= 2;
export const byRise = (a: Rise, b: Rise) => b.channels - a.channels || b.videos - a.videos || b.views - a.views;

export function viewsText(n: number) {
  if (n >= 10_000) return `${Math.round(n / 1_000) / 10}만`;
  return n.toLocaleString('ko-KR');
}
export const riseText = (r: Rise) => [`공략 영상 ${r.videos}개`, `${r.channels}개 채널`, r.views ? `조회 ${viewsText(r.views)}` : ''].filter(Boolean).join(' · ');
