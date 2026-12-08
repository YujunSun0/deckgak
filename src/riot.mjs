// 라이엇 API. 2분에 100번 제한을 지킨다.
export class KeyError extends Error {}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let next = 0;
export async function riot(host, path) {
  const key = process.env.RIOT_API_KEY;
  if (!key) throw new KeyError('RIOT_API_KEY가 없습니다.');
  for (let n = 1; ; n++) {
    const wait = next - Date.now();
    next = Math.max(Date.now(), next) + 1250;
    if (wait > 0) await sleep(wait);
    let res;
    try {
      res = await fetch(`https://${host}.api.riotgames.com${path}`, { headers: { 'X-Riot-Token': key }, signal: AbortSignal.timeout(30_000) });
    } catch (e) {
      if (n >= 4) throw e;
      await sleep(5000 * n);
      continue;
    }
    if (res.ok) return res.json();
    if (res.status === 404) return null;
    if (res.status === 401 || res.status === 403) throw new KeyError(`라이엇 키가 거절됨(${res.status}). 개발 키는 24시간마다 다시 발급해야 합니다.`);
    if (n >= 4) throw new Error(`라이엇 ${res.status} ${path.replace(/by-puuid\/[^/]+/, 'by-puuid/…')}`);
    await sleep(res.status === 429 ? (Number(res.headers.get('retry-after')) || 10) * 1000 : 5000 * n);
  }
}

const LP = { CHALLENGER: 0, GRANDMASTER: 1, MASTER: 2, DIAMOND: 3 }, DIV = { I: 0, II: 1, III: 2, IV: 3 };
// 다이아 이상 유저를 높은 순서대로 돌려준다.
export async function ladder() {
  const out = [];
  for (const tier of ['challenger', 'grandmaster', 'master']) {
    const r = await riot('kr', `/tft/league/v1/${tier}?queue=RANKED_TFT`);
    (r?.entries ?? []).forEach((e) => out.push({ ...e, tier: tier.toUpperCase(), division: null }));
  }
  for (const division of ['I', 'II', 'III', 'IV']) {
    for (let page = 1; page <= 5; page++) {
      const r = await riot('kr', `/tft/league/v1/entries/DIAMOND/${division}?queue=RANKED_TFT&page=${page}`);
      if (!r?.length) break;
      r.forEach((e) => out.push({ ...e, tier: 'DIAMOND', division }));
    }
  }
  return out.sort((a, b) => LP[a.tier] - LP[b.tier] || (DIV[a.division] ?? 0) - (DIV[b.division] ?? 0) || b.leaguePoints - a.leaguePoints);
}
