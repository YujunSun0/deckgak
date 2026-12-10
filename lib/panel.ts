import 'server-only';
import type { HexLevel } from '@/components/hex-board';
import { place } from '@/src/place.mjs';
import { placeHints, placeTips } from '@/src/place-tips.mjs';
import { idolCount, instrumentCount, PIECE_ICON, placeIdol, placeInstruments } from '@/src/pieces.mjs';
import { carousel, mainLevel, type Deck } from './decks';
import { details, synergies } from './details';
import { costOf, iconOf, kindOf } from './info';

const BEACH = '비치 팝', ROCK = '락';
// 영상에서 나온 자리 말. 배치표 아래에 보여 주고 규칙 배치에도 쓴다.
export const tipsOf = (d: Deck) => placeTips(d.sources.map((s) => s.detail));

export function boardsOf(d: Deck): HexLevel[] {
  const kit = (u: string) => d.final?.kit?.[u], tips = tipsOf(d);
  return (d.final?.levels ?? []).map(({ level, units }) => {
    const traits = synergies(units), count = (n: string) => traits.find((t) => t.name === n)?.count ?? 0;
    const cells = place(units.map((u) => ({ name: u, range: details.champions[u]?.[0].range ?? 1, role: details.champions[u]?.[0].role ?? '', items: (kit(u)?.items.length ?? 0) + (u === d.carry ? 1 : 0) })), placeHints(tips, units))
      .map((c) => ({ ...c, icon: iconOf('unit', c.name), cost: costOf(c.name), star: kit(c.name)?.star ?? null, items: (kit(c.name)?.items ?? []).map((i) => ({ name: i, icon: iconOf('item', i) })) }));
    // 락의 지옥의 우상은 앞줄에, 비치 팝 봉고는 비치 팝 챔피언 옆 빈칸에 놓는다.
    const idol = idolCount(count(ROCK)) ? placeIdol(cells) : [];
    const fans = new Set(units.filter((u) => details.champions[u]?.[0].traits.includes(BEACH)));
    const tools = placeInstruments([...cells, ...idol], instrumentCount(details.traits[BEACH]?.steps, count(BEACH)), fans);
    const pieces = [...idol, ...tools].map((p) => ({ ...p, icon: PIECE_ICON[p.name], cost: 0, star: null, items: [] }));
    return { level, cells: [...cells, ...pieces], traits: traits.map((t) => ({ ...t, icon: iconOf('trait', t.name) })) };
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
