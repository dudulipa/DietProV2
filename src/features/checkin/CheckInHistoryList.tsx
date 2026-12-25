import { CalendarCheck, ChevronDown } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import type { CheckInRecord, WeightUnit } from '@/types/domain';
import { formatMediumDate } from '@/utils/date';
import { formatNumber, formatSigned, formatWeightDelta } from '@/utils/units';

interface CheckInHistoryListProps {
  checkIns: CheckInRecord[];
  unit: WeightUnit;
  /** Há check-ins fora do período mostrado. */
  hasOlder: boolean;
}

export function CheckInHistoryList({ checkIns, unit, hasOlder }: CheckInHistoryListProps) {
  if (checkIns.length === 0) {
    return (
      <EmptyState
        icon={CalendarCheck}
        title={hasOlder ? 'Nenhum check-in neste período' : 'Nenhum check-in ainda'}
        description={hasOlder ? 'Escolha um período maior para ver os anteriores.' : 'O primeiro aparece na tela Hoje depois de uma semana de uso.'}
      />
    );
  }
  return (
    <ul className="divide-y divide-border-subtle">
      {checkIns.toReversed().map((record) => (
        <li key={record.id}>
          <details className="group py-1">
            <summary className="flex min-h-14 list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{formatMediumDate(record.date)}</span>
                <span className="block text-sm text-text-secondary">
                  Gasto {formatNumber(record.newTdee)} kcal ({formatSigned(record.tdeeDelta)})
                </span>
              </span>
              <span className="text-right">
                <span className="block font-semibold">{formatNumber(record.appliedTargets.calories)} kcal</span>
                <span className="block text-sm text-text-secondary">{record.userAccepted ? 'meta aplicada' : 'meta mantida'}</span>
              </span>
              <ChevronDown size={18} aria-hidden className="shrink-0 text-text-secondary transition-transform duration-150 group-open:rotate-180" />
            </summary>
            <div className="pb-3 text-sm text-pretty text-text-secondary">
              <p>{record.explanationPtBr}</p>
              <p className="mt-2">
                {record.loggedDaysCount} dias de alimentação, {record.weighInsCount} pesagens, tendência{' '}
                {formatWeightDelta(record.endTrendWeightKg - record.startTrendWeightKg, unit)}.
              </p>
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}
