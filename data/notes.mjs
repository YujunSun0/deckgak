// 공식 패치노트 요약과 일정. notes.json은 매일 자동 실행(scripts/patch-watch.mjs)이 공식 글을 읽고 고친다.
// notes: 새 것이 위. groups의 항목은 [종류, 이름, dir(up 상향, down 하향, mix 조정), 바뀐 내용...]
// schedule: 공식 패치 일정(미국 날짜, 한국은 보통 하루 뒤). midPatches: 이미 요약한 공식 추가 패치 제목(영어판)
import data from './notes.json' with { type: 'json' };

export const SCHEDULE_URL = 'https://support.riotgames.com/ko-kr/tft/events/patch-schedule-teamfight-tactics';
export const { notes, schedule, midPatches } = data;
