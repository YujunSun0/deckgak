// F-02: 추출 결과를 DB에 저장하고 같은 덱을 합친다. 이미 저장한 영상은 건너뛴다.
// 실행: npm run save -- <결과 폴더> [--dry]   (--dry는 결과만 보여주고 저장하지 않음)
import { readdir, readFile } from 'node:fs/promises';
import { sql } from '../src/db.mjs';
import { saveVideo } from '../src/save.mjs';

const args = process.argv.slice(2);
const dry = args.includes('--dry');
const dir = args.find((a) => !a.startsWith('--'));
if (!dir) throw new Error('결과 폴더가 필요합니다.');
class Rollback extends Error {}

try {
  const files = (await readdir(dir)).filter((f) => f.endsWith('.json'));
  const data = await Promise.all(files.map(async (f) => JSON.parse(await readFile(`${dir}/${f}`, 'utf8'))));
  data.sort((a, b) => String(a.video.publishedAt).localeCompare(String(b.video.publishedAt)));
  await sql.begin(async (tx) => {
    for (const d of data) {
      const log = await saveVideo(tx, d);
      console.log(`\n${d.video.id} ${d.video.title}`);
      log.forEach((l) => console.log(`  ${l}`));
    }
    const count = async (t) => (await tx`select count(*)::int n from ${tx(t)}`)[0].n;
    console.log(`\n영상 ${await count('videos')}, 덱 ${await count('decks')}, 출처 ${await count('deck_sources')}, 조건 ${await count('deck_conditions')}, 병합 후보 ${await count('merge_suggestions')}`);
    if (dry) throw new Rollback();
  });
} catch (e) {
  if (!(e instanceof Rollback)) throw e;
  console.log('(시험 실행이라 저장하지 않음)');
} finally {
  await sql.end({ timeout: 5 });
}
