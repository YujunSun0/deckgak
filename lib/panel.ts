import 'server-only';
import type { HexLevel } from '@/components/hex-board';
import { place } from '@/src/place.mjs';
import { placeHints, placeTips } from '@/src/place-tips.mjs';
import { placeRules } from '@/src/place-rules.mjs';
import { IDOL, idolCount, INSTRUMENT, instrumentCount, PIECE_ICON, placeIdol, placeInstruments } from '@/src/pieces.mjs';
import { fromVideo } from '@/src/video-place.mjs';
import { carousel, mainLevel, type Deck } from './decks';
import { details, synergies } from './details';
import { costOf, iconOf, kindOf } from './info';

const BEACH = '비치 팝', ROCK = '락';
// 영상에서 나온 자리 말. 배치표 아래에 보여 주고 규칙 배치에도 쓴다.
export const tipsOf = (d: Deck) => placeTips(d.sources.map((s) => s.detail));

// 영상 배치 그림에서 읽은 자리(최신 영상부터). 있으면 기본 자리 대신 쓴다.
export const videoBoardsOf = (d: Deck) => [...d.sources].sort((a, b) => +b.published_at - +a.published_at)
  .filter((s) => s.board).map((s) => ({ cells: s.board!.cells, video_id: s.video_id, at: s.board!.at, channel: s.channel }));

export function boardsOf(d: Deck): HexLevel[] {
  const kit = (u: string) => d.final?.kit?.[u], tips = tipsOf(d), videos = videoBoardsOf(d);
  return (d.final?.levels ?? []).map(({ level, units }) => {
    const traits = synergies(units), count = (n: string) => traits.find((t) => t.name === n)?.count ?? 0;
    const info = (u: string) => details.champions[u]?.[0];
    const rules = placeRules(units.map((u) => ({ name: u, range: info(u)?.range ?? 1, traits: info(u)?.traits ?? [] })), new Set(traits.map((t) => t.name)));
    const hints = placeHints(tips, units, d.sources.map((s) => s.detail));
    const base = place(units.map((u) => ({ name: u, range: info(u)?.range ?? 1, role: info(u)?.role ?? '', items: (kit(u)?.items.length ?? 0) + (u === d.carry ? 1 : 0) })), { ...hints, dive: [...new Set([...hints.line, ...rules.dive])], alone: rules.alone });
    const seen = fromVideo(units, videos, base);
    const cells = (seen?.cells ?? base)
      .map((c) => ({ ...c, icon: iconOf('unit', c.name), cost: costOf(c.name), star: kit(c.name)?.star ?? null, items: (kit(c.name)?.items ?? []).map((i) => ({ name: i, icon: iconOf('item', i) })) }));
    // 락의 지옥의 우상은 앞줄에, 비치 팝 봉고는 비치 팝 챔피언 옆 빈칸에 놓는다. 영상에 자리가 있으면 그 자리를 먼저 쓴다.
    const need: Record<string, number> = { [IDOL]: idolCount(count(ROCK)), [INSTRUMENT]: instrumentCount(details.traits[BEACH]?.steps, count(BEACH)) };
    const keep = (seen?.pieces ?? []).filter((p) => need[p.name] > 0 && need[p.name]-- > 0);
    const idol = need[IDOL] > 0 ? placeIdol([...cells, ...keep]) : [];
    const fans = new Set(units.filter((u) => details.champions[u]?.[0].traits.includes(BEACH)));
    const tools = placeInstruments([...cells, ...keep, ...idol], need[INSTRUMENT], fans);
    const pieces = [...keep, ...idol, ...tools].map((p) => ({ ...p, icon: PIECE_ICON[p.name], cost: 0, star: null, items: [] }));
    const from = seen ? { video_id: seen.board.video_id, at: seen.board.at, channel: seen.board.channel } : null;
    return { level, cells: [...cells, ...pieces], traits: traits.map((t) => ({ ...t, icon: iconOf('trait', t.name) })), from, rules: seen ? [] : rules.notes };
  });
}

export const carouselOf = (d: Deck) => carousel(d).map((x) => ({ ...x, icon: iconOf('item', x.name) }));
// 티어표에서 펼쳤을 때 보여줄 내용
export function panelOf(d: Deck) {
  const go = d.sources.flatMap((s) => s.detail.go_routes), stop = d.sources.flatMap((s) => s.detail.stop_conditions);
  const named = (n: string) => { const kind = kindOf(n); return { name: n, kind, icon: kind ? iconOf(kind, n) : undefined }; };
  return {
    levels: boardsOf(d), tips: tipsOf(d), start: mainLevel(d)?.level ?? 0, video: d.sources.length > 0, carousel: carouselOf(d),
    stat: d.stat?.games ? { top4: d.stat.top4, win: d.stat.win, games: d.stat.games } : null,
    go: go.slice(0, 3).map((r) => ({ text: r.summary, names: [...new Set(r.all_of.flatMap((c) => c.names))].slice(0, 4).map(named) })),
    stop: stop.slice(0, 2).map((x) => x.text), more: Math.max(0, go.length - 3) + Math.max(0, stop.length - 2),
  };
}
export type PanelData = ReturnType<typeof panelOf>;
