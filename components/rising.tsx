import { DeckCard } from '@/components/ui';
import { patchNow, risingDecks, type Deck } from '@/lib/decks';
import { patchList } from '@/src/patch.mjs';
import { RISE_DAYS, riseText } from '@/lib/rising';

// 지금 뜨는 덱: 티어(지난 전적)보다 빠르게, 이번 패치 공략 영상으로 메타를 보여 준다.
export function Rising({ decks }: { decks: Deck[] }) {
  const list = risingDecks(decks);
  if (!list.length) return null;
  return (
    <section>
      <div className="head"><h2>지금 뜨는 덱</h2></div>
      <p className="sub">패치 {patchNow()} 공략 영상 기준 · 최근 {RISE_DAYS}일 동안 여러 채널이 많이 다룬 순서 · 등수는 지난 전적이라 다를 수 있어요{list.some((x) => x.rise.old) ? ` · 새 패치 공략이 아직 적어 직전 패치(${patchList().at(-2)}) 영상도 함께 셌어요` : ''}</p>
      <div className="grid">{list.map(({ deck, rise }) => <DeckCard key={deck.id} deck={deck} note={riseText(rise)} />)}</div>
    </section>
  );
}
