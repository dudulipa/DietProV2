import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/database';
import { getDayEntries } from '@/db/repositories/foodLogRepo';
import type { DateKey, DayLogStatus, FoodLogEntry } from '@/types/domain';
import { type NutrientTotals, sumTotals } from '@/utils/nutrition';

export interface DailyNutrition {
  date: DateKey;
  entries: FoodLogEntry[];
  totals: NutrientTotals;
  status: DayLogStatus;
  waterMl: number;
}

export function useDailyNutrition(date: DateKey): DailyNutrition | undefined {
  return useLiveQuery(async () => {
    const [entries, day] = await Promise.all([getDayEntries(date), db.dayLogs.get(date)]);
    return { date, entries, totals: sumTotals(entries), status: day?.status ?? 'complete', waterMl: day?.waterMl ?? 0 };
  }, [date]);
}
