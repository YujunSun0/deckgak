-- 덱의 등수 분포(1~8등 판 수)와 픽률 흐름, 랭킹의 연승/새로 진입 표시
alter table meta_decks add column places jsonb, add column trend jsonb;
alter table rankings add column hot boolean not null default false, add column fresh boolean not null default false;
