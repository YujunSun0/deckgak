import { Filter, one, type Query } from '@/components/filter';
import { db } from '@/lib/db';
import { pct, when } from '@/lib/decks';

export const dynamic = 'force-dynamic';
export const metadata = { title: '랭킹' };
const NAME: Record<string, string> = { CHALLENGER: '챌린저', GRANDMASTER: '그랜드마스터', MASTER: '마스터', DIAMOND: '다이아' };
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const q = await searchParams, tier = NAME[one(q.tier)] ? one(q.tier) : '', sql = db();
  const rows = await sql`select * from rankings where ${tier} in ('', tier) order by rank`;
  return (
    <>
      <h1>한국 서버 랭킹</h1>
      <div className="filters"><Filter path="/ranking" q={q} name="tier" label="티어" options={[['', '전체'], ...(Object.entries(NAME) as [string, string][])]} /></div>
      {rows.length ? (
        <>
          <p className="sub">{when(rows[0].updated_at)} 기준 · 상위 300명까지</p>
          <div className="scroll">
            <table>
              <thead><tr><th>순위</th><th className="l">소환사</th><th className="l">티어</th><th>점수</th><th>4등 이내</th><th>게임</th></tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.rank}>
                  <td>{r.rank}</td>
                  <td className="l">{r.name ? <>{r.name.split('#')[0]}<span className="sub"> #{r.name.split('#')[1]}</span></> : '이름 없음'}</td>
                  <td className="l">{NAME[r.tier]} {r.division ?? ''}</td><td>{r.lp.toLocaleString()}</td>
                  <td>{r.games ? `${r.wins} (${pct(r.wins / r.games)})` : '-'}</td><td>{r.games}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </>
      ) : <p className="notice">{tier ? `${NAME[tier]}는 아직 없어요.` : '아직 랭킹을 모으지 못했어요.'}</p>}
    </>
  );
}
