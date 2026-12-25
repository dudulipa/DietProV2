import type { DateKey, FoodLogEntry, NutrientsPer100g } from '@/types/domain';
import { roundTo } from './units';

export type NutrientTotals = Pick<FoodLogEntry, 'calories' | 'protein' | 'carbs' | 'fat' | 'fiber' | 'sodiumMg'>;

export const ZERO_TOTALS: NutrientTotals = { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sodiumMg: 0 };

/** Nutrientes de `grams` do alimento, prontos para o snapshot do diário. */
export function scaleNutrients(per100g: NutrientsPer100g, grams: number): NutrientTotals {
  const scale = (value = 0) => roundTo((value * grams) / 100, 2);
  return {
    calories: scale(per100g.calories),
    protein: scale(per100g.protein),
    carbs: scale(per100g.carbs),
    fat: scale(per100g.fat),
    fiber: scale(per100g.fiber),
    sodiumMg: scale(per100g.sodiumMg),
  };
}

export const addTotals = (a: NutrientTotals, b: NutrientTotals): NutrientTotals => ({
  calories: a.calories + b.calories,
  protein: a.protein + b.protein,
  carbs: a.carbs + b.carbs,
  fat: a.fat + b.fat,
  fiber: a.fiber + b.fiber,
  sodiumMg: a.sodiumMg + b.sodiumMg,
});

export const sumTotals = (items: NutrientTotals[]): NutrientTotals => items.reduce(addTotals, ZERO_TOTALS);

export function totalsByDate(entries: FoodLogEntry[]): Map<DateKey, NutrientTotals> {
  const totals = new Map<DateKey, NutrientTotals>();
  for (const entry of entries) totals.set(entry.date, addTotals(totals.get(entry.date) ?? ZERO_TOTALS, entry));
  return totals;
}

export const macroCalories = (n: Pick<NutrientTotals, 'protein' | 'carbs' | 'fat'>): number =>
  n.protein * 4 + n.carbs * 4 + n.fat * 9;
