// 체크플로의 "덱각 현황" 화면에 보여줄 숫자를 JSON 한 덩어리로 내놓는다. 읽기만 한다.
// 실행: node --env-file=.env scripts/panel.mjs  (마케팅 폴더는 MARKETING_DIR, 기본 ../deckgak-marketing)
import { readFile, readdir } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import path from 'node:path';
import { sql } from '../src/db.mjs';
import { loadTotals } from '../src/dashboard.mjs';
import { currentPatch } from '../src/patch.mjs';

const SITE = 'https://deckgak.vercel.app';
const MARKETING = process.env.MARKETING_DIR ?? path.resolve('../deckgak-marketing');
const n = (x) => Number(x ?? 0).toLocaleString('ko-KR');
const when = (d) => (d ? new Date(d).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '없음');
const ago = (d) => { const h = (Date.now() - +new Date(d)) / 3_600_000; return h < 1 ? `${Math.max(1, Math.round(h * 60))}분 전` : h < 48 ? `${Math.round(h)}시간 전` : `${Math.round(h / 24)}일 전`; };
const safe = async (title, f) => { try { return await f(); } catch (e) { return { title, tone: 'bad', big: '읽기 실패', note: String(e.message ?? e).replace(/postgres(ql)?:\/\/\S+/g, '(DB 주소)').slice(0, 200) }; } };

function gh(args) {
  return new Promise((ok) => execFile('gh', args, { timeout: 20_000, windowsHide: true }, (e, out) => ok(e ? null : out)));
}

// 1. 새벽 자동 실행
async function runsCard() {
  const rows = await sql`select distinct on (job) job, started_at, finished_at, ok, summary, error from runs order by job, id desc`;
  const daily = rows.find((r) => r.job === 'daily'), riot = rows.find((r) => r.job === 'riot');
  const out = await gh(['run', 'list', '-R', 'YujunSun0/deckgak', '--workflow', 'daily.yml', '-L', '4', '--json', 'conclusion,status,createdAt,url,event']);
  const actions = out ? JSON.parse(out) : [];
  const bad = actions.find((a) => a.conclusion && a.conclusion !== 'success' && a.conclusion !== 'skipped');
  const stale = !daily || Date.now() - +daily.started_at > 30 * 3_600_000;
  const label = { success: '성공', failure: '실패', cancelled: '취소', skipped: '건너뜀' };
  return {
    title: '새벽 자동 실행', tone: bad || daily?.ok === false ? 'bad' : stale ? 'warn' : 'ok',
    big: daily ? (daily.ok === false ? '실패' : daily.finished_at ? '성공' : '진행 중') : '기록 없음',
    sub: daily ? `영상 수집 ${when(daily.started_at)} (${ago(daily.started_at)})` : '',
    rows: [
      ['전적 수집', riot ? `${when(riot.started_at)} · ${riot.summary?.key ? '키 없음, 계산만' : `${n(riot.summary?.matches?.saved)}판 새로 받음`}` : '기록 없음'],
      ...actions.slice(0, 3).map((a) => [when(a.createdAt), a.status === 'completed' ? label[a.conclusion] ?? a.conclusion : '도는 중']),
    ],
    note: daily?.error ? `실패 이유: ${daily.error.slice(0, 160)}` : stale ? '하루 넘게 자동 수집 기록이 없어요.' : undefined,
    href: actions[0]?.url,
  };
}

// 2. 영상 수집과 3. 검수 대기
async function videoCards() {
  const t = await loadTotals(sql);
  const day = t.history.at(-1) ?? {};
  const video = {
    title: '영상 수집', tone: t.missed ? 'warn' : 'ok', big: `${n(day.analyzed)}개`, unit: '오늘 분석',
    sub: `오늘 찾은 영상 ${n(day.found)}개 · 새 덱 정보 ${n(day.decks)}개`,
    bars: { name: '분석한 영상 (14일)', labels: t.history.map((h) => h.day.slice(5)), values: t.history.map((h) => h.analyzed) },
    rows: [['분석 기다리는 영상', `${n(t.waiting)}개`], ['내일 지나면 버려질 영상', `${n(t.expiring)}개`], ['지금까지 분석', `${n(t.done)}개 (실패 ${n(t.failed)})`]],
    note: t.missed ? '오늘 아침 자동 수집이 아직 없어요.' : undefined,
  };
  const waiting = t.sources.pending;
  const review = {
    title: '검수 대기', tone: waiting ? 'warn' : 'ok', big: `${n(waiting)}건`, unit: '덱 정보 확인',
    rows: [['"같은 덱인가요?"', `${n(t.pairs)}건`], ['점검 안 된 분석', `${n(t.unchecked)}개`]],
    href: `${SITE}/admin/review`,
  };
  return { video, review, totals: t };
}

