// 롤체 배치 지식. 규칙마다 근거를 적는다(공식 효과, 영상 배치 그림, 사용자). 영상에서 읽은 자리가 있으면 그것이 먼저다.
// 판: 줄 0이 맨 앞, 3이 맨 뒤. 칸은 왼쪽부터 0~6.
//
// 1. 메인 딜러는 맨 뒷줄 왼쪽 구석. 근거: 영상 배치 그림 12개 중 9개(data/eval/board-truth.json). place.mjs가 아이템 많은 기물부터 뒷줄 왼쪽 끝에 둔다.
// 2. 무법자 일렬: 상대 딜러는 보통 양쪽 끝에 있다. 무법자(근접)를 앞줄 한쪽 끝에 일렬로 세워 파고들게 한다.
//    상대가 원탱이면 그 탱커 반대쪽 앞줄에 둔다(상대마다 달라 화면에는 안내로 적는다). 근거: 사용자(2026-12-12).
// 3. 이모코어: 전투 시작 때 아무무 옆에 아군이 없으면 방어력·마법 저항력을 얻는다. 아무무 둘레를 비운다. 근거: 공식 효과.
// 4. 원탱("탱커 외 2열"), 구석("<챔피언> 구석"): 영상 분석 글의 팁(place-tips.mjs).

export const OUTLAW = '무법자', EMO = '이모코어';

// units: [{name, range, traits}], active: 켜진 시너지 이름 Set
/** @param {{ name: string, range: number, traits: string[] }[]} units @param {Set<string>} active */
export function placeRules(units, active) {
  const dive = active.has(OUTLAW) ? units.filter((u) => u.traits.includes(OUTLAW) && u.range <= 2).map((u) => u.name) : [];
  const alone = active.has(EMO) ? units.filter((u) => u.traits.includes(EMO)).map((u) => u.name) : [];
  const notes = [];
  if (dive.length) notes.push(`무법자 일렬: 앞줄 오른쪽 끝부터 ${dive.join(', ')} 순서로 세웠어요. 상대 딜러는 보통 양쪽 끝에 있어요. 상대가 원탱이면 그 탱커 반대쪽 앞줄로 옮겨 파고들게 하세요.`);
  if (alone.length) notes.push(`이모코어: ${alone.join(', ')} 옆을 비워 방어력·마법 저항력을 받게 했어요.`);
  return { dive, alone, notes };
}
