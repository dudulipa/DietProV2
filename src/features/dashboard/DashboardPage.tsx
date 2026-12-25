import { useAppData } from '@/components/layout/appData';
import { PageHeader } from '@/components/layout/PageHeader';
import { formatLongDate } from '@/utils/date';
import { TdeeHeroCard } from './TdeeHeroCard';

function greeting(name: string): string {
  const hour = new Date().getHours();
  const salute = hour >= 5 && hour < 12 ? 'Bom dia' : hour >= 12 && hour < 18 ? 'Boa tarde' : 'Boa noite';
  return name ? `${salute}, ${name}` : salute;
}

export function DashboardPage() {
  const { profile, adaptive, today } = useAppData();
  return (
    <>
      <PageHeader title={greeting(profile.name)} subtitle={formatLongDate(today)} />
      <div className="grid gap-4 md:grid-cols-2">
        <TdeeHeroCard adaptive={adaptive} />
      </div>
    </>
  );
}
