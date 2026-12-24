import type { CSSProperties } from 'react';
import { Filter, one, type Query } from '@/components/filter';
import { db } from '@/lib/db';
import { pct, when } from '@/lib/decks';
import { profileIcon, rankIcon } from '@/lib/info';
import { pageMeta } from '@/lib/seo';
import { Crumbs } from '@/components/crumbs';


export const dynamic = 'force-dynamic';
export const metadata = pageMeta('/ranking', '롤토체스 랭킹 (챌린저, 그랜드마스터, 마스터)', '한국 서버 롤토체스 상위 랭커 순위와 티어별 랭킹을 보여드려요.');
const NAME: Record<string, string> = { CHALLENGER: '챌린저', GRANDMASTER: '그랜드마스터', MASTER: '마스터', DIAMOND: '다이아' };
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const q = await searchParams, tier = NAME[one(q.tier)] ? one(q.tier) : '', sql = db();
  const rows = await sql`select rank, prev, icon, tier, division, name, lp, wins, games, hot, updated_at from rankings where ${tier} in ('', tier) order by rank`;
  return (
    <>
      <h1>한국 서버 랭킹 <small>롤토체스</small></h1>
      <p className="sub">한국 서버 롤토체스 챌린저, 그랜드마스터, 마스터 순위예요.</p>
      <Crumbs list={[['랭킹', '/ranking']]} />
      <div className="filters"><Filter path="/ranking" q={q} name="tier" label="티어" options={[['', '전체'], ...(Object.entries(NAME) as [string, string][])]} /></div>
      {rows.length ? (
        <>
          <p className="sub">{when(rows[0].updated_at)} 기준 · 상위 300명까지</p>
          <div className="scroll">
            <table className="ranks">
              <thead><tr><th className="c">순위</th><th className="l">소환사</th><th className="l">티어</th><th className="c key-col">LP</th><th>TOP4 비율</th><th className="c hot-col">게임 수</th></tr></thead>
              <tbody>{rows.map((r) => {
                const [name, tag] = (r.name ?? '이름 없음').split('#'), move = r.prev ? r.prev - r.rank : 0;
                return (
                  <tr key={r.rank}>
                    <td className="c"><span className={`place-no p${r.rank}`}>{r.rank}</span>{move !== 0 && <small className={move > 0 ? 'up' : 'down'} aria-label={`${Math.abs(move)}계단 ${move > 0 ? '오름' : '내림'}`}>{move > 0 ? '▲' : '▼'}{Math.abs(move)}</small>}</td>
                    <td className="l"><span className="player"><span className="avatar" aria-hidden="true">{r.icon === null ? name[0] : <img src={profileIcon(r.icon)} alt="" loading="lazy" />}</span><span><b>{name}</b>{tag && <span className="sub"> #{tag}</span>}{r.hot && <span className="rank-badges"><span className="badge streak">연승 중</span></span>}</span></span></td>
                    <td className="l"><span className="rank-tier"><img src={rankIcon(r.tier)} alt="" /><span className={`rt-${r.tier}`}>{NAME[r.tier]} {r.division ?? ''}</span></span></td>
                    <td className="c key-col"><b>{r.lp.toLocaleString()}</b> LP</td>
                    <td>{r.games ? <span className="bar" style={{ '--v': r.wins / r.games } as CSSProperties}>{pct(r.wins / r.games)}</span> : '-'}</td>
                    <td className="c hot-col">{r.games}</td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        </>
      ) : <p className="notice">{tier ? `${NAME[tier]}는 아직 없어요.` : '아직 랭킹을 모으지 못했어요.'}</p>}
    </>
  );
}
