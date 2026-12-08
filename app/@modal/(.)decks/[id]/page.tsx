import { DeckDetail } from '@/components/deck-detail';
import { findDeck } from '@/lib/decks';

export const dynamic = 'force-dynamic';
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const d = await findDeck((await params).id);
  return d ? <DeckDetail deck={d} /> : <p className="notice">없는 덱이에요. 전적을 다시 계산하면서 빠졌을 수 있어요.</p>;
}
