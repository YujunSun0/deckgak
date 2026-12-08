-- 검수 기록: 어느 영상의 내용을 검수했는지 남기고, 되돌리기도 기록한다.
alter table reviews add column source_id bigint references deck_sources on delete set null;
alter table reviews drop constraint reviews_decision_check;
alter table reviews add constraint reviews_decision_check check (decision in ('approved', 'edited', 'rejected', 'reopened'));
create index on reviews (source_id);
