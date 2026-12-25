import type {
  CheckInRecord,
  DayLog,
  FoodItem,
  FoodLogEntry,
  UserProfile,
  WeightLog,
} from './domain';

export interface BackupEnvelopeV1 {
  app: 'macropulse';
  schemaVersion: 1;
  exportedAt: string;              // ISO timestamp
  data: {
    profile: UserProfile | null;
    foods: FoodItem[];             // Exporta custom, recipe, favoritos e cache OFF (omite TACO padrão não modificado para manter arquivo leve)
    foodLogs: FoodLogEntry[];
    dayLogs: DayLog[];
    weightLogs: WeightLog[];
    checkIns: CheckInRecord[];
  };
}
