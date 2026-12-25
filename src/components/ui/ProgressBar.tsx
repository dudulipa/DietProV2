import { cx } from '@/utils/cx';

interface ProgressBarProps {
  label: string;
  value: number;
  max: number;
  /** Classe de cor do preenchimento, ex.: "bg-macro-protein". */
  color: string;
  className?: string;
}

/** Acima da meta, a barra passa a representar o consumo total e um corte mostra onde a meta estava. */
export function ProgressBar({ label, value, max, color, className }: ProgressBarProps) {
  const isOver = max > 0 && value > max;
  const fill = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={Math.round(max)}
      className={cx('relative h-1.5 overflow-hidden rounded-full bg-border-subtle', className)}
    >
      <div
        className={cx('h-full rounded-full transition-all duration-300 ease-out', color)}
        style={{ width: `${fill}%` }}
      />
      {isOver && (
        <div
          className="absolute inset-y-0 right-0 border-l-2 border-bg-surface bg-status-neutral-over transition-all duration-300 ease-out"
          style={{ left: `${(max / value) * 100}%` }}
        />
      )}
    </div>
  );
}
