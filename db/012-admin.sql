-- 관리자 로그인 실패 기록. 비밀번호를 마구 넣어보는 것을 막는다. 주소는 알아볼 수 없게 바꿔 저장한다.
create table admin_fails (ip text not null, at timestamptz not null default now());
create index on admin_fails (at);
alter table admin_fails enable row level security;
