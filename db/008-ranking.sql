-- 랭킹 프로필 그림 번호, 지난번 순위. puuid는 같은 사람인지 확인할 때만 쓴다.
alter table rankings add column puuid text, add column icon int, add column prev int;
