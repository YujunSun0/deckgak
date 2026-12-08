// 공동 선택에서 먼저 집을 재료
export function Carousel({ list }: { list: { name: string; count: number; icon?: string }[] }) {
  return (
    <div className="carousel">
      <b>초밥 우선순위</b>
      {list.map((x, i) => <span key={x.name} className="carousel-item" data-tip={`item:${x.name}`}>{i > 0 && <span aria-hidden="true">›</span>}<img src={x.icon} alt={x.name} width={32} height={32} className="icon" />{x.count > 1 && <small>×{x.count}</small>}</span>)}
    </div>
  );
}
