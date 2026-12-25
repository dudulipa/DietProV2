import { Plus, Scale } from 'lucide-react';
import { useAppData } from '@/components/layout/appData';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatFullDate, formatMediumDate, formatRelativeDate, yearOf } from '@/utils/date';
import { formatNumber, formatWeight, formatWeightDelta } from '@/utils/units';
import { WeightTrendSummary } from './WeightTrendSummary';

export function WeightPage() {
  const { profile, adaptive, today, weightLogs, openWeightLog } = useAppData();
  const unit = profile.weightUnit;
  const trendByDate = new Map(adaptive.timeline.map((day) => [day.date, day.trendWeightKg]));

  return (
    <>
      <PageHeader
        title="Peso"
        action={
          <Button icon={Plus} onClick={() => openWeightLog(today)}>
            Registrar
          </Button>
        }
      />
      <div className="grid items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <Card title="Agora">
          <WeightTrendSummary profile={profile} adaptive={adaptive} />
          <p className="mt-5 border-t border-border-subtle pt-4 text-sm text-pretty text-text-secondary">
            A balança oscila com água, sal e sono. A tendência suaviza esse ruído e é ela que ajusta o seu gasto.
          </p>
        </Card>

        {weightLogs.length === 0 ? (
          <Card>
            <EmptyState icon={Scale} title="Nenhuma pesagem ainda" description="Três pesagens por semana já bastam para uma boa tendência.">
              <Button onClick={() => openWeightLog(today)}>Registrar peso</Button>
            </EmptyState>
          </Card>
        ) : (
          <section aria-label="Pesagens" className="overflow-hidden rounded-2xl border border-border-subtle bg-bg-surface">
            <table className="w-full text-right text-sm sm:text-base">
              <thead className="text-xs font-medium text-text-secondary">
                <tr>
                  <th className="py-3 pl-4 text-left font-medium sm:pl-5">Data</th>
                  <th className="font-medium">Balança</th>
                  <th className="font-medium">Tendência</th>
                  <th className="pr-4 font-medium sm:pr-5">Diferença</th>
                </tr>
              </thead>
              <tbody>
                {weightLogs.toReversed().map((log) => {
                  const trend = trendByDate.get(log.date) ?? log.weightKg;
                  const extras = [
                    log.waistCm && `cintura ${formatNumber(log.waistCm, 1)} cm`,
                    log.bodyFatPercent && `gordura ${formatNumber(log.bodyFatPercent, 1)}%`,
                  ].filter(Boolean);
                  return (
                    <tr key={log.date} className="relative border-t border-border-subtle transition-colors duration-150 hover:bg-bg-elevated">
                      <th className="h-14 pl-4 text-left font-normal sm:pl-5">
                        {/* O botão cobre a linha inteira, mantendo a semântica de tabela. */}
                        <button
                          type="button"
                          aria-label={`Editar pesagem de ${formatFullDate(log.date)}`}
                          onClick={() => openWeightLog(log.date)}
                          className="text-left before:absolute before:inset-0 focus-visible:outline-none focus-visible:before:rounded-lg focus-visible:before:outline-2 focus-visible:before:-outline-offset-2 focus-visible:before:outline-accent-primary"
                        >
                          {yearOf(log.date) === yearOf(today) ? formatRelativeDate(log.date, today) : formatMediumDate(log.date)}
                          {extras.length > 0 && <span className="block text-xs text-text-secondary">{extras.join(', ')}</span>}
                        </button>
                      </th>
                      <td className="font-semibold">{formatWeight(log.weightKg, unit)}</td>
                      <td className="text-text-secondary">{formatWeight(trend, unit)}</td>
                      <td className="pr-4 text-text-secondary sm:pr-5">{formatWeightDelta(log.weightKg - trend, unit)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        )}
      </div>
    </>
  );
}
