import { Scale } from 'lucide-react';
import { Suspense, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { LogWeightModal } from '@/features/weight/LogWeightModal';
import { useAdaptiveState } from '@/hooks/useAdaptiveState';
import { useToday } from '@/hooks/useToday';
import type { UserProfile } from '@/types/domain';
import type { AppData } from './appData';
import { BottomNav } from './BottomNav';
import { OfflineBanner } from './OfflineBanner';
import { type QuickAction, QuickActionSheet } from './QuickActionSheet';
import { Sidebar } from './Sidebar';

type Overlay = 'actions' | 'weight' | null;

export function AppShell({ profile }: { profile: UserProfile }) {
  const today = useToday();
  const data = useAdaptiveState(profile, today);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const close = () => setOverlay(null);

  const actions: QuickAction[] = [
    { label: 'Peso', description: 'Pesagem de hoje e medidas', icon: Scale, onSelect: () => setOverlay('weight') },
  ];

  return (
    <div className="min-h-dvh md:pl-64">
      <Sidebar onQuickAction={() => setOverlay('actions')} />
      <OfflineBanner />
      <main className="mx-auto max-w-5xl px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-28 md:px-8 md:py-6 md:pb-8">
        {data ? (
          <Suspense fallback={<PageSkeleton />}>
            <Outlet context={{ profile, today, ...data, openWeightLog: () => setOverlay('weight') } satisfies AppData} />
          </Suspense>
        ) : (
          <PageSkeleton />
        )}
      </main>
      <BottomNav onQuickAction={() => setOverlay('actions')} />
      {overlay === 'actions' && <QuickActionSheet actions={actions} onClose={close} />}
      {overlay === 'weight' && data && (
        <LogWeightModal date={today} today={today} unit={profile.weightUnit} logs={data.weightLogs} onClose={close} />
      )}
    </div>
  );
}
