// CommunityDragon: 게임 파일을 풀어 공개하는 곳. 스킬, 시너지, 아이템 설명을 게임 문구 그대로 만든다.
// latest는 지금 서버, pbe는 시험 서버다. 새 시즌은 출시 2~3주 전에 pbe에 먼저 나온다.
import { clean } from './gametext.mjs';

export const BASE = 'https://raw.communitydragon.org';
export const STYLE = { 1: 'bronze', 3: 'silver', 4: 'gold', 5: 'gold', 6: 'chromatic' };

export async function getJson(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}

export const setNumber = (id) => Number(String(id).match(/(\d+)(?!.*\d)/)?.[1] ?? NaN);

// 우리 챔피언 id가 가장 많이 든 세트. 80% 미만이면 없다고 본다.
export function findSet(data, ids) {
  const want = new Set(ids);
  let best = null, hit = 0;
  for (const s of data.setData ?? []) {
    const n = s.champions.filter((c) => want.has(c.apiName)).length;
    if (n > hit) [best, hit] = [s, n];
  }
  return hit >= want.size * 0.8 ? best : null;
}

// 일반 게임 세트 중 가장 높은 번호 (TFTSet20 같은 것만, PAIRS·TURBO 같은 모드는 뺀다)
export function newestSet(data) {
  return Math.max(0, ...(data.setData ?? []).map((s) => s.mutator.match(/^TFTSet(\d+)$/)?.[1]).filter(Boolean).map(Number));
}

const lower = (o) => Object.fromEntries(Object.entries(o ?? {}).map(([k, v]) => [k.toLowerCase(), v]));
// 화면에 보이는 크기로 바꿀 때 곱하는 값. 주문력은 100, 공격력은 100%(=1)에서 시작한다. 나머지는 챔피언마다 달라 계산하지 않는다.
const STAT_BASE = { 0: 100, 3: 1 };

// 계산식 하나를 별 레벨(star) 기준으로 푼다. 모르는 식이면 null.
export function evaluate(part, ctx, star) {
  if (part == null) return null;
  const ev = (p) => evaluate(p, ctx, star);
  const all = (ps) => { const v = (ps ?? []).map(ev); return v.some((x) => x == null) ? null : v; };
  switch (part.__type) {
    case 'GameCalculation': {
      const v = all(part.mFormulaParts);
      if (!v) return null;
      let sum = v.reduce((a, b) => a + b, 0);
      if (part.mMultiplier) { const m = ev(part.mMultiplier); if (m == null) return null; sum *= m; }
      return part.mDisplayAsPercent ? sum * 100 : sum;
    }
    case 'NamedDataValueCalculationPart': return ctx.value(part.mDataValue, star);
    case 'NumberCalculationPart': return part.mNumber ?? 0;
    case 'SumOfSubPartsCalculationPart': { const v = all(part.mSubparts); return v && v.reduce((a, b) => a + b, 0); }
    case 'ProductOfSubPartsCalculationPart': { const a = ev(part.mPart1), b = ev(part.mPart2); return a == null || b == null ? null : a * b; }
    case 'ExponentSubPartsCalculationPart': { const a = ev(part.part1), b = ev(part.part2); return a == null || b == null ? null : a ** b; }
    case 'ClampSubPartsCalculationPart': {
      const v = all(part.mSubparts);
      if (!v) return null;
      const s = v.reduce((a, b) => a + b, 0);
      return Math.min(part.mCeiling ?? Infinity, Math.max(part.mFloor ?? -Infinity, s));
    }
    case 'SubPartScaledProportionalToStat': {
      const base = STAT_BASE[part.mStat ?? 0], v = ev(part.mSubpart);
      return base == null || v == null ? null : v * (part.mRatio ?? 1) * base;
    }
    case 'StatByCoefficientCalculationPart': {
      const base = STAT_BASE[part.mStat ?? 0];
      return base == null ? null : (part.mCoefficient ?? 1) * base;
    }
    case 'StatByNamedDataValueCalculationPart': {
      const base = STAT_BASE[part.mStat ?? 0], v = ctx.value(part.mDataValue, star);
      return base == null || v == null ? null : v * base;
    }
    default:
      // 다른 계산식을 가리키는 식({f3cbe7b2} 등)
      if (part.mSpellCalculationKey) return ctx.calc(part.mSpellCalculationKey, star);
      return null;
  }
}

