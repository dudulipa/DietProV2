import type { LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cx } from '@/utils/cx';

const VARIANTS = {
  primary: 'bg-accent-primary text-bg-base hover:bg-accent-primary-hover font-semibold',
  secondary: 'bg-bg-elevated text-text-primary border border-border-subtle hover:border-border-strong font-medium',
  ghost: 'text-text-secondary hover:text-text-primary hover:bg-bg-elevated font-medium',
  danger: 'bg-status-danger/12 text-status-danger border border-status-danger/40 hover:bg-status-danger/20 font-semibold',
};

const SIZES = {
  md: 'min-h-11 px-4 text-sm',
  lg: 'min-h-12 px-5 text-base',
};

interface ButtonProps extends ComponentProps<'button'> {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
  icon?: LucideIcon;
}

export function Button({ variant = 'primary', size = 'md', icon: Icon, className, children, ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={cx(
        'inline-flex min-w-11 shrink-0 items-center justify-center gap-2 rounded-xl transition-colors duration-150 select-none',
        'disabled:cursor-not-allowed disabled:opacity-45',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    >
      {Icon && <Icon size={18} aria-hidden className="shrink-0" />}
      {children}
    </button>
  );
}

interface IconButtonProps extends ComponentProps<'button'> {
  icon: LucideIcon;
  /** Obrigatório: é o nome do botão para leitores de tela. */
  label: string;
}

export function IconButton({ icon: Icon, label, className, ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'inline-grid size-11 shrink-0 place-items-center rounded-xl text-text-secondary transition-colors duration-150',
        'hover:bg-bg-elevated hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40',
        className,
      )}
      {...props}
    >
      <Icon size={20} aria-hidden />
    </button>
  );
}
