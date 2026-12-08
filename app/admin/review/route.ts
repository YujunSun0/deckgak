import { move, page, signedIn } from '@/lib/admin';

export const dynamic = 'force-dynamic';
export const GET = async () => ((await signedIn()) ? page('review') : move('/admin'));
