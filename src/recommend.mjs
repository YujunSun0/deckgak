// F-04 상황별 추천. 규칙으로만 계산하고 LLM을 쓰지 않는다.
import { sameUnit } from './names.mjs';

const DAY = 86_400_000;
export const MIN_FIT = 0.4;
const AP = ['쓸데없이 큰 지팡이', '여신의 눈물'], AD = ['B.F. 대검', '곡궁'], TANK = ['쇠사슬 조끼', '음전자 망토', '거인의 허리띠'];

// 가진 재료로 목표를 차례로 만들어 만든 것만 돌려준다. 재료는 한 번씩만 쓴다.
export function make(have, targets, recipes) {
  const left = [...have], made = [];
  const take = (x) => { const i = left.indexOf(x); if (i < 0) return false; left.splice(i, 1); return true; };
  const rest = targets.filter((t) => { if (!take(t)) return true; made.push(t); return false; });
  for (const t of rest) {
    const r = recipes[t];
    if (!r) continue;
    const before = [...left];
    if (r.every(take)) made.push(t); else left.splice(0, left.length, ...before);
  }
  return made;
}

const stageNo = (s) => { const m = s?.match(/([1-7])-([1-7])/); return m ? Number(m[1]) * 10 + Number(m[2]) : null; };

// 조건 하나: 1 맞음, 0 안 맞음, 사이값은 일부, null은 입력만으로 알 수 없음
function test(c, s, recipes) {
  if (c.type === '아이템' || c.type === '상징') {
    if (c.names.length) return Math.min(1, make(s.items, c.names, recipes).length / needed(c));
    const kind = /AP|에이피|주문력/i.test(c.text) ? AP : /AD|에이디|공격력/i.test(c.text) ? AD : /탱|방템/.test(c.text) ? TANK : null;
    if (!kind) return null;
    // 상징은 이미 완성된 것이라 AP, AD 재료로 치지 않는다.
    const parts = s.items.flatMap((i) => (/상징$/.test(i) ? [] : [i, ...(recipes[i] ?? [])]));
    const n = (list) => parts.filter((i) => list.includes(i)).length;
    if (kind === TANK) return n(TANK) ? 1 : 0;
    // "AP템이 주로"처럼 쏠림을 말하므로 공격 재료 중 비율로 본다.
    return n(kind) ? n(kind) / (n(AP) + n(AD)) : 0;
  }
  if (c.type === '기물' && c.names.length) {
    const need2 = /2성/.test(c.text), need3 = /3성/.test(c.text);
    const hits = c.names.map((n) => {
      const u = s.units.find((x) => sameUnit(x.name, n));
      if (!u) return 0;
      const star = u.star ?? (u.count >= 9 ? 3 : u.count >= 3 ? 2 : 1);
      return need3 ? (star >= 3 ? 1 : 0.4) : need2 ? (star >= 2 ? 1 : 0.6) : 1;
    });
    return Math.min(1, hits.reduce((a, b) => a + b, 0) / needed(c));
  }
  return null;
}
// 나열한 이름 중 몇 개가 있어야 하는지. "중 2개 이상", "또는" 같은 말을 읽는다.
function needed(c) {
  // "구인수 포함 완제템 3개 이상"은 이름이 나온 하나만으로 맞다고 보지 않는다.
  const more = c.text.match(/포함.*?(\d)\s*개\s*이상/);
  if (more) return Math.max(Number(more[1]), c.names.length);
  const m = c.text.match(/중\s*(\d)\s*개/);
  return m ? Math.min(Number(m[1]), c.names.length) : /또는|혹은|중\s*(하나|한)|이나\s|\S나\s/.test(c.text) ? 1 : c.names.length;
}
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

// 영상이 말한 한계 시점("2-1 이전", "3-7까지")이 지났으면 0
function stageFit(stage, route, detail) {
  const now = stageNo(stage);
  if (!now) return null;
  for (const t of [route.summary, ...route.all_of.map((c) => c.text)]) {
    const m = t.match(/([1-7]-[1-7])\s*(이전|전까지|까지)/);
    if (m && now > stageNo(m[1])) return 0;
  }
  // 이 스테이지에 할 일을 영상이 알려줬으면 더 맞는다고 본다.
  return detail.steps.some((x) => x.stage?.includes(`${Math.floor(now / 10)}-`)) ? 1 : 0.5;
}

