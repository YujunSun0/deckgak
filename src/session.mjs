// 관리자 로그인 확인표. 비밀번호를 바꾸면 전에 로그인한 곳은 모두 풀린다.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export const COOKIE = 'deckgak_admin', DAYS = 14, MIN_LENGTH = 8;
const hash = (v) => createHash('sha256').update(v).digest();
const sign = (exp, password) => createHmac('sha256', hash(`deckgak-admin:${password}`)).update(String(exp)).digest('hex');
// 길이가 달라도 걸리는 시간이 같도록 해시로 비교한다.
const same = (a, b) => timingSafeEqual(hash(a), hash(b));

export const ready = (password) => typeof password === 'string' && password.length >= MIN_LENGTH;
export const checkPassword = (typed, password) => ready(password) && typeof typed === 'string' && same(typed, password);
export const makeToken = (password, now = Date.now()) => { const exp = now + DAYS * 86_400_000; return `${exp}.${sign(exp, password)}`; };
export function checkToken(token, password, now = Date.now()) {
  const [exp, sig] = String(token ?? '').split('.');
  return ready(password) && /^\d{13}$/.test(exp) && Number(exp) > now && !!sig && same(sig, sign(exp, password));
}
