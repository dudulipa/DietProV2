import { MacroSplit } from '@/components/ui/MacroSplit';
import type { InitialPlan } from '@/features/profile/profileDraft';
import { formatNumber, formatSigned } from '@/utils/units';

const Fact = ({ label, value }: { label: string; value: string }) => (
  <div>
    <dt className="text-xs font-medium text-text-secondary">{label}</dt>
    <dd className="mt-0.5 text-lg font-semibold tracking-tight">{value}</dd>
  </div>
);

export function OnboardingStepSummary({ plan }: { plan: InitialPlan }) {
  const { targets, bootstrapTdee } = plan;
  const difference = targets.calories - bootstrapTdee;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section className="rounded-2xl border border-border-subtle bg-bg-surface p-5">
        <h2 className="text-sm font-semibold tracking-wider text-text-secondary uppercase">Meta diária</h2>
        <p className="mt-3 text-5xl font-bold tracking-tight">
          {formatNumber(targets.calories)}
          <span className="ml-1.5 text-lg font-medium text-text-secondary">kcal</span>
        </p>
        <p className="mt-2 text-sm text-text-secondary">
          Gasto estimado de {formatNumber(bootstrapTdee)} kcal
          {difference !== 0 && `, com ajuste de ${formatSigned(difference)} kcal`}
        </p>
        <MacroSplit targets={targets} className="mt-6" />
        <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-border-subtle pt-4">
          <Fact label="Fibras" value={`${targets.fiberGrams} g`} />
          <Fact label="Água" value={`${formatNumber(targets.waterMl / 1000, 2)} L`} />
        </dl>
      </section>

      <section className="rounded-2xl border border-border-subtle bg-bg-surface p-5">
        <h2 className="text-sm font-semibold tracking-wider text-text-secondary uppercase">Como o número se ajusta</h2>
        <LearningCurve />
        <p className="mt-4 text-sm text-pretty text-text-secondary">
          Hoje seu gasto é uma estimativa por fórmula. Conforme você registra comida e peso, o app compara o que entrou com o que
          a balança mostra e estreita essa margem. Não precisa ser perfeito: dias sem registro ficam fora da conta.
        </p>
      </section>
    </div>
  );
}

/** Ilustração (não são dados do usuário): a margem de erro encolhe conforme o histórico cresce. */
const LearningCurve = () => (
  <figure className="mt-3">
    <svg viewBox="0 0 320 116" className="w-full" role="img" aria-label="Ilustração: a margem de erro do gasto estimado diminui da fórmula inicial até a sexta semana.">
      <path d="M8 14C90 16 110 44 170 52S270 58 312 59V69C270 70 230 72 170 78S90 102 8 104Z" className="fill-accent-primary/12" />
      <path d="M8 59H110" className="stroke-text-secondary" strokeWidth="2" strokeDasharray="5 5" />
      <path d="M110 59C130 59 138 72 158 70S196 62 214 64 280 64 308 64" fill="none" className="stroke-accent-primary" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="110" cy="59" r="5" className="fill-text-primary stroke-bg-surface" strokeWidth="2" />
      <circle cx="308" cy="64" r="5" className="fill-accent-primary stroke-bg-surface" strokeWidth="2" />
    </svg>
    <figcaption className="mt-1 grid grid-cols-3 text-xs text-text-secondary">
      <span>Hoje: fórmula</span>
      <span className="text-center">Dia 14: 1º ajuste</span>
      <span className="text-right">Semana 6: calibrado</span>
    </figcaption>
  </figure>
);
