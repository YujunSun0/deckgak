// F-10 티어, F-12 통계. 게임 목록을 받아 계산만 한다.
import { createMatcher, readBoard } from './boards.mjs';
import { describe, findMetas, matchMeta } from './meta.mjs';
import { trend } from './trend.mjs';
import { readFileSync } from 'node:fs';

const { champions } = JSON.parse(readFileSync(new URL('../data/terms.json', import.meta.url), 'utf8'));
const real = new Set(champions.map((c) => c.name));
export const MIN_GAMES = 100;

export const adjusted = (avg, n) => (avg * n + 4.5 * 100) / (n + 100);
export const tierOf = (avg, n) => {
  if (n < MIN_GAMES) return null;
  const a = adjusted(avg, n);
  return a <= 4.2 ? 'S' : a <= 4.4 ? 'A' : a <= 4.6 ? 'B' : 'C';
};

class Tally {
  n = 0; sum = 0; t4 = 0; w = 0; sub = new Map(); sets = new Map();
  add(place, subs = []) {
    this.n++; this.sum += place; this.t4 += place <= 4 ? 1 : 0; this.w += place === 1 ? 1 : 0;
    for (const s of subs) {
      const x = this.sub.get(s) ?? { n: 0, sum: 0 };
      x.n++; x.sum += place;
      this.sub.set(s, x);
    }
  }
  addSet(place, items) {
    const k = [...items].sort().join('|'), x = this.sets.get(k) ?? { n: 0, sum: 0 };
    x.n++; x.sum += place;
    this.sets.set(k, x);
  }
  // 자주 쓴 아이템 3개 묶음
  topSets(k) { return [...this.sets].sort((a, b) => b[1].n - a[1].n || a[1].sum / a[1].n - b[1].sum / b[1].n).slice(0, k).map(([key, x]) => ({ items: key.split('|'), games: x.n, avg: x.sum / x.n })); }
  row() { return { games: this.n, avg_place: this.sum / this.n, top4: this.t4 / this.n, win: this.w / this.n }; }
  top(k) { return [...this.sub].sort((a, b) => b[1].n - a[1].n).slice(0, k).map(([name, x]) => ({ name, games: x.n, avg: x.sum / x.n })); }
}
const at = (map, key) => { if (!map.has(key)) map.set(key, new Tally()); return map.get(key); };

export function generalStats(games) {
  const total = new Tally(), unit = new Map(), item = new Map(), trait = new Map();
  for (const b of games.flatMap((g) => g.boards.map(readBoard))) {
    total.add(b.place);
    const holders = new Map();
    for (const u of b.units) {
      const its = [...new Set(b.items.get(u))];
      at(unit, u).add(b.place, its);
      const all = b.items.get(u);
      // 도적의 장갑은 나머지 두 개가 무작위라 뺀다.
      if (all.length === 3 && !all.some((i) => i.includes('도적의 장갑'))) at(unit, u).addSet(b.place, all);
      for (const i of its) holders.set(i, [...(holders.get(i) ?? []), u]);
    }
    for (const [i, us] of holders) at(item, i).add(b.place, us);
    for (const [t, n] of b.traits) at(trait, `${t} ${n}`).add(b.place);
  }
  const rows = (kind, map, k) => [...map].map(([name, t]) => ({ kind, name, ...t.row(), extra: k ? { top: t.top(k), ...(kind === 'unit' ? { sets: t.topSets(3) } : {}) } : null }));
  return [{ kind: 'total', name: '', ...total.row(), extra: { games: games.length } }, ...rows('unit', unit, 3), ...rows('item', item, 3), ...rows('trait', trait, 0)];
}

// decks: [{id, name, carry, details: [영상이 설명한 덱]}]
// 전적에서 덱의 대표 배치를 찾는다. 영상마다 찾아보고 비슷한 배치가 가장 많은 것을 쓴다.
export function findFinals(games, decks) {
  const { findBoards } = createMatcher(games);
  const out = new Map();
  for (const d of decks) {
    const found = d.details.map((x) => findBoards({ ...x, carry: x.carry ?? d.carry })).filter((f) => f?.levels?.length).sort((a, b) => b.cluster - a.cluster)[0];
    out.set(d.id, found ? { levels: found.levels, core: found.core, flex: found.flex, cluster: found.cluster } : null);
  }
  return out;
}

