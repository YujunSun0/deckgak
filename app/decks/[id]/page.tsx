import { notFound } from 'next/navigation';
import { DeckDetail } from '@/components/deck-detail';
import { findDeck } from '@/lib/decks';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props) {
  return { title: (await findDeck((await params).id))?.name ?? '없는 덱' };
}
export default async function Page({ params }: Props) {
  const d = await findDeck((await params).id);
  if (!d) notFound();
  return <DeckDetail deck={d} />;
}
