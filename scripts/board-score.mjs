// 배치 그림 읽기 채점: 캡처부터 읽기까지 실제 과정 그대로 돌려 정답과 비교한다.
// 실행: node --env-file=.env scripts/board-score.mjs <모델> [영상ID...]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { capture, openBrowser } from '../src/capture.mjs';
import { readBoard } from '../src/board-read.mjs';
import { QuotaError } from '../src/gemini.mjs';

const truth = JSON.parse(readFileSync(new URL('../data/eval/board-truth.json', import.meta.url), 'utf8')).boards;
const names = JSON.parse(readFileSync(new URL('../data/info.json', import.meta.url), 'utf8')).champions.map((c) => c.name);
const [model, ...pick] = process.argv.slice(2), ids = pick.length ? pick : Object.keys(truth);
const browser = await openBrowser();
let right = 0, all = 0, extra = 0;
for (const id of ids) {
  const { frames, why } = await capture(browser, id);
  mkdirSync('.cap', { recursive: true });
  frames.forEach((f) => writeFileSync(`.cap/${id}-${f.at}.jpg`, f.jpg));
  let r;
  try { r = await readBoard({ model, frames, names, tag: id, expect: [...new Set(truth[id].map((x) => x[2]))] }); } catch (e) { if (e instanceof QuotaError) { console.log(e.message); break; } console.log(id, '실패', e.message.slice(0, 120)); continue; }
  if (r) writeFileSync(`.cap/${id}-raw.json`, JSON.stringify(r.raw)); // 칸 계산을 한도 없이 다시 맞춰 보려고 남긴다
  const want = truth[id].map(([row, col, name]) => ({ row: row - 1, col: col - 1, name }));
  const got = r?.cells ?? [], hit = want.filter((w) => got.some((g) => g.row === w.row && g.col === w.col && g.name === w.name));
  const miss = want.filter((w) => !hit.includes(w)).map((w) => `${w.name}@${w.row + 1}-${w.col + 1}→${got.find((g) => g.row === w.row && g.col === w.col)?.name ?? '없음'}`);
  const more = got.filter((g) => !want.some((w) => w.row === g.row && w.col === g.col));
  right += hit.length; all += want.length; extra += more.length;
  console.log(`${id}: ${r ? `${r.at}초 그림` : `못 찾음 ${why}`} ${hit.length}/${want.length}${miss.length ? ' 틀림 ' + miss.join(', ') : ''}${more.length ? ' 없는 칸 ' + more.map((g) => `${g.name}@${g.row + 1}-${g.col + 1}`).join(', ') : ''}${r?.unknown.length ? ' 모르는 글자 ' + r.unknown.join(',') : ''}`);
}
await browser.close();
console.log(`\n합계 ${right}/${all} (${Math.round((right / all) * 100)}%), 없는 칸에 적은 것 ${extra}개`);
