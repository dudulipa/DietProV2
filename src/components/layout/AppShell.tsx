import { Scale, ScanBarcode, ScanText, Utensils, Zap } from 'lucide-react';
import { Suspense, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { CheckInModal } from '@/features/checkin/CheckInModal';
import { FoodLogFlow, type FoodLogTarget, type FlowStep } from '@/features/diary/FoodLogFlow';
import { LogWeightModal } from '@/features/weight/LogWeightModal';
import { useAdaptiveState } from '@/hooks/useAdaptiveState';
import { useDailyReminder } from '@/hooks/useDailyReminder';
import { useToday } from '@/hooks/useToday';
import type { DateKey, UserProfile } from '@/types/domain';
import { mealSlotForHour } from '@/utils/labels';
import type { AppData } from './appData';
import { BottomNav } from './BottomNav';
import { OfflineBanner } from './OfflineBanner';
import { type QuickAction, QuickActionSheet } from './QuickActionSheet';
import { Sidebar } from './Sidebar';

type Overlay = 'actions' | 'check-in' | { weightDate: DateKey } | FoodLogTarget | null;

export function AppShell({ profile }: { profile: UserProfile }) {
  const today = useToday();
  const data = useAdaptiveState(profile, today);
  const reminderDue = useDailyReminder(profile, data?.adaptive, today);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const close = () => setOverlay(null);
  const openWeightLog = (weightDate: DateKey) => setOverlay({ weightDate });

  const logNow = (start: FlowStep) => setOverlay({ date: today, mealSlot: mealSlotForHour(new Date().getHours()), start });

  const actions: QuickAction[] = [
    { label: 'Alimento', description: 'Buscar na tabela, nos seus alimentos ou online', icon: Utensils, onSelect: () => logNow({ type: 'search' }) },
    { label: 'Lançamento rápido', description: 'Só calorias e macros, sem procurar', icon: Zap, onSelect: () => logNow({ type: 'quickAdd' }) },
    { label: 'Código de barras', description: 'Ler a embalagem com a câmera', icon: ScanBarcode, onSelect: () => logNow({ type: 'barcode' }) },
    { label: 'Tabela nutricional', description: 'Fotografar o rótulo e conferir os valores', icon: ScanText, onSelect: () => logNow({ type: 'label' }) },
    { label: 'Peso', description: 'Pesagem de hoje e medidas', icon: Scale, onSelect: () => openWeightLog(today) },
  ];

  return (
    <div className="min-h-dvh md:pl-64">
      <Sidebar onQuickAction={() => setOverlay('actions')} />
      <OfflineBanner />
      <main className="mx-auto max-w-5xl px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-28 md:px-8 md:py-6 md:pb-8">
        {data ? (
          <Suspense fallback={<PageSkeleton />}>
            <Outlet
              context={
                {
                  profile,
                  today,
                  ...data,
                  reminderDue,
                  openWeightLog,
                  openFoodLog: setOverlay,
                  openCheckIn: () => setOverlay('check-in'),
                } satisfies AppData
              }
            />
          </Suspense>
        ) : (
          <PageSkeleton />
        )}
      </main>
      <BottomNav onQuickAction={() => setOverlay('actions')} />
      {overlay === 'actions' && <QuickActionSheet actions={actions} onClose={close} />}
      {overlay === 'check-in' && data && <CheckInModal profile={profile} {...data} onClose={close} />}
      {overlay && typeof overlay === 'object' && 'start' in overlay && <FoodLogFlow {...overlay} onClose={close} />}
      {overlay && typeof overlay === 'object' && 'weightDate' in overlay && data && (
        <LogWeightModal date={overlay.weightDate} today={today} unit={profile.weightUnit} logs={data.weightLogs} onClose={close} />
      )}
    </div>
  );
}
