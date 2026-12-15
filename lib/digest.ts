// 덱 상세에서 여러 영상의 같은 항목을 줄여 보여 준다. 많이 겹치는 것만 펼치고 나머지는 접는다.
// sources는 최신 영상이 앞에 온다. 동점이면 최신 영상 쪽을 먼저 쓴다.
type Route = { summary: string; all_of: { names: string[] }[] };
type Board = { kind: string; level: number | null; units: string[]; optional: string[]; note: string | null };
type Step = { stage: string | null; action: string; reason: string | null };
export type DigestSource = {
  video_id: string; channel: string;
  detail: { go_routes: Route[]; stop_conditions: { text: string }[]; core_items: { champion: string; items: string[] }[]; boards: Board[]; steps: Step[] };
};

const radiant = (n: string) => n.startsWith('찬란한 ');
function tally(lists: string[][]) {
  const n = new Map<string, number>();
  for (const list of lists) for (const x of new Set(list)) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1]);
}

// 핵심 템: 챔피언마다 영상에서 가장 많이 나온 완성 아이템 3개를 3신기로, 나머지는 대체템으로 둔다.
// 조합 재료(parts)는 3신기에 넣지 않고 대체템 뒤에 둔다.
// 캐리와 덱 이름의 챔피언(keep)은 늘 맨 앞에 펼친다. 나머지는 영상 두 곳 이상이 말해야 펼치고, 한 곳만 말하면 접는다.
export function coreItems(sources: { detail: Pick<DigestSource["detail"], "core_items"> }[], { keep = [], parts = new Set() }: { keep?: string[]; parts?: Set<string> } = {}) {
  const by = new Map<string, string[][]>();
  for (const s of sources) {
    const mine = new Map<string, string[]>();
    for (const r of s.detail.core_items) mine.set(r.champion, [...(mine.get(r.champion) ?? []), ...r.items.filter((i) => !radiant(i))]);
    for (const [c, items] of mine) if (items.length) by.set(c, [...(by.get(c) ?? []), items]);
  }
  const rank = (c: string) => { const i = keep.indexOf(c); return i < 0 ? keep.length : i; };
  const all = [...by].map(([champion, lists]) => {
    const ranked = tally(lists).map(([n]) => n), done = ranked.filter((n) => !parts.has(n));
    return { champion, videos: lists.length, best: done.slice(0, 3), other: [...done.slice(3), ...ranked.filter((n) => parts.has(n))] };
  }).filter((x) => x.best.length).sort((a, b) => rank(a.champion) - rank(b.champion) || b.videos - a.videos);
  const main = all.filter((x) => x.videos >= 2 || keep.includes(x.champion));
  return main.length ? { main, rest: all.filter((x) => !main.includes(x)) } : { main: all, rest: [] };
}

// 이러면 간다: 여러 영상이 같이 말한 조건(챔피언, 아이템, 증강)을 세고,
// 그 조건을 많이 담은 문장 3개만 펼친다. 같은 조건만 담은 문장은 한 번만 고른다.
export function goRoutes<R extends Route>(sources: { detail: { go_routes: R[] } }[], show = 3) {
  const per = sources.map((s) => s.detail.go_routes.flatMap((r) => r.all_of.flatMap((c) => c.names)));
  const count = new Map(tally(per));
  const rows = sources.flatMap((s) => s.detail.go_routes).map((row, i) => {
    const names = [...new Set(row.all_of.flatMap((c) => c.names))];
    return { row, i, key: [...names].sort().join('|'), score: names.reduce((t, n) => t + (count.get(n) ?? 0) - 1, 0) };
  });
  const order = [...rows].sort((a, b) => b.score - a.score || a.i - b.i), seen = new Set<string>(), top: typeof rows = [];
  for (const r of order) if (top.length < show && r.key && !seen.has(r.key)) { seen.add(r.key); top.push(r); }
  for (const r of order) if (top.length < show && !top.includes(r)) top.push(r);
  const picked = new Set(top);
  return {
    chips: [...count].filter(([n, c]) => c >= 2 && !radiant(n)).slice(0, 6).map(([name, videos]) => ({ name, videos })),
    top: top.map((r) => r.row), rest: rows.filter((r) => !picked.has(r)).map((r) => r.row),
  };
}

// 초중반 빌드업: 단계(초반, 중반)마다 다른 영상과 기물이 가장 많이 겹치는 배치 하나만 펼친다.
export function buildUps<B extends Board>(boards: B[]) {
  const kinds = [...new Set(boards.map((b) => b.kind))];
  const sim = (a: string[], b: string[]) => { const x = new Set(a); const both = b.filter((u) => x.has(u)).length; return both / (new Set([...a, ...b]).size || 1); };
  const top = kinds.map((k) => {
    const list = boards.filter((b) => b.kind === k);
    return list.map((b) => ({ b, s: list.reduce((t, o) => t + (o === b ? 0 : sim(b.units, o.units)), 0) })).sort((p, q) => q.s - p.s)[0].b;
  });
  return { top, rest: boards.filter((b) => !top.includes(b)) };
}

// 운영 순서: 단계를 가장 길게 짚은 영상(같으면 최신) 하나의 순서를 펼치고, 다른 영상 순서는 접는다.
// 특정 변형만 다룬 짧은 영상보다 처음부터 끝까지 짚은 영상이 대표로 낫다.
export function stepPlan<S extends DigestSource>(sources: S[]) {
  const has = sources.filter((s) => s.detail.steps.length);
  const main = has.reduce<S | undefined>((m, s) => (!m || s.detail.steps.length > m.detail.steps.length ? s : m), undefined);
  return { main: main ?? null, rest: has.filter((s) => s !== main) };
}
