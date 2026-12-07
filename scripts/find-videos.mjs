// F-01: 검색 → 1차 제외 → 2차 점수. 결과를 data/candidates.json에 저장한다.
// 실행: node --env-file=.env scripts/find-videos.mjs
import { mkdir, writeFile } from 'node:fs/promises';

const KEY = process.env.YOUTUBE_API_KEY;
if (!KEY) throw new Error('YOUTUBE_API_KEY가 없습니다.');

const PATCH = '19.1';
const QUERIES = ['롤체', '롤토체스', '롤체 시즌19', '롤체 리롤', '롤체 상징', '롤체 증강', '롤체 꿀덱', `롤체 ${PATCH}`];
const DAY = 86_400_000;
const now = Date.now();

async function yt(path, params) {
  const res = await fetch(`https://www.googleapis.com/youtube/v3/${path}?${new URLSearchParams(params)}`, {
    headers: { 'x-goog-api-key': KEY },
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`YouTube ${res.status}: ${json.error?.message}`);
  return json;
}

const seconds = (iso) => {
  const m = iso?.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : 0;
};

// 1차: 제외 이유를 돌려준다. 통과하면 null.
function skipReason(v) {
  const text = `${v.snippet.title} ${v.snippet.tags?.join(' ') ?? ''}`;
  const sec = seconds(v.contentDetails.duration);
  if (now - Date.parse(v.snippet.publishedAt) > 7 * DAY) return '7일 초과';
  if (v.liveStreamingDetails || v.snippet.liveBroadcastContent !== 'none') return '생방송/다시보기';
  if (sec < 30) return '30초 미만';
  if (sec > 2400) return '40분 초과';
  if (!/[가-힣]/.test(v.snippet.title)) return '한국어 제목 아님';
  if (!/롤체|롤토체스|TFT|전략적\s?팀\s?전투/i.test(`${text} ${v.snippet.description}`)) return '롤체 아님';
  if (/더블\s?업|PBE|시즌\s?1[0-8](?!\d)|1[0-8]\s?시즌|대회|중계|결승/i.test(v.snippet.title)) return '제외 주제';
  return null;
}

// 2차: 점수. 등록 채널(+3)은 아직 없다.
function score(v) {
  const text = `${v.snippet.title}\n${v.snippet.description.slice(0, 500)}`;
  const age = now - Date.parse(v.snippet.publishedAt);
  let s = 0;
  if (/각(?:\s|이|을|보|$)|무슨\s?덱|템|상징|리롤/m.test(text)) s += 2;
  if (/덱|조합|드레이븐|키아나|비에고|베인|아리|징크스|케일|제리|니코|카이사|애쉬|말자하|그레이브즈|레나타|직스|멜/.test(v.snippet.title)) s += 2;
  if (age <= DAY) s += 2;
  else if (age <= 3 * DAY) s += 1;
  return s;
}

const ids = new Set();
for (const q of QUERIES) {
  const r = await yt('search', {
    part: 'id', type: 'video', q, order: 'date', maxResults: '50',
    publishedAfter: new Date(now - 7 * DAY).toISOString(), regionCode: 'KR', relevanceLanguage: 'ko',
  });
  const before = ids.size;
  r.items.forEach((i) => ids.add(i.id.videoId));
  console.log(`${q}: ${r.items.length}개, 새 영상 ${ids.size - before}개`);
}

const all = [];
const list = [...ids];
for (let i = 0; i < list.length; i += 50) {
  const r = await yt('videos', { part: 'snippet,contentDetails,liveStreamingDetails', id: list.slice(i, i + 50).join(',') });
  all.push(...r.items);
}

const rows = all.map((v) => {
  const skip = skipReason(v);
  return {
    id: v.id, title: v.snippet.title, channel: v.snippet.channelTitle, channelId: v.snippet.channelId,
    publishedAt: v.snippet.publishedAt, sec: seconds(v.contentDetails.duration),
    score: skip ? null : score(v), skip,
  };
});
const passed = rows
  .filter((r) => !r.skip && r.score >= 4)
  .sort((a, b) => b.score - a.score || b.publishedAt.localeCompare(a.publishedAt));

await mkdir('data', { recursive: true });
await writeFile('data/candidates.json', JSON.stringify({ at: new Date(now).toISOString(), rows }, null, 2));

const reasons = {};
rows.forEach((r) => { const k = r.skip ?? (r.score >= 4 ? '통과' : '점수 미달'); reasons[k] = (reasons[k] ?? 0) + 1; });
console.log(`\n전체 ${rows.length}개`, reasons, `채널 ${new Set(passed.map((r) => r.channelId)).size}개\n`);
passed.slice(0, 70).forEach((r) => console.log(
  [r.score, `${Math.floor(r.sec / 60)}:${String(r.sec % 60).padStart(2, '0')}`, r.publishedAt.slice(5, 16), r.id, r.channel, r.title].join(' | '),
));
console.log('\n[점수 미달 예시]');
rows.filter((r) => !r.skip && r.score < 4).slice(0, 15).forEach((r) => console.log(r.score, '|', r.channel, '|', r.title));
