// 불러오는 동안 실제 화면과 같은 자리에 회색 뼈대를 그린다. 내용이 들어와도 자리가 덜 흔들린다.
// 화면 읽기 프로그램에는 "불러오는 중" 한 번만 알리고, 뼈대 자체는 읽지 않는다.
type Size = { w?: number | string; h?: number | string; r?: number | string };
export function Bone({ w = '100%', h = 14, r }: Size) {
  return <span className="sk" style={{ width: w, height: h, borderRadius: r }} />;
}
function Wrap({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`sk-page ${className}`} role="status" aria-busy="true" aria-label="불러오는 중"><div aria-hidden="true">{children}</div></div>;
}
const Head = ({ w = '45%', sub = true }: { w?: string; sub?: boolean }) => (
  <div className="sk-head"><Bone w={w} h={30} r={8} />{sub && <Bone w="80%" h={14} />}</div>
);
// 탭 묶음: 실제 화면처럼 한 덩어리의 둥근 막대로 그린다.
const Chips = ({ n }: { n: number }) => <div className="sk-chips"><Bone w={Math.min(n * 54, 360)} h={42} r={12} /></div>;
const Units = ({ n = 8 }: { n?: number }) => <div className="sk-units">{Array.from({ length: n }, (_, i) => <Bone key={i} w="100%" h="auto" r={8} />)}</div>;

// 덱 카드: 조건 줄, 이름, 한 줄 요약, 기물 8개.
function DeckCard() {
  return (
    <div className="sk-card">
      <div className="sk-cond"><Bone w={40} h={14} /><Bone w={28} h={28} r="50%" /><Bone w={90} h={14} /><Bone w={28} h={28} r="50%" /><Bone w={90} h={14} /></div>
      <div className="sk-in">
        <div className="sk-line"><Bone w={28} h={28} r={7} /><Bone w="45%" h={20} /></div>
        <Bone w="85%" h={14} />
        <Units />
      </div>
    </div>
  );
}
export function DeckListSkeleton({ title = true }: { title?: boolean }) {
  return <Wrap>{title && <Head />}<div className="sk-gap"><Bone w="40%" h={24} /><Bone w="90%" h={14} /></div>{[0, 1, 2].map((i) => <DeckCard key={i} />)}</Wrap>;
}

// 배치판: 4줄 7칸 육각형, 짝수 줄은 반 칸 밀린다.
const Board = () => (
  <div className="sk-card sk-board">{[0, 1, 2, 3].map((r) => <div key={r} className="sk-hexes">{Array.from({ length: 7 }, (_, c) => <Bone key={c} w="100%" h="auto" />)}</div>)}</div>
);
// 조건 카드: 제목과 문장 세 줄.
const Cond = () => <div className="sk-card sk-in"><Bone w={110} h={22} />{['92%', '78%', '85%'].map((w) => <Bone key={w} w={w} h={14} />)}</div>;
// 덱 상세: 이름, 요약, 숫자 5개, 배치표, 조건 두 칸.
export function DeckDetailSkeleton() {
  return (
    <Wrap>
      <div className="sk-line"><Bone w={34} h={34} r={8} /><Bone w="55%" h={32} r={8} /></div>
      <Bone w="70%" h={14} />
      <Bone w="95%" h={18} />
      <div className="sk-numbers">{Array.from({ length: 5 }, (_, i) => <div key={i}><Bone w={52} h={12} /><Bone w={64} h={26} /></div>)}</div>
      <div className="sk-gap"><Bone w={90} h={24} /></div>
      <Board />
      <div className="sk-two"><Cond /><Cond /></div>
    </Wrap>
  );
}

// 표(통계, 랭킹): 제목, 탭, 줄 여러 개.
export function TableSkeleton({ tabs = [5], rows = 10 }: { tabs?: number[]; rows?: number }) {
  return (
    <Wrap>
      <Head w="35%" sub={false} />
      {tabs.map((n, i) => <Chips key={i} n={n} />)}
      <Bone w="75%" h={14} />
      <div className="sk-table">{Array.from({ length: rows }, (_, i) => (
        <div className="sk-row" key={i}><Bone w={32} h={32} r={8} /><Bone w="40%" h={16} /><Bone w={48} h={20} /><Bone w={56} h={16} /></div>
      ))}</div>
    </Wrap>
  );
}

// 3신기: 챔피언 줄마다 그림, 이름 두 줄, 아이템 3개.
export function ItemListSkeleton() {
  return (
    <Wrap>
      <Head w="40%" />
      <Chips n={7} />
      <div className="sk-gap"><Bone w={100} h={22} /></div>
      {Array.from({ length: 5 }, (_, i) => (
        <div className="sk-card sk-item" key={i}>
          <Bone w={44} h={44} r={8} />
          <div className="sk-grow"><Bone w="40%" h={16} /><Bone w="60%" h={13} /></div>
          <div className="sk-line">{[0, 1, 2].map((j) => <Bone key={j} w={32} h={32} r={6} />)}</div>
        </div>
      ))}
    </Wrap>
  );
}

// 그 밖의 페이지: 제목과 글 몇 줄, 카드 몇 개.
export function PageSkeleton() {
  return (
    <Wrap>
      <Head />
      {[0, 1, 2].map((i) => <div className="sk-card sk-in" key={i}><Bone w="35%" h={20} /><Bone w="95%" h={14} /><Bone w="80%" h={14} /></div>)}
    </Wrap>
  );
}

// 티어표 한 줄을 펼칠 때: 배치표와 조건 두 칸.
export function PanelSkeleton() {
  return (
    <div aria-hidden="true">
      <Board />
      <div className="sk-two"><Cond /><Cond /></div>
    </div>
  );
}
