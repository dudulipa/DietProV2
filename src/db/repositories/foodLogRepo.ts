import type { DateKey, DayLog, DayLogStatus, FoodItem, FoodLogEntry, MealSlot } from '@/types/domain';
import { type NutrientTotals, scaleNutrients } from '@/utils/nutrition';
import { db } from '../database';

interface FoodEntryInput {
  date: DateKey;
  mealSlot: MealSlot;
  food: FoodItem;
  grams: number;
  servingLabel: string;
}

/** Registra o alimento com um snapshot dos nutrientes: editar o alimento depois não muda o passado. */
export async function addFoodEntry({ date, mealSlot, food, grams, servingLabel }: FoodEntryInput): Promise<FoodLogEntry> {
  const now = new Date().toISOString();
  const entry: FoodLogEntry = {
    id: crypto.randomUUID(),
    date,
    mealSlot,
    foodId: food.id,
    isQuickAdd: false,
    foodName: food.name,
    brand: food.brand,
    servingLabel,
    grams,
    ...scaleNutrients(food.per100g, grams),
    createdAt: now,
  };
  await db.transaction('rw', db.foodLogs, db.foods, async () => {
    await db.foodLogs.add(entry);
    const current = (await db.foods.get(food.id)) ?? food;
    await db.foods.put({ ...current, useCount: current.useCount + 1, lastUsedAt: now });
  });
  return entry;
}

interface QuickAddInput extends NutrientTotals {
  date: DateKey;
  mealSlot: MealSlot;
  foodName: string;
}

export async function addQuickEntry(input: QuickAddInput): Promise<FoodLogEntry> {
  const entry: FoodLogEntry = {
    ...input,
    id: crypto.randomUUID(),
    isQuickAdd: true,
    servingLabel: 'Quick Add',
    grams: 0,
    createdAt: new Date().toISOString(),
  };
  await db.foodLogs.add(entry);
  return entry;
}

export const updateEntry = (id: string, changes: Partial<Omit<FoodLogEntry, 'id'>>): Promise<number> =>
  db.foodLogs.update(id, changes);

export const deleteEntry = (id: string): Promise<void> => db.foodLogs.delete(id);
export const deleteEntries = (ids: string[]): Promise<void> => db.foodLogs.bulkDelete(ids);
export const restoreEntry = (entry: FoodLogEntry): Promise<string> => db.foodLogs.put(entry);

export const getDayEntries = (date: DateKey): Promise<FoodLogEntry[]> =>
  db.foodLogs.where('date').equals(date).sortBy('createdAt');

/** Copia uma refeição inteira de um dia para outro e devolve os ids criados (para o Desfazer). */
export function copyMeal(from: DateKey, to: DateKey, mealSlot: MealSlot): Promise<string[]> {
  return db.transaction('rw', db.foodLogs, async () => {
    const source = await db.foodLogs.where('[date+mealSlot]').equals([from, mealSlot]).sortBy('createdAt');
    const base = Date.now();
    const copies = source.map((entry, index) => ({
      ...entry,
      id: crypto.randomUUID(),
      date: to,
      createdAt: new Date(base + index).toISOString(),
    }));
    await db.foodLogs.bulkAdd(copies);
    return copies.map((copy) => copy.id);
  });
}

function updateDay(date: DateKey, change: (day: DayLog) => Partial<DayLog>): Promise<void> {
  return db.transaction('rw', db.dayLogs, async () => {
    const day: DayLog = (await db.dayLogs.get(date)) ?? { date, status: 'complete', waterMl: 0, updatedAt: '' };
    await db.dayLogs.put({ ...day, ...change(day), updatedAt: new Date().toISOString() });
  });
}

export const setDayStatus = (date: DateKey, status: DayLogStatus): Promise<void> => updateDay(date, () => ({ status }));

export const addWater = (date: DateKey, deltaMl: number): Promise<void> =>
  updateDay(date, (day) => ({ waterMl: Math.max(0, day.waterMl + deltaMl) }));
