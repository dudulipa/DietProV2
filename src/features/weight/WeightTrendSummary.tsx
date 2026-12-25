import type { UserProfile } from '@/types/domain';
import type { AdaptiveEngineOutput } from '@/types/engine';
import { formatRelativeDate } from '@/utils/date';
import { formatWeight, formatWeightDelta } from '@/utils/units';

const Fact = ({ label, value, note }: { label: string; value: string; note?: string }) => (
  <div>
    <dt className="text-xs font-medium text-text-secondary">{label}</dt>
    <dd className="mt-0.5 font-semibold">
      {value}
      {note && <span className="block text-xs font-normal text-text-secondary">{note}</span>}
    </dd>
  </div>
);

/** Tendência em destaque; a balança e o ritmo vêm depois, porque oscilam. */
export function WeightTrendSummary({ profile, adaptive }: { profile: UserProfile; adaptive: AdaptiveEngineOutput }) {
  const { weightUnit: unit, goalType, weeklyRatePercent } = profile;
  const { timeline, currentTrendWeightKg, weeklyWeightChangeKg, latestDate } = adaptive;
  const lastWeighIn = timeline.findLast((day) => day.scaleWeightKg !== null);
  const targetKg = (currentTrendWeightKg * weeklyRatePercent) / 100;
  const hasWeek = timeline.length > 7;
  return (
    <>
      <p className="text-3xl font-bold tracking-tight">
        {formatWeight(currentTrendWeightKg, unit).replace(` ${unit}`, '')}
        <span className="ml-1.5 text-base font-medium tracking-normal text-text-secondary">{unit} de tendência</span>
      </p>
      <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
        <Fact
          label="Balança"
          value={lastWeighIn?.scaleWeightKg ? formatWeight(lastWeighIn.scaleWeightKg, unit) : 'Sem peso'}
          note={lastWeighIn && formatRelativeDate(lastWeighIn.date, latestDate)}
        />
        <Fact
          label="Ritmo"
          value={hasWeek ? formatWeightDelta(weeklyWeightChangeKg, unit) : '7 dias'}
          note={hasWeek ? 'em 7 dias' : 'para calcular'}
        />
        <Fact label="Alvo" value={goalType === 'maintain' ? 'Manter' : formatWeightDelta(targetKg, unit)} note={goalType === 'maintain' ? 'estável' : 'por semana'} />
      </dl>
    </>
  );
}
