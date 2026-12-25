import { CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { WeightUnit } from '@/types/domain';
import type { DailyEnginePoint } from '@/types/engine';
import { formatFullDate, formatNumericDate } from '@/utils/date';
import { formatWeight, formatWeightDelta, kgToUnit } from '@/utils/units';
import { ChartCard } from './ChartCard';
import { CHART_MARGIN, COLORS, GRID, LINE_CURSOR, TOOLTIP, tooltipFor, X_AXIS, Y_AXIS } from './chartParts';
import { niceAxis } from './series';

export function WeightTrendChart({ points, unit }: { points: DailyEnginePoint[]; unit: WeightUnit }) {
  const rows = points.map((day) => ({
    ...day,
    trend: kgToUnit(day.trendWeightKg, unit),
    scale: day.scaleWeightKg === null ? null : kgToUnit(day.scaleWeightKg, unit),
  }));
  const weighIns = points.filter((day) => day.scaleWeightKg !== null);
  const [first, last] = [points[0], points.at(-1)];
  const change = first && last ? last.trendWeightKg - first.trendWeightKg : 0;
  const scaleLabel = (day: DailyEnginePoint) => (day.scaleWeightKg === null ? 'Sem pesagem' : formatWeight(day.scaleWeightKg, unit));

  return (
    <ChartCard
      title="Peso"
      summary={points.length > 1 ? `Tendência: ${formatWeightDelta(change, unit)} no período` : 'A tendência começa na segunda pesagem'}
      empty={weighIns.length === 0 && 'Nenhuma pesagem neste período. Três por semana já desenham uma boa tendência.'}
      legend={[
        { mark: 'line', color: COLORS.accent, label: 'Tendência' },
        { mark: 'dot', color: COLORS.neutral, label: 'Balança' },
      ]}
      table={{
        columns: ['Data', 'Balança', 'Tendência'],
        rows: weighIns
          .toReversed()
          .map((day) => [formatNumericDate(day.date), scaleLabel(day), formatWeight(day.trendWeightKg, unit)]),
      }}
    >
      <ResponsiveContainer>
        <ComposedChart data={rows} margin={CHART_MARGIN} accessibilityLayer>
          <CartesianGrid {...GRID} />
          <XAxis {...X_AXIS} />
          <YAxis {...Y_AXIS} {...niceAxis(rows.flatMap((row) => [row.trend, row.scale ?? row.trend]), 3)} />
          <Tooltip
            cursor={LINE_CURSOR}
            filterNull={false}
            {...TOOLTIP}
            content={tooltipFor<DailyEnginePoint>((day) => ({
              title: formatFullDate(day.date),
              rows: [
                { label: 'Tendência', value: formatWeight(day.trendWeightKg, unit), mark: 'line', color: COLORS.accent },
                { label: 'Balança', value: scaleLabel(day), mark: 'dot', color: COLORS.neutral },
              ],
            }))}
          />
          <Line
            dataKey="scale"
            stroke="none"
            dot={{ r: points.length > 45 ? 2.5 : 4, fill: COLORS.neutral, fillOpacity: 0.5, stroke: 'none' }}
            activeDot={{ r: 5, fill: COLORS.neutral, stroke: 'var(--color-bg-surface)', strokeWidth: 2 }}
            isAnimationActive={false}
          />
          <Line
            dataKey="trend"
            type="monotone"
            stroke={COLORS.accent}
            strokeWidth={2}
            strokeLinecap="round"
            dot={points.length === 1 && { r: 4, fill: COLORS.accent }}
            activeDot={{ r: 5, fill: COLORS.accent, stroke: 'var(--color-bg-surface)', strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
