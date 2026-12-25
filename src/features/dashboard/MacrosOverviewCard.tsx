import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/Card';
import { MacroBar } from '@/components/ui/MacroBar';
import { RingProgress } from '@/components/ui/RingProgress';
import type { MacroTargets } from '@/types/domain';
import type { NutrientTotals } from '@/utils/nutrition';
import { formatNumber } from '@/utils/units';

export function MacrosOverviewCard({ totals, targets }: { totals: NutrientTotals; targets: MacroTargets }) {
  const difference = Math.round(targets.calories) - Math.round(totals.calories);
  return (
    <Card
      title="Calorias de hoje"
      className="@container min-w-0"
      action={
        <Link to="/diary" className="-my-2 -mr-1 inline-flex min-h-11 items-center gap-0.5 text-sm font-medium text-text-secondary hover:text-text-primary">
          Diário <ChevronRight size={16} aria-hidden />
        </Link>
      }
    >
      <div className="flex flex-col items-center gap-5 @sm:flex-row @sm:gap-7">
        <RingProgress label="Calorias consumidas hoje" value={totals.calories} max={targets.calories} size={164}>
          <p className="text-3xl font-bold tracking-tight">{difference >= 0 ? formatNumber(difference) : `+${formatNumber(-difference)}`}</p>
          <p className="text-sm text-text-secondary">{difference >= 0 ? 'kcal restantes' : 'kcal acima da meta'}</p>
          <p className="mt-1 text-xs text-text-secondary">
            {formatNumber(totals.calories)} de {formatNumber(targets.calories)}
          </p>
        </RingProgress>
        <div className="grid w-full flex-1 gap-3.5">
          <MacroBar label="Proteína" value={totals.protein} target={targets.proteinGrams} color="bg-macro-protein" />
          <MacroBar label="Carboidrato" value={totals.carbs} target={targets.carbsGrams} color="bg-macro-carbs" />
          <MacroBar label="Gordura" value={totals.fat} target={targets.fatGrams} color="bg-macro-fat" />
          <MacroBar label="Fibras" value={totals.fiber} target={targets.fiberGrams} color="bg-macro-fiber" />
        </div>
      </div>
    </Card>
  );
}
