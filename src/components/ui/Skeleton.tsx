import { cx } from '@/utils/cx';

export const Skeleton = ({ className }: { className?: string }) => (
  <div aria-hidden className={cx('animate-pulse rounded-2xl bg-bg-surface', className)} />
);

export const PageSkeleton = () => (
  <div role="status" aria-label="Carregando" className="grid gap-4 md:grid-cols-2">
    <Skeleton className="h-10 w-40 md:col-span-2" />
    <Skeleton className="h-56" />
    <Skeleton className="h-56" />
    <Skeleton className="h-36" />
    <Skeleton className="h-36" />
  </div>
);
