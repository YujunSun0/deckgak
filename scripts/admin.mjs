// F-03 검수 화면. 이 PC에서만 열린다.
// 실행: npm run admin → http://localhost:4919
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { sql } from '../src/db.mjs';
import { createMatcher } from '../src/boards.mjs';
import { isDay, loadDay, loadTotals, today } from '../src/dashboard.mjs';
import { currentPatch } from '../src/patch.mjs';
import { load, markDifferent, merge, review, split, UserError } from '../src/review.mjs';

const PORT = 4919;
const HOSTS = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`]);
// 저장된 전적이 없으면 전적 비교만 빠진다.
const games = await sql`select boards from matches where patch = ${currentPatch()} order by played_at desc limit 1500`;
const matches = games.length ? createMatcher(games) : null;

const cache = new Map();
function fromMatches(s) {
  if (!matches) return null;
  const key = `${s.id}:${JSON.stringify(s.detail)}`;
  if (!cache.has(key)) {
    const found = matches.findBoards(s.detail);
    cache.set(key, {
      levels: found?.levels ?? [], cluster: found?.cluster ?? 0,
      warnings: s.detail.core_items.flatMap((c) => c.items.map((i) => matches.itemWarning(c.champion, i))).filter(Boolean),
    });
  }
  return cache.get(key);
}

const id = (v) => { if (!/^\d{1,18}$/.test(v ?? '')) throw new UserError('잘못된 번호예요.'); return v; };
const actions = {
  '/api/review': (tx, b) => review(tx, { ...b, sourceId: id(b.sourceId) }),
  '/api/merge': (tx, b) => merge(tx, { keep: id(b.keep), gone: id(b.gone) }),
  '/api/different': (tx, b) => markDifferent(tx, { a: id(b.a), b: id(b.b) }),
  '/api/split': (tx, b) => split(tx, { sourceId: id(b.sourceId) }),
};

async function body(req) {
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    if ((size += c.length) > 1_000_000) throw new UserError('내용이 너무 길어요.');
    chunks.push(c);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new UserError('요청 형식이 잘못됐어요.'); }
}

const server = http.createServer(async (req, res) => {
  const send = (code, data, type = 'application/json') => {
    res.writeHead(code, { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY' });
    res.end(type === 'application/json' ? JSON.stringify(data) : data);
  };
  try {
    // 다른 웹사이트가 이 주소로 몰래 요청하지 못하게 막는다.
    if (!HOSTS.has(req.headers.host)) return send(403, { error: '허용되지 않은 주소예요.' });
    if (req.method === 'GET' && req.url === '/') return send(200, await readFile(new URL('../admin/index.html', import.meta.url)), 'text/html');
    if (req.method === 'GET' && req.url === '/api/state') {
      const s = await load(sql);
      return send(200, { ...s, sources: s.sources.map((x) => ({ ...x, match: fromMatches(x) })) });
    }
    if (req.method === 'GET' && req.url === '/dashboard') return send(200, await readFile(new URL('../admin/dashboard.html', import.meta.url)), 'text/html');
    const ask = req.method === 'GET' && req.url.startsWith('/api/dashboard?') ? new URL(req.url, 'http://localhost').searchParams.get('day') : null;
    if (ask !== null) {
      const day = isDay(ask) ? ask : today();
      const [totals, data] = await Promise.all([loadTotals(sql), loadDay(sql, day)]);
      return send(200, { day, today: today(), totals, ...data });
    }
    const act = req.method === 'POST' && Object.hasOwn(actions, req.url) && actions[req.url];
    if (!act) return send(404, { error: '없는 주소예요.' });
    if (req.headers.origin !== `http://${req.headers.host}` || !req.headers['content-type']?.startsWith('application/json')) return send(403, { error: '허용되지 않은 요청이에요.' });
    const b = await body(req);
    return send(200, { ok: true, result: (await sql.begin((tx) => act(tx, b))) ?? null });
  } catch (e) {
    if (!(e instanceof UserError)) console.error(e);
    send(e instanceof UserError ? 400 : 500, { error: e instanceof UserError ? e.message : '저장하지 못했어요. 터미널의 오류를 확인해 주세요.' });
  }
});
server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `이미 켜져 있어요: http://localhost:${PORT}` : e); process.exit(1); });
server.listen(PORT, '127.0.0.1', () => console.log(`검수 화면: http://localhost:${PORT}\n대시보드: http://localhost:${PORT}/dashboard (끄려면 Ctrl+C)`));
