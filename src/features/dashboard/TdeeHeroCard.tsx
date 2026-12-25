import { ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Sparkline } from '@/components/ui/Sparkline';
import type { TdeeConfidence } from '@/types/domain';
import type { AdaptiveEngineOutput } from '@/types/engine';
import { cx } from '@/utils/cx';
import { CONFIDENCE_LABELS } from '@/utils/labels';
import { formatNumber, formatSigned } from '@/utils/units';

const CONFIDENCE_TONE = { bootstrapping: 'accent', low: 'neutral', medium: 'warning', high: 'positive' } as const satisfies Record<
  TdeeConfidence,
  string
>;

const Delta = ({ label, value }: { label: string; value: number }) => (
  <div>
    <dt className="text-xs font-medium text-text-secondary">{label}</dt>
    <dd className="mt-0.5 font-semibold">{value === 0 ? 'Estável' : `${formatSigned(value)} kcal`}</dd>
  </div>
);

export function TdeeHeroCard({ adaptive, className }: { adaptive: AdaptiveEngineOutput; className?: string }) {
  const [explaining, setExplaining] = useState(false);
  const explanationId = useId();
  const { confidence, currentTdee, timeline } = adaptive;
  const recent = timeline.slice(-14).map((day) => day.estimatedTdee);
  const learning = confidence === 'bootstrapping';

  return (
    <section className={cx('flex flex-col overflow-hidden rounded-2xl border border-border-subtle bg-bg-surface', className)}>
      <div className="flex-1 p-4 sm:p-5">
        <header className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold tracking-wider text-text-secondary uppercase">Gasto diário</h2>
          <button
            type="button"
            aria-expanded={explaining}
            aria-controls={explanationId}
            onClick={() => setExplaining(!explaining)}
            className="-my-2 inline-flex min-h-11 items-center gap-1"
          >
            <Badge tone={CONFIDENCE_TONE[confidence]}>
              {learning ? CONFIDENCE_LABELS[confidence].title : `Confiança ${CONFIDENCE_LABELS[confidence].title.toLowerCase()}`}
              <ChevronDown size={14} aria-hidden className={cx('-mr-1 transition-transform duration-150', explaining && 'rotate-180')} />
            </Badge>
          </button>
        </header>
        <p id={explanationId} hidden={!explaining} className="mt-2 animate-fade-in text-sm text-pretty text-text-secondary">
          {CONFIDENCE_LABELS[confidence].description}
        </p>
        <p className="mt-3 text-4xl font-bold tracking-tight">
          {formatNumber(currentTdee)}
          <span className="ml-1.5 text-base font-medium tracking-normal text-text-secondary">kcal</span>
        </p>
        {learning ? (
          <p className="mt-2 text-sm text-text-secondary">
            Dia {Math.min(timeline.length, 14)} de 14 até o primeiro ajuste com os seus dados.
          </p>
        ) : (
          <dl className="mt-3 flex gap-8 text-sm">
            <Delta label="Em 7 dias" value={adaptive.tdee7dDelta} />
            <Delta label="Em 14 dias" value={adaptive.tdee14dDelta} />
          </dl>
        )}
      </div>
      <Sparkline
        label={`Gasto estimado nos últimos ${recent.length} dias, de ${formatNumber(recent[0] ?? currentTdee)} a ${formatNumber(currentTdee)} kcal`}
        values={recent}
        minRange={120}
        dashed={learning}
      />
    </section>
  );
}
