import 'server-only';
import recipeData from '@/data/recipes.json';
import { costOf } from './info';
import { cache } from 'react';
import { currentPatch, patchList } from '@/src/patch.mjs';
import { rankRising } from './rising';
import { popularName } from './deckname';
import { spread } from '@/src/trend.mjs';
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
  placement?: { kind: string; units: string[]; where: string; why: string | null; when: string | null; time: string }[];
};
export type VideoBoard = { at: number; cells: { name: string; row: number; col: number; items: string[] }[] };
export type Source = { id: string; detail: Detail; board: VideoBoard | null; video_id: string; title: string; channel_id: string; channel: string; published_at: Date; patch: string | null; deck: string; views: number | null };
export type Final = { levels: { level: number; games: number; units: string[] }[]; core: string[]; flex: [string, number][]; cluster: number; kit?: Record<string, { star: number; items: string[] }>; video?: number };
export type Stat = { tier: string | null; patch?: string; games: number; avg_place: number | null; top4: number | null; win: number | null; band: string; calculated_at: Date; adjusted: number | null; pick?: number;
  places?: number[] | null; spread?: 'steady' | 'swing' | null; trend?: { days: { day: string; pick: number; games: number }[]; from: number | null; to: number; dir: 'up' | 'down' | null } | null };
export type Deck = {
  id: string; name: string; carry: string | null; play_style: string | null; status: string; final: Final | null;
  sources: Source[]; stat: Stat | null; buzz: number; newest: number; badges: string[];
  // 실제 전적에서 찾은 덱이면 그 정보. members는 이 덱을 다룬 영상 덱들의 번호다.
  meta: string | null; members: string[]; names: string[]; items: { champion: string; items: string[] }[]; late: boolean; emblems: { name: string; share: number }[];
};

const DAY = 86_400_000;
const recipes = recipeData as unknown as Record<string, string[]>;
export const patchNow = (): string => currentPatch() ?? '';
// 통계가 계산된 가장 최근 패치. 새 패치 직후에는 지금 패치와 다를 수 있다.
export const statPatch = cache(async (): Promise<string> => {
  const have = new Set((await db()`select distinct patch from stats`).map((r) => r.patch as string));
  return patchList().findLast((p) => have.has(p)) ?? patchNow();
});
export const LATE = '끝까지 살아남아야 완성되는 덱이라 등수가 실제보다 높게 나와요. 그래서 티어를 매기지 않아요.';
export const isReroll = (d: { name: string; play_style: string | null }) => /리롤/.test(`${d.name} ${d.play_style ?? ''}`);

// 영상에서 나온 승인된 덱. 만료된 덱도 함께 읽는다. 상황별 추천은 이 목록을 쓴다.
export const videoDecks = cache(async (): Promise<Deck[]> => {
  const sql = db(), stat = await statPatch();
  const [rows, stats] = await Promise.all([
    sql`select d.id deck_id, d.name, d.carry, d.play_style, d.status, d.final_board, d.meta_id, s.id, s.detail, s.board, v.id video_id, v.title, v.published_at, v.patch, v.views, c.id channel_id, c.name channel
      from decks d join deck_sources s on s.deck_id = d.id join videos v on v.id = s.video_id join channels c on c.id = v.channel_id
      where d.status in ('approved', 'expired') and s.status = 'approved' order by d.id, v.published_at desc`,
    sql`select * from deck_stats where patch = ${stat}`,
  ]);
  const byDeck = new Map(stats.map((s) => [s.deck_id as string, s as unknown as Stat]));
  const decks = new Map<string, Deck>();
  for (const r of rows) {
    let d = decks.get(r.deck_id);
    if (!d) {
      d = { id: r.deck_id, name: r.name, carry: r.carry, play_style: r.play_style, status: r.status, final: r.final_board, sources: [], stat: byDeck.get(r.deck_id) ?? null, buzz: 0, newest: 0, badges: [], meta: r.meta_id, members: [], names: [], items: [], late: false, emblems: [] };
      decks.set(d.id, d);
    }
    d.sources.push({ id: r.id, detail: r.detail, board: r.board?.cells?.length ? r.board : null, video_id: r.video_id, title: r.title, channel_id: r.channel_id, channel: r.channel, published_at: r.published_at, patch: r.patch, deck: r.name, views: r.views == null ? null : Number(r.views) });
  }
  return [...decks.values()].map(finish);
});

// 화면에 보이는 덱 전체: 실제로 많이 쓰는 덱에 같은 덱을 다룬 영상을 붙이고, 이어지지 않은 영상 덱을 더한다.
export const allDecks = cache(async (): Promise<Deck[]> => {
  const [videos, metas] = await Promise.all([videoDecks(), db()`select * from meta_decks where active and patch = ${await statPatch()}`]);
  const known = new Set(metas.map((m) => m.id as string));
  return [
    ...metas.map((m) => {
      const mine = videos.filter((d) => d.meta === m.id);
      return finish({
        id: `m${m.id}`, name: popularName(mine.flatMap((d) => d.sources), patchNow(), popularName(mine.flatMap((d) => d.sources), patchList().at(-2) ?? '', m.name)), carry: m.carry, play_style: m.play_style, status: mine.length && mine.every((d) => d.status === 'expired') ? 'expired' : 'approved', final: m.final_board,
        sources: mine.flatMap((d) => d.sources).sort((a, b) => +b.published_at - +a.published_at), stat: { ...m, tier: m.late ? null : m.tier, spread: m.late || !m.places ? null : spread(m.places) } as unknown as Stat, buzz: 0, newest: 0, badges: [],
        meta: m.id, members: mine.map((d) => d.id), names: [m.name, ...mine.map((d) => d.name)], items: m.items, late: m.late, emblems: m.emblems,
      });
    }),
    ...videos.filter((d) => !d.meta || !known.has(d.meta)),
  ];
});

