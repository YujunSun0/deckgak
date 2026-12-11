// 실제 전적의 배치를 닮은 것끼리 묶어 덱 목록을 만든다. 영상과 상관없이 많이 쓰는 덱이 모두 나온다.
import { readFileSync } from 'node:fs';
import { anchors } from './anchors.mjs';
import { summarize } from './boards.mjs';

const load = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));
const recipes = load('recipes.json'), details = load('details.json');
const champs = new Map(load('terms.json').champions.map((c) => [c.label, c]));
// 시너지의 가장 높은 단계. 4 이상인 것만 덱 이름에 쓴다.
const top = (t) => Math.max(0, ...(details.traits[t]?.steps ?? []).map((x) => x[0]));

const SEED = 0.7, JOIN = 0.6, MERGE = 0.85, SAMPLE = 12000;
export const MIN_BOARDS = 100;

// 배치의 특징: 기물마다 1, 아이템을 많이 들수록 크게. 길이는 1로 맞춘다.
const unit = (m) => { const s = Math.hypot(...m.values()); return new Map([...m].map(([k, v]) => [k, v / s])); };
const vec = (b) => unit(new Map(b.units.map((u) => [u, 1 + 0.5 * Math.min(3, b.items.get(u)?.length ?? 0)])));
export const cosine = (a, b) => { if (a.size > b.size) [a, b] = [b, a]; let s = 0; for (const [k, v] of a) s += v * (b.get(k) ?? 0); return s; };
const center = (list) => { const m = new Map(); for (const x of list) for (const [k, v] of x.v) m.set(k, (m.get(k) ?? 0) + v); return unit(m); };
const nearest = (v, centers) => { let best = -1, top = JOIN; centers.forEach((c, i) => { const s = cosine(v, c); if (s >= top) { top = s; best = i; } }); return best; };
const split = (pool, centers) => { const out = centers.map(() => []); for (const x of pool) { const i = nearest(x.v, centers); if (i >= 0) out[i].push(x); } return out; };

// [{center, boards}]를 많이 쓰는 순서로 돌려준다.
export function findMetas(boards) {
  const pool = boards.filter((b) => b.units.length >= 6).map((b) => ({ b, v: vec(b) }));
  const step = Math.ceil(pool.length / SAMPLE) || 1, sample = pool.filter((_, i) => i % step === 0);
  const least = Math.max(5, Math.round(sample.length * 0.0016));
  let left = sample.filter((x) => x.b.level >= 8), centers = [];
  while (left.length >= least) {
    const skip = Math.max(1, Math.floor(left.length / 300));
    let best = [];
    for (let i = 0; i < left.length; i += skip) {
      const near = left.filter((x) => cosine(left[i].v, x.v) >= SEED);
      if (near.length > best.length) best = near;
    }
    if (best.length < least) break;
    centers.push(center(best));
    const used = new Set(best);
    left = left.filter((x) => !used.has(x));
  }
  for (let k = 0; k < 8; k++) {
    const groups = split(sample, centers).filter((g) => g.length >= least);
    centers = groups.map(center);
    for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) {
      if (cosine(centers[i], centers[j]) < MERGE) continue;
      groups[i].push(...groups[j]);
      centers[i] = center(groups[i]);
      groups.splice(j, 1); centers.splice(j, 1);
      j = i;
    }
  }
  return split(pool, centers).map((g, i) => ({ center: centers[i], boards: g.map((x) => x.b) }))
    .filter((m) => m.boards.length >= MIN_BOARDS).sort((a, b) => b.boards.length - a.boards.length);
}

const ATTACK = new Set(['B.F. 대검', '곡궁', '쓸데없이 큰 지팡이', '여신의 눈물', '연습용 장갑']);
const power = (item) => (recipes[item] ?? []).filter((p) => ATTACK.has(p)).length;

// 자주 드는 아이템 3개. 도적의 장갑은 혼자 들므로 가장 많을 때만 넣는다.
function topItems(boards, u) {
  const count = new Map();
  for (const b of boards) for (const i of new Set(b.items.get(u) ?? [])) count.set(i, (count.get(i) ?? 0) + 1);
  const list = [...count].sort((a, b) => b[1] - a[1]).map(([i]) => i);
  return list[0]?.includes('도적의 장갑') ? [list[0]] : list.filter((i) => !i.includes('도적의 장갑')).slice(0, 3);
}

