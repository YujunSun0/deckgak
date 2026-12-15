import { TableSkeleton } from '@/components/skeleton';

export default function Loading() {
  return <TableSkeleton tabs={[5]} rows={12} />;
}
