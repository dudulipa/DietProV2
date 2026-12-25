import { BellRing, CalendarCheck } from 'lucide-react';
import { useState } from 'react';
import { useAppData } from '@/components/layout/appData';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { Skeleton } from '@/components/ui/Skeleton';
import { useDailyNutrition } from '@/hooks/useDailyNutrition';
import { formatLongDate } from '@/utils/date';
import { mealSlotForHour } from '@/utils/labels';
import { HydrationCard } from './HydrationCard';
import { MacrosOverviewCard } from './MacrosOverviewCard';
import { TdeeHeroCard } from './TdeeHeroCard';
import { WeightSnapshotCard } from './WeightSnapshotCard';

const POSTPONED_KEY = 'macropulse:check-in-postponed';

function greeting(name: string): string {
  const hour = new Date().getHours();
  const salute = hour >= 5 && hour < 12 ? 'Bom dia' : hour >= 12 && hour < 18 ? 'Boa tarde' : 'Boa noite';
  return name ? `${salute}, ${name}` : salute;
}

export function DashboardPage() {
  const { profile, adaptive, today, reminderDue, openWeightLog, openFoodLog, openCheckIn } = useAppData();
  const day = useDailyNutrition(today);
  // Adiar vale até amanhã; o convite volta sozinho.
  const [postponedOn, setPostponedOn] = useState(() => localStorage.getItem(POSTPONED_KEY));

  return (
    <>
      <PageHeader title={greeting(profile.name)} subtitle={formatLongDate(today)} />
      <div className="grid gap-4">
        {adaptive.isCheckInDue && postponedOn !== today && (
          <Notice
            icon={CalendarCheck}
            title="Seu check-in semanal está pronto"
            description="Veja o que a semana mostrou sobre o seu gasto e revise a meta."
          >
            <Button onClick={openCheckIn}>Fazer agora</Button>
            <Button
              variant="ghost"
              onClick={() => {
                localStorage.setItem(POSTPONED_KEY, today);
                setPostponedOn(today);
              }}
            >
              Amanhã
            </Button>
          </Notice>
        )}
        {reminderDue && (
          <Notice icon={BellRing} title="Nada registrado hoje" description="Um lançamento rápido, só com as calorias, já ajuda o cálculo do seu gasto.">
            <Button
              onClick={() => openFoodLog({ date: today, mealSlot: mealSlotForHour(new Date().getHours()), start: { type: 'search' } })}
            >
              Registrar
            </Button>
          </Notice>
        )}
        <div className="grid gap-4 lg:grid-cols-2">
          <TdeeHeroCard adaptive={adaptive} />
          {day ? <MacrosOverviewCard totals={day.totals} targets={profile.currentTargets} /> : <Skeleton className="h-80" />}
          <WeightSnapshotCard profile={profile} adaptive={adaptive} onWeighIn={() => openWeightLog(today)} />
          {day ? (
            <HydrationCard date={today} waterMl={day.waterMl} targetMl={profile.currentTargets.waterMl} />
          ) : (
            <Skeleton className="h-52" />
          )}
        </div>
      </div>
    </>
  );
}
