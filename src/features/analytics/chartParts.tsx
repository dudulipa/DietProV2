import type { TooltipProps } from 'recharts';
import { formatDayMonth } from '@/utils/date';
import { formatNumber } from '@/utils/units';

export const COLORS = {
  accent: 'var(--color-accent-primary)',
  over: 'var(--color-status-neutral-over)',
  neutral: 'var(--color-text-secondary)',
  grid: 'var(--color-border-subtle)',
  axis: 'var(--color-border-strong)',
};

const TICK = { fill: COLORS.neutral, fontSize: 12 };

export const CHART_MARGIN = { top: 8, right: 8, bottom: 0, left: 0 };

export const X_AXIS = {
  dataKey: 'date',
  tickFormatter: formatDayMonth,
  tick: TICK,
  tickLine: false,
  tickMargin: 8,
  axisLine: { stroke: COLORS.grid },
  interval: 'equidistantPreserveStart',
  minTickGap: 24,
} as const;

export const Y_AXIS = {
  tick: TICK,
  tickLine: false,
  axisLine: false,
  width: 50,
  tickFormatter: (value: number) => formatNumber(value, 1),
} as const;

export const GRID = { vertical: false, stroke: COLORS.grid } as const;
/** Linha de referência (meta, estimativa): tracejada e em cor de texto, nunca em cor de série. */
export const REFERENCE = { stroke: COLORS.neutral, strokeWidth: 1.5, strokeDasharray: '6 4' } as const;
export const LINE_CURSOR = { stroke: COLORS.axis } as const;
export const BAR_CURSOR = { fill: 'var(--color-bg-elevated)' } as const;
export const BAR = { maxBarSize: 24, radius: [4, 4, 0, 0] as [number, number, number, number], isAnimationActive: false };

/** Flutua acima do gráfico: no celular, sobre as barras, taparia justamente o que se está lendo. */
export const TOOLTIP = { isAnimationActive: false, position: { y: -80 }, allowEscapeViewBox: { x: false, y: true } } as const;

export type LegendMark = 'line' | 'dashed' | 'dot' | 'bar' | 'outline';

export function LegendKey({ mark, color }: { mark: LegendMark; color: string }) {
  if (mark === 'line' || mark === 'dashed') {
    return <span aria-hidden className="w-4 border-t-2" style={{ borderColor: color, borderStyle: mark === 'line' ? 'solid' : 'dashed' }} />;
  }
  if (mark === 'outline') return <span aria-hidden className="size-2.5 rounded-xs border border-dashed" style={{ borderColor: color }} />;
  return <span aria-hidden className={mark === 'dot' ? 'size-2 rounded-full' : 'size-2.5 rounded-xs'} style={{ background: color }} />;
}

export interface TooltipContent {
  title: string;
  rows: { label: string; value: string; mark?: LegendMark; color?: string }[];
}

/** Conteúdo do tooltip a partir da linha de dados inteira, para listar tudo daquele dia. */
export const tooltipFor =
  <T,>(describe: (row: T) => TooltipContent) =>
  ({ active, payload }: TooltipProps<number, string>) => {
    const row = payload?.[0]?.payload as T | undefined;
    if (!active || !row) return null;
    const { title, rows } = describe(row);
    return (
      <div className="rounded-xl border border-border-strong bg-bg-elevated px-3 py-2.5 text-xs">
        <p className="text-text-secondary first-letter:uppercase">{title}</p>
        <ul className="mt-1.5 grid gap-1">
          {rows.map(({ label, value, mark, color }) => (
            <li key={label} className="flex items-center gap-1.5">
              {mark && color && <LegendKey mark={mark} color={color} />}
              <span className="text-text-secondary">{label}</span>
              <span className="ml-auto pl-3 text-sm font-semibold text-text-primary">{value}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  };
