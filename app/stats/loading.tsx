import { TableSkeleton } from '@/components/skeleton';

export default function Loading() {
  return <TableSkeleton tabs={[5, 8, 2]} rows={12} />;
}
