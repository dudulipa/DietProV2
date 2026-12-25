import { useState } from 'react';
import { useAppData } from '@/components/layout/appData';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { MacroBar } from '@/components/ui/MacroBar';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { CheckInHistoryList } from '@/features/checkin/CheckInHistoryList';
import type { MacroTargets } from '@/types/domain';
import { CalorieIntakeChart } from './CalorieIntakeChart';
import { EnergyBalanceChart } from './EnergyBalanceChart';
import { inPeriod, intakeBars, type Period, type PeriodAverages, periodAverages } from './series';
import { TdeeEvolutionChart } from './TdeeEvolutionChart';
import { WeightTrendChart } from './WeightTrendChart';

const PERIODS: { value: Period; label: string }[] = [
  { value: '7d', label: '7d' },
  { value: '30d', label: '30d' },
  { value: '90d', label: '90d' },
  { value: 'all', label: 'Tudo' },
];

function AdherenceCard({ averages, targets }: { averages: PeriodAverages | null; targets: MacroTargets }) {
  return (
    <Card title="Média de macros">
      {averages ? (
        <>
          <p className="-mt-1 mb-5 text-lg font-semibold tracking-tight">
            {Math.round((averages.calories / targets.calories) * 100)}% da meta de calorias, em média
          </p>
          <div className="grid gap-4">
            <MacroBar label="Proteína" value={averages.protein} target={targets.proteinGrams} color="bg-macro-protein" />
            <MacroBar label="Carboidrato" value={averages.carbs} target={targets.carbsGrams} color="bg-macro-carbs" />
            <MacroBar label="Gordura" value={averages.fat} target={targets.fatGrams} color="bg-macro-fat" />
          </div>
          <p className="mt-5 text-sm text-text-secondary">Só dias completos do período, comparados à meta atual. Hoje ainda não entra.</p>
        </>
      ) : (
        <p className="py-6 text-center text-sm text-pretty text-text-secondary">
          Registre um dia inteiro de alimentação para comparar proteína, carboidrato e gordura com a meta.
        </p>
      )}
    </Card>
  );
}

export function AnalyticsPage() {
  const { profile, adaptive, checkIns } = useAppData();
  const [period, setPeriod] = useState<Period>('30d');
  const points = inPeriod(adaptive.timeline, period);
  const bars = intakeBars(points);
  const averages = periodAverages(points);
  const visibleCheckIns = checkIns.filter((record) => record.date >= (points[0]?.date ?? ''));
  const { currentTargets: targets, weightUnit } = profile;

  return (
    <>
      <PageHeader title="Analytics" />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SegmentedControl label="Período" value={period} options={PERIODS} onChange={setPeriod} className="w-full sm:w-72" />
        {adaptive.confidence === 'bootstrapping' && (
          <p className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
            <Badge tone="accent">Coletando dados iniciais</Badge>
            {Math.min(adaptive.timeline.length, 14)}/14 dias para adaptação completa
          </p>
        )}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <WeightTrendChart points={points} unit={weightUnit} />
        <TdeeEvolutionChart points={points} />
        <CalorieIntakeChart bars={bars} averages={averages} target={targets.calories} />
        <EnergyBalanceChart bars={bars} averages={averages} />
        <AdherenceCard averages={averages} targets={targets} />
        <Card title="Check-ins">
          <CheckInHistoryList checkIns={visibleCheckIns} unit={weightUnit} hasOlder={checkIns.length > 0} />
        </Card>
      </div>
    </>
  );
}
