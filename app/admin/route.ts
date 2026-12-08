import { adminOn, blocked, failed, fromSite, isHttps, move, page, password, signedIn } from '@/lib/admin';
import { checkPassword, COOKIE, DAYS, makeToken } from '@/src/session.mjs';

export const dynamic = 'force-dynamic';
// 관리자 화면. 비밀번호(ADMIN_PASSWORD)가 없으면 아예 열리지 않는다.
export async function GET() {
  if (!adminOn()) return new Response('없는 페이지예요.', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  return page((await signedIn()) ? 'dashboard' : 'login');
}
export async function POST(req: Request) {
  if (!adminOn()) return new Response(null, { status: 404 });
  if (!fromSite(req)) return new Response(null, { status: 403 });
  if (await blocked(req)) return move('/admin?wait');
  const typed = await req.formData().then((f) => f.get('password'), () => null);
  if (typeof typed !== 'string' || typed.length > 200 || !checkPassword(typed, password())) { await failed(req); return move('/admin?wrong'); }
  return move('/admin', { 'Set-Cookie': `${COOKIE}=${makeToken(password())}; Path=/admin; Max-Age=${DAYS * 86400}; HttpOnly; SameSite=Strict${isHttps(req) ? '; Secure' : ''}` });
}
