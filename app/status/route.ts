import { readNotices } from '@/src/notice.mjs';

export const dynamic = 'force-dynamic';
// 롤체 한국 서버의 점검과 장애. 5분마다 한 번만 라이엇에 묻고, 키가 없거나 실패하면 아무것도 보여주지 않는다.
let kept: { at: number; list: Promise<unknown> } | null = null;
async function load() {
  const key = process.env.RIOT_API_KEY;
  if (!key) return [];
  try {
    const r = await fetch('https://kr.api.riotgames.com/tft/status/v1/platform-data', { headers: { 'X-Riot-Token': key }, cache: 'no-store', signal: AbortSignal.timeout(5000) });
    return r.ok ? readNotices(await r.json()) : [];
  } catch { return []; }
}
export async function GET() {
  if (!kept || Date.now() - kept.at > 300_000) kept = { at: Date.now(), list: load() };
  return Response.json(await kept.list, { headers: { 'Cache-Control': 'public, max-age=300' } });
}
