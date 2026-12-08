// F-10: 영상에서 뽑은 덱과 같은 덱을 라이엇 전적에서 찾아 실제 배치와 아이템 사용률을 돌려준다.
import { readFileSync } from 'node:fs';
import { anchors } from './anchors.mjs';

const load = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));
const terms = load('terms.json'), ids = load('ids.json');
const champ = new Map(terms.champions.map((c) => [c.id, c]));
const byName = new Map(terms.champions.flatMap((c) => [[c.name, c], [c.label, c]]));
const MIN = 8; // 이보다 적으면 "전적 부족"

// 라이엇 ID를 한국어 이름으로 바꾼다. 모르는 아이템은 뺀다.
export function readBoard(b) {
  const units = new Set(), star = new Map(), items = new Map();
  for (const [id, s, its] of b.units) {
    const c = champ.get(id);
    if (!c) continue;
    units.add(c.label);
    // 영상이 그냥 "아칼리"라고 한 덱도 찾을 수 있게 두 이름으로 기록한다.
    for (const name of new Set([c.label, c.name])) {
      star.set(name, Math.max(star.get(name) ?? 0, s));
      items.set(name, [...(items.get(name) ?? []), ...its.map((i) => ids.items[i]).filter(Boolean)]);
    }
  }
  return { level: b.level, place: b.place, units: [...units], star, items, traits: new Map(b.traits.map(([id, n]) => [ids.traits[id] ?? id, n])) };
}

// 닮은 배치들에서 레벨별로 가장 흔한 배치와 핵심 기물을 뽑는다.
export function summarize(near) {
  const freq = new Map();
  near.forEach((b) => b.units.forEach((u) => freq.set(u, (freq.get(u) ?? 0) + 1)));
  const typical = (list) => {
    const count = new Map();
    list.forEach((b) => { const k = [...b.units].sort().join(); count.set(k, (count.get(k) ?? 0) + 1); });
    return list.map((b) => ({ units: b.units, n: count.get([...b.units].sort().join()), f: b.units.reduce((s, u) => s + freq.get(u), 0) })).sort((x, y) => y.n - x.n || y.f - x.f)[0];
  };
  const levels = [7, 8, 9, 10].map((lv) => [lv, near.filter((b) => b.level === lv && b.units.length >= lv)]).filter(([, l]) => l.length >= 3)
    .map(([level, l]) => ({ level, games: l.length, same: typical(l).n, units: typical(l).units.sort((x, y) => freq.get(y) - freq.get(x)) }));
  const pct = [...freq].sort((x, y) => y[1] - x[1]).map(([u, n]) => [u, Math.round((n / near.length) * 100)]);
  return { levels, core: pct.filter((x) => x[1] >= 80).map((x) => x[0]), flex: pct.filter((x) => x[1] < 80 && x[1] >= 25) };
}

export function createMatcher(games) {
  const boards = games.flatMap((g) => g.boards.map(readBoard));

  function findBoards(deck) {
    const a = anchors(deck);
    if (!a.units.length && !a.traits.length) return null;
    const base = boards.filter((b) => a.units.every((u) => b.star.has(u)) && a.traits.every(([t, n]) => (b.traits.get(t) ?? 0) >= n));
    // 리롤 덱은 이름에 나온 3코 이하 기물 중 하나가 3성인 배치만 본다.
    const low = a.units.filter((u) => byName.get(u).cost <= 3);
    const reroll = /리롤/.test(`${deck.deck_name}${deck.play_style ?? ''}`) && (low.length > 0 || !a.units.length);
    const cheap = (b) => b.units.filter((u) => byName.get(u).cost <= 3);
    const starred = reroll ? base.filter((b) => (low.length ? low : cheap(b)).some((u) => b.star.get(u) >= 3)) : base;
    const pool = starred.length >= MIN ? starred : base;
    const relaxed = reroll && pool === base && starred.length < base.length;
    if (pool.length < MIN) return { anchors: a, pool: pool.length, cluster: 0 };

    // 서로 60% 이상 닮은 배치가 가장 많은 무리를 고른다. 영상에서 언급된 기물과 겹치면 우선한다.
    const hints = new Set([...deck.core_items.map((c) => c.champion), ...(deck.boards ?? []).flatMap((b) => b.units)].filter((u) => byName.has(u)));
    const sim = (x, y) => { const n = x.units.filter((u) => y.star.has(u)).length; return n / (x.units.length + y.units.length - n); };
    let best = { score: -1 };
    for (const b of pool) {
      const near = pool.filter((o) => sim(b, o) >= 0.6);
      const hit = hints.size ? [...hints].filter((u) => b.star.has(u)).length / hints.size : 0;
      const score = near.length * (0.5 + hit);
      if (score > best.score) best = { score, near };
    }
    const near = best.near;
    // 여러 덱이 섞여 하나로 고르기 어려우면 채우지 않는다.
    if (near.length < MIN || near.length < pool.length * 0.2) return { anchors: a, pool: pool.length, cluster: near.length, relaxed };
    return { anchors: a, pool: pool.length, cluster: near.length, relaxed, ...summarize(near) };
  }

  // 그 챔피언과 아이템이 함께 있던 배치에서, 아이템을 실제로 누가 들었는지 확인한다. 이상하면 경고를 돌려준다.
  function itemWarning(unit, item) {
    const list = boards.filter((b) => b.star.has(unit) && [...b.items.values()].some((x) => x.includes(item)));
    const own = list.filter((b) => b.items.get(unit).includes(item)).length;
    if (list.length < 3 || own / list.length >= 0.05) return null;
    return `전적에서는 ${unit}에게 ${item}을(를) 거의 안 줌 (${list.length}판 중 ${own}판)`;
  }

  return { boards, findBoards, itemWarning };
}
