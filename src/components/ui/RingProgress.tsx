import type { ReactNode } from 'react';

interface RingProgressProps {
  label: string;
  value: number;
  max: number;
  size?: number;
  strokeWidth?: number;
  children?: ReactNode;
}

/** Anel de calorias. O excedente volta a preencher o anel em índigo, sem cor de alarme. */
export function RingProgress({ label, value, max, size = 176, strokeWidth = 12, children }: RingProgressProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = max > 0 ? value / max : 0;
  const over = Math.min(1, Math.max(0, ratio - 1));

  const arc = (fraction: number, color: string) => (
    <circle
      cx={size / 2}
      cy={size / 2}
      r={radius}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeDasharray={circumference}
      strokeDashoffset={circumference * (1 - fraction)}
      // Fração zero com ponta redonda ainda desenharia um ponto.
      opacity={fraction > 0 ? 1 : 0}
      className="transition-all duration-300 ease-out"
    />
  );

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={Math.round(max)}
      className="relative shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--color-border-subtle)" strokeWidth={strokeWidth} />
        {arc(Math.min(1, ratio), 'var(--color-accent-primary)')}
        {arc(over, 'var(--color-status-neutral-over)')}
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">{children}</div>
    </div>
  );
}
