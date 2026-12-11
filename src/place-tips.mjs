// 영상 분석에서 자리에 대한 말을 고른다.
// 1) 분석의 placement(2026-12-12부터 영상마다 뽑는 배치 팁)를 먼저 쓰고,
// 2) 그 전 분석은 글 속 자리 말을 찾는다. '배치'만 있는 문장은 대부분 '필드에 올린다'는 뜻이라 뺀다.
const WHERE = /구석|코너|[1-4]열|앞줄|뒷줄|맨 ?앞|맨 ?뒤|뭉치|좌우|반전|흩어|양옆/;

/** @param {{ kind: string, units: string[], where: string, why: string | null, when: string | null }} p */
export const tipText = (p) => `${p.when ? `${p.when}: ` : ''}${p.units.length ? `${p.units.join(', ')} ` : ''}${p.where}${p.why ? ` (${p.why})` : ''}`;

/** @param {any[]} details 덱 분석들 @returns {string[]} */
export function placeTips(details) {
  const out = new Set();
  for (const d of details) for (const p of d.placement ?? []) out.add(tipText(p));
  for (const d of details) {
    const texts = [...(d.boards ?? []).map((b) => b.note), ...(d.steps ?? []).flatMap((s) => [s.action, s.reason]), ...(d.augments ?? []).map((a) => a.reason)];
    for (const t of texts) if (t && WHERE.test(t)) out.add(t.trim());
  }
  return [...out].slice(0, 4);
}

// 규칙 배치에 반영할 수 있는 말만 뽑는다. 상황 조건(when)이 붙은 팁은 상대마다 달라 안내로만 쓴다.
// - 원탱, "탱커 외 … 2열": 앞줄에는 메인 탱커 하나만 둔다.
// - 구석, "<챔피언> 구석": 그 챔피언을 자기 줄의 구석에 둔다.
// - 앞줄 일렬: 그 챔피언들을 앞줄 오른쪽 끝부터 세운다.
/** @param {string[]} tips @param {string[]} units @param {any[]} [details] @returns {{ oneTank: boolean, corner: string[], line: string[] }} */
export function placeHints(tips, units, details = []) {
  const always = details.flatMap((d) => d.placement ?? []).filter((p) => !p.when);
  const has = new Set(units);
  const oneTank = tips.some((t) => /탱커 ?외.*2열/.test(t)) || always.some((p) => p.kind === '원탱');
  const corner = units.filter((u) => tips.some((t) => new RegExp(`${u}\\S{0,2} 구석`).test(t)) || always.some((p) => p.kind === '구석' && p.units.includes(u)));
  const line = [...new Set(always.filter((p) => p.kind === '일렬' && /앞/.test(p.where)).flatMap((p) => p.units).filter((u) => has.has(u)))];
  return { oneTank, corner, line };
}
