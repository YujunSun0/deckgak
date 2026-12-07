-- 2단계(수집)에 필요한 테이블. 통계와 RAG 테이블은 해당 단계에서 추가한다.
create table channels (
  id text primary key,                 -- 유튜브 채널 ID
  name text not null,
  status text not null default 'discovered' check (status in ('registered', 'discovered', 'blocked'))
);

create table videos (
  id text primary key,                 -- 유튜브 영상 ID. 같은 영상은 두 번 저장되지 않는다.
  channel_id text not null references channels,
  title text not null,
  published_at timestamptz not null,
  duration_sec int not null,
  patch text,
  score int,
  status text not null default 'queued' check (status in ('queued', 'processing', 'done', 'failed', 'skipped')),
  skip_reason text,
  error text,
  attempts int not null default 0,
  model text,
  extracted jsonb,                     -- 추출 원본. 병합 기준을 바꿔도 다시 분석하지 않도록 남긴다.
  fetched_at timestamptz not null default now()  -- 유튜브 데이터는 30일 안에 갱신하거나 삭제
);
create index on videos (status, score desc, published_at desc);
create index on videos (channel_id);

create table decks (
  id bigint generated always as identity primary key,
  name text not null,
  carry text,
  play_style text,
  final_board jsonb,                   -- 라이엇 전적에서 찾은 최종 배치
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on decks (status);

-- 영상 하나가 덱 하나를 설명한 내용. 영상끼리 의견이 달라도 둘 다 남는다.
create table deck_sources (
  id bigint generated always as identity primary key,
  deck_id bigint not null references decks on delete cascade,
  video_id text not null references videos on delete cascade,
  detail jsonb not null,               -- core_items, boards, augments, item_moves, steps
  confidence real,
  unique (deck_id, video_id)
);
create index on deck_sources (video_id);

-- 같은 출처에서 route_no가 같은 go 조건은 모두 만족해야 한다.
create table deck_conditions (
  id bigint generated always as identity primary key,
  source_id bigint not null references deck_sources on delete cascade,
  kind text not null check (kind in ('go', 'stop')),
  route_no int,
  type text,                           -- 아이템, 기물, 상징, 증강, 레벨/골드, 로비, 기타
  names text[] not null default '{}',
  text text not null,
  timestamp_sec int,
  check ((kind = 'go') = (route_no is not null))
);
create index on deck_conditions (source_id);
create index on deck_conditions using gin (names);

create table reviews (
  id bigint generated always as identity primary key,
  deck_id bigint not null references decks on delete cascade,
  before jsonb,
  after jsonb,
  decision text not null check (decision in ('approved', 'edited', 'rejected')),
  created_at timestamptz not null default now()
);
create index on reviews (deck_id);

create table runs (                    -- 매일 자동 실행 기록
  id bigint generated always as identity primary key,
  job text not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  ok boolean,
  summary jsonb,
  error text
);

-- 공개 API로는 아무것도 읽거나 쓸 수 없다. 서버만 DATABASE_URL로 접속한다.
alter table channels enable row level security;
alter table videos enable row level security;
alter table decks enable row level security;
alter table deck_sources enable row level security;
alter table deck_conditions enable row level security;
alter table reviews enable row level security;
alter table runs enable row level security;
