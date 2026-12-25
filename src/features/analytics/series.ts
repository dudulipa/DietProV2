import type { DateKey } from '@/types/domain';
import type { DailyEnginePoint } from '@/types/engine';
import { formatDayMonth, formatFullDate, formatNumericDate, formatShortDate } from '@/utils/date';
import { roundTo } from '@/utils/units';

export type Period = '7d' | '30d' | '90d' | 'all';

const PERIOD_DAYS: Record<Period, number> = { '7d': 7, '30d': 30, '90d': 90, all: Infinity };

export const inPeriod = (timeline: DailyEnginePoint[], period: Period): DailyEnginePoint[] => timeline.slice(-PERIOD_DAYS[period]);

/** Acima disso, barras diárias ficariam mais finas que um pixel no celular. */
const MAX_DAILY_BARS = 92;

/** Uma barra: um dia, ou a média dos dias completos de uma semana em períodos longos. */
export interface IntakeBar {
  date: DateKey;
  endDate: DateKey;
  calories: number | null;
  balance: number | null;
  status: DailyEnginePoint['dayStatus'];
}

export const isWeekly = (bars: IntakeBar[]): boolean => bars.some((bar) => bar.date !== bar.endDate);

export const barTitle = ({ date, endDate }: IntakeBar): string =>
  date === endDate ? formatFullDate(date) : `${formatShortDate(date)} a ${formatShortDate(endDate)}`;

/** Versão compacta para tabelas. */
export const barLabel = ({ date, endDate }: IntakeBar): string =>
  date === endDate ? formatNumericDate(date) : `${formatDayMonth(date)} a ${formatNumericDate(endDate)}`;

const average = (values: number[]): number | null =>
  values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null;

export function intakeBars(points: DailyEnginePoint[]): IntakeBar[] {
  if (points.length <= MAX_DAILY_BARS) {
    return points.map((day) => ({
      date: day.date,
      endDate: day.date,
      calories: day.dayStatus === 'unlogged' ? null : day.caloriesConsumed,
      balance: day.energyBalanceKcal,
      status: day.dayStatus,
    }));
  }
  const bars: IntakeBar[] = [];
  // De trás para a frente, para a última barra ser sempre uma semana inteira.
  for (let end = points.length; end > 0; end -= 7) {
    const week = points.slice(Math.max(0, end - 7), end);
    const [first, last] = [week[0], week.at(-1)];
    if (!first || !last) continue;
    const included = week.filter((day) => day.includedInTdeeCalc);
    bars.unshift({
      date: first.date,
      endDate: last.date,
      calories: average(included.map((day) => day.caloriesConsumed)),
      balance: average(included.flatMap((day) => day.energyBalanceKcal ?? [])),
      status: included.length ? 'complete' : 'unlogged',
    });
  }
  return bars;
}

export interface PeriodAverages {
  days: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  balance: number;
}

/** Médias dos dias que entram no cálculo do gasto; hoje e dias incompletos ficam de fora. */
export function periodAverages(points: DailyEnginePoint[]): PeriodAverages | null {
  const included = points.filter((day) => day.includedInTdeeCalc);
  if (included.length === 0) return null;
  const mean = (pick: (day: DailyEnginePoint) => number) =>
    roundTo(included.reduce((sum, day) => sum + pick(day), 0) / included.length, 0);
  return {
    days: included.length,
    calories: mean((day) => day.caloriesConsumed),
    protein: mean((day) => day.proteinConsumed),
    carbs: mean((day) => day.carbsConsumed),
    fat: mean((day) => day.fatConsumed),
    balance: mean((day) => day.energyBalanceKcal ?? 0),
  };
}

/**
 * Domínio e marcas do eixo Y em passos redondos e iguais (1, 2 ou 5 × 10ⁿ).
 * `minRange` impede que uma oscilação pequena pareça um salto.
 */
export function niceAxis(values: number[], minRange = 0): { domain: [number, number]; ticks: number[] } {
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const pad = Math.max(0, (minRange - (high - low)) / 2);
  const rough = Math.max(high - low + 2 * pad, 1) / 5;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = magnitude * ([1, 2, 5].find((factor) => factor * magnitude >= rough) ?? 10);
  const first = Math.floor((low - pad) / step);
  const last = Math.ceil((high + pad) / step);
  const ticks = Array.from({ length: last - first + 1 }, (_, index) => roundTo((first + index) * step, 2));
  return { domain: [ticks[0] ?? 0, ticks.at(-1) ?? 0], ticks };
}
