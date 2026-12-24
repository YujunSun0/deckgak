import { Odds } from '@/components/odds';
import { info } from '@/lib/info';
import { pageMeta, season } from '@/lib/seo';
import { Crumbs } from '@/components/crumbs';


export const metadata = pageMeta('/tools/odds', `롤토체스 리롤 확률 계산기 (시즌${season()})`, '레벨별 상점 확률로 원하는 챔피언을 찾을 확률과 필요한 골드를 계산해요.');
// 시즌 19 상점 확률. 2026-12-08에 롤체지지와 MetaTFT의 값이 같은 것을 확인했다(11레벨은 MetaTFT에만 있음).
const ODDS: [number, number[]][] = [[2, [100, 0, 0, 0, 0]], [3, [75, 25, 0, 0, 0]], [4, [55, 30, 15, 0, 0]], [5, [45, 33, 20, 2, 0]], [6, [30, 40, 25, 5, 0]], [7, [16, 30, 43, 10, 1]], [8, [15, 20, 32, 30, 3]], [9, [10, 17, 25, 33, 15]], [10, [5, 10, 20, 40, 25]], [11, [1, 2, 12, 50, 35]]];
const POOL = [30, 25, 18, 10, 9];
export default function Page() {
  return (
    <>
      <h1>리롤 확률 <small>롤토체스 시즌{season()}</small></h1>
      <Crumbs list={[['리롤 확률', '/tools/odds']]} />
      <p className="sub">상점 한 칸에 그 코스트의 챔피언이 나올 확률이에요. 레벨마다 가장 높은 칸을 진하게 표시했어요.</p>
      <div className="scroll">
        <table className="odds">
          <thead><tr><th className="c">레벨</th>{POOL.map((n, i) => <th key={n} className="c"><span className={`odds-cost dot${i + 1}`}>{i + 1}코</span><br /><small>{n}장씩</small></th>)}</tr></thead>
          <tbody>{ODDS.map(([lv, row]) => <tr key={lv}><td className="c"><b>{lv}</b></td>{row.map((v, i) => <td key={i} className={`c dot${i + 1}${v === Math.max(...row) ? ' top' : ''}`} style={{ '--v': `${Math.min(70, v)}%` } as React.CSSProperties}>{v ? `${v}%` : '-'}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <Odds odds={ODDS} pool={POOL} kinds={POOL.map((_, i) => info.champions.filter((c) => c.cost === i + 1).length)} />
    </>
  );
}
