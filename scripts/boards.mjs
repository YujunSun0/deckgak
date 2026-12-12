// 영상 배치 그림 읽기. 아직 안 읽은 영상(승인·대기 출처)을 최신순으로 캡처해 칸마다 기물을 읽고 deck_sources.board에 저장한다.
// GitHub 서버에서는 유튜브 플레이어가 뜨지 않아(2026-12-11 시험) 이 PC에서 돌린다. 실행: npm run boards [-- 개수]
import { readFileSync } from 'node:fs';
import { sql } from '../src/db.mjs';
import { capture, openBrowser } from '../src/capture.mjs';
import { readBoard } from '../src/board-read.mjs';
import { QuotaError } from '../src/gemini.mjs';

// 영상 분석(3.8, 3.6)과 무료 한도가 따로인 모델을 쓴다. 앞 모델 한도가 차면 다음 모델로.
// 채점(data/eval/board-truth.json): 3.7 91%(2026-12-12), 3.5 86%(고치기 전 2026-12-11).
const MODELS = ['gemini-3.7-flash', 'gemini-3.5-flash'];
const limit = Number(process.argv[2] ?? 20);
// 분석에 나온 가장 높은 레벨 배치의 챔피언
const finalUnits = (detail) => (detail.boards ?? []).toSorted((a, b) => (b.level ?? 0) - (a.level ?? 0))[0]?.units ?? [];
const names = JSON.parse(readFileSync(new URL('../data/info.json', import.meta.url), 'utf8')).champions.map((c) => c.name);
const browser = await openBrowser();
let read = 0, none = 0;
try {
  // 한 영상에 출처가 여럿이어도 배치 그림은 하나라 영상 단위로 읽는다. 덱 하나당 영상 하나가 먼저 오도록 아직 영상 배치가 없는 덱부터.
  const todo = await sql`select v.id, max(v.published_at) at, bool_or(not exists (select 1 from deck_sources x where x.deck_id = s.deck_id and jsonb_array_length(x.board->'cells') > 0)) fresh
    from deck_sources s join videos v on v.id = s.video_id join decks d on d.id = s.deck_id
    where s.board is null and s.status in ('approved', 'pending') and d.status in ('approved', 'pending')
    group by v.id order by fresh desc, at desc limit ${limit}`;
  for (const { id } of todo) {
    // 영상 분석에 나온 최종 배치의 챔피언. 다른 덱 그림을 고르지 않도록 알려 준다.
    const [src] = await sql`select detail from deck_sources where video_id = ${id} limit 1`;
    const expect = src ? finalUnits(src.detail) : [];
    const { frames, why } = await capture(browser, id);
    if (!frames.length) { console.log(`${id} 캡처 실패: ${why}`); continue; }
    let r, model;
    while ((model = MODELS[0])) {
      try { r = await readBoard({ model, frames, names, tag: id, expect }); break; } catch (e) {
        if (e instanceof QuotaError) { console.log(e.message); MODELS.shift(); continue; }
        console.log(`${id} 읽기 실패: ${e.message.slice(0, 150)}`); r = undefined; break;
      }
    }
    if (!model) break;
    if (r === undefined) continue;
    const board = r ? { ...r, model, read_at: new Date().toISOString() } : { cells: [], model, read_at: new Date().toISOString() };
    // 여러 덱을 다루는 영상은 그림이 한 덱 것일 수 있다. 출처마다 그 덱 챔피언과 절반 이상 겹칠 때만 붙인다.
    for (const src of await sql`select id, detail from deck_sources where video_id = ${id} and board is null`) {
      const mine = finalUnits(src.detail), have = new Set(board.cells.map((c) => c.name));
      const fits = board.cells.length > 0 && mine.length > 0 && mine.filter((u) => have.has(u)).length / mine.length >= 0.5;
      await sql`update deck_sources set board = ${sql.json(fits || !board.cells.length ? board : { cells: [], other: true, model, read_at: board.read_at })} where id = ${src.id}`;
    }
    r ? read++ : none++;
    console.log(`${id} ${r ? `${r.at}초 그림, 기물 ${r.cells.length}개${r.unknown.length ? `, 모르는 글자 ${r.unknown.join(',')}` : ''}` : '배치 그림 없음'}`);
  }
} finally {
  await browser.close();
  await sql.end({ timeout: 5 });
}
console.log(`읽음 ${read}, 그림 없음 ${none}`);
