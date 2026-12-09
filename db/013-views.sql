-- 조회수가 낮은 영상과 작은 채널은 분석하지 않는다. 매일 다시 받는다.
alter table videos add column views int;
alter table channels add column subs int;
