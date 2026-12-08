'use client';
import { useState } from 'react';
import { chance } from '@/src/odds.mjs';

// 골드를 쓰면 원하는 챔피언을 몇 장 찾을지
export function Odds({ odds, pool, kinds }: { odds: [number, number[]][]; pool: number[]; kinds: number[] }) {
  const [level, setLevel] = useState(8), [cost, setCost] = useState(4), [text, setText] = useState('30'), [taken, setTaken] = useState(0);
  const gold = Math.max(0, Math.min(200, Number(text) || 0)), p = odds.find(([l]) => l === level)![1][cost - 1] / 100;
  const dist = chance({ p, pool: pool[cost - 1], kinds: kinds[cost - 1], taken, gold }) as number[];
  return (
    <section className="card odds-calc">
      <h2>원하는 챔피언 찾을 확률</h2>
      <div className="odds-in">
        <label>레벨 <select value={level} onChange={(e) => setLevel(Number(e.target.value))}>{odds.map(([l]) => <option key={l}>{l}</option>)}</select></label>
        <label>챔피언 코스트 <select value={cost} onChange={(e) => { setCost(Number(e.target.value)); setTaken(0); }}>{pool.map((_, i) => <option key={i} value={i + 1}>{i + 1}코</option>)}</select></label>
        <label>쓸 골드 <input type="number" inputMode="numeric" min={0} max={200} step={2} value={text} onChange={(e) => setText(e.target.value)} /></label>
        <label>이미 나간 장수 <select value={taken} onChange={(e) => setTaken(Number(e.target.value))}>{Array.from({ length: pool[cost - 1] + 1 }, (_, n) => <option key={n}>{n}</option>)}</select></label>
      </div>
      <div className="odds-out">{[1, 2, 3].map((n) => <div key={n}><span className="sub">{n}장 이상</span><b>{Math.round(dist[n - 1] * 100)}%</b><span className="odds-bar"><span style={{ width: `${dist[n - 1] * 100}%` }} /></span></div>)}</div>
      <p className="sub">{Math.floor(gold / 2)}번 새로고침했을 때예요. 챔피언을 사는 값은 빼고, 다른 챔피언은 아무도 안 가져갔다고 보고 계산해요.</p>
    </section>
  );
}