// 4. 전적과 티어
async function statsCard(t) {
  const [riot] = await sql`select started_at, summary from runs where job = 'riot' and ok order by id desc limit 1`;
  const s = riot?.summary?.stats ?? {};
  const ch = s.changes ?? {};
  const tiers = ['S', 'A', 'B', 'C'].map((k) => `${k} ${s.tiers?.[k] ?? 0}`).join(' · ');
  const changes = [
    ...(ch.added ?? []).map((d) => ({ text: `새 티어 ${d.tier} · ${d.name}`, sub: `평균 ${d.avg.toFixed(2)}등` })),
    ...(ch.moved ?? []).map((d) => ({ text: `${d.from} → ${d.to} · ${d.name}`, sub: `${d.avgFrom.toFixed(2)} → ${d.avg.toFixed(2)}등` })),
    ...(ch.gone ?? []).map((d) => ({ text: `빠짐 · ${d.name ?? d}` })),
  ];
  return {
    title: '전적과 티어', tone: t.match.n < 300 ? 'warn' : 'ok', big: `${n(t.match.n)}판`, unit: `패치 ${t.patch}`,
    sub: `마지막 게임 ${when(t.match.last)} · 티어 계산 ${riot ? ago(riot.started_at) : '없음'}`,
    rows: [['통계 기준 패치', s.patch ?? '없음'], ['티어 매긴 덱', `${n(s.metas)}개 (${tiers})`]],
    list: changes.slice(0, 5), listTitle: changes.length ? `마지막 계산에서 바뀐 티어${changes.length > 5 ? ` (${changes.length}개 중 5개)` : ''}` : undefined,
    note: t.match.n < 300 ? '이번 패치 전적이 300판보다 적어 이전 패치 전적으로 티어를 매겨요.' : undefined,
    href: `${SITE}/stats`,
  };
}

// 5. 지금 뜨는 덱: 이번 패치 최근 5일 공략 영상이 많은 덱. 사이트와 같은 순서는 아니고 가까운 값이다.
async function risingCard() {
  const rows = await sql`select d.id, d.name, m.tier, count(distinct v.id)::int videos, count(distinct v.channel_id)::int channels
    from decks d join deck_sources s on s.deck_id = d.id and s.status = 'approved' join videos v on v.id = s.video_id
    left join meta_decks m on m.id = d.meta_id and m.active
    where d.status = 'approved' and v.patch = ${currentPatch()} and v.published_at > now() - interval '5 days'
    group by d.id, d.name, m.tier order by 4 desc, 5 desc limit 5`;
  return {
    title: '지금 뜨는 덱', tone: rows.length ? 'ok' : 'warn', big: rows[0]?.name ?? '없음', unit: rows[0] ? '1위' : '',
    list: rows.map((r, i) => ({ text: `${i + 1}. ${r.name}${r.tier ? ` (${r.tier})` : ''}`, sub: `공략 영상 ${r.videos}개 · ${r.channels}개 채널`, href: `${SITE}/decks/${r.id}` })),
    note: '최근 5일 공략 영상 수로 센 값이라 사이트 순서와 조금 다를 수 있어요.',
    href: SITE,
  };
}

// 6. 유튜브 쇼츠: 채널의 공개 영상 + 마케팅 폴더에 남은 업로드 기록(비공개 포함)
async function youtubeCard() {
  const key = process.env.YOUTUBE_API_KEY;
  const dirs = await readdir(path.join(MARKETING, 'shorts')).catch(() => []);
  const local = (await Promise.all(dirs.map(async (d) => { try { return { folder: d, ...JSON.parse(await readFile(path.join(MARKETING, 'shorts', d, 'uploaded.json'), 'utf8')) }; } catch { return null; } }))).filter(Boolean);
  if (!key) return { title: '유튜브', tone: 'off', big: `${local.length}편`, unit: '올린 쇼츠', note: 'YOUTUBE_API_KEY가 없어 조회수를 못 읽어요.' };
  const api = async (p, q) => { const r = await fetch(`https://www.googleapis.com/youtube/v3/${p}?${new URLSearchParams({ ...q, key })}`, { signal: AbortSignal.timeout(15_000) }); if (!r.ok) throw new Error(`유튜브 API ${r.status}`); return r.json(); };
  const channelId = (await readFile(path.join(MARKETING, 'channel.txt'), 'utf8').catch(() => '')).match(/channel\/([\w-]+)/)?.[1];
  let channel = null, ids = new Set(local.map((x) => x.id));
  if (channelId) {
    const c = (await api('channels', { part: 'statistics,contentDetails', id: channelId })).items?.[0];
    channel = c?.statistics;
    const up = c?.contentDetails?.relatedPlaylists?.uploads;
    if (up) (await api('playlistItems', { part: 'contentDetails', playlistId: up, maxResults: '25' })).items?.forEach((i) => ids.add(i.contentDetails.videoId));
  }
  const vids = ids.size ? (await api('videos', { part: 'snippet,statistics,status', id: [...ids].slice(0, 50).join(',') })).items ?? [] : [];
  const seen = new Set(vids.map((v) => v.id));
  const list = [
    ...vids.sort((a, b) => +new Date(b.snippet.publishedAt) - +new Date(a.snippet.publishedAt)).map((v) => ({
      text: v.snippet.title, sub: `${v.status.privacyStatus === 'public' ? `조회 ${n(v.statistics.viewCount)} · 좋아요 ${n(v.statistics.likeCount)}` : v.status.privacyStatus === 'private' ? '비공개' : '일부 공개'} · ${when(v.snippet.publishedAt)}`,
      href: `https://www.youtube.com/shorts/${v.id}`,
    })),
    ...local.filter((x) => !seen.has(x.id)).map((x) => ({ text: x.folder, sub: '비공개라 숫자를 못 읽어요', href: x.url })),
  ];
  const views = vids.reduce((a, v) => a + Number(v.statistics.viewCount ?? 0), 0);
  return {
    title: '유튜브', tone: 'ok', big: n(views), unit: '영상 조회수 합',
    sub: channel ? `구독자 ${channel.hiddenSubscriberCount ? '비공개' : n(channel.subscriberCount)} · 공개 영상 ${n(channel.videoCount)}개` : '채널 주소(channel.txt)가 없어요',
    list: list.slice(0, 8), listTitle: '최근 영상',
    note: '비공개 영상은 조회수를 읽지 못해요(공개 숫자만 읽음).',
    href: channelId ? `https://www.youtube.com/channel/${channelId}` : undefined,
  };
}

