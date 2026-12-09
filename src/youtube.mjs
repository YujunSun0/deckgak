// F-01: 유튜브에서 영상을 찾고 분석할 가치가 있는지 판단한다.
import { readFileSync } from 'node:fs';

const terms = JSON.parse(readFileSync(new URL('../data/terms.json', import.meta.url), 'utf8'));
const DAY = 86_400_000;
const QUERIES = ['롤체', '롤토체스', '롤체 시즌19', '롤체 리롤', '롤체 상징', '롤체 증강', '롤체 꿀덱'];

async function yt(path, params) {
  if (!process.env.YOUTUBE_API_KEY) throw new Error('YOUTUBE_API_KEY가 없습니다.');
  const res = await fetch(`https://www.googleapis.com/youtube/v3/${path}?${new URLSearchParams(params)}`, {
    headers: { 'x-goog-api-key': process.env.YOUTUBE_API_KEY }, signal: AbortSignal.timeout(30_000),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`YouTube ${res.status}: ${json.error?.message}`);
  return json;
}

export const seconds = (iso) => {
  const m = iso?.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : 0;
};

// 1차: 제외 이유를 돌려준다. 통과하면 null.
export function skipReason(v, now = Date.now()) {
  const sec = seconds(v.contentDetails.duration);
  if (now - Date.parse(v.snippet.publishedAt) > 7 * DAY) return '7일 초과';
  if (v.liveStreamingDetails || v.snippet.liveBroadcastContent !== 'none') return '생방송/다시보기';
  // 1분 안 되는 쇼츠는 덱 설명 없이 장면만 보여주는 경우가 많다.
  if (sec < 60) return '1분 미만';
  if (sec > 2400) return '40분 초과';
  if (!/[가-힣]/.test(v.snippet.title)) return '한국어 제목 아님';
  if (!/롤체|롤토체스|TFT|전략적\s?팀\s?전투/i.test(`${v.snippet.title} ${v.snippet.tags?.join(' ') ?? ''} ${v.snippet.description}`)) return '롤체 아님';
  if (/더블\s?업|PBE|시즌\s?1[0-8](?!\d)|1[0-8]\s?시즌|대회|중계|결승/i.test(v.snippet.title)) return '제외 주제';
  return null;
}

// 2차: 점수
const names = new RegExp(['덱', '조합', ...terms.champions.map((c) => c.name).filter((n) => n.length > 1), '멜'].join('|'));
export function score(v, registered, now = Date.now()) {
  const age = now - Date.parse(v.snippet.publishedAt);
  let s = registered ? 3 : 0;
  if (/각(?:\s|이|을|보|$)|무슨\s?덱|템|상징|리롤/m.test(`${v.snippet.title}\n${v.snippet.description.slice(0, 500)}`)) s += 2;
  if (names.test(v.snippet.title)) s += 2;
  return s + (age <= DAY ? 2 : age <= 3 * DAY ? 1 : 0);
}

export async function details(ids) {
  const out = [];
  for (let i = 0; i < ids.length; i += 50) {
    out.push(...(await yt('videos', { part: 'snippet,contentDetails,liveStreamingDetails,status,statistics', id: ids.slice(i, i + 50).join(','), maxResults: '50' })).items);
  }
  return out;
}

// 구독자 수. 숨긴 채널은 null
export async function subscribers(ids) {
  const out = new Map();
  for (let i = 0; i < ids.length; i += 50) {
    for (const c of (await yt('channels', { part: 'statistics', id: ids.slice(i, i + 50).join(','), maxResults: '50' })).items ?? []) {
      out.set(c.id, c.statistics.hiddenSubscriberCount ? null : Number(c.statistics.subscriberCount));
    }
  }
  return out;
}

export async function findIds(registered, patch) {
  const ids = new Set();
  const publishedAfter = new Date(Date.now() - 7 * DAY).toISOString();
  for (const q of [...QUERIES, `롤체 ${patch}`]) {
    const r = await yt('search', { part: 'id', type: 'video', q, order: 'date', maxResults: '50', publishedAfter, regionCode: 'KR', relevanceLanguage: 'ko' });
    r.items.forEach((i) => ids.add(i.id.videoId));
  }
  for (const c of registered) {
    // 채널의 업로드 목록 ID는 채널 ID의 UC를 UU로 바꾼 것이다.
    const r = await yt('playlistItems', { part: 'contentDetails', playlistId: `UU${c.slice(2)}`, maxResults: '20' });
    r.items.forEach((i) => ids.add(i.contentDetails.videoId));
  }
  return [...ids];
}
