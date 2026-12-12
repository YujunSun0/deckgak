// 영상 캡처에서 완성 배치 그림을 찾아 칸마다 기물을 읽는다.
// AI는 판 전체 상자와 기물 상자만 주고, 칸 번호는 여기서 계산한다(AI가 칸을 직접 세면 자주 밀린다).
import { look } from './gemini.mjs';
import { INSTRUMENT, IDOL } from './pieces.mjs';
import { ALIASES } from './aliases.ts';

const box = { type: 'array', items: { type: 'integer' }, description: '[ymin, xmin, ymax, xmax], 0~1000' };
export const SCHEMA = { type: 'object', required: ['frame', 'board', 'units'], properties: {
  frame: { type: 'integer', description: '읽은 그림 번호(1부터). 배치 그림이 없으면 0' },
  board: { ...box, description: '그 그림에서 육각형 칸 28개(4줄 x 7칸) 전체를 감싸는 상자. 빈 칸 테두리까지 포함. [ymin, xmin, ymax, xmax], 0~1000' },
  units: { type: 'array', items: { type: 'object', required: ['name', 'box', 'items'], properties: {
    name: { type: 'string', description: '칸 아래 적힌 이름 글자 그대로' }, box: { ...box, description: '그 기물이 놓인 육각형 칸 하나의 상자' },
    items: { type: 'array', maxItems: 3, items: { type: 'string' }, description: '칸 아래 붙은 아이템 그림 이름. 모르면 빈 배열' } } } } } };
export const PROMPT = (n, expect = []) => `롤토체스 공략 영상에서 캡처한 그림 ${n}장이다. 공략 영상 앞부분에는 보통 완성 덱의 배치 그림(팀 빌더, 배치표 화면)이 나온다.
${expect.length ? `이 영상이 소개하는 덱은 다음 챔피언을 쓴다: ${expect.join(', ')}. 다른 덱을 비교로 보여 주는 그림도 있으니 이 챔피언들이 가장 많이 놓인 배치 그림을 골라라.\n` : ''}그중 배치 그림이 가장 많이 채워진 한 장을 골라 frame에 번호를 적어라. 실제 게임 화면(전투, 상점, 대기석이 보이는 화면)은 배치 그림이 아니다. 배치 그림이 없으면 frame=0, units는 빈 배열.
board에는 육각형 칸 4줄 x 7칸 전체(빈 칸 포함)를 감싸는 상자를, units에는 기물이 놓인 칸마다 그 육각형의 상자, 칸 아래 적힌 이름 글자, 아래 붙은 아이템 그림 이름을 적어라.
락의 "${IDOL}"이나 비치 팝의 악기(${INSTRUMENT} 등)처럼 챔피언이 아닌 기물도 칸에 있으면 이름표 그대로 적어라.`;

// 상자 좌표 → 칸. 2, 4줄은 반 칸 오른쪽으로 밀려 있어 판 너비는 7.5칸이다. row, col은 0부터.
export function toCells(board, units) {
  const [t, l, b, r] = board, w = (r - l) / 7.5, h = (b - t) / 4, clamp = (x, hi) => Math.min(hi, Math.max(0, x));
  return units.map((u) => {
    const cy = (u.box[0] + u.box[2]) / 2, cx = (u.box[1] + u.box[3]) / 2, row = clamp(Math.floor((cy - t) / h), 3);
    return { name: u.name, items: u.items ?? [], row, col: clamp(Math.floor((cx - l - (row % 2) * w / 2) / w), 6) };
  });
}

const jamo = (c) => { const n = c.charCodeAt(0) - 0xac00; return n < 0 || n > 11171 ? null : [Math.floor(n / 588), Math.floor((n % 588) / 28), n % 28]; };
// 글자 하나에서 자모 하나만 다른가(칼리오/갈리오)
function nearly(a, b) {
  if (a.length !== b.length || a === b) return false;
  const diff = [...a].map((c, i) => [c, b[i]]).filter(([x, y]) => x !== y);
  if (diff.length !== 1) return false;
  const [x, y] = diff[0].map(jamo);
  return !!x && !!y && x.filter((v, i) => v !== y[i]).length === 1;
}
// 이름표 글자 → 공식 이름. 괄호와 군더더기를 떼고, 한 글자 자모 하나 차이까지 맞춘다. 못 맞추면 null.
export function fixName(raw, names) {
  const pieces = [INSTRUMENT, IDOL, '팬플루트'];
  const s = String(raw ?? '').replace(/\(.*?\)|\(.*$|[^\p{L}\p{N}/ ]/gu, '').trim(), squash = (x) => x.replace(/\s/g, '');
  const all = [...names, ...pieces];
  const exact = all.find((n) => squash(n) === squash(s));
  if (exact) return exact;
  const alias = ALIASES[squash(s)]; // 이름표가 줄임말일 때(트페, 미포, 문도)
  if (alias && names.includes(alias)) return alias;
  const near = all.filter((n) => nearly(squash(s), squash(n)));
  return near.length === 1 ? near[0] : null;
}

// frames: [{at, jpg}] → { at, cells:[{name,row,col,items}], unknown:[글자] } 또는 null(배치 그림 없음)
export async function readBoard({ model, frames, names, tag, expect = [] }) {
  if (!frames.length) return null;
  const r = await look({ model, tag, images: frames.map((f) => f.jpg), prompt: PROMPT(frames.length, expect), schema: SCHEMA });
  const f = frames[r.frame - 1];
  if (!f || !r.units?.length || r.board?.length !== 4) return null;
  const cells = [], unknown = [], seen = new Set();
  for (const c of toCells(r.board, r.units)) {
    const name = fixName(c.name, names), key = `${c.row},${c.col}`;
    if (!name) { unknown.push(c.name); continue; }
    if (seen.has(key)) continue; // 같은 칸을 두 번 적으면 앞의 것만
    seen.add(key);
    cells.push({ ...c, name: name === '팬플루트' ? INSTRUMENT : name });
  }
  return { at: f.at, cells, unknown, raw: { board: r.board, units: r.units } };
}
