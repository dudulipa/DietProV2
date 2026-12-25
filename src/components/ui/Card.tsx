import type { ReactNode } from 'react';
import { cx } from '@/utils/cx';

interface CardProps {
  title?: string;
  /** Elemento alinhado à direita do título. */
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function Card({ title, action, className, children }: CardProps) {
  return (
    <section className={cx('rounded-2xl border border-border-subtle bg-bg-surface p-4 sm:p-5', className)}>
      {(title || action) && (
        <header className="mb-4 flex min-h-7 items-center justify-between gap-3">
          {title && (
            <h2 className="text-sm font-semibold tracking-wider text-text-secondary uppercase">{title}</h2>
          )}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}
