// 시험: 영상 화면을 캡처해 .cap/에 저장한다. node scripts/capture-try.mjs <영상ID...>
import { mkdirSync, writeFileSync } from 'node:fs';
import { openBrowser, capture } from '../src/capture.mjs';
mkdirSync('.cap', { recursive: true });
const b = await openBrowser();
for (const id of process.argv.slice(2)) {
  const t = Date.now(), r = await capture(b, id);
  console.log(id, r.why || 'ok', r.frames.map((f) => `${f.at}s ${f.quality}`).join(', '), `${Math.round((Date.now() - t) / 1000)}초`);
  r.frames.forEach((f) => writeFileSync(`.cap/${id}-${f.at}.jpg`, f.jpg));
}
await b.close();
