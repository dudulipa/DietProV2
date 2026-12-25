import { Plus } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { cx } from '@/utils/cx';
import { ANALYTICS, DIARY, type NavItem, TODAY, WEIGHT } from './navItems';

const Tab = ({ to, label, icon: Icon }: NavItem) => (
  <NavLink
    to={to}
    end
    className={({ isActive }) =>
      cx(
        'flex min-h-14 min-w-11 flex-col items-center justify-center gap-1 text-xs font-medium transition-colors duration-150',
        isActive ? 'text-text-primary [&>svg]:text-accent-primary' : 'text-text-secondary',
      )
    }
  >
    <Icon size={22} aria-hidden />
    {label}
  </NavLink>
);

export function BottomNav({ onQuickAction }: { onQuickAction: () => void }) {
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border-subtle bg-bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 items-center">
        <Tab {...TODAY} />
        <Tab {...DIARY} />
        <button
          type="button"
          aria-label="Registro rápido"
          onClick={onQuickAction}
          className="mx-auto grid size-12 place-items-center rounded-2xl bg-accent-primary text-bg-base transition-transform duration-150 active:scale-95"
        >
          <Plus size={26} strokeWidth={2.5} aria-hidden />
        </button>
        <Tab {...WEIGHT} />
        <Tab {...ANALYTICS} />
      </div>
    </nav>
  );
}
