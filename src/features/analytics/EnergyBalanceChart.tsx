import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatNumber, formatSigned } from '@/utils/units';
import { ChartCard } from './ChartCard';
import { BAR, BAR_CURSOR, CHART_MARGIN, COLORS, GRID, TOOLTIP, tooltipFor, X_AXIS, Y_AXIS } from './chartParts';
import { barLabel, barTitle, type IntakeBar, isWeekly, niceAxis, type PeriodAverages } from './series';

const nameOf = (balance: number) => (balance === 0 ? 'Equilíbrio' : balance < 0 ? 'Déficit' : 'Superávit');

export function EnergyBalanceChart({ bars, averages }: { bars: IntakeBar[]; averages: PeriodAverages | null }) {
  return (
    <ChartCard
      title="Balanço energético"
      summary={
        averages
          ? averages.balance === 0
            ? 'Consumo igual ao gasto, em média'
            : `${nameOf(averages.balance)} médio de ${formatNumber(Math.abs(averages.balance))} kcal por dia`
          : 'Consumo menos gasto, dia a dia'
      }
      empty={bars.every((bar) => bar.balance === null) && 'O balanço aparece no dia seguinte a um dia completo de registros.'}
      legend={[
        { mark: 'bar', color: COLORS.accent, label: 'Déficit (abaixo do gasto)' },
        { mark: 'bar', color: COLORS.over, label: 'Superávit (acima do gasto)' },
      ]}
      table={{
        columns: [isWeekly(bars) ? 'Semana' : 'Data', 'kcal', 'Tipo'],
        rows: bars
          .toReversed()
          .map((bar) => [
            barLabel(bar),
            bar.balance === null ? '' : formatSigned(bar.balance),
            bar.balance === null ? 'Sem dados' : nameOf(bar.balance),
          ]),
      }}
    >
      <ResponsiveContainer>
        <BarChart data={bars} margin={CHART_MARGIN} accessibilityLayer>
          <CartesianGrid {...GRID} />
          <XAxis {...X_AXIS} />
          <YAxis {...Y_AXIS} {...niceAxis([0, ...bars.map((bar) => bar.balance ?? 0)])} tickFormatter={(value: number) => formatSigned(value)} />
          <Tooltip
            cursor={BAR_CURSOR}
            {...TOOLTIP}
            content={tooltipFor<IntakeBar>((bar) => ({
              title: barTitle(bar),
              rows:
                bar.balance === null
                  ? []
                  : [
                      {
                        label: nameOf(bar.balance),
                        value: `${formatSigned(bar.balance)} kcal`,
                        mark: 'bar',
                        color: bar.balance > 0 ? COLORS.over : COLORS.accent,
                      },
                    ],
            }))}
          />
          <Bar dataKey="balance" {...BAR}>
            {bars.map((bar) => (
              <Cell key={bar.date} fill={(bar.balance ?? 0) > 0 ? COLORS.over : COLORS.accent} />
            ))}
          </Bar>
          <ReferenceLine y={0} stroke={COLORS.axis} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
