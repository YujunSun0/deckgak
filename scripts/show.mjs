// 추출 결과를 터미널에서 읽기 쉽게 보여준다. 실행: node scripts/show.mjs <파일...>
import { readFileSync } from 'node:fs';
for (const f of process.argv.slice(2)) {
  const { model, video, result } = JSON.parse(readFileSync(f, 'utf8'));
  console.log(`\n##### ${model} ${video.title}`);
  for (const d of result.decks) {
    console.log(`[${d.deck_name}] ${d.carry} / ${d.play_style}`);
    d.go_routes.forEach((r) => console.log('  간다', r.time, r.summary));
    d.stop_conditions.forEach((r) => console.log('  포기', r.time, r.text));
    d.boards.forEach((b) => console.log('  배치', b.time, b.kind, `${b.level ?? '?'}렙 ${b.units.length}명:`, b.units.join(','), '| 선택:', b.optional.join(','), '|', b.note));
    d.core_items.forEach((c) => console.log('  템', c.time, c.champion, c.items.join(',')));
    d.augments.forEach((a) => console.log('  증강', a.time, a.recommend ? '추천' : '비추', a.name, '<-', a.reason));
    d.item_moves.forEach((m) => console.log('  이동', m.time, m.when, `${m.from}→${m.to}`));
    d.steps.forEach((s) => console.log('  운영', s.time, s.stage, s.action));
  }
}
