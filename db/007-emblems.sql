-- 덱에서 자주 쓰는 상징과 쓴 비율
alter table meta_decks add column emblems jsonb not null default '[]';
