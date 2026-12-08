import 'server-only';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { cookies } from 'next/headers';
import { checkToken, COOKIE, ready } from '@/src/session.mjs';
import { db } from './db';

export const password = () => process.env.ADMIN_PASSWORD ?? '';
export const adminOn = () => ready(password());
export const signedIn = async () => checkToken((await cookies()).get(COOKIE)?.value, password());

const SAFE = { 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff' };
export async function page(file: 'login' | 'dashboard' | 'review', status = 200) {
  return new Response(await readFile(join(process.cwd(), 'admin', `${file}.html`)), { status, headers: { ...SAFE, 'Content-Type': 'text/html; charset=utf-8' } });
}
export const json = (data: unknown, status = 200) => Response.json(data, { status, headers: SAFE });
export const move = (to: string, headers: Record<string, string> = {}) => new Response(null, { status: 303, headers: { ...SAFE, Location: to, ...headers } });

// 다른 웹사이트가 몰래 보낸 요청을 막는다.
export function fromSite(req: Request) {
  const origin = req.headers.get('origin');
  try { return !!origin && new URL(origin).host === req.headers.get('host'); } catch { return false; }
}
export const isHttps = (req: Request) => req.headers.get('x-forwarded-proto') === 'https' || req.url.startsWith('https:');

// 15분 동안 같은 주소에서 10번, 전체에서 100번 틀리면 잠깐 막는다.
const who = (req: Request) => createHash('sha256').update(`${password()}:${req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? ''}`).digest('hex').slice(0, 32);
export async function blocked(req: Request) {
  const [r] = await db()`select count(*)::int total, count(*) filter (where ip = ${who(req)})::int mine from admin_fails where at > now() - interval '15 minutes'`;
  return r.mine >= 10 || r.total >= 100;
}
export async function failed(req: Request) {
  const sql = db();
  await sql`insert into admin_fails (ip) values (${who(req)})`;
  await sql`delete from admin_fails where at < now() - interval '1 day'`;
}
