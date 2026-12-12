// Gemini에 유튜브 영상을 보여주고 JSON으로 답을 받는다. 무료 등급만 쓴다.
import https from 'node:https';

export class QuotaError extends Error {}
export class BusyError extends Error {} // 구글 서버가 붐빔. 영상 잘못이 아니다.
export class GoneError extends Error {} // 구글이 모델을 없앴다.

// 쓸 모델. 이름을 정해두되, 구글이 없앴으면 지금 있는 가장 새 flash 모델로 바꾼다.
// 무료 한도가 모델마다 따로 있다(하루 20번). preview도 한도가 따로라 분석에 보탠다(2026-12-13).
export const MODELS = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3-flash-preview'];
// 배치 그림 읽기(scripts/boards.mjs) 몫. 분석이 이 한도를 쓰지 않게 대신 채우는 후보에서 뺀다.
export const BOARD_MODELS = ['gemini-3.7-flash', 'gemini-3.5-flash'];
export const newest = (names, kind = 'flash') => names.map((n) => n.replace(/^models\//, '')).filter((n) => n.startsWith('gemini-') && n.endsWith(`-${kind}`) && /^\d+(\.\d+)?$/.test(n.slice(7, -kind.length - 1)))
  .sort((a, b) => parseFloat(b.slice(7)) - parseFloat(a.slice(7)));
export function chooseModels(available, wanted = MODELS) {
  const have = new Set(available.map((n) => n.replace(/^models\//, '')));
  const keep = wanted.filter((m) => have.has(m));
  return [...keep, ...newest(available).filter((m) => !keep.includes(m) && !BOARD_MODELS.includes(m))].slice(0, wanted.length);
}
// lite: 글만 다룰 때는 한도가 따로 있는 가벼운 모델도 뒤에 붙인다.
export async function liveModels({ lite = false } = {}) {
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=500', { headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY ?? '' }, signal: AbortSignal.timeout(30_000) });
    if (!r.ok) return MODELS;
    const names = ((await r.json()).models ?? []).map((m) => m.name), list = [...chooseModels(names), ...(lite ? newest(names, 'flash-lite').slice(0, 2) : [])];
    return list.length ? list : MODELS;
  } catch { return MODELS; }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// fetch는 첫 응답을 5분까지만 기다려서, 혼잡할 때 끊기지 않도록 https를 쓴다.
const post = (url, body) => new Promise((resolve, reject) => {
  const req = https.request(url, { method: 'POST', timeout: 900_000, headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } }, (res) => {
    const chunks = [];
    res.on('data', (c) => chunks.push(c)).on('error', reject).on('end', () => resolve({ status: res.statusCode, raw: Buffer.concat(chunks).toString('utf8') }));
  });
  req.on('timeout', () => req.destroy(new Error('15분 초과'))).on('error', reject).end(body);
});

// 글만 보내고 JSON으로 답을 받는다.
export const ask = ({ model, prompt, schema, busyRetries }) => call({ model, schema, busyRetries, input: [{ type: 'text', text: prompt }], tag: 'text' });

export function watch({ model, videoId, prompt, schema, busyRetries }) {
  // 고화질로도 배치 그림은 못 읽어(data/eval 참고) 낮은 화질을 쓴다.
  return call({ model, schema, busyRetries, tag: videoId, input: [
    { type: 'video', uri: `https://www.youtube.com/watch?v=${videoId}`, mime_type: 'video/mp4', resolution: 'low', processing: { type: 'static', fps: 1 } },
    { type: 'text', text: prompt },
  ] });
}

// busyRetries: 붐빔(429·503)일 때 같은 모델로 다시 보낼 횟수. 0이면 바로 BusyError를 던져 다른 모델로 넘어가게 한다.
async function call({ model, input, schema, tag, busyRetries = 2 }) {
  if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY가 없습니다.');
  const body = JSON.stringify({
    model, store: false, input,
    response_format: { type: 'text', mime_type: 'application/json', schema },
  });
  for (let n = 1; ; n++) {
    let msg, retry = true, busy = false;
    try {
      const { status, raw } = await post('https://generativelanguage.googleapis.com/v1beta/interactions', body);
      if (status === 200) {
        const j = JSON.parse(raw);
        const text = (j.steps ?? []).flatMap((s) => s.content ?? []).filter((c) => c.type === 'text').map((c) => c.text).join('');
        if (j.status === 'completed' && text) return JSON.parse(text);
        msg = `응답 없음: ${j.status}`;
      } else {
        if (status === 429 && /per day|PerDay/i.test(raw)) throw new QuotaError(`${model} 하루 한도 도달`);
        if (status === 404) throw new GoneError(`${model} 없어짐`);
        busy = status === 429 || status === 503;
        retry = [429, 500, 503].includes(status);
        msg = `${status} ${raw.replace(/\s+/g, ' ').slice(0, 300)}`;
      }
    } catch (e) {
      if (e instanceof QuotaError || e instanceof GoneError) throw e;
      msg = e.message;
    }
    // 실패한 요청도 하루 한도에 들어가는 것으로 보여 재시도는 2번까지만 한다.
    if (n >= 3 || !retry || (busy && n > busyRetries)) throw new (busy ? BusyError : Error)(msg);
    console.log(`  ${tag} ${model} 재시도 ${n}: ${msg.slice(0, 120)}`);
    await sleep(60_000 * n);
  }
}

// 그림 여러 장(jpg Buffer)을 고화질로 보내고 JSON으로 답을 받는다. 배치 그림 읽기에 쓴다.
export const look = ({ model, images, prompt, schema, tag = 'image' }) => call({ model, schema, tag, input: [
  ...images.map((b) => ({ type: 'image', data: b.toString('base64'), mime_type: 'image/jpeg', resolution: 'high' })),
  { type: 'text', text: prompt },
] });
