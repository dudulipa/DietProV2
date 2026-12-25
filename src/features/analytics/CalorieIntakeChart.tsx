import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { DAY_STATUS_LABELS } from '@/utils/labels';
import { formatNumber } from '@/utils/units';
import { ChartCard } from './ChartCard';
import { BAR, BAR_CURSOR, CHART_MARGIN, COLORS, GRID, REFERENCE, TOOLTIP, tooltipFor, X_AXIS, Y_AXIS } from './chartParts';
import { barLabel, barTitle, type IntakeBar, isWeekly, niceAxis, type PeriodAverages } from './series';

interface CalorieIntakeChartProps {
  bars: IntakeBar[];
  averages: PeriodAverages | null;
  target: number;
}

export function CalorieIntakeChart({ bars, averages, target }: CalorieIntakeChartProps) {
  const weekly = isWeekly(bars);
  const appearance = ({ status, calories }: IntakeBar) => {
    if (status === 'incomplete') {
      return { fill: 'color-mix(in srgb, var(--color-text-muted) 25%, transparent)', stroke: 'var(--color-text-muted)', strokeDasharray: '3 2' };
    }
    return { fill: (calories ?? 0) > target ? COLORS.over : COLORS.accent };
  };
  const situation = ({ status, calories }: IntakeBar) => {
    if (calories === null) return 'Sem registro';
    if (status !== 'complete') return DAY_STATUS_LABELS[status === 'fasting' ? 'fasting' : 'incomplete'].title;
    return calories > target ? 'Acima da meta' : 'Dentro da meta';
  };

  return (
    <ChartCard
      title={weekly ? 'Calorias por semana' : 'Calorias por dia'}
      summary={
        averages
          ? `Média de ${formatNumber(averages.calories)} kcal em ${averages.days} ${averages.days === 1 ? 'dia completo' : 'dias completos'}`
          : 'A média aparece depois do primeiro dia completo'
      }
      empty={bars.every((bar) => bar.calories === null) && 'Nenhum alimento registrado neste período.'}
      legend={[
        { mark: 'bar', color: COLORS.accent, label: 'Dentro da meta' },
        { mark: 'bar', color: COLORS.over, label: 'Acima da meta' },
        ...(bars.some((bar) => bar.status === 'incomplete')
          ? [{ mark: 'outline', color: COLORS.neutral, label: 'Dia incompleto' } as const]
          : []),
        { mark: 'dashed', color: COLORS.neutral, label: `Meta atual, ${formatNumber(target)} kcal` },
      ]}
      table={{
        columns: [weekly ? 'Semana' : 'Data', 'kcal', 'Situação'],
        rows: bars
          .toReversed()
          .map((bar) => [barLabel(bar), bar.calories === null ? '' : formatNumber(bar.calories), situation(bar)]),
      }}
    >
      <ResponsiveContainer>
        <BarChart data={bars} margin={CHART_MARGIN} accessibilityLayer>
          <CartesianGrid {...GRID} />
          <XAxis {...X_AXIS} />
          <YAxis {...Y_AXIS} {...niceAxis([0, target, ...bars.map((bar) => bar.calories ?? 0)])} />
          <Tooltip
            cursor={BAR_CURSOR}
            filterNull={false}
            {...TOOLTIP}
            content={tooltipFor<IntakeBar>((bar) => ({
              title: barTitle(bar),
              rows:
                bar.calories === null
                  ? [{ label: situation(bar), value: '' }]
                  : [
                      { label: situation(bar), value: `${formatNumber(bar.calories)} kcal`, mark: 'bar', color: appearance(bar).fill },
                      { label: 'Meta atual', value: `${formatNumber(target)} kcal`, mark: 'dashed', color: COLORS.neutral },
                    ],
            }))}
          />
          <Bar dataKey="calories" {...BAR}>
            {bars.map((bar) => (
              <Cell key={bar.date} {...appearance(bar)} />
            ))}
          </Bar>
          <ReferenceLine y={target} isFront {...REFERENCE} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
