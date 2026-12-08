-- 라이엇 전적. 플레이어 정보는 저장하지 않는다.
create table matches (
  id text primary key,
  patch text not null,
  band text not null check (band in ('MASTER+', 'DIAMOND')),  -- 이 게임을 찾은 유저의 구간
  played_at timestamptz not null,
  boards jsonb not null
);
create index on matches (patch, played_at desc);

create table rankings (
  rank int primary key,
  tier text not null,
  division text,
  name text,
  lp int not null,
  wins int not null,
  games int not null,
  updated_at timestamptz not null default now()
);

-- 챔피언, 아이템, 시너지 통계. kind='total'은 전체 배치 수다.
create table stats (
  patch text not null,
  band text not null check (band in ('MASTER+', 'DIAMOND+')),
  kind text not null check (kind in ('total', 'unit', 'item', 'trait')),
  name text not null,
  games int not null,
  avg_place real not null,
  top4 real not null,
  win real not null,
  extra jsonb,
  calculated_at timestamptz not null default now(),
  primary key (patch, band, kind, name)
);

create table deck_stats (
  deck_id bigint not null references decks on delete cascade,
  patch text not null,
  band text not null,
  games int not null,
  avg_place real,
  adjusted real,
  top4 real,
  win real,
  tier text,                           -- null이면 표본 부족
  calculated_at timestamptz not null default now(),
  primary key (deck_id, patch)
);
alter table matches enable row level security;
alter table rankings enable row level security;
alter table stats enable row level security;
alter table deck_stats enable row level security;
