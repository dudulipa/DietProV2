import { ChevronDown } from 'lucide-react';
import { type ComponentProps, type ReactNode, useId } from 'react';
import { cx } from '@/utils/cx';

const CONTROL =
  'w-full min-h-12 rounded-xl border bg-bg-elevated text-base text-text-primary transition-colors duration-150 ' +
  'focus:outline-none focus:border-accent-primary';

interface FieldProps {
  label: string;
  /** Esconde o rótulo visualmente, mantendo-o para leitores de tela. */
  hideLabel?: boolean;
  hint?: ReactNode;
  error?: string | null;
}

interface InputProps extends FieldProps, Omit<ComponentProps<'input'>, 'onChange'> {
  suffix?: string;
  onChange: (value: string) => void;
}

export function Input({ label, hideLabel, hint, error, suffix, className, onChange, ...props }: InputProps) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={className}>
      <label htmlFor={id} className={cx('mb-1.5 block text-sm font-medium text-text-secondary', hideLabel && 'sr-only')}>
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? `${id}-note` : undefined}
          className={cx(CONTROL, 'px-3.5', suffix && (suffix.length > 2 ? 'pr-14' : 'pr-9'), error ? 'border-status-warning' : 'border-border-subtle')}
          onChange={(event) => onChange(event.target.value)}
          {...props}
        />
        {suffix && (
          <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3.5 grid place-items-center text-sm text-text-secondary">
            {suffix}
          </span>
        )}
      </div>
      {note && (
        <p id={`${id}-note`} className={cx('mt-1.5 text-xs', error ? 'text-status-warning' : 'text-text-secondary')}>
          {note}
        </p>
      )}
    </div>
  );
}

interface SelectProps<T extends string> extends FieldProps {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  className?: string;
}

export function Select<T extends string>({ label, hideLabel, hint, value, options, onChange, className }: SelectProps<T>) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className={cx('mb-1.5 block text-sm font-medium text-text-secondary', hideLabel && 'sr-only')}>
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(event) => {
            const next = options.find((option) => option.value === event.target.value);
            if (next) onChange(next.value);
          }}
          className={cx(CONTROL, 'appearance-none border-border-subtle pr-10 pl-3.5')}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden size={18} className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-text-secondary" />
      </div>
      {hint && <p className="mt-1.5 text-xs text-text-secondary">{hint}</p>}
    </div>
  );
}
