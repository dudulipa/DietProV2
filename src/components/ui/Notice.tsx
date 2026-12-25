import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

interface NoticeProps {
  icon: LucideIcon;
  title: string;
  description: string;
  /** Botões. */
  children: ReactNode;
}

/** Convite para agir, no topo de uma página. */
export const Notice = ({ icon: Icon, title, description, children }: NoticeProps) => (
  <section className="flex flex-col gap-4 rounded-2xl border border-accent-primary/40 bg-accent-primary/8 p-4 sm:p-5 lg:flex-row lg:items-center">
    <div className="flex flex-1 gap-3.5">
      <Icon size={22} aria-hidden className="mt-0.5 shrink-0 text-accent-primary" />
      <div>
        <h2 className="font-semibold">{title}</h2>
        <p className="mt-0.5 text-sm text-pretty text-text-secondary">{description}</p>
      </div>
    </div>
    <div className="flex gap-2 max-sm:*:flex-1">{children}</div>
  </section>
);
