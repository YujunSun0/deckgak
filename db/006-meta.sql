-- 실제 전적에서 자주 나온 덱. 영상이 없어도 티어표에 나온다.
create table meta_decks (
  id bigint generated always as identity primary key,
  name text not null,
  carry text,
  play_style text,
  final_board jsonb,
  items jsonb not null default '[]',   -- 많이 쓰는 아이템
  center jsonb not null,               -- 덱의 특징. 다음 계산 때 같은 덱을 찾는 데 쓴다.
  late boolean not null default false, -- 후반까지 살아남은 판이 대부분인 덱
  active boolean not null default true,-- 마지막 계산에 나온 덱인지
  patch text not null,
  band text not null,
  games int not null,
  pick real not null,
  avg_place real not null,
  adjusted real not null,
  top4 real not null,
  win real not null,
  tier text,
  calculated_at timestamptz not null default now()
);
alter table meta_decks enable row level security;
alter table decks add column meta_id bigint references meta_decks on delete set null;
create index on decks (meta_id);