// 덱의 이름, 캐리, 대표 배치, 많이 쓰는 아이템
export function describe({ boards }) {
  const n = boards.length, freq = new Map();
  for (const b of boards) for (const u of b.units) freq.set(u, (freq.get(u) ?? 0) + 1);
  const often = [...freq].filter(([, c]) => c >= n * 0.4).map(([u]) => u);
  const mean = (u, f) => boards.reduce((s, b) => s + (b.items.get(u) ?? []).reduce((x, i) => x + f(i), 0), 0) / n;
  const hit = often.map((u) => [u, mean(u, power)]).sort((a, b) => b[1] - a[1]);
  const lead = hit.slice(0, hit[1]?.[1] >= hit[0][1] * 0.7 ? 2 : 1).map(([u]) => u).sort((a, b) => mean(b, () => 1) - mean(a, () => 1));
  const carry = lead[0];
  const reroll = champs.get(carry).cost <= 3 && boards.filter((b) => b.star.get(carry) >= 3).length >= n * 0.3;
  // 끝 단계에 가장 가깝게 모은 시너지
  const traits = new Map();
  for (const b of boards) for (const [t, c] of b.traits) if (top(t) >= 4) { const x = traits.get(t) ?? { n: 0, sum: 0 }; x.n++; x.sum += c; traits.set(t, x); }
  const main = [...traits].filter(([, x]) => x.n >= n * 0.6).map(([t, x]) => [t, x.sum / x.n / top(t)]).filter((x) => x[1] >= 0.5).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const items = often.map((u) => [u, mean(u, () => 1)]).filter((x) => x[1] >= 1).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([u]) => {
    return { champion: u, items: topItems(boards, u) };
  });
  const s = summarize(boards), kit = {};
  // 기물마다 몇 성까지 올리고 무슨 아이템을 드는지. 잘된 판(4등 이내)을 기준으로 한다.
  for (const u of new Set(s.levels.flatMap((l) => l.units))) {
    const all = boards.filter((b) => b.star.has(u)), good = all.filter((b) => b.place <= 4), list = good.length >= 10 ? good : all;
    const star = [3, 2].find((x) => list.filter((b) => b.star.get(u) >= x).length >= list.length * 0.5) ?? 1;
    const held = list.reduce((x, b) => x + (b.items.get(u)?.length ?? 0), 0) / list.length;
    kit[u] = { star, items: held >= 1.5 ? topItems(list, u) : [] };
  }
  const worn = new Map();
  for (const b of boards) for (const i of new Set([...b.items.values()].flat())) if (/ 상징$/.test(i)) worn.set(i, (worn.get(i) ?? 0) + 1);
  const emblems = [...worn].filter((x) => x[1] >= n * 0.15).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([name, c]) => ({ name, share: c / n }));
  const title = (us) => [main, ...us, reroll && '리롤'].filter(Boolean).join(' ');
  const more = hit.map(([u]) => u).find((u) => !lead.includes(u));
  return { name: title(lead), long: title(more ? [...lead, more] : lead), carry, play_style: reroll ? '리롤' : null, items, emblems,
    final: s.levels.length ? { levels: s.levels, core: s.core, flex: s.flex, cluster: n, kit } : null,
    late: boards.filter((b) => b.level >= 9).length >= n * 0.85 && boards.filter((b) => b.place <= 4).length >= n * 0.75 };
}

// 영상 덱이 어느 덱인지: 영상 덱과 닮은 전적의 절반 이상이 한 묶음에 있고, 그 묶음이 같은 캐리를 쓸 때만 잇는다.
// 닮은 전적은 덱 이름의 챔피언(카이사 드레이븐이면 둘 다)을 모두 쓴 배치만 센다. 캐리만 보면
// 앞라인이 겹치는 다른 덱(재주꾼 베인)에 표가 몰려 제 묶음(재주꾼 드레이븐 리롤)을 놓친다.
export function matchMeta(deck, final, metas, boards) {
  if (!final) return null;
  const carry = boards.some((b) => b.star.has(deck.carry)) ? deck.carry : null;
  const need = anchors({ deck_name: deck.name, carry }).units.filter((u) => boards.some((b) => b.star.has(u)));
  const sets = final.levels.map((l) => new Set(l.units));
  const like = (b) => (!carry || b.star.has(carry)) && need.every((u) => b.star.has(u)) && sets.some((s) => b.units.filter((u) => s.has(u)).length / s.size >= 0.7 - 1e-9);
  const total = boards.filter(like).length;
  const best = metas.map((m) => [m, m.boards.filter(like).length]).sort((a, b) => b[1] - a[1])[0];
  if (!best || !total || best[1] < total * 0.5) return null;
  // 덱 이름에 나온 챔피언도 그 묶음에서 절반 이상 써야 한다.
  return anchors({ deck_name: deck.name, carry }).units.every((u) => best[0].boards.filter((b) => b.star.has(u)).length >= best[0].boards.length * 0.5) ? best[0] : null;
}
