import type { ReactNode } from 'react';
import { cx } from '@/utils/cx';

const DOTS = {
  neutral: 'bg-text-muted',
  accent: 'bg-accent-primary',
  positive: 'bg-status-positive',
  warning: 'bg-status-warning',
  over: 'bg-status-neutral-over',
};

/** O tom aparece no ponto; o texto fica sempre legível. */
export function Badge({ tone = 'neutral', children }: { tone?: keyof typeof DOTS; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-bg-elevated px-2.5 py-1 text-xs font-medium whitespace-nowrap text-text-primary">
      <span aria-hidden className={cx('size-1.5 shrink-0 rounded-full', DOTS[tone])} />
      {children}
    </span>
  );
}
