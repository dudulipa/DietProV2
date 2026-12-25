import Dexie, { type Table } from 'dexie';
import type { CheckInRecord, DateKey, DayLog, FoodItem, FoodLogEntry, UserProfile, WeightLog } from '@/types/domain';

class MacroPulseDatabase extends Dexie {
  profile!: Table<UserProfile, 'default'>;
  foods!: Table<FoodItem, string>;
  foodLogs!: Table<FoodLogEntry, string>;
  dayLogs!: Table<DayLog, DateKey>;
  weightLogs!: Table<WeightLog, DateKey>;
  checkIns!: Table<CheckInRecord, string>;

  constructor() {
    super('MacroPulseDB');
    this.version(1).stores({
      profile: 'id',
      // IndexedDB não indexa booleanos: favoritos são filtrados em memória, não por where('isFavorite').
      foods: 'id, normalizedName, barcode, source, isFavorite, lastUsedAt, *searchTokens',
      foodLogs: 'id, date, [date+mealSlot], foodId, createdAt',
      dayLogs: 'date, status',
      weightLogs: 'date',
      checkIns: 'id, date, createdAt',
    });
  }
}

export const db = new MacroPulseDatabase();
