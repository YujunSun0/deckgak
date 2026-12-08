import 'server-only';
import { cache } from 'react';
import { currentPatch, patchList } from '@/src/patch.mjs';
import { db } from './db';

export type Cond = { type: string; names: string[]; text: string };
export type Route = { summary: string; all_of: Cond[]; time: string };
export type Detail = {
  deck_name: string; carry: string | null; play_style: string | null;
  go_routes: Route[]; stop_conditions: { text: string; time: string }[];
  core_items: { champion: string; items: string[]; time: string }[];
  boards: { kind: string; level: number | null; units: string[]; optional: string[]; note: string | null; time: string }[];
  augments: { name: string; reason: string | null; recommend: boolean; time: string }[];
  item_moves: { when: string; from: string; to: string; time: string }[];
  steps: { stage: string | null; action: string; reason: string | null; time: string }[];
};
export type Source = { id: string; detail: Detail; video_id: string; title: string; channel_id: string; channel: string; published_at: Date; patch: string | null };
export type Final = { levels: { level: number; games: number; units: string[] }[]; core: string[]; flex: [string, number][]; cluster: number };
export type Stat = { tier: string | null; games: number; avg_place: number | null; top4: number | null; win: number | null; band: string; calculated_at: Date; adjusted: number | null };
export type Deck = {
  id: string; name: string; carry: string | null; play_style: string | null; status: string; final: Final | null;
  sources: Source[]; stat: Stat | null; buzz: number; newest: number; badges: string[]; sameAs: { id: string; name: string } | null;
};

const DAY = 86_400_000;
export const patchNow = (): string => currentPatch() ?? '';
// 통계가 계산된 가장 최근 패치. 새 패치 직후에는 지금 패치와 다를 수 있다.
export const statPatch = cache(async (): Promise<string> => {
  const have = new Set((await db()`select distinct patch from stats`).map((r) => r.patch as string));
  return patchList().findLast((p) => have.has(p)) ?? patchNow();
});
export const isReroll = (d: { name: string; play_style: string | null }) => /리롤/.test(`${d.name} ${d.play_style ?? ''}`);

// 승인된 덱 전체. 만료된 덱도 티어 정보는 남으므로 함께 읽는다.
export const allDecks = cache(async (): Promise<Deck[]> => {
  const sql = db(), patch = patchNow(), stat = await statPatch(), now = Date.now();
  const [rows, stats] = await Promise.all([
    sql`select d.id deck_id, d.name, d.carry, d.play_style, d.status, d.final_board, s.id, s.detail, v.id video_id, v.title, v.published_at, v.patch, c.id channel_id, c.name channel
      from decks d join deck_sources s on s.deck_id = d.id join videos v on v.id = s.video_id join channels c on c.id = v.channel_id
      where d.status in ('approved', 'expired') and s.status = 'approved' order by d.id, v.published_at desc`,
    sql`select * from deck_stats where patch = ${stat}`,
  ]);
  const byDeck = new Map(stats.map((s) => [s.deck_id as string, s as unknown as Stat]));
  const decks = new Map<string, Deck>();
  for (const r of rows) {
    let d = decks.get(r.deck_id);
    if (!d) {
      d = { id: r.deck_id, name: r.name, carry: r.carry, play_style: r.play_style, status: r.status, final: r.final_board, sources: [], stat: byDeck.get(r.deck_id) ?? null, buzz: 0, newest: 0, badges: [], sameAs: null };
      decks.set(d.id, d);
    }
    d.sources.push({ id: r.id, detail: r.detail, video_id: r.video_id, title: r.title, channel_id: r.channel_id, channel: r.channel, published_at: r.published_at, patch: r.patch });
  }
  const list = [...decks.values()];
  const boardKey = (d: Deck) => JSON.stringify(d.final?.levels.map((l) => l.units));
  for (const d of list) {
    const times = d.sources.map((s) => +s.published_at), oldest = Math.min(...times);
    d.newest = Math.max(...times);
    d.buzz = new Set(d.sources.filter((s) => now - +s.published_at <= 7 * DAY).map((s) => s.channel_id)).size;
    // 대표 배치가 같은 덱이 여럿이면 전적은 판수가 많은 덱 하나에만 센다.
    const twin = d.final && list.filter((o) => o !== d && boardKey(o) === boardKey(d)).sort((a, b) => (b.stat?.games ?? 0) - (a.stat?.games ?? 0))[0];
    if (twin && (twin.stat?.games ?? 0) > (d.stat?.games ?? 0)) d.sameAs = { id: twin.id, name: twin.name };
    if (now - d.newest <= DAY) d.badges.push(now - oldest <= DAY ? '새 덱' : '새 조건');
    if ((d.stat?.tier === 'S' || d.stat?.tier === 'A') && d.buzz <= 1) d.badges.push('숨은 꿀덱');
    if (d.sources.every((s) => s.patch !== patch)) d.badges.push('패치 전');
    const good = new Set(d.sources.flatMap((s) => s.detail.augments.filter((a) => a.recommend).map((a) => a.name)));
    if (d.sources.some((s) => s.detail.augments.some((a) => !a.recommend && good.has(a.name)))) d.badges.push('의견 갈림');
    if (!d.stat?.tier && !d.sameAs) d.badges.push('표본 부족');
  }
  return list;
});

const T = ['S', 'A', 'B', 'C'];
const tierNo = (d: Deck) => T.indexOf(d.stat?.tier ?? '') + 1 || 9;
export const byTier = (a: Deck, b: Deck) => tierNo(a) - tierNo(b) || (a.stat?.adjusted ?? 9) - (b.stat?.adjusted ?? 9);
export const byNewest = (a: Deck, b: Deck) => b.newest - a.newest;

// 카드에 보여줄 "이러면 이 덱" 조건. 이름이 있는 조건이 많은 경로를 고른다.
export function headline(d: Deck): Route | null {
  const n = (r: Route) => Math.min(3, r.all_of.reduce((a, c) => a + c.names.length, 0));
  return d.sources.flatMap((s) => s.detail.go_routes).sort((a, b) => n(b) - n(a))[0] ?? null;
}
const toSec = (t: string) => (/^\d+(:\d{1,2}){1,2}$/.test(t) ? t.split(':').reduce((s, n) => s * 60 + Number(n), 0) : 0);
export const watchUrl = (id: string, time: string) => `https://www.youtube.com/watch?v=${id}&t=${toSec(time)}s`;
export function ago(t: number) {
  const h = Math.floor((Date.now() - t) / 3_600_000);
  return h < 1 ? '방금' : h < 24 ? `${h}시간 전` : `${Math.floor(h / 24)}일 전`;
}
export const pct = (v: number | null | undefined) => (v === null || v === undefined ? '-' : `${(v * 100).toFixed(1)}%`);
export const num = (v: number | null | undefined) => (v === null || v === undefined ? '-' : v.toFixed(2));
export const BAND: Record<string, string> = { 'MASTER+': '마스터 이상', 'DIAMOND+': '다이아 이상' };
export const when = (d: Date | string) => new Date(d).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
