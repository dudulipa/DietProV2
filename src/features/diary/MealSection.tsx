import { Copy, Plus } from 'lucide-react';
import { Button, IconButton } from '@/components/ui/Button';
import type { FoodLogEntry, MealSlot } from '@/types/domain';
import { MEAL_LABELS } from '@/utils/labels';
import { sumTotals } from '@/utils/nutrition';
import { formatNumber } from '@/utils/units';

interface MealSectionProps {
  slot: MealSlot;
  entries: FoodLogEntry[];
  /** Presente só quando há o que copiar do dia anterior. */
  copy?: { label: string; onClick: () => void };
  onAdd: () => void;
  onEdit: (entry: FoodLogEntry) => void;
}

export function MealSection({ slot, entries, copy, onAdd, onEdit }: MealSectionProps) {
  const totals = sumTotals(entries);
  const name = MEAL_LABELS[slot];
  return (
    <section aria-label={name} className="rounded-2xl border border-border-subtle bg-bg-surface">
      <header className="flex min-h-15 items-center gap-2 py-1.5 pr-1.5 pl-4">
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">{name}</h2>
          {entries.length > 0 && (
            <p className="flex gap-2.5 text-xs text-text-secondary">
              <span>P {formatNumber(totals.protein)} g</span>
              <span>C {formatNumber(totals.carbs)} g</span>
              <span>G {formatNumber(totals.fat)} g</span>
            </p>
          )}
        </div>
        {entries.length > 0 && (
          <p className="font-semibold">
            {formatNumber(totals.calories)} <span className="text-xs font-normal text-text-secondary">kcal</span>
          </p>
        )}
        {copy && (
          <Button variant="ghost" icon={Copy} className="px-3" onClick={copy.onClick}>
            {copy.label}
          </Button>
        )}
        <IconButton icon={Plus} label={`Adicionar em ${name.toLowerCase()}`} className="text-accent-primary!" onClick={onAdd} />
      </header>
      {entries.length > 0 && (
        <ul className="divide-y divide-border-subtle border-t border-border-subtle">
          {entries.map((entry) => (
            <li key={entry.id} className="last:*:rounded-b-2xl">
              <button
                type="button"
                onClick={() => onEdit(entry)}
                className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left transition-colors duration-150 hover:bg-bg-elevated focus-visible:-outline-offset-2"
              >
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-sm sm:text-base">{entry.foodName}</span>
                  <span className="block truncate text-xs text-text-secondary sm:text-sm">
                    {entry.isQuickAdd
                      ? `P ${formatNumber(entry.protein)} g · C ${formatNumber(entry.carbs)} g · G ${formatNumber(entry.fat)} g`
                      : entry.servingLabel}
                    {entry.brand && ` · ${entry.brand}`}
                  </span>
                </span>
                <span className="shrink-0 text-sm sm:text-base">
                  {formatNumber(entry.calories)} <span className="text-xs text-text-secondary">kcal</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
