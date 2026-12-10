// 영상 분석 글에서 자리에 대한 말을 고른다. '배치'만 있는 문장은 대부분 '필드에 올린다'는 뜻이라 뺀다.
const WHERE = /구석|코너|[1-4]열|앞줄|뒷줄|맨 ?앞|맨 ?뒤|뭉치|좌우|반전|흩어|양옆/;

/** @param {any[]} details 덱 분석들 @returns {string[]} */
export function placeTips(details) {
  const out = new Set();
  for (const d of details) {
    const texts = [...(d.boards ?? []).map((b) => b.note), ...(d.steps ?? []).flatMap((s) => [s.action, s.reason]), ...(d.augments ?? []).map((a) => a.reason)];
    for (const t of texts) if (t && WHERE.test(t)) out.add(t.trim());
  }
  return [...out].slice(0, 3);
}

// 규칙 배치에 반영할 수 있는 말만 뽑는다.
// - "탱커 외 … 2열": 앞줄에는 메인 탱커 하나만 둔다.
// - "<챔피언> 구석": 그 챔피언을 자기 줄의 구석에 둔다.
/** @param {string[]} tips @param {string[]} units @returns {{ oneTank: boolean, corner: string[] }} */
export function placeHints(tips, units) {
  const oneTank = tips.some((t) => /탱커 ?외.*2열/.test(t));
  const corner = units.filter((u) => tips.some((t) => new RegExp(`${u}\\S{0,2} 구석`).test(t)));
  return { oneTank, corner };
}
