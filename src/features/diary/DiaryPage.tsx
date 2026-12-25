import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronDown, Copy, ScanBarcode, Search, Utensils } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAppData } from '@/components/layout/appData';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { RadioCards } from '@/components/ui/RadioCards';
import { copyMeal, deleteEntries, getDayEntries, setDayStatus } from '@/db/repositories/foodLogRepo';
import { useDailyNutrition } from '@/hooks/useDailyNutrition';
import { showToast } from '@/hooks/useToast';
import type { DayLogStatus, FoodLogEntry, MealSlot } from '@/types/domain';
import { addDays, isDateKey } from '@/utils/date';
import { DAY_STATUS_LABELS, MEAL_SLOTS, mealSlotForHour } from '@/utils/labels';
import { DateNavigator } from './DateNavigator';
import { EditEntryModal } from './EditEntryModal';
import { MealSection } from './MealSection';
import { StickyMacroBar } from './StickyMacroBar';

const STATUS_TONE = { complete: 'positive', incomplete: 'warning', fasting: 'accent' } as const satisfies Record<DayLogStatus, string>;
const STATUSES: DayLogStatus[] = ['complete', 'incomplete', 'fasting'];

export function DiaryPage() {
  const { profile, today, openFoodLog } = useAppData();
  const [params, setParams] = useSearchParams();
  const requested = params.get('date') ?? '';
  const date = isDateKey(requested) ? requested : today;
  const previousDate = addDays(date, -1);

  const day = useDailyNutrition(date);
  const previous = useLiveQuery(() => getDayEntries(previousDate), [previousDate]);
  const [editing, setEditing] = useState<FoodLogEntry | null>(null);
  const [choosingStatus, setChoosingStatus] = useState(false);

  const copyLabel = date === today ? 'Copiar de ontem' : 'Copiar do dia anterior';
  const add = (mealSlot: MealSlot) => openFoodLog({ date, mealSlot, start: { type: 'search' } });
  const likelySlot = mealSlotForHour(new Date().getHours());

  const copy = async (slots: MealSlot[]) => {
    const ids = (await Promise.all(slots.map((slot) => copyMeal(previousDate, date, slot)))).flat();
    showToast(`${ids.length} ${ids.length === 1 ? 'item copiado' : 'itens copiados'}.`, {
      label: 'Desfazer',
      onClick: () => void deleteEntries(ids),
    });
  };

  // Ao trocar de dia, o dado antigo ainda está na tela por um instante: não o mostre com a data nova.
  const current = day?.date === date ? day : undefined;
  const status = current?.status ?? 'complete';

  return (
    <>
      <PageHeader
        title="Diário"
        action={
          <button
            type="button"
            aria-label={`Situação do dia: ${DAY_STATUS_LABELS[status].title}. Alterar`}
            onClick={() => setChoosingStatus(true)}
            className="inline-flex min-h-11 items-center"
          >
            <Badge tone={STATUS_TONE[status]}>
              {DAY_STATUS_LABELS[status].title}
              <ChevronDown size={14} aria-hidden className="-mr-1" />
            </Badge>
          </button>
        }
      />
      <DateNavigator date={date} today={today} onChange={(next) => setParams(next === today ? {} : { date: next }, { replace: true })} />

      {current && (
        <div className="mt-1 lg:mt-4 lg:grid lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-6">
          <StickyMacroBar
            className="sticky top-0 z-20 -mx-4 px-4 md:-mx-8 md:px-8 lg:top-6 lg:order-2 lg:mx-0 lg:self-start"
            totals={current.totals}
            targets={profile.currentTargets}
          />
          <div className="mt-4 grid content-start gap-3 lg:mt-0">
            {current.entries.length === 0 && (
              <EmptyState icon={Utensils} title="Nada registrado neste dia ainda">
                <Button icon={Search} onClick={() => add(likelySlot)}>
                  Buscar alimento
                </Button>
                <Button
                  variant="secondary"
                  icon={ScanBarcode}
                  onClick={() => openFoodLog({ date, mealSlot: likelySlot, start: { type: 'barcode' } })}
                >
                  Código de barras
                </Button>
                {previous && previous.length > 0 && (
                  <Button variant="secondary" icon={Copy} onClick={() => void copy(MEAL_SLOTS)}>
                    {copyLabel}
                  </Button>
                )}
              </EmptyState>
            )}
            {MEAL_SLOTS.map((slot) => {
              const entries = current.entries.filter((entry) => entry.mealSlot === slot);
              const canCopy = entries.length === 0 && previous?.some((entry) => entry.mealSlot === slot);
              return (
                <MealSection
                  key={slot}
                  slot={slot}
                  entries={entries}
                  copy={canCopy ? { label: copyLabel, onClick: () => void copy([slot]) } : undefined}
                  onAdd={() => add(slot)}
                  onEdit={setEditing}
                />
              );
            })}
          </div>
        </div>
      )}

      {editing && <EditEntryModal entry={editing} onClose={() => setEditing(null)} />}
      {choosingStatus && (
        <Modal
          title="Como foi este dia?"
          onClose={() => setChoosingStatus(false)}
          footer={
            <Button size="lg" className="flex-1" onClick={() => setChoosingStatus(false)}>
              Pronto
            </Button>
          }
        >
          <RadioCards
            label="Situação do dia"
            value={status}
            options={STATUSES.map((value) => ({ value, ...DAY_STATUS_LABELS[value] }))}
            onChange={(value) => void setDayStatus(date, value)}
          />
        </Modal>
      )}
    </>
  );
}