// 지금 뜨는 덱: 지금 패치의 최근 공략 영상이 많은 순서.
export function risingDecks(decks: Deck[], limit = 6) {
  const list = patchList(), patch = patchNow();
  return rankRising(decks.filter((d) => d.status === 'approved'), patch, list.at(-2) ?? null, Date.now(), limit);
}

// 영상 덱 번호로 찾으면 그 영상이 붙은 덱이 나온다.
export const findDeck = async (id: string) => (await allDecks()).find((d) => d.id === id || d.members.includes(id));

function finish(d: Deck): Deck {
  const now = Date.now(), patch = patchNow(), times = d.sources.map((s) => +s.published_at);
  d.badges = [];
  if (times.length) {
    const oldest = Math.min(...times);
    d.newest = Math.max(...times);
    d.buzz = new Set(d.sources.filter((s) => now - +s.published_at <= 7 * DAY).map((s) => s.channel_id)).size;
    if (now - d.newest <= DAY) d.badges.push(now - oldest <= DAY ? '새 덱' : '새 조건');
    if ((d.stat?.tier === 'S' || d.stat?.tier === 'A') && d.buzz <= 1) d.badges.push('숨은 꿀덱');
    if (d.sources.every((s) => s.patch !== patch)) d.badges.push('패치 전');
    const good = new Set(d.sources.flatMap((s) => s.detail.augments.filter((a) => a.recommend).map((a) => a.name)));
    if (d.sources.some((s) => s.detail.augments.some((a) => !a.recommend && good.has(a.name)))) d.badges.push('의견 갈림');
  }
  // 후반 완성 덱은 완성한 판만 잡혀 등수가 높게 나오므로 티어를 매기지 않고 따로 보여준다.
  if (!d.stat?.tier && !d.late) d.badges.push('표본 부족');
  return d;
}

// 가장 많이 끝난 레벨의 배치
export const mainLevel = (d: Deck) => d.final?.levels.reduce((a, b) => (b.games > a.games ? b : a), d.final.levels[0]);

// 어떻게 굴리는 덱인지. 리롤은 캐리 코스트, 나머지는 캐리를 뽑는 레벨로 정한다.
export function planOf(d: Deck): { kind: 'reroll' | '8' | '9'; text: string } | null {
  const cost = d.carry ? costOf(d.carry) : 0;
  if (!cost) return isReroll(d) ? { kind: 'reroll', text: '리롤' } : null;
  if (isReroll(d)) return { kind: 'reroll', text: cost <= 3 ? `${cost + 4}레벨 리롤` : '리롤' };
  if (d.late) return { kind: '9', text: '10레벨 운영' };
  // 5코 이상을 셋 넘게 쓰면 4코 캐리라도 9레벨까지 가야 한다.
  return cost >= 5 || (mainLevel(d)?.units ?? []).filter((u) => costOf(u) >= 5).length >= 3 ? { kind: '9', text: '9레벨 운영' } : { kind: '8', text: '8레벨 운영' };
}
// 대표 배치를 다 맞추는 데 드는 기물 값
export function goldOf(d: Deck) {
  const units = mainLevel(d)?.units;
  return units ? units.reduce((a, u) => a + costOf(u) * 3 ** ((d.final?.kit?.[u]?.star ?? 2) - 1), 0) : null;
}
// 공동 선택(초밥)에서 먼저 집을 재료. 핵심 기물 템에 많이 들어가는 순서이고, 같으면 캐리 템이 먼저다.
export function carousel(d: Deck) {
  const n = new Map<string, number>();
  for (const x of [...d.items].sort((a, b) => Number(b.champion === d.carry) - Number(a.champion === d.carry))) for (const i of x.items) for (const p of recipes[i] ?? []) n.set(p, (n.get(p) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, count]) => ({ name, count }));
}

const T = ['S', 'A', 'B', 'C'];
const tierNo = (d: Deck) => T.indexOf(d.stat?.tier ?? '') + 1 || 9;
export const byTier = (a: Deck, b: Deck) => tierNo(a) - tierNo(b) || (a.stat?.adjusted ?? 9) - (b.stat?.adjusted ?? 9);
export const byNewest = (a: Deck, b: Deck) => b.newest - a.newest;

// 카드에 보여줄 "이러면 이 덱" 조건. 이름이 있는 조건이 많은 경로를 고른다.
export function headline(d: Deck): Route | null {
  const n = (r: Route) => Math.min(3, r.all_of.reduce((a, c) => a + c.names.length, 0));
  return d.sources.flatMap((s) => s.detail.go_routes).sort((a, b) => n(b) - n(a))[0] ?? null;
}
export function ago(t: number) {
  const h = Math.floor((Date.now() - t) / 3_600_000);
  return h < 1 ? '방금' : h < 24 ? `${h}시간 전` : `${Math.floor(h / 24)}일 전`;
}
export const pct = (v: number | null | undefined) => (v === null || v === undefined ? '-' : `${(v * 100).toFixed(1)}%`);
export const num = (v: number | null | undefined) => (v === null || v === undefined ? '-' : v.toFixed(2));
export const BAND: Record<string, string> = { 'MASTER+': '마스터 이상', 'DIAMOND+': '다이아 이상' };
export const when = (d: Date | string) => new Date(d).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
