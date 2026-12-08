// 시너지 세기와 스미치 해금 조합 찾기. 화면에서 바로 계산한다.

// units: [{name, traits, star, emblems?}] → Map(시너지 → 수). 같은 기물은 한 번만 세고, K/DA는 별 레벨만큼 센다.
export function countTraits(units) {
  const best = new Map(), n = new Map();
  for (const u of units) if (!best.has(u.name) || best.get(u.name).star < u.star) best.set(u.name, u);
  for (const u of best.values()) for (const t of new Set(u.traits)) n.set(t, (n.get(t) ?? 0) + (t === 'K/DA' ? u.star : 1));
  // 상징은 그 시너지가 없는 기물에게만 효과가 있다.
  for (const u of units) for (const t of new Set(u.emblems ?? [])) if (!u.traits.includes(t)) n.set(t, (n.get(t) ?? 0) + (t === 'K/DA' ? u.star : 1));
  return n;
}
// traits: {이름: {styles: [[수, 단계]], unique}} → 켜진 것 먼저, 많이 모은 순서
export function traitList(counts, traits) {
  return [...counts].filter(([t]) => traits[t]).map(([name, count]) => {
    let rank = null, at = 0, next = null;
    for (const [n, style] of traits[name].styles) { if (count >= n && n > at) { rank = style; at = n; } else if (n > count && next === null) next = n; }
    return { name, count, rank: rank && traits[name].unique ? 'unique' : rank, next };
  }).sort((a, b) => Number(!a.rank) - Number(!b.rank) || Number(a.rank === 'unique') - Number(b.rank === 'unique') || b.count - a.count);
}

// 스미치 해금: 9레벨에서 고유 시너지를 뺀 시너지 9개
export const GOAL = 9, SIZE = 9;
const NOT_COUNTED = new Set(['콜라보', '신비로운 악기']);
export const counts4 = (name, traits) => !!traits[name] && !traits[name].unique && !NOT_COUNTED.has(name);

// picked: 가진 기물 이름, champs: [{name, cost, traits, locked}], emblems: 가진 상징의 시너지
// → {need, list: [{add, drop, gold, traits}]} 새로 넣는 기물이 적고 싼 순서. 못 찾으면 list가 비어 있다.
export function findSmeech(picked, champs, traits, { emblems = /** @type {string[]} */ ([]), locked = false, limit = 6, width = 400 } = {}) {
  const names = Object.keys(traits).filter((t) => counts4(t, traits)), id = new Map(names.map((t, i) => [t, i]));
  const min = names.map((t) => traits[t].styles[0][0]);
  const vec = (c) => c.traits.filter((t) => id.has(t)).map((t) => id.get(t));
  const all = new Map(champs.map((c) => [c.name, { ...c, v: vec(c) }]));
  const pool = [...all.values()].filter((c) => !['스미치', '내셔 남작'].includes(c.name) && c.cost < 7 && (locked || !c.locked) && c.v.length && !picked.includes(c.name));
  const grade = (n) => { let on = 0, near = 0; for (let i = 0; i < min.length; i++) { if (n[i] >= min[i]) on++; else near += n[i] / min[i]; } return [on, near]; };

  function grow(keep, w) {
    const base = new Array(names.length).fill(0), kda = id.get('K/DA');
    // 이미 가진 K/DA 기물은 2성으로 본다.
    for (const name of keep) for (const t of all.get(name)?.v ?? []) base[t] += t === kda ? 2 : 1;
    for (const t of emblems) if (id.has(t)) base[id.get(t)]++;
    let layer = [{ n: base, add: [], gold: 0, on: grade(base)[0] }];
    for (let depth = 0; ; depth++) {
      const done = layer.filter((s) => s.on >= GOAL);
      if (done.length) return done;
      if (depth >= SIZE - keep.length) return [];
      const next = new Map();
      for (const s of layer) for (const c of pool) {
        if (s.add.includes(c.name)) continue;
        const add = [...s.add, c.name].sort(), key = add.join();
        if (next.has(key)) continue;
        const n = s.n.slice();
        for (const t of c.v) n[t]++;
        const [on, near] = grade(n), gold = s.gold + c.cost;
        next.set(key, { n, add, gold, on, score: on + near * 0.6 - gold * 0.015 });
      }
      layer = [...next.values()].sort((a, b) => b.score - a.score).slice(0, w);
      // 폭을 자르기 전에 다 된 조합이 있으면 그 안에서 싼 것을 고른다.
      const full = [...next.values()].filter((s) => s.on >= GOAL);
      if (full.length) return full;
    }
  }
  const out = (list, drop) => list.map((s) => ({ add: s.add, drop, gold: s.gold, traits: names.filter((_, i) => s.n[i] >= min[i]).map((t) => ({ name: t, count: s.n[id.get(t)] })) }));
  const finish = (list) => list.sort((a, b) => a.add.length - b.add.length || a.gold - b.gold).slice(0, limit);

  if (picked.length <= SIZE) {
    const list = out(grow(picked, width), []);
    if (list.length) return finish(list);
  }
  // 자리가 모자라면 한두 명을 바꿔본다.
  for (let k = Math.max(1, picked.length - SIZE); k <= 2 && k < picked.length; k++) {
    const drops = k === 1 ? picked.map((p) => [p]) : picked.flatMap((p, i) => picked.slice(i + 1).map((q) => [p, q]));
    const list = drops.flatMap((d) => out(grow(picked.filter((p) => !d.includes(p)), 80), d));
    if (list.length) return finish(list);
  }
  return [];
}
