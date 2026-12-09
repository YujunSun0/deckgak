// 라이엇 공식 뉴스에 다음 시즌 소식(예고, 시즌 소개, 새 시즌 패치노트)이 올라왔는지 본다. 매일 자동 실행에서 돈다.
// 게임 파일(CommunityDragon) 감지가 늦을 때를 대비한 두 번째 알림이다. 파일은 고치지 않는다.
// 실행: node scripts/news-watch.mjs
import { appendFile, readFile } from 'node:fs/promises';
import { newsItems, pageData, seasonNews } from '../src/patchwatch.mjs';

const URL_NEWS = 'https://teamfighttactics.leagueoflegends.com/en-us/news/';
const r = await fetch(URL_NEWS, { signal: AbortSignal.timeout(30_000), headers: { 'User-Agent': 'deckgak-patch-watch' } });
if (!r.ok) throw new Error(`${r.status} ${URL_NEWS}`);
const items = newsItems(pageData(await r.text()));
if (items.length < 5) throw new Error('공식 뉴스 목록을 읽지 못했어요. 페이지 구조가 바뀌었을 수 있어요.');

const patches = JSON.parse(await readFile(new URL('../data/patches.json', import.meta.url), 'utf8'));
const current = Math.max(...patches.map((p) => Number(p.patch.split('.')[0])));
const found = seasonNews(items, current);

const abs = (u) => (u.startsWith('/') ? `https://teamfighttactics.leagueoflegends.com${u}` : u);
const lines = found ? found.items.map((x) => `- ${x.at.slice(0, 10)} ${x.title} (${abs(x.url)})`) : [];
console.log(found ? `공식 뉴스에 ${found.set}시즌 소식이 있어요.\n${lines.join('\n')}` : `공식 뉴스에 새 시즌 소식 없음 (지금 ${current}시즌, 글 ${items.length}개 확인)`);
if (process.env.GITHUB_OUTPUT) {
  await appendFile(process.env.GITHUB_OUTPUT, `news=${found?.set ?? ''}\n`);
  if (found) await appendFile(process.env.GITHUB_OUTPUT, `links<<EOF\n${lines.join('\n')}\nEOF\n`);
}
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `### 공식 뉴스\n${found ? `${found.set}시즌 소식\n${lines.join('\n')}` : '새 시즌 소식 없음'}\n`);
