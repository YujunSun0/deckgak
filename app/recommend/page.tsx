import { notFound, redirect } from 'next/navigation';
import { one, type Query } from '@/components/filter';
import { recommendOn } from '@/lib/recommend';

// 덱 찾기는 홈으로 옮겼다. 예전 주소로 와도 이어진다.
export const dynamic = 'force-dynamic';
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  if (!recommendOn()) notFound();
  const q = one((await searchParams).q);
  redirect(q ? `/?q=${encodeURIComponent(q)}` : '/');
}
