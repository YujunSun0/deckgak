// 실험: 영상의 배치 그림을 고화질로 보고 챔피언의 칸 위치와 아이템을 읽는다.
// 실행: node --env-file=.env scripts/board-test.mjs <영상ID> <MM:SS|open> <모델> <챔피언,...|all> [출력파일]
// open: 영상 앞 2분에서 배치 그림을 찾는다. all: 목록 없이 칸의 이름표를 읽는다.
import { readFileSync, writeFileSync } from 'node:fs';
import { request } from 'node:https';

const [videoId, at, model, list, out] = process.argv.slice(2);
const all = list === 'all';
const info = JSON.parse(readFileSync(new URL('../data/info.json', import.meta.url), 'utf8'));
const BASE = `https://ddragon.leagueoflegends.com/cdn/${info.version}/img/`;
const icon = new Map(info.champions.map((c) => [c.name, BASE + c.icon]));
const units = all ? info.champions.map((c) => c.name) : list.split(',');
const open = at === 'open';
const [m, s] = open ? [0, 0] : at.split(':').map(Number), t = m * 60 + s;
const range = open ? { fps: 1, start_offset: '0s', end_offset: '120s' } : { fps: 2, start_offset: `${Math.max(0, t - 8)}s`, end_offset: `${t + 30}s` };
const EXTRA = ['지옥의 우상', '봉고'];
const cell = { type: 'string', enum: ['빈칸', ...units, ...EXTRA] };
const row = { type: 'array', items: cell, minItems: 7, maxItems: 7, description: '왼쪽 칸부터 오른쪽 칸까지 7칸을 빠짐없이 차례로' };
const schema = {
  type: 'object', required: ['scene', 'found', 'time', 'row1', 'row2', 'row3', 'row4', 'items', 'unsure'],
  properties: {
    scene: { type: 'string', enum: ['배치 그림', '준비 단계', '전투 중', '없음'], description: '읽은 장면. 배치 그림=팀 빌더나 편집한 배치표, 준비 단계=게임에서 전투 전 기물을 세워 둔 화면, 전투 중=기물이 싸우며 움직이는 화면' },
    found: { type: 'boolean', description: '내 보드 전체가 보이는 장면을 찾았는가' },
    time: { type: 'string', description: '읽은 장면의 영상 시각 MM:SS' },
    row1: { ...row, description: '1줄(맨 앞). ' + row.description }, row2: { ...row, description: '2줄. ' + row.description },
    row3: { ...row, description: '3줄. ' + row.description }, row4: { ...row, description: '4줄(맨 뒤). ' + row.description },
    items: { type: 'array', description: '칸 아래에 아이템 그림이 붙어 있는 챔피언만. 그림이 작아 확신하지 못하면 적지 않는다', items: { type: 'object', required: ['champion', 'items'], properties: { champion: { type: 'string', enum: units }, items: { type: 'array', maxItems: 3, items: { type: 'string', enum: info.items.map((i) => i.name) } } } } },
    unsure: { type: 'array', items: { type: 'string' }, description: '위치를 확신하지 못한 챔피언' },
  },
};
const prompt = `롤토체스 영상의 이 구간에서 플레이어의 최종 배치 화면을 찾아라. ${open ? '공략 영상은 보통 앞부분에 완성 덱의 배치 그림을 보여 준다. 그림이 한 칸씩 채워지며 나타나면 가장 많이 채워진 장면을 읽어라. 실제 게임 화면은 읽지 말고, 배치 그림이 없으면 found=false.' : '배치 그림(팀 빌더, 배치표)이 있으면 그것을 먼저 쓰고, 없으면 전투 전 준비 단계 화면을 쓴다.'} 전투 중에는 기물이 움직여 배치가 아니므로 읽지 말고 scene을 '전투 중'으로 적는다. 장면 전체에 보드의 일부만 보이면 found=false.
보드는 육각형 칸 4줄 x 7칸이다. 화면 아래쪽 절반이 플레이어 쪽이고, 그중 위쪽(가운데에 가까운) 줄이 1줄(맨 앞), 화면 맨 아래 줄이 4줄(맨 뒤)이다. 각 줄의 칸은 왼쪽부터 1~7이다.
${all ? '각 칸 아래에 적힌 챔피언 이름 글자를 읽어 적어라. 이름이 잘려 있으면 초상화로 판단한다.' : `보드에 있는 챔피언은 아래 목록에 있다. 이름 순서대로 참고 이미지를 함께 준다(게임 속 모습과 다를 수 있다).\n${units.join(', ')}`}
락 시너지의 "지옥의 우상"이나 비치 팝의 "봉고"(악기)가 판 위에 있으면 그 위치도 적어라.
각 줄마다 육각형 칸 7개를 왼쪽부터 하나씩 짚어 가며, 빈 칸은 '빈칸'으로 적어 7개를 모두 채워라. 줄마다 시작 위치가 반 칸씩 어긋나 있어도 그 줄의 맨 왼쪽 칸이 1번이다.
대기석(보드 아래 한 줄)에 있는 챔피언은 적지 않는다. 보이지 않거나 확신하지 못하면 unsure에 넣고 추측하지 마라.`;
const input = [
  { type: 'video', uri: `https://www.youtube.com/watch?v=${videoId}`, mime_type: 'video/mp4', resolution: 'high',
    processing: { type: 'static', ...range } },
  ...(all ? [] : units).filter((u) => icon.has(u)).map((u) => ({ type: 'image', uri: icon.get(u), mime_type: 'image/png' })),
  { type: 'text', text: prompt },
];
const body = JSON.stringify({ model, store: false, input, response_format: { type: 'text', mime_type: 'application/json', schema } });
const res = await new Promise((ok, no) => {
  const r = request('https://generativelanguage.googleapis.com/v1beta/interactions', { method: 'POST', timeout: 600_000, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY } }, (x) => { let d = ''; x.on('data', (c) => (d += c)); x.on('end', () => ok({ status: x.statusCode, raw: d })); });
  r.on('error', no); r.end(body);
});
if (res.status !== 200) { console.log(res.status, res.raw.slice(0, 600)); process.exit(1); }
const j = JSON.parse(res.raw);
const text = (j.steps ?? []).flatMap((s) => s.content ?? []).filter((c) => c.type === 'text').map((c) => c.text).join('');
const r = JSON.parse(text);
const grid = [r.row1, r.row2, r.row3, r.row4].map((x) => x.map((n) => (n === '빈칸' ? '·' : n).padEnd(6, ' ')).join(' '));
console.log(JSON.stringify({ scene: r.scene, found: r.found, time: r.time, items: r.items, unsure: r.unsure, tokens: j.usage?.total_tokens }));
console.log(grid.join('\n'));
if (out) writeFileSync(out, JSON.stringify({ videoId, at, model, units, result: r, usage: j.usage }, null, 1));
