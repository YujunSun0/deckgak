// 라이엇 키 확인과 등록. 키는 화면에 찍지 않는다.
// GitHub에서: node scripts/riot-key.mjs --check  → ok=true|false, reason=… 를 GITHUB_OUTPUT에 쓴다.
// PC에서:    npm run riot-key  → .env의 새 키를 확인하고 GitHub 비밀값에 등록한 뒤 다시 확인을 돌린다.
import { appendFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';

export async function checkKey(key) {
  if (!key) return { ok: false, reason: '키가 등록돼 있지 않음' };
  try {
    const res = await fetch('https://kr.api.riotgames.com/tft/status/v1/platform-data', {
      headers: { 'X-Riot-Token': key }, signal: AbortSignal.timeout(20_000),
    });
    if (res.ok) return { ok: true, reason: '정상' };
    if (res.status === 401 || res.status === 403) return { ok: false, reason: `키 만료 또는 거절(${res.status})` };
    return { ok: null, reason: `라이엇 응답 ${res.status}` }; // 라이엇 쪽 문제. 키 탓으로 보지 않는다.
  } catch (e) {
    return { ok: null, reason: `라이엇 연결 실패: ${e.message}` };
  }
}

const key = process.env.RIOT_API_KEY?.trim();
const result = await checkKey(key);
console.log(`라이엇 키: ${result.reason}`);

if (process.argv.includes('--check')) {
  if (process.env.GITHUB_OUTPUT) {
    // ok가 null(라이엇 장애)이면 알림을 열지도 닫지도 않는다.
    await appendFile(process.env.GITHUB_OUTPUT, `ok=${result.ok ?? 'unknown'}\nreason=${result.reason}\n`);
  }
} else {
  if (!result.ok) {
    console.error('등록하지 않았어요. .env의 RIOT_API_KEY에 새 키를 넣었는지 확인하세요.');
    process.exit(1);
  }
  const gh = (args, input) => {
    const r = spawnSync('gh', args, { input, stdio: [input ? 'pipe' : 'ignore', 'inherit', 'inherit'] });
    if (r.status !== 0) { console.error(`gh ${args[0]} ${args[1]} 실패`); process.exit(1); }
  };
  gh(['secret', 'set', 'RIOT_API_KEY'], key);
  gh(['workflow', 'run', 'riot-key.yml']);
  console.log('GitHub에 등록했어요. 열려 있던 알림은 잠시 뒤 자동으로 닫혀요.');
}
