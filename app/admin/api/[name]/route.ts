import { fromSite, json, move, signedIn } from '@/lib/admin';
import { db } from '@/lib/db';
import { createMatcher } from '@/src/boards.mjs';
import { isDay, loadDay, loadTotals, today } from '@/src/dashboard.mjs';
import { currentPatch } from '@/src/patch.mjs';
import { load, markDifferent, merge, review, split, UserError } from '@/src/review.mjs';
import { COOKIE } from '@/src/session.mjs';

export const dynamic = 'force-dynamic';
type Params = { params: Promise<{ name: string }> };
type Source = { id: string; detail: { core_items: { champion: string; items: string[] }[] } };
/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;

// 전적과 비교하는 준비는 무거워서 10분 동안 다시 쓴다.
let kept: { at: number; made: Promise<Any> } | null = null;
const cache = new Map<string, unknown>();
async function matcher() {
  if (!kept || Date.now() - kept.at > 600_000) {
    cache.clear();
    const made = (async () => {
      const games = await db()`select boards from matches where patch = ${currentPatch()} order by played_at desc limit 1500`;
      return games.length ? createMatcher(games as Any) : null;
    })();
    made.catch(() => { kept = null; });
    kept = { at: Date.now(), made };
  }
  return kept.made;
}
function compare(m: Any, s: Source) {
  if (!m) return null;
  const key = `${s.id}:${JSON.stringify(s.detail)}`;
  if (!cache.has(key)) {
    const found = m.findBoards(s.detail);
    cache.set(key, { levels: found?.levels ?? [], cluster: found?.cluster ?? 0, warnings: s.detail.core_items.flatMap((c) => c.items.map((i) => m.itemWarning(c.champion, i))).filter(Boolean) });
  }
  return cache.get(key);
}

const id = (v: unknown) => { if (typeof v !== 'string' || !/^\d{1,18}$/.test(v)) throw new UserError('잘못된 번호예요.'); return v; };
const actions: Record<string, (tx: Any, b: Any) => Promise<unknown>> = {
  review: (tx, b) => review(tx, { ...b, sourceId: id(b.sourceId) }),
  merge: (tx, b) => merge(tx, { keep: id(b.keep), gone: id(b.gone) }),
  different: (tx, b) => markDifferent(tx, { a: id(b.a), b: id(b.b) }),
  split: (tx, b) => split(tx, { sourceId: id(b.sourceId) }),
};

async function safe(run: () => Promise<Response>) {
  try { return await run(); } catch (e) {
    if (e instanceof UserError) return json({ error: e.message }, 400);
    console.error(e);
    return json({ error: '처리하지 못했어요. 잠시 뒤 다시 해주세요.' }, 500);
  }
}
const locked = () => json({ error: '로그인이 풀렸어요. 새로고침해서 다시 로그인해 주세요.' }, 401);

export async function GET(req: Request, { params }: Params) {
  if (!(await signedIn())) return locked();
  const { name } = await params;
  return safe(async () => {
    if (name === 'dashboard') {
      const ask = new URL(req.url).searchParams.get('day'), day = isDay(ask) ? ask! : today();
      const [totals, data] = await Promise.all([loadTotals(db()), loadDay(db(), day)]);
      return json({ day, today: today(), totals, ...data });
    }
    if (name === 'state') {
      const [s, m] = await Promise.all([load(db()) as Promise<Any>, matcher()]);
      return json({ ...s, sources: s.sources.map((x: Source) => ({ ...x, match: compare(m, x) })) });
    }
    return json({ error: '없는 주소예요.' }, 404);
  });
}

export async function POST(req: Request, { params }: Params) {
  if (!fromSite(req)) return json({ error: '허용되지 않은 요청이에요.' }, 403);
  const { name } = await params;
  if (name === 'logout') return move('/admin', { 'Set-Cookie': `${COOKIE}=; Path=/admin; Max-Age=0; HttpOnly; SameSite=Strict` });
  if (!(await signedIn())) return locked();
  if (!Object.hasOwn(actions, name)) return json({ error: '없는 주소예요.' }, 404);
  if (!req.headers.get('content-type')?.startsWith('application/json')) return json({ error: '허용되지 않은 요청이에요.' }, 403);
  return safe(async () => {
    const text = await req.text();
    if (text.length > 1_000_000) throw new UserError('내용이 너무 길어요.');
    let body: Any;
    try { body = JSON.parse(text); } catch { throw new UserError('요청 형식이 잘못됐어요.'); }
    if (!body || typeof body !== 'object') throw new UserError('요청 형식이 잘못됐어요.');
    return json({ ok: true, result: (await db().begin((tx) => actions[name](tx, body))) ?? null });
  });
}
