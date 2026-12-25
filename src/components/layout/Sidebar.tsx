import { Lock, Plus } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { cx } from '@/utils/cx';
import { Logo } from './Logo';
import { ANALYTICS, DIARY, SETTINGS, TODAY, WEIGHT } from './navItems';

export function Sidebar({ onQuickAction }: { onQuickAction: () => void }) {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border-subtle bg-bg-surface px-4 py-6 md:flex">
      <div className="flex items-center gap-2.5 px-2">
        <Logo />
        <span className="text-lg font-semibold tracking-tight">MacroPulse</span>
      </div>
      <Button icon={Plus} className="mt-7 w-full" onClick={onQuickAction}>
        Registro rápido
      </Button>
      <nav aria-label="Principal" className="mt-6 grid gap-1">
        {[TODAY, DIARY, WEIGHT, ANALYTICS, SETTINGS].map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end
            className={({ isActive }) =>
              cx(
                'flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors duration-150',
                isActive
                  ? 'bg-bg-elevated text-text-primary [&>svg]:text-accent-primary'
                  : 'text-text-secondary hover:bg-bg-elevated/60 hover:text-text-primary',
              )
            }
          >
            <Icon size={20} aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>
      <p className="mt-auto flex items-start gap-2 px-2 text-xs text-text-secondary">
        <Lock size={14} aria-hidden className="mt-px shrink-0" />
        Seus dados ficam só neste aparelho.
      </p>
    </aside>
  );
}
