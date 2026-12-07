// F-04 한 줄 입력 해석: "대검 장갑 눈물, 비에고 2장, 2-5" → 템, 기물, 스테이지
// LLM을 쓰지 않는다. 못 알아들은 말은 unknown으로 돌려준다.
import { ALIASES } from './aliases.ts';

export type Terms = { champions: { name: string }[]; items: string[] };
export type Unit = { name: string; count: number | null; star: number | null };
export type Situation = { items: string[]; units: Unit[]; stage: string | null; unknown: string[] };

const squash = (s: string) => s.normalize('NFC').toLowerCase().replace(/[\s./]/g, '');
const NUMBER: Record<string, number> = { 한: 1, 하나: 1, 두: 2, 둘: 2, 세: 3, 셋: 3, 네: 4, 넷: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9 };
const NUM = `\\d+|${Object.keys(NUMBER).sort((a, b) => b.length - a.length).join('|')}`;
const toNumber = (s: string) => NUMBER[s] ?? Number(s);
const QUANTITY = new RegExp(`^(${NUM})(장|개|마리|성)?$`);
const SUFFIX = new RegExp(`^(.+?)(?:(${NUM})(장|개|마리|성)|(\\d+))$`);
const PARTICLE = /(?:인데|이면|이야|이랑|랑|하고|이고|은|는|이|가|을|를|와|과|도|에)$/;
const FILLER = new Set(['그리고', '있어', '있음', '있고', '있는데', '있으면', '나왔어', '나왔고', '나왔는데', '나옴', '떴어', '뜸', '먹었어', '뭐', '뭐가', '가지', '갈까', '덱', '무슨', '템', '기물']);
const MAX_WORDS = 4;

export function createParser(terms: Terms) {
  const dict = new Map<string, { kind: 'item' | 'unit'; name: string }>();
  for (const name of terms.items) dict.set(squash(name), { kind: 'item', name });
  for (const { name } of terms.champions) dict.set(squash(name), { kind: 'unit', name });
  for (const [alias, name] of Object.entries(ALIASES)) {
    const target = dict.get(squash(name));
    if (!target) throw new Error(`별칭 "${alias}"의 공식 이름 "${name}"이 목록에 없습니다.`);
    dict.set(squash(alias), target);
  }

  const lookup = (s: string) => dict.get(s) ?? dict.get(s.replace(PARTICLE, ''));

  return function parse(input: string): Situation {
    const out: Situation = { items: [], units: [], stage: null, unknown: [] };
    // 1~7스테이지, 1~7라운드만 인정한다. 전각 숫자와 여러 하이픈도 받는다.
    const text = input.normalize('NFKC').replace(/(?<!\d)([1-7])\s*[-–—]\s*([1-7])(?!\d)/, (_, a, b) => { out.stage = `${a}-${b}`; return ' '; });
    const words = text.split(/[\s,/+·]+/).map((w) => w.replace(/[?!~"']/g, '')).filter(Boolean);

    for (let i = 0; i < words.length;) {
      let used = 0;
      for (let n = Math.min(MAX_WORDS, words.length - i); n > 0 && !used; n--) {
        const chunk = squash(words.slice(i, i + n).join(''));
        let found = lookup(chunk), qty: number | null = null, isStar = false;
        if (!found) {
          const m = chunk.replace(PARTICLE, '').match(SUFFIX);
          if (m && (found = lookup(m[1]))) { qty = toNumber(m[2] ?? m[4]); isStar = m[3] === '성'; }
        }
        if (!found) continue;
        used = n;
        // 띄어 쓴 수량: "비에고 2장", "니코 세 장"
        for (let k = 2; k > 0 && qty === null; k--) {
          const next = words.slice(i + n, i + n + k);
          const m = next.length === k && squash(next.join('')).replace(PARTICLE, '').match(QUANTITY);
          if (m) { qty = toNumber(m[1]); isStar = m[2] === '성'; used = n + k; }
        }
        if (qty !== null && qty < 1) qty = null;
        if (found.kind === 'item') out.items.push(...Array<string>(Math.min(qty ?? 1, 10)).fill(found.name));
        else {
          const old = out.units.find((u) => u.name === found.name);
          const unit = old ?? { name: found.name, count: null, star: null };
          if (isStar) unit.star = Math.min(qty ?? 1, 3); else if (qty !== null) unit.count = qty;
          if (!old) out.units.push(unit);
        }
      }
      if (!used) {
        if (!FILLER.has(words[i])) out.unknown.push(words[i]);
        used = 1;
      }
      i += used;
    }
    return out;
  };
}

// 초성 검색: "ㅂㅇㄱ" → 비에고. 일반 글자는 포함 여부로 찾는다.
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const initials = (s: string) => [...squash(s)].map((c) => {
  const code = c.charCodeAt(0) - 0xac00;
  return code >= 0 && code < 11172 ? CHO[Math.floor(code / 588)] : c;
}).join('');
export function search(query: string, names: string[]): string[] {
  const q = squash(query);
  if (!q) return [];
  const key = [...q].every((c) => CHO.includes(c)) ? initials : squash;
  return names.filter((n) => key(n).includes(q)).sort((a, b) => Number(!key(a).startsWith(q)) - Number(!key(b).startsWith(q)));
}

// 가진 아이템으로 목표를 함께 만들 수 있는가. 재료는 한 번씩만 쓴다.
export function canMake(have: string[], targets: string[], recipes: Record<string, string[]>): boolean {
  const left = [...have];
  const take = (x: string) => { const i = left.indexOf(x); if (i < 0) return false; left.splice(i, 1); return true; };
  // 완성품을 먼저 써야 같은 목표에 재료를 낭비하지 않는다.
  const rest = targets.filter((t) => !take(t));
  return rest.every((t) => recipes[t]?.every(take) ?? false);
}
