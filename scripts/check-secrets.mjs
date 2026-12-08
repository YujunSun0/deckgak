// 커밋할 내용에 .env의 값이 섞이지 않았는지 확인한다. 실행: npm run -s check-secrets
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const diff = execSync('git diff --cached', { maxBuffer: 1e9 }).toString();
for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
  const [, k, v] = line.match(/^(\w+)=(.+)$/) ?? [];
  if (!v || v.length < 8) continue;
  const parts = [v];
  try { parts.push(new URL(v).password); } catch {}
  if (parts.some((p) => p && p.length >= 8 && diff.includes(p))) { console.error(`커밋 중단: ${k} 값이 들어 있습니다.`); process.exit(1); }
}
