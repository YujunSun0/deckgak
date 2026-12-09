// Gemini에 유튜브 영상을 보여주고 JSON으로 답을 받는다. 무료 등급만 쓴다.
import https from 'node:https';

export class QuotaError extends Error {}
export class BusyError extends Error {} // 구글 서버가 붐빔. 영상 잘못이 아니다.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// fetch는 첫 응답을 5분까지만 기다려서, 혼잡할 때 끊기지 않도록 https를 쓴다.
const post = (url, body) => new Promise((resolve, reject) => {
  const req = https.request(url, { method: 'POST', timeout: 900_000, headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } }, (res) => {
    const chunks = [];
    res.on('data', (c) => chunks.push(c)).on('error', reject).on('end', () => resolve({ status: res.statusCode, raw: Buffer.concat(chunks).toString('utf8') }));
  });
  req.on('timeout', () => req.destroy(new Error('15분 초과'))).on('error', reject).end(body);
});

export async function watch({ model, videoId, prompt, schema }) {
  if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY가 없습니다.');
  // 고화질로도 배치 그림은 못 읽어(data/eval 참고) 낮은 화질을 쓴다.
  const body = JSON.stringify({
    model, store: false,
    input: [
      { type: 'video', uri: `https://www.youtube.com/watch?v=${videoId}`, mime_type: 'video/mp4', resolution: 'low', processing: { type: 'static', fps: 1 } },
      { type: 'text', text: prompt },
    ],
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
        busy = status === 429 || status === 503;
        retry = [429, 500, 503].includes(status);
        msg = `${status} ${raw.replace(/\s+/g, ' ').slice(0, 300)}`;
      }
    } catch (e) {
      if (e instanceof QuotaError) throw e;
      msg = e.message;
    }
    // 실패한 요청도 하루 한도에 들어가는 것으로 보여 재시도는 2번까지만 한다.
    if (n >= 3 || !retry) throw new (busy ? BusyError : Error)(msg);
    console.log(`  ${videoId} ${model} 재시도 ${n}: ${msg.slice(0, 120)}`);
    await sleep(60_000 * n);
  }
}
