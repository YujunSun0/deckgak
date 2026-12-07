// F-10: 한국 서버 마스터 이상, 부족하면 다이아 유저의 랭크 게임 최종 보드를 모은다.
// 실행: node --env-file=.env scripts/collect-matches.mjs [최대 게임 수]
// 결과: data/matches.jsonl (한 줄에 게임 하나). 이미 받은 게임은 건너뛴다. 플레이어 정보는 저장하지 않는다.
import { appendFile, mkdir, readFile } from 'node:fs/promises';

const KEY = process.env.RIOT_API_KEY;
if (!KEY) throw new Error('RIOT_API_KEY가 없습니다.');
const MAX = Number(process.argv[2] ?? 700);
const FILE = 'data/matches.jsonl';
// 전적의 game_version이 비어 있어 시각으로 패치를 구분한다. 19.1b 적용 시각은 추정값이다.
const SINCE = Date.parse('2026-12-04T00:00:00Z');
const RANKED = 1100;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let next = 0;
async function riot(host, path) {
  for (let n = 1; ; n++) {
    // 2분에 100번 제한: 1.25초 간격
    const wait = next - Date.now();
    next = Math.max(Date.now(), next) + 1250;
    if (wait > 0) await sleep(wait);
    let res;
    try {
      res = await fetch(`https://${host}.api.riotgames.com${path}`, { headers: { 'X-Riot-Token': KEY }, signal: AbortSignal.timeout(30_000) });
    } catch (e) {
      if (n >= 4) throw e;
      await sleep(5000 * n);
      continue;
    }
    if (res.ok) return res.json();
    if (res.status === 404) return null;
    if (res.status === 401 || res.status === 403) throw new Error(`키가 거절됨(${res.status}). 개발 키는 24시간마다 다시 발급해야 합니다.`);
    if (n >= 4) throw new Error(`라이엇 ${res.status} ${path.replace(/by-puuid\/[^/]+/, 'by-puuid/…')}`);
    await sleep(res.status === 429 ? (Number(res.headers.get('retry-after')) || 10) * 1000 : 5000 * n);
  }
}

const seeds = [];
for (const tier of ['challenger', 'grandmaster', 'master']) {
  const r = await riot('kr', `/tft/league/v1/${tier}?queue=RANKED_TFT`);
  (r?.entries ?? []).forEach((e) => seeds.push({ puuid: e.puuid, band: 'MASTER+' }));
}
for (const div of ['I', 'II', 'III', 'IV']) {
  for (let page = 1; page <= 5; page++) {
    const r = await riot('kr', `/tft/league/v1/entries/DIAMOND/${div}?queue=RANKED_TFT&page=${page}`);
    if (!r?.length) break;
    r.forEach((e) => seeds.push({ puuid: e.puuid, band: 'DIAMOND' }));
  }
}
console.log(`유저: 마스터 이상 ${seeds.filter((s) => s.band === 'MASTER+').length}명, 다이아 ${seeds.filter((s) => s.band === 'DIAMOND').length}명`);

await mkdir('data', { recursive: true });
const old = await readFile(FILE, 'utf8').catch(() => '');
const seen = new Set(old.split('\n').filter(Boolean).map((l) => JSON.parse(l).id));
let saved = 0, skipped = 0;

// 마스터 이상 유저를 먼저 돌아서, 같은 게임이면 높은 구간으로 기록된다.
for (const { puuid, band } of seeds) {
  if (saved >= MAX) break;
  const ids = await riot('asia', `/tft/match/v1/matches/by-puuid/${puuid}/ids?count=${band === 'MASTER+' ? 50 : 20}&startTime=${Math.floor(SINCE / 1000)}`);
  for (const id of ids ?? []) {
    if (saved >= MAX) break;
    if (seen.has(id)) continue;
    seen.add(id);
    const info = (await riot('asia', `/tft/match/v1/matches/${id}`))?.info;
    if (!info || info.tft_set_number !== 19 || info.queue_id !== RANKED || info.game_datetime < SINCE) { skipped++; continue; }
    const boards = info.participants.map((p) => ({
      place: p.placement, level: p.level,
      units: p.units.map((u) => [u.character_id, u.tier, u.itemNames ?? []]),
      traits: p.traits.filter((t) => t.tier_current > 0).map((t) => [t.name, t.num_units]),
    }));
    await appendFile(FILE, `${JSON.stringify({ id, at: info.game_datetime, band, boards })}\n`);
    if (++saved % 50 === 0) console.log(`${saved}게임 저장`);
  }
}
console.log(`끝: 새로 ${saved}게임 저장, 제외 ${skipped}, 전체 ${seen.size - skipped}게임`);
