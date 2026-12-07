-- 검수 단위는 "영상 하나가 설명한 덱 하나"다. 승인된 덱에 새 영상이 붙어도 그 내용은 검수를 거친다.
alter table deck_sources add column status text not null default 'pending' check (status in ('pending', 'approved', 'rejected'));
alter table deck_sources add column warnings text[] not null default '{}';

-- 같은 덱인지 애매한 쌍. 사용자가 정하면 다시 묻지 않는다.
create table merge_suggestions (
  deck_a bigint not null references decks on delete cascade,
  deck_b bigint not null references decks on delete cascade,
  reason text not null,
  status text not null default 'pending' check (status in ('pending', 'different')),
  primary key (deck_a, deck_b),
  check (deck_a < deck_b)
);
create index on merge_suggestions (deck_b);
alter table merge_suggestions enable row level security;
