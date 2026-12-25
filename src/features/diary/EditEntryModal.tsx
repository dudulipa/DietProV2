import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/database';
import { deleteEntry, restoreEntry, updateEntry } from '@/db/repositories/foodLogRepo';
import { showToast } from '@/hooks/useToast';
import type { FoodLogEntry } from '@/types/domain';
import { scaleNutrients } from '@/utils/nutrition';
import { FoodPortionModal } from './FoodPortionModal';
import { portionFromEntry, sourceFromEntry } from './portion';
import { QuickAddModal } from './QuickAddModal';

export function EditEntryModal({ entry, onClose }: { entry: FoodLogEntry; onClose: () => void }) {
  // `null` = o alimento foi excluído do catálogo; o registro continua editável pelo próprio snapshot.
  const food = useLiveQuery(async () => (entry.foodId ? ((await db.foods.get(entry.foodId)) ?? null) : null), [entry.foodId]);

  const remove = async () => {
    await deleteEntry(entry.id);
    onClose();
    showToast(`${entry.foodName} excluído.`, { label: 'Desfazer', onClick: () => void restoreEntry(entry) });
  };

  if (entry.isQuickAdd) {
    return (
      <QuickAddModal
        mealSlot={entry.mealSlot}
        entry={entry}
        onClose={onClose}
        onDelete={() => void remove()}
        onSubmit={async (values) => {
          await updateEntry(entry.id, values);
          onClose();
        }}
      />
    );
  }
  if (food === undefined) return null;
  const source = sourceFromEntry(entry, food ?? undefined);
  return (
    <FoodPortionModal
      source={source}
      initial={portionFromEntry(entry, source)}
      mealSlot={entry.mealSlot}
      submitLabel="Salvar"
      onClose={onClose}
      onDelete={() => void remove()}
      onSubmit={async (result) => {
        await updateEntry(entry.id, { ...result, ...scaleNutrients(source.per100g, result.grams) });
        onClose();
      }}
    />
  );
}
