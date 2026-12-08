import type { Deck } from '@/lib/decks';

const p1 = (v: number) => `${(v * 100).toFixed(1)}%`;
type Bar = { key: string; label: string; value: number; text: string; tip: string; off?: boolean };
function Bars({ list, title }: { list: Bar[]; title: string }) {
  const max = Math.max(...list.map((b) => b.value), 0.0001);
  return (
    <ul className="flow-bars" aria-label={title}>{list.map((b) => (
      <li key={b.key} title={b.tip} className={b.off ? 'off' : ''}><small>{b.text}</small><span style={{ height: `${Math.max(2, (b.value / max) * 72)}px` }} /><em>{b.label}</em></li>
    ))}</ul>
  );
}

// 등수 분포와 픽률 흐름
export function DeckFlow({ deck: d }: { deck: Deck }) {
  const s = d.stat, places = s?.places, t = s?.trend;
  if (!places || !s?.games) return null;
  const n = places.reduce((a, b) => a + b, 0);
  return (
    <section className="tight">
      <h2>성적 흐름</h2>
      <div className="flow">
        <div className="card">
          <h3>등수 분포 {SPREAD[s.spread ?? ''] && <small>{SPREAD[s.spread!].text}</small>}</h3>
          <p className="sub">{SPREAD[s.spread ?? '']?.long ?? '몇 등을 얼마나 자주 하는지예요.'}</p>
          <Bars title="등수 분포" list={places.map((c, i) => ({ key: String(i), label: `${i + 1}등`, value: c / n, text: `${Math.round((c / n) * 100)}%`, tip: `${i + 1}등 ${c}판 (${p1(c / n)})`, off: i >= 4 }))} />
        </div>
        {t && t.days.length >= 2 && (
          <div className="card">
            <h3>날짜별 픽률 {t.dir && <small className={t.dir}>{TREND[t.dir]}</small>}</h3>
            <p className="sub">{t.from !== null ? `최근 이틀 ${p1(t.to)}, 그 전 ${p1(t.from)}` : '이 덱을 쓴 비율이에요.'}</p>
            <Bars title="날짜별 픽률" list={t.days.slice(-8).map((x) => ({ key: x.day, label: `${Number(x.day.slice(5, 7))}/${Number(x.day.slice(8))}`, value: x.pick, text: p1(x.pick), tip: `${x.day} ${x.games}판` }))} />
          </div>
        )}
      </div>
    </section>
  );
}
export const TREND = { up: '▲ 뜨는 중', down: '▼ 식는 중' };
export const SPREAD: Record<string, { text: string; long: string }> = {
  steady: { text: '기복 적음', long: '가운데 등수가 많아 크게 잃거나 크게 이기는 일이 적어요.' },
  swing: { text: '기복 큼', long: '잘되면 높은 등수, 안되면 낮은 등수가 자주 나와요.' },
};
