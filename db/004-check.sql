-- 자동 점검 결과. 아직 점검하지 않았으면 null이다.
alter table deck_sources add column check_result jsonb;
alter table videos add column checked_at timestamptz;
-- 자동 점검을 만들기 전에 사용자가 직접 채점한 영상은 점검하지 않는다.
update videos set checked_at = now() where status = 'done';
