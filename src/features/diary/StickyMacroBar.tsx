import { ProgressBar } from '@/components/ui/ProgressBar';
import type { MacroTargets } from '@/types/domain';
import { cx } from '@/utils/cx';
import type { NutrientTotals } from '@/utils/nutrition';
import { formatNumber } from '@/utils/units';

const MACROS = [
  { key: 'protein', target: 'proteinGrams', label: 'Proteína', short: 'P', color: 'bg-macro-protein' },
  { key: 'carbs', target: 'carbsGrams', label: 'Carboidrato', short: 'C', color: 'bg-macro-carbs' },
  { key: 'fat', target: 'fatGrams', label: 'Gordura', short: 'G', color: 'bg-macro-fat' },
] as const;

interface StickyMacroBarProps {
  totals: NutrientTotals;
  targets: MacroTargets;
  className?: string;
}

/** Faixa compacta presa no topo no celular; cartão ao lado das refeições no desktop. */
export function StickyMacroBar({ totals, targets, className }: StickyMacroBarProps) {
  const difference = Math.round(targets.calories) - Math.round(totals.calories);
  return (
    <section
      aria-label="Resumo do dia"
      className={cx(
        'border-b border-border-subtle bg-bg-base pt-[max(0.5rem,env(safe-area-inset-top))] pb-3',
        'lg:rounded-2xl lg:border lg:bg-bg-surface lg:p-5',
        className,
      )}
    >
      <div className="flex items-baseline justify-between gap-3 lg:flex-col lg:gap-1">
        <p className="text-xl font-bold tracking-tight lg:text-3xl">
          {formatNumber(totals.calories)}
          <span className="ml-1 text-sm font-normal tracking-normal text-text-secondary">de {formatNumber(targets.calories)} kcal</span>
        </p>
        <p className="text-sm text-text-secondary">
          {difference >= 0 ? (
            <>
              Restam <span className="font-semibold text-text-primary">{formatNumber(difference)} kcal</span>
            </>
          ) : (
            <>
              Acima da meta <span className="font-semibold text-text-primary">(+{formatNumber(-difference)} kcal)</span>
            </>
          )}
        </p>
      </div>
      <ProgressBar className="mt-2 lg:mt-3" label="Calorias" value={totals.calories} max={targets.calories} color="bg-accent-primary" />
      <div className="mt-3 grid grid-cols-3 gap-4 lg:mt-6 lg:grid-cols-1">
        {MACROS.map(({ key, target, label, short, color }) => (
          <div key={key} className="min-w-0">
            <p className="mb-1.5 flex items-baseline justify-between gap-2 text-xs whitespace-nowrap text-text-secondary lg:text-sm">
              <span className="lg:hidden" aria-hidden>
                {short}
              </span>
              <span className="hidden lg:inline">{label}</span>
              <span>
                <span className="font-semibold text-text-primary">{formatNumber(totals[key])}</span> / {formatNumber(targets[target])} g
              </span>
            </p>
            <ProgressBar className="h-1 lg:h-1.5" label={label} value={totals[key]} max={targets[target]} color={color} />
          </div>
        ))}
      </div>
    </section>
  );
}