// 게임의 배치마다 가장 많이 겹치는 덱 하나로 센다.
export function deckStats(boards, decks, finals) {
  const list = decks.filter((d) => finals.get(d.id)).map((d) => ({ id: d.id, carry: real.has(d.carry) ? d.carry : null, boards: finals.get(d.id).levels.map((l) => new Set(l.units)) }));
  const tally = new Map(decks.map((d) => [d.id, new Tally()]));
  for (const b of boards) {
    let best = null, top = 0.7 - 1e-9, size = 0;
    for (const d of list) {
      if (d.carry && !b.star.has(d.carry)) continue;
      for (const f of d.boards) {
        const hit = b.units.filter((u) => f.has(u)).length, r = hit / f.size;
        // 비율이 같으면 더 많은 기물이 겹치는 덱
        if (r > top || (best && Math.abs(r - top) < 1e-9 && hit > size)) { best = d.id; top = r; size = hit; }
      }
    }
    if (best) tally.get(best).add(b.place);
  }
  return new Map([...tally].map(([id, t]) => [id, t.n ? t.row() : { games: 0, avg_place: null, top4: null, win: null }]));
}

// 실제 전적에서 많이 쓰는 덱(metas)과 영상 덱의 성적. 한 판은 한 덱에만 센다.
export function rankDecks(games, decks) {
  const boards = games.flatMap((g) => g.boards.map((x) => Object.assign(readBoard(x), { high: g.band === 'MASTER+', at: g.played_at ? +g.played_at : null })));
  const high = boards.filter((b) => b.high);
  const found = findMetas(boards), finals = findFinals(games, decks), names = new Set();
  // 마스터 이상이 100판을 넘으면 그 성적을, 아니면 다이아 이상 성적을 쓴다.
  const pick = (m, all) => {
    const enough = m.games >= MIN_GAMES, s = enough ? m : all;
    return { band: enough ? 'MASTER+' : 'DIAMOND+', ...s, adjusted: s.games ? adjusted(s.avg_place, s.games) : null, tier: tierOf(s.avg_place ?? 4.5, s.games) };
  };
  const rowOf = (list) => { const t = new Tally(); for (const b of list) t.add(b.place); return t.n ? t.row() : { games: 0, avg_place: null, top4: null, win: null }; };
  const metas = found.map((m) => {
    const { long, ...d } = describe(m), stat = pick(rowOf(m.boards.filter((b) => b.high)), rowOf(m.boards));
    // 티어와 같은 구간의 배치로 등수 분포와 픽률 흐름을 본다.
    const top = stat.band === 'MASTER+', mine = top ? m.boards.filter((b) => b.high) : m.boards;
    const places = [1, 2, 3, 4, 5, 6, 7, 8].map((p) => mine.filter((b) => b.place === p).length);
    const name = names.has(d.name) ? long : d.name;
    names.add(name);
    return { ...d, name, center: m.center, ...stat, pick: stat.games / (top ? high : boards).length, places, trend: trend(mine, top ? high : boards) };
  });
  const linked = new Map(decks.map((d) => [d.id, found.indexOf(matchMeta(d, finals.get(d.id), found, boards))]));
  // 이어진 덱이 없는 영상 덱은 남은 전적으로 따로 센다.
  const counted = new Set(found.flatMap((m) => m.boards)), left = boards.filter((b) => !counted.has(b));
  const alone = decks.filter((d) => linked.get(d.id) < 0);
  const m = deckStats(left.filter((b) => b.high), alone, finals), all = deckStats(left, alone, finals);
  const ranked = decks.map((d) => {
    const i = linked.get(d.id), final = finals.get(d.id);
    if (i < 0) return { deck_id: d.id, meta: i, final, ...pick(m.get(d.id), all.get(d.id)) };
    const { band, games: n, avg_place, top4, win, adjusted: adj, tier } = metas[i];
    return { deck_id: d.id, meta: i, final, band, games: n, avg_place, top4, win, adjusted: adj, tier };
  });
  return { metas, ranked };
}
