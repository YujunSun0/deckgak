-- 관리자 대시보드: 언제 찾고 언제 분석했는지. fetched_at은 매일 갱신돼서 쓸 수 없다.
alter table videos add column found_at timestamptz, add column analyzed_at timestamptz;
update videos set found_at = fetched_at;
update videos set analyzed_at = fetched_at where status = 'done';
alter table videos alter column found_at set default now(), alter column found_at set not null;
alter table deck_sources add column created_at timestamptz;
update deck_sources s set created_at = v.fetched_at from videos v where v.id = s.video_id;
alter table deck_sources alter column created_at set default now(), alter column created_at set not null;