// 7. 사이트 방문: Vercel Web Analytics. 토큰과 프로젝트 ID가 있어야 한다.
async function visitsCard() {
  const token = process.env.VERCEL_TOKEN, project = process.env.VERCEL_PROJECT_ID;
  if (!token || !project) return { title: '사이트 방문', tone: 'off', big: '연결 전', note: 'Vercel에서 Web Analytics를 켜고, 읽기용 토큰과 프로젝트 ID를 .env의 VERCEL_TOKEN, VERCEL_PROJECT_ID에 넣으면 보여요.' };
  const day = (d) => new Date(Date.now() + 9 * 3_600_000 - d * 86_400_000).toISOString().slice(0, 10);
  const q = (by, extra = {}) => fetch(`https://api.vercel.com/v1/query/web-analytics/visits/aggregate?${new URLSearchParams({ projectId: project, since: day(13), until: day(0), by, ...(process.env.VERCEL_TEAM_ID ? { teamId: process.env.VERCEL_TEAM_ID } : {}), ...extra })}`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15_000) })
    .then(async (r) => { if (!r.ok) throw new Error(`Vercel API ${r.status}`); return r.json(); });
  const [daily, pages] = await Promise.all([q('day'), q('requestPath', { limit: '6' })]);
  const rows = daily.data ?? daily.rows ?? daily;
  const top = pages.data ?? pages.rows ?? pages;
  const today = rows.at?.(-1) ?? {};
  return {
    title: '사이트 방문', tone: 'ok', big: n(today.visitors), unit: '오늘 방문자', sub: `오늘 페이지 뷰 ${n(today.pageviews)}`,
    bars: { name: '방문자 (14일)', labels: rows.map((r) => String(r.timestamp ?? r.day).slice(5, 10)), values: rows.map((r) => r.visitors ?? 0) },
    list: (top ?? []).map((p) => ({ text: p.requestPath ?? p.key ?? '기타', sub: `페이지 뷰 ${n(p.pageviews)}` })), listTitle: '많이 본 페이지 (14일)',
  };
}

// 8. 검색: 구글·네이버는 아직 API로 연결하지 않았다. 체크플로 "성과 점검" 보고서가 있으면 그 날짜를 보여준다.
async function searchCard() {
  const dir = path.join(MARKETING, 'reports');
  const files = (await readdir(dir).catch(() => [])).filter((f) => f.endsWith('-report.md')).sort();
  if (!files.length) return { title: '검색 (SEO)', tone: 'off', big: '연결 전', note: '구글 서치 콘솔은 로그인 허용(읽기 전용)을 한 번 하면 숫자를 읽을 수 있어요. 네이버 서치어드바이저는 API가 없어 성과 점검 작업으로 읽어요.' };
  const last = files.at(-1), text = await readFile(path.join(dir, last), 'utf8');
  return { title: '검색 (SEO)', tone: 'ok', big: last.slice(0, 10), unit: '마지막 성과 점검', list: text.split('\n').filter((l) => /^[-*] /.test(l)).slice(0, 5).map((l) => ({ text: l.slice(2) })) };
}

const v = await safe('영상 수집', videoCards);
const cards = await Promise.all([
  safe('새벽 자동 실행', runsCard),
  v.video ?? v, v.review ?? null,
  v.totals ? safe('전적과 티어', () => statsCard(v.totals)) : null,
  safe('지금 뜨는 덱', risingCard),
  safe('유튜브', youtubeCard),
  safe('사이트 방문', visitsCard),
  safe('검색 (SEO)', searchCard),
]);
process.stdout.write(JSON.stringify({ title: '덱각 현황', at: new Date().toISOString(), cards: cards.filter(Boolean) }));
await sql.end();
