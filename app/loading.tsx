import { DeckListSkeleton } from '@/components/skeleton';

// 홈과 다른 페이지의 기본 뼈대. 페이지마다 따로 둔 loading.tsx가 있으면 그것을 쓴다.
export default function Loading() {
  return <DeckListSkeleton />;
}
