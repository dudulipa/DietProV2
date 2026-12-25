import { type ReactNode, useId } from 'react';
import { cx } from '@/utils/cx';

interface SegmentedControlProps<T extends string> {
  label: string;
  /** `null` enquanto nada foi escolhido. */
  value: T | null;
  options: { value: T; label: ReactNode }[];
  onChange: (value: T) => void;
  /** Deixa as opções rolarem na horizontal em vez de dividir a largura. */
  scroll?: boolean;
  className?: string;
}

/** Rádios nativos: setas do teclado e leitores de tela funcionam sem código extra. */
export function SegmentedControl<T extends string>({ label, value, options, onChange, scroll, className }: SegmentedControlProps<T>) {
  const name = useId();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cx(
        'flex rounded-xl border border-border-subtle bg-bg-base p-1',
        scroll && 'scrollbar-none overflow-x-auto',
        className,
      )}
    >
      {options.map((option) => (
        <label
          key={option.value}
          className={cx(
            'relative grid min-h-10 flex-1 cursor-pointer place-items-center rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors duration-150',
            'has-focus-visible:outline-2 has-focus-visible:outline-accent-primary',
            option.value === value ? 'bg-bg-elevated text-text-primary' : 'text-text-secondary hover:text-text-primary',
          )}
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
          {option.label}
        </label>
      ))}
    </div>
  );
}
