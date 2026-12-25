import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { useAppData } from '@/components/layout/appData';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { listOwnFoods } from '@/db/repositories/foodRepo';
import { updateProfile } from '@/db/repositories/profileRepo';
import { CheckInDayField } from '@/features/profile/ProfileFields';
import type { WeightUnit } from '@/types/domain';
import { yearOf } from '@/utils/date';
import { ACTIVITY_LABELS, GOAL_LABELS, MACRO_LABELS } from '@/utils/labels';
import { formatNumber, formatSigned } from '@/utils/units';
import { BackupSection } from './BackupSection';
import { EditProfileModal, type ProfileSection } from './EditProfileModal';
import { ManageCatalogModal } from './ManageCatalogModal';
import { ReminderSection } from './ReminderSection';
import { ResetDataModal } from './ResetDataModal';

const Row = ({ label, value, onClick }: { label: string; value: string; onClick: () => void }) => (
  <button
    type="button"
    onClick={onClick}
    className="-mx-2 flex min-h-15 items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors duration-150 hover:bg-bg-elevated"
  >
    <span className="min-w-0 flex-1">
      <span className="block font-medium">{label}</span>
      <span className="block text-sm text-text-secondary">{value}</span>
    </span>
    <ChevronRight size={18} aria-hidden className="shrink-0 text-text-secondary" />
  </button>
);

const plural = (count: number, one: string, many: string) => `${formatNumber(count)} ${count === 1 ? one : many}`;

export function SettingsPage() {
  const { profile, adaptive, simulate, today } = useAppData();
  const [open, setOpen] = useState<ProfileSection | 'catalog' | 'reset' | null>(null);
  const ownFoods = useLiveQuery(listOwnFoods) ?? [];
  const close = () => setOpen(null);
  const recipes = ownFoods.filter((food) => food.source === 'recipe').length;
  const { goalType, weeklyRatePercent, currentTargets } = profile;

  return (
    <>
      <PageHeader title="Configurações" />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="grid gap-4">
          <Card title="Seu plano">
            <div className="-my-2 grid">
              <Row
                label={profile.name || 'Sobre você'}
                value={`${yearOf(today) - profile.birthYear} anos, ${formatNumber(profile.heightCm, 1)} cm, rotina ${ACTIVITY_LABELS[profile.activityLevel].title.toLowerCase()}`}
                onClick={() => setOpen('about')}
              />
              <Row
                label="Objetivo e ritmo"
                value={
                  goalType === 'maintain'
                    ? GOAL_LABELS.maintain.title
                    : `${GOAL_LABELS[goalType].title}, ${formatSigned(weeklyRatePercent, 2)}% do peso por semana`
                }
                onClick={() => setOpen('goal')}
              />
              <Row
                label="Divisão dos macros"
                value={`${MACRO_LABELS[profile.macroPreference].title}: ${currentTargets.proteinGrams} g P, ${currentTargets.carbsGrams} g C, ${currentTargets.fatGrams} g G`}
                onClick={() => setOpen('macros')}
              />
            </div>
          </Card>
          <Card title="Preferências">
            <CheckInDayField value={profile.checkInDay} onChange={(checkInDay) => void updateProfile({ checkInDay })} />
            <p className="mt-5 mb-1.5 text-sm font-medium text-text-secondary">Unidade de peso</p>
            <SegmentedControl<WeightUnit>
              label="Unidade de peso"
              value={profile.weightUnit}
              options={[
                { value: 'kg', label: 'Quilos (kg)' },
                { value: 'lb', label: 'Libras (lb)' },
              ]}
              onChange={(weightUnit) => void updateProfile({ weightUnit })}
            />
          </Card>
          <ReminderSection profile={profile} />
        </div>
        <div className="grid gap-4">
          <Card title="Catálogo">
            <div className="-my-2 grid">
              <Row
                label="Meus alimentos e receitas"
                value={`${plural(ownFoods.length - recipes, 'alimento', 'alimentos')} e ${plural(recipes, 'receita', 'receitas')}`}
                onClick={() => setOpen('catalog')}
              />
            </div>
          </Card>
          <BackupSection />
          <Card title="Zona de perigo">
            <p className="mb-4 text-sm text-pretty text-text-secondary">Apaga tudo deste aparelho e volta para a tela inicial.</p>
            <Button variant="danger" onClick={() => setOpen('reset')}>
              Apagar todos os dados
            </Button>
          </Card>
          <p className="px-1 text-xs text-pretty text-text-secondary">
            Alimentos da tabela TACO (Unicamp) e do Open Food Facts, sob licença ODbL. O MacroPulse estima e não substitui acompanhamento
            de nutricionista ou médico.
          </p>
        </div>
      </div>
      {open === 'catalog' && <ManageCatalogModal foods={ownFoods} onClose={close} />}
      {open === 'reset' && <ResetDataModal onClose={close} />}
      {open && open !== 'catalog' && open !== 'reset' && (
        <EditProfileModal section={open} profile={profile} adaptive={adaptive} simulate={simulate} today={today} onClose={close} />
      )}
    </>
  );
}
