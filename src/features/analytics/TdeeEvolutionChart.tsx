import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { DailyEnginePoint } from '@/types/engine';
import { formatFullDate, formatNumericDate } from '@/utils/date';
import { CONFIDENCE_LABELS } from '@/utils/labels';
import { formatNumber, formatSigned } from '@/utils/units';
import { ChartCard } from './ChartCard';
import { CHART_MARGIN, COLORS, GRID, LINE_CURSOR, REFERENCE, TOOLTIP, tooltipFor, X_AXIS, Y_AXIS } from './chartParts';
import { niceAxis } from './series';

const originOf = (day: DailyEnginePoint) =>
  day.confidence === 'bootstrapping' ? 'Fórmula inicial' : `Confiança ${CONFIDENCE_LABELS[day.confidence].title.toLowerCase()}`;

export function TdeeEvolutionChart({ points }: { points: DailyEnginePoint[] }) {
  const rows = points.map((day, index) => {
    const learning = day.confidence === 'bootstrapping';
    return {
      ...day,
      formula: learning ? day.estimatedTdee : null,
      // O último dia da fórmula entra nas duas séries, para as linhas se encostarem.
      adaptive: !learning || (points[index + 1] && points[index + 1]?.confidence !== 'bootstrapping') ? day.estimatedTdee : null,
    };
  });
  const [first, last] = [points[0], points.at(-1)];
  const change = first && last ? last.estimatedTdee - first.estimatedTdee : 0;
  const hasFormula = rows.some((row) => row.formula !== null);
  const hasAdaptive = rows.some((row) => row.adaptive !== null);
  // Com um ou dois dias não há linha para desenhar: a estimativa cruza o gráfico inteiro.
  const tooShort = points.length < 3;

  return (
    <ChartCard
      title="Gasto diário"
      summary={`${formatNumber(last?.estimatedTdee ?? 0)} kcal hoje${change ? `, ${formatSigned(change)} no período` : ''}`}
      legend={[
        ...(hasFormula ? [{ mark: 'dashed', color: tooShort ? COLORS.neutral : COLORS.accent, label: 'Estimativa pela fórmula' } as const] : []),
        ...(hasAdaptive ? [{ mark: 'line', color: COLORS.accent, label: 'Calculado com seus dados' } as const] : []),
      ]}
      table={{
        columns: ['Data', 'kcal', 'Origem'],
        rows: points.toReversed().map((day) => [formatNumericDate(day.date), formatNumber(day.estimatedTdee), originOf(day)]),
      }}
    >
      <ResponsiveContainer>
        <AreaChart data={rows} margin={CHART_MARGIN} accessibilityLayer>
          <defs>
            <linearGradient id="tdee-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={COLORS.accent} stopOpacity={0.18} />
              <stop offset="100%" stopColor={COLORS.accent} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid {...GRID} />
          <XAxis {...X_AXIS} />
          <YAxis {...Y_AXIS} {...niceAxis(points.map((day) => day.estimatedTdee), 400)} />
          <Tooltip
            cursor={LINE_CURSOR}
            {...TOOLTIP}
            content={tooltipFor<DailyEnginePoint>((day) => ({
              title: formatFullDate(day.date),
              rows: [
                {
                  label: originOf(day),
                  value: `${formatNumber(day.estimatedTdee)} kcal`,
                  mark: day.confidence === 'bootstrapping' ? 'dashed' : 'line',
                  color: COLORS.accent,
                },
              ],
            }))}
          />
          {tooShort && last && <ReferenceLine y={last.estimatedTdee} {...REFERENCE} />}
          {(['formula', 'adaptive'] as const).map((key) => (
            <Area
              key={key}
              dataKey={key}
              type="monotone"
              stroke={tooShort ? 'none' : COLORS.accent}
              strokeWidth={2}
              strokeDasharray={key === 'formula' ? '6 4' : undefined}
              fill={key === 'formula' ? 'none' : 'url(#tdee-fill)'}
              dot={false}
              activeDot={{ r: 5, fill: COLORS.accent, stroke: 'var(--color-bg-surface)', strokeWidth: 2 }}
              isAnimationActive={false}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
