// 덱 이름의 낱말을 공식 이름으로 풀어 본다. 검수할 때 "모르는 말"로 버리기 전에 이것부터 돌린다.
// 순서: 공식 이름(띄어쓰기 무시) → 별칭 → 앞부분 줄임(알리→알리스타) → 받침 하나 틀린 오타(드븓→드븐).
// 오타와 줄임은 추측이라 how로 구분해 사람이 한 번 더 본다.
import { ALIASES } from './aliases.ts';

const EXTRA: Record<string, string> = { 신타: '신속타격대', 하트스틸: 'HEARTSTEEL', KDA: 'K/DA', 트댐: 'True Damage', 아이오닉: 'Ionic Spark', 스파크: 'Ionic Spark', 전기: '전쟁기계', 비치팝: '비치 팝' };
const TERMS = { ...ALIASES, ...EXTRA };
// 롤체에서 쓰는 운영 말. 덱 이름에 있어도 이상한 말이 아니다.
const PLAY = /^(리롤|덱|리롤덱|밸류|조합|빌드|원딜|탱커|캐리|AP|AD|Rush\d*|러시\d*|\d+레벨|\d+렙|\d+코)$/i;

const jamo = (c: string) => { const n = c.charCodeAt(0) - 0xac00; return n < 0 || n > 11171 ? null : [Math.floor(n / 588), Math.floor((n % 588) / 28), n % 28]; };
function oneOff(a: string, b: string) {
  if (a.length !== b.length || a === b) return false;
  const diff = [...a].map((c, i) => [c, b[i]]).filter(([x, y]) => x !== y);
  if (diff.length !== 1) return false;
  const [x, y] = diff[0].map(jamo);
  return !!x && !!y && x[0] === y[0] && x[1] === y[1]; // 초성·중성은 같고 받침만 다름
}

export type Guess = { word: string; as: string | null; how: 'official' | 'alias' | 'short' | 'typo' | 'play' | 'unknown' };
function guessOne(word: string, names: string[]): Guess {
  const squash = (s: string) => s.replace(/\s/g, '');
  const bare = word.replace(/^\d+/, '').replace(/(.)(리롤덱|리롤|덱)$/, '$1');
  const exact = names.find((n) => squash(n) === bare || n.endsWith(` ${bare}`)); // K/DA 아칼리 → 아칼리
  if (exact) return { word, as: exact, how: 'official' };
  if (PLAY.test(word)) return { word, as: null, how: 'play' };
  if (TERMS[bare]) return { word, as: TERMS[bare], how: 'alias' };
  const starts = names.filter((n) => bare.length >= 2 && squash(n).startsWith(bare));
  if (starts.length === 1) return { word, as: starts[0], how: 'short' };
  const near = [...Object.keys(TERMS), ...names].find((k) => oneOff(bare, k));
  if (near) return { word, as: TERMS[near] ?? near, how: 'typo' };
  return { word, as: null, how: 'unknown' };
}

// 띄어 쓴 공식 이름(비치 팝, 트위스티드 페이트)은 두 낱말을 붙여서도 본다.
export function guessName(name: string, names: string[]): Guess[] {
  const words = name.split(/\s+/), out: Guess[] = [];
  for (let i = 0; i < words.length; i++) {
    const two = i + 1 < words.length ? guessOne(`${words[i]}${words[i + 1]}`, names) : null;
    if (two && two.how === 'official') { out.push({ ...two, word: `${words[i]} ${words[i + 1]}` }); i++; continue; }
    out.push(guessOne(words[i], names));
  }
  return out;
}
export const guessWord = guessOne;
