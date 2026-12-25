import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { SETTINGS } from './navItems';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}

export function PageHeader({ title, subtitle, action }: PageHeaderProps) {
  return (
    <header className="mb-5 flex min-h-11 items-center justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-text-secondary first-letter:uppercase">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-1">
        {action}
        <NavLink
          to={SETTINGS.to}
          aria-label={SETTINGS.label}
          className="-mr-2 grid size-11 place-items-center rounded-xl text-text-secondary hover:text-text-primary aria-[current=page]:hidden md:hidden"
        >
          <SETTINGS.icon size={22} aria-hidden />
        </NavLink>
      </div>
    </header>
  );
}
