import { cx } from '@/utils/cx';

interface SparklineProps {
  label: string;
  values: number[];
  /** Faixa mínima do eixo, para que oscilações pequenas não pareçam saltos. */
  minRange: number;
  dashed?: boolean;
  className?: string;
}

const WIDTH = 320;
const HEIGHT = 72;
const PAD_Y = 12;
const PAD_RIGHT = 14;

/** Linha que sangra até a borda esquerda do card e termina no valor de hoje. */
export function Sparkline({ label, values, minRange, dashed, className }: SparklineProps) {
  const series = values.length > 1 ? values : [values[0] ?? 0, values[0] ?? 0];
  const middle = (Math.max(...series) + Math.min(...series)) / 2;
  const range = Math.max(minRange, Math.max(...series) - Math.min(...series));
  const points = series.map((value, index) => ({
    x: (index / (series.length - 1)) * (WIDTH - PAD_RIGHT),
    y: HEIGHT / 2 - ((value - middle) / range) * (HEIGHT - PAD_Y * 2),
  }));
  const line = points.map(({ x, y }, index) => `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const end = points.at(-1) ?? { x: 0, y: 0 };

  return (
    <div role="img" aria-label={label} className={cx('relative min-h-18', className)}>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
        <path
          d={line}
          fill="none"
          className="stroke-accent-primary"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
          strokeDasharray={dashed ? '5 5' : undefined}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {/* Fora do SVG esticado, para o ponto continuar redondo. */}
      <span
        aria-hidden
        className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent-primary ring-4 ring-accent-primary/25"
        style={{ left: `${(end.x / WIDTH) * 100}%`, top: `${(end.y / HEIGHT) * 100}%` }}
      />
    </div>
  );
}