const round = (n, digits) => {
  const d = digits ?? (Math.abs(n) < 10 && !Number.isInteger(Math.round(n * 100) / 100) ? 2 : 0);
  return String(Number(n.toFixed(d)));
};

// "@Name@", "@Name*100@" 자리에 1~3성 값을 넣는다. 모르면 ?로 두어 clean()이 그 줄을 뺀다.
export function fill(desc, valueAt, { stars = [1, 2, 3], precision = () => undefined } = {}) {
  return String(desc ?? '').replace(/@([^@*]+)(?:\*(-?[\d.]+))?@/g, (_, name, times) => {
    const vals = stars.map((s) => valueAt(name, s));
    if (vals.some((v) => v == null || Number.isNaN(v))) return '?';
    const shown = vals.map((v) => round(v * (times ? Number(times) : 1), precision(name)));
    return shown.every((x) => x === shown[0]) ? shown[0] : shown.join('/');
  });
}

// 챔피언 스킬. spell은 게임 파일(.bin.json)의 mSpell. 없으면 변수만으로 채운다.
export function abilityText(ability, spell) {
  const vars = lower(Object.fromEntries((ability.variables ?? []).map((v) => [v.name, v.value])));
  const calcs = lower(spell?.mSpellCalculations);
  for (const d of spell?.mDataValues ?? []) if (d.mName && d.mValues && !(d.mName.toLowerCase() in vars)) vars[d.mName.toLowerCase()] = d.mValues;
  const seen = new Set();
  const ctx = {
    value: (name, star) => { const v = vars[String(name).toLowerCase()]; return Array.isArray(v) ? v[star] ?? null : v ?? null; },
    calc: (name, star) => {
      const key = String(name).toLowerCase();
      if (!calcs[key] || seen.has(key)) return null;
      seen.add(key);
      try { return evaluate(calcs[key], ctx, star); } finally { seen.delete(key); }
    },
  };
  const valueAt = (name, star) => (String(name).toLowerCase() in calcs ? ctx.calc(name, star) : ctx.value(name, star));
  return tidy(clean(fill(ability.desc, valueAt, { precision: (name) => calcs[String(name).toLowerCase()]?.mPrecision })));
}

// 게임 중에 정해지는 횟수("?(공격 속도)회")는 말로 풀고, 그래도 ?가 남은 줄은 뺀다.
export const tidy = (s) => s.replace(/\?\(([^)]*)\)(회|발|개|번)/g, '$1에 따라 여러 $2')
  .split('\n').filter((l) => !l.includes('?')).join('\n').trim();

// 시너지. desc의 <row> 하나가 단계 하나다.
export function traitText(trait) {
  const desc = String(trait.desc ?? '');
  const head = desc.split(/<row>|<expandRow>/)[0];
  const rows = [...desc.matchAll(/<(row|expandRow)>(.*?)<\/\1>/gs)].map((m) => m[2]);
  const effects = trait.effects ?? [];
  const at = (vars) => (name) => { const v = lower(vars)[name.toLowerCase()]; return v ?? (name.toLowerCase() === 'minunits' ? null : null); };
  const first = effects[0] ?? { variables: {} };
  const text = clean(fill(head, (n) => (n.toLowerCase() === 'minunits' ? first.minUnits : at(first.variables)(n)), { stars: [0] }));
  const steps = effects.map((e, i) => {
    const row = rows.length === 1 && rows[0].includes('@') ? rows[0] : rows[i] ?? '';
    const t = clean(fill(row, (n) => (n.toLowerCase() === 'minunits' ? e.minUnits : at(e.variables)(n)), { stars: [0] })).replace(/^\(\d+[^)]*\)\s*/, '');
    return [e.minUnits, t];
  });
  return { text, steps, styles: effects.map((e) => [e.minUnits, STYLE[e.style] ?? 'bronze']), unique: effects.length === 1 && effects[0].minUnits <= 1 };
}

export function itemText(item) {
  const fx = lower(item.effects);
  return { text: clean(fill(item.desc, (n) => fx[n.toLowerCase()] ?? null, { stars: [0] })) };
}

// 글에 든 숫자를 크기순으로. 두 자료가 같은 내용인지 볼 때 쓴다.
export const numbers = (s) => (String(s ?? '').match(/\d+(?:\.\d+)?/g) ?? []).map(Number).sort((a, b) => a - b).join(',');
