import { findDeck } from '@/lib/decks';
import { panelOf } from '@/lib/panel';

export const dynamic = 'force-dynamic';
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const d = await findDeck((await params).id);
  return d ? Response.json(panelOf(d), { headers: { 'Cache-Control': 'private, max-age=300' } }) : new Response(null, { status: 404 });
}