export function fitRoute(s, route, detail, deckUnits, recipes) {
  const tested = route.all_of.map((c) => ({ c, v: test(c, s, recipes) }));
  const of = (types) => tested.filter((x) => types.includes(x.c.type) && x.v !== null).map((x) => x.v);

  let item = null, unit = null;
  if (s.items.length) {
    item = avg(of(['아이템', '상징']));
    if (item === null) {
      // 아이템 조건이 없으면 핵심 아이템을 얼마나 만들 수 있는지 본다.
      const targets = [...new Set(detail.core_items.flatMap((x) => x.items))];
      const parts = s.items.filter((i) => !recipes[i]).length, possible = Math.max(1, Math.min(targets.length, Math.floor(parts / 2) + s.items.length - parts));
      item = targets.length ? Math.min(1, make(s.items, targets, recipes).length / possible) : 0;
    }
  }
  if (s.units.length) {
    unit = avg(of(['기물']));
    if (unit === null) unit = s.units.filter((u) => [...deckUnits].some((n) => sameUnit(n, u.name))).length / s.units.length;
  }
  const parts = [[0.45, item], [0.35, unit], [0.2, stageFit(s.stage, route, detail)]].filter((x) => x[1] !== null);
  const weight = parts.reduce((a, x) => a + x[0], 0);
  const raw = weight && (item !== null || unit !== null) ? parts.reduce((a, x) => a + x[0] * x[1], 0) / weight : 0;
  // 증강이나 로비처럼 입력으로 확인할 수 없는 조건이 남은 만큼 낮춘다.
  const unknown = tested.filter((x) => x.v === null).length;
  const fit = raw * (1 - 0.4 * (tested.length ? unknown / tested.length : 0));
  return { fit, met: tested.filter((x) => x.v >= 0.99).map((x) => x.c.text), partly: tested.filter((x) => x.v > 0 && x.v < 0.99).map((x) => x.c.text),
    missing: tested.filter((x) => x.v === 0).map((x) => x.c.text), unknown: tested.filter((x) => x.v === null).map((x) => x.c.text) };
}

// decks: [{id, name, final, sources: [{detail, published_at, patch, ...}]}]
export function recommend(s, decks, { recipes, patch, now = Date.now() }) {
  if (!s.items.length && !s.units.length) return [];
  const out = [];
  for (const d of decks) {
    const age = Math.min(...d.sources.map((x) => now - new Date(x.published_at).getTime()));
    if (age > 7 * DAY) continue;
    const units = new Set([...(d.final?.core ?? []), ...d.sources.flatMap((x) => [...x.detail.boards.flatMap((b) => [...b.units, ...b.optional]), ...x.detail.core_items.map((c) => c.champion)])]);
    let best = null;
    for (const src of d.sources) for (const route of src.detail.go_routes) {
      const f = fitRoute(s, route, src.detail, units, recipes);
      // 여러 조건 중 부족한 것 없이 갈 수 있는 쪽을 먼저 고른다.
      const full = f.fit >= MIN_FIT - 1e-9 && !f.missing.length;
      if (!best || Number(full) - Number(best.full) > 0 || (full === best.full && f.fit > best.fit)) best = { ...f, full, route, source: src };
    }
    if (!best) continue;
    const fresh = 0.5 ** (Math.max(0, age) / DAY / 3);
    const samePatch = d.sources.some((x) => x.patch === patch);
    out.push({ deck: d, ...best, score: best.fit * fresh * (samePatch ? 1 : 0.3) });
  }
  // 부족한 조건이 있는 덱은 아래로 내린다.
  return out.filter((x) => x.fit >= MIN_FIT - 1e-9).sort((a, b) => Number(a.missing.length > 0) - Number(b.missing.length > 0) || b.score - a.score).slice(0, 3);
}
