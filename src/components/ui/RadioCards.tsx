import { type ReactNode, useId } from 'react';
import { cx } from '@/utils/cx';

interface RadioCardsProps<T extends string> {
  label: string;
  value: T;
  options: { value: T; title: string; description: string; extra?: ReactNode }[];
  onChange: (value: T) => void;
  className?: string;
}

export function RadioCards<T extends string>({ label, value, options, onChange, className }: RadioCardsProps<T>) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className={cx('grid gap-2', className)}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <label
            key={option.value}
            className={cx(
              'relative flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 transition-colors duration-150',
              'has-focus-visible:outline-2 has-focus-visible:outline-accent-primary',
              selected ? 'border-accent-primary bg-accent-primary/8' : 'border-border-subtle bg-bg-elevated hover:border-border-strong',
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={selected}
              onChange={() => onChange(option.value)}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
            <span
              aria-hidden
              className={cx(
                'mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2 transition-colors duration-150',
                selected ? 'border-accent-primary' : 'border-border-strong',
              )}
            >
              <span className={cx('size-2.5 rounded-full bg-accent-primary transition-transform duration-150', !selected && 'scale-0')} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold sm:text-base">{option.title}</span>
              <span className="mt-0.5 block text-sm text-text-secondary">{option.description}</span>
              {option.extra}
            </span>
          </label>
        );
      })}
    </div>
  );
}
